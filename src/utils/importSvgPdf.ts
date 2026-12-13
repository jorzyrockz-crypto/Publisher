/**
 * Importing an SVG or a PDF as *native* layers.
 *
 * The two formats want opposite treatments, and the difference is the whole design:
 *
 *   · **SVG is geometry.** A `<rect>` is a rectangle, a `<circle>` is a circle, a `<path>` is a path. So an SVG is
 *     parsed into real `ShapeElement`s, `TextElement`s and `ImageElement`s that a teacher can select, recolour and
 *     drag — not a picture of a drawing.
 *   · **PDF is a page.** A Publisher file saved as PDF is a *layout*: frames, columns, a logo, a table. Reconstructing
 *     that as shapes would be guesswork, and getting it 90% right produces the worst result of all — something that
 *     looks a bit like the original and edits badly. So a PDF page becomes its own crisp picture at high DPI, with
 *     real text boxes laid over it when asked, which is the one layer that genuinely benefits from being editable.
 *
 * Everything here is pure and testable except {@link importPdfFile}, whose only impurity is the canvas it must draw
 * on and the `pdfjs-dist` it lazily loads. The parsing, the fitting and the field mapping are separate functions so a
 * gate can hold them without a browser.
 *
 * ## The one rule
 *
 * Fields are written from `src/types/publisher.ts` and never invented: an element that carries a field the type does
 * not have is a field the renderer will not draw and the Inspector will not show. Where an SVG attribute has no
 * counterpart (`<line>`, a gradient fill, a `<path>` with no fill) the answer is a documented approximation — a
 * rectangle, a solid colour, a stroke — rather than a silent drop or a made-up key.
 */
import { PAGE_SIZES } from '../constants/pageSizes';
import type {
  ImageElement,
  Page,
  PublisherElement,
  ShapeElement,
  TextElement,
} from '../types/publisher';

/**
 * The font an imported text box wears when its source does not say.
 *
 * `Segoe UI` is what the editor's own blank text box uses, so an imported line looks like a native one and the font
 * picker opens on a font that is actually in the list.
 */
export const DEFAULT_IMPORT_FONT = 'Segoe UI';

/**
 * How many design pixels an imported sheet of paper gets per printed inch.
 *
 * PNG rather than the 72 dpi a PDF is authored in, because a page in this editor is a design page: a Letter sheet is
 * 816 × 1056 px here, and a PDF of the same sheet measures 612 × 792 *points*. Importing at points would produce a
 * page smaller than every template beside it, and a PDF of an existing StudioPress export would come back at
 * three-quarters the size it went out. 96 reconciles the two, and it is the same constant the editor uses for paper.
 */
export const IMPORT_PX_PER_INCH = 96;
const PX_PER_POINT = IMPORT_PX_PER_INCH / 72;

/* ------------------------------------------------------------------ */
/* What goes in, what comes out                                        */
/* ------------------------------------------------------------------ */

export type ImportedElement = PublisherElement;

/** One imported page: the size its artboard should be, and the layers on it. */
export interface ImportedPage {
  width: number;
  height: number;
  elements: ImportedElement[];
  /** What to call the new page, when the caller is making one. */
  name?: string;
  /**
   * Which units `width`, `height` and the elements are in.
   *
   * A PDF is a sheet of paper measured in points (72 per inch); an SVG is a drawing measured in the editor's own design
   * pixels. `buildImportedPage` converts the first and must not touch the second — scaling an already-fitted SVG by
   * 96/72 would push it a third of a page off the artboard. Stating the units is how one function serves both without
   * a second argument the caller has to remember.
   */
  units: 'points' | 'pixels';
}

