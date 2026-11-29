import type { ViewportRect } from './canvasInsets';

/**
 * What floating panels are covering the canvas right now.
 *
 * A module-level store rather than context state: the rect is published by `PinnedPanel` on open,
 * close and resize, and consumed by the canvas. Putting it in `PublisherContext` would re-render every
 * consumer in the app (toolbar, both sidebars, every page) because one panel moved — for information
 * exactly one component needs. `useSyncExternalStore` gives the canvas that one subscription.
 *
 * Keyed, because more than one pinned surface can exist over time; publishing `null` removes it.
 */
const covered = new Map<string, ViewportRect>();
let snapshot: ViewportRect[] = [];
const listeners = new Set<() => void>();

const same = (a: ViewportRect, b: ViewportRect): boolean =>
  Math.abs(a.left - b.left) < 0.5 &&
  Math.abs(a.top - b.top) < 0.5 &&
  Math.abs(a.right - b.right) < 0.5 &&
  Math.abs(a.bottom - b.bottom) < 0.5;

export function setCanvasOcclusion(id: string, rect: ViewportRect | null): void {
  const previous = covered.get(id);
  if (!rect) {
    if (!previous) return;
    covered.delete(id);
  } else {
    if (previous && same(previous, rect)) return;
    covered.set(id, rect);
  }
  snapshot = [...covered.values()];
  listeners.forEach((listener) => listener());
}

export function subscribeCanvasOcclusion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stable between changes, which is what `useSyncExternalStore` requires. */
export function getCanvasOcclusions(): ViewportRect[] {
  return snapshot;
}
