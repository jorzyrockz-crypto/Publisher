import type { Page, PublisherElement, TextElement } from '../types/publisher';
import { contrastRatio } from './documentPalette';
import { resolveWordArtBackdrop, wordArtCarriesContrast } from './wordArt';

/**
 * A designer's eye, written down.
 *
 * Suggestions used to be produced, not chosen: the panel emitted six layouts and you picked by
 * looking. Taste is not a mystery — it is a handful of things you can measure — so this module
 * scores a page on the properties people actually judge when they say a layout "looks better":
 *
 *   alignment    do things share edges, or does everything float a few pixels apart?
 *   rhythm       are the gaps the same family of numbers, or 11 / 17 / 23?
 *   hierarchy    is there one thing to read first, and is it clearly bigger?
 *   whitespace   is there room to breathe, without the page being empty?
 *   contrast     can every piece of text be read on what is behind it?
 *   collisions   does anything overlap what it should not, or fall off the margins?
 *   balance      does the weight sit on the page, or in one corner?
 *   measure      are the lines a comfortable length to read?
 *
 * Every metric is 0..1, the total is a weighted 0..100, and — as importantly as the number —
 * the score carries the *reason*: what is working, and what to fix first.
 */

export type LayoutGrade = 'A' | 'B' | 'C' | 'D';

export interface LayoutIssue {
  id: string;
  label: string;
  detail: string;
  severity: 'info' | 'warn' | 'bad';
}

export interface LayoutMetrics {
  alignment: number;
  rhythm: number;
  hierarchy: number;
  whitespace: number;
  contrast: number;
  collisions: number;
  balance: number;
  measure: number;
}

export interface LayoutScore {
  total: number;
  grade: LayoutGrade;
  metrics: LayoutMetrics;
  issues: LayoutIssue[];
  highlights: string[];
}

