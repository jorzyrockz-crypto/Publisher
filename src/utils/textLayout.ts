import { resolveWordArtCurve, wordArtItalic, wordArtStyleArc, wordArtWeight } from './wordArt';
import type { TextElement } from '../types/publisher';

/**
 * One layout engine for both the DOM renderer and the canvas exporter.
 *
 * Before this existed the two disagreed: the DOM leaned on CSS (columns, justify,
 * tracking) while `canvasRenderer` used a plain greedy wrap, so exports silently
 * dropped tracking, indents, columns and drop caps. Everything now resolves to
 * absolute positions here and both renderers only paint what they are given.
 */

export type TextRunKind = 'word' | 'space' | 'marker' | 'leader';

export interface LaidOutRun {
  text: string;
  x: number;
  width: number;
  kind: TextRunKind;
  /** Per-run size: list markers and drop caps differ from body text. */
  fontSize: number;
  /** Vertical offset applied when painting (superscript / subscript). */
  baselineShift: number;
}

export interface LaidOutLine {
  runs: LaidOutRun[];
  /** Top of the line box, relative to the text box. */
  y: number;
  height: number;
  /** Top of the glyph em-box, used identically by both renderers. */
  textTop: number;
  isLast: boolean;
}

export interface CurveChar {
  text: string;
  /** Centre of the glyph box. */
  x: number;
  y: number;
  /** Clockwise rotation in degrees. */
  angle: number;
  fontSize: number;
  width: number;
}

export interface LaidOutDropCap {
  char: string;
  x: number;
  y: number;
  size: number;
  width: number;
  lines: number;
}

export interface TextLayoutResult {
  fontSize: number;
  lines: LaidOutLine[];
  contentHeight: number;
  padding: number;
  textLeft: number;
  columnWidth: number;
  columnCount: number;
  columnGap: number;
  dropCap?: LaidOutDropCap;
  /** Present when the element is curved: glyphs placed on a circular arc. */
  curve?: { chars: CurveChar[]; contentHeight: number };
  /** True when the layout is taller than the frame (after any auto-fit). */
  overflows: boolean;
}

let measureCtx: CanvasRenderingContext2D | null = null;
const widthCache = new Map<string, number>();

/**
 * Drop every cached glyph width.
 *
 * `widthCache` is keyed by the font string alone, so a width measured while a webfont was still
 * loading is stored under that face's name and then served for ever — `useFontsReady` re-runs the
 * layout when the face arrives, but the stale fallback width came back out of the cache and a title
 * that fits its box in the real face stayed wrapped in the fallback's wider measure. Clear it when
 * the document's fonts settle, before the layout is asked to measure again.
 */
export function clearTextMeasureCache() {
  widthCache.clear();
}

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCtx) return measureCtx;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 8;
  measureCtx = canvas.getContext('2d');
  return measureCtx;
}

/** Glyph width in px, cached per font + string. */
export function measureTextWidth(text: string, font: string): number {
  if (!text) return 0;
  const key = `${font}\u0000${text}`;
  const cached = widthCache.get(key);
  if (cached !== undefined) return cached;

  const ctx = getMeasureCtx();
  let width: number;
  if (ctx) {
    ctx.font = font;
    width = ctx.measureText(text).width;
  } else {
    // Headless fallback (tests / SSR): average advance width.
    const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] || 16);
    width = text.length * size * 0.52;
  }
  if (widthCache.size > 4000) widthCache.clear();
  widthCache.set(key, width);
  return width;
}

/**
 * Ascent and descent of a CSS font string, in px.
 *
 * A stroked WordArt silhouette drawn as SVG `<text>` anchors on its *baseline*, while the DOM
 * lists its runs as flex boxes with the em box centred — so the two only line up if the painter
 * knows where the browser put the baseline. `fontBoundingBoxAscent` / `-Descent` are the font's own
 * metrics, the ones CSS line layout is built from, so the answer is the browser's own.
 */
export function fontVerticalMetrics(font: string): { ascent: number; descent: number } {
  const ctx = getMeasureCtx();
  if (ctx) {
    ctx.font = font;
    const metrics = ctx.measureText('Hxg');
    const ascent = metrics.fontBoundingBoxAscent;
    const descent = metrics.fontBoundingBoxDescent;
    if (Number.isFinite(ascent) && ascent > 0 && Number.isFinite(descent)) return { ascent, descent };
  }
  // Headless / very old engines: the usual 0.8 / 0.2 split is within a pixel of most faces.
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] || 16);
  return { ascent: size * 0.8, descent: size * 0.2 };
}

/**
 * Baseline of one glyph box, in px from the top of that box.
 *
 * Both painters set `line-height: 1` and centre the em box in a box of `lineHeight`: the
 * half-leading is `(lineHeight - size) / 2`, and within the line box the baseline sits at
 * `(size + ascent - descent) / 2`. Pass `lineHeight === size` for a bare glyph span (curved text,
 * where the box is centred on the glyph) — and for any anchor at `line.textTop`, which is the
 * *em-box* top and has therefore already applied the half-leading once. Passing the line's height
 * to those anchors adds it a second time and lands the run `(lineHeight - size) / 2` too low,
 * which is how the backdrop ended up with a band of empty plate above the letters.
 */
export function runBaseline(font: string, size: number, lineHeight = size): number {
  const { ascent, descent } = fontVerticalMetrics(font);
  return (lineHeight - size) / 2 + (size + ascent - descent) / 2;
}

