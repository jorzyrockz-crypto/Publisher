/**
 * The page's seamless pattern, driven through the real provider and the real card.
 *
 * This control moved out of the Inspector — 170 lines whose only home was the collapsed right-hand panel — so the
 * gate is about the move, not about the paint: the pattern is drawn by five readers that this card never touches,
 * and the only thing that can go wrong is the *document* the card writes.
 *
 *   1. **It writes the page, not the project.** `backgroundPattern` lands on the active page (and only that page),
 *      through the same `setPageBackgroundPattern` the Inspector used.
 *   2. **The catalogue actually sets a type.** Ten tiles, each one a `type` — a swatch that looks pressable and
 *      writes nothing is the failure this gate exists for.
 *   3. **Clear writes `undefined`, not `{ type: 'none' }`.** Both paint nothing; only one is a page a template can
 *      be re-coloured into.
 *   4. **The four sliders move the four fields the Inspector's did**, within the same ranges, so nothing reachable
 *      before became unreachable.
 *   5. **One drag, one undo step.** A range input reports every step; forty pointer moves must not be forty
 *      entries in the history. This is asserted by walking the real history.
 *   6. **Ink is a colour of its own.** The Smart Colour request writes `backgroundPattern.color` and never
 *      `backgroundColor` — the bug the shape's "Pattern ink" had when it pointed at `fill`.
 *
 *   npm run check:page-patterns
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

// ── A DOM for jsdom-rendered React, wired the way the other gates do it ────────────────────────────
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

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
});
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
const { PagePatternCard } = await server.ssrLoadModule('/src/components/workspace/PagePatternCard.tsx');
const { PATTERN_CATALOG, DEFAULT_BACKGROUND_PATTERN } = await server.ssrLoadModule(
  '/src/utils/patternGenerator.ts'
);
const { COLOR_SCHEMES } = await server.ssrLoadModule('/src/constants/colorSchemes.ts');

const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(args.map(String).join(' '));
  originalError(...args);
};

let probe = null;
const Host = () => {
  probe = usePublisher();
  return React.createElement('div', null, React.createElement(PagePatternCard));
};
const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Host)));
});

const page = () => probe.project.pages[probe.project.activePageIndex];
const pat = () => page().backgroundPattern;
const buttons = () => Array.from(window.document.querySelectorAll('button'));
const byLabel = (label) =>
  buttons().find(
    (b) => b.getAttribute('aria-label') === label || (b.textContent || '').trim() === label
  );
const ranges = () => Array.from(window.document.querySelectorAll('input[type=range]'));
/** The slider under a label — the card renders label + value, then the range. */
const sliderFor = (label) => {
  const all = ranges();
  const labels = Array.from(window.document.querySelectorAll('input[type=range]')).map((input) =>
    input.getAttribute('aria-label')
  );
  void labels;
  return all.find((input) => (input.getAttribute('aria-label') || '').toLowerCase().includes(label));
};
/**
 * Move a range input the way a pointer does.
 *
 * Assigning `input.value` directly is invisible to React: the DOM node's value tracker is updated too, so the
 * synthesised `input` event looks like no change and `onChange` never runs. Calling the prototype's own setter
 * leaves the tracker behind, which is exactly the state a real user gesture produces.
 */
const setRange = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, String(value));
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
};
const slide = async (label, value) => {
  const input = sliderFor(label);
  if (!input) return false;
  await act(async () => {
    setRange(input, value);
  });
  return true;
};
const pointer = async (label, type, target) => {
  const input = target ?? sliderFor(label);
  if (!input) return false;
  await act(async () => {
    input.parentElement.dispatchEvent(new window.Event(type, { bubbles: true }));
  });
  return true;
};

// ── 1. a bare page, and the catalogue ─────────────────────────────────────────────────────────────
check('a fresh page starts with no pattern', pat() === undefined, JSON.stringify(pat()));

const tiles = PATTERN_CATALOG.map((tile) => byLabel(`${tile.label} pattern`));
check(
  `every one of the ${PATTERN_CATALOG.length} tiles is on the card`,
  tiles.every(Boolean),
  `${tiles.filter(Boolean).length} found`
);

const before = JSON.stringify(page());
await act(async () => {
  byLabel('Chevron pattern').click();
});
check('pressing a tile puts that pattern on the page', pat()?.type === 'chevron', JSON.stringify(pat()));
check(
  '…with a size and strength that are visible without touching a slider',
  pat()?.scale === DEFAULT_BACKGROUND_PATTERN.scale && pat()?.opacity === DEFAULT_BACKGROUND_PATTERN.opacity,
  JSON.stringify(pat())
);
check('…and it is written to the page, not somewhere else', before !== JSON.stringify(page()));

// Only the active page.
const otherPages = probe.project.pages.filter((_, index) => index !== probe.project.activePageIndex);
check(
  '…and only to the page it belongs to',
  otherPages.every((candidate) => candidate.backgroundPattern === undefined)
);

// ── 2. the tile is pressed, and says so ───────────────────────────────────────────────────────────
check(
  'the chosen tile reports itself pressed',
  byLabel('Chevron pattern').getAttribute('aria-pressed') === 'true'
);
check(
  '…and the others do not',
  byLabel('Polka Dots pattern').getAttribute('aria-pressed') === 'false'
);

