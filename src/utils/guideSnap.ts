/**
 * Where a guide lands, and whether releasing there is allowed.
 *
 * The whole rule set for ruler guides lives here in one pure function so the ruler (creating), the canvas
 * (moving) and the gate all agree. It was previously spread across two call sites that had drifted: create
 * committed on press, move had no snapping at all, and neither clamped to the page.
 *
 * Two units matter and they are easy to confuse:
 *
 *   · **screen px** for the thresholds — a 6 px snap must feel identical at 25 % and 200 % zoom, so the
 *     threshold is divided by the zoom before it is compared against page px;
 *   · **page px** for the position, because that is what `PageGuide.position` stores.
 */

/** How close, in *screen* px, a guide must be to a target before it snaps. */
export const GUIDE_SNAP_PX = 6;

/** Shift snaps to this many page px — a clean tenth of an inch on paper at 96 dpi. */
export const GUIDE_SHIFT_STEP = 10;

/** Shift's fallback on a tarpapel or banner, where the ruler counts sheets or feet rather than inches. */
export const GUIDE_SHIFT_QUARTER_INCH = 0.25;

export type GuideOrientation = 'horizontal' | 'vertical';

export interface GuideSnapInput {
  /** Where the pointer is, in page px, unrounded. */
  raw: number;
  /** The page's extent along this axis, in page px. */
  pageSize: number;
  /** Page px per screen px at the current zoom — the converter for screen-px thresholds. */
  zoom: number;
  orientation: GuideOrientation;
  /** Every other guide on the *same* axis, in page px. Never includes the one being dragged. */
  otherGuides?: number[];
  /** Margin distances from the page's leading edge, in page px. Absent when margins are not shown. */
  margins?: number[];
  /** The grid overlay's step in page px, when the grid is on. */
  gridStep?: number | null;
  /** Printed inches per page px, for Shift's ruler ticks. Omitted when the ruler counts sheets. */
  pxPerInch?: number;
  shift?: boolean;
  alt?: boolean;
}

export interface GuideSnapResult {
  /** The final position, clamped to `[0, pageSize]`. */
  position: number;
  /** Whether a snap target won, for the caller to draw a hint. */
  snapped: boolean;
  /** Which rule won, or `null` when the position is the raw (rounded) pointer. */
  target: 'center' | 'margin' | 'guide' | 'grid' | 'shift' | null;
}

const clamp = (value: number, max: number) => Math.max(0, Math.min(Math.max(0, max), value));

/**
 * Resolve a guide position.
 *
 * Priority, highest first: page centre and margins, then other guides, then grid lines. Centre and margins
 * beat the others because they are the composition lines a layout is *for*; a stray grid line a few pixels
 * away should never steal a guide that was headed for the centre of the page.
 *
 * `Shift` and `Alt` are modal and short-circuit everything: `Alt` is the escape hatch (no snapping at all),
 * `Shift` is the opposite (only clean ruler increments, even when a guide is nearer).
 */
