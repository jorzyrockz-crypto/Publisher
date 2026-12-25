import type React from 'react';
import { COLOR_SCHEMES } from '../constants/colorSchemes';
import { contrastRatio, mixHex } from './documentPalette';
import type { ColorScheme, ShapeElement, TextElement } from '../types/publisher';

/**
 * Shape presets — the twelve styles in ShapePanel's “Quick styles” gallery.
 *
 * Four rules, and they are the reason this is a module rather than an array inside the panel:
 *
 *   1. **Data only.** A preset writes nothing but `ShapeElement` fields that already exist. No renderer or
 *      exporter change, so what the canvas shows and what the PNG/PDF renders are the same picture by
 *      construction rather than by two implementations agreeing.
 *   2. **One light source.** `shadow` and `glow` are exclusive: `canvasRenderer.ts` draws the shadow *or* the
 *      glow, never both (`if (el.shadow) … else if (el.glow)`), so a preset that switched both on would look
 *      right on screen and lose half its look in the export. Every preset below sets exactly one of them on.
 *   3. **A complete visual patch.** Each preset names *every* visual field, including the ones it switches off.
 *      `updateElement` merges, so Neon → Elevated Card would otherwise leave `glow: true` glowing through the
 *      card. The reset is spelled out once, in `BASE`, and overlaid — so a field added to `ShapeElement` later
 *      shows up here as a gap rather than as a style that half-applies.
 *   4. **Geometry is not appearance.** No preset touches `shapeType`, `cornerRadius`, `adjustValue`, `waveEdge`
 *      or the wave settings. A style is a coat of paint; the shape someone drew keeps its corners.
 *
 * Theme-derived presets take the document's active scheme, so the same gallery reads as the school's colours
 * on a DepEd-navy document and as a different palette on a sunset one. The neutrals — Elevated Card, Bento
 * Surface, Frosted Glass, Dark Specular — are fixed on purpose: their whole point is that they look the same
 * everywhere. Seven presets read the theme (Soft Tint, Hairline Outline, Tactile Accent, Aurora Gradient, Pill
 * Badge, Neon Glow, Dashed Callout).
 *
 * One more decision, made after the paint settled: **a preset that sets `strokeWidth: 0` still names a real
 * `strokeColor`.** It paints nothing at zero width, which is the point — but raising the width later then shows a
 * colour rather than an empty outline, and the panel's Outline card never sits on a blank swatch.
 */

/**
 * The visual fields a preset owns, and the values that mean “nothing”.
 *
 * `strokeWidth: 1` and not `0`: a preset that leaves the width at 0 draws no outline, and the panel's own
 * Outline card would then show a colour against an invisible line. `1` is the value a shape starts with.
 */
export interface ShapePresetPatch {
  fillType: NonNullable<ShapeElement['fillType']>;
  fillColor: string;
  gradientColor2: string;
  gradientAngle: number;
  strokeColor: string;
  strokeWidth: number;
  strokeDash: NonNullable<ShapeElement['strokeDash']>;
  shadow: boolean;
  shadowColor: string;
  shadowBlur: number;
  glow: boolean;
  glowColor: string;
  glowSize: number;
  opacity: number;
  blendMode: NonNullable<ShapeElement['blendMode']>;
  labelColor: string;
}

const BASE: ShapePresetPatch = {
  fillType: 'solid',
  fillColor: '#ffffff',
  gradientColor2: '#e2e8f0',
  gradientAngle: 135,
  strokeColor: '#e2e8f0',
  strokeWidth: 1,
  strokeDash: 'solid',
  shadow: false,
  shadowColor: 'rgba(15, 23, 42, 0.10)',
  shadowBlur: 18,
  glow: false,
  glowColor: '#38bdf8',
  glowSize: 12,
  opacity: 1,
  blendMode: 'normal',
  labelColor: '#161a22',
};

export interface ShapePreset {
  id: string;
  name: string;
  /** One line under the gallery for the preset in hand — what it is for, not what it contains. */
  useFor: string;
  /** Theme-derived presets re-read the document's scheme whenever the panel renders. */
  themed: boolean;
  /** The patch, computed for the scheme in hand. */
  patch: (scheme: ColorScheme) => ShapePresetPatch;
}

