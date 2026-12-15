#!/usr/bin/env node
/**
 * The tarpapel template gate: `docs/skills/tarpapel-design-skill.md`, as assertions.
 *
 * The design skill says a lot in prose — "no left-column prison", "tight title lockup", "no muddy
 * grey boxes", "no white-box frames as floating stamps". A rule that lives only in prose is a rule
 * that gets broken by the next person who has not read it. This walks every `Tarpapel` template and
 * checks the measurable half:
 *
 *   1. canvas      one page, at the assembled size its grid implies
 *   2. bounds      no non-background element off the canvas
 *   3. clipping    every text box sits inside its backing card with >= 24 px of padding
 *   4. lockup      stacked hero lines are tight; no dead band over the glue strip
 *   5. centered    a 2×2 hero spans >= 70 % of the width (no left-column prison)
 *   6. overlays    no low-saturation translucent plate behind a title
 *   7. footer      a 3×2 footer bar is >= 110 px tall with legible type
 *   8. assets      no checkerboard, no white-box frame used as a stamp, no off-theme sticker
 *
 *   npm run check:tarpapel-templates
 *   npm run check:tarpapel-templates -- --verbose     # every finding, not just the first per rule
 *
 * ## Migration queue
 *
 * Every registered tarpapel must pass these rules. Findings should be repaired in the design, not
 * parked as warnings. If a migration ever needs to land incrementally, an id added to
 * PENDING_MIGRATION turns its findings into warnings, so adding one requires a dated reason.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GlobalFonts, createCanvas } from '@napi-rs/canvas';
import { createServer } from 'vite';

import { describeHazard, hazardOf } from '../src/constants/tarpapelAssetHazards.ts';
import { wordArtRimWidth, wordArtSpec } from '../src/utils/wordArt.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const verbose = process.argv.includes('--verbose');

/**
 * Templates not yet brought up to the skill. Their findings are warnings.
 *
 * Every entry is a to-do with the rule it breaks, so the list cannot quietly grow.
 */
const PENDING_MIGRATION = new Set([
  /*
   * Empty on purpose: all registered school tarpapel specs must pass every rule. Do not use this set
   * to waive findings for a new or refreshed design.
   */
]);

/** Padding between a text box and the card behind it, in canvas px. The skill asks 24–36. */
/**
 * v2 asks for "at least 24–36 px internal padding at the example canvas size".
 *
 * Both archetypes are example canvases in the standard — 3293×1550 and 1550×2208 are the sizes it
 * names — so the band applies to both as written, and the floor is a flat 24 px rather than a share
 * of the width. 36 is the comfortable end of the band; a poster is allowed to sit at 24, and this
 * gate fails only below it.
 */
const MIN_PADDING = 24;
const paddingFloor = () => MIN_PADDING;
/**
 * A stacked title line's gap may not exceed this share of the line's own cap height.
 *
 * Calibrated against measured ink, not estimated boxes. A two-line lockup set at `lineHeight` 1.02 —
 * tighter than any of these posters — leaves about 15 % of the cap height between the lines; at 1.2,
 * the loose end of what still reads as one lockup, it is about 30 %. The old 0.15 was fitted to a
 * box-based estimate that assumed the ink filled its frame, so it passed 16 px gaps that were really
 * 59 px and failed 60 px gaps that were really 15. The number moved because the measurement became
 * true; the rule — one lockup, not two islands — did not.
 */
const MAX_LOCKUP_GAP = 0.3;
/** A 2×2 hero must span this share of the canvas width. */
const MIN_HERO_WIDTH_2X2 = 0.7;
/** A 3×2 footer bar must be at least this tall, and its type at least this large. */
const MIN_FOOTER_HEIGHT = 110;
const MIN_FOOTER_TYPE = 34;

/** A 3×2 hero must span this much of the canvas width (v2: "normally 55–70 %"). */
const MIN_HERO_WIDTH_3X2 = 0.55;
/** The hero must be at least this many times the next-largest type size (v2: "at least about 3×"). */
const MIN_HIERARCHY_RATIO = 3;
/** Stamps may sit in a slightly-generous box; beyond this the gap is a design error, not slack. */
const MAX_STAMP_SKEW = 0.12;
/** A shape is "background" when it covers this much of the canvas. */
const BACKGROUND_COVERAGE = 0.94;
/** "Muddy": a low-saturation fill at partial opacity, large enough to be a plate behind type. */
const MUDDY_SATURATION = 0.22;
const MUDDY_MIN_OPACITY = 0.15;
const MUDDY_MAX_OPACITY = 0.92;

