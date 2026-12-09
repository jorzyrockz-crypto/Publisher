#!/usr/bin/env node
/**
 * Grid-snap and tarpapel-sheet gate.
 *
 * Two switches that used to be decorative: `snapToGrid` was stored, shown in two panels and never read by a
 * single drag, and a tarpapel's ruler read in inches while the poster is assembled out of A4 sheets. Both are
 * behaviour, so both are tested as behaviour — through the same functions the editor calls.
 */
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { calculateSnap } = await server.ssrLoadModule('/src/utils/snapping.ts');
const { sheetTicks } = await server.ssrLoadModule('/src/components/canvas/Ruler.tsx');
const printUtils = await server.ssrLoadModule('/src/utils/printUtils.ts');
await server.close();

let passed = 0;
const fail = [];
const check = (name, cond, detail = '') => {
  if (cond) passed += 1;
  else fail.push(`${name}${detail ? ` — ${detail}` : ''}`);
};

const page = (w, h, m = 48) => ({
  width: w,
  height: h,
  margins: { top: m, right: m, bottom: m, left: m },
  guides: [],
  elements: [],
});

/* ---- 1. the grid candidate ------------------------------------------------------------- */
const letter = page(1056, 816);
/*
 * The options are one object now (`{ excludeIds, grid, alt }`), and the grid travels inside it, so a call site
 * cannot silently forget the exclusion set by passing one argument too many. `excludeIds: ['e']` is the old
 * `currentElementId` — the dragged box — kept explicit rather than assumed.
 */
const O = { excludeIds: ['e'] };
const off = calculateSnap('e', 290, 200, 100, 50, letter, false, false, 6, O);
check('grid off: no snapping', off.x === 290, `x=${off.x}`);

const on = calculateSnap('e', 290, 200, 100, 50, letter, false, false, 6, { ...O, grid: { step: 48 } });
check('grid on: left edge lands on the nearest line', on.x === 288, `x=${on.x}`);
check('grid on: reports the line it snapped to', on.verticalGuide === 288, `guide=${on.verticalGuide}`);

const far = calculateSnap('e', 350, 200, 100, 50, letter, false, false, 6, { ...O, grid: { step: 48 } });
check('grid on: no pull beyond the threshold', far.x === 350, `x=${far.x}`);

// The centre snaps too — and only the centre, so the box keeps its own width around the line.
// x=488, width 80: centre is 528 (a grid line), both edges are 8 px from one — outside the 6 px pull.
const centred = calculateSnap('e', 488, 200, 80, 50, letter, false, false, 6, { ...O, grid: { step: 48 } });
check('grid on: centre edge snaps', centred.x === 488 && centred.verticalGuide === 528,
  `x=${centred.x} guide=${centred.verticalGuide}`);

// A guide must beat a grid line that is further away.
const withGuide = {
  ...letter,
  guides: [{ id: 'g1', orientation: 'vertical', position: 291 }],
};
const guideWins = calculateSnap('e', 290, 200, 100, 50, withGuide, true, false, 6, { ...O, grid: { step: 48 } });
check('guides win when closer', guideWins.x === 291, `x=${guideWins.x}`);

// Step 0 / negative step must not divide by zero or snap everything.
const bad = calculateSnap('e', 290, 200, 100, 50, letter, false, false, 6, { ...O, grid: { step: 0 } });
check('zero step is ignored', bad.x === 290, `x=${bad.x}`);

/* ---- 2. tarpapel `auto` resolves to A4 sheets -------------------------------------------- */
const bannerPage = {
  width: 1920, height: 768, pxPerInch: 48, elements: [],
  margins: { top: 24, right: 24, bottom: 24, left: 24 },
};
const base = { ...printUtils.DEFAULT_PRINT_SETTINGS, printMode: 'tarpapel', sheetOrientation: 'landscape', tarpapelCols: 3, tarpapelRows: 2 };
const auto = printUtils.computeTarpapelMetrics(bannerPage, { ...base, paperSize: 'auto' });
const a4 = printUtils.computeTarpapelMetrics(bannerPage, { ...base, paperSize: 'a4' });
check('tarpapel auto === a4', auto.totalPosterWIn === a4.totalPosterWIn && auto.totalPosterHIn === a4.totalPosterHIn,
  `${auto.totalPosterWIn}×${auto.totalPosterHIn} vs ${a4.totalPosterWIn}×${a4.totalPosterHIn}`);
