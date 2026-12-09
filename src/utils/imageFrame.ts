import { elementClipPath } from './shapeClip';
import { isStickerImage } from './stickerStyle';
import { cornerCssRadius, cornerPath, imageCornerShape, type CornerShape } from './cornerShape';

/**
 * Frames: an image can be cropped to a preset mask or to any shape. Everything
 * that needs to know that boundary — the renderer, the crop guide and the
 * canvas exporter — asks here so they can never disagree.
 */

/**
 * The opening shapes a picture — or an empty frame — can be cut to.
 *
 * One list, because the same eight words have to mean the same thing in four places that cannot see
 * each other: the CSS clip on screen, the `Path2D` in the PDF exporter, the chip row in the Inspector,
 * and the placeholder catalogue in Visuals. A shape that exists in only one of those is a shape that
 * silently prints as a rectangle.
 */
export const IMAGE_MASK_SHAPES = [
  'none',
  'rounded',
  'circle',
  'arch',
  'star',
  'diamond',
  'hexagon',
  'triangle',
  'heart',
] as const;

export type ImageMaskShape = (typeof IMAGE_MASK_SHAPES)[number];

/**
 * The polygon openings, as fractions of the frame: `[x, y]` in 0–1.
 *
 * Every consumer reads this table — the CSS `polygon()` percentages below, the SVG outline the empty
 * frame traces, and the canvas exporter's clip. The three used to carry their own copies of the same
 * numbers, which is survivable until one of them is edited.
 */
export const IMAGE_MASK_POINTS: Record<
  Exclude<ImageMaskShape, 'none' | 'circle' | 'rounded' | 'arch'>,
  [number, number][]
> = {
  star: [
    [0.5, 0], [0.61, 0.35], [0.98, 0.35], [0.68, 0.57], [0.79, 0.91],
    [0.5, 0.7], [0.21, 0.91], [0.32, 0.57], [0.02, 0.35], [0.39, 0.35],
  ],
  diamond: [
    [0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5],
  ],
  hexagon: [
    [0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5],
  ],
  triangle: [
    [0.5, 0], [0, 1], [1, 1],
  ],
  heart: [
    [0.5, 0.88], [0.12, 0.52], [0.04, 0.28], [0.18, 0.1], [0.38, 0.1],
    [0.5, 0.24], [0.62, 0.1], [0.82, 0.1], [0.96, 0.28], [0.88, 0.52],
  ],
};

/** The same polygon as a CSS `polygon()` value, built from `IMAGE_MASK_POINTS`. */
function maskPolygonCss(
  shape: Exclude<ImageMaskShape, 'none' | 'circle' | 'rounded' | 'arch'>
): string {
  const points = IMAGE_MASK_POINTS[shape]
    .map(([x, y]) => `${(x * 100).toFixed(2).replace(/\.?0+$/, '')}% ${(y * 100).toFixed(2).replace(/\.?0+$/, '')}%`)
    .join(', ');
  return `polygon(${points})`;
}

const MASK_POLYGONS: Record<string, string> = {
  star: maskPolygonCss('star'),
  diamond: maskPolygonCss('diamond'),
  hexagon: maskPolygonCss('hexagon'),
  triangle: maskPolygonCss('triangle'),
  heart: maskPolygonCss('heart'),
};

/** The short name and the sentence a tile or a tooltip uses. One per shape, no exceptions. */
export const MASK_SHAPE_LABELS: Record<ImageMaskShape, { label: string; hint: string }> = {
  none: { label: 'Plain', hint: 'A full rectangle — the picture reaches every corner.' },
  rounded: { label: 'Rounded', hint: 'Soft corners. The safe default for a photo on a page.' },
  circle: { label: 'Circle', hint: 'An ellipse that fills the frame — a face, a logo, a seal.' },
  arch: {
    label: 'Arch',
    hint: 'A window with a curved top — the formal opening for a portrait or a certificate.',
  },
  star: { label: 'Star', hint: 'A five-point star, cropped from the centre of the picture.' },
  diamond: { label: 'Diamond', hint: 'A rotated square, corners to edge midpoints.' },
  hexagon: { label: 'Hexagon', hint: 'Six sides, flat top — a plaque or a badge.' },
  triangle: { label: 'Triangle', hint: 'A peak, cropped from the centre.' },
  heart: { label: 'Heart', hint: 'A keepsake: a photo of a person, or a thank-you card.' },
};

