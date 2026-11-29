/**
 * Remote clipart packs: fetched from a CDN or a Worker-proxied Drive folder, kept in IndexedDB.
 *
 * The kit in `public/assets/cliparts` is the pack that ships with the app. This is the machinery for
 * the ones that do not: a school division publishes `manifest.json` plus a folder of `.webp` files
 * somewhere (a CDN, a Cloudflare Worker in front of a Google Drive folder), and a teacher adds the URL
 * once. After the first load the clippings live in IndexedDB, so the pack still works offline and on
 * a flaky connection, and a re-open costs no network at all.
 *
 * Two details are load-bearing:
 *
 *   · **Blobs, not remote URLs.** A cross-origin image without `crossOrigin` taints a `<canvas>`, and
 *     a tainted canvas throws on `toDataURL` — which is how every certificate leaves this app. So the
 *     bytes are fetched with CORS, stored as a `Blob`, and the item we hand to the canvas is an object
 *     URL: same-origin, untainted, exportable. The server still has to send `Access-Control-Allow-
 *     Origin`; when it does not, the error says so instead of failing at export time.
 *
 *   · **Everything is keyed by manifest + path.** A pack can be re-published under the same URL with
 *     a new `version`, so the cache key includes the version and the resolved URL. Bumping the
 *     manifest version is all it takes to invalidate a pack.
 *
 * No React here and no DOM at module scope: the check script imports this file in Node, where
 * `indexedDB` does not exist, and the fallback is a small in-memory map with the same shape.
 */

const DB_NAME = 'studiopress_asset_cache';
const DB_VERSION = 1;
const ASSET_STORE = 'assets';
const MANIFEST_STORE = 'manifests';

export interface RemotePackItem {
  /** Stable id inside its pack; the panel keys tiles by it. */
  id: string;
  name: string;
  /** Which drawer it belongs in, in the pack's own words ("Corners", "Classroom", …). */
  group: string;
  /** Path relative to the manifest's `base`, or an absolute URL. */
  src: string;
  /** Optional smaller rendition; falls back to `src`. */
  thumb?: string;
  width?: number;
  height?: number;
  hint?: string;
}

export interface RemotePackManifest {
  name: string;
  version: string;
  /** Where `src` paths are resolved from; defaults to the manifest's own directory. */
  base: string;
  items: RemotePackItem[];
  /** Kept for diagnostics: where the manifest was read from. */
  manifestUrl: string;
}

export interface RemoteClipart extends RemotePackItem {
  /** Same-origin object URL of the cached bytes — safe to draw and export. */
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  /** True when this load came out of IndexedDB without touching the network. */
  cached: boolean;
}

export interface RemotePack {
  manifest: RemotePackManifest;
  items: RemoteClipart[];
  /** Items that failed to download, with the reason. The rest of the pack still loads. */
  failed: { id: string; reason: string }[];
}

export class RemotePackError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'RemotePackError';
  }
}

/* ── manifest ───────────────────────────────────────────────────────────────────────── */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Absolute, protocol-relative, root-relative or sibling — the four shapes a pack may use. */
export function resolveAssetUrl(base: string, path: string): string {
  if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  if (path.startsWith('/')) {
    try {
      return new URL(path, base).toString();
    } catch {
      return path;
    }
  }
  const dir = base.endsWith('/') ? base : `${base.slice(0, base.lastIndexOf('/') + 1)}`;
  try {
    return new URL(path, dir).toString();
  } catch {
    return `${dir}${path}`;
  }
}

/**
 * Validate a pack manifest and normalise it. Anything unreadable fails here, at the one place where
 * the message can still say *which* field is wrong — not later, as a broken tile.
 */
export function parseManifest(raw: unknown, manifestUrl: string): RemotePackManifest {
  if (!isObject(raw)) throw new RemotePackError('The pack manifest is not a JSON object.');
  const list = raw.items;
  if (!Array.isArray(list) || list.length === 0) {
    throw new RemotePackError('The pack manifest has no "items" array — nothing to load.');
  }

  const seen = new Set<string>();
  const items: RemotePackItem[] = list.map((entry, index) => {
    const where = `items[${index}]`;
    if (!isObject(entry)) throw new RemotePackError(`${where} is not an object.`);
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    const src = typeof entry.src === 'string' ? entry.src.trim() : '';
    if (!id) throw new RemotePackError(`${where} has no "id".`);
    if (!src) throw new RemotePackError(`${where} ("${id}") has no "src".`);
    if (seen.has(id)) throw new RemotePackError(`Duplicate item id "${id}" in the pack.`);
    seen.add(id);

    const num = (value: unknown): number | undefined =>
      typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;

    return {
      id,
      name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : id,
      group: typeof entry.group === 'string' && entry.group.trim() ? entry.group.trim() : 'Pack',
      src,
      thumb: typeof entry.thumb === 'string' && entry.thumb.trim() ? entry.thumb.trim() : undefined,
      width: num(entry.width),
      height: num(entry.height),
      hint: typeof entry.hint === 'string' ? entry.hint : undefined,
    };
  });

  const base =
    typeof raw.base === 'string' && raw.base.trim()
      ? resolveAssetUrl(manifestUrl, raw.base.trim())
      : manifestUrl;

  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Clipart pack',
    version: typeof raw.version === 'string' ? raw.version : String(raw.version ?? '1'),
    base,
    items,
    manifestUrl,
  };
}

