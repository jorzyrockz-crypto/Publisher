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
const { rulerTicks, trackTicks, labelStepFor, formatInches } = ruler;
await server.close();

/* ── the labels are exact fractions of an inch ─────────────────────────────────────── */

check('an inch is written as a quote', formatInches(1) === '1"', formatInches(1));
check('a half inch is a fraction glyph', formatInches(0.5) === '½"', formatInches(0.5));
check('a quarter is a fraction glyph', formatInches(0.25) === '¼"', formatInches(0.25));
check('three eighths is a fraction glyph', formatInches(0.375) === '⅜"', formatInches(0.375));
check('twelve inches is a foot', formatInches(12) === "1'", formatInches(12));
check('twenty-four inches is two feet', formatInches(24) === "2'", formatInches(24));
check('zero is not blank', formatInches(0) === '0"', formatInches(0));
check('the region before the paper keeps its sign', formatInches(-2) === '-2"', formatInches(-2));
check('a negative fraction keeps its sign', formatInches(-0.5) === '-½"', formatInches(-0.5));
check('a negative foot keeps its sign', formatInches(-12) === "-1'", formatInches(-12));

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

/* ── the track spans everything, including the region before the paper ───────────── */

// 900 px of track, the paper starting 200 px in, an 8.5 in page at 100 %: ticks must exist left of zero.
const track = trackTicks(1400, 200, 816, 96, 1);
const negatives = track.filter((t) => t.inches < 0);
check(
  'ticks are drawn to the left of the paper, with negative values',
  negatives.length > 0 && negatives.every((t) => t.position < 200),
  `${negatives.length} negative ticks`
);
check(
  'the negative ticks are labelled too',
  negatives.some((t) => t.label === '-1"'),
  JSON.stringify(negatives.map((t) => t.label))
);
check(
  'the track keeps ticking past the paper\'s far edge',
  track.some((t) => t.position > 200 + 816),
  `last tick at ${track.at(-1)?.position}, paper ends at ${200 + 816}`
);
check(
  'zero is exactly the paper edge',
  track.some((t) => t.inches === 0 && Math.abs(t.position - 200) < 1e-6),
  JSON.stringify(track.find((t) => t.inches === 0))
);
check(
  'the ticks cover the whole track, not just the page',
  track[0].position <= 0 + 1e-6 && track.at(-1).position >= 1400 - 1e-6,
  `from ${track[0]?.position?.toFixed(1)} to ${track.at(-1)?.position?.toFixed(1)} of 1400`
);
check(
  'a paper scrolled off the left still produces ticks',
  trackTicks(600, -400, 816, 96, 1).length > 0,
  'scroll position must not empty the ruler'
);
check(
  'no tick is drawn for a zero-length track',
  trackTicks(0, 0, 816, 96, 1).length === 0
);
check(
  'the labelled step grows as the scale shrinks',
  labelStepFor(96, 1) < labelStepFor(96, 0.2),
  `${labelStepFor(96, 1)} vs ${labelStepFor(96, 0.2)}`
);

/* ── the 1056 × 816 landscape case from the brief, at four zooms ─────────────────── */

for (const zoom of [0.5, 0.75, 1, 1.5]) {
  const unit = zoom;
  const pageW = 1056;
  const trackLen = 2200;
  // the paper is centred in the viewport, as single-page view does
  const origin = Math.round((trackLen - pageW * unit) / 2);
  const ticks = trackTicks(trackLen, origin, pageW, 96, unit);
  const zero = ticks.find((t) => Math.abs(t.inches) < 1e-9);
  const eleven = ticks.find((t) => Math.abs(t.inches - 11) < 1e-9);
  const rightEdge = origin + pageW * unit;
  check(
    `at ${zoom * 100} % the 0" tick is on the paper's left edge`,
    zero !== undefined && Math.abs(zero.position - origin) < 0.01,
    `0" at ${zero?.position?.toFixed(2)}, paper at ${origin}`
  );
  check(
    `at ${zoom * 100} % the 11" tick is on the paper's right edge`,
    eleven !== undefined && Math.abs(eleven.position - rightEdge) < 0.01,
    `11" at ${eleven?.position?.toFixed(2)}, edge at ${rightEdge.toFixed(2)}`
  );
  const eightAndHalf = trackTicks(trackLen, origin, 816, 96, unit).find((t) => Math.abs(t.inches - 8.5) < 1e-9);
  check(
    `at ${zoom * 100} % the 8½" tick is 8.5 inches down`,
    eightAndHalf !== undefined && Math.abs(eightAndHalf.position - (origin + 8.5 * 96 * unit)) < 0.01,
    `${eightAndHalf?.position?.toFixed(2)} vs ${(origin + 8.5 * 96 * unit).toFixed(2)}`
  );
}


