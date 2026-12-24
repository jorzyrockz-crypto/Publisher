import type { WordArtCustomConfig } from './publisher';

/** The WordArt settings that are a colour, so the panel can be pointed at one of them. */
export type WordArtColourKey =
  | 'fillColor1'
  | 'fillColor2'
  | 'fillColor3'
  | 'strokeColor'
  | 'outerStrokeColor'
  | 'extrusionColor'
  | 'shadowColor'
  | 'glowColor'
  | 'backdropColor';

export const WORDART_COLOUR_KEYS: WordArtColourKey[] = [
  'fillColor1',
  'fillColor2',
  'fillColor3',
  'strokeColor',
  'outerStrokeColor',
  'extrusionColor',
  'shadowColor',
  'glowColor',
  'backdropColor',
];

/**
 * A text box can be coloured three ways from its bar — the letters (`fill`), the box behind them (`highlight`) and
 * an outline (`stroke`) — and three more from its Effects and Frame cards in the drawer:
 *
 *   · `effect` — the accent of a Lift, Echo, Splice, Neon or Fire (`textEffectColor`);
 *   · `shadow` — the Shadow effect's own colour (`shadowColor`, which the painter reads before the accent);
 *   · `border` — the frame's border (`borderColor`).
 *
 * Each is a field of its own, so each is a role of its own: pointing "Shadow" at `effect` would have written
 * `textEffectColor`, which a Shadow with a `shadowColor` of its own never reads — a swatch that looks live and
 * changes nothing. The same lesson as the shape roles below.
 */
/**
 * `gradientEnd` is the second stop of a two-stop ramp (`textGradientColor2`) — the same story as the shape's
 * `gradientEnd`: a field of its own, so a role of its own, and never pointed at `fill` where a pick would write
 * `color` and move the wrong end of the ramp.
 */
export type TextColourRole = 'fill' | 'highlight' | 'stroke' | 'effect' | 'shadow' | 'border' | 'gradientEnd';
/**
 * `fill` and `stroke` are the paint and the frame and are what a shape's own colour card offers. `patternInk`,
 * `patternGround` and `label` are the other colours a shape can carry — a pattern's ink, the ground beneath it,
 * and the text in the middle — and they are named separately because the panel must write three different
 * fields. Pointing "Pattern ink" at `fill` would have written `fillColor` and quietly done nothing visible.
 *
 * `gradientEnd` (the second stop of a gradient fill, `gradientColor2`) and `glow` (the outer glow's colour,
 * `glowColor`) are the same story: each is a field of its own, so each is a role of its own.
 */
export type ShapeColourRole =
  | 'fill'
  | 'stroke'
  | 'gradientEnd'
  | 'patternInk'
  | 'patternGround'
  | 'patternGround2'
  | 'label'
  | 'glow';

/**
 * A picture has two colours, both of them its BorderArt frame: the frame itself and the accent a two-tone
 * frame draws with. They are separate roles because they are separate fields, and because framing a batch is
 * usually "same accent, different frames".
 */
export type ImageColourRole =
  | 'frame'
  | 'accent'
  | 'border'
  | 'shadow'
  | 'duotoneDark'
  | 'duotoneLight';

export const IMAGE_COLOUR_ROLES: { id: ImageColourRole; label: string; glyph: string }[] = [
  { id: 'frame', label: 'Frame', glyph: '▢' },
  { id: 'accent', label: 'Accent', glyph: '◈' },
  { id: 'border', label: 'Outline', glyph: '▤' },
  { id: 'shadow', label: 'Shadow', glyph: '◐' },
  { id: 'duotoneDark', label: 'Duotone shadow', glyph: '◑' },
  { id: 'duotoneLight', label: 'Duotone light', glyph: '◒' },
];

/**
 * A sticker has three colours, and each is a field of its own — the lesson of the shape and text roles above:
 *
 *   · `outline` — the die-cut rim that hugs the artwork (`stickerOutlineColor`);
 *   · `ring`    — the second ring outside it (`stickerOutlineColor2`);
 *   · `glow`    — the neon finish's glow (`stickerGlowColor`).
 *
 * They are not `ImageColourRole`s. `frame` and `accent` colour a picture's BorderArt, which a sticker never
 * draws — it is frameless — so pointing "Outline" at `frame` would have written `borderArtColor`, a field the
 * sticker painters do not read: a swatch that looks live and changes nothing.
 */
