import type { Page, PageSizeDefinition } from '../types/publisher';

/**
 * Physical size, and the only place it is computed.
 *
 * A page is stored in design pixels. For paper that is 96 px per inch — one CSS pixel to one printed pixel.
 * A tarpaulin is not: a 4 × 8 ft banner at 96 px/in would be a 36 864 px wide page, which no browser paints,
 * so banner presets carry their own `pxPerInch` (48) and the same page is 2 304 × 4 608. Both are "correct";
 * what differs is how many design pixels a printed inch is worth.
 *
 * Everything that turns pixels into inches therefore has to go through `pxPerInchFor`: the size readout, the
 * PDF page box, the bleed, and the placed-image resolution warning. Miss one and a banner exports at a
 * quarter of its size — which is exactly the kind of mistake that gets found at the print shop.
 *
 * `docs/tarpaulin.md`.
 */

/** Paper: 96 design pixels per printed inch. */
export const PAPER_PX_PER_INCH = 96;
/** Banners: 48, so the largest presets stay paintable. Half the paper resolution, and still 96 DPI at 2×. */
export const BANNER_PX_PER_INCH = 48;

/** Points per inch. Unchanged by `pxPerInch` — an inch is an inch. */
export const PT_PER_IN = 72;
/** Crop marks extend 16 pt beyond the trim edge (4 pt gap + 12 pt mark). */
export const MIN_CROP_MARK_MARGIN_IN = 0.25;

/** Design pixels per printed inch for a page (or a preset). Absent or nonsense means paper. */
export function pxPerInchFor(page: { pxPerInch?: number }): number {
  const value = page.pxPerInch;
  return value && Number.isFinite(value) && value > 0 ? value : PAPER_PX_PER_INCH;
}

export interface Inches {
  widthIn: number;
  heightIn: number;
}

/** The printed size of a page, in inches. */
export function pageInches(page: Pick<Page, 'width' | 'height' | 'pxPerInch'>): Inches {
  const perIn = pxPerInchFor(page);
  return { widthIn: page.width / perIn, heightIn: page.height / perIn };
}

/** Is this page printed large-format rather than on paper? */
export function isBannerPage(page: { pxPerInch?: number }): boolean {
  return pxPerInchFor(page) < PAPER_PX_PER_INCH;
}

/** `4 × 8 ft`, trimming a needless `.0`. */
export function formatFeet(widthIn: number, heightIn: number): string {
  const ft = (inches: number) => {
    const value = inches / 12;
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  };
  return `${ft(widthIn)} × ${ft(heightIn)} ft`;
}

/** `4 × 8 ft (48 × 96 in)`, for a title or a tooltip. */
export function formatPhysical(page: Pick<Page, 'width' | 'height' | 'pxPerInch'>): string {
  const { widthIn, heightIn } = pageInches(page);
  return `${formatFeet(widthIn, heightIn)} (${Math.round(widthIn)} × ${Math.round(heightIn)} in)`;
}

/**
 * The output resolution this size is normally printed at.
 *
 * The trade's rule of thumb, not a law: up to four feet is read from a few steps away and wants 150; beyond
 * that it is read across a room and 100 is generous. 300 DPI on a 4 × 8 ft banner buys nothing but a slow
 * RIP and a bigger file.
 */
export function printTargetDpi(pageOrPreset: { pxPerInch?: number; printDpi?: number; width: number; height: number }): number {
  if (pageOrPreset.printDpi && pageOrPreset.printDpi > 0) return pageOrPreset.printDpi;
  const { widthIn, heightIn } = pageInches(pageOrPreset as Pick<Page, 'width' | 'height' | 'pxPerInch'>);
  return Math.max(widthIn, heightIn) <= 48 ? 150 : 100;
}

/**
 * How many device pixels an export may allocate. A 6 × 8 ft banner at 2× is 6 912 × 9 216 — 63 M pixels,
 * 254 MB of canvas — which is how an export turns into a crashed tab on a school laptop. Over this, the
 * renderer over-samples less, and the resulting DPI is reported honestly rather than promised.
 */
export const MAX_EXPORT_PIXELS = 32_000_000;

/** The over-sampling an export should use for a page: 2× where there is room, less where there is not. */
export function pdfRenderScale(page: Pick<Page, 'width' | 'height'>): number {
  const area = page.width * page.height;
  if (!Number.isFinite(area) || area <= 0) return 2;
  return Math.max(1, Math.min(2, Math.sqrt(MAX_EXPORT_PIXELS / area)));
}

/**
 * PNG exports aim at 300 DPI of the *printed* size, which is the same 300 everywhere and therefore a different
 * over-sampling per page: 3.125× on paper (96 px/in), 6.25× on a banner (48 px/in). The canvas budget caps it,
 * and the real number is reported rather than assumed — a 4 × 8 ft PNG is 83 dpi, not 300, and saying so is
 * more useful than a label that is true of a flyer.
 */
export const PNG_TARGET_DPI = 300;

export function pngRenderScale(page: Pick<Page, 'width' | 'height' | 'pxPerInch'>): number {
  const area = page.width * page.height;
  if (!Number.isFinite(area) || area <= 0) return 3;
  const desired = PNG_TARGET_DPI / pxPerInchFor(page);
  return Math.max(1, Math.min(desired, Math.sqrt(MAX_EXPORT_PIXELS / area)));
}

