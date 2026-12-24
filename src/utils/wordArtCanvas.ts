import {
  glintStarPoints,
  lerpHex,
  wordArtBackdropLayers,
  wordArtGlints,
  wordArtRimWidth,
} from './wordArt';
import type { WordArtStyle } from '../types/publisher';
import type { WordArtBackdrop, WordArtGlint, WordArtSpec, WordArtTexture } from './wordArt';

/**
 * One painting pass over a line of WordArt. The caller decides *how* the text
 * goes down (glyph by glyph, so tracking survives; or a plain fillText), and
 * this module decides *what* goes down and in which order.
 */
export interface WordArtPass {
  mode: 'fill' | 'stroke';
  /** A colour, gradient, or painted pattern built for this pass. */
  style: string | CanvasGradient | CanvasPattern;
  /** Stroke width in canvas units, already doubled for the rim. */
  lineWidth?: number;
  offsetX: number;
  offsetY: number;
  /** Blur radius in CSS units (σ = blur / 2). */
  blur: number;
  /** Optional pass opacity (0..1), used by hollow ghost offset layers. */
  opacity?: number;
  /**
   * Present on the face pass when the fill is a gradient: a glyph-wise painter
   * has to rebuild it inside each glyph's transform, or the ramp restarts
   * inside every letter.
   */
  gradient?: {
    angle: number;
    stops: { offset: number; color: string }[];
    box: { x: number; y: number; width: number; height: number };
    type?: 'linear' | 'radial';
  };
}

export interface WordArtLine {
  /** The text of this line, for the default painter. */
  text: string;
  /** Anchor, in the same space as ctx.textAlign / ctx.textBaseline. */
  x: number;
  y: number;
  /** Glyph box of this line: the CSS inline box the gradient is clipped to. */
  box: { x: number; y: number; width: number; height: number };
}

export interface WordArtCanvasOptions {
  /**
   * Type size of the line, in page pixels. The paint specs are authored against a 72 px letter, and
   * `-webkit-text-stroke` in the DOM is written in em, so the canvas has to scale its rim the same
   * way or an export of a tarpaulin title comes back with a hairline where the editor showed a
   * die-cut. Defaults to the 72 px reference, which is exactly the old fixed-width behaviour.
   */
  fontSize?: number;
  /**
   * Export multiplier. Pass 1 when the context is already scaled (the page
   * renderer scales once for the whole sheet); pass the DPI factor when it is
   * not, so rims, extrusion depth and sparkles stay proportional.
   */
  scale?: number;
  /** Custom painter; defaults to fillText / strokeText. */
  paint?: (pass: WordArtPass) => void;
  /** Override the sparkle geometry (the DOM overlay uses the same list). */
  glints?: WordArtGlint[];
  /**
   * Skip the plate, because the caller already painted one for the whole headline
   * (`backdropScope: 'block'`). Without it a two-line title would stack two banners.
   */
  skipBackdrop?: boolean;
}

const PAINTED_PATTERN_CACHE = new Map<WordArtTexture, HTMLCanvasElement>();

/**
 * Generates a deterministic offscreen CanvasPattern for painted WordArt textures
 * (`watercolor` pigment blooms, `acrylic` bristle streaks, `chalk` dusty grain).
 */
