/**
 * The tarpapel specs, held to the rules the module promises.
 *
 * A tarpapel is printed on a grid of A4 sheets and glued, which puts a 10 mm glue strip down every
 * seam — and the printer repeats that strip on both sheets. So the three things that can go wrong
 * are geometric, and all three are checked here rather than trusted:
 *
 *   1. the grid must add up to the canvas, or the assembled poster is the wrong size;
 *   2. a template must open as ONE page the size of the poster, not as a quarter of it;
 *   3. no word may sit on a glue strip. Artwork may cross one; type may not.
 *
 * Plus the two things that go wrong quietly: an asset id that resolves to a file that is not there,
 * and a theme swap that changes nothing.
 *
 *   npm run check:tarpapel
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  CHAMPS_TARPAPEL_BANNER,
  CHAMPS_TARPAPEL_TREE,
  CHAMPS_TARPAPEL_WORD_WALL,
  tarpapelCanvasElements,
  tarpapelGeometry,
  tarpapelToProject,
  withTarpapelTheme,
} from '../src/constants/champsTarpapel.ts';

import { SCHOOL_TARPAPEL_TEMPLATES, seamBands as specSeamBands } from '../src/constants/schoolTarpapelTemplates.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PX_PER_MM = 794 / 210;
const specs = [CHAMPS_TARPAPEL_BANNER, CHAMPS_TARPAPEL_TREE, CHAMPS_TARPAPEL_WORD_WALL];

let fail = 0;
const ok = (cond, msg) => {
  if (!cond) {
    fail += 1;
    console.log('FAIL', msg);
  }
};

/* 1. the grid has to add up to the canvas, exactly */
for (const spec of specs) {
  const geo = tarpapelGeometry(spec);
  const xs = [...new Set(geo.sheets.map((s) => s.x))].sort((a, b) => a - b);
  const ys = [...new Set(geo.sheets.map((s) => s.y))].sort((a, b) => a - b);
  ok(xs[0] === 0 && ys[0] === 0, `${spec.id}: first window at 0`);
  for (let i = 1; i < xs.length; i += 1) {
    ok(xs[i] - xs[i - 1] === geo.sheetWidth - geo.overlap, `${spec.id}: column gap ${i}`);
  }
  for (let i = 1; i < ys.length; i += 1) {
    ok(ys[i] - ys[i - 1] === geo.sheetHeight - geo.overlap, `${spec.id}: row gap ${i}`);
  }
  ok(xs.at(-1) + geo.sheetWidth === geo.canvasWidth, `${spec.id}: last column ends on the edge`);
  ok(ys.at(-1) + geo.sheetHeight === geo.canvasHeight, `${spec.id}: last row ends on the edge`);
}

/* 2. a template is ONE page, the assembled poster */
for (const spec of specs) {
  const geo = tarpapelGeometry(spec);
  const proj = tarpapelToProject(spec);
  ok(proj.pages.length === 1, `${spec.id}: opens with ${proj.pages.length} pages, expected 1`);
  const page = proj.pages[0];
  ok(
    page.width === geo.canvasWidth && page.height === geo.canvasHeight,
    `${spec.id}: page ${page.width}×${page.height} ≠ canvas ${geo.canvasWidth}×${geo.canvasHeight}`
  );
  const mmW = geo.canvasWidth / PX_PER_MM;
  const mmH = geo.canvasHeight / PX_PER_MM;
  ok(
    Math.abs(mmW - spec.canvas.widthMm) < 2 && Math.abs(mmH - spec.canvas.heightMm) < 2,
    `${spec.id}: canvas says ${spec.canvas.widthMm}×${spec.canvas.heightMm} mm, grid adds up to ${mmW.toFixed(0)}×${mmH.toFixed(0)} mm`
  );
  ok(page.elements.length === tarpapelCanvasElements(spec).length, `${spec.id}: page lost elements`);
  console.log(
    `${spec.id}: 1 page ${page.width}×${page.height}px = ${mmW.toFixed(0)}×${mmH.toFixed(0)} mm from ${geo.sheets.length} sheets`
  );
}

/* 3. no letter on the glue strip — for every template, the banner included */
const seamBands = (geo) => {
  const bands = new Map();
  for (const sh of geo.sheets) {
    if (sh.col > 0) {
      bands.set(`x${sh.x}`, ['x', sh.x / geo.canvasWidth, (sh.x + geo.overlap) / geo.canvasWidth]);
    }
    if (sh.row > 0) {
      bands.set(`y${sh.y}`, ['y', sh.y / geo.canvasHeight, (sh.y + geo.overlap) / geo.canvasHeight]);
    }
  }
  return [...bands.values()];
};
for (const spec of specs) {
  const geo = tarpapelGeometry(spec);
  const bands = seamBands(geo);
  const hits = [];
  for (const el of tarpapelCanvasElements(spec)) {
    if (el.type !== 'text') continue;
    const x0 = el.x / geo.canvasWidth;
    const x1 = (el.x + el.width) / geo.canvasWidth;
    const y0 = el.y / geo.canvasHeight;
    const y1 = (el.y + el.height) / geo.canvasHeight;
    for (const [axis, b0, b1] of bands) {
      const lo = axis === 'x' ? x0 : y0;
      const hi = axis === 'x' ? x1 : y1;
      if (lo < b1 && hi > b0) hits.push(`${el.name}[${axis}]`);
    }
  }
  console.log(
    `${spec.id}: ${bands.length} seam bands, ${hits.length} text hits${hits.length ? ` — ${hits.join(', ')}` : ''}`
  );
  ok(hits.length === 0, `${spec.id}: type on the glue strip`);
}

