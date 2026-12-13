/**
 * A press inside the *selected* layer belongs to that layer, even when something covers it.
 *
 * This is the second half of the selection story the Layers panel promises. Selecting a covered object from the list
 * is only useful if the next press acts on it: otherwise the press is handed to whatever is painted on top, and a
 * selected object underneath a label can never be nudged, scaled or repositioned without first moving the label.
 *
 * The decision lives in `pickPressTarget` and is applied by the page box's capture-phase press router. The gate holds
 * both halves of it:
 *
 *   · the frontmost *selected* object under the pointer wins the press, through real React state;
 *   · a Shift press is exempt and stays front-to-back, and a press *outside* the selected object is untouched;
 *   · the geometry agrees with the renderer, including rotation about the box centre.
 *
 * Note why the harness can see this at all: the browser code is a native capture listener, so the test must simulate
 * the browser's decision by dispatching the press at the covering box — a JS `dispatchEvent` skips hit testing
 * entirely, which makes this the one case a DOM harness can prove. No browser is needed for the rest.
 *
 *   npm run check:selection-reach
 */
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'vite';
import { isPointInsideElement, pickPressTarget } from '../src/utils/hitTest.ts';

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

/* The page box is 816 × 1056 at (0,0), scale 1 — the same stub the other canvas gates use. */
const rectBox = (left, top, width, height) => ({
  left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON() {},
});
const rectStub = function rect() {
  if (!this.hasAttribute?.('data-page-element') && !this.hasAttribute?.('data-paper-canvas')) return rectBox(0, 0, 0, 0);
  if (this.hasAttribute?.('data-paper-canvas')) {
    return rectBox(0, 0, parseFloat(this.style?.width) || 816, parseFloat(this.style?.height) || 1056);
  }
  return rectBox(parseFloat(this.style?.left) || 0, parseFloat(this.style?.top) || 0, parseFloat(this.style?.width) || 0, parseFloat(this.style?.height) || 0);
};
win.Element.prototype.getBoundingClientRect = rectStub;
win.HTMLElement.prototype.getBoundingClientRect = rectStub;

const outDir = join(process.cwd(), 'node_modules', '.cache', 'selection-reach');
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
  id, type: 'shape', name: id, x: 100, y: 100, width: 200, height: 160, rotation: 0, zIndex: 5, visible: true,
  shapeType: 'rectangle', fillColor: '#c4b5fd', strokeColor: '#7c3aed', strokeWidth: 2, ...extra,
});
/* `bottom` is the covered layer; `top` sits over it and is a little wider on every side. */
const BOTTOM = base('bottom', { x: 100, y: 100, width: 200, height: 160, zIndex: 2 });
const TOP = base('top', { x: 60, y: 60, width: 400, height: 320, zIndex: 9 });

let page = {
  id: 'page-1', name: 'Sheet', width: 816, height: 1056, orientation: 'portrait', backgroundColor: '#ffffff',
  margins: { top: 0, right: 0, bottom: 0, left: 0 }, guides: [], elements: [BOTTOM, TOP],
};
const project = { name: 'Doc', pages: [page], activePageIndex: 0 };

let selection = ['bottom'];
const writes = [];
const noop = () => {};
let paintTick = 0;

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
  selectElement: (id) => { selection = [id]; repaint(); },
  selectElements: (ids) => { selection = [...ids]; repaint(); },
  clearSelection: () => { selection = []; repaint(); },
  closeWorkspacePanels: noop,
  liveBackdropPreview: null,
  updateElement: (id, patch, options) => { writes.push(['updateElement', id, patch, Boolean(options?.transient)]); },
  updateElementsBatch: (positions, options) => { writes.push(['updateElementsBatch', positions, Boolean(options?.transient)]); },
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
const repaint = () => {
  paintTick += 1;
  root.render(React.createElement(PageCanvas, { page, pageIndex: 0, cursorX: paintTick }));
};

repaint();
await settle(200);

const box = (id) => host.querySelector(`#element-${id}`);
const pageBox = host.querySelector('[data-paper-canvas="true"]') ?? host.querySelector('[data-paper-canvas]');
const press = (target, clientX, clientY, extra = {}) =>
  target.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX, clientY, ...extra }));

check('the page box is rendered', Boolean(pageBox));
check('both layers are rendered', Boolean(box('bottom')) && Boolean(box('top')));

