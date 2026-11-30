import { PublisherElement, Page, PageGuide } from '../types/publisher';

export interface SnapResult {
  x: number;
  y: number;
  horizontalGuide?: number; // Y position of alignment guide
  verticalGuide?: number; // X position of alignment guide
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
  grid: SnapGrid | null = null
): SnapResult {
  let snappedX = proposedX;
  let snappedY = proposedY;
  let verticalGuide: number | undefined;
  let horizontalGuide: number | undefined;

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

  // Add other elements' edge and center points
  if (snapToObjects && page.elements) {
    page.elements.forEach((el) => {
      if (el.id === currentElementId) return;
      targetXPoints.push(el.x, el.x + el.width / 2, el.x + el.width);
      targetYPoints.push(el.y, el.y + el.height / 2, el.y + el.height);
    });
  }

  let minDiffX = threshold;
  let minDiffY = threshold;

  // Grid: the nearest line wins only if it is closer than anything found so far on that axis, so a guide or
  // the page centre is never overridden by a grid line a few pixels away. Edges are tested explicitly rather
  // than through a shared helper, because which edge snapped decides whether the box moves or only one side
  // does — conflating them is how a "snapped" box ends up a half-step off the line it claims to sit on.
  if (grid && grid.step > 0) {
    const offset = grid.offset ?? 0;
    const nearest = (value: number) => offset + Math.round((value - offset) / grid.step) * grid.step;
    const consider = (edge: number, axis: 'x' | 'y', placement: (line: number) => number) => {
      const line = nearest(edge);
      const diff = Math.abs(edge - line);
      if (diff > threshold) return;
      if (axis === 'x') {
        if (diff < minDiffX) {
          minDiffX = diff;
          snappedX = placement(line);
          verticalGuide = line;
        }
      } else if (diff < minDiffY) {
        minDiffY = diff;
        snappedY = placement(line);
        horizontalGuide = line;
      }
    };

    // Left / centre / right against the vertical lines; top / centre / bottom against the horizontal ones.
    consider(currentLeft, 'x', (line) => line);
    consider(currentCenterX, 'x', (line) => line - width / 2);
    consider(currentRight, 'x', (line) => line - width);
    consider(currentTop, 'y', (line) => line);
    consider(currentCenterY, 'y', (line) => line - height / 2);
    consider(currentBottom, 'y', (line) => line - height);
  }

  // Snap X: check left, center, right
  for (const target of targetXPoints) {
    // Snap Left
    if (Math.abs(currentLeft - target) < minDiffX) {
      minDiffX = Math.abs(currentLeft - target);
      snappedX = target;
      verticalGuide = target;
    }
    // Snap Center
    else if (Math.abs(currentCenterX - target) < minDiffX) {
      minDiffX = Math.abs(currentCenterX - target);
      snappedX = target - width / 2;
      verticalGuide = target;
    }
    // Snap Right
    else if (Math.abs(currentRight - target) < minDiffX) {
      minDiffX = Math.abs(currentRight - target);
      snappedX = target - width;
      verticalGuide = target;
    }
  }

  // Snap Y: check top, center, bottom
  for (const target of targetYPoints) {
    // Snap Top
    if (Math.abs(currentTop - target) < minDiffY) {
      minDiffY = Math.abs(currentTop - target);
      snappedY = target;
      horizontalGuide = target;
    }
    // Snap Center
    else if (Math.abs(currentCenterY - target) < minDiffY) {
      minDiffY = Math.abs(currentCenterY - target);
      snappedY = target - height / 2;
      horizontalGuide = target;
    }
    // Snap Bottom
    else if (Math.abs(currentBottom - target) < minDiffY) {
      minDiffY = Math.abs(currentBottom - target);
      snappedY = target - height;
      horizontalGuide = target;
    }
  }

  return {
    x: Math.round(snappedX),
    y: Math.round(snappedY),
    verticalGuide,
    horizontalGuide,
  };
}
