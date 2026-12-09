import { PublisherElement, Page } from '../types/publisher';

/**
 * Which element edges can snap, per axis.
 *
 * A vertical guide is an x; a horizontal guide is a y. Naming the three edges of each axis lets the moving box
 * report *which* one found the line — the visual difference between a left edge on a margin and a centre on
 * another box's centre is the whole point of a smart guide.
 */
type EdgeRole = 'start' | 'center' | 'end';

/** One edge of one box, in page coordinates. */
export interface SnapEdge {
  /** The x (vertical guide) or y (horizontal guide) of this edge. */
  coordinate: number;
  role: EdgeRole;
  /** The line it landed on. */
  line: number;
  /** The other box the line belongs to, when the line belongs to one. */
  elementId?: string;
}

/**
 * A gap the moving box matched between two neighbours.
 *
 * This is the equal-spacing case: `A —gap— B —gap— C`, with the dragged box as one of the gaps. Both segments are
 * reported rather than one, because the person needs to see that *both* are equal — a single bracket reads as
 * "this thing is 24 px from that thing", which is a different, smaller claim.
 */
export interface EqualGap {
  axis: 'x' | 'y';
  /** Design px. The two segments are equal; this is the number the pill shows. */
  gap: number;
  /** The earlier segment: its span, and the two boxes it lies between (ids, or `null` for the page edge). */
  first: GapSegment;
  second: GapSegment;
  /** Ids whose edges the brackets run between, so the renderer can dim them if one is scrolled away. */
  elementIds: string[];
}

export interface GapSegment {
  /** Where the segment starts and ends along the axis, in page px. */
  from: number;
  to: number;
  /** The line the two brackets sit on, perpendicular to the axis — keeps them on the boxes' shared band. */
  across: number;
  beforeId: string | null;
  afterId: string | null;
}

export interface SnapResult {
  x: number;
  y: number;
  horizontalGuide?: number; // Y position of alignment guide
  verticalGuide?: number; // X position of alignment guide
  /**
   * Which edge found each guide, and which box it belongs to — what the renderer needs to draw a guide that
   * only spans the two boxes involved, and a badge saying "centre".
   */
  verticalEdge?: SnapEdge;
  horizontalEdge?: SnapEdge;
  /** Set when the move matched a neighbouring gap: the brackets and the pill. */
  equalGap?: EqualGap;
}

/**
 * Default pull radius, in **page** pixels. Callers that know the zoom pass `6 / zoom` instead, so a
 * drag pulls over 6 pixels of *screen* — at 20% the fixed number used to mean 1.2 screen pixels,
 * which felt like snapping was switched off.
 */
const SNAP_THRESHOLD = 6;

/**
 * The grid, when snapping to one is on.
 *
 * `step` is in **design px** and comes from the publication type, not a constant: a letter sheet snaps to a
 * half inch (48 px), a 4 × 8 ft banner to six inches (288 px at its own 48 px/in). Before this existed,
 * `snapToGrid` was a switch wired to two toggles and nothing else — the grid could be switched on, drawn, and
 * then ignored by every drag.
 */
export interface SnapGrid {
  step: number;
  /** Offset of the first grid line from the page's origin, in design px. Always 0 today; kept for a margin-relative grid. */
  offset?: number;
}

/**
 * Everything about *this* gesture that the snap needs, in one object.
 *
 * These used to be positional arguments after `snapToObjects`, which had already grown a grid parameter and was
 * about to grow a third. A call site that passes nine booleans and numbers can drop one without the compiler
 * noticing — that is exactly how a multi-selection came to snap to its own members: the exclusion set did not
 * exist, and there was no shape in the signature that could have carried it.
 */
export interface SnapOptions {
  /**
   * Every element being moved by this gesture.
   *
   * A multi-drag moves three boxes; all three must leave the candidate set, or the moving group snaps to itself
   * and the guides chase the box next to the one under the pointer.
   */
  excludeIds?: Iterable<string>;
  grid?: SnapGrid | null;
  /**
   * Alt / Option: hold to move freely. Bypasses every pull — guides, objects, grid and equal spacing — without
   * touching the switches, so the moment the key is released the snapping is back.
   */
  alt?: boolean;
}

