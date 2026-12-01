/**
 * What the editor costs on a small device.
 *
 * The app was built on a desktop and it shows: a page is a thousand CSS pixels of live DOM, every
 * floating bar blurs whatever is behind it, and in the artboard view a twenty-page booklet mounts twenty
 * of those pages at once. None of that is measurable on a workstation, which is why it survived this long.
 *
 * So this gate holds the three decisions that fix it — not the cosmetics, the decisions:
 *
 *   1. **A page you are not looking at is drawn light.** `pageFidelity` is a pure function, so the rule is
 *      checked rather than described: active always full, in view always full, high zoom always full,
 *      otherwise fast. The failure this guards against is the subtle one — a page that is *degraded by
 *      accident*, e.g. the active page slipping into the fast branch because a flag was inverted.
 *
 *   2. **The light page cannot drift from the real one.** It draws pictures through `imageMaskClip` and
 *      `imageFit`, the same helpers the canvas and the exporter use. A fast page that invents its own
 *      sizing would be a second renderer, and a second renderer is where this app's parity bugs come
 *      from. The check reads the source for those calls, not for the words.
 *
 *   3. **A lite device stops paying for blur.** The profile is decided from hardware hints *before* the
 *      first paint, it is stamped on the root so CSS can act on it, and the CSS actually turns
 *      `backdrop-filter` off. All three are needed: a profile nobody applies is a comment.
 *
 * It also holds the *reachability* of the CSS. A rule that names `.backdrop-blur` in the default profile
 * would turn blur off for everybody, which is the opposite mistake and looks identical in a diff.
 *
 *   npm run check:tablet-perf
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const read = (file) => readFileSync(file, 'utf8');
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const fidelity = await server.ssrLoadModule('/src/utils/pageFidelity.ts');
const profile = await server.ssrLoadModule('/src/utils/deviceProfile.ts');
await server.close();

const {
  pageFidelity,
  paintableElements,
  fastPageElements,
  textBars,
  FULL_FIDELITY_ZOOM,
} = fidelity;
const { detectPerformanceProfile, resolvePerformanceProfile, LITE_CORES, LITE_MEMORY_GB, PERF_PROFILE_ATTR, PERF_PROFILE_KEY } =
  profile;

/* ── 1. the rule ───────────────────────────────────────────────────────────────────── */

check(
  'the active page is never degraded',
  pageFidelity({ isActive: true, inView: false, zoom: 0.25 }) === 'full' &&
    pageFidelity({ isActive: true, inView: false, zoom: 1 }) === 'full',
  'an active page drawn light would be the bug this whole mechanism must not introduce'
);
check(
  'a page on screen is never degraded',
  pageFidelity({ isActive: false, inView: true, zoom: 0.25 }) === 'full',
  'in view at 25 % must still be exact — it is the page somebody is looking at'
);
check(
  'an off-screen page at a working zoom is drawn light',
  pageFidelity({ isActive: false, inView: false, zoom: 0.5 }) === 'fast',
  pageFidelity({ isActive: false, inView: false, zoom: 0.5 })
);
check(
  'an off-screen page at reading zoom is drawn in full',
  pageFidelity({ isActive: false, inView: false, zoom: FULL_FIDELITY_ZOOM }) === 'full' &&
    pageFidelity({ isActive: false, inView: false, zoom: 2 }) === 'full',
  'high zoom means somebody is reading it'
);
check(
  'the threshold is a zoom a person can name',
  FULL_FIDELITY_ZOOM > 0.5 && FULL_FIDELITY_ZOOM < 1.5,
  String(FULL_FIDELITY_ZOOM)
);
check(
  'a garbage zoom degrades to full, not to fast',
  pageFidelity({ isActive: false, inView: false, zoom: Number.NaN }) === 'full' &&
    pageFidelity({ isActive: false, inView: false, zoom: Infinity }) === 'full',
  'NaN must fail safe: a blank page is a worse bug than a slow one'
);
check(
  'the whole document at fit-the-page zoom is exactly the case that gets the saving',
  pageFidelity({ isActive: false, inView: false, zoom: 0.31 }) === 'fast',
  'the artboard at 31 % is the common case'
);

/* ── 2. the light page keeps the layout and cannot drift ───────────────────────────── */