function buildPaintedPattern(
  ctx: CanvasRenderingContext2D,
  texture: WordArtTexture
): CanvasPattern | null {
  try {
    let tile = PAINTED_PATTERN_CACHE.get(texture);
    if (!tile) {
      tile = document.createElement('canvas');
      tile.width = texture === 'chalk' ? 120 : 160;
      tile.height = texture === 'chalk' ? 80 : 100;
      const tctx = tile.getContext('2d');
      if (!tctx) return null;

      if (texture === 'watercolor') {
        const blobs: [number, number, number, number, string, number][] = [
          [32, 28, 38, 22, '#ffffff', 0.24],
          [120, 24, 42, 20, '#fde68a', 0.22],
          [78, 70, 48, 24, '#0f172a', 0.14],
          [24, 78, 30, 18, '#38bdf8', 0.2],
          [138, 74, 34, 19, '#f472b6', 0.22],
          [58, 38, 10, 10, '#ffffff', 0.18],
          [106, 52, 13, 13, '#ffffff', 0.14],
        ];
        for (const [x, y, rx, ry, color, alpha] of blobs) {
          tctx.save();
          tctx.globalAlpha = alpha;
          tctx.fillStyle = color;
          tctx.beginPath();
          tctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
          tctx.fill();
          tctx.restore();
        }
      } else if (texture === 'acrylic') {
        const strokes: [number, number, number, number, string, number, number][] = [
          [-10, 22, 170, 8, '#ffffff', 0.3, 9],
          [-10, 38, 170, 24, '#fef3c7', 0.24, 4],
          [-10, 58, 170, 46, '#7c2d12', 0.22, 8],
          [-10, 74, 170, 62, '#ffffff', 0.25, 5],
          [-10, 92, 170, 78, '#fde68a', 0.2, 6],
        ];
        tctx.lineCap = 'round';
        for (const [x1, y1, x2, y2, color, alpha, width] of strokes) {
          tctx.save();
          tctx.globalAlpha = alpha;
          tctx.strokeStyle = color;
          tctx.lineWidth = width;
          tctx.beginPath();
          tctx.moveTo(x1, y1);
          tctx.lineTo(x2, y2);
          tctx.stroke();
          tctx.restore();
        }
      } else {
        const darkDots: [number, number, number][] = [
          [8, 10, 1.4], [24, 6, 1], [46, 14, 1.6], [72, 9, 1.1], [96, 12, 1.5], [112, 20, 1.2],
          [16, 32, 1.5], [38, 28, 1], [62, 34, 1.7], [88, 30, 1.2], [106, 42, 1.5], [12, 56, 1.3],
          [34, 60, 1.6], [58, 52, 1.1], [82, 64, 1.5], [102, 68, 1.2], [22, 74, 1.4], [68, 76, 1.2],
        ];
        const lightDots: [number, number, number][] = [
          [18, 16, 1.3], [54, 22, 1.2], [80, 18, 1.4], [30, 44, 1.2],
          [70, 46, 1.4], [94, 54, 1.2], [44, 70, 1.3], [110, 62, 1.1],
        ];
        tctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        for (const [x, y, r] of darkDots) {
          tctx.beginPath();
          tctx.arc(x, y, r, 0, Math.PI * 2);
          tctx.fill();
        }
        tctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        for (const [x, y, r] of lightDots) {
          tctx.beginPath();
          tctx.arc(x, y, r, 0, Math.PI * 2);
          tctx.fill();
        }
      }
      PAINTED_PATTERN_CACHE.set(texture, tile);
    }
    return ctx.createPattern(tile, 'repeat');
  } catch {
    return null;
  }
}

/**
 * A four-point star glint — soft halo, sharp star. Geometry comes from
 * `wordArtGlints` / `glintStarPoints` so the DOM overlay draws the same star.
 */
