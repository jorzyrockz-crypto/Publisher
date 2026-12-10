/**
 * Swapping two pictures, driven through the real provider and the real bar.
 *
 * The gesture is small and the bugs it can have are invisible in a screenshot, so each check here is written
 * against the thing that actually breaks:
 *
 *   1. **The predicate.** Two pictures swap; one, three, a picture-and-a-shape and a page backdrop do not. A
 *      button that offers the third picture and silently ignores it is worse than no button.
 *   2. **What travels.** A picture is not its `src`: `alt`, `originalSrc` and `bgRemoved` describe *these*
 *      pixels, and leaving them behind swaps the pixels but keeps the wrong description and the wrong
 *      pre-cut-out copy. Neither failure is visible on screen.
 *   3. **What stays.** Size, crop, filters, mask, border art and pan are decisions about the frame. A swap that
 *      carried them would send a sepia wash to the wrong photograph.
 *   4. **One undo.** Two `updateElement` calls would be two history entries and a half-swapped page after one
 *      Ctrl+Z. This is asserted by walking the real history, not by counting calls.
 *   5. **The preview.** Hovering must show the result and change nothing; pressing must commit it.
 *
 *   npm run check:swap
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
  set src(value) {
    this._src = value;
  }
  get src() {
    return this._src;
  }
};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  // `hmr: false` alone still opens the socket in this Vite; `ws: false` is what stops it, and a gate that
  // prints "Port 24678 is already in use" whenever the dev server is running looks like a failure.
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
});
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
const { DesignerContextBar } = await server.ssrLoadModule(
  '/src/components/workspace/DesignerContextBar.tsx'
);
const { canSwapPictures, pictureContents, swapPicturePatches } = await server.ssrLoadModule(
  '/src/utils/swapPictureContents.ts'
);

const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(args.map(String).join(' '));
  originalError(...args);
};

let probe = null;
const Host = () => {
  probe = usePublisher();
  return React.createElement('div', null, React.createElement(DesignerContextBar));
};
const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Host)));
});

const elements = () => probe.project.pages[probe.project.activePageIndex].elements;
const byId = (id) => elements().find((el) => el.id === id);
const undo = async () => {
  await act(async () => probe.undo());
};

/**
 * Two pictures on the page, built through the real context so every later write is a real write.
 *
 * Both are deliberately *different* in every way that matters: different sources, descriptions, pre-cut-out
 * copies and background flags, plus different frames (size, crop, filters, mask, border art). A swap that moves
 * too much or too little is visible in the difference.
 */
const A = {
  id: 'pic-a',
  type: 'image',
  src: 'data:image/png;base64,AAAA',
  alt: 'A golden retriever on a beach',
  originalSrc: 'data:image/png;base64,AAAA-original',
  bgRemoved: true,
  width: 400,
  height: 300,
  objectFit: 'cover',
  panX: 12,
  panY: -4,
  brightness: 118,
  saturate: 140,
  // A frame that draws line art: the preset, its numbers and its ink are treatment and must stay put.
  effectPreset: 'line-art',
  lineDetail: 70,
  lineStrength: 80,
  knockoutWhite: true,
  lineInkColor: '#1e3a5f',
  maskShape: 'circle',
  borderArtWidth: 9,
  imageScale: 1.4,
};
const B = {
  id: 'pic-b',
  type: 'image',
  src: 'data:image/png;base64,BBBB',
  alt: 'A brass band on a bandstand',
  originalSrc: undefined,
  bgRemoved: false,
  width: 240,
  height: 240,
  objectFit: 'contain',
  panX: 0,
  panY: 30,
  brightness: 92,
  saturate: 100,
  effectPreset: 'doodle',
  lineDetail: 25,
  lineStrength: 35,
  knockoutWhite: false,
  lineInkColor: '#8b2635',
  maskShape: undefined,
  borderArtWidth: undefined,
  imageScale: 1,
};

/**
 * Two pictures on the page, seeded through the real context.
 *
 * `addElementsBatch` is a real insert — it assigns z-order, commits, and selects what it added — so every later
 * write in this gate is a real write on a real element and the undo history is the real history.
 */
const seed = async () => {
  await act(async () => {
    probe.addElementsBatch([{ ...A }, { ...B }]);
  });
  await act(async () => {
    probe.selectElements([A.id, B.id], false);
  });
};
await seed();