export function calculateSnap(
  currentElementId: string,
  proposedX: number,
  proposedY: number,
  width: number,
  height: number,
  page: Page,
  snapToGuides = true,
  snapToObjects = true,
  threshold = SNAP_THRESHOLD,
  options: SnapOptions = {}
): SnapResult {
  const { grid = null } = options;
  const excluded = new Set<string>(options.excludeIds ?? [currentElementId]);
  excluded.add(currentElementId);

  // Alt is a held key, not a setting: it suspends every pull for as long as it is down.
  if (options.alt) return { x: Math.round(proposedX), y: Math.round(proposedY) };

  let snappedX = proposedX;
  let snappedY = proposedY;
  let verticalGuide: number | undefined;
  let horizontalGuide: number | undefined;
  let verticalEdge: SnapEdge | undefined;
  let horizontalEdge: SnapEdge | undefined;

  const currentLeft = proposedX;
  const currentCenterX = proposedX + width / 2;
  const currentRight = proposedX + width;

  const currentTop = proposedY;
  const currentCenterY = proposedY + height / 2;
  const currentBottom = proposedY + height;

  const targetXPoints: number[] = [
    0, // Page left
    page.width / 2, // Page center
    page.width, // Page right
    page.margins.left, // Left margin
    page.width - page.margins.right, // Right margin
  ];

  const targetYPoints: number[] = [
    0, // Page top
    page.height / 2, // Page center
    page.height, // Page bottom
    page.margins.top, // Top margin
    page.height - page.margins.bottom, // Bottom margin
  ];

  // Add user guide lines
  if (snapToGuides && page.guides) {
    page.guides.forEach((g) => {
      if (g.orientation === 'vertical') targetXPoints.push(g.position);
      if (g.orientation === 'horizontal') targetYPoints.push(g.position);
    });
  }

  /**
   * Add other elements' edge and center points.
   *
   * Two rules decide membership, and both are about what a person means by locking a thing or hiding it:
   *
   *   · **Hidden boxes are not targets.** `visible === false` is not on the page, so pulling towards it would be
   *     snapping to something that is not there.
   *   · **Locked boxes *are* targets.** A header, a frame, a printed border is locked precisely so it cannot be
   *     dragged by accident — and then becomes the line everything else is lined up against. Locking a box and
   *     losing the ability to align to it gets the intent exactly backwards.
   */
  const neighbours: PublisherElement[] = [];
  if (snapToObjects && page.elements) {
    page.elements.forEach((el) => {
      if (excluded.has(el.id)) return;
      if (el.visible === false) return;
      neighbours.push(el);
      targetXPoints.push(el.x, el.x + el.width / 2, el.x + el.width);
      targetYPoints.push(el.y, el.y + el.height / 2, el.y + el.height);
    });
  }

  // Remember which box a line came from, for the partial guide. Page lines and guides have no owner.
  const ownerX = new Map<number, string>();
  const ownerY = new Map<number, string>();
  neighbours.forEach((el) => {
    for (const line of [el.x, el.x + el.width / 2, el.x + el.width]) {
      if (!ownerX.has(line)) ownerX.set(line, el.id);
    }
    for (const line of [el.y, el.y + el.height / 2, el.y + el.height]) {
      if (!ownerY.has(line)) ownerY.set(line, el.id);
    }
  });

  let minDiffX = threshold;
  let minDiffY = threshold;

  /**
   * Equal spacing, before edges and grid.
   *
   * It is tested first because it is the most specific statement available: "these two gaps are the same" is a
   * stronger claim than "this edge is on that line", and a box being dropped into a row is nearly always being
   * dropped to hold a rhythm. When an equal gap is found it wins both axes it applies to, and the returned gap is
   * what the renderer draws its brackets from.
   */
  let equalGap: EqualGap | undefined;
  if (snapToObjects && neighbours.length >= 2) {
    const spacing = findEqualSpacing({
      proposedX,
      proposedY,
      width,
      height,
      neighbours,
      threshold,
    });
    if (spacing) {
      equalGap = spacing.gap;
      if (spacing.axis === 'x') {
        snappedX = spacing.position;
        minDiffX = spacing.diff;
        verticalGuide = undefined;
      } else {
        snappedY = spacing.position;
        minDiffY = spacing.diff;
        horizontalGuide = undefined;
      }
    }
  }

  // Grid: the nearest line wins only if it is closer than anything found so far on that axis, so a guide or
  // the page centre is never overridden by a grid line a few pixels away. Edges are tested explicitly rather
  // than through a shared helper, because which edge snapped decides whether the box moves or only one side
  // does — conflating them is how a "snapped" box ends up a half-step off the line it claims to sit on.
  if (grid && grid.step > 0) {
    const offset = grid.offset ?? 0;
    const nearest = (value: number) => offset + Math.round((value - offset) / grid.step) * grid.step;
    const consider = (edge: number, axis: 'x' | 'y', role: EdgeRole, placement: (line: number) => number) => {
      const line = nearest(edge);
      const diff = Math.abs(edge - line);
      if (diff > threshold) return;
      if (axis === 'x') {
        if (diff < minDiffX) {
          minDiffX = diff;
          snappedX = placement(line);
          verticalGuide = line;
          verticalEdge = { coordinate: placement(line), role, line };
        }
      } else if (diff < minDiffY) {
        minDiffY = diff;
        snappedY = placement(line);
        horizontalGuide = line;
        horizontalEdge = { coordinate: placement(line), role, line };
      }
    };

    // Left / centre / right against the vertical lines; top / centre / bottom against the horizontal ones.
    consider(currentLeft, 'x', 'start', (line) => line);
    consider(currentCenterX, 'x', 'center', (line) => line - width / 2);
    consider(currentRight, 'x', 'end', (line) => line - width);
    consider(currentTop, 'y', 'start', (line) => line);
    consider(currentCenterY, 'y', 'center', (line) => line - height / 2);
    consider(currentBottom, 'y', 'end', (line) => line - height);
  }

  // Snap X: check left, center, right
  for (const target of targetXPoints) {
    // Snap Left
    if (Math.abs(currentLeft - target) < minDiffX) {
      minDiffX = Math.abs(currentLeft - target);
      snappedX = target;
      verticalGuide = target;
      verticalEdge = { coordinate: target, role: 'start', line: target, elementId: ownerX.get(target) };
    }
    // Snap Center
    else if (Math.abs(currentCenterX - target) < minDiffX) {
      minDiffX = Math.abs(currentCenterX - target);
      snappedX = target - width / 2;
      verticalGuide = target;
      verticalEdge = { coordinate: target, role: 'center', line: target, elementId: ownerX.get(target) };
    }
    // Snap Right
    else if (Math.abs(currentRight - target) < minDiffX) {
      minDiffX = Math.abs(currentRight - target);
      snappedX = target - width;
      verticalGuide = target;
      verticalEdge = { coordinate: target, role: 'end', line: target, elementId: ownerX.get(target) };
    }
  }

  // Snap Y: check top, center, bottom
  for (const target of targetYPoints) {
    // Snap Top
    if (Math.abs(currentTop - target) < minDiffY) {
      minDiffY = Math.abs(currentTop - target);
      snappedY = target;
      horizontalGuide = target;
      horizontalEdge = { coordinate: target, role: 'start', line: target, elementId: ownerY.get(target) };
    }
    // Snap Center
    else if (Math.abs(currentCenterY - target) < minDiffY) {
      minDiffY = Math.abs(currentCenterY - target);
      snappedY = target - height / 2;
      horizontalGuide = target;
      horizontalEdge = { coordinate: target, role: 'center', line: target, elementId: ownerY.get(target) };
    }
    // Snap Bottom
    else if (Math.abs(currentBottom - target) < minDiffY) {
      minDiffY = Math.abs(currentBottom - target);
      snappedY = target - height;
      horizontalGuide = target;
      horizontalEdge = { coordinate: target, role: 'end', line: target, elementId: ownerY.get(target) };
    }
  }

  // An edge snap that beat the equal gap clears the brackets: only one story is told at a time.
  if (equalGap && (equalGap.axis === 'x' ? verticalGuide !== undefined : horizontalGuide !== undefined)) {
    equalGap = undefined;
  }

  return {
    x: Math.round(snappedX),
    y: Math.round(snappedY),
    verticalGuide,
    horizontalGuide,
    verticalEdge,
    horizontalEdge,
    equalGap,
  };
}

