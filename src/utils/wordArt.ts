import type { TextElement, WordArtCustomConfig, WordArtCurveType, WordArtStyle } from '../types/publisher';

/**
 * The WordArt catalogue — one list for the gallery, the inspector and the
 * renderer, so a style can never be offered without a class to paint it (the
 * bug that left "Emerald 3D Block" and "Deep Blue" as plain text).
 */
export type WordArtCategory =
  | 'editorial'
  | 'bold'
  | 'playful'
  | 'painted'
  /** Buwan ng Wika: the six heritage title styles, and the chip that filters to them. */
  | 'heritage'
  | 'school';

export type WordArtTexture = 'watercolor' | 'acrylic' | 'chalk';

export interface WordArtOption {
  id: WordArtStyle;
  label: string;
  className: string;
  /** Preview needs a dark tile to read (glow styles). */
  dark?: boolean;
  /** Picker category pill (`editorial`, `bold`, or `playful`). */
  category?: WordArtCategory;
  /**
   * Kept for saved documents that name a style no longer offered in the gallery.
   * Every usable style is shown now; this flag is only a safety net.
   */
  deprecated?: boolean;
}

export const WORD_ART_STYLES: WordArtOption[] = [
  { id: 'gold3d', label: 'Gold 3D Extrusion', className: 'wordart-gold3d' },
  { id: 'rainbow', label: 'Rainbow Gradient', className: 'wordart-rainbow' },
  { id: 'outline', label: 'Cyan Bold Outline', className: 'wordart-outline' },
  { id: 'retro', label: 'Retro Pop 3D', className: 'wordart-retro' },
  { id: 'neon-glow', label: 'Neon Cyber Glow', className: 'wordart-neon-glow', dark: true },
  { id: 'chrome', label: 'Chrome Metallic', className: 'wordart-chrome' },
  { id: 'fire', label: 'Blazing Fire', className: 'wordart-fire' },
  { id: 'comic-pop', label: 'Comic Pop Art', className: 'wordart-comic-pop' },
  { id: 'emerald-3d', label: 'Emerald 3D Block', className: 'wordart-emerald-3d' },
  { id: 'sunset-gradient', label: 'Sunset Vibe', className: 'wordart-sunset-gradient' },
  { id: 'gradient-blue', label: 'Deep Blue Gradient', className: 'wordart-gradient-blue' },
  { id: 'cinematic', label: 'Cinematic Gold', className: 'wordart-cinematic', dark: true },
  { id: 'holographic', label: 'Holographic AI', className: 'wordart-holographic', dark: true },
  { id: 'varsity', label: 'Varsity Block', className: 'wordart-varsity' },
  { id: 'synth-chrome', label: 'Synthwave AI Chrome', className: 'wordart-synth-chrome', dark: true },
  { id: 'liquid-glass', label: 'Liquid Glass Chrome', className: 'wordart-liquid-glass', dark: true },
  { id: 'rose-gold', label: 'Molten Rose Gold', className: 'wordart-rose-gold' },
  { id: 'cyber-acid', label: 'Cyberpunk Acid', className: 'wordart-cyber-acid', dark: true },
  { id: 'obsidian-gold', label: 'Obsidian & Gold Foil', className: 'wordart-obsidian-gold' },
  { id: 'candy-gloss', label: 'Candy 3D Gloss', className: 'wordart-candy-gloss' },
  // Poster stickers — the tarpapel / school-event look: a cheerful ramp inside a fat white
  // die-cut border with a paper-lift shadow, so the word survives a busy photo behind it.
  { id: 'sticker-royal', label: 'Royal Sticker Pop', className: 'wordart-sticker-royal', dark: true },
  { id: 'sticker-forest', label: 'Fresh Leaf Sticker', className: 'wordart-sticker-forest', dark: true },
  { id: 'sticker-coral', label: 'Warm Coral Sticker', className: 'wordart-sticker-coral' },
  { id: 'sticker-teal', label: 'Deep Teal Sticker', className: 'wordart-sticker-teal', dark: true },
  // The cartoon-sign lettering: a glossy ramp inside a fat white die-cut, itself inside a second,
  // darker keyline. Two outlines, because that is what makes a word look printed on a sign rather
  // than typed on it.
  {
    id: 'cartoon-bubble-blue',
    label: 'Bubble Sign Blue',
    className: 'wordart-cartoon-bubble-blue',
  },
  {
    id: 'cartoon-bubble-pink',
    label: 'Bubble Sign Pink',
    className: 'wordart-cartoon-bubble-pink',
  },
  // The rest of the pencil-playful sign set: the same white die-cut and ink keyline in magenta, cyan
  // and purple, so a colour-coded wall reads as one family — plus an ink-black one for the sub-line
  // that sits under a sign ("every day", "new stories"), where the colour would compete with the
  // word above it.
  {
    id: 'cartoon-bubble-magenta',
    label: 'Bubble Sign Magenta',
    className: 'wordart-cartoon-bubble-magenta',
  },
  {
    id: 'cartoon-bubble-cyan',
    label: 'Bubble Sign Cyan',
    className: 'wordart-cartoon-bubble-cyan',
  },
  {
    id: 'cartoon-bubble-purple',
    label: 'Bubble Sign Purple',
    className: 'wordart-cartoon-bubble-purple',
  },
  {
    id: 'cartoon-body-black',
    label: 'Bubble Sign Ink Black',
    className: 'wordart-cartoon-body-black',
  },
  // Flat ink on a painted highlight — the brush-swipe and pastel-pill headline.
  { id: 'brush-sunshine', label: 'Sunshine Brush Swipe', className: 'wordart-brush-sunshine' },
  { id: 'brush-blush', label: 'Pastel Blush Ribbon', className: 'wordart-brush-blush' },
  { id: 'pill-highlight', label: 'Pastel Pill Highlight', className: 'wordart-pill-highlight' },
  // Eco campaign: pine, gold, wood and ribbon.
  { id: 'eco-champion', label: 'Eco Champion Gold', className: 'wordart-eco-champion' },
  { id: 'eco-leaf', label: 'Eco Leaf Block', className: 'wordart-eco-leaf' },
  {
    id: 'wood-plank-action',
    label: 'Rustic Wood Plank',
    className: 'wordart-wood-plank-action',
  },
  { id: 'eco-ribbon', label: 'Forest Ribbon Banner', className: 'wordart-eco-ribbon' },
  {
    id: 'forest-script-sticker',
    label: 'Pine Script Sticker',
    className: 'wordart-forest-script-sticker',
  },
  // Fiesta and award: trophy metal, a fiesta spectrum, parchment script and a wood sign.
  { id: 'trophy-gold', label: 'Award Trophy Gold', className: 'wordart-trophy-gold' },
  { id: 'fiesta-mosaic', label: 'Fiesta Spectrum Sticker', className: 'wordart-fiesta-mosaic' },
  {
    id: 'parchment-script',
    label: 'Parchment Brush Script',
    className: 'wordart-parchment-script',
  },
  { id: 'folklore-wood', label: 'Folklore Wood Sign', className: 'wordart-folklore-wood' },
  // Children's books and reading corners.
  { id: 'storybook-crayon', label: 'Storybook Crayon Pop', className: 'wordart-storybook-crayon' },
  { id: 'fairytale-sparkle', label: 'Fairytale Magic', className: 'wordart-fairytale-sparkle' },
  {
    id: 'reading-nook-sage',
    label: 'Cozy Sage Nook',
    className: 'wordart-reading-nook-sage',
  },
  { id: 'storytime-banner', label: 'Storytime Ribbon', className: 'wordart-storytime-banner' },
  // Reading-corner forms: a school-blue banner, a coral welcome, a gold logbook ribbon.
  {
    id: 'champs-basa-blue',
    label: 'Basa Blue Banner',
    className: 'wordart-champs-basa-blue',
    dark: true,
  },
  {
    id: 'champs-kasadya-coral',
    label: 'Kasadya Coral',
    className: 'wordart-champs-kasadya-coral',
  },
  {
    id: 'champs-gold-ribbon',
    label: 'Champs Gold Ribbon',
    className: 'wordart-champs-gold-ribbon',
  },
  // The three level bands, one per shelf colour: cream type with the band's own deep ink as the
  // edge, so a title still reads when the card is printed in mono.
  {
    id: 'champs-level-emergent',
    label: 'Emergent Green',
    className: 'wordart-champs-level-emergent',
    dark: true,
  },
  {
    id: 'champs-level-beginning',
    label: 'Beginning Blue',
    className: 'wordart-champs-level-beginning',
    dark: true,
  },
  {
    id: 'champs-level-transitional',
    label: 'Transitional Gold',
    className: 'wordart-champs-level-transitional',
    dark: true,
  },
  {
    id: 'underwater-bubble',
    label: 'Underwater Bubble',
    className: 'wordart-underwater-bubble',
    dark: true,
  },
  {
    id: 'cultural-hablon',
    label: 'Hablon Weave',
    className: 'wordart-cultural-hablon',
    dark: true,
  },
  // Portfolios: quiet, trimmed, at 800.
  {
    id: 'portfolio-editorial',
    label: 'Editorial Slate & Gold',
    className: 'wordart-portfolio-editorial',
  },
  { id: 'portfolio-indigo', label: 'Modern Indigo Ink', className: 'wordart-portfolio-indigo' },
  // 8 premium editorial & display WordArt styles with paired Google Fonts.
  { id: 'retro-3d-extrude', label: 'Retro 3D Extrude', className: 'wordart-retro-3d-extrude' },
  {
    id: 'editorial-metallic-foil',
    label: 'Editorial Metallic Foil',
    className: 'wordart-editorial-metallic-foil',
  },
  { id: 'die-cut-sticker', label: 'Die-Cut Sticker', className: 'wordart-die-cut-sticker' },
  { id: 'knockout-offset', label: 'Knockout Offset (Ghost)', className: 'wordart-knockout-offset' },
  { id: 'brutalist-block', label: 'Brutalist Block Shadow', className: 'wordart-brutalist-block' },
  {
    id: 'dual-neon-glow',
    label: 'Dual-Layer Neon Glow',
    className: 'wordart-dual-neon-glow',
    dark: true,
  },
  {
    id: 'classic-letterpress',
    label: 'Classic Letterpress',
    className: 'wordart-classic-letterpress',
  },
  {
    id: 'warm-editorial-script',
    label: 'Warm Editorial Script',
    className: 'wordart-warm-editorial-script',
  },
  // 3 painted texture WordArt styles (editable text with procedural pigment, brush & chalk fills).
  { id: 'watercolor-wash', label: 'Watercolor Wash', className: 'wordart-watercolor-wash' },
  { id: 'acrylic-brush', label: 'Acrylic Brush', className: 'wordart-acrylic-brush' },
  { id: 'chalk-crayon', label: 'Chalk & Crayon', className: 'wordart-chalk-crayon', dark: true },
  // Buwan ng Wika: six heritage title styles. Gold and pearl are painted on the dark tile because
  // their faces are the light element — the same reason `dual-neon-glow` and `chalk-crayon` are.
  {
    id: 'wika-maroon-gold',
    label: 'Wika Maroon & Gold',
    className: 'wordart-wika-maroon-gold',
  },
  {
    id: 'wika-bamboo-ochre',
    label: 'Wika Bamboo Ochre',
    className: 'wordart-wika-bamboo-ochre',
  },
  {
    id: 'wika-tricolor-fiesta',
    label: 'Wika Tricolor Fiesta',
    className: 'wordart-wika-tricolor-fiesta',
  },
  {
    id: 'wika-inabel-teal',
    label: 'Wika Inabel Teal',
    className: 'wordart-wika-inabel-teal',
  },
  {
    id: 'wika-kalayaan-gold',
    label: 'Wika Kalayaan Gold',
    className: 'wordart-wika-kalayaan-gold',
    dark: true,
  },
  {
    id: 'wika-capiz-pearl',
    label: 'Wika Capiz Pearl',
    className: 'wordart-wika-capiz-pearl',
    dark: true,
  },
];

/**
 * Curated set of visible presets kept in the picker gallery (21 total):
 * 3 Editorial + 4 Bold + 5 Playful (Die-Cut Sticker + 4 distinct retained classics)
 * + 3 Painted + 6 Heritage (Buwan ng Wika).
 * All other legacy presets remain registered and fully renderable for saved documents.
 */
const CURATED_GALLERY_CATEGORIES: Partial<Record<WordArtStyle, WordArtCategory>> = {
  // Editorial (3)
  'editorial-metallic-foil': 'editorial',
  'classic-letterpress': 'editorial',
  'warm-editorial-script': 'editorial',
  // Bold (4)
  'retro-3d-extrude': 'bold',
  'knockout-offset': 'bold',
  'brutalist-block': 'bold',
  'dual-neon-glow': 'bold',
  // Playful (5: Die-Cut Sticker + 4 retained classics)
  'die-cut-sticker': 'playful',
  rainbow: 'playful',
  'comic-pop': 'playful',
  'brush-sunshine': 'playful',
  'cartoon-bubble-blue': 'playful',
  // Painted (3: procedural watercolor, acrylic impasto & chalk/crayon fills)
  'watercolor-wash': 'painted',
  'acrylic-brush': 'painted',
  'chalk-crayon': 'painted',
  // Heritage (6: the Buwan ng Wika title styles, one chip of their own)
  'wika-maroon-gold': 'heritage',
  'wika-bamboo-ochre': 'heritage',
  'wika-tricolor-fiesta': 'heritage',
  'wika-inabel-teal': 'heritage',
  'wika-kalayaan-gold': 'heritage',
  'wika-capiz-pearl': 'heritage',
};

for (const style of WORD_ART_STYLES) {
  const category = CURATED_GALLERY_CATEGORIES[style.id];
  // Every usable style is offered: the 15 curated tiles first, then the shared school and
  // template styles under the "More WordArt styles" group — none are hidden from users.
  style.category = category ?? 'school';
}

/** Every renderable preset, curated tiles first and the shared school group after them. */
export const WORD_ART_GALLERY_STYLES: WordArtOption[] = WORD_ART_STYLES.filter(
  (style) => !style.deprecated
);

const BY_ID = new Map<string, WordArtOption>(WORD_ART_STYLES.map((s) => [s.id, s]));

/** The CSS class that paints a style, or '' for plain text. */
export function wordArtClassName(style?: WordArtStyle): string {
  if (!style || style === 'none') return '';
  return BY_ID.get(style)?.className ?? '';
}

/* ------------------------------------------------------------------ *
 * Paint specs — the same numbers the CSS uses, so the canvas exporter
 * and the DOM paint identically. src/index.css keeps the rules only for
 * the gallery previews, and a test asserts the two never drift apart.
 * ------------------------------------------------------------------ */

export interface WordArtShadow {
  dx: number;
  dy: number;
  blur: number;
  color: string;
}

export interface WordArtGradient {
  /** CSS angle in degrees: 180 = top→bottom, 135 = down-right. */
  angle: number;
  stops: { offset: number; color: string }[];
  /** Linear by default; radial centres the ramp on the glyph box. */
  type?: 'linear' | 'radial';
}

/**
 * Programmatic 3D block: `steps` copies of the glyphs marching back along
 * (dx, dy), the colour running start→end. CSS gets the same marching copies
 * as a drop-shadow chain, so the DOM, the canvas and the PDF agree.
 */
export interface WordArtExtrusion {
  steps: number;
  dx: number;
  dy: number;
  startColor: string;
  endColor: string;
}

/**
 * A painted highlight behind the letters.
 *
 * The numbers are *padding*, in element pixels, and they are deliberately generous: a highlighter
 * runs past the word, and a swipe that stops dead at the glyph box looks like a text background
 * rather than paint. Geometry, not an image — the DOM and the exporter share one path.
 */
export interface WordArtBackdrop {
  type: 'brush-swipe' | 'pastel-pill' | 'wood-plank' | 'ribbon-banner';
  color: string;
  /** How far the highlight runs past the glyph box, horizontally. */
  paddingX?: number;
  /** …and vertically. */
  paddingY?: number;
  /**
   * Multiplier a box's overrides put on the authored padding — absent or 1 is the preset's own.
   *
   * Kept on the backdrop rather than folded into `paddingX` so the layer builder is still the one
   * place that turns a backdrop into geometry, and a gate can assert what `spread` does to the box.
   */
  spread?: number;
}

/** The type size every paint spec's pixel widths are authored at (see `strokeCss`). */
export const WORDART_REFERENCE_SIZE = 72;

export interface WordArtGhostOffset {
  /** Offset in em relative to fontSize (e.g. 0.06 = +0.06em). */
  dxEm: number;
  dyEm: number;
  /** Stroke width in px at the 72px reference size. */
  width: number;
  color: string;
  opacity: number;
}

export interface WordArtLockup {
  /** Supporting kicker/subtitle font family. */
  kickerFamily: string;
  /** Font weight for the supporting line. */
  kickerWeight: '500' | '600' | '700';
  /** Wide tracking in em (+0.14em to +0.22em). */
  kickerTrackingEm: number;
  /** Render kicker in uppercase. */
  kickerUppercase?: boolean;
  /** Optional accent pill behind the kicker (e.g. Brutalist Block Shadow). */
  kickerPillColor?: string;
  kickerPillTextColor?: string;
  /** Display-to-kicker scale ratio (3.5 to 4.5). */
  scaleRatio: number;
  /** Default sample kicker text for previews. */
  sampleKicker: string;
}

