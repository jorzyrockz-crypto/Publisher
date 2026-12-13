import type { PublisherElement } from '../types/publisher';

/** A point in paper coordinates — the same space `element.x` / `element.y` live in. */
export interface PaperPoint {
  x: number;
  y: number;
}

/**
 * Is this paper-space point inside the painted box of `element`, rotation included?
 *
 * The canvas paints each object as a `left/top/width/height` box with `transform: rotate(θ)` and
 * `transformOrigin: 'center center'` (see the element render in `PageCanvas`). So the painted region is the
 * rectangle turned about its own centre — not the unrotated `x/y/w/h` rect, and not the axis-aligned bounds of the
 * turned rect. Testing the unrotated rect would claim hits in the empty corners a tilted object leaves behind and
 * would miss the real corners it sweeps over.
 *
 * Rather than special-casing θ = 0, turn the *point* back by −θ about the centre and test it against the plain rect.
 * That is one rotation instead of four, and it is exactly the inverse of what the renderer does.
 */
export function isPointInsideElement(
  point: PaperPoint,
  element: Pick<PublisherElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>
): boolean {
  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;
  const angle = element.rotation || 0;
  let localX = point.x;
  let localY = point.y;
  if (angle !== 0) {
    const radians = (-angle * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const dx = point.x - cx;
    const dy = point.y - cy;
    localX = cx + dx * cos - dy * sin;
    localY = cy + dx * sin + dy * cos;
  }
  return (
    localX >= element.x &&
    localX <= element.x + element.width &&
    localY >= element.y &&
    localY <= element.y + element.height
  );
}

/** Can this object receive a press at all? Hidden and locked layers are not part of the hit test. */
export function isPressable(element: PublisherElement): boolean {
  return element.visible !== false && !element.locked;
}

/**
 * The object a press should act on, given the paper-space point the pointer landed on.
 *
 * Normally this is simply the frontmost pressable object under the pointer, which is what the DOM would have
 * delivered anyway. The exception is the one the canvas promises: **a press inside an already-selected object acts
 * on that object**, even when something else covers it.
 *
 * That promise exists because of the Layers panel. Its whole job is letting you reach the objects that other things
 * sit on top of — and once you have reached one, having the next press silently handed to the covering object means
 * you cannot nudge, scale or reposition the thing you just selected without first moving whatever covers it. The
 * frontmost *selected* object under the pointer wins, so a plain press really means "the object I selected".
 *
 * Shift/Ctrl presses are exempt and stay pure front-to-back: extending a selection across a stack is a deliberate
 * act, and reaching for the object *behind* the one you can see is the normal way to build a multi-selection.
 *
 * `elements` must be in paint order (back to front); the last match wins.
 */
export function pickPressTarget(
  elements: PublisherElement[],
  point: PaperPoint,
  options: { selectedIds: string[]; extending: boolean }
): PublisherElement | null {
  const hits = elements.filter((el) => isPressable(el) && isPointInsideElement(point, el));
  if (hits.length === 0) return null;
  if (!options.extending) {
    const selected = new Set(options.selectedIds);
    for (let i = hits.length - 1; i >= 0; i -= 1) {
      if (selected.has(hits[i].id)) return hits[i];
    }
  }
  return hits[hits.length - 1];
}
