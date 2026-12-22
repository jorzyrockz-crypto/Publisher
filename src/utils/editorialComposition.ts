import type {
  Page,
  PublisherElement,
  ShapeElement,
  TextElement,
} from "../types/publisher";
import type { TemplateCategory } from "../constants/templates";
import { artworkFor, isTypeOnlyCategory } from "../constants/generatedArtwork";
import { contrastRatio } from "./documentPalette";
import { resolveWordArtBackdrop, wordArtSelfContained } from "./wordArt";

/**
 * Composed layouts — the part that makes a template look *designed* rather than tidied.
 *
 * Rules and snapping fix sloppiness. A page that was never composed still reads as a page that
 * was never composed, so these presets are the compositions a studio would reach for: a picture
 * panel, a type panel, an eyebrow, a headline that owns the space, an accent rule, a measured
 * body block and a footer sitting on the baseline.
 *
 * Two things they deliberately do *not* do:
 *  - change the template's voice. The headline keeps its family, weight, colour and alignment;
 *    only the geometry and the spacing are editorial.
 *  - lose any copy. Text that does not earn a slot is appended to the body block, so the finished
 *    document still says everything the original said.
 *
 * Each composition is a *candidate*: `templatePolish` scores it against the tidied original and
 * keeps whichever is better, so a preset can never make a template worse.
 */

type Rect = { x: number; y: number; width: number; height: number };

interface TypeCopy {
  eyebrow: string;
  title: string;
  body: string;
  footer: string;
  titleSource?: TextElement;
  eyebrowSource?: TextElement;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const isDark = (hex: string) => {
  const clean = (hex || "").replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (full.length !== 6) return false;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value)) return false;
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
};