export interface WordArtPaint {
  /**
   * The style forces a heavier weight than the document's.
   *
   * `700` is the exception that proves the rule: Fredoka is a family whose own Bold *is* 700, and
   * asking it for 800 makes the browser synthesise a smear instead of using the drawn face. A style
   * names a weight that exists (see `check:wordart`), so the six heritage styles set in Fredoka say
   * 700 and the serif ones say 800.
   */
  weight: '700' | '800' | '900';
  /** Some styles are only right in italic (synthwave, liquid metal). */
  italic?: boolean;
  /** Display-appropriate letter-spacing in em (e.g. -0.03 for tight headlines). */
  letterSpacingEm?: number;
  /** Display-appropriate line-height (e.g. 0.98 for tight stacked headlines). */
  lineHeight?: number;
  /** Optional uppercase treatment for display lettering. */
  textTransform?: 'none' | 'uppercase';
  fill?: string;
  gradient?: WordArtGradient;
  stroke?: { width: number; color: string };
  /**
   * A poster border: the declared width is the width you *see*, not the width of a centred
   * stroke. Both renderers double it and hide the inner half under the fill, so a 6px sticker
   * border reads as 6px of white instead of 3.
   */
  heavyStroke?: boolean;
  shadows: WordArtShadow[];
  /**
   * A second keyline, outside the sticker rim: the dark ring that separates a white die-cut from
   * whatever it is printed on. Painted as a silhouette under the rim, so the visible thickness is
   * the declared width — the rim covers the inner half, exactly like `heavyStroke`.
   */
  outline?: { width: number; color: string };
  /**
   * Optional hollow stroked outline copy offset behind the main fill (Knockout Offset / Ghost).
   */
  ghostOffset?: WordArtGhostOffset;
  /**
   * Optional 2-line typographic lockup metadata (headline + small wide-tracked kicker/subtitle).
   */
  lockup?: WordArtLockup;
  /** Optional procedural painted texture layered inside the glyphs (watercolor, acrylic, chalk). */
  texture?: WordArtTexture;
  /**
   * The typeface this style was drawn for. A style paints letters; it does not choose them, and a
   * gradient in the wrong font is half a look. Picking a style applies this (see `wordArtFacePatch`)
   * — once, at the moment of choosing — so a document keeps whatever font it was designed with and
   * a manual change afterwards is not undone.
   */
  fontFamily?: string;
  /** Marching 3D block, painted behind everything. */
  extrusion?: WordArtExtrusion;
  /** Soft light spills (painted furthest back). */
  bloom?: { blur: number; color: string }[];
  /** One long cast shadow, painted after the extrusion. */
  castShadow?: WordArtShadow;
  /** A pass of sparkles over the finished letters. */
  glints?: boolean;
  /** A painted highlight, drawn furthest back — behind every shadow. */
  backdrop?: WordArtBackdrop;
  /**
   * A default arc for the style, on the Curve control's scale (÷100). The element's own
   * `textCurve` overrides it, so a template can arch one line without changing the style.
   */
  arc?: number;
}

/** Eight directions, for the ring that stands in for a second keyline in the previews. */
const RING_OFFSETS: [number, number][] = [
  [1, 0],
  [0.7, 0.7],
  [0, 1],
  [-0.7, 0.7],
  [-1, 0],
  [-0.7, -0.7],
  [0, -1],
  [0.7, -0.7],
];

/** The three passes that make a swipe look painted rather than drawn. */
export const SWIPE_LAYERS: { dy: number; dh: number; alpha: number; tilt: number }[] = [
  { dy: 0, dh: 0, alpha: 0.95, tilt: -0.012 },
  { dy: -2, dh: -4, alpha: 0.75, tilt: 0.008 },
  { dy: 3, dh: -6, alpha: 0.65, tilt: -0.005 },
];

/** One command of a path. Small on purpose: enough for a brush, portable to both painters. */
export type WordArtPathCommand =
  | { c: 'M'; x: number; y: number }
  | { c: 'L'; x: number; y: number }
  | { c: 'Q'; cx: number; cy: number; x: number; y: number };

/**
 * The swipe outline, centred on (0,0), as commands rather than an SVG string.
 *
 * Commands are the only description that both painters can execute exactly: the DOM joins them
 * into a `d` attribute, the exporter traces them with `moveTo`/`lineTo`/`quadraticCurveTo`. An
 * SVG string would force the canvas side to depend on `Path2D`, which is not global in every
 * runtime — and without it, the highlight silently degrades to a rectangle.
 */
/**
 * A brush stroke: one loaded sweep, not a torn strip.
 *
 * Two rules keep the *same brush* across words of different length, which is what makes a gallery
 * preview honest about the page:
 *
 *  · the silhouette is a quadratic through the bristle samples — a brush drags its edge, it does not
 *    cut it — and the ends taper out past the box like a lifted stroke;
 *  · bristles are spaced by the stroke's **height**, not by a fixed count. A long word gets more of
 *    the same wobble instead of the same wobble stretched thin, so "HI" and "HEADLINE" are painted
 *    by the same brush rather than by a short one and a smeared one.
 *
 * The wobble is a deterministic sum of sines, not `Math.random()`: the editor and the export must
 * paint the identical shape, and a rerender must not twitch.
 */
export function brushSwipeCommands(width: number, height: number): WordArtPathCommand[] {
  const hw = width / 2;
  const hh = height / 2;
  const aspect = width / Math.max(1, height);
  const steps = Math.max(6, Math.min(30, Math.round(aspect * 2.6)));
  const bristle = (index: number, phase: number) =>
    Math.sin(index * 2.31 + phase) * 0.66 + Math.sin(index * 5.17 + phase * 1.7) * 0.34;
  const inset = width * 0.035;
  const span = width - inset * 2;
  const xAt = (index: number) => -hw + inset + (span * index) / steps;
  const topPoints = Array.from({ length: steps + 1 }, (_, index) => ({
    x: xAt(index),
    y: -hh + hh * (0.02 + 0.1 * bristle(index, 0.4)),
  }));
  const bottomPoints = Array.from({ length: steps + 1 }, (_, index) => ({
    x: xAt(index),
    y: hh - hh * (0.02 + 0.1 * bristle(index, 2.1)),
  })).reverse();

  const commands: WordArtPathCommand[] = [{ c: 'M', x: topPoints[0].x, y: topPoints[0].y }];
  appendSmoothEdge(commands, topPoints);

  // The right-hand tail: out past the box, round the tip, and back in under the stroke. Its reach is
  // a fraction of the stroke's height — a brush lifts the same distance whatever the word's length.
  const tipX = hw + hh * 0.42;
  commands.push({ c: 'Q', cx: hw - width * 0.01, cy: -hh * 0.62, x: tipX, y: -hh * 0.1 });
  commands.push({ c: 'Q', cx: tipX + hh * 0.06, cy: hh * 0.3, x: hw - width * 0.01, y: hh * 0.34 });
  commands.push({ c: 'L', x: bottomPoints[0].x, y: bottomPoints[0].y });
  appendSmoothEdge(commands, bottomPoints);

  // The left end: a dry start, hooking back up to where the stroke began.
  commands.push({ c: 'Q', cx: -hw - hh * 0.26, cy: hh * 0.12, x: -hw - hh * 0.04, y: -hh * 0.04 });
  commands.push({ c: 'Q', cx: -hw - hh * 0.12, cy: -hh * 0.4, x: topPoints[0].x, y: topPoints[0].y });
  return commands;
}

/**
 * Append a quadratic edge from the current point through `points`.
 *
 * Each segment ends halfway to the next point with that point as its control, which is the standard
 * way to run a curve through a list of samples: the stroke touches every sample and bends between
 * them, instead of cornering on each one.
 */
function appendSmoothEdge(
  commands: WordArtPathCommand[],
  points: { x: number; y: number }[]
): void {
  for (let i = 1; i < points.length - 1; i += 1) {
    commands.push({
      c: 'Q',
      cx: points[i].x,
      cy: points[i].y,
      x: (points[i].x + points[i + 1].x) / 2,
      y: (points[i].y + points[i + 1].y) / 2,
    });
  }
  const last = points[points.length - 1];
  commands.push({ c: 'L', x: last.x, y: last.y });
}

/** A pill (stadium) outline: straight runs with quarter-turn corners. */
export function pillCommands(width: number, height: number): WordArtPathCommand[] {
  const w = width / 2;
  const h = height / 2;
  const r = Math.max(1, Math.min(h, w));
  return [
    { c: 'M', x: -w + r, y: -h },
    { c: 'L', x: w - r, y: -h },
    { c: 'Q', cx: w, cy: -h, x: w, y: -h + r },
    { c: 'L', x: w, y: h - r },
    { c: 'Q', cx: w, cy: h, x: w - r, y: h },
    { c: 'L', x: -w + r, y: h },
    { c: 'Q', cx: -w, cy: h, x: -w, y: h - r },
    { c: 'L', x: -w, y: -h + r },
    { c: 'Q', cx: -w, cy: -h, x: -w + r, y: -h },
  ];
}

/**
 * A swallowtail ribbon: both ends cut inward to the vertical middle.
 *
 * The notches are part of the *outline*, not a pair of triangles glued on, so the ribbon exports as
 * one filled shape with no seams where the cuts meet the band.
 */
export function ribbonBannerCommands(width: number, height: number): WordArtPathCommand[] {
  const hw = width / 2;
  const hh = height / 2;
  const notch = hh * 0.7;
  return [
    { c: 'M', x: -hw - notch, y: -hh },
    { c: 'L', x: hw + notch, y: -hh },
    { c: 'L', x: hw, y: 0 },
    { c: 'L', x: hw + notch, y: hh },
    { c: 'L', x: -hw - notch, y: hh },
    { c: 'L', x: -hw, y: 0 },
  ];
}

/**
 * A hand-cut plank: no two edges quite parallel, the right end longer than the left, the bottom
 * sagging. Straight commands only — a plank sawn by a person is irregular, not bezier-smooth. Its
 * depth comes from the paint (a thickness shadow, a lit top lip, a knot), not from rounding the sawn
 * corners: easing them turned the board into a bar of soap.
 */
export function woodPlankCommands(width: number, height: number): WordArtPathCommand[] {
  const hw = width / 2;
  const hh = height / 2;
  const bite = Math.max(2, Math.min(6, hh * 0.12));
  return [
    { c: 'M', x: -hw + bite, y: -hh + bite * 0.5 },
    { c: 'L', x: hw - bite * 0.4, y: -hh },
    { c: 'L', x: hw + bite * 0.8, y: -hh * 0.1 },
    { c: 'L', x: hw - bite * 0.8, y: hh },
    { c: 'L', x: -hw, y: hh - bite * 0.5 },
    { c: 'L', x: -hw - bite, y: 0 },
  ];
}

/** One wood-grain streak, `index` of `count`, as a shallow quad across the plank. */
export function woodGrainCommands(
  width: number,
  height: number,
  index: number,
  count = 4
): WordArtPathCommand[] {
  const hw = width / 2;
  const hh = height / 2;
  const y = -hh + (height / (count + 1)) * (index + 1);
  const wobble = height * 0.03 * (index % 2 === 0 ? 1 : -1);
  return [
    { c: 'M', x: -hw + Math.max(3, height * 0.05), y },
    { c: 'Q', cx: 0, cy: y + wobble, x: hw - Math.max(3, height * 0.05), y },
  ];
}

/** The same commands as an SVG `d`, for the DOM layer. */
export function pathCommandToSvg(commands: WordArtPathCommand[]): string {
  const n = (value: number) => Math.round(value * 100) / 100;
  return (
    commands
      .map((command) =>
        command.c === 'Q'
          ? `Q ${n(command.cx)} ${n(command.cy)} ${n(command.x)} ${n(command.y)}`
          : `${command.c} ${n(command.x)} ${n(command.y)}`
      )
      .join(' ') + ' Z'
  );
}

/** Convenience for the DOM and for tests. */
export const brushSwipePath = (width: number, height: number) =>
  pathCommandToSvg(brushSwipeCommands(width, height));

export const pillPath = (width: number, height: number) =>
  pathCommandToSvg(pillCommands(width, height));

export interface WordArtBackdropLayer {
  /** Path centred on (0,0), in the padded box's pixels. */
  commands: WordArtPathCommand[];
  /** The same path as an SVG `d`, so the DOM does not have to re-derive it. */
  d: string;
  /** Solid fill; when absent the backdrop's own `color` is used. */
  fill?: string;
  /** Gradient fill (measured across the padded box), painted instead of `fill`. */
  gradient?: WordArtGradient;
  /** Stroke this layer's outline instead of filling it — wood grain, plank borders. */
  stroke?: { color: string; width: number };
  dy: number;
  tilt: number;
  alpha: number;
}

/**
 * Everything a renderer needs to paint a style's highlight over a glyph box: the padded box, the
 * fill, and one or three layers. Returns undefined when the style has no backdrop or no box.
 */
export function wordArtBackdropLayers(
  source: WordArtStyle | WordArtBackdrop | undefined,
  box: { x: number; y: number; width: number; height: number } | undefined,
  fontSize = WORDART_REFERENCE_SIZE
):
  | {
      fill: string;
      box: { x: number; y: number; width: number; height: number };
      layers: WordArtBackdropLayer[];
    }
  | undefined {
  const backdrop =
    typeof source === 'string' ? wordArtPaint(source as WordArtStyle)?.backdrop : source;
  if (!backdrop || !box) return undefined;

  // Authored at the 72 px reference, like every other width in a paint spec, so the plate tracks the
  // type instead of staying 24 px on a 140 px headline and swallowing a 40 px caption. At 72 px the
  // ratio is 1 and this is exactly the plate the presets were drawn with.
  const typeRatio = (fontSize || WORDART_REFERENCE_SIZE) / WORDART_REFERENCE_SIZE;
  const spread = backdrop.spread ?? 1;
  const padX = (backdrop.paddingX ?? 24) * spread * typeRatio;
  const padY = (backdrop.paddingY ?? 10) * spread * typeRatio;
  const padded = {
    x: box.x - padX,
    y: box.y - padY,
    width: Math.max(2, box.width + padX * 2),
    height: Math.max(2, box.height + padY * 2),
  };

  if (backdrop.type === 'ribbon-banner') {
    const band = ribbonBannerCommands(padded.width, padded.height);
    const d = pathCommandToSvg(band);
    const hw = padded.width / 2;
    const hh = padded.height / 2;
    const notch = hh * 0.7;
    // Where a tail meets the band the fabric turns away from the light. Two dark wedges under the
    // band's lower corners are the whole difference between cloth and cut paper.
    const fold = (sign: 1 | -1): WordArtPathCommand[] => [
      { c: 'M', x: sign * (hw + notch), y: hh },
      { c: 'L', x: sign * hw, y: hh },
      { c: 'L', x: sign * hw, y: hh * 0.12 },
    ];
    const topRule: WordArtPathCommand[] = [
      { c: 'M', x: -hw - notch + 2, y: -hh + 1.2 },
      { c: 'L', x: hw + notch - 2, y: -hh + 1.2 },
    ];
    const leftFold = fold(-1);
    const rightFold = fold(1);
    return {
      fill: backdrop.color,
      box: padded,
      layers: [
        {
          commands: band,
          d,
          // Cloth catches light at the top and sinks at the bottom; a flat fill reads as tape.
          gradient: {
            angle: 180,
            stops: [
              { offset: 0, color: lerpHex(backdrop.color, '#ffffff', 0.18) },
              { offset: 0.55, color: backdrop.color },
              { offset: 1, color: lerpHex(backdrop.color, '#000000', 0.24) },
            ],
          },
          dy: 0,
          tilt: 0,
          alpha: 1,
        },
        {
          commands: leftFold,
          d: pathCommandToSvg(leftFold),
          fill: lerpHex(backdrop.color, '#0b0b0b', 0.45),
          dy: 0,
          tilt: 0,
          alpha: 0.48,
        },
        {
          commands: rightFold,
          d: pathCommandToSvg(rightFold),
          fill: lerpHex(backdrop.color, '#0b0b0b', 0.45),
          dy: 0,
          tilt: 0,
          alpha: 0.48,
        },
        {
          commands: topRule,
          d: pathCommandToSvg(topRule),
          stroke: { color: 'rgba(255,255,255,0.26)', width: 1.3 },
          dy: 0,
          tilt: 0,
          alpha: 1,
        },
      ],
    };
  }

  if (backdrop.type === 'wood-plank') {
    const plank = woodPlankCommands(padded.width, padded.height);
    const d = pathCommandToSvg(plank);
    const hw = padded.width / 2;
    const hh = padded.height / 2;
    const bite = Math.max(2, Math.min(6, hh * 0.12));
    // The lip nearest the eye catches the light — drawn *inside* the rim, following the sawn edge.
    const lip: WordArtPathCommand[] = [
      { c: 'M', x: -hw + bite * 1.9, y: -hh + bite * 0.5 + 2.6 },
      { c: 'L', x: hw - bite * 1.5, y: -hh + 2.6 },
    ];
    const layers: WordArtBackdropLayer[] = [
      // A board has thickness: a dark copy a couple of pixels lower reads as its edge.
      { commands: plank, d, fill: 'rgba(24, 10, 2, 0.32)', dy: 2.4, tilt: 0, alpha: 1 },
      {
        commands: plank,
        d,
        // Light along the top lip, the backdrop's own tone through the middle, shadow at the foot.
        gradient: {
          angle: 180,
          stops: [
            { offset: 0, color: lerpHex(backdrop.color, '#f0b26b', 0.5) },
            { offset: 0.45, color: backdrop.color },
            { offset: 1, color: lerpHex(backdrop.color, '#1a0b02', 0.5) },
          ],
        },
        dy: 0,
        tilt: 0,
        alpha: 1,
      },
    ];
    for (let index = 0; index < 3; index += 1) {
      const grain = woodGrainCommands(padded.width, padded.height, index, 3);
      layers.push({
        commands: grain,
        d: pathCommandToSvg(grain),
        stroke: { color: 'rgba(42, 16, 4, 0.34)', width: 1.4 },
        dy: 0,
        tilt: 0,
        alpha: 1,
      });
    }
    // One knot. Straight grain alone reads as a chocolate bar.
    const knot: WordArtPathCommand[] = [
      { c: 'M', x: hw * 0.3, y: -hh * 0.16 },
      { c: 'Q', cx: hw * 0.44, cy: hh * 0.12, x: hw * 0.26, y: hh * 0.3 },
      { c: 'Q', cx: hw * 0.12, cy: hh * 0.08, x: hw * 0.3, y: -hh * 0.16 },
    ];
    layers.push({
      commands: knot,
      d: pathCommandToSvg(knot),
      stroke: { color: 'rgba(42, 16, 4, 0.44)', width: 1.6 },
      dy: 0,
      tilt: 0,
      alpha: 1,
    });
    layers.push({
      commands: lip,
      d: pathCommandToSvg(lip),
      stroke: { color: 'rgba(255, 226, 179, 0.36)', width: 2 },
      dy: 0,
      tilt: 0,
      alpha: 1,
    });
    layers.push({
      commands: plank,
      d,
      stroke: { color: '#2b1405', width: 2 },
      dy: 0,
      tilt: 0,
      alpha: 1,
    });
    return { fill: backdrop.color, box: padded, layers };
  }

  if (backdrop.type === 'pastel-pill') {
    const commands = pillCommands(padded.width, padded.height);
    const d = pillPath(padded.width, padded.height);
    return {
      fill: backdrop.color,
      box: padded,
      layers: [
        // The pill sits on the page: the same stadium, nudged down and tinted, is its shadow.
        {
          commands,
          d,
          fill: lerpHex(backdrop.color, '#1e1b4b', 0.6),
          dy: 2.6,
          tilt: 0,
          alpha: 0.14,
        },
        {
          commands,
          d,
          gradient: {
            angle: 180,
            stops: [
              { offset: 0, color: lerpHex(backdrop.color, '#ffffff', 0.55) },
              { offset: 0.6, color: backdrop.color },
              { offset: 1, color: lerpHex(backdrop.color, '#1e1b4b', 0.12) },
            ],
          },
          dy: 0,
          tilt: 0,
          alpha: 1,
        },
        // A bright hairline inside the rim is what makes a pill read as a sticker.
        {
          commands,
          d,
          stroke: { color: 'rgba(255,255,255,0.8)', width: 1.3 },
          dy: 0,
          tilt: 0,
          alpha: 1,
        },
      ],
    };
  }

  return {
    fill: backdrop.color,
    box: padded,
    layers: SWIPE_LAYERS.map((layer) => {
      const commands = brushSwipeCommands(padded.width, padded.height + layer.dh);
      return {
        commands,
        d: pathCommandToSvg(commands),
        dy: layer.dy,
        tilt: layer.tilt,
        alpha: layer.alpha,
      };
    }),
  };
}

