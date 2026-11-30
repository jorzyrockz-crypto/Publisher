/**
 * The rulers measure the paper.
 *
 * Two things went wrong here and both are the kind you only notice by measuring a screenshot:
 *
 *   1. **The origin was a hardcoded 40 px**, so zero sat wherever the fixed strip happened to be. On a
 *      75 % Letter page the ruler's `0"` was 184 px — 2.56 inches — left of the paper, and the error grew
 *      with zoom because the offset did not scale.
 *   2. **The inch was hardcoded to 96 design px**, which is paper's resolution. A tarpaulin is authored at
 *      48 px per printed inch, so on a banner every tick labelled `1"` was really two inches.
 *
 * This gate pins the tick ladder (pure arithmetic, no DOM) and pins the wiring (source-level, because the
 * origin has to come from a measured rect and that cannot be faked in Node).
 *
 *   npm run check:rulers
 */
import { createServer } from 'vite';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const ruler = await server.ssrLoadModule('/src/components/canvas/Ruler.tsx');
const { rulerTicks, formatInches } = ruler;
await server.close();

/* ── the labels are exact fractions of an inch ─────────────────────────────────────── */

check('an inch is written as a quote', formatInches(1) === '1"', formatInches(1));
check('a half inch is a fraction glyph', formatInches(0.5) === '½"', formatInches(0.5));
check('a quarter is a fraction glyph', formatInches(0.25) === '¼"', formatInches(0.25));
check('three eighths is a fraction glyph', formatInches(0.375) === '⅜"', formatInches(0.375));
check('twelve inches is a foot', formatInches(12) === "1'", formatInches(12));
check('twenty-four inches is two feet', formatInches(24) === "2'", formatInches(24));
check('zero is not blank', formatInches(0) === '0"', formatInches(0));

/* ── paper: an inch is 96 design px, labelled every inch when there is room ───────── */

const letter = rulerTicks(816, 96, 1); // 8.5 × 11 in at 100 %
const letterLabels = letter.filter((t) => t.label !== undefined).map((t) => t.label);
check(
  'a letter page labels every inch at 100 %',
  JSON.stringify(letterLabels) === JSON.stringify(['0"', '1"', '2"', '3"', '4"', '5"', '6"', '7"', '8"']),
  JSON.stringify(letterLabels)
);
check(
  'the ticks are spaced one inch apart, in design px',
  letter
    .filter((t) => t.major)
    .every((t, i) => i === 0 || Math.abs(t.position - letter.filter((x) => x.major)[i - 1].position - 96) < 1e-6),
  JSON.stringify(letter.filter((t) => t.major).map((t) => t.position))
);
check(
  'no tick falls outside the page',
  letter.every((t) => t.position <= 816 + 0.5),
  JSON.stringify(letter.at(-1))
);

/* ── the ladder climbs when the labels would collide ──────────────────────────────── */

const zoomedOut = rulerTicks(816, 96, 0.25);
const zoomedOutLabels = zoomedOut.filter((t) => t.label !== undefined);
check(
  'zoomed out, the labels thin out instead of smudging',
  zoomedOutLabels.length < letterLabels.length && zoomedOutLabels.length >= 3,
  `${zoomedOutLabels.length} labels at 25 % vs ${letterLabels.length} at 100 %`
);
const gapOK = zoomedOutLabels.every(
  (t, i) => i === 0 || (t.position - zoomedOutLabels[i - 1].position) * 0.25 >= 56 - 1e-6
);
check('every label keeps its distance at 25 %', gapOK, JSON.stringify(zoomedOutLabels.map((t) => t.label)));

/* ── banner: the page's own resolution decides what an inch is ────────────────────── */

