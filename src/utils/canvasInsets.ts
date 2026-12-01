/**
 * Geometry for "the canvas fits beside an open panel".
 *
 * A pinned panel (Layers) floats over the pasteboard's right edge. The canvas does not resize — the
 * panel is a tool you keep open, not a mode — so the only way the paper can stay fully visible is for
 * the *fit* to know what the panel covers.
 *
 * Everything here is a pure function of rectangles in viewport coordinates (the same coordinates as
 * `getBoundingClientRect()`), so the behaviour can be checked without a DOM and the component stays
 * about state rather than arithmetic.
 */

export interface ViewportRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Insets {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const NO_INSETS: Insets = { left: 0, top: 0, right: 0, bottom: 0 };

export const widthOf = (rect: ViewportRect): number => rect.right - rect.left;
export const heightOf = (rect: ViewportRect): number => rect.bottom - rect.top;

export function overlaps(a: ViewportRect, b: ViewportRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** How close to an edge a panel has to sit before the canvas makes room for it. */
export const EDGE_SLACK = 64;

/**
 * How much of each edge the covered rectangles take.
 *
 * A panel counts for the edge it is nearest to, provided it is actually near one — the pinned panels
 * sit a 12 px gap inside the workspace corner, so "flush" would never match, and a rectangle floating
 * in the middle of the canvas cannot be uncovered by shrinking the paper anyway.
 */
export function edgeInsets(viewport: ViewportRect, covered: ViewportRect[], slack = EDGE_SLACK): Insets {
  const insets: Insets = { ...NO_INSETS };
  const vw = widthOf(viewport);
  const vh = heightOf(viewport);

  for (const rect of covered) {
    if (!overlaps(viewport, rect)) continue;

    const distances = {
      left: rect.left - viewport.left,
      right: viewport.right - rect.right,
      top: rect.top - viewport.top,
      bottom: viewport.bottom - rect.bottom,
    };
    const edge = (Object.keys(distances) as Array<keyof Insets>).reduce((best, key) =>
      distances[key] < distances[best] ? key : best
    );
    if (distances[edge] > slack) continue;

    if (edge === 'right') insets.right = Math.max(insets.right, Math.min(vw, viewport.right - rect.left));
    if (edge === 'left') insets.left = Math.max(insets.left, Math.min(vw, rect.right - viewport.left));
    if (edge === 'bottom') insets.bottom = Math.max(insets.bottom, Math.min(vh, viewport.bottom - rect.top));
    if (edge === 'top') insets.top = Math.max(insets.top, Math.min(vh, rect.bottom - viewport.top));
  }

  // Never let the two sides of an axis eat the whole rectangle.
  if (insets.left + insets.right >= vw) {
    const half = vw / 2;
    insets.left = Math.min(insets.left, half);
    insets.right = Math.min(insets.right, half);
  }
  if (insets.top + insets.bottom >= vh) {
    const half = vh / 2;
    insets.top = Math.min(insets.top, half);
    insets.bottom = Math.min(insets.bottom, half);
  }

  return insets;
}

/**
 * Which side of the window a dock is attached to.
 *
 * Declared rather than inferred, and the reason is a bug this file used to have. `edgeInsets` picks the edge a
 * rectangle is *nearest*, which is right for a pinned panel floating inside the workspace. A dock is `fixed` to the
 * window — it starts above the canvas viewport (which begins below the toolbars) and ends below it — so its rect is
 * taller than the viewport and the nearest edge by distance is the *top*, not the right. The page then got its room
 * from the wrong side. A dock knows which edge it is on; saying so is both cheaper and correct.
 */
export type DockEdge = 'left' | 'right' | 'top' | 'bottom';

/** A surface attached to an edge of the window, and the rectangle it occupies. */
export interface DockReservation {
  edge: DockEdge;
  rect: ViewportRect;
}

/**
 * How much of the viewport a set of docks take, measured from the edge each one declares.
 *
 * Only the overlap counts — a dock fixed to the window can extend above and below the canvas viewport, and taking its
 * raw width from the viewport's edge would reserve the same strip either way, which is what we want, but taking its
 * *height* as a top inset would be nonsense. So each reservation contributes thickness on its own axis, clamped to the
 * viewport and to half of it (a dock wider than the canvas must not invert the usable rect).
 */
export function dockInsets(viewport: ViewportRect, reservations: DockReservation[]): Insets {
  const insets: Insets = { ...NO_INSETS };
  const vw = widthOf(viewport);
  const vh = heightOf(viewport);

  for (const { edge, rect } of reservations) {
    if (!overlaps(viewport, rect)) continue;
    if (edge === 'right' || edge === 'left') {
      const thickness = edge === 'right' ? viewport.right - rect.left : rect.right - viewport.left;
      const capped = Math.min(Math.max(thickness, 0), vw / 2);
      insets[edge] = Math.max(insets[edge], capped);
    } else {
      const thickness = edge === 'bottom' ? viewport.bottom - rect.top : rect.bottom - viewport.top;
      const capped = Math.min(Math.max(thickness, 0), vh / 2);
      insets[edge] = Math.max(insets[edge], capped);
    }
  }

  return insets;
}

/** The rectangle the canvas can actually show: the viewport minus the covered edges. */
export function insetRect(viewport: ViewportRect, insets: Insets): ViewportRect {
  return {
    left: viewport.left + insets.left,
    top: viewport.top + insets.top,
    right: viewport.right - insets.right,
    bottom: viewport.bottom - insets.bottom,
  };
}

/**
 * The zoom at which a page fits inside `usable`, never above `cap` (the zoom already on screen — the
 * panel makes room by shrinking, it never magnifies).
 */
export function fitZoomFor(
  page: { width: number; height: number },
  usable: ViewportRect,
  pad: { x: number; y: number },
  min: number,
  max: number,
  cap: number
): number {
  const scaleX = (widthOf(usable) - pad.x) / page.width;
  const scaleY = (heightOf(usable) - pad.y) / page.height;
  const fit = Math.min(scaleX, scaleY, cap);
  if (!Number.isFinite(fit)) return Math.min(max, Math.max(min, cap));
  return Number(Math.min(max, Math.max(min, fit)).toFixed(3));
}

/**
 * Scroll offsets that put a content point (in design units, relative to the pasteboard origin) at
 * `offset` — the distance from the scroll container's top-left corner where we want it to land.
 *
 *   content px  = point × zoom
 *   viewport px = content px − scroll
 */
export function scrollToCentre(
  point: { x: number; y: number },
  zoom: number,
  offset: { x: number; y: number }
): { left: number; top: number } {
  return { left: point.x * zoom - offset.x, top: point.y * zoom - offset.y };
}

/** Where a rectangle's middle sits, in the same units as `point` above. */
export const centreOf = (rect: ViewportRect): { x: number; y: number } => ({
  x: rect.left + widthOf(rect) / 2,
  y: rect.top + heightOf(rect) / 2,
});