/**
 * A family name a canvas will accept, quoted if it needs to be.
 *
 * `ctx.font = '700 52px Baloo 2'` is *silently ignored* — the value does not parse, the context keeps
 * whatever font it held (10px sans-serif), and every width measured from it is a fifth of the truth.
 * That is not a stray pixel: `layoutText` centres, wraps and auto-fits on those widths, so a Baloo
 * name measured at 10px fits a 752px frame with room to spare and then paints 658px wide from the
 * left edge — which is exactly the "name is shifted right and clipped" bug in the gallery. Quoted,
 * the same assignment parses and the measurement is the measurement.
 *
 * A stack (`"Arial", sans-serif`) is passed through: it is already a valid font shorthand family
 * list, and quoting it again would name a family that does not exist.
 */
export function cssFontFamily(family?: string): string {
  const trimmed = (family || '').trim();
  if (!trimmed) return 'sans-serif';
  if (/[",]/.test(trimmed)) return trimmed;
  // Single letters-only identifier: already a valid family token, but quoting costs nothing and
  // makes the rule one rule instead of two.
  return `"${trimmed}"`;
}

export function buildFontString(
  el: Pick<TextElement, 'fontFamily' | 'fontWeight' | 'fontStyle'> & {
    isWordArt?: boolean;
    wordArtStyle?: TextElement['wordArtStyle'];
  },
  size: number
): string {
  // Some WordArt styles are only right in italic (synthwave, liquid metal),
  // so the measured font and the painted font have to agree on it too.
  const style = el.fontStyle === 'italic' || (el.isWordArt && wordArtItalic(el.wordArtStyle)) ? 'italic ' : '';
  // A WordArt style forces a heavier weight, so measurement has to use it too
  // or the wrap and the glyphs disagree.
  const weight =
    (el.isWordArt ? wordArtWeight(el.wordArtStyle) : undefined) ??
    (el.fontWeight === 'bold' ? '700' : el.fontWeight || '400');
  return `${style}${weight} ${Math.max(1, size)}px ${cssFontFamily(el.fontFamily)}`;
}

/** Width of a run including tracking (letter spacing) and word spacing. */
export function measureRun(
  text: string,
  font: string,
  letterSpacing = 0,
  wordSpacing = 0
): number {
  if (!text) return 0;
  const spaces = (text.match(/ /g) || []).length;
  return measureTextWidth(text, font) + letterSpacing * text.length + wordSpacing * spaces;
}

export function applyTextTransform(
  text: string,
  el: Pick<TextElement, 'textTransform'>
): string {
  if (el.textTransform === 'uppercase') return text.toUpperCase();
  if (el.textTransform === 'lowercase') return text.toLowerCase();
  if (el.textTransform === 'capitalize') return text.replace(/\b\w/g, (c) => c.toUpperCase());
  return text;
}

const BULLETS = ['•', '◦', '▪'];

function listMarkerFor(
  style: TextElement['listStyle'],
  index: number,
  level: number
): string | null {
  if (!style || style === 'none') return null;
  if (style === 'number') return `${index}.`;
  return BULLETS[Math.min(level, BULLETS.length - 1)];
}

/**
 * Conservative hyphenation: only long words, splitting after a vowel cluster, so
 * we never produce the gibberish of naive width-splitting.
 */

/**
 * Hard-break a word that is wider than its column, the way CSS `break-word`
 * does. Without this the canvas painter (and so PNG/PDF export) clipped the
 * tail of long words while the DOM broke them, so the two never matched.
 */
function breakLongWord(
  word: string,
  maxWidth: number,
  font: string,
  letterSpacing: number
): string[] {
  const chunks: string[] = [];
  let rest = word;
  let guard = 0;
  while (rest.length > 1 && guard++ < 64) {
    let cut = 1;
    let lastFit = 0;
    for (; cut <= rest.length; cut += 1) {
      if (measureRun(rest.slice(0, cut), font, letterSpacing) > maxWidth) break;
      lastFit = cut;
    }
    if (lastFit === 0) lastFit = 1;
    if (lastFit >= rest.length) break;
    chunks.push(rest.slice(0, lastFit));
    rest = rest.slice(lastFit);
  }
  if (rest) chunks.push(rest);
  return chunks;
}

function hyphenateWord(
  word: string,
  maxWidth: number,
  font: string,
  letterSpacing: number
): string | null {
  const clean = word.replace(/[^A-Za-z]/g, '');
  if (clean.length < 7) return null;
  for (let cut = Math.floor(clean.length / 2) + 2; cut >= 4; cut -= 1) {
    const head = `${clean.slice(0, cut)}-`;
    if (measureRun(head, font, letterSpacing) <= maxWidth) return head;
  }
  return null;
}

interface RawLine {
  text: string;
  /** Tab-separated paragraph: left label, optional leader, right value. */
  tab?: { left: string; right: string };
  isParagraphStart: boolean;
  paragraphIndex: number;
  level: number;
}

/** A glyph box, in element-local pixels. */
export interface GlyphBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The box a line's glyphs actually occupy. CSS clips a WordArt gradient to the
 * inline box of the text, so both renderers have to measure the same rectangle
 * or a horizon stop lands at a different height in the editor than in the PNG.
 */
/**
 * The glyph box of curved text, fitted to the letters.
 *
 * A curve has no lines, so `lineGlyphBoxes` returns nothing and the caller used to fall back to
 * the whole element box. For a gradient that is merely loose; for a painted highlight it is wrong —
 * the swipe then fills the frame instead of hugging the word, and reads as a coloured panel.
 */
export function curveGlyphBox(curve: { chars: CurveChar[] }, top = 0): GlyphBox | undefined {
  const chars = curve.chars.filter((char) => char.text.trim());
  if (!chars.length) return undefined;
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const char of chars) {
    x0 = Math.min(x0, char.x - char.width / 2);
    x1 = Math.max(x1, char.x + char.width / 2);
    y0 = Math.min(y0, char.y - char.fontSize / 2);
    y1 = Math.max(y1, char.y + char.fontSize / 2);
  }
  return { x: x0, y: y0 + top, width: x1 - x0, height: y1 - y0 };
}

export function lineGlyphBoxes(layout: TextLayoutResult, top: number): GlyphBox[] {
  return layout.lines.map((line) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    for (const run of line.runs) {
      if (!run.text.trim()) continue;
      x0 = Math.min(x0, run.x);
      x1 = Math.max(x1, run.x + run.width);
    }
    if (!Number.isFinite(x0)) {
      x0 = layout.textLeft;
      x1 = layout.textLeft + layout.columnWidth;
    }
    const size = line.runs.reduce((max, run) => Math.max(max, run.fontSize), layout.fontSize);
    return {
      x: x0,
      y: top + line.textTop,
      width: Math.max(1, x1 - x0),
      height: Math.max(1, size),
    };
  });
}