/** One run of glyphs as `pdfjs-dist` reports it; the shape is pdfjs's, not ours. */
export interface PdfTextItem {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

export interface PdfImportOptions {
  /** Lay real text boxes over the rendered page. Off gives one picture per page. */
  extractText?: boolean;
  /** Render resolution, 1 = 72 dpi as PDF defines it. 2 is crisp on screen and reasonable to store. */
  scale?: number;
}

let counter = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** A number from an attribute, or the fallback when it is absent or not a number. */
export function num(value: string | null | undefined, fallback = 0): number {
  if (!value) return fallback;
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/* ------------------------------------------------------------------ */
/* Paint                                                              */
/* ------------------------------------------------------------------ */

/**
 * A CSS paint as one of our hex colours, or `transparent`.
 *
 * SVG's `none` is *our* `transparent` — the renderers already understand it, and it is the honest mapping: a shape
 * with no fill is not a shape with a white fill. A `url(#gradient)` we cannot turn into a real gradient fill becomes
 * its first stop rather than nothing, so an imported logo keeps its colour instead of turning black.
 */
export function paintColour(value: string | null | undefined, fallback = '#000000'): string {
  if (!value) return fallback;
  const raw = value.trim();
  const lower = raw.toLowerCase();
  if (lower === 'none' || lower === 'transparent') return 'transparent';
  if (lower.startsWith('url(')) return fallback;
  return raw;
}

/** The first stop of a gradient an SVG references, so a gradient-filled logo is not imported colourless. */
function firstStopColour(stops: Map<string, string>, value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.match(/^url\(#([^)]+)\)$/);
  if (!match) return null;
  return stops.get(match[1]) ?? null;
}

/** `#abc` → `#aabbcc`, `rgb(1,2,3)` → hex, and anything unparseable left exactly as it was. */
export function toHexColour(value: string): string {
  const raw = value.trim();
  if (raw === 'transparent') return raw;
  if (/^#[0-9a-f]{3}$/i.test(raw)) return `#${raw.slice(1).split('').map((c) => c + c).join('')}`.toLowerCase();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  const rgb = raw.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (rgb) {
    const hex = rgb
      .slice(1, 4)
      .map((part) => Math.max(0, Math.min(255, Math.round(Number(part)))).toString(16).padStart(2, '0'))
      .join('');
    return `#${hex}`;
  }
  return raw;
}

/** `stroke-width` from a style attribute (`stroke-width:2`) as well as from the attribute itself. */
function styleValue(node: Element, property: string): string | null {
  const style = node.getAttribute('style');
  if (!style) return null;
  const match = style.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`, 'i'));
  return match ? match[1].trim() : null;
}

function attr(node: Element, name: string): string | null {
  return node.getAttribute(name) ?? styleValue(node, name);
}

/* ------------------------------------------------------------------ */
/* Geometry                                                           */
/* ------------------------------------------------------------------ */

interface Frame {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/**
 * The transform from the SVG's own coordinates into the page's, fitted with padding.
 *
 * `viewBox` wins over `width`/`height` — it is the coordinate space the shapes inside actually use — and when there
 * is neither, the page's own size is assumed. The fit is `min(sx, sy)` so nothing is squashed, and it is centred so
 * the import lands on the artboard rather than in a corner. `padding` is a fraction of the page, so 0.06 is a margin
 * on all four sides; that is what keeps a stroke or a shadow at the edge from being clipped by the artboard.
 */
export function fitFrame(
  sourceWidth: number,
  sourceHeight: number,
  pageWidth: number,
  pageHeight: number,
  padding = 0.06
): Frame {
  const usableW = Math.max(1, pageWidth * (1 - padding * 2));
  const usableH = Math.max(1, pageHeight * (1 - padding * 2));
  const scale = Math.min(usableW / Math.max(sourceWidth, 1), usableH / Math.max(sourceHeight, 1));
  return {
    scale,
    offsetX: (pageWidth - sourceWidth * scale) / 2,
    offsetY: (pageHeight - sourceHeight * scale) / 2,
  };
}

/**
 * A path's bounding box, without a canvas.
 *
 * A `<path>` has no `width`/`height` of its own, and the editor's shape model is a box plus (optionally) a path. So the
 * box is recovered from the numbers in the `d`: every command's coordinates become points, and the min/max of those is
 * the box. Curves bulge beyond their control points' hull, so the box is slightly generous rather than tight — which
 * is the error to make, because the path is drawn at its true size inside the box (`mergedPath` + base width/height).
 * Relative commands (`l`, `c`, `q`) are resolved against the pen as they are read.
 */
export function pathBounds(d: string): { x: number; y: number; width: number; height: number } {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? [];
  let penX = 0;
  let penY = 0;
  let startX = 0;
  let startY = 0;
  let command = '';
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const points: number[] = [];

  const commit = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };

  let i = 0;
  const nextNumber = () => Number(tokens[i++]);
  while (i < tokens.length) {
    const token = tokens[i];
    if (/^[a-zA-Z]$/.test(token)) {
      command = token;
      i += 1;
      if (command === 'Z' || command === 'z') {
        penX = startX;
        penY = startY;
        continue;
      }
    }
    const relative = command === command.toLowerCase();
    const baseX = relative ? penX : 0;
    const baseY = relative ? penY : 0;
    switch (command.toUpperCase()) {
      case 'M':
      case 'L':
      case 'T': {
        // Pairs of coordinates; after an `M` the rest are implicit `L`s, which this loop reads as points anyway.
        const x = baseX + nextNumber();
        const y = baseY + nextNumber();
        penX = x;
        penY = y;
        if (command.toUpperCase() === 'M') {
          startX = x;
          startY = y;
        }
        points.push(x, y);
        commit(x, y);
        break;
      }
      case 'H': {
        const x = baseX + nextNumber();
        penX = x;
        points.push(x, penY);
        commit(x, penY);
        break;
      }
      case 'V': {
        const y = baseY + nextNumber();
        penY = y;
        points.push(penX, y);
        commit(penX, y);
        break;
      }
      case 'C': {
        const x1 = baseX + nextNumber();
        const y1 = baseY + nextNumber();
        const x2 = baseX + nextNumber();
        const y2 = baseY + nextNumber();
        const x = baseX + nextNumber();
        const y = baseY + nextNumber();
        points.push(x1, y1, x2, y2, x, y);
        commit(x1, y1);
        commit(x2, y2);
        commit(x, y);
        penX = x;
        penY = y;
        break;
      }
      case 'S':
      case 'Q': {
        const x1 = baseX + nextNumber();
        const y1 = baseY + nextNumber();
        const x = baseX + nextNumber();
        const y = baseY + nextNumber();
        points.push(x1, y1, x, y);
        commit(x1, y1);
        commit(x, y);
        penX = x;
        penY = y;
        break;
      }
      case 'A': {
        // rx ry rotation large-arc sweep x y — only the endpoint moves the pen.
        i += 5;
        const x = baseX + nextNumber();
        const y = baseY + nextNumber();
        points.push(x, y);
        commit(x, y);
        penX = x;
        penY = y;
        break;
      }
      default: {
        // An unknown command would loop forever; step past its token instead.
        i += 1;
        break;
      }
    }
    // A stray number with no command (malformed path) must not spin.
    if (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]) && !command) i += 1;
  }

  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: minX, y: minY, width: Math.max(maxX - minX, 0), height: Math.max(maxY - minY, 0) };
}

/**
 * A `d` rewritten into its own box, so it can sit on a shape at that box's position.
 *
 * `mergedPath` is drawn in the shape's *local* space (`0..mergedBaseWidth`), with the shape's x/y placing it. An SVG
 * path is written wherever the author put it, so without this every imported path would draw at the origin and be
 * clipped by a box that starts elsewhere.
 */
export function rebasePath(d: string, box: { x: number; y: number }): string {
  if (box.x === 0 && box.y === 0) return d;
  // A `translate` wrapper is exact for every command including arcs, and needs no path rewriting at all.
  return `translate(${-box.x} ${-box.y}) ${d}`;
}

/* ------------------------------------------------------------------ */
/* SVG → elements                                                     */
/* ------------------------------------------------------------------ */

/** The shape every imported `<rect>`, `<circle>` and `<ellipse>` becomes. */
function baseShape(overrides: Partial<ShapeElement> & Pick<ShapeElement, 'x' | 'y' | 'width' | 'height' | 'zIndex'>): ShapeElement {
  return {
    id: uid('shape'),
    type: 'shape',
    shapeType: 'rectangle',
    rotation: 0,
    opacity: 1,
    fillType: 'solid',
    fillColor: '#000000',
    strokeColor: 'transparent',
    strokeWidth: 0,
    ...overrides,
  } as ShapeElement;
}

/** A text box with every field the type requires, so the editor's own panel can edit it straight away. */
function baseText(overrides: Partial<TextElement> & Pick<TextElement, 'x' | 'y' | 'width' | 'height' | 'zIndex' | 'text'>): TextElement {
  return {
    id: uid('text'),
    type: 'text',
    fontFamily: DEFAULT_IMPORT_FONT,
    fontSize: 16,
    fontWeight: 'normal',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#111827',
    textAlign: 'left',
    verticalAlign: 'top',
    columns: 1,
    columnGap: 16,
    lineHeight: 1.2,
    padding: 0,
    lineHeightPx: undefined,
    rotation: 0,
    opacity: 1,
    ...overrides,
  } as TextElement;
}

/** Every `id → first stop` a `<linearGradient>`/`<radialGradient>` in the document defines. */
function gradientStops(svg: Element): Map<string, string> {
  const stops = new Map<string, string>();
  svg.querySelectorAll('linearGradient, radialGradient').forEach((gradient) => {
    const id = gradient.getAttribute('id');
    if (!id) return;
    const first = gradient.querySelector('stop');
    if (!first) return;
    const colour = first.getAttribute('stop-color') ?? styleValue(first, 'stop-color') ?? '#000000';
    stops.set(id, colour);
  });
  return stops;
}

/**
 * Everything one SVG node becomes — usually one element, occasionally none.
 *
 * `translate` is the composed transform of the node's ancestors *and* itself, which is why `<g transform>` works: the
 * group's translate/scale/rotate is folded into each child's geometry rather than being lost. Only translate, scale
 * and rotate are honoured; a skew or a matrix is deliberately not guessed at, and the element is drawn in its
 * untransformed place rather than in a wrong one.
 */
interface Transform {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
}

const IDENTITY: Transform = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 };

/** The common cases of `transform="..."`, composed left to right. */
export function parseTransform(value: string | null): Transform {
  if (!value) return IDENTITY;
  const result: Transform = { ...IDENTITY };
  const matches = [...value.matchAll(/(translate|scale|rotate|matrix)\s*\(([^)]+)\)/gi)];
  for (const [, name, argsRaw] of matches) {
    const args = argsRaw.trim().split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n));
    switch (name.toLowerCase()) {
      case 'translate':
        result.x += args[0] ?? 0;
        result.y += args[1] ?? 0;
        break;
      case 'scale':
        result.scaleX *= args[0] ?? 1;
        result.scaleY *= args[1] ?? args[0] ?? 1;
        break;
      case 'rotate':
        result.rotation += args[0] ?? 0;
        break;
      case 'matrix':
        // [a b c d e f] — the scale and translation are recoverable; the rotation is not, and guessing it would
        // rotate artwork that was only scaled.
        result.scaleX *= args[0] ?? 1;
        result.scaleY *= args[3] ?? 1;
        result.x += args[4] ?? 0;
        result.y += args[5] ?? 0;
        break;
      default:
        break;
    }
  }
  return result;
}

/** Compose a parent transform with a child's — position scales, scales multiply. */
function compose(parent: Transform, child: Transform): Transform {
  return {
    x: parent.x + child.x * parent.scaleX,
    y: parent.y + child.y * parent.scaleY,
    scaleX: parent.scaleX * child.scaleX,
    scaleY: parent.scaleY * child.scaleY,
    rotation: parent.rotation + child.rotation,
  };
}

/**
 * Parses an SVG into native layers, fitted to the page.
 *
 * Pure: text in, elements out — no DOM mutation, no canvas, no document. `DOMParser` is the only browser API used, and
 * it exists in jsdom too, which is what lets the gate run this for real rather than against a stub.
 */
export function parseSvgToElements(
  svgText: string,
  pageWidth: number,
  pageHeight: number,
  startZIndex = 1
): ImportedElement[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) throw new Error('That file is not valid SVG — the browser could not parse it.');
  const svg = doc.querySelector('svg');
  if (!svg) throw new Error('That file has no <svg> element, so there is nothing to import.');

  // The coordinate space the drawing is authored in: viewBox first, then width/height, then the page itself.
  const viewBox = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const hasViewBox = viewBox.length === 4 && viewBox.every((n) => Number.isFinite(n));
  const srcWidth = hasViewBox ? viewBox[2] : num(svg.getAttribute('width'), pageWidth);
  const srcHeight = hasViewBox ? viewBox[3] : num(svg.getAttribute('height'), pageHeight);
  const srcX = hasViewBox ? viewBox[0] : 0;
  const srcY = hasViewBox ? viewBox[1] : 0;

  const frame = fitFrame(srcWidth, srcHeight, pageWidth, pageHeight);
  // A viewBox origin is not always zero; shifting by it keeps a `viewBox="10 10 …"` drawing on the page.
  const originShiftX = -srcX * frame.scale;
  const originShiftY = -srcY * frame.scale;

  const stops = gradientStops(svg);
  const elements: ImportedElement[] = [];
  let z = startZIndex;

  const paintOf = (node: Element, name: 'fill' | 'stroke', fallback: string) => {
    const direct = attr(node, name);
    const stop = firstStopColour(stops, direct);
    return toHexColour(paintColour(stop ?? direct, fallback));
  };
  const strokeWidthOf = (node: Element, localScale = 1) => {
    const stroke = attr(node, 'stroke');
    if (!stroke || stroke === 'none' || paintColour(stroke) === 'transparent') return 0;
    return Math.max(0, num(attr(node, 'stroke-width'), 1) * frame.scale * localScale);
  };
  const opacityOf = (node: Element) => {
    const value = num(attr(node, 'opacity'), 1);
    return Math.max(0, Math.min(1, value));
  };

  /*
   * A recursive walk, so `<g>` is a grouping that transforms its children rather than a thing to skip: `querySelectorAll`
   * would find the children but lose the transform, which is how an imported logo lands half off the page.
   */
  const walk = (node: Element, transform: Transform) => {
    const tag = node.tagName.toLowerCase();
    const own = compose(transform, parseTransform(node.getAttribute('transform')));
    /*
     * One composition, stated once: a local point is scaled and translated by the node's own (flattened) transform to
     * reach *source* coordinates, the viewBox origin is subtracted, and the frame then maps source → page.
     *
     *     screen = ((point × ownScale) + ownTranslate − viewBoxOrigin) × frameScale + pageOffset
     *
     * The first version multiplied the translate by both scales and added the origin shift twice; a
     * `<g transform="translate(100,0)">` landed a few pixels from where it belonged, which is the sort of bug that
     * looks like "the import is roughly right" until somebody overlays it on the original.
     */
    const toX = (x: number) => (x * own.scaleX + own.x - srcX) * frame.scale + frame.offsetX;
    const toY = (y: number) => (y * own.scaleY + own.y - srcY) * frame.scale + frame.offsetY;
    const widthOf = (w: number) => w * own.scaleX * frame.scale;
    const heightOf = (h: number) => h * own.scaleY * frame.scale;

    if (tag === 'rect') {
      const width = widthOf(num(node.getAttribute('width')));
      const height = heightOf(num(node.getAttribute('height')));
      if (width <= 0 || height <= 0) return;
      const rx = num(attr(node, 'rx'), num(attr(node, 'ry'), 0)) * frame.scale * own.scaleX;
      const stroke = paintOf(node, 'stroke', 'transparent');
      elements.push(
        baseShape({
          shapeType: rx > 0 ? 'rounded-rect' : 'rectangle',
          x: toX(num(node.getAttribute('x'))),
          y: toY(num(node.getAttribute('y'))),
          width,
          height,
          rotation: own.rotation,
          opacity: opacityOf(node),
          zIndex: z++,
          fillColor: paintOf(node, 'fill', '#000000'),
          strokeColor: stroke,
          strokeWidth: strokeWidthOf(node, 1),
          cornerRadius: rx > 0 ? Math.round(rx) : undefined,
        })
      );
      return;
    }

    if (tag === 'circle' || tag === 'ellipse') {
      const r = num(node.getAttribute('r'));
      const rx = tag === 'circle' ? r : num(node.getAttribute('rx'));
      const ry = tag === 'circle' ? r : num(node.getAttribute('ry'));
      if (rx <= 0 || ry <= 0) return;
      const stroke = paintOf(node, 'stroke', 'transparent');
      elements.push(
        baseShape({
          shapeType: 'circle',
          x: toX(num(node.getAttribute('cx')) - rx),
          y: toY(num(node.getAttribute('cy')) - ry),
          width: widthOf(rx * 2),
          height: heightOf(ry * 2),
          rotation: own.rotation,
          opacity: opacityOf(node),
          zIndex: z++,
          fillColor: paintOf(node, 'fill', '#000000'),
          strokeColor: stroke,
          strokeWidth: strokeWidthOf(node, 1),
        })
      );
      return;
    }

    if (tag === 'polygon' || tag === 'polyline' || tag === 'line') {
      const points = (node.getAttribute('points') || '')
        .trim()
        .split(/[\s,]+/)
        .map(Number)
        .filter((n) => Number.isFinite(n));
      const box =
        tag === 'line'
          ? {
              x: Math.min(num(node.getAttribute('x1')), num(node.getAttribute('x2'))),
              y: Math.min(num(node.getAttribute('y1')), num(node.getAttribute('y2'))),
              width: Math.abs(num(node.getAttribute('x2')) - num(node.getAttribute('x1'))),
              height: Math.abs(num(node.getAttribute('y2')) - num(node.getAttribute('y1'))),
            }
          : (() => {
              const xs = points.filter((_, index) => index % 2 === 0);
              const ys = points.filter((_, index) => index % 2 === 1);
              return {
                x: Math.min(...xs),
                y: Math.min(...ys),
                width: Math.max(...xs) - Math.min(...xs),
                height: Math.max(...ys) - Math.min(...ys),
              };
            })();
      if (!Number.isFinite(box.x) || !Number.isFinite(box.width) || box.width < 0 || box.height < 0) return;
      if (box.width === 0 && box.height === 0) return;
      /*
       * A polygon has real vertices, so it is rebuilt as a path rather than approximated as a rectangle — a triangle
       * imported as a box would be a solid block over whatever was behind it. A `line` has no fill at all: it is a
       * stroke with two ends, and the editor draws it as a path with no fill too.
       */
      /*
       * The first point is the `M`; the rest are `L`s. Starting the reduce at index 2 rather than 0 is what stops the
       * path from repeating its own opening point (`M 150 60 L 150 60 …`), which draws identically but reads as a
       * mistake to anybody who opens the merged path — and an import is judged by exactly that kind of detail.
       */
      const d =
        tag === 'line'
          ? `M ${num(node.getAttribute('x1'))} ${num(node.getAttribute('y1'))} L ${num(node.getAttribute('x2'))} ${num(node.getAttribute('y2'))}`
          : `M ${points[0] ?? 0} ${points[1] ?? 0}${points
              .slice(2)
              .reduce((path, value, index) => path + (index % 2 === 0 ? ` L ${value}` : ` ${value}`), '')}${tag === 'polygon' ? ' Z' : ''}`;
      elements.push(
        baseShape({
          shapeType: 'merged',
          x: toX(box.x),
          y: toY(box.y),
          width: Math.max(widthOf(box.width), 1),
          height: Math.max(heightOf(box.height), 1),
          rotation: own.rotation,
          opacity: opacityOf(node),
          zIndex: z++,
          fillColor: tag === 'line' ? 'transparent' : paintOf(node, 'fill', '#000000'),
          strokeColor: paintOf(node, 'stroke', '#000000'),
          strokeWidth: Math.max(strokeWidthOf(node, 1), tag === 'line' ? frame.scale : 0),
          mergedPath: rebasePath(d, box),
          mergedBaseWidth: Math.max(box.width, 1),
          mergedBaseHeight: Math.max(box.height, 1),
        })
      );
      return;
    }

    if (tag === 'path') {
      const d = node.getAttribute('d');
      if (!d || !d.trim()) return;
      const box = pathBounds(d);
      if (box.width <= 0 && box.height <= 0) return;
      elements.push(
        baseShape({
          shapeType: 'merged',
          x: toX(box.x),
          y: toY(box.y),
          width: Math.max(widthOf(box.width), 1),
          height: Math.max(heightOf(box.height), 1),
          rotation: own.rotation,
          opacity: opacityOf(node),
          zIndex: z++,
          fillColor: paintOf(node, 'fill', '#000000'),
          strokeColor: paintOf(node, 'stroke', 'transparent'),
          strokeWidth: strokeWidthOf(node, 1),
          mergedPath: rebasePath(d, box),
          mergedBaseWidth: Math.max(box.width, 1),
          mergedBaseHeight: Math.max(box.height, 1),
        })
      );
      return;
    }

    if (tag === 'text') {
      const content = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!content) return;
      const fontSize = Math.max(6, Math.round(num(attr(node, 'font-size'), 16) * frame.scale * Math.min(own.scaleX, own.scaleY)));
      // SVG's y is the *baseline*; a text box's y is its top, so the baseline is lifted by roughly its ascent.
      const x = toX(num(node.getAttribute('x')));
      const y = toY(num(node.getAttribute('y'))) - fontSize * 0.8;
      const anchor = (attr(node, 'text-anchor') || '').toLowerCase();
      const estimatedWidth = Math.max(24, content.length * fontSize * 0.58);
      elements.push(
        baseText({
          x: anchor === 'middle' ? x - estimatedWidth / 2 : anchor === 'end' ? x - estimatedWidth : x,
          y,
          width: estimatedWidth,
          height: Math.round(fontSize * 1.35),
          zIndex: z++,
          opacity: opacityOf(node),
          rotation: own.rotation,
          text: content,
          fontSize,
          color: paintOf(node, 'fill', '#111827'),
          textAlign: anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left',
          fontFamily: (attr(node, 'font-family') || '').replace(/["']/g, '').split(',')[0].trim() || DEFAULT_IMPORT_FONT,
          fontWeight: /bold|700|800|900/i.test(attr(node, 'font-weight') || '') ? 'bold' : 'normal',
          fontStyle: /italic|oblique/i.test(attr(node, 'font-style') || '') ? 'italic' : 'normal',
        })
      );
      return;
    }

    if (tag === 'image') {
      const src = node.getAttribute('href') || node.getAttribute('xlink:href');
      if (!src) return;
      const width = widthOf(num(node.getAttribute('width')));
      const height = heightOf(num(node.getAttribute('height')));
      if (width <= 0 || height <= 0) return;
      elements.push({
        id: uid('image'),
        type: 'image',
        src,
        x: toX(num(node.getAttribute('x'))),
        y: toY(num(node.getAttribute('y'))),
        width,
        height,
        rotation: own.rotation,
        opacity: opacityOf(node),
        zIndex: z++,
        objectFit: 'fill',
      } as ImageElement);
      return;
    }

    // `g`, `svg`, `symbol`, `a`, `switch` — anything that carries children is walked; anything else is skipped.
    for (const child of Array.from(node.children)) walk(child, own);
  };

  for (const child of Array.from(svg.children)) walk(child, IDENTITY);

  // Nothing off the page: an element whose box starts outside the artboard is moved back to the edge, and one that
  // hangs off the far side is cut down to what fits. A drawing that fits needs none of this; a stray transform does.
  return elements.map((element) => clampToPage(element, pageWidth, pageHeight));
}

/**
 * Keep an imported element inside the artboard.
 *
 * The fit above already centres the drawing, so this is the safety net for the cases the fit cannot see: a `<g>`
 * transform that pushes a child out, a path whose curve overshoots its control-point box, an `<image>` with a
 * negative x. It never moves a box that already fits, and it never scales one — shrinking a delicate imported logo to
 * fit a corner would be worse than moving it.
 */
export function clampToPage<T extends ImportedElement>(element: T, pageWidth: number, pageHeight: number): T {
  const width = Math.max(1, Math.min(element.width, pageWidth));
  const height = Math.max(1, Math.min(element.height, pageHeight));
  const x = Math.max(0, Math.min(element.x, pageWidth - width));
  const y = Math.max(0, Math.min(element.y, pageHeight - height));
  if (x === element.x && y === element.y && width === element.width && height === element.height) return element;
  return { ...element, x, y, width, height };
}

/* ------------------------------------------------------------------ */
/* PDF → pages                                                        */
/* ------------------------------------------------------------------ */

/**
 * A PDF's own error, said in words a person can act on.
 *
 * `pdfjs-dist` throws `PasswordException` for an encrypted file and variously for a damaged one; both arrive as
 * exceptions from `getDocument().promise`, so the message is decided here rather than left as "InvalidPDFException".
 */
export function pdfErrorMessage(error: unknown, fileName = 'that file'): string {
  const name = (error as { name?: string })?.name ?? '';
  const message = (error as { message?: string })?.message ?? '';
  if (name === 'PasswordException' || /password/i.test(message)) {
    return `${fileName} is password-protected. Open it in a PDF reader, save a copy without the password, and import that.`;
  }
  if (name === 'InvalidPDFException' || /invalid pdf|no pdf header/i.test(message)) {
    return `${fileName} is not a readable PDF — it may be damaged, or it may be a file that was renamed to .pdf.`;
  }
  if (/missingpdf/i.test(name)) return `${fileName} could not be read from disk.`;
  return `${fileName} could not be imported${message ? `: ${message}` : '.'}`;
}

/**
 * A PDF, page by page.
 *
 * Each page is rendered once at `scale` (2 = 144 dpi, crisp on screen and still a sane file) and becomes:
 *
 *   · an `ImageElement` at the page's exact size, at the bottom — the visual truth, so a table, a logo or a Publisher
 *     layout arrives looking exactly as it was designed;
 *   · optionally, `TextElement`s above it, positioned from `getTextContent()`, so the words a teacher actually wants to
 *     change are editable. They are transparent-to-the-eye duplicates of what the picture already shows, which is the
 *     point: delete the picture's region or hide it and the real text is underneath.
 *
 * The size reported is the PDF's own points (72 per inch), so the caller can make an artboard that matches the paper
 * rather than the render's pixel count.
 */
/**
 * The text of one PDF page, as text boxes — pure, so it can be checked against a real file without a canvas.
 *
 * `getTextContent()` hands back one item per *run* of glyphs with a transform matrix: `[a, b, c, d, tx, ty]`, where
 * `tx, ty` is the **baseline** at the left edge, in points measured up from the bottom of the sheet. Two conversions
 * stand between that and a text box, and both are easy to get subtly wrong:
 *
 *   · **The vertical flip.** A text box's `y` is its top, measured down. So `y = pageHeight − baseline − height`.
 *     Forget the flip and every line is mirrored about the page's middle — the classic broken-import look.
 *   · **The clamp.** Real PDFs contain text drawn in the margin, outside the MediaBox, and decorative ligatures at
 *     negative x. Text outside the artboard is invisible and unselectable, so it is pulled inside instead of lost.
 */
export function pdfTextElements(
  items: readonly PdfTextItem[],
  pageWidth: number,
  pageHeight: number,
  startZIndex = 1
): ImportedElement[] {
  const elements: ImportedElement[] = [];
  let zIndex = startZIndex;

  for (const item of items) {
    const text = (item.str ?? '').replace(/\s+/g, ' ');
    if (!text.trim() || !item.transform) continue;

    const [a, b, , d, tx, ty] = item.transform;
    // The rendered size of the glyphs, in points: the matrix's vertical scale, whichever slot the generator used.
    const fontSize = Math.max(6, Math.round(Math.abs(d || b || a) || 12));
    const width = Math.max(24, Math.round(item.width || text.length * fontSize * 0.55));
    const height = Math.max(fontSize, Math.round(item.height ?? fontSize * 1.2));
    const x = Math.max(0, Math.min(tx, pageWidth - width));
    const y = Math.max(0, Math.min(pageHeight - ty - height, pageHeight - height));

    elements.push(
      baseText({
        x: Math.round(x),
        y: Math.round(y),
        width,
        height,
        zIndex,
        text,
        fontSize,
        color: '#111827',
        verticalAlign: 'top',
        lineHeight: 1.15,
      })
    );
    zIndex += 1;
  }

  return elements;
}

export async function importPdfFile(file: File, options: PdfImportOptions = {}): Promise<ImportedPage[]> {
  const { extractText = true, scale = 2 } = options;

  // Loaded here, not at module scope: pdfjs-dist is 400 kB and most documents never import one.
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = new Uint8Array(await file.arrayBuffer());
  let pdf: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>;
  try {
    /*
     * Standard-font data ships with the app (`public/pdf-standard-fonts`, copied from pdfjs-dist) rather than being
     * fetched from a CDN: a PDF's built-in Helvetica has no embedded file, and without this pdfjs draws it with a
     * substitute — which on an imported report reads as "the fonts came out wrong". Relative, like every other asset,
     * so the app still works from the project sub-path it is served under.
     */
    pdf = await pdfjs.getDocument({
      data,
      standardFontDataUrl: new URL('pdf-standard-fonts/', document.baseURI).href,
    }).promise;
  } catch (error) {
    throw new Error(pdfErrorMessage(error, file.name));
  }

  const pages: ImportedPage[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    // `scale: 1` is the PDF's own points, and it is what the artboard should be.
    const points = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(renderViewport.width));
    canvas.height = Math.max(1, Math.round(renderViewport.height));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser would not give the importer a canvas to draw the PDF on.');
    // PDF pages are transparent where the paper is white; white keeps the import looking like the file.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, viewport: renderViewport } as never).promise;

    const elements: ImportedElement[] = [
      {
        id: uid('pdf-page'),
        type: 'image',
        name: `${file.name} — page ${pageNumber}`,
        src: canvas.toDataURL('image/png'),
        x: 0,
        y: 0,
        width: Math.round(points.width),
        height: Math.round(points.height),
        rotation: 0,
        opacity: 1,
        zIndex: 0,
        objectFit: 'fill',
      } as ImageElement,
    ];

    if (extractText) {
      const content = await page.getTextContent();
      elements.push(...pdfTextElements(content.items as PdfTextItem[], points.width, points.height, 1));
    }

    pages.push({
      width: Math.round(points.width),
      height: Math.round(points.height),
      elements,
      units: 'points',
      name: pdf.numPages > 1 ? `${file.name.replace(/\.pdf$/i, '')} — ${pageNumber}` : file.name.replace(/\.pdf$/i, ''),
    });
  }

  await pdf.destroy();
  return pages;
}

/* ------------------------------------------------------------------ */
/* Pages                                                              */
/* ------------------------------------------------------------------ */

/**
 * A page for an imported PDF sheet, sized to the sheet.
 *
 * The PDF's points are converted to the editor's design pixels ({@link IMPORT_PX_PER_INCH}) so an imported A4 is the
 * same size as an A4 made here — otherwise the import lands as a small sheet in the middle of a large artboard and
 * every other page looks wrong beside it. Paper the editor knows is named (`A4`, `Letter`), so page setup reads
 * properly and a later export uses the right stock; anything else keeps its own size and says nothing.
 *
 * Elements are placed at their imported coordinates and re-indexed from 0, which is the one thing a caller cannot do
 * per page without repeating this.
 */
export function buildImportedPage(
  imported: ImportedPage,
  template: Pick<Page, 'margins'>,
  name: string,
  index: number
): Page {
  // Points become design pixels; an SVG is already in them.
  const factor = imported.units === 'points' ? PX_PER_POINT : 1;
  const width = Math.round(imported.width * factor);
  const height = Math.round(imported.height * factor);
  const known = PAGE_SIZES.find(
    (size) =>
      (Math.abs(size.width - width) <= 3 && Math.abs(size.height - height) <= 3) ||
      (Math.abs(size.width - height) <= 3 && Math.abs(size.height - width) <= 3)
  );
  return {
    id: `page-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    width,
    height,
    orientation: width > height ? 'landscape' : 'portrait',
    backgroundColor: '#ffffff',
    ...(known ? { pageSizeName: known.name } : {}),
    margins: { ...template.margins },
    guides: [],
    elements: imported.elements.map((element, depth) => ({
      ...element,
      // The page's own geometry is now in design pixels, so the layers are too.
      x: Math.round(element.x * factor),
      y: Math.round(element.y * factor),
      width: Math.max(1, Math.round(element.width * factor)),
      height: Math.max(1, Math.round(element.height * factor)),
      zIndex: depth,
    })),
  } as Page;
}

/* ------------------------------------------------------------------ */
/* Reading a chosen file                                              */
/* ------------------------------------------------------------------ */

/*
 * The picker's list and the button's wording are decided in `pubConverter.ts`, beside the capability they describe, and
 * re-exported here because this is where callers already look for what a chooser accepts.
 */
export { IMPORT_ACCEPT, IMPORT_LABEL } from './pubConverter';

export type ImportKind = 'svg' | 'pdf' | 'pub' | null;

/**
 * Which importer a chosen file needs, from its type or its extension — browsers disagree about the former.
 *
 * `.pub` is the third kind and the only one that does not arrive ready to read: it has to be converted to PDF first,
 * by the service named in `VITE_PUB_CONVERTER_URL`. It is listed here rather than handled only in the button so that
 * every entry point — the picker, a drop, the command palette — recognises it the same way.
 */
export function importKindOf(file: Pick<File, 'name' | 'type'>): ImportKind {
  const name = file.name.toLowerCase();
  if (name.endsWith('.svg') || file.type === 'image/svg+xml') return 'svg';
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return 'pdf';
  if (name.endsWith('.pub')) return 'pub';
  return null;
}

/**
 * One chosen file, read into the pages it becomes.
 *
 * Both formats answer the same question — "what pages does this make, and what is on them?" — so the caller needs no
 * knowledge of which one it picked. An SVG is one page shaped like the current one (it is a drawing to place, not a
 * sheet to replace), while a PDF carries its own sheet size.
 */
export async function readImportFile(
  file: File,
  currentPage: { width: number; height: number },
  options: PdfImportOptions = {}
): Promise<ImportedPage[]> {
  const kind = importKindOf(file);
  if (kind === 'svg') {
    const text = await file.text();
    return [
      {
        width: currentPage.width,
        height: currentPage.height,
        elements: parseSvgToElements(text, currentPage.width, currentPage.height, 1),
        units: 'pixels',
        name: file.name.replace(/\.svg$/i, ''),
      },
    ];
  }
  if (kind === 'pdf') return importPdfFile(file, options);
  /*
   * A `.pub` never reaches here: converting it is a network round trip and a configuration question, both of which
   * belong to the caller that can show a progress line and a sentence about `VITE_PUB_CONVERTER_URL`. Answering with a
   * plain importer error is the honest thing for a caller that has not done the conversion — it should not silently
   * start a request this function has no way to report on.
   */
  if (kind === 'pub') {
    throw new Error(`${file.name} is a Publisher file. Convert it to PDF first, then import the PDF.`);
  }
  throw new Error(`${file.name} is not an SVG, a PDF or a .pub file. Choose one of those.`);
}