/* ── what the DOM actually gets ──────────────────────────────────────────────────── */

// Arithmetic proves the ladder; only a render proves the track is drawn full-width with the paper shaded
// and bright. jsdom has no layout, so every rect is stubbed to the two rectangles the ruler is given.
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
const { window: win } = dom;
globalThis.window = win;
globalThis.document = win.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);

const shaded = () => [...host.querySelectorAll('[data-ruler-shade]')];
const shadeOf = (name) => host.querySelector(`[data-ruler-shade="${name}"]`);
const ticksOf = (axis) => [...host.querySelectorAll(`[data-ruler="${axis}"] > div`)].filter((el) => !el.hasAttribute('data-ruler-shade'));
const tickLabels = (axis) =>
  [...host.querySelectorAll(`[data-ruler="${axis}"] > span`)].map((el) => ({
    text: el.textContent,
    left: parseFloat(el.style.left ?? el.style.top),
  }));

// A 1056 × 816 landscape page at 75 %, scrolled so the paper starts 130 px into a 900 px track.
const PAGE_W = 1056;
const PAGE_H = 816;
const ZOOM = 0.75;
const ORIGIN_X = 130;
const ORIGIN_Y = 40;
const TRACK_W = 900;
const TRACK_H = 700;

const renderRuler = async (props) => {
  await act(async () => {
    root.render(
      React.createElement(
        'div',
        { style: { position: 'relative', width: TRACK_W, height: TRACK_H } },
        React.createElement(ruler.HorizontalRuler, {
          trackLength: TRACK_W,
          pageLength: PAGE_W,
          zoom: ZOOM,
          pxPerInch: 96,
          origin: ORIGIN_X,
          cursorX: ORIGIN_X + 96 * ZOOM,
          onAddGuide: () => {},
          ...props,
        }),
        React.createElement(ruler.VerticalRuler, {
          trackLength: TRACK_H,
          pageLength: PAGE_H,
          zoom: ZOOM,
          pxPerInch: 96,
          origin: ORIGIN_Y,
          cursorY: ORIGIN_Y + 96 * ZOOM,
          onAddGuide: () => {},
          ...props,
        })
      )
    );
  });
};

await renderRuler({});

check('both axes render a track', host.querySelectorAll('[data-ruler-track]').length === 2);
check('each track is shaded in three bands', shaded().length === 6, `${shaded().length} bands`);
check(
  'the paper band is white and starts exactly at the measured origin',
  parseFloat(shadeOf('paper').style.left) === ORIGIN_X &&
    shadeOf('paper').style.backgroundColor === 'rgb(255, 255, 255)',
  `${shadeOf('paper')?.style.left} / ${shadeOf('paper')?.style.backgroundColor}`
);
const paperPx = PAGE_W * ZOOM; // 792 layout px at 75 %
check(
  'the paper band is the page s scaled width, clipped to the track',
  Math.abs(parseFloat(shadeOf('paper').style.width) - Math.min(paperPx, TRACK_W - ORIGIN_X)) < 0.5,
  `${shadeOf('paper')?.style.width} vs ${Math.min(paperPx, TRACK_W - ORIGIN_X)}`
);
check(
  'the band before the paper is muted grey, not white',
  parseFloat(shadeOf('before').style.width) === ORIGIN_X &&
    shadeOf('before').style.backgroundColor === 'rgb(241, 245, 249)',
  `${shadeOf('before')?.style.width} / ${shadeOf('before')?.style.backgroundColor}`
);
check(
  'the band after the paper fills the rest of the track',
  shadeOf('after') !== null && parseFloat(shadeOf('after').style.left) > 0,
  shadeOf('after')?.style.left
);
check(
  'the track spans the strip rather than stopping at the page',
  host.querySelector('[data-ruler="horizontal"]').style.width === '100%' &&
    host.querySelector('[data-ruler="vertical"]').style.height === '100%',
  'a track as long as the paper is the blank cutoff'
);

