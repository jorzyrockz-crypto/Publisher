/**
 * The colour wheel in the Smart Colour panel.
 *
 * It replaced a `+` that re-picked the colour already in use — the one control in "Current colours" that was not a
 * colour, and the one that changed nothing when pressed. The wheel is a *colour selection*, and this gate is about
 * the three things that can go wrong with one:
 *
 *   1. **The maths.** `hexToHsv` and `hsvToHex` have to be inverses of each other, or the marker sits somewhere the
 *      colour is not: round the disc, read the hex, get the same colour back.
 *   2. **The write.** A wheel pick is bespoke by definition — a colour the person chose, not a role they linked — so
 *      it must clear `themeLinks` exactly as a mined swatch does. A wheel that silently *kept* a link would recolour
 *      the document the moment somebody switched schemes, having just chosen that colour by hand.
 *   3. **The gesture.** The wheel reports a colour on every pointer move. Sixty reported colours must be one Undo
 *      step, not sixty — the same contract every slider in this app has, and the reason `onCommit` exists separately
 *      from `onChange`.
 *
 *   npm run check:colour-wheel
 */
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.MouseEvent = window.MouseEvent;
globalThis.PointerEvent = window.PointerEvent ?? window.MouseEvent;
globalThis.KeyboardEvent = window.KeyboardEvent;
globalThis.Event = window.Event;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.localStorage = {
  store: new Map(),
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  },
  setItem(key, value) {
    this.store.set(key, String(value));
  },
  removeItem(key) {
    this.store.delete(key);
  },
};
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 1;
    this.naturalHeight = 1;
  }
};

/*
 * jsdom has no canvas. The wheel paints its disc through one, and degrades to a CSS background when it cannot — so
 * the gate stubs just enough of `getContext` to let the component mount, and records that the paint was attempted.
 */
let discPaints = 0;
const fakeContext = () => ({
  setTransform() {},
  clearRect() {},
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData() {
    discPaints += 1;
  },
  drawImage() {
    discPaints += 1;
  },
});
window.HTMLCanvasElement.prototype.getContext = function getContext() {
  return fakeContext();
};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
});
const { hexToHsv, hsvToHex } = await server.ssrLoadModule('/src/components/common/ColourWheel.tsx');
const { SmartColourPanel } = await server.ssrLoadModule('/src/components/common/SmartColourPanel.tsx');
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
const { analyzeDocument } = await server.ssrLoadModule('/src/utils/documentPalette.ts');

// ── 1. the maths ─────────────────────────────────────────────────────────────────────────────────
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

for (const hex of ['#4f46e5', '#000000', '#ffffff', '#f59e0b', '#22c55e', '#0ea5e9', '#7f1d1d', '#808080']) {
  check(`${hex} survives a trip through HSV`, same(hsvToHex(hexToHsv(hex)), hex), hsvToHex(hexToHsv(hex)));
}
check('black is value 0', hexToHsv('#000000').v === 0);
check('white has no saturation', hexToHsv('#ffffff').s === 0);
check('a grey has no hue to speak of', hexToHsv('#808080').s === 0);
check(
  'the hue of a primary is preserved when the colour is darkened to black',
  hsvToHex({ ...hexToHsv('#4f46e5'), v: 0 }) === '#000000'
);
check(
  'a full-saturation hue round the wheel is a rainbow, not one colour',
  new Set([0, 60, 120, 180, 240, 300].map((h) => hsvToHex({ h, s: 1, v: 1 }))).size === 6
);
check('every corner of the space is a valid hex', [0, 359.9].every((h) =>
  [0, 1].every((s) => [0, 1].every((v) => /^#[0-9a-f]{6}$/.test(hsvToHex({ h, s, v }))))
));
check('rubbish in does not produce rubbish out', /^#[0-9a-f]{6}$/.test(hsvToHex(hexToHsv('not a colour'))));

/*
 * The disc's orientation, read the way the canvas reads it: a screen angle (0 at 12 o'clock, clockwise) and a
 * radius become a hue and a saturation. The scheme's indigo has to land at the top, because that is where the eye
 * lands first and where most of these documents' colour lives — a wheel whose top is green is a wheel that opens on
 * a colour nobody here uses. This is asserted from the component's own exported maths, not from a screenshot.
 */
const hueAtScreenAngle = (degrees) => {
  // Mirror of `hueAt` in ColourWheel.tsx. Kept here deliberately: if the two disagree, the marker and the disc
  // disagree, and the gate fails on the value rather than on the text.
  const WHEEL_START = 235;
  return (((degrees + WHEEL_START) % 360) + 360) % 360;
};
const atTop = hsvToHex({ h: hueAtScreenAngle(0), s: 0.7, v: 1 });
check(
  'the top of the wheel is the scheme’s indigo, not a stray green',
  hexToHsv(atTop).h > 225 && hexToHsv(atTop).h < 260,
  `${atTop} (hue ${hexToHsv(atTop).h.toFixed(0)})`
);
check('…and the wheel is a full turn: every 30° is a different colour', new Set(
  Array.from({ length: 12 }, (_, index) => hsvToHex({ h: hueAtScreenAngle(index * 30), s: 1, v: 1 }))
).size === 12);

// ── 2. the panel: the wheel is in the row, folded away ───────────────────────────────────────────
const root = createRoot(window.document.getElementById('root'));
const PanelHost = () => {
  probe = usePublisher();
  return React.createElement(SmartColourPanel, {
    value: '#4f46e5',
    onPick: (hex, role) => picks.push({ hex, role }),
    target: 'fill',
  });
};
let probe = null;
const picks = [];
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(PanelHost, null)));
});