export interface TextLayoutOptions {
  /** Override the element's size (auto-fit walks this down). */
  fontSize?: number;
  /** Skip the auto-fit recursion. */
  ignoreAutoFit?: boolean;
  /**
   * Lay the text out flat, whatever its curve says. `resolveTextCurve` uses this to ask the flow
   * layout how many lines the text wants; nothing else should need it.
   */
  ignoreCurve?: boolean;
}

function buildRawLines(
  el: TextElement,
  font: string,
  baseSize: number,
  textWidth: number,
  capWidth: number,
  capLines: number,
  letterSpacing: number,
  wordSpacing: number
): RawLine[] {
  const raw = applyTextTransform(el.text || '', el);
  const paragraphs = raw.split('\n');
  const out: RawLine[] = [];

  const availableWidth = (absoluteLine: number, firstLineOfParagraph: boolean) => {
    let width = textWidth;
    if (firstLineOfParagraph) width -= el.textIndent || 0;
    if (capLines > 0 && absoluteLine < capLines) width -= capWidth;
    return Math.max(20, width);
  };

  paragraphs.forEach((paragraph, paragraphIndex) => {
    const level = paragraph.match(/^\s*/)?.[0].length ? 1 : 0;
    const body = paragraph.replace(/^\s+/, '');
    const isParagraphStart = true;

    if (body.includes('\t')) {
      const [left, right = ''] = body.split('\t');
      out.push({
        text: body,
        tab: { left: left.trimEnd(), right: right.trimStart() },
        isParagraphStart,
        paragraphIndex,
        level,
      });
      return;
    }

    if (body.trim() === '') {
      out.push({ text: '', isParagraphStart, paragraphIndex, level });
      return;
    }

    const words = body.split(/\s+/).filter(Boolean);
    let current: string[] = [];
    let currentWidth = 0;
    let first = true;

    for (const word of words) {
      const wordWidth = measureRun(word, font, letterSpacing, wordSpacing);
      const spaceWidth =
        current.length > 0 ? measureRun(' ', font, letterSpacing, wordSpacing) : 0;
      // `out.length` is the index of the line currently being built: it counts only
      // completed lines. Adding one while a line already has words removes the drop-cap
      // gutter too early and lets the second line paint under the cap and outside its box.
      const limit = availableWidth(out.length, first);
      const nextWidth = currentWidth + spaceWidth + wordWidth;
      void baseSize;

      if (nextWidth > limit && current.length > 0) {
        out.push({
          text: current.join(' '),
          isParagraphStart: first ? isParagraphStart : false,
          paragraphIndex,
          level,
        });
        first = false;
        current = [word];
        currentWidth = wordWidth;
        const tightLimit = availableWidth(out.length, false);
        if (wordWidth > tightLimit) {
          const head = el.hyphenate ? hyphenateWord(word, tightLimit, font, letterSpacing) : null;
          if (head) {
            out.push({ text: head, isParagraphStart: false, paragraphIndex, level });
            current = [];
            currentWidth = 0;
          } else {
            const chunks = breakLongWord(word, tightLimit, font, letterSpacing);
            if (chunks.length > 1) {
              for (const chunk of chunks.slice(0, -1)) {
                out.push({ text: chunk, isParagraphStart: false, paragraphIndex, level });
              }
              current = [chunks[chunks.length - 1]];
              currentWidth = measureRun(current[0], font, letterSpacing, wordSpacing);
            }
          }
        }
        continue;
      }

      if (nextWidth > limit && current.length === 0) {
        const head = el.hyphenate ? hyphenateWord(word, limit, font, letterSpacing) : null;
        if (head) {
          out.push({ text: head, isParagraphStart: first, paragraphIndex, level });
          first = false;
          current = [];
          currentWidth = 0;
          continue;
        }
        // A single word wider than the column breaks across lines, as
        // `word-break: break-word` does in the editor view.
        const chunks = breakLongWord(word, limit, font, letterSpacing);
        for (const chunk of chunks.slice(0, -1)) {
          out.push({ text: chunk, isParagraphStart: first, paragraphIndex, level });
          first = false;
        }
        current = [chunks[chunks.length - 1] ?? word];
        currentWidth = measureRun(current[0], font, letterSpacing, wordSpacing);
        continue;
      }

      current.push(word);
      currentWidth = nextWidth;
    }

    if (current.length > 0) {
      out.push({
        text: current.join(' '),
        isParagraphStart: first ? isParagraphStart : false,
        paragraphIndex,
        level,
      });
    }
  });

  return out;
}