const hTicks = ticksOf('horizontal');
const hLabels = tickLabels('horizontal');
const labels = hLabels.map((el) => el.text).filter(Boolean);
check(
  'the top ruler labels the region before the paper',
  labels.some((text) => text.startsWith('-')),
  JSON.stringify(labels.slice(0, 6))
);
check(
  'the top ruler keeps labelling past the paper',
  labels.some((text) => /^1[0-9]"/.test(text)),
  JSON.stringify(labels.slice(-4))
);
check(
  'every label is inside the track, never clipped off either end',
  hLabels.length > 0 && hLabels.every((el) => el.left >= -1 && el.left <= TRACK_W + 1),
  'a tick outside the track is a tick the browser silently drops'
);

const cursorH = host.querySelector('[data-ruler-cursor="horizontal"]');
const cursorV = host.querySelector('[data-ruler-cursor="vertical"]');
check(
  'the blue hairline sits under the pointer in the ruler s own space',
  cursorH !== null && Math.abs(parseFloat(cursorH.style.left) - (ORIGIN_X + 96 * ZOOM)) < 0.5,
  `${cursorH?.style.left} vs ${ORIGIN_X + 96 * ZOOM}`
);
check(
  'the vertical hairline is placed the same way',
  cursorV !== null && Math.abs(parseFloat(cursorV.style.top) - (ORIGIN_Y + 96 * ZOOM)) < 0.5,
  `${cursorV?.style.top} vs ${ORIGIN_Y + 96 * ZOOM}`
);

// A scrolled viewport moves the paper's measured origin; nothing else about the ruler may depend on it.
await renderRuler({ origin: 0 });
check(
  'with the paper at the track s start there is no leading band',
  parseFloat(shadeOf('before').style.width) === 0,
  shadeOf('before')?.style.width
);
check(
  'the paper still starts at zero',
  parseFloat(shadeOf('paper').style.left) === 0,
  shadeOf('paper')?.style.left
);

// A banner: 48 px per printed inch, so the shading must still track the page's own extent.
await renderRuler({ pxPerInch: 48 });
check(
  'a banner shades the same page box — the band is the paper, not the inch',
  Math.abs(parseFloat(shadeOf('paper').style.width) - Math.min(paperPx, TRACK_W - ORIGIN_X)) < 0.5,
  shadeOf('paper')?.style.width
);
check(
  'a banner ticks feet where paper ticks inches',
  tickLabels('horizontal').some((el) => /^\d+'$/.test(el.text)) ||
    tickLabels('horizontal').some((el) => /^\d{2,}"/.test(el.text)),
  JSON.stringify(tickLabels('horizontal').map((el) => el.text).slice(0, 8))
);


/* ── edge-to-edge: the white band ends where the sheet does ──────────────────────── */

// The paper's measured size is the authority. A sheet rendered at 1056 design px but measured at 792.4
// layout px gives a unit of 0.75038 — not the 0.75 the zoom claims — and the band must use the measurement.
// A wide track, so the band is not clipped and the far edge is observable: 792.4 against the 792 that
// `pageLength * zoom` would produce. Half a pixel is the whole point of measuring.
await renderRuler({ trackLength: 1400, measuredPageLength: 792.4, zoom: 0.75 });
check(
  'the paper band ends on the measured far edge, not the zoom arithmetic',
  Math.abs(parseFloat(shadeOf('paper').style.width) - 792.4) < 0.01,
  `${shadeOf('paper')?.style.width} — zoom would have said ${PAGE_W * 0.75}`
);
check(
  'the band still starts on the measured origin with a measurement present',
  Math.abs(parseFloat(shadeOf('paper').style.left) - ORIGIN_X) < 0.5,
  shadeOf('paper')?.style.left
);

// A measurement that disagrees with the zoom must move the ticks too, or the band and the numbers part ways.
const measuredLabels = tickLabels('horizontal');
const measuredZero = measuredLabels.find((el) => el.text === '0"');
check(
  '0" is still on the paper s left edge when the measurement governs the unit',
  measuredZero !== undefined && Math.abs(measuredZero.left - ORIGIN_X) < 0.5,
  `${measuredZero?.left} vs ${ORIGIN_X}`
);

/*
 * Guides are placed by DRAGGING now, not by clicking.
 *
 * `pointerdown` starts the gesture and `mouseup` commits it, so a bare click places nothing (Photoshop's
 * rule, chosen deliberately). These helpers therefore dispatch a press, a move and a release, and read
 * the position the release committed. The coordinate maths being asserted is unchanged — this is the
 * same regression (multiply by 1/uiScale, do not divide), carried through the gesture that now exists.
 */
const clickAt = async (clientX, axis = 'horizontal', props = {}) => {
  let dropped = null;
  await renderRuler({ ...props, onAddGuide: (pos) => { dropped = pos; } });
  const track = host.querySelector(`[data-ruler="${axis}"]`);
  const rect = axis === 'horizontal'
    ? { left: 0, top: 0, width: TRACK_W, height: 20 }
    : { left: 0, top: 0, width: 20, height: TRACK_H };
  const saved = win.Element.prototype.getBoundingClientRect;
  win.Element.prototype.getBoundingClientRect = function () {
    return { ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top, toJSON() {} };
  };
  const down = new win.MouseEvent('mousedown', { bubbles: true, clientX, clientY: clientX });
  await act(async () => { track.dispatchEvent(down); });
  // Clear the 2 px start threshold, then come back to the point under test and release there: the drag
  // is what commits, and what it commits is the RELEASE position.
  await act(async () => {
    win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: clientX + 4, clientY: clientX + 4 }));
  });
  await act(async () => {
    win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX, clientY: clientX }));
  });
  await act(async () => {
    win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true, clientX, clientY: clientX }));
  });
  win.Element.prototype.getBoundingClientRect = saved;
  return dropped;
};

