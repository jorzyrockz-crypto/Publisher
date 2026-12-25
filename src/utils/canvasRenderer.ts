import QRCode from 'qrcode';
import {
  DocumentColorMode,
  AccentElement,
  ConnectorElement,
  ImageElement,
  LineElement,
  Page,
  PublisherElement,
  QRElement,
  ShapeElement,
  TableElement,
  TextElement,
} from '../types/publisher';
import { buildPatternSvg, buildShapePatternDataUri } from './patternGenerator';
import { buildWavyRectPath, getShapeSvgPath } from './shapePaths';
import {
  buildFontString,
  curveGlyphBox,
  layoutText,
  lineGlyphBoxes,
  measureTextWidth,
  verticalOffset,
} from './textLayout';
import { buildTextEffectPainter } from './textEffects';
import { elementClipPath } from './shapeClip';
import { cornerPath, cornerShapeOf, imageCornerShape } from './cornerShape';
import { IMAGE_MASK_POINTS, flipsWholeElement, imageContentRect, imageFit, maskOutlinePath } from './imageFrame';
import {
  buildImageCssFilter,
  hasPixelPass,
  isPixelEffectPreset,
  LINE_DETAIL_DEFAULT,
  LINE_STRENGTH_DEFAULT,
} from './pictureEffects';
import { EXPORT_MAX_SIDE, getStylizedCanvas } from './lineArtFilter';
import { isStickerImage, stickerPaint } from './stickerStyle';
import { placeholderFrameInk, placeholderOpening } from './placeholderCatalog';
import { resolveWordArtPaint, unionBackdropBox, wordArtShadowChain, wordArtSpec } from './wordArt';
import { drawBrushBackdrop, renderWordArtCanvas } from './wordArtCanvas';
import type { WordArtPass } from './wordArtCanvas';
import { ensureFontsReady } from '../constants/fonts';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function createLinearGrad(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  angleDeg: number,
  c1: string,
  c2: string
): CanvasGradient {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.hypot(w, h) / 2;
  const grad = ctx.createLinearGradient(
    cx - Math.cos(rad) * r,
    cy - Math.sin(rad) * r,
    cx + Math.cos(rad) * r,
    cy + Math.sin(rad) * r
  );
  grad.addColorStop(0, c1 || '#4f46e5');
  grad.addColorStop(1, c2 || '#06b6d4');
  return grad;
}

/**
 * The picture's frame, as a canvas path.
 *
 * The last fallback is the one that changed: a rounded frame used to be a hard-coded 24 px here, 8 px in `FastPage`
 * and 24 px on screen. It now reads `imageCornerShape`, so the export and the page cannot disagree about a corner.
 */
function drawPolygonMask(
  ctx: CanvasRenderingContext2D,
  mask: string | undefined,
  w: number,
  h: number,
  radius?: number
) {
  ctx.beginPath();
  if (mask === 'circle') {
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (mask && mask in IMAGE_MASK_POINTS) {
    /*
     * One table, two renderers. These fractions used to be written out here *and* in `imageFrame.ts`,
     * and the CSS `polygon()` the screen used could drift from the `Path2D` printed — a star that looked
     * right in the editor and clipped a corner off in the PDF.
     */
    const pts = IMAGE_MASK_POINTS[mask as keyof typeof IMAGE_MASK_POINTS];
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px * w, py * h);
      else ctx.lineTo(px * w, py * h);
    });
    ctx.closePath();
  } else {
    const r = mask === 'rounded' ? 24 : radius || 0;
    if (r > 0) ctx.roundRect(0, 0, w, h, r);
    else ctx.rect(0, 0, w, h);
  }
}

