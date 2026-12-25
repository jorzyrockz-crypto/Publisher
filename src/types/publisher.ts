import type { CollageMeta } from '../utils/borderArtStyles';
import type { IMAGE_MASK_SHAPES } from '../utils/imageFrame';
import type { ThemeRole } from '../utils/themeLinks';
import type { CornerShape } from '../utils/cornerShape';

export type ElementType = 'text' | 'shape' | 'image' | 'table' | 'accent' | 'line' | 'qr' | 'connector';

export type ShapeType =
  | 'rectangle'
  | 'rounded-rect'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'banner'
  | 'callout'
  | 'arrow-right'
  | 'arrow-double'
  | 'heart'
  | 'diamond'
  | 'hexagon'
  | 'badge-burst'
  | 'parallelogram'
  | 'trapezoid'
  | 'pentagon'
  | 'cross'
  | 'cloud'
  | 'merged';

export type WordArtStyle =
  | 'none'
  | 'rainbow'
  | 'gold3d'
  | 'outline'
  | 'retro'
  | 'gradient-blue'
  | 'neon-glow'
  | 'chrome'
  | 'fire'
  | 'comic-pop'
  | 'emerald-3d'
  | 'sunset-gradient'
  | 'cinematic'
  | 'holographic'
  | 'varsity'
  | 'synth-chrome'
  | 'liquid-glass'
  | 'rose-gold'
  | 'cyber-acid'
  | 'obsidian-gold'
  | 'candy-gloss'
  // Poster stickers: a chunky gradient face inside a fat rounded white border, with the paper-lift
  // shadow that keeps the word readable over a busy collage.
  | 'sticker-royal'
  | 'sticker-forest'
  | 'sticker-coral'
  | 'sticker-teal'
  // Flat ink on a painted highlight — the brush-swipe and pastel-pill poster looks.
  | 'brush-sunshine'
  | 'brush-blush'
  | 'pill-highlight'
  | 'eco-champion'
  | 'eco-leaf'
  | 'wood-plank-action'
  | 'eco-ribbon'
  | 'forest-script-sticker'
  | 'trophy-gold'
  | 'fiesta-mosaic'
  | 'parchment-script'
  | 'folklore-wood'
  // The cartoon bubble sign: gradient face, fat white die-cut border, and a second, darker
  // keyline outside it — the school-banner lettering in the reference art.
  | 'cartoon-bubble-blue'
  | 'cartoon-bubble-pink'
  | 'cartoon-bubble-magenta'
  | 'cartoon-bubble-cyan'
  | 'cartoon-bubble-purple'
  | 'cartoon-body-black'
  | 'storybook-crayon'
  | 'fairytale-sparkle'
  | 'reading-nook-sage'
  | 'storytime-banner'
  | 'champs-basa-blue'
  | 'champs-kasadya-coral'
  | 'champs-gold-ribbon'
  | 'champs-level-emergent'
  | 'champs-level-beginning'
  | 'champs-level-transitional'
  | 'underwater-bubble'
  | 'cultural-hablon'
  | 'portfolio-editorial'
  | 'portfolio-indigo'
  // 8 premium editorial & display WordArt styles with paired Google Fonts.
  | 'retro-3d-extrude'
  | 'editorial-metallic-foil'
  | 'die-cut-sticker'
  | 'knockout-offset'
  | 'brutalist-block'
  | 'dual-neon-glow'
  | 'classic-letterpress'
  | 'warm-editorial-script'
  // 3 painted texture WordArt styles (editable text with procedural pigment/brush/chalk fills).
  | 'watercolor-wash'
  | 'acrylic-brush'
  | 'chalk-crayon'
  // 6 Buwan ng Wika heritage styles, drawn for the August celebration: maroon-and-gold serif,
  // bamboo ochre, the flag's tricolour, Inabel teal, Lora's metallic kalayaan gold and Capiz pearl.
  | 'wika-maroon-gold'
  | 'wika-bamboo-ochre'
  | 'wika-tricolor-fiesta'
  | 'wika-inabel-teal'
  | 'wika-kalayaan-gold'
  | 'wika-capiz-pearl';