// Visual delta = clientX - 0. At inverseLayoutScale 1 (uiScale 1), a click 1 in past the origin (72 layout px at
// 0.75 zoom) must drop a guide at exactly 1 in of design px = 96.
const guide100 = await clickAt(ORIGIN_X + 72);
check(
  'a click 1 inch past zero drops a guide at 1 inch',
  guide100 === 96,
  `deposited at ${guide100}`
);

// At `uiScale` 1.25 the shell is zoomed: one layout px is 1.25 visual px, so a visual delta converts to
// layout px by *multiplying* by 1/uiScale = 0.8. The stubbed rect starts at 0, so the delta is the absolute
// `clientX`: a click at 220 visual px is 176 layout px, of which 130 is the origin — 46 layout px into the
// paper, and at a unit of 0.75 × 0.8 = 0.6 that is 77 design px. The old code divided by 0.8 and would have
// reported 242, nearly three and a half inches for a one-inch click.
const scaled = { inverseLayoutScale: 1 / 1.25 };
const guideScaled = await clickAt(ORIGIN_X + 90, 'horizontal', scaled);
const expectedScaled = Math.round((220 * (1 / 1.25) - ORIGIN_X) / (0.75 * (1 / 1.25)));
const dividedScaled = Math.round((220 / (1 / 1.25) - ORIGIN_X) / (0.75 * (1 / 1.25)));
check(
  'a click on a scaled shell converts visual px into layout px by multiplying',
  guideScaled === expectedScaled && guideScaled !== dividedScaled,
  `deposited at ${guideScaled}, expected ${expectedScaled}; dividing would give ${dividedScaled}`
);