function drawSparkleGlint(
  ctx: CanvasRenderingContext2D,
  glint: WordArtGlint,
  scale = 1
): void {
  const radius = glint.radius * scale;
  ctx.save();
  ctx.translate(glint.x, glint.y);

  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  halo.addColorStop(0.4, 'rgba(255, 255, 255, 0.3)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = glint.opacity;
  ctx.beginPath();
  glintStarPoints({ ...glint, radius, x: 0, y: 0 }).forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * A CanvasLinearGradient that matches CSS `linear-gradient(<angle>deg, ...)`
 * over the given box: 0deg points up, 90deg points right, and the ramp spans
 * the box's diagonal projection, exactly like the CSS gradient line.
 */
export function createAngledGradient(
  ctx: CanvasRenderingContext2D,
  spec: Pick<WordArtSpec, 'angle' | 'stops' | 'gradientType'>,
  box: { x: number; y: number; width: number; height: number }
): CanvasGradient {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  let gradient: CanvasGradient;
  if (spec.gradientType === 'radial') {
    gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(box.width, box.height) / 2);
  } else {
    const rad = ((spec.angle - 90) * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const half = (Math.abs(box.width * dx) + Math.abs(box.height * dy)) / 2;
    gradient = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
  }
  for (const stop of [...spec.stops].sort((a, b) => a.offset - b.offset)) {
    gradient.addColorStop(Math.max(0, Math.min(1, stop.offset)), stop.color);
  }
  return gradient;
}

/**
 * The painted highlight: one path per pass, the same paths the DOM fills.
 *
 * Three offset, tilted layers with ragged edges read as a brush; a single rounded bar reads as a
 * text background. `Path2D` is used when the environment has it so the outline is *the same shape*
 * the SVG layer draws; without it we fall back to a plain band rather than throwing.
 */
export function drawBrushBackdrop(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; width: number; height: number },
  source: WordArtStyle | WordArtBackdrop | undefined,
  scale = 1,
  fontSize = RIM_REFERENCE_SIZE
): void {
  const backdrop = wordArtBackdropLayers(source, box, fontSize);
  if (!backdrop) return;
  const typeRatio = (fontSize || RIM_REFERENCE_SIZE) / RIM_REFERENCE_SIZE;
  const { box: padded, layers, fill } = backdrop;
  const cx = padded.x + padded.width / 2;
  const cy = padded.y + padded.height / 2;

  for (const layer of layers) {
    ctx.save();
    ctx.globalAlpha = layer.alpha;
    ctx.translate(cx, cy + layer.dy * scale);
    if (layer.tilt) ctx.rotate(layer.tilt);
    ctx.beginPath();
    let started = false;
    for (const command of layer.commands) {
      if (command.c === 'M') {
        ctx.moveTo(command.x, command.y);
        started = true;
      } else if (command.c === 'L' && started) {
        ctx.lineTo(command.x, command.y);
      } else if (command.c === 'Q' && started) {
        ctx.quadraticCurveTo(command.cx, command.cy, command.x, command.y);
      }
    }
    if (layer.stroke) {
      // Grain and plank borders: stroke the same outline the DOM strokes, at the backdrop's own
      // geometry (already in element pixels, so only the export scale multiplies it).
      ctx.strokeStyle = layer.stroke.color;
      // Grain and plank borders are authored at the 72 px reference too, so they thicken with the type.
      ctx.lineWidth = layer.stroke.width * scale * typeRatio;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else {
      ctx.fillStyle = layer.gradient
        ? createAngledGradient(ctx, layer.gradient, {
            x: -padded.width / 2,
            y: -padded.height / 2,
            width: padded.width,
            height: padded.height,
          })
        : (layer.fill ?? fill);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Renders one line of WordArt with the same paint order the CSS uses:
 *
 *   bloom → cast shadow → authored shadows → extrusion → rim stroke → fill
 *
 * `paint-order: stroke fill` means the rim sits *under* the fill, so the
 * outline is drawn first and the fill covers its inner half — that is why the
 * rim is stroked at twice its CSS width.
 */
/**
 * `-webkit-text-stroke` is centred on the glyph outline, and `paint-order:
 * stroke fill` hides the inner half under the fill — so the rim that reads on
 * screen is half the declared width. Canvas lineWidth is centred too and the
 * fill covers its inner half, so the canvas width is the declared width.
 * Kept as a named constant: if the editor and an export ever disagree about rim
 * thickness, this is the one number to turn.
 */
const RIM_MULTIPLIER = 1;

/** The type size the paint specs' pixel widths are authored at — the same 72 px as `strokeCss`. */
const RIM_REFERENCE_SIZE = 72;

export function renderWordArtCanvas(
  ctx: CanvasRenderingContext2D,
  spec: WordArtSpec,
  line: WordArtLine,
  options: WordArtCanvasOptions = {}
): void {
  const scale = options.scale ?? 1;
  const paint =
    options.paint ??
    ((pass: WordArtPass) => {
      ctx.save();
      // Half the CSS radius is the canvas radius (a `drop-shadow` blur reads about twice as wide as
      // `filter: blur`), and the *export multiplier* has to be applied or a 3x PNG gets a bloom and a
      // cast shadow sized for the 1x one — the letters sharpen and the soft parts stay soft.
      if (pass.blur > 0 && 'filter' in ctx) ctx.filter = `blur(${(pass.blur * scale) / 2}px)`;
      if (pass.opacity !== undefined) ctx.globalAlpha *= pass.opacity;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.miterLimit = 2;
      ctx.translate(pass.offsetX, pass.offsetY);
      if (pass.mode === 'stroke') {
        // `strokeText` reads `strokeStyle`, and nothing was setting it: every rim, keyline and
        // extrusion wall in this painter was stroked in whatever colour the context last held —
        // black, by default — so a white die-cut came out as a black outline. Set per pass, from
        // the pass.
        ctx.strokeStyle = pass.style;
        ctx.lineWidth = pass.lineWidth ?? 1;
        // Where the line says it is. Both current callers pass an anchor of (0, 0) and place the
        // context themselves, so this is the same pixel — but a caller that hands in a real anchor
        // and gets its text drawn at the origin is a bug waiting in the default painter.
        ctx.strokeText(line.text, line.x, line.y);
      } else {
        ctx.fillStyle = pass.style;
        ctx.fillText(line.text, line.x, line.y);
      }
      ctx.restore();
    });

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.miterLimit = 2;

  // 0. The painted highlight goes down first — under every shadow, because it is ink on the page,
  // not part of the lettering.
  if (!options.skipBackdrop) {
    drawBrushBackdrop(ctx, line.box, spec.backdrop, scale, options.fontSize ?? RIM_REFERENCE_SIZE);
  }

  // The paint specs are authored at a 72 px letter, so everything soft in them — the cast shadow,
  // the authored shadows, the bloom, the extrusion depth — is a *fraction of the type*, not a fixed
  // number of pixels. The stylesheet says so in em; this is the same ratio for the canvas, or a
  // gallery thumbnail exports with a shadow the size of its letters.
  const typeRatio = (options.fontSize ?? RIM_REFERENCE_SIZE) / RIM_REFERENCE_SIZE;
  const rimWidth = wordArtRimWidth(spec) * RIM_MULTIPLIER * scale * typeRatio;
  const gradient = createAngledGradient(ctx, spec, line.box);

  // 1. Light behind the letters, furthest first: the bloom, then the long cast
  // shadow, then any authored shadows. Each is a blurred copy, which is what
  // `drop-shadow()` paints — not a solid duplicate.
  for (const bloom of spec.bloom ?? []) {
    paint({ mode: 'fill', style: bloom.color, offsetX: 0, offsetY: 0, blur: bloom.blur * typeRatio });
  }
  if (spec.castShadow) {
    paint({
      mode: 'fill',
      style: spec.castShadow.color,
      offsetX: spec.castShadow.dx * scale * typeRatio,
      offsetY: spec.castShadow.dy * scale * typeRatio,
      blur: spec.castShadow.blur * typeRatio,
    });
  }
  for (const shadow of spec.shadows) {
    paint({
      mode: 'fill',
      style: shadow.color,
      offsetX: shadow.dx * scale * typeRatio,
      offsetY: shadow.dy * scale * typeRatio,
      blur: shadow.blur * typeRatio,
    });
  }

  // 2. The 3D block, back to front. Each copy carries the rim as well, so the
  // side walls of the block are as thick as the face's edge.
  if (spec.extrusion) {
    const { steps, dx, dy, startColor, endColor } = spec.extrusion;
    for (let i = steps; i >= 1; i -= 1) {
      const colour = lerpHex(startColor, endColor, steps === 1 ? 0 : (i - 1) / (steps - 1));
      const offsetX = dx * i * scale * typeRatio;
      const offsetY = dy * i * scale * typeRatio;
      paint({ mode: 'fill', style: colour, offsetX, offsetY, blur: 0 });
      if (rimWidth > 0) {
        paint({ mode: 'stroke', style: colour, lineWidth: rimWidth, offsetX, offsetY, blur: 0 });
      }
    }
  }

  // 2.5 Hollow offset copy (Knockout Offset / Ghost), behind rim and fill.
  if (spec.ghostOffset) {
    const g = spec.ghostOffset;
    const fontSize = options.fontSize ?? RIM_REFERENCE_SIZE;
    paint({
      mode: 'stroke',
      style: g.color,
      lineWidth: g.width * scale * typeRatio,
      offsetX: g.dxEm * fontSize * scale,
      offsetY: g.dyEm * fontSize * scale,
      blur: 0,
      opacity: g.opacity,
    });
  }

  // 3. The keyline, under the rim: a silhouette in the dark ink, wide enough that the rim's own
  // edge leaves exactly `outline.width` of it showing — the same arithmetic the DOM does with a
  // stroked copy of the glyphs.
  if (spec.outline) {
    const keyline = rimWidth + spec.outline.width * 2 * scale * typeRatio;
    paint({ mode: 'fill', style: spec.outline.color, offsetX: 0, offsetY: 0, blur: 0 });
    paint({ mode: 'stroke', style: spec.outline.color, lineWidth: keyline, offsetX: 0, offsetY: 0, blur: 0 });
  }

  // 4. Rim, under the fill.
  if (spec.stroke) {
    paint({ mode: 'stroke', style: spec.stroke.color, lineWidth: rimWidth, offsetX: 0, offsetY: 0, blur: 0 });
  }

  // 5. The face.
  paint({
    mode: 'fill',
    style: gradient,
    offsetX: 0,
    offsetY: 0,
    blur: 0,
    gradient: { angle: spec.angle, stops: spec.stops, box: line.box, type: spec.gradientType },
  });

  // 5.5 Procedural painted texture overlay (watercolor blooms, acrylic streaks, or chalk tooth)
  // masked inside the letters so PNG/PDF exports match the DOM painted texture fills.
  if (spec.texture && typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const pattern = buildPaintedPattern(ctx, spec.texture);
    if (pattern) {
      paint({
        mode: 'fill',
        style: pattern,
        offsetX: 0,
        offsetY: 0,
        blur: 0,
        opacity: 0.9,
      });
    }
  }

  // 6. Sparkles, on top.
  const glints = options.glints ?? wordArtGlints(spec.id, line.box.width, line.box.height);
  for (const glint of glints) {
    drawSparkleGlint(
      ctx,
      { ...glint, x: line.box.x + glint.x, y: line.box.y + glint.y },
      scale
    );
  }

  ctx.restore();
}
