import type {
  ImageElement,
  PublisherElement,
  SavedStyle,
  TextElement,
} from '../types/publisher';
import { inferFontRole } from './fontCustomization';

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
    return { name: name ?? 'Picture look', kind: 'image', image };
  }
  if (el.type === 'text') {
    const text: Partial<TextElement> = {};
    for (const key of TEXT_LOOK_KEYS) {
      if (el[key] !== undefined) (text as Record<string, unknown>)[key] = el[key];
    }
    if (el.isWordArt) {
      return {
        name: name ?? `WordArt · ${el.wordArtStyle ?? 'style'}`,
        kind: 'wordart',
        wordArt: {
          wordArtStyle: el.wordArtStyle,
          wordArtConfig: el.wordArtConfig ? { ...el.wordArtConfig } : undefined,
          fontFamily: el.fontFamily,
          fontWeight: el.fontWeight,
        },
      };
    }
    return { name: name ?? 'Text look', kind: 'text', text };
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
    return {
      ...(saved.wordArtStyle ? { wordArtStyle: saved.wordArtStyle } : {}),
      wordArtConfig: saved.wordArtConfig ? { ...saved.wordArtConfig } : undefined,
      ...(saved.fontFamily ? { fontFamily: saved.fontFamily } : {}),
      ...(saved.fontWeight ? { fontWeight: saved.fontWeight } : {}),
    } as Partial<PickerElement>;
  }
  if (style.kind === 'text' && !el.isWordArt) {
    return { ...(style.text ?? {}) } as Partial<PublisherElement>;
  }
  return null;
}

type PickerElement = TextElement;