/**
 * The opening as an SVG path, in the element's own pixels.
 *
 * The empty frame needs this to *draw* its shape (a dashed rectangle inside a star clip is a small
 * wrongness that reads as a bug), and the exporter needs it for the printed page, which used to show
 * a dashed rectangle whatever the opening was. Both ask here, so the outline and the clip cannot
 * disagree.
 */
export function maskOutlinePath(
  shape: ImageMaskShape | undefined,
  width: number,
  height: number,
  inset = 0,
  /**
   * The picture's own corner treatment, when the Corners panel has been used on it.
   *
   * Passed rather than read off an element because two of the four callers have no element — a placeholder catalogue
   * tile asks for a path from a shape name alone. A caller with the element passes `imageCornerShape(element, …)`.
   */
  corners?: ReturnType<typeof imageCornerShape>
): string {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const pad = Math.max(0, inset);
  const x0 = pad;
  const y0 = pad;
  const x1 = Math.max(pad + 1, w - pad);
  const y1 = Math.max(pad + 1, h - pad);
  const iw = x1 - x0;
  const ih = y1 - y0;

  switch (shape) {
    case 'arch': {
      /*
       * A rectangle whose top is a semicircle of radius w/2. Written once, here: the CSS clip, the SVG
       * outline the empty slot draws, and the canvas clip all read it, so an arch cannot be arched on
       * screen and square in the PDF.
       */
      const r = iw / 2;
      const springline = y0 + Math.min(r, ih);
      return `M ${x0} ${y1} L ${x0} ${springline} A ${r} ${r} 0 0 1 ${x1} ${springline} L ${x1} ${y1} Z`;
    }
    case 'circle': {
      // Two half-arcs: an ellipse by the same radii the CSS mask uses.
      const rx = iw / 2;
      const ry = ih / 2;
      const cx = x0 + rx;
      const cy = y0 + ry;
      return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    case 'rounded': {
      // A chosen corner treatment draws its own outline, so the dashed frame a picture shows before a photo is in it
      // is the frame it will have once one is. Without one, the 24 px this has always been.
      if (corners) return cornerPath(corners, w, h, pad);
      const r = Math.min(24, iw / 2, ih / 2);
      return `M ${x0 + r} ${y0} L ${x1 - r} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y0 + r} L ${x1} ${y1 - r} A ${r} ${r} 0 0 1 ${x1 - r} ${y1} L ${x0 + r} ${y1} A ${r} ${r} 0 0 1 ${x0} ${y1 - r} L ${x0} ${y0 + r} A ${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`;
    }
    case 'star':
    case 'diamond':
    case 'hexagon':
    case 'triangle':
    case 'heart': {
      const points = IMAGE_MASK_POINTS[shape];
      return `${points
        .map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${(x0 + px * iw).toFixed(2)} ${(y0 + py * ih).toFixed(2)}`)
        .join(' ')} Z`;
    }
    default:
      return `M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`;
  }
}

export interface FramedImage {
  width: number;
  height: number;
  maskShape?: ImageMaskShape;
  clipPathD?: string;
  clipBaseWidth?: number;
  clipBaseHeight?: number;
  /** The Corners panel's own treatment, when the picture has one. */
  cornerShape?: CornerShape;
  /** The picture's rect mask radius — read only to let a saved document keep the corner it had. */
  borderRadius?: number;
}

/** True when this image is showing through a frame of some kind. */
export function imageHasFrame(el: FramedImage): boolean {
  return Boolean(el.clipPathD) || Boolean(el.maskShape && el.maskShape !== 'none');
}

/** The CSS clip value for the frame, or undefined for an uncropped image. */
export function imageMaskClip(el: FramedImage): string | undefined {
  if (el.clipPathD) {
    const clip = elementClipPath(el);
    if (clip) return `path("${clip}")`;
  }
  /*
   * A picture with corners of its own is clipped by them, whatever preset it is carrying — that is the point of
   * choosing them. `circle` stays a CSS ellipse because it must follow the frame's aspect ratio.
   */
  if (el.maskShape !== 'circle') {
    const corners = imageCornerShape(el, el.width, el.height);
    const css = corners ? cornerCssRadius(corners, el.width, el.height) : undefined;
    if (css && el.maskShape !== 'rounded') return `inset(0 round ${css})`;
  }
  switch (el.maskShape) {
    case 'circle':
      // matches border-radius: 50% — an ellipse when the frame isn't square
      return 'ellipse(50% 50% at 50% 50%)';
    case 'rounded':
      return 'inset(0 round 24px)';
    case 'arch':
      /*
       * CSS cannot express "a rectangle with a semicircular top" as a border radius on an arbitrary
       * box, so the arch is the outline path above rather than a rule here. It is a `path()`, which is
       * what every other shape in `IMAGE_MASK_POINTS` compiles to anyway.
       */
      return `path("${maskOutlinePath('arch', el.width, el.height)}")`;
    case 'star':
    case 'diamond':
    case 'hexagon':
    case 'triangle':
    case 'heart':
      return MASK_POLYGONS[el.maskShape];
    default:
      return undefined;
  }
}

/**
 * How the picture is fitted in its box. Clipart and stickers default to
 * `contain` (the whole drawing must stay visible), photos to `cover`.
 */
export function imageFit(el: {
  objectFit?: 'cover' | 'contain' | 'fill';
  isSticker?: boolean;
  effectPreset?: string;
}): 'cover' | 'contain' | 'fill' {
  if (el.objectFit) return el.objectFit;
  return isStickerImage(el) ? 'contain' : 'cover';
}

export interface ContentRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Size the picture takes inside the box under `object-fit`, before transforms. */
export function fittedSize(
  box: { width: number; height: number },
  natural: { width: number; height: number },
  fit: 'cover' | 'contain' | 'fill' = 'cover'
): { width: number; height: number } {
  const imgRatio = natural.width / Math.max(1, natural.height);
  const boxRatio = box.width / Math.max(1, box.height);
  if (fit === 'fill') return { width: box.width, height: box.height };
  if (fit === 'contain') {
    return imgRatio > boxRatio
      ? { width: box.width, height: box.width / imgRatio }
      : { width: box.height * imgRatio, height: box.height };
  }
  return imgRatio > boxRatio
    ? { width: box.height * imgRatio, height: box.height }
    : { width: box.width, height: box.width / imgRatio };
}

/**
 * Where the picture actually lands inside its box, matching how the DOM paints
 * it: `object-fit` sizes the content, `object-position` slides it, and the
 * element transform scales/rotates **about the centre** of the box. The canvas
 * exporter asks for the same rect, so a dragged photo exports exactly as it
 * looks on screen.
 */
export function imageContentRect(
  box: { width: number; height: number },
  natural: { width: number; height: number },
  frame: PanFrame = {},
  pan: PanResult = { panX: 0, panY: 0 }
): ContentRect {
  const scale = frame.scale && frame.scale > 0 ? frame.scale : 1;
  const fitted = fittedSize(box, natural, frame.fit);
  const width = fitted.width * scale;
  const height = fitted.height * scale;
  return {
    left: (box.width - width) * ((50 + pan.panX) / 100),
    top: (box.height - height) * ((50 + pan.panY) / 100),
    width,
    height,
  };
}

/**
 * The `<img>` box, in the frame's own pixels, as CSS — the only place that decision is made.
 *
 * **Why this exists.** The renderer used to place the picture with `position: absolute` + `left/top/
 * width/height` and `object-fit: fill`, and it looked right. It was not: `@tailwindcss/base` ships
 *
 *     img, video { max-width: 100%; height: auto; }
 *
 * and `src/index.css` imports it. The inline `max-width` was never set, so the base rule applied.
 * The moment a frame narrowed past the picture (which a crop does on every inward step) the browser
 * clamped the `<img>` to `max-width: 100%`, then recomputed `height: auto` from the intrinsic ratio —
 * so the picture shrank and its painted rectangle moved. Both numbers were in the DOM the whole time
 * and no test read the DOM, so the maths stayed green while the picture jumped.
 *
 * `maxWidth`/`maxHeight` of `none` and an explicit `height` are therefore not tidying up: they are
 * the fix. `objectFit: 'fill'` is kept as a belt-and-braces no-op — the width and height given here
 * already are the painted size, so `fill` has nothing left to compute.
 */
export function imageBoxStyle(rect: ContentRect, pad = 0): {
  position: 'absolute';
  left: string;
  top: string;
  width: string;
  height: string;
  maxWidth: 'none';
  maxHeight: 'none';
  objectFit: 'fill';
} {
  return {
    position: 'absolute',
    left: `${round(rect.left + pad)}px`,
    top: `${round(rect.top + pad)}px`,
    width: `${round(rect.width)}px`,
    height: `${round(rect.height)}px`,
    // Both are load-bearing. `max-width` is the base stylesheet overriding the width above;
    // `height` is what stops `height: auto` from re-deriving the picture's shape.
    maxWidth: 'none',
    maxHeight: 'none',
    objectFit: 'fill',
  };
}

/** Round to 1/1000 px — keeps style strings short without moving anything the eye can see. */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * How far the picture can slide on each axis, in px. Zero means it already
 * fills the frame on that axis, so panning there cannot do anything — zooming
 * in is what creates room.
 */
export function panRoom(
  box: { width: number; height: number },
  natural: { width: number; height: number } | null,
  frame: PanFrame = {}
): { x: number; y: number } {
  if (!natural || !natural.width || !natural.height) return { x: 0, y: 0 };
  const scale = frame.scale && frame.scale > 0 ? frame.scale : 1;
  const fitted = fittedSize(box, natural, frame.fit);
  const round = (v: number) => (Math.abs(v) < 0.5 ? 0 : Math.round(v));
  // magnitude: how much slack the axis has, in px (0 = locked)
  return {
    x: round(Math.abs(box.width - fitted.width * scale)),
    y: round(Math.abs(box.height - fitted.height * scale)),
  };
}

/**
 * Which layer turns an element over when it is flipped.
 *
 * An image turns *itself*: the screen renderer mirrors the `<img>` and the exporter mirrors the picture, each about
 * the centre of its frame. So the frame, its shadow, a polaroid's caption strip and an empty slot's "photo here"
 * mark keep their place, and the pan gesture ({@link panFromDrag}) can undo the mirror for the picture alone.
 * Every other element is mirrored whole, by the renderer that holds it.
 *
 * Both renderers ask this one question. An image mirrored by *both* layers is turned twice, which is not turned at
 * all: for as long as the wrapper also flipped it, Flip H and Flip V on a picture changed nothing on screen or in
 * the export (docs/edit-panel.md, "Fixed along the way").
 */
export const flipsWholeElement = (el: { type: string }): boolean => el.type !== 'image';

export interface PanResult {
  panX: number;
  panY: number;
}

export interface PanFrame {
  fit?: 'cover' | 'contain' | 'fill';
  /** imageScale — the picture is drawn this much larger, then positioned. */
  scale?: number;
  /** imageRotation in degrees (multiples of 90). */
  rotation?: number;
  flipH?: boolean;
  flipV?: boolean;
}

/**
 * Converts a mouse drag of the picture into pan percentages.
 *
 * The picture is drawn at `fitted × scale` and placed by `pan` within whatever
 * room is left, then rotated about the centre of the box — so this undoes the
 * rotation and inverts the placement, keeping the picture under the cursor for
 * photos and clip art alike.
 */
export function panFromDrag(
  current: PanResult,
  delta: { x: number; y: number },
  box: { width: number; height: number },
  natural: { width: number; height: number } | null,
  frame: PanFrame = {}
): PanResult {
  const clamp = (v: number) => Math.max(-50, Math.min(50, v));
  const rot = ((((frame.rotation || 0) % 360) + 360) % 360) * (Math.PI / 180);

  // Undo the rotation and mirroring, so a drag still follows the cursor when
  // the picture is turned or flipped.
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const unrotX = delta.x * cos + delta.y * sin;
  const unrotY = -delta.x * sin + delta.y * cos;
  const dx = frame.flipH ? -unrotX : unrotX;
  const dy = frame.flipV ? -unrotY : unrotY;

  if (!natural || !natural.width || !natural.height || !box.width || !box.height) {
    // Without the intrinsic size we can still move, just more conservatively.
    return {
      panX: clamp(current.panX + (dx / Math.max(1, box.width)) * 100),
      panY: clamp(current.panY + (dy / Math.max(1, box.height)) * 100),
    };
  }

  const scale = frame.scale && frame.scale > 0 ? frame.scale : 1;
  const fitted = fittedSize(box, natural, frame.fit);

  /** Invert `left = (size - fitted * scale) * p` for one axis. */
  const axis = (pan: number, d: number, size: number, fittedAxis: number): number => {
    const room = size - fittedAxis * scale;
    if (Math.abs(room) < 0.5) return pan; // no slack, keep the axis put
    const left = room * ((50 + pan) / 100) + d;
    return (left / room) * 100 - 50;
  };

  return {
    panX: clamp(axis(current.panX, dx, box.width, fitted.width)),
    panY: clamp(axis(current.panY, dy, box.height, fitted.height)),
  };
}


/**
 * Resize an image frame while preserving its chosen frame ratio.
 * Side handles keep the opposite side fixed and centre the secondary axis;
 * corner handles keep the opposite corner fixed. Passing constrain=false
 * leaves the raw rectangle untouched (the Shift-key freeform override).
 */
export function resizeImageFrame(
  box: { x: number; y: number; width: number; height: number },
  start: { x: number; y: number; width: number; height: number },
  handle: string,
  constrain = true
): { x: number; y: number; width: number; height: number } {
  if (!constrain || !handle) return box;
  const ratio = start.width / Math.max(1, start.height);
  if (!Number.isFinite(ratio) || ratio <= 0) return box;

  const minWidth = 20;
  const minHeight = 10;
  let width = box.width;
  let height = box.height;
  let x = box.x;
  let y = box.y;

  if (handle.length === 2) {
    // Project the pointer movement onto the image's aspect-ratio diagonal. Choosing the
    // largest absolute axis delta made a corner feel as if it could only grow along whichever
    // axis moved furthest; it also made small inward drags jump unpredictably. The projection
    // gives both axes one signed scale factor, so dragging toward the fixed opposite corner
    // shrinks and dragging away from it grows, while the opposite corner stays put.
    const deltaWidth = box.width - start.width;
    const deltaHeight = box.height - start.height;
    const scaleDelta =
      (start.width * deltaWidth + start.height * deltaHeight) /
      Math.max(1, start.width * start.width + start.height * start.height);
    const scale = Math.max(
      minWidth / Math.max(1, start.width),
      minHeight / Math.max(1, start.height),
      1 + scaleDelta
    );
    width = start.width * scale;
    height = start.height * scale;
    // Anchor the diagonally opposite corner; never recenter the frame.
    x = handle.includes('w') ? start.x + start.width - width : start.x;
    y = handle.includes('n') ? start.y + start.height - height : start.y;
  } else if (handle === 'e' || handle === 'w') {
    const scale = Math.max(
      width / Math.max(1, start.width),
      minWidth / Math.max(1, start.width),
      minHeight / Math.max(1, start.height)
    );
    width = start.width * scale;
    height = start.height * scale;
    x = handle === 'w' ? start.x + start.width - width : start.x;
    y = start.y + (start.height - height) / 2;
  } else if (handle === 'n' || handle === 's') {
    const scale = Math.max(
      height / Math.max(1, start.height),
      minWidth / Math.max(1, start.width),
      minHeight / Math.max(1, start.height)
    );
    width = start.width * scale;
    height = start.height * scale;
    y = handle === 'n' ? start.y + start.height - height : start.y;
    x = start.x + (start.width - width) / 2;
  }

  return { x, y, width, height };
}