const mix = (from: string, to: string, t: number) => {
  const read = (hex: string) => {
    const clean = hex.replace("#", "");
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => c + c)
            .join("")
        : clean;
    const value = Number.parseInt(full, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  };
  if (!HEX.test(from) || !HEX.test(to)) return from;
  const a = read(from);
  const b = read(to);
  const out = a.map((channel, i) => Math.round(channel + (b[i] - channel) * t));
  return `#${out.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
};

/** Walks `colour` toward the far end of the scale until it is readable on `background`. */
function ensureContrast(
  colour: string,
  background: string,
  target = 4.6,
): string {
  if (!HEX.test(colour) || !HEX.test(background)) return colour;
  const towards = isDark(background) ? "#ffffff" : "#111827";
  let working = colour;
  for (let step = 0; step < 30; step += 1) {
    if (contrastRatio(working, background) >= target) return working;
    working = mix(working, towards, 0.12);
  }
  // Still short after walking the whole way: the ink has to win. Readability is not negotiable.
  return towards;
}

/** Reads the copy out of an existing page so the composition uses the template's words. */
function readCopy(page: Page): TypeCopy | null {
  const texts = page.elements.filter(
    (el): el is TextElement =>
      el.type === "text" &&
      el.visible !== false &&
      Boolean(el.text && el.text.trim()),
  );
  if (texts.length < 2) return null;

  // Match the headline logic used by the enhancement pass: the largest text block
  // is not necessarily the title. Recipient names, quotations, captions, and body copy
  // can be larger in deliberately asymmetric layouts.
  const titleHint = /(?:^|[-_\s])(title|headline|heading|hero|banner|masthead|display)(?:$|[-_\s])/i;
  const excludedHint = /(?:recipient|awardee|student|learner|honoree|signature|caption|footer|date|address|phone|email|school-year|subtitle|description|body|paragraph|quote|label|tagline)/i;
  const cleanTitle = (el: TextElement) =>
    (el.text || "").replace(/\{\{[^}]+\}\}/g, "").replace(/\s+/g, " ").trim();
  const titleScore = (el: TextElement) => {
    const copy = cleanTitle(el);
    const identity = `${el.id} ${el.name ?? ""}`;
    const words = copy.split(/\s+/).filter(Boolean).length;
    const concise = copy.length >= 3 && copy.length <= 64 && words <= 10;
    const hinted = titleHint.test(identity);
    const excluded = excludedHint.test(identity);
    const sentence = /[.!?]$/.test(copy) && copy.length > 24;
    return Math.min(el.fontSize, 72) * 1.35 +
      (el.fontWeight === "bold" || Number(el.fontWeight) >= 700 ? 5 : 0) +
      (el.fontRole === "display" || el.fontRole === "script" ? 9 : 0) +
      Math.max(0, 1 - el.y / Math.max(1, ...page.elements.map((item) => item.y + item.height))) * 5 +
      (hinted ? 100 : 0) - (excluded ? 45 : 0) - (!concise ? 35 : 0) - (sentence ? 18 : 0);
  };
  const explicitlyNamed = texts
    .filter((el) => titleHint.test(`${el.id} ${el.name ?? ""}`) &&
      !excludedHint.test(`${el.id} ${el.name ?? ""}`))
    .sort((a, b) => titleScore(b) - titleScore(a));
  const candidates = texts.filter((el) => {
    const identity = `${el.id} ${el.name ?? ""}`;
    const copy = cleanTitle(el);
    return !excludedHint.test(identity) && copy.length >= 3 && copy.length <= 64 &&
      copy.split(/\s+/).filter(Boolean).length <= 10 &&
      !(/[.!?]$/.test(copy) && copy.length > 24);
  });
  const titleSource = explicitlyNamed[0] ??
    [...(candidates.length ? candidates : texts)].sort(
      (a, b) => titleScore(b) - titleScore(a) || a.y - b.y,
    )[0];
  const title = cleanTitle(titleSource);
  if (!title) return null;

  const contactPattern =
    /(@|www\.|\.com\b|\.club\b|\+\d|\d{3}[\s.-]?\d{3}|\bRSVP\b|\bRSVP\b)/i;
  const footerSource = texts.find(
    (el) => el.id !== titleSource.id && contactPattern.test(el.text),
  );

  const spare = texts.filter(
    (el) => el.id !== titleSource.id && el.id !== footerSource?.id,
  );
  // A kicker sits at the top of a page, so the topmost short line is the better guess than the
  // smallest one — footers and metadata lines are small too, and reading those as the kicker is
  // what made the first pass look scrambled.
  const eyebrowSource = [...spare]
    .filter((el) => el.text.trim().length <= 64)
    .sort((a, b) => a.y - b.y || a.fontSize - b.fontSize)[0];
  const bodySource = [...spare]
    .filter((el) => el.id !== eyebrowSource?.id)
    .sort((a, b) => b.text.length - a.text.length)[0];

  const clean = (value: string) => value.trim().replace(/\s+/g, " ");

  const used = new Set([
    titleSource.id,
    footerSource?.id,
    eyebrowSource?.id,
    bodySource?.id,
  ]);
  const leftovers = texts
    .filter((el) => !used.has(el.id))
    .map((el) => clean(el.text))
    .filter(Boolean);
  const eyebrow = clean(eyebrowSource?.text || "");
  const body = [clean(bodySource?.text || ""), ...leftovers]
    .filter(Boolean)
    .join("  ·  ");
  const footer = clean(footerSource?.text || "");

  // A composed layout must never silently delete a user's words to make the design fit.
  // If copy exceeds the measured slots, decline the composition and let the original
  // editable layout win instead of truncating names, dates, citations, or body text.
  if (
    title.length > 92 ||
    eyebrow.length > 52 ||
    body.length > 430 ||
    footer.length > 96
  ) return null;

  return {
    eyebrow,
    title,
    body,
    footer,
    titleSource,
    eyebrowSource,
  };
}

/** The most saturated light accent on the page — the colour a designer would pick for a rule. */
const accentOf = (page: Page, adaptTo: string): string => {
  const fills = page.elements
    .filter(
      (el): el is ShapeElement => el.type === "shape" && el.visible !== false,
    )
    .map((el) => el.fillColor)
    .filter((fill): fill is string => Boolean(fill) && HEX.test(fill));

  // Rank by saturation: the vivid brand colour is the one worth a rule, not the greys.
  const scored = fills
    .map((fill) => {
      const clean = fill.replace("#", "");
      const full =
        clean.length === 3
          ? clean
              .split("")
              .map((c) => c + c)
              .join("")
          : clean;
      const [r, g, b] = [0, 2, 4].map((i) =>
        Number.parseInt(full.slice(i, i + 2), 16),
      );
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      return { fill, saturation: (max - min) / 255, lightness: max / 255 };
    })
    .filter((entry) => entry.saturation > 0.16 && entry.lightness > 0.2)
    .sort((a, b) => b.saturation - a.saturation);

  const chosen = scored[0]?.fill || "#6e56cf";
  return ensureContrast(chosen, adaptTo, 2.8);
};

const hexToRgba = (hex: string, alpha: number) => {
  const clean = (hex || "#000000").replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (full.length !== 6) return `rgba(0,0,0,${alpha})`;
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r},${g},${b},${alpha})`;
};

