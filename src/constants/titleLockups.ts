import type { ShapeType, TextElement, WordArtStyle } from '../types/publisher';
import { wordArtDefaultFont, wordArtPaint } from '../utils/wordArt';

/**
 * Title Lockups — a whole heritage title, inserted as one grouped, editable block.
 *
 * The Text drawer already offers a WordArt *style*: one line of letters. What a teacher making a
 * Buwan ng Wika tarpapel actually needs is the whole title — a wide-tracked kicker, the big word, the
 * okir divider under it, the quotation or the school name at the foot — placed, aligned, sized to the
 * page, and grouped so it moves as one. Doing that by hand is six inserts and twenty nudges; doing it
 * from here is one click.
 *
 * ## Coordinates
 *
 * Every element is described **inside a reference box**, 1000 × 460 units (`LOCKUP_REF_WIDTH`,
 * `LOCKUP_REF_HEIGHT`), as fractions of that box: `x`, `y`, `w`, `h` are 0–1, and `size` is the type
 * size as a fraction of the box's *width*. Nothing here is a page pixel, so the same lockup scales
 * exactly onto an A4 tarpapel, a letter certificate or a 16:9 program cover — `buildTitleLockupElements`
 * multiplies the whole description by one number and centres the result on the page.
 *
 * ## Existing element types only
 *
 * A lockup is `text`, `wordart` (a text element with a WordArt style) and `image` seeds compiled into
 * ordinary `PublisherElement`s. There is no `PublisherElement` type for a lockup, deliberately: a
 * lockup is a *way of inserting* layers, not a new kind of layer. Grouping is the studio's own
 * `groupId`, so Ungroup, the Layers folder, drag and the group resize handle all already work.
 *
 * ## Assets
 *
 * The artwork is the shipped `buwan-ng-wika-v2` pack. Each image seed carries a **vector fallback**
 * built from the same rect, so if a pack file is ever missing the lockup still inserts a clean shape
 * divider or ribbon in the group rather than a broken picture. Every referenced file is present today
 * (`scripts/check-title-lockups.mjs` stats them), so the fallbacks are insurance, not a workaround.
 */

/** The reference box every lockup is drawn inside. Fractions, not pixels. */
export const LOCKUP_REF_WIDTH = 1000;
export const LOCKUP_REF_HEIGHT = 460;

/** Where the pack's artwork lives. Relative, like every other template's asset path. */
export const BUWAN_NG_WIKA_ASSET_BASE = './asset-packs/buwan-ng-wika-v2/full/';

/** The tile a lockup is previewed on, matching the backdrop it was drawn for. */
export type TitleLockupSurface = 'cream' | 'warm-cream' | 'ivory' | 'maroon';

export interface LockupRect {
  /** Left edge, as a fraction of the reference box's width. */
  x: number;
  /** Top edge, as a fraction of the reference box's height. */
  y: number;
  /** Width, as a fraction of the reference box's width. */
  w: number;
  /**
   * Height, as a fraction of the reference box's height.
   *
   * For a picture this is the frame's height when the vector fallback has to stand in; its real
   * height comes from its own aspect. For **text** it is advisory: the box is sized to the type it
   * holds, because a box kept taller than its words turns the space inside it into invisible spacer
   * and every gap measured between boxes stops matching the gap the eye sees.
   */
  h: number;
}

/**
 * The opaque, flat face inside a picture, as fractions of its frame.
 *
 * A ribbon's box is mostly transparent margin and its ends curl; a caption typed into the box
 * without knowing the face lands on a fold and reads as a printing fault. Naming the face here lets
 * the builder place and size a caption *against the artwork* instead of against the box.
 */
