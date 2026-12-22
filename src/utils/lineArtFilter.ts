/**
 * Clean Line Art and Hand-Drawn Doodle — an offline pixel engine, and the bitmap it derives.
 *
 * Two presets cannot be a CSS chain: an XDoG-style colour-dodge line pass reads its own pixels,
 * so it lives here instead, as a pure Canvas 2D loop over `ImageData`. Nothing in this file touches
 * the document — it takes a source (a URL or an image already in memory) and returns a *derived*
 * bitmap, which both renderers draw in place of the photograph. `el.src` is never rewritten; the
 * original stays under the effect, exactly like a tone slider, so the look can be changed, tuned or
 * switched off without ever having taken the photo away.
 *
 * **One engine, two surfaces.** The screen renderer (`ElementRenderer`) asks for a data URL at
 * `PREVIEW_MAX_SIDE`; the exporter (`canvasRenderer.drawImageElement`) asks for the canvas at
 * `EXPORT_MAX_SIDE`. Both run the same `stylizePixels`, so the sheet matches the page. The blur
 * radius scales with the bitmap's own size (`blurRadiusFor`), which is what keeps a 1000 px preview
 * and an 1800 px export looking like the same drawing rather than the same code.
 *
 * **Cache.** Deriving costs a downscale, a readback and a full pass over the pixels; dragging a
 * slider would pay it every tick without one. `getStylizedCanvas` memoises by source + parameters +
 * target size, keeps the total budget to a few dozen megabytes of RGBA, and hands the *same* canvas
 * back to every caller — the exporter draws it directly, the preview encodes it once to a data URL.
 *
 * Zero dependencies by design: this runs in a service worker's worth of nothing, in the tab, at
 * whatever moment the user asks for it, with no network and no worker to boot.
 */
/** The two presets this engine paints. Everything else is a CSS chain (`buildImageCssFilter`). */
export type PixelEffectPreset = 'line-art' | 'doodle';

/** A derived bitmap may carry no line pass at all — only posterize, halftone or duotone. */
export type DerivedPreset = PixelEffectPreset | 'none';

export interface PhotoPixelOptions {
  /** 0–100 halftone dot screen. */
  halftone?: number;
  /** 0 off, 2–8 posterize levels. */
  posterize?: number;
  /** Map luminance between two colours. */
  duotone?: { dark: string; light: string };
}

export interface StylizeOptions extends PhotoPixelOptions {
  preset: DerivedPreset;
  /** 0–100. Drives the blur radius: high detail = a tight, crisp pass; low = a softer wash. */
  lineDetail: number;
  /** 0–100. Drives the ink curve: high strength = darker lines, whiter paper. */
  lineStrength: number;
  /** Knock the paper out — near-white becomes transparent alpha, ink becomes opaque black. */
  knockoutWhite: boolean;
  /** Longest edge of the derived bitmap. The preview and the export use different caps. */
  maxSide: number;
}

/** What the screen renderer derives — the size the canvas you are looking at actually is. */
export const PREVIEW_MAX_SIDE = 1000;
/** What the exporter derives — 300 DPI of a printed sheet lands here for most documents. */
export const EXPORT_MAX_SIDE = 1800;

const clamp = (value: number, low: number, high: number): number =>
  value < low ? low : value > high ? high : value;

