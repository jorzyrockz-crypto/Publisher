import type { ImageElement, Page } from '../types/publisher';
import type { ImageMaskShape } from './imageFrame';

/**
 * Picture placeholders: the empty slots.
 *
 * A placeholder is not a picture. It is an **invitation** — a shaped hole in the sheet that says "a
 * photograph goes here", sized and cut to the thing that will go in it. A school designer needs five
 * of them and they are not the same five: a 64 px circle for a logo, a 3 × 4 for a portrait, a 16 × 9
 * for a class photo, an arch for a window, a strip for a strip.
 *
 * Until now there was one: a 240 × 180 rounded rectangle, inserted from a small image icon in My media,
 * *behind the upload button*. So the one control a teacher reaches for before they have a photo was
 * filed under the things they already own — and once placed it was a rectangle whatever they wanted.
 *
 * This module is the catalogue and the arithmetic. It holds no React and no DOM, because three things
 * need to agree about a slot's shape: the tile that offers it, the element that gets inserted, and the
 * two renderers that draw the empty slot on screen and on paper.
 */

export interface PlaceholderPreset {
  id: string;
  label: string;
  /** The opening. `rounded` is the general-purpose one, `none` the full rectangle. */
  shape: ImageMaskShape;
  /** Width ÷ height of the slot, before the page is asked whether it fits. */
  aspect: number;
  /**
   * How much of the printable width the slot takes, before the height is consulted.
   *
   * The proportion says what shape the hole is; this says how big it is, and they are different
   * decisions. A seal is 1:1 at 110 px and a class-photo square is 1:1 at 300 px, and a catalogue that
   * gave them the same size would be offering four shapes at one size — which is what the old single
   * 240 x 180 placeholder effectively was.
   */
  size: number;
  /** What it is for, in the words of the person placing it. */
  hint: string;
}

/**
 * The catalogue.
 *
 * Ordered by how often a school sheet needs it, not alphabetically: a general photo first, then the
 * portrait that every "about me" and every ID sheet wants, then the landscape that fills a panel. The
 * logo circle is third because it is the one slot that is *always* the wrong size — 64 px is the
 * smallest thing this app should ever draw a placeholder at without hiding its own label.
 *
 * Nothing here is a duplicate of a mask: the mask is *what shape*, this is *what shape at what
 * proportions*. A star slot and a star mask are the same mask at different sizes, and the catalogue
 * says which sizes are worth offering as a starting point.
 */
export const PLACEHOLDER_PRESETS: PlaceholderPreset[] = [
  {
    id: 'photo',
    label: 'Photo',
    shape: 'rounded',
    aspect: 4 / 3,
    hint: 'The general one — a class photo, an activity shot, anything landscape.',
    size: 0.42,
  },
  {
    id: 'portrait',
    label: 'Portrait',
    shape: 'rounded',
    aspect: 3 / 4,
    hint: 'Upright: a head-and-shoulders photo, a learner of the week, an ID sheet.',
    size: 0.36,
  },
  {
    id: 'logo',
    label: 'Logo',
    shape: 'circle',
    aspect: 1,
    hint: 'A small round slot for a school or division seal — it is meant to stay empty.',
    size: 0.17,
  },
  {
    id: 'avatar',
    label: 'Headshot',
    shape: 'circle',
    aspect: 1,
    hint: 'A round portrait, larger than the seal — a face at the size a page can hold.',
    size: 0.26,
  },
  {
    id: 'wide',
    label: 'Banner',
    shape: 'none',
    aspect: 16 / 9,
    hint: 'A wide frame across the page: a group shot, a site photo, a programme cover.',
    size: 0.72,
  },
  {
    id: 'square',
    label: 'Square',
    shape: 'rounded',
    aspect: 1,
    hint: 'One of a row — a grid of learners, a strip of project photos.',
    size: 0.22,
  },
  {
    id: 'arch',
    label: 'Arch',
    shape: 'arch',
    aspect: 4 / 5,
    hint: 'A formal upright opening for a certificate or an award sheet.',
    size: 0.3,
  },
  {
    id: 'keepsake',
    label: 'Heart',
    shape: 'heart',
    aspect: 1,
    hint: 'A thank-you card, a keepsake, a photo of one person.',
    size: 0.22,
  },
  {
    id: 'star',
    label: 'Star',
    shape: 'star',
    aspect: 1,
    hint: 'A star opening — for an award slide or a "star of the week" sheet.',
    size: 0.2,
  },
];

export const PLACEHOLDER_BY_ID: Record<string, PlaceholderPreset> = Object.fromEntries(
  PLACEHOLDER_PRESETS.map((preset) => [preset.id, preset])
);

/** The smallest a slot is allowed to be drawn: below this the label is longer than the frame. */
export const MIN_PLACEHOLDER_SIDE = 64;
/** The largest: past this it is a backdrop, not a slot, and it will not fit inside a margin. */
export const MAX_PLACEHOLDER_SIDE = 480;