const frameOf = (el) => ({
  width: el.width,
  height: el.height,
  objectFit: el.objectFit,
  panX: el.panX,
  panY: el.panY,
  brightness: el.brightness,
  saturate: el.saturate,
  // The pixel-effect parameters are treatment, not content: a swap preserves them like a tone field.
  effectPreset: el.effectPreset,
  lineDetail: el.lineDetail,
  lineStrength: el.lineStrength,
  knockoutWhite: el.knockoutWhite,
  lineInkColor: el.lineInkColor,
  maskShape: el.maskShape,
  borderArtWidth: el.borderArtWidth,
  imageScale: el.imageScale,
});
const contentsOf = (el) => pictureContents(el);

// ── 1. the predicate ─────────────────────────────────────────────────────────────────────────────
check('two pictures may swap', canSwapPictures([A, B]) === true);
check('one picture may not', canSwapPictures([A]) === false);
check(
  'three may not — a pair-only verb must not pretend it handled the third',
  canSwapPictures([A, B, { ...A, id: 'pic-c' }]) === false
);

check(
  'a picture and a shape may not',
  canSwapPictures([A, { id: 's', type: 'shape' }]) === false
);
check(
  'a page backdrop may not — it is the ground, not a picture on the page',
  canSwapPictures([A, { ...B, isPageBackdrop: true }]) === false
);

// ── 2. the bar offers it, and only for a pair ────────────────────────────────────────────────────
const swapButton = () =>
  Array.from(window.document.querySelectorAll('button')).find((b) =>
    (b.textContent || '').includes('Swap pictures')
  );
check('the bar shows Swap pictures for two pictures', Boolean(swapButton()));
await act(async () => {
  probe.selectElements([A.id], false);
});
check('and withdraws it for one', !swapButton());
await act(async () => {
  probe.selectElements([A.id], false);
  probe.selectElements(['pic-c'], true);
});
check('and for two where one is not a picture', !swapButton());
await act(async () => {
  probe.selectElements([A.id, B.id], false);
});

// A real third picture, so the bar's predicate is exercised against the page rather than a plain object.
const C = { ...A, id: 'pic-c', src: 'data:image/png;base64,CCCC' };
await act(async () => {
  probe.addElementsBatch([{ ...C }]);
});
await act(async () => {
  probe.selectElements([A.id, B.id, C.id], false);
});
check(
  'the bar withdraws the button for three pictures',
  !swapButton(),
  `${probe.selectedElementIds.length} selected`
);
await act(async () => {
  probe.deleteSelectedElements();
});
// Deleting the selection took the pair with it, so put it back through the real insert.
await seed();
check('and offers it again once the third is gone', Boolean(swapButton()));

// ── 3. the swap itself ───────────────────────────────────────────────────────────────────────────
const before = { a: { ...byId(A.id) }, b: { ...byId(B.id) } };
let calls = [];
const realSwap = probe.swapPictureContents;
void realSwap;
await act(async () => {
  swapButton().click();
});
const after = { a: { ...byId(A.id) }, b: { ...byId(B.id) } };

check(
  'the two sources have exchanged places',
  after.a.src === before.b.src && after.b.src === before.a.src,
  `${after.a.src} / ${after.b.src}`
);
check(
  'the descriptions travel with the pictures, not with the frames',
  after.a.alt === before.b.alt && after.b.alt === before.a.alt,
  `${after.a.alt} / ${after.b.alt}`
);
check(
  'the pre-cut-out copy travels too, and B clearing A’s is the point',
  after.a.originalSrc === before.b.originalSrc && after.b.originalSrc === before.a.originalSrc,
  `${after.a.originalSrc} / ${after.b.originalSrc}`
);
check(
  'whether the background was removed travels with the picture',
  after.a.bgRemoved === before.b.bgRemoved && after.b.bgRemoved === before.a.bgRemoved,
  `${after.a.bgRemoved} / ${after.b.bgRemoved}`
);
check(
  'every framing decision stays exactly where it was',
  JSON.stringify(frameOf(after.a)) === JSON.stringify(frameOf(before.a)) &&
    JSON.stringify(frameOf(after.b)) === JSON.stringify(frameOf(before.b)),
  `${JSON.stringify(frameOf(after.a))} / ${JSON.stringify(frameOf(after.b))}`
);
check(
  'both pictures are still selected, so pressing it again puts them back',
  probe.selectedElementIds.includes(A.id) && probe.selectedElementIds.includes(B.id),
  JSON.stringify(probe.selectedElementIds)
);