/** Hermite smoothstep — the "smooth" in the ink curve: no banding, no hard step. */
const smoothstep = (lo: number, hi: number, x: number): number => {
  if (hi <= lo) return x >= hi ? 1 : 0;
  const t = clamp((x - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * The box-blur radius for a detail level, on a bitmap of this size.
 *
 * `lineDetail` maps to 1–8 px *at a 1000 px reference*, then scales with the bitmap's own longest
 * edge — so the preview at 1000 and the export at 1800 blur by the same fraction of the drawing,
 * and a small source (never upscaled) still gets a radius it can use. Capped at 16 px so a huge
 * export cannot wander off into a blur the preview never showed.
 */
export function blurRadiusFor(lineDetail: number, width: number, height: number): number {
  const base = 1 + (clamp(lineDetail, 0, 100) / 100) * 7;
  const scale = Math.max(width, height) / 1000;
  return Math.max(1, Math.min(16, Math.round(base * scale)));
}

/* ── the blur: two separable box passes, which read as a Gaussian for a fraction of the cost ────── */

function blurAxis(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number,
  horizontal: boolean
): void {
  const length = horizontal ? width : height;
  const lines = horizontal ? height : width;
  const step = horizontal ? 1 : width;
  const window = radius * 2 + 1;
  for (let line = 0; line < lines; line++) {
    const base = horizontal ? line * width : line;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += src[base + clamp(k, 0, length - 1) * step];
    }
    for (let i = 0; i < length; i++) {
      dst[base + i * step] = sum / window;
      sum +=
        src[base + clamp(i + radius + 1, 0, length - 1) * step] -
        src[base + clamp(i - radius, 0, length - 1) * step];
    }
  }
}

function boxBlur2(
  src: Float32Array,
  tmp: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number
): void {
  blurAxis(src, tmp, width, height, radius, true);
  blurAxis(tmp, dst, width, height, radius, false);
  blurAxis(dst, tmp, width, height, radius, true);
  blurAxis(tmp, dst, width, height, radius, false);
}

/* ── a little noise, for the doodle's wandering pen ─────────────────────────────────────────────── */

function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2654435761)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/** Smooth value noise on an integer lattice — deterministic, so preview and export wobble alike. */
function valueNoise(x: number, y: number, cell: number, seed: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash2(x0, y0, seed) + (hash2(x0 + 1, y0, seed) - hash2(x0, y0, seed)) * sx;
  const bottom = hash2(x0, y0 + 1, seed) + (hash2(x0 + 1, y0 + 1, seed) - hash2(x0, y0 + 1, seed)) * sx;
  return top + (bottom - top) * sy;
}

function sampleBilinear(a: Float32Array, width: number, height: number, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const xa = clamp(x0, 0, width - 1);
  const xb = clamp(x0 + 1, 0, width - 1);
  const ya = clamp(y0, 0, height - 1);
  const yb = clamp(y0 + 1, 0, height - 1);
  const top = a[ya * width + xa] + (a[ya * width + xb] - a[ya * width + xa]) * fx;
  const bottom = a[yb * width + xa] + (a[yb * width + xb] - a[yb * width + xa]) * fx;
  return top + (bottom - top) * fy;
}

/* ── the pass itself ───────────────────────────────────────────────────────────────────────────── */

export interface StylizeParams extends PhotoPixelOptions {
  preset: DerivedPreset;
  lineDetail: number;
  lineStrength: number;
  knockoutWhite: boolean;
}

/** Parses #rgb or #rrggbb; anything else is treated as mid grey. */
function parseHexColour(hex: string | undefined): [number, number, number] {
  const clean = (hex || '').trim().replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return [128, 128, 128];
  const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
  const r = n(0);
  const g = n(2);
  const b = n(4);
  if ([r, g, b].some((v) => Number.isNaN(v))) return [128, 128, 128];
  return [r, g, b];
}

/**
 * Posterize, halftone and duotone — pure RGBA pass, used by both the editor preview and the export.
 * Run after the line pass so a drawing can also be posterized or duotoned.
 */
export function applyPhotoPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  opts: PhotoPixelOptions
): void {
  if (width <= 0 || height <= 0) return;
  const levels = Math.max(0, Math.min(8, Math.round(opts.posterize ?? 0)));
  const halftone = Math.max(0, Math.min(100, opts.halftone ?? 0));
  const duotone = opts.duotone;
  if (levels < 2 && halftone <= 0 && !duotone) return;
  const dark = duotone ? parseHexColour(duotone.dark) : null;
  const light = duotone ? parseHexColour(duotone.light) : null;
  const cell = Math.max(3, Math.round(10 - (halftone / 100) * 6));
  const strength = halftone / 100;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      if (data[p + 3] === 0) continue;
      let r = data[p];
      let g = data[p + 1];
      let b = data[p + 2];
      if (levels >= 2) {
        const q = (v: number) => Math.round((Math.round((v / 255) * (levels - 1)) / (levels - 1)) * 255);
        r = q(r);
        g = q(g);
        b = q(b);
      }
      if (dark && light) {
        const lum = Math.max(0, Math.min(1, (0.299 * r + 0.587 * g + 0.114 * b) / 255));
        r = Math.round(dark[0] + (light[0] - dark[0]) * lum);
        g = Math.round(dark[1] + (light[1] - dark[1]) * lum);
        b = Math.round(dark[2] + (light[2] - dark[2]) * lum);
      }
      if (halftone > 0) {
        const cx = Math.floor(x / cell) * cell + cell / 2;
        const cy = Math.floor(y / cell) * cell + cell / 2;
        const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const radius = (1 - lum) * cell * 0.62 * strength;
        const dot = dist <= radius;
        r = Math.round(r * (1 - strength) + (dot ? 17 : 255) * strength);
        g = Math.round(g * (1 - strength) + (dot ? 24 : 255) * strength);
        b = Math.round(b * (1 - strength) + (dot ? 39 : 255) * strength);
      }
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = b;
    }
  }
}