/**
 * The curve a curved layout is drawn with: the element's own `textCurve`, else the WordArt style's
 * `arc` — but only while the type is a single line.
 *
 * An arc is a one-line gesture. When a headline wraps, or carries a `\n`, the style's arc used to
 * haul every word onto one circle and flatten the block into a single overflowing row — the words
 * that were supposed to be on line three sat out on the ends of the arch instead. A wrapped block
 * keeps its wrapping; the style's arc waits until the text is short enough to sit on one line.
 *
 * An explicit curve is a decision the user made with the slider, so it is honoured either way —
 * `buildCurveLayout` gives every line its own concentric arc, which is why that is safe.
 */
export function resolveTextCurve(el: TextElement): number {
  const explicit = el.textCurve ?? 0;
  if (explicit !== 0 || !el.isWordArt) return explicit;
  const styleArc = wordArtStyleArc(el.wordArtStyle);
  if (styleArc === 0) return 0;
  // A hard line break is a second line, whether or not the wrapping would have made one.
  if (/[\r\n]/.test(el.text || '')) return 0;
  // Would the flat layout wrap it? Ask at the base size: auto-fit only ever shrinks, so this is the
  // widest the type will ever be and the most lines it will ever take.
  const flow = layoutText(el, { ignoreCurve: true, ignoreAutoFit: true });
  return flow.lines.length <= 1 ? styleArc : 0;
}

/**
 * The curve the layout actually builds: a shape named in the box's own WordArt config, or the legacy
 * bend (`textCurve`, else the preset's arc while the type is one line).
 *
 * Two sources, one answer — the renderers never ask "is it curved?" twice and in two ways. A wave is not
 * a bend: it is a placement along a sine, so it is a plan of its own rather than a sign on a circle.
 */
export function resolveCurvePlan(el: TextElement): {
  bend: number;
  wave: boolean;
  amount: number;
  rise?: boolean;
  cycles?: number;
} {
  if (el.isWordArt) {
    const stated = resolveWordArtCurve(el);
    if (stated)
      return {
        bend: stated.bend,
        wave: stated.wave,
        amount: stated.amount,
        rise: stated.rise,
        cycles: stated.cycles,
      };
  }
  return { bend: resolveTextCurve(el), wave: false, amount: 0 };
}

/**
 * Lays a text element into absolute lines and runs, in document pixels.
 */