/** Primary at `alpha` as an `rgba()` the exporter understands as a `shadowColor`/`strokeColor`. */
const alpha = (hex: string, a: number) => {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

/**
 * The scheme's colour that a *dark* label still reads on.
 *
 * `accent` is the colour a badge is painted in, but accents run pale (amber `#f59e0b` against white type is
 * 2.1 : 1). The label is the thing that has to survive, so the fill is kept and the label flips to white when the
 * dark one would not clear 3 : 1 — and when neither does, the fill is deepened until one does.
 */
const legibleFill = (scheme: ColorScheme, preferred: string, dark: string): { fill: string; label: string } => {
  if (contrastRatio(dark, preferred) >= 3) return { fill: preferred, label: dark };
  if (contrastRatio('#ffffff', preferred) >= 3) return { fill: preferred, label: '#ffffff' };
  // Neither passes: darken the fill until the first label that works does.
  for (let step = 0.05; step <= 0.8; step += 0.05) {
    const fill = mixHex(preferred, '#000000', step);
    if (contrastRatio('#ffffff', fill) >= 3) return { fill, label: '#ffffff' };
  }
  return { fill: preferred, label: '#ffffff' };
};

/**
 * A pair of gradient stops that a white label clears on **both ends**.
 *
 * A gradient is judged at its lightest stop, and the brief's own Aurora (primary → accent) fails there: white on
 * amber is 2.15 : 1, so a hero banner's heading sits on a wash of its own colour. The far stop is therefore taken
 * as deep as it needs to be — first the palette's accent, then a mix back toward the primary, then white type
 * gives way to dark — and the angle stays the 135° the brief asks for.
 */
const gradientStops = (scheme: ColorScheme): { from: string; to: string; label: string } => {
  const candidates = [scheme.accent, mixHex(scheme.accent, scheme.primary, 0.35), mixHex(scheme.accent, scheme.primary, 0.6)];
  const whiteSafe = candidates.find(
    (to) => contrastRatio('#ffffff', scheme.primary) >= 3 && contrastRatio('#ffffff', to) >= 3
  );
  if (whiteSafe) return { from: scheme.primary, to: whiteSafe, label: '#ffffff' };
  // The primary itself is too light for white type: keep the gradient, use the dark ink at both ends.
  const darkSafe = candidates.find(
    (to) => contrastRatio(scheme.dark, scheme.primary) >= 3 && contrastRatio(scheme.dark, to) >= 3
  );
  return { from: scheme.primary, to: darkSafe ?? mixHex(scheme.accent, scheme.primary, 0.6), label: scheme.dark };
};

export const SHAPE_PRESETS: ShapePreset[] = [
  /* ── Row 1 — Clean & SaaS ─────────────────────────────────────────────────────────────────── */
  {
    id: 'elevated-card',
    name: 'Elevated Card',
    useFor: 'Panels, pricing cards, anything that should sit above the page',
    themed: false,
    patch: () => ({
      ...BASE,
      fillColor: '#ffffff',
      strokeColor: '#e2e8f0',
      strokeWidth: 1,
      shadow: true,
      shadowColor: 'rgba(15, 23, 42, 0.10)',
      shadowBlur: 18,
      labelColor: '#161a22',
    }),
  },
  {
    id: 'bento-surface',
    name: 'Bento Surface',
    useFor: 'Grid tiles that group work without shouting',
    themed: false,
    patch: () => ({
      ...BASE,
      fillColor: '#f4f4f5',
      strokeColor: '#e4e4e7',
      strokeWidth: 1,
      labelColor: '#161a22',
    }),
  },
  {
    id: 'soft-tint',
    name: 'Soft Tint',
    useFor: 'A friendly block in the document’s own colour',
    themed: true,
    patch: (scheme) => ({
      ...BASE,
      // 13 % of the primary over white: a tint a dark label still reads against.
      fillColor: mixHex('#ffffff', scheme.primary, 0.13),
      strokeColor: mixHex('#ffffff', scheme.primary, 0.3),
      strokeWidth: 1,
      labelColor: scheme.dark,
    }),
  },
  {
    id: 'hairline-outline',
    name: 'Hairline Outline',
    useFor: 'Dividers, zones and frames that stay out of the way',
    themed: true,
    patch: (scheme) => ({
      ...BASE,
      fillColor: 'transparent',
      strokeColor: scheme.primary,
      strokeWidth: 1.5,
      labelColor: scheme.dark,
    }),
  },

  /* ── Row 2 — Modern Depth ─────────────────────────────────────────────────────────────────── */
  {
    id: 'tactile-accent',
    name: 'Tactile Accent',
    useFor: 'The one button or block that has to be pressed',
    themed: true,
    patch: (scheme) => {
      // The dark end is always safe for white type; the light end is the primary, which can be pale.
      const label = contrastRatio('#ffffff', scheme.primary) >= 3 ? '#ffffff' : scheme.dark;
      return {
        ...BASE,
        fillType: 'linear-gradient',
        fillColor: scheme.primary,
        gradientColor2: mixHex(scheme.primary, '#000000', 0.22),
        gradientAngle: 90,
        strokeColor: alpha(scheme.primary, 0.45),
        strokeWidth: 1,
        shadow: true,
        shadowColor: alpha(scheme.primary, 0.25),
        shadowBlur: 14,
        labelColor: label,
      };
    },
  },
  {
    id: 'frosted-glass',
    name: 'Frosted Glass',
    useFor: 'A card over a photograph or a patterned ground',
    themed: false,
    patch: () => ({
      ...BASE,
      // No `backdrop-filter`: it would blur the page's own ground in the browser and vanish in the PNG/PDF, and
      // the export is the point. A milky fill, a crisp light rim and a soft shadow read as glass in both.
      fillColor: 'rgba(255, 255, 255, 0.65)',
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      shadow: true,
      shadowColor: 'rgba(15, 23, 42, 0.12)',
      shadowBlur: 12,
      labelColor: '#161a22',
    }),
  },
  {
    id: 'aurora-gradient',
    name: 'Aurora Gradient',
    useFor: 'Hero banners and headers — primary into accent',
    themed: true,
    patch: (scheme) => {
      const stops = gradientStops(scheme);
      return {
        ...BASE,
        fillType: 'linear-gradient',
        fillColor: stops.from,
        gradientColor2: stops.to,
        gradientAngle: 135,
        strokeWidth: 0,
        shadow: true,
        shadowColor: alpha(scheme.primary, 0.28),
        shadowBlur: 16,
        labelColor: stops.label,
      };
    },
  },
  {
    id: 'pill-badge',
    name: 'Pill Badge',
    useFor: 'Labels, tags, status chips — flat and legible',
    themed: true,
    patch: (scheme) => {
      const { fill, label } = legibleFill(scheme, scheme.accent, scheme.dark);
      return { ...BASE, fillColor: fill, strokeWidth: 0, labelColor: label };
    },
  },

  /* ── Row 3 — Bold & Dark ─────────────────────────────────────────────────────────────────── */
  {
    id: 'neobrutalism',
    name: 'Neobrutalism',
    useFor: 'Posters that need a hard edge and a real shadow',
    // Fixed, not theme-derived: the yellow is the style. The brief allowed "accent or #FDE047"; the paint took
    // the yellow, so this says false — a preset marked themed that never reads the theme is a lie in the data.
    themed: false,
    patch: () => ({
      ...BASE,
      fillColor: '#fde047',
      strokeColor: '#09090b',
      strokeWidth: 2.5,
      shadow: true,
      // `shadowBlur: 0` is the whole trick: a hard offset, not a soft one. The exporter draws the same
      // 3 px / 4 px offset the canvas does, so the block shadow survives the PNG.
      shadowColor: '#09090b',
      shadowBlur: 0,
      labelColor: '#09090b',
    }),
  },
  {
    id: 'dark-specular',
    name: 'Dark Specular',
    useFor: 'Dark sections, badges, anything with white type',
    themed: false,
    patch: () => ({
      ...BASE,
      fillColor: '#111113',
      strokeColor: '#27272a',
      strokeWidth: 1,
      shadow: true,
      shadowColor: 'rgba(0, 0, 0, 0.45)',
      shadowBlur: 20,
      labelColor: '#ffffff',
    }),
  },
  {
    id: 'neon-glow',
    name: 'Neon Glow',
    useFor: 'A single highlight on a dark page — use it once',
    themed: true,
    patch: (scheme) => ({
      ...BASE,
      fillColor: '#09090b',
      strokeColor: scheme.accent,
      strokeWidth: 2,
      // Glow and shadow are exclusive in the exporter; this preset is the glow one.
      glow: true,
      glowColor: scheme.accent,
      glowSize: 16,
      labelColor: '#ffffff',
    }),
  },
  {
    id: 'dashed-callout',
    name: 'Dashed Callout',
    useFor: 'A callout or a cut-here note, in the document’s colour',
    themed: true,
    patch: (scheme) => ({
      ...BASE,
      fillColor: mixHex('#ffffff', scheme.primary, 0.07),
      strokeColor: scheme.primary,
      strokeWidth: 1.5,
      strokeDash: 'dashed',
      labelColor: scheme.dark,
    }),
  },

  /* ── Row 4 — Editorial & Print ────────────────────────────────────────────────────────────── */
  {
    id: 'newsprint-ink',
    name: 'Newsprint Ink',
    useFor: 'Editorial callouts, flyers and crisp zine schedule blocks',
    themed: false,
    patch: () => ({
      ...BASE,
      fillColor: '#f6f1e7',
      strokeColor: '#141413',
      strokeWidth: 2,
      shadow: true,
      shadowColor: '#141413',
      shadowBlur: 0,
      labelColor: '#141413',
    }),
  },
  {
    id: 'riso-duotone',
    name: 'Riso Tint',
    useFor: 'Layered soy-ink poster tags with playful offset colour',
    themed: false,
    patch: () => ({
      ...BASE,
      fillColor: '#5ec8e5',
      strokeColor: '#0078bf',
      strokeWidth: 1.5,
      shadow: true,
      shadowColor: '#ffe800',
      shadowBlur: 0,
      opacity: 0.9,
      labelColor: '#081226',
    }),
  },
  {
    id: 'gallery-matte',
    name: 'Gallery Matte',
    useFor: 'Archival frames, certificates and quiet quote plaques',
    themed: false,
    patch: () => ({
      ...BASE,
      fillColor: '#f4f1ea',
      strokeColor: '#d5cfc2',
      strokeWidth: 1.5,
      shadow: true,
      shadowColor: 'rgba(20, 20, 19, 0.12)',
      shadowBlur: 24,
      labelColor: '#1e1f22',
    }),
  },
  {
    id: 'cobalt-acid',
    name: 'Cobalt Acid',
    useFor: 'High-voltage event pills and bold announcement cards',
    themed: false,
    patch: () => ({
      ...BASE,
      fillType: 'linear-gradient',
      fillColor: '#0038a8',
      gradientColor2: '#0052e0',
      gradientAngle: 135,
      strokeColor: '#ccff00',
      strokeWidth: 2,
      shadow: true,
      shadowColor: 'rgba(0, 56, 168, 0.35)',
      shadowBlur: 18,
      labelColor: '#ffffff',
    }),
  },

  /* ── Row 5 — Poster & Tactile ─────────────────────────────────────────────────────────────── */
  {
    id: 'sunset-wash',
    name: 'Sunset Wash',
    useFor: 'Creative promo ribbons and vibrant hero feature cards',
    themed: false,
    patch: () => ({
      ...BASE,
      fillType: 'linear-gradient',
      fillColor: '#d93848',
      gradientColor2: '#8a2be2',
      gradientAngle: 135,
      strokeColor: 'rgba(255, 255, 255, 0.45)',
      strokeWidth: 0,
      glow: true,
      glowColor: 'rgba(217, 56, 72, 0.45)',
      glowSize: 16,
      labelColor: '#ffffff',
    }),
  },
  {
    id: 'velvet-plum',
    name: 'Velvet Plum',
    useFor: 'Gala invitations, VIP badges and warm luxury dark cards',
    themed: false,
    patch: () => ({
      ...BASE,
      fillType: 'linear-gradient',
      fillColor: '#2b142e',
      gradientColor2: '#170b1c',
      gradientAngle: 160,
      strokeColor: '#c9a46c',
      strokeWidth: 1.5,
      shadow: true,
      shadowColor: 'rgba(14, 6, 18, 0.50)',
      shadowBlur: 24,
      labelColor: '#faf4ea',
    }),
  },
  {
    id: 'cherry-capsule',
    name: 'Cherry Pill',
    useFor: 'Primary action buttons, event CTAs and festive sale tags',
    themed: false,
    patch: () => ({
      ...BASE,
      fillType: 'linear-gradient',
      fillColor: '#e11d48',
      gradientColor2: '#9f1239',
      gradientAngle: 180,
      strokeColor: 'rgba(255, 255, 255, 0.35)',
      strokeWidth: 1,
      shadow: true,
      shadowColor: 'rgba(159, 18, 57, 0.32)',
      shadowBlur: 16,
      labelColor: '#ffffff',
    }),
  },
  {
    id: 'dotted-ticket',
    name: 'Dotted Ticket',
    useFor: 'Coupons, admission passes and friendly notice stamps',
    themed: true,
    patch: (scheme) => ({
      ...BASE,
      fillColor: mixHex('#ffffff', scheme.primary, 0.09),
      strokeColor: scheme.primary,
      strokeWidth: 1.5,
      strokeDash: 'dotted',
      shadow: true,
      shadowColor: alpha(scheme.primary, 0.14),
      shadowBlur: 10,
      labelColor: scheme.dark,
    }),
  },
];

export const presetById = (id: string) => SHAPE_PRESETS.find((preset) => preset.id === id);

/** The scheme a document is drawn in, falling back the way every other reader does. */
export const schemeFor = (id: string | undefined): ColorScheme =>
  COLOR_SCHEMES.find((scheme) => scheme.id === id) ?? COLOR_SCHEMES[0];

/** What the gallery swatch paints. One function, so a swatch cannot disagree with what the press does. */
export const presetSwatch = (patch: ShapePresetPatch): React.CSSProperties => {
  const background =
    patch.fillType === 'linear-gradient'
      ? `linear-gradient(${patch.gradientAngle}deg, ${patch.fillColor}, ${patch.gradientColor2})`
      : patch.fillColor;
  const shadow = patch.shadow
    ? `drop-shadow(3px 4px ${patch.shadowBlur}px ${patch.shadowColor})`
    : undefined;
  const glow = !patch.shadow && patch.glow
    ? `drop-shadow(0 0 ${patch.glowSize}px ${patch.glowColor})`
    : undefined;
  return {
    background,
    borderStyle: patch.strokeDash === 'dashed' ? 'dashed' : patch.strokeDash === 'dotted' ? 'dotted' : 'solid',
    borderWidth: patch.strokeWidth > 0 ? Math.min(3, Math.max(1, patch.strokeWidth)) : 0,
    borderColor: patch.strokeColor,
    filter: shadow ?? glow,
    opacity: patch.opacity,
  };
};

/**
 * The visual fields a preset is required to name.
 *
 * `check:shape-presets` reads this against `SHAPE_PRESETS` and against `BASE`'s own keys, so a preset that
 * forgets a field — and a `BASE` that grows a field nobody overlays — is a failed check rather than a style
 * that half-applies.
 */
export const PRESET_FIELDS = Object.keys(BASE) as (keyof ShapePresetPatch)[];

/** Convenience for the panel: the patch as `Partial<ShapeElement>`, which is what `updateElement` takes. */
export const asShapePatch = (patch: ShapePresetPatch): Partial<ShapeElement> => ({ ...patch });

/**
 * Map a ShapePresetPatch onto a TextElement's dedicated box-frame fields so applying a card/pill
 * preset never collides with glyph `shadow` / `textFillType` or triggers `fitTextBoxToEffects`.
 */
export const asTextBoxPatch = (
  patch: ShapePresetPatch,
  options?: { preserveTextColor?: boolean }
): Partial<TextElement> => ({
  boxFillType: patch.fillType === 'linear-gradient' ? 'linear-gradient' : 'solid',
  backgroundColor: patch.fillColor,
  boxGradientColor2: patch.gradientColor2,
  boxGradientAngle: patch.gradientAngle,
  borderColor: patch.strokeColor,
  borderWidth: patch.strokeWidth,
  borderStyle: patch.strokeDash,
  boxShadow: patch.shadow,
  boxShadowColor: patch.shadowColor,
  boxShadowBlur: patch.shadowBlur,
  boxGlow: patch.glow,
  boxGlowColor: patch.glowColor,
  boxGlowSize: patch.glowSize,
  opacity: patch.opacity,
  blendMode: patch.blendMode,
  ...(options?.preserveTextColor ? {} : { color: patch.labelColor }),
});
