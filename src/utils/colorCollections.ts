/**
 * What a curated colour or gradient *does*, per role.
 *
 * `constants/colorCollections.ts` is the catalogue; this is the rule. The split matters because the catalogue has to
 * stay importable from a data script with no React in sight, and the rule needs the colour maths and the element
 * types.
 *
 * ## One request, one answer
 *
 * The panel is open on a `ColourControlRequest`, and the interesting question is not "which hex" but **"can this
 * thing be a gradient at all, and if so which fields does one click have to write?"** That answer lives here so the
 * panel does not carry a nine-branch `switch`, and so a new role is one line rather than a component edit.
 *
 * | request | gradient? | fields a gradient writes |
 * |---|---|---|
 * | `shape` · `fill` | yes | `fillType`, `fillColor`, `gradientColor2`, `gradientAngle` |
 * | `shape` · `patternGround` | yes | `patternBgType`, `patternBgColor`, `patternBgColor2`, `patternBgAngle` |
 * | `page-fill` | yes | the page's `backgroundGradient` (`color1`, `color2`, `angle`) |
 * | everything else | no | — |
 *
 * `gradientEnd` is the one that looks like it should be a gradient and is not: it *is* the second stop of the fill's
 * gradient, so offering it a gradient would be offering a gradient inside a gradient. The rest — stroke, ink, label,
 * glow, a table's cell, a QR's paper, a WordArt rim — are single colours by nature.
 *
 * ## Contrast
 *
 * A curated set is fixed on purpose: a Pastel swatch is that hex or the set is a lie. But `#FFD6E0` as body text on
 * white is unreadable, so the panel nudges it — and only for the two targets where legibility is the whole job:
 *
 *   · `text`   — at least 4.5:1 against the surface (WCAG AA for body text);
 *   · `stroke` — at least 1.8:1, because a hairline only has to be *seen*;
 *   · `fill` and `background` — left exactly as curated (a fill is a shape, not a word);
 *   · `gradientEnd` — left exactly as curated.
 *
 * `fill` is the interesting one. "Do not mutate the palette" and "keep the colour readable" are in tension, and the
 * resolution is that a fill's contrast is a *badge*, not a rewrite: `buildCollectionSwatches` still measures it and
 * marks the swatch, so the panel can say 1.2:1 and let the person decide. Silence would be worse than either.
 */
import {
  COLOR_COLLECTIONS,
  GRADIENT_PRESETS,
  gradientCss,
  type ColorCollection,
  type GradientPreset,
} from '../constants/colorCollections';
import { contrastRatio, ensureContrast, type ColorTarget, type Swatch } from './documentPalette';
import type { ColourControlRequest } from '../types/colourControl';
import type { PageBackgroundGradient, PublisherElement } from '../types/publisher';

/* ------------------------------------------------------------------ */
/* Which requests take a gradient                                     */
/* ------------------------------------------------------------------ */

/** The requests that have a two-stop gradient of their own, and the field each one's second stop is called. */
export type GradientCapableRequest =
  | { kind: 'shape'; role: 'fill' | 'patternGround' }
  | { kind: 'page-fill' };

/**
 * True when this request can be painted with a gradient.
 *
 * Written as a type guard so the panel's gradient branch narrows rather than casting, and so a request that is not in
 * the union is a compile error the day it is added rather than a silent "no gradient here".
 */
export function takesGradient(request: ColourControlRequest): request is Extract<ColourControlRequest, GradientCapableRequest> {
  if (request.kind === 'page-fill') return true;
  return request.kind === 'shape' && (request.role === 'fill' || request.role === 'patternGround');
}

/**
 * True when the panel should offer the Gradients pill at all.
 *
 * Wider than `takesGradient` by one: a WordArt's *face* is a two-stop gradient (`fillMode`, `fillColor1/2`,
 * `fillAngle`), and the panel is opened on one of its two stops rather than on "the face", so the type guard above
 * cannot name it — it is a key, not a role. A key of `fillColor1` or `fillColor2` is the face; the rim, keyline,
 * block and shadow are single colours and get no pill.
 */
export const showsGradients = (request: ColourControlRequest): boolean =>
  takesGradient(request) || (request.kind === 'wordart' && (request.key === 'fillColor1' || request.key === 'fillColor2'));

/**
 * Which roles the panel must *not* offer the Gradients pill for, stated by name.
 *
 * The complement of `takesGradient`, spelled out so the gate can hold both halves: a role added to a union without a
 * decision here is a role that silently loses the pill.
 */
export const SINGLE_COLOUR_ROLES = [
  'stroke',
  'gradientEnd',
  'patternInk',
  'patternGround2',
  'label',
  'glow',
  'highlight',
  'effect',
  'shadow',
  'border',
  'headerBg',
  'altRowBg',
  'borderColor',
  'fgColor',
  'bgColor',
  'frame',
  'accent',
  'outline',
  'ring',
  'page-pattern-ink',
  'artwork',
] as const;

