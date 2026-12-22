import type {
  ElementGroupDef,
  ImageElement,
  Page,
  PublisherElement,
  ShapeElement,
  TextElement,
} from '../types/publisher';
import {
  BUWAN_NG_WIKA_ASSET_BASE,
  LOCKUP_REF_HEIGHT,
  LOCKUP_REF_WIDTH,
  lockupArtInset,
  lockupWordArtFace,
  type TitleLockup,
  type TitleLockupSeed,
} from '../constants/titleLockups';
import { fitTextBoxToEffects } from './textEffectsFit';
import { buildFontString, layoutText, measureTextWidth } from './textLayout';

/**
 * Turning a Title Lockup into layers — one pure function, so the picker's preview and the insert
 * cannot disagree.
 *
 * The catalogue describes a lockup in a reference box (`constants/titleLockups.ts`). This module
 * multiplies that description by **one** number — the scale that fits the page — and offsets it to the
 * page's centre. Everything follows from that: a 2.4:1 lockup lands the same shape on A4, on a letter
 * certificate and on a 16:9 cover, and a ribbon's height is always `width × its own aspect`, which is
 * what keeps the artwork un-squashed.
 *
 * The rules the insert has to honour, and where each one lives:
 *
 *   · **Proportional, page-aware size** — `titleLockupPlacement` (a fraction of the usable width,
 *     capped by a fraction of the usable height).
 *   · **Centred on the active page** — the same function's origin.
 *   · **Grouped by default, one undo step** — the elements leave here carrying one `groupId` and the
 *     folder metadata; `insertElementGroup` in the context is what writes both in a single commit.
 *   · **Editable** — a lockup is ordinary text, WordArt, images and shapes. Nothing is merged,
 *     flattened or rasterised, and Ungroup hands back six layers.
 */

/** How much of the page's usable width a lockup takes. Wide enough to read across a tarpapel. */
export const LOCKUP_WIDTH_FRACTION = 0.78;
/** …and the ceiling on its height, so a tall page never gets a title that fills it. */
export const LOCKUP_MAX_HEIGHT_FRACTION = 0.52;

const REF_ASPECT = LOCKUP_REF_WIDTH / LOCKUP_REF_HEIGHT;

