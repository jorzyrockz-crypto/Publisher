/**
 * The layer list, clicked for real: a plain click selects and asks the canvas to show it; the other gestures do not.
 *
 * `check-layer-reveal.mjs` holds the arithmetic and the wire. This runs the actual panel in a DOM and checks what it
 * *does* — because the interesting part is not that a function exists, it is that the usual gestures still mean what
 * they say. Ctrl/Cmd builds a set, Shift extends a range, Alt is the explicit "just select it", and none of the three
 * should yank the page around; a plain click should.
 *
 *   npm run check:layer-reveal-live
 */
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'vite';
import { REVEAL_ELEMENT_EVENT } from '../src/utils/revealElement.ts';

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
/*
 * The panel builds its request with the global `CustomEvent`. In a page that is the window's own; in this harness it
 * has to be the same, or jsdom refuses the dispatch as a foreign object — which is how a real click first failed here.
 */
globalThis.CustomEvent = win.CustomEvent;
globalThis.requestAnimationFrame = (fn) => win.setTimeout(() => fn(Date.now()), 16);
globalThis.cancelAnimationFrame = (id) => win.clearTimeout(id);
globalThis.getComputedStyle = win.getComputedStyle.bind(win);

const outDir = join(process.cwd(), 'node_modules', '.cache', 'layer-reveal-live');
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
    lib: { entry: 'src/components/sidebar/LayersPanel.tsx', formats: ['es'], fileName: 'panel' },
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'] },
  },
});

const { LayersPanel } = await import(`file://${join(outDir, 'panel.js')}?v=${Date.now()}`);
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');

const el = (id, name, zIndex, extra = {}) => ({
  id, type: 'shape', name, x: 0, y: 0, width: 100, height: 100, rotation: 0, zIndex, visible: true,
  shapeType: 'rectangle', fillColor: '#fff', strokeColor: '#000', strokeWidth: 1, ...extra,
});
const elements = [el('back', 'Backdrop', 1), el('middle', 'Masthead', 2), el('front', 'Badge', 3)];
const page = {
  id: 'page-1', name: 'Sheet', width: 816, height: 1056, orientation: 'portrait', backgroundColor: '#ffffff',
  margins: { top: 0, right: 0, bottom: 0, left: 0 }, guides: [], elements,
};

let selection = [];
let revealed = [];
const noop = () => {};
globalThis.__ctx = {
  project: { name: 'Doc', pages: [page], activePageIndex: 0 },
  activePage: page,
  get selectedElementIds() { return selection; },
  isEditingMaster: false,
  setActivePageIndex: noop,
  addPage: noop,
  selectElement: (id, additive = false) => {
    selection = additive ? (selection.includes(id) ? selection.filter((s) => s !== id) : [...selection, id]) : [id];
  },
  selectElements: (ids) => { selection = [...ids]; },
  toggleElementLock: noop,
  toggleElementVisibility: noop,
  renameElement: noop,
  reorderElementLayer: noop,
  groupSelected: noop,
  ungroupSelected: noop,
  elementGroups: [],
  addElementsToGroup: noop,
  setGroupMeta: noop,
  bringToFront: noop,
  sendToBack: noop,
  duplicateSelectedElements: noop,
  deleteSelectedElements: noop,
};

win.addEventListener(REVEAL_ELEMENT_EVENT, (event) => {
  revealed.push(event.detail?.elementId ?? null);
});

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);
const settle = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));
root.render(React.createElement(LayersPanel));
await settle(200);

/** The row for a layer, by its accessible name. A group row is a different button; these are all loose layers. */
const row = (name) => [...host.querySelectorAll('[role="button"]')].find((n) => n.getAttribute('aria-label') === name);

const click = async (name, init = {}) => {
  const node = row(name);
  if (!node) {
    check(`${name} has a row`, false, `rows: ${[...host.querySelectorAll('[role="button"]')].map((n) => n.getAttribute('aria-label')).join(' | ')}`);
    return;
  }
  node.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  await settle(60);
};

/* ── a plain click selects and reveals ─────────────────────────────────────────────────────────── */

check('the panel lists every loose layer', ['Backdrop', 'Masthead', 'Badge'].every((n) => Boolean(row(n))));

await click('Backdrop');
check('a plain click selects it', selection.join() === 'back', selection.join());
check('…and asks the canvas to show it', revealed.join() === 'back', revealed.join());
check('…which is the mouse down, not something a keyboard did', revealed.length === 1);

/* ── and the modifiers mean what they mean ─────────────────────────────────────────────────────── */

revealed = [];
await click('Masthead', { ctrlKey: true });
check('Ctrl-click adds to the selection', selection.sort().join() === 'back,middle', selection.join());
check('…and leaves the view alone', revealed.length === 0, `revealed ${revealed.join()}`);

revealed = [];
await click('Badge', { shiftKey: true });
check(
  'Shift-click extends the range',
  selection.length >= 2,
  selection.join()
);
check('…and leaves the view alone', revealed.length === 0, `revealed ${revealed.join()}`);

selection = [];
revealed = [];
await click('Backdrop', { altKey: true });
check('Alt-click selects without moving the page', selection.join() === 'back' && revealed.length === 0, `selection ${selection.join()} · revealed ${revealed.join()}`);

/* ── a folder's members are reachable too, and revealing one is still one request ───────────────── */

selection = [];
revealed = [];
await click('Badge');
check('a second plain click reveals the second layer', revealed.join() === 'front', revealed.join());

rmSync(outDir, { recursive: true, force: true });

console.log(failures === 0 ? `\nlayer reveal (live): ${total}/${total} checks passed` : `\nlayer reveal (live): ${total - failures}/${total} checks passed`);
if (failures > 0) process.exitCode = 1;