export type StickerColourRole = 'outline' | 'ring' | 'glow';

/** A table names its own colours; a QR code has an ink and a paper. */
export type TableColourRole = 'headerBg' | 'altRowBg' | 'borderColor';
export type QrColourRole = 'fgColor' | 'bgColor';

export const TABLE_COLOUR_ROLES: { id: TableColourRole; label: string; glyph: string }[] = [
  { id: 'headerBg', label: 'Header', glyph: '▤' },
  { id: 'altRowBg', label: 'Alt row', glyph: '▥' },
  { id: 'borderColor', label: 'Border', glyph: '▢' },
];

export const QR_COLOUR_ROLES: { id: QrColourRole; label: string; glyph: string }[] = [
  { id: 'fgColor', label: 'Ink', glyph: '◼' },
  { id: 'bgColor', label: 'Paper', glyph: '▢' },
];

export const ROLE_LABELS: Record<
  TextColourRole | ShapeColourRole | TableColourRole | QrColourRole | ImageColourRole | StickerColourRole,
  string
> = {
  fill: 'Fill',
  highlight: 'Highlight',
  stroke: 'Stroke',
  effect: 'Effect',
  shadow: 'Shadow',
  border: 'Border',
  gradientEnd: 'Gradient end',
  patternInk: 'Pattern ink',
  patternGround: 'Pattern ground',
  patternGround2: 'Ground 2',
  label: 'Label',
  glow: 'Glow',
  headerBg: 'Header',
  altRowBg: 'Alt row',
  borderColor: 'Border',
  fgColor: 'Ink',
  bgColor: 'Paper',
  frame: 'Frame',
  accent: 'Accent',
  outline: 'Outline',
  ring: 'Ring',
  duotoneDark: 'Duotone shadow',
  duotoneLight: 'Duotone light',
};

/**
 * What the Smart Colour panel is open *on*.
 *
 * A colour needs a subject — a fill, a rim, a page — and the subject has to survive the round trip
 * through the drawer. The request therefore names the thing *and* the role, and the panel looks the
 * element up again when it renders: the value it shows and the value it writes are always the ones in
 * the document, never a snapshot taken when the button was pressed.
 *
 * The role is part of the request rather than local state so that switching between Fill and Frame is
 * the same act as opening the panel on Frame — one path, no panel that can disagree with its subject.
 */
export type ColourControlRequest =
  | { kind: 'page-fill'; label: string }
  /**
   * The ink a page's seamless pattern is drawn in.
   *
   * It is a role of its own and not `page-fill` because it writes a different field — `backgroundPattern.color`,
   * not `backgroundColor` — and a panel that showed the page fill under the name "Pattern ink" would have looked
   * live and painted nothing. The same lesson as the shape's `patternInk`.
   */
  | { kind: 'page-pattern-ink'; label: string }
  | { kind: 'shape'; label: string; elementId: string; role: ShapeColourRole }
  | { kind: 'text'; label: string; elementId: string; role: TextColourRole }
  | { kind: 'wordart'; label: string; elementId: string; key: WordArtColourKey }
  | { kind: 'table'; label: string; elementId: string; role: TableColourRole }
  | { kind: 'qr'; label: string; elementId: string; role: QrColourRole }
  | { kind: 'image'; label: string; elementId: string; role: ImageColourRole }
  | { kind: 'sticker'; label: string; elementId: string; role: StickerColourRole }
  /**
   * One colour of a sticker's own artwork, when it is an SVG. `from` is the hex it has *now*: every pick replaces
   * it everywhere it appears in the art and the panel then follows the colour to its new value, so a second pick
   * replaces the first pick rather than a colour that is no longer there.
   */
  | { kind: 'artwork'; label: string; elementId: string; from: string };

export const wordArtColourPatch = (key: WordArtColourKey, hex: string): WordArtCustomConfig =>
  ({ [key]: hex }) as WordArtCustomConfig;