/**
 * Stylise one RGBA buffer in place. Pure: no canvas, no DOM, no document — which is why the check
 * script can run it in Node against synthetic pictures and assert what the pass actually does.
 *
 * The line-art pass, in the order the spec fixes it:
 *   1. luminance (`0.299R + 0.587G + 0.114B`), original alpha kept aside;
 *   2. an inverted copy, blurred by two separable box passes at `blurRadiusFor(lineDetail, …)`;
 *   3. colour dodge — `min(255, gray * 255 / max(1, 255 - blurredInv))`, which blows every flat area
 *      to white and leaves only the edges standing;
 *   4. a smooth ink curve driven by `lineStrength`, so the paper pushes cleanly to 255 and the edges
 *      darken crisply instead of stepping;
 *   5. with `knockoutWhite`, the ink is written as black with alpha `(255 - ink) / 255` — the paper
 *      becomes a hole and the drawing can sit straight on a coloured frame.
 *
 * The doodle is the same pass with a pen in it: a slow noise lifts and drops the paper's own grey
 * (uneven line weight) and the blur is sampled a couple of pixels off the grid (the line wanders),
 * on a softer curve, because a pencil does not cut as clean as a technical pen.
 */
export function stylizePixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: StylizeParams
): void {
  const count = width * height;
  if (count <= 0) return;
  if (params.preset === 'none') {
    applyPhotoPixels(data, width, height, params);
    return;
  }
  const doodle = params.preset === 'doodle';
  const seed = doodle ? 0x5eed : 0;
  const paperCell = Math.max(5, Math.round(Math.min(width, height) / 32));

  const gray = new Float32Array(count);
  const alpha = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const p = i * 4;
    alpha[i] = data[p + 3];
    let g = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    if (doodle) {
      const x = i % width;
      const y = (i / width) | 0;
      g += (valueNoise(x, y, paperCell, seed) - 0.5) * 11;
    }
    gray[i] = g < 0 ? 0 : g > 255 ? 255 : g;
  }

  const inverted = new Float32Array(count);
  for (let i = 0; i < count; i++) inverted[i] = 255 - gray[i];

  const blurred = new Float32Array(count);
  const scratch = new Float32Array(count);
  boxBlur2(inverted, scratch, blurred, width, height, blurRadiusFor(params.lineDetail, width, height));

  const strength = clamp(params.lineStrength, 0, 100) / 100;
  // The ink curve: a smoothstep whose window slides and narrows with strength — more strength pulls
  // the window up (more of the midtones go black) and sharpens it (edges stop being grey).
  const lo = (doodle ? 0.26 : 0.3) + (doodle ? 0.22 : 0.25) * strength;
  const hi = lo + (doodle ? 0.56 - 0.18 * strength : 0.5 - 0.22 * strength);

  const wander = doodle ? 2.6 : 0;
  const wanderCell = Math.max(5, Math.round(Math.min(width, height) / 24));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let wash = blurred[i];
      if (wander > 0) {
        const ox = (valueNoise(x, y, wanderCell, seed + 7) - 0.5) * 2 * wander;
        const oy = (valueNoise(x, y, wanderCell, seed + 13) - 0.5) * 2 * wander;
        wash = sampleBilinear(blurred, width, height, x + ox, y + oy);
      }
      const dodge = Math.min(255, (gray[i] * 255) / Math.max(1, 255 - wash));
      const ink = Math.round(255 * smoothstep(lo, hi, dodge / 255));
      const p = i * 4;
      if (params.knockoutWhite) {
        // Ink, not paper: black where the line is, transparent where the page was. Source alpha is
        // kept as a ceiling, so a picture that already had a hole in it does not gain ink in it.
        data[p] = 0;
        data[p + 1] = 0;
        data[p + 2] = 0;
        data[p + 3] = Math.round(alpha[i] * ((255 - ink) / 255));
      } else {
        data[p] = ink;
        data[p + 1] = ink;
        data[p + 2] = ink;
        data[p + 3] = alpha[i];
      }
    }
  }
  applyPhotoPixels(data, width, height, params);
}

