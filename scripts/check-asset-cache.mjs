/**
 * The remote clipart pack loader, held to the three promises it makes.
 *
 *   1. **A bad manifest fails loudly, once.** Every field is validated at parse time, with the item
 *      index in the message — not later, as a broken tile in a panel.
 *
 *   2. **Cached means no network.** The second load of a pack must not touch `fetch` at all. That is
 *      the whole point of the IndexedDB layer: a classroom with one bar of signal still gets its
 *      clippings.
 *
 *   3. **Bytes, not remote URLs.** Every download goes through a CORS request and lands in a Blob; the
 *      panel then draws an object URL. A cross-origin image without CORS taints `<canvas>` and throws
 *      on export, so this is the difference between "works" and "works until someone exports".
 *
 * Node has no IndexedDB, which is exactly why `remoteAssetCache` falls back to an in-memory map with
 * the same shape: this script exercises the real code paths, not a mock of them.
 *
 *   npm run check:cache
 */
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';

const checks = [];
const check = (name, condition, detail = '') => {
  const ok = Boolean(condition);
  checks.push({ name, ok, detail });
  return ok;
};

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const cache = await server.ssrLoadModule('/src/utils/remoteAssetCache.ts');
await server.close();

const {
  parseManifest,
  resolveAssetUrl,
  cacheKeyFor,
  loadRemotePack,
  remoteClipartInsertOptions,
  __resetRemoteAssetCacheForTests,
  RemotePackError,
} = cache;

const MANIFEST_URL = 'https://cdn.example.edu/packs/school/v2/manifest.json';
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

/* ── 1. manifests ───────────────────────────────────────────────────────────── */

const good = {
  name: 'Division of Aklan Clipart',
  version: '2026.11',
  base: './art/',
  items: [
    { id: 'spark-gold', name: 'Gold Spark', group: 'Corners', src: 'spark-gold.webp', width: 512, height: 512 },
    { id: 'rule-gold', group: 'Dividers', src: 'rule-gold.webp', thumb: 'thumbs/rule-gold.webp', width: 1200, height: 120 },
  ],
};
const manifest = parseManifest(good, MANIFEST_URL);

check('a pack manifest parses', manifest.items.length === 2);
check('the base resolves against the manifest URL', manifest.base === 'https://cdn.example.edu/packs/school/v2/art/');
check('an unnamed item falls back to its id', manifest.items[1].name === 'rule-gold');
check('a missing group falls back to "Pack"', parseManifest({ items: [{ id: 'x', src: 'x.webp' }] }, MANIFEST_URL).items[0].group === 'Pack');
check(
  'a manifest without items is refused',
  throws(() => parseManifest({ name: 'empty', items: [] }, MANIFEST_URL)),
  'expected a RemotePackError',
);
check(
  'an item without a src is refused, by index',
  (() => {
    try {
      parseManifest({ items: [{ id: 'a', src: 'a.webp' }, { id: 'b' }] }, MANIFEST_URL);
      return false;
    } catch (error) {
      return error instanceof RemotePackError && error.message.includes('items[1]');
    }
  })(),
);
check('duplicate ids are refused', throws(() => parseManifest({ items: [{ id: 'a', src: 'a.webp' }, { id: 'a', src: 'b.webp' }] }, MANIFEST_URL)));
check(
  'a non-JSON payload is refused',
  throws(() => parseManifest('not a manifest', MANIFEST_URL)),
);

/* ── 2. URL shapes ──────────────────────────────────────────────────────────── */

const base = 'https://cdn.example.edu/packs/school/v2/art/';
check('a relative path joins the base', resolveAssetUrl(base, 'a/b.webp') === 'https://cdn.example.edu/packs/school/v2/art/a/b.webp');
check('an absolute URL is left alone', resolveAssetUrl(base, 'https://other.example/x.webp') === 'https://other.example/x.webp');
check('a protocol-relative URL is left alone', resolveAssetUrl(base, '//other.example/x.webp') === '//other.example/x.webp');
check('a root-relative path keeps the origin', resolveAssetUrl(base, '/shared/x.webp') === 'https://cdn.example.edu/shared/x.webp');
check('a base without a trailing slash still joins', resolveAssetUrl('https://h.example/p/manifest.json', 'x.webp') === 'https://h.example/p/x.webp');

/* ── 3. cache keys ──────────────────────────────────────────────────────────── */

const keyA = cacheKeyFor(manifest, manifest.items[0]);
const keyB = cacheKeyFor({ ...manifest, version: '2027.01' }, manifest.items[0]);
check('a cache key names the pack, version and file', keyA.includes('@2026.11::') && keyA.endsWith('spark-gold.webp'), keyA);
check('a version bump changes the key', keyA !== keyB);
check('the same item keys the same way twice', keyA === cacheKeyFor(manifest, manifest.items[0]));

/* ── 4. loading, caching and failure ───────────────────────────────────────── */

const webpBytes = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]);
const respond = (body, { ok = true, status = 200, type = 'image/webp' } = {}) => ({
  ok,
  status,
  statusText: ok ? 'OK' : 'Not Found',
  blob: async () => new Blob([body], { type }),
  json: async () => body,
});

