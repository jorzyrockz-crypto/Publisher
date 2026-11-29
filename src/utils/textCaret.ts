/**
 * Where the click asked for the caret.
 *
 * Entering text editing is a React state change, so the editor does not exist yet at the moment of the
 * click — by the time it mounts, the browser's own caret has been thrown away and the old code put the
 * caret at the end of the box. The click point is therefore carried across the commit here, and the
 * editor picks it up when it mounts. One pending point at a time: a press that never opens an editor
 * leaves a stale one behind, and the next edit consumes it, so it is also cleared by `takeCaretPoint`.
 */
let pending: { elementId: string; x: number; y: number } | null = null;

export function rememberCaretPoint(elementId: string, x: number, y: number): void {
  pending = { elementId, x, y };
}

export function takeCaretPoint(elementId: string): { x: number; y: number } | null {
  if (!pending || pending.elementId !== elementId) return null;
  const point = { x: pending.x, y: pending.y };
  pending = null;
  return point;
}

/** The caret under a screen point, in whichever API this browser has. */
export function caretRangeAt(x: number, y: number): Range | null {
  const doc = document as Document & {
    caretRangeFromPoint?: (px: number, py: number) => Range | null;
    caretPositionFromPoint?: (px: number, py: number) => { offsetNode: Node; offset: number } | null;
  };
  if (typeof doc.caretRangeFromPoint === 'function') return doc.caretRangeFromPoint(x, y);
  if (typeof doc.caretPositionFromPoint === 'function') {
    const position = doc.caretPositionFromPoint(x, y);
    if (!position) return null;
    const range = document.createRange();
    range.setStart(position.offsetNode, position.offset);
    range.collapse(true);
    return range;
  }
  return null;
}