/** One cache entry per (manifest, version, file): bumping `version` is how a pack is invalidated. */
export function cacheKeyFor(manifest: RemotePackManifest, item: RemotePackItem): string {
  return `${manifest.name}@${manifest.version}::${resolveAssetUrl(manifest.base, item.src)}`;
}

/* ── IndexedDB, with an in-memory fallback for SSR, private mode and tests ─────────── */

interface CacheRecord {
  blob: Blob;
  url: string;
  contentType: string;
  storedAt: number;
}

const memoryAssets = new Map<string, CacheRecord>();
const memoryManifests = new Map<string, unknown>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

const hasIndexedDb = (): boolean => typeof indexedDB !== 'undefined';

function openDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(ASSET_STORE)) db.createObjectStore(ASSET_STORE);
      if (!db.objectStoreNames.contains(MANIFEST_STORE)) db.createObjectStore(MANIFEST_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    // Private mode, a full disk, a hostile browser: the pack still works, it just isn't kept.
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function readStore<T>(store: string, key: string): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) return resolve(null);
        const tx = db.transaction(store, 'readonly');
        const request = tx.objectStore(store).get(key);
        request.onsuccess = () => resolve((request.result as T) ?? null);
        request.onerror = () => resolve(null);
      })
  );
}

function writeStore(store: string, key: string, value: unknown): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve) => {
        if (!db) return resolve();
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      })
  );
}

async function readAsset(key: string): Promise<CacheRecord | null> {
  const fromDb = await readStore<CacheRecord>(ASSET_STORE, key);
  if (fromDb?.blob) return fromDb;
  return memoryAssets.get(key) ?? null;
}

async function writeAsset(key: string, record: CacheRecord): Promise<void> {
  memoryAssets.set(key, record);
  await writeStore(ASSET_STORE, key, record);
}

/* ── fetching ───────────────────────────────────────────────────────────────────────── */

export type FetchLike = typeof fetch;

const corsHint =
  'The pack server must send Access-Control-Allow-Origin for this origin — otherwise the image ' +
  'would taint the canvas and every export would fail. A Cloudflare Worker in front of the folder ' +
  'is the usual fix.';

async function downloadBlob(url: string, fetchImpl: FetchLike): Promise<Blob> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-cache',
      // The point of the exercise: CORS bytes, so a drawn image never taints the canvas.
      referrerPolicy: 'no-referrer',
    });
  } catch (error) {
    throw new RemotePackError(`Could not reach ${url}. ${corsHint}`, error);
  }
  if (!response.ok) {
    throw new RemotePackError(`${url} answered ${response.status} ${response.statusText}.`);
  }
  const blob = await response.blob();
  if (blob.size === 0) throw new RemotePackError(`${url} returned an empty file.`);
  return blob;
}

/** Cache-first: IndexedDB, then the network, then back into IndexedDB. */
export async function loadCachedBlob(
  key: string,
  url: string,
  fetchImpl: FetchLike = fetch
): Promise<{ blob: Blob; cached: boolean }> {
  const hit = await readAsset(key);
  if (hit?.blob) return { blob: hit.blob, cached: true };
  const blob = await downloadBlob(url, fetchImpl);
  await writeAsset(key, {
    blob,
    url,
    contentType: blob.type || 'image/webp',
    storedAt: Date.now(),
  });
  return { blob, cached: false };
}

export function objectUrlFor(blob: Blob): string {
  return typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
    ? URL.createObjectURL(blob)
    : '';
}

/* ── the pack ──────────────────────────────────────────────────────────────────────── */