const WEIGHTS: Record<keyof LayoutMetrics, number> = {
  alignment: 0.16,
  rhythm: 0.12,
  hierarchy: 0.16,
  whitespace: 0.12,
  contrast: 0.16,
  collisions: 0.16,
  balance: 0.06,
  measure: 0.06,
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const EDGE_TOLERANCE = 2;

/**
 * Something that covers (nearly) the whole page is a background, not content: it should not
 * count as ink, it should not be dragged to the margins, and it must not decide where the weight
 * sits. That is true of a full-bleed shape and of a full-bleed photograph alike.
 */
function isPageBackground(el: PublisherElement, pageW: number, pageH: number): boolean {
  if (el.type !== 'shape' && el.type !== 'image') return false;
  return el.width * el.height >= pageW * pageH * 0.85 && el.width >= pageW * 0.9;
}

/** Left / centre / right and top / middle / bottom edges of every box. */
function edgesOf(el: PublisherElement) {
  return {
    x: [el.x, el.x + el.width / 2, el.x + el.width],
    y: [el.y, el.y + el.height / 2, el.y + el.height],
  };
}

/** Fraction of elements that share a corresponding x- or y-edge with another box. */
function scoreAlignment(elements: PublisherElement[]): number {
  if (elements.length < 2) return 1;

  let matched = 0;
  elements.forEach((el, index) => {
    const own = edgesOf(el);
    const sharesX = own.x.some((value) =>
      elements.some((other, otherIndex) => {
        if (otherIndex === index) return false;
        return edgesOf(other).x.some((candidate) => Math.abs(candidate - value) <= EDGE_TOLERANCE);
      })
    );
    const sharesY = own.y.some((value) =>
      elements.some((other, otherIndex) => {
        if (otherIndex === index) return false;
        return edgesOf(other).y.some((candidate) => Math.abs(candidate - value) <= EDGE_TOLERANCE);
      })
    );
    if (sharesX || sharesY) matched += 1;
  });
  return clamp01(matched / elements.length);
}

/** Gaps between aligned neighbours, not arbitrary pairs in unrelated columns. */
function scoreRhythm(elements: PublisherElement[]): number {
  const gaps: number[] = [];
  const boxes = elements.filter((el) => el.visible !== false);

  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);

      // Vertical rhythm only exists when the boxes share a column. Measure adjacent
      // neighbours only: A-to-C must not count as a second, artificially large gap when B sits
      // between them in the same column.
      if (overlapX > EDGE_TOLERANCE) {
        const aBeforeB = a.y + a.height <= b.y;
        const bBeforeA = b.y + b.height <= a.y;
        const verticalGap = aBeforeB
          ? b.y - (a.y + a.height)
          : bBeforeA
            ? a.y - (b.y + b.height)
            : -1;
        const hasBetween = verticalGap >= 2 && boxes.some((middle, middleIndex) => {
          if (middleIndex === i || middleIndex === j) return false;
          const middleRight = middle.x + middle.width;
          const sharesColumn = Math.min(a.x + a.width, middleRight, b.x + b.width) -
            Math.max(a.x, middle.x, b.x) > EDGE_TOLERANCE;
          if (!sharesColumn) return false;
          return aBeforeB
            ? middle.y >= a.y + a.height && middle.y + middle.height <= b.y
            : bBeforeA
              ? middle.y >= b.y + b.height && middle.y + middle.height <= a.y
              : false;
        });
        if (verticalGap >= 2 && verticalGap < 400 && !hasBetween) gaps.push(verticalGap);
      }

      // Horizontal rhythm uses the same adjacent-neighbour rule across a shared row.
      if (overlapY > EDGE_TOLERANCE) {
        const aBeforeB = a.x + a.width <= b.x;
        const bBeforeA = b.x + b.width <= a.x;
        const horizontalGap = aBeforeB
          ? b.x - (a.x + a.width)
          : bBeforeA
            ? a.x - (b.x + b.width)
            : -1;
        const hasBetween = horizontalGap >= 2 && boxes.some((middle, middleIndex) => {
          if (middleIndex === i || middleIndex === j) return false;
          const sharesRow = Math.min(a.y + a.height, middle.y + middle.height, b.y + b.height) -
            Math.max(a.y, middle.y, b.y) > EDGE_TOLERANCE;
          if (!sharesRow) return false;
          return aBeforeB
            ? middle.x >= a.x + a.width && middle.x + middle.width <= b.x
            : bBeforeA
              ? middle.x >= b.x + b.width && middle.x + middle.width <= a.x
              : false;
        });
        if (horizontalGap >= 2 && horizontalGap < 400 && !hasBetween) gaps.push(horizontalGap);
      }
    }
  }

  if (gaps.length === 0) return 0.8;
  const errors = gaps.map((gap) => {
    const mod8 = Math.abs(gap) % 8;
    const err8 = Math.min(mod8, 8 - mod8) / 4;
    return Math.min(1, err8);
  });
  return clamp01(1 - errors.reduce((a, b) => a + b, 0) / errors.length);
}

/** One clear first thing to read. */
function scoreHierarchy(elements: PublisherElement[]): number {
  const texts = elements.filter((el): el is TextElement => el.type === 'text');
  if (texts.length === 0) return 0.6;

  // Display type (WordArt) is a lockup, not a hierarchy: four sticker words at the same size are
  // one shout, and measuring them against each other would call every poster flat. What matters
  // there is that the body copy is clearly smaller than the shout.
  const isDisplay = (el: TextElement) => Boolean((el as { isWordArt?: boolean }).isWordArt);
  const display = texts.filter(isDisplay);
  const body = texts.filter((el) => !isDisplay(el));
  /*
   * One scale for a page, a second for a wall.
   *
   * On A4 the headline is 1.5–3.2× the body and anything past that is a shout. A tarpapel is not
   * read at arm's length: it is 871 mm of vinyl seen from four metres away, and the design skill
   * asks the hero to be *at least* 3× its supporting type. Judging that poster by the page ceiling
   * marked every correct banner flat — WIKA at 320 pt over a 17 pt kicker scored the same as a
   * poster with no hierarchy at all. So the ceiling scales with the page's long edge: 3.2× at
   * A4, ~13× at 871 mm, which is the ratio the skill actually wants.
   */
  const pageScale = Math.max(...elements.map((el) => Math.max(el.width ?? 0, el.height ?? 0)));
  const ceiling = 3.2 + Math.max(0, pageScale - 1100) / 70;
  const ratioScore = (ratio: number) => {
    if (ratio >= 1.5 && ratio <= ceiling) return 1;
    if (ratio > ceiling) return clamp01(1 - (ratio - ceiling) / (ceiling * 1.25));
    return clamp01(0.45 + (ratio - 1) * 1.0); // 1.0x is flat, 1.5x is good
  };

  if (display.length > 0) {
    const shout = Math.max(...display.map((el) => el.fontSize));
    const next = body.length ? Math.max(...body.map((el) => el.fontSize)) : 0;
    if (!next) return 0.9;
    return ratioScore(shout / Math.max(1, next));
  }

  const sizes = texts.map((el) => el.fontSize).sort((a, b) => b - a);
  if (sizes.length === 1) return 0.75;
  return ratioScore(sizes[0] / Math.max(1, sizes[1]));
}

