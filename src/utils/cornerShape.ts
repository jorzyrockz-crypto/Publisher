/**
 * Corners: one geometry, for shapes and pictures alike.
 *
 * The editor had four unrelated corner mechanisms before this: a pixel slider that only a `rounded-rect` obeyed, a
 * yellow canvas handle that wrote the *same* corner as a fraction of half the short side, a `maskShape: 'rounded'`
 * for pictures that was a hard-coded 24 px, and an `ImageElement.borderRadius` that three renderers read three
 * different ways. A thumbnail could disagree with the sheet it was a thumbnail of (`FastPage` painted 8 px where the
 * canvas painted 24), and a picture could not have a radius of its own at all.
 *
 * So the geometry lives here, once, and every renderer asks:
 *
 *   · `ElementRenderer` — the screen (CSS `border-radius`, or `clip-path: path()` for a shape CSS cannot express);
 *   · `canvasRenderer` — the PNG/PDF export (one `Path2D`, filled and stroked);
 *   · `FastPage` — the thumbnails, the sidebar, the gallery;
 *   · `imageFrame.maskOutlinePath` — the dashed outline an empty frame draws.
 *
 * The model is deliberately small: four radii in pixels, clockwise from the top left, plus a style that says which
 * of them bite and how the corner is drawn. `border-radius` can do Round, Leaf and Ticket exactly; Cut (a chamfer)
 * and Squircle (a superellipse) need a path, which is why `cornerGeometry` always returns one.
 */

/** How a corner is drawn. `square` means "no corner at all". */
export type CornerStyle = 'square' | 'round' | 'cut' | 'ticket' | 'leaf' | 'squircle';

/**
 * A corner treatment.
 *
 * `radii` is always four entries — top-left, top-right, bottom-right, bottom-left — so a saved document can never be
 * one entry short, and a per-corner control can address each one by index without a lookup.
 */
export interface CornerShape {
  style: CornerStyle;
  /** Pixels. Clamped per edge when drawn, the way CSS clamps `border-radius`. */
  radii: [number, number, number, number];
  /** One slider moves all four proportionally. Purely the panel's business; the geometry does not read it. */
  linked?: boolean;
}

/** The style tiles, in the order the panel shows them. `cuts` marks the two that need a path, not a radius. */
export const CORNER_STYLES: {
  id: CornerStyle;
  label: string;
  hint: string;
  /** Which corners the style rounds: TL, TR, BR, BL. */
  corners: [boolean, boolean, boolean, boolean];
}[] = [
  { id: 'square', label: 'Square', hint: 'No rounding at all — hard corners.', corners: [false, false, false, false] },
  { id: 'round', label: 'Round', hint: 'Soft round corners, all four.', corners: [true, true, true, true] },
  { id: 'cut', label: 'Cut', hint: 'Chamfered corners — a cut, not a curve.', corners: [true, true, true, true] },
  { id: 'ticket', label: 'Ticket', hint: 'Two opposite corners: a ticket stub or a tag.', corners: [true, false, true, false] },
  { id: 'leaf', label: 'Leaf', hint: 'Two adjacent corners: a page leaf, or a speech corner.', corners: [true, true, false, false] },
  { id: 'squircle', label: 'Squircle', hint: 'A superellipse — the app-icon corner, fuller than a circle.', corners: [true, true, true, true] },
];

export const CORNER_STYLE_IDS = CORNER_STYLES.map((style) => style.id);

/** What a corner looks like before anybody has chosen one: 12 px, all four, as the rounded rectangle always was. */
export const DEFAULT_CORNER_RADII: [number, number, number, number] = [12, 12, 12, 12];

