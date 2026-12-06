import type { ImageElement } from '../types/publisher';
import { fittedSize } from './imageFrame';

/**
 * Side handles crop; corners resize.
 *
 * A picture in this app is a **frame** with a picture composed inside it — `object-fit`, a zoom
 * (`imageScale`), and a slide (`panX`/`panY`). So dragging the frame's edge has two defensible
 * meanings, and they are different gestures:
 *
 *   · **Resize** changes the frame and `cover` re-fits the picture to it, so the picture *scales* as
 *     you drag. Right when you are laying out a page.
 *   · **Crop** changes the frame and keeps the picture exactly as it was — same painted size, same
 *     distance from the edge you are not dragging. Dragging the left edge in hides picture on the
 *     left; dragging it out reveals more. Right when you are composing.
 *
 * The four sides now crop. The four corners still resize exactly as they did, because a corner is
 * how you size the frame and it has to stay the gesture people know.
 *
 * **One honest limit, and it is geometry, not a shortcut.** Cropping *inward* — making the frame
 * smaller — can always hold the picture still: `cover` re-fits a smaller picture and `imageScale`
 * absorbs the difference (upward, which is always allowed). Cropping *outward* cannot: a larger
 * frame needs a larger picture to keep covering, and a picture cannot be drawn smaller than the
 * frame it has to cover without leaving a gap. So dragging a side out still grows the picture. That
 * is not the crop leaking; it is what `cover` means. The gesture people will judge — pull an edge
 * in to trim a photo — is the one that holds still.
 *
 * The visible consequence, and why it feels like a mask: on every inward drag the picture does not
 * move or scale. Only the frame's edge does, and the frame's edge is what you are holding.
 */

/** Which sides crop. A corner handle is two sides at once, which is exactly why corners are excluded. */
export type CropSide = 'n' | 'e' | 's' | 'w';

const CROPPABLE: ReadonlySet<string> = new Set<CropSide>(['n', 'e', 's', 'w']);

/** Below this the frame is no longer a frame. Matches the bounds `SelectionBox` already uses. */
const MIN_WIDTH = 20;
const MIN_HEIGHT = 10;

/**
 * Whether this element crops on this handle.
 *
 * Only pictures, only the four sides, and never a picture with `object-fit: fill` — `fill` has no
 * picture-scale of its own, so "keep the picture still while the frame moves" has no meaning and the
 * result would be a stretch with extra steps.
 */
export function cropsOnSide(element: { type: string; objectFit?: string }, handle: string): handle is CropSide {
  if (element.type !== 'image') return false;
  if (!CROPPABLE.has(handle)) return false;
  return element.objectFit !== 'fill';
}

export interface CropFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The frame after cropping one side by `delta` (already in design px, positive = the edge moving
 * right/down).
 *
 * Only the dragged edge moves. The opposite edge is returned bit-identical, so a drag cannot walk
 * the frame across the page even by a rounding step — the same rule the grid-snap path in
 * `SelectionBox` follows.
 */
export function cropFrame(frame: CropFrame, handle: CropSide, delta: number): CropFrame {
  if (handle === 'e') {
    return { ...frame, width: Math.max(MIN_WIDTH, frame.width + delta) };
  }
  if (handle === 's') {
    return { ...frame, height: Math.max(MIN_HEIGHT, frame.height + delta) };
  }
  if (handle === 'w') {
    // The right edge is the anchor: it does not move, so the width is whatever is left.
    const width = Math.max(MIN_WIDTH, frame.width - delta);
    return { ...frame, x: frame.x + (frame.width - width), width };
  }
  const height = Math.max(MIN_HEIGHT, frame.height - delta);
  return { ...frame, y: frame.y + (frame.height - height), height };
}

/**
 * What a side drag should write to the element.
 *
 * A crop is the frame **plus** both slides **plus** the zoom, and all three are needed:
 *
 *   · `imageScale` absorbs the re-fit so the painted picture keeps the size it had — upward only,
 *     because drawing it smaller than a frame it must cover would leave a gap. That is why an
 *     inward drag holds the picture still and an outward one grows it.
 *   · `panX`/`panY` keep the picture pinned to the edge the drag does not move — the left edge for
 *     a right drag, the right edge for a left one, and likewise vertically. That is what makes this
 *     a mask rather than a nudge.
 *
 * Both axes are recomputed even though a side handle names one: with the aspect ratio locked,
 * dragging a side changes *both* dimensions of the frame, so correcting only the named axis lets the
 * picture jump sideways.
 *
 * Neither value is invented when the picture has not been measured yet — the frame moves alone.
 */