/**
 * Area actually covered by visible content. Overlapping objects are one patch of ink, not
 * several: summing their boxes made layered cards and text over photos look artificially crowded.
 */
export function coveredArea(elements: PublisherElement[], pageW: number, pageH: number): number {
  const rectangles = elements
    .filter((el) => el.visible !== false && !isPageBackground(el, pageW, pageH))
    .map((el) => ({
      left: Math.max(0, el.x),
      right: Math.min(pageW, el.x + el.width),
      top: Math.max(0, el.y),
      bottom: Math.min(pageH, el.y + el.height),
    }))
    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);

  const xEdges = [...new Set(rectangles.flatMap((rect) => [rect.left, rect.right]))]
    .sort((a, b) => a - b);
  let area = 0;

  for (let i = 0; i < xEdges.length - 1; i += 1) {
    const left = xEdges[i];
    const right = xEdges[i + 1];
    if (right <= left) continue;

    const intervals = rectangles
      .filter((rect) => rect.left < right && rect.right > left)
      .map((rect) => [rect.top, rect.bottom] as const)
      .sort((a, b) => a[0] - b[0]);

    let coveredHeight = 0;
    let start = 0;
    let end = 0;
    let hasInterval = false;
    for (const [top, bottom] of intervals) {
      if (!hasInterval) {
        start = top;
        end = bottom;
        hasInterval = true;
      } else if (top <= end) {
        end = Math.max(end, bottom);
      } else {
        coveredHeight += end - start;
        start = top;
        end = bottom;
      }
    }
    if (hasInterval) coveredHeight += end - start;
    area += (right - left) * coveredHeight;
  }

  return area;
}

/** Room to breathe: 35–72% of the page covered is the comfortable band for print. */
function scoreWhitespace(elements: PublisherElement[], pageW: number, pageH: number): number {
  const pageArea = Math.max(1, pageW * pageH);
  const coverage = clamp01(coveredArea(elements, pageW, pageH) / pageArea);
  const low = 0.35;
  const high = 0.72;
  if (coverage >= low && coverage <= high) return 1;
  if (coverage < low) return clamp01(coverage / low);
  return clamp01(1 - (coverage - high) / (1 - high));
}

/**
 * Does this shape put a flat colour behind the type? A frame strokes an edge and paints nothing
 * inside it, so there is no colour there to measure a contrast ratio against.
 */
function paintsFlatInk(el: PublisherElement): boolean {
  const shape = el as PublisherElement & { fillColor?: string; fillType?: string };
  if (shape.fillType === 'linear-gradient') return true;
  const fill = shape.fillColor;
  return Boolean(fill && fill !== 'transparent' && fill !== 'none');
}

/**
 * What is actually behind a text box: the highest object under its centre, not just the page.
 * A headline in white over a dark shape is legible; the same headline over the page would not be.
 * Pictures are photographed content, so their colour is unknown and the check stands down.
 */