/*
 * The word-art face, registered so a title can be *measured* rather than guessed at.
 *
 * "No mid-word wrapping" is not a subjective rule: the renderer wraps at the box width, so a line
 * wider than its box is a line that will break in the middle of a word. The fonts are the ones the
 * poster styles name, and the widths are read off the real faces at the element's own size.
 */
const FONT_DIR = `${ROOT}public/fonts`;
for (const [dir, family] of [
  ['plus-jakarta-sans', 'Plus Jakarta Sans'],
  ['fredoka', 'Fredoka'],
  ['playfair-display', 'Playfair Display'],
  ['baloo-2', 'Baloo 2'],
  ['montserrat', 'Montserrat'],
  ['nunito', 'Nunito'],
  ['inter', 'Inter'],
  ['kaushan-script', 'Kaushan Script'],
  /*
   * The display faces the WordArt styles are drawn for, and the two text faces some tarpapel specs
   * name by hand. The renderer sets `fontFamily` from the element — a style paints a gradient and a
   * rim, it does not choose letters — so a title measures in whichever of these it picked. Without
   * them every word-art measurement silently fell back to a generic sans and the gate "proved"
   * widths, and fits, for a poster that is never drawn.
   */
  ['bungee', 'Bungee'],
  ['lilita-one', 'Lilita One'],
  ['bangers', 'Bangers'],
  ['chewy', 'Chewy'],
  ['pacifico', 'Pacifico'],
  ['patrick-hand', 'Patrick Hand'],
  ['lora', 'Lora'],
  ['lato', 'Lato'],
]) {
  /*
   * Heaviest available, because poster type is set heavy — but a display face often ships a single
   * weight, and registering none of them silently measures the generic sans instead. 400 is the last
   * rung, not a fallback that gets skipped.
   */
  for (const weight of [800, 700, 400]) {
    const path = `${FONT_DIR}/${dir}/${dir}-latin-${weight}-normal.woff2`;
    if (existsSync(path)) {
      GlobalFonts.registerFromPath(path, family);
      break;
    }
  }
}
const measureCtx = createCanvas(8, 8).getContext('2d');

/** The size the WordArt paint specs author their pixel widths at; see `renderWordArtCanvas`. */
const RIM_REF_SIZE = 72;
/** Rim width per WordArt style, in px at that reference size. */
const wordArtRims = new Map();
for (const id of new Set([
  'sticker-coral', 'sticker-teal', 'sticker-royal', 'sticker-forest', 'eco-champion', 'trophy-gold',
  'fiesta-mosaic', 'comic-pop', 'obsidian-gold', 'gradient-blue', 'champs-basa-blue', 'cultural-hablon',
  'cartoon-bubble-blue', 'cartoon-bubble-pink', 'cartoon-bubble-purple', 'storybook-crayon',
])) {
  try {
    wordArtRims.set(id, wordArtRimWidth(wordArtSpec(id)));
  } catch {
    /* An id the paint module does not know is not this gate's problem. */
  }
}
/**
 * Width of a run at a size, in px.
 *
 * The weight is part of the request: a word-art title paints at 900, and measuring it at 400
 * under-reports by about 6 % at these sizes. When the exact face is missing the browser would
 * synthesise a wider one, so the fallback measures under the generic family, which is the
 * conservative direction.
 */
const textWidth = (text, font, size, weight = '900') => {
  /* The quotes matter: "Plus Jakarta Sans 40px" is not a font string, `"Plus Jakarta Sans" 40px` is. */
  measureCtx.font = `${weight} ${size}px "${font}"`;
  return measureCtx.measureText(text).width;
};


/**
 * Where a text element's ink actually is, in page px — the renderer's own arithmetic.
 *
 * Mirrors `layoutText` + `verticalOffset` + `runBaseline` for the single-line case (a lockup line is
 * one line by definition), then adds the WordArt rim, which is stroked centred on the glyph outline
 * and half covered by the fill: 0.194 em on the sticker styles, 0 at the flat ones. The glyph's own
 * ascent and descent come from `measureText` on the face the element paints in, so a Bungee line and
 * a Kaushal line are not assumed to have the same shape.
 */