function drawTextElement(ctx: CanvasRenderingContext2D, el: TextElement) {
  const { width, height } = el;
  const maxR = Math.min(width, height) / 2;
  const clampedR = el.borderRadius ? Math.min(el.borderRadius, maxR) : 0;
  const hasBoxBg =
    (Boolean(el.backgroundColor) && el.backgroundColor !== 'transparent') ||
    (el.boxFillType === 'linear-gradient' && Boolean(el.boxGradientColor2));

  if (hasBoxBg) {
    ctx.save();
    if (el.boxShadow) {
      const blur = el.boxShadowBlur ?? 18;
      ctx.shadowColor = el.boxShadowColor || 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = blur;
      ctx.shadowOffsetX = blur === 0 ? 3 : 0;
      ctx.shadowOffsetY = blur === 0 ? 4 : 6;
    } else if (el.boxGlow) {
      ctx.shadowColor = el.boxGlowColor || '#38bdf8';
      ctx.shadowBlur = el.boxGlowSize ?? 12;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }
    if (el.boxFillType === 'linear-gradient' && el.backgroundColor && el.boxGradientColor2) {
      ctx.fillStyle = createLinearGrad(
        ctx,
        width,
        height,
        el.boxGradientAngle ?? 135,
        el.backgroundColor,
        el.boxGradientColor2
      );
    } else {
      ctx.fillStyle = el.backgroundColor || 'transparent';
    }
    if (clampedR > 0) {
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, clampedR);
      ctx.fill();
    } else {
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }
  if (el.borderWidth && el.borderStyle !== 'none') {
    ctx.save();
    ctx.strokeStyle = el.borderColor || '#000000';
    ctx.lineWidth = el.borderWidth;
    if (el.borderStyle === 'dashed') ctx.setLineDash([8, 4]);
    else if (el.borderStyle === 'dotted') ctx.setLineDash([3, 3]);
    if (clampedR > 0) {
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, clampedR);
      ctx.stroke();
    } else {
      ctx.strokeRect(0, 0, width, height);
    }
    ctx.restore();
  }

  // A WordArt style can carry an arc (0.15 = a gentle smile); the element's own Curve control wins,
  // and the style's arc is held back for anything but a single line. `layoutText` resolves it, so
  // the export and the editor cannot disagree about which of those applies.
  const layout = layoutText(el);
  const paint = buildTextEffectPainter(el);
  // WordArt styles carry their own fill, stroke, shadow stack and weight, so
  // the exported text looks like the canvas instead of falling back to el.color.
  // Resolved, not raw: the preset with the element's own `wordArtConfig` folded in, so the export
  // carries the same fill, rim, depth, shadow and curve the canvas is showing.
  const wa = resolveWordArtPaint(el);
  const top = verticalOffset(layout, el);
  const letterSpacing = el.letterSpacing || 0;
  const wordSpacing = el.wordSpacing || 0;

  ctx.save();
  // WordArt's rectangle is a selection handle, not a paint mask. The DOM renderer lets its arc,
  // rim and effects overflow the frame, so clipping here made PNG/PDF exports crop curved titles
  // that were complete on screen. Explicit clip-to-shape paths are applied by the page renderer.
  if (!el.isWordArt) {
    ctx.beginPath();
    if (clampedR > 0) ctx.roundRect(0, 0, width, height, clampedR);
    else ctx.rect(0, 0, width, height);
    ctx.clip();
  }

  if (el.highlightColor && el.highlightColor !== 'transparent') {
    ctx.fillStyle = el.highlightColor;
    for (const line of layout.lines) {
      for (const run of line.runs) {
        if (run.kind === 'marker') continue;
        ctx.fillRect(run.x, top + line.y, run.width, line.height);
      }
    }
  }

  if (el.kerning === false && 'fontKerning' in ctx) {
    (ctx as CanvasRenderingContext2D & { fontKerning: string }).fontKerning = 'none';
  }

  interface GlyphUnit {
    text: string;
    x: number;
    y: number;
    font: string;
    /** Rotation in radians (curved text). */
    angle: number;
    centred: boolean;
    /** Which laid-out line this run belongs to (WordArt paints per line). */
    lineIndex: number;
  }

  const units: GlyphUnit[] = [];
  if (layout.curve) {
    const font = buildFontString(el, layout.fontSize);
    for (const char of layout.curve.chars) {
      if (!char.text.trim()) continue;
      units.push({
        text: char.text,
        x: char.x,
        y: top + char.y,
        font,
        angle: (char.angle * Math.PI) / 180,
        centred: true,
        lineIndex: 0,
      });
    }
  } else {
    for (const [lineIndex, line] of layout.lines.entries()) {
      for (const run of line.runs) {
        if (run.kind === 'leader' || !run.text || (run.kind === 'space' && !el.highlightColor)) {
          continue;
        }
        if (run.kind === 'space') continue;
        units.push({
          text: run.text,
          x: run.x,
          y: top + line.textTop + run.baselineShift,
          font: buildFontString(el, run.fontSize),
          angle: 0,
          centred: false,
          lineIndex,
        });
      }
    }
  }

  const baseFont = buildFontString(el, layout.fontSize);

  const drawUnits = (options: {
    /** Paint only these units; defaults to the whole element. */
    units?: GlyphUnit[];
    color?: string | CanvasGradient | CanvasPattern;
    /**
     * Built per glyph from element-space coordinates, so a diagonal ramp runs
     * across the whole word instead of restarting inside every letter.
     */
    gradient?: {
      width: number;
      height: number;
      angle: number;
      stops: { offset: number; color: string }[];
      origin: { x: number; y: number };
      type?: 'linear' | 'radial';
    };
    strokeColor?: string;
    strokeWidth?: number;
    offsetX?: number;
    offsetY?: number;
    blur?: number;
    fill?: boolean;
    opacity?: number;
  }) => {
    const {
      units: scope,
      color,
      gradient,
      strokeColor,
      strokeWidth = 0,
      offsetX = 0,
      offsetY = 0,
      blur = 0,
      fill = true,
      opacity,
    } = options;

    for (const unit of scope ?? units) {
      ctx.save();
      if (opacity !== undefined) ctx.globalAlpha *= opacity;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.miterLimit = 2;
      if (blur > 0 && 'filter' in ctx) {
        // Canvas `blur(r)` means σ = r; every CSS shadow (drop-shadow and
        // text-shadow) means σ = r/2. Halve it so the DOM and the export are
        // equally soft.
        ctx.filter = `blur(${blur / 2}px)`;
      }
      ctx.translate(unit.x + offsetX, unit.y + offsetY);
      if (unit.angle) ctx.rotate(unit.angle);
      ctx.font = unit.font;
      ctx.textBaseline = unit.centred ? 'middle' : 'top';
      ctx.textAlign = unit.centred ? 'center' : 'left';

      // Always stroke BEFORE fill so outlines never eat into glyphs.
      if (strokeWidth > 0 && strokeColor) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        strokeRun(ctx, unit.text, 0, 0, unit.font, letterSpacing, wordSpacing);
      }
      if (fill && (gradient || color !== undefined)) {
        ctx.fillStyle = gradient
          ? gradientFromStops(
              ctx,
              gradient.width,
              gradient.height,
              gradient.angle,
              gradient.stops,
              {
                x: gradient.origin.x - unit.x - offsetX,
                y: gradient.origin.y - unit.y - offsetY,
              },
              gradient.type === 'radial'
            )
          : (color as string | CanvasGradient | CanvasPattern);
        paintRun(ctx, unit.text, 0, 0, unit.font, letterSpacing, wordSpacing);
      }
      ctx.restore();
    }
  };

  // WordArt goes through the dedicated painter: one call per line, each with
  // its own glyph box, so the gradient spans the letters exactly like the CSS
  // `background-clip: text` box and the paint order matches the stylesheet.
  const spec = wa ? wordArtSpec(el.wordArtStyle, wa) : undefined;
  if (spec) {
    const boxes = layout.curve
      ? [curveGlyphBox(layout.curve, top) ?? { x: 0, y: top, width, height }]
      : lineGlyphBoxes(layout, top);
    // Curved text has no `lines` — the arc replaces them — so the WordArt painter walks the
    // curve as a single pseudo-line. Reading `layout.lines` here is what used to make a curved
    // WordArt word disappear from the export entirely.
    const lineEntries = layout.curve
      ? [{ text: layout.curve.chars.map((char) => char.text).join(''), box: boxes[0] }]
      : layout.lines.map((line, index) => ({
          text: line.runs.map((run) => run.text).join(''),
          box: boxes[index] ?? boxes[0],
        }));

    // One plate for the whole headline, when the box asks for it: painted here so the per-line pass
    // can skip its own, and padded by the same layer builder as a single line box.
    const blockPlate =
      el.wordArtConfig?.backdropScope === 'block' && boxes.length > 1
        ? unionBackdropBox(boxes)
        : undefined;
    if (blockPlate && spec.backdrop) {
      drawBrushBackdrop(ctx, blockPlate, spec.backdrop, 1, layout.fontSize);
    }

    lineEntries.forEach(({ text: lineText, box }, lineIndex) => {
      const lineUnits = units.filter(
        (unit) => unit.lineIndex === (layout.curve ? 0 : lineIndex)
      );
      if (!lineUnits.length) return;
      renderWordArtCanvas(
        ctx,
        spec,
        {
          text: lineText,
          x: 0,
          y: 0,
          box,
        },
        {
          fontSize: layout.fontSize,
          skipBackdrop: Boolean(blockPlate),
          paint: (pass: WordArtPass) =>
            drawUnits({
              units: lineUnits,
              color: pass.style,
              // A gradient has to be rebuilt inside each glyph's own transform,
              // or the ramp restarts inside every letter.
              gradient: pass.gradient
                ? {
                    width: pass.gradient.box.width,
                    height: pass.gradient.box.height,
                    angle: pass.gradient.angle,
                    stops: pass.gradient.stops,
                    origin: { x: pass.gradient.box.x, y: pass.gradient.box.y },
                    type: pass.gradient.type,
                  }
                : undefined,
              fill: pass.mode === 'fill',
              strokeColor: pass.mode === 'stroke' ? (pass.style as string) : undefined,
              strokeWidth: pass.lineWidth ?? 0,
              offsetX: pass.offsetX,
              offsetY: pass.offsetY,
              blur: pass.blur,
              opacity: pass.opacity,
            }),
        }
      );
    });
  } else {
    // Plain text effects keep the shared layer chain.
    for (const shadow of [...wordArtShadowChain(undefined)].reverse().concat(paint.shadows)) {
      drawUnits({
        color: shadow.color,
        offsetX: shadow.dx,
        offsetY: shadow.dy,
        blur: shadow.blur,
      });
    }
  }

  // 2. Fill (gradient or flat), unless the effect is hollow.
  let fillStyle: string | CanvasGradient = el.color || '#0f172a';
  if (paint.gradient && !wa) {
    fillStyle = gradientForBox(
      ctx,
      width,
      height,
      paint.gradient.angle,
      paint.gradient.from,
      paint.gradient.to
    );
  } else if (el.textFillType === 'gradient') {
    fillStyle = gradientForBox(
      ctx,
      width,
      height,
      el.textGradientAngle ?? 90,
      el.color || '#0f172a',
      el.textGradientColor2 || '#6e56cf'
    );
  }
  if (!wa && (!paint.fillTransparent || fillStyle)) {
    drawUnits({ color: fillStyle });
  }

  // 3. Non-WordArt stroke (WordArt rims are painted inside the painter).
  if (!wa && paint.strokeWidth > 0) {
    drawUnits({ fill: false, strokeColor: paint.strokeColor, strokeWidth: paint.strokeWidth });
  }

  // 4. Splice / glitch slices.
  for (const slice of paint.slices) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      width * slice.left,
      height * slice.top,
      width * (1 - slice.left - slice.right),
      height * (1 - slice.top - slice.bottom)
    );
    ctx.clip();
    drawUnits({ color: slice.color, offsetX: slice.dx, offsetY: slice.dy });
    ctx.restore();
  }

  // 5. Tab leaders (never shadowed or sliced).
  if (!layout.curve) {
    for (const line of layout.lines) {
      for (const run of line.runs) {
        if (run.kind !== 'leader') continue;
        const y = top + line.textTop;
        if (run.text === '─') {
          ctx.save();
          ctx.strokeStyle = el.color || '#0f172a';
          ctx.lineWidth = Math.max(1, layout.fontSize * 0.06);
          ctx.beginPath();
          ctx.moveTo(run.x, y + layout.fontSize * 0.72);
          ctx.lineTo(run.x + run.width, y + layout.fontSize * 0.72);
          ctx.stroke();
          ctx.restore();
        } else {
          const dash = run.text === '-' ? '-' : '.';
          const dashWidth = Math.max(1, measureTextWidth(dash, baseFont));
          const step = el.tabLeader === 'dash' ? dashWidth * 1.6 : dashWidth * 2.2;
          ctx.font = baseFont;
          ctx.textBaseline = 'top';
          ctx.textAlign = 'left';
          ctx.fillStyle = el.color || '#0f172a';
          let cursor = run.x;
          while (cursor + dashWidth <= run.x + run.width) {
            ctx.fillText(dash, cursor, y);
            cursor += step;
          }
        }
      }
    }
  }

  // 6. Drop cap on top, matching the DOM order.
  if (layout.dropCap) {
    const cap = layout.dropCap;
    const capFont = buildFontString(el, cap.size);
    ctx.save();
    ctx.font = capFont;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    for (const shadow of paint.shadows) {
      // same σ convention as drawUnits: CSS blur radius is twice the σ
      if ('filter' in ctx && shadow.blur > 0) ctx.filter = `blur(${shadow.blur / 2}px)`;
      ctx.fillStyle = shadow.color;
      paintRun(ctx, cap.char, cap.x + shadow.dx, top + cap.y + shadow.dy, capFont, 0, 0);
      if ('filter' in ctx) ctx.filter = 'none';
    }
    if (!paint.fillTransparent) {
      ctx.fillStyle = fillStyle;
      paintRun(ctx, cap.char, cap.x, top + cap.y, capFont, 0, 0);
    }
    if (paint.strokeWidth > 0) {
      ctx.strokeStyle = paint.strokeColor;
      ctx.lineWidth = paint.strokeWidth;
      strokeRun(ctx, cap.char, cap.x, top + cap.y, capFont, 0, 0);
    }
    ctx.restore();
  }

  ctx.restore();
}