const banner = rulerTicks(4608, 48, 0.2); // a 4 × 8 ft tarpaulin, fitted
const bannerLabels = banner.filter((t) => t.label !== undefined).map((t) => t.label);
check(
  'a 4 ft banner labels whole feet',
  bannerLabels.includes(`1'`) && bannerLabels.includes(`2'`) && bannerLabels.includes(`3'`),
  JSON.stringify(bannerLabels)
);
check(
  'a banner tick is a foot of design px, not an inch',
  // 48 px/in × 12 = 576 design px per foot
  banner.filter((t) => t.major).every((t, i, all) => i === 0 || Math.abs(t.position - all[i - 1].position - 576) < 1e-6),
  JSON.stringify(banner.filter((t) => t.major).map((t) => t.position).slice(0, 4))
);
check(
  'the 96 constant is not used for a banner',
  banner.filter((t) => t.major)[1]?.position !== 96,
  'a banner is 48 px per inch, so 96 px is two inches'
);

/* ── a ruler can never explode ───────────────────────────────────────────────────── */

check('a nonsensical resolution is treated as paper', rulerTicks(816, 0, 1).length > 0);
check('a degenerate scale still returns something finite', rulerTicks(816, 96, 0.0001).length <= 4000);

/* ── the wiring: origin measured, inch from the page ─────────────────────────────── */

const area = (await import('node:fs')).readFileSync('src/components/canvas/CanvasArea.tsx', 'utf8');
const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const rulerSrc = stripComments((await import('node:fs')).readFileSync('src/components/canvas/Ruler.tsx', 'utf8'));

check(
  'the hardcoded 40px ruler offsets are gone',
  !/marginLeft: '40px'/.test(area) && !/marginTop: '40px'/.test(area),
  'a fixed strip offset is what put zero 2.5 inches off the paper'
);
check(
  'the ruler hardcodes 96 design px per inch nowhere',
  !/step\s*=\s*96/.test(rulerSrc),
  'the inch has to come from the page'
);
// Passing the measurement into the ruler, not merely computing one: a check that greps for `originX`
// anywhere passes even when the component is handed a constant, which is the bug this is about.
const measuredIntoHorizontal = area.match(/<HorizontalRuler[\s\S]*?\/>/)?.[0] ?? '';
const measuredIntoVertical = area.match(/<VerticalRuler[\s\S]*?\/>/)?.[0] ?? '';

check(
  'the horizontal ruler is handed the measured origin',
  /origin=\{rulerOrigin\.x\}/.test(measuredIntoHorizontal),
  measuredIntoHorizontal.slice(0, 160)
);
check(
  'the vertical ruler is handed the measured origin',
  /origin=\{rulerOrigin\.y\}/.test(measuredIntoVertical),
  measuredIntoVertical.slice(0, 160)
);
check(
  'neither ruler is handed a constant offset',
  !/origin=\{\s*\d/.test(area),
  'a constant origin is the original bug wearing a variable name'
);
check(
  'the origin is measured against the real rects',
  /getBoundingClientRect\(\)/.test(area) && /data-paper-active/.test(area),
  'measure the paper, not the pasteboard'
);
check(
  'both rulers read the resolution of the page they are drawing',
  (area.match(/pxPerInch=\{pxPerInchFor\(activePage\)\}/g) ?? []).length === 2,
  'pxPerInchFor is the only correct conversion (docs/tarpaulin.md)'
);
check(
  'the ruler follows a scroll',
  /addEventListener\('scroll'/.test(area) && /data-ruler="horizontal"/.test(rulerSrc),
  'a ruler measured once is a ruler that is right once'
);
check(
  'the origin is re-measured when the zoom or the view changes',
  /measureRulers\(\)[\s\S]{0,240}zoom[\s\S]{0,120}viewMode/.test(area),
  'the offset has to scale with the paper'
);
check(
  'the strip carries the unit it is drawing',
  /pxPerInchFor\(activePage\) < 96 \? 'ft' : 'in'/.test(area),
  'a banner reads in feet, paper in inches'
);

if (failures.length) {
  console.log(`\nRulers: ${failures.length} check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`\nRulers: ${passed} checks passed — the ruler measures the paper, at the page's own resolution.\n`);
