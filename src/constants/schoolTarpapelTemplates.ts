/**
 * School tarpapel poster templates.
 *
 * The former poster set has been cleared so it can be replaced with a new design. Keep the seam-grid
 * geometry here for the tarpapel checks and future school poster specs.
 */
import type { TarpapelTemplate } from './tarpapelTemplateEngine';

const MM = 3.7795275591;
const mm = (v: number) => Math.round(v * MM);

const SHEET = {
  landscape: { width: mm(297), height: mm(210) },
  portrait: { width: mm(210), height: mm(297) },
};

/** Derive the duplicated glue bands from the sheet dimensions and overlap. */
export function seamBands(orientation: 'landscape' | 'portrait', cols: number, rows: number, overlapMm = 10) {
  const sheet = SHEET[orientation];
  const overlap = mm(overlapMm);
  const width = cols * sheet.width - (cols - 1) * overlap;
  const height = rows * sheet.height - (rows - 1) * overlap;
  const bands = (count: number, span: number, size: number) => {
    const cuts: [number, number][] = [];
    for (let i = 1; i < count; i += 1) {
      const start = i * (size - overlap);
      cuts.push([start / span, (start + overlap) / span]);
    }
    return cuts;
  };
  return {
    width,
    height,
    columns: bands(cols, width, sheet.width),
    rows: bands(rows, height, sheet.height),
  };
}

const G = {
  /** 871 × 410 mm — six A4 landscape sheets: three columns of 0.329, one row seam at 0.488. */
  banner: seamBands('landscape', 3, 2),
  /** 410 × 584 mm — four A4 portrait sheets: two columns of 0.488, one row seam at 0.491. */
  portrait: seamBands('portrait', 2, 2),
  /** 584 × 410 mm — four A4 landscape sheets, for a wide notice board. */
  quad: seamBands('landscape', 2, 2),
};

/** No school tarpapel posters are currently registered; new designs can be added here. */
export const SCHOOL_TARPAPEL_TEMPLATES: TarpapelTemplate[] = [];

/** Exported for the gate, so it can recompute the bands rather than trust comments. */
export const TARPAPEL_GRIDS = G;