/** Draws a run glyph by glyph so tracking survives export everywhere. */
function paintRun(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  letterSpacing: number,
  wordSpacing: number
) {
  if (!text) return;
  if (!letterSpacing && !wordSpacing) {
    ctx.fillText(text, x, y);
    return;
  }
  ctx.save();
  ctx.font = font;
  let cursor = x;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += measureTextWidth(ch, font) + letterSpacing + (ch === ' ' ? wordSpacing : 0);
  }
  ctx.restore();
}

function strokeRun(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  letterSpacing: number,
  wordSpacing: number
) {
  if (!text) return;
  if (!letterSpacing && !wordSpacing) {
    ctx.strokeText(text, x, y);
    return;
  }
  ctx.save();
  ctx.font = font;
  let cursor = x;
  for (const ch of text) {
    ctx.strokeText(ch, cursor, y);
    cursor += measureTextWidth(ch, font) + letterSpacing + (ch === ' ' ? wordSpacing : 0);
  }
  ctx.restore();
}

/** CSS-style gradient (0° = to top, 90° = to right) mapped onto a box. */
function gradientForBox(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  angleDeg: number,
  from: string,
  to: string
): CanvasGradient {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const length = Math.abs(width * dx) + Math.abs(height * dy);
  const cx = width / 2;
  const cy = height / 2;
  const g = ctx.createLinearGradient(
    cx - (dx * length) / 2,
    cy - (dy * length) / 2,
    cx + (dx * length) / 2,
    cy + (dy * length) / 2
  );
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}

/** Multi-stop version of `gradientForBox`, for WordArt palettes. */
function gradientFromStops(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  angleDeg: number,
  stops: { offset: number; color: string }[],
  origin: { x: number; y: number } = { x: 0, y: 0 },
  radial = false
): CanvasGradient {
  const cx = origin.x + width / 2;
  const cy = origin.y + height / 2;
  let g: CanvasGradient;
  if (radial) {
    g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(width, height) / 2);
  } else {
    const rad = (angleDeg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    const length = Math.abs(width * dx) + Math.abs(height * dy);
    g = ctx.createLinearGradient(
      cx - (dx * length) / 2,
      cy - (dy * length) / 2,
      cx + (dx * length) / 2,
      cy + (dy * length) / 2
    );
  }
  for (const stop of [...stops].sort((a, b) => a.offset - b.offset)) {
    g.addColorStop(Math.max(0, Math.min(1, stop.offset)), stop.color);
  }
  return g;
}

