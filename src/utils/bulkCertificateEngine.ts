/**
 * Bulk Certificates — the imposition geometry.
 *
 * One sheet of paper, cut into equal pieces. This module owns every number that decides where a certificate
 * lands and where the scissors go, so the live preview, `Print` and `Save PDF` cannot disagree about it: they
 * all call `imposeSheet` and `cutLines`. Before this existed the arithmetic lived inside the modal, and the
 * same three questions — how many cells, how big is a cell, where is the card inside it — were answered once
 * per consumer.
 *
 * Three ideas worth naming, because each was previously a source of quiet wrongness:
 *
 * 1. **Equal fractions first, padding second.** The sheet divides into `cols × rows` *exact* equal cells
 *    (`sheetWidth / cols`), and the padding is then inset from each cell's four sides. Dividing the leftover
 *    space into cells instead gives cells of `(W − gap·(cols+1)) / cols`, which are not the `1/2`, `1/4` and
 *    `1/8` of the paper a shop's guillotine is set to — and asymmetrical margins, because the outer gap and the
 *    inner gap differ. Cutting down the equal-fraction lines now yields identical margins on every piece.
 *
 * 2. **`fit` / `fill` / `stretch` are three different rectangles.** `fit` contains the page's aspect inside the
 *    padded cell; `fill` covers it and gets clipped; `stretch` ignores the aspect and fills the slot. They are
 *    computed here rather than at each call site so the canvas and the DOM preview draw the same box.
 *
 * 3. **Cut lines are paper geometry, not card geometry.** Full edge-to-edge dividers divide the *sheet* into
 *    equal fractions regardless of how many cards are on it — three certificates on a 4-up sheet still get the
 *    full crosshair, because you cut the paper, not the cards.
 */

export type BulkFitMode = 'fit' | 'fill' | 'stretch';
export type BulkCutLineStyle = 'none' | 'sheet-dividers' | 'card-boxes';
/** How many items one sheet holds: 1, 2, 4, 8, or 10 (cards and stubs, 2 × 5). */
export type BulkPreset = 1 | 2 | 4 | 8 | 10;

export interface BulkImpositionConfig {
  /** Physical sheet, in the unit the caller works in (points, canvas px — the module is unit-agnostic). */
  sheetWidth: number;
  sheetHeight: number;
  cols: number;
  rows: number;
  /** Inset from every cell edge, all four sides equally. */
  padding: number;
  fitMode: BulkFitMode;
  cutLineStyle: BulkCutLineStyle;
}

export interface BulkRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BulkSlot {
  /** Index down the sheet, 0-based: `row * cols + col`. */
  slot: number;
  col: number;
  row: number;
  /** The exact equal-fraction cell, before padding. */
  cell: BulkRect;
  /** The padded area the card may occupy. */
  inner: BulkRect;
  /** Where the page is actually drawn. For `fill` this may exceed `inner`; the caller clips to `inner`. */
  draw: BulkRect;
  /** True when `draw` runs past `inner` and has to be clipped — `fill`, or a `stretch` with a rounding overshoot. */
  clipped: boolean;
}

const finite = (value: number, fallback = 0) => (Number.isFinite(value) ? value : fallback);

/** The equal-fraction grid: `cols × rows` cells of exactly `sheetWidth / cols` by `sheetHeight / rows`. */
export function sheetCells(
  sheetWidth: number,
  sheetHeight: number,
  cols: number,
  rows: number
): { cellW: number; cellH: number } {
  const c = Math.max(1, Math.round(finite(cols, 1)));
  const r = Math.max(1, Math.round(finite(rows, 1)));
  return {
    cellW: Math.max(0, finite(sheetWidth)) / c,
    cellH: Math.max(0, finite(sheetHeight)) / r,
  };
}

/**
 * Where the page is drawn inside one padded cell, per `fitMode`.
 *
 * `pageWidth` / `pageHeight` are the master page's own aspect. The three modes are deliberately *not* three
 * settings of one scale: `fit` and `fill` both preserve the aspect, so they differ only in which axis runs out
 * first; `stretch` is the only one allowed to distort, which is the whole point of offering it.
 */
