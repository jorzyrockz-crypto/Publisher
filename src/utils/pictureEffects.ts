import type { BorderArtStyle, ImageElement, ImageEffectPreset } from '../types/publisher';

export interface CropRatioPreset {
  id: string;
  label: string;
  ratio: number; // width / height
}

export const CROP_RATIO_PRESETS: CropRatioPreset[] = [
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

export function computeAspectCropUpdates(
  el: ImageElement,
  targetRatio: number,
  maxPageWidth: number,
  maxPageHeight: number
): Partial<ImageElement> {
  if (!Number.isFinite(targetRatio) || targetRatio <= 0) return {};
  const availableWidth = Math.max(1, maxPageWidth - el.x);
  const availableHeight = Math.max(1, maxPageHeight - el.y);
  const desiredWidth = Math.min(el.width, availableWidth);
  const desiredHeight = desiredWidth / targetRatio;
  const fitScale = Math.min(1, availableHeight / Math.max(1, desiredHeight));
  const width = Math.max(1, Math.round(desiredWidth * fitScale));
  const height = Math.max(1, Math.round(width / targetRatio));
  return {
    width,
    height,
    // A ratio crop is a rectangular crop. Remove any prior shape/custom path
    // mask so an earlier diamond, circle, or freeform clip cannot survive.
    maskShape: 'none',
    clipPathD: undefined,
    clipBaseWidth: undefined,
    clipBaseHeight: undefined,
    // Start each preset from a predictable full-frame crop. Carrying zoom/pan
    // from a previous frame can expose empty areas after the frame changes.
    objectFit: 'cover',
    imageScale: 1,
    panX: 0,
    panY: 0,
    aspectRatioLocked: true,
  };
}

export interface FilterEffectDefinition {
  name: string;
  vals: Partial<ImageElement>;
}

const BASE_TONES: Pick<
  ImageElement,
  'brightness' | 'contrast' | 'saturate' | 'grayscale' | 'sepia' | 'blur' | 'hueRotate'
> = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: 0,
  sepia: 0,
  blur: 0,
  hueRotate: 0,
};

/**
 * The defaults of the pixel-effect parameters: what a field left unset paints as, and what the Line
 * Art preset bakes. They live beside `BASE_TONES` because that is what they are — the catalogue's
 * answer to "nothing was chosen" — and because `lineArtFilter` deliberately imports nothing at all:
 * the engine is pulled in by the renderers, never by the preset table the catalogue chunk carries.
 */
export const LINE_DETAIL_DEFAULT = 50;
export const LINE_STRENGTH_DEFAULT = 50;
/**
 * The ink tint of the pixel line pass. Lives beside the other line defaults — the catalogue owns
 * them all, and `lineArtFilter` still imports nothing from anywhere.
 */
export const LINE_INK_COLOR_DEFAULT = '#000000';