export function croppedImage(
  element: ImageElement,
  frame: CropFrame,
  handle: CropSide,
  natural: { width: number; height: number } | null
): Partial<ImageElement> {
  if (!natural || natural.width <= 0 || natural.height <= 0) {
    // No measured picture: the frame moves and nothing else is invented. Better a frame-only crop
    // than a picture jumping because its size arrived late.
    return { ...frame };
  }

  const fit = element.objectFit ?? (element.isSticker || element.effectPreset === 'sticker' ? 'contain' : 'cover');
  const fittedBefore = fittedSize({ width: element.width, height: element.height }, natural, fit);
  const scaleBefore = element.imageScale && element.imageScale > 0 ? element.imageScale : 1;
  const pictureWidth = fittedBefore.width * scaleBefore;
  const pictureHeight = fittedBefore.height * scaleBefore;

  /**
   * `cover` re-fits the picture to whatever the frame is, so keeping the picture **the same size on
   * the page** while the frame changes means the zoom has to absorb the difference. That is the
   * whole trick: `imageScale` alone changes, the painted picture does not. Without it the picture
   * would shrink as the frame shrank, and a crop would read as a zoom — which is how a side drag
   * behaved before this file existed.
   */
  const fittedAfter = fittedSize(frame, natural, fit);
  const rawScale = pictureWidth / Math.max(1e-6, fittedAfter.width);
  // The app's own zoom range. Outside it the frame wins and the picture moves a little; better a
  // bounded surprise than a slider that can no longer describe the picture.
  const imageScale = Math.max(1, Math.min(2.5, Number(rawScale.toFixed(4))));
  const drawnWidth = fittedAfter.width * imageScale;
  const drawnHeight = fittedAfter.height * imageScale;

  /**
   * How far the picture runs past each edge of its frame, before this drag.
   *
   * Signs matter here and were wrong first time round: `panX` is positive when the picture is
   * pulled **left**, so the left overhang is `(pictureW - w) * (50 + panX) / 100` and the right one
   * is `(pictureH…) * (50 - panX) / 100`. Getting that backwards slid the picture the wrong way on
   * every drag.
   */
  const before = pictureSurface(element, pictureWidth, pictureHeight);

  /**
   * The edge a drag does not move is the one the picture stays pinned to.
   *
   * Both axes are recomputed, not just the one the handle names: with the aspect ratio locked,
   * dragging a side changes *both* dimensions of the frame, so keeping the picture still needs both
   * slides corrected. Only recomputing one is what made the picture jump diagonally.
   */
  const keepLeft = !handle.includes('w'); // 'w' anchors the right edge, everything else the left
  const keepTop = !handle.includes('n'); // 'n' anchors the bottom edge, everything else the top

  const panForLeft = (overhangLeft: number): number => {
    if (drawnWidth - frame.width <= 0) return 0;
    return Number(
      Math.max(-50, Math.min(50, (100 * overhangLeft) / (drawnWidth - frame.width) - 50)).toFixed(3)
    );
  };
  const panForRight = (overhangRight: number): number => {
    if (drawnWidth - frame.width <= 0) return 0;
    return Number(
      Math.max(-50, Math.min(50, 50 - (100 * overhangRight) / (drawnWidth - frame.width))).toFixed(3)
    );
  };
  const panForTop = (overhangTop: number): number => {
    if (drawnHeight - frame.height <= 0) return 0;
    return Number(
      Math.max(-50, Math.min(50, (100 * overhangTop) / (drawnHeight - frame.height) - 50)).toFixed(3)
    );
  };
  const panForBottom = (overhangBottom: number): number => {
    if (drawnHeight - frame.height <= 0) return 0;
    return Number(
      Math.max(-50, Math.min(50, 50 - (100 * overhangBottom) / (drawnHeight - frame.height))).toFixed(3)
    );
  };

  return {
    ...frame,
    imageScale,
    panX: keepLeft ? panForLeft(before.overhangLeft) : panForRight(before.overhangRight),
    panY: keepTop ? panForTop(before.overhangTop) : panForBottom(before.overhangBottom),
  };
}

/** How far the painted picture runs past each edge of its frame, in design px. */
function pictureSurface(
  element: { width: number; height: number; panX?: number; panY?: number },
  pictureWidth: number,
  pictureHeight: number
): { overhangLeft: number; overhangRight: number; overhangTop: number; overhangBottom: number } {
  const panX = element.panX || 0;
  const panY = element.panY || 0;
  return {
    overhangLeft: (pictureWidth - element.width) * ((50 + panX) / 100),
    overhangRight: (pictureWidth - element.width) * ((50 - panX) / 100),
    overhangTop: (pictureHeight - element.height) * ((50 + panY) / 100),
    overhangBottom: (pictureHeight - element.height) * ((50 - panY) / 100),
  };
}