export function textBackdrop(
  el: TextElement,
  elements: PublisherElement[],
  pageBackground: string
): string | null {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const behind = elements
    .filter((other) => other.id !== el.id && other.visible !== false && other.zIndex < el.zIndex)
    .filter((other) => {
      if (other.type === 'text') return false;
      return cx >= other.x && cx <= other.x + other.width && cy >= other.y && cy <= other.y + other.height;
    })
    // A frame that only strokes is not a backdrop: the type reads against whatever is under *that*.
    // Returning its 'transparent' fill as if it were a colour made the contrast pass read ink of no
    // colour and lighten the type by half.
    .filter((other) => other.type !== 'shape' || paintsFlatInk(other))
    .sort((a, b) => b.zIndex - a.zIndex);

  const top = behind[0];
  if (!top) return pageBackground;
  if (top.type === 'shape') {
    const shape = top as PublisherElement & { fillColor?: string; fillGradient?: unknown };
    if (shape.fillGradient) return null; // average of a gradient tells us nothing useful
    return shape.fillColor || pageBackground;
  }
  // An image: whatever is painted there is unknowable from the model.
  return null;
}

/** Every text element readable on whatever is behind it. */
function scoreContrast(
  elements: PublisherElement[],
  background: string,
  textElements: TextElement[]
): { score: number; worst: { ratio: number; text: string } | null } {
  if (textElements.length === 0) return { score: 1, worst: null };
  let worst: { ratio: number; text: string } | null = null;

  const ratios: number[] = [];
  textElements.forEach((el) => {
    // A backdrop style paints its own ground under the letters — a cream ribbon, a plank, a swipe.
    // Judging the type against the photograph behind it would call a legible banner illegible.
    // Read from the element, not the style: a box may recolour its plate or hide it, and a hidden
    // plate means the type is on the photograph again and must be judged there.
    const painted = resolveWordArtBackdrop(el)?.color;
    // A style with a rim supplies its own separation: judging sage type against the photograph it
    // sits on ignores the cream border that is the whole reason it reads. Same rule the design
    // pass uses, so the two cannot disagree about whether a lockup is legible.
    if (!painted && (el as { isWordArt?: boolean }).isWordArt && wordArtCarriesContrast(el.wordArtStyle)) {
      ratios.push(1);
      return;
    }
    const behind =
      el.highlightColor && el.highlightColor !== 'transparent'
        ? el.highlightColor
        : (painted ?? textBackdrop(el, elements, background));
    if (!behind) {
      ratios.push(1); // cannot be judged from the model — do not punish it
      return;
    }
    const ratio = contrastRatio(el.color || '#111827', behind);
    if (!worst || ratio < worst.ratio) worst = { ratio, text: (el.text || '').slice(0, 24) };
    // AA is 4.5:1 for body copy; anything above that is a bonus, not a penalty.
    ratios.push(clamp01(ratio / 4.5));
  });

  return { score: ratios.reduce((a, b) => a + b, 0) / ratios.length, worst };
}

