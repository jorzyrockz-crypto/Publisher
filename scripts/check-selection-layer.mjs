/**
 * A selected object can be moved and resized whatever is in front of it.
 *
 * The bug this holds shut: the transform chrome was a child of the element's own box. A `z-index` on a child is
 * confined to its parent's stacking context, so the chrome's `z-index: 2` only ever decided the order *within* that
 * box — the next element forward in the document was already above the whole thing, handles and all. Selecting a
 * picture with a text box over its corner and then dragging that corner moved the text box. The worst case was the
 * layer list: the only way to select something at the back of a page is to pick it out of the panel, and the back of a
 * page is exactly where things have other things in front of them.
 *
 * So the gate asserts the *structure*, on the real component, rendered at the same geometry the bug needs: a small
 * element at the back, a larger one in front, the back one selected.
 *
 *   npm run check:selection-layer
 */
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'vite';
import { CANVAS_CHROME, SELECTION_Z } from '../src/constants/canvasChrome.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

/* ── a DOM with rectangles ─────────────────────────────────────────────────────────────────────── */

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = win.HTMLElement;
globalThis.Element = win.Element;
globalThis.Node = win.Node;
globalThis.requestAnimationFrame = (fn) => win.setTimeout(() => fn(Date.now()), 16);
globalThis.cancelAnimationFrame = (id) => win.clearTimeout(id);
globalThis.getComputedStyle = win.getComputedStyle.bind(win);

const rectBox = (left, top, width, height) => ({
  left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON() {},
});
const rectStub = function rect() {
  if (!this.hasAttribute?.('data-page-element') && !this.hasAttribute?.('data-paper-canvas')) {
    return rectBox(0, 0, 0, 0);
  }
  if (this.hasAttribute?.('data-paper-canvas')) {
    return rectBox(0, 0, parseFloat(this.style?.width) || 816, parseFloat(this.style?.height) || 1056);
  }
  return rectBox(
    parseFloat(this.style?.left) || 0,
    parseFloat(this.style?.top) || 0,
    parseFloat(this.style?.width) || 0,
    parseFloat(this.style?.height) || 0
  );
};
win.Element.prototype.getBoundingClientRect = rectStub;
win.HTMLElement.prototype.getBoundingClientRect = rectStub;

/* ── the real component ───────────────────────────────────────────────────────────────────────── */

const outDir = join(process.cwd(), 'node_modules', '.cache', 'selection-layer');
mkdirSync(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });
rmSync(outDir, { recursive: true, force: true });
await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stub-context',
      enforce: 'pre',
      resolveId: (id) => (id.includes('PublisherContext') ? '\0ctx' : undefined),
      load: (id) => (id === '\0ctx' ? 'export const usePublisher = () => globalThis.__ctx;' : undefined),
    },
  ],
  build: {
    lib: { entry: 'src/components/canvas/PageCanvas.tsx', formats: ['es'], fileName: 'canvas' },
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'] },
  },
});

const { PageCanvas } = await import(`file://${join(outDir, 'canvas.js')}?v=${Date.now()}`);
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');

const base = (id, type, extra = {}) => ({
  id, type, name: id, x: 60, y: 60, width: 240, height: 120, rotation: 0, zIndex: 1, visible: true, ...extra,
});
/*
 * The reported arrangement, and the one that decides the whole thing: the *back* object is the small one, so the
 * front object's box covers every handle the back one has.
 */
const BACK = base('back-shape', 'shape', {
  shapeType: 'rectangle', fillColor: '#c4b5fd', strokeColor: '#7c3aed', strokeWidth: 2,
  x: 80, y: 80, width: 200, height: 160, zIndex: 1,
});
const FRONT = base('front-text', 'text', {
  text: 'In front', fontFamily: 'Inter', fontSize: 28, fontWeight: 'normal', fontStyle: 'normal',
  textDecoration: 'none', color: '#111', textAlign: 'center', verticalAlign: 'middle', columns: 1,
  columnGap: 16, lineHeight: 1.2, padding: 0,
  x: 40, y: 40, width: 520, height: 420, zIndex: 9,
});
const page = {
  id: 'page-1', name: 'Sheet', width: 816, height: 1056, orientation: 'portrait', backgroundColor: '#ffffff',
  margins: { top: 0, right: 0, bottom: 0, left: 0 }, guides: [], elements: [BACK, FRONT],
};
const project = { name: 'Doc', pages: [page], activePageIndex: 0 };