/** The opening shapes, from the one list the renderers read. */
export type ImageMaskShape = (typeof IMAGE_MASK_SHAPES)[number];

export type BorderArtStyle =
  | 'none'
  | 'polaroid'
  | 'washi-tape'
  | 'filmstrip'
  | 'stamp-postage'
  | 'stars'
  | 'classic-frame'
  | 'double-gold'
  | 'art-deco'
  | 'dots-and-dashes'
  | 'certificate-leaf'
  | 'neon-frame'
  | 'stitched-scrapbook'
  | 'candy-stripe'
  | 'puffy-clay'
  | 'pastel-rainbow'
  | 'doodle-box'
  | 'dotted-double';

export type ImageEffectPreset =
  | 'none'
  | 'sticker'
  | 'clay'
  | 'cartoon'
  | 'animation'
  | 'retro-film'
  | 'duotone-pop'
  | 'line-art'
  | 'doodle';

export interface BaseElement {
  id: string;
  type: ElementType;
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // in degrees
  zIndex: number;
  locked?: boolean;
  visible?: boolean;
  groupId?: string;
  /** Clip this element to an arbitrary shape (path in its own local pixels). */
  clipPathD?: string;
  /** Frame the clip path was generated for, so later resizes scale it. */
  clipBaseWidth?: number;
  clipBaseHeight?: number;
  opacity?: number;
  flipH?: boolean;
  flipV?: boolean;
  blendMode?:
    | 'normal'
    | 'multiply'
    | 'screen'
    | 'overlay'
    | 'darken'
    | 'lighten'
    | 'soft-light'
    | 'hard-light'
    | 'color-dodge'
    | 'difference';
  collageMeta?: CollageMeta;
  /**
   * Which of this element's colour fields follow the document's colour scheme.
   *
   * `fillColor: 'primary'` means "this shape is the scheme's primary", so switching schemes recolours it;
   * a field absent from the map is bespoke and no switch will touch it. Raw hex is still stored on every field,
   * so the renderer, the exporter and older documents are unaffected. See `utils/themeLinks.ts`.
   */
  themeLinks?: Partial<Record<string, ThemeRole>>;
}

/**
 * A WordArt curve shape.
 *
 * `textCurve` is the underlying geometry — a signed percentage of a full turn — and it stays the thing
 * the layout and the exporter read. `curveType` is the *word* for it, because "arch up" is a decision
 * and "-35" is a number. `wave` is the one shape the arc cannot express: a sine along the line instead
 * of a circle under it, which `layoutText` builds separately.
 */
export type WordArtCurveType =
  | 'none'
  | 'arch-up'
  | 'arch-down'
  | 'wave'
  | 'circle'
  | 'angle'
  | 'rise'
  | 'flag';

/**
 * Universal WordArt overrides.
 *
 * A preset is a *seed*: it decides the fill, the rim, the depth, the light. This is the layer that lets
 * one headline keep the preset's clay and change its colour — the same 50-odd styles, editable, instead
 * of 50 styles you must choose between. Every field is optional and `undefined` means "whatever the
 * preset says", so a box with no `wordArtConfig` paints exactly as it did before this existed, and
 * deleting the object is the reset.
 *
 * `resolveWordArtConfig` seeds it from the preset; `resolveWordArtPaint` folds the overrides that *are*
 * set back into the paint the DOM and the exporter both use. See `docs/wordart-custom.md`.
 */