/* ------------------------------------------------------------------ */
/* The patch a click writes                                           */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Swatches                                                           */
/* ------------------------------------------------------------------ */

/**
 * A curated set, scored for the role it is about to land on.
 *
 * The contrast rules are the table in this file's header. `fill` gets the exact hex and a measured `ratio`; `text` and
 * `stroke` get a nudged hex and `adjusted: true` when the nudge moved it; `background` and `gradientEnd` stay exact.
 *
 * Returns every swatch in the order the catalogue lists them — never drops one. A curated set with holes in it is a
 * set nobody can trust ("Pastel is seven colours today?"), and the target-based filtering the mined palettes do would
 * be exactly that: on a white page, four of the eight Pastels fail as *text* and would vanish, leaving a strip that
 * is no longer the Pastel strip. The `adjusted` flag and the badge tell the truth instead.
 */
export function buildCollectionSwatches(
  collection: Pick<ColorCollection, 'colors'>,
  target: ColorTarget,
  surface: string
): Swatch[] {
  return collection.colors.map((hex) => {
    const ratio = contrastRatio(hex, surface);
    if (target === 'text') {
      const floor = 4.5;
      if (ratio >= floor) return { hex, ratio };
      const fixed = ensureContrast(hex, surface, floor);
      return { hex: fixed, ratio: contrastRatio(fixed, surface), adjusted: true };
    }
    if (target === 'stroke') {
      const floor = 1.8;
      if (ratio >= floor) return { hex, ratio };
      const fixed = ensureContrast(hex, surface, floor);
      return { hex: fixed, ratio: contrastRatio(fixed, surface), adjusted: true };
    }
    // fill, background and gradientEnd: the curated hex, exactly, with its measurement beside it.
    return { hex, ratio };
  });
}

/** True when a set's swatches were nudged for this target — the panel says so above the strip. */
export const collectionAdjusts = (target: ColorTarget): boolean => target === 'text' || target === 'stroke';

/* ------------------------------------------------------------------ */
/* What is painted now                                                */
/* ------------------------------------------------------------------ */

/**
 * The colour fields of whatever is being coloured — an element, or a page.
 *
 * Structural on purpose: a shape, a text box and a page all fit, because the question these helpers answer is "which
 * of the fields I know about does this thing carry", not "what type is it".
 */
export interface PaintFields {
  fillType?: string;
  fillColor?: string;
  gradientColor2?: string;
  gradientAngle?: number;
  patternBgType?: string;
  patternBgColor?: string;
  patternBgColor2?: string;
  patternBgAngle?: number;
  fillMode?: string;
  fillColor1?: string;
  fillColor2?: string;
  fillAngle?: number;
}

const same = (a: string | undefined, b: string | undefined) =>
  Boolean(a && b) && a!.toLowerCase() === b!.toLowerCase();

/** Which of the two painted fills the request means — `null` for the roles that carry neither. */
type PaintSlot = 'fill' | 'patternGround' | 'wordArtFill';

export function paintSlot(request: ColourControlRequest): PaintSlot | null {
  if (request.kind === 'page-fill') return 'fill';
  if (request.kind === 'wordart') {
    // The WordArt face is the one WordArt colour that has a second stop: `fillColor1` → `fillColor2`, at `fillAngle`.
    return request.key === 'fillColor1' || request.key === 'fillColor2' ? 'wordArtFill' : null;
  }
  if (request.kind !== 'shape') return null;
  if (request.role === 'fill' || request.role === 'gradientEnd') return 'fill';
  if (request.role === 'patternGround' || request.role === 'patternGround2') return 'patternGround';
  return null;
}

/**
 * True when this request is a *stop* of a fill that can be a gradient.
 *
 * `takesGradient` asks "can one click paint a gradient here" — only a whole fill or ground qualifies. This asks the
 * narrower question a gradient *tile* needs answering: if the person presses one, which stop am I setting? A shape's
 * `gradientEnd` is not a gradient-capable role (it has no second stop of its own) but it is very much a gradient stop
 * of its fill, so pressing Ocean while the panel is open on End gives the fill an Ocean and this field its far end.
 */
export const isGradientStop = (request: ColourControlRequest): boolean =>
  (request.kind === 'shape' && request.role === 'gradientEnd') ||
  (request.kind === 'wordart' && request.key === 'fillColor2');