const paintedInk = (el) => {
  const text = String(el.text ?? '').split('\n')[0];
  if (!text) return null;
  const size = el.fontSize ?? 12;
  const family = el.fontFamily || 'Fredoka';
  const weight = el.isWordArt ? 900 : el.fontWeight === 'bold' ? 700 : el.fontWeight || 400;
  const pad = el.padding ?? 0;
  const lineHeight = size * (el.lineHeight ?? 1.4);
  const boxH = Math.max(1, el.height - pad * 2);
  const top = pad + Math.max(0, (boxH - lineHeight) / 2);
  measureCtx.font = `${weight} ${size}px "${family}"`;
  const m = measureCtx.measureText(text);
  const ascent = m.fontBoundingBoxAscent ?? size * 0.8;
  const descent = m.fontBoundingBoxDescent ?? size * 0.2;
  const baseline = el.y + top + (lineHeight - size) / 2 + (size + ascent - descent) / 2;
  const rim = el.isWordArt ? (wordArtRims.get(el.wordArtStyle) ?? 0) / RIM_REF_SIZE * size : 0;
  return {
    x: el.x,
    w: el.width,
    top: baseline - (m.actualBoundingBoxAscent ?? ascent) - rim / 2,
    bottom: baseline + (m.actualBoundingBoxDescent ?? descent) + rim / 2,
    cap: m.actualBoundingBoxAscent ?? ascent,
    baseline,
  };
};

const findings = [];
let checked = 0;
let warned = 0;

const record = (id, rule, message, pending) => {
  if (pending) {
    warned += 1;
    findings.push({ id, rule, message, pending: true });
  } else {
    findings.push({ id, rule, message, pending: false });
  }
};

/* ── geometry helpers ─────────────────────────────────────────────────────────────────── */

const covers = (el, page) =>
  (el.width * el.height) / (page.width * page.height) >= BACKGROUND_COVERAGE &&
  el.x <= page.width * 0.02 &&
  el.y <= page.height * 0.02;

const containsCentre = (inner, outer) => {
  const cx = inner.x + inner.width / 2;
  const cy = inner.y + inner.height / 2;
  return cx >= outer.x && cx <= outer.x + outer.width && cy >= outer.y && cy <= outer.y + outer.height;
};

/* Transparent seam guards reserve geometry, but they are not visible cards or text backing. */
const isSeamGuard = (el) =>
  el.type === 'shape' &&
  el.opacity === 0 &&
  String(el.fillColor ?? '').toLowerCase() === 'transparent' &&
  /guard/i.test(String(el.name ?? el.id ?? ''));
const isVisibleShape = (el) =>
  el.type === 'shape' && (el.opacity ?? 1) > 0 && String(el.fillColor ?? '').toLowerCase() !== 'transparent';

const hexToHsl = (hex) => {
  const clean = String(hex).replace('#', '');
  if (clean.length !== 6) return { s: 0, l: 0.5 };
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return { s, l };
};