/* ── equal spacing ─────────────────────────────────────────────────────────────────────────── */

interface SpacingInput {
  proposedX: number;
  proposedY: number;
  width: number;
  height: number;
  neighbours: PublisherElement[];
  threshold: number;
}

/** Bracket geometry for one gap: the span it covers, and the boxes either side of it. */
const segment = (
  from: number,
  to: number,
  across: number,
  beforeId: string | null,
  afterId: string | null
): GapSegment => ({ from, to, across, beforeId, afterId });

interface SpacingMatch {
  axis: 'x' | 'y';
  /** The coordinate (x for a horizontal row, y for a column) that would make the gaps equal. */
  position: number;
  /** How far the box is from that coordinate now, in page px. */
  diff: number;
  gap: EqualGap;
}

/**
 * Find a neighbouring gap the moving box could match, and say how far it has to move.
 *
 * Two shapes, and both are the arithmetic a person does in their head:
 *
 *   · **Between two neighbours.** `A — ? — B`, with the box in the middle. The equal condition is that the two
 *     margins match, so the target is the centre of the space between A and B. There is no existing gap here —
 *     that is the whole point, this is the gap being *created* — so the match is simply proximity to the centre.
 *   · **Extending a run.** `A — g — B`, and the box goes after B (or before A) holding `g`. Here there *is* a
 *     gap to copy, and the target is `B.end + g`.
 *
 * Deliberately narrow, because a spacing assist that guesses is worse than none:
 *
 *   · **One axis at a time**, and only boxes sharing a band with the moving box. A "gap" between two boxes on the
 *     other side of the page is not a row the person is dropping into.
 *   · **Zero gaps say nothing.** Two touching boxes would otherwise glue the moving box to the nearest one.
 *   · **The nearest candidate wins**, and only inside the snap threshold, so this pulls like every other snap
 *     rather than yanking a box across the sheet.
 *   · **The box has to fit.** A 300 px box cannot sit in a 24 px gap, and offering to centre it there would be a
 *     guide drawn for a placement that is impossible.
 */