/** Whether a style paints a highlight at all — used by the composition pass and the DOM. */
/** The colour a style paints behind its letters, if it paints one at all. */
export function wordArtBackdropColor(style?: WordArtStyle): string | undefined {
  return wordArtPaint(style)?.backdrop?.color;
}

export function wordArtHasBackdrop(style?: WordArtStyle): boolean {
  return Boolean(wordArtPaint(style)?.backdrop);
}

/**
 * The plate an element actually paints: the preset's own, with the box's overrides folded in.
 *
 * A backdrop is artwork, not an option — a style either carries one or it does not, and this returns
 * `undefined` for the forty styles that do not, whatever the box says. The fold itself lives in
 * `resolveWordArtPaint` so the DOM, the exporter and this helper cannot disagree about it.
 */
export function resolveWordArtBackdrop(el: TextElement): WordArtBackdrop | undefined {
  if (!el.isWordArt) return undefined;
  return resolveWordArtPaint(el)?.backdrop;
}

/**
 * The glyph box a gallery tile previews a plate on: one word at the 72 px reference, wide enough for
 * the sample text. The tile stretches the plate to fit its own word, so only the proportions matter.
 */
export const WORDART_TILE_GLYPH_BOX = { x: 0, y: 0, width: 240, height: 72 };

/**
 * Where a padded plate box sits relative to the glyph box, as CSS percentages.
 *
 * A tile cannot measure its word before it paints, and a plate is only padding around that word — so
 * the padded box is expressed as an inset of the glyph box and the SVG stretches into it. Same
 * proportions as the editor, which is the whole point of previewing it.
 */
export function wordArtPlatePlacement(
  padded: { x: number; y: number; width: number; height: number },
  glyph: { x: number; y: number; width: number; height: number }
): { left: string; top: string; width: string; height: string } {
  const pct = (value: number, base: number) =>
    `${Math.round((value / (base || 1)) * 10000) / 100}%`;
  return {
    left: pct(padded.x - glyph.x, glyph.width),
    top: pct(padded.y - glyph.y, glyph.height),
    width: pct(padded.width, glyph.width),
    height: pct(padded.height, glyph.height),
  };
}

/**
 * One plate around every line of a headline, for `backdropScope: 'block'`.
 *
 * The union is grown by nothing: the layer builder pads it, exactly as it pads a single line box, so
 * a two-line title on `block` is one banner with the same gutter as a one-line title.
 */