/* ── 1. the reported case: press inside the selected, covered layer ───────────────────────────── */

writes.length = 0;
selection = ['bottom'];
repaint();
await settle(120);

/* (150, 150) is inside both; the browser would hand this to `top`. */
press(box('top'), 150, 150);
await settle(60);
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 210, clientY: 200 }));
await settle(90);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);

const commit = writes.find((w) => w[0] === 'updateElementsBatch');
check(
  'pressing inside the selected covered layer moves that layer',
  commit ? Object.keys(commit[1]).join() === 'bottom' : false,
  commit ? JSON.stringify(commit[1]) : 'nothing committed'
);
check(
  '…and not the layer on top of it',
  commit ? !('top' in commit[1]) : false,
  commit ? Object.keys(commit[1]).join() : ''
);
check('…and the selection did not move to the covering layer', selection.join() === 'bottom', selection.join());

/* ── 2. a press outside the selected layer belongs to the covering one ────────────────────────── */

writes.length = 0;
selection = ['bottom'];
repaint();
await settle(120);
/* (70, 70) is inside `top` only. Nothing selected is under it, so the press is a normal one. */
press(box('top'), 70, 70);
await settle(60);
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 110, clientY: 110 }));
await settle(90);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);
const outside = writes.find((w) => w[0] === 'updateElementsBatch');
check(
  'a press outside the selected layer moves the layer under the pointer',
  outside ? Object.keys(outside[1]).join() === 'top' : false,
  outside ? JSON.stringify(outside[1]) : 'nothing committed'
);

/* ── 3. Shift is exempt: extending a selection reaches the covering layer ─────────────────────── */

writes.length = 0;
selection = ['bottom'];
repaint();
await settle(120);
press(box('top'), 150, 150, { shiftKey: true });
await settle(60);
check(
  'a shift press still selects the covering layer',
  selection.includes('top'),
  selection.join()
);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);
const shiftCommit = writes.find((w) => w[0] === 'updateElementsBatch');
check(
  '…and its press was not redirected to the selected layer',
  !shiftCommit || 'top' in shiftCommit[1],
  shiftCommit ? JSON.stringify(shiftCommit[1]) : 'no commit (press only)'
);

/* ── 4. geometry: the rotated box, as the renderer paints it ─────────────────────────────────── */

const tilted = { x: 100, y: 100, width: 200, height: 100, rotation: 90 };
check(
  'a tilted box contains a point on its long axis after rotating',
  isPointInsideElement({ x: 150, y: 200 }, tilted) === true
);
check(
  '…and not the untouched corner the unrotated box would claim',
  isPointInsideElement({ x: 110, y: 110 }, tilted) === false
);
check(
  'a zero-rotation box is the plain rectangle',
  isPointInsideElement({ x: 100, y: 100 }, { ...tilted, rotation: 0 }) === true &&
    isPointInsideElement({ x: 99, y: 100 }, { ...tilted, rotation: 0 }) === false
);
check(
  'hidden and locked layers are not pressable',
  pickPressTarget([{ ...BOTTOM, visible: false }, { ...BOTTOM, id: 'locked', locked: true }], { x: 150, y: 150 }, {
    selectedIds: ['locked'],
    extending: false,
  }) === null
);
check(
  'the frontmost selected layer wins, not the frontmost layer',
  pickPressTarget([BOTTOM, TOP], { x: 150, y: 150 }, { selectedIds: ['bottom'], extending: false })?.id === 'bottom'
);
check(
  'with nothing selected, the frontmost layer wins',
  pickPressTarget([BOTTOM, TOP], { x: 150, y: 150 }, { selectedIds: [], extending: false })?.id === 'top'
);
check(
  'when both are selected, the frontmost of them wins',
  pickPressTarget([BOTTOM, TOP], { x: 150, y: 150 }, { selectedIds: ['bottom', 'top'], extending: false })?.id === 'top'
);
check(
  'an extending press ignores the selection entirely',
  pickPressTarget([BOTTOM, TOP], { x: 150, y: 150 }, { selectedIds: ['bottom'], extending: true })?.id === 'top'
);

rmSync(outDir, { recursive: true, force: true });

console.log(failures === 0 ? `\nselection reach: ${total}/${total} checks passed` : `\nselection reach: ${total - failures}/${total} checks passed`);