/** The element fields a gradient preset writes for a shape role — or `null` when the role has no gradient there. */
export function shapeGradientPatch(
  request: ColourControlRequest,
  preset: Pick<GradientPreset, 'from' | 'to' | 'angle'>
): Record<string, unknown> | null {
  if (request.kind !== 'shape') return null;
  switch (request.role) {
    case 'fill':
      return {
        fillType: 'linear-gradient',
        fillColor: preset.from,
        gradientColor2: preset.to,
        gradientAngle: preset.angle,
      };
    case 'gradientEnd':
      // A stop of the same gradient: the fill takes the preset's near end and this field its far one.
      return {
        fillType: 'linear-gradient',
        fillColor: preset.from,
        gradientColor2: preset.to,
        gradientAngle: preset.angle,
      };
    case 'patternGround':
      return {
        patternBgType: 'gradient',
        patternBgColor: preset.from,
        patternBgColor2: preset.to,
        patternBgAngle: preset.angle,
      };
    case 'patternGround2':
      return {
        patternBgType: 'gradient',
        patternBgColor: preset.from,
        patternBgColor2: preset.to,
        patternBgAngle: preset.angle,
      };
    default:
      return null;
  }
}

/** The WordArt config fields a gradient preset writes for the face. */
export function wordArtGradientPatch(preset: Pick<GradientPreset, 'from' | 'to' | 'angle'>): Record<string, unknown> {
  return { fillMode: 'gradient', fillColor1: preset.from, fillColor2: preset.to, fillAngle: preset.angle };
}

/** What a solid click writes when it has to take a field back out of gradient mode. */
export function shapeSolidPatch(request: ColourControlRequest, hex: string): Record<string, unknown> | null {
  if (request.kind !== 'shape') return null;
  if (request.role === 'fill' || request.role === 'gradientEnd') return { fillType: 'solid', fillColor: hex };
  if (request.role === 'patternGround' || request.role === 'patternGround2')
    return { patternBgType: 'solid', patternBgColor: hex };
  return null;
}

/**
 * The page's own gradient object for a preset — one field, so a page's writer commits once.
 *
 * The page keeps `backgroundColor` underneath the gradient (a gradient with a hole in it, or cleared later, has to
 * fall back to something), so a gradient click leaves the fill alone and writes only this.
 */
export function pageGradient(preset: Pick<GradientPreset, 'from' | 'to' | 'angle'>): PageBackgroundGradient {
  return { color1: preset.from, color2: preset.to, angle: preset.angle };
}

/** Which curated gradient — if any — is the paint right now. Both stops *and* the angle have to match. */
export function activeGradientPreset(
  request: ColourControlRequest,
  paint: PaintFields,
  pageGradientValue?: PageBackgroundGradient
): GradientPreset | undefined {
  const slot = paintSlot(request);
  if (!slot) return undefined;

  let from: string | undefined;
  let to: string | undefined;
  let angle: number;

  if (slot === 'fill' && request.kind === 'page-fill') {
    if (!pageGradientValue) return undefined;
    from = pageGradientValue.color1;
    to = pageGradientValue.color2;
    angle = pageGradientValue.angle;
  } else if (slot === 'patternGround') {
    if (paint.patternBgType !== 'gradient') return undefined;
    from = paint.patternBgColor;
    to = paint.patternBgColor2;
    angle = paint.patternBgAngle ?? 135;
  } else if (slot === 'wordArtFill') {
    if (paint.fillMode !== 'gradient') return undefined;
    from = paint.fillColor1;
    to = paint.fillColor2;
    // The WordArt presets' own gradients run top to bottom unless the config says otherwise.
    angle = paint.fillAngle ?? 180;
  } else {
    if (paint.fillType !== 'linear-gradient') return undefined;
    from = paint.fillColor;
    to = paint.gradientColor2;
    angle = paint.gradientAngle ?? 90;
  }

  return GRADIENT_PRESETS.find(
    (preset) => same(preset.from, from) && same(preset.to, to) && preset.angle === angle
  );
}

/**
 * The paint fields for a request, read off the thing it is open on.
 *
 * A page's gradient is not stored in element fields at all, so the page is unpacked into the same shape here rather
 * than making every caller special-case it. `fillType` is reported as `linear-gradient` only while the page actually
 * has one, so the panel highlights a solid page fill correctly after a gradient has been cleared.
 */
export function paintOf(
  request: ColourControlRequest,
  page: { backgroundColor?: string; backgroundGradient?: PageBackgroundGradient },
  element?: Record<string, unknown>
): PaintFields {
  if (request.kind === 'page-fill') {
    return page.backgroundGradient
      ? {
          fillType: 'linear-gradient',
          fillColor: page.backgroundGradient.color1,
          gradientColor2: page.backgroundGradient.color2,
          gradientAngle: page.backgroundGradient.angle,
        }
      : { fillType: 'solid', fillColor: page.backgroundColor };
  }
  return (element ?? {}) as PaintFields;
}

/** The WordArt frame that holds the face colours — `resolveWordArtConfig`'s answer, narrowed to the fields used here. */
export const wordArtPaint = (config: Record<string, unknown>): PaintFields => ({
  fillMode: config.fillMode as string | undefined,
  fillColor1: config.fillColor1 as string | undefined,
  fillColor2: config.fillColor2 as string | undefined,
  fillAngle: config.fillAngle as number | undefined,
});

export { gradientCss, GRADIENT_PRESETS, COLOR_COLLECTIONS };
export type { GradientPreset, ColorCollection };