export function drawRect(
  inner: BulkRect,
  pageWidth: number,
  pageHeight: number,
  fitMode: BulkFitMode
): { rect: BulkRect; clipped: boolean } {
  const pageW = Math.max(1e-6, finite(pageWidth, 1));
  const pageH = Math.max(1e-6, finite(pageHeight, 1));

  if (fitMode === 'stretch') {
    // Fills the padded slot exactly, aspect be damned. `clipped` is false: it is drawn to the slot.
    return { rect: { ...inner }, clipped: false };
  }

  const scaleToFit = Math.min(inner.width / pageW, inner.height / pageH);
  const scaleToCover = Math.max(inner.width / pageW, inner.height / pageH);
  const scale = fitMode === 'fill' ? scaleToCover : scaleToFit;
  const width = pageW * scale;
  const height = pageH * scale;

  // Centred on both axes, so a `fit` leaves equal slack on the short axis and a `fill` overhangs equally.
  const rect = {
    x: inner.x + (inner.width - width) / 2,
    y: inner.y + (inner.height - height) / 2,
    width,
    height,
  };
  // A sub-pixel overhang from float rounding is not something to clip: clip when it is real.
  const EPSILON = 0.01;
  const clipped =
    rect.x < inner.x - EPSILON ||
    rect.y < inner.y - EPSILON ||
    rect.x + rect.width > inner.x + inner.width + EPSILON ||
    rect.y + rect.height > inner.y + inner.height + EPSILON;
  return { rect, clipped };
}

/** The full grid of slots: every cell, padded, with its draw rectangle resolved. */
export function imposeSheet(config: BulkImpositionConfig): BulkSlot[] {
  const cols = Math.max(1, Math.round(finite(config.cols, 1)));
  const rows = Math.max(1, Math.round(finite(config.rows, 1)));
  const { cellW, cellH } = sheetCells(config.sheetWidth, config.sheetHeight, cols, rows);
  const padding = Math.max(0, finite(config.padding));

  const slots: BulkSlot[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cell: BulkRect = { x: col * cellW, y: row * cellH, width: cellW, height: cellH };
      // Equal inset on all four sides, clamped so a padding larger than the cell cannot invert it.
      const insetX = Math.min(padding, cellW / 2);
      const insetY = Math.min(padding, cellH / 2);
      const inner: BulkRect = {
        x: cell.x + insetX,
        y: cell.y + insetY,
        width: Math.max(0, cellW - insetX * 2),
        height: Math.max(0, cellH - insetY * 2),
      };
      // Aspect comes from the caller through a shared page box; here it is 1:1 shape only when unspecified,
      // so `imposeSheet` takes the page aspect on the config as `pageWidth`/`pageHeight` below.
      slots.push({
        slot: row * cols + col,
        col,
        row,
        cell,
        inner,
        draw: { ...inner },
        clipped: false,
      });
    }
  }
  return slots;
}

/**
 * The same grid, with the page's aspect applied.
 *
 * Split from `imposeSheet` so the pure grid can be checked without a page: `imposeSheet` answers "where are the
 * cells", this answers "where is the certificate inside each", and the cut lines depend only on the former.
 */
export function imposeSheetForPage(
  config: BulkImpositionConfig & { pageWidth: number; pageHeight: number }
): BulkSlot[] {
  return imposeSheet(config).map((slot) => {
    const { rect, clipped } = drawRect(slot.inner, config.pageWidth, config.pageHeight, config.fitMode);
    return { ...slot, draw: rect, clipped };
  });
}

/** A line segment on the sheet, in the same units as the sheet. */
export interface BulkSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * What to draw for the chosen cut-line style.
 *
 * `sheet-dividers` returns the full edge-to-edge grid — every vertical at `sheetWidth · c / cols` and every
 * horizontal at `sheetHeight · r / rows` — even when the last sheet is half empty, because the cut is a property
 * of the paper and not of how many certificates happened to land on it. `card-boxes` keeps the older behaviour:
 * a dashed box round each slot that actually holds a card.
 */
export function cutLines(
  config: Pick<BulkImpositionConfig, 'sheetWidth' | 'sheetHeight' | 'cols' | 'rows' | 'cutLineStyle'>,
  slots: Array<Pick<BulkSlot, 'inner'>> = []
): BulkSegment[] {
  if (config.cutLineStyle === 'none') return [];

  const sheetW = Math.max(0, finite(config.sheetWidth));
  const sheetH = Math.max(0, finite(config.sheetHeight));
  const cols = Math.max(1, Math.round(finite(config.cols, 1)));
  const rows = Math.max(1, Math.round(finite(config.rows, 1)));

  if (config.cutLineStyle === 'sheet-dividers') {
    const segments: BulkSegment[] = [];
    for (let c = 1; c < cols; c += 1) {
      const x = (sheetW * c) / cols;
      segments.push({ x1: x, y1: 0, x2: x, y2: sheetH });
    }
    for (let r = 1; r < rows; r += 1) {
      const y = (sheetH * r) / rows;
      segments.push({ x1: 0, y1: y, x2: sheetW, y2: y });
    }
    return segments;
  }

  // card-boxes: four segments per filled slot, so a half-filled sheet does not outline empty paper.
  const segments: BulkSegment[] = [];
  for (const { inner } of slots) {
    const { x, y, width, height } = inner;
    segments.push({ x1: x, y1: y, x2: x + width, y2: y });
    segments.push({ x1: x + width, y1: y, x2: x + width, y2: y + height });
    segments.push({ x1: x + width, y1: y + height, x2: x, y2: y + height });
    segments.push({ x1: x, y1: y + height, x2: x, y2: y });
  }
  return segments;
}

