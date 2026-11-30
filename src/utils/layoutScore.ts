import type { Page, PublisherElement, TextElement } from '../types/publisher';
import { contrastRatio } from './documentPalette';
import { wordArtBackdropColor, wordArtCarriesContrast } from './wordArt';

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
  /** The raw counts behind `metrics.collisions`, so a caller can ask "did this *add* an overlap?". */
  collisionCounts: { overlaps: number; offPage: number; outOfMargins: number };
}

/**
 * What kind of page this is, where the kind changes what "good" means. A poster is read
 * headline-first; a certificate is a lockup of two large lines (the title and the recipient)
 * over small formal copy, and judging it by headline dominance calls a correct certificate flat.
 * Today the profile is consulted by hierarchy only; whitespace and alignment are the same for
 * every kind of page.
 */
export type LayoutProfile = 'poster' | 'certificate' | 'document';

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
/** Neighbour tests in rhythm and collisions: boxes this close are touching. */
const EDGE_TOLERANCE = 2;
/**
 * Two edges are on the same line only this close. Any looser and 69 / 71 / 72 / 73 / 74 — five
 * different positions, none of them a column — chain into "aligned".
 */
const ALIGN_TOLERANCE = 1;
/**
 * Two *shared* lines this close apart are the amateur tell: things that almost line up read
 * worse than things that deliberately do not, because the eye finds the near-miss and cannot
 * unsee it. Exported because the tidy-up's reach is this same number: what the scorer withholds
 * credit for is, by construction, exactly what the tidy-up fixes.
 */
export const NEAR_MISS_TOLERANCE = 6;

/**
 * Something that covers (nearly) the whole page is a background, not content: it should not
 * count as ink, it should not be dragged to the margins, and it must not decide where the weight
 * sits. That is true of a full-bleed shape and of a full-bleed photograph alike.
 */
function isPageBackground(el: PublisherElement, pageW: number, pageH: number): boolean {
  if (el.type !== 'shape' && el.type !== 'image') return false;
  return el.width * el.height >= pageW * pageH * 0.85 && el.width >= pageW * 0.9;
}

/** Left / centre / right and top / middle / bottom edges of every box — the edges alignment is judged on. */
export function edgesOf(el: PublisherElement) {
  return {
    x: [el.x, el.x + el.width / 2, el.x + el.width],
    y: [el.y, el.y + el.height / 2, el.y + el.height],
  };
}

/** A position on one axis that several boxes put an edge on. */
export interface SharedEdgeLine {
  position: number;
  memberIds: Set<string>;
}

/**
 * The lines the boxes actually share on one axis — the single definition of "aligned" that both
 * the score and the tidy-up use, so they cannot disagree about what a column is.
 *
 * Membership is measured from the line's first member, not chained from the previous one: with
 * a chain, every box within a pixel of its neighbour joins one long "line" and a row of boxes
 * at 69, 71, 72, 73, 74 counts as a column. A line needs two boxes; one box on its own is a
 * position, not an alignment.
 */
export function sharedEdgeLines(
  elements: PublisherElement[],
  axis: 'x' | 'y',
  tolerance = ALIGN_TOLERANCE
): SharedEdgeLine[] {
  const hits: Array<{ value: number; id: string }> = [];
  elements.forEach((el) => {
    edgesOf(el)[axis].forEach((value) => hits.push({ value, id: el.id }));
  });
  hits.sort((a, b) => a.value - b.value);

  const lines: SharedEdgeLine[] = [];
  for (const hit of hits) {
    const current = lines[lines.length - 1];
    if (current && hit.value - current.position <= tolerance) {
      current.memberIds.add(hit.id);
    } else {
      lines.push({ position: hit.value, memberIds: new Set([hit.id]) });
    }
  }
  return lines.filter((line) => line.memberIds.size >= 2);
}

/** What the alignment metric found, in enough detail to say what to snap. */
export interface AlignmentReport {
  score: number;
  /**
   * Boxes the eye reads as *almost* on a line: on a shared line that has a near-duplicate line
   * beside it, or sitting just off a line other boxes share.
   */
  nearMissed: string[];
  sharedLines: number;
}

/**
 * Fraction of boxes that sit on a line other boxes also sit on. A box on a near-miss pair of
 * lines gets no credit, and so does a lone box a few pixels off a line others share: both are
 * the thing a designer sees first and fixes first.
 */