export interface WordArtCustomConfig {
  /** Solid face, or the preset's own gradient (recoloured). */
  fillMode?: 'solid' | 'gradient';
  /** First stop of the face — the whole face when `fillMode` is solid. */
  fillColor1?: string;
  /** Last stop of the gradient. */
  fillColor2?: string;
  /** Gradient angle in CSS degrees: 180 runs top→bottom. */
  fillAngle?: number;
  /** Linear or radial face gradient. */
  fillGradientType?: 'linear' | 'radial';
  /** Optional middle stop of the face gradient (3-colour face). */
  fillColor3?: string;
  /** The rim: the border that sits on the letters. Width is the width you see. */
  strokeColor?: string;
  strokeWidth?: number;
  /** The keyline outside the rim — a sticker's dark edge. */
  outerStrokeColor?: string;
  outerStrokeWidth?: number;
  /** Marching 3D block depth in pixels. 0 removes the extrusion. */
  extrusionDepth?: number;
  /** Direction the extrusion travels: 0° right, 90° down, 180° left, 270° up. */
  extrusionAngle?: number;
  /** Colour of the 3D block's far end; its near end is derived from it. */
  extrusionColor?: string;
  /** The cast shadow (or glow), added on top of the preset's own light. */
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetY?: number;
  /** Horizontal cast-shadow offset in pixels. */
  shadowOffsetX?: number;
  /** A second glow layer, added on top of the preset's light. */
  glowColor?: string;
  glowBlur?: number;
  /** Arc up, arc down, a wave, or flat. Unset means "whatever the preset wants". */
  curveType?: WordArtCurveType;
  /** Curve strength on the same 0–100 scale as the Curve control. */
  curveAmount?: number;
  /**
   * Hide the plate the preset paints behind the letters.
   *
   * A backdrop is part of a preset's artwork, not something a headline can be given: only the styles
   * that were drawn with one offer these keys (`wordArtHasBackdrop`). Everything here recolours,
   * resizes or removes that plate — it never adds one.
   */
  backdropHidden?: boolean;
  /** The plate's colour; unset keeps the preset's own. */
  backdropColor?: string;
  /** Multiplier on the preset's authored padding: 0.5 is tight, 2 is generous. */
  backdropSpread?: number;
  /** One plate per line, or one banner around the whole headline. */
  backdropScope?: 'line' | 'block';
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: '300' | 'normal' | '500' | '600' | 'bold' | '800' | '900';
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline' | 'line-through';
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  fontVariant?: 'normal' | 'small-caps';
  letterSpacing?: number;
  wordSpacing?: number;
  baselineShift?: number;
  textIndent?: number;
  textStrokeWidth?: number;
  textStrokeColor?: string;
  shadow?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  color: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none';
  borderRadius?: number;
  /** Optional box-frame gradient (distinct from glyph `textFillType`). */
  boxFillType?: 'solid' | 'linear-gradient';
  boxGradientColor2?: string;
  boxGradientAngle?: number;
  /** Optional box-frame shadow & glow (distinct from glyph `shadow` / `textEffect`). */
  boxShadow?: boolean;
  boxShadowColor?: string;
  boxShadowBlur?: number;
  boxGlow?: boolean;
  boxGlowColor?: string;
  boxGlowSize?: number;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  verticalAlign: 'top' | 'middle' | 'bottom';
  columns: 1 | 2 | 3;
  columnGap: number;
  lineHeight: number;
  padding: number;
  /** Optional per-side inside margins (px). When omitted, falls back to uniform `padding`. */
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  /**
   * How much of `padding` was added to make room for the text effect's paint (shadows, glows,
   * extrusions). Kept separately so the box can shrink back when the effect is removed.
   */
  effectInset?: number;
  /**
   * The part of `effectInset` the layout treats as room around the type rather than as padding: a straight
   * block is set down by it and a curve is shaped from the padding without it, so the letters stay where they
   * were when the box grows for an effect. `fitTextBoxToEffects` writes it. A box saved before this field
   * existed has none and is laid out exactly as it always was — setting the type of every saved WordArt
   * headline down by its inset would have changed the document.
   */
  effectRoom?: number;
  isWordArt?: boolean;
  wordArtStyle?: WordArtStyle;
  dropCap?: boolean;
  linkedNextId?: string | null;
  /** Paragraph-level list rendering. */
  listStyle?: 'none' | 'bullet' | 'number';
  listIndent?: number;
  hangingIndent?: number;
  /** Tab stops measured from the column's left edge. */
  tabStops?: number[];
  tabLeader?: 'none' | 'dot' | 'dash' | 'line';
  /** Marker colour applied behind the glyphs. */
  highlightColor?: string;
  /** Shrink type until the block fits instead of clipping silently. */
  autoFit?: 'none' | 'shrink';
  /** Resizing the frame scales/rewraps the type instead of clipping it (default). */
  autoSizeText?: boolean;
  hyphenate?: boolean;
  /** Kerning + optional ligatures. */
  kerning?: boolean;
  ligatures?: boolean;
  /** Whole-box script treatment (a raised `st`/`th`), since runs are not styled. */
  script?: 'normal' | 'super' | 'sub';
  textFillType?: 'solid' | 'gradient';
  textGradientColor2?: string;
  textGradientAngle?: number;
  /** Quick style tag, used by "restyle all with this style". */
  textStyleId?: string;
  /**
   * What job this text does in the document, so a font scheme can restyle it by role instead of by
   * guesswork. Unset means "infer it" — `inferFontRole` reads the style tag, the size and the font.
   * See `docs/font-schemes-plan.md`.
   */
  fontRole?: FontRole;
  /** Canva-style text effect (shadow, lift, hollow, neon, fire, glitch...). */
  textEffect?: 'none' | 'shadow' | 'lift' | 'outline' | 'hollow' | 'echo' | 'splice' | 'neon' | 'fire' | 'glitch';
  textEffectColor?: string;
  /** Curved text: -100 (trough) .. 100 (full ring). */
  textCurve?: number;
  /** WordArt overrides. Undefined means "paint exactly as the preset says". */
  wordArtConfig?: WordArtCustomConfig;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeType: ShapeType;
  fillColor: string;
  fillType?: 'solid' | 'linear-gradient' | 'pattern';
  gradientColor2?: string;
  gradientAngle?: number;
  // Pattern fill fields (fillType === 'pattern')
  patternType?: BackgroundPatternType;
  patternColor?: string;      // pattern ink color
  patternBgColor?: string;    // pattern background color (or gradient color 1)
  patternBgType?: 'solid' | 'gradient';
  patternBgColor2?: string;   // pattern gradient color 2
  patternBgAngle?: number;    // pattern gradient angle
  patternScale?: number;      // tile size in px (10–80)
  patternOpacity?: number;    // 0.05–1
  strokeColor: string;
  strokeWidth: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  cornerRadius?: number;
  /**
   * Per-corner rounding, when the Corners panel has been used on this shape.
   *
   * Wins over `cornerRadius` and `adjustValue` — the two older spellings, which stay readable so a saved document
   * draws exactly as it did. Only `rectangle` and `rounded-rect` have corners to round; see `utils/cornerShape.ts`.
   */
  cornerShape?: CornerShape;
  adjustValue?: number; // PowerPoint yellow handle morph parameter (0 to 1)
  waveEdge?: 'none' | 'top' | 'bottom' | 'left' | 'right';
  waveAmplitude?: number;
  waveFrequency?: number;
  mergeOp?: 'union' | 'combine' | 'subtract' | 'intersect';
  /** Boolean result baked into a single path (merged-local coordinates). */
  mergedPath?: string;
  /** Frame the merged path was generated for, so later resizes scale it. */
  mergedBaseWidth?: number;
  mergedBaseHeight?: number;
  mergedParts?: {
    d: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
  }[];
  shadow?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  glow?: boolean;
  glowColor?: string;
  glowSize?: number;
  label?: string;
  labelColor?: string;
  labelFontSize?: number;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  alt?: string;
  aspectRatioLocked?: boolean;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  borderArt?: BorderArtStyle;
  /**
   * Per-corner rounding of the frame, when the Corners panel has been used on this picture.
   *
   * A picture had no way to choose a radius before this: `maskShape: 'rounded'` painted a hard-coded 24 px, and
   * `borderRadius` was read by three renderers that each did something different with it. This is the field that
   * settles it; see `imageCornerShape` in `utils/cornerShape.ts`.
   */
  cornerShape?: CornerShape;
  borderArtColor?: string;
  borderArtColor2?: string;
  borderArtWidth?: number;
  borderArtPadding?: number;
  borderArtCaption?: string;
  effectPreset?: ImageEffectPreset;
  /** Which Style preset was picked, for the active highlight and strength slider. */
  filterPresetId?: string;
  /** Preset intensity 0–100; scales the preset's tone values around neutral. */
  effectStrength?: number;
  /** Custom duotone colours. */
  duotoneOn?: boolean;
  duotoneDark?: string;
  duotoneLight?: string;
  /** Pixel effects: halftone dots (0–100), posterize levels (0 off, 2–8), vignette (0–100). */
  halftone?: number;
  posterize?: number;
  vignette?: number;
  maskShape?: ImageMaskShape;
  brightness?: number; // 0 to 200
  contrast?: number; // 0 to 200
  saturate?: number; // 0 to 200
  grayscale?: number; // 0 to 100
  sepia?: number; // 0 to 100
  blur?: number; // 0 to 10
  hueRotate?: number; // 0 to 360
  invert?: number; // 0 to 100
  /**
   * The three parameters of the *pixel* effects (`line-art`, `doodle`) — the ones a CSS chain cannot
   * express, so they drive a derived bitmap instead (`utils/lineArtFilter.ts`).
   *
   * They are style, not content: like `brightness` they describe how the frame presents whatever
   * picture is in it, so a swap leaves them where they are, and like every other tone field they are
   * written on the element and re-derived on every render — `src` is never rewritten. All three are
   * inert unless `effectPreset` is a pixel preset, which is what `isPixelEffectPreset` asks.
   */
  lineDetail?: number; // 0 to 100, default 50 — blur/smoothing radius of the line pass
  lineStrength?: number; // 0 to 100, default 50 — ink darkness / threshold curve
  knockoutWhite?: boolean; // default false — near-white pixels become transparent alpha
  objectFit?: 'cover' | 'contain' | 'fill';
  imageScale?: number; // 1 to 2.5
  imageRotation?: 0 | 90 | 180 | 270;
  panX?: number; // -50 to 50
  panY?: number; // -50 to 50
  shadow?: boolean;
  shadowBlur?: number;
  /** Adjustable photo shadow: offset and colour. */
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowColor?: string;
  isSticker?: boolean;
  stickerOutlineColor?: string;
  stickerOutlineWidth?: number;
  stickerOutlineColor2?: string;
  stickerOutlineWidth2?: number;
  stickerFinish?: 'matte' | 'glossy' | 'puffy' | 'neon';
  stickerGlowColor?: string;
  originalSrc?: string;
  bgRemoved?: boolean;
  /**
   * This picture is the page's ground, not a picture on the page.
   *
   * A backdrop is inserted at the page's exact size and `zIndex: 0`, which is *almost* enough to recognise it by
   * geometry — but a teacher who resizes a picture to fill the page produces the same shape, and treating that as a
   * backdrop would let the next Apply silently delete their photograph. So it is tagged, and the tag is what the
   * replace path looks for. Backdrops from before the tag existed are still found by the exact-geometry test.
   */
  isPageBackdrop?: boolean;
  /** Which Backdrop Studio motif drew it. Kept so the layers list can say more than "Page Background". */
  backdropMotif?: string;
  /**
   * True only for an element that *started life* as an empty picture placeholder. Without it the
   * sideways test — "has a src" — makes every inserted photograph look like a filled placeholder,
   * which is why the inspector used to offer **Detach** on a sticker that was never attached to
   * anything.
   */
  isPlaceholder?: boolean;
  /**
   * An empty slot the design pass must leave empty. A circular 64px frame waiting for a school's
   * logo is not "missing artwork" — it is an invitation, and filling it with stock art is the one
   * thing a teacher would have to undo before using the certificate.
   */
  slotKind?: 'logo';
}