export function unionBackdropBox(
  boxes: ReadonlyArray<{ x: number; y: number; width: number; height: number }>
): { x: number; y: number; width: number; height: number } {
  if (!boxes.length) return { x: 0, y: 0, width: 0, height: 0 };
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

const PAINT: Partial<Record<WordArtStyle, WordArtPaint>> = {
  rainbow: {
    fontFamily: 'Montserrat',
    weight: '900',
    gradient: {
      angle: 135,
      stops: [
        { offset: 0, color: '#f43f5e' },
        { offset: 0.25, color: '#fb923c' },
        { offset: 0.5, color: '#facc15' },
        { offset: 0.75, color: '#10b981' },
        { offset: 1, color: '#3b82f6' },
      ],
    },
    stroke: { width: 2.5, color: '#ffffff' },
    heavyStroke: true,
    shadows: [{ dx: 0, dy: 4, blur: 10, color: 'rgba(30, 41, 59, 0.24)' }],
  },
  gold3d: {
    fontFamily: 'Playfair Display',
    weight: '800',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fef9c3' },
        { offset: 0.45, color: '#facc15' },
        { offset: 1, color: '#92400e' },
      ],
    },
    // crisp bronze edge keeps gold legible on cream certificates; 3-step extrusion adds true 3D depth
    stroke: { width: 2, color: '#7c2d12' },
    extrusion: { steps: 3, dx: 0, dy: 1.5, startColor: '#92400e', endColor: '#451a03' },
    castShadow: { dx: 0, dy: 6, blur: 12, color: 'rgba(69, 26, 3, 0.32)' },
    shadows: [],
  },
  outline: {
    fontFamily: 'Montserrat',
    weight: '900',
    fill: '#ffffff',
    stroke: { width: 2.2, color: '#0f766e' },
    shadows: [{ dx: 3, dy: 4, blur: 0, color: '#0f766e' }],
  },
  retro: {
    fontFamily: 'Montserrat',
    weight: '800',
    fill: '#ec4899',
    stroke: { width: 1.5, color: '#fdf2f8' },
    shadows: [
      { dx: 3, dy: 3, blur: 0, color: '#06b6d4' },
      { dx: 6, dy: 6, blur: 0, color: '#3b82f6' },
      { dx: 8, dy: 8, blur: 0, color: '#1e1b4b' },
    ],
  },
  'neon-glow': {
    fontFamily: 'Montserrat',
    weight: '900',
    fill: '#e0f2fe',
    shadows: [
      { dx: 0, dy: 0, blur: 6, color: '#38bdf8' },
      { dx: 0, dy: 0, blur: 14, color: '#0284c7' },
      { dx: 0, dy: 0, blur: 28, color: '#ec4899' },
    ],
  },
  chrome: {
    fontFamily: 'Montserrat',
    weight: '900',
    gradient: {
      angle: 180,
      // 49% → 50% is the horizon: a bright sky snapping into a dark reflection
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.32, color: '#dbe3ec' },
        { offset: 0.49, color: '#93a4b8' },
        { offset: 0.5, color: '#38455c' },
        { offset: 0.62, color: '#7c8ba1' },
        { offset: 0.8, color: '#c3cedd' },
        { offset: 1, color: '#f2f6fa' },
      ],
    },
    stroke: { width: 1.5, color: '#1e293b' },
    shadows: [{ dx: 0, dy: 2, blur: 3, color: 'rgba(15,23,42,0.45)' }],
  },
  fire: {
    fontFamily: 'Montserrat',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fef08a' },
        { offset: 0.45, color: '#f97316' },
        { offset: 0.85, color: '#dc2626' },
        { offset: 1, color: '#991b1b' },
      ],
    },
    stroke: { width: 2, color: '#7f1d1d' },
    shadows: [
      { dx: 0, dy: 2, blur: 6, color: 'rgba(249,115,22,0.55)' },
      { dx: 0, dy: 5, blur: 14, color: 'rgba(153,27,27,0.45)' },
    ],
  },
  'comic-pop': {
    fontFamily: 'Bangers',
    weight: '900',
    fill: '#facc15',
    stroke: { width: 2, color: '#0f172a' },
    shadows: [{ dx: 4, dy: 4, blur: 0, color: '#0f172a' }],
  },
  'emerald-3d': {
    fontFamily: 'Montserrat',
    weight: '900',
    fill: '#10b981',
    shadows: [
      { dx: 1, dy: 1, blur: 0, color: '#065f46' },
      { dx: 2, dy: 2, blur: 0, color: '#064e3b' },
      { dx: 3, dy: 3, blur: 0, color: '#022c22' },
      { dx: 4, dy: 5, blur: 8, color: 'rgba(6, 78, 59, 0.35)' },
    ],
  },
  'sunset-gradient': {
    fontFamily: 'Montserrat',
    weight: '900',
    gradient: {
      angle: 135,
      stops: [
        { offset: 0, color: '#ec4899' },
        { offset: 0.55, color: '#f97316' },
        { offset: 1, color: '#facc15' },
      ],
    },
    shadows: [{ dx: 0, dy: 2, blur: 4, color: 'rgba(236,72,153,0.3)' }],
  },
  'gradient-blue': {
    fontFamily: 'Montserrat',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#93c5fd' },
        { offset: 0.48, color: '#3b82f6' },
        { offset: 1, color: '#1d4ed8' },
      ],
    },
    shadows: [{ dx: 0, dy: 2, blur: 4, color: 'rgba(29,78,216,0.35)' }],
  },
  // Film-title gold: warm rim light, a deep ink edge so it survives a pale
  // backdrop, and a long soft cast shadow for depth.
  cinematic: {
    fontFamily: 'Playfair Display',
    weight: '900',
    gradient: {
      angle: 178,
      stops: [
        { offset: 0, color: '#fff4d6' },
        { offset: 0.34, color: '#f0b45a' },
        { offset: 0.62, color: '#c8842e' },
        { offset: 1, color: '#f7e2b2' },
      ],
    },
    stroke: { width: 3, color: '#1b1206' },
    shadows: [
      { dx: 0, dy: 3, blur: 10, color: 'rgba(255,176,74,0.45)' },
      { dx: 0, dy: 10, blur: 22, color: 'rgba(41, 23, 6, 0.48)' },
    ],
  },
  // Iridescent foil — the "AI render" look: violet to cyan to pink, lifted by
  // a cool bloom and held together with a near-black edge.
  holographic: {
    fontFamily: 'Montserrat',
    weight: '900',
    gradient: {
      angle: 135,
      // the white stop at 44% is the specular glint that sells the foil
      stops: [
        { offset: 0, color: '#a78bfa' },
        { offset: 0.2, color: '#22d3ee' },
        { offset: 0.44, color: '#f8fafc' },
        { offset: 0.46, color: '#f472b6' },
        { offset: 0.7, color: '#fde68a' },
        { offset: 1, color: '#c4b5fd' },
      ],
    },
    stroke: { width: 2, color: '#160f2e' },
    shadows: [
      { dx: 0, dy: 0, blur: 12, color: 'rgba(34,211,238,0.5)' },
      { dx: 0, dy: 2, blur: 4, color: 'rgba(10,10,30,0.45)' },
    ],
  },
  // College block letters: crisp white edge, hard offset shadow, no gradient.
  varsity: {
    fontFamily: 'Bangers',
    weight: '900',
    fill: '#dc2626',
    stroke: { width: 4, color: '#ffffff' },
    shadows: [{ dx: 4, dy: 4, blur: 0, color: '#1e293b' }],
  },
  // Horizon-break metal: gold sky, a hard snap into indigo water, cyan bounce
  // under it, a six-step ember block and a violet bloom — the "AI render" look.
  'synth-chrome': {
    fontFamily: 'Montserrat',
    weight: '900',
    italic: true,
    glints: true,
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fff9c4' },
        { offset: 0.24, color: '#ffca3a' },
        { offset: 0.48, color: '#ff6ec7' },
        { offset: 0.5, color: '#1e1b4b' },
        { offset: 0.72, color: '#2563eb' },
        { offset: 0.9, color: '#38bdf8' },
        { offset: 1, color: '#e0f2fe' },
      ],
    },
    stroke: { width: 2, color: '#fef08a' },
    extrusion: { steps: 6, dx: 0.8, dy: 1.3, startColor: '#ff7b00', endColor: '#9a1c00' },
    bloom: [{ blur: 14, color: 'rgba(168, 85, 247, 0.55)' }],
    castShadow: { dx: 0, dy: 9, blur: 15, color: 'rgba(46, 16, 101, 0.58)' },
    shadows: [],
  },
  'liquid-glass': {
    fontFamily: 'Montserrat',
    weight: '900',
    glints: true,
    gradient: {
      angle: 175,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.28, color: '#e0f2fe' },
        { offset: 0.47, color: '#94a3b8' },
        { offset: 0.5, color: '#1e293b' },
        { offset: 0.68, color: '#cbd5e1' },
        { offset: 0.86, color: '#f8fafc' },
        { offset: 1, color: '#c4b5fd' },
      ],
    },
    stroke: { width: 1.5, color: '#ffffff' },
    extrusion: { steps: 4, dx: 0, dy: 1.2, startColor: '#64748b', endColor: '#0f172a' },
    bloom: [{ blur: 12, color: 'rgba(125, 211, 252, 0.45)' }],
    castShadow: { dx: 0, dy: 8, blur: 14, color: 'rgba(15, 23, 42, 0.45)' },
    shadows: [],
  },
  'rose-gold': {
    fontFamily: 'Playfair Display',
    weight: '900',
    glints: true,
    gradient: {
      angle: 165,
      stops: [
        { offset: 0, color: '#fff7ed' },
        { offset: 0.25, color: '#fed7aa' },
        { offset: 0.44, color: '#f472b6' },
        { offset: 0.48, color: '#831843' },
        { offset: 0.65, color: '#fb7185' },
        { offset: 0.85, color: '#fda4af' },
        { offset: 1, color: '#fff1f2' },
      ],
    },
    stroke: { width: 2, color: '#ffedd5' },
    extrusion: { steps: 5, dx: 0.6, dy: 1.2, startColor: '#be185d', endColor: '#4c0519' },
    bloom: [{ blur: 12, color: 'rgba(251, 113, 133, 0.4)' }],
    castShadow: { dx: 0, dy: 8, blur: 14, color: 'rgba(76, 5, 25, 0.42)' },
    shadows: [],
  },
  'cyber-acid': {
    fontFamily: 'Montserrat',
    weight: '900',
    italic: true,
    gradient: {
      angle: 135,
      stops: [
        { offset: 0, color: '#ecfccb' },
        { offset: 0.35, color: '#a3e635' },
        { offset: 0.7, color: '#22d3ee' },
        { offset: 1, color: '#06b6d4' },
      ],
    },
    stroke: { width: 3, color: '#09090b' },
    extrusion: { steps: 5, dx: 1.2, dy: 1.2, startColor: '#ec4899', endColor: '#831843' },
    bloom: [{ blur: 14, color: 'rgba(163, 230, 53, 0.5)' }],
    castShadow: { dx: 0, dy: 8, blur: 12, color: 'rgba(22, 78, 99, 0.55)' },
    shadows: [],
  },
  // Self-contained on light or dark: a glossy charcoal face with a hard
  // diagonal sheen and a gold foil edge.
  'obsidian-gold': {
    fontFamily: 'Playfair Display',
    weight: '900',
    gradient: {
      angle: 155,
      stops: [
        { offset: 0, color: '#52525b' },
        { offset: 0.35, color: '#18181b' },
        { offset: 0.47, color: '#f4f4f5' },
        { offset: 0.51, color: '#09090b' },
        { offset: 0.85, color: '#27272a' },
        { offset: 1, color: '#71717a' },
      ],
    },
    stroke: { width: 3, color: '#f59e0b' },
    extrusion: { steps: 4, dx: 0.5, dy: 1.1, startColor: '#b45309', endColor: '#451a03' },
    castShadow: { dx: 0, dy: 6, blur: 12, color: 'rgba(69, 26, 3, 0.46)' },
    shadows: [],
  },
  'candy-gloss': {
    fontFamily: 'Lilita One',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.14, color: '#fda4af' },
        { offset: 0.5, color: '#f43f5e' },
        { offset: 0.85, color: '#e11d48' },
        { offset: 1, color: '#9f1239' },
      ],
    },
    stroke: { width: 4, color: '#ffffff' },
    extrusion: { steps: 5, dx: 0, dy: 1.4, startColor: '#881337', endColor: '#4c0519' },
    castShadow: { dx: 0, dy: 8, blur: 12, color: 'rgba(76, 5, 25, 0.4)' },
    shadows: [],
  },
  // ---- poster stickers ------------------------------------------------------------------
  // Three bright stops on a vertical ramp, a fat white border and a soft paper-lift shadow.
  // No horizon break and no chrome: these are meant to be read from across a school yard.
  'sticker-royal': {
    fontFamily: 'Lilita One',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#38bdf8' },
        { offset: 0.45, color: '#2563eb' },
        { offset: 1, color: '#1e3a8a' },
      ],
    },
    stroke: { width: 6, color: '#ffffff' },
    castShadow: { dx: 0, dy: 4, blur: 10, color: 'rgba(15, 23, 42, 0.28)' },
    heavyStroke: true,
    shadows: [],
  },
  'sticker-forest': {
    fontFamily: 'Kaushan Script',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#4ade80' },
        { offset: 0.5, color: '#16a34a' },
        { offset: 1, color: '#14532d' },
      ],
    },
    stroke: { width: 7, color: '#ffffff' },
    castShadow: { dx: 0, dy: 5, blur: 12, color: 'rgba(20, 83, 45, 0.28)' },
    heavyStroke: true,
    shadows: [],
  },
  'sticker-coral': {
    fontFamily: 'Kaushan Script',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fbbf24' },
        { offset: 0.42, color: '#f97316' },
        { offset: 1, color: '#dc2626' },
      ],
    },
    stroke: { width: 7, color: '#ffffff' },
    castShadow: { dx: 0, dy: 5, blur: 12, color: 'rgba(153, 27, 27, 0.28)' },
    heavyStroke: true,
    shadows: [],
  },
  'cartoon-bubble-blue': {
    fontFamily: 'Lilita One',
    weight: '900',
    // Sky to royal: a bright top edge and a deep foot, the way a printed sign is lit from above.
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#7dd3fc' },
        { offset: 0.18, color: '#38bdf8' },
        { offset: 0.55, color: '#0284c7' },
        { offset: 1, color: '#1d4ed8' },
      ],
    },
    // 6 px at the 72 px reference — half of it shows past the glyph edge, so 6 px of white — and a
    // near-black ring rather than navy: the reference sign's outer line is ink, not a tint of the
    // fill, and a tint reads as a soft edge at banner size.
    stroke: { width: 6, color: '#ffffff' },
    heavyStroke: true,
    outline: { width: 3.5, color: '#18181b' },
    // A two-step dark lip under the face. Small and hard: it is the thickness of a die-cut sticker,
    // not a 3D block.
    extrusion: { steps: 2, dx: 0, dy: 1.5, startColor: '#18181b', endColor: '#18181b' },
    castShadow: { dx: 0, dy: 5, blur: 8, color: 'rgba(15, 23, 42, 0.35)' },
    // The gentle classroom-banner smile. Belongs to the style, so a template gets it for free and an
    // element's own `textCurve` still overrides it.
    arc: 0.08,
    shadows: [],
  },
  'cartoon-bubble-pink': {
    fontFamily: 'Lilita One',
    weight: '900',
    // Candy to magenta, lit the same way as the blue so a pair of signs reads as a pair.
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fbcfe8' },
        { offset: 0.18, color: '#f472b6' },
        { offset: 0.55, color: '#ec4899' },
        { offset: 1, color: '#be185d' },
      ],
    },
    stroke: { width: 6, color: '#ffffff' },
    heavyStroke: true,
    outline: { width: 3.5, color: '#18181b' },
    extrusion: { steps: 2, dx: 0, dy: 1.5, startColor: '#18181b', endColor: '#18181b' },
    castShadow: { dx: 0, dy: 5, blur: 8, color: 'rgba(15, 23, 42, 0.35)' },
    arc: 0.08,
    shadows: [],
  },
  // The rest of the pencil-playful sign set. Same grammar as blue and pink — a vertical ramp inside
  // a doubled white rim inside an ink keyline, with the two-step lip of a die-cut sticker — tuned to
  // 4.5 px of rim and a 6 px blur so the smaller sign words ("Read", "Grow") stay crisp.
  'cartoon-bubble-magenta': {
    fontFamily: 'Lilita One',
    weight: '900',
    // Rose to wine, lit from above like its siblings so a row of signs reads as a set.
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffafd8' },
        { offset: 0.25, color: '#f43f5e' },
        { offset: 0.85, color: '#be123c' },
        { offset: 1, color: '#881337' },
      ],
    },
    // 4.5 px at the 72 px reference, doubled and half-hidden by the fill, so 4.5 px of white shows.
    stroke: { width: 4.5, color: '#ffffff' },
    heavyStroke: true,
    outline: { width: 3.5, color: '#18181b' },
    extrusion: { steps: 2, dx: 0, dy: 1.5, startColor: '#18181b', endColor: '#18181b' },
    castShadow: { dx: 0, dy: 4, blur: 6, color: 'rgba(15, 23, 42, 0.22)' },
    arc: 0.08,
    shadows: [],
  },
  'cartoon-bubble-cyan': {
    fontFamily: 'Lilita One',
    weight: '900',
    // Ice to petrol: the cool member of the set, with a slightly longer ramp to the deep stop.
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#a5f3fc' },
        { offset: 0.35, color: '#06b6d4' },
        { offset: 0.85, color: '#0891b2' },
        { offset: 1, color: '#164e63' },
      ],
    },
    stroke: { width: 4.5, color: '#ffffff' },
    heavyStroke: true,
    outline: { width: 3.5, color: '#18181b' },
    extrusion: { steps: 2, dx: 0, dy: 1.5, startColor: '#18181b', endColor: '#18181b' },
    castShadow: { dx: 0, dy: 4, blur: 6, color: 'rgba(15, 23, 42, 0.22)' },
    arc: 0.08,
    shadows: [],
  },
  'cartoon-bubble-purple': {
    fontFamily: 'Lilita One',
    weight: '900',
    // Lilac to aubergine, the same 0.35 mid as cyan so the two read as one weight of colour.
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#e9d5ff' },
        { offset: 0.35, color: '#a855f7' },
        { offset: 0.85, color: '#7e22ce' },
        { offset: 1, color: '#581c87' },
      ],
    },
    stroke: { width: 4.5, color: '#ffffff' },
    heavyStroke: true,
    outline: { width: 3.5, color: '#18181b' },
    extrusion: { steps: 2, dx: 0, dy: 1.5, startColor: '#18181b', endColor: '#18181b' },
    castShadow: { dx: 0, dy: 4, blur: 6, color: 'rgba(15, 23, 42, 0.22)' },
    arc: 0.08,
    shadows: [],
  },
  // The sub-line of the set: identical rim and keyline so it stacks under a coloured sign, but a
  // graphite-to-near-black ramp and no lip — it carries secondary words, so it must not out-shout
  // the one above. Shorter shadow, thinner ring, and flat: an arc is a headline gesture.
  'cartoon-body-black': {
    fontFamily: 'Lilita One',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#4b5563' },
        { offset: 0.2, color: '#1f2937' },
        { offset: 1, color: '#030712' },
      ],
    },
    stroke: { width: 4, color: '#ffffff' },
    heavyStroke: true,
    outline: { width: 3.2, color: '#18181b' },
    castShadow: { dx: 0, dy: 3, blur: 4, color: 'rgba(15, 23, 42, 0.2)' },
    shadows: [],
  },
  'sticker-teal': {
    fontFamily: 'Fredoka',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#2dd4bf' },
        { offset: 0.55, color: '#0f766e' },
        { offset: 1, color: '#134e4a' },
      ],
    },
    stroke: { width: 6, color: '#ffffff' },
    castShadow: { dx: 0, dy: 4, blur: 10, color: 'rgba(19, 78, 74, 0.25)' },
    heavyStroke: true,
    shadows: [],
  },
  // Navy ink on a sunshine swipe: the highlight does the shouting, the type stays calm.
  'brush-sunshine': {
    fontFamily: 'Kaushan Script',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#2563eb' },
        { offset: 0.5, color: '#1e3a8a' },
        { offset: 1, color: '#0f172a' },
      ],
    },
    backdrop: { type: 'brush-swipe', color: '#facc15', paddingX: 28, paddingY: 12 },
    shadows: [],
  },
  // The softer sibling, for teacher-wellness and quote cards.
  'brush-blush': {
    fontFamily: 'Kaushan Script',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#e11d48' },
        { offset: 0.5, color: '#be123c' },
        { offset: 1, color: '#881337' },
      ],
    },
    backdrop: { type: 'brush-swipe', color: '#fbcfe8', paddingX: 24, paddingY: 10 },
    // A blush ribbon reads as a banner, so the style arches slightly; type it flat and it looks
    // like a highlight floating off the word.
    arc: 0.12,
    shadows: [],
  },
  // Indigo ink on a pastel pill: the same idea, tidier, for agendas.
  'pill-highlight': {
    fontFamily: 'Plus Jakarta Sans',
    weight: '900',
    fill: '#1e1b4b',
    backdrop: { type: 'pastel-pill', color: '#e0e7ff', paddingX: 22, paddingY: 10 },
    shadows: [],
  },
  // ---- eco campaign ---------------------------------------------------------------------
  // Plant-a-tree posters: pine and gold, wood and ribbon. Same grammar as the stickers — a heavy
  // authored rim doing the contrast work — but the palette is forest rather than candy.
  'eco-champion': {
    fontFamily: 'Lilita One',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fef08a' },
        { offset: 0.45, color: '#facc15' },
        { offset: 0.85, color: '#eab308' },
        { offset: 1, color: '#ca8a04' },
      ],
    },
    // A pine rim, not white: this is painted signwork, so the outline reads as ink.
    stroke: { width: 6, color: '#14532d' },
    heavyStroke: true,
    extrusion: { steps: 4, dx: 0, dy: 1.5, startColor: '#14532d', endColor: '#052e16' },
    castShadow: { dx: 0, dy: 6, blur: 10, color: 'rgba(5, 46, 22, 0.35)' },
    shadows: [],
  },
  'eco-leaf': {
    fontFamily: 'Lilita One',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#22c55e' },
        { offset: 0.55, color: '#15803d' },
        { offset: 1, color: '#14532d' },
      ],
    },
    stroke: { width: 4, color: '#ffffff' },
    castShadow: { dx: 0, dy: 4, blur: 8, color: 'rgba(20, 83, 45, 0.25)' },
    shadows: [],
  },
  'wood-plank-action': {
    fontFamily: 'Bangers',
    weight: '900',
    italic: true,
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.7, color: '#fef3c7' },
        { offset: 1, color: '#fde68a' },
      ],
    },
    castShadow: { dx: 2, dy: 4, blur: 4, color: 'rgba(42, 20, 6, 0.75)' },
    backdrop: { type: 'wood-plank', color: '#78350f', paddingX: 44, paddingY: 14 },
    shadows: [],
  },
  'eco-ribbon': {
    fontFamily: 'Nunito',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.55, color: '#f0fdf4' },
        { offset: 1, color: '#dcfce7' },
      ],
    },
    backdrop: { type: 'ribbon-banner', color: '#14532d', paddingX: 36, paddingY: 10 },
    shadows: [],
  },
  'forest-script-sticker': {
    fontFamily: 'Pacifico',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#15803d' },
        { offset: 0.5, color: '#166534' },
        { offset: 1, color: '#052e16' },
      ],
    },
    stroke: { width: 6, color: '#ffffff' },
    heavyStroke: true,
    castShadow: { dx: 0, dy: 3, blur: 8, color: 'rgba(20, 83, 45, 0.28)' },
    shadows: [],
  },
  // ---- fiesta & award -------------------------------------------------------------------
  // Trophy gold is the one place a horizon break is not "AI chrome": an award seal has a hard
  // bronze reflection band, and the whole point is that the top half is lit.
  'trophy-gold': {
    fontFamily: 'Bungee',
    weight: '900',
    glints: true,
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fffbeb' },
        { offset: 0.28, color: '#fde047' },
        { offset: 0.48, color: '#eab308' },
        { offset: 0.51, color: '#92400e' },
        { offset: 0.72, color: '#f59e0b' },
        { offset: 0.9, color: '#fef08a' },
        { offset: 1, color: '#ca8a04' },
      ],
    },
    stroke: { width: 2.5, color: '#fef9c3' },
    extrusion: { steps: 5, dx: 0.5, dy: 1.3, startColor: '#b45309', endColor: '#451a03' },
    bloom: [{ blur: 16, color: 'rgba(250, 204, 21, 0.48)' }],
    castShadow: { dx: 0, dy: 8, blur: 14, color: 'rgba(120, 53, 15, 0.56)' },
    shadows: [],
  },
  // A horizontal sweep, not a vertical one: every letter gets its own fiesta hue, which is the
  // only way a one-word headline can carry six colours without looking striped.
  'fiesta-mosaic': {
    fontFamily: 'Lilita One',
    weight: '900',
    gradient: {
      angle: 90,
      stops: [
        { offset: 0, color: '#dc2626' },
        { offset: 0.22, color: '#eab308' },
        { offset: 0.42, color: '#ea580c' },
        { offset: 0.62, color: '#16a34a' },
        { offset: 0.8, color: '#0d9488' },
        { offset: 1, color: '#78350f' },
      ],
    },
    stroke: { width: 7, color: '#ffffff' },
    heavyStroke: true,
    castShadow: { dx: 0, dy: 5, blur: 12, color: 'rgba(124, 45, 18, 0.36)' },
    shadows: [],
  },
  'parchment-script': {
    fontFamily: 'Kaushan Script',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#27272a' },
        { offset: 0.55, color: '#18181b' },
        { offset: 1, color: '#09090b' },
      ],
    },
    backdrop: { type: 'brush-swipe', color: '#fef3c7', paddingX: 32, paddingY: 12 },
    shadows: [],
  },
  'folklore-wood': {
    fontFamily: 'Bungee',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fffbeb' },
        { offset: 0.65, color: '#fde68a' },
        { offset: 1, color: '#f59e0b' },
      ],
    },
    stroke: { width: 3.5, color: '#291002' },
    castShadow: { dx: 0, dy: 4, blur: 6, color: 'rgba(69, 26, 3, 0.65)' },
    backdrop: { type: 'wood-plank', color: '#78350f', paddingX: 44, paddingY: 14 },
    shadows: [],
  },
  // ---- children's books & reading corners ------------------------------------------------
  // Crayon-bright, die-cut, and unafraid: these are read by a five-year-old across a classroom.
  'storybook-crayon': {
    fontFamily: 'Baloo 2',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fde047' },
        { offset: 0.5, color: '#fb923c' },
        { offset: 1, color: '#f43f5e' },
      ],
    },
    stroke: { width: 4, color: '#ffffff' },
    heavyStroke: true,
    extrusion: { steps: 4, dx: 0, dy: 1.5, startColor: '#1d4ed8', endColor: '#1e3a8a' },
    castShadow: { dx: 0, dy: 6, blur: 10, color: 'rgba(30, 58, 138, 0.3)' },
    shadows: [],
  },
  'fairytale-sparkle': {
    fontFamily: 'Chewy',
    weight: '900',
    glints: true,
    gradient: {
      angle: 160,
      stops: [
        { offset: 0, color: '#fdf4ff' },
        { offset: 0.35, color: '#e879f9' },
        { offset: 0.7, color: '#818cf8' },
        { offset: 1, color: '#38bdf8' },
      ],
    },
    stroke: { width: 2.5, color: '#ffffff' },
    bloom: [{ blur: 12, color: 'rgba(192, 132, 252, 0.55)' }],
    castShadow: { dx: 0, dy: 5, blur: 10, color: 'rgba(49, 46, 129, 0.3)' },
    shadows: [],
  },
  'reading-nook-sage': {
    fontFamily: 'Fredoka',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#34d399' },
        { offset: 0.55, color: '#059669' },
        { offset: 1, color: '#065f46' },
      ],
    },
    stroke: { width: 6, color: '#fffbeb' },
    heavyStroke: true,
    // Deeper than the other sage tones: the arched header sits over a sunlit window in the nook
    // poster, and a 0.22 shadow dissolves into that wall instead of lifting the letters off it.
    castShadow: { dx: 0, dy: 4, blur: 10, color: 'rgba(6, 78, 59, 0.38)' },
    // A reading-corner header wants the gentle smile, and it belongs to the *style*: arch it here
    // and every page that uses it agrees, with the Curve control still free to override.
    arc: 0.11,
    shadows: [],
  },
  'storytime-banner': {
    fontFamily: 'Nunito',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.5, color: '#fffbeb' },
        { offset: 1, color: '#fef3c7' },
      ],
    },
    castShadow: { dx: 0, dy: 2, blur: 4, color: 'rgba(67, 20, 7, 0.45)' },
    backdrop: { type: 'ribbon-banner', color: '#c2410c', paddingX: 36, paddingY: 12 },
    shadows: [],
  },
  // ---- reading-corner forms ---------------------------------------------------------------
  // Printed at A4 on a school photocopier: three colours, a cream die-cut so the words survive a
  // grey machine, and no bloom that a mono print would turn into mud.
  'champs-basa-blue': {
    fontFamily: 'Fredoka',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#60a5fa' },
        { offset: 0.5, color: '#2563eb' },
        { offset: 1, color: '#1e3a8a' },
      ],
    },
    stroke: { width: 4, color: '#eff6ff' },
    heavyStroke: true,
    castShadow: { dx: 0, dy: 3, blur: 6, color: 'rgba(30, 58, 138, 0.3)' },
    shadows: [],
  },
  'champs-kasadya-coral': {
    fontFamily: 'Fredoka',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fb7185' },
        { offset: 0.55, color: '#e11d48' },
        { offset: 1, color: '#9f1239' },
      ],
    },
    stroke: { width: 3, color: '#fff1f2' },
    heavyStroke: true,
    castShadow: { dx: 0, dy: 2, blur: 5, color: 'rgba(159, 18, 57, 0.26)' },
    shadows: [],
  },
  'champs-gold-ribbon': {
    fontFamily: 'Nunito',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fef3c7' },
        { offset: 0.5, color: '#fbbf24' },
        { offset: 1, color: '#b45309' },
      ],
    },
    castShadow: { dx: 0, dy: 2, blur: 4, color: 'rgba(24, 24, 27, 0.4)' },
    backdrop: { type: 'ribbon-banner', color: '#0f766e', paddingX: 34, paddingY: 12 },
    shadows: [],
  },

  // No stroke on purpose: these are set at 25px inside a 14 mm band, and an outline at that size
  // eats the letterform. A two-tone cream keeps the band's colour family without hurting a
  // five-metre read or a mono photocopy.
  'champs-level-emergent': {
    fontFamily: 'Baloo 2',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.55, color: '#f0fdf4' },
        { offset: 1, color: '#dcfce7' },
      ],
    },
    shadows: [],
  },
  'champs-level-beginning': {
    fontFamily: 'Baloo 2',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.55, color: '#eff6ff' },
        { offset: 1, color: '#dbeafe' },
      ],
    },
    shadows: [],
  },
  'champs-level-transitional': {
    fontFamily: 'Baloo 2',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 0.55, color: '#fffbeb' },
        { offset: 1, color: '#fef3c7' },
      ],
    },
    shadows: [],
  },

  // The reef theme's title and the cultural theme's title, so the tarpapel theme swap can name a
  // word art per theme instead of a colour per theme.
  'underwater-bubble': {
    fontFamily: 'Baloo 2',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#a5f3fc' },
        { offset: 0.45, color: '#38bdf8' },
        { offset: 1, color: '#0369a1' },
      ],
    },
    stroke: { width: 4, color: '#ecfeff' },
    heavyStroke: true,
    castShadow: { dx: 0, dy: 3, blur: 8, color: 'rgba(3, 105, 161, 0.35)' },
    shadows: [],
  },
  'cultural-hablon': {
    fontFamily: 'Lilita One',
    weight: '900',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fcd34d' },
        { offset: 0.5, color: '#b45309' },
        { offset: 1, color: '#7f1d1d' },
      ],
    },
    stroke: { width: 3, color: '#fffbeb' },
    heavyStroke: true,
    shadows: [],
  },

  // ---- portfolios ------------------------------------------------------------------------
  // Refined, not shouted: a hairline trim and a soft lift. 800 rather than 900 so a serif or a
  // geometric sans keeps its shapes — the two styles that look wrong at poster weight.
  'portfolio-editorial': {
    fontFamily: 'Playfair Display',
    weight: '800',
    gradient: {
      angle: 165,
      stops: [
        { offset: 0, color: '#475569' },
        { offset: 0.45, color: '#1e293b' },
        { offset: 1, color: '#0f172a' },
      ],
    },
    stroke: { width: 1.5, color: '#d97706' },
    castShadow: { dx: 0, dy: 4, blur: 12, color: 'rgba(15, 23, 42, 0.22)' },
    shadows: [],
  },
  'portfolio-indigo': {
    fontFamily: 'Plus Jakarta Sans',
    weight: '800',
    gradient: {
      angle: 135,
      stops: [
        { offset: 0, color: '#4f46e5' },
        { offset: 0.55, color: '#2563eb' },
        { offset: 1, color: '#0d9488' },
      ],
    },
    stroke: { width: 1.5, color: '#ffffff' },
    castShadow: { dx: 0, dy: 6, blur: 16, color: 'rgba(37, 99, 235, 0.22)' },
    shadows: [],
  },
  // ---- 8 new premium WordArt styles with paired Google Fonts ---------------------------
  'retro-3d-extrude': {
    fontFamily: 'Fraunces',
    weight: '800',
    letterSpacingEm: -0.025,
    lineHeight: 0.98,
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fff7ed' },
        { offset: 0.48, color: '#f5d0a9' },
        { offset: 1, color: '#e07a5f' },
      ],
    },
    stroke: { width: 2.2, color: '#2f1b14' },
    extrusion: { steps: 5, dx: 1, dy: 1, startColor: '#4a2511', endColor: '#26120a' },
    shadows: [],
    lockup: {
      kickerFamily: 'DM Sans',
      kickerWeight: '700',
      kickerTrackingEm: 0.16,
      kickerUppercase: true,
      scaleRatio: 3.8,
      sampleKicker: 'VINTAGE EDITION',
    },
  },
  'editorial-metallic-foil': {
    fontFamily: 'Bodoni Moda',
    weight: '800',
    letterSpacingEm: -0.02,
    lineHeight: 1.0,
    gradient: {
      angle: 135,
      stops: [
        { offset: 0, color: '#8c6239' },
        { offset: 0.25, color: '#f5e1a4' },
        { offset: 0.5, color: '#d4af37' },
        { offset: 0.78, color: '#fff3c4' },
        { offset: 1, color: '#7a5226' },
      ],
    },
    shadows: [
      { dx: 0, dy: -1, blur: 0, color: 'rgba(255, 248, 220, 0.65)' },
      { dx: 0, dy: 4, blur: 10, color: 'rgba(122, 82, 38, 0.24)' },
    ],
    lockup: {
      kickerFamily: 'Montserrat',
      kickerWeight: '600',
      kickerTrackingEm: 0.18,
      kickerUppercase: true,
      scaleRatio: 4.2,
      sampleKicker: 'AUTUMN COLLECTION',
    },
  },
  'die-cut-sticker': {
    fontFamily: 'Fredoka',
    weight: '900',
    letterSpacingEm: -0.02,
    lineHeight: 1.02,
    fill: '#f43f5e',
    stroke: { width: 7.2, color: '#ffffff' },
    heavyStroke: true,
    castShadow: { dx: 0, dy: 8, blur: 18, color: 'rgba(15, 23, 42, 0.18)' },
    shadows: [],
    lockup: {
      kickerFamily: 'Nunito',
      kickerWeight: '700',
      kickerTrackingEm: 0.14,
      kickerUppercase: true,
      scaleRatio: 3.6,
      sampleKicker: 'LIMITED DROP',
    },
  },
  'knockout-offset': {
    fontFamily: 'Bebas Neue',
    weight: '900',
    letterSpacingEm: 0.02,
    lineHeight: 0.95,
    textTransform: 'uppercase',
    fill: '#0f172a',
    ghostOffset: { dxEm: 0.06, dyEm: 0.06, width: 2, color: '#0f172a', opacity: 0.55 },
    shadows: [],
    lockup: {
      kickerFamily: 'Inter',
      kickerWeight: '600',
      kickerTrackingEm: 0.2,
      kickerUppercase: true,
      scaleRatio: 4.0,
      sampleKicker: 'HEADLINE SERIES',
    },
  },
  'brutalist-block': {
    fontFamily: 'Bricolage Grotesque',
    weight: '800',
    letterSpacingEm: -0.04,
    lineHeight: 0.96,
    fill: '#facc15',
    stroke: { width: 1.5, color: '#111827' },
    shadows: [
      { dx: 1, dy: 1, blur: 0, color: '#111827' },
      { dx: 2, dy: 2, blur: 0, color: '#111827' },
      { dx: 3, dy: 3, blur: 0, color: '#111827' },
      { dx: 4, dy: 4, blur: 0, color: '#111827' },
      { dx: 5, dy: 5, blur: 0, color: '#111827' },
      { dx: 6, dy: 6, blur: 0, color: '#111827' },
    ],
    lockup: {
      kickerFamily: 'Space Mono',
      kickerWeight: '700',
      kickerTrackingEm: 0.16,
      kickerUppercase: true,
      kickerPillColor: '#111827',
      kickerPillTextColor: '#facc15',
      scaleRatio: 3.8,
      sampleKicker: 'ISSUE 04',
    },
  },
  'dual-neon-glow': {
    fontFamily: 'Space Grotesk',
    weight: '800',
    letterSpacingEm: -0.03,
    lineHeight: 1.0,
    fill: '#f8fafc',
    bloom: [
      { blur: 6, color: '#38bdf8' },
      { blur: 24, color: 'rgba(56, 189, 248, 0.45)' },
    ],
    shadows: [],
    lockup: {
      kickerFamily: 'Work Sans',
      kickerWeight: '600',
      kickerTrackingEm: 0.2,
      kickerUppercase: true,
      scaleRatio: 4.0,
      sampleKicker: 'AFTER HOURS',
    },
  },
  'classic-letterpress': {
    fontFamily: 'Cinzel',
    weight: '800',
    letterSpacingEm: 0.04,
    lineHeight: 1.08,
    fill: '#334155',
    shadows: [
      { dx: 1, dy: 1, blur: 0, color: 'rgba(255, 255, 255, 0.6)' },
      { dx: -1, dy: -1, blur: 1, color: 'rgba(15, 23, 42, 0.22)' },
    ],
    lockup: {
      kickerFamily: 'IBM Plex Sans',
      kickerWeight: '500',
      kickerTrackingEm: 0.2,
      kickerUppercase: true,
      scaleRatio: 4.4,
      sampleKicker: 'CERTIFICATE OF MERIT',
    },
  },
  'warm-editorial-script': {
    fontFamily: 'Berkshire Swash',
    weight: '800',
    letterSpacingEm: -0.01,
    lineHeight: 1.06,
    gradient: {
      angle: 170,
      stops: [
        { offset: 0, color: '#9a3412' },
        { offset: 0.5, color: '#c2410c' },
        { offset: 1, color: '#7c2d12' },
      ],
    },
    shadows: [{ dx: 0, dy: 4, blur: 10, color: 'rgba(124, 45, 18, 0.22)' }],
    lockup: {
      kickerFamily: 'Lato',
      kickerWeight: '700',
      kickerTrackingEm: 0.2,
      kickerUppercase: true,
      scaleRatio: 4.2,
      sampleKicker: 'HANDCRAFTED STORIES',
    },
  },
  // ---- 3 painted texture WordArt styles (editable text + procedural pigment/brush/chalk) ---
  'watercolor-wash': {
    fontFamily: 'Kaushan Script',
    weight: '800',
    letterSpacingEm: -0.01,
    lineHeight: 1.08,
    texture: 'watercolor',
    gradient: {
      angle: 125,
      stops: [
        { offset: 0, color: '#0d9488' },
        { offset: 0.35, color: '#2563eb' },
        { offset: 0.7, color: '#9333ea' },
        { offset: 1, color: '#e11d48' },
      ],
    },
    shadows: [
      { dx: 0, dy: 2, blur: 6, color: 'rgba(37, 99, 235, 0.24)' },
      { dx: 1, dy: 4, blur: 10, color: 'rgba(147, 51, 234, 0.16)' },
    ],
    lockup: {
      kickerFamily: 'Montserrat',
      kickerWeight: '600',
      kickerTrackingEm: 0.18,
      kickerUppercase: true,
      scaleRatio: 4.0,
      sampleKicker: 'HAND PAINTED',
    },
  },
  'acrylic-brush': {
    fontFamily: 'Permanent Marker',
    weight: '800',
    letterSpacingEm: -0.02,
    lineHeight: 1.04,
    texture: 'acrylic',
    gradient: {
      angle: 155,
      stops: [
        { offset: 0, color: '#fb923c' },
        { offset: 0.4, color: '#ea580c' },
        { offset: 0.75, color: '#be123c' },
        { offset: 1, color: '#7c2d12' },
      ],
    },
    stroke: { width: 1.5, color: '#fff7ed' },
    shadows: [
      { dx: 2, dy: 2, blur: 0, color: 'rgba(124, 45, 18, 0.32)' },
      { dx: 3, dy: 5, blur: 10, color: 'rgba(124, 45, 18, 0.22)' },
    ],
    lockup: {
      kickerFamily: 'DM Sans',
      kickerWeight: '700',
      kickerTrackingEm: 0.16,
      kickerUppercase: true,
      scaleRatio: 3.8,
      sampleKicker: 'STUDIO IMPASTO',
    },
  },
  'chalk-crayon': {
    fontFamily: 'Patrick Hand',
    weight: '800',
    letterSpacingEm: 0.02,
    lineHeight: 1.04,
    texture: 'chalk',
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#fef9c3' },
        { offset: 0.5, color: '#fde68a' },
        { offset: 1, color: '#bae6fd' },
      ],
    },
    shadows: [
      { dx: 0, dy: 0, blur: 3, color: 'rgba(254, 249, 195, 0.32)' },
      { dx: 1, dy: 2, blur: 0, color: 'rgba(15, 23, 42, 0.45)' },
    ],
    lockup: {
      kickerFamily: 'Nunito',
      kickerWeight: '700',
      kickerTrackingEm: 0.18,
      kickerUppercase: true,
      scaleRatio: 3.8,
      sampleKicker: 'CHALKBOARD ART',
    },
  },
  // ---- 6 Buwan ng Wika heritage styles (the August title looks) --------------------------------
  /*
   * A celebration title has to survive a cream parchment, a maroon certificate and a school tarpapel
   * — often printed on a school's inkjet, at one metre. So every one of these is drawn around a hard
   * rim: the face carries the colour, the rim carries the contrast, and the shadow is the warm
   * umber of the paper rather than a grey drop shadow.
   *
   * The two light faces (kalayaan gold, capiz pearl) are flagged `dark` in the catalogue, because a
   * pale face on a white tile is the same failure the gallery already knew: the swatch looks empty
   * and the style looks broken.
   */
  'wika-maroon-gold': {
    fontFamily: 'Playfair Display',
    weight: '800',
    letterSpacingEm: -0.012,
    lineHeight: 1.04,
    gradient: {
      angle: 160,
      stops: [
        { offset: 0, color: '#991b1b' },
        { offset: 1, color: '#7f1d1d' },
      ],
    },
    // Cream rim inside, ochre keyline outside: the pair that makes a maroon title read on cream
    // parchment without turning into a white outline.
    stroke: { width: 3, color: '#fef3c7' },
    heavyStroke: true,
    outline: { width: 1.6, color: '#d97706' },
    shadows: [
      { dx: 1, dy: 2, blur: 0, color: 'rgba(68, 32, 12, 0.26)' },
      { dx: 0, dy: 5, blur: 9, color: 'rgba(68, 32, 12, 0.22)' },
    ],
    lockup: {
      kickerFamily: 'DM Sans',
      kickerWeight: '700',
      kickerTrackingEm: 0.22,
      kickerUppercase: true,
      scaleRatio: 4.2,
      sampleKicker: 'PAMBANSANG',
    },
  },
  'wika-bamboo-ochre': {
    fontFamily: 'Fredoka',
    weight: '700',
    letterSpacingEm: -0.005,
    lineHeight: 1.03,
    gradient: {
      angle: 168,
      stops: [
        { offset: 0, color: '#fbbf24' },
        { offset: 0.52, color: '#d97706' },
        { offset: 1, color: '#b45309' },
      ],
    },
    // A thick cream contour (9 px at the 72 px reference) and a hard umber 3D step under it: the
    // proportion of the bamboo-and-abaca sign, not a soft glow.
    stroke: { width: 9, color: '#fffbeb' },
    heavyStroke: true,
    extrusion: { steps: 3, dx: 0, dy: 2, startColor: '#451a03', endColor: '#451a03' },
    shadows: [{ dx: 0, dy: 6, blur: 10, color: 'rgba(69, 26, 3, 0.24)' }],
    lockup: {
      kickerFamily: 'Fredoka',
      kickerWeight: '600',
      kickerTrackingEm: 0.16,
      kickerUppercase: true,
      scaleRatio: 3.8,
      sampleKicker: 'WIKA AT KULTURA',
    },
  },
  'wika-tricolor-fiesta': {
    fontFamily: 'Fredoka',
    weight: '700',
    letterSpacingEm: -0.005,
    lineHeight: 1.03,
    // Horizontal on purpose: a ramp that runs left to right is the flag, and it is also the only
    // direction in which three saturated stops stay separate instead of muddying in the middle.
    gradient: {
      angle: 90,
      stops: [
        { offset: 0, color: '#0038a8' },
        { offset: 0.5, color: '#fcd116' },
        { offset: 1, color: '#ce1126' },
      ],
    },
    stroke: { width: 7, color: '#ffffff' },
    heavyStroke: true,
    shadows: [{ dx: 0, dy: 5, blur: 9, color: 'rgba(15, 23, 42, 0.34)' }],
    lockup: {
      kickerFamily: 'Fredoka',
      kickerWeight: '600',
      kickerTrackingEm: 0.16,
      kickerUppercase: true,
      scaleRatio: 3.8,
      sampleKicker: 'WIKANG PAMBANSA',
    },
  },
  'wika-inabel-teal': {
    fontFamily: 'Fredoka',
    weight: '700',
    letterSpacingEm: -0.005,
    lineHeight: 1.03,
    gradient: {
      angle: 165,
      stops: [
        { offset: 0, color: '#0f766e' },
        { offset: 1, color: '#115e59' },
      ],
    },
    stroke: { width: 7, color: '#fef3c7' },
    heavyStroke: true,
    // The shadow is the weave's own gold, not a neutral: Inabel's crimson-and-gold floats on teal,
    // and a grey shadow under a teal face reads as dirt on the paper.
    shadows: [
      { dx: 0, dy: 4, blur: 8, color: 'rgba(180, 83, 9, 0.34)' },
      { dx: 1, dy: 1, blur: 0, color: 'rgba(69, 26, 3, 0.22)' },
    ],
    lockup: {
      kickerFamily: 'Fredoka',
      kickerWeight: '600',
      kickerTrackingEm: 0.16,
      kickerUppercase: true,
      scaleRatio: 3.9,
      sampleKicker: 'SULOK NG WIKA',
    },
  },
  'wika-kalayaan-gold': {
    fontFamily: 'Lora',
    // Lora ships 400 and 700 here; 700 is its Bold, and a synthesised 800 would smear the serifs
    // the style is drawn around.
    weight: '700',
    letterSpacingEm: 0.01,
    lineHeight: 1.05,
    // Light-to-deep gold with the highlight near the top third, where a foil catches the light, and
    // a burnt-ochre foot so the letters keep their shape on a dark certificate.
    gradient: {
      angle: 132,
      stops: [
        { offset: 0, color: '#fef08a' },
        { offset: 0.46, color: '#f59e0b' },
        { offset: 1, color: '#b45309' },
      ],
    },
    // A crisp, dark umber outline rather than a white rim: gold on a maroon ground needs a keyline
    // that separates it from the paper, and white would read as a sticker.
    stroke: { width: 2.2, color: '#451a03' },
    shadows: [{ dx: 0, dy: 2, blur: 4, color: 'rgba(69, 26, 3, 0.4)' }],
    // The glow is amber and low: a foil glints, it does not neon.
    bloom: [{ blur: 16, color: 'rgba(245, 158, 11, 0.22)' }],
    lockup: {
      kickerFamily: 'Lora',
      kickerWeight: '600',
      kickerTrackingEm: 0.2,
      kickerUppercase: true,
      scaleRatio: 4.0,
      sampleKicker: 'TAUNANG PAGDIRIWANG',
    },
  },
  'wika-capiz-pearl': {
    fontFamily: 'Playfair Display',
    weight: '800',
    letterSpacingEm: -0.008,
    lineHeight: 1.04,
    gradient: {
      angle: 180,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 1, color: '#fef3c7' },
      ],
    },
    // One gold hairline, 1.4 px at the reference: enough to give a white face its edge on a dark
    // ground, thin enough that it never turns into a second typeface.
    stroke: { width: 1.4, color: '#d97706' },
    shadows: [{ dx: 0, dy: 5, blur: 10, color: 'rgba(56, 43, 32, 0.42)' }],
    lockup: {
      kickerFamily: 'Playfair Display',
      kickerWeight: '600',
      kickerTrackingEm: 0.2,
      kickerUppercase: true,
      scaleRatio: 4.2,
      sampleKicker: 'PALATUNTUNAN',
    },
  },
};