const pageEls = [
  { id: 'a', type: 'text', x: 0, y: 0, width: 200, height: 100, text: 'Report', fontSize: 18, color: '#111111' },
  { id: 'b', type: 'text', x: 0, y: 120, width: 200, height: 100, text: '', fontSize: 12 },
  { id: 'c', type: 'image', x: 300, y: 0, width: 200, height: 300, src: '/a.png' },
  { id: 'd', type: 'shape', x: 0, y: 400, width: 100, height: 100 },
  { id: 'e', type: 'connector', x: 0, y: 0, width: 10, height: 10 },
  { id: 'f', type: 'image', x: 0, y: 500, width: 50, height: 50, src: '/b.png', visible: false },
];
const paints = paintableElements(pageEls).map((el) => el.id);
check(
  'connectors and hidden elements are not painted as boxes',
  !paints.includes('e') && !paints.includes('f'),
  paints.join(',')
);
const parts = fastPageElements(pageEls);
check(
  'the fast page keeps the pictures',
  parts.images.map((el) => el.id).join(',') === 'c',
  parts.images.map((el) => el.id).join(',')
);
check(
  'the fast page keeps the text — as bars, not as type',
  parts.text.map((el) => el.id).join(',') === 'a,b',
  parts.text.map((el) => el.id).join(',')
);

const bars = textBars({ width: 200, height: 100, fontSize: 18, text: 'Report' });
check('a text box becomes more than one line', bars.length > 1, `${bars.length} bars`);
check(
  'the bars fit inside the box',
  bars.every((bar) => bar.top >= 0 && bar.top + bar.height <= 100),
  JSON.stringify(bars)
);
check(
  'the last line is shorter than a full one',
  bars.length > 1 && bars[bars.length - 1].fraction < bars[0].fraction,
  JSON.stringify(bars.map((b) => b.fraction))
);
check(
  'bars are deterministic — a page must not shimmer between renders',
  JSON.stringify(textBars({ width: 200, height: 100, fontSize: 18, text: 'Report' })) === JSON.stringify(bars)
);
check(
  'an empty text box still shows it is there',
  textBars({ width: 200, height: 60, fontSize: 14, text: '  ' }).every((bar) => bar.fraction === 0.4),
  'an empty placeholder is a visible box in the real renderer too'
);
check(
  'a tall paragraph does not become a wall of bars',
  textBars({ width: 400, height: 4000, fontSize: 10, text: 'x' }).length <= 24,
  String(textBars({ width: 400, height: 4000, fontSize: 10, text: 'x' }).length)
);

const fastSrc = stripComments(read('src/components/canvas/FastPage.tsx'));
check(
  'the light page uses the shared mask and fit helpers',
  /imageMaskClip\(element\)/.test(fastSrc) && /imageFit\(element\)/.test(fastSrc),
  'a second, private idea of "what shape is this picture" is the bug this avoids'
);
check(
  'the light page cannot receive a pointer',
  /pointerEvents: 'none'/.test(fastSrc) && /aria-hidden/.test(fastSrc),
  'a click must reach the page wrapper, which is what promotes it'
);
check(
  'the light page says so when it is on the canvas',
  /FAST_PAGE_BADGE/.test(fastSrc),
  'a page that looks slightly wrong without saying why is a bug report'
);
check(
  'the light page measures nothing',
  !/getBoundingClientRect|offsetWidth|scrollHeight/.test(fastSrc),
  'a layout read per off-screen page is the cost this removes'
);

/* ── 3. the canvas actually branches ───────────────────────────────────────────────── */