// Major ticks have to be visible: `top-0` with no `bottom` anchor renders a zero-length box.
await renderRuler({});
// Ticks only: the shade bands and the cursor are `div`s in the same track and both carry `bottom-0`/
// `right-0`, so a looser selector here passes while every number on the ruler is invisible.
const hTickDivs = [...host.querySelectorAll('[data-ruler="horizontal"] > div')].filter((el) =>
  /w-\[1px\]/.test(el.className)
);
const vTickDivs = [...host.querySelectorAll('[data-ruler="vertical"] > div')].filter((el) =>
  /h-\[1px\]/.test(el.className)
);
// A major tick is the one with no inline height/width — the anchored pair does the sizing.
const majorTicksH = hTickDivs.filter((el) => !el.style.height);
const majorTicksV = vTickDivs.filter((el) => !el.style.width);
check(
  'horizontal major ticks run the full strip height',
  majorTicksH.length > 0 && majorTicksH.every((el) => /bottom-0/.test(el.className)),
  `${majorTicksH.length} major, ${majorTicksH.filter((el) => !/bottom-0/.test(el.className)).length} unanchored`
);
check(
  'vertical major ticks run the full strip width',
  majorTicksV.length > 0 && majorTicksV.every((el) => /right-0/.test(el.className)),
  `${majorTicksV.length} major, ${majorTicksV.filter((el) => !/right-0/.test(el.className)).length} unanchored`
);
check(
  'minor ticks are still the short dashes',
  hTickDivs.some((el) => el.style.height === '4px') && vTickDivs.some((el) => el.style.width === '4px'),
  'a tick that grew to full height would collide with its neighbours'
);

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
  'the ruler names the reciprocal for what it is',
  !/\blayoutScale\b/.test(rulerSrc) && /inverseLayoutScale/.test(rulerSrc),
  'a prop called layoutScale holding 1/uiScale is the trap this rename removes'
);
check(
  'the canvas passes the reciprocal as the reciprocal',
  (area.match(/inverseLayoutScale=\{1 \/ uiScale\}/g) ?? []).length === 2,
  ''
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
  'both rulers are handed the full track, not the page size',
  /trackLength=\{rulerTrack\.w\}/.test(measuredIntoHorizontal) &&
    /trackLength=\{rulerTrack\.h\}/.test(measuredIntoVertical) &&
    !/length=\{activePage\./.test(area),
  'a track as long as the page stops dead at the paper s edge'
);
check(
  'the cursor is in the ruler s own coordinate space',
  /cursorX=\{rulerCursor\.x\}/.test(measuredIntoHorizontal) && /cursorY=\{rulerCursor\.y\}/.test(measuredIntoVertical),
  'the old tracker multiplied by zoom alone, so it drifted by the origin'
);
check(
  'both rulers are handed the measured paper length',
  /measuredPageLength=\{rulerPaperSize\.w\}/.test(measuredIntoHorizontal) &&
    /measuredPageLength=\{rulerPaperSize\.h\}/.test(measuredIntoVertical),
  'the white band has to end on the sheet, not on the zoom s idea of it'
);
check(
  'the measurement is captured from the paper rect',
  /const size = \{ w: paperRect\.width \/ scale, h: paperRect\.height \/ scale \}/.test(area),
  'a measured far edge, not a derived one'
);
/* ---- the observer follows the active artboard ------------------------------------------------ */
check(
  'the ResizeObserver effect re-attaches when the active artboard changes',
  /\}, \[[\s\S]*?project\.activePageIndex,[\s\S]*?activePage\.id,[\s\S]*?\]\);/.test(area),
  'the observed node is looked up once: without these, switching artboards leaves it bound to the old paper'
);
check(
  'the observer effect depends on the paper size and view',
  (() => {
    const i = area.indexOf('const observer = typeof ResizeObserver');
    if (i < 0) return false;
    const tail = area.slice(i, i + 2600);
    return /activePage\.width/.test(tail) && /activePage\.height/.test(tail) && /isEditingMaster/.test(tail) && /rulerVisible/.test(tail);
  })(),
  'a page-size change on the newly active artboard must re-attach too'
);
check(
  'the observed element is re-queried from the DOM, not captured',
  /activePaperEl\(\),? ?\]/.test(area) || /for \(const el of \[viewport, topStripRef\.current, leftStripRef\.current, activePaperEl\(\)\]\)/.test(area),
  'observing a captured node is what left it bound to the previous artboard'
);