const relativeLuminance = (hex) => {
  const clean = String(hex).replace('#', '');
  if (clean.length !== 6) return 0.5;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

/**
 * WCAG contrast ratio between two hex colours.
 *
 * v2 asks for contrast "against the immediate surface behind each text element", and that is a
 * number, not a matter of taste: 4.5:1 for body type, 3:1 for large type.
 */
const contrastRatio = (a, b) => {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

/**
 * A picture's own aspect ratio, read from its header.
 *
 * WebP is a RIFF container, PNG an IHDR chunk; all the shipped art is one of the two. `null` means
 * "could not tell", which is not a failure — it is a missing measurement.
 */
const artAspect = (path) => {
  if (!existsSync(path)) return null;
  const bytes = readFileSync(path);
  try {
    if (bytes.slice(0, 4).toString('latin1') === 'RIFF' && bytes.slice(8, 12).toString('latin1') === 'WEBP') {
      const chunk = bytes.slice(12, 16).toString('latin1');
      if (chunk === 'VP8X') {
        return ((bytes.readUIntLE(24, 3) + 1) / (bytes.readUIntLE(27, 3) + 1));
      }
      if (chunk === 'VP8 ') {
        return ((bytes.readUInt16LE(26) & 0x3fff) / (bytes.readUInt16LE(28) & 0x3fff));
      }
      if (chunk === 'VP8L') {
        const b = bytes.readUInt32LE(21);
        return (((b & 0x3fff) + 1) / (((b >> 14) & 0x3fff) + 1));
      }
      return null;
    }
    if (bytes.slice(1, 4).toString('latin1') === 'PNG') {
      return (bytes.readUInt32BE(16) / bytes.readUInt32BE(20));
    }
  } catch {
    return null;
  }
  return null;
};

/* ── theme matching ───────────────────────────────────────────────────────────────────── */

/**
 * What a poster may and may not wear.
 *
 * Read from the asset's own filename, because that is what a designer types: `sticker-gold-laurel`,
 * `badge-star-medal`, `sticker-festive-gift-stack`. The skill's rule is "no filler stickers", and the
 * filler is always a triumph mark on a non-triumph poster, or a Christmas piece in July.
 */
const THEMES = [
  {
    // Awards marks belong to occasions that give awards.
    assets: /(badge-star-medal|sticker-gold-laurel|sticker-bamboo-trophy-cup|badge-rosette|laurel)/i,
    allowed: /graduation|recognition|stage|pep|sports|award|faculty/i,
    reason: 'a medals / laurel / trophy mark is only used on recognition, graduation, awards and sports posters',
  },
  {
    assets: /(parol|belen|caroling|festive-gift|christmas|bibingka|snowman|pine|poinsettia|holly|candy-holly)/i,
    allowed: /pasko|christmas/i,
    reason: 'Christmas art stays on Pasko posters',
  },
  {
    assets: /(nutrition-month|veggie|fruit-basket|healthy-plate|rainbow-plate)/i,
    allowed: /nutrition/i,
    reason: 'Nutrition Month food art stays on the Nutrition Month poster',
  },
  {
    assets: /(buwan-ng-wika|banig|sampaguita|kulintang|tinikling|banderitas|abaniko)/i,
    allowed: /buwan|wika|welcome/i,
    reason: 'Buwan ng Wika art stays on Buwan ng Wika posters',
  },
];

/* ── the checks ───────────────────────────────────────────────────────────────────────── */

const checkTemplate = (tpl) => {
  const pending = PENDING_MIGRATION.has(tpl.id);
  const fail = (rule, message) => record(tpl.id, rule, message, pending);
  const page = tpl.project.pages[0];
  const W = page.width;
  const H = page.height;
  const els = (page.elements || []).filter((el) => el.visible !== false);
  const landscape = W >= H;

  /* 2 — nothing hangs off the canvas. A background may bleed: it is the ground. */
  for (const el of els) {
    if (covers(el, page)) continue;
    const off =
      el.x < -0.5 || el.y < -0.5 || el.x + el.width > W + 0.5 || el.y + el.height > H + 0.5;
    if (off) {
      fail(
        'bounds',
        `"${el.name || el.id}" leaves the canvas: ${Math.round(el.x)},${Math.round(el.y)} → ${Math.round(el.x + el.width)},${Math.round(el.y + el.height)} on ${W}×${H}`
      );
    }
  }

  /* 3 — every text box sits inside its card with padding. A card is the topmost shape under the
   * text's centre that is not the page background. */
  const shapes = els.filter((el) => isVisibleShape(el) && !covers(el, page));
  for (const el of els.filter((e) => e.type === 'text')) {
    const card = shapes
      .filter((s) => containsCentre(el, s) && (s.zIndex ?? 0) < (el.zIndex ?? 0))
      .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))[0];
    if (!card) continue;
    /* A card narrower than the text's own line height is a rule, a ribbon underline, not a plinth. */
    if (card.height < (el.fontSize ?? 12) * 0.8) continue;
    const pads = [
      Math.round(el.y - card.y),
      Math.round(card.y + card.height - (el.y + el.height)),
      Math.round(el.x - card.x),
      Math.round(card.x + card.width - (el.x + el.width)),
    ];
    /*
     * A full-width band is a bar, not a card: its three footer cells are placed by column, so the
     * middle cell's left and right gaps are the poster's design and not a clipping risk. What has to
     * clear the edge on a bar is the *vertical* padding, which is where descenders and years escape.
     */
    const isBar = card.width >= W * 0.9;
    const relevant = isBar ? pads.slice(0, 2) : pads;
    const worst = Math.min(...relevant);
    if (worst < paddingFloor(W)) {
      fail(
        'clip',
        `"${el.name || el.id}" has ${worst} px of padding inside "${card.name || card.id}" (needs ${paddingFloor(W)} at this size); ` +
          `T/B/L/R = ${pads.join('/')}${isBar ? ' — on a full-width bar only T/B are judged' : ''}`
      );
    }
  }

  /*
   * 3b — type that does not fit its own box.
   *
   * The renderer wraps at the box, so anything wider breaks — and where it breaks is the question.
   * Body copy breaking *between words* is typography; a display title breaking between words becomes
   * two lines inside a card measured for one, and a single word wider than its box breaks *inside*
   * the word, so RECOGNITION arrives on the wall as RECOGNI-TION. Both are measured here with the
   * real face at the element's own size. A deliberate `\n` is the design, so the check looks at each
   * authored line and at the widest single word, never at the paragraph as a run-on.
   */
  for (const el of els.filter((e) => e.type === 'text')) {
    const pad = el.padding ?? 0;
    const usable = el.width - pad * 2;
    if (usable <= 0) continue;
    const size = el.fontSize ?? 12;
    /* The face the element actually paints with. A word-art style names its own family, and the
     * template defaults the rest to Fredoka — falling back to a wider font would flag correct type. */
    const family = el.fontFamily || 'Fredoka';
    const widestOf = (text) => textWidth(text, family, size);
    const display = el.isWordArt || size >= H * 0.04;
    const lines = String(el.text ?? '').split('\n');
    const label = `"${el.name || el.id}"`;

    /* A single word wider than the box breaks inside the word, however the copy is authored. */
    const words = lines.flatMap((line) => line.split(/\s+/).filter(Boolean));
    const widestWord = words.reduce((best, w) => (widestOf(w) > widestOf(best) ? w : best), '');
    if (widestWord && widestOf(widestWord) > usable) {
      fail(
        'fit',
        `${label}: the word "${widestWord}" needs ${Math.round(widestOf(widestWord))} px at ${Math.round(size)} px but its box is ${Math.round(usable)} — it will break inside the word. Reduce the size or widen the box.`
      );
      continue;
    }

    /* A display title is one line by design: if it does not fit, it is the size that is wrong. */
    if (display && lines.length === 1 && widestOf(lines[0]) > usable) {
      fail(
        'fit',
        `${label} needs ${Math.round(widestOf(lines[0]))} px for "${lines[0].slice(0, 28)}" but its box is ${Math.round(usable)} — a display title must fit on one line, not wrap into the card.`
      );
    }
  }

  /* 4 — stacked hero lines are one lockup, not two islands around the seam.
   *
   * Measured on the painted glyphs, not on the boxes. A text box is a handle: `wordart()` gives it
   * padding, `verticalAlign: middle` centres a line box in what is left, and the WordArt rim is
   * stroked *outside* the glyph — so two boxes can touch while a hundred pixels of daylight sit
   * between the words, and two boxes can overlap while the ink does not. This used to estimate the
   * ink as "box centre ± 0.72 em", which is wrong in both directions on a sticker title (whose ink is
   * 1.13 em tall) and it reported a 119 px gap on a lockup with 60 px in it.
   *
   * `paintedInk` below is the renderer's own arithmetic on the renderer's own face: the block's
   * height, the vertical offset, the baseline, then the glyph's ascent and descent plus half the rim.
   *
   * Only lines inside the same panel are compared. A subtitle on its own placard is Tier 3, not a
   * third line of the lockup, and holding it to the lockup gap turned every correct three-tier poster
   * into a violation.
   */
  const cardOf = (el) =>
    shapes
      .filter((s) => containsCentre(el, s) && (s.zIndex ?? 0) < (el.zIndex ?? 0))
      .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))[0];
  const heroLines = els
    .filter((el) => el.type === 'text' && (el.isWordArt || (el.fontSize ?? 0) >= H * 0.04))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < heroLines.length; i += 1) {
    const upper = paintedInk(heroLines[i - 1]);
    const lower = paintedInk(heroLines[i]);
    if (!upper || !lower) continue;
    const overlapX = Math.min(upper.x + upper.w, lower.x + lower.w) - Math.max(upper.x, lower.x);
    if (overlapX <= 0) continue; // side by side, not stacked
    const upperCard = cardOf(heroLines[i - 1]);
    const lowerCard = cardOf(heroLines[i]);
    if ((upperCard?.id ?? null) !== (lowerCard?.id ?? null)) continue; // two panels, not one lockup
    const gap = lower.top - upper.bottom;
    const lineHeight = Math.max(upper.cap, lower.cap);
    if (gap > lineHeight * MAX_LOCKUP_GAP) {
      fail(
        'lockup',
        `"${heroLines[i - 1].name || heroLines[i - 1].id}" and "${heroLines[i].name || heroLines[i].id}" are stacked with a ${Math.round(gap)} px gap — ${((gap / lineHeight) * 100).toFixed(0)} % of the cap height, over the ${(MAX_LOCKUP_GAP * 100).toFixed(0)} % a lockup allows`
      );
    }
  }

  /* 5 — a 2×2 poster reads as one wall, not two columns. */
  if (!landscape) {
    const hero = els
      .filter((el) => el.type === 'text' && (el.isWordArt || (el.fontSize ?? 0) >= H * 0.04))
      .sort((a, b) => (b.fontSize ?? 0) - (a.fontSize ?? 0))[0];
    if (hero) {
      const span = hero.width / W;
      const centred = Math.abs(hero.x + hero.width / 2 - W / 2) <= W * 0.04;
      if (span < MIN_HERO_WIDTH_2X2 || !centred) {
        fail(
          'centred',
          `the hero "${hero.name || hero.id}" spans ${(span * 100).toFixed(0)} % of the width and sits ${Math.round(hero.x + hero.width / 2 - W / 2)} px off centre — a 2×2 needs a centred lockup of at least ${(MIN_HERO_WIDTH_2X2 * 100).toFixed(0)} %`
        );
      }
    }
  }

  /*
   * 5b — a 3×2 hero is 55–70 % of the width; below that the banner reads as a small card on a big
   * backdrop. v2 states the band explicitly, and it is the one place the large format most often
   * goes wrong: the lettering is legible but not *heroic* at four metres.
   */
  if (landscape) {
    /*
     * The hero *block*, not the widest single word.
     *
     * A word-art box is a handle and the glyphs are centred on it, so the box routinely under-reports
     * the paint — WIKA at 420 pt is a 0.52 box whose letters fill most of the banner. Measuring the
     * box would fail a correct poster; measuring the glyphs is what the eye sees. The block is the
     * union of the title lines' painted widths, which is exactly "the hero title block" the skill
     * describes.
     */
    const titleLines = els.filter((el) => el.type === 'text' && (el.isWordArt || (el.fontSize ?? 0) >= H * 0.04));
    if (titleLines.length) {
      /*
       * The block is the union of the *painted* widths, not the boxes.
       *
       * A word-art box is a handle: `wordart()` gives it padding and the glyphs centre in whatever is
       * left, so WIKA at 420 pt can fill 0.60 of the banner while its box says 0.52. Measuring boxes
       * here fails posters that are visibly right, which is the one thing a gate must never do.
       */
      let left = Infinity;
      let right = -Infinity;
      for (const el of titleLines) {
        const family = el.fontFamily || 'Fredoka';
        const pad = el.padding ?? 0;
        const painted = Math.min(
          el.width - pad * 2,
          textWidth(String(el.text ?? '').split('\n')[0], family, el.fontSize ?? 12)
        );
        const centre = el.x + el.width / 2;
        left = Math.min(left, centre - painted / 2);
        right = Math.max(right, centre + painted / 2);
      }
      /*
       * Measure the title's declared composition area when it has one. A visible signboard is the
       * block the eye reads; for open-sky/open-wall WordArt, an invisible `*-guard` is the equivalent
       * geometry marker. Guards count here as layout extent only — they are excluded from clipping,
       * contrast, overlay and visible-card checks below.
       */
      const board = [...shapes, ...els.filter(isSeamGuard)]
        .filter((shape) => containsCentre(titleLines[0], shape) && (shape.zIndex ?? 0) < (titleLines[0].zIndex ?? 0))
        .sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (board) {
        left = Math.min(left, board.x);
        right = Math.max(right, board.x + board.width);
      }
      const span = (right - left) / W;
      if (span < MIN_HERO_WIDTH_3X2) {
        fail(
          'hero',
          `the title block spans ${(span * 100).toFixed(0)} % of the width — a 3×2 wants 55–70 %, and under ${(MIN_HERO_WIDTH_3X2 * 100).toFixed(0)} % the lettering stops being the focal point`
        );
      }
    }
  }

  /*
   * 5c — the hero is at least ~3× its supporting type.
   *
   * "Supporting" is Tier 2 and Tier 3 — the theme line, the subtitle, the footer — not the hero's
   * own second line. A two-line title is one message: HAPPY over BIRTHDAY! is a lockup, and reading
   * either line as the other's subordinate is how the rule ends up banning every stacked poster in
   * the catalogue. So the comparison is the largest title against the largest non-title.
   */
  const titleType = els
    .filter((el) => el.type === 'text' && (el.isWordArt || (el.fontSize ?? 0) >= H * 0.04))
    .sort((a, b) => (b.fontSize ?? 0) - (a.fontSize ?? 0))[0];
  if (titleType) {
    const support = els
      .filter((el) => el.type === 'text' && !(el.isWordArt || (el.fontSize ?? 0) >= H * 0.04))
      .sort((a, b) => (b.fontSize ?? 0) - (a.fontSize ?? 0))[0];
    if (support && (titleType.fontSize ?? 0) < (support.fontSize ?? 0) * MIN_HIERARCHY_RATIO) {
      fail(
        'hierarchy',
        `the title "${titleType.name || titleType.id}" is ${Math.round(titleType.fontSize)} px and the largest supporting line is "${support.name || support.id}" at ${Math.round(support.fontSize)} px — that is ${((titleType.fontSize ?? 0) / (support.fontSize ?? 1)).toFixed(1)}×, and a hero needs ${MIN_HIERARCHY_RATIO}× its supporting text`
      );
    }
  }

  /*
   * 5d — contrast against the *immediate* surface.
   *
   * v2 asks for a real check, not a colour rule of thumb: pale-on-pale and dark-on-busy-photo are
   * the two failures it names. The surface is the topmost shape under the text's centre, or the page
   * fill when there is none — the same card the padding test already resolves.
   */
  for (const el of els.filter((e) => e.type === 'text')) {
    const size = el.fontSize ?? 12;
    /* WCAG "large text": 18.66 px bold or 24 px regular at 96 dpi, ×1.5 for a print pixel. */
    const large = size >= W * 0.0155 || el.isWordArt;
    const card = shapes
      .filter((s) => containsCentre(el, s) && (s.zIndex ?? 0) < (el.zIndex ?? 0))
      .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))[0];
    const surface = card?.fillColor ?? page.backgroundColor ?? tpl.project.backgroundColor;
    if (typeof surface !== 'string' || !surface.startsWith('#')) continue;
    /* A card at partial opacity is not a surface you can trust — skip it rather than guess. */
    if (card && (card.opacity ?? 1) < 0.9) continue;
    const paint = el.isWordArt ? wordArtSpec(el.wordArtStyle) : undefined;
    const inkColors = el.isWordArt
      ? [
          ...(paint?.stops ?? []).map((stop) => stop.color),
          paint?.stroke?.color,
          paint?.outline?.color,
        ].filter((color) => typeof color === 'string' && color.startsWith('#'))
      : typeof el.color === 'string' && el.color.startsWith('#')
        ? [el.color]
        : [];
    if (!inkColors.length) continue;
    /* A WordArt style paints its gradient and rim, not the model's placeholder `color` field. */
    const ratio = Math.max(...inkColors.map((color) => contrastRatio(color, surface)));
    const floor = large ? 3 : 4.5;
    if (ratio < floor) {
      fail(
        'contrast',
        `"${el.name || el.id}" has no WordArt/text paint with ${floor}:1 contrast on ${surface} (${card ? `card "${card.name || card.id}"` : 'the page'}); its effective ink colors are ${inkColors.join(', ')}`
      );
    }
  }

  /*
   * 5e — no stretched art.
   *
   * v2 bans stretching illustrations, and `fill` on a picture is exactly that: the renderer maps the
   * whole bitmap onto the box regardless of its own aspect. A backdrop may be *cropped* (`cover`) or
   * contain-fitted, never squashed. Stamps are checked too, because a `contain` stamp in a box of the
   * wrong shape is a stamp with a mystery gap around it.
   */
  for (const el of els.filter((e) => e.type === 'image' && typeof e.src === 'string' && e.src)) {
    if (el.src.startsWith('data:')) continue;
    const art = artAspect(`${ROOT}public/${el.src.replace(/^\.\//, '')}`);
    if (!art) continue;
    const box = el.width / el.height;
    const skew = Math.abs(box / art - 1);
    /*
     * A full-bleed backdrop is exempt from the box-shape rule: it has to fill the page, so its box is
     * the page by definition and its own aspect cannot win. `cover` crops it, which is the correct
     * treatment for a ground — the stretch check still applies, because `fill` would squash it.
     */
    const isGround = el.layerRole === 'backdrop' || (el.x <= 0 && el.y <= 0 && el.width >= W * 0.98 && el.height >= H * 0.98);
    if (el.objectFit === 'fill' && skew > 0.02) {
      fail(
        'stretch',
        `"${el.name || el.id}" is drawn "fill" into a ${box.toFixed(2)} box, but ${el.src.split('/').pop()} is ${art.toFixed(2)} — that stretches the art ${(skew * 100).toFixed(0)} %. Use cover to crop it, or size the box to the art.`
      );
    } else if (el.objectFit !== 'fill' && !isGround && skew > MAX_STAMP_SKEW) {
      fail(
        'stretch',
        `"${el.name || el.id}" is a ${box.toFixed(2)} box for ${art.toFixed(2)} art — ${(skew * 100).toFixed(0)} % out, so the sticker floats in a gap it does not fill. Size the box to the art.`
      );
    }
  }

  /* 6 — no muddy plate behind a title. */
  for (const el of els.filter((e) => isVisibleShape(e) && !covers(e, page))) {
    const opacity = el.opacity ?? 1;
    if (opacity < MUDDY_MIN_OPACITY || opacity > MUDDY_MAX_OPACITY) continue;
    const fill = el.fillColor;
    if (typeof fill !== 'string' || !fill.startsWith('#')) continue;
    const { s } = hexToHsl(fill);
    if (s > MUDDY_SATURATION) continue;
    const coversTitle = els.some(
      (t) => t.type === 'text' && (t.isWordArt || (t.fontSize ?? 0) >= H * 0.04) && containsCentre(t, el)
    );
    if (coversTitle) {
      fail(
        'overlay',
        `"${el.name || el.id}" is a ${Math.round(opacity * 100)} % grey plate (${fill}, saturation ${s.toFixed(2)}) behind a title — a muddy overlay. Use a solid theme-matched card or drop-shadows on the type.`
      );
    }
  }

  /* 7 — a 3×2 banner has a footer you can read from the back of the hall. */
  if (landscape) {
    const footerBar = els
      .filter((el) => isVisibleShape(el) && !covers(el, page) && el.width >= W * 0.9 && el.y + el.height >= H * 0.97)
      .sort((a, b) => b.height - a.height)[0];
    if (!footerBar) {
      fail('footer', 'a 3×2 banner has no full-width footer bar along the bottom edge');
    } else {
      if (footerBar.height < MIN_FOOTER_HEIGHT) {
        fail('footer', `the footer bar is ${Math.round(footerBar.height)} px tall, and ${MIN_FOOTER_HEIGHT} is the floor on a 3×2`);
      }
      const footerText = els.filter(
        (el) => el.type === 'text' && containsCentre(el, footerBar) && (el.fontSize ?? 0) < MIN_FOOTER_TYPE
      );
      for (const el of footerText) {
        fail(
          'footer',
          `footer text "${el.name || el.id}" is ${Math.round(el.fontSize)} px — under the ${MIN_FOOTER_TYPE} px a footer needs at wall distance`
        );
      }
    }
  }

  /* 8 — asset hygiene and theme. */
  for (const el of els.filter((e) => e.type === 'image' && typeof e.src === 'string' && e.src)) {
    if (!el.src.startsWith('data:') && !existsSync(`${ROOT}public/${el.src.replace(/^\.\//, '')}`)) {
      fail('assets', `"${el.name || el.id}" points at ${el.src}, which is not in public/`);
      continue;
    }
    const hazard = hazardOf(el.src);
    if (hazard === 'checkerboard') {
      fail('assets', `"${el.name || el.id}": ${describeHazard(el.src)}`);
    } else if (hazard === 'white-box') {
      /* A white-box frame is a container: it must be big enough that its white middle is the paper
       * the type sits on, and it must not be used as a small floating stamp. */
      const share = (el.width * el.height) / (W * H);
      if (share < 0.12) {
        fail(
          'assets',
          `"${el.name || el.id}" is a white-box frame used as a ${(share * 100).toFixed(1)} % floating stamp — it prints as a white rectangle. Use it full-bleed with type inside, or omit it.`
        );
      }
    }
    for (const theme of THEMES) {
      if (!theme.assets.test(el.src)) continue;
      const haystack = `${tpl.id} ${tpl.name} ${tpl.category}`;
      if (!theme.allowed.test(haystack)) {
        fail('theme', `"${el.name || el.id}" is ${el.src.split('/').pop()} on a ${tpl.name}: ${theme.reason}`);
      }
    }
  }

  checked += 1;
};

