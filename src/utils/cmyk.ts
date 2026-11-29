/**
 * sRGB → CMYK, with ink limiting.
 *
 * A tarp shop's RIP converts whatever RGB it is given, using whatever profile it happens to have loaded, on the
 * assumption that the file is sRGB. Send it DeviceCMYK and the conversion has already happened, in the open, with an explicit heuristic and a
 * numeric total-ink ceiling. These values are not derived from a printer profile and do not guarantee colour
 * appearance or safe ink behaviour for every printer, ink, or substrate.
 *
 * **What this is:** a black-generation conversion (GCR) with a total-area-coverage limit. Neutrals become
 * black-only, so small type and thin rules sit on one plate and cannot fringe; saturated colours keep their
 * own plates; anything over the ink limit is pulled back toward the paper, where a banner can actually hold it.
 *
 * **What this is not:** an ICC colour transform. There is no CMYK profile in a browser to transform *into*, so
 * no honest ΔE can be quoted and none is. What the conversion guarantees is the two things a print shop cares
 * about most: the numbers are already CMYK, and the total ink is inside the material's limit. A shop that wants
 * profile-exact colour still needs its own RIP pass; a shop that just hits Print gets predictable colour
 * instead of a guess.
 *
 * `docs/cmyk-print.md`.
 */

export interface Cmyk {
  /** 0–1 coverage per plate. */
  c: number;
  m: number;
  y: number;
  k: number;
}

/**
 * How many pixels one CMYK export may allocate. Four plates per pixel is twice the memory of an RGB canvas, and
 * this is a machine that also has the editor open in it.
 */
export const CMYK_MAX_PIXELS = 16_000_000;

/** Total area coverage a coated sheet tolerates. */
export const PAPER_TAC = 3.0;
/** What frontlit PVC on eco-solvent reliably holds without pooling or drying badly. */
export const BANNER_TAC = 2.8;

/**
 * Where black starts to take over and how hard.
 *
 * A pure "K = min(CMY)" conversion turns every shadow into a single black plate, which is clean for text and flat
 * for photographs; a pure "K = 0" conversion builds black out of three inks, which is muddy and drinks ink.
 * `BLACK_START` leaves light and mid tones in CMY and brings K in only in the last third of the density range.
 */
const BLACK_START = 0.3;

// A colour that is not a number is not a colour; treat it as paper (no ink) rather than letting NaN travel
// into a PDF stream, where it would become whatever the encoder makes of it.
const clamp01 = (value: number): number =>
  Number.isFinite(value) ? (value < 0 ? 0 : value > 1 ? 1 : value) : 0;

/** How much of a colour is turned into a black plate, before the ink limit is considered. */
export function blackComponent(c: number, m: number, y: number): number {
  const min = Math.min(c, m, y);
  if (min <= BLACK_START) return 0;
  return ((min - BLACK_START) / (1 - BLACK_START)) * min;
}

/** Total ink coverage, as a fraction of the sheet (300 % = 3). */
export function totalInk(ink: Cmyk): number {
  return ink.c + ink.m + ink.y + ink.k;
}

/**
 * Convert one sRGB colour to CMYK, honouring a total-ink ceiling.
 *
 * The clamp scales the chromatic plates only. Black is what gives the colour its depth and what text needs to
 * stay sharp, so it survives; what gives way is the colour that was sitting on top of it.
 */