export function layoutText(el: TextElement, options: TextLayoutOptions = {}): TextLayoutResult {
  const padding = el.padding || 0;
  // The part of `padding` that is room for the paint (`fitTextBoxToEffects`), not part of how the type is set.
  // Read from `effectRoom`, not `effectInset`: a box saved before the field existed has an inset that was never
  // room, and its arc was shaped from the whole padding.
  const effectRoom = Math.min(padding, Math.max(0, el.effectRoom ?? 0));
  const padLeft = Math.max(0, el.paddingLeft ?? padding);
  const padRight = Math.max(0, el.paddingRight ?? padding);
  const padTop = Math.max(0, el.paddingTop ?? padding);
  const padBottom = Math.max(0, el.paddingBottom ?? padding);
  const columnCount = Math.max(1, Math.min(3, el.columns || 1));
  const columnGap = el.columnGap ?? 16;
  const boxW = Math.max(1, el.width - padLeft - padRight);
  const boxH = Math.max(1, el.height - padTop - padBottom);
  const columnWidth = Math.max(20, (boxW - columnGap * (columnCount - 1)) / columnCount);

  const scriptScale = el.script && el.script !== 'normal' ? 0.68 : 1;
  const letterSpacing = el.letterSpacing || 0;
  const wordSpacing = el.wordSpacing || 0;
  const lineHeightFactor = el.lineHeight || 1.4;
  const baseSize = Math.max(1, (options.fontSize ?? el.fontSize) * scriptScale);
  const font = buildFontString(el, baseSize);
  const lineHeight = baseSize * lineHeightFactor;
  const scriptShift =
    el.script === 'super' ? -baseSize * 0.35 : el.script === 'sub' ? baseSize * 0.2 : 0;
  // Positive baselineShift raises glyphs (smaller y); negative lowers them.
  const baselineShift = scriptShift - (el.baselineShift || 0);

  const listStyle = el.listStyle || 'none';
  const hanging = el.hangingIndent ?? (listStyle !== 'none' ? 22 : 0);
  const listIndent = el.listIndent ?? 0;
  const textLeft = padLeft + listIndent + hanging;
  const textWidth = Math.max(20, columnWidth - listIndent - hanging);

  const rawText = applyTextTransform(el.text || '', el);
  const curvePlan = options.ignoreCurve
    ? { bend: 0, wave: false, amount: 0, rise: false, cycles: 1 as number | undefined }
    : resolveCurvePlan(el);
  const curveBend = curvePlan.bend;
  const curveWave = curvePlan.wave;
  const curveRise = Boolean(curvePlan.rise);

  // Curved text bypasses line layout: glyphs are placed on an arc instead. Line breaks and wrapping
  // survive — `buildCurveLayout` puts each line on its own arc.
  if (curveBend !== 0 || curveWave || curveRise) {
    const build = (size: number) =>
      curveRise
        ? buildRiseLayout(
            el,
            rawText,
            size,
            letterSpacing,
            wordSpacing,
            padding,
            boxW,
            curvePlan.amount,
            size * lineHeightFactor,
            effectRoom
          )
        : curveWave
        ? buildWaveLayout(
            el,
            rawText,
            size,
            letterSpacing,
            wordSpacing,
            padding,
            boxW,
            curvePlan.amount,
            size * lineHeightFactor,
            effectRoom,
            curvePlan.cycles ?? 1
          )
        : buildCurveLayout(
            el,
            rawText,
            size,
            scriptScale,
            baselineShift,
            letterSpacing,
            wordSpacing,
            padding,
            boxW,
            curveBend,
            size * lineHeightFactor,
            effectRoom
          );

    let size = baseSize;
    let curve = build(size);
    // Curved text shrinks to fit like any other block, so a ring never spills
    // out of its frame after a resize.
    if (el.autoFit === 'shrink' && !options.ignoreAutoFit) {
      let guard = 0;
      while (curve.contentHeight > boxH + 0.5 && size > 6 && guard++ < 24) {
        size = Math.max(6, size - Math.max(0.5, size * 0.06));
        curve = build(size);
      }
    }

    return {
      fontSize: size,
      lines: [],
      contentHeight: curve.contentHeight,
      padding,
      textLeft: padding,
      columnWidth: boxW,
      columnCount: 1,
      columnGap: 0,
      curve,
      overflows: curve.contentHeight > boxH + 0.5,
    };
  }

  const firstPara = rawText.split('\n')[0] || '';
  const firstChar = firstPara.trim()[0] || '';
  const hasDropCap = Boolean(el.dropCap && firstChar);
  const capSize = baseSize * 2.8;
  const capFont = buildFontString(el, capSize);
  const capWidth = hasDropCap ? measureTextWidth(firstChar, capFont) + baseSize * 0.35 : 0;
  const capLines = hasDropCap ? Math.max(1, Math.round(capSize / lineHeight)) : 0;

  const rawLines = buildRawLines(
    el,
    font,
    baseSize,
    textWidth,
    hasDropCap ? capWidth : 0,
    hasDropCap ? capLines : 0,
    letterSpacing,
    wordSpacing
  );

  // Balance columns by line count, the way CSS multi-column does for text.
  const perColumn = columnCount > 1 ? Math.ceil(rawLines.length / columnCount) : rawLines.length;
  const laidOut: LaidOutLine[] = [];
  let maxBottom = 0;

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    const chunkIndex = columnCount > 1 ? Math.floor(i / Math.max(1, perColumn)) : 0;
    const columnX = padLeft + chunkIndex * (columnWidth + columnGap);
    const lineInChunk = columnCount > 1 ? i % Math.max(1, perColumn) : i;
    const y = lineInChunk * lineHeight;

    let startX = columnX + listIndent + hanging;
    if (line.isParagraphStart) startX += el.textIndent || 0;
    if (hasDropCap && i < capLines) startX += capWidth;

    const runs: LaidOutRun[] = [];

    if (line.tab) {
      const leftWidth = measureRun(line.tab.left, font, letterSpacing, wordSpacing);
      const rightWidth = measureRun(line.tab.right, font, letterSpacing, wordSpacing);
      const stops =
        el.tabStops && el.tabStops.length > 0 ? [...el.tabStops].sort((a, b) => a - b) : [];
      const relativeLeft = startX - columnX;
      const stop =
        stops.find((s) => s > relativeLeft + leftWidth + rightWidth + 8) ??
        columnWidth - (listIndent + hanging);
      const leaderStart = startX + leftWidth + 2;
      const leaderEnd = columnX + stop - rightWidth - 4;

      runs.push({
        text: line.tab.left,
        x: startX,
        width: leftWidth,
        kind: 'word',
        fontSize: baseSize,
        baselineShift,
      });

      if (el.tabLeader && el.tabLeader !== 'none' && leaderEnd > leaderStart) {
        runs.push({
          text: el.tabLeader === 'line' ? '─' : el.tabLeader === 'dash' ? '-' : '.',
          x: leaderStart,
          width: leaderEnd - leaderStart,
          kind: 'leader',
          fontSize: baseSize,
          baselineShift,
        });
      }

      runs.push({
        text: line.tab.right,
        x: Math.max(leaderEnd, startX + leftWidth) + 4,
        width: rightWidth,
        kind: 'word',
        fontSize: baseSize,
        baselineShift,
      });
    } else {
      if (line.isParagraphStart && listStyle !== 'none') {
        const marker = listMarkerFor(listStyle, line.paragraphIndex + 1, line.level);
        if (marker) {
          const markerWidth = measureRun(marker, font, letterSpacing, wordSpacing);
          runs.push({
            text: marker,
            x: columnX + listIndent + hanging - markerWidth - 8,
            width: markerWidth,
            kind: 'marker',
            fontSize: baseSize,
            baselineShift,
          });
        }
      }

      const width = measureRun(line.text, font, letterSpacing, wordSpacing);
      const words = line.text ? line.text.split(' ') : [];
      const lineIsLastInParagraph =
        i === rawLines.length - 1 || Boolean(rawLines[i + 1]?.isParagraphStart);
      const lineIsLastInColumn =
        lineIsLastInParagraph ||
        (columnCount > 1
          ? lineInChunk === Math.min(perColumn, rawLines.length - chunkIndex * perColumn) - 1
          : i === rawLines.length - 1);
      const justify =
        el.textAlign === 'justify' &&
        !lineIsLastInColumn &&
        words.length > 1 &&
        columnX + columnWidth - startX > width;

      if (justify) {
        const spaceWidth = measureRun(' ', font, letterSpacing, wordSpacing);
        const extra = (columnX + columnWidth - startX - width) / (words.length - 1);
        let cursor = startX;
        words.forEach((word, wi) => {
          const wordWidth = measureRun(word, font, letterSpacing, wordSpacing);
          runs.push({
            text: word,
            x: cursor,
            width: wordWidth,
            kind: 'word',
            fontSize: baseSize,
            baselineShift,
          });
          cursor += wordWidth;
          if (wi < words.length - 1) {
            const sw = spaceWidth + extra;
            runs.push({
              text: ' ',
              x: cursor,
              width: sw,
              kind: 'space',
              fontSize: baseSize,
              baselineShift,
            });
            cursor += sw;
          }
        });
      } else if (line.text) {
        runs.push({
          text: line.text,
          x: startX,
          width,
          kind: 'word',
          fontSize: baseSize,
          baselineShift,
        });
      }
    }

    // Alignment lives in the run geometry, not only in CSS: the canvas / PNG
    // / PDF exporters draw runs at their x, so a centred or right-aligned
    // block used to export flush left. Drop caps set their own indents so they
    // stay where they are; list items shift together with their marker.
    if ((el.textAlign === 'center' || el.textAlign === 'right') && !hasDropCap) {
      const targetRuns = listStyle === 'none' ? runs.filter((run) => run.kind !== 'marker') : runs;
      if (targetRuns.length) {
        const left = Math.min(...targetRuns.map((run) => run.x));
        const right = Math.max(...targetRuns.map((run) => run.x + run.width));
        const columnRight = columnX + columnWidth;
        const delta =
          el.textAlign === 'center'
            ? (columnX + columnRight) / 2 - (left + right) / 2
            : columnRight - right;
        if (delta !== 0) for (const run of runs) run.x += delta;
      }
    }

    laidOut.push({
      runs,
      y,
      height: lineHeight,
      textTop: y + (lineHeight - baseSize) / 2,
      isLast: i === rawLines.length - 1,
    });
    maxBottom = Math.max(maxBottom, y + lineHeight);
  }

  const contentHeight = maxBottom;
  const overflows = contentHeight > boxH + 0.5;

  // Auto-fit: shrink the type until the block fits its frame.
  if (el.autoFit === 'shrink' && overflows && !options.ignoreAutoFit) {
    let size = el.fontSize;
    while (size > 6) {
      size = Math.max(6, size - Math.max(0.5, size * 0.04));
      const next = layoutText(el, { fontSize: size, ignoreAutoFit: true });
      if (!next.overflows || size === 6) return next;
    }
  }

  const dropCap: LaidOutDropCap | undefined = hasDropCap
    ? {
        char: firstChar,
        x: padding + listIndent + hanging + (el.textIndent || 0),
        y: 0,
        size: capSize,
        width: capWidth,
        lines: capLines,
      }
    : undefined;

  return {
    fontSize: baseSize,
    lines: laidOut,
    contentHeight,
    padding,
    textLeft,
    columnWidth,
    columnCount,
    columnGap,
    dropCap,
    overflows,
  };
}