let selection = [];
let writes = [];
const noop = () => {};
globalThis.__ctx = {
  project,
  activePage: page,
  setActivePageIndex: noop,
  get selectedElementIds() { return selection; },
  isEditingMaster: false,
  setIsEditingMaster: noop,
  masterPages: [],
  activeMasterId: null,
  getMasterElementsForPage: () => [],
  toolMode: 'select',
  hasClipboard: false,
  zoom: 1,
  guidesVisible: false,
  gridVisible: false,
  tarpapelOverlayVisible: false,
  printSettings: {},
  snapToGuides: false,
  selectElement: (id) => { selection = [id]; },
  selectElements: (ids) => { selection = [...ids]; },
  clearSelection: () => { selection = []; },
  closeWorkspacePanels: noop,
  liveBackdropPreview: null,
  updateElement: (id, patch) => writes.push(['updateElement', id, patch]),
  updateElementsBatch: (positions) => writes.push(['updateElementsBatch', positions]),
  beginInteraction: () => writes.push(['beginInteraction']),
  endInteraction: noop,
  deleteSelectedElements: noop,
  duplicateSelectedElements: noop,
  copySelectedElements: noop,
  pasteElements: noop,
  toggleElementLock: noop,
  bringToFront: noop,
  sendToBack: noop,
  bringForward: noop,
  sendBackward: noop,
  addTextBox: noop,
  addQRCode: noop,
  selectAll: noop,
  undo: noop,
  redo: noop,
  removeGuide: noop,
  fillPlaceholderFromImageElement: noop,
  openCollageEditor: noop,
  openCollageControl: noop,
  groupSelected: noop,
  ungroupSelected: noop,
};

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);
const settle = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));

const paint = async (elements) => {
  page.elements = elements;
  root.render(React.createElement(PageCanvas, { page, pageIndex: 0 }));
  await settle(150);
};

const layer = () => host.querySelector('[data-element-chrome-for]');
const chromeOf = (id) => host.querySelector(`[data-element-chrome-for="${id}"]`);
const boxOf = (id) => host.querySelector(`#element-${id}`);

const select = async (id) => {
  selection = [id];
  // A new prop value defeats the component's memo, which is what a real selection does through context.
  root.render(React.createElement(PageCanvas, { page, pageIndex: 0, cursorX: id.length }));
  await settle(150);
};

await paint(page.elements);

/* ── the chrome is a layer, not a child ───────────────────────────────────────────────────────── */

await select('back-shape');
check('a back element gets transform chrome', Boolean(chromeOf('back-shape')), layer() ? layer().getAttribute('data-element-chrome-for') : 'none drawn');
check(
  'the chrome is not inside the element it transforms',
  !boxOf('back-shape')?.contains(chromeOf('back-shape')),
  'a child is confined to its parent stacking context, which is the bug'
);
check(
  'the chrome shares the elements\' parent, so it can be ordered against them',
  chromeOf('back-shape')?.parentElement === boxOf('front-text')?.parentElement,
  chromeOf('back-shape')?.parentElement?.className
);
check(
  'the chrome is painted above every element on the page',
  Number(chromeOf('back-shape')?.style.zIndex) > Number(boxOf('front-text')?.style.zIndex),
  `chrome ${chromeOf('back-shape')?.style.zIndex} vs element ${boxOf('front-text')?.style.zIndex}`
);