/* 4. every asset id resolves to a file that is actually shipped */
for (const spec of specs) {
  for (const el of tarpapelCanvasElements(spec)) {
    if (el.type !== 'image') continue;
    const file = `${ROOT}public/${el.src.replace(/^\.\//, '')}`;
    ok(existsSync(file), `${spec.id}: ${el.alt} → ${el.src} is not in public/`);
  }
}

/* 5. the word wall's cards: 24 of them, none on a seam */
{
  const spec = CHAMPS_TARPAPEL_WORD_WALL;
  const geo = tarpapelGeometry(spec);
  const bands = seamBands(geo);
  const els = tarpapelCanvasElements(spec);
  const plates = els.filter((e) => /^card-\d+-plate$/.test(e.name));
  ok(plates.length === 24, `word wall: ${plates.length} cards, expected 24`);
  let crossing = 0;
  for (const el of plates) {
    const x0 = el.x / geo.canvasWidth;
    const x1 = (el.x + el.width) / geo.canvasWidth;
    const y0 = el.y / geo.canvasHeight;
    const y1 = (el.y + el.height) / geo.canvasHeight;
    for (const [axis, b0, b1] of bands) {
      const lo = axis === 'x' ? x0 : y0;
      const hi = axis === 'x' ? x1 : y1;
      if (lo < b1 && hi > b0) crossing += 1;
    }
  }
  ok(crossing === 0, `word wall: ${crossing} cards straddle a seam`);
  const mmW = ((plates[0].width / geo.canvasWidth) * spec.canvas.widthMm).toFixed(0);
  const mmH = ((plates[0].height / geo.canvasHeight) * spec.canvas.heightMm).toFixed(0);
  console.log('word wall: 24 cards,', `${mmW} × ${mmH} mm on paper`);
}

/* 6. the four-key theme swap still repaints what it should */
{
  const spec = CHAMPS_TARPAPEL_TREE;
  const a = tarpapelCanvasElements(spec);
  const b = tarpapelCanvasElements(withTarpapelTheme(spec, 'local-cultural'));
  const changed = a.filter((el, i) => JSON.stringify(el) !== JSON.stringify(b[i])).map((el) => el.name);
  ok(changed.length > 0, 'theme swap changed nothing');
  console.log('theme swap touched:', changed.join(', '));
}

/* 7. the school's own tarpapels: the same four rules, applied to the whole category
 *
 * These are the eleven posters a Philippine school actually hangs — five banner-scale designs and six
 * notice-board occasions. Every one is drawn at assembled size, so the grid, the
 * seam and the shipped-file rules above apply to them unchanged. What is added here is the failure the
 * old four had: a "photo slot" whose `src` is an empty string, which paints a grey rectangle and
 * prints nothing. */
