/**
 * A move gesture, end to end: the box, the chrome, and the document during the drag.
 *
 * The reported symptom — "select a layer from the list, then try to drag it, and the whole element jumps or drags from
 * the wrong place" — has one cause that is easy to get wrong and hard to see in a static gate: a drag paints a
 * `translate3d` preview and leaves the document alone until the drop, so anything that also writes the document
 * mid-gesture moves the element without the preview knowing. The selection chrome then sits anchored where the drag
 * started while the box runs away from it, and pressing the visible edge grabs empty space.
 *
 * So this drives the real component through a real press/move/release and asserts that the chrome and the box agree
 * on every frame — including the frames where the document has already been written.
 *
 *   npm run check:selection-drag-layer
 */
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'vite';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = win.HTMLElement;
globalThis.Element = win.Element;
globalThis.Node = win.Node;
globalThis.CustomEvent = win.CustomEvent;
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

const outDir = join(process.cwd(), 'node_modules', '.cache', 'selection-drag-layer');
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

const base = (id, extra = {}) => ({
  id, type: 'shape', name: id, x: 120, y: 120, width: 200, height: 160, rotation: 0, zIndex: 5, visible: true,
  shapeType: 'rectangle', fillColor: '#c4b5fd', strokeColor: '#7c3aed', strokeWidth: 2, ...extra,
});
/* The object in front, at a lower x than the back one's top-left: a press at (140,140) lands on the FRONT object. */
const FRONT = base('front', { x: 40, y: 40, width: 520, height: 420, zIndex: 9 });
const BACK = base('back', { x: 120, y: 120, zIndex: 2 });

const page = {
  id: 'page-1', name: 'Sheet', width: 816, height: 1056, orientation: 'portrait', backgroundColor: '#ffffff',
  margins: { top: 0, right: 0, bottom: 0, left: 0 }, guides: [], elements: [BACK, FRONT],
};
const project = { name: 'Doc', pages: [page], activePageIndex: 0 };

/*
 * The context records the writes and applies nothing.
 *
 * That is what the real context does for a *transient* write during a gesture: `setProjectState` is deferred, so the
 * element keeps its starting numbers until the drop and the `translate3d` preview is the only thing that moves. A stub
 * that applied the transient write would be testing a different program — and it would hide the bug below, because the
 * preview's delta and the document's position would then agree by accident.
 */
let selection = ['back'];
const writes = [];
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
  updateElement: (id, patch, options) => {
    writes.push(['updateElement', id, patch, Boolean(options?.transient)]);
    if (!options?.transient) {
      page.elements = page.elements.map((el) => (el.id === id ? { ...el, ...patch } : el));
      repaint();
    }
  },
  updateElementsBatch: (positions, options) => {
    writes.push(['updateElementsBatch', positions, Boolean(options?.transient)]);
    if (!options?.transient) {
      page.elements = page.elements.map((el) => (positions[el.id] ? { ...el, ...positions[el.id] } : el));
      repaint();
    }
  },
  beginInteraction: noop,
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
const settle = (ms = 90) => new Promise((resolve) => setTimeout(resolve, ms));
let paintTick = 0;
const repaint = () => {
  paintTick += 1;
  root.render(React.createElement(PageCanvas, { page, pageIndex: 0, cursorX: paintTick }));
};

repaint();
await settle(200);

const chromeOf = (id) => host.querySelector(`[data-element-chrome-for="${id}"]`);
const boxOf = (id) => host.querySelector(`#element-${id}`);
const left = (node) => parseFloat(node?.style.left ?? 'NaN');
const top = (node) => parseFloat(node?.style.top ?? 'NaN');

check('the back object is selected and has chrome', Boolean(chromeOf('back')));
check('the front object is above it', Number(boxOf('front')?.style.zIndex) > Number(boxOf('back')?.style.zIndex));

/* ── a move on the chrome: the box and the chrome must agree on every frame ────────────────────── */

const band = chromeOf('back')?.querySelector('.cursor-move');
check('the chrome has a drag band to press', Boolean(band));

band?.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 140, clientY: 140 }));
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 180, clientY: 170 }));
await settle(90);

const frameOne = {
  box: left(boxOf('back')),
  chrome: left(chromeOf('back')),
  boxTop: top(boxOf('back')),
  chromeTop: top(chromeOf('back')),
};
check(
  'after the first move the chrome is on the box',
  frameOne.box === frameOne.chrome && frameOne.boxTop === frameOne.chromeTop,
  `box ${frameOne.box},${frameOne.boxTop} · chrome ${frameOne.chrome},${frameOne.chromeTop}`
);

win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 260, clientY: 240 }));
await settle(90);
const frameTwo = { box: left(boxOf('back')), chrome: left(chromeOf('back')) };
check(
  'after the second move they are still together',
  frameTwo.box === frameTwo.chrome,
  `box ${frameTwo.box} · chrome ${frameTwo.chrome}`
);
check(
  'the box is painted as moving, by the preview transform',
  /translate3d\(/.test(boxOf('back')?.style.transform ?? ''),
  boxOf('back')?.style.transform
);
check(
  '…and the document has not been written yet',
  !writes.some((w) => w[0] === 'updateElementsBatch'),
  'the document waits for the drop; that is what the preview is for'
);

win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);
check(
  'on release the chrome lands where the box is',
  left(boxOf('back')) === left(chromeOf('back')),
  `box ${left(boxOf('back'))} · chrome ${left(chromeOf('back'))}`
);
check(
  'the release writes the position once, not once per frame',
  writes.filter((w) => w[0] === 'updateElementsBatch').length === 1,
  String(writes.filter((w) => w[0] === 'updateElementsBatch').length)
);

/* ── and pressing the object in front gets the object in front ─────────────────────────────────── */

/*
 * Clear the selection first. The previous section left `back` selected, and a press *inside the selected layer* now
 * deliberately belongs to it — `check:selection-reach` is the gate for that rule. Here the question is the opposite
 * one: with nothing selected, does a press on the front object reach the front object? Without this the two rules
 * would read as a contradiction, and only the older one would be tested.
 */
globalThis.__ctx.clearSelection();
await settle(120);
repaint();
await settle(120);
writes.length = 0;
const press = (x, y) => boxOf('front')?.dispatchEvent(
  new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y })
);
press(140, 140);
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 200, clientY: 200 }));
await settle(90);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);

/*
 * What this asserts is the *wiring*, not the hit test: jsdom cannot ask "which box is on top at this point", so the
 * press here goes to the front element directly. What it proves is that the front element, once pressed, actually
 * moves — so if the reader's report persists, the remaining suspect is hit testing (something of the selected object's
 * chrome covering the front one), not the gesture plumbing.
 */
const frontMoved = writes.some((w) => w[0] === 'updateElementsBatch' && Object.keys(w[1]).includes('front'));
check(
  'a press on the front object moves the front object',
  frontMoved,
  writes.map((w) => w[0] + ':' + (w[0] === 'updateElementsBatch' ? Object.keys(w[1]).join('+') : w[1])).join(' | ') || 'nothing written'
);

rmSync(outDir, { recursive: true, force: true });

console.log(failures === 0 ? `\nselection drag + layer: ${total}/${total} checks passed` : `\nselection drag + layer: ${total - failures}/${total} checks passed`);
if (failures > 0) process.exitCode = 1;