check('tarpapel auto is not "one giant sheet"', auto.totalPosterWIn < 40, `${auto.totalPosterWIn}in wide`);

/* ---- 3. the ruler reads in sheets, on the printer's seams --------------------------------- */
// 3 sheets across a 900 design px page, page starts 100 layout px into the track, 1 layout px per design px.
const three = sheetTicks(1000, 100, 900, { sheetSize: 300, count: 3 }, 1);
const majors = three.filter((t) => t.major);
check('a major tick per sheet boundary', majors.length === 4, `${majors.length} majors`);
check('first sheet labelled S1', majors[0]?.label === 'S1', `label=${majors[0]?.label}`);
check('the closing edge is not labelled as a fourth sheet', majors[3]?.label === undefined, `label=${majors[3]?.label}`);
check('labels number the sheets, not the seams', majors.map((t) => t.label).join(',') === 'S1,S2,S3,', majors.map((t) => t.label).join(','));
check('nothing outside the paper', three.every((t) => t.position >= 100 - 0.5 && t.position <= 1000 + 0.5));
check('quarter-sheet minors exist', three.filter((t) => !t.major).length >= 6, `${three.filter((t) => !t.major).length} minors`);

// THE BUG THIS GATE EXISTS FOR: the seams are not an even split of the page.
const uneven = sheetTicks(1000, 100, 900, { sheetSize: 300, count: 3, seams: [200, 500] }, 1);
const unevenMajors = uneven.filter((t) => t.major).map((t) => Math.round(t.position - 100));
check('majors land on the given seams, not an even split', unevenMajors.join(',') === '0,200,500,900', unevenMajors.join(','));
check('an even split would have been wrong', unevenMajors.includes(300) === false && unevenMajors.includes(600) === false);

// A wrong-length seam array must not silently misplace ticks — fall back to the even split.
const ragged = sheetTicks(1000, 100, 900, { sheetSize: 300, count: 3, seams: [200] }, 1);
check('a malformed seam list falls back to an even split',
  ragged.filter((t) => t.major).map((t) => Math.round(t.position - 100)).join(',') === '0,300,600,900',
  ragged.filter((t) => t.major).map((t) => Math.round(t.position - 100)).join(','));

// Degenerate input must not throw or loop.
check('zero sheets is empty', sheetTicks(1000, 100, 900, { sheetSize: 0, count: 0 }, 1).length === 0);
check('zero track is empty', sheetTicks(0, 0, 0, { sheetSize: 300, count: 3 }, 1).length === 0);

/* ---- 3b. the geometry the canvas actually uses ------------------------------------------- */
// A real template: the fitted, centred, overlapping mosaic puts its first seam where an even split does not.
const storyPoster = await (async () => {
  const { TEMPLATE_DEFINITIONS } = await (async () => {
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
    const mods = await vite.ssrLoadModule('/src/constants/templates.ts');
    const printUtils = await vite.ssrLoadModule('/src/utils/printUtils.ts');
    await vite.close();
    return { TEMPLATE_DEFINITIONS: mods.TEMPLATE_DEFINITIONS, printUtils };
  })();
  const t = TEMPLATE_DEFINITIONS.find((x) => /Reading Corner Storytime Poster/i.test(x.name));
  const page = t.project.pages[0];
  const settings = { ...printUtils.DEFAULT_PRINT_SETTINGS, printMode: 'tarpapel', tarpapelCols: 3, tarpapelRows: 2 };
  return { page, settings, geo: printUtils.computeTarpapelSheetGeometry(page, settings) };
})();
const { page: spPage, geo: spGeo } = storyPoster;
check('geometry has cols − 1 seams', spGeo.seamXs.length === spGeo.cols - 1, `${spGeo.seamXs.length} seams`);
check('geometry seams are ordered and inside the page',
  spGeo.seamXs.every((v, i) => v > 0 && v < spPage.width && (i === 0 || v > spGeo.seamXs[i - 1])),
  spGeo.seamXs.map((v) => Math.round(v)).join(','));