async function drawShapeElement(ctx: CanvasRenderingContext2D, el: ShapeElement) {
  const { width, height, fillColor, strokeColor, strokeWidth, strokeDash } = el;
  ctx.save();

  // "Clip to shape" applies to any element, shapes included.
  const shapeClip = elementClipPath(el);
  if (shapeClip) ctx.clip(new Path2D(shapeClip));

  if (el.shadow) {
    ctx.shadowColor = el.shadowColor || 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = el.shadowBlur || 8;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 4;
  } else if (el.glow) {
    ctx.shadowColor = el.glowColor || '#38bdf8';
    ctx.shadowBlur = el.glowSize || 12;
  }

  const fillStyle: string | CanvasGradient | CanvasPattern =
    el.fillType === 'linear-gradient'
      ? createLinearGrad(ctx, width, height, el.gradientAngle ?? 90, fillColor, el.gradientColor2 || '#38bdf8')
      : fillColor || 'transparent';

  // Resolve pattern fill asynchronously
  let resolvedFillStyle: string | CanvasGradient | CanvasPattern = fillStyle;
  let patternBgGrad: CanvasGradient | null = null;
  if (el.fillType === 'pattern' && el.patternType && el.patternType !== 'none') {
    const isGradBg = el.patternBgType === 'gradient';
    if (isGradBg) {
      patternBgGrad = createLinearGrad(
        ctx,
        width,
        height,
        el.patternBgAngle ?? 135,
        el.patternBgColor || '#fdf2f8',
        el.patternBgColor2 || '#e0f2fe'
      );
    }
    const dataUri = buildShapePatternDataUri(
      el.patternType,
      el.patternColor ?? '#4f46e5',
      isGradBg ? 'transparent' : (el.patternBgColor ?? '#ffffff'),
      el.patternScale ?? 24,
      1.5,
      el.patternOpacity ?? 0.8,
    );
    const patImg = await loadImage(dataUri);
    if (patImg) {
      const canvasPat = ctx.createPattern(patImg, 'repeat');
      if (canvasPat) resolvedFillStyle = canvasPat;
    } else {
      resolvedFillStyle = fillColor || '#cccccc';
    }
  }

  if (el.shapeType === 'merged' && el.mergedPath) {
    // Export the same single path the canvas shows, scaled like the preview.
    const p2d = new Path2D(el.mergedPath);
    ctx.save();
    const baseW = el.mergedBaseWidth || width || 1;
    const baseH = el.mergedBaseHeight || height || 1;
    ctx.scale(width / baseW, height / baseH);
    if (strokeDash === 'dashed') ctx.setLineDash([8, 4]);
    else if (strokeDash === 'dotted') ctx.setLineDash([3, 3]);
    if (patternBgGrad) {
      ctx.fillStyle = patternBgGrad;
      ctx.fill(p2d);
    }
    ctx.fillStyle = resolvedFillStyle;
    ctx.fill(p2d);
    if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.stroke(p2d);
    }
    ctx.restore();
  } else if (el.shapeType === 'merged' && el.mergedParts && el.mergedParts.length > 0) {
    ctx.strokeStyle = strokeColor || 'transparent';
    ctx.lineWidth = strokeWidth || 0;
    for (const part of el.mergedParts) {
      const p2d = new Path2D(part.d);
      ctx.save();
      ctx.translate(part.x, part.y);
      if (patternBgGrad) {
        ctx.fillStyle = patternBgGrad;
        ctx.fill(p2d);
      }
      ctx.fillStyle = resolvedFillStyle;
      ctx.fill(p2d);
      if (strokeWidth > 0 && strokeColor !== 'transparent') ctx.stroke(p2d);
      ctx.restore();
    }
  } else {
    let pathStr = '';
    if (el.shapeType === 'rectangle' && el.waveEdge && el.waveEdge !== 'none') {
      pathStr = buildWavyRectPath(
        width,
        height,
        strokeWidth || 0,
        el.waveEdge,
        el.waveAmplitude ?? 18,
        el.waveFrequency ?? 2
      );
    } else if (el.shapeType === 'rectangle' || el.shapeType === 'rounded-rect') {
      const sw = strokeWidth || 0;
      /*
       * Corners: the Corners panel's own geometry when the shape has one, and the old `rx` when it does not.
       *
       * The fallback is deliberately untouched, character for character: sixty template constants carry a
       * `cornerRadius` and every one of them has to keep drawing exactly what it drew before this existed.
       */
      if (el.cornerShape) {
        pathStr = cornerPath(cornerShapeOf(el, width, height), width, height, sw);
      } else {
        const r = el.shapeType === 'rounded-rect' ? el.cornerRadius ?? 12 : 0;
        ctx.beginPath();
        if (r > 0) ctx.roundRect(sw / 2, sw / 2, width - sw, height - sw, r);
        else ctx.rect(sw / 2, sw / 2, width - sw, height - sw);
      }
    } else if (el.shapeType === 'circle') {
      const sw = strokeWidth || 0;
      ctx.beginPath();
      ctx.ellipse(width / 2, height / 2, (width - sw) / 2, (height - sw) / 2, 0, 0, Math.PI * 2);
    } else {
      pathStr = getShapeSvgPath(el);
    }

    if (strokeDash === 'dashed') ctx.setLineDash([8, 4]);
    else if (strokeDash === 'dotted') ctx.setLineDash([3, 3]);

    if (pathStr) {
      const p2d = new Path2D(pathStr);
      if (fillColor !== 'transparent' || el.fillType === 'pattern' || el.fillType === 'linear-gradient') {
        if (patternBgGrad) {
          ctx.fillStyle = patternBgGrad;
          ctx.fill(p2d);
        }
        ctx.fillStyle = resolvedFillStyle;
        ctx.fill(p2d);
      }
      if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.stroke(p2d);
      }
    } else {
      if (fillColor !== 'transparent' || el.fillType === 'pattern' || el.fillType === 'linear-gradient') {
        if (patternBgGrad) {
          ctx.fillStyle = patternBgGrad;
          ctx.fill();
        }
        ctx.fillStyle = resolvedFillStyle;
        ctx.fill();
      }
      if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  if (el.label) {
    ctx.save();
    ctx.fillStyle = el.labelColor || '#ffffff';
    const fs = el.labelFontSize || 14;
    ctx.font = `700 ${fs}px sans-serif`;
    ctx.textBaseline = 'middle';
    const lines = el.label.split('\n');
    const lh = fs * 1.25;
    const startY = height / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, i) => {
      const mw = ctx.measureText(line).width;
      ctx.fillText(line, (width - mw) / 2, startY + i * lh);
    });
    ctx.restore();
  }
}

/**
 * The pixels to blit for a picture: its derived bitmap when the preset is a pixel effect, else the
 * photograph itself.
 *
 * Geometry (`imageContentRect`) is still solved against the source image, because the derived
 * bitmap keeps the picture's proportions exactly — only what gets drawn changes, which is what
 * makes the sheet match the screen (`ElementRenderer` derives the same pass at preview size). The
 * photograph is the fallback: a source that will not decode prints unfiltered rather than missing.
 */
async function paintSourceFor(el: ImageElement, img: HTMLImageElement): Promise<CanvasImageSource> {
  if (!hasPixelPass(el)) return img;
  const stylized = await getStylizedCanvas(el.src, {
    preset: isPixelEffectPreset(el.effectPreset) ? el.effectPreset : 'none',
    lineDetail: el.lineDetail ?? LINE_DETAIL_DEFAULT,
    lineStrength: el.lineStrength ?? LINE_STRENGTH_DEFAULT,
    knockoutWhite: el.knockoutWhite ?? false,
    posterize: el.posterize,
    halftone: el.halftone,
    duotone: el.duotoneOn
      ? { dark: el.duotoneDark || '#1e1b4b', light: el.duotoneLight || '#fde68a' }
      : undefined,
    maxSide: EXPORT_MAX_SIDE,
  });
  return stylized ?? img;
}