/** The DPI a PNG export actually lands at for this page. */
export function pngExportDpi(page: Pick<Page, 'width' | 'height' | 'pxPerInch'>): number {
  return Math.round(pxPerInchFor(page) * pngRenderScale(page));
}

/** The DPI a PDF export actually lands at, for this page and that render scale. */
export function exportDpi(
  pageOrPreset: { pxPerInch?: number; width?: number; height?: number },
  renderScale?: number
): number {
  const scale =
    renderScale ??
    (pageOrPreset.width && pageOrPreset.height
      ? pdfRenderScale(pageOrPreset as Pick<Page, 'width' | 'height'>)
      : 2);
  return Math.round(pxPerInchFor(pageOrPreset) * scale);
}

export type DpiVerdict = 'ok' | 'soft' | 'low';

/** How a placed picture's resolution reads against the size's target. */
export function dpiVerdict(dpi: number, target: number): DpiVerdict {
  if (!Number.isFinite(dpi) || dpi <= 0) return 'low';
  if (dpi >= target) return 'ok';
  return dpi >= target * 0.6 ? 'soft' : 'low';
}

export const DPI_VERDICT_LABEL: Record<DpiVerdict, string> = {
  ok: 'Sharp at this size',
  soft: 'Soft at this size',
  low: 'Too low for this size',
};

export interface ImageDpiInput {
  naturalWidth: number;
  naturalHeight: number;
  /** The frame the picture is drawn in, in design pixels. */
  boxWidth: number;
  boxHeight: number;
  /** The page's design pixels per printed inch. */
  pxPerInch: number;
  /** The picture's own zoom inside the frame (1 = fitted). */
  imageScale?: number;
  objectFit?: 'cover' | 'contain' | 'fill';
}

/**
 * The effective resolution of a placed picture, in DPI.
 *
 * `cover` is the common case and the one people get wrong: the picture is scaled until it fills the frame, so
 * the drawn width is the *larger* of the two fits, and a tall picture in a wide frame loses resolution it
 * looks like it still has. `contain` letterboxes, so the drawn size is the smaller fit; `fill` stretches to the
 * frame. `imageScale` magnifies whatever the fit produced, which lowers the DPI again.
 */
export function imagePrintDpi(input: ImageDpiInput): number {
  const { naturalWidth: nw, naturalHeight: nh, boxWidth: bw, boxHeight: bh, pxPerInch } = input;
  if (nw <= 0 || nh <= 0 || bw <= 0 || bh <= 0 || pxPerInch <= 0) return 0;
  const naturalAspect = nw / nh;
  const fit = input.objectFit ?? 'cover';
  let drawnWidth =
    fit === 'contain'
      ? Math.min(bw, bh * naturalAspect)
      : fit === 'fill'
        ? bw
        : Math.max(bw, bh * naturalAspect);
  drawnWidth *= Math.max(0.1, input.imageScale ?? 1);
  const printedInches = drawnWidth / pxPerInch;
  return printedInches > 0 ? nw / printedInches : 0;
}

/** The source pixels this size wants for a picture printed `drawnWidthIn` inches wide. */
export function requiredPixels(drawnWidthIn: number, targetDpi: number): number {
  return Math.max(1, Math.round(drawnWidthIn * targetDpi));
}

export interface PdfPageBox {
  mediaWidthPt: number;
  mediaHeightPt: number;
  trimXPt: number;
  trimYPt: number;
  trimWidthPt: number;
  trimHeightPt: number;
  bleedPt: number;
}

export interface PdfBoxOptions {
  bleedIn?: number;
  cropMarks?: boolean;
  cropMarkMarginIn?: number;
}

/**
 * Where the page sits on the PDF sheet, in points.
 *
 * This used to be `page.width * 72` — 1 design pixel treated as 1 inch — which made a letter page 68 ft wide
 * on paper. It reads the page's own resolution now, so a letter sheet is 612 × 792 pt (8.5 × 11 in) and a
 * 4 × 8 ft banner is 3 456 × 6 912 pt (48 × 96 in). `npm run check:tarpaulin` holds both.
 */
export function pdfPageBox(
  page: Pick<Page, 'width' | 'height' | 'pxPerInch'>,
  options: PdfBoxOptions = {}
): PdfPageBox {
  const bleedIn = Math.max(0, options.bleedIn ?? 0);
  const markMarginIn = options.cropMarks ? Math.max(MIN_CROP_MARK_MARGIN_IN, options.cropMarkMarginIn ?? MIN_CROP_MARK_MARGIN_IN) : 0;
  const trimWidthPt = (page.width / pxPerInchFor(page)) * PT_PER_IN;
  const trimHeightPt = (page.height / pxPerInchFor(page)) * PT_PER_IN;
  const marginPt = (markMarginIn + bleedIn) * PT_PER_IN;
  return {
    mediaWidthPt: trimWidthPt + marginPt * 2,
    mediaHeightPt: trimHeightPt + marginPt * 2,
    trimXPt: marginPt,
    trimYPt: marginPt,
    trimWidthPt,
    trimHeightPt,
    bleedPt: bleedIn * PT_PER_IN,
  };
}

/** Inches a name promises, for a "is this preset honest?" check. */
export function presetInches(preset: PageSizeDefinition): Inches {
  return pageInches({ width: preset.width, height: preset.height, pxPerInch: preset.pxPerInch });
}
