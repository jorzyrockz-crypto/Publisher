import type { ImageElement } from '../types/publisher';
import { fittedSize, imageFit } from './imageFrame';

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
 * **The picture is frozen; the frame is a window over it.** A crop freezes the picture's painted
 * rectangle — its size *and* its position on the page — and moves the frame over it. So:
 *
 *   · Dragging an edge **in** hides that part of the picture.
 *   · Dragging an edge **out** reveals more, until the frame reaches the picture's own edge — and
 *     then it stops, exactly like a crop box dragged out until it meets the edge of the photograph.
 *     The pointer keeps going; the window does not.
 *
 * The picture never scales in either direction. That is the whole difference between this and the
 * four corner handles, which resize the frame *and* re-fit the picture with it.
 *
 * Two consequences worth knowing:
 *
 *   · `imageScale` is still written, because `cover` re-fits a picture to whatever rectangle it is
 *     told to fill — so the zoom has to absorb that re-fit for the painting to stay the same size.
 *     The Inspector's slider reflects it honestly rather than being bypassed.
 *   · On a picture that already fills its frame edge to edge there is nothing outside the frame to
 *     reveal, so an outward drag does nothing but move the window's other side. That is not a bug:
 *     the crop is showing you everything there is.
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
    // No measured picture: the frame moves and nothing else is invented.
    return { ...frame };
  }

  const fit = imageFit(element);
  const scaleBefore = element.imageScale && element.imageScale > 0 ? element.imageScale : 1;

  /**
   * The model is a **fixed painting with a sliding window**.
   *
   * The picture's painted rectangle is frozen — its size *and* its position on the page — and the
   * frame is a window that moves over it. That is the whole gesture: a crop changes where the window
   * looks, never what is painted.
   *
   * So the window is clamped to the painting's own edges. Dragging the right edge out stops when the
   * window reaches the picture's right edge, exactly like dragging a crop box out until it meets the
   * edge of the photograph. The pointer keeps going; the window does not. That is the difference
   * between a crop tool and a resize handle, and it is why the picture can stay the same size in
   * both directions.
   */
  const rectBefore = pictureRectOnPage(element, natural, fit, scaleBefore);
  /**
   * Where the picture is *seen*, which is not where `rectBefore` puts it once it is flipped.
   *
   * A flipped picture is mirrored about the middle of its frame — on the screen and in the export alike, see
   * `flipsWholeElement` — and a crop moves the frame, so the middle it is mirrored about moves with it. Solving for
   * the unflipped rectangle, as this once did, kept *that* still and let the picture a person sees slide along with the
   * edge they were dragging (measured: a fifth of the frame's width, on every flipped axis). So the window may not
   * outrun, and the crop keeps still, the rectangle as it is seen.
   */
  const seen = seenRect(rectBefore, element, Boolean(element.flipH), Boolean(element.flipV));
  const pictureLeft = seen.left;
  const pictureTop = seen.top;
  const pictureRight = seen.left + seen.width;
  const pictureBottom = seen.top + seen.height;

  // Clamp only the edge the drag moves; the opposite edge is never touched, so nothing the user has
  // already framed shifts.
  let x = frame.x;
  let y = frame.y;
  let width = frame.width;
  let height = frame.height;

  if (handle === 'e') {
    const limit = Math.max(MIN_WIDTH, Math.floor(pictureRight - x));
    if (width > limit) {
      width = limit;
    }
  } else if (handle === 'w') {
    const right = frame.x + frame.width;
    const left = Math.max(frame.x, Math.ceil(pictureLeft));
    if (left > frame.x) {
      x = left;
      width = Math.max(MIN_WIDTH, right - left);
    }
  } else if (handle === 's') {
    const limit = Math.max(MIN_HEIGHT, Math.floor(pictureBottom - y));
    if (height > limit) {
      height = limit;
    }
  } else {
    const bottom = frame.y + frame.height;
    const top = Math.max(frame.y, Math.ceil(pictureTop));
    if (top > frame.y) {
      y = top;
      height = Math.max(MIN_HEIGHT, bottom - top);
    }
  }

  /** Zoom that paints the picture at exactly the size it already was. */
  const fittedAtWindow = fittedSize({ width, height }, natural, fit);
  const imageScale = Math.max(
    1,
    Math.min(2.5, Number((rectBefore.width / Math.max(1e-6, fittedAtWindow.width)).toFixed(4)))
  );

  const drawn = fittedSize({ width, height }, natural, fit);
  const drawnWidth = drawn.width * imageScale;
  const drawnHeight = drawn.height * imageScale;

  /** Slide that puts the painted picture back where it was on the page. */
  const panTo = (offset: number, room: number): number => {
    if (room <= 0.5) return 0;
    return Number(Math.max(-50, Math.min(50, -50 - (100 * offset) / room)).toFixed(3));
  };

  // The slide is stored for the unflipped picture. On a flipped axis, the picture seen `d` from the frame's right edge is the
  // unflipped one `d` from its left, because the mirror is about the middle of the frame as it will be, not as it was.
  const offsetX = element.flipH ? x + width - (pictureLeft + drawnWidth) : pictureLeft - x;
  const offsetY = element.flipV ? y + height - (pictureTop + drawnHeight) : pictureTop - y;

  return {
    x,
    y,
    width,
    height,
    imageScale,
    panX: panTo(offsetX, drawnWidth - width),
    panY: panTo(offsetY, drawnHeight - height),
  };
}

/** A rectangle as it is seen once the picture is flipped: mirrored about the middle of `frame` on each flipped axis. */
function seenRect(
  rect: { left: number; top: number; width: number; height: number },
  frame: { x: number; y: number; width: number; height: number },
  flipH: boolean,
  flipV: boolean
): { left: number; top: number; width: number; height: number } {
  return {
    left: flipH ? 2 * frame.x + frame.width - rect.left - rect.width : rect.left,
    top: flipV ? 2 * frame.y + frame.height - rect.top - rect.height : rect.top,
    width: rect.width,
    height: rect.height,
  };
}

/** The painted picture's rectangle in page coordinates, before any change. */
function pictureRectOnPage(
  element: { x: number; y: number; width: number; height: number; panX?: number; panY?: number },
  natural: { width: number; height: number },
  fit: 'cover' | 'contain' | 'fill',
  scale: number
): { left: number; top: number; width: number; height: number } {
  const fitted = fittedSize({ width: element.width, height: element.height }, natural, fit);
  const pictureWidth = fitted.width * scale;
  const pictureHeight = fitted.height * scale;
  const roomX = pictureWidth - element.width;
  const roomY = pictureHeight - element.height;
  const panX = element.panX || 0;
  const panY = element.panY || 0;
  return {
    left: element.x + -roomX * ((50 + panX) / 100),
    top: element.y + -roomY * ((50 + panY) / 100),
    width: pictureWidth,
    height: pictureHeight,
  };
}

/** How far the painted picture runs past each edge of its frame, in design px. */
function pictureSurface(
  element: { width: number; height: number; panX?: number; panY?: number },
  pictureWidth: number,
  pictureHeight: number
): { left: number; right: number; top: number; bottom: number } {
  const panX = element.panX || 0;
  const panY = element.panY || 0;
  const roomX = pictureWidth - element.width;
  const roomY = pictureHeight - element.height;
  return {
    left: Math.max(0, roomX * ((50 + panX) / 100)),
    right: Math.max(0, roomX * ((50 - panX) / 100)),
    top: Math.max(0, roomY * ((50 + panY) / 100)),
    bottom: Math.max(0, roomY * ((50 - panY) / 100)),
  };
}
