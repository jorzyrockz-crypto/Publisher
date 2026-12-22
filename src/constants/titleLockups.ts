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
  /** Height, as a fraction of the reference box's height. */
  h: number;
}

interface LockupSeedBase {
  /** Stable key inside the lockup — the element id's tail and the layer's name. */
  key: string;
  /** What the layer is called in the Layers panel. */
  name: string;
  rect: LockupRect;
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
        rect: { x: 0.04, y: 0.115, w: 0.92, h: 0.34 },
        text: 'BUWAN NG WIKA',
        style: 'wika-maroon-gold',
        size: 0.148,
      },
      {
        kind: 'image',
        key: 'divider',
        name: 'Okir divider',
        rect: { x: 0.19, y: 0.585, w: 0.62, h: 0.359 },
        file: 'bw-design-divider-okir-gold.webp',
        natural: { width: 1200, height: 320 },
        fallback: { shapeType: 'rectangle', fillColor: '#d97706', cornerRadius: 4 },
      },
      {
        kind: 'text',
        key: 'quote',
        name: 'Quote',
        rect: { x: 0.12, y: 0.875, w: 0.76, h: 0.085 },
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
        // Square artwork: the height follows the width, so the rays stay circular.
        rect: { x: 0.27, y: 0.02, w: 0.46, h: 1 },
        file: 'bw-design-sun-rays-minimal.webp',
        natural: { width: 1024, height: 1024 },
        opacity: 0.07,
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
      },
      {
        kind: 'image',
        key: 'ribbon',
        name: 'Crimson ribbon',
        rect: { x: 0.2, y: 0.375, w: 0.6, h: 0.457 },
        file: 'bw-design-ribbon-blank-crimson.webp',
        natural: { width: 1200, height: 420 },
        fallback: { shapeType: 'banner', fillColor: '#991b1b', strokeColor: '#7f1d1d', strokeWidth: 1 },
      },
      {
        kind: 'text',
        key: 'date',
        name: 'Date line',
        // Sits on the ribbon's own band, which is the middle ~45% of the artwork.
        rect: { x: 0.26, y: 0.515, w: 0.48, h: 0.07 },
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
        rect: { x: 0.05, y: 0.225, w: 0.9, h: 0.26 },
        text: 'WIKANG PAMBANSA',
        style: 'wika-tricolor-fiesta',
        size: 0.108,
      },
      {
        kind: 'image',
        key: 'scroll',
        name: 'Royal blue scroll',
        rect: { x: 0.18, y: 0.525, w: 0.64, h: 0.487 },
        file: 'bw-ribbon-blank-royal-blue-scroll.webp',
        natural: { width: 1200, height: 420 },
        fallback: { shapeType: 'banner', fillColor: '#1d4ed8', strokeColor: '#1e3a8a', strokeWidth: 1 },
      },
      {
        kind: 'text',
        key: 'school',
        name: 'School & year line',
        rect: { x: 0.27, y: 0.75, w: 0.46, h: 0.06 },
        text: 'Pambansang Mataas na Paaralan • 2026',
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
        rect: { x: 0.2, y: 0.215, w: 0.6, h: 0.33 },
        text: 'WIKA',
        style: 'wika-bamboo-ochre',
        size: 0.2,
      },
      {
        kind: 'image',
        key: 'divider',
        name: 'Woven tassel divider',
        rect: { x: 0.19, y: 0.59, w: 0.62, h: 0.359 },
        file: 'bw-design-divider-woven-tassel.webp',
        natural: { width: 1200, height: 320 },
        fallback: { shapeType: 'rectangle', fillColor: '#b45309', cornerRadius: 6 },
      },
      {
        kind: 'text',
        key: 'tagline',
        name: 'Tagline',
        rect: { x: 0.1, y: 0.85, w: 0.8, h: 0.085 },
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
      },
      {
        kind: 'image',
        key: 'ribbon',
        name: 'Gold arch ribbon',
        rect: { x: 0.15, y: 0.485, w: 0.7, h: 0.533 },
        file: 'bw-ribbon-blank-gold-arch.webp',
        natural: { width: 1200, height: 420 },
        fallback: { shapeType: 'banner', fillColor: '#fbbf24', strokeColor: '#b45309', strokeWidth: 1 },
      },
      {
        kind: 'text',
        key: 'school',
        name: 'School name',
        // Dark ink on the gold band: a cream name on light gold is the one combination that
        // disappears at print size.
        rect: { x: 0.2, y: 0.632, w: 0.6, h: 0.085 },
        text: 'Pambansang Mataas na Paaralan',
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        size: 0.028,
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
        rect: { x: 0.06, y: 0.245, w: 0.88, h: 0.185 },
        text: 'Buwan ng Wikang Pambansa',
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        size: 0.078,
        color: '#1c1917',
        lineHeight: 1.1,
      },
      {
        kind: 'image',
        key: 'divider',
        name: 'Okir divider',
        rect: { x: 0.26, y: 0.505, w: 0.48, h: 0.278 },
        file: 'bw-design-divider-okir-gold.webp',
        natural: { width: 1200, height: 320 },
        fallback: { shapeType: 'rectangle', fillColor: '#d97706', cornerRadius: 4 },
      },
      {
        kind: 'text',
        key: 'note',
        name: 'Sub-note',
        rect: { x: 0.18, y: 0.815, w: 0.64, h: 0.08 },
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