/** Paint instructions for a style, or undefined for plain text. */
export function wordArtPaint(style?: WordArtStyle): WordArtPaint | undefined {
  if (!style || style === 'none') return undefined;
  return PAINT[style];
}

/** The weight a style forces on the type (layout must measure with it too). */
/**
 * The exporter-facing view of a style: one angle and one stop list, which is
 * what a CanvasLinearGradient wants. Derived from `PAINT` — never authored by
 * hand — so the canvas module and the stylesheet cannot drift.
 */
export interface WordArtSpec {
  id?: WordArtStyle;
  /** CSS convention: 0deg points up, 180deg points down. */
  angle: number;
  stops: { offset: number; color: string }[];
  /** Linear by default; radial centres the ramp on the box. */
  gradientType?: 'linear' | 'radial';
  italic?: boolean;
  glints?: boolean;
  stroke?: { width: number; color: string };
  heavyStroke?: boolean;
  extrusion?: WordArtExtrusion;
  bloom?: { blur: number; color: string }[];
  castShadow?: WordArtShadow;
  /** Extra authored shadows, painted nearest the glyphs. */
  shadows: WordArtShadow[];
  /** The second keyline outside the rim, if the style has one. */
  outline?: { width: number; color: string };
  /** Hollow stroked offset copy behind the fill (Knockout Offset / Ghost). */
  ghostOffset?: WordArtGhostOffset;
  /** Optional 2-line typographic lockup metadata. */
  lockup?: WordArtLockup;
  /** Optional procedural painted texture inside the glyphs. */
  texture?: WordArtTexture;
  /** Display-appropriate letter-spacing in em. */
  letterSpacingEm?: number;
  /** Display-appropriate line-height. */
  lineHeight?: number;
  /** Optional text transform. */
  textTransform?: 'none' | 'uppercase';
  /** A painted highlight behind the letters, if the style asks for one. */
  backdrop?: WordArtBackdrop;
  /**
   * Style-level arc, in the same units as the Curve control (0–100) divided by 100: `0.15` is the
   * gentle upward smile a banner header wants, `-0.15` the trough. An element's own `textCurve`
   * always wins, and a wrapped or line-broken headline does not take the style's arc at all — see
   * `resolveTextCurve` in `textLayout`.
   */
  arc?: number;
  /** The face the style was drawn for — see `wordArtDefaultFont`. */
  fontFamily?: string;
}

