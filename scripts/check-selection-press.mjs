/**
 * Pressing an unselected object must move *only* that object.
 *
 * The bug: with one layer selected, a plain press on a different, unselected layer queues a selection change — and
 * `collectDragStartPositions` was then called with the selection from *this* render, which still names the old layer.
 * The selector takes the union of "is in the selection" and "is the element pressed", so the gesture moved both: the
 * newly pressed object and the one that had been selected before. On screen, pressing a layer that happens to overlap a
 * selected one dragged the two together, and the object underneath appeared to follow the pointer.
 *
 * Note the direction of this test: it starts with `bottom` selected, presses `top`, and holds `bottom` still. That is
 * the case the reviewer described and the one the previous gates could not see, because every one of them pressed the
 * element that was already selected.
 *
 *   npm run check:selection-press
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
  if (!this.hasAttribute?.('data-page-element') && !this.hasAttribute?.('data-paper-canvas')) return rectBox(0, 0, 0, 0);
  if (this.hasAttribute?.('data-paper-canvas')) {
    return rectBox(0, 0, parseFloat(this.style?.width) || 816, parseFloat(this.style?.height) || 1056);
  }
  return rectBox(parseFloat(this.style?.left) || 0, parseFloat(this.style?.top) || 0, parseFloat(this.style?.width) || 0, parseFloat(this.style?.height) || 0);
};
win.Element.prototype.getBoundingClientRect = rectStub;
win.HTMLElement.prototype.getBoundingClientRect = rectStub;

const outDir = join(process.cwd(), 'node_modules', '.cache', 'selection-press');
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
/* `bottom` is selected first; `top` overlaps it entirely and is pressed second. */
const BOTTOM = base('bottom', { x: 100, y: 100, zIndex: 2 });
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
  /* The real `selectElement` sets state, which re-renders. That re-render is the whole point of this test. */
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
  const canvas = React.createElement(PageCanvas, { page, pageIndex: 0, cursorX: paintTick });
  root.render(canvas);
};

repaint();
await settle(200);

const box = (id) => host.querySelector(`#element-${id}`);
const previewOf = (id) => box(id)?.style.transform ?? '';

check('both elements are rendered', Boolean(box('bottom')) && Boolean(box('top')));
check('bottom starts selected', selection.join() === 'bottom', selection.join());

/* ── the reported case: bottom selected, press top, drag ──────────────────────────────────────── */

/* (70, 70) is inside `top` but outside `bottom`, so this is a press on *only* the unselected layer. A press on the
 * part of `top` that covers the selected `bottom` is a different case, and now deliberately a different answer —
 * see `check-selection-reach`. */
box('top')?.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 70, clientY: 70 }));
await settle(60);
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 190, clientY: 180 }));
await settle(90);

check(
  'the pressed element is painted as moving',
  /translate3d\(/.test(previewOf('top')),
  previewOf('top')
);
check(
  'the previously selected element is NOT painted as moving',
  !/translate3d\(/.test(previewOf('bottom')),
  previewOf('bottom') || '(no transform)'
);

const duringBottom = previewOf('bottom');
check(
  '…on a second frame as well',
  (() => {
    win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 250, clientY: 240 }));
    return true;
  })(),
  ''
);
await settle(90);
check(
  '…and it stays still while the pointer keeps moving',
  previewOf('bottom') === duringBottom,
  `${duringBottom} → ${previewOf('bottom')}`
);

win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);

const commit = writes.find((w) => w[0] === 'updateElementsBatch');
check('the release commits something', Boolean(commit));
check(
  'the commit contains only the pressed element',
  commit ? Object.keys(commit[1]).join() === 'top' : false,
  commit ? JSON.stringify(commit[1]) : 'nothing committed'
);
check(
  'bottom is not in the commit at all',
  commit ? !('bottom' in commit[1]) : false,
  commit ? Object.keys(commit[1]).join() : ''
);

/* ── and pressing the selected element still moves just it ────────────────────────────────────── */

writes.length = 0;
selection = ['bottom'];
repaint();
await settle(120);
box('bottom')?.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 150, clientY: 150 }));
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 210, clientY: 200 }));
await settle(90);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);
const second = writes.find((w) => w[0] === 'updateElementsBatch');
check(
  'pressing the already-selected element moves only that element',
  second ? Object.keys(second[1]).join() === 'bottom' : false,
  second ? JSON.stringify(second[1]) : 'nothing committed'
);

/* ── shift-press on an unselected element moves the whole new set ─────────────────────────────── */

writes.length = 0;
selection = ['bottom'];
repaint();
await settle(120);
box('top')?.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, shiftKey: true, clientX: 120, clientY: 120 }));
win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 180, clientY: 160 }));
await settle(90);
win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true }));
await settle(120);
const multi = writes.find((w) => w[0] === 'updateElementsBatch');
check(
  'a shift-press drags the whole set it is building',
  multi ? Object.keys(multi[1]).sort().join() === 'bottom,top' : false,
  multi ? JSON.stringify(multi[1]) : 'nothing committed'
);

rmSync(outDir, { recursive: true, force: true });

console.log(failures === 0 ? `\nselection press: ${total}/${total} checks passed` : `\nselection press: ${total - failures}/${total} checks passed`);
if (failures > 0) process.exitCode = 1;
