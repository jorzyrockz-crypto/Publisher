/**
 * One gesture, two doors: creating a guide from the ruler, and moving one on the canvas.
 *
 * These were separate before and had drifted apart — creating committed on *press* and ignored the drag,
 * while moving had no snapping, no clamping and no way to cancel. The divergence was not code anyone wrote
 * on purpose; it was two implementations of one rule.
 *
 * So the interaction is defined once here and both call sites supply only the things that differ: where the
 * pointer is measured from, and what committing means. Everything about *when* something happens — the 2 px
 * threshold, the outside-the-ruler rule, Escape, one-history-entry — lives in this file.
 */

import { snapGuidePosition, isInsidePage, type GuideOrientation, type GuideSnapInput } from './guideSnap';

export interface GuideGestureConfig {
  orientation: GuideOrientation;
  /** Page px per screen px at this zoom, for screen-px thresholds. */
  zoom: number;
  /** The page's extent along this axis, in page px. */
  pageSize: number;
  /** Pointer position → page px. The ruler and the canvas measure from different rectangles. */
  pagePositionAt: (e: MouseEvent | PointerEvent) => number;
  /**
   * Whether releasing here abandons the gesture — drives cancel-vs-create and move-vs-delete.
   *
   * Named for the page because that is what it meant originally; both call sites now answer "is the
   * pointer over a ruler strip", which is Publisher's cancel zone.
   */
  isOutsidePage: (e: MouseEvent | PointerEvent) => boolean;
  /** Everything else snapping needs; the live values are re-read on every move so a toggle applies mid-drag. */
  snap: () => Omit<GuideSnapInput, 'raw' | 'pageSize' | 'zoom' | 'orientation' | 'shift' | 'alt'>;
  /** A live, uncommitted position — `null` when the gesture ends, whatever the reason. */
  onDraft: (position: number | null, outside: boolean) => void;
  /** Release inside the page. `position` is snapped and already committed-worthy. */
  onCommit: (position: number) => void;
  /** Release outside the page. For a create, this means "do nothing"; the caller decides. */
  onOutside: (position: number) => void;
  /** Escape. For a create this is a no-op on the document; a move must revert. */
  onCancel: () => void;
}

/** A press that moves less than this many screen px is a click, not a drag. */
export const GUIDE_DRAG_THRESHOLD_PX = 2;

/**
 * Run a guide gesture from a press.
 *
 * Returns a teardown function so a caller that unmounts mid-drag (a page change, an unmount) does not leave
 * window listeners wired to a dead component.
 */
export function beginGuideGesture(
  down: MouseEvent | React.MouseEvent | PointerEvent,
  config: GuideGestureConfig
): () => void {
  const {
    orientation,
    zoom,
    pageSize,
    pagePositionAt,
    isOutsidePage,
    snap,
    onDraft,
    onCommit,
    onOutside,
    onCancel,
  } = config;

  const startX = down.clientX;
  const startY = down.clientY;
  let started = false;
  let latest = pagePositionAt(down as unknown as MouseEvent);
  /**
   * The last position the draft actually showed.
   *
   * The release must commit *this*, not a fresh solve. Re-solving on `mouseup` looked equivalent and was
   * not: the modifier state there is whatever the release event carried, so letting go of Alt (or Shift)
   * before the button rewrote a drag that had already been decided — the draft said 410 and the commit
   * said 408. What you see during the drag is what you get.
   */
  let shown: number | null = null;
  let outside = false;
  let finished = false;

  /**
   * Which event family to listen for, decided once from how the gesture *started*.
   *
   * This is the bug that made guides undraggable, and it is a browser guarantee rather than a quirk: the
   * guide is grabbed with `pointerdown`, whose default action includes starting a compatibility mouse-event
   * sequence — so the `preventDefault()` that stops text/selection also stops `mousemove` and `mouseup` from
   * ever arriving. The listeners below were `mousemove`/`mouseup`, so the drag received exactly one move (the
   * press itself) and no release: it never followed the pointer and never committed. Holding and releasing
   * changed nothing, which is precisely what it looked like from the outside.
   *
   * A pointer-started gesture now listens for pointer events; a mouse-started one (the rulers still press with
   * `onMouseDown`) listens for mouse events. Mixing the two would reintroduce the same silence.
   */
  const pointerGesture = down.type.startsWith('pointer');
  const MOVE = pointerGesture ? 'pointermove' : 'mousemove';
  const UP = pointerGesture ? 'pointerup' : 'mouseup';

  const resolve = (e: MouseEvent | PointerEvent) => {
    const raw = pagePositionAt(e);
    latest = raw;
    outside = isOutsidePage(e);
    const result = snapGuidePosition({
      raw,
      pageSize,
      zoom,
      orientation,
      shift: e.shiftKey,
      alt: e.altKey,
      ...snap(),
    });
    return result.position;
  };

  const move = (e: MouseEvent | PointerEvent) => {
    const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
    if (!started && moved <= GUIDE_DRAG_THRESHOLD_PX) return;
    started = true;
    shown = resolve(e);
    onDraft(shown, outside);
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener(MOVE, move as EventListener);
    window.removeEventListener(UP, up as EventListener);
    window.removeEventListener('keydown', key);
  };

  const up = (e: MouseEvent | PointerEvent) => {
    finish();
    // Re-resolve only the *outside* question, which depends on where the pointer is; the position is the
    // one the drag was already showing.
    outside = isOutsidePage(e);
    const position = shown ?? resolve(e);
    onDraft(null, outside);
    // A press with no movement is a click: it never creates and never deletes.
    if (!started) return;
    if (outside) {
      onOutside(position);
      return;
    }
    onCommit(position);
  };

  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    // Escape must not also reach the canvas, where it would clear the selection mid-gesture.
    e.preventDefault();
    e.stopPropagation();
    finish();
    onDraft(null, false);
    onCancel();
  };

  window.addEventListener(MOVE, move as EventListener);
  window.addEventListener(UP, up as EventListener);
  window.addEventListener('keydown', key);

  return finish;
}

/** Export the boundary rule here too, so a caller never has to reach into `guideSnap` for it. */
export { isInsidePage };
