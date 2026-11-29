/**
 * One set of handlers per element, reused until the element itself changes.
 *
 * The element row used to hand `ElementRenderer` three freshly-built arrows on every render. That is
 * enough to defeat `React.memo`, and the canvas renders on every animation frame of a drag — so a
 * memoised renderer was being re-run for every element on the page, sixty times a second, for nothing.
 *
 * The cache keys on the element *object*, not its id: the document is immutable, so the same object
 * means the same element, and a changed one means work is genuinely needed. It is deliberately a plain
 * map plus a getter rather than a hook, so the rule can be tested without React.
 */
export interface HandlerCache<T> {
  get(element: { id: string }, build: () => T): T;
  size(): number;
}

const PRUNE_AT = 600;

export function createHandlerCache<T>(): HandlerCache<T> {
  const entries = new Map<string, { element: unknown; value: T }>();
  return {
    get(element, build) {
      const hit = entries.get(element.id);
      if (hit && hit.element === element) return hit.value;
      const value = build();
      if (entries.size > PRUNE_AT) entries.clear();
      entries.set(element.id, { element, value });
      return value;
    },
    size: () => entries.size,
  };
}