/**
 * The same spec, for a paint that has already been resolved — the element's overrides folded into its
 * preset. Passing nothing is the old behaviour, byte for byte, so every existing caller is unaffected.
 */
export function wordArtSpec(
  style?: WordArtStyle,
  resolved?: WordArtPaint
): WordArtSpec | undefined {
  const paint = resolved ?? wordArtPaint(style);
  if (!paint) return undefined;
  return {
    id: style,
    angle: paint.gradient?.angle ?? 180,
    stops: paint.gradient?.stops ?? [
      { offset: 0, color: paint.fill ?? '#111827' },
      { offset: 1, color: paint.fill ?? '#111827' },
    ],
    gradientType: paint.gradient?.type ?? 'linear',
    italic: paint.italic,
    glints: paint.glints,
    stroke: paint.stroke,
    heavyStroke: paint.heavyStroke,
    extrusion: paint.extrusion,
    bloom: paint.bloom,
    castShadow: paint.castShadow,
    shadows: paint.shadows,
    outline: paint.outline,
    ghostOffset: paint.ghostOffset,
    lockup: paint.lockup,
    texture: paint.texture,
    letterSpacingEm: paint.letterSpacingEm,
    lineHeight: paint.lineHeight,
    textTransform: paint.textTransform,
    backdrop: paint.backdrop,
    arc: paint.arc,
    fontFamily: paint.fontFamily,
  };
}

/**
 * The `.wordart-*` rule for a style, generated from the paint spec. The
 * stylesheet in src/index.css is written by this function (see
 * `scripts/wordart-css.ts`), so a gallery preview and the canvas painter can
 * never disagree about a stop, an outline or a drop shadow.
 */
export function buildWordArtCssRule(style: WordArtStyle, className = `wordart-${style}`): string {
  const paint = wordArtPaint(style);
  if (!paint) return '';
  const lines: string[] = [`  font-weight: ${paint.weight};`];
  if (paint.fontFamily) lines.push(`  font-family: ${fontStack(paint.fontFamily)};`);
  if (paint.italic) lines.push('  font-style: italic;');
  if (paint.letterSpacingEm !== undefined) lines.push(`  letter-spacing: ${paint.letterSpacingEm}em;`);
  if (paint.lineHeight !== undefined) lines.push(`  line-height: ${paint.lineHeight};`);
  if (paint.textTransform && paint.textTransform !== 'none') lines.push(`  text-transform: ${paint.textTransform};`);

  /*
   * A fat rim cannot be a stroke on gradient text.
   *
   * `-webkit-text-stroke` is painted over the glyph *fill*, and a `background-clip: text` gradient
   * is a background, not a fill — Chromium and WebKit both ignore `paint-order` there, so a 0.167em
   * rim swallows the face and the word reads as a white blob. Nor can the rim be a `z-index: -1`
   * pseudo-element: an element's own background paints *before* its negative-z-index children, so
   * the silhouette would still land on top of the gradient.
   *
   * So the split is: the element's own text is the rim (stroke plus a fill in the same colour — a
   * solid die-cut silhouette), and the gradient moves up onto an `::after` copy of the same letters
   * at a positive z-index, where it covers the rim's inner half and nothing else. Same three layers
   * the canvas painter stacks, in the same order: keyline (the drop-shadow ring), rim, face.
   */
  const rimLayer = rimNeedsOwnLayer(paint);
  if (rimLayer) {
    const rimColor = paint.stroke?.color ?? '#ffffff';
    lines.push(
      `  color: ${rimColor};`,
      `  -webkit-text-fill-color: ${rimColor};`,
      `  -webkit-text-stroke: ${strokeCss(paint)};`,
      '  paint-order: stroke fill;',
      // The stacking context the `::after` face is positioned in, and the base the filters apply to.
      '  position: relative;',
      '  z-index: 0;'
    );
  } else if (paint.gradient) {
    const stops = [...paint.gradient.stops]
      .sort((a, b) => a.offset - b.offset)
      .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
      .join(', ');
    const bg = paint.texture
      ? `url("${wordArtTextureDataUri(paint.texture)}"), linear-gradient(${paint.gradient.angle}deg, ${stops})`
      : `linear-gradient(${paint.gradient.angle}deg, ${stops})`;
    lines.push(
      `  background: ${bg};`,
      ...(paint.texture ? ['  background-size: 160px 100px, 100% 100%;'] : []),
      '  -webkit-background-clip: text;',
      '  -webkit-text-fill-color: transparent;'
    );
  }
  // A rim layer already set its own fill, but a rim over a flat colour still needs the colour.
  if (!rimLayer && !paint.gradient && paint.fill) lines.push(`  color: ${paint.fill};`);

  if (paint.stroke && !rimLayer) {
    lines.push(`  -webkit-text-stroke: ${strokeCss(paint)};`);
    // Canvas paints the outline behind the fill; without this the DOM paints it
    // on top and the two renderers disagree about how thick the letters look.
    lines.push('  paint-order: stroke fill;');
  }
  // The keyline ring goes down first. CSS applies drop-shadow filters in list order, each to the
  // output of the last, so a hairline ring listed *after* a blurred cast shadow gets stamped around
  // the blur instead of around the letters — a dark fringe floating in the shadow. First in the
  // list means the ring hugs the glyphs and the blur is added outside it.
  const filters: string[] = [];
  if (paint.outline) {
    // One `webkit-text-stroke` per element, and the rim already has it. A ring of hairline
    // `drop-shadow`s is the preview's stand-in for the second keyline; the canvas paints the real
    // thing (ElementRenderer adds a silhouette layer, wordArtCanvas a pass).
    //
    // In em, like the rim it clears — a 2 px offset around an 0.25 em rim is a 2 px keyline on a
    // 72 px letter and a hairline on a 138 px one; `drop-shadow()` takes any length, em included.
    const ringEm = Math.max(0.5, paint.outline.width) / 72;
    const asEm = (value: number) => `${Math.round(value * 1000) / 1000}em`;
    for (const [dx, dy] of RING_OFFSETS) {
      filters.push(`drop-shadow(${asEm(dx * ringEm)} ${asEm(dy * ringEm)} 0 ${paint.outline.color})`);
    }
  }
  for (const shadow of wordArtShadowChain(paint)) filters.push(`drop-shadow(${shadowCss(shadow)})`);
  if (filters.length) lines.push(`  filter:\n${filters.map((f) => `    ${f}`).join('\n')};`);

  const rule = `.${className} {\n${lines.join('\n')}\n}`;
  if (paint.ghostOffset) {
    const g = paint.ghostOffset;
    const strokeEm = wordArtEmSize(g.width);
    return `${rule.replace(/\n\}$/, '\n  position: relative;\n  z-index: 0;\n}')}

.${className}::before {
  content: attr(data-text);
  position: absolute;
  left: ${g.dxEm}em;
  top: ${g.dyEm}em;
  z-index: -1;
  color: transparent;
  -webkit-text-fill-color: transparent;
  -webkit-text-stroke: ${strokeEm} ${g.color};
  paint-order: stroke fill;
  opacity: ${g.opacity};
  pointer-events: none;
}`;
  }
  if (!rimLayer || !paint.gradient) return rule;

  const stops = [...paint.gradient.stops]
    .sort((a, b) => a.offset - b.offset)
    .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
    .join(', ');
  // `data-text` is the tile's own text ("Aa" in the picker, "WordArt" in the gallery), so the face is
  // the same letters by construction rather than a second guess at them. `-webkit-text-stroke: 0` is
  // load-bearing: the property inherits, and without the reset this copy would eat the gradient too.
  // Pinned at the top-left rather than stretched: the box then shrinks to the text, so the face sits
  // on the rim even if the tile centres or truncates its label.
  return `${rule}

.${className}::after {
  content: attr(data-text);
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1;
  background: linear-gradient(${paint.gradient.angle}deg, ${stops});
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  -webkit-text-stroke: 0;
  pointer-events: none;
}`;
}

/**
 * Deterministic inline SVG data-URI overlay that paints real pigment blooms (watercolor),
 * directional bristle streaks (acrylic), or dusty tooth grain (chalk) inside editable letters.
 */
export function wordArtTextureDataUri(texture: WordArtTexture): string {
  const svgs: Record<WordArtTexture, string> = {
    watercolor:
      "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='100' viewBox='0 0 160 100'>" +
      "<ellipse cx='32' cy='28' rx='38' ry='22' fill='#ffffff' fill-opacity='0.24'/>" +
      "<ellipse cx='120' cy='24' rx='42' ry='20' fill='#fde68a' fill-opacity='0.22'/>" +
      "<ellipse cx='78' cy='70' rx='48' ry='24' fill='#0f172a' fill-opacity='0.14'/>" +
      "<ellipse cx='24' cy='78' rx='30' ry='18' fill='#38bdf8' fill-opacity='0.2'/>" +
      "<ellipse cx='138' cy='74' rx='34' ry='19' fill='#f472b6' fill-opacity='0.22'/>" +
      "<circle cx='58' cy='38' r='10' fill='#ffffff' fill-opacity='0.18'/>" +
      "<circle cx='106' cy='52' r='13' fill='#ffffff' fill-opacity='0.14'/>" +
      '</svg>',
    acrylic:
      "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='100' viewBox='0 0 160 100'>" +
      "<path d='M-10 22 L170 8' stroke='#ffffff' stroke-opacity='0.3' stroke-width='9' stroke-linecap='round'/>" +
      "<path d='M-10 38 L170 24' stroke='#fef3c7' stroke-opacity='0.24' stroke-width='4' stroke-linecap='round'/>" +
      "<path d='M-10 58 L170 46' stroke='#7c2d12' stroke-opacity='0.22' stroke-width='8' stroke-linecap='round'/>" +
      "<path d='M-10 74 L170 62' stroke='#ffffff' stroke-opacity='0.25' stroke-width='5' stroke-linecap='round'/>" +
      "<path d='M-10 92 L170 78' stroke='#fde68a' stroke-opacity='0.2' stroke-width='6' stroke-linecap='round'/>" +
      '</svg>',
    chalk:
      "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='80' viewBox='0 0 120 80'>" +
      "<g fill='#0f172a' fill-opacity='0.24'>" +
      "<circle cx='8' cy='10' r='1.4'/><circle cx='24' cy='6' r='1'/><circle cx='46' cy='14' r='1.6'/>" +
      "<circle cx='72' cy='9' r='1.1'/><circle cx='96' cy='12' r='1.5'/><circle cx='112' cy='20' r='1.2'/>" +
      "<circle cx='16' cy='32' r='1.5'/><circle cx='38' cy='28' r='1'/><circle cx='62' cy='34' r='1.7'/>" +
      "<circle cx='88' cy='30' r='1.2'/><circle cx='106' cy='42' r='1.5'/><circle cx='12' cy='56' r='1.3'/>" +
      "<circle cx='34' cy='60' r='1.6'/><circle cx='58' cy='52' r='1.1'/><circle cx='82' cy='64' r='1.5'/>" +
      "<circle cx='102' cy='68' r='1.2'/><circle cx='22' cy='74' r='1.4'/><circle cx='68' cy='76' r='1.2'/>" +
      '</g>' +
      "<g fill='#ffffff' fill-opacity='0.3'>" +
      "<circle cx='18' cy='16' r='1.3'/><circle cx='54' cy='22' r='1.2'/><circle cx='80' cy='18' r='1.4'/>" +
      "<circle cx='30' cy='44' r='1.2'/><circle cx='70' cy='46' r='1.4'/><circle cx='94' cy='54' r='1.2'/>" +
      "<circle cx='44' cy='70' r='1.3'/><circle cx='110' cy='62' r='1.1'/>" +
      '</g>' +
      '</svg>',
  };
  return `data:image/svg+xml,${encodeURIComponent(svgs[texture])}`;
}

/** Families that need a cursive fallback rather than a sans one when they fail to load. */
const SCRIPT_FAMILIES: ReadonlySet<string> = new Set([
  'Kaushan Script',
  'Pacifico',
  'Chewy',
  'Patrick Hand',
  'Berkshire Swash',
  'Caveat',
  'Permanent Marker',
]);

/** Families that need a serif fallback rather than a sans one when they fail to load. */
const SERIF_FAMILIES: ReadonlySet<string> = new Set([
  'Playfair Display',
  'Fraunces',
  'Bodoni Moda',
  'Cinzel',
  'Libre Caslon Text',
]);

/**
 * A CSS `font-family` value for one of the style faces, with a fallback that does not turn a brush
 * script or editorial serif into Helvetica the moment the webfont is slow.
 */
export function fontStack(family: string): string {
  const generic = SCRIPT_FAMILIES.has(family)
    ? 'cursive'
    : SERIF_FAMILIES.has(family)
      ? 'serif'
      : 'sans-serif';
  return `'${family}', ${generic}`;
}