const canvasSrc = stripComments(read('src/components/canvas/PageCanvas.tsx'));
check(
  'the canvas asks for the fidelity',
  /pageFidelity\(\{ isActive: isActivePage/.test(canvasSrc),
  'PageCanvas must compute the profile from the page state'
);
check(
  'the canvas draws the light page in that branch',
  /isFast \? \(/.test(canvasSrc) && /<FastPage/.test(canvasSrc),
  'the decision exists but nothing renders it'
);
check(
  'the canvas promotes a page when it scrolls in',
  // Both halves: the observer has to be *called*, and its result has to reach the decision. Matching the
  // word "inView" passes on `inView: false`, which is the mutation that makes every off-screen page stay
  // light forever — so the assertion is on the binding and on its use.
  /const \[frameRef, frameInView\] = useInView/.test(canvasSrc) &&
    /inView: [^,]*(frameInView|\bzoom)/.test(canvasSrc),
  'the promotion trigger is missing, so every off-screen page would stay light forever'
);
check(
  'the fast page is listed as skipped by the compositor',
  /data-fast=/.test(canvasSrc) && /\[data-page-frame\]\[data-fast='true'\]/.test(read('src/index.css')),
  'content-visibility is what lets the browser skip the box entirely'
);

/* ── 4. the profile ────────────────────────────────────────────────────────────────── */

check(
  'a small touch device gets lite',
  detectPerformanceProfile({ cores: 4, memoryGb: 2, coarsePointer: true }) === 'lite',
  'the school tablet: this is the case the whole change exists for'
);
check(
  'a workstation gets full',
  detectPerformanceProfile({ cores: 16, memoryGb: 32, coarsePointer: false }) === 'full'
);
check(
  'no hints at all does not guess lite',
  detectPerformanceProfile({}) === 'full',
  'Node and a locked-down browser publish nothing; guessing slow would penalise them silently'
);
check(
  'a small desktop still gets lite',
  detectPerformanceProfile({ cores: 2, memoryGb: 16, coarsePointer: false }) === 'lite',
  'a two-core netbook docked to a monitor is still a two-core netbook'
);
check(
  'a big core count beats a mouse pointer',
  detectPerformanceProfile({ cores: 4, memoryGb: 8, coarsePointer: false }) === 'full',
  'four cores and a mouse is a thin laptop, not a tablet'
);
check(
  'the thresholds are named, not magic',
  LITE_CORES > 0 && LITE_MEMORY_GB > 0 && LITE_CORES <= 8,
  `${LITE_CORES} / ${LITE_MEMORY_GB}`
);
check(
  'the preference wins over the hint',
  resolvePerformanceProfile('full', { cores: 2, coarsePointer: true }) === 'full' &&
    resolvePerformanceProfile('lite', { cores: 64, coarsePointer: false }) === 'lite',
  'the person holding the tablet knows more than the hint does'
);
check(
  'auto defers to the hint',
  resolvePerformanceProfile('auto', { cores: 2, coarsePointer: true }) === 'lite'
);

const mainSrc = stripComments(read('src/main.tsx'));
check(
  'the profile is applied before the first paint',
  // Top level, synchronously, at column zero. A deferred call — a `setTimeout`, a `requestIdleCallback`,
  // anything inside a callback — is still "a call to initPerformanceProfile", and is exactly the one frame
  // late that this exists to avoid, so the assertion is on the statement being module-level.
  /^initPerformanceProfile\(\);$/m.test(mainSrc) && !/useEffect|setTimeout/.test(mainSrc),
  'an effect would run one frame late — one frame of the cost, on the device least able to pay it'
);
check(
  'the profile is stamped on the root so CSS can read it',
  /setAttribute\(PERF_PROFILE_ATTR/.test(stripComments(read('src/utils/deviceProfile.ts'))),
  'a value nobody writes is a value CSS cannot read'
);

const css = read('src/index.css');
check(
  'the CSS keys off the same attribute the code writes',
  css.includes(`html[data-sp-perf='lite']`),
  `expected html[${PERF_PROFILE_ATTR}='lite']`
);
check(
  'lite turns the blur off',
  /html\[data-sp-perf='lite'\] \.backdrop-blur[^{]*\{[^}]*backdrop-filter: none !important/.test(css),
  'the blur is the whole point of the lite profile'
);
check(
  'the blur rule covers every blur utility the app uses',
  ['xs', 'sm', 'md'].every((size) =>
    new RegExp(`html\\[data-sp-perf='lite'\\] \\.backdrop-blur-${size}`).test(css)
  ),
  'a utility left out is a bar that still blurs on a tablet'
);
check(
  'nothing turns the blur off for everybody',
  // A bare `.backdrop-blur { backdrop-filter: none }` would disable the effect on every device.
  !/^\s*\.backdrop-blur\s*\{[^}]*backdrop-filter:\s*none/m.test(css),
  'the rule leaked out of the lite profile'
);
check(
  'the profile has a saved home',
  /studiopress\./.test(PERF_PROFILE_KEY) && /localStorage/.test(stripComments(read('src/utils/deviceProfile.ts'))),
  PERF_PROFILE_KEY
);

/* ── 5. it is offered to the person holding the tablet ─────────────────────────────── */

const settingsSrc = stripComments(read('src/components/workspace/DesignerSettingsPanel.tsx'));
check(
  'Settings offers the three choices',
  /'auto', 'full', 'lite'/.test(settingsSrc),
  'a profile nobody can override is a decision made for them'
);
check(
  'Settings shows the evidence for the automatic choice',
  /readDeviceHints/.test(settingsSrc) && /cores/.test(settingsSrc),
  '"Auto" without the reason is indistinguishable from a bug'
);
check(
  'choosing a profile applies it immediately',
  /applyPerformanceProfile\(/.test(settingsSrc),
  'writing the preference without applying it needs a reload to take effect'
);

/* ── report ────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n✗ check:tablet-perf — ${failures.length} failure(s), ${passed} passed\n`);
  for (const failure of failures) console.log(`  · ${failure}`);
  process.exit(1);
}
console.log(`✓ check:tablet-perf — ${passed} checks`);