function findEqualSpacing(input: SpacingInput): SpacingMatch | null {
  const { proposedX, proposedY, width, height, neighbours, threshold } = input;
  let best: SpacingMatch | null = null;

  const offer = (candidate: SpacingMatch | null) => {
    if (!candidate) return;
    if (candidate.diff > threshold) return;
    if (!best || candidate.diff < best.diff) best = candidate;
  };

  // The band the moving box occupies decides who its neighbours are: genuine overlap, not mere touching, because
  // a box exactly above another is in the row below it, not beside it.
  const rowMates = neighbours.filter(
    (el) => Math.min(proposedY + height, el.y + el.height) - Math.max(proposedY, el.y) > Math.min(height, el.height) * 0.25
  );
  const columnMates = neighbours.filter(
    (el) => Math.min(proposedX + width, el.x + el.width) - Math.max(proposedX, el.x) > Math.min(width, el.width) * 0.25
  );

  offer(alongAxis(rowMates, 'x', proposedX, width, proposedY + height / 2));
  offer(alongAxis(columnMates, 'y', proposedY, height, proposedX + width / 2));

  return best;
}

/**
 * The candidates along one axis.
 *
 * `across` is the perpendicular coordinate the brackets are drawn on — the moving box's own centre line, so the
 * brackets sit on the row the box is in rather than floating between rows.
 */
function alongAxis(
  mates: PublisherElement[],
  axis: 'x' | 'y',
  proposed: number,
  size: number,
  across: number
): SpacingMatch | null {
  if (mates.length === 0) return null;
  const start = (el: PublisherElement) => (axis === 'x' ? el.x : el.y);
  const extent = (el: PublisherElement) => (axis === 'x' ? el.width : el.height);
  const end = (el: PublisherElement) => start(el) + extent(el);

  const sorted = [...mates].sort((a, b) => start(a) - start(b));
  let best: SpacingMatch | null = null;
  const consider = (position: number, gap: number, first: GapSegment, second: GapSegment, ids: string[]) => {
    const diff = Math.abs(proposed - position);
    if (!best || diff < best.diff) {
      best = { axis, position, diff, gap: { axis, gap, first, second, elementIds: ids } };
    }
  };

  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const a = sorted[i];
      const b = sorted[j];
      const space = start(b) - end(a);
      if (space <= 0) continue;

      /* Between: the box centred in the space between a and b, both new margins equal. */
      if (size <= space) {
        const gap = (space - size) / 2;
        const position = end(a) + gap;
        consider(
          position,
          gap,
          segment(end(a), position, across, a.id, null),
          segment(position + size, start(b), across, null, b.id),
          [a.id, b.id]
        );
      }

      /* Extending the run: after b, or before a, holding the gap that a and b already share. */
      if (j === i + 1) {
        const after = end(b) + space;
        consider(
          after,
          space,
          segment(end(a), start(b), across, a.id, b.id),
          segment(end(b), after, across, b.id, null),
          [a.id, b.id]
        );
        const before = start(a) - space - size;
        consider(
          before,
          space,
          segment(before + size, start(a), across, null, a.id),
          segment(end(a), start(b), across, a.id, b.id),
          [a.id, b.id]
        );
      }
    }
  }

  return best;
}

/* ── resize ────────────────────────────────────────────────────────────────────────────────── */

