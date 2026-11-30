/**
 * Heuristic sRGB → CMYK conversion with a software total-area-coverage (TAC) ceiling.
 *
 * This creates untagged DeviceCMYK values using a simple black-generation curve. It does not use a printer
 * profile, embed an ICCBased colour space or OutputIntent, or predict how a particular RIP, ink set, press,
 * or substrate will reproduce the design. A numeric TAC ceiling is a software limit, not a validated press
 * or material specification.
 *
 * Neutral colours are built on the K plate alone to reduce four-plate registration fringes. Chromatic colours
 * use a simple black-generation curve, and their chromatic plates are reduced when the configured TAC ceiling
 * is exceeded. These choices do not guarantee colour fidelity or safe production settings for every print shop.
 *
 * Treat the RGB swatch as an approximation, not a soft proof. Confirm DeviceCMYK handling and TAC requirements
 * with the receiving print shop, and request a proof or test print when colour matters.
 *
 * See `docs/cmyk-print.md`.
 */

export interface Cmyk {
  /** 0–1 coverage per plate. */
  c: number;
  m: number;
  y: number;
  k: number;
}

/**
 * Maximum raster pixels in one CMYK export page. Four 8-bit plates are emitted in 128-row batches;
 * the rendered canvas and accumulated compressed page data still occupy memory during export.
 */
export const CMYK_MAX_PIXELS = 48_000_000;

/** Default numeric TAC ceiling for paper exports; confirm the receiving shop's specification. */
export const PAPER_TAC = 3.0;
/** Default numeric TAC ceiling for banner exports; not a validated limit for every PVC, ink, or printer. */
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
type CmykTuple = [number, number, number, number];

function rgbToCmykInto(
  r: number,
  g: number,
  b: number,
  tacLimit: number,
  out: CmykTuple
): void {
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
    return;
  }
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
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      out[3] = Math.min(k, limit);
      return;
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
  out[0] = c;
  out[1] = m;
  out[2] = y;
  out[3] = k;
}

/**
 * Convert one sRGB colour to CMYK, honouring a total-ink ceiling.
 *
 * The clamp scales the chromatic plates only. Black is what gives the colour its depth and what text needs to
 * stay sharp, so it survives; what gives way is the colour that was sitting on top of it.
 */
export function rgbToCmyk(r: number, g: number, b: number, tacLimit = PAPER_TAC): Cmyk {
  const values: CmykTuple = [0, 0, 0, 0];
  rgbToCmykInto(r, g, b, tacLimit, values);
  return { c: values[0], m: values[1], y: values[2], k: values[3] };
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

/** Write one CMYK sample into an existing output buffer without allocating a tuple per pixel. */
function writeCmykBytes(
  cValue: number,
  mValue: number,
  yValue: number,
  kValue: number,
  tacLimit: number,
  out: Uint8Array,
  offset: number
): number {
  let c = Math.round(clamp01(cValue) * 255);
  let m = Math.round(clamp01(mValue) * 255);
  let y = Math.round(clamp01(yValue) * 255);
  let k = Math.round(clamp01(kValue) * 255);

  // Enforce TAC after 8-bit rounding too: independently rounding four plates can otherwise
  // push the stored PDF samples a little above the floating-point conversion ceiling.
  const safeLimit = Number.isFinite(tacLimit) ? Math.max(0, tacLimit) : PAPER_TAC;
  const maxTotal = Math.floor(safeLimit * 255 + 1e-9);
  const chromaticTotal = c + m + y;
  const chromaticRoom = Math.max(0, maxTotal - k);
  if (chromaticTotal + k > maxTotal) {
    if (k > maxTotal) {
      c = 0;
      m = 0;
      y = 0;
      k = maxTotal;
    } else if (chromaticTotal > 0) {
      const scale = chromaticRoom / chromaticTotal;
      c = Math.floor(c * scale);
      m = Math.floor(m * scale);
      y = Math.floor(y * scale);
    }
  }
  out[offset] = c;
  out[offset + 1] = m;
  out[offset + 2] = y;
  out[offset + 3] = k;
  return (c + m + y + k) / 255;
}

/** The ink as 8-bit plates, which is what a DeviceCMYK image stream carries. */
export function cmykBytes(ink: Cmyk, tacLimit = PAPER_TAC): [number, number, number, number] {
  const out = new Uint8Array(4);
  writeCmykBytes(ink.c, ink.m, ink.y, ink.k, tacLimit, out, 0);
  return [out[0], out[1], out[2], out[3]];
}

/**
 * The ink limit a page should be converted at: banners are printed on uncoated PVC and cannot take a sheet's
 * worth of ink; paper can.
 */
export function tacLimitFor(page: { pxPerInch?: number }): number {
  const perIn = page.pxPerInch;
  const isValid = perIn !== undefined && Number.isFinite(perIn) && perIn > 0;
  return isValid && perIn < 96 ? BANNER_TAC : PAPER_TAC;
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
  const ink: CmykTuple = [0, 0, 0, 0];
  for (let i = 0, o = 0; i < rgba.length; i += 4, o += 4) {
    const alphaByte = rgba[i + 3];
    let r: number;
    let g: number;
    let b: number;
    // Fast paths for the common opaque and fully transparent pixels; partial alpha is composited on paper.
    if (alphaByte === 255) {
      r = rgba[i] / 255;
      g = rgba[i + 1] / 255;
      b = rgba[i + 2] / 255;
    } else if (alphaByte === 0) {
      r = 1;
      g = 1;
      b = 1;
    } else {
      const alpha = alphaByte / 255;
      r = (rgba[i] * alpha + 255 * (1 - alpha)) / 255;
      g = (rgba[i + 1] * alpha + 255 * (1 - alpha)) / 255;
      b = (rgba[i + 2] * alpha + 255 * (1 - alpha)) / 255;
    }
    rgbToCmykInto(r, g, b, tacLimit, ink);
    const total = writeCmykBytes(ink[0], ink[1], ink[2], ink[3], tacLimit, out, o);
    if (total > maxInk) maxInk = total;
  }
  return { data: out, maxInk };
}