/* ── run ─────────────────────────────────────────────────────────────────────────────── */

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');
  const tarpapels = TEMPLATES.filter((tpl) => tpl.category === 'Tarpapel');
  for (const tpl of tarpapels) checkTemplate(tpl);

  const failing = findings.filter((f) => !f.pending);
  const pendingFindings = findings.filter((f) => f.pending);

  const byRule = new Map();
  for (const f of findings) {
    const key = `${f.pending ? 'warn' : 'FAIL'} ${f.rule}`;
    byRule.set(key, (byRule.get(key) || 0) + 1);
  }

  console.log(
    `tarpapel templates: ${checked} checked against docs/skills/tarpapel-design-skill.md · ` +
      `${tarpapels.length - PENDING_MIGRATION.size} migrated, ${PENDING_MIGRATION.size} pending`
  );

  if (verbose || failing.length) {
    for (const f of findings) {
      if (!verbose && f.pending) continue;
      console.log(`  ${f.pending ? '· warn' : '✗ FAIL'}  ${f.id}  [${f.rule}]  ${f.message}`);
    }
  }
  if (pendingFindings.length && !verbose) {
    console.log(`  (${pendingFindings.length} findings in the ${PENDING_MIGRATION.size} templates still to be migrated — run with --verbose)`);
  }

  if (failing.length) {
    console.error(`\n✗ ${failing.length} rule violation${failing.length === 1 ? '' : 's'} in migrated templates:`);
    for (const [rule, n] of byRule) if (rule.startsWith('FAIL')) console.error(`   ${rule}: ${n}`);
    process.exitCode = 1;
  } else {
    console.log(`\n✓ every migrated tarpapel follows the design skill (${warned} outstanding in the migration queue)`);
  }
} finally {
  await server.close();
}
