import { COLOR_SCHEMES } from './colorSchemes';
import { FONT_SCHEMES } from './fontSchemes';
import type { PublisherElement } from '../types/publisher';

/** How a design style treats shapes and pictures — corners, edges and lift. */
export type DesignSurface = 'clean' | 'rounded' | 'outlined' | 'lifted';

export const DESIGN_SURFACE_LABELS: Record<DesignSurface, string> = {
  clean: 'Clean edges',
  rounded: 'Rounded cards',
  outlined: 'Outlined shapes',
  lifted: 'Lifted shadows',
};

export interface DesignStyleDef {
  id: string;
  name: string;
  description: string;
  /** Palette from COLOR_SCHEMES. */
  schemeId: string;
  /** Voice from FONT_SCHEMES. */
  fontId: string;
  surface: DesignSurface;
}

/**
 * Ready-made design styles: one palette, one typographic voice and one surface treatment.
 * A single tap restyles the page (or the whole document) in one Undo step.
 */
export const DESIGN_STYLES: DesignStyleDef[] = [
  {
    id: 'classroom-clean',
    name: 'Classroom Clean',
    description: 'Office palette, readable school voice, plain edges.',
    schemeId: 'office',
    fontId: 'k3-classroom',
    surface: 'clean',
  },
  {
    id: 'campus-editorial',
    name: 'Campus Editorial',
    description: 'Royal berry palette, serif headlines, outlined shapes.',
    schemeId: 'royal-berry',
    fontId: 'editorial-serif',
    surface: 'outlined',
  },
  {
    id: 'modern-studio',
    name: 'Modern Studio',
    description: 'Slate palette, geometric voice, rounded cards.',
    schemeId: 'modern-slate',
    fontId: 'modern-studio',
    surface: 'rounded',
  },
  {
    id: 'bold-announcement',
    name: 'Bold Announcement',
    description: 'Corporate blue, impact headings, lifted shadows.',
    schemeId: 'corporate-blue',
    fontId: 'bold-impact',
    surface: 'lifted',
  },
  {
    id: 'warm-celebration',
    name: 'Warm Celebration',
    description: 'Sunset palette, playful voice, rounded cards.',
    schemeId: 'sunset-warm',
    fontId: 'playful-comic',
    surface: 'rounded',
  },
  {
    id: 'emerald-academic',
    name: 'Emerald Academic',
    description: 'Emerald palette, classic academic serif, clean edges.',
    schemeId: 'emerald-luxury',
    fontId: 'classic-academic',
    surface: 'clean',
  },
  {
    id: 'prestige-formal',
    name: 'Prestige Formal',
    description: 'Corporate blue, prestige headings, outlined shapes.',
    schemeId: 'corporate-blue',
    fontId: 'deped-prestige',
    surface: 'outlined',
  },
  {
    id: 'swiss-minimal',
    name: 'Swiss Minimal',
    description: 'Slate palette, minimal type, clean edges.',
    schemeId: 'modern-slate',
    fontId: 'swiss-minimal',
    surface: 'clean',
  },
];

export function designStyleById(id: string): DesignStyleDef | undefined {
  return DESIGN_STYLES.find((style) => style.id === id);
}

export function designStylePalette(style: DesignStyleDef) {
  return COLOR_SCHEMES.find((scheme) => scheme.id === style.schemeId) ?? COLOR_SCHEMES[0];
}

export function designStyleFont(style: DesignStyleDef) {
  return FONT_SCHEMES.find((scheme) => scheme.id === style.fontId) ?? FONT_SCHEMES[0];
}

/** Applies the surface treatment to one element, using the style's palette for outline ink. */
export function applyDesignSurface(
  el: PublisherElement,
  surface: DesignSurface,
  scheme: { primary: string; accent: string }
): PublisherElement {
  if (surface === 'clean' || el.locked) return el;
  if (el.type === 'shape') {
    if (surface === 'rounded') return { ...el, cornerRadius: Math.max(el.cornerRadius ?? 0, 18) };
    if (surface === 'outlined') {
      return { ...el, cornerRadius: 6, strokeWidth: Math.max(el.strokeWidth ?? 0, 2), strokeColor: scheme.primary };
    }
    return {
      ...el,
      cornerRadius: Math.max(el.cornerRadius ?? 0, 14),
      shadow: true,
      shadowColor: 'rgba(15,23,42,0.18)',
      shadowBlur: 20,
    };
  }
  if (el.type === 'image') {
    if (surface === 'rounded') return { ...el, borderRadius: Math.max(el.borderRadius ?? 0, 18) };
    if (surface === 'outlined') {
      return { ...el, borderRadius: 6, shadow: false };
    }
    return {
      ...el,
      borderRadius: Math.max(el.borderRadius ?? 0, 14),
      shadow: true,
      shadowColor: 'rgba(15,23,42,0.18)',
      shadowBlur: 20,
      shadowOffsetX: 0,
      shadowOffsetY: 10,
    };
  }
  return el;
}