export function snapGuidePosition(input: GuideSnapInput): GuideSnapResult {
  const {
    raw,
    pageSize,
    zoom,
    otherGuides = [],
    margins = [],
    gridStep = null,
    pxPerInch,
    shift = false,
    alt = false,
  } = input;

  const max = Math.max(0, pageSize);
  const pointer = clamp(raw, max);
  const z = zoom > 0 ? zoom : 1;
  /** Screen px → page px. The reason a 6 px snap feels the same at every zoom. */
  const threshold = GUIDE_SNAP_PX / z;

  // Alt: bypass every snap and round to whole page pixels. Still clamped — a guide may never sit off the page.
  if (alt) {
    return { position: clamp(Math.round(pointer), max), snapped: false, target: null };
  }

  // Shift: clean ruler increments, and only those. Nearest winner, so 10 px and 0.25 in both work.
  if (shift) {
    const candidates: number[] = [];
    const quarterInch = pxPerInch && pxPerInch > 0 ? GUIDE_SHIFT_QUARTER_INCH * pxPerInch : null;
    if (quarterInch && quarterInch >= 8) candidates.push(quarterInch);
    candidates.push(GUIDE_SHIFT_STEP);

    let best: number | null = null;
    for (const step of candidates) {
      const nearest = Math.round(pointer / step) * step;
      if (Math.abs(nearest - pointer) <= threshold && (best === null || Math.abs(nearest - pointer) < Math.abs(best - pointer))) {
        best = nearest;
      }
    }
    // Shift does not fall back to raw: the point of the modifier is that the result is always clean.
    if (best !== null) return { position: clamp(best, max), snapped: true, target: 'shift' };

    // Nothing within the threshold: still land on the nearest clean tick, rounded — that is what "hold
    // Shift for clean increments" means when you are mid-drag rather than near a tick.
    const step = quarterInch && quarterInch >= 8 ? quarterInch : GUIDE_SHIFT_STEP;
    return { position: clamp(Math.round(pointer / step) * step, max), snapped: true, target: 'shift' };
  }

  type Candidate = { position: number; target: NonNullable<GuideSnapResult['target']>; priority: number };
  const candidates: Candidate[] = [];

  // 1. Page centre and margins.
  candidates.push({ position: max / 2, target: 'center', priority: 0 });
  for (const margin of margins) candidates.push({ position: margin, target: 'margin', priority: 0 });

  // 2. Other guides on the same axis.
  for (const other of otherGuides) candidates.push({ position: other, target: 'guide', priority: 1 });

  // 3. Grid lines. Only the nearest one on the step, not every line on the page.
  if (gridStep && gridStep > 0) {
    const nearest = Math.round(pointer / gridStep) * gridStep;
    candidates.push({ position: nearest, target: 'grid', priority: 2 });
  }

  let winner: Candidate | null = null;
  for (const candidate of candidates) {
    const distance = Math.abs(candidate.position - pointer);
    if (distance > threshold) continue;
    if (
      winner === null ||
      candidate.priority < winner.priority ||
      (candidate.priority === winner.priority &&
        distance < Math.abs(winner.position - pointer))
    ) {
      winner = candidate;
    }
  }

  if (winner) {
    return { position: clamp(winner.position, max), snapped: true, target: winner.target };
  }
  return { position: clamp(Math.round(pointer), max), snapped: false, target: null };
}

/**
 * Whether a release at this point is inside the page — the rule that decides create-vs-cancel and
 * move-vs-delete.
 *
 * `epsilon` exists because a release exactly on the boundary should count as inside the page; without it,
 * a user lining a guide up flush with the edge and releasing would delete what they were aligning.
 */
export function isInsidePage(
  value: number,
  pageSize: number,
  epsilon = 0
): boolean {
  return value >= -epsilon && value <= pageSize + epsilon;
}

/**
 * Whether the pointer is over a ruler strip.
 *
 * This is the cancel/delete zone in Publisher's model: a guide is created by pulling it *out of* the ruler
 * and released *back into* it when you want to abandon it. The page's far edge is not the boundary — you
 * may position a guide anywhere on the pasteboard, which is why the zone is the ruler and not the sheet.
 *
 * Hit-tested against the strips' own rectangles rather than a coordinate, because that is the thing the
 * user is actually pointing at, and it stays correct through zoom, scroll and both view modes.
 */
export function isOverRuler(clientX: number, clientY: number, tolerance = 6): boolean {
  if (typeof document === 'undefined') return false;
  const strips = document.querySelectorAll('[data-ruler-strip]');
  for (const strip of Array.from(strips)) {
    const rect = strip.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    if (
      clientX >= rect.left - tolerance &&
      clientX <= rect.right + tolerance &&
      clientY >= rect.top - tolerance &&
      clientY <= rect.bottom + tolerance
    ) {
      return true;
    }
  }
  return false;
}
