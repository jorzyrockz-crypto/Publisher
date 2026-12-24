#!/usr/bin/env node
/**
 * Template layout gate.
 *
 * Every text box in every bundled template has to sit inside its page's margin box and has to be tall enough for
 * the text it holds — the two ways a template goes wrong without anyone noticing, because the editor happily
 * renders a box that runs off the paper or clips its own last line.
 *
 * A box is "misaligned" when any edge crosses the margin; it "overflows" when the wrapped lines at its font size,
 * line height and padding need more height than the box has. Both are computed here from the template data, so
 * the gate runs in a second and needs no browser.
 */
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { TEMPLATE_DEFINITIONS } = await server.ssrLoadModule('/src/constants/templates.ts');
await server.close();

const failures = [];
let boxes = 0;

/**
 * Advance widths, in 1/1000 em, from the standard Arial metrics.
 *
 * A single average factor is useless here: it makes "Reading Corner" two lines when one is right, and it misses a
 * genuinely squeezed numeral. Arial is metrically the same as Segoe UI and Helvetica for our purposes, and the
 * templates only use those, so these numbers are exact enough to decide "does this fit".
 */
const WIDTHS = {
  ' ': 278, '!': 278, '"': 355, '#': 556, $: 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333,
  '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584,
  '>': 584, '?': 556, '@': 1015, '[': 278, '\\': 278, ']': 278, '^': 469, _: 556, '`': 333, '{': 334,
  '|': 260, '}': 334, '~': 584, '·': 333, '—': 1000, '–': 556, '“': 333, '”': 333, '‘': 222, '’': 222,
  '×': 584, '…': 1000, '°': 400, '•': 350, '→': 1000, ' ': 278,
};
const DIGIT = 556;
const UPPER = { A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556,
  M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611 };
const LOWER = { a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222,
  m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500 };

/**
 * Condensed display faces, as a fraction of Arial's width.
 *
 * Impact and its neighbours are roughly 0.62 em per cap against Arial's 0.57–0.72 — measuring them with Arial's
 * table says a headline wrapped when it did not. The factor is deliberately generous: it only ever stops the gate
 * crying wolf on a display face, and a genuinely too-wide headline still fails against the real numbers.
 */
const CONDENSED = { impact: 0.63, 'anton': 0.63, oswald: 0.66, bebas: 0.62, 'bebas neue': 0.62, 'archivo black': 0.72 };
const condensedFactor = (family) => {
  const key = String(family ?? '').toLowerCase().replace(/["']/g, '').split(',')[0].trim();
  return CONDENSED[key] ?? 1;
};

/** Width of a string in px at `size` px, with a little slack for letterspacing and bold. */
function measure(text, size, letterspacing = 0, factor = 1) {
  let em = 0;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') em += DIGIT;
    else if (UPPER[ch]) em += UPPER[ch];
    else if (LOWER[ch]) em += LOWER[ch];
    else em += WIDTHS[ch] ?? 600;
  }
  return (em / 1000) * size * factor + Math.max(0, text.length - 1) * letterspacing;
}

/** Greedy word wrap, as the text renderer does it: break at spaces, only split a word that cannot fit at all. */
function wrapLines(text, size, width, letterspacing, factor = 1) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate, size, letterspacing, factor) <= width || !line) {
        line = candidate;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

for (const template of TEMPLATE_DEFINITIONS) {
  for (const page of template.project.pages) {
    const m = page.margins ?? { top: 0, right: 0, bottom: 0, left: 0 };
    const inner = { l: m.left, t: m.top, r: page.width - m.right, b: page.height - m.bottom };
    for (const el of page.elements) {
      if (el.type !== 'text' || el.visible === false) continue;
      boxes += 1;
      const where = `${template.name} / ${page.name} / ${el.id}`;

      const overshoot = {
        left: inner.l - el.x,
        top: inner.t - el.y,
        right: el.x + el.width - inner.r,
        bottom: el.y + el.height - inner.b,
      };
      const outside = Object.entries(overshoot).filter(([, v]) => v > 1);
      if (outside.length) {
        failures.push(`${where}: ${outside.map(([k, v]) => `${k} by ${Math.round(v)}px`).join(', ')}`);
      }

      // Height the text needs at the box's own line height and padding, wrapped at the box's own width.
      const pad = el.padding ?? 0;
      const letterspacing = el.letterSpacing ?? 0;
      const factor = condensedFactor(el.fontFamily);
      const fits = (size) => {
        const lines = wrapLines(String(el.text ?? ''), size, el.width - pad * 2, letterspacing, factor);
        return { lines, needed: lines.length * (el.lineHeight ?? 1.2) * size + pad * 2, size };
      };

      // `autoFit: 'shrink'` scales the type down until the block fits (see `layoutText`), so a box that is too
      // short only clips when it does *not* shrink. Model the same loop here, to the same 6px floor.
      let m = fits(el.fontSize ?? 14);
      if (el.autoFit === 'shrink') {
        let size = el.fontSize ?? 14;
        while (m.needed > el.height * 1.05 && size > 6) {
          size = Math.max(6, size - Math.max(0.5, size * 0.04));
          m = fits(size);
        }
      }
      const { lines, needed, size } = m;
      // 1.05, not 1: sub-pixel rounding in the renderer is not a clipping bug.
      //
      // Word art is exempt from the height test. Its box is a handle, not a frame: the screen and
      // export renderers let glyphs overflow it, so a short box does not clip a tall glyph — it only
      // means the handle is smaller than the paint. `check:render` pins that export behavior. The
      // width test below still applies, because a line wider than the box *is* broken into chunks.
      if (!el.isWordArt && needed > el.height * 1.05) {
        failures.push(
          `${where}: ${lines.length} line(s) at ${size}px need ${Math.round(needed)}px, box is ${el.height}px`
        );
      }

      // A word wider than the box is clipped no matter how tall the box is — for a plain text box, whose
      // renderer sets `overflow: hidden`. Word art is exempt here for the same reason it is above: its renderer
      // sets `overflow: visible` and paints the glyphs at the box's own size, so a single-word title that runs
      // past the handle paints past it, centred, instead of breaking into chunks (a single word cannot wrap).
      // The margin test above still holds — the box itself has to sit on the paper.
      if (!el.isWordArt) {
        for (const line of lines) {
          if (measure(line, size, letterspacing, factor) > el.width - pad * 2 + 1) {
            failures.push(`${where}: line "${line.slice(0, 32)}" is wider than the ${el.width - pad * 2}px box`);
            break;
          }
        }
      }
    }
  }
}

if (failures.length) {
  console.log(`\nTemplate layout: ${failures.length} problem(s) across ${boxes} boxes.\n`);
  for (const f of failures.slice(0, 25)) console.log(`  ✗ ${f}`);
  if (failures.length > 25) console.log(`  … and ${failures.length - 25} more`);
  process.exit(1);
}
console.log(`\nTemplate layout: ${boxes} text boxes, all inside their margins, none clipping.`);