/**
 * Greedy wrap for arched type: an explicit `\n` is a line, and a line wider than the frame breaks
 * at a space. Measured with the same `measureRun` the flow layout uses, so an arched headline wraps
 * where the flat one would.
 */
function wrapCurveLines(
  text: string,
  font: string,
  letterSpacing: number,
  wordSpacing: number,
  maxWidth: number
): string[] {
  const width = (value: string) => measureRun(value, font, letterSpacing, wordSpacing);
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      // A deliberate blank line still costs a row: the arc keeps its rhythm.
      lines.push('');
      continue;
    }
    let current = words[0];
    for (const word of words.slice(1)) {
      const candidate = `${current} ${word}`;
      if (width(candidate) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }
  // A trailing newline is not a line of type: don't leave a blank row's worth of arch behind.
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/**
 * Places each glyph on a circular arc. `bend` is a percentage of a full turn:
 * 100 wraps the text into a complete ring, 35 gives a gentle arch, negative
 * values bow it downwards like a bowl.
 *
 * Every line gets its own arc, one line-height below the one above it and with the same curvature,
 * and each line covers the share of the sweep its own width earns. Multi-line type therefore reads
 * as nested arcs — the words stay where the line breaks put them, and the gap between the lines is
 * the same all the way along the arch — instead of the whole block being squashed onto a single
 * circle, which is how a two-line headline used to end up as one long overflowing row.
 */
function buildCurveLayout(
  el: TextElement,
  text: string,
  baseSize: number,
  scriptScale: number,
  baselineShift: number,
  letterSpacing: number,
  wordSpacing: number,
  padding: number,
  boxW: number,
  bend: number,
  lineHeight: number,
  effectRoom = 0
): { chars: CurveChar[]; contentHeight: number } {
  const font = buildFontString(el, baseSize);
  const chars: CurveChar[] = [];
  // `padding` is where the arc starts in the box, and that includes the room an effect asked for. How the arc is
  // shaped — how wide a line may be, how big the circle can get — depends on the padding the type was set with, not on
  // that room, or choosing a glow would pinch the arc by the width of the glow.
  const typePadding = padding - effectRoom;
  const pct = Math.max(-100, Math.min(100, Math.abs(bend))) / 100;
  const sweep = Math.PI * 2 * pct; // total angle the widest line covers
  const upward = bend > 0;

  const lineTexts = wrapCurveLines(
    text.trim(),
    font,
    letterSpacing,
    wordSpacing,
    Math.max(baseSize * 2, boxW - typePadding * 2)
  );
  const rows = lineTexts.map((line) => Array.from(line));
  if (rows.every((row) => row.length === 0)) return { chars, contentHeight: baseSize };

  const widths = rows.map((row) => row.map((ch) => measureRun(ch, font, letterSpacing, wordSpacing)));
  const lineWidths = widths.map((row) => Math.max(1, row.reduce((a, b) => a + b, 0)));
  const widest = Math.max(...lineWidths);

  // A full ring only reads if the circle is big enough for the glyphs; when the
  // text is short the radius grows and the letters spread out along the arc
  // (exactly what Canva does) instead of piling up on a tight bend.
  const minRadius = baseSize * 1.55;
  let radius = Math.max(minRadius, widest / Math.max(0.001, sweep));
  const usableHalf = Math.max(minRadius, boxW / 2 - typePadding - baseSize * 0.5);
  if (pct > 0.85) radius = Math.min(radius, Math.max(minRadius, usableHalf));

  const cx = padding + boxW / 2;
  const drop = radius * (1 - Math.cos(sweep / 2));
  const arcTop = padding + baseSize * 0.6;
  // Every row is the same arc, pushed down by one line-height: the curvature matches, so the gap
  // between two lines stays even along the whole arch instead of closing up at the ends, and a row
  // can never end up with a radius small enough to turn inside out.
  const rowGap = Math.max(1, lineHeight);

  rows.forEach((row, lineIndex) => {
    const rowTop = lineIndex * rowGap;
    const lineWidth = lineWidths[lineIndex];
    // Each line covers the share of the sweep its width earns, so the widest line takes the whole
    // arc and a short one sits centred on less of it. A single line therefore behaves exactly as
    // it did before there could be more than one.
    const lineSweep = sweep * (lineWidth / widest);
    let cursor = 0;
    row.forEach((ch, index) => {
      const width = widths[lineIndex][index];
      const fraction = (cursor + width / 2) / lineWidth;
      const theta = (fraction - 0.5) * lineSweep;
      const x = cx + radius * Math.sin(theta);
      const y = upward
        ? arcTop + rowTop + radius * (1 - Math.cos(theta))
        : arcTop + drop + rowTop - radius * (1 - Math.cos(theta));
      chars.push({
        text: ch,
        x,
        y,
        angle: (upward ? theta : -theta) * (180 / Math.PI),
        fontSize: baseSize,
        width,
      });
      cursor += width;
    });
  });

  void scriptScale;
  void baselineShift;
  void el;
  const contentHeight = drop + Math.max(0, rows.length - 1) * rowGap + baseSize * 1.35;
  return { chars, contentHeight };
}

/**
 * Places each glyph on a sine along the line — the one curve shape an arc cannot express.
 *
 * The arc bends the whole word round a circle; a wave ripples it, so a slogan keeps its left and right
 * ends where a flat word would have them and the letters ride up and down in between. `amount` is on the
 * Curve control's 0–100 scale and sets the amplitude as a fraction of the type size (100 → ±1.6em), so a
 * wave stays a wave at 12 px and at 140 px instead of turning into a hairline or a canyon.
 *
 * Each row is centred in the box and carries its own wave, exactly as the arc gives every row its own
 * arc — a two-line slogan ripples on both lines rather than stacking the second one on the first one's
 * crest. Glyph rotation comes from the tangent, so the letters lean with the wave.
 */
function buildWaveLayout(
  el: TextElement,
  text: string,
  baseSize: number,
  letterSpacing: number,
  wordSpacing: number,
  padding: number,
  boxW: number,
  amount: number,
  lineHeight: number,
  effectRoom = 0,
  cycles = 1
): { chars: CurveChar[]; contentHeight: number } {
  const font = buildFontString(el, baseSize);
  const chars: CurveChar[] = [];
  // As in the arc: the room an effect asked for moves where the wave starts, not how wide a row may be or where it centres.
  const typePadding = padding - effectRoom;
  const strength = Math.max(0, Math.min(100, amount)) / 100;
  if (strength === 0) return { chars, contentHeight: baseSize * 1.35 };

  const amplitude = baseSize * 1.6 * strength;
  const lineTexts = wrapCurveLines(
    text.trim(),
    font,
    letterSpacing,
    wordSpacing,
    Math.max(baseSize * 2, boxW - typePadding * 2)
  );
  const rows = lineTexts.map((line) => Array.from(line));
  if (rows.every((row) => row.length === 0)) return { chars, contentHeight: baseSize * 1.35 };

  const widths = rows.map((row) => row.map((ch) => measureRun(ch, font, letterSpacing, wordSpacing)));
  const lineWidths = widths.map((row) => Math.max(1, row.reduce((a, b) => a + b, 0)));
  const rowGap = Math.max(1, lineHeight);
  const centre = padding + baseSize * 0.6 + amplitude;

  rows.forEach((row, lineIndex) => {
    const lineWidth = lineWidths[lineIndex];
    const left = padding + Math.max(0, (boxW - typePadding * 2 - lineWidth) / 2);
    const rowTop = centre + lineIndex * rowGap;
    let cursor = 0;
    row.forEach((ch, index) => {
      const width = widths[lineIndex][index];
      const u = (cursor + width / 2) / lineWidth; // 0 … 1 along the row
      const phase = Math.PI * 2 * cycles * u;
      const y = rowTop + amplitude * Math.sin(phase);
      // dy/dx of the sine, in degrees: the tangent the glyph leans along.
      const slope = (amplitude * Math.PI * 2 * cycles * Math.cos(phase)) / lineWidth;
      chars.push({
        text: ch,
        x: left + cursor + width / 2,
        y,
        angle: (Math.atan(slope) * 180) / Math.PI,
        fontSize: baseSize,
        width,
      });
      cursor += width;
    });
  });

  return {
    chars,
    contentHeight: amplitude * 2 + Math.max(0, rows.length - 1) * rowGap + baseSize * 1.35,
  };
}

/**
 * A rising baseline: the row climbs from bottom-left to top-right in a straight line, glyphs leaning
 * with the slope. The same `amount` scale as the wave sets the rise as a fraction of the type size.
 */
function buildRiseLayout(
  el: TextElement,
  text: string,
  baseSize: number,
  letterSpacing: number,
  wordSpacing: number,
  padding: number,
  boxW: number,
  amount: number,
  lineHeight: number,
  effectRoom = 0
): { chars: CurveChar[]; contentHeight: number } {
  const font = buildFontString(el, baseSize);
  const chars: CurveChar[] = [];
  const typePadding = padding - effectRoom;
  const strength = Math.max(0, Math.min(100, amount)) / 100;
  if (strength === 0) return { chars, contentHeight: baseSize * 1.35 };
  const rise = baseSize * 1.6 * strength;
  const lineTexts = wrapCurveLines(
    text.trim(),
    font,
    letterSpacing,
    wordSpacing,
    Math.max(baseSize * 2, boxW - typePadding * 2)
  );
  const rows = lineTexts.map((line) => Array.from(line));
  if (rows.every((row) => row.length === 0)) return { chars, contentHeight: baseSize * 1.35 };
  const widths = rows.map((row) => row.map((ch) => measureRun(ch, font, letterSpacing, wordSpacing)));
  const lineWidths = widths.map((row) => Math.max(1, row.reduce((a, b) => a + b, 0)));
  const rowGap = Math.max(1, lineHeight);
  const baseY = padding + baseSize * 0.6 + rise;
  rows.forEach((row, lineIndex) => {
    const lineWidth = lineWidths[lineIndex];
    const left = padding + Math.max(0, (boxW - typePadding * 2 - lineWidth) / 2);
    const rowTop = baseY + lineIndex * rowGap;
    const slope = -2 * rise / Math.max(1, lineWidth);
    let cursor = 0;
    row.forEach((ch, index) => {
      const width = widths[lineIndex][index];
      const u = (cursor + width / 2) / lineWidth;
      chars.push({
        text: ch,
        x: left + cursor + width / 2,
        y: rowTop + rise * (1 - 2 * u),
        angle: (Math.atan(slope) * 180) / Math.PI,
        fontSize: baseSize,
        width,
      });
      cursor += width;
    });
  });
  return {
    chars,
    contentHeight: rise * 2 + Math.max(0, rows.length - 1) * rowGap + baseSize * 1.35,
  };
}

/**
 * Vertical offset that aligns the block inside its frame.
 *
 * `padding` moves a straight block in from the left and right (`textLeft`), but it never moved it down
 * from the top edge: vertically it only narrows the room the block aligns in. The room a text effect
 * asked for (`effectRoom`, see `fitTextBoxToEffects`) is part of that padding, and the fit grows the
 * box upward by it, so on its own the letters rode up with the top edge by the whole room while they
 * stayed put sideways. The room is added here, once, for both the canvas and the export, so the
 * letters stay exactly where they were and the paint has its room above them.
 *
 * A curve places its own glyphs from `padding` (`arcTop`, `centre`), so it already honours the room
 * and takes none here. A box with no `effectRoom` — every box without an effect, and every box saved
 * before the field existed — renders exactly as it always did.
 */
export function verticalOffset(layout: TextLayoutResult, el: TextElement): number {
  const hasPerSide =
    el.paddingTop !== undefined ||
    el.paddingRight !== undefined ||
    el.paddingBottom !== undefined ||
    el.paddingLeft !== undefined;
  const room = layout.curve ? 0 : Math.min(layout.padding, Math.max(0, el.effectRoom ?? 0));
  if (hasPerSide && !layout.curve) {
    const padTop = Math.max(0, el.paddingTop ?? room);
    const padBottom = Math.max(0, el.paddingBottom ?? layout.padding);
    const boxH = Math.max(1, el.height - padTop - padBottom);
    if (el.verticalAlign === 'middle') return padTop + Math.max(0, (boxH - layout.contentHeight) / 2);
    if (el.verticalAlign === 'bottom') return padTop + Math.max(0, boxH - layout.contentHeight);
    return padTop;
  }
  // For `middle` and `bottom`, center/anchor within the actual inset frame `[padding, height - padding]`
  // (or the full box when content exceeds `height - padding * 2`), so uniform padding never slams text to y=0.
  if (!layout.curve && (el.verticalAlign === 'middle' || el.verticalAlign === 'bottom')) {
    const pad = Math.max(0, layout.padding);
    const innerH = el.height - pad * 2;
    if (el.verticalAlign === 'middle') {
      return innerH >= layout.contentHeight
        ? pad + (innerH - layout.contentHeight) / 2
        : Math.max(0, (el.height - layout.contentHeight) / 2);
    }
    return innerH >= layout.contentHeight
      ? el.height - pad - layout.contentHeight
      : Math.max(0, el.height - layout.contentHeight);
  }
  const boxH = Math.max(1, el.height - layout.padding * 2);
  if (el.verticalAlign === 'middle') return room + Math.max(0, (boxH - layout.contentHeight) / 2);
  if (el.verticalAlign === 'bottom') return room + Math.max(0, boxH - layout.contentHeight);
  return room;
}

export function countWords(text: string): number {
  const trimmed = (text || '').trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}