export interface LockupBand {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The transparent margin around a picture, as fractions of its frame. */
export interface LockupArtInset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface LockupSeedBase {
  /** Stable key inside the lockup — the element id's tail and the layer's name. */
  key: string;
  /** What the layer is called in the Layers panel. */
  name: string;
  rect: LockupRect;
  /**
   * Clean air above this element, in reference units, measured from the **visible** bottom of the
   * seed before it.
   *
   * Boxes are not what the eye reads. A divider's frame carries a third of its height as transparent
   * padding and a WordArt box carries its rim, so two boxes 8 units apart can have 40 units of white
   * between the ink or be touching. Declaring the gap in visible ink is the only way a spacing
   * instruction ("about 25 px below the word") survives a change of page size.
   */
  gapAbove?: number;
}

/** A plain text seed: kickers, quotations, the school name. */
export interface LockupTextSeed extends LockupSeedBase {
  kind: 'text';
  text: string;
  fontFamily: string;
  fontWeight: TextElement['fontWeight'];
  italic?: boolean;
  /** Type size as a fraction of the reference width. */
  size: number;
  color: string;
  /** Tracking in em — the wide kicker is half of what makes the block look official. */
  trackingEm?: number;
  uppercase?: boolean;
  lineHeight?: number;
  /**
   * How many lines the box is designed to hold. The size is only ever reduced until the copy fits
   * in this many lines, and the box is given room for all of them — so a two-line editorial title
   * has a two-line box, and a one-line ribbon caption cannot be squeezed into a wrapped pair.
   */
  maxLines?: number;
  /**
   * Set the box inside a picture's face instead of at `rect`.
   *
   * `of` names the image seed; `inset` is the fraction of the face kept clear on every side. The
   * type size is capped so one line fits the face's height, which is what stops a caption growing
   * out of the bottom of a ribbon when the page changes size.
   */
  onBand?: { of: string; inset?: number };
  /**
   * Curve strength, on the Curve control's scale (`textCurve`): positive arches up, ±100 closes the
   * line into a ring, `undefined` leaves it flat.
   *
   * This is the same field the Curve slider in the Text effects panel writes, so a caption that
   * traces its ribbon is a normal editable text block bent by the normal tool — not a special case.
   * A curved caption is fitted to its band *including the arc*: the painted height is
   * `drop + cap height`, and a caption fitted only to the flat line would be clipped by its curve.
   */
  curve?: number;
}

/** A WordArt seed: the big title. Its face and rim come from the style. */
export interface LockupWordArtSeed extends LockupSeedBase {
  kind: 'wordart';
  text: string;
  style: WordArtStyle;
  size: number;
  trackingEm?: number;
  /** A default arc, on the Curve control's scale (÷100). */
  arc?: number;
  /** Lines the headline is designed to hold — see `LockupTextSeed.maxLines`. */
  maxLines?: number;
}

/**
 * A picture seed. `w` and `y` place it; the **height is derived from the artwork's own aspect**, so a
 * ribbon is never squashed and a divider never stretched — resizing it after insertion is the
 * person's decision, not a side effect of the insert.
 */
export interface LockupImageSeed extends LockupSeedBase {
  kind: 'image';
  /** File name inside `public/asset-packs/buwan-ng-wika-v2/full/`. */
  file: string;
  /** Natural pixel size of the artwork, as the pack's manifest declares it. */
  natural: { width: number; height: number };
  opacity?: number;
  /** The artwork's own flat face, so a caption can be set inside it. */
  band?: LockupBand;
  /** Centre this picture's visible box on another seed's — "the burst goes behind the word". */
  centreOn?: { of: string; dy?: number };
  /** Drawn as a vector if the pack file is absent — same rect, same colour. */
  fallback: { shapeType: ShapeType; fillColor: string; strokeColor?: string; strokeWidth?: number; cornerRadius?: number };
}

export type TitleLockupSeed = LockupTextSeed | LockupWordArtSeed | LockupImageSeed;

export interface TitleLockup {
  id: string;
  /** The card's title in the picker, and the layer folder's name. */
  name: string;
  /** One line on the card: when to reach for this one. */
  hint: string;
  category: 'buwan-ng-wika';
  surface: TitleLockupSurface;
  /** Named in the folder colour — gold for the celebration set. */
  groupColor: string;
  seeds: TitleLockupSeed[];
}

export const TITLE_LOCKUP_CATEGORY_LABELS: Record<'all' | TitleLockup['category'], string> = {
  all: 'All',
  'buwan-ng-wika': 'Buwan ng Wika',
};

/** The warm dark ink the cream lockups are set in. */
const UMBER = '#44200c';
const MAROON = '#7f1d1d';
const CREAM = '#fef3c7';

/**
 * Where each picture's ink actually starts, as fractions of its frame.
 *
 * Measured once from the shipped WebPs (the alpha bounding box at 8-bit alpha > 12) and written down
 * here because the builder needs the numbers synchronously, on a machine that may not have decoded
 * the image yet. Only the files the lockups use are listed; anything absent is treated as bleeding to
 * its frame, which is the safe assumption for a picture nobody has measured.
 *
 * These are the difference between "the tassel is 25 px under WIKA" and "the tassel is inside WIKA":
 * the woven divider carries 37 % of its frame as transparent padding above the thread.
 */
export const LOCKUP_ART_INSET: Record<string, LockupArtInset> = {
  'bw-design-divider-okir-gold.webp': { top: 0.0844, right: 0.0258, bottom: 0.0875, left: 0.0275 },
  'bw-design-divider-woven-tassel.webp': { top: 0.3688, right: 0.0375, bottom: 0.3719, left: 0.0483 },
  'bw-design-sun-rays-minimal.webp': { top: 0.1113, right: 0.1055, bottom: 0.1064, left: 0.1055 },
  'bw-design-ribbon-blank-crimson.webp': { top: 0.1381, right: 0.0292, bottom: 0.1095, left: 0.0292 },
  'bw-ribbon-blank-gold-arch.webp': { top: 0.0381, right: 0.0158, bottom: 0.0381, left: 0.0158 },
  'bw-ribbon-blank-royal-blue-scroll.webp': { top: 0.0405, right: 0.0408, bottom: 0.0405, left: 0.0408 },
};

/** The inset for a picture, or a frame-filling one when the file has not been measured. */
export function lockupArtInset(file: string | undefined): LockupArtInset {
  const found = file ? LOCKUP_ART_INSET[file] : undefined;
  return found ?? { top: 0, right: 0, bottom: 0, left: 0 };
}

/* ------------------------------------------------------------------ *
 * The six lockups
 * ------------------------------------------------------------------ */

export const TITLE_LOCKUPS: TitleLockup[] = [
  {
    id: 'lockup-bw-classic-heritage',
    name: 'Classic Heritage',
    hint: 'Pambansang kicker, maroon-and-gold title, okir divider — the official look.',
    category: 'buwan-ng-wika',
    surface: 'cream',
    groupColor: '#f79009',
    seeds: [
      {
        kind: 'text',
        key: 'kicker',
        name: 'Kicker · PAMBANSANG',
        rect: { x: 0.1, y: 0.045, w: 0.8, h: 0.075 },
        text: 'PAMBANSANG',
        fontFamily: 'DM Sans',
        fontWeight: 'bold',
        size: 0.026,
        color: MAROON,
        trackingEm: 0.3,
        uppercase: true,
        lineHeight: 1.2,
      },
      {
        kind: 'wordart',
        key: 'title',
        name: 'WordArt · BUWAN NG WIKA',
        // Tall enough for the maroon rim and its shadow to sit inside the frame rather than on its edge.
        rect: { x: 0.04, y: 0.115, w: 0.92, h: 0.375 },
        text: 'BUWAN NG WIKA',
        style: 'wika-maroon-gold',
        size: 0.148,
        maxLines: 1,
      },
      {
        kind: 'image',
        key: 'divider',
        name: 'Okir divider',
        rect: { x: 0.19, y: 0.6, w: 0.62, h: 0.359 },
        gapAbove: 40,
        file: 'bw-design-divider-okir-gold.webp',
        natural: { width: 1200, height: 320 },
        fallback: { shapeType: 'rectangle', fillColor: '#d97706', cornerRadius: 4 },
      },
      {
        kind: 'text',
        key: 'quote',
        name: 'Quote',
        rect: { x: 0.12, y: 0.885, w: 0.76, h: 0.085 },
        gapAbove: 26,
        text: '“Ang wika ay yaman ng bayan.”',
        fontFamily: 'Lora',
        fontWeight: 'normal',
        size: 0.026,
        color: '#7c2d12',
        lineHeight: 1.25,
      },
    ],
  },
  {
    id: 'lockup-bw-fiesta-ribbon',
    name: 'Fiesta Ribbon',
    hint: 'Sun-ray backdrop, bamboo-ochre title and a crimson ribbon for the date.',
    category: 'buwan-ng-wika',
    surface: 'warm-cream',
    groupColor: '#f04438',
    seeds: [
      {
        kind: 'image',
        key: 'rays',
        name: 'Sun rays (soft backdrop)',
        // Square artwork: the height follows the width, so the rays stay circular. A third larger and
        // centred on the headline's own centre, so the burst reads *behind* the word rather than
        // behind the ribbon — and faint pigment, so it stays paper rather than a poster.
        rect: { x: 0.2, y: 0.02, w: 0.6, h: 1 },
        centreOn: { of: 'title', dy: -6 },
        file: 'bw-design-sun-rays-minimal.webp',
        natural: { width: 1024, height: 1024 },
        opacity: 0.13,
        fallback: { shapeType: 'badge-burst', fillColor: '#fcd116' },
      },
      {
        kind: 'wordart',
        key: 'title',
        name: 'WordArt · WIKA AT KULTURA',
        rect: { x: 0.06, y: 0.055, w: 0.88, h: 0.275 },
        text: 'WIKA AT KULTURA',
        style: 'wika-bamboo-ochre',
        size: 0.1,
        maxLines: 1,
      },
      {
        kind: 'image',
        key: 'ribbon',
        name: 'Crimson ribbon',
        rect: { x: 0.2, y: 0.375, w: 0.6, h: 0.457 },
        gapAbove: 18,
        file: 'bw-design-ribbon-blank-crimson.webp',
        natural: { width: 1200, height: 420 },
        // The banner's dark belly: measured across the frame, the fully-covered crimson runs 0.22–0.50.
        // The band is that whole plateau rather than a flat strip, because the caption on it is arched
        // and needs the height the arc takes away.
        band: { x: 0.14, y: 0.22, w: 0.72, h: 0.28 },
        fallback: { shapeType: 'banner', fillColor: '#991b1b', strokeColor: '#7f1d1d', strokeWidth: 1 },
      },
      {
        kind: 'text',
        key: 'date',
        name: 'Date line',
        // Set on the ribbon's own band, so it can never spill onto a fold or below the hem.
        rect: { x: 0.26, y: 0.515, w: 0.48, h: 0.07 },
        onBand: { of: 'ribbon', inset: 0.05 },
        maxLines: 1,
        // Arch Up, ~10: the banner's own face sags 14–18 px across this caption's width, and a bend
        // of 10 puts ~15 px of drop under it — the type follows the ribbon instead of cutting across it.
        curve: 10,
        text: 'BUWAN NG WIKA • AGOSTO 2026',
        fontFamily: 'Fredoka',
        fontWeight: '600',
        size: 0.021,
        color: CREAM,
        trackingEm: 0.16,
        uppercase: true,
        lineHeight: 1.2,
      },
    ],
  },
  {
    id: 'lockup-bw-tricolor-patriotic',
    name: 'Tricolor Patriotic',
    hint: 'Two stacked lines in Inabel teal and the flag’s tricolour, over a blue scroll.',
    category: 'buwan-ng-wika',
    surface: 'ivory',
    groupColor: '#2f80ed',
    seeds: [
      {
        kind: 'wordart',
        key: 'eyebrow',
        name: 'WordArt · BUWAN NG',
        rect: { x: 0.15, y: 0.04, w: 0.7, h: 0.175 },
        text: 'BUWAN NG',
        style: 'wika-inabel-teal',
        size: 0.072,
      },
      {
        kind: 'wordart',
        key: 'title',
        name: 'WordArt · WIKANG PAMBANSA',
        // One line, measured: "WIKANG PAMBANSA" is the widest word in the set and used to break into
        // two just as the ribbon arrived, which is what put the second line through the blue scroll.
        rect: { x: 0.05, y: 0.225, w: 0.9, h: 0.26 },
        text: 'WIKANG PAMBANSA',
        style: 'wika-tricolor-fiesta',
        size: 0.108,
        maxLines: 1,
      },
      {
        kind: 'image',
        key: 'scroll',
        name: 'Royal blue scroll',
        rect: { x: 0.18, y: 0.575, w: 0.64, h: 0.487 },
        // Clean air under PAMBANSA, measured from the ink of both: ~25 px on A4.
        gapAbove: 44,
        file: 'bw-ribbon-blank-royal-blue-scroll.webp',
        natural: { width: 1200, height: 420 },
        // The blue face between the two curls — measured, it is fully blue from 0.21 to 0.78 with the
        // band rows opaque throughout, so the old 0.46 width was capping the caption below its design
        // size. This is still well inside the face, clear of both drawn flourishes.
        band: { x: 0.25, y: 0.3, w: 0.5, h: 0.4 },
        fallback: { shapeType: 'banner', fillColor: '#1d4ed8', strokeColor: '#1e3a8a', strokeWidth: 1 },
      },
      {
        kind: 'text',
        key: 'school',
        name: 'School & year line',
        rect: { x: 0.3, y: 0.76, w: 0.4, h: 0.06 },
        // Shortened so it stays one line inside the scroll's face at any page size.
        onBand: { of: 'scroll', inset: 0.05 },
        maxLines: 1,
        // The blue face is flat to within 2 px across this caption's width, so the curve here is a
        // breath (Amount ~4) — enough to sit with the scroll, never enough to leave its centre face.
        curve: 4,
        text: 'Pambansang Paaralan • 2026',
        fontFamily: 'DM Sans',
        fontWeight: '600',
        size: 0.014,
        color: CREAM,
        trackingEm: 0.06,
        uppercase: true,
        lineHeight: 1.2,
      },
    ],
  },
  {
    id: 'lockup-bw-sulok-ng-wika',
    name: 'Sulok ng Wika',
    hint: 'A big single word over a woven-tassel divider, with the activity tagline under it.',
    category: 'buwan-ng-wika',
    surface: 'warm-cream',
    groupColor: '#0e9384',
    seeds: [
      {
        kind: 'wordart',
        key: 'eyebrow',
        name: 'WordArt · SULOK NG',
        rect: { x: 0.15, y: 0.045, w: 0.7, h: 0.185 },
        text: 'SULOK NG',
        style: 'wika-inabel-teal',
        size: 0.078,
      },
      {
        kind: 'wordart',
        key: 'title',
        name: 'WordArt · WIKA',
        // A touch smaller than it was: at 0.2 the ochre contour and its shadow reached the tassel.
        rect: { x: 0.2, y: 0.215, w: 0.6, h: 0.33 },
        text: 'WIKA',
        style: 'wika-bamboo-ochre',
        size: 0.178,
        maxLines: 1,
      },
      {
        kind: 'image',
        key: 'divider',
        name: 'Woven tassel divider',
        rect: { x: 0.19, y: 0.66, w: 0.62, h: 0.359 },
        // ~26 px of air under WIKA's outer contour — and the tassel's frame is a third transparent
        // padding, so this is measured from the thread, not from the box.
        gapAbove: 46,
        file: 'bw-design-divider-woven-tassel.webp',
        natural: { width: 1200, height: 320 },
        fallback: { shapeType: 'rectangle', fillColor: '#b45309', cornerRadius: 6 },
      },
      {
        kind: 'text',
        key: 'tagline',
        name: 'Tagline',
        rect: { x: 0.1, y: 0.9, w: 0.8, h: 0.085 },
        gapAbove: 34,
        text: 'Magbasa • Matuto • Ipagmalaki!',
        fontFamily: 'Fredoka',
        fontWeight: '600',
        size: 0.028,
        color: '#9a3412',
        trackingEm: 0.06,
        lineHeight: 1.2,
      },
    ],
  },
  {
    id: 'lockup-bw-ceremonial-gold',
    name: 'Ceremonial Gold',
    hint: 'Kalayaan gold and a gold arch — made for a maroon ground: set the page or a backdrop to maroon first.',
    category: 'buwan-ng-wika',
    surface: 'maroon',
    groupColor: '#f79009',
    seeds: [
      {
        kind: 'text',
        key: 'kicker',
        name: 'Kicker · TAUNANG PAGDIRIWANG',
        rect: { x: 0.1, y: 0.05, w: 0.8, h: 0.07 },
        text: 'TAUNANG PAGDIRIWANG • 2026',
        fontFamily: 'Lora',
        fontWeight: 'bold',
        size: 0.023,
        color: '#fcd34d',
        trackingEm: 0.26,
        uppercase: true,
        lineHeight: 1.2,
      },
      {
        kind: 'wordart',
        key: 'title',
        name: 'WordArt · BUWAN NG WIKA',
        rect: { x: 0.05, y: 0.12, w: 0.9, h: 0.33 },
        text: 'BUWAN NG WIKA',
        style: 'wika-kalayaan-gold',
        size: 0.142,
        maxLines: 1,
      },
      {
        kind: 'image',
        key: 'ribbon',
        name: 'Gold arch ribbon',
        rect: { x: 0.09, y: 0.5, w: 0.82, h: 0.533 },
        gapAbove: 34,
        file: 'bw-ribbon-blank-gold-arch.webp',
        natural: { width: 1200, height: 420 },
        // The raised centre belly of the arch: the only part of the ribbon that is a flat, light face.
        // Tall enough for the arched caption it carries — the arch's top edge itself only sags 14 px,
        // but the belly's centre line follows the whole swell.
        band: { x: 0.29, y: 0.09, w: 0.42, h: 0.29 },
        fallback: { shapeType: 'banner', fillColor: '#fbbf24', strokeColor: '#b45309', strokeWidth: 1 },
      },
      {
        kind: 'text',
        key: 'school',
        name: 'School name',
        // Dark ink on the gold band: a cream name on light gold is the one combination that
        // disappears at print size. Set inside the arch's belly, not on its shaded underside.
        rect: { x: 0.36, y: 0.585, w: 0.3, h: 0.05 },
        onBand: { of: 'ribbon', inset: 0.05 },
        maxLines: 1,
        // Arch Up, ~15: enough to track the raised centre of the arch, not enough to reach the folds.
        curve: 10,
        text: '[Pangalan ng Paaralan]',
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        size: 0.03,
        color: '#3f1518',
        trackingEm: 0.02,
        lineHeight: 1.2,
      },
    ],
  },
  {
    id: 'lockup-bw-editorial-clean',
    name: 'Editorial Clean',
    hint: 'Quiet serif title for a narrative report — a dateline, the full name, an okir rule.',
    category: 'buwan-ng-wika',
    surface: 'ivory',
    groupColor: '#667085',
    seeds: [
      {
        kind: 'text',
        key: 'kicker',
        name: 'Dateline kicker',
        rect: { x: 0.07, y: 0.145, w: 0.86, h: 0.07 },
        text: 'AGOSTO 2026 • OPISYAL NA PALATUNTUNAN',
        fontFamily: 'DM Sans',
        fontWeight: 'bold',
        size: 0.022,
        color: '#78716c',
        trackingEm: 0.3,
        uppercase: true,
        lineHeight: 1.2,
      },
      {
        kind: 'text',
        key: 'title',
        name: 'Title · Buwan ng Wikang Pambansa',
        // An editorial title is *meant* to break: two lines, in a box that holds two lines, so the
        // descender of "Wikang" and the whole of "Pambansa" are inside the frame.
        rect: { x: 0.06, y: 0.245, w: 0.88, h: 0.28 },
        text: 'Buwan ng Wikang Pambansa',
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        size: 0.078,
        maxLines: 2,
        color: '#1c1917',
        lineHeight: 1.1,
      },
      {
        kind: 'image',
        key: 'divider',
        name: 'Okir divider',
        rect: { x: 0.26, y: 0.6, w: 0.48, h: 0.278 },
        gapAbove: 40,
        file: 'bw-design-divider-okir-gold.webp',
        natural: { width: 1200, height: 320 },
        fallback: { shapeType: 'rectangle', fillColor: '#d97706', cornerRadius: 4 },
      },
      {
        kind: 'text',
        key: 'note',
        name: 'Sub-note',
        rect: { x: 0.18, y: 0.87, w: 0.64, h: 0.08 },
        gapAbove: 30,
        text: 'Inihanda ng Kagawaran ng Filipino',
        fontFamily: 'Lora',
        fontWeight: 'normal',
        size: 0.022,
        color: UMBER,
        lineHeight: 1.25,
      },
    ],
  },
];

/** The tab's filter chips, in order. */
export const TITLE_LOCKUP_FILTERS: { id: 'all' | TitleLockup['category']; label: string }[] = [
  { id: 'all', label: TITLE_LOCKUP_CATEGORY_LABELS.all },
  { id: 'buwan-ng-wika', label: TITLE_LOCKUP_CATEGORY_LABELS['buwan-ng-wika'] },
];

/** The surface a card is drawn on, and the ink that reads on it. */
export const TITLE_LOCKUP_SURFACE_STYLE: Record<
  TitleLockupSurface,
  { background: string; border: string; label: string }
> = {
  cream: { background: '#fbf5e6', border: '#ecdfc4', label: '#6b4a2a' },
  'warm-cream': { background: '#fdf0dc', border: '#f0dcc0', label: '#7c4a1d' },
  ivory: { background: '#faf7f0', border: '#e7e2d6', label: '#5c5347' },
  maroon: { background: '#3f1518', border: '#5b2226', label: '#f7d9a8' },
};

/** Every pack file the lockups reference, with its natural size — the check gate stats these. */
export const TITLE_LOCKUP_ASSETS: { file: string; natural: { width: number; height: number } }[] = (() => {
  const seen = new Map<string, { width: number; height: number }>();
  for (const lockup of TITLE_LOCKUPS) {
    for (const seed of lockup.seeds) {
      if (seed.kind === 'image') seen.set(seed.file, seed.natural);
    }
  }
  return [...seen.entries()].map(([file, natural]) => ({ file, natural }));
})();

/**
 * The face and weight a WordArt seed puts on its element.
 *
 * The paint spec owns the typeface (`WordArtPaint.fontFamily`); an inserted element has to *carry* it,
 * or the box would be laid out in the previous font and repainted in the style's — the mismatch that
 * makes a WordArt headline wrap one line wider than its own frame.
 */
export function lockupWordArtFace(style: WordArtStyle): {
  fontFamily: string;
  fontWeight: TextElement['fontWeight'];
  fontStyle: TextElement['fontStyle'];
} {
  const paint = wordArtPaint(style);
  const family = wordArtDefaultFont(style) ?? 'Playfair Display';
  const weight = paint?.weight === '800' ? '800' : paint?.weight === '700' ? 'bold' : '900';
  return { fontFamily: family, fontWeight: weight, fontStyle: paint?.italic ? 'italic' : 'normal' };
}