export interface TableElement extends BaseElement {
  type: 'table';
  rows: number;
  cols: number;
  data: string[][];
  themeId?: string;
  headerBg: string;
  headerColor: string;
  cellBg: string;
  altRowBg?: string;
  cellColor: string;
  borderColor: string;
  borderWidth: number;
  bandedRows?: boolean;
  showHeaderRow?: boolean;
  cellPadding?: number;
  fontSize?: number;
}

export interface AccentElement extends BaseElement {
  type: 'accent';
  accentType: 'coupon' | 'pull-quote' | 'masthead' | 'badge' | 'separator';
  title?: string;
  subtitle?: string;
  text?: string;
  badgeText?: string;
  accentColor: string;
  secondaryColor?: string;
}

export interface LineElement extends BaseElement {
  type: 'line';
  strokeColor: string;
  strokeWidth: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  arrowStart?: boolean;
  arrowEnd?: boolean;
}

export interface QRElement extends BaseElement {
  type: 'qr';
  value: string;
  fgColor: string;
  bgColor: string;
}

export interface ConnectorElement extends BaseElement {
  type: 'connector';
  fromId: string;
  toId: string;
  connectorStyle: 'straight' | 'elbow' | 'curved';
  strokeColor: string;
  strokeWidth: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  arrowEnd?: boolean;
  arrowStart?: boolean;
}