/** Axis-aligned visual bounds after applying an element's rotation around its centre. */
function visualBounds(el: PublisherElement): { left: number; top: number; right: number; bottom: number } {
  const radians = ((Number(el.rotation) || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const halfW = Math.abs(el.width) / 2;
  const halfH = Math.abs(el.height) / 2;
  const halfBoundsW = halfW * cos + halfH * sin;
  const halfBoundsH = halfW * sin + halfH * cos;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  return {
    left: cx - halfBoundsW,
    top: cy - halfBoundsH,
    right: cx + halfBoundsW,
    bottom: cy + halfBoundsH,
  };
}

/**
 * Exact rectangle intersection using the separating-axis theorem. Unlike comparing two
 * axis-aligned visual bounds, this does not report a collision merely because the loose corners
 * of two rotated text boxes overlap.
 */
function rotatedRectanglesOverlap(a: PublisherElement, b: PublisherElement, tolerance = 6): boolean {
  const corners = (el: PublisherElement) => {
    const radians = ((Number(el.rotation) || 0) * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const halfW = Math.abs(el.width) / 2;
    const halfH = Math.abs(el.height) / 2;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    return [
      [-halfW, -halfH],
      [halfW, -halfH],
      [halfW, halfH],
      [-halfW, halfH],
    ].map(([x, y]) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }));
  };
  const pointsA = corners(a);
  const pointsB = corners(b);
  const axes = [a, b].flatMap((el) => {
    const radians = ((Number(el.rotation) || 0) * Math.PI) / 180;
    return [
      { x: Math.cos(radians), y: Math.sin(radians) },
      { x: -Math.sin(radians), y: Math.cos(radians) },
    ];
  });

  return axes.every((axis) => {
    const project = (points: Array<{ x: number; y: number }>) => {
      const values = points.map((point) => point.x * axis.x + point.y * axis.y);
      return { min: Math.min(...values), max: Math.max(...values) };
    };
    const projectionA = project(pointsA);
    const projectionB = project(pointsB);
    return Math.min(projectionA.max, projectionB.max) -
      Math.max(projectionA.min, projectionB.min) > tolerance;
  });
}

/** Overlaps that a designer would call a mistake, and boxes that fall off the page. */
function scoreCollisions(
  elements: PublisherElement[],
  pageW: number,
  pageH: number,
  margins: { top: number; right: number; bottom: number; left: number }
): { score: number; count: number; offPage: number; outOfMargins: number } {
  const visible = elements.filter(
    (el) => el.visible !== false && !isPageBackground(el, pageW, pageH)
  );
  const texts = visible.filter((el): el is TextElement => el.type === 'text');
  let overlaps = 0;

  for (let i = 0; i < texts.length; i += 1) {
    for (let j = i + 1; j < texts.length; j += 1) {
      const a = texts[i];
      const b = texts[j];
      // Test the actual rotated rectangles. Axis-aligned bounds are still used for page
      // boundaries, but would over-report diagonal text boxes whose empty corners overlap.
      if (rotatedRectanglesOverlap(a, b, 6)) overlaps += 1;
    }
  }

  let offPage = 0;
  let outOfMargins = 0;
  visible.forEach((el) => {
    // A shape running a little past the trim is a bleed, which is what print wants. Text and
    // pictures overhanging is a mistake, and so is anything overhanging by a lot.
    const bleed = el.type === 'shape' ? 24 : 2;
    const bounds = visualBounds(el);
    if (
      bounds.left < -bleed ||
      bounds.top < -bleed ||
      bounds.right > pageW + bleed ||
      bounds.bottom > pageH + bleed
    ) {
      offPage += 1;
      return;
    }
    const outside =
      bounds.left < margins.left - 2 ||
      bounds.top < margins.top - 2 ||
      bounds.right > pageW - margins.right + 2 ||
      bounds.bottom > pageH - margins.bottom + 2;
    if (outside) outOfMargins += 1;
  });

  const penalty = overlaps * 0.28 + offPage * 0.35 + outOfMargins * 0.06;
  return { score: clamp01(1 - penalty), count: overlaps, offPage, outOfMargins };
}

/** Weight roughly where it should be: the middle third, not a corner. */
function scoreBalance(elements: PublisherElement[], pageW: number, pageH: number): number {
  // Treat the page as a density map. A text box on a card must not count the same physical
  // patch of page twice; where layers overlap, the strongest visual density wins.
  const rectangles = elements
    .filter((el) => el.visible !== false && !isPageBackground(el, pageW, pageH))
    .map((el) => ({
      left: Math.max(0, el.x),
      right: Math.min(pageW, el.x + el.width),
      top: Math.max(0, el.y),
      bottom: Math.min(pageH, el.y + el.height),
      density: el.type === 'text' ? 1.6 : el.type === 'image' ? 1.3 : 0.9,
    }))
    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
  if (rectangles.length === 0) return 0.5;

  const xEdges = [...new Set(rectangles.flatMap((rect) => [rect.left, rect.right]))]
    .sort((a, b) => a - b);
  let mass = 0;
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < xEdges.length - 1; i += 1) {
    const left = xEdges[i];
    const right = xEdges[i + 1];
    if (right <= left) continue;
    const active = rectangles.filter((rect) => rect.left < right && rect.right > left);
    const yEdges = [...new Set(active.flatMap((rect) => [rect.top, rect.bottom]))]
      .sort((a, b) => a - b);

    for (let j = 0; j < yEdges.length - 1; j += 1) {
      const top = yEdges[j];
      const bottom = yEdges[j + 1];
      if (bottom <= top) continue;
      const density = active.reduce(
        (max, rect) => rect.top < bottom && rect.bottom > top ? Math.max(max, rect.density) : max,
        0,
      );
      if (density === 0) continue;
      const weightedArea = (right - left) * (bottom - top) * density;
      mass += weightedArea;
      cx += ((left + right) / 2) * weightedArea;
      cy += ((top + bottom) / 2) * weightedArea;
    }
  }

  if (mass === 0) return 0.5;
  cx /= mass;
  cy /= mass;
  const dx = (cx - pageW / 2) / (pageW / 2);
  const dy = (cy - pageH / 2) / (pageH / 2);
  const off = Math.hypot(dx, dy);
  // A top-weighted editorial page is a convention, not a mistake: everything within a third of
  // centre is fine, and it only degrades past that.
  return clamp01(1 - Math.max(0, off - 0.34) / 0.66);
}