export const FILTER_EFFECT_PRESETS: FilterEffectDefinition[] = [
  { name: 'Original', vals: { ...BASE_TONES, effectPreset: 'none' } },
  {
    name: 'Sticker',
    vals: { ...BASE_TONES, brightness: 106, contrast: 112, saturate: 125, effectPreset: 'sticker' },
  },
  {
    name: 'Clay-Style',
    vals: { ...BASE_TONES, brightness: 108, contrast: 104, saturate: 118, effectPreset: 'clay' },
  },
  {
    name: 'Cartoon',
    vals: { ...BASE_TONES, brightness: 105, contrast: 145, saturate: 165, effectPreset: 'cartoon' },
  },
  {
    name: 'Animation',
    vals: { ...BASE_TONES, brightness: 114, contrast: 115, saturate: 155, effectPreset: 'animation' },
  },
  {
    name: 'Retro Film',
    vals: { ...BASE_TONES, brightness: 106, contrast: 96, sepia: 32, saturate: 90, effectPreset: 'retro-film' },
  },
  {
    name: 'Duotone Pop',
    vals: { ...BASE_TONES, contrast: 125, saturate: 150, hueRotate: 320, effectPreset: 'duotone-pop' },
  },
  { name: 'B&W', vals: { ...BASE_TONES, brightness: 105, contrast: 120, grayscale: 100, effectPreset: 'none' } },
  { name: 'Vintage', vals: { ...BASE_TONES, brightness: 105, contrast: 95, saturate: 85, sepia: 65, effectPreset: 'none' } },
  { name: 'Vivid', vals: { ...BASE_TONES, brightness: 108, contrast: 118, saturate: 155, effectPreset: 'none' } },
  { name: 'Cool', vals: { ...BASE_TONES, brightness: 102, contrast: 110, saturate: 110, hueRotate: 195, effectPreset: 'none' } },
  { name: 'Soft Blur', vals: { ...BASE_TONES, brightness: 108, contrast: 95, saturate: 95, blur: 3, effectPreset: 'none' } },
  /*
   * The two that are *not* a CSS chain. Their look is a derived bitmap (`utils/lineArtFilter.ts`)
   * painted from `src` on every render, so these numbers are parameters of that pass rather than
   * filter functions — `buildImageCssFilter` answers `''` for them, and the tone sliders on top of
   * them still apply as CSS, over the drawing.
   */
  {
    name: 'Line Art',
    vals: {
      ...BASE_TONES,
      effectPreset: 'line-art',
      lineDetail: LINE_DETAIL_DEFAULT,
      lineStrength: 55,
      knockoutWhite: false,
    },
  },
  {
    name: 'Doodle',
    vals: {
      ...BASE_TONES,
      effectPreset: 'doodle',
      lineDetail: 45,
      lineStrength: 60,
      knockoutWhite: false,
    },
  },
];

/**
 * Whether a preset is painted by the pixel engine instead of a CSS chain.
 *
 * The renderers ask this before deriving a bitmap, the drawer asks it before showing the Line & ink
 * controls, and it is the one test for "is this a pixel effect" — the same rule `isStickerImage`
 * applies to sticker mode, for the same reason: spelled twice, it drifts.
 */
export function isPixelEffectPreset(preset?: ImageEffectPreset): preset is 'line-art' | 'doodle' {
  return preset === 'line-art' || preset === 'doodle';
}

/**
 * The CSS `filter` string for a picture — the one builder every surface shares.
 *
 * The screen renderer (`ElementRenderer.getFilterStyle`) and the exporter
 * (`canvasRenderer.drawImageElement`) each used to spell this chain out, in the same order, with the
 * same guards; two spellings is one edit away from a preset that looks right on the page and wrong
 * in the PNG. This is that chain, written once:
 *
 *   · tone fields first, in the order the sliders show them — brightness, contrast, saturate,
 *     grayscale, sepia, blur, hue — with the guards both renderers always used: `!== 100` for the
 *     percentages, `> 0` for grayscale/sepia/blur, `!== 0` for hue;
 *   · then the `effectPreset`'s own extra chain (`retro-film`, `duotone-pop`, `cartoon`), appended
 *     *after* the tone values exactly as it was, so a preset's stack does not reorder.
 *
 * **Returns `''` when nothing applies — never `'none'`.** Callers read `''` as "no filter": the
 * screen renderer does `buildImageCssFilter(el) || undefined` so React omits the property, the
 * exporter does `if (filter) ctx.filter = filter`, and the collage preview maps `''` to `undefined`
 * because an empty `filter` is a property set to nothing.
 */