export type PublisherElement =
  | TextElement
  | ShapeElement
  | ImageElement
  | TableElement
  | AccentElement
  | LineElement
  | QRElement
  | ConnectorElement;

export interface PageGuide {
  id: string;
  orientation: 'horizontal' | 'vertical';
  position: number; // in pixels
}

export interface PageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type BackgroundPatternType =
  | 'none'
  | 'dots'
  | 'grid'
  | 'diagonal-stripes'
  | 'chevron'
  | 'hexagon'
  | 'waves'
  | 'terrazzo'
  | 'isometric'
  | 'checker'
  | 'crosshatch';

export interface PageBackgroundPattern {
  type: BackgroundPatternType;
  color: string;
  opacity: number;
  scale: number;
  strokeWidth: number;
  rotation: number;
}

export interface PageBackgroundGradient {
  color1: string;
  color2: string;
  angle: number;
}

export interface Page {
  id: string;
  name: string;
  x?: number; // artboard x on freeform canvas
  y?: number; // artboard y on freeform canvas
  width: number; // pixels
  height: number; // pixels
  /** Design pixels per printed inch for this page. Absent means 96 — see `pxPerInchFor`. */
  pxPerInch?: number;
  orientation: 'portrait' | 'landscape';
  backgroundColor: string;
  backgroundGradient?: PageBackgroundGradient;
  backgroundPattern?: PageBackgroundPattern;
  margins: PageMargins;
  guides: PageGuide[];
  elements: PublisherElement[];
  /**
   * The page's own theme links — its fill, its gradient's two stops and the pattern ink.
   *
   * Separate from an element's `themeLinks` because a page is not an element: it is one per sheet, it has no
   * `id` to hang a map on, and its fields are named apart (`pageBackground` for the fill) so a table's
   * `backgroundColor` can never be read as the paper's.
   */
  themeLinks?: Partial<Record<string, ThemeRole>>;
  masterId?: string;
  hideMaster?: boolean;
  /**
   * Trim everything outside the paper. Off by default, because on an ordinary document an element
   * nudged past the edge should stay reachable. On a tarpapel sheet it has to be on: every sheet of
   * a 2 × 2 poster carries the whole canvas, shifted, and without the trim each sheet draws its
   * neighbours' artwork over itself — four copies of the poster instead of four quadrants of one.
   */
  clipContent?: boolean;
}

