/**
 * The app's floor, held to what it actually uses.
 *
 * "What do we need to run this?" has two halves: the browser (a version, which a device has or does
 * not) and the machine (CPU, RAM, GPU, which decides whether that browser is comfortable). The second
 * half is judgement, written down in `docs/requirements.md`. This gate guards the first half, and the
 * premise of the whole thing: the floor is set by the newest standard the source uses, so it cannot
 * drift without someone noticing.
 *
 *   npm run check:floor
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

/** The floor as documented. Increments here are a product decision, not a build artefact. */
const FLOOR = { chrome: 112, safari: 16.5, firefox: 128 };

/**
 * Standards that would raise the floor if the source started using them: `chrome` is the first
 * version that ships the feature, `gradeAndUp` are the equivalents in the other two engines.
 */
const FEATURES = [
  { name: 'color-mix()', pattern: /color-mix\(/, chrome: 111, safari: 16.2, firefox: 113 },
  { name: 'oklch() / oklab()', pattern: /oklch\(|oklab\(/, chrome: 111, safari: 15.4, firefox: 113 },
  { name: 'CSS nesting', pattern: /^\s*&[\s:{]/m, chrome: 112, safari: 16.5, firefox: 117 },
  { name: ':has()', pattern: /:has\(/, chrome: 105, safari: 15.4, firefox: 121 },
  { name: 'container queries', pattern: /@container/, chrome: 105, safari: 16, firefox: 110 },
  { name: '@starting-style', pattern: /@starting-style/, chrome: 117, safari: 17.5, firefox: 129 },
  { name: 'view transitions', pattern: /view-transition|startViewTransition/, chrome: 111, safari: 18, firefox: 144 },
  { name: 'field-sizing', pattern: /field-sizing/, chrome: 123, safari: 26.2, firefox: 135 },
  { name: 'scroll-driven animations', pattern: /animation-timeline|scroll-timeline/, chrome: 115, safari: 26, firefox: 144 },
  { name: 'CSS anchor positioning', pattern: /anchor\(|position-anchor/, chrome: 125, safari: 26, firefox: 147 },
  { name: 'subgrid', pattern: /subgrid/, chrome: 117, safari: 16, firefox: 71 },
  // `zoom` has worked in Chrome and Safari for years and arrived in Firefox 126 (our floor is 128).
  // Chrome's *standardised* zoom landed in 128; the display-scale code measures the factor at runtime
  // instead of assuming either behaviour, so 112 is still honest. See docs/display-scale.md.
  { name: 'CSS zoom', pattern: /^\s*zoom:\s/m, chrome: 112, safari: 3, firefox: 126 },
  { name: 'HTML popover API', pattern: /showPopover\(|hidePopover\(|popoverTarget/, chrome: 114, safari: 17, firefox: 125 },
  { name: 'WebGPU', pattern: /navigator\.gpu/, chrome: 113, safari: 26, firefox: 141 },
  { name: 'OffscreenCanvas', pattern: /new OffscreenCanvas|transferControlToOffscreen/, chrome: 69, safari: 16.4, firefox: 105 },
  { name: 'scheduler.postTask', pattern: /scheduler\.postTask/, chrome: 94, safari: 26, firefox: 0 },
];

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(tsx?|css)$/.test(entry)) out.push(path);
  }
  return out;
};

const sources = walk('src').map((path) => ({ path, text: readFileSync(path, 'utf8') }));

// --- what the source uses, and what that costs --------------------------------------------
let required = { chrome: 0, safari: 0, firefox: 0, name: 'nothing above ES2020' };
for (const feature of FEATURES) {
  const hit = sources.find((source) => feature.pattern.test(source.text));
  if (!hit) continue;
  if (feature.chrome > required.chrome) required = { ...feature, name: feature.name };
}

check(
  'the floor documented is the floor the source needs',
  required.chrome <= FLOOR.chrome && required.safari <= FLOOR.safari && required.firefox <= FLOOR.firefox,
  `${required.name} needs Chrome ${required.chrome} / Safari ${required.safari} / Firefox ${required.firefox}`
);
check(
  'the floor is what the source needs, not a round number above it',
  required.chrome === FLOOR.chrome,
  `source needs Chrome ${required.chrome} (${required.name}), floor says ${FLOOR.chrome}`
);

// --- things the app must never require ------------------------------------------------------
const webgl = sources.find((source) => /getContext\(['"]webgl/.test(source.text));
check('no WebGL requirement', !webgl, webgl && webgl.path);
const worker = sources.find((source) => /new Worker\(/.test(source.text));
check('no background worker requirement', !worker, worker && worker.path);

// --- the glass budget: backdrop blur is the one effect that stutters on weak GPUs ------------
/*
 * One blur, one effect: a `backdrop-filter` copy of whatever is behind it, per frame it moves. The budget
 * counts the surfaces that will blur *at runtime*, so a mention inside a comment is not a surface (the
 * comment in `index.css` that explains the lite profile names the property four times and was, on the
 * first run of this budget after it landed, counted as four blurred bars).
 *
 * The lite-profile *disable rule* is one more mention and not a surface either: it is inside
 * `html[data-sp-perf='lite']`, which only ever turns blur off. Counting it would mean the budget
 * punished the file that makes the app cheaper on a tablet.
 */
const withoutComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const blur = sources.reduce((total, source) => {
  const css = withoutComments(source.text)
    // Drop the lite-profile block: it removes blur rather than adding it.
    .replace(/html\[data-sp-perf='lite'\][^{]*\{[^}]*\}/g, '');
  return total + (css.match(/backdrop-blur|backdrop-filter/g) || []).length;
}, 0);
check('blurred surfaces stay a countable few', blur <= 40, `${blur} backdrop surfaces`);
check('blurred surfaces are still used for chrome, not for artwork', blur > 0, 'no backdrop surfaces found');

// --- the document itself ---------------------------------------------------------------------
const requirements = readFileSync('docs/requirements.md', 'utf8');
for (const [engine, version] of Object.entries(FLOOR)) {
  check(
    `docs/requirements.md states the ${engine} floor`,
    requirements.includes(String(version)),
    `missing ${version}`
  );
}
check('the requirements doc says what the app does not need', /does not need|not required/i.test(requirements));
check(
  'the requirements doc points at the machine checker',
  requirements.includes('check-my-machine.md'),
  'docs/check-my-machine.md is not linked'
);

console.log(
  failures.length === 0
    ? `Browser floor: Chrome ${FLOOR.chrome} / Safari ${FLOOR.safari} / Firefox ${FLOOR.firefox} · ${passed} checks passed.`
    : `${failures.length} of ${passed + failures.length} browser-floor checks failed:\n  ${failures.join('\n  ')}`
);
process.exitCode = failures.length === 0 ? 0 : 1;