export interface LockupPlacement {
  /** Reference units → page pixels. */
  scale: number;
  /** Top-left of the reference box, in page pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageLike {
  width: number;
  height: number;
  margins: { top: number; right: number; bottom: number; left: number };
}

/**
 * Where a lockup goes and how big it is.
 *
 * The width is a fraction of what the page can show inside its margins; the height is capped at its
 * own fraction so a portrait A4 gets a title band rather than a title poster. `scale` is the single
 * multiplier both the insert and the preview use.
 */
export function titleLockupPlacement(
  page: PageLike,
  options: { widthFraction?: number; maxHeightFraction?: number } = {}
): LockupPlacement {
  const usableWidth = Math.max(
    1,
    page.width - (page.margins?.left ?? 0) - (page.margins?.right ?? 0)
  );
  const usableHeight = Math.max(
    1,
    page.height - (page.margins?.top ?? 0) - (page.margins?.bottom ?? 0)
  );
  const widthFraction = options.widthFraction ?? LOCKUP_WIDTH_FRACTION;
  const maxHeightFraction = options.maxHeightFraction ?? LOCKUP_MAX_HEIGHT_FRACTION;

  let width = usableWidth * widthFraction;
  const height = width / REF_ASPECT;
  const heightCeiling = usableHeight * maxHeightFraction;
  if (height > heightCeiling) width = heightCeiling * REF_ASPECT;

  const scale = width / LOCKUP_REF_WIDTH;
  // Centred on the page — not on the margin box — so a title sits on the visual axis of the sheet
  // even when a template's margins are asymmetric.
  return {
    scale,
    x: Math.round(page.width / 2 - width / 2),
    y: Math.round(page.height / 2 - (width / REF_ASPECT) / 2),
    width: Math.round(width),
    height: Math.round(width / REF_ASPECT),
  };
}

export interface BuildTitleLockupOptions {
  /** Makes the ids unique per insert. */
  stamp?: number;
  /** The folder id every element carries. Generated when omitted. */
  groupId?: string;
  widthFraction?: number;
  maxHeightFraction?: number;
  /**
   * Which pack files exist. Absent means "all of them", which is what `check:title-lockups` proves by
   * statting the shipped pack; a caller with a reason to doubt it can pass a narrower set and the
   * lockup falls back to the vector shape drawn for that slot.
   */
  availableAssets?: ReadonlySet<string>;
}

export interface BuiltTitleLockup {
  elements: PublisherElement[];
  group: ElementGroupDef;
  placement: LockupPlacement;
}

/**
 * The type size a lockup's line actually gets.
 *
 * A lockup is drawn at a reference size on a machine that may not have the face yet, and a title that
 * wraps is not a title — the second line lands on the ribbon that was placed for a single line. So
 * every line is measured against its own slot before it is built: if it would run past the box, the
 * size comes down just enough to sit on one line, and never below a floor where the hint would be
 * better than the type.
 *
 * The measurement is the app's own (`measureTextWidth`, the function the editor's layout uses), so the
 * fit is the same measurement that decides the wrap — the alternative, a guess about how wide
 * "BUWAN NG WIKA" is in Playfair, is how a card ends up one line and the page two.
 */
function fittedFontSize(
  face: Parameters<typeof buildFontString>[0],
  text: string,
  size: number,
  maxWidth: number,
  trackingEm = 0,
  floor = 0.55
): number {
  if (!text.trim() || maxWidth <= 0 || size <= 0) return size;
  const font = buildFontString(face, size);
  // A trailing letter-space is not painted, so it is not counted — matching how the line measures.
  const spacing = trackingEm ? trackingEm * size * Math.max(0, text.length - 1) : 0;
  const width = measureTextWidth(text, font) + spacing;
  if (!Number.isFinite(width) || width <= maxWidth) return size;
  return Math.round(Math.max(size * floor, size * (maxWidth / width)) * 10) / 10;
}

/** The pixels a seed's rect covers, at the placement's scale. */
function rectAt(seed: TitleLockupSeed, placement: LockupPlacement) {
  const left = placement.x + seed.rect.x * LOCKUP_REF_WIDTH * placement.scale;
  const top = placement.y + seed.rect.y * LOCKUP_REF_HEIGHT * placement.scale;
  const width = seed.rect.w * LOCKUP_REF_WIDTH * placement.scale;
  const height = seed.rect.h * LOCKUP_REF_HEIGHT * placement.scale;
  return {
    x: Math.round(left),
    y: Math.round(top),
    width: Math.max(8, Math.round(width)),
    height: Math.max(8, Math.round(height)),
  };
}

/**
 * Size a text box so its designed height holds its own type.
 *
 * A lockup's vertical rhythm is the design; letting the growth pass decide the heights at insert
 * time would move every element after the first. So the box is asked for exactly the height its
 * words need (`lineHeight × size` for one line, plus the column padding), and the growth pass then
 * has nothing to do — until the teacher types, which is when it should.
 */
function oneLineHeight(fontSize: number, lineHeight: number, lines = 1): number {
  return Math.ceil(fontSize * lineHeight * lines + fontSize * 0.22);
}

/**
 * Shrink a line until it fits in its slot — checked with the layout the renderer will run.
 *
 * `fittedFontSize` scales by a width ratio, which is right until the copy is a whisker wider than
 * the box: there the ratio lands on the boundary, the editor's own greedy wrap decides the last word
 * does not fit, and a headline designed on one line arrives as two — the second one through the
 * ribbon. So the width fit is followed by the real thing: lay the element out, count the lines, and
 * come down 4 % at a time until it agrees. The floor is half the designed size, because a lockup that
 * silently halves its title has failed in a worse way than a wrap would.
 */
function fitTypeToLines(
  element: TextElement,
  options: {
    maxWidth: number;
    maxLines: number;
    trackingEm?: number;
    face: Parameters<typeof buildFontString>[0];
    /** A ceiling the design sets (a caption inside a band is no taller than the band). */
    sizeCeiling?: number;
    /**
     * The tallest the painted block may be. For a curved caption that is the arc's height
     * (`drop + cap height`), not the line's — a caption fitted to the flat height is clipped by its
     * own curve, which is the one way a curved caption fails that a flat one cannot.
     */
    heightLimit?: number;
  }
): TextElement {
  const { maxWidth, maxLines, trackingEm, face, sizeCeiling, heightLimit } = options;
  const designSize = element.fontSize;
  let next: TextElement = {
    ...element,
    fontSize: sizeCeiling ? Math.min(designSize, Math.round(sizeCeiling * 10) / 10) : designSize,
  };
  const withTracking = (size: number): TextElement => ({
    ...next,
    fontSize: Math.round(size * 10) / 10,
    letterSpacing: trackingEm ? Math.round(trackingEm * size * 100) / 100 : undefined,
  });
  // A headline designed to wrap is *not* fitted to one line: the break is the design, and squeezing
  // "Buwan ng Wikang Pambansa" onto a single line to obey a width ratio would quietly redesign it.
  // Multi-line slots only guard the count below.
  if (maxLines <= 1) {
    const widthFit = fittedFontSize(face, next.text, next.fontSize, maxWidth, trackingEm);
    if (widthFit < next.fontSize) next = withTracking(widthFit);
  }

  const floor = designSize * 0.5;
  for (let pass = 0; pass < 8; pass += 1) {
    const layout = layoutText(next);
    // A curved layout reports no lines — its block is a set of glyphs on an arc — so the line count
    // only guards flat text, and the height guard below covers the arc.
    if (layout.curve || layout.lines.length <= maxLines) break;
    const smaller = next.fontSize * 0.96;
    if (smaller < floor) break;
    next = withTracking(smaller);
  }
  if (heightLimit !== undefined && heightLimit > 0) {
    for (let pass = 0; pass < 10; pass += 1) {
      if (layoutText(next).contentHeight <= heightLimit) break;
      const smaller = next.fontSize * 0.95;
      if (smaller < floor) break;
      next = withTracking(smaller);
    }
  }
  return next;
}

/**
 * The box an element's *ink* covers. A picture's frame is mostly transparent margin.
 *
 * Exported because it is the only honest way to measure a lockup: `check-title-lockups` asserts the
 * declared gaps and the ribbon bands against this, so the gate and the insert cannot disagree about
 * where the ink is.
 */
export function lockupInkBox(
  element: PublisherElement,
  seed: TitleLockupSeed | undefined
): { x: number; y: number; width: number; height: number } {
  if (element.type === 'image' && seed?.kind === 'image') {
    const inset = lockupArtInset(seed.file);
    return {
      x: element.x + inset.left * element.width,
      y: element.y + inset.top * element.height,
      width: element.width * (1 - inset.left - inset.right),
      height: element.height * (1 - inset.top - inset.bottom),
    };
  }
  // A text element's box has already been grown to hold its paint, so the box *is* the ink.
  return { x: element.x, y: element.y, width: element.width, height: element.height };
}

function buildText(seed: Extract<TitleLockupSeed, { kind: 'text' }>, placement: LockupPlacement, id: string, zIndex: number): TextElement {
  const rect = rectAt(seed, placement);
  const lineHeight = seed.lineHeight ?? 1.2;
  const maxLines = Math.max(1, seed.maxLines ?? 1);
  const designed = Math.round(seed.size * placement.scale * LOCKUP_REF_WIDTH * 10) / 10;
  const fontSize =
    maxLines > 1
      ? designed
      : fittedFontSize(
          {
            fontFamily: seed.fontFamily,
            fontWeight: seed.fontWeight,
            fontStyle: seed.italic ? 'italic' : 'normal',
          },
          seed.uppercase ? seed.text.toUpperCase() : seed.text,
          designed,
          rect.width,
          seed.trackingEm
        );
  const base: TextElement = {
    id,
    type: 'text',
    name: seed.name,
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: Math.max(rect.height, oneLineHeight(fontSize, lineHeight, maxLines)),
    rotation: 0,
    zIndex,
    text: seed.text,
    fontFamily: seed.fontFamily,
    fontSize,
    fontWeight: seed.fontWeight,
    fontStyle: seed.italic ? 'italic' : 'normal',
    textDecoration: 'none',
    color: seed.color,
    textAlign: 'center',
    verticalAlign: 'middle',
    columns: 1,
    columnGap: 12,
    lineHeight,
    // No padding: the lockup's rect is the design, and the effect fit below adds only the room the
    // paint needs (a WordArt rim), which it accounts for separately in `effectRoom`.
    padding: 0,
    letterSpacing: seed.trackingEm ? Math.round(seed.trackingEm * fontSize * 100) / 100 : undefined,
    textTransform: seed.uppercase ? 'uppercase' : 'none',
    autoSizeText: true,
    // The Curve tool's own field, not a lockup-only one: the caption is a normal text block that has
    // been bent, so the panel's slider is already pointing at it and the renderers need no new path.
    ...(seed.curve ? { textCurve: seed.curve } : {}),
    visible: true,
  };
  return base;
}

function buildWordArt(seed: Extract<TitleLockupSeed, { kind: 'wordart' }>, placement: LockupPlacement, id: string, zIndex: number): TextElement {
  const rect = rectAt(seed, placement);
  const face = lockupWordArtFace(seed.style);
  const maxLines = Math.max(1, seed.maxLines ?? 1);
  const designed = Math.round(seed.size * placement.scale * LOCKUP_REF_WIDTH * 10) / 10;
  const fontSize =
    maxLines > 1
      ? designed
      : fittedFontSize(
          { ...face, isWordArt: true, wordArtStyle: seed.style },
          seed.text,
          designed,
          rect.width,
          seed.trackingEm
        );
  return {
    id,
    type: 'text',
    name: seed.name,
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: Math.max(rect.height, Math.ceil(fontSize * 1.05 * maxLines + fontSize * 0.3)),
    rotation: 0,
    zIndex,
    text: seed.text,
    fontFamily: face.fontFamily,
    fontSize,
    fontWeight: face.fontWeight,
    fontStyle: face.fontStyle,
    textDecoration: 'none',
    color: '#1f2937',
    textAlign: 'center',
    verticalAlign: 'middle',
    columns: 1,
    columnGap: 12,
    lineHeight: 1.05,
    padding: 0,
    letterSpacing: seed.trackingEm ? Math.round(seed.trackingEm * fontSize * 100) / 100 : undefined,
    textTransform: 'none',
    autoSizeText: true,
    isWordArt: true,
    wordArtStyle: seed.style,
    textCurve: seed.arc,
    visible: true,
  };
}

function buildImage(
  seed: Extract<TitleLockupSeed, { kind: 'image' }>,
  placement: LockupPlacement,
  id: string,
  zIndex: number
): ImageElement {
  const rect = rectAt(seed, placement);
  // The artwork's own aspect decides the height. A ribbon that is 2.86:1 stays 2.86:1 whatever the
  // page is, which is what "exact natural aspect ratio" has to mean for a template.
  const height = Math.max(8, Math.round(rect.width * (seed.natural.height / seed.natural.width)));
  return {
    id,
    type: 'image',
    name: seed.name,
    src: `${BUWAN_NG_WIKA_ASSET_BASE}${seed.file}`,
    x: rect.x,
    y: Math.round(rect.y + (rect.height - height) / 2),
    width: rect.width,
    height,
    rotation: 0,
    zIndex,
    aspectRatioLocked: true,
    borderColor: '#cbd5e1',
    borderWidth: 0,
    maskShape: 'none',
    isPlaceholder: false,
    objectFit: 'contain',
    opacity: seed.opacity,
    visible: true,
  };
}

/** The vector stand-in for a missing pack file: the same slot, drawn as a shape. */
function buildFallbackShape(
  seed: Extract<TitleLockupSeed, { kind: 'image' }>,
  placement: LockupPlacement,
  id: string,
  zIndex: number
): ShapeElement {
  const rect = rectAt(seed, placement);
  const fallback = seed.fallback;
  return {
    id,
    type: 'shape',
    name: `${seed.name} (vector)`,
    shapeType: fallback.shapeType,
    x: rect.x,
    y: rect.y,
    width: rect.width,
    // A divider reads as a rule; a ribbon needs enough height to look like one.
    height: fallback.shapeType === 'rectangle' ? Math.max(6, Math.round(rect.width * 0.035)) : rect.height,
    rotation: 0,
    zIndex,
    fillColor: fallback.fillColor,
    strokeColor: fallback.strokeColor ?? fallback.fillColor,
    strokeWidth: fallback.strokeWidth ?? 0,
    cornerRadius: fallback.cornerRadius,
    opacity: seed.opacity,
    visible: true,
  };
}

/**
 * A lockup as real page elements.
 *
 * Returned in paint order: the array's own order is the stacking order the caller writes (back to
 * front), and each element carries the same `groupId`, so the insert is already a group before
 * anything is committed.
 */
export function buildTitleLockupElements(
  lockup: TitleLockup,
  page: PageLike,
  options: BuildTitleLockupOptions = {}
): BuiltTitleLockup {
  const stamp = options.stamp ?? Date.now();
  const groupId = options.groupId ?? `grp-bw-${stamp}`;
  const placement = titleLockupPlacement(page, {
    widthFraction: options.widthFraction,
    maxHeightFraction: options.maxHeightFraction,
  });
  const available = options.availableAssets;

  /* Built first, placed second. Each element arrives from its own seed at the rect the design gives
   * it; the passes below then bend those rects to the artwork they sit on (a caption on a ribbon's
   * face, a burst behind a word) and to the ink of their neighbours (`gapAbove`). Doing it in that
   * order is what keeps the numbers in the catalogue readable as a design rather than as a list of
   * measurements that only work at one page size. */
  let built: { seed: TitleLockupSeed; element: PublisherElement }[] = lockup.seeds.map((seed, index) => {
    const id = `lockup-${lockup.id}-${seed.key}-${stamp}`;
    const zIndex = index + 1;
    let element: PublisherElement;
    if (seed.kind === 'text') {
      element = buildText(seed, placement, id, zIndex);
    } else if (seed.kind === 'wordart') {
      element = buildWordArt(seed, placement, id, zIndex);
    } else if (!available || available.has(seed.file)) {
      element = buildImage(seed, placement, id, zIndex);
    } else {
      element = buildFallbackShape(seed, placement, id, zIndex);
    }
    return { seed, element };
  });

  // The type is settled before any box is moved: a headline is born wearing its paint, so it is
  // fitted here rather than left to the document's geometry pass. The preview draws these exact
  // numbers, and a preview that shows the rim clipped by a box the commit then grows would be lying.
  built = built.map(({ seed, element }) => {
    if (element.type !== 'text') return { seed, element };
    const face =
      seed.kind === 'wordart'
        ? { ...lockupWordArtFace(seed.style), isWordArt: true as const, wordArtStyle: seed.style }
        : { fontFamily: element.fontFamily, fontWeight: element.fontWeight, fontStyle: element.fontStyle };
    const fitted = fitTypeToLines(element, {
      maxWidth: element.width,
      maxLines: seed.kind === 'image' ? 1 : Math.max(1, seed.maxLines ?? 1),
      trackingEm: seed.kind === 'image' ? undefined : seed.trackingEm,
      face,
    });
    /* The box hugs the type it holds — it is *not* stretched to the seed's slot height.
     *
     * A rect's `h` is a design note; if the box is kept taller than its words, the empty space inside
     * it becomes invisible spacer, and every "keep 25 px clear below the word" that is measured
     * between boxes silently turns into 55 px on the page. Sizing the box to its own lines makes the
     * box and the ink the same thing, which is what the spacing promises are written against. */
    const lines = Math.max(1, layoutText(fitted).lines.length);
    const sized = { ...fitted, height: oneLineHeight(fitted.fontSize, fitted.lineHeight, lines) };
    const paint = fitTextBoxToEffects(sized);
    return { seed, element: paint ? { ...sized, ...paint } : sized };
  });

  /* 1 — the vertical rhythm, measured in ink.
   *
   * `gapAbove` is the space the design wants between this element's ink and the previous one's, so
   * the pass reads both painted boxes and translates the box by the difference. Nothing is scaled and
   * no size is recomputed: this moves a ribbon down, it does not redesign it. */
  const stacked = [...built];
  for (let index = 1; index < stacked.length; index += 1) {
    const gap = stacked[index].seed.gapAbove;
    if (gap === undefined) continue;
    // The *moved* neighbour: a chain of gaps (title → rule → note) has to accumulate, or each
    // element measures where its predecessor used to be and the last one inherits the whole drift.
    const previous = stacked[index - 1];
    const above = lockupInkBox(previous.element, previous.seed);
    const box = lockupInkBox(stacked[index].element, stacked[index].seed);
    const dy = above.y + above.height + gap * placement.scale - box.y;
    if (!dy) continue;
    stacked[index] = { ...stacked[index], element: { ...stacked[index].element, y: stacked[index].element.y + dy } };
  }
  built = stacked;

  /* 2 — the backdrop centred on the thing it is a backdrop for. */
  built = built.map((entry) => {
    if (entry.seed.kind !== 'image' || !entry.seed.centreOn) return entry;
    const { of, dy = 0 } = entry.seed.centreOn;
    const target = built.find((other) => other.seed.key === of);
    if (!target) return entry;
    const centre = lockupInkBox(target.element, target.seed);
    const box = lockupInkBox(entry.element, entry.seed);
    const dx = centre.x + centre.width / 2 - (box.x + box.width / 2);
    const shiftY = centre.y + centre.height / 2 + dy * placement.scale - (box.y + box.height / 2);
    if (!dx && !shiftY) return entry;
    return { ...entry, element: { ...entry.element, x: entry.element.x + dx, y: entry.element.y + shiftY } };
  });

  /* 3 — captions set on the artwork's own face, then re-fitted to it. */
  built = built.map((entry) => {
    if (entry.seed.kind !== 'text' || !entry.seed.onBand) return entry;
    const bandSeed = entry.seed.onBand;
    const target = built.find((other) => other.seed.key === bandSeed.of);
    if (!target || target.seed.kind !== 'image' || !target.seed.band || target.element.type !== 'image') {
      return entry;
    }
    const picture = target.element;
    const band = target.seed.band;
    const inset = bandSeed.inset ?? 0.1;
    // The face, then the face less its inset on all four sides — the same margin horizontally and
    // vertically, so "centred in the belly" is centred on the belly and not on its top edge.
    const faceW = band.w * picture.width;
    const faceH = band.h * picture.height;
    const faceX = picture.x + band.x * picture.width;
    const faceY = picture.y + band.y * picture.height;
    const innerW = faceW * (1 - inset * 2);
    const innerH = faceH * (1 - inset * 2);
    const innerX = faceX + (faceW - innerW) / 2;
    const innerY = faceY + (faceH - innerH) / 2;
    const text = entry.element as TextElement;
    // One line, and no taller than the face: a caption that cannot fit the height is set smaller
    // rather than allowed to grow out of the bottom of the ribbon — and for a curved caption "the
    // height" is the arc's, so the fit is asked about the painted block, not the flat line.
    const ceiling = (innerH * 0.94) / (text.lineHeight + 0.22);
    const retyped = fitTypeToLines(
      { ...text, x: innerX, y: innerY, width: innerW, height: innerH },
      {
        maxWidth: innerW,
        maxLines: 1,
        trackingEm: entry.seed.trackingEm,
        sizeCeiling: ceiling,
        heightLimit: innerH - 1,
        face: {
          fontFamily: text.fontFamily,
          fontWeight: text.fontWeight,
          fontStyle: text.fontStyle,
        },
      }
    );
    const laid = layoutText({ ...retyped, x: 0, y: 0, width: innerW, height: innerH, padding: 0 });
    const height = Math.min(
      innerH,
      Math.max(oneLineHeight(retyped.fontSize, retyped.lineHeight), laid.contentHeight)
    );
    const placed: TextElement = {
      ...retyped,
      x: Math.round(innerX),
      y: Math.round(innerY + (innerH - height) / 2),
      width: Math.round(innerW),
      height: Math.round(height),
      padding: 0,
      effectInset: undefined,
      effectRoom: undefined,
    };
    const paint = fitTextBoxToEffects(placed);
    return { seed: entry.seed, element: paint ? { ...placed, ...paint } : placed };
  });

  const elements: PublisherElement[] = built.map(({ element }) => ({ ...element, groupId }));

  /*
   * Centred on the page, measured from the artwork rather than from the reference box.
   *
   * A lockup's seeds can reach past the reference box — a ribbon's box is taller than its visible
   * band, a title's rim grows its frame, a sunburst's square is a third transparent margin — so
   * centring the *box* would leave the block a few pixels off the page's axis. Centring the ink is
   * what "centre the lockup" means, and doing it by translating the finished elements keeps every
   * relative distance inside the block intact.
   */
  const inked = built.map(({ seed, element }) => lockupInkBox(element, seed));
  const bounds = {
    x: Math.min(...inked.map((box) => box.x)),
    y: Math.min(...inked.map((box) => box.y)),
    width: Math.max(1, Math.max(...inked.map((box) => box.x + box.width)) - Math.min(...inked.map((box) => box.x))),
    height: Math.max(1, Math.max(...inked.map((box) => box.y + box.height)) - Math.min(...inked.map((box) => box.y))),
  };
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
  const dx = Math.round(
    clamp(page.width / 2 - (bounds.x + bounds.width / 2), -bounds.x, page.width - (bounds.x + bounds.width))
  );
  const dy = Math.round(
    clamp(page.height / 2 - (bounds.y + bounds.height / 2), -bounds.y, page.height - (bounds.y + bounds.height))
  );
  const centred =
    dx === 0 && dy === 0
      ? elements
      : elements.map((element) => ({ ...element, x: element.x + dx, y: element.y + dy }));

  return {
    elements: centred,
    group: { id: groupId, name: lockup.name, color: lockup.groupColor },
    placement,
  };
}

/** The box a set of elements covers — the preview's aspect, and what a caller would clamp. */
export function titleLockupBounds(elements: readonly PublisherElement[]): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (elements.length === 0) return { x: 0, y: 0, width: 1, height: 1 };
  const left = Math.min(...elements.map((el) => el.x));
  const top = Math.min(...elements.map((el) => el.y));
  const right = Math.max(...elements.map((el) => el.x + el.width));
  const bottom = Math.max(...elements.map((el) => el.y + el.height));
  return { x: left, y: top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
}

/**
 * One lockup, scaled for a preview tile.
 *
 * The tile's width is the only input: every coordinate, size and type size is multiplied by the same
 * `k`, so the card is the design at another size rather than a second design. Text is *not* re-laid
 * out with a smaller type size and a wider box — it is the same box, smaller — which is why the card
 * can be trusted to look like what gets inserted.
 */
export function scaleLockupElements(
  elements: readonly PublisherElement[],
  k: number,
  offset: { x: number; y: number } = { x: 0, y: 0 }
): PublisherElement[] {
  if (!Number.isFinite(k) || k <= 0) return [];
  return elements.map((element) => {
    const box = {
      ...element,
      // Scaled *about* the origin, so a tile can put the top-left corner of the artwork at (0, 0)
      // without knowing where the lockup happened to be centred.
      x: Math.round((element.x - offset.x) * k * 100) / 100,
      y: Math.round((element.y - offset.y) * k * 100) / 100,
      width: Math.max(1, element.width * k),
      height: Math.max(1, element.height * k),
    };
    if (element.type !== 'text') return box;
    // The paint is written in em against the type size (`WordArt` rims, shadows, extrusion), so
    // scaling the type and the frame by the same `k` scales the whole look — the reason the card is
    // a photograph of the insert rather than an impression of it.
    const text = element as TextElement;
    return {
      ...box,
      fontSize: Math.max(1, text.fontSize * k),
      ...(text.padding ? { padding: text.padding * k } : {}),
      ...(text.effectInset ? { effectInset: text.effectInset * k } : {}),
      ...(text.effectRoom ? { effectRoom: text.effectRoom * k } : {}),
      ...(text.letterSpacing ? { letterSpacing: text.letterSpacing * k } : {}),
    } as PublisherElement;
  });
}

/** Convenience for callers holding a `Page`: build one lockup for it. */
export function titleLockupForPage(
  lockup: TitleLockup,
  page: Page,
  options: BuildTitleLockupOptions = {}
): BuiltTitleLockup {
  return buildTitleLockupElements(lockup, page, options);
}