export interface MasterPageDef {
  id: string;
  name: string;
  elements: PublisherElement[];
}

export type BrandKitCategory = 'school' | 'editorial' | 'modern' | 'events' | 'custom';

export interface BrandKit {
  id: string;
  name: string;
  category?: BrandKitCategory;
  logoSrc?: string;
  headingFont: string;
  bodyFont: string;
  isCustom?: boolean;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    dark: string;
    light: string;
    background: string;
  };
  /** Reusable object styles saved from the canvas. */
  styles?: SavedStyle[];
}

/** A named style saved from one object, stored in a brand kit. */
export type SavedStyleKind = 'wordart' | 'image' | 'text';

export interface SavedStyle {
  id: string;
  name: string;
  kind: SavedStyleKind;
  /** WordArt style, overrides and face. */
  wordArt?: {
    wordArtStyle?: WordArtStyle;
    wordArtConfig?: WordArtCustomConfig;
    fontFamily?: string;
    fontWeight?: TextElement['fontWeight'];
  };
  /** Picture look: preset, tones, strength, pixel effects, frame, finish. */
  image?: Partial<ImageElement>;
  /** Text face: font, size, colour, effect, gradient and curve. */
  text?: Partial<TextElement>;
}

/**
 * A named, coloured folder for a group of elements.
 *
 * `PublisherElement.groupId` is the membership; this is everything the *list* needs to draw the
 * folder — because a group id it can read is not a group a person can recognise. Stored on the
 * project rather than on a page so that a group that spans master elements and page elements (and a
 * duplicated page that carries the same `groupId`) keeps one name and one colour.
 *
 * Optional: a document saved before folders existed simply has no metadata, and those groups fall
 * back to "Group" in the default colour.
 */