/**
 * The typeface this style was drawn for, if it has one.
 *
 * Every style does now, but the signature stays optional: a future style that is a *material* rather
 * than a letterform can decline, and the picker then leaves the document's font alone.
 */
export function wordArtDefaultFont(style?: WordArtStyle): string | undefined {
  return wordArtPaint(style)?.fontFamily;
}

/** Every rule, in catalogue order — the body of the WordArt block in index.css. */
export function buildWordArtStylesheet(): string {
  return WORD_ART_STYLES.map((style) => buildWordArtCssRule(style.id, style.className)).join('\n\n');
}

export interface WordArtGlint {
  /** Centre, in element-local pixels. */
  x: number;
  y: number;
  /** Outer radius of the four-point star. */
  radius: number;
  /** Rotation in radians. */
  rotation: number;
  opacity: number;
}

/** Where the sparkles land, as fractions of the text box. */
const GLINT_ANCHORS: { fx: number; fy: number; scale: number; opacity: number }[] = [
  { fx: 0.08, fy: 0.14, scale: 1, opacity: 0.95 }, // top-left, the hero sparkle
  { fx: 0.92, fy: 0.1, scale: 0.85, opacity: 0.85 }, // top-right
  { fx: 0.38, fy: 0.78, scale: 0.55, opacity: 0.6 }, // lower specular
];

/** Too small to read, too large to sit on the letters. */
const GLINT_MIN = 5;
const GLINT_MAX = 26;

/**
 * Sparkle pass for the styles that ask for one. Deterministic from the style
 * and the box, so the DOM overlay and the canvas paint the same stars.
 */
export function wordArtGlints(
  style: WordArtStyle | undefined,
  width: number,
  height: number
): WordArtGlint[] {
  const paint = wordArtPaint(style);
  if (!paint?.glints || width <= 0 || height <= 0) return [];
  const base = Math.max(GLINT_MIN, Math.min(GLINT_MAX, height * 0.28));
  return GLINT_ANCHORS.map((anchor) => ({
    x: Math.min(width - 1, Math.max(1, anchor.fx * width)),
    y: Math.min(height - 1, Math.max(1, anchor.fy * height)),
    radius: Math.min(GLINT_MAX, Math.max(GLINT_MIN, base * anchor.scale)),
    rotation: 0,
    opacity: anchor.opacity,
  }));
}

/** The star as an eight-point polygon — shared by the canvas and the DOM. */
export function glintStarPoints(glint: WordArtGlint): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = glint.rotation + (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? glint.radius : glint.radius * 0.18;
    points.push({
      x: glint.x + Math.cos(angle) * radius,
      y: glint.y + Math.sin(angle) * radius,
    });
  }
  return points;
}

/** SVG path for the same star, for the DOM overlay. */
export function glintStarPath(glint: WordArtGlint): string {
  return glintStarPoints(glint)
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ') + ' Z';
}

export function wordArtWeight(style?: WordArtStyle): '700' | '800' | '900' | undefined {
  return wordArtPaint(style)?.weight;
}