/** Lines a person can actually read: 45–75 characters. */
function scoreMeasure(elements: TextElement[]): number {
  const bodyish = elements.filter((el) => el.text && el.text.trim().length > 20);
  if (bodyish.length === 0) return 1;
  const scores = bodyish.map((el) => {
    const avgChar = Math.max(1, el.fontSize * 0.5);
    const chars = el.width / avgChar;
    if (chars >= 45 && chars <= 75) return 1;
    if (chars < 45) return clamp01(chars / 45);
    return clamp01(1 - (chars - 75) / 90);
  });
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

function effectivePageBackground(page: {
  backgroundColor?: string;
  backgroundGradient?: Page['backgroundGradient'];
}): string {
  const grad = page.backgroundGradient;
  if (grad?.color1 && grad?.color2) {
    const parse = (hex: string): [number, number, number] | null => {
      const clean = hex.trim().replace(/^#/, '');
      if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) return null;
      const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
      const n = Number.parseInt(full, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const a = parse(grad.color1);
    const b = parse(grad.color2);
    if (a && b) {
      const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
      return `#${hex((a[0] + b[0]) / 2)}${hex((a[1] + b[1]) / 2)}${hex((a[2] + b[2]) / 2)}`;
    }
    return grad.color1;
  }
  return page.backgroundColor || '#ffffff';
}

export function scoreElements(
  elements: PublisherElement[],
  page: Pick<Page, 'width' | 'height' | 'margins'> & {
    backgroundColor?: string;
    backgroundGradient?: Page['backgroundGradient'];
  }
): LayoutScore {
  const visible = elements.filter((el) => el.visible !== false);
  const textElements = visible.filter((el): el is TextElement => el.type === 'text');
  const background = effectivePageBackground(page);

  const content = visible.filter((el) => !isPageBackground(el, page.width, page.height));
  const alignment = scoreAlignment(content);
  const rhythm = scoreRhythm(content);
  const hierarchy = scoreHierarchy(content);
  const whitespace = scoreWhitespace(visible, page.width, page.height);
  const contrastResult = scoreContrast(visible, background, textElements);
  const collisionResult = scoreCollisions(visible, page.width, page.height, page.margins);
  const balance = scoreBalance(visible, page.width, page.height);
  const measure = scoreMeasure(textElements);

  const metrics: LayoutMetrics = {
    alignment,
    rhythm,
    hierarchy,
    whitespace,
    contrast: contrastResult.score,
    collisions: collisionResult.score,
    balance,
    measure,
  };

  const weighted = (Object.keys(WEIGHTS) as Array<keyof LayoutMetrics>).reduce(
    (sum, key) => sum + metrics[key] * WEIGHTS[key],
    0
  );
  const total = Math.round(weighted * 100);

  // What to say about it: the worst things first, then what is holding the layout up.
  const issues: LayoutIssue[] = [];
  if (collisionResult.count > 0) {
    issues.push({
      id: 'overlap',
      label: 'Text is overlapping',
      detail: `${collisionResult.count} pair${collisionResult.count === 1 ? '' : 's'} of text boxes sit on top of each other.`,
      severity: 'bad',
    });
  }
  if (collisionResult.offPage > 0) {
    issues.push({
      id: 'off-page',
      label: 'Something falls off the page',
      detail: `${collisionResult.offPage} object${collisionResult.offPage === 1 ? '' : 's'} extend past the trim edge and will be cut.`,
      severity: 'bad',
    });
  }
  if (contrastResult.worst && contrastResult.worst.ratio < 4.5) {
    issues.push({
      id: 'contrast',
      label: 'Low contrast',
      detail: `“${contrastResult.worst.text}…” sits at ${contrastResult.worst.ratio.toFixed(1)}:1 — below the 4.5:1 a body text needs.`,
      severity: contrastResult.worst.ratio < 3 ? 'bad' : 'warn',
    });
  }
  if (alignment < 0.6) {
    issues.push({
      id: 'alignment',
      label: 'Edges do not line up',
      detail: 'Most boxes share no edge with anything else; pick two edges and snap everything to them.',
      severity: 'warn',
    });
  }
  if (rhythm < 0.55) {
    issues.push({
      id: 'rhythm',
      label: 'Uneven spacing',
      detail: 'Gaps are not on a common step — try 8 / 16 / 24 instead of in-between numbers.',
      severity: 'warn',
    });
  }
  if (hierarchy < 0.55) {
    issues.push({
      id: 'hierarchy',
      label: 'Nothing leads',
      detail: 'The largest text is barely larger than the next; make the headline 1.5–3x the body.',
      severity: 'warn',
    });
  }
  if (whitespace < 0.55) {
    issues.push({
      id: 'whitespace',
      label: whitespace < 0.4 ? 'Too crowded' : 'Could breathe more',
      detail: 'Objects cover an uncomfortable share of the page; drop something or give the rest room.',
      severity: 'warn',
    });
  }
  if (collisionResult.outOfMargins > 0 && collisionResult.offPage === 0) {
    issues.push({
      id: 'margins',
      label: 'Outside the margins',
      detail: `${collisionResult.outOfMargins} object${collisionResult.outOfMargins === 1 ? '' : 's'} cross the margin guides — fine if it is deliberate, otherwise snap them in.`,
      severity: 'info',
    });
  }

  // Highlights in order of how well they are done, so two good layouts do not read the same.
  const highlightCandidates: Array<{ metric: number; text: string }> = [];
  if (alignment >= 0.8) {
    highlightCandidates.push({ metric: alignment, text: 'Edges line up across the layout' });
  }
  if (rhythm >= 0.75) {
    highlightCandidates.push({ metric: rhythm, text: 'Spacing follows a consistent step' });
  }
  if (hierarchy >= 0.9) {
    highlightCandidates.push({ metric: hierarchy, text: 'Clear first, second, third to read' });
  }
  if (contrastResult.score >= 0.95 && textElements.length > 0) {
    highlightCandidates.push({ metric: contrastResult.score, text: 'All text passes AA contrast' });
  }
  if (whitespace >= 0.9) {
    highlightCandidates.push({ metric: whitespace, text: 'Comfortable amount of space' });
  }
  if (collisionResult.score === 1) {
    highlightCandidates.push({ metric: 1, text: 'Nothing overlaps or falls off the page' });
  }
  if (measure >= 0.95 && textElements.some((el) => el.text.trim().length > 20)) {
    highlightCandidates.push({ metric: measure, text: 'Readable line length' });
  }
  const highlights = highlightCandidates
    .sort((a, b) => b.metric - a.metric)
    .map((item) => item.text);

  const grade: LayoutGrade = total >= 85 ? 'A' : total >= 72 ? 'B' : total >= 58 ? 'C' : 'D';

  return { total, grade, metrics, issues, highlights };
}

export function scoreLayout(page: Page): LayoutScore {
  return scoreElements(page.elements || [], page);
}

/** One line you can put on a card: the score, and the single most useful thing about it. */
export function describeScore(score: LayoutScore): string {
  const bad = score.issues.find((issue) => issue.severity === 'bad');
  // A good layout is sold by what it gets right; a poor one is only useful with the fix.
  if (score.total >= 80 && score.highlights.length > 0 && !bad) return score.highlights[0];
  if (bad) return bad.label;
  if (score.issues.length > 0) return score.issues[0].label;
  return score.highlights[0] || 'Balanced and legible';
}