export interface ElementGroupDef {
  id: string;
  name: string;
  color: string;
}

export type DocumentColorMode = 'rgb' | 'cmyk' | 'grayscale';

export interface IccProfileAssignment {
  id: string;
  fileName: string;
  description: string;
  colorSpace: 'RGB' | 'CMYK' | 'GRAY' | 'LAB' | 'XYZ' | 'OTHER';
  profileClass: string;
  connectionSpace: string;
  version: string;
  manufacturer: string;
  model: string;
  byteLength: number;
  /** Base64 source bytes retained in the project and embedded as the CMYK PDF output profile. */
  dataBase64: string;
}

export interface DocumentProject {
  id: string;
  name: string;
  pages: Page[];
  activePageIndex: number;
  pageSizeName: string;
  colorScheme: string;
  /** Working colour mode. RGB is the default for legacy documents. */
  colorMode?: DocumentColorMode;
  /** Original editable colour values keyed by object path, retained while a non-RGB mode is active. */
  colorModeOriginals?: Record<string, string>;
  /** Optional CMYK PDF output profile, embedded in exported CMYK PDFs. */
  iccProfile?: IccProfileAssignment;
  /** The font scheme last applied, and the custom one if `fontScheme === 'custom'`. */
  fontScheme?: string;
  customFontScheme?: FontScheme;
  activeBrandKitId?: string;
  masterPage?: {
    elements: PublisherElement[];
    showOnAllPages: boolean;
  };
  masterPages?: MasterPageDef[];
  activeMasterId?: string;
  /** Named, coloured folders — one per `PublisherElement.groupId` that has been given one. */
  elementGroups?: ElementGroupDef[];
}

/**
 * The five jobs type does in a document.
 *
 * `fixed` is the one that means "leave this alone": Old English DepEd headers, anything locked. A scheme
 * never touches it unless the person asks for it by name.
 */
export type FontRole = 'display' | 'script' | 'body' | 'meta' | 'fixed';

/** A whole typographic voice: one family per job. */
export interface FontScheme {
  id: string;
  name: string;
  display: string;
  script: string;
  body: string;
  meta: string;
}

export interface ColorScheme {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  dark: string;
  light: string;
  background: string;
}

export interface PageSizeDefinition {
  name: string;
  width: number;
  height: number;
  displayName: string;
  category: 'Standard' | 'Marketing' | 'Card & Social' | 'Tarpaulin' | 'Custom';
  /**
   * Design pixels per printed inch. Absent means 96, the paper default — one CSS pixel to one print pixel.
   * A tarpaulin preset sets 48, because a 4 × 8 ft banner at 96 px/in is 46 000 px wide and no browser will
   * paint that; at 48 it is 2 304 × 4 608, which it will, and that is still 96 DPI at 2× export.
   */
  pxPerInch?: number;
  /** The output resolution this size is normally printed at. Drives the placed-image warning. */
  printDpi?: number;
}

export interface HistoryState {
  past: DocumentProject[];
  future: DocumentProject[];
}

/** Sections available in the File (Backstage) view. */
/**
 * The File (Backstage) sections. `new` used to live here — the template gallery — but starting a
 * document is now the Home screen's job, so File is only about the document you already have.
 */
export type BackstageSection = 'info' | 'open' | 'save' | 'print' | 'export';

/**
 * Where the app is. `home` is the landing screen (templates, recents, kits); `editor` is the
 * document workspace. The document itself never lives here — switching views only changes which
 * shell is on screen, which is what lets you leave a half-finished page and come back to it.
 */
export type AppView = 'home' | 'editor';

/**
 * The four Home destinations. They are shared state rather than local state because other parts of
 * the app deep-link into them — the ribbon's Templates button lands on `templates`, and the Story
 * Kits tile in the editor lands on `kits`.
 */
export type HomeSection = 'home' | 'templates' | 'projects' | 'kits';
