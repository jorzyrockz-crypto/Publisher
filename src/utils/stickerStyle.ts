import type { ImageElement } from '../types/publisher';

/**
 * What makes an image a sticker, and what a sticker is painted with.
 *
 * Both used to be spelled where they were needed. The *test* — "is this image in sticker mode" — was written out
 * in the screen renderer, the exporter, `imageFit`, the template frame normaliser, the Inspector's two image
 * cards, the drawer and the canvas bar, and the last two had quietly drifted: they asked `isSticker` alone,
 * while the renderers (and the Inspector) also count `effectPreset === 'sticker'`. That is the flag the Picture panel's **Sticker** look and
 * a collage's stickers set without ever setting `isSticker`, so such a picture was painted as a die-cut sticker,
 * given the Sticker Studio card on the right, and given the *Picture* panel on the left — whose frame and
 * outline controls do nothing in sticker mode — and no sticker controls at all.
 *
 * The *values* had the same problem in a smaller way: the renderers' fallbacks (`?? 5`, `|| '#ffffff'`,
 * `|| '#4f46e5'`, …) are the only definition of what an unset field looks like, and a control that shows the
 * stored field instead of the painted one shows `undefined` over a 5 px white rim. This is that definition,
 * once, and both renderers and the drawer's sticker panel read it.
 */

/** Sticker mode — either flag. The screen renderer, the exporter, the drawer and the canvas bar all ask this. */
export const isStickerImage = (el: { isSticker?: boolean; effectPreset?: string }): boolean =>
  Boolean(el.isSticker) || el.effectPreset === 'sticker';

export type StickerFinish = NonNullable<ImageElement['stickerFinish']>;

/** What an unset sticker field is painted as. */
export const STICKER_DEFAULTS = {
  outlineWidth: 5,
  outlineColour: '#ffffff',
  ringWidth: 0,
  ringColour: '#4f46e5',
  finish: 'matte' as StickerFinish,
  glowColour: '#38bdf8',
} as const;

/** The width a ring takes when it is switched on, the way the Inspector's checkbox did. */
export const STICKER_RING_ON_WIDTH = 4;

export interface StickerPaint {
  /** The die-cut rim, in px. 0 is no rim. */
  outlineWidth: number;
  outlineColour: string;
  /** A second ring outside the rim, in px. 0 is no ring. */
  ringWidth: number;
  ringColour: string;
  finish: StickerFinish;
  /** The neon finish's glow — read only when `finish` is `neon`. */
  glowColour: string;
}

type StickerFields = Pick<
  ImageElement,
  | 'stickerOutlineWidth'
  | 'stickerOutlineColor'
  | 'stickerOutlineWidth2'
  | 'stickerOutlineColor2'
  | 'stickerFinish'
  | 'stickerGlowColor'
>;

/**
 * A sticker as it is *painted*. `??` for the two widths, because 0 is a real answer ("no rim") that must not
 * fall through to the default; `||` for the colours and the finish, because an empty string is not one.
 */
export const stickerPaint = (el: StickerFields): StickerPaint => ({
  outlineWidth: el.stickerOutlineWidth ?? STICKER_DEFAULTS.outlineWidth,
  outlineColour: el.stickerOutlineColor || STICKER_DEFAULTS.outlineColour,
  ringWidth: el.stickerOutlineWidth2 ?? STICKER_DEFAULTS.ringWidth,
  ringColour: el.stickerOutlineColor2 || STICKER_DEFAULTS.ringColour,
  finish: el.stickerFinish || STICKER_DEFAULTS.finish,
  glowColour: el.stickerGlowColor || STICKER_DEFAULTS.glowColour,
});

/** The four rim presets, as the Inspector's card had them. */
export const STICKER_OUTLINE_PRESETS = [
  { label: 'None', width: 0 },
  { label: 'Thin', width: 3 },
  { label: 'Classic', width: 6 },
  { label: 'Bold', width: 10 },
] as const;

/** One-press rim colours: white and cream are the die-cut look, the rest are the ones a sticker sheet uses. */
export const STICKER_OUTLINE_SWATCHES = ['#ffffff', '#fef3c7', '#0f172a', '#f59e0b', '#ec4899', '#38bdf8'] as const;

export const STICKER_FINISHES: readonly { id: StickerFinish; label: string }[] = [
  { id: 'matte', label: 'Matte' },
  { id: 'glossy', label: 'Glossy' },
  { id: 'puffy', label: 'Puffy 3D' },
  { id: 'neon', label: 'Neon' },
];

/** The tilts a sticker is peeled at. Any other angle is the drawer's Rotation field. */
export const STICKER_PEEL_ANGLES = [-12, -6, 0, 6, 12] as const;

/**
 * A new rim colour. A colour on a sticker with no rim is a rim nobody can see — the Inspector's swatches wrote
 * the colour and nothing changed on the page — so when no rim is painted, the pick brings the default width
 * with it. Text does the same for a stroke and a border.
 */
export const stickerOutlineColourPatch = (el: StickerFields, hex: string): Partial<ImageElement> => ({
  stickerOutlineColor: hex,
  ...(stickerPaint(el).outlineWidth <= 0 ? { stickerOutlineWidth: STICKER_DEFAULTS.outlineWidth } : {}),
});

/**
 * The light does not turn when the picture does.
 *
 * The screen paints a sticker's soft shadow as a CSS `drop-shadow` on the very `<img>` that carries the picture's
 * flip, and the Glossy sheen as a gradient on a layer that is turned with it. CSS applies a filter, or a gradient,
 * in the element's own coordinates *before* the element's transform — measured in Chromium, a `drop-shadow(0 20px)`
 * on a `scaleY(-1)` element lands above it, as it does on `rotate(180deg)`. Left alone, Flip V would carry the shadow
 * from under the sticker to over it, and Flip H would make the sheen shine from the top-right.
 *
 * The exporter has no such problem: a canvas shadow offset is not transformed (measured: under `scale(1, -1)` a
 * downward offset still falls down), and it paints no sheen. These put the screen where the export already is, so a
 * flipped sticker is lit from the same place in both.
 */

/** Where the sheen's light comes from, as a CSS linear-gradient angle: the top-left, as the panel has always drawn it. */
export const STICKER_SHEEN_ANGLE = 125;

/** The offset, in px, to write into the sticker's soft `drop-shadow` so that it still falls down the page once the picture is flipped. */
export const stickerShadowDrop = (distance: number, flipV?: boolean): number => (flipV ? -distance : distance);

/**
 * The gradient angle that looks like `angle` once the layer it is painted on has been mirrored. A mirror reverses the
 * gradient's direction vector (sin a, −cos a) across its axis, and mirroring the layer again puts it back; so the
 * angle to paint is the mirror of the angle to see: a left-right mirror turns a into −a, a top-bottom one into
 * 180° − a, and both into a + 180°.
 */
export const mirroredGradientAngle = (angle: number, flipH?: boolean, flipV?: boolean): number => {
  const turned = flipH && flipV ? angle + 180 : flipH ? -angle : flipV ? 180 - angle : angle;
  return ((turned % 360) + 360) % 360;
};