async function drawImageElement(ctx: CanvasRenderingContext2D, el: ImageElement) {
  const { width, height } = el;

  // A custom "clip to shape" applies to everything this element paints.
  const customClip = elementClipPath(el);
  if (customClip) {
    ctx.save();
    ctx.clip(new Path2D(customClip));
  }
  const art = el.borderArt || 'none';
  const artColor = el.borderArtColor || el.borderColor || '#ffffff';
  const artColor2 = el.borderArtColor2 || '#4f46e5';
  const artWidth = el.borderArtWidth ?? (art !== 'none' ? 4 : 0);
  const artPad =
    el.borderArtPadding ??
    (art === 'polaroid'
      ? 10
      : art === 'stitched-scrapbook' || art === 'stamp-postage'
      ? 12
      : art !== 'none' && art !== 'dots-and-dashes'
      ? 6
      : 0);
  const effect = el.effectPreset || 'none';
  const isStickerMode = isStickerImage(el);

  const cardRadius =
    effect === 'clay' || art === 'puffy-clay'
      ? 24
      : art === 'pastel-rainbow'
      ? 20
      : art === 'candy-stripe'
      ? 18
      : art === 'stitched-scrapbook' || art === 'dotted-double'
      ? 16
      : art === 'doodle-box'
      ? 18
      : el.borderRadius;

  /*
   * The picture's own corners, when it has a style of its own.
   *
   * Only a plain frame — no BorderArt — gets this: a polaroid's white margin, a filmstrip's sprockets and a
   * stitched border are designs with their own shape, and clamping a 34 px corner onto a polaroid is not what
   * "round the corners of this picture" means. A polygon mask wins over it too: a star has corners already.
   */
  const cornerShape = imageCornerShape(el, width, height);
  const cornerPathD =
    !isStickerMode && art === 'none' && (!el.maskShape || el.maskShape === 'none' || el.maskShape === 'rounded')
      ? cornerShape
        ? cornerPath(cornerShape, width, height)
        : undefined
      : undefined;

  // Offset solid shadows (doodle-box / puffy-clay) before drawing card body
  if (!isStickerMode && art === 'puffy-clay') {
    ctx.save();
    ctx.fillStyle = artColor2;
    drawPolygonMask(ctx, el.maskShape, width, height, cardRadius);
    ctx.translate(0, 8);
    ctx.fill();
    ctx.restore();
  } else if (art === 'doodle-box') {
    ctx.save();
    ctx.fillStyle = artColor2;
    drawPolygonMask(ctx, el.maskShape, width, height, cardRadius);
    ctx.translate(6, 6);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  if (!isStickerMode && (el.shadow || art === 'polaroid' || art === 'puffy-clay')) {
    ctx.shadowColor = el.shadow
      ? el.shadowColor || 'rgba(0,0,0,0.28)'
      : art === 'puffy-clay'
        ? 'rgba(0,131,143,0.18)'
        : 'rgba(15,23,42,0.24)';
    ctx.shadowBlur = el.shadow ? el.shadowBlur ?? 14 : art === 'puffy-clay' ? 20 : 14;
    ctx.shadowOffsetX = el.shadow ? el.shadowOffsetX ?? 0 : 0;
    ctx.shadowOffsetY = el.shadow ? el.shadowOffsetY ?? 8 : art === 'puffy-clay' ? 10 : 6;
  }

  // Outer card background
  if (isStickerMode) {
    // Transparent frameless sticker: contour outline is drawn around alpha silhouette below
  } else if (art === 'candy-stripe') {
    ctx.save();
    drawPolygonMask(ctx, el.maskShape, width, height, cardRadius);
    ctx.clip();
    ctx.fillStyle = artColor2;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = artColor;
    ctx.lineWidth = 10;
    for (let i = -height; i < width + height; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, height);
      ctx.lineTo(i + height, 0);
      ctx.stroke();
    }
    ctx.restore();
  } else if (art === 'pastel-rainbow') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, artColor);
    grad.addColorStop(0.33, '#fad0c4');
    grad.addColorStop(0.66, artColor2);
    grad.addColorStop(1, '#c2e9fb');
    ctx.fillStyle = grad;
    drawPolygonMask(ctx, el.maskShape, width, height, cardRadius);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.save();
    const bw = Math.max(3, artWidth);
    ctx.translate(bw, bw);
    drawPolygonMask(ctx, el.maskShape, Math.max(4, width - bw * 2), Math.max(4, height - bw * 2), Math.max(4, (cardRadius || 20) - bw));
    ctx.fill();
    ctx.restore();
  } else if (
    art === 'polaroid' ||
    art === 'classic-frame' ||
    art === 'stamp-postage' ||
    art === 'filmstrip' ||
    art === 'stitched-scrapbook' ||
    art === 'puffy-clay' ||
    art === 'doodle-box' ||
    art === 'dotted-double'
  ) {
    ctx.fillStyle = artColor;
    drawPolygonMask(ctx, el.maskShape, width, height, cardRadius);
    ctx.fill();
  }
  ctx.restore();

  // Inner image rectangle
  const padL = isStickerMode ? 0 : artPad + (art === 'candy-stripe' ? 4 : 0);
  const padT = isStickerMode ? 0 : artPad + (art === 'candy-stripe' ? 4 : 0);
  const padR = isStickerMode ? 0 : artPad + (art === 'candy-stripe' ? 4 : 0);
  const padB = isStickerMode
    ? 0
    : art === 'polaroid'
    ? Math.max(26, artPad * 2.8)
    : artPad + (art === 'candy-stripe' ? 4 : 0);
  const innerW = Math.max(10, width - padL - padR);
  const innerH = Math.max(10, height - padT - padB);
  // The same corners, measured for the picture inside the frame's padding rather than for the frame itself.
  const innerCornerPathD =
    cornerPathD && cornerShape ? cornerPath(cornerShape, innerW, innerH) : undefined;

  const img = await loadImage(el.src);
  ctx.save();
  ctx.translate(padL, padT);
  if (!isStickerMode) {
    /*
     * The picture is clipped to its corners, and to nothing else.
     *
     * `cornerPath` returns path *data*, and `ctx.clip(data)` does not clip to that data — it registers the
     * string as the current path resolver, so the `clip()` that follows clips to an empty path, and an empty
     * clip paints nothing. Every rounded-corner picture in the catalogue was therefore missing from the PNG and
     * the PDF while the editor, which rounds the same corners with CSS, showed it. `clip(new Path2D(data))` is
     * the call that actually means "clip to this shape".
     */
    if (innerCornerPathD) {
      ctx.clip(new Path2D(innerCornerPathD));
    } else {
      drawPolygonMask(
        ctx,
        el.maskShape,
        innerW,
        innerH,
        art === 'candy-stripe'
          ? 10
          : effect === 'clay' || art === 'puffy-clay'
          ? 18
          : art === 'stitched-scrapbook' || art === 'pastel-rainbow' || art === 'doodle-box' || art === 'dotted-double'
          ? 10
          : el.borderRadius
      );
      ctx.clip();
    }
  }

  if (img) {
    // The same builder the screen renderer uses (`ElementRenderer.getFilterStyle`), so the export
    // cannot drift from the page. `''` means nothing applies — leave `ctx.filter` alone.
    const cssFilter = buildImageCssFilter(el);
    if (cssFilter) ctx.filter = cssFilter;

    // Line art and doodle paint from the derived bitmap; every other picture paints from itself.
    const paint = await paintSourceFor(el, img);

    // Placement comes from the same helper the DOM renderer and the crop
    // gesture use, so the export cannot drift from what is on screen.
    const rect = imageContentRect(
      { width: innerW, height: innerH },
      { width: img.width, height: img.height },
      {
        fit: imageFit(el),
        scale: el.imageScale || 1,
        rotation: el.imageRotation,
        flipH: el.flipH,
        flipV: el.flipV,
      },
      { panX: el.panX || 0, panY: el.panY || 0 }
    );
    const drawW = rect.width;
    const drawH = rect.height;
    const dx = rect.left;
    const dy = rect.top;
    ctx.save();
    if (el.imageRotation || el.flipH || el.flipV) {
      ctx.translate(innerW / 2, innerH / 2);
      if (el.imageRotation) ctx.rotate((el.imageRotation * Math.PI) / 180);
      if (el.flipH || el.flipV) ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);
      ctx.translate(-innerW / 2, -innerH / 2);
    }

    if (isStickerMode) {
      const { outlineWidth: w1, outlineColour: c1, ringWidth: w2, ringColour: c2, finish, glowColour } = stickerPaint(el);

      const stampContour = (radius: number, color: string) => {
        if (radius <= 0) return;
        const sil = document.createElement('canvas');
        sil.width = Math.max(2, Math.round(drawW));
        sil.height = Math.max(2, Math.round(drawH));
        const sCtx = sil.getContext('2d');
        if (!sCtx) return;
        sCtx.imageSmoothingEnabled = true;
        sCtx.imageSmoothingQuality = 'high';
        // The silhouette is cut from what is actually painted, so a knocked-out doodle's rim
        // follows the drawing's holes rather than the photograph's rectangle.
        sCtx.drawImage(paint, 0, 0, sil.width, sil.height);
        sCtx.globalCompositeOperation = 'source-in';
        sCtx.fillStyle = color;
        sCtx.fillRect(0, 0, sil.width, sil.height);
        const steps = 12;
        for (let i = 0; i < steps; i++) {
          const ang = (i / steps) * Math.PI * 2;
          ctx.drawImage(
            sil,
            dx + Math.cos(ang) * radius,
            dy + Math.sin(ang) * radius,
            drawW,
            drawH
          );
        }
      };

      if (w2 > 0) stampContour(w1 + w2, c2);
      if (w1 > 0) stampContour(w1, c1);

      ctx.save();
      if (finish === 'neon') {
        ctx.shadowColor = glowColour;
        ctx.shadowBlur = 16;
      } else {
        ctx.shadowColor = 'rgba(15,23,42,0.24)';
        ctx.shadowBlur = finish === 'puffy' ? 12 : 8;
        ctx.shadowOffsetY = finish === 'puffy' ? 8 : 5;
      }
      ctx.drawImage(paint, dx, dy, drawW, drawH);
      // Glossy sticker finish: diagonal specular sheen masked to the sticker's alpha so export matches DOM.
      if (finish === 'glossy' && drawW > 2 && drawH > 2) {
        const sheen = document.createElement('canvas');
        sheen.width = Math.max(1, Math.round(drawW));
        sheen.height = Math.max(1, Math.round(drawH));
        const shCtx = sheen.getContext('2d');
        if (shCtx) {
          shCtx.imageSmoothingEnabled = true;
          shCtx.imageSmoothingQuality = 'high';
          shCtx.drawImage(paint, 0, 0, sheen.width, sheen.height);
          shCtx.globalCompositeOperation = 'source-atop';
          const grad = shCtx.createLinearGradient(0, 0, sheen.width * 0.75, sheen.height * 0.75);
          grad.addColorStop(0, 'rgba(255,255,255,0.42)');
          grad.addColorStop(0.32, 'rgba(255,255,255,0.12)');
          grad.addColorStop(0.48, 'rgba(255,255,255,0)');
          shCtx.fillStyle = grad;
          shCtx.fillRect(0, 0, sheen.width, sheen.height);
          ctx.drawImage(sheen, dx, dy, drawW, drawH);
        }
      }
      ctx.restore();
    } else {
      ctx.drawImage(paint, dx, dy, drawW, drawH);
    }
    ctx.restore();
    ctx.filter = 'none';
    // Vignette: a dark radial edge over the picture, the same shape the DOM overlay paints.
    if ((el.vignette ?? 0) > 0 && !isStickerMode) {
      const strength = Math.min(1, Math.max(0, (el.vignette ?? 0) / 100));
      const cx = dx + drawW / 2;
      const cy = dy + drawH / 2;
      const outer = Math.hypot(drawW, drawH) / 2;
      const grad = ctx.createRadialGradient(cx, cy, outer * 0.42, cx, cy, outer);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${0.7 * strength})`);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(dx, dy, drawW, drawH);
      ctx.restore();
    }
  } else {
    /*
     * An empty slot, printed as the slot it is.
     *
     * This branch used to draw a dashed *rectangle* and two crossed diagonals whatever the opening was,
     * so an empty circle printed as a disabled-looking box and a star printed as a square. It now traces
     * the opening's own outline — the same path the screen clips to — with a small picture mark in the
     * middle, and says what to do about it. A school prints a proof with the slots empty on purpose; the
     * mark should read as an invitation, not as a photograph that failed to load.
     */
    const opening = placeholderOpening(el);
    const slotCorners = imageCornerShape(el, innerW, innerH);
    const ink = placeholderFrameInk;
    ctx.fillStyle = ink.plate;
    ctx.save();
    ctx.clip(new Path2D(maskOutlinePath(opening, innerW, innerH, 0, slotCorners)));
    ctx.fillRect(0, 0, innerW, innerH);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = ink.line;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    // Half the stroke inwards: a clip would slice a centred hairline in half.
    ctx.stroke(new Path2D(maskOutlinePath(opening, innerW, innerH, 1, slotCorners)));
    ctx.setLineDash([]);

    const size = Math.min(innerW, innerH);
    const glyph = Math.max(6, Math.min(28, size * 0.28));
    ctx.translate(innerW / 2, innerH / 2);
    ctx.strokeStyle = ink.glyph;
    ctx.lineWidth = Math.max(1, glyph * 0.09);
    ctx.beginPath();
    ctx.roundRect(-glyph / 2, -glyph / 2, glyph, glyph, glyph * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-glyph * 0.18, -glyph * 0.18, glyph * 0.07, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-glyph * 0.32, glyph * 0.3);
    ctx.lineTo(-glyph * 0.05, glyph * 0.02);
    ctx.lineTo(glyph * 0.12, glyph * 0.2);
    ctx.lineTo(glyph * 0.32, -glyph * 0.02);
    ctx.stroke();
    ctx.restore();

    if (innerW >= 90 && innerH >= 60) {
      ctx.save();
      ctx.fillStyle = ink.note;
      ctx.font = `600 ${Math.max(7, Math.min(10, size * 0.075))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('PHOTO HERE', innerW / 2, innerH / 2 + glyph * 0.78);
      ctx.restore();
    }
  }
  ctx.restore();

  // Specialized Decorative Frame Strokes
  if (art === 'stitched-scrapbook') {
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = artColor2;
    ctx.setLineDash([6, 4]);
    ctx.translate(8, 8);
    drawPolygonMask(ctx, el.maskShape, Math.max(4, width - 16), Math.max(4, height - 16), 10);
    ctx.stroke();
    ctx.restore();
  } else if (art === 'dotted-double') {
    ctx.save();
    ctx.lineWidth = Math.max(2, artWidth);
    ctx.strokeStyle = artColor2;
    drawPolygonMask(ctx, el.maskShape, width, height, cardRadius);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#d8b4fe';
    ctx.lineCap = 'round';
    ctx.setLineDash([1, 8]);
    ctx.translate(-6, -6);
    drawPolygonMask(ctx, el.maskShape, width + 12, height + 12, 20);
    ctx.stroke();
    ctx.restore();
  } else if (art === 'stamp-postage') {
    ctx.save();
    ctx.strokeStyle = artColor2;
    ctx.lineWidth = 2;
    drawPolygonMask(ctx, el.maskShape, width, height, 0);
    ctx.stroke();
    // Punch scalloped notches along perimeter
    ctx.fillStyle = '#ffffff';
    const step = 20;
    for (let x = 10; x < width; x += step) {
      ctx.beginPath();
      ctx.arc(x, 0, 6, 0, Math.PI * 2);
      ctx.arc(x, height, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let y = 10; y < height; y += step) {
      ctx.beginPath();
      ctx.arc(0, y, 6, 0, Math.PI * 2);
      ctx.arc(width, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (
    effect === 'cartoon' ||
    (art !== 'none' && art !== 'candy-stripe' && art !== 'pastel-rainbow' && artWidth > 0) ||
    (el.borderWidth && el.borderWidth > 0)
  ) {
    ctx.save();
    ctx.lineWidth =
      effect === 'cartoon'
        ? 3
        : art === 'puffy-clay'
        ? Math.max(2, artWidth)
        : art === 'doodle-box'
        ? Math.max(2, artWidth)
        : art !== 'none'
        ? artWidth
        : el.borderWidth || 1;
    ctx.strokeStyle =
      effect === 'cartoon'
        ? '#0f172a'
        : art === 'puffy-clay'
        ? '#ffffff'
        : art === 'doodle-box'
        ? '#3d348b'
        : art !== 'none'
        ? artColor
        : el.borderColor || '#cbd5e1';
    if (art === 'dots-and-dashes') ctx.setLineDash([8, 4]);
    drawPolygonMask(ctx, el.maskShape, width, height, cardRadius);
    ctx.stroke();
    ctx.restore();
  }

  if (art === 'polaroid' && el.borderArtCaption) {
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.font = '600 11px Georgia, serif';
    ctx.textBaseline = 'bottom';
    const mw = ctx.measureText(el.borderArtCaption).width;
    ctx.fillText(el.borderArtCaption, Math.max(8, (width - mw) / 2), height - 5);
    ctx.restore();
  }

  if (customClip) ctx.restore();
}

function drawTableElement(ctx: CanvasRenderingContext2D, el: TableElement) {
  const rows = el.data.length;
  const cols = el.data[0]?.length || 1;
  const cellW = el.width / cols;
  const cellH = el.height / Math.max(1, rows);
  const fs = el.fontSize ?? 12;

  ctx.font = `${fs}px sans-serif`;
  ctx.textBaseline = 'middle';

  el.data.forEach((row, r) => {
    const isHeader = el.showHeaderRow !== false && r === 0;
    const isAlt = !isHeader && el.bandedRows !== false && r % 2 === 0;
    const bg = isHeader ? el.headerBg : isAlt && el.altRowBg ? el.altRowBg : el.cellBg || '#ffffff';

    row.forEach((val, c) => {
      const x = c * cellW;
      const y = r * cellH;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = el.borderColor || '#cbd5e1';
      ctx.lineWidth = el.borderWidth || 1;
      ctx.strokeRect(x, y, cellW, cellH);

      ctx.fillStyle = isHeader ? el.headerColor || '#ffffff' : el.cellColor || '#1e293b';
      ctx.fillText(val, x + (el.cellPadding ?? 8), y + cellH / 2, Math.max(10, cellW - 12));
    });
  });
}

function drawAccentElement(ctx: CanvasRenderingContext2D, el: AccentElement) {
  const { width, height, accentColor, secondaryColor } = el;
  ctx.save();
  ctx.fillStyle = secondaryColor || '#f8fafc';
  ctx.strokeStyle = accentColor || '#4f46e5';
  ctx.lineWidth = 2;

  if (el.accentType === 'coupon') {
    ctx.setLineDash([6, 4]);
    ctx.fillRect(0, 0, width, height);
    ctx.strokeRect(0, 0, width, height);
    ctx.setLineDash([]);
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(el.title || 'SPECIAL OFFER', 16, 28);
    ctx.fillStyle = '#334155';
    ctx.font = '12px sans-serif';
    ctx.fillText(el.text || el.subtitle || '', 16, 52, width - 32);
  } else {
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'italic 600 15px Georgia, serif';
    const text = el.text || el.title || '';
    const maxW = width - 32;
    const lines: string[] = [];
    let currentLine = '';
    for (const word of text.split(/\s+/)) {
      const probe = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(probe).width > maxW && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = probe;
      }
    }
    if (currentLine) lines.push(currentLine);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 16, 22 + idx * 20);
    });
  }
  ctx.restore();
}

