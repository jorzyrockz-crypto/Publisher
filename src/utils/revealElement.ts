/**
 * "Show me where this layer is" — from the layer list, without hunting for it on the page.
 *
 * The panel exists for the objects you cannot click: something at the back of a page, behind a picture, off the edge of
 * the paper. Selecting one from the list already tells you its name; this brings the page to it, so the selection ring
 * appears somewhere you can actually see. Without it the complaint is fair — you pick "Backdrop" out of the list, the
 * canvas does not move, and you have no idea which of forty objects you just selected.
 *
 * Like the caret point and the drawer request, this is a one-way request rather than context state: the canvas owns
 * the scroll container, the panel does not, and threading a scroll position through the publisher context would make
 * every mouse move a candidate re-render of the whole editor.
 */

export const REVEAL_ELEMENT_EVENT = 'studiopress:reveal-element';

/** Ask the canvas to bring `elementId` into view, at a zoom where it can be worked on. */
export function requestRevealElement(elementId: string): void {
  window.dispatchEvent(new CustomEvent(REVEAL_ELEMENT_EVENT, { detail: { elementId } }));
}

/** The element a reveal event is about, or `null` if the event is something else. */
export function revealTargetOf(event: Event): string | null {
  const id = (event as CustomEvent<{ elementId?: unknown }>).detail?.elementId;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

/**
 * How far the page has to move, in layout pixels, to put `point` in the middle of `usable`.
 *
 * `usable` is the part of the canvas the floating panels are not covering — the same rectangle `fitBesidePanel` frames
 * a page inside — because centring on the container's middle would put the object under the Inspector on a laptop.
 * The caller's `scrollLeft`/`scrollTop` are read by the canvas itself, so this returns the two numbers to set.
 *
 * Rounded, because a fractional scroll offset lands the clipping of every element on a half pixel and the whole page
 * goes soft on a zoomed display.
 */
export function revealScrollOffset(
  point: { x: number; y: number },
  usable: { left: number; top: number; right: number; bottom: number },
  container: { left: number; top: number },
  zoom: number
): { left: number; top: number } {
  const centreX = (usable.left + usable.right) / 2;
  const centreY = (usable.top + usable.bottom) / 2;
  return {
    left: Math.round(point.x - (centreX - container.left)),
    top: Math.round(point.y - (centreY - container.top)),
  };
}

/**
 * The zoom to reveal at: enough to see the object properly, never so much that a small element fills the screen.
 *
 * Zooming to fit *the object* is the obvious rule and the wrong one: a 24 px dot would be magnified until it is the
 * whole canvas, which tells you nothing about where it sits on the page. So the object is framed, but the view is not
 * allowed past `maxZoom` — and if it is already comfortable at the current zoom, the canvas does not zoom at all, only
 * scrolls. Moving the page under someone who did not ask for it to change scale is the ruder half of a jump.
 */
export function revealZoom(
  elementSize: { width: number; height: number },
  usable: { width: number; height: number },
  currentZoom: number,
  maxZoom: number,
  padding = 120
): number {
  const fitX = (usable.width - padding) / Math.max(elementSize.width, 1);
  const fitY = (usable.height - padding) / Math.max(elementSize.height, 1);
  const fit = Math.min(fitX, fitY);
  // Only ever zoom *in* towards a comfortable size, never out: zooming away from what you just asked to see is worse
  // than leaving the scale alone. `maxZoom` keeps a small object from filling the canvas.
  return Math.max(Math.min(fit, maxZoom), currentZoom);
}
