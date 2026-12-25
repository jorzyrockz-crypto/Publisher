import type {
  ImageElement,
  PublisherElement,
  SavedStyle,
  TextElement,
} from '../types/publisher';
import { inferFontRole } from './fontCustomization';
import { fitTextBoxToEffects } from './textEffectsFit';
import { activeFilterPreset, STYLE_PREVIEW_BACKGROUND } from './pictureEffects';
import { WORD_ART_STYLES } from './wordArt';

/** Human name for a WordArt style id, so saved looks never show a raw key like "rainbow". */
const wordArtStyleLabel = (id?: string): string | undefined =>
  id ? (WORD_ART_STYLES.find((style) => style.id === id)?.label ?? id) : undefined;

/** Picture look fields saved with a style — never identity, source or geometry. */
const IMAGE_LOOK_KEYS = [
  'effectPreset',
  'filterPresetId',
  'effectStrength',
  'brightness',
  'contrast',
  'saturate',
  'grayscale',
  'sepia',
  'blur',
  'hueRotate',
  'invert',
  'lineDetail',
  'lineStrength',
  'knockoutWhite',
  'duotoneOn',
  'duotoneDark',
  'duotoneLight',
  'halftone',
  'posterize',
  'vignette',
  'shadow',
  'shadowColor',
  'shadowBlur',
  'shadowOffsetX',
  'shadowOffsetY',
  'borderColor',
  'borderWidth',
  'borderRadius',
  'borderArt',
  'borderArtColor',
  'borderArtColor2',
  'borderArtWidth',
  'isSticker',
  'stickerOutlineColor',
  'stickerOutlineWidth',
  'stickerFinish',
  'stickerGlowColor',
  'clipPathD',
] as const;

/** Text face fields saved with a style — never words, position or box size. */
const TEXT_LOOK_KEYS = [
  'fontFamily',
  'fontWeight',
  'fontStyle',
  'textDecoration',
  'color',
  'letterSpacing',
  'lineHeight',
  'textEffect',
  'textEffectColor',
  'textCurve',
  'highlightColor',
  'textStrokeWidth',
  'textStrokeColor',
  'textFillType',
  'textGradientColor2',
  'textGradientAngle',
  'backgroundColor',
  'borderColor',
  'borderWidth',
  'borderStyle',
  'borderRadius',
  'boxFillType',
  'boxGradientColor2',
  'boxGradientAngle',
  'boxShadow',
  'boxShadowColor',
  'boxShadowBlur',
  'boxGlow',
  'boxGlowColor',
  'boxGlowSize',
  'padding',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'shadow',
  'shadowColor',
  'shadowBlur',
] as const;

/** Captures the look of one element so it can be saved and applied again later. */
export function captureSavedStyle(
  el: PublisherElement,
  name?: string
): Omit<SavedStyle, 'id'> | null {
  if (el.type === 'image') {
    const image: Partial<ImageElement> = {};
    for (const key of IMAGE_LOOK_KEYS) {
      if (el[key] !== undefined) (image as Record<string, unknown>)[key] = el[key];
    }
    const presetName = activeFilterPreset(el)?.name ?? 'Custom';
    return { name: name ?? `Picture look · ${presetName}`, kind: 'image', image };
  }
  if (el.type === 'text') {
    const text: Partial<TextElement> = {};
    for (const key of TEXT_LOOK_KEYS) {
      if (el[key] !== undefined) (text as Record<string, unknown>)[key] = el[key];
    }
    if (el.isWordArt) {
      return {
        name: name ?? wordArtStyleLabel(el.wordArtStyle) ?? 'WordArt',
        kind: 'wordart',
        wordArt: {
          wordArtStyle: el.wordArtStyle,
          wordArtConfig: el.wordArtConfig ? { ...el.wordArtConfig } : undefined,
          fontFamily: el.fontFamily,
          fontWeight: el.fontWeight,
        },
      };
    }
    const effect = el.textEffect && el.textEffect !== 'none' ? ` · ${el.textEffect}` : '';
    return { name: name ?? `Text look${effect}`, kind: 'text', text };
  }
  return null;
}

export type SavedStyleScope = 'selection' | 'role' | 'all';