// Its own inverse.
await act(async () => {
  swapButton().click();
});
check(
  'a second press restores both pictures exactly',
  JSON.stringify(contentsOf(byId(A.id))) === JSON.stringify(contentsOf(before.a)) &&
    JSON.stringify(contentsOf(byId(B.id))) === JSON.stringify(contentsOf(before.b))
);

// ── 4. one undo step ────────────────────────────────────────────────────────────────────────────
await act(async () => {
  swapButton().click();
});
check('the page is swapped before the undo', byId(A.id).src === before.b.src);
await undo();
check(
  'one undo puts BOTH pictures back — not half of a swap',
  byId(A.id).src === before.a.src && byId(B.id).src === before.b.src,
  `${byId(A.id).src} / ${byId(B.id).src}`
);

// ── 5. the action holds on its own ──────────────────────────────────────────────────────────────
// A caller can reach the context action without the bar ever rendering; the refusal must live in the action.
const backdrop = { ...B, id: 'pic-backdrop', isPageBackdrop: true, src: 'data:image/png;base64,GROUND' };
await act(async () => {
  probe.addElementsBatch([{ ...backdrop }]);
});
await act(async () => {
  probe.swapPictureContents(A.id, backdrop.id);
});
check(
  'the action refuses to swap the page backdrop',
  byId(backdrop.id).src === backdrop.src && byId(A.id).src === before.a.src,
  `${byId(backdrop.id).src} / ${byId(A.id).src}`
);
await act(async () => {
  probe.selectElements([backdrop.id], false);
  probe.deleteSelectedElements();
  probe.selectElements([A.id, B.id], false);
});
const beforeRefusal = JSON.stringify(elements().map((el) => el.src));
void calls;
await act(async () => {
  probe.swapPictureContents(A.id, A.id);
  probe.swapPictureContents('not-a-real-id', B.id);
  probe.swapPictureContents(A.id, 'not-a-real-id');
});
check(
  'the action refuses an unknown, a duplicate and a lone id',
  JSON.stringify(elements().map((el) => el.src)) === beforeRefusal
);

// ── 6. the preview shows and does not commit ───────────────────────────────────────────────────
/**
 * The page is not mounted here, but the two nodes the preview paints on are `#element-<id> img` — so stand them
 * up with the sources the page would have painted, and the hover becomes observable: it must swap those two
 * `src`s and leave the document alone, and leaving must put them back.
 */
const stand = (id, src) => {
  const host = window.document.createElement('div');
  host.id = `element-${id}`;
  const img = window.document.createElement('img');
  img.setAttribute('src', src);
  host.appendChild(img);
  window.document.body.appendChild(host);
  return img;
};
const imgA = stand(A.id, byId(A.id).src);
const imgB = stand(B.id, byId(B.id).src);
const srcsBefore = [imgA.getAttribute('src'), imgB.getAttribute('src')];
const docBefore = JSON.stringify(contentsOf(byId(A.id))) + JSON.stringify(contentsOf(byId(B.id)));
const button = swapButton();
check('the bar still offers the button at the preview check', Boolean(button));
// Enter/leave are synthesised by React from the *over/out* pairs, and the pointer pair needs a
// PointerEvent: jsdom's MouseEvent is not a PointerEvent, so dispatching one under the pointer name
// reaches every `onMouse*` handler and none of the `onPointer*` ones. That is what made this check
// silently observe nothing while reporting a failure.
const hover = async (name) => {
  await act(async () => {
    button.dispatchEvent(
      new window.PointerEvent(name, { bubbles: true, relatedTarget: window.document.body })
    );
  });
};
await hover('pointerover');
check(
  'hovering swaps what the page paints',
  imgA.getAttribute('src') === srcsBefore[1] && imgB.getAttribute('src') === srcsBefore[0],
  `${imgA.getAttribute('src')} / ${imgB.getAttribute('src')}`
);
check(
  'and commits nothing',
  JSON.stringify(contentsOf(byId(A.id))) + JSON.stringify(contentsOf(byId(B.id))) === docBefore
);
await hover('pointerout');
check(
  'leaving puts the page back exactly as it was',
  imgA.getAttribute('src') === srcsBefore[0] && imgB.getAttribute('src') === srcsBefore[1]
);

// ── report ──────────────────────────────────────────────────────────────────────────────────────
await server.close();
check('no handler reported an error to the console', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));

console.log('');
if (failures === 0) {
  console.log(`Swap pictures: ${total} checks passed — contents move, frames stay, one undo.`);
} else {
  console.log(`${failures} of ${total} swap checks failed.`);
  process.exitCode = 1;
}