/**
 * Derive the bitmap for one picture: downscale so the longest edge is at most `maxSide`, run the
 * pass, hand the canvas back. Never upscales — a small source stays small, and the radius formula
 * accounts for that, so the effect looks the same rather than merely running at the same size.
 */
export function renderStylizedCanvas(
  img: HTMLImageElement | HTMLCanvasElement,
  opts: StylizeOptions
): HTMLCanvasElement {
  const naturalWidth = (img as HTMLImageElement).naturalWidth || img.width;
  const naturalHeight = (img as HTMLImageElement).naturalHeight || img.height;
  const longest = Math.max(naturalWidth, naturalHeight);
  const scale = longest > opts.maxSide ? opts.maxSide / longest : 1;
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.drawImage(img, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  stylizePixels(pixels.data, width, height, opts);
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

/* ── the derived-bitmap cache ──────────────────────────────────────────────────────────────────── */

interface CacheEntry {
  canvas: HTMLCanvasElement;
  dataUrl?: string;
  pixels: number;
}

/**
 * Budget, in pixels, for every derived bitmap at once. One 1800² export bitmap is 13 MB of RGBA, so
 * the cache holds what a working session needs and evicts the oldest first — never the one just
 * asked for. Keyed by source *and* parameters *and* target size: a slider tick is a new key, which
 * is the point (the old look stays instant while the new one is computed).
 */
const MAX_CACHE_PIXELS = 12_000_000;
const cache = new Map<string, CacheEntry>();

const cacheKey = (src: string, opts: StylizeOptions): string =>
  `${opts.preset}|${opts.lineDetail}|${opts.lineStrength}|${opts.knockoutWhite ? 1 : 0}|${opts.posterize ?? 0}|${opts.halftone ?? 0}|${opts.duotone ? `${opts.duotone.dark}:${opts.duotone.light}` : ''}|${opts.maxSide}|${src}`;

function cachePut(key: string, entry: CacheEntry): void {
  cache.delete(key);
  cache.set(key, entry);
  let total = 0;
  for (const value of cache.values()) total += value.pixels;
  while (total > MAX_CACHE_PIXELS && cache.size > 1) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    const evicted = cache.get(oldest.value);
    cache.delete(oldest.value);
    if (evicted) total -= evicted.pixels;
  }
}

function cacheGet(key: string): CacheEntry | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  // Refresh recency so the picture being edited is the last one evicted.
  cache.delete(key);
  cache.set(key, hit);
  return hit;
}

/** Drop every derived bitmap. For tests; the app never needs it (the cache is the memory). */
export function clearStylizedBitmapCache(): void {
  cache.clear();
}

/** Decode a source the way the exporter does: CORS-clean for anything that is not already local. */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * The derived bitmap for a source, memoised. Resolves `null` when the source cannot be decoded —
 * callers fall back to the photograph itself, because a filter that breaks a picture is worse than
 * a filter that did not run.
 */
export async function getStylizedCanvas(
  src: string,
  opts: StylizeOptions
): Promise<HTMLCanvasElement | null> {
  if (!src) return null;
  const key = cacheKey(src, opts);
  const hit = cacheGet(key);
  if (hit) return hit.canvas;
  const img = await loadImage(src);
  if (!img) return null;
  const canvas = renderStylizedCanvas(img, opts);
  if (!canvas.width || !canvas.height) return canvas;
  cachePut(key, { canvas, pixels: canvas.width * canvas.height });
  return canvas;
}

/**
 * The same bitmap as a data URL, for the `<img>` the screen renderer already positions, clips and
 * turns. Encoded once per key; a second picture with the same look reuses the string.
 */
export async function getStylizedDataUrl(
  src: string,
  opts: StylizeOptions
): Promise<string | null> {
  if (!src) return null;
  const key = cacheKey(src, opts);
  const canvas = await getStylizedCanvas(src, opts);
  if (!canvas) return null;
  const entry = cacheGet(key);
  if (!entry) return null;
  if (entry.dataUrl) return entry.dataUrl;
  try {
    entry.dataUrl = canvas.toDataURL('image/png');
  } catch {
    // A tainted canvas throws rather than answering; the caller shows the photograph instead.
    return null;
  }
  return entry.dataUrl;
}