/** The one dash pattern and colour every consumer draws cut lines with. */
export const CUT_LINE_DASH = [6, 4] as const;
export const CUT_LINE_COLOUR = '#94a3b8';

/**
 * The default for a preset: equal sheet cuts for a multi-up sheet, nothing for a single certificate.
 *
 * A 1-up sheet has no interior line to cut on, so defaulting to dividers there would draw nothing and claim
 * otherwise; offering `sheet-dividers` at 1-up is allowed, it just produces no segments.
 */
export function defaultCutLineStyle(preset: BulkPreset): BulkCutLineStyle {
  return preset === 1 ? 'none' : 'sheet-dividers';
}

/**
 * How a preset divides a sheet. The one place columns and rows are decided.
 *
 * 10-up is fixed at 2 × 5 rather than derived, because ten does not divide into the square-ish grids the other
 * presets use — and ten equal pieces on a portrait sheet is the calling-card / stub layout (`2 × 5`, four
 * horizontal cuts and one vertical). It forces portrait: on a landscape sheet a 2 × 5 grid gives 2-wide, 5-tall
 * cells that are taller than they are wide, which is the opposite of a card.
 */
export function presetGrid(preset: BulkPreset, portrait: boolean): { cols: number; rows: number } {
  if (preset === 10) return { cols: 2, rows: 5 };
  const cols = preset === 1 ? 1 : preset === 2 ? (portrait ? 1 : 2) : preset === 4 ? 2 : portrait ? 2 : 4;
  return { cols, rows: preset / cols };
}

/**
 * A preset's natural orientation. 10-up forces portrait (see `presetGrid`); the rest follow the brief, where
 * 2-up and 8-up stack down a portrait sheet and 1-up and 4-up lay out landscape.
 */
export function presetPortrait(preset: BulkPreset): boolean {
  return preset === 10 ? true : preset === 2 || preset === 8;
}

/** How many sheets a number of copies needs at this preset, never fewer than one. */
export function copiesToSheets(copies: number, preset: BulkPreset): number {
  const per = Math.max(1, preset);
  return Math.max(1, Math.ceil(Math.max(0, Math.floor(copies)) / per));
}

/** The clamp every copies input goes through: a whole number from 1 to 500. */
export const MIN_COPIES = 1;
export const MAX_COPIES = 500;
export function clampCopies(value: number): number {
  if (!Number.isFinite(value)) return MIN_COPIES;
  return Math.min(MAX_COPIES, Math.max(MIN_COPIES, Math.floor(value)));
}

/**
 * The `# Sequence` generator: `TKT-001` … `TKT-020`.
 *
 * Padding is zero-fill on the number only — the prefix and suffix are printed verbatim — so `No. ` + `7` with a
 * 2-wide pad is `No. 07`, and `TKT-` + `1000` with a 3-wide pad is `TKT-1000` (the number is already wider than
 * the pad, which is correct: truncating it would renumber the ticket).
 */
export function sequenceLabels(options: {
  start: number;
  end: number;
  prefix?: string;
  suffix?: string;
  pad?: number;
}): string[] {
  const start = Math.trunc(Number.isFinite(options.start) ? options.start : 1);
  const end = Math.trunc(Number.isFinite(options.end) ? options.end : 50);
  const pad = Math.max(0, Math.trunc(options.pad ?? 0));
  const prefix = options.prefix ?? '';
  const suffix = options.suffix ?? '';
  // Descending ranges are lets-you-do-it rather than an error: `20 → 1` is a legitimate numbering.
  const step = end >= start ? 1 : -1;
  const count = Math.abs(end - start) + 1;
  if (!Number.isFinite(count) || count > MAX_COPIES * 2) return [];
  const labels: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const value = start + i * step;
    const number = pad > 0 ? String(Math.abs(value)).padStart(pad, '0') : String(Math.abs(value));
    labels.push(`${prefix}${value < 0 ? '-' : ''}${number}${suffix}`);
  }
  return labels;
}

/** A human label for the mode, for the metadata strip and the helper line under the control. */
export const FIT_MODE_LABEL: Record<BulkFitMode, string> = {
  fit: 'Fit',
  fill: 'Fill',
  stretch: 'Stretch',
};

export const CUT_LINE_STYLE_LABEL: Record<BulkCutLineStyle, string> = {
  none: 'off',
  'sheet-dividers': 'equal cuts',
  'card-boxes': 'card box',
};