const baseText = (
  id: string,
  rect: Rect,
  text: string,
  options: {
    fontSize: number;
    fontWeight: number | string;
    color: string;
    fontFamily?: string;
    align?: "left" | "center" | "right";
    letterSpacing?: number;
    lineHeight?: number;
    uppercase?: boolean;
    zIndex?: number;
    opacity?: number;
  },
): TextElement =>
  ({
    id,
    type: "text",
    name: "Text",
    ...rect,
    rotation: 0,
    zIndex: options.zIndex ?? 5,
    text,
    fontFamily: options.fontFamily || "Inter",
    fontSize: options.fontSize,
    fontWeight: options.fontWeight,
    fontStyle: "normal",
    textAlign: options.align ?? "left",
    verticalAlign: "top",
    columns: 1,
    columnGap: 16,
    lineHeight: options.lineHeight ?? 1.25,
    padding: 0,
    color: options.color,
    letterSpacing: options.letterSpacing ?? 0,
    opacity: options.opacity ?? 1,
    textTransform: options.uppercase ? "uppercase" : "none",
  }) as unknown as TextElement;

const bar = (id: string, rect: Rect, fill: string, zIndex = 4): ShapeElement =>
  ({
    id,
    type: "shape",
    name: "Rule",
    shapeType: "rectangle",
    ...rect,
    rotation: 0,
    zIndex,
    fillColor: fill,
    opacity: 1,
  }) as unknown as ShapeElement;

/** Which categories have a composition a studio would reach for. */
const COMPOSED: TemplateCategory[] = ["Poster", "Flyer", "Invitation"];

/**
 * The smallest body size a composed layout may ship.
 *
 * Long copy used to be squeezed down to 9 pt to make it fit above the footer. On a 320 × 600 flyer
 * that is a legible-size failure, not a layout: 10 pt is already the point at which a paragraph
 * stops being readable at arm's length, so shrinking past it trades readability for the privilege
 * of keeping a composition the page cannot hold. Below this floor the caller declines the
 * composition and the template keeps its own design.
 */
const MIN_BODY_FONT_SIZE = 10;

/** Anything with a table, a connector, a collage or an odd amount of copy keeps its own design. */
function isComposable(page: Page): boolean {
  if (
    page.elements.some((el) => el.type === "table" || el.type === "connector")
  )
    return false;
  if (
    page.elements.some(
      (el) =>
        el.type === "image" && (el as { collageMeta?: unknown }).collageMeta,
    )
  )
    return false;
  // Lettering that *is* the design must not be recomposed: a stack of two or more WordArt lines
  // is a lockup, and a sticker or brush style carries its own border or backdrop. A single display
  // title among ordinary copy is fair game — the composition keeps the words and the page.
  const wordArt = page.elements.filter(
    (el) => el.type === "text" && (el as { isWordArt?: boolean }).isWordArt,
  ) as TextElement[];
  if (wordArt.length >= 2) return false;
  if (
    wordArt.some(
      (el) =>
        wordArtSelfContained(el.wordArtStyle) ||
        // A plate the box has hidden no longer separates the words from whatever is behind them.
        Boolean(resolveWordArtBackdrop(el)),
    )
  )
    return false;
  const texts = page.elements.filter(
    (el) => el.type === "text" && el.visible !== false,
  );
  return texts.length >= 2 && texts.length <= 7;
}