/**
 * The ink an empty slot is drawn in, on screen and on paper.
 *
 * Kept here rather than in either renderer so the two cannot drift: the screen paints a dashed grey on
 * a pale plate, and the printed page has to paint the same plate or a teacher's proof looks like a
 * different document. Values are raw hex because they are *paint* — the theme gate exempts Canvas 2D
 * and an SVG that stands in for it.
 */
export const placeholderInk = {
  /** The plate behind the slot. Light enough to print without eating a cartridge. */
  plate: '#f5f7f9',
  line: '#b9c2cc',
  glyph: '#98a2b0',
  note: '#8a94a2',
  /** The drop target, which is the one time an empty slot should shout. */
  targetPlate: '#eef2ff',
  targetLine: '#6e56cf',
} as const;

/** The subset the Canvas 2D renderer uses; same object, narrower name at the call sites. */
export const placeholderFrameInk = {
  plate: placeholderInk.plate,
  line: placeholderInk.line,
  glyph: placeholderInk.glyph,
  note: placeholderInk.note,
} as const;

/**
 * Which opening an inserted element actually has.
 *
 * An element with a custom `clipPathD` (cut to a shape on the page) has an arbitrary outline, and the
 * renderers use that instead; the preset is what everybody else has.
 */
export function placeholderOpening(el: Pick<ImageElement, 'maskShape'>): ImageMaskShape {
  return (el.maskShape as ImageMaskShape | undefined) || 'none';
}

/** Whether this element is an empty slot rather than a picture. */
export function isEmptySlot(el: Pick<ImageElement, 'type' | 'src' | 'isPlaceholder'>): boolean {
  return el.type === 'image' && !el.src && el.isPlaceholder !== false;
}

/**
 * Where a preset lands on a page.
 *
 * Kept as arithmetic on a `Page` rather than as defaults on the element so the size can respect the
 * actual margins: a 480 px banner on an A4 leaf with 48 px margins is wider than the space it is meant
 * to sit in, and a slot that overhangs the margin looks like a bug the moment it is placed.
 */
export function placeholderFrame(
  preset: PlaceholderPreset,
  page: Page
): { x: number; y: number; width: number; height: number } {
  const innerWidth = Math.max(80, page.width - page.margins.left - page.margins.right);
  const innerHeight = Math.max(80, page.height - page.margins.top - page.margins.bottom);

  // The preset's own size, never larger than a slot has any business being, then the aspect.
  let width = Math.min(MAX_PLACEHOLDER_SIDE, innerWidth * preset.size);
  let height = width / preset.aspect;
  if (height > Math.min(MAX_PLACEHOLDER_SIDE, innerHeight * 0.55)) {
    height = Math.min(MAX_PLACEHOLDER_SIDE, innerHeight * 0.55);
    width = height * preset.aspect;
  }
  if (width > innerWidth) {
    width = innerWidth;
    height = width / preset.aspect;
  }
  if (height > innerHeight) {
    height = innerHeight;
    width = height * preset.aspect;
  }
  width = Math.max(MIN_PLACEHOLDER_SIDE, Math.round(width));
  height = Math.max(MIN_PLACEHOLDER_SIDE, Math.round(height));

  return {
    // Centred in the *margins*, not on the page: a slot half over the gutter is a slot somebody has to
    // drag before they can use it.
    x: Math.round(page.margins.left + (innerWidth - width) / 2),
    y: Math.round(page.margins.top + (innerHeight - height) / 2),
    width,
    height,
  };
}

/** The element a preset inserts. One shape of object, so every entry point agrees. */
export function placeholderPatch(
  preset: PlaceholderPreset,
  page: Page
): Partial<ImageElement> {
  const box = placeholderFrame(preset, page);
  return {
    name: `${preset.label} slot`,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    maskShape: preset.shape,
    borderRadius: preset.shape === 'rounded' ? 10 : 0,
    isPlaceholder: true,
    objectFit: 'cover',
    // A slot is a hole, not a card: no frame art, no shadow, nothing that has to be undone later.
    borderArt: 'none',
    borderWidth: 0,
    shadow: false,
    // Aspect is a property of the slot, but its proportion is the reason it was chosen — a locked
    // ratio keeps a portrait portrait when a corner is dragged.
    aspectRatioLocked: true,
  };
}

/**
 * A proportion in a person's language: `4:3`, `16:9`, `1:1`.
 *
 * Rounded to the nearest common ratio when it is close, because a slot dragged by hand is never exactly
 * 4:3 and calling it `311:233` on the tile is noise, not information. Falls back to the rounded integers
 * when it matches nothing familiar.
 */
export function ratioLabel(width: number, height: number): string {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const ratio = w / h;
  const COMMON: [number, string][] = [
    [1, '1:1'],
    [4 / 3, '4:3'],
    [3 / 4, '3:4'],
    [3 / 2, '3:2'],
    [2 / 3, '2:3'],
    [16 / 9, '16:9'],
    [9 / 16, '9:16'],
    [5 / 4, '5:4'],
    [4 / 5, '4:5'],
  ];
  for (const [value, label] of COMMON) {
    if (Math.abs(ratio - value) / value < 0.04) return label;
  }
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(w, h);
  return `${w / divisor}:${h / divisor}`;
}