let calls = [];
const makeFetch = ({ failOn = [] } = {}) =>
  async (url, init = {}) => {
    calls.push({ url, init });
    if (failOn.some((fragment) => url.includes(fragment))) return respond('', { ok: false, status: 404 });
    if (url.endsWith('manifest.json')) return respond(good, { type: 'application/json' });
    return respond(webpBytes);
  };

__resetRemoteAssetCacheForTests();
calls = [];
const first = await loadRemotePack(MANIFEST_URL, { fetchImpl: makeFetch() });

check('the pack loads every item', first.items.length === 2, `${first.items.length}`);
check('nothing failed', first.failed.length === 0);
check('the manifest is fetched once', calls.filter((c) => c.url.endsWith('manifest.json')).length === 1);
check(
  'every download is a CORS request',
  calls.filter((c) => !c.url.endsWith('manifest.json')).every((c) => c.init.mode === 'cors'),
  calls.map((c) => c.init?.mode).join(','),
);
check(
  'downloads do not send credentials',
  calls.every((c) => c.init.credentials === 'omit'),
);
check('the first load is not from the cache', first.items.every((item) => item.cached === false));
check('each item carries an object URL', first.items.every((item) => typeof item.url === 'string' && item.url.length > 0));
check('a thumb is fetched when the manifest names one', calls.some((c) => c.url.endsWith('thumbs/rule-gold.webp')));
check(
  'the thumb and the full image are different URLs',
  first.items[1].thumbUrl !== first.items[1].url,
);

calls = [];
const second = await loadRemotePack(MANIFEST_URL, { fetchImpl: makeFetch() });
check('a second load makes no requests at all', calls.length === 0, `${calls.length} request(s)`);
check('a second load reports itself as cached', second.items.every((item) => item.cached === true));
check('the cached pack is the same size', second.items.length === first.items.length);

__resetRemoteAssetCacheForTests();
calls = [];
const partial = await loadRemotePack(MANIFEST_URL, { fetchImpl: makeFetch({ failOn: ['spark-gold.webp'] }), manifestUrl: MANIFEST_URL });
check('one broken file does not sink the pack', partial.items.length === 1 && partial.failed.length === 1, `${partial.items.length} ok / ${partial.failed.length} failed`);
check('the failure names the item', partial.failed[0]?.id === 'spark-gold', partial.failed[0]?.reason);

__resetRemoteAssetCacheForTests();
const unreachable = await loadRemotePack('https://cdn.example.edu/packs/missing/manifest.json', {
  fetchImpl: async () => respond('', { ok: false, status: 404 }),
}).then(
  () => null,
  (error) => error,
);
check('an unreachable manifest throws a readable error', unreachable instanceof RemotePackError, String(unreachable));

__resetRemoteAssetCacheForTests();
const cors = await loadRemotePack(MANIFEST_URL, {
  fetchImpl: async (url) => {
    if (url.endsWith('manifest.json')) return respond(good, { type: 'application/json' });
    throw new TypeError('Failed to fetch');
  },
});
check('a CORS failure is explained, not just swallowed', /Access-Control-Allow-Origin/.test(cors.failed[0]?.reason ?? ''), cors.failed[0]?.reason);

/* ── 4b. the demo pack that ships ──────────────────────────────────────────── */
//
// `?pack=/packs/demo/manifest.json` is the documented way to see the loader work. It has to parse,
// resolve to files that exist, and never drift from the kit it points at.

const demoUrl = '/packs/demo/manifest.json';
const demo = parseManifest(JSON.parse(readFileSync('public/packs/demo/manifest.json', 'utf8')), demoUrl);
check('the demo pack parses', demo.items.length === 6, `${demo.items.length}`);
check('the demo pack resolves inside the shipped kit', demo.base.endsWith('/assets/cliparts/school/'), demo.base);

const demoMissing = demo.items.flatMap((item) =>
  [item.src, item.thumb]
    .filter(Boolean)
    .map((path) => resolveAssetUrl(demo.base, path))
    .map((url) => url.replace(/^https?:\/\/[^/]+/, ''))
    .map((path) => `public${path}`)
    .filter((path) => !existsSync(path))
);
check('every demo file exists in the repo', demoMissing.length === 0, demoMissing.join(', '));

/* ── 5. what a pack item inserts as ────────────────────────────────────────── */

const options = remoteClipartInsertOptions(first.items[1]);
check('a pack item inserts flat', options.isSticker === false);
check('a pack item keeps its own aspect', options.width === 220 && options.height === 22, `${options.width}×${options.height}`);
check('a pack item asks for no sticker outline', !('stickerOutlineWidth' in options));
check('a pack item is contained, not stretched', options.objectFit === 'contain');

/* ── report ────────────────────────────────────────────────────────────────── */

const failed = checks.filter((entry) => !entry.ok);
const passed = checks.length - failed.length;

if (failed.length > 0) {
  console.error(`\n${failed.length} asset-cache check(s) failed:\n`);
  for (const entry of failed) console.error(`  ✗ ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`);
  console.error(`\n${passed} passed, ${failed.length} failed\n`);
  process.exit(1);
}

console.log(`\nAll ${passed} asset-cache checks passed.\n`);