/*
 * The height is computed from the document, not fixed: `Bring to front` adds one to the maximum every time it is
 * pressed, so a page worked on all afternoon can reach any number at all.
 */
await paint([
  { ...BACK, zIndex: 1 },
  { ...FRONT, zIndex: 812 },
]);
await select('back-shape');
check(
  'a document stacked far past the floor still gets its chrome in front',
  Number(chromeOf('back-shape')?.style.zIndex) > 812,
  `chrome ${chromeOf('back-shape')?.style.zIndex} vs element 812`
);
check(
  'the floor in the constants is only a floor',
  SELECTION_Z < 812,
  `SELECTION_Z is ${SELECTION_Z}`
);

/* ── and it does not obstruct the rest of the page ───────────────────────────────────────────── */

check(
  'the chrome layer itself is transparent to the pointer',
  chromeOf('back-shape')?.style.pointerEvents === 'none',
  chromeOf('back-shape')?.style.pointerEvents
);
check(
  'only the ring, the dots and the bands take a press',
  [...(chromeOf('back-shape')?.querySelectorAll('[data-handle], .cursor-move') ?? [])].every(
    (node) => /pointer-events-auto/.test(node.className)
  )
);

/*
 * The half that is easy to get wrong, and the reason this list grew: the chrome layer is above *every* element, so
 * anything of it that takes a press is something the element in front cannot have.
 *
 * The bands used to sit inside the ring, covering the outer ten screen pixels of the selected object — so with a back
 * object selected, pressing the near edge of the object in front dragged the one behind. The interior has to be
 * transparent, and the edge bands have to be outside the box. Both are asserted by *offset*, because jsdom has no hit
 * testing: a band whose offset puts it inside the ring is the same bug even though every class name is right.
 */
const hittables = [...(chromeOf('back-shape')?.querySelectorAll('[data-handle], .cursor-move') ?? [])];
const outsideBy = (value) => {
  const match = /^-?calc\(-1 \* (.+)\)$/.exec(value ?? '');
  return Boolean(match);
};
const bands = [...(chromeOf('back-shape')?.querySelectorAll('.cursor-move') ?? [])];
check(
  'the drag bands sit outside the selected box, so its edges are not stolen from the element in front',
  bands.length === 4 && bands.every((band) => {
    const st = band.style;
    return outsideBy(st.top) || outsideBy(st.bottom) || outsideBy(st.left) || outsideBy(st.right);
  }),
  bands.map((b) => b.style.cssText).join(' | ')
);
check(
  'the interior of the selected box takes no press at all',
  (() => {
    /* Nothing hittable is anchored to the top-left *inside* the box: bands are negative-offset, dots are centred on
       the rim, and the ring itself is pointer-events-none. */
    const anchoredInside = hittables.filter((node) => {
      const st = node.style;
      const inset = [st.top, st.bottom, st.left, st.right].filter((v) => v === '0');
      return inset.length > 0 && !node.hasAttribute('data-handle');
    });
    return anchoredInside.length === 0;
    // A dot may sit at `top: 0` — it is half outside the box and centred on the corner, which is what a handle is.
  })(),
  hittables.map((n) => n.style.cssText).join(' | ')
);

/* ── the handles are big enough to press ───────────────────────────────────────────────────────── */

const grab = hittables.find((n) => n.hasAttribute('data-handle'));
check('a resize handle exists to measure', Boolean(grab));
check(
  'a handle carries a grab target larger than the dot it draws',
  parseFloat(grab?.style.width ?? '0') > CANVAS_CHROME.handleDot,
  `${grab?.style.width} vs a ${CANVAS_CHROME.handleDot} px dot`
);
check(
  '…and the dot is centred in it rather than doubling the offset',
  /-?\d/.test(grab?.style.marginLeft ?? '') && /-?\d/.test(grab?.style.marginTop ?? ''),
  `margin ${grab?.style.marginLeft} / ${grab?.style.marginTop}`
);

/* ── the gestures land on the selected object ───────────────────────────────────────────────── */