function drawLineElement(ctx: CanvasRenderingContext2D, el: LineElement) {
  ctx.save();
  ctx.strokeStyle = el.strokeColor || '#0f172a';
  ctx.lineWidth = el.strokeWidth || 2;
  if (el.strokeDash === 'dashed') ctx.setLineDash([8, 4]);
  else if (el.strokeDash === 'dotted') ctx.setLineDash([2, 4]);
  ctx.beginPath();
  ctx.moveTo(0, el.height / 2);
  ctx.lineTo(el.width, el.height / 2);
  ctx.stroke();
  ctx.restore();
}

async function drawQRElement(ctx: CanvasRenderingContext2D, el: QRElement) {
  ctx.fillStyle = el.bgColor || '#ffffff';
  ctx.fillRect(0, 0, el.width, el.height);
  try {
    const url = await QRCode.toDataURL(el.value || 'https://example.com', {
      margin: 1,
      width: 256,
      color: {
        dark: el.fgColor || '#0f172a',
        light: el.bgColor || '#ffffff',
      },
    });
    const img = await loadImage(url);
    if (img) ctx.drawImage(img, 0, 0, el.width, el.height);
  } catch {
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(2, 2, el.width - 4, el.height - 4);
  }
}

function drawConnector(ctx: CanvasRenderingContext2D, conn: ConnectorElement, allElements: PublisherElement[]) {
  const fromEl = allElements.find((e) => e.id === conn.fromId);
  const toEl = allElements.find((e) => e.id === conn.toId);
  if (!fromEl || !toEl) return;

  const fromCx = fromEl.x + fromEl.width / 2;
  const fromCy = fromEl.y + fromEl.height / 2;
  const toCx = toEl.x + toEl.width / 2;
  const toCy = toEl.y + toEl.height / 2;
  const dx = toCx - fromCx;
  const dy = toCy - fromCy;

  const horizGap = dx >= 0 ? toEl.x - (fromEl.x + fromEl.width) : fromEl.x - (toEl.x + toEl.width);
  const vertGap = dy >= 0 ? toEl.y - (fromEl.y + fromEl.height) : fromEl.y - (toEl.y + toEl.height);
  const useHorizontal =
    horizGap > 12 && vertGap <= 12
      ? true
      : vertGap > 12 && horizGap <= 12
      ? false
      : Math.abs(dx) >= Math.abs(dy);

  let x1 = fromCx;
  let y1 = fromCy;
  let x2 = toCx;
  let y2 = toCy;
  let inDirX = 0;
  let inDirY = 0;

  if (useHorizontal) {
    if (dx >= 0) {
      x1 = fromEl.x + fromEl.width;
      x2 = toEl.x;
      inDirX = -1;
    } else {
      x1 = fromEl.x;
      x2 = toEl.x + toEl.width;
      inDirX = 1;
    }
  } else {
    if (dy >= 0) {
      y1 = fromEl.y + fromEl.height;
      y2 = toEl.y;
      inDirY = -1;
    } else {
      y1 = fromEl.y;
      y2 = toEl.y + toEl.height;
      inDirY = 1;
    }
  }

  ctx.save();
  ctx.strokeStyle = conn.strokeColor || '#0f172a';
  ctx.lineWidth = conn.strokeWidth || 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);

  if (conn.connectorStyle === 'elbow') {
    if (useHorizontal) {
      const midX = (x1 + x2) / 2;
      ctx.lineTo(midX, y1);
      ctx.lineTo(midX, y2);
      ctx.lineTo(x2, y2);
    } else {
      const midY = (y1 + y2) / 2;
      ctx.lineTo(x1, midY);
      ctx.lineTo(x2, midY);
      ctx.lineTo(x2, y2);
    }
  } else if (conn.connectorStyle === 'curved') {
    const handle = useHorizontal ? Math.max(36, Math.abs(x2 - x1) * 0.5) : Math.max(36, Math.abs(y2 - y1) * 0.5);
    const outDirX = -inDirX;
    const outDirY = -inDirY;
    ctx.bezierCurveTo(
      x1 + outDirX * handle,
      y1 + outDirY * handle,
      x2 + inDirX * handle,
      y2 + inDirY * handle,
      x2,
      y2
    );
  } else {
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();

  if (conn.arrowEnd !== false) {
    const angle = conn.connectorStyle === 'straight'
      ? Math.atan2(y2 - y1, x2 - x1)
      : Math.atan2(-inDirY, -inDirX);
    const headLen = 10;
    ctx.fillStyle = conn.strokeColor || '#0f172a';
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Pure native Canvas 2D renderer for any Page model.
 * Immune to CSS oklch() / CORS / viewport scaling issues and supports true alpha PNG export.
 */
export async function renderPageModelToCanvas(
  page: Page,
  scale = 2,
  transparent = false,
  masterElements: PublisherElement[] = [],
  colorMode: DocumentColorMode = 'rgb'
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(page.width * scale);
  canvas.height = Math.round(page.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Ensure all fonts (including WordArt display weights) are ready before measuring or painting.
  const pageFontFamilies = new Set<string>();
  for (const el of [...masterElements, ...page.elements]) {
    if (el.type === 'text' && el.fontFamily) {
      pageFontFamilies.add(el.fontFamily);
    }
  }
  if (pageFontFamilies.size > 0) {
    await ensureFontsReady([...pageFontFamilies]);
  }

  // Apply document-wide colour mode at the final paint stage so gradients, WordArt,
  // SVG/data-URI artwork, images, patterns and ordinary shapes all share one conversion.
  // Canvas filter is non-destructive: the source document values remain untouched.
  if (colorMode === 'grayscale') ctx.filter = 'grayscale(1)';

  ctx.save();
  ctx.scale(scale, scale);

  if (!transparent) {
    if (page.backgroundGradient) {
      ctx.fillStyle = createLinearGrad(
        ctx,
        page.width,
        page.height,
        page.backgroundGradient.angle ?? 135,
        page.backgroundGradient.color1,
        page.backgroundGradient.color2
      );
    } else {
      ctx.fillStyle = page.backgroundColor || '#ffffff';
    }
    ctx.fillRect(0, 0, page.width, page.height);

    if (page.backgroundPattern && page.backgroundPattern.type !== 'none') {
      const patSvg = buildPatternSvg(page.backgroundPattern);
      if (patSvg) {
        const patImg = await loadImage(`data:image/svg+xml,${encodeURIComponent(patSvg)}`);
        if (patImg) {
          const pattern = ctx.createPattern(patImg, 'repeat');
          if (pattern) {
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, page.width, page.height);
          }
        }
      }
    }
  }

  const allItems = [...masterElements, ...page.elements]
    .filter((el) => el.visible !== false)
    .sort((a, b) => a.zIndex - b.zIndex);

  for (const el of allItems) {
    if (el.type === 'connector') continue;
    ctx.save();
    ctx.globalAlpha = el.opacity !== undefined ? el.opacity : 1;
    if (el.blendMode && el.blendMode !== 'normal') {
      ctx.globalCompositeOperation = el.blendMode;
    }
    ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
    if (el.rotation) ctx.rotate((el.rotation * Math.PI) / 180);
    // An image turns its own picture inside its frame (drawImageElement), so the frame, shadow and caption strip stay
    // put. Turning the whole element here as well would turn the picture twice, which is not at all.
    if (flipsWholeElement(el) && (el.flipH || el.flipV)) ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);
    ctx.translate(-el.width / 2, -el.height / 2);

    // Text, tables, QR codes etc. have no clip of their own — honour the frame
    // here so "clip to shape" means the same thing for every element type.
    if (el.type !== 'image' && el.type !== 'shape') {
      const localClip = elementClipPath(el);
      if (localClip) ctx.clip(new Path2D(localClip));
    }

    if (el.type === 'shape') await drawShapeElement(ctx, el);
    else if (el.type === 'text') drawTextElement(ctx, el);
    else if (el.type === 'image') await drawImageElement(ctx, el);
    else if (el.type === 'table') drawTableElement(ctx, el);
    else if (el.type === 'accent') drawAccentElement(ctx, el);
    else if (el.type === 'line') drawLineElement(ctx, el);
    else if (el.type === 'qr') await drawQRElement(ctx, el);

    ctx.restore();
  }

  // Draw Connectors on top
  for (const el of allItems) {
    if (el.type === 'connector') {
      drawConnector(ctx, el, allItems);
    }
  }

  ctx.restore();
  return canvas;
}