/** The element fields this reads. Structural, so a `ShapeElement` and an `ImageElement` both satisfy it. */
export interface Corners {
  cornerShape?: CornerShape;
  /** The legacy rounded-rect radius, still written by every saved document and by the canvas handle. */
  cornerRadius?: number;
  /** Fraction of half the short side — the canvas handle's unit for a rounded rectangle. */
  adjustValue?: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Clamps four radii to a box, the way CSS does.
 *
 * `border-radius: 20px` on a 30 px-tall box paints 15 px, and a pair of radii that together exceed one edge are
 * scaled down until they fit — otherwise the arcs overlap and the shape folds in on itself. The browser does this,
 * so the canvas and the exporter must too, or a rounded shape is a different shape in the PDF.
 */
export function clampCornerRadii(
  radii: readonly number[],
  width: number,
  height: number
): [number, number, number, number] {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const safe = [0, 1, 2, 3].map((index) => Math.max(0, radii[index] ?? 0)) as [number, number, number, number];
  // One factor per axis, the smaller of the two edges it has to fit across.
  const horizontal = [
    safe[0] + safe[1] > 0 ? w / (safe[0] + safe[1]) : 1, // the top edge: TL + TR
    safe[3] + safe[2] > 0 ? w / (safe[3] + safe[2]) : 1, // the bottom edge: BL + BR
  ];
  const vertical = [
    safe[0] + safe[3] > 0 ? h / (safe[0] + safe[3]) : 1, // the left edge: TL + BL
    safe[1] + safe[2] > 0 ? h / (safe[1] + safe[2]) : 1, // the right edge: TR + BR
  ];
  const factor = Math.min(1, ...horizontal, ...vertical);
  return safe.map((radius) => radius * factor) as [number, number, number, number];
}

/** The style a corner is drawn in. An element with no `cornerShape` is a rounded rectangle. */
export function cornerStyleOf(corners: Corners | undefined): CornerStyle {
  return corners?.cornerShape?.style ?? 'round';
}

/** True when the style rounds a given corner (0 = TL, 1 = TR, 2 = BR, 3 = BL). */
export function cornerRounds(style: CornerStyle, index: number): boolean {
  return CORNER_STYLES.find((entry) => entry.id === style)?.corners[index] ?? false;
}

/**
 * The corner treatment an element is actually drawn with.
 *
 * Three sources, in order of authority:
 *
 *   1. `cornerShape` — what the Corners panel writes;
 *   2. `adjustValue` on a rounded rectangle — the yellow handle, `fraction × min(w,h)/2`;
 *   3. `cornerRadius` — the legacy pixel field, and every template's own value.
 *
 * An element with none of the three is a square rectangle, which is what the renderers already drew. Kept here so
 * the four renderers do not each invent the fallback chain — they did, and they disagreed.
 */
export function cornerShapeOf(corners: Corners | undefined, width: number, height: number): CornerShape {
  if (corners?.cornerShape) return corners.cornerShape;
  const maxRadius = Math.min(width, height) / 2;
  if (corners?.adjustValue !== undefined) {
    return { style: 'round', radii: fillRadii(corners.adjustValue * maxRadius) };
  }
  if (corners?.cornerRadius) {
    return { style: 'round', radii: fillRadii(corners.cornerRadius) };
  }
  return { style: 'round', radii: [0, 0, 0, 0] };
}

const fillRadii = (radius: number): [number, number, number, number] => [
  Math.max(0, radius),
  Math.max(0, radius),
  Math.max(0, radius),
  Math.max(0, radius),
];

/**
 * One corner, drawn between two points on the box that are `radius` from a common centre.
 *
 * `from` and `to` are absolute points; `u` and `v` are the unit directions from the centre to each. The three styles
 * that need a path share this: Round is a circular quarter arc (the same curve CSS draws), Cut is a straight
 * chamfer, and Squircle is a quarter superellipse `|u|⁴ + |v|⁴ = 1` sampled at a fixed resolution — identical in the
 * browser and on the canvas, because both read this string rather than reproducing the maths.
 */
function cornerCurve(
  style: CornerStyle,
  from: { x: number; y: number },
  to: { x: number; y: number },
  centre: { x: number; y: number },
  radius: number,
  u: { x: number; y: number },
  v: { x: number; y: number }
): string {
  const fmt = (point: { x: number; y: number }) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  if (radius <= 0.01) return `L ${fmt(to)}`;
  if (style === 'cut') return `L ${fmt(to)}`;
  if (style === 'squircle') {
    const steps = 8;
    const points: string[] = [];
    for (let step = 1; step <= steps; step += 1) {
      const angle = (step / steps) * (Math.PI / 2);
      const reach = { c: Math.pow(Math.cos(angle), 0.5), s: Math.pow(Math.sin(angle), 0.5) };
      const x = centre.x + u.x * radius * reach.c + v.x * radius * reach.s;
      const y = centre.y + u.y * radius * reach.c + v.y * radius * reach.s;
      points.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
    }
    return `L ${points.join(' L ')}`;
  }
  // A circular quarter arc, clockwise round the outside of the box — always sweep 1.
  return `A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 1 ${fmt(to)}`;
}

/**
 * The outline, as an SVG path in the element's own pixels.
 *
 * `inset` pulls the outline in by half a stroke, so a 2 px frame is drawn inside the box instead of straddling its
 * edge — the same inset the rectangle renderer already applies. The path runs clockwise from just after the
 * top-left corner, which is the direction a fill rule expects, and it closes with `Z` so a canvas `fill()` and a
 * browser `clip-path` agree about the hole in the middle (there isn't one).
 */
export function cornerPath(shape: CornerShape | undefined, width: number, height: number, inset = 0): string {
  const pad = Math.max(0, inset);
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const x0 = pad;
  const y0 = pad;
  const x1 = Math.max(pad, w - pad);
  const y1 = Math.max(pad, h - pad);

  const style = shape?.style ?? 'round';
  const radii = clampCornerRadii(shape?.radii ?? [0, 0, 0, 0], x1 - x0, y1 - y0).map((radius, index) =>
    cornerRounds(style, index) ? radius : 0
  ) as [number, number, number, number];
  const [tl, tr, br, bl] = radii;

  const fmt = (point: { x: number; y: number }) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  const commands: string[] = [`M ${fmt({ x: x0 + tl, y: y0 })}`];
  let cursor = { x: x0 + tl, y: y0 };

  /*
   * Four corners, clockwise, each an entry point on the edge the path arrives by and an exit point on the edge it
   * leaves by. The straight run between them is emitted before the corner, so a style that only rounds two corners
   * still draws four correct edges.
   */
  const corners = [
    {
      entry: { x: x1 - tr, y: y0 },
      exit: { x: x1, y: y0 + tr },
      centre: { x: x1 - tr, y: y0 + tr },
      radius: tr,
      u: { x: 0, y: -1 },
      v: { x: 1, y: 0 },
    },
    {
      entry: { x: x1, y: y1 - br },
      exit: { x: x1 - br, y: y1 },
      centre: { x: x1 - br, y: y1 - br },
      radius: br,
      // `u` points from the centre to the entry, `v` from the centre to the exit.
      u: { x: 1, y: 0 },
      v: { x: 0, y: 1 },
    },
    {
      entry: { x: x0 + bl, y: y1 },
      exit: { x: x0, y: y1 - bl },
      centre: { x: x0 + bl, y: y1 - bl },
      radius: bl,
      u: { x: 0, y: 1 },
      v: { x: -1, y: 0 },
    },
    {
      entry: { x: x0, y: y0 + tl },
      exit: { x: x0 + tl, y: y0 },
      centre: { x: x0 + tl, y: y0 + tl },
      radius: tl,
      u: { x: -1, y: 0 },
      v: { x: 0, y: -1 },
    },
  ];

  for (const corner of corners) {
    if (Math.abs(corner.entry.x - cursor.x) > 0.005 || Math.abs(corner.entry.y - cursor.y) > 0.005) {
      commands.push(`L ${fmt(corner.entry)}`);
      cursor = corner.entry;
    }
    commands.push(cornerCurve(style, corner.entry, corner.exit, corner.centre, corner.radius, corner.u, corner.v));
    cursor = corner.exit;
  }

  commands.push('Z');
  return commands.join(' ');
}

/**
 * The same corner treatment as a CSS `border-radius` value, when CSS can express it.
 *
 * `undefined` for Cut and Squircle: CSS has no chamfer and no superellipse, so those two are drawn with
 * `clip-path: path(...)` from `cornerPath` — which means their drop shadow is clipped too. That is the one real
 * consequence of offering them, and it is why the panel says so instead of letting a shadow quietly vanish.
 */
export function cornerCssRadius(
  shape: CornerShape | undefined,
  width: number,
  height: number
): string | undefined {
  if (!shape) return undefined;
  if (shape.style === 'cut' || shape.style === 'squircle') return undefined;
  const radii = clampCornerRadii(shape.radii, width, height).map((radius, index) =>
    cornerRounds(shape.style, index) ? radius : 0
  );
  if (radii.every((radius) => radius <= 0.01)) return undefined;
  return radii.map((radius) => `${Math.round(radius * 100) / 100}px`).join(' ');
}

/** True when the style cannot be drawn with a CSS radius, and therefore needs a clip path. */
export function cornerNeedsPath(shape: CornerShape | undefined): boolean {
  return shape?.style === 'cut' || shape?.style === 'squircle';
}

/**
 * The rounded-rectangle handle and the panel's slider are one number.
 *
 * The yellow handle writes `adjustValue`, a fraction of `min(w,h)/2`; the panel writes pixels. Converting in both
 * directions here is what stops them being two sources of truth for one corner — they were, and dragging the handle
 * did not move the slider.
 */
export function radiusFromAdjustValue(adjustValue: number, width: number, height: number): number {
  return clamp(adjustValue, 0, 1) * (Math.min(width, height) / 2);
}

export function adjustValueFromRadius(radius: number, width: number, height: number): number {
  const max = Math.min(width, height) / 2;
  if (max <= 0) return 0;
  return clamp(radius / max, 0, 1);
}

/**
 * What a picture's corners are, given everything a saved document might carry.
 *
 * A picture has no `cornerRadius`, so its only legacy spelling is `maskShape: 'rounded'` — which the renderers drew
 * as a hard-coded 24 px — and an `ImageElement.borderRadius` that nothing wrote but three renderers read. Both are
 * honoured here, in one place, and then the panel's own `cornerShape` takes over.
 */
export function imageCornerShape(
  image: Corners & { maskShape?: string; borderRadius?: number },
  width: number,
  height: number
): CornerShape | undefined {
  /*
   * A polygon first, and it wins over everything — including a `cornerShape` the picture is still carrying.
   *
   * A star with a 12 px radius is not a rounded star; it is a star whose corners are not the subject. The Corners
   * card still writes a `cornerShape` when somebody uses it, so the choice is not lost if they go back to a plain
   * frame — but while a polygon is on, the polygon is the frame.
   */
  if (image.maskShape && image.maskShape !== 'none' && image.maskShape !== 'rounded') return undefined;
  if (image.cornerShape) return image.cornerShape;
  if (image.maskShape === 'rounded') {
    return { style: 'round', radii: fillRadii(image.borderRadius || 24) };
  }
  if (image.borderRadius) return { style: 'round', radii: fillRadii(image.borderRadius) };
  return undefined;
}

/** The default a picture gets when somebody opens the Corners card on it with nothing chosen yet. */
export const PICTURE_DEFAULT_CORNER: CornerShape = {
  style: 'round',
  radii: [24, 24, 24, 24],
  linked: true,
};