await paint(page.elements);
await select('back-shape');
writes = [];
const handle = chromeOf('back-shape')?.querySelector('[data-handle="se"]') ?? chromeOf('back-shape')?.querySelector('[data-handle]');
check('the back element has a resize handle', Boolean(handle));
handle?.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 280, clientY: 240 }));
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 330, clientY: 280 }));
await settle(90);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(90);
const resizeTargets = writes.filter((w) => w[0] === 'updateElement').map((w) => w[1]);
check(
  'a resize on the chrome resizes the back element, not the one in front',
  resizeTargets.length > 0 && resizeTargets.every((id) => id === 'back-shape'),
  resizeTargets.join(', ') || 'nothing written'
);
check(
  '…and the resize is a real change',
  writes.some((w) => w[0] === 'updateElement' && w[2].width > BACK.width),
  JSON.stringify(writes.filter((w) => w[0] === 'updateElement').at(-1)?.[2] ?? null)
);

writes = [];
const grip = chromeOf('back-shape')?.querySelector('.cursor-move');
check('the back element has a drag band', Boolean(grip));
grip?.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 120, clientY: 120 }));
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 170, clientY: 150 }));
await settle(90);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(90);
const moved = writes.find((w) => w[0] === 'updateElementsBatch');
check(
  'a drag on the chrome moves the back element, not the one in front',
  Boolean(moved) && Object.keys(moved[1]).join() === 'back-shape',
  moved ? JSON.stringify(moved[1]) : 'nothing written'
);

/* ── the chrome must not double-count a drag ─────────────────────────────────────────────────── */

writes = [];
const follow = chromeOf('back-shape')?.querySelector('.cursor-move');
follow?.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 120, clientY: 120 }));
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 170, clientY: 140 }));
await settle(90);
const during = chromeOf('back-shape');
/*
 * The box is painted as moving by a `translate3d` preview; its *document* position does not change until the drop,
 * and neither does the chrome. They have to stay the same number, because the chrome is positioned in the same
 * coordinates as the box it surrounds — and adding the preview's delta to it (which is what this used to do) put the
 * handles a preview-delta away from the corners they mark. `check-selection-drag-layer` drives the same gesture with
 * the document written underneath and holds the two together frame by frame.
 */
check(
  'the chrome stays on the box it surrounds, which the preview moves only in paint',
  parseFloat(during?.style.left ?? '0') === BACK.x && parseFloat(during?.style.top ?? '0') === BACK.y,
  `chrome ${during?.style.left},${during?.style.top} vs box ${BACK.x},${BACK.y}`
);
check(
  '…and the box really is painted as moving',
  /translate3d\(/.test(boxOf('back-shape')?.style.transform ?? ''),
  boxOf('back-shape')?.style.transform
);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));

/* ── the exceptions, which are the whole difficulty ─────────────────────────────────────────── */

await paint([
  { ...BACK, locked: true },
  { ...FRONT, zIndex: 9 },
]);
await select('back-shape');
check('a locked object gets no resize handles', !chromeOf('back-shape'), chromeOf('back-shape') ? 'chrome drawn' : '');

await paint([
  { ...BACK, type: 'text', text: 'Typing', fontSize: 24, fontFamily: 'Inter' },
  { ...FRONT, zIndex: 9 },
]);
await select('back-shape');
const textBox = boxOf('back-shape');
textBox?.dispatchEvent(new win.MouseEvent('dblclick', { bubbles: true, cancelable: true, button: 0 }));
await settle(150);
check(
  'a text box being typed into does not get an overlay over it',
  !chromeOf('back-shape'),
  chromeOf('back-shape') ? 'an overlay would take the caret and the text selection' : ''
);

rmSync(outDir, { recursive: true, force: true });

console.log(failures === 0 ? `\nselection layer: ${total}/${total} checks passed` : `\nselection layer: ${total - failures}/${total} checks passed`);
if (failures > 0) process.exitCode = 1;