export function buildImageCssFilter(element: Partial<ImageElement>): string {
  const filters: string[] = [];
  if (element.brightness !== undefined && element.brightness !== 100) {
    filters.push(`brightness(${element.brightness}%)`);
  }
  if (element.contrast !== undefined && element.contrast !== 100) {
    filters.push(`contrast(${element.contrast}%)`);
  }
  if (element.saturate !== undefined && element.saturate !== 100) {
    filters.push(`saturate(${element.saturate}%)`);
  }
  if (element.grayscale !== undefined && element.grayscale > 0) {
    filters.push(`grayscale(${element.grayscale}%)`);
  }
  if (element.sepia !== undefined && element.sepia > 0) {
    filters.push(`sepia(${element.sepia}%)`);
  }
  if (element.blur !== undefined && element.blur > 0) {
    filters.push(`blur(${element.blur}px)`);
  }
  if (element.hueRotate !== undefined && element.hueRotate !== 0) {
    filters.push(`hue-rotate(${element.hueRotate}deg)`);
  }
  if (element.effectPreset === 'retro-film') {
    filters.push('sepia(35%) contrast(112%) saturate(90%) brightness(102%)');
  } else if (element.effectPreset === 'duotone-pop') {
    filters.push('saturate(175%) contrast(125%) brightness(104%)');
  } else if (element.effectPreset === 'cartoon') {
    filters.push('contrast(130%) saturate(135%)');
  }
  return filters.join(' ');
}

export const BORDER_ART_OPTIONS: {
  id: BorderArtStyle;
  label: string;
  defaultColor?: string;
  defaultColor2?: string;
  defaultPadding?: number;
}[] = [
  { id: 'none', label: 'None (Clean)', defaultColor: '#cbd5e1', defaultPadding: 0 },
  { id: 'polaroid', label: 'Polaroid Frame', defaultColor: '#ffffff', defaultColor2: '#e2e8f0', defaultPadding: 10 },
  { id: 'washi-tape', label: 'Washi Tape Scrapbook', defaultColor: '#f59e0b', defaultColor2: '#fda4af', defaultPadding: 6 },
  { id: 'filmstrip', label: 'Cinema Filmstrip', defaultColor: '#0f172a', defaultColor2: '#f8fafc', defaultPadding: 8 },
  { id: 'stamp-postage', label: 'Postage Stamp Edge', defaultColor: '#fff8e7', defaultColor2: '#f4a261', defaultPadding: 14 },
  { id: 'classic-frame', label: 'Classic Mat Frame', defaultColor: '#ffffff', defaultColor2: '#1e293b', defaultPadding: 10 },
  { id: 'double-gold', label: 'Double Gold Leaf', defaultColor: '#f59e0b', defaultColor2: '#fde047', defaultPadding: 6 },
  { id: 'art-deco', label: 'Art Deco Geometric', defaultColor: '#1e293b', defaultColor2: '#ffffff', defaultPadding: 6 },
  { id: 'dots-and-dashes', label: 'Stitched Collage', defaultColor: '#4f46e5', defaultColor2: '#ffffff', defaultPadding: 6 },
  { id: 'stars', label: 'Star Sparkle Corner', defaultColor: '#f59e0b', defaultColor2: '#4f46e5', defaultPadding: 6 },
  { id: 'certificate-leaf', label: 'Botanical Laurel', defaultColor: '#059669', defaultColor2: '#d97706', defaultPadding: 8 },
  { id: 'neon-frame', label: 'Neon Glow Edge', defaultColor: '#22d3ee', defaultColor2: '#ec4899', defaultPadding: 4 },
  { id: 'stitched-scrapbook', label: 'Stitched Scrapbook', defaultColor: '#fff0f5', defaultColor2: '#ff8fab', defaultPadding: 12 },
  { id: 'candy-stripe', label: 'Candy-Stripe Frame', defaultColor: '#ffb3c6', defaultColor2: '#ffffff', defaultPadding: 10 },
  { id: 'puffy-clay', label: 'Puffy Clay / Kawaii 3D', defaultColor: '#e0f7fa', defaultColor2: '#80deea', defaultPadding: 10 },
  { id: 'pastel-rainbow', label: 'Pastel Rainbow Gradient', defaultColor: '#ff9a9e', defaultColor2: '#a1c4fd', defaultPadding: 10 },
  { id: 'doodle-box', label: 'Offset Doodle / Sticker', defaultColor: '#fffdf5', defaultColor2: '#ffd166', defaultPadding: 10 },
  { id: 'dotted-double', label: 'Dotted Double Frame', defaultColor: '#f3e8ff', defaultColor2: '#a855f7', defaultPadding: 10 },
];

export type EffectStylePreset = ImageEffectPreset;