export interface LoadPackOptions {
  fetchImpl?: FetchLike;
  /** Bearer token for a private Worker; sent as `Authorization` when present. */
  token?: string;
  /** Called as each item resolves — for a progress line in the panel. */
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

async function fetchManifest(
  manifestUrl: string,
  { fetchImpl = fetch, token, signal }: LoadPackOptions
): Promise<RemotePackManifest> {
  // Memory first (SSR, private mode, tests), then IndexedDB. Same shape, so the code below does not
  // care which one answered.
  const cached = memoryManifests.get(manifestUrl) ?? (await readStore<unknown>(MANIFEST_STORE, manifestUrl));
  if (cached) {
    memoryManifests.set(manifestUrl, cached);
    return parseManifest(cached, manifestUrl);
  }

  let response: Response;
  try {
    response = await fetchImpl(manifestUrl, {
      mode: 'cors',
      credentials: 'omit',
      signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch (error) {
    throw new RemotePackError(`Could not reach the pack manifest at ${manifestUrl}. ${corsHint}`, error);
  }
  if (!response.ok) {
    throw new RemotePackError(`The pack manifest answered ${response.status} ${response.statusText}.`);
  }
  const json = (await response.json()) as unknown;
  const manifest = parseManifest(json, manifestUrl);
  memoryManifests.set(manifestUrl, json);
  await writeStore(MANIFEST_STORE, manifestUrl, json);
  return manifest;
}

/**
 * Load a pack: manifest, then every item, each one cache-first.
 *
 * A single missing file does not sink the pack — the item is reported in `failed` and the rest of
 * the set still arrives, because one broken link in a division's Drive folder should not leave a
 * teacher with an empty panel.
 */
export async function loadRemotePack(manifestUrl: string, options: LoadPackOptions = {}): Promise<RemotePack> {
  const manifest = await fetchManifest(manifestUrl, options);
  const items: RemoteClipart[] = [];
  const failed: { id: string; reason: string }[] = [];
  let done = 0;

  for (const item of manifest.items) {
    if (options.signal?.aborted) break;
    try {
      const srcUrl = resolveAssetUrl(manifest.base, item.src);
      const { blob, cached } = await loadCachedBlob(cacheKeyFor(manifest, item), srcUrl, options.fetchImpl);

      let thumbUrl = objectUrlFor(blob);
      if (item.thumb) {
        try {
          const thumbSrcUrl = resolveAssetUrl(manifest.base, item.thumb);
          const thumb = await loadCachedBlob(
            `${cacheKeyFor(manifest, item)}::thumb`,
            thumbSrcUrl,
            options.fetchImpl
          );
          thumbUrl = objectUrlFor(thumb.blob);
        } catch {
          // A missing thumb is not an error: the full image is already in hand.
        }
      }

      items.push({
        ...item,
        url: objectUrlFor(blob),
        thumbUrl,
        width: item.width ?? 512,
        height: item.height ?? 512,
        cached,
      });
    } catch (error) {
      failed.push({ id: item.id, reason: error instanceof Error ? error.message : String(error) });
    }
    done += 1;
    options.onProgress?.(done, manifest.items.length);
  }

  return { manifest, items, failed };
}

/** Give the memory back. Object URLs pin their blobs until they are revoked. */
export function releaseRemotePack(pack: { items: RemoteClipart[] } | null | undefined): void {
  if (!pack) return;
  for (const item of pack.items) {
    for (const url of new Set([item.url, item.thumbUrl])) {
      if (url.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    }
  }
}

/** What a pack item turns into when it is dropped on the page: flat, proportional, no contour stack. */
export function remoteClipartInsertOptions(item: RemoteClipart, width = 220) {
  return {
    name: item.name,
    width,
    height: Math.round((width * item.height) / Math.max(1, item.width)),
    objectFit: 'contain' as const,
    aspectRatioLocked: true,
    borderWidth: 0,
    isSticker: false,
  };
}

/* ── housekeeping ──────────────────────────────────────────────────────────────────── */

/** Everything the cache is holding, for a settings screen that offers "clear downloaded packs". */
export async function readCacheStats(): Promise<{ assets: number; bytes: number }> {
  const db = await openDb();
  if (!db) {
    let bytes = 0;
    for (const record of memoryAssets.values()) bytes += record.blob.size;
    return { assets: memoryAssets.size, bytes };
  }
  return new Promise((resolve) => {
    const tx = db.transaction(ASSET_STORE, 'readonly');
    const store = tx.objectStore(ASSET_STORE);
    let assets = 0;
    let bytes = 0;
    const cursor = store.openCursor();
    cursor.onsuccess = () => {
      const entry = cursor.result;
      if (!entry) return resolve({ assets, bytes });
      assets += 1;
      const record = entry.value as CacheRecord;
      bytes += record?.blob?.size ?? 0;
      entry.continue();
    };
    cursor.onerror = () => resolve({ assets, bytes });
  });
}

export async function clearAssetCache(): Promise<void> {
  memoryAssets.clear();
  memoryManifests.clear();
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction([ASSET_STORE, MANIFEST_STORE], 'readwrite');
    tx.objectStore(ASSET_STORE).clear();
    tx.objectStore(MANIFEST_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
}

/** Test seam: the check script needs a clean slate between cases. */
export function __resetRemoteAssetCacheForTests(): void {
  memoryAssets.clear();
  memoryManifests.clear();
  dbPromise = null;
}
