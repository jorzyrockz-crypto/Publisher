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
  lockupWordArtFace,
  type TitleLockup,
  type TitleLockupSeed,
} from '../constants/titleLockups';
import { fitTextBoxToEffects } from './textEffectsFit';
import { buildFontString, measureTextWidth } from './textLayout';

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
function oneLineHeight(fontSize: number, lineHeight: number): number {
  return Math.ceil(fontSize * lineHeight + fontSize * 0.22);
}

function buildText(seed: Extract<TitleLockupSeed, { kind: 'text' }>, placement: LockupPlacement, id: string, zIndex: number): TextElement {
  const rect = rectAt(seed, placement);
  const lineHeight = seed.lineHeight ?? 1.2;
  const fontSize = fittedFontSize(
    {
      fontFamily: seed.fontFamily,
      fontWeight: seed.fontWeight,
      fontStyle: seed.italic ? 'italic' : 'normal',
    },
    seed.uppercase ? seed.text.toUpperCase() : seed.text,
    Math.round(seed.size * placement.scale * LOCKUP_REF_WIDTH * 10) / 10,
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
    height: Math.max(rect.height, oneLineHeight(fontSize, lineHeight)),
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
    visible: true,
  };
  return base;
}

function buildWordArt(seed: Extract<TitleLockupSeed, { kind: 'wordart' }>, placement: LockupPlacement, id: string, zIndex: number): TextElement {
  const rect = rectAt(seed, placement);
  const face = lockupWordArtFace(seed.style);
  const fontSize = fittedFontSize(
    { ...face, isWordArt: true, wordArtStyle: seed.style },
    seed.text,
    Math.round(seed.size * placement.scale * LOCKUP_REF_WIDTH * 10) / 10,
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
    height: Math.max(rect.height, Math.ceil(fontSize * 1.35)),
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

  const elements: PublisherElement[] = [];
  lockup.seeds.forEach((seed, index) => {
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

    // A WordArt headline is born wearing its paint, so it is fitted here rather than left to the
    // document's geometry pass: the preview draws these exact numbers, and a preview that shows the
    // rim clipped by a box the commit then grows would be lying about the insert.
    if (element.type === 'text') {
      const fit = fitTextBoxToEffects(element);
      if (fit) element = { ...element, ...fit };
    }

    elements.push({ ...element, groupId });
  });

  /*
   * Centred on the page, measured from the artwork rather than from the reference box.
   *
   * A lockup's seeds can reach past the reference box — a ribbon's box is taller than its visible
   * band, a title's rim grows its frame — so centring the *box* would leave the block a few pixels
   * off the page's axis. Centring the artwork is what "centre the lockup" means, and doing it by
   * translating the finished elements keeps every relative distance inside the block intact.
   */
  const bounds = titleLockupBounds(elements);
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