/** True when this element is a target for the saved style at the requested scope. */
export function savedStyleTargets(
  style: SavedStyle,
  el: PublisherElement,
  scope: SavedStyleScope,
  sourceEl?: PublisherElement
): boolean {
  if (style.kind === 'image') return el.type === 'image' && el !== sourceEl;
  if (el.type !== 'text') return false;
  if (style.kind === 'wordart') return Boolean(el.isWordArt) && el !== sourceEl;
  if (el.isWordArt) return false;
  if (el === sourceEl) return false;
  if (scope === 'role' && sourceEl && sourceEl.type === 'text' && !sourceEl.isWordArt) {
    return inferFontRole(el) === inferFontRole(sourceEl);
  }
  return true;
}

/** The field patch a saved style writes onto one element. */
export function savedStylePatch(style: SavedStyle, el: PublisherElement): Partial<PublisherElement> | null {
  if (style.kind === 'image' && el.type === 'image') return { ...(style.image ?? {}) };
  if (el.type !== 'text') return null;
  if (style.kind === 'wordart') {
    const saved = style.wordArt ?? {};
    const nextConfig = saved.wordArtConfig ? { ...saved.wordArtConfig } : undefined;
    const face = {
      ...el,
      ...(saved.wordArtStyle ? { wordArtStyle: saved.wordArtStyle } : {}),
      ...(saved.fontFamily ? { fontFamily: saved.fontFamily } : {}),
      ...(saved.fontWeight ? { fontWeight: saved.fontWeight } : {}),
      wordArtConfig: nextConfig,
    };
    // The saved rim or block can be bigger than the box was fitted for, so refit the same way a
    // WordArt panel write does. Clearing the overrides refits too, so the box can shrink back.
    const fit = fitTextBoxToEffects(face) ?? {};
    return {
      ...(saved.wordArtStyle ? { wordArtStyle: saved.wordArtStyle } : {}),
      wordArtConfig: nextConfig,
      ...(saved.fontFamily ? { fontFamily: saved.fontFamily } : {}),
      ...(saved.fontWeight ? { fontWeight: saved.fontWeight } : {}),
      ...fit,
    } as Partial<TextElement>;
  }
  if (style.kind === 'text' && !el.isWordArt) {
    return { ...(style.text ?? {}) } as Partial<PublisherElement>;
  }
  return null;
}

export const SAVED_STYLE_KIND_LABELS: Record<SavedStyle['kind'], string> = {
  image: 'Picture',
  wordart: 'WordArt',
  text: 'Text',
};

/** Short line of what a saved style holds, shown in Brand ▸ Schemes ▸ Saved Styles. */
export function savedStyleSummary(style: SavedStyle): string {
  if (style.kind === 'image') {
    const image = style.image ?? {};
    const parts = [activeFilterPreset(image)?.name ?? 'Custom look'];
    if (image.duotoneOn) parts.push('duotone');
    if ((image.halftone ?? 0) > 0) parts.push('halftone');
    if ((image.posterize ?? 0) >= 2) parts.push('posterize');
    if ((image.vignette ?? 0) > 0) parts.push('vignette');
    return parts.join(' · ');
  }
  if (style.kind === 'wordart') {
    return wordArtStyleLabel((style.wordArt ?? {}).wordArtStyle) ?? 'style';
  }
  const text = style.text ?? {};
  return [text.fontFamily, text.textEffect && text.textEffect !== 'none' ? text.textEffect : 'plain']
    .filter(Boolean)
    .join(' · ');
}

/** A CSS background that previews the saved style in a small swatch. */
export function savedStyleSwatch(style: SavedStyle): string {
  if (style.kind === 'image') {
    const image = style.image ?? {};
    if (image.duotoneOn) {
      return `linear-gradient(135deg, ${image.duotoneDark || '#1e1b4b'}, ${image.duotoneLight || '#fde68a'})`;
    }
    if ((image.grayscale ?? 0) >= 90) return 'linear-gradient(135deg,#111827,#e5e7eb)';
    return STYLE_PREVIEW_BACKGROUND;
  }
  if (style.kind === 'wordart') {
    const cfg = style.wordArt?.wordArtConfig;
    const first = cfg?.fillColor1 || '#7c3aed';
    const second = cfg?.fillColor2 || '#ec4899';
    return `linear-gradient(135deg, ${first}, ${second})`;
  }
  const first = style.text?.color || '#161a22';
  const second = style.text?.textGradientColor2 || first;
  return `linear-gradient(135deg, ${first}, ${second})`;
}