export interface EdgeSnapInput {
  /** Which edges this handle moves: `n` moves the top, `se` moves the right and bottom. */
  handle: string;
  nextX: number;
  nextY: number;
  nextW: number;
  nextH: number;
  page: Page;
  excludeIds?: Iterable<string>;
  /** In **page** px — callers pass `6 / zoom`. */
  threshold?: number;
  snapToGuides?: boolean;
  snapToObjects?: boolean;
  grid?: SnapGrid | null;
  alt?: boolean;
}

export interface EdgeSnapResult {
  x: number;
  y: number;
  width: number;
  height: number;
  verticalGuide?: number;
  horizontalGuide?: number;
  verticalEdge?: SnapEdge;
  horizontalEdge?: SnapEdge;
}

/**
 * Snap the edges a resize handle is moving, without moving the edge it is anchored to.
 *
 * `calculateSnap` answers "where should this box be", which is the wrong question during a resize: the box's
 * position is not free, one edge is pinned and the other is being dragged. So this reuses the same candidate lines
 * — page, margins, guides, visible neighbours, grid — and snaps only the moving side.
 *
 * The minimum sizes are the same ones the resize itself enforces (20 px across, 10 px down), because a snap that
 * collapsed a box to zero would be a snap that destroyed it.
 */
export function snapResizeEdges(input: EdgeSnapInput): EdgeSnapResult {
  const {
    handle,
    page,
    threshold = SNAP_THRESHOLD,
    snapToGuides = true,
    snapToObjects = true,
    grid = null,
    alt = false,
  } = input;
  const excluded = new Set<string>(input.excludeIds ?? []);

  let { nextX: x, nextY: y, nextW: width, nextH: height } = input;
  if (alt) return { x, y, width, height };

  const linesX: number[] = [0, page.width / 2, page.width, page.margins.left, page.width - page.margins.right];
  const linesY: number[] = [0, page.height / 2, page.height, page.margins.top, page.height - page.margins.bottom];
  if (snapToGuides && page.guides) {
    page.guides.forEach((g) => (g.orientation === 'vertical' ? linesX : linesY).push(g.position));
  }
  if (snapToObjects && page.elements) {
    page.elements.forEach((el) => {
      if (excluded.has(el.id) || el.visible === false) return;
      linesX.push(el.x, el.x + el.width / 2, el.x + el.width);
      linesY.push(el.y, el.y + el.height / 2, el.y + el.height);
    });
  }

  /** Nearest line to `value` inside the pull, or `null`. Grid is considered as the last resort only. */
  const nearest = (value: number, lines: number[]): number | null => {
    let bestLine: number | null = null;
    let bestDiff = threshold;
    for (const line of lines) {
      const diff = Math.abs(value - line);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestLine = line;
      }
    }
    if (grid && grid.step > 0) {
      const offset = grid.offset ?? 0;
      const line = offset + Math.round((value - offset) / grid.step) * grid.step;
      if (Math.abs(value - line) < bestDiff) bestLine = line;
    }
    return bestLine;
  };

  let verticalGuide: number | undefined;
  let horizontalGuide: number | undefined;
  let verticalEdge: SnapEdge | undefined;
  let horizontalEdge: SnapEdge | undefined;

  if (handle.includes('e')) {
    const line = nearest(x + width, linesX);
    if (line !== null) {
      width = Math.max(20, line - x);
      verticalGuide = line;
      verticalEdge = { coordinate: line, role: 'end', line };
    }
  }
  if (handle.includes('w')) {
    const right = x + width;
    const line = nearest(x, linesX);
    if (line !== null) {
      const left = Math.min(line, right - 20);
      width = right - left;
      x = left;
      verticalGuide = line;
      verticalEdge = { coordinate: line, role: 'start', line };
    }
  }
  if (handle.includes('s')) {
    const line = nearest(y + height, linesY);
    if (line !== null) {
      height = Math.max(10, line - y);
      horizontalGuide = line;
      horizontalEdge = { coordinate: line, role: 'end', line };
    }
  }
  if (handle.includes('n')) {
    const bottom = y + height;
    const line = nearest(y, linesY);
    if (line !== null) {
      const top = Math.min(line, bottom - 10);
      height = bottom - top;
      y = top;
      horizontalGuide = line;
      horizontalEdge = { coordinate: line, role: 'start', line };
    }
  }

  return { x, y, width, height, verticalGuide, horizontalGuide, verticalEdge, horizontalEdge };
}

/** Exported for the gate and for the renderer's "does this line belong to a box" question. */
export const SNAP_THRESHOLD_PX = SNAP_THRESHOLD;

/** The pull radius in page px for a given zoom: six *screen* pixels, whatever the zoom. */
export const snapThresholdFor = (zoom: number): number => SNAP_THRESHOLD / Math.max(zoom, 0.05);
