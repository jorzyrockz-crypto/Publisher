/**
 * Snapping for **papers**, not for what is printed on them.
 *
 * On the artboard a page is a sheet lying on a pasteboard, and teachers line sheets up by eye —
 * edge to edge, or centred under one another. Elements have snapped for a while (`calculateSnap`);
 * papers never did, so every alignment was done by hand and a row of four looked like a row of
 * four-ish.
 *
 * The pull is measured in **screen** pixels by the caller (`8 / zoom`), so it feels the same at 20%
 * as at 200% — the same reason the element threshold is scaled.
 *
 * A snap also has to leave the gap the chrome needs. Each paper carries its name above it, its action
 * column down its right edge and its size below it, so two papers that snap edge-to-edge end up with
 * one paper's buttons on the other. `gap` is that requirement in artboard pixels (`ARTBOARD_GAP`): once
 * a snap has been found, a paper that would land *inside* the gutter is pushed out to it — still the
 * alignment the person was going for, with the room for the chrome kept.
 */

export interface PaperRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PaperSnap {
  x: number;
  y: number;
  /** Artboard x to draw a guide down, when the paper snapped sideways. */
  guideX?: number;
  /** Artboard y to draw a guide across, when the paper snapped up or down. */
  guideY?: number;
}

/** Edge guesses for one axis: the three ways a rectangle can meet a line. */
interface Best {
  delta: number;
  position: number;
  guide: number;
}

const better = (best: Best | null, delta: number, position: number, guide: number): Best | null =>
  Math.abs(delta) < Math.abs(best?.delta ?? Infinity) ? { delta, position, guide } : best;

/**
 * Nudge one axis out of a neighbour's gutter.
 *
 * Only the *adjacent* case moves: a paper that would sit 0–`gap` px from another, with the two of them
 * overlapping on the other axis. Papers already overlapping are a deliberate stack and are left alone —
 * that is a collage, not a row.
 */
function keepGutter(rect: PaperRect, others: PaperRect[], gap: number, axis: 'x' | 'y'): number {
  const size = axis === 'x' ? rect.width : rect.height;
  let next = axis === 'x' ? rect.x : rect.y;

  for (const other of others) {
    const overlap =
      axis === 'x'
        ? Math.min(rect.y + rect.height, other.y + other.height) - Math.max(rect.y, other.y)
        : Math.min(rect.x + rect.width, other.x + other.width) - Math.max(rect.x, other.x);
    if (overlap <= 0) continue;

    const after = axis === 'x' ? other.x + other.width : other.y + other.height;
    const before = axis === 'x' ? other.x : other.y;

    if (next >= after - 0.5 && next - after < gap) {
      next = after + gap;
      continue;
    }
    if (next + size <= before + 0.5 && before - (next + size) < gap) {
      next = before - gap - size;
    }
  }
  return next;
}

/**
 * @param proposed where the drag has put the paper, in artboard pixels
 * @param others   every other paper on the artboard
 * @param threshold pull radius in artboard pixels (`8 / zoom` at the call site)
 * @param gap      room the chrome needs beside a paper (`ARTBOARD_GAP`); a snapped paper is never
 *                 left closer to a neighbour than this
 */
export function snapPaperPosition(
  proposed: PaperRect,
  others: PaperRect[],
  threshold: number,
  gap = 0
): PaperSnap {
  const targetsX: number[] = [0];
  const targetsY: number[] = [0];
  for (const other of others) {
    targetsX.push(other.x, other.x + other.width / 2, other.x + other.width);
    targetsY.push(other.y, other.y + other.height / 2, other.y + other.height);
  }

  const spansX = [0, proposed.width / 2, proposed.width];
  const spansY = [0, proposed.height / 2, proposed.height];

  let bestX: Best | null = null;
  let bestY: Best | null = null;

  for (const target of targetsX) {
    for (const span of spansX) {
      const delta = target - (proposed.x + span);
      if (Math.abs(delta) <= threshold) bestX = better(bestX, delta, proposed.x + delta, target);
    }
  }
  for (const target of targetsY) {
    for (const span of spansY) {
      const delta = target - (proposed.y + span);
      if (Math.abs(delta) <= threshold) bestY = better(bestY, delta, proposed.y + delta, target);
    }
  }

  const settled: PaperRect = {
    x: Math.round(bestX ? bestX.position : proposed.x),
    y: Math.round(bestY ? bestY.position : proposed.y),
    width: proposed.width,
    height: proposed.height,
  };

  // A snapped paper keeps the gap; a free-dragged one is left exactly where it was put — free placement
  // on a pasteboard is the point of a pasteboard, and a collage keeps its overlaps. Documents are
  // tidied on load for the rest.
  if (gap > 0) {
    if (bestX) settled.x = keepGutter(settled, others, gap, 'x');
    if (bestY) settled.y = keepGutter(settled, others, gap, 'y');
  }
  const { x, y } = settled;

  return {
    x,
    y,
    guideX: bestX ? bestX.guide : undefined,
    guideY: bestY ? bestY.guide : undefined,
  };
}