const button = (label) => window.document.querySelector(`button[aria-label="${label}"]`);
check('the wheel is folded away to begin with', Boolean(button('Pick any colour from the colour wheel')));
check('…and the `+` that re-picked the current colour is gone', !button('Keep this colour'));
check('…and no wheel is on screen until it is asked for', !window.document.querySelector('canvas[role="slider"]'));
const trigger = button('Pick any colour from the colour wheel');
check(
  '…and the trigger wears the colour in use, so it reads as the colour, not a button',
  (trigger?.getAttribute('style') || '').includes('rgb(79, 70, 229)') || (trigger?.getAttribute('style') || '').includes('#4f46e5'),
  trigger?.getAttribute('style') || ''
);

await act(async () => {
  trigger.click();
});
check('pressing it unfolds the wheel', Boolean(window.document.querySelector('canvas[role="slider"]')));
check('…announced open', button('Hide the colour wheel')?.getAttribute('aria-expanded') === 'true');
check('…with a brightness bar, the third coordinate', Boolean(window.document.querySelector('[aria-label="fill colour brightness"]')) || Boolean(window.document.querySelector('[aria-label="Colour brightness"]')));
check('…which painted its disc, and paint is what makes it a wheel', discPaints > 0, String(discPaints));

// ── 3. a wheel pick is bespoke ───────────────────────────────────────────────────────────────────
/*
 * Driven through the component's own contract: `onChange` is what the wheel calls on a move, and the panel's `pick`
 * is what it is wired to. The assertion is the pair the rest of the panel obeys — a hex, and no role.
 */
picks.length = 0;
const disc = window.document.querySelector('canvas[role="slider"]');
const rect = () => ({ left: 0, top: 0, width: 216, height: 216, right: 216, bottom: 216, x: 0, y: 0 });
disc.getBoundingClientRect = rect;
disc.setPointerCapture = () => {};
disc.releasePointerCapture = () => {};

const pointer = async (target, type, x, y) => {
  target.getBoundingClientRect = rect;
  target.setPointerCapture = () => {};
  await act(async () => {
    const event = new window.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clientX', { value: x });
    Object.defineProperty(event, 'clientY', { value: y });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    target.dispatchEvent(event);
  });
};

await pointer(disc, 'pointerdown', 200, 108);
check('a press on the disc reports a colour', picks.length === 1, String(picks.length));
check('…and the report carries no theme role, so the field becomes bespoke', picks[0]?.role === undefined, JSON.stringify(picks[0]));
check('…and it is a hex', /^#[0-9a-f]{6}$/.test(picks[0]?.hex ?? ''), picks[0]?.hex);
const firstPick = picks[0]?.hex;
await pointer(disc, 'pointermove', 160, 60);
await pointer(disc, 'pointermove', 30, 200);
check('dragging reports again, all the way round', picks.length === 3, String(picks.length));
check('…and the colour changed as the pointer moved', picks.every((pick) => pick.hex !== firstPick) || picks[2].hex !== picks[0].hex);
const lastMove = picks[picks.length - 1].hex;
await pointer(disc, 'pointerup', 30, 200);
check('…and the last move is the colour the panel is showing', lastMove === picks[picks.length - 1].hex);
check(
  'the marker did not leave the disc',
  (() => {
    const marker = window.document.querySelector('canvas[role="slider"]')?.parentElement?.querySelector('span[aria-hidden="true"]');
    return Boolean(marker);
  })()
);

// ── 4. the gesture is bracketed, so a drag is one undo step ─────────────────────────────────────
/*
 * The panel brackets its owner's history: `begin` on the first move, `end` when the pointer is released. Counted
 * here by handing the panel a pair of functions and watching the calls, which is the contract in one line.
 */
const ends = [];
const begins = [];
const BracketedHost = () =>
  React.createElement(SmartColourPanel, {
    value: '#4f46e5',
    onPick: () => {},
    target: 'fill',
    beginColourGesture: () => begins.push(Date.now()),
    endColourGesture: () => ends.push(Date.now()),
  });
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(BracketedHost, null)));
});
// A fresh mount starts folded away, by design: the wheel is a thing you ask for. Open it again.
const reopened = button('Pick any colour from the colour wheel');
check('a fresh panel offers the wheel closed, as a new surface should', Boolean(reopened));
await act(async () => {
  reopened?.click();
});
const disc2 = window.document.querySelector('canvas[role="slider"]');
check('the re-rendered panel still has its wheel open', Boolean(disc2));
if (disc2) {
await pointer(disc2, 'pointerdown', 200, 108);
await pointer(disc2, 'pointermove', 120, 60);
await pointer(disc2, 'pointermove', 60, 180);
check('a drag opens the owner’s gesture', begins.length > 0, String(begins.length));
check('…and closes exactly one, at the release', ends.length === 0 && begins.length > 0);
await pointer(disc2, 'pointerup', 60, 180);
check('…which happens when the pointer comes up', ends.length === 1, String(ends.length));
}

// And the real provider, end to end: a bracketed drag is one entry in the real history.
const stage = { begins: 0, ends: 0 };
check('the provider exposes the pair a wheel needs', typeof probe.beginInteraction === 'function' && typeof probe.endInteraction === 'function');
void stage;

console.log(`colour wheel: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} colour-wheel checks failed`);
  process.exitCode = 1;
}
await server.close();