const evenSplit = [1, 2].map((c) => (spPage.width * c) / spGeo.cols);
check('the printer\'s seam differs from an even split (the 2.6 cm bug)',
  spGeo.seamXs.some((v, i) => Math.abs(v - evenSplit[i]) > 8),
  `seams ${spGeo.seamXs.map((v) => Math.round(v))} vs even ${evenSplit.map((v) => Math.round(v))}`);

// Fed through the ruler, the majors come back out as those very seams.
const realTicks = sheetTicks(spPage.width + 400, 100, spPage.width, { sheetSize: spGeo.tileWidthPx, count: spGeo.cols, seams: spGeo.seamXs }, 1)
  .filter((t) => t.major)
  .map((t) => Math.round(t.position - 100));
check('the ruler ticks the real seams',
  realTicks.join(',') === [0, ...spGeo.seamXs.map((v) => Math.round(v)), spPage.width].join(','),
  realTicks.join(','));

// CanvasArea must feed the geometry, not an even division.
const areaSrc = readFileSync(new URL('../src/components/canvas/CanvasArea.tsx', import.meta.url), 'utf8');
check('CanvasArea uses the shared geometry', /computeTarpapelSheetGeometry/.test(areaSrc));
check('CanvasArea no longer divides the page evenly', !/width: activePage\.width \/ Math\.max\(1, metrics\.cols\)/.test(areaSrc));
check('CanvasArea passes the seams to the ruler', /seams: g\.seamXs/.test(areaSrc) && /seams: g\.seamYs/.test(areaSrc));

// The overlay must use the same numbers, or the ticks and the dashed tiles disagree again.
const pageSrc = readFileSync(new URL('../src/components/canvas/PageCanvas.tsx', import.meta.url), 'utf8');
check('the overlay uses the shared geometry', /computeTarpapelSheetGeometry\(targetPage/.test(pageSrc));

/* ---- 4. the switch reaches the drag path (source) --------------------------------------- */
import { readFileSync } from 'node:fs';
const canvasSrc = readFileSync(new URL('../src/components/canvas/PageCanvas.tsx', import.meta.url), 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const code = strip(canvasSrc);
check('PageCanvas reads snapToGrid', /snapToGrid,/.test(code) || /\bsnapToGrid\b/.test(code));
check('the grid reaches calculateSnap', /grid:\s*snapToGrid\s*\?\s*\{\s*step: gridStep\s*\}\s*:\s*null/.test(code));
check('the overlay draws the same step', /data-grid-step=\{gridStep\}/.test(code));

// Resize snapping lives in SelectionBox and has to be wired from the same switch.
const selectionSrc = strip(readFileSync(new URL('../src/components/canvas/SelectionBox.tsx', import.meta.url), 'utf8'));
check('resize takes a grid step', /gridStep\?\s*:\s*number \| null/.test(selectionSrc));
check('resize quantises the east edge', /handle\.includes\('e'\)\) nextW = Math\.max\(20, snap\(nextX \+ nextW\) - nextX\)/.test(selectionSrc));
check('resize quantises the west edge', /const left = Math\.min\(snap\(nextX\), right - 20\)/.test(selectionSrc));
check('resize quantises the south edge', /handle\.includes\('s'\)\) nextH = Math\.max\(10, snap\(nextY \+ nextH\) - nextY\)/.test(selectionSrc));
check('resize quantises the north edge', /const top = Math\.min\(snap\(nextY\), bottom - 10\)/.test(selectionSrc));
check('the canvas passes the grid to resize', /gridStep=\{snapToGrid \? gridStep : null\}/.test(code));

const editSrc = strip(readFileSync(new URL('../src/components/workspace/DesignerEditPanel.tsx', import.meta.url), 'utf8'));
check('snap pill shows its true state', /pill\(snapToGuides && snapToGrid\)/.test(editSrc));
check('snap pill does not conflate the two', !/pill\(snapToGuides \|\| snapToGrid\)/.test(editSrc));

if (fail.length) {
  console.log(`\nGrid & sheets: ${fail.length} check(s) failed.\n`);
  for (const f of fail) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`\nGrid & sheets: ${passed} checks passed — the switch snaps, and a tarpapel reads in sheets.`);