export function rgbToCmyk(r: number, g: number, b: number, tacLimit = PAPER_TAC): Cmyk {
  if (![r, g, b].every(Number.isFinite)) return { c: 0, m: 0, y: 0, k: 0 };
  const c0 = 1 - clamp01(r);
  const m0 = 1 - clamp01(g);
  const y0 = 1 - clamp01(b);
  // A neutral is built from the black plate and nothing else: four-plate greys fringe on small type and drink
  // ink for no gain, which is the one CMYK mistake every designer makes once.
  const isNeutral = Math.max(c0, m0, y0) - Math.min(c0, m0, y0) <= 1 / 255;
  const k = isNeutral ? Math.min(c0, m0, y0) : blackComponent(c0, m0, y0);
  let c = Math.max(0, c0 - k);
  let m = Math.max(0, m0 - k);
  let y = Math.max(0, y0 - k);
  const limit = Math.max(0, tacLimit);

  let total = c + m + y + k;
  if (total > limit) {
    const room = limit - k;
    if (room <= 0) {
      // Black alone already fills the budget — the colour has to lose its black to keep any hue at all.
      const blackOnly = Math.min(k, limit);
      return { c: 0, m: 0, y: 0, k: blackOnly };
    }
    const scale = room / (c + m + y);
    c *= scale;
    m *= scale;
    y *= scale;
    total = c + m + y + k;
    if (total > limit + 1e-9) {
      // Only reachable through floating-point drift on an absurd limit; clamp to be certain.
      const extra = total - limit;
      const t = Math.max(1e-9, c + m + y);
      c = Math.max(0, c - (extra * c) / t);
      m = Math.max(0, m - (extra * m) / t);
      y = Math.max(0, y - (extra * y) / t);
    }
  }
  return { c, m, y, k };
}

/** sRGB hex (`#rrggbb`) → CMYK. */
export function hexToCmyk(hex: string, tacLimit = PAPER_TAC): Cmyk {
  const { r, g, b } = hexToRgb(hex);
  return rgbToCmyk(r / 255, g / 255, b / 255, tacLimit);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace('#', '').trim();
  const full =
    value.length === 3
      ? value
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : value.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return Number.isFinite(num)
    ? { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
    : { r: 0, g: 0, b: 0 };
}

/** The way a print ticket writes it: `C0 M100 Y81 K11`. */
export function cmykLabel(ink: Cmyk): string {
  const pct = (v: number) => Math.round(clamp01(v) * 100);
  return `C${pct(ink.c)} M${pct(ink.m)} Y${pct(ink.y)} K${pct(ink.k)}`;
}

/** Total ink, printed the way a shop says it: `192 %`. */
export function tacLabel(ink: Cmyk): string {
  return `${Math.round(totalInk(ink) * 100)} %`;
}

/** The ink as 8-bit plates, which is what a DeviceCMYK image stream carries. */
export function cmykBytes(ink: Cmyk): [number, number, number, number] {
  return [
    Math.round(clamp01(ink.c) * 255),
    Math.round(clamp01(ink.m) * 255),
    Math.round(clamp01(ink.y) * 255),
    Math.round(clamp01(ink.k) * 255),
  ];
}

/**
 * The ink limit a page should be converted at: banners are printed on uncoated PVC and cannot take a sheet's
 * worth of ink; paper can.
 */
export function tacLimitFor(page: { pxPerInch?: number }): number {
  const perIn = page.pxPerInch ?? 96;
  return perIn < 96 ? BANNER_TAC : PAPER_TAC;
}

/** A rough RGB preview of a CMYK build — for showing a swatch, not for proofing colour. */
export function cmykToCss(ink: Cmyk): string {
  const r = Math.round(255 * (1 - Math.min(1, ink.c + ink.k)));
  const g = Math.round(255 * (1 - Math.min(1, ink.m + ink.k)));
  const b = Math.round(255 * (1 - Math.min(1, ink.y + ink.k)));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Convert one page's pixels to CMYK plates, honouring the material's ink limit. */
export function canvasToCmyk(
  image: ImageData,
  tacLimit: number
): { data: Uint8Array; maxInk: number } {
  const { width, height, data: rgba } = image;
  const out = new Uint8Array(width * height * 4);
  let maxInk = 0;
  for (let i = 0, o = 0; i < rgba.length; i += 4, o += 4) {
    const alpha = rgba[i + 3] / 255;
    // Composite on white: a PDF image has no alpha, and paper is what shows through.
    const r = (rgba[i] * alpha + 255 * (1 - alpha)) / 255;
    const g = (rgba[i + 1] * alpha + 255 * (1 - alpha)) / 255;
    const b = (rgba[i + 2] * alpha + 255 * (1 - alpha)) / 255;
    const ink = rgbToCmyk(r, g, b, tacLimit);
    const [c, m, y, k] = cmykBytes(ink);
    out[o] = c;
    out[o + 1] = m;
    out[o + 2] = y;
    out[o + 3] = k;
    const total = totalInk(ink);
    if (total > maxInk) maxInk = total;
  }
  return { data: out, maxInk };
}