for (const spec of SCHOOL_TARPAPEL_TEMPLATES) {
  const geo = tarpapelGeometry(spec);
  const proj = tarpapelToProject(spec);
  const page = proj.pages[0];

  ok(proj.pages.length === 1, `${spec.id}: opens with ${proj.pages.length} pages, expected 1`);
  ok(
    page.width === geo.canvasWidth && page.height === geo.canvasHeight,
    `${spec.id}: page ${page.width}×${page.height} is not the assembled canvas ${geo.canvasWidth}×${geo.canvasHeight}`
  );
  const mmW = geo.canvasWidth / PX_PER_MM;
  const mmH = geo.canvasHeight / PX_PER_MM;
  ok(
    Math.abs(mmW - spec.canvas.widthMm) < 2 && Math.abs(mmH - spec.canvas.heightMm) < 2,
    `${spec.id}: canvas says ${spec.canvas.widthMm}×${spec.canvas.heightMm} mm, grid adds up to ${mmW.toFixed(0)}×${mmH.toFixed(0)} mm`
  );

  /* Three ways to say where the glue lands, and they do not agree to the pixel: the spec's nominal
   * band table (a full sheet, no printer margin), the grid geometry above (sheet minus the glue
   * overlap), and the printer's own computation (printable area, margin and centring included). A word
   * has to clear all three, so the gate checks the envelope of them rather than the friendliest one. */
  const envelope = (...lists) => {
    const all = lists.flat().map(([a, b]) => [a, b]).sort((l, r) => l[0] - r[0]);
    const out = [];
    for (const run of all) {
      const last = out[out.length - 1];
      if (last && run[0] <= last[1]) last[1] = Math.max(last[1], run[1]);
      else out.push([run[0], run[1]]);
    }
    return out;
  };
  const nominal = specSeamBands(spec.tiling.orientation, spec.tiling.cols, spec.tiling.rows);
  /* The printer re-centres the design inside its printable area, which can slide a seam a few
   * millimetres either way; half a print margin of slack is cheap insurance on a poster that is
   * taped to a wall and cannot be reprinted on the day. */
  const SLACK = 0.007;
  const bands = [
    ...envelope(nominal.columns, seamBands(geo).filter(([axis]) => axis === 'x').map(([, a, b]) => [a, b]))
      .map(([a, b]) => ['x', Math.max(0, a - SLACK), Math.min(1, b + SLACK)]),
    ...envelope(nominal.rows, seamBands(geo).filter(([axis]) => axis === 'y').map(([, a, b]) => [a, b]))
      .map(([a, b]) => ['y', Math.max(0, a - SLACK), Math.min(1, b + SLACK)]),
  ];
  const elements = tarpapelCanvasElements(spec);

  /* Footer copy should be ready for a long school/venue name without riding the trim. */
  const footerText = spec.layers.filter((layer) => layer.type === 'text' && layer.id.startsWith('footer-'));
  ok(footerText.length > 0, `${spec.id}: has editable footer copy`);
  for (const layer of footerText) {
    ok(
      layer.x >= 0.1 && layer.x + layer.w <= 0.9,
      `${spec.id}/${layer.id}: footer text needs at least 10% horizontal margin on both sides`
    );
  }

  /*
   * A word may cross a seam when a solid card crosses it too. The skill draws the line there: type
   * never straddles the glue bare, because the overlap creeps and the word tears on the wall — but a
   * backing card is a deliberate answer to the same problem, and it is what the banner actually does
   * (the title lockup spans the 3×2 join on purpose, so the two halves cannot drift apart).
   */
  const cards = elements.filter((el) => el.type === 'shape' && el.fillColor && el.width > 0);
  const backed = (el) =>
    cards.some(
      (card) =>
        el.x >= card.x + 8 &&
        el.y >= card.y + 8 &&
        el.x + el.width <= card.x + card.width - 8 &&
        el.y + el.height <= card.y + card.height - 8
    );

  let offPage = 0;
  let empty = 0;
  let missing = 0;
  const hits = [];

  for (const el of elements) {
    const x0 = el.x / geo.canvasWidth;
    const x1 = (el.x + el.width) / geo.canvasWidth;
    const y0 = el.y / geo.canvasHeight;
    const y1 = (el.y + el.height) / geo.canvasHeight;

    if (x0 < -0.001 || y0 < -0.001 || x1 > 1.001 || y1 > 1.001) offPage += 1;

    if (el.type === 'image') {
      if (!el.src) empty += 1;
      else if (!el.src.startsWith('data:') && !existsSync(`${ROOT}public/${el.src.replace(/^\.\//, '')}`)) missing += 1;
    }
    if (el.type !== 'text' && el.type !== 'wordart') continue;
    /* Bare type never crosses a seam; type on a card is the seam's own cover. */
    if (backed(el)) continue;
    for (const [axis, b0, b1] of bands) {
      const lo = axis === 'x' ? x0 : y0;
      const hi = axis === 'x' ? x1 : y1;
      if (lo < b1 - 0.002 && hi > b0 + 0.002) hits.push(`${el.name}[${axis}]`);
    }
  }

  ok(offPage === 0, `${spec.id}: ${offPage} layers fall off the page`);
  ok(empty === 0, `${spec.id}: ${empty} empty image slots (they print as nothing)`);
  ok(missing === 0, `${spec.id}: ${missing} images point at files that are not in public/`);
  ok(hits.length === 0, `${spec.id}: type on the glue strip — ${hits.join(', ')}`);
  console.log(
    `${spec.id}: 1 page ${page.width}×${page.height}px = ${mmW.toFixed(0)}×${mmH.toFixed(0)} mm, ` +
      `${elements.length} layers, ${bands.length} seams, ${hits.length} text hits`
  );
}

/* 8. the four ids the catalogue already shipped must stay put: a school's saved document and the
 * gallery's filter both address them by id. */
for (const id of ['tarpapel-letter-welcome', 'tarpapel-a4-birthday', 'tarpapel-legal-pep', 'tarpapel-tabloid-stage']) {
  ok(SCHOOL_TARPAPEL_TEMPLATES.some((spec) => spec.id === id), `${id} is no longer a tarpapel template`);
}

console.log(fail === 0 ? 'ALL CHECKS PASSED' : `${fail} FAILURES`);
process.exitCode = fail === 0 ? 0 : 1;
