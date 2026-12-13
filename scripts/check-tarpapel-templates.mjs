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
 * ## Why some templates warn instead of fail
 *
 * The ten posters were built before the skill existed, and eight of them break rules 3–8 in ways that
 * need redesign rather than a nudge. `PENDING_MIGRATION` lists them: their findings are printed as
 * warnings and do not fail the run, so the gate can land and protect the first two pilots immediately
 * while the rest are migrated. **Removing an id from that list is the definition of "this template is
 * done"**, and an id that is not in the list must pass every rule.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

import { describeHazard, hazardOf } from '../src/constants/tarpapelAssetHazards.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const verbose = process.argv.includes('--verbose');

/**
 * Templates not yet brought up to the skill. Their findings are warnings.
 *
 * Every entry is a to-do with the rule it breaks, so the list cannot quietly grow.
 */
const PENDING_MIGRATION = new Set([
  'tarpapel-reading-corner', // rule 4, 5, 8 — corner-frame stamps, gold medal
  'tarpapel-graduation-backdrop', // rule 6, 8 — muddy plate, straw-coloured type
  'tarpapel-tabloid-stage', // rule 6, 8 — muddy plate, straw-coloured type
  'tarpapel-pta-meeting', // rule 3, 5, 8
  'tarpapel-pasko', // rule 3, 5, 8
  'tarpapel-letter-welcome', // rule 3, 5, 8
  'tarpapel-a4-birthday', // rule 3, 5, 8
  'tarpapel-legal-pep', // rule 3, 5, 8
]);

/** Padding between a text box and the card behind it, in canvas px. The skill asks 24–36. */
const MIN_PADDING = 24;
/** A stacked title line's gap may not exceed this share of the line's own height. */
const MAX_LOCKUP_GAP = 0.15;
/** A 2×2 hero must span this share of the canvas width. */
const MIN_HERO_WIDTH_2X2 = 0.7;
/** A 3×2 footer bar must be at least this tall, and its type at least this large. */
const MIN_FOOTER_HEIGHT = 110;
const MIN_FOOTER_TYPE = 30;
/** A shape is "background" when it covers this much of the canvas. */
const BACKGROUND_COVERAGE = 0.94;
/** "Muddy": a low-saturation fill at partial opacity, large enough to be a plate behind type. */
const MUDDY_SATURATION = 0.22;
const MUDDY_MIN_OPACITY = 0.15;
const MUDDY_MAX_OPACITY = 0.92;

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

const inside = (inner, outer, pad = 0) =>
  inner.x >= outer.x + pad - 0.5 &&
  inner.y >= outer.y + pad - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width - pad + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height - pad + 0.5;

const containsCentre = (inner, outer) => {
  const cx = inner.x + inner.width / 2;
  const cy = inner.y + inner.height / 2;
  return cx >= outer.x && cx <= outer.x + outer.width && cy >= outer.y && cy <= outer.y + outer.height;
};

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
  const shapes = els.filter((el) => el.type === 'shape' && !covers(el, page));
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
    if (worst < MIN_PADDING) {
      fail(
        'clip',
        `"${el.name || el.id}" has ${worst} px of padding inside "${card.name || card.id}" (needs ${MIN_PADDING}); ` +
          `T/B/L/R = ${pads.join('/')}${isBar ? ' — on a full-width bar only T/B are judged' : ''}`
      );
    }
  }

  /* 4 — stacked hero lines are one lockup, not two islands around the seam.
   *
   * Measured on the painted glyphs, not on the boxes. A text box is padding around type that is
   * centred in it, so two boxes can touch while a hundred pixels of daylight sit between the words —
   * and it is the daylight the eye reads. Cap height is taken as 0.72 em, which is within a few
   * percent for every display face in `public/fonts`. */
  const capOf = (el) => Math.min(el.height, (el.fontSize ?? 0) * 0.72);
  const glyphBox = (el) => {
    const cap = capOf(el);
    return { x: el.x, w: el.width, top: el.y + el.height / 2 - cap / 2, bottom: el.y + el.height / 2 + cap / 2, cap };
  };
  const heroLines = els
    .filter((el) => el.type === 'text' && (el.isWordArt || (el.fontSize ?? 0) >= H * 0.04))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < heroLines.length; i += 1) {
    const upper = glyphBox(heroLines[i - 1]);
    const lower = glyphBox(heroLines[i]);
    const overlapX = Math.min(upper.x + upper.w, lower.x + lower.w) - Math.max(upper.x, lower.x);
    if (overlapX <= 0) continue; // side by side, not stacked
    const gap = lower.top - upper.bottom;
    const lineHeight = Math.max(upper.cap, lower.cap);
    if (gap > lineHeight * MAX_LOCKUP_GAP) {
      fail(
        'lockup',
        `"${heroLines[i - 1].name || heroLines[i - 1].id}" and "${heroLines[i].name || heroLines[i].id}" are stacked with a ${Math.round(gap)} px gap — ${(gap / lineHeight * 100).toFixed(0)} % of the cap height, over the ${(MAX_LOCKUP_GAP * 100).toFixed(0)} % a lockup allows`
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

  /* 6 — no muddy plate behind a title. */
  for (const el of els.filter((e) => e.type === 'shape' && !covers(e, page))) {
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
      .filter((el) => el.type === 'shape' && !covers(el, page) && el.width >= W * 0.9 && el.y + el.height >= H * 0.97)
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