export function alignmentReport(elements: PublisherElement[]): AlignmentReport {
  if (elements.length < 2) return { score: 1, nearMissed: [], sharedLines: 0 };

  const nearMissed = new Set<string>();
  const credited = new Set<string>();
  let sharedLines = 0;
  const linesByAxis = { x: [] as SharedEdgeLine[], y: [] as SharedEdgeLine[] };

  // Credit first, on both axes: a box on a shared line anywhere is aligned.
  (['x', 'y'] as const).forEach((axis) => {
    const lines = sharedEdgeLines(elements, axis);
    linesByAxis[axis] = lines;
    sharedLines += lines.length;
    lines.forEach((line, index) => {
      const neighbour = lines.some((other, otherIndex) =>
        otherIndex !== index && Math.abs(other.position - line.position) <= NEAR_MISS_TOLERANCE
      );
      line.memberIds.forEach((id) => {
        if (neighbour) nearMissed.add(id);
        else credited.add(id);
      });
    });
  });

  // Then, for boxes with no credit anywhere: a box just off a shared line is almost on it —
  // which is the near-miss, not an alignment.
  elements.forEach((el) => {
    if (credited.has(el.id) || nearMissed.has(el.id)) return;
    const justOff = (['x', 'y'] as const).some((axis) =>
      edgesOf(el)[axis].some((edge) =>
        linesByAxis[axis].some((line) => Math.abs(line.position - edge) <= NEAR_MISS_TOLERANCE)
      )
    );
    if (justOff) nearMissed.add(el.id);
  });

  nearMissed.forEach((id) => credited.delete(id));
  return { score: clamp01(credited.size / elements.length), nearMissed: [...nearMissed], sharedLines };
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
function scoreHierarchy(elements: PublisherElement[], profile: LayoutProfile = 'poster'): number {
  const texts = elements.filter((el): el is TextElement => el.type === 'text');
  if (texts.length === 0) return 0.6;

  // Display type (WordArt) is a lockup, not a hierarchy: four sticker words at the same size are
  // one shout, and measuring them against each other would call every poster flat. What matters
  // there is that the body copy is clearly smaller than the shout.
  const isDisplay = (el: TextElement) => Boolean((el as { isWordArt?: boolean }).isWordArt);
  const display = texts.filter(isDisplay);
  const body = texts.filter((el) => !isDisplay(el));
  const ratioScore = (ratio: number) => {
    if (ratio >= 1.5 && ratio <= 3.2) return 1;
    if (ratio > 3.2) return clamp01(1 - (ratio - 3.2) / 4);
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

  // A certificate is two large lines over small formal copy: the title and the recipient's name
  // are meant to be near each other in size, so the question is whether *both* clear the body,
  // not whether the first beats the second.
  if (profile === 'certificate' && sizes.length >= 3) {
    const rest = sizes.slice(2);
    const middle = Math.floor(rest.length / 2);
    const median = rest.length % 2 ? rest[middle] : (rest[middle - 1] + rest[middle]) / 2;
    if (median > 0) return ratioScore(Math.min(sizes[0], sizes[1]) / median);
  }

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

/**
 * Room to breathe. Over ~72% ink a page reads crowded; under ~12% it reads unfinished. Between
 * those is comfortable — and that band has to be wide, because a text-led letter poster with a
 * headline, a paragraph and a date is ~19% ink and is *not* short of air. (The floor used to be
 * 35%, which called every text-led poster "could breathe more" and, worse, labelled a sparse page
 * "Too crowded" because the label only looked at the metric and not at which side it failed.)
 */
const WHITESPACE_LOW = 0.12;
const WHITESPACE_HIGH = 0.72;

function scoreWhitespace(
  elements: PublisherElement[],
  pageW: number,
  pageH: number
): { score: number; coverage: number } {
  const pageArea = Math.max(1, pageW * pageH);
  const coverage = clamp01(coveredArea(elements, pageW, pageH) / pageArea);
  if (coverage >= WHITESPACE_LOW && coverage <= WHITESPACE_HIGH) return { score: 1, coverage };
  if (coverage < WHITESPACE_LOW) return { score: clamp01(coverage / WHITESPACE_LOW), coverage };
  return { score: clamp01(1 - (coverage - WHITESPACE_HIGH) / (1 - WHITESPACE_HIGH)), coverage };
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
    const painted =
      (el as { isWordArt?: boolean }).isWordArt && el.wordArtStyle
        ? wordArtBackdropColor(el.wordArtStyle)
        : undefined;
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

export function scoreElements(
  elements: PublisherElement[],
  page: Pick<Page, 'width' | 'height' | 'margins'> & { backgroundColor?: string },
  profile: LayoutProfile = 'poster'
): LayoutScore {
  const visible = elements.filter((el) => el.visible !== false);
  const textElements = visible.filter((el): el is TextElement => el.type === 'text');
  const background = page.backgroundColor || '#ffffff';

  const content = visible.filter((el) => !isPageBackground(el, page.width, page.height));
  const alignmentResult = alignmentReport(content);
  const alignment = alignmentResult.score;
  const rhythm = scoreRhythm(content);
  const hierarchy = scoreHierarchy(content, profile);
  const whitespaceResult = scoreWhitespace(visible, page.width, page.height);
  const whitespace = whitespaceResult.score;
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
    const near = alignmentResult.nearMissed.length;
    issues.push({
      id: 'alignment',
      label: near > 0 ? 'Edges nearly line up' : 'Edges do not line up',
      detail: near > 0
        ? `${near} object${near === 1 ? '' : 's'} sit a few pixels off a shared edge — the eye catches the near-miss; snap them onto it.`
        : 'Most boxes share no edge with anything else; pick two edges and snap everything to them.',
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
    // Which side failed decides what to say: a sparse page is not crowded, and calling it so
    // sent people off to drop content from a page that needed more.
    const sparse = whitespaceResult.coverage < WHITESPACE_LOW;
    issues.push({
      id: 'whitespace',
      label: sparse ? 'Mostly empty' : 'Too crowded',
      detail: sparse
        ? `Content covers only ${Math.round(whitespaceResult.coverage * 100)}% of the page; it reads unfinished — let the headline grow or bring in a picture.`
        : 'Objects cover an uncomfortable share of the page; drop something or give the rest room.',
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

  return {
    total,
    grade,
    metrics,
    issues,
    highlights,
    collisionCounts: {
      overlaps: collisionResult.count,
      offPage: collisionResult.offPage,
      outOfMargins: collisionResult.outOfMargins,
    },
  };
}

export function scoreLayout(page: Page, profile: LayoutProfile = 'poster'): LayoutScore {
  return scoreElements(page.elements || [], page, profile);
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