/** Linear mix of two hex colours — the extrusion ramp, shared by CSS and canvas. */
export function lerpHex(a: string, b: string, t: number): string {
  const parse = (hex: string) => {
    const h = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const to = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return `#${to(ar + (br - ar) * t)}${to(ag + (bg - ag) * t)}${to(ab + (bb - ab) * t)}`;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Every layer that sits *behind* the glyphs, nearest first — the order CSS
 * lists its drop-shadows in, and the order the exporter walks backwards.
 * Extrusion copies, hand-authored shadows, the cast shadow, then the bloom.
 */
/** The stroke width to actually paint: doubled when the border is meant to be seen at full width. */
export function wordArtRimWidth(spec?: Pick<WordArtPaint, 'stroke' | 'heavyStroke'>): number {
  if (!spec?.stroke) return 0;
  return spec.heavyStroke ? spec.stroke.width * 2 : spec.stroke.width;
}

/**
 * A WordArt width as `em`, measured against the 72 px reference the paint specs are authored at.
 *
 * Every rim in this file is a number of pixels — 9 px of white die-cut, 18 px once the border is
 * heavy — but a *pixel* rim is only correct at one type size. In a 20 px gallery tile it swallows
 * the letter, and on a 138 px tarpaulin title it is a hairline that disappears in the print. An
 * `em` rim is the same fraction of the letter at every size, which is what a die-cut sticker
 * actually is.
 *
 * Three decimals, because 4 px / 72 px is 0.056 em and the stylesheet is checked into the repo.
 */
export function wordArtEmSize(px: number): string {
  return `${Math.round((px / 72) * 1000) / 1000}em`;
}

/** The rim as a CSS `-webkit-text-stroke` value: width in em, then the colour. */
export function strokeCss(paint: WordArtPaint): string {
  if (!paint.stroke) return '';
  return `${wordArtEmSize(wordArtRimWidth(paint))} ${paint.stroke.color}`;
}

/**
 * The keyline silhouette's stroke — the rim plus *twice* the ring, in em.
 *
 * The DOM draws the second keyline as a stroked copy of the glyphs under the rim. A centred stroke
 * shows only half of itself past the glyph edge, and `paint-order: stroke fill` hides the other half:
 * the white rim at width R reaches R/2 outside the letters, so a silhouette at R + ring would reach
 * R/2 + ring/2 and show a ring *half* the width the canvas paints (`rimWidth + ring * 2`, whose
 * visible part is exactly `ring`). Doubling the ring here is what makes the editor and the export
 * agree to the pixel rather than to the half.
 */
export function outlineStrokeCss(paint?: WordArtPaint): string {
  if (!paint?.outline) return '';
  return `${wordArtEmSize(wordArtRimWidth(paint) + paint.outline.width * 2)} ${paint.outline.color}`;
}

/**
 * The keyline stroke for a style, ready to hand to `WebkitTextStroke` — or undefined when the style
 * has no second outline.
 *
 * The style-based spelling exists because the DOM renderer has a style, not a paint spec, and
 * reaching into `wordArtPaint` there to do the arithmetic a second time is how the silhouette ended
 * up half a ring wide once already. Same 72 px reference as `strokeCss` and the canvas painter.
 */
export function wordArtOutlineStrokeCss(
  style?: WordArtStyle,
  resolved?: WordArtPaint
): string | undefined {
  const stroke = outlineStrokeCss(resolved ?? wordArtPaint(style));
  return stroke || undefined;
}

export function wordArtShadowChain(paint?: WordArtPaint): WordArtShadow[] {
  if (!paint) return [];
  const chain: WordArtShadow[] = [];
  const extrusion = paint.extrusion;
  if (extrusion) {
    // One *step* per shadow, not the running total. A CSS filter list is a chain — each
    // `drop-shadow()` is applied to the output of the one before it — so listing `1d, 2d, 3d, 4d`
    // does not put copies at 1, 2, 3 and 4: it puts them at 1, 3, 6 and 10, and a 4-step extrusion
    // comes out two and a half times too deep, with the last copy flung off the letter. The canvas
    // loops the steps itself and paints them at `dx * i`, so the CSS has to say `d` four times to
    // mean the same thing. (Same compounding is why the keyline ring is listed before the blurred
    // shadows — order and count of these filters is not cosmetic.)
    const { steps, dx, dy, startColor, endColor } = extrusion;
    for (let i = 1; i <= steps; i += 1) {
      chain.push({
        dx: round2(dx),
        dy: round2(dy),
        blur: 0,
        color: lerpHex(startColor, endColor, steps === 1 ? 1 : (i - 1) / (steps - 1)),
      });
    }
  }
  chain.push(...paint.shadows);
  // No blurred stand-in for the rim's mitered corners. It was added to round the spiky joins of a
  // fat stroke, but `drop-shadow(blur)` on a text-clipped element blurs the *whole* silhouette — the
  // letters pick up a soft halo an eighth of an em wide, which reads as a badly upscaled image on
  // every thick sticker rim. The corner spike is a miter problem with no CSS stroke property to fix
  // it; the rim colour softened everything else instead. The canvas rounds its joins properly
  // (`ctx.lineJoin = 'round'`), so this was never parity — only a blur.
  if (paint.castShadow) chain.push(paint.castShadow);
  for (const bloom of paint.bloom ?? []) {
    chain.push({ dx: 0, dy: 0, blur: bloom.blur, color: bloom.color });
  }
  return chain;
}

/**
 * True when the style carries its own legibility: a fat, near-white die-cut border means the
 * letters read on a dark photo, a pale page and a mid-tone collage alike. Such a style must not be
 * "corrected" for low contrast against the page — the border is the correction.
 */
export function wordArtSelfContained(style?: WordArtStyle): boolean {
  const paint = wordArtPaint(style);
  if (!paint?.stroke) return false;
  const lum = (() => {
    const hex = paint.stroke.color.replace('#', '');
    if (hex.length !== 6) return 0;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  })();
  // A declared heavy rim is an authored contrast device whether it is white or pine ink. The
  // contrast pass exists to rescue unstyled type; it must not repaint a sign. (The four die-cut
  // sticker styles are white, so this only widens the rule to the eco styles.)
  if (paint.heavyStroke && paint.stroke.width >= 5) return true;
  return paint.stroke.width >= 4 && lum > 0.8;
}

/**
 * Whether a style supplies its own contrast, so the colour pass must leave it alone.
 *
 * Wider than `wordArtSelfContained`, and used by a different question. `wordArtSelfContained` asks
 * "is there a die-cut border", which also decides composability; this asks "will this line still be
 * legible on any ground", which is what the enhancement pass needs to know:
 *
 * - a painted backdrop (swipe, plank, ribbon) *is* the ground, so pitch-black script on a dark scrim
 *   still reads — it sits on its own cream swipe;
 * - a rim heavy enough to be a border separates the letters from anything;
 * - a gradient with a wide luminance range has structure inside the glyph itself: award gold runs
 *   from near-white to bronze, so it never dissolves into a single background even though one of
 *   its stops might match it.
 */
export function wordArtCarriesContrast(style?: WordArtStyle): boolean {
  const paint = wordArtPaint(style);
  if (!paint) return false;
  if (wordArtSelfContained(style)) return true;
  if (paint.backdrop) return true;

  const luminance = (hex: string) => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return 0.5;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const stops = paint.gradient
    ? paint.gradient.stops.map((stop) => luminance(stop.color))
    : paint.fill
      ? [luminance(paint.fill)]
      : [];
  if (stops.length === 0) return false;
  return Math.max(...stops) - Math.min(...stops) >= 0.55;
}

/**
 * The arc a style carries, on the Curve control's scale (0–100), or 0.
 *
 * `WordArtPaint.arc` is on that same scale ÷100 — `0.15` is the gentle upward smile a banner header
 * wants — so it is multiplied back up here, and rounded to zero when it is too small to matter but
 * would still flip `layoutText` into its curved branch.
 *
 * This is only the *style's* opinion. Whether it gets painted is `resolveTextCurve`'s call (in
 * `textLayout`): an arc is a one-line gesture, and a wrapped or line-broken headline does not take
 * it. The element's own `textCurve` always wins over this.
 */
export function wordArtStyleArc(style: WordArtStyle | undefined): number {
  const arc = wordArtPaint(style)?.arc ?? 0;
  return Math.abs(arc) < 0.001 ? 0 : arc * 100;
}

/** True when the style only looks right in italic. */
export function wordArtItalic(style?: WordArtStyle): boolean {
  return !!wordArtPaint(style)?.italic;
}

/**
 * A shadow in `em`, against the same 72 px reference as every other width in this file.
 *
 * A pixel shadow is only right at one type size. `trophy-gold` was authored with an 8 px cast
 * shadow and a 14 px blur — fine on a 72 px headline, and on a 12 px gallery tile it is a black
 * halo twice the height of the letters, which is what made the award styles look out of focus in
 * the template gallery. In em the shadow is the same fraction of the letter at every size, and
 * `drop-shadow()` takes em, so the stylesheet and the DOM agree without knowing the type size.
 *
 * Three decimals for the same reason as `wordArtEmSize`: 4 px / 72 px is 0.056 em.
 */
function shadowCss(s: WordArtShadow): string {
  const length = (px: number) => wordArtEmSize(px);
  return `${length(s.dx)} ${length(s.dy)} ${length(s.blur)} ${s.color}`;
}

/**
 * DOM paint for a style. `background`/`gradient` are returned separately
 * because a gradient has to be clipped to the glyphs on the glyph wrapper,
 * never on the element box (it would swallow the box fill).
 */
export interface WordArtCss {
  /**
   * The rim, when it has to be painted as its own silhouette layer instead of as a stroke on the
   * letters. `css` is the `-webkit-text-stroke` value (in em), `color` the fill for the layer.
   */
  rimStroke?: { css: string; color: string };
  /** The second keyline, if the style has one — the renderer paints it as a silhouette layer. */
  outline?: { width: number; color: string };
  fontWeight?: '700' | '800' | '900';
  color?: string;
  /** `linear-gradient(...)` value, already ordered. */
  backgroundImage?: string;
  /** Glyphs must be transparent so the gradient shows through them. */
  textFillTransparent?: boolean;
  webkitTextStroke?: string;
  /** drop-shadow chain for every layer behind the glyphs. */
  filter?: string;
  /** 'italic' when the style slant is part of the look. */
  fontStyle?: 'italic';
  /** Display-appropriate letter-spacing in em. */
  letterSpacing?: string;
  /** Display-appropriate line-height. */
  lineHeight?: number;
  /** Optional text transform. */
  textTransform?: 'none' | 'uppercase';
  /** Hollow stroked offset copy behind the fill. */
  ghostOffset?: WordArtGhostOffset;
  /** Canvas paints the outline behind the fill; so must the DOM. */
  paintOrder?: 'stroke fill';
}

/**
 * True when the rim must be its own layer rather than a stroke on the glyphs.
 *
 * `-webkit-text-stroke` is centred on the glyph outline, and Chromium paints it over the *text fill*
 * — which, for `-webkit-background-clip: text` + `-webkit-text-fill-color: transparent`, is nothing:
 * the gradient is a background behind it. `paint-order: stroke fill` orders stroke against fill, and
 * a background-clipped gradient is not a fill, so a thick rim simply covers the letters. A stroke
 * thin enough to read as an outline can stay where it is; anything fat enough to be a die-cut has to
 * be a silhouette *under* the face, which is what the canvas painter and the DOM already do.
 */
export function rimNeedsOwnLayer(paint?: WordArtPaint): boolean {
  if (!paint?.stroke) return false;
  const rim = wordArtRimWidth(paint);
  const fat = Boolean(paint.heavyStroke) || rim >= 3;
  return fat && Boolean(paint.gradient);
}

/**
 * A face ramp laid over a `width` × `height` box, as an image that runs `bleed` px past it on every
 * side. The stops are in pixels so the colours land exactly where they would on the bare box; the bleed
 * only extends the end colours, the way a canvas gradient does outside its own line.
 */
export function wordArtFaceGradientCss(
  gradient: WordArtGradient,
  width: number,
  height: number,
  bleed = 0
): string {
  const px = (value: number) => `${Math.round(value * 100) / 100}px`;
  const stopsOver = (length: number, start = 0) =>
    [...gradient.stops]
      .sort((a, b) => a.offset - b.offset)
      .map((stop) => `${stop.color} ${px(start + stop.offset * length)}`)
      .join(', ');

  if (gradient.type === 'radial') {
    // `circle at 50% 42%` of the box, out to its farthest corner — as `wordArtCss` writes it.
    const radius = Math.hypot(width * 0.5, height * 0.58);
    return `radial-gradient(circle at ${px(bleed + width * 0.5)} ${px(bleed + height * 0.42)}, ${stopsOver(radius)})`;
  }

  const rad = (gradient.angle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  // The bleed lengthens the CSS gradient line by this much at each end.
  return `linear-gradient(${gradient.angle}deg, ${stopsOver(width * sin + height * cos, bleed * (sin + cos))})`;
}

export function wordArtCss(style?: WordArtStyle, resolved?: WordArtPaint): WordArtCss {
  const paint = resolved ?? wordArtPaint(style);
  if (!paint) return {};
  const css: WordArtCss = { fontWeight: paint.weight };
  if (paint.italic) css.fontStyle = 'italic';
  if (paint.letterSpacingEm !== undefined) css.letterSpacing = `${paint.letterSpacingEm}em`;
  if (paint.lineHeight !== undefined) css.lineHeight = paint.lineHeight;
  if (paint.textTransform && paint.textTransform !== 'none') css.textTransform = paint.textTransform;
  if (paint.ghostOffset) css.ghostOffset = paint.ghostOffset;
  if (paint.fill) css.color = paint.fill;
  if (paint.gradient) {
    const stops = [...paint.gradient.stops]
      .sort((a, b) => a.offset - b.offset)
      .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
      .join(', ');
    const face =
      paint.gradient.type === 'radial'
        ? `radial-gradient(circle at 50% 42%, ${stops})`
        : `linear-gradient(${paint.gradient.angle}deg, ${stops})`;
    css.backgroundImage = paint.texture
      ? `url("${wordArtTextureDataUri(paint.texture)}"), ${face}`
      : face;
    css.textFillTransparent = true;
  }
  if (paint.stroke) {
    // `wordArtRimWidth`, not `stroke.width`: a heavy border is painted at twice the authored width,
    // and the editor was rendering half of what the stylesheet asks for — which is why a bubble sign
    // looked thinner on the page than in the tile you picked it from.
    if (rimNeedsOwnLayer(paint)) {
      // Not on the face. The renderer paints this as a silhouette under the gradient glyphs.
      css.rimStroke = { css: strokeCss(paint), color: paint.stroke.color };
    } else {
      css.webkitTextStroke = strokeCss(paint);
      css.paintOrder = 'stroke fill';
    }
  }
  if (paint.outline) css.outline = paint.outline;
  // `text-shadow` bleeds through a background-clipped fill and muddies the
  // metal; a drop-shadow filter paints behind the clipped glyphs instead.
  const chain = wordArtShadowChain(paint);
  if (chain.length) css.filter = chain.map((s) => `drop-shadow(${shadowCss(s)})`).join(' ');
  return css;
}

/* ================================================================== *
 * Customisation — the preset as a seed, the element as the override.
 *
 * A WordArt style is 15 numbers (a gradient, a rim, a keyline, an
 * extrusion, a few shadows, an arc) and until now they were welded
 * together: liking the clay of "Award Trophy Gold" but wanting it in
 * teal meant not having it. `TextElement.wordArtConfig` is the layer in
 * between. It holds *only what the user changed*, so:
 *
 *   · no config → the preset paints exactly as authored (byte for byte,
 *     which is why every field below is a delta rather than a full
 *     value — a 7-stop chrome gradient must not collapse to 2 stops
 *     because somebody moved the angle);
 *   · `resolveWordArtConfig` answers "what do the controls show", seeded
 *     from the preset and overwritten by whatever is set;
 *   · `resolveWordArtPaint` folds the set fields back into a `WordArtPaint`,
 *     so the DOM painter, the canvas painter, the PNG and the PDF all read
 *     one resolved paint and cannot disagree.
 * ================================================================== */

/** The config every WordArt box can show a value for, even when it sets none of them. */
export type ResolvedWordArtConfig = Required<WordArtCustomConfig>;

const FALLBACK_FILL = '#111827';

/** What the plate row shows for a style that paints no plate — the panel never offers one there. */
const FALLBACK_BACKDROP_COLOR = '#fff8e1';

/** Every key `WordArtCustomConfig` may carry — used to know whether a box has been customised. */
export const WORD_ART_CONFIG_KEYS = [
  'fillMode',
  'fillColor1',
  'fillColor2',
  'fillColor3',
  'fillGradientType',
  'fillAngle',
  'strokeColor',
  'strokeWidth',
  'outerStrokeColor',
  'outerStrokeWidth',
  'extrusionDepth',
  'extrusionAngle',
  'extrusionColor',
  'shadowColor',
  'shadowBlur',
  'shadowOffsetY',
  'shadowOffsetX',
  'glowColor',
  'glowBlur',
  'curveType',
  'curveAmount',
  'backdropHidden',
  'backdropColor',
  'backdropSpread',
  'backdropScope',
] as const satisfies readonly (keyof WordArtCustomConfig)[];

/** True when the box carries at least one override — which is what makes `Reset` worth showing. */
export function wordArtHasOverrides(config?: WordArtCustomConfig): boolean {
  if (!config) return false;
  return WORD_ART_CONFIG_KEYS.some((key) => config[key] !== undefined);
}

/**
 * Where a preset's shadow lives, because "the shadow" can mean three different things.
 *
 *  · `cast`   — the long shadow the style paints after the letters (`castShadow`);
 *  · `single` — the one entry in `shadows`, which most presets use for their only shadow;
 *  · `add`    — the style's light is a *stack* (neon has three glows, retro two blocks). Overwriting
 *               one entry would silently change the look, so the configured shadow is added on top.
 */
type ShadowSource = { kind: 'cast' | 'single' | 'add'; dx: number; dy: number; blur: number; color: string };

function seedShadowSource(paint?: WordArtPaint): ShadowSource {
  if (paint?.castShadow) {
    const { dx, dy, blur, color } = paint.castShadow;
    return { kind: 'cast', dx, dy, blur, color };
  }
  if (paint?.shadows.length === 1) {
    const { dx, dy, blur, color } = paint.shadows[0];
    return { kind: 'single', dx, dy, blur, color };
  }
  // A style whose light is a *stack*, or which casts no shadow at all, is not described by these three
  // controls: the stack is the preset's own light and the shadow control adds to it. So the seed is
  // neutral — blur 0 is "no added shadow", which is the truth and paints nothing.
  return { kind: 'add', dx: 0, dy: 0, blur: 0, color: paint?.shadows[0]?.color ?? 'rgba(15,23,42,0.35)' };
}

/** The arc a preset authors, on the Curve control's 0–100 scale, and its shape. */
function seedCurve(paint?: WordArtPaint): { curveType: WordArtCurveType; curveAmount: number } {
  const arc = Math.round((paint?.arc ?? 0) * 100);
  if (arc === 0) return { curveType: 'none', curveAmount: 0 };
  return { curveType: arc > 0 ? 'arch-up' : 'arch-down', curveAmount: Math.min(100, Math.abs(arc)) };
}

/** The depth a preset's extrusion actually reaches, in pixels. */
function extrusionDepthOf(paint?: WordArtPaint): number {
  const ex = paint?.extrusion;
  if (!ex) return 0;
  // To a tenth, because writing the seeded number back must land on the same depth: a rounded seed was
  // a slider that changed a 9.2 px block to 9 px the first time it was touched.
  return Math.min(16, Math.round(Math.hypot(ex.dx, ex.dy) * ex.steps * 10) / 10);
}

/**
 * The values the controls show for an element: the preset's own numbers, then its overrides.
 *
 * Element-level legacy fields are folded in where they are the same decision — a `textCurve` set by the
 * old slider *is* the curve control's value, and showing "None" while the canvas is arched would be a
 * control that lies.
 */
export function resolveWordArtConfig(el: TextElement): ResolvedWordArtConfig {
  const paint = el.isWordArt ? wordArtPaint(el.wordArtStyle) : undefined;
  const overrides = el.wordArtConfig ?? {};
  const gradient = paint?.gradient;
  const stops = gradient?.stops ?? [];
  const firstStop = stops[0]?.color ?? paint?.fill ?? FALLBACK_FILL;
  const lastStop = stops.length > 1 ? stops[stops.length - 1].color : lerpHex(firstStop, '#ffffff', 0.45);
  const midStop = stops.length >= 3 ? stops[Math.floor(stops.length / 2)]?.color ?? firstStop : firstStop;
  const shadow = seedShadowSource(paint);
  const curve = seedCurve(paint);
  const legacyCurve = el.isWordArt && el.textCurve ? el.textCurve : 0;

  const seeded: ResolvedWordArtConfig = {
    fillMode: gradient ? 'gradient' : 'solid',
    fillColor1: firstStop,
    fillColor2: lastStop,
    fillColor3: midStop,
    fillGradientType: gradient?.type ?? 'linear',
    fillAngle: gradient?.angle ?? 180,
    strokeColor: paint?.stroke?.color ?? '#ffffff',
    strokeWidth: paint ? wordArtRimWidth(paint) : 0,
    outerStrokeColor: paint?.outline?.color ?? '#0f172a',
    outerStrokeWidth: paint?.outline?.width ?? 0,
    extrusionDepth: extrusionDepthOf(paint),
    extrusionAngle: paint?.extrusion
      ? ((Math.atan2(paint.extrusion.dy, paint.extrusion.dx) * 180) / Math.PI + 360) % 360
      : 45,
    extrusionColor: paint?.extrusion?.endColor ?? '#475569',
    shadowColor: shadow.color,
    shadowBlur: shadow.blur,
    shadowOffsetY: shadow.dy,
    shadowOffsetX: shadow.dx,
    glowColor: paint?.bloom?.[0]?.color ?? '#facc15',
    glowBlur: 0,
    curveType:
      legacyCurve !== 0
        ? legacyCurve > 0
          ? 'arch-up'
          : 'arch-down'
        : curve.curveType,
    curveAmount:
      legacyCurve !== 0 ? Math.min(100, Math.abs(legacyCurve)) : curve.curveAmount,
    backdropHidden: false,
    backdropColor: paint?.backdrop?.color ?? FALLBACK_BACKDROP_COLOR,
    backdropSpread: 1,
    backdropScope: 'line',
  };

  const resolved = { ...seeded } as ResolvedWordArtConfig;
  for (const key of WORD_ART_CONFIG_KEYS) {
    const value = overrides[key];
    if (value !== undefined) (resolved as Record<string, unknown>)[key] = value;
  }
  return resolved;
}

/** A gradient stop list with its ends recoloured, middle stops left exactly where they were. */
function recolourStops(
  stops: { offset: number; color: string }[],
  first?: string,
  last?: string
): { offset: number; color: string }[] {
  const next = stops.map((stop) => ({ ...stop }));
  if (first) next[0] = { ...next[0], color: first };
  if (last) next[next.length - 1] = { ...next[next.length - 1], color: last };
  return next;
}

const DEFAULT_EXTRUSION_DIR: [number, number] = [1, 1];

/**
 * The paint for an element: its preset, with the overrides that are actually set folded in.
 *
 * Returns the *preset's own object* when nothing is overridden — not a copy — so the common case costs
 * nothing and stays identical to `wordArtPaint` for every caller that then reads it.
 */
export function resolveWordArtPaint(el: TextElement): WordArtPaint | undefined {
  const base = el.isWordArt ? wordArtPaint(el.wordArtStyle) : undefined;
  if (!base) return undefined;
  const cfg = el.wordArtConfig;
  if (!cfg || !wordArtHasOverrides(cfg)) return base;

  const next: WordArtPaint = { ...base };
  const resolved = resolveWordArtConfig(el);

  // ── Face: solid, or the preset's gradient with its ends recoloured ────────────────────────────
  if (cfg.fillMode === 'solid' || (cfg.fillMode !== 'gradient' && !base.gradient && cfg.fillColor1)) {
    next.fill = resolved.fillColor1;
    next.gradient = undefined;
  } else if (base.gradient || cfg.fillMode === 'gradient') {
    let stops =
      base.gradient?.stops?.length
        ? recolourStops(base.gradient.stops, cfg.fillColor1, cfg.fillColor2)
        : [
            { offset: 0, color: resolved.fillColor1 },
            { offset: 1, color: resolved.fillColor2 },
          ];
    // A third colour: recolour an existing middle stop, or insert one at 50%.
    const seededMid = resolveWordArtConfig({ ...el, wordArtConfig: undefined }).fillColor3;
    if (cfg.fillColor3 && cfg.fillColor3 !== seededMid) {
      const mid = Math.floor(stops.length / 2);
      if (stops.length >= 3) {
        stops = stops.map((stop, index) => (index === mid ? { ...stop, color: cfg.fillColor3 as string } : stop));
      } else {
        stops = [
          { offset: 0, color: resolved.fillColor1 },
          { offset: 0.5, color: cfg.fillColor3 },
          { offset: 1, color: resolved.fillColor2 },
        ];
      }
    }
    next.gradient = {
      angle: cfg.fillAngle ?? base.gradient?.angle ?? 180,
      stops,
      type: cfg.fillGradientType ?? base.gradient?.type ?? 'linear',
    };
    next.fill = undefined;
  } else if (cfg.fillColor1) {
    next.fill = cfg.fillColor1;
  }

  // ── Rim and keyline: the width in the config is the width you see ─────────────────────────────
  if (cfg.strokeWidth !== undefined || cfg.strokeColor !== undefined) {
    const width = cfg.strokeWidth ?? resolved.strokeWidth;
    next.stroke = width > 0 ? { width, color: cfg.strokeColor ?? resolved.strokeColor } : undefined;
    // A heavy rim is authored at half the width it shows; the control speaks in visible pixels, so the
    // doubling has already happened by the time it reaches here.
    next.heavyStroke = false;
  }
  if (cfg.outerStrokeWidth !== undefined || cfg.outerStrokeColor !== undefined) {
    const width = cfg.outerStrokeWidth ?? resolved.outerStrokeWidth;
    next.outline =
      width > 0 ? { width, color: cfg.outerStrokeColor ?? resolved.outerStrokeColor } : undefined;
  }

  // ── 3D block ─────────────────────────────────────────────────────────────────────────────────
  if (cfg.extrusionDepth !== undefined || cfg.extrusionAngle !== undefined || cfg.extrusionColor !== undefined) {
    const depth = Math.max(0, Math.min(16, cfg.extrusionDepth ?? resolved.extrusionDepth));
    if (depth <= 0) {
      next.extrusion = undefined;
    } else {
      const steps = Math.max(1, Math.round(depth));
      const angle = cfg.extrusionAngle ?? resolved.extrusionAngle;
      const [dirX, dirY] = cfg.extrusionAngle !== undefined
        ? [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)]
        : base.extrusion
          ? ([base.extrusion.dx, base.extrusion.dy] as [number, number])
          : DEFAULT_EXTRUSION_DIR;
      const len = Math.hypot(dirX, dirY) || 1;
      const per = depth / steps;
      const end = cfg.extrusionColor ?? base.extrusion?.endColor ?? resolved.extrusionColor;
      next.extrusion = {
        steps,
        dx: round2((dirX / len) * per),
        dy: round2((dirY / len) * per),
        // Depth alone keeps the preset's own two ends (the block's ramp is part of its look); a colour
        // override is one colour, so its near end is that colour in shadow — still a block, not a slab.
        startColor:
          cfg.extrusionColor !== undefined
            ? lerpHex(end, '#0f172a', 0.35)
            : (base.extrusion?.startColor ?? lerpHex(end, '#0f172a', 0.35)),
        endColor: end,
      };
    }
  }

  // ── Shadow ───────────────────────────────────────────────────────────────────────────────────
  if (
    cfg.shadowColor !== undefined ||
    cfg.shadowBlur !== undefined ||
    cfg.shadowOffsetY !== undefined ||
    cfg.shadowOffsetX !== undefined
  ) {
    const source = seedShadowSource(base);
    const shadow: WordArtShadow = {
      // The horizontal offset is the preset's own: the control owns blur, vertical offset and colour, and
      // silently flattening a 4 px sideways shadow to 0 would be a change nobody asked for.
      dx: cfg.shadowOffsetX ?? resolved.shadowOffsetX,
      dy: cfg.shadowOffsetY ?? resolved.shadowOffsetY,
      blur: Math.max(0, Math.min(24, cfg.shadowBlur ?? resolved.shadowBlur)),
      color: cfg.shadowColor ?? resolved.shadowColor,
    };
    if (source.kind === 'cast') {
      next.castShadow = shadow;
    } else if (source.kind === 'single') {
      // The style has exactly one shadow, so the control *is* that shadow rather than a second one.
      next.shadows = [shadow];
    } else if (shadow.blur > 0 || shadow.dy !== 0 || shadow.dx !== 0) {
      next.castShadow = shadow;
    } else {
      // A shadow with no blur and no offset paints nothing, so adding it would only make the paint
      // object differ from the preset it is supposed to be describing.
      delete (next as { castShadow?: WordArtShadow }).castShadow;
    }
  }

  // A second glow layer, added on top of the preset's own light.
  if (cfg.glowBlur !== undefined && cfg.glowBlur > 0) {
    next.bloom = [
      ...(base.bloom ?? []),
      { blur: Math.max(0, Math.min(40, cfg.glowBlur)), color: cfg.glowColor ?? resolved.glowColor },
    ];
  }

  // ── Backdrop: recolour the plate, resize it, or hide it ──────────────────────────────────────
  // Never add one: `base.backdrop` is the preset's artwork, and a style drawn without a plate has
  // nothing here to recolour. This is the fold the DOM, the exporter and `resolveWordArtBackdrop` all
  // read, so the panel cannot recolour a plate the canvas keeps painting in the preset's colour.
  if (cfg.backdropHidden || cfg.backdropColor !== undefined || cfg.backdropSpread !== undefined) {
    if (cfg.backdropHidden) {
      next.backdrop = undefined;
    } else if (base.backdrop) {
      next.backdrop = {
        ...base.backdrop,
        color: cfg.backdropColor ?? base.backdrop.color,
        spread:
          cfg.backdropSpread !== undefined
            ? Math.max(0.5, Math.min(2, cfg.backdropSpread))
            : base.backdrop.spread,
      };
    }
  }

  return next;
}

/**
 * The curve an element paints, when the box states one: a shape plus the signed bend the arc layout
 * understands. Returns `null` when the config says nothing about the curve, which leaves the old
 * `textCurve` / preset-arc behaviour exactly as it was — that fallback lives in `textLayout`, next to the
 * measurement it needs.
 *
 * `wave` is not a bend at all — it is a different placement — so it is carried separately and the layout
 * picks the wave builder.
 */
export function resolveWordArtCurve(el: TextElement): {
  type: WordArtCurveType;
  amount: number;
  bend: number;
  wave: boolean;
  rise?: boolean;
  cycles?: number;
} | null {
  const cfg = el.isWordArt ? el.wordArtConfig : undefined;
  if (!cfg || cfg.curveType === undefined) return null;
  const amount = Math.max(0, Math.min(100, cfg.curveAmount ?? resolveWordArtConfig(el).curveAmount));
  if (cfg.curveType === 'none') return { type: 'none', amount: 0, bend: 0, wave: false };
  if (cfg.curveType === 'wave') return { type: 'wave', amount, bend: 0, wave: true };
  if (cfg.curveType === 'flag') return { type: 'flag', amount, bend: 0, wave: true, cycles: 2 };
  if (cfg.curveType === 'rise') return { type: 'rise', amount, bend: 0, wave: false, rise: true };
  if (cfg.curveType === 'circle') return { type: 'circle', amount, bend: amount, wave: false };
  if (cfg.curveType === 'angle') {
    return { type: 'angle', amount, bend: Math.min(100, amount * 1.8), wave: false };
  }
  return {
    type: cfg.curveType,
    amount,
    bend: cfg.curveType === 'arch-up' ? amount : -amount,
    wave: false,
  };
}
