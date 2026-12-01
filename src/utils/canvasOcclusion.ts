import type { DockReservation, ViewportRect } from './canvasInsets';

/**
 * What floating panels are covering the canvas, and what a dock has taken of it.
 *
 * Two lists, because they answer two different questions — and the difference is the whole reason this file
 * has a second one.
 *
 * **`covered`** — rectangles floating *over* the canvas. A pinned panel (Layers) sits on top of the
 * pasteboard, so the canvas asks "does this rect overlap the paper I am about to frame?". When the paper
 * happens to sit clear of the panel there is nothing to do, and that rule is what stops a panel opening from
 * jerking a view that was already fine (`docs/layers-canvas-fit-plan.md`, rule 1).
 *
 * **`reserved`** — a dock that has deliberately taken an edge. Backdrop Studio is not floating over the page
 * in the hope of being missed: the reader opened a work surface and the page beside it is the thing being
 * judged. So it does not ask "do I overlap?" — it says "this much of the right edge is mine", and the canvas
 * frames the paper in what is left and centres it there. An overlap test would be the wrong question twice
 * over: at fit zoom the paper usually *is* clear of the dock, so nothing would happen, and "make room only
 * when covered" reproduces exactly the bug this replaces — a page centred under a panel, half out of sight.
 *
 * Both hold *rects*, and both are folded into insets by the same pure geometry (`edgeInsets`), because a
 * dock flush to an edge and a panel clamped 12 px inside one are the same shape of fact. What differs is
 * only the trigger: a reserved rect makes the canvas re-fit unconditionally; a covered one only when it
 * actually covers the paper.
 *
 * Module-level stores rather than context state: they are published by the surfaces themselves (on open, on
 * resize, `null` on close) and consumed by the canvas alone. Putting either in `PublisherContext` would
 * re-render every consumer in the app because one panel moved, for information exactly one component needs.
 * `useSyncExternalStore` gives the canvas that one subscription.
 *
 * Keyed, because more than one surface can exist over time; publishing `null` removes an entry.
 */
const covered = new Map<string, ViewportRect>();
const reserved = new Map<string, DockReservation>();
let coveredSnapshot: ViewportRect[] = [];
let reservedSnapshot: DockReservation[] = [];
const listeners = new Set<() => void>();

const same = (a: ViewportRect, b: ViewportRect): boolean =>
  Math.abs(a.left - b.left) < 0.5 &&
  Math.abs(a.top - b.top) < 0.5 &&
  Math.abs(a.right - b.right) < 0.5 &&
  Math.abs(a.bottom - b.bottom) < 0.5;

const notify = () => listeners.forEach((listener) => listener());

function publish(store: Map<string, ViewportRect>, id: string, rect: ViewportRect | null): boolean {
  const previous = store.get(id);
  if (!rect) {
    if (!previous) return false;
    store.delete(id);
    return true;
  }
  if (previous && same(previous, rect)) return false;
  store.set(id, rect);
  return true;
}

/** Same rule for a reservation, which carries an edge as well as a rectangle. */
function publishDock(id: string, next: DockReservation | null): boolean {
  const previous = reserved.get(id);
  if (!next) {
    if (!previous) return false;
    reserved.delete(id);
    return true;
  }
  if (previous && previous.edge === next.edge && same(previous.rect, next.rect)) return false;
  reserved.set(id, next);
  return true;
}

/** A surface floating over the canvas: room is made only if it covers the paper. */
export function setCanvasOcclusion(id: string, rect: ViewportRect | null): void {
  if (!publish(covered, id, rect)) return;
  coveredSnapshot = [...covered.values()];
  notify();
}

/**
 * A dock taking an edge of the canvas: room is made unconditionally, and the paper centres in what is left.
 *
 * The rect is in **visual** pixels — `getBoundingClientRect` space — like every other rect here, so the canvas
 * can compare it against its own measurement without converting. The edge is declared rather than inferred: a
 * `fixed` dock is taller than the canvas viewport, and nearest-edge arithmetic would read that as a *top* inset.
 */
export function reserveCanvasEdge(id: string, reservation: DockReservation | null): void {
  if (!publishDock(id, reservation)) return;
  reservedSnapshot = [...reserved.values()];
  notify();
}

export function subscribeCanvasOcclusion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stable between changes, which is what `useSyncExternalStore` requires. */
export function getCanvasOcclusions(): ViewportRect[] {
  return coveredSnapshot;
}

/** Stable between changes for the same reason. Empty until a dock opens. */
export function getCanvasReserved(): DockReservation[] {
  return reservedSnapshot;
}