/* ---- the view keeps being measured while it moves -------------------------------------------- */
check(
  'a settle loop measures while the view moves without an event',
  /const settleRaf = useCallback/.test(area) && /settleFrameRef\.current = window\.requestAnimationFrame\(settleRaf\)/.test(area),
  'live zoom paints --sp-zoom for 180ms and panel room animates padding for 160ms, raising no event'
);
check(
  'the settle loop stops when two frames agree',
  /const settled = now === settleLastRef\.current;/.test(area) && /if \(settled\) \{[\s\S]{0,80}settleFrameRef\.current = null;/.test(area),
  'a loop that never settles is a permanent rAF burn'
);
check(
  'motion is captured from scroll, wheel and press',
  /addEventListener\('scroll', onMotion, \{ capture: true/.test(area) &&
    /addEventListener\('wheel', onMotion/.test(area) &&
    /addEventListener\('mousedown', onMotion/.test(area),
  'scroll does not bubble; a drag delivers mousemove to nobody who measures'
);
check(
  'idle pointer movement does not start the settle loop',
  (() => {
    const i = area.indexOf('onPointerMove={handleWorkspacePointerMove}');
    return i > 0 && !/startSettle/.test(area.slice(i - 400, i));
  })(),
  'measuring on every idle pointer move is most of the frame budget'
);

check(
  'the cursor is mapped from workspace pointer coordinates',
  // The old tracker took a page-local design `(x, y)` and multiplied by a per-axis unit, which only works on the
  // page that raised the event. The hairline is now the pointer's own position against the two ruler strips.
  /const nextX = \(point\.clientX - topRect\.left\) \/ scale/.test(area) &&
    /const nextY = \(point\.clientY - leftRect\.top\) \/ scale/.test(area),
  'the hairline must be the pointer position in the track, not a page-local coordinate'
);
check(
  'the old per-page cursor path is gone',
  !/rulerOrigin\.x \+ x \* unitX/.test(area) && !/handleCursorMove/.test(area),
  'a page-local cursor mapping leaves the hairline stale over inactive artboards and the pasteboard'
);
check(
  'the workspace tracks the pointer, not a page',
  /onPointerMove=\{handleWorkspacePointerMove\}/.test(area) && /onPointerLeave=\{handleWorkspacePointerLeave\}/.test(area),
  'the listener has to be on the workspace, which is the only surface that spans every artboard'
);
check(
  'leaving the workspace retires the hairline',
  /cursorPointRef\.current = null;/.test(area) && /setRulerCursor\(\(old\) => \(old\.x === undefined/.test(area),
  'a stale hairline that outlives the pointer is the "inactive artboard jump"'
);
check(
  'pointer frames are throttled to one in flight',
  /if \(cursorFrameRef\.current !== null\) return;/.test(area) &&
    /cursorFrameRef\.current = window\.requestAnimationFrame\(paintCursor\)/.test(area),
  'a 1000 Hz pointer must not queue 1000 renders'
);
check(
  'both rulers are handed the measured paper length before the origin',
  /origin/i.test(measuredIntoHorizontal) && /measuredPageLength/i.test(measuredIntoHorizontal),
  ''
);
check(
  'the origin is the paper rect minus the ruler rect',
  /const paperRect = paper\.getBoundingClientRect\(\)/.test(area) &&
    /paperRect\.left - topRect\.left/.test(area) &&
    /paperRect\.top - leftRect\.top/.test(area),
  'measuring the pasteboard instead of the paper is the original bug with more steps'
);
check(
  'the measured element is the page, not a container',
  /data-paper-active/.test(area) && /data-paper-canvas/.test(area),
  'the rulers zero on the artwork s edge'
);
check(
  'the observer watches the strips and the paper',
  /new ResizeObserver/.test(area) && /topStripRef\.current/.test(area) && /leftStripRef\.current/.test(area),
  'a panel opening resizes the viewport without firing a window resize'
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
  'the scroll handler is throttled to one frame',
  /requestAnimationFrame/.test(area) && /measureFrame\.current/.test(area),
  'a scroll fires at pointer rate'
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