/**
 * Shrinks the headline until it wraps into `maxLines` lines inside `width`.
 *
 * The advance width is deliberately pessimistic: type that overflows its box is the one thing a
 * composition cannot recover from, because the next block has already been placed below it.
 */
function fitHeadline(
  text: string,
  width: number,
  startSize: number,
  maxLines: number,
  minSize: number,
  weight: number | string | undefined,
  uppercase: boolean,
) {
  const heavy =
    Number(weight) >= 600 || String(weight).toLowerCase().includes("bold");
  const weightFactor = heavy ? 1.06 : 1;
  // Approximate glyph advances rather than treating every character as equally wide.
  // This is intentionally conservative and independent of browser/font measurement APIs.
  const glyphWidth = (character: string) => {
    if (/\s/.test(character)) return 0.28;
    if (/[ilI1|.,'!:;]/.test(character)) return 0.3;
    if (/[mwMW@%&]/.test(character)) return 0.88;
    if (/[A-Z0-9]/.test(character)) return uppercase ? 0.69 : 0.66;
    if (/[()\[\]{}]/.test(character)) return 0.38;
    if (/[—–-]/.test(character)) return 0.58;
    return 0.54;
  };
  const measure = (size: number) => {
    const maxAdvance = Math.max(1, width / (size * weightFactor));
    const words = text.trim().split(/\s+/).filter(Boolean);
    let lines = 1;
    let lineAdvance = 0;

    for (const word of words) {
      const wordAdvance = [...word].reduce((sum, character) => sum + glyphWidth(character), 0);
      const spaceAdvance = lineAdvance > 0 ? glyphWidth(" ") : 0;

      if (lineAdvance > 0 && lineAdvance + spaceAdvance + wordAdvance <= maxAdvance) {
        lineAdvance += spaceAdvance + wordAdvance;
        continue;
      }
      if (lineAdvance > 0) {
        lines += 1;
        lineAdvance = 0;
      }

      // Long unbroken words still wrap at character boundaries.
      if (wordAdvance > maxAdvance) {
        let chunkAdvance = 0;
        for (const character of word) {
          const advance = glyphWidth(character);
          if (chunkAdvance > 0 && chunkAdvance + advance > maxAdvance) {
            lines += 1;
            chunkAdvance = 0;
          }
          chunkAdvance += advance;
        }
        lineAdvance = chunkAdvance;
      } else {
        lineAdvance = wordAdvance;
      }
    }
    return lines;
  };

  let size = startSize;
  while (size > minSize && measure(size) > maxLines) {
    size = Math.max(minSize, size - Math.max(1, Math.round(startSize * 0.05)));
  }
  const lines = measure(size);
  return { size, lines, fits: lines <= maxLines, measure };
}

/**
 * Estimates wrapped body-copy lines using word boundaries and approximate glyph advances.
 * This is a conservative layout estimate, not browser font measurement.
 */
function measureBodyLines(text: string, width: number, fontSize: number): number {
  const glyphWidth = (character: string) => {
    if (/\s/.test(character)) return 0.29;
    if (/[ilI1|.,'!:;]/.test(character)) return 0.3;
    if (/[mwMW@%&]/.test(character)) return 0.88;
    if (/[A-Z0-9]/.test(character)) return 0.66;
    if (/[()\[\]{}]/.test(character)) return 0.38;
    if (/[—–-]/.test(character)) return 0.58;
    return 0.54;
  };
  const maxAdvance = Math.max(1, width / (fontSize * 1.06));
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  let lines = 1;
  let lineAdvance = 0;
  for (const word of words) {
    const characters = [...word];
    const wordAdvance = characters.reduce((sum, character) => sum + glyphWidth(character), 0);
    const withSpace = lineAdvance > 0 ? glyphWidth(" ") : 0;
    if (lineAdvance > 0 && lineAdvance + withSpace + wordAdvance <= maxAdvance) {
      lineAdvance += withSpace + wordAdvance;
      continue;
    }
    if (lineAdvance > 0) { lines += 1; lineAdvance = 0; }
    if (wordAdvance > maxAdvance) {
      for (const character of characters) {
        const advance = glyphWidth(character);
        if (lineAdvance > 0 && lineAdvance + advance > maxAdvance) { lines += 1; lineAdvance = 0; }
        lineAdvance += advance;
      }
    } else lineAdvance = wordAdvance;
  }
  return lines;
}

/**
 * Fits short supporting labels on one line. They are allowed to become smaller, but never
 * to wrap into a box whose height was designed for a single line.
 */
function fitAuxiliaryText(
  text: string,
  width: number,
  startSize: number,
  minSize = 8,
) {
  const advance = [...text].reduce((sum, character) => {
    if (/\s/.test(character)) return sum + 0.3;
    if (/[ilI1|.,'!:;]/.test(character)) return sum + 0.32;
    if (/[mwMW@%&]/.test(character)) return sum + 0.9;
    if (/[A-Z0-9]/.test(character)) return sum + 0.72;
    return sum + 0.56;
  }, 0);
  const fitsAt = (size: number) => advance * size * 1.08 <= width;
  let size = startSize;
  while (size > minSize && !fitsAt(size)) size -= 1;
  return { size, fits: fitsAt(size) };
}

/** Blocks must not touch: a composition that overlaps is worse than the layout it replaced. */
function hasBlockCollision(elements: PublisherElement[]): boolean {
  const blocks = elements.filter(
    (el) =>
      el.type === "text" || el.id.includes("rule") || el.id.includes("hair"),
  );
  for (let i = 0; i < blocks.length; i += 1) {
    for (let j = i + 1; j < blocks.length; j += 1) {
      const a = blocks[i];
      const b = blocks[j];
      const overlapX =
        Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const overlapY =
        Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (overlapX > 2 && overlapY > 2) return true;
    }
  }
  return false;
}

export function composeEditorial(
  page: Page,
  category: TemplateCategory,
  hint = "",
): Page | null {
  if (isTypeOnlyCategory(category) || !COMPOSED.includes(category)) return null;
  if (!isComposable(page)) return null;

  const copy = readCopy(page);
  if (!copy) return null;

  const W = page.width;
  const H = page.height;
  const portrait = H >= W;
  const short = Math.min(W, H);
  const isStationery = category === "Invitation";

  // Landscape canvases keep their own design. A side-by-side picture panel reads as a layout on a
  // portrait page; on a 16:9 thumbnail it just looks like two rectangles. Those templates are
  // already bold and full bleed, and the tidying pass is the right treatment for them.
  if (!portrait) return null;

  const art = artworkFor(
    category,
    portrait ? "portrait" : "landscape",
    `${hint} ${page.name}`,
  );
  if (!art) return null;

  const pageBg = (page.backgroundColor || "#ffffff").toLowerCase();
  const panelBg = isDark(pageBg) ? "#f8fafc" : pageBg;
  const accent = accentOf(page, panelBg);

  // Ink is inherited: a template with a crimson headline keeps its crimson headline. If the
  // inherited colour is too light to read on the panel, it is replaced by true ink — never by a
  // half-way grey, which is what a contrast walk alone would produce and what makes type look
  // washed out.
  const sourceInk = copy.titleSource?.color || "";
  const sourceInkReads =
    HEX.test(sourceInk) && contrastRatio(sourceInk, panelBg) >= 4.5;
  const ink = sourceInkReads
    ? sourceInk
    : isDark(panelBg)
      ? "#ffffff"
      : "#141821";
  const inkMuted = ensureContrast(
    isDark(ink) ? "#4b5563" : mix(ink, "#111827", 0.35),
    panelBg,
    4.6,
  );
  const titleFamily = copy.titleSource?.fontFamily || "Inter";
  const titleWeight = copy.titleSource?.fontWeight || 800;
  const titleWasCentred = (copy.titleSource?.textAlign || "left") === "center";
  const titleUpperCase =
    (copy.titleSource?.textTransform || "none") === "uppercase";

  const margin = Math.round(short * 0.075);
  const size = (ratio: number) => Math.max(9, Math.round(short * ratio));

  const elements: PublisherElement[] = [];

  // ---- geometry -------------------------------------------------------------------------
  // Portrait pages get a picture band on top; landscape pages get a picture panel at the side.
  // Stationery keeps the picture full bleed and floats a card on it.
  let artRect: Rect;
  let typeRect: Rect;
  let card: Rect | null = null;

  if (isStationery) {
    const inset = Math.round(short * 0.055);
    artRect = { x: 0, y: 0, width: W, height: H };
    card = { x: inset, y: inset, width: W - inset * 2, height: H - inset * 2 };
    typeRect = card;
  } else if (portrait) {
    const bandH = Math.round(H * 0.52);
    artRect = { x: 0, y: 0, width: W, height: bandH };
    typeRect = { x: 0, y: bandH, width: W, height: H - bandH };
  } else {
    const bandW = Math.round(W * 0.44);
    artRect = { x: W - bandW, y: 0, width: bandW, height: H };
    typeRect = { x: 0, y: 0, width: W - bandW, height: H };
  }

  elements.push({
    id: `cmp-art-${page.id}`,
    type: "image",
    name: art.name,
    src: art.src,
    ...artRect,
    rotation: 0,
    zIndex: 0,
    opacity: 1,
    imageFit: "cover",
    imageScale: 1,
    imageRotation: 0,
    flipH: false,
    flipV: false,
    panX: 0,
    panY: 0,
    locked: true,
  } as unknown as PublisherElement);

  // A hairline of the accent along the join: the detail that makes the two panels read as one
  // composition rather than two rectangles stacked up.
  if (portrait && !isStationery) {
    elements.push(
      bar(
        `cmp-join-${page.id}`,
        {
          x: 0,
          y: artRect.height - Math.max(4, Math.round(short * 0.008)),
          width: W,
          height: Math.max(4, Math.round(short * 0.008)),
        },
        accent,
        2,
      ),
    );
  }

  if (card) {
    elements.push({
      id: `cmp-panel-${page.id}`,
      type: "shape",
      name: "Card",
      shapeType: "rectangle",
      ...card,
      rotation: 0,
      zIndex: 1,
      fillColor: panelBg,
      opacity: 1,
    } as unknown as PublisherElement);
  }

  // ---- type -------------------------------------------------------------------------------------------------------------------------------------------------------
  const textW = isStationery
    ? card!.width - margin * 1.2
    : typeRect.width - margin * 2;
  const textX = isStationery ? card!.x + margin * 0.6 : typeRect.x + margin;
  const centred = isStationery || titleWasCentred;
  const align: "left" | "center" = centred ? "center" : "left";

  const headlineStart = isStationery ? size(0.072) : size(0.088);
  const maxLines = isStationery ? 3 : 3;
  const fitted = fitHeadline(
    titleUpperCase ? copy.title.toUpperCase() : copy.title,
    textW,
    headlineStart,
    maxLines,
    size(0.03),
    titleWeight,
    titleUpperCase,
  );
  // If the headline still exceeds its line budget at the minimum size, preserve
  // the original template instead of squeezing the title into an unsafe text box.
  if (!fitted.fits) return null;

  const eyebrowSize = Math.max(
    9,
    Math.round(short * (isStationery ? 0.017 : 0.0155)),
  );
  const bodySize = Math.max(
    10,
    Math.round(short * (isStationery ? 0.024 : 0.0215)),
  );
  const footerSize = Math.max(9, Math.round(short * 0.016));
  const fittedEyebrow = copy.eyebrow
    ? fitAuxiliaryText(copy.eyebrow.toUpperCase(), textW, eyebrowSize)
    : { size: eyebrowSize, fits: true };
  const fittedFooter = copy.footer
    ? fitAuxiliaryText(copy.footer, textW, footerSize)
    : { size: footerSize, fits: true };

  // Labels and contact lines have deliberately shallow boxes. If either cannot
  // remain on one readable line, retain the original template rather than clip it.
  if (!fittedEyebrow.fits || !fittedFooter.fits) return null;

  const gap = Math.round(short * (isStationery ? 0.03 : 0.022));
  const ruleH = Math.max(3, Math.round(short * 0.0075));
  const ruleW = Math.round(short * 0.1);

  const buildTypeLayout = (headlineSize: number): PublisherElement[] | null => {
    const titleLines = fitted.measure(headlineSize);
    const titleH = Math.round(titleLines * headlineSize * 1.12);
    const bodyTextWidth = textW * (centred ? 1 : 0.95);
    const bodyLines = copy.body ? measureBodyLines(copy.body, bodyTextWidth, bodySize) : 0;
    const bodyH = Math.round(bodyLines * bodySize * 1.55);
    const actualEyebrowSize = fittedEyebrow.size;
    const actualFooterSize = fittedFooter.size;
    const eyebrowH = copy.eyebrow ? Math.round(actualEyebrowSize * 1.8) : 0;
    const contentH =
      (copy.eyebrow ? eyebrowH + gap : 0) +
      titleH +
      gap * 1.2 +
      ruleH +
      (bodyH ? gap + bodyH : 0);

    // Vertically the block is distributed, not dumped at the top: the empty space ends up shared
    // between the headline and the footer instead of pooling under the body.
    const panelTop = typeRect.y;
    const panelH = typeRect.height;
    const footerZone = copy.footer
      ? margin + Math.round(actualFooterSize * 2.4)
      : margin;
    const available = panelH - footerZone - margin;
    // Slack is shared out rather than left in one heap: a little above the block, and a little
    // more in each of its gaps. That is what makes the spacing read as deliberate.
    const slack = Math.max(0, available - contentH);
    // Stationery centres its block; a poster with a footer shares the slack; a poster without one
    // anchors the type to the bottom of its panel, under the picture. That last case is the classic
    // poster lockup, and it is the one that stops a big empty foot appearing under the copy.
    const lead = Math.round(
      slack * (isStationery ? 0.5 : copy.footer ? 0.26 : 0.94),
    );
    // Capped: slack shared into the gaps is breathing room, but too much of it turns the rule
    // into a floating line and the block stops reading as one thing.
    const spread = Math.min(gap, Math.round(slack * (isStationery ? 0.1 : 0.07)));
    const blockTop = panelTop + (isStationery ? margin * 1.2 : margin) + lead;

    const blocks: PublisherElement[] = [];
    let y = blockTop;

    if (copy.eyebrow) {
      blocks.push(
        baseText(
          `cmp-eyebrow-${page.id}`,
          { x: textX, y, width: textW, height: eyebrowH },
          copy.eyebrow,
          {
            fontSize: actualEyebrowSize,
            fontWeight: 700,
            color: inkMuted,
            fontFamily: copy.eyebrowSource?.fontFamily || titleFamily,
            align,
            letterSpacing: Math.max(1, Math.round(actualEyebrowSize * 0.18)),
            uppercase: true,
            zIndex: 6,
          },
        ),
      );
      y += eyebrowH + gap + spread;
    }

    blocks.push(
      baseText(
        `cmp-title-${page.id}`,
        { x: textX, y, width: textW, height: titleH },
        copy.title,
        {
          fontSize: headlineSize,
          fontWeight: titleWeight,
          color: ink,
          fontFamily: titleFamily,
          align,
          lineHeight: 1.08,
          letterSpacing: Math.round(
            headlineSize * (titleUpperCase ? 0.01 : -0.01),
          ),
          uppercase: titleUpperCase,
          zIndex: 7,
        },
      ),
    );
    y += titleH + gap * 0.6 + spread;

    blocks.push(
      bar(
        `cmp-rule-${page.id}`,
        {
          x: centred ? textX + Math.round((textW - ruleW) / 2) : textX,
          y,
          width: ruleW,
          height: ruleH,
        },
        accent,
        6,
      ),
    );
    y += ruleH + gap * 0.8 + spread;

    // The footer is pinned to the bottom of the panel, so its position is known before the body
    // is placed. Body copy that would crowd it comes down a point at a time until it fits: the
    // last line of a paragraph must never sit on the rule above the footer.
    const footerY = panelTop + panelH - margin - Math.round(actualFooterSize * 1.7);
    const hairY = footerY - Math.max(gap, Math.round(short * 0.024));
    const bodyLimit = copy.footer ? hairY - Math.round(gap * 0.8) : typeRect.y + typeRect.height - margin;

    if (copy.body) {
      let bodyFontSize = bodySize;
      let bodyHeight = bodyH;
      while (bodyFontSize > MIN_BODY_FONT_SIZE && y + bodyHeight > bodyLimit) {
        bodyFontSize -= 1;
        const bodyTextWidth = textW * (centred ? 1 : 0.95);
        const lines = measureBodyLines(copy.body, bodyTextWidth, bodyFontSize);
        bodyHeight = Math.round(lines * bodyFontSize * 1.55);
      }
      // Shrinking is a readability compromise, not permission to collide with the footer
      // or run past the panel. If the smallest supported body size still cannot fit,
      // keep the user's original layout instead of shipping clipped or overlapping copy.
      if (y + bodyHeight > bodyLimit) return null;
      blocks.push(
        baseText(
          `cmp-body-${page.id}`,
          {
            x: textX,
            y,
            width: centred ? textW : Math.round(textW * 0.95),
            height: bodyHeight,
          },
          copy.body,
          {
            fontSize: bodyFontSize,
            fontWeight: 400,
            color: inkMuted,
            fontFamily: "Inter",
            align,
            lineHeight: 1.55,
            zIndex: 6,
          },
        ),
      );
    }

    if (copy.footer) {
      blocks.push(
        bar(
          `cmp-hair-${page.id}`,
          { x: textX, y: hairY, width: textW, height: 1 },
          hexToRgba("#141821", 0.16),
          5,
        ),
      );
      blocks.push(
        baseText(
          `cmp-footer-${page.id}`,
          {
            x: textX,
            y: footerY,
            width: textW,
            height: Math.round(actualFooterSize * 1.9),
          },
          copy.footer,
          {
            fontSize: actualFooterSize,
            fontWeight: 600,
            color: inkMuted,
            fontFamily: "Inter",
            align,
            letterSpacing: Math.round(actualFooterSize * 0.06),
            zIndex: 6,
          },
        ),
      );
    }

    return blocks;
  };

  // Type that has grown into something is type that has to come down a size. Retry at descending
  // sizes and keep the first layout whose blocks are clean, rather than shipping an overlap.
  let chosen: PublisherElement[] | null = null;
  for (const factor of [1, 0.94, 0.88, 0.81, 0.74]) {
    const typeLayout = buildTypeLayout(
      Math.max(size(0.03), Math.round(fitted.size * factor)),
    );
    if (!typeLayout) continue;
    const candidate = [...elements, ...typeLayout];
    if (!hasBlockCollision(candidate)) {
      chosen = candidate;
      break;
    }
  }
  if (!chosen) return null;
  return { ...page, backgroundColor: panelBg, elements: chosen };
}