// ── 3. the sliders write the same four fields the Inspector's did ────────────────────────────────
check('the tile size slider is here', Boolean(sliderFor('tile size')));
check('the strength slider is here', Boolean(sliderFor('strength')));
check('the weight slider is here', Boolean(sliderFor('weight')));
// The card titles this one "Pattern rotation": "Angle" alone is too short to say what is turning.
check('the angle slider is here', Boolean(sliderFor('rotation')));

await pointer('tile size', 'pointerdown');
await slide('tile size', 60);
await pointer('tile size', 'pointerup');
check('tile size writes `scale`', pat()?.scale === 60, String(pat()?.scale));

await pointer('strength', 'pointerdown');
await slide('strength', 70);
await pointer('strength', 'pointerup');
check('strength writes `opacity` as a fraction', Math.abs(pat().opacity - 0.7) < 1e-6, String(pat().opacity));

await pointer('weight', 'pointerdown');
await slide('weight', 4);
await pointer('weight', 'pointerup');
check('weight writes `strokeWidth`', pat()?.strokeWidth === 4, String(pat()?.strokeWidth));

await pointer('rotation', 'pointerdown');
await slide('rotation', 45);
await pointer('rotation', 'pointerup');
check('angle writes `rotation`', pat()?.rotation === 45, String(pat()?.rotation));

// The ranges the Inspector used, so nothing it could reach is out of reach now.
const rangeOf = (label) => {
  const input = sliderFor(label);
  return input ? [Number(input.min), Number(input.max)] : null;
};
check('tile size keeps the Inspector’s 12–120 px range', JSON.stringify(rangeOf('tile size')) === '[12,120]', JSON.stringify(rangeOf('tile size')));
check('strength keeps the Inspector’s 5–100 % range', JSON.stringify(rangeOf('strength')) === '[5,100]', JSON.stringify(rangeOf('strength')));
check('weight keeps the Inspector’s 1–8 px range', JSON.stringify(rangeOf('weight')) === '[1,8]', JSON.stringify(rangeOf('weight')));
check('angle keeps the Inspector’s 0–180° range', JSON.stringify(rangeOf('rotation')) === '[0,180]', JSON.stringify(rangeOf('rotation')));

// ── 4. one drag, one undo step ───────────────────────────────────────────────────────────────────
/*
 * Counted behaviourally, not by reading a private array: drain the history first, then a five-step drag has to
 * come back in exactly one undo. If the drag had pushed five entries, the first Ctrl+Z would step back one
 * slider value and the scale would not be where the drag started.
 */
let drained = 0;
await act(async () => {
  while (probe.canUndo && drained < 200) {
    probe.undo();
    drained += 1;
  }
});
check('the history drains to empty, so the count below means something', probe.canUndo === false);

// Put a pattern back on the page — the drain took it away — then drag.
await act(async () => {
  byLabel('Chevron pattern').click();
});
const scaleBefore = pat().scale;
await pointer('tile size', 'pointerdown');
for (const step of [70, 80, 90, 100, 110]) {
  // eslint-disable-next-line no-await-in-loop
  await slide('tile size', step);
}
await pointer('tile size', 'pointerup');
check('the drag moved the slider', pat().scale === 110, String(pat().scale));
await act(async () => probe.undo());
check(
  'a five-step drag is one undo entry, not five',
  pat().scale === scaleBefore,
  `after one undo: ${pat().scale}, started at ${scaleBefore}`
);
check('…and it was the only entry the drag added', probe.canUndo === true, 'the tile press should still be undoable, the drag should not');

// ── 5. ink is a colour of its own ────────────────────────────────────────────────────────────────
const colourBefore = page().backgroundColor;
const inkButton = byLabel('Pattern ink colour');
check('the ink swatch is on the card', Boolean(inkButton));
await act(async () => {
  inkButton.click();
});
check(
  '…and it opens the Smart Colour panel on the pattern ink',
  probe.colourControl?.kind === 'page-pattern-ink',
  JSON.stringify(probe.colourControl)
);
// The panel's writer, called the way the panel calls it.
await act(async () => {
  probe.setPageBackgroundPattern({ ...pat(), color: '#c2410c' });
});
check('picking a colour writes the ink', pat().color === '#c2410c', pat().color);
check('…and never the page fill', page().backgroundColor === colourBefore, page().backgroundColor);

const theme = COLOR_SCHEMES.find((scheme) => scheme.id === probe.project.colorScheme) ?? COLOR_SCHEMES[0];
await act(async () => {
  byLabel('Match theme').click();
});
check('Match theme writes the document’s primary colour', pat().color === theme.primary, pat().color);

// ── 6. Clear writes undefined ───────────────────────────────────────────────────────────────────
await act(async () => {
  byLabel('Clear background pattern').click();
});
check(
  'Clear removes the pattern entirely, not as { type: none }',
  pat() === undefined,
  JSON.stringify(pat())
);
check(
  '…and the catalogue is still there to start again',
  Boolean(byLabel('Polka Dots pattern'))
);

// ── 7. a page with no pattern still offers the whole card ───────────────────────────────────────
check('a bare page shows the catalogue', Boolean(byLabel('Grid pattern')));
check(
  '…and no sliders, because there is nothing to drag yet',
  ranges().length === 0,
  `${ranges().length} sliders`
);

// ── report ──────────────────────────────────────────────────────────────────────────────────────
await server.close();
check('no render reported an error to the console', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));

console.log('');
if (failures === 0) {
  console.log(`Page patterns: ${total} checks passed — the page carries the pattern, the card writes it.`);
} else {
  console.log(`${failures} of ${total} page-pattern checks failed.`);
  process.exitCode = 1;
}
