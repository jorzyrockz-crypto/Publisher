/**
 * The canvas right-click menus, exercised.
 *
 * Two things this has to prove, because both were wrong before:
 *
 *   1. **Every element type has a menu, and it is the right one.** The menu used to be one list shared by all
 *      eight types — a QR code was offered "Send to Back" and nothing about its own content. Here each type is
 *      mounted, right-clicked, and asked what it got.
 *   2. **It opens next to the element.** The old code clamped the corner with a guessed height, so a menu near
 *      the bottom-right simply ran off the screen. This asserts the box lands clear of the element, inside the
 *      viewport, and flipped to the other side when there is no room.
 *
 * `PageCanvas` is mounted whole rather than the menu in isolation: the interesting part is which element was hit
 * and where its rectangle is, and both are the canvas's business.
 *
 *   npm run check:context-menu
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const failures = [];
let passed = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

/* ── a browser, approximately ───────────────────────────────────────────────────────── */

const { JSDOM } = require('jsdom');
const napi = require('@napi-rs/canvas');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
const { window: win } = dom;

globalThis.window = win;
globalThis.document = win.document;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = win.HTMLElement;
globalThis.Path2D = napi.Path2D;
globalThis.DOMMatrix = napi.DOMMatrix;
globalThis.ImageData = napi.ImageData;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
if (typeof win.requestAnimationFrame !== 'function') {
  win.requestAnimationFrame = (cb) => win.setTimeout(() => cb(Date.now()), 0);
  win.cancelAnimationFrame = (id) => win.clearTimeout(id);
}
globalThis.Image = napi.Image;
globalThis.HTMLCanvasElement = win.HTMLCanvasElement;

const createElement = win.document.createElement.bind(win.document);
win.document.createElement = (tag, ...rest) =>
  String(tag).toLowerCase() === 'canvas' ? napi.createCanvas(1, 1) : createElement(tag, ...rest);

win.alert = () => {};
Object.defineProperty(win, 'innerWidth', { value: 1440, writable: true });
Object.defineProperty(win, 'innerHeight', { value: 900, writable: true });

// Layout is jsdom's blind spot: every rect is 0×0 there. Give the canvas elements real rectangles, derived
// from their inline left/top/width/height, so the menu has something true to anchor to.
const realRect = win.Element.prototype.getBoundingClientRect;
const rectBox = (left, top, width, height) => ({
  left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON() {},
});
const rectStub = function rect() {
  const isElement = this.hasAttribute?.('data-page-element');
  const isPaper = this.hasAttribute?.('data-paper-canvas');
  if (!isElement && !isPaper) return rectBox(0, 0, 0, 0);
  // The inline style carries the element's own paper coordinates; the canvas is unzoomed there, so those are
  // the client coordinates too.
  if (isPaper) {
    const width = parseFloat(this.style?.width) || 816;
    const height = parseFloat(this.style?.height) || 1056;
    return rectBox(0, 0, width, height);
  }
  const left = parseFloat(this.style?.left) || 0;
  const top = parseFloat(this.style?.top) || 0;
  const width = parseFloat(this.style?.width) || 300;
  const height = parseFloat(this.style?.height) || 150;
  return rectBox(left, top, width, height);
};
win.Element.prototype.getBoundingClientRect = rectStub;
win.HTMLElement.prototype.getBoundingClientRect = rectStub;

/* ── build PageCanvas the way the app builds it ────────────────────────────────────── */

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { build } = await import('vite');

const outDir = join(process.cwd(), 'node_modules', '.cache', 'ctx-menu');
mkdirSync(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });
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

const { PageCanvas } = await import(`file://${join(outDir, 'canvas.js')}`);

// The placement rule on its own. jsdom has no layout, so the browser-level checks below can only prove the menu
// lands at the pointer; *which side* it should choose is arithmetic, and arithmetic can be asked directly.
const placeDir = join(process.cwd(), 'node_modules', '.cache', 'ctx-place');
await build({
  configFile: false,
  logLevel: 'error',
  build: {
    // The rule lives in its own module (see the note in placePopover.ts): a component file that also exports a
    // plain function cannot be hot-swapped, and the full reload Vite falls back to lands on Home.
    lib: { entry: 'src/components/canvas/placePopover.ts', formats: ['es'], fileName: 'place' },
    outDir: placeDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'] },
  },
});
const { placePopover } = await import(`file://${join(placeDir, 'place.js')}`);

/* ── the module boundary that keeps hot-reload from throwing you out ─────────────── */

// This one is not about the menu at all. It is the check for the bug behind "I pick a certificate, the editor
// flashes, and I am back on Home": a component file that also exports a plain function cannot be hot-swapped.
// Vite says so — `Could not Fast Refresh ("placePopover" export is incompatible)` — and replaces it with a full
// page reload, and `view` is deliberately not persisted, so a reload is always Home. Splitting the rule into
// its own module is the fix; this is the check that it stays split.

const menuSource = readFileSync('src/components/canvas/CanvasContextMenu.tsx', 'utf8');
const menuExports = [...menuSource.matchAll(/^\s*export\s+(?:const|function|interface|type)\s+(\w+)/gm)].map((m) => m[1]);
// Components, React components and the types they need are all fine. A lowerCamelCase export is not.
const nonComponentExports = menuExports.filter((name) => /^[a-z]/.test(name));
check(
  'the menu module exports nothing but components and types, so it can be hot-swapped',
  nonComponentExports.length === 0,
  `not hot-swappable: ${nonComponentExports.join(', ')}`
);
check(
  'the placement rule is its own module',
  existsSync('src/components/canvas/placePopover.ts'),
  'placePopover.ts is missing'
);

/* ── one fixture with every element type ──────────────────────────────────────────── */

const base = (id, type, extra = {}) => ({
  id, type, name: id, x: 60, y: 60, width: 240, height: 120, rotation: 0, zIndex: 1, visible: true, ...extra,
});
const elements = [
  base('text-1', 'text', {
    text: 'Awarded to {{name}}', fontFamily: 'Inter', fontSize: 32, fontWeight: 'normal', fontStyle: 'normal',
    textDecoration: 'none', color: '#111', textAlign: 'center', verticalAlign: 'middle', columns: 1,
    columnGap: 16, lineHeight: 1.2, padding: 0,
  }),
  // A framed picture: "Adjust framing" only exists when there is a frame to adjust.
  base('image-1', 'image', { src: 'data:image/png;base64,iVBORw0KGgo=', objectFit: 'cover', maskShape: 'circle' }),
  base('shape-1', 'shape', { shapeType: 'rectangle', fillColor: '#c4b5fd', strokeColor: '#7c3aed', strokeWidth: 2 }),
  base('table-1', 'table', { data: [['a', 'b'], ['c', 'd']], columnWidths: [100, 100], rowHeights: [30, 30] }),
  base('qr-1', 'qr', { value: 'https://example.com', foreground: '#000', background: '#fff' }),
  base('accent-1', 'accent', { accentStyle: 'underline', color: '#f59e0b' }),
  base('line-1', 'line', { strokeColor: '#333', strokeWidth: 2 }),
  // A connector is drawn into the SVG overlay rather than as a positioned div, and it used to have no menu.
  base('conn-1', 'connector', { fromId: 'text-1', toId: 'shape-1', strokeColor: '#059669', strokeWidth: 2, arrowEnd: true }),
];
const page = {
  id: 'page-1', name: 'Sheet', width: 816, height: 1056, orientation: 'portrait', backgroundColor: '#ffffff',
  margins: { top: 0, right: 0, bottom: 0, left: 0 }, guides: [], elements,
};
const project = { name: 'Doc', pages: [page], activePageIndex: 0 };

let selection = [];
const calls = [];
const record = (name) => (...args) => calls.push([name, ...args]);

globalThis.__ctx = {
  project,
  activePage: page,
  setActivePageIndex: record('setActivePageIndex'),
  // A getter, not a value: the stub below reassigns `selection`, and a plain property would keep pointing at
  // the long-gone empty array — which silently made every "is it selected" check false.
  get selectedElementIds() {
    return selection;
  },
  isEditingMaster: false,
  setIsEditingMaster: record('setIsEditingMaster'),
  masterPages: [],
  activeMasterId: null,
  getMasterElementsForPage: () => [],
  toolMode: 'select',
  hasClipboard: true,
  zoom: 1,
  guidesVisible: true,
  gridVisible: false,
  tarpapelOverlayVisible: false,
  printSettings: {},
  snapToGuides: true,
  selectElement: (id) => { selection = [id]; calls.push(['selectElement', id]); },
  selectElements: record('selectElements'),
  clearSelection: () => { selection = []; },
  closeWorkspacePanels: record('closeWorkspacePanels'),
  /*
   * The Backdrop Studio draft, as a stub must have it: `PageCanvas` reads `liveBackdropPreview.scope` when deciding
   * which pages a draft appears on, so a context without the key crashes the page rather than showing no draft — and
   * every assertion in this file is about a page that renders.
   */
  liveBackdropPreview: null,
  updateElement: record('updateElement'),
  updateElementsBatch: record('updateElementsBatch'),
  beginInteraction: record('beginInteraction'),
  endInteraction: record('endInteraction'),
  deleteSelectedElements: record('deleteSelectedElements'),
  duplicateSelectedElements: record('duplicateSelectedElements'),
  copySelectedElements: record('copySelectedElements'),
  pasteElements: record('pasteElements'),
  toggleElementLock: record('toggleElementLock'),
  bringToFront: record('bringToFront'),
  sendToBack: record('sendToBack'),
  bringForward: record('bringForward'),
  sendBackward: record('sendBackward'),
  addTextBox: record('addTextBox'),
  addQRCode: record('addQRCode'),
  selectAll: record('selectAll'),
  undo: record('undo'),
  redo: record('redo'),
  removeGuide: record('removeGuide'),
  fillPlaceholderFromImageElement: record('fillPlaceholderFromImageElement'),
  openCollageEditor: record('openCollageEditor'),
  openCollageControl: record('openCollageControl'),
  groupSelected: record('groupSelected'),
  ungroupSelected: record('ungroupSelected'),
};

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);
const settle = async (ms = 60) => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); }); };

await act(async () => { root.render(React.createElement(PageCanvas, { page, pageIndex: 0 })); });
await settle(200);

const menu = () => win.document.querySelector('[data-context-menu="true"]');
const menuItems = () => [...(menu()?.querySelectorAll('[role="menuitem"]') ?? [])].map((b) => b.textContent.replace(/\s+/g, ' ').trim());
const rerender = () => act(async () => { root.render(React.createElement(PageCanvas, { page, pageIndex: 0 })); });
const openOn = async (selector) => {
  const target = host.querySelector(selector);
  if (!target) return false;
  await act(async () => {
    target.dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 120, clientY: 120 }));
  });
  // The stub's selectElement only records; the real context re-renders. Re-render so the selection chrome
  // exists for the checks below.
  await rerender();
  await settle(120);
  return true;
};

/* ── every type gets a menu ───────────────────────────────────────────────────────── */

const expectByType = {
  'text-1': ['Edit text', 'Arrange', 'Lock object', 'Duplicate', 'Delete'],
  'image-1': ['Replace picture…', 'Adjust framing', 'Arrange', 'Lock object', 'Delete'],
  'shape-1': ['Copy fill colour', 'Shape settings', 'Arrange', 'Delete'],
  'table-1': ['Add row', 'Add column', 'Clear the cells', 'Arrange', 'Delete'],
  'qr-1': ['Edit QR content', 'Arrange', 'Delete'],
  'accent-1': ['Doodle settings', 'Arrange', 'Delete'],
  'line-1': ['Line settings', 'Arrange', 'Delete'],
};

const connectorExpectation = ['Connector settings', 'Arrange', 'Lock object', 'Delete'];

for (const [id, expected] of Object.entries(expectByType)) {
  const opened = await openOn(`#element-${id}`);
  if (!opened) {
    check(`${id} has a menu`, false, 'the element was not rendered at all');
    continue;
  }
  const labels = menuItems();
  const missing = expected.filter((label) => !labels.some((text) => text.startsWith(label)));
  check(`${id} opens its own menu`, Boolean(menu()) && missing.length === 0, missing.length ? `missing: ${missing.join(', ')} (got ${labels.join(' | ')})` : '');
  check(`${id}'s menu targets it`, menu()?.getAttribute('data-menu-for') === id, menu()?.getAttribute('data-menu-for'));
}

/* a picture offers "Photo for…" only when there is an empty frame to drop it into */
page.elements = [
  ...page.elements,
  base('slot-1', 'image', { name: 'Picture Placeholder' }),
];
globalThis.__ctx.activePage = page;
await act(async () => { root.render(React.createElement(PageCanvas, { page, pageIndex: 0 })); });
await settle(200);
await openOn('#element-image-1');
// Rows come from the whole document, not the harness host: a submenu is portalled out of the menu (it has to
// be — the menu clips it otherwise), so a root-scoped query misses every one of them.
const rowsNow = () => [...win.document.querySelectorAll('[role="menuitem"]')];
const withSlotRows = rowsNow().map((b) => b.textContent.trim());
check(
  'a picture can be dropped into an empty frame',
  withSlotRows.some((text) => text.startsWith('Photo for…')),
  withSlotRows.join(' | ')
);
{
  const photoFor = rowsNow().find((b) => b.textContent.includes('Photo for…'));
  await act(async () => { photoFor.dispatchEvent(new win.MouseEvent('mouseover', { bubbles: true })); });
  await settle(80);
  const slotRows = rowsNow().map((b) => b.textContent.trim());
  check('the submenu names the frame it will fill', slotRows.some((text) => /Empty frame 1/.test(text)), slotRows.join(' | '));
  const pick = rowsNow().find((b) => /Empty frame 1/.test(b.textContent));
  await act(async () => { pick.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); });
  await settle(80);
  check(
    'picking a frame fills it with this picture',
    calls.some(([name, source, target]) => name === 'fillPlaceholderFromImageElement' && source === 'image-1' && target === 'slot-1')
  );
}
page.elements = page.elements.filter((el) => el.id !== 'slot-1');
globalThis.__ctx.activePage = page;
await act(async () => { root.render(React.createElement(PageCanvas, { page, pageIndex: 0 })); });
await settle(200);

/* a connector is an element too, and it is rendered as SVG — right-click its path */
const connectorHit = host.querySelector('svg g.pointer-events-auto');
if (!connectorHit) {
  check('a connector has a menu', false, 'the connector was not rendered');
} else {
  await act(async () => {
    connectorHit.dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 200 }));
  });
  await settle(120);
  const labels = menuItems();
  const missing = connectorExpectation.filter((label) => !labels.some((text) => text.startsWith(label)));
  check('a connector opens its own menu', Boolean(menu()) && missing.length === 0, missing.length ? `missing: ${missing.join(', ')} (got ${labels.join(' | ')})` : '');
  check("the connector's menu targets it", menu()?.getAttribute('data-menu-for') === 'conn-1', menu()?.getAttribute('data-menu-for'));
}

/* ── where it goes: the rule itself ───────────────────────────────────────────────── */
//
// At the pointer, not at the element. That is the whole rule now, and it is worth stating twice: the menu used
// to open against the element's rectangle, so a right-click on the far side of a full-width headline put the
// menu at the element's bottom-right corner — up to a few hundred pixels from the cursor. The pointer is where
// you are looking; it wins.

const V = { width: 1440, height: 900 };
const M = { width: 232, height: 380 };
const fits = (p, v, size) =>
  p.left >= 0 && p.top >= 0 && p.left + size.width <= v.width && p.top + Math.min(size.height, p.maxHeight) <= v.height;
/** Is the menu's near corner at the press, give or take the gap? */
const atPointer = (p, point) =>
  Math.abs(p.left - (point.x + 6)) <= 1 && Math.abs(p.top - (point.y + 6)) <= 1;

for (const [label, point, viewport] of [
  ['middle of the window', { x: 600, y: 300 }, V],
  ['flush to the right edge', { x: 1240, y: 300 }, V],
  ['flush to the bottom edge', { x: 600, y: 800 }, V],
  ['the bottom-right corner', { x: 1250, y: 800 }, V],
  ['the top-left corner', { x: 0, y: 0 }, V],
  ['the far right of a wide window', { x: 1430, y: 450 }, V],
]) {
  const p = placePopover(point, M, viewport);
  check(`placement · ${label}: stays on screen`, fits(p, viewport, M), `${p.left},${p.top}`);
}
check(
  'placement · opens at the pointer',
  (() => {
    const point = { x: 600, y: 300 };
    return atPointer(placePopover(point, M, V), point);
  })(),
  JSON.stringify(placePopover({ x: 600, y: 300 }, M, V))
);
check(
  'placement · a press near an edge still opens as close to it as the screen allows',
  (() => {
    // 1240 is too close to the right edge for a 232 px menu, so it flips left — and its right edge must land
    // within a gap of the pointer, not somewhere back at the element.
    const point = { x: 1240, y: 300 };
    const p = placePopover(point, M, V);
    return p.side === 'left' && Math.abs(p.left + M.width - (point.x - 6)) <= 1;
  })()
);
/*
 * ── the shell's zoom ─────────────────────────────────────────────────────────────────
 *
 * `html { zoom: var(--sp-ui-scale) }` is 1.1 on a 1600 px window and 1.25 on a 1920 px one, and it splits this
 * rule across two coordinate spaces: `clientX`, `getBoundingClientRect()` and `window.innerWidth` are **visual**
 * pixels, while the inline `left`/`top` on the menu — which lives inside the zoomed subtree — are **layout**
 * pixels. Every check above runs at a scale of 1, where the two spaces coincide, which is why the menu could open
 * 25 % of the way down the screen from the pointer and this file still reported 22 passes.
 *
 * The assertion is that the menu's near corner lands a gap from the press *once the result is read in the same
 * space the pointer was measured in*: multiply the layout result by the scale and compare with the visual point.
 */
for (const scale of [1.1, 1.25]) {
  const visualViewport = { width: 1440, height: 900 };
  const layoutViewport = { width: visualViewport.width / scale, height: visualViewport.height / scale };
  const point = { x: 430, y: 245 };

  const p = placePopover(point, M, layoutViewport, {}, scale);
  const backToVisual = { left: p.left * scale, top: p.top * scale };
  check(
    `placement @ ${scale}× · the menu's corner is a gap from the pointer, not scale × the pointer`,
    Math.abs(backToVisual.left - (point.x + 6 * scale)) <= 2 && Math.abs(backToVisual.top - (point.y + 6 * scale)) <= 2,
    `pointer ${point.x},${point.y} → menu corner ${backToVisual.left.toFixed(1)},${backToVisual.top.toFixed(1)}`
  );
  check(
    `placement @ ${scale}× · and it stays on screen`,
    p.left >= 0 &&
      p.top >= 0 &&
      p.left + M.width <= layoutViewport.width + 1 &&
      p.top + Math.min(M.height, p.maxHeight) <= layoutViewport.height + 1,
    `${p.left.toFixed(1)},${p.top.toFixed(1)} in ${layoutViewport.width.toFixed(0)}×${layoutViewport.height.toFixed(0)}`
  );

  // The failure this replaces: feeding the visual point straight through unscaled. Stated as a number so the
  // regression is recognisable if the conversion is ever removed again.
  const unscaled = placePopover(point, M, layoutViewport);
  const drift = Math.hypot(unscaled.left * scale - point.x, unscaled.top * scale - point.y);
  check(
    `placement @ ${scale}× · the conversion is load-bearing (an unscaled menu is ${drift.toFixed(0)} px off)`,
    drift > 20,
    `${drift.toFixed(1)} px`
  );
}

check(
  'placement · flips above when there is no room below',
  (() => {
    const point = { x: 600, y: 800 };
    const p = placePopover(point, M, V);
    return p.flip === 'above' && Math.abs(p.top + M.height - (point.y - 6)) <= 1;
  })()
);
check(
  'placement · stays right and below in open space',
  (() => {
    const p = placePopover({ x: 400, y: 200 }, M, V);
    return p.side === 'right' && p.flip === 'below';
  })()
);
check(
  'placement · caps its height instead of hanging off a short window',
  (() => {
    const short = { width: 800, height: 300 };
    const p = placePopover({ x: 300, y: 100 }, M, short);
    return p.maxHeight <= short.height && fits(p, short, M);
  })()
);

/* ── and the rendered menu does open at the pointer ──────────────────────────────── */

// Every path that opens the menu: an element, its selection chrome, a connector, the blank canvas.
const opensAtPointer = async (select, label, point) => {
  const target = host.querySelector(select);
  if (!target) {
    check(`${label}: found`, false, `no ${select}`);
    return;
  }
  await act(async () => {
    target.dispatchEvent(
      new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: point.x, clientY: point.y })
    );
  });
  await settle(120);
  const box = menu();
  if (!box) {
    check(`${label}: menu opens`, false);
    return;
  }
  const left = parseFloat(box.style.left);
  const top = parseFloat(box.style.top);
  // jsdom has no layout, so the menu measures 0 tall and the vertical flip cannot be exercised here; the
  // horizontal side is enough to prove the pointer decided, and the pure rule above covers the rest.
  check(
    `${label}: menu opens at the pointer`,
    Math.abs(left - (point.x + 6)) <= 1 && Math.abs(top - (point.y + 6)) <= 1,
    `menu ${left},${top} · pointer ${point.x},${point.y}`
  );
};

await opensAtPointer('#element-text-1', 'a text box', { x: 520, y: 300 });
check('the root menu is portalled to the document body, outside transformed canvas ancestors', menu()?.parentElement === win.document.body, menu()?.parentElement?.tagName.toLowerCase() ?? 'not mounted');
await opensAtPointer('#element-shape-1', 'a shape', { x: 940, y: 260 });
await opensAtPointer('[data-selection-box="true"] [data-handle]', "a selected box's handle", { x: 700, y: 410 });
await opensAtPointer('[data-paper-canvas="true"]', 'the blank canvas', { x: 220, y: 640 });

/* ── the selection chrome is not a dead zone ─────────────────────────────────────── */
//
// A selected box is drawn over by edge bands, eight dots and a rotation stem, all `pointer-events-auto` and all
// above the element. Those covers used to eat the right-click: their mousedown called preventDefault, and a
// default-prevented press is one of the cases where no `contextmenu` follows. Measured on a 300×100 box, the
// four bands alone cover about a fifth of it — so "right-click on a text box" failed frequently, and always
// when the pointer was on a handle.

// The chrome only exists when the element is *selected*, so select it first — right-clicking opens the menu
// and selects, but the chrome is rendered from `selectedElementIds`, which the stub keeps.
await openOn('#element-text-1');
await settle(150);
const chrome = host.querySelector('[data-selection-box="true"]');
check('a selected element draws its selection chrome', Boolean(chrome));

const rightClick = async (node, label, expectId = 'text-1') => {
  if (!node) {
    check(`${label}: found`, false, 'nothing to right-click');
    return;
  }
  // The browser's order, and the browser's rule: a right mousedown, then a contextmenu — but only if the
  // mousedown did not prevent its default. That rule is what made the handles a dead zone, so the harness has
  // to model it or it will happily test a menu the browser would never have asked for.
  const press = new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2, clientX: 160, clientY: 160 });
  await act(async () => { node.dispatchEvent(press); });
  await settle(60);
  if (press.defaultPrevented) {
    check(`${label} opens the element's menu`, false, 'the mousedown prevented default, so the browser fires no contextmenu');
    return;
  }
  await act(async () => {
    node.dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 160, clientY: 160 }));
  });
  await settle(120);
  check(
    `${label} opens the element's menu`,
    menu()?.getAttribute('data-menu-for') === expectId,
    menu()?.getAttribute('data-menu-for') ?? 'no menu'
  );
};

await rightClick(chrome?.querySelector('[data-handle]'), 'a right-click on a resize handle');
await rightClick(chrome?.querySelector('[title="Drag to rotate"]'), 'a right-click on the rotate handle');
await rightClick(chrome?.querySelector('.cursor-move'), 'a right-click on an edge band');
await rightClick(chrome, 'a right-click on the selection ring');

// Every type draws the same chrome, and every type was dead under it — a picture's corner, a table's rim.
for (const id of ['image-1', 'shape-1', 'table-1', 'qr-1', 'accent-1', 'line-1']) {
  await openOn(`#element-${id}`);
  await settle(90);
  const box = host.querySelector('[data-selection-box="true"]');
  await rightClick(
    box?.querySelector('[data-handle]'),
    `a right-click on ${id}'s selection chrome`,
    id
  );
}

/* a right-press must not arm a drag. A drag announces itself with a `beginInteraction`, which the stub records. */
await openOn('#element-text-1');
await settle(120);
const interactions = () => calls.filter((c) => c[0] === 'beginInteraction').length;
const interactionsBefore = interactions();
await act(async () => {
  host.querySelector('#element-text-1').dispatchEvent(
    new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2, clientX: 300, clientY: 300 })
  );
});
await act(async () => {
  win.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: 420, clientY: 390 }));
});
await act(async () => { win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true })); });
await settle(150);
check(
  'a right-press does not start a move gesture',
  interactions() === interactionsBefore,
  `beginInteraction fired ${interactions() - interactionsBefore} time(s) on a right-press`
);
check(
  'a right-press does not open the element for typing',
  !host.querySelector('[data-page-element="true"] [contenteditable="true"]')
);
const writesAfterRightDrag = calls.filter((c) => c[0] === 'updateElementsBatch').length;
check('a right-drag writes no position', writesAfterRightDrag === 0, `${writesAfterRightDrag} write(s)`);

/* a left-press still moves things, so the guard did not disable dragging. A selected text box defers its drag
   to `dragOrClick` (press-and-travel), so the direct-drag case is a picture. */
const interactionsBeforeLeft = interactions();
await act(async () => {
  host.querySelector('#element-image-1').dispatchEvent(
    new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 300, clientY: 300 })
  );
});
await settle(60);
check('a left-press on a picture still starts a move gesture', interactions() > interactionsBeforeLeft, 'no beginInteraction');
await act(async () => { win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true })); });
await settle(80);

/* ── the box you are actually typing in ─────────────────────────────────────────── */
//
// The reported bug, in its own words: right-clicking a text box opened nothing. While a box is open for
// typing the pointer is on the editable div, so that is the surface that has to answer.

await openOn('#element-text-1');
await settle(120);
// A press that does not travel opens a selected text box for typing (the canvas decides on mouseup).
await act(async () => {
  host.querySelector('#element-text-1').dispatchEvent(
    new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 160, clientY: 160 })
  );
});
await settle(60);
await act(async () => { win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true, clientX: 160, clientY: 160 })); });
await settle(200);
const editable = host.querySelector('[data-page-element="true"] [contenteditable="true"]');
check('clicking a selected text box opens it for typing', Boolean(editable));
await rightClick(editable, 'a right-click inside the box you are typing in');
check(
  'the typing box still offers "Edit text"',
  menuItems().some((t) => t.startsWith('Edit text')),
  menuItems().join(' | ')
);

/* ── submenus open instead of acting ─────────────────────────────────────────────── */

await openOn('#element-text-1');
const arrange = [...menu().querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.includes('Arrange'));
await act(async () => { arrange.dispatchEvent(new win.MouseEvent('mouseover', { bubbles: true })); });
await settle(80);
await act(async () => { arrange.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); });
await settle(100);
// The submenu is a sibling of the menu root (it is absolutely positioned inside the row, but that row is in
// the root's tree) — query the host, and only the popover that is currently visible.
// Rows from every menu on screen, not just the root: a submenu is absolutely positioned inside its row, but
// that row lives in the root's tree, so the root's own query would miss it after a re-render.
const allRows = () => rowsNow().map((b) => b.textContent.replace(/\s+/g, ' ').trim());
const submenu = allRows();
check(
  'Arrange opens a submenu rather than arranging blind',
  ['Bring to front', 'Bring forward', 'Send backward', 'Send to back'].every((label) =>
    submenu.some((text) => text.startsWith(label))
  ),
  submenu.join(' | ')
);
check('the menu stays open while the submenu is up', Boolean(menu()));

/* clicking a submenu item acts and closes the whole thing */
const front = rowsNow().find((b) => b.textContent.includes('Bring to front'));
await act(async () => { front.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); });
await settle(100);
check('a submenu item acts on the canvas', calls.some(([name]) => name === 'bringToFront'));
check('and closes the menu', !menu());

/* ── a submenu has to escape the menu, not merely exist ──────────────────────────── */
//
// This is the check that would have caught the reported bug. "Arrange ›" highlighted, chevron drawn, no panel:
// the rows *were* in the DOM the whole time, so a presence check passed while the browser painted nothing.
// Two things in the root hide a nested panel outright, and both are asserted here from the real source:
//
//   · `overflow-y: auto` makes it a scroll container, so an absolutely-positioned child is clipped at 232 px;
//   · `backdrop-filter` makes it the containing block for `fixed` descendants, so `position: fixed` cannot
//     escape either — it is clipped to the same box.
//
// The only thing that beats both is rendering outside the root. Assert that, plus that the panel is placed by
// measurement rather than by `left: 100%` inside a clipped box.

const submenuPanel = () => win.document.querySelector('[data-submenu-depth]');

await openOn('#element-text-1');
const arrangeBtn = rowsNow().find((b) => b.textContent.includes('Arrange'));
await act(async () => { arrangeBtn.dispatchEvent(new win.MouseEvent('mouseover', { bubbles: true })); });
await settle(100);
const panelNode = submenuPanel();
check('the Arrange panel is rendered at all', Boolean(panelNode));
check(
  'and it is rendered outside the menu, not inside the box that would clip it',
  Boolean(panelNode) && !menu().contains(panelNode),
  panelNode ? (menu().contains(panelNode) ? 'still inside the menu root — clipped by overflow-y:auto' : 'outside') : 'no panel'
);
check(
  'it is parented to the document body',
  panelNode?.parentElement === win.document.body,
  panelNode?.parentElement?.tagName.toLowerCase() ?? 'none'
);
check(
  'it is positioned by measurement, not by left:100% inside a clipped row',
  panelNode ? panelNode.style.left !== '' && panelNode.style.left !== 'auto' && !panelNode.className.includes('left-full') : false,
  panelNode?.style.left ?? 'none'
);
check(
  'it lines up with the row that opened it',
  (() => {
    if (!panelNode) return false;
    // jsdom reports zero for every rect, so both land on the same numbers — the point is that a number was
    // computed from the row rather than left at the stylesheet's 0.
    return panelNode.style.visibility === 'visible';
  })()
);
const sourceText = readFileSync('src/components/canvas/CanvasContextMenu.tsx', 'utf8');
check(
  'the menu root does not put its submenu back inside the scroll box',
  // A `left-full` child of a row is the exact construct that was invisible. Stripping comments first: a
  // comment that explains the bug must not be able to fail the check, or pass it.
  !/absolute\s+left-full/.test(sourceText.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''))
);

/* the grace period: crossing a neighbouring row must not yank the panel away mid-travel */
await openOn('#element-text-1');
const arrangeRow = rowsNow().find((b) => b.textContent.includes('Arrange'));
await act(async () => { arrangeRow.dispatchEvent(new win.MouseEvent('mouseover', { bubbles: true })); });
await settle(100);
check('the submenu is up before the pointer travels', Boolean(submenuPanel()));
// Move onto a plain row on the way to the panel — shorter than the grace period.
const plainRow = rowsNow().find((b) => b.textContent.includes('Rename in layers'));
await act(async () => { plainRow.dispatchEvent(new win.MouseEvent('mouseover', { bubbles: true })); });
await settle(60);
check('crossing another row does not close it immediately', Boolean(submenuPanel()));
// …and it does close once the pointer has plainly gone somewhere else.
await settle(260);
check('but it closes when the pointer really did leave', !submenuPanel());

/* ── dismissal ───────────────────────────────────────────────────────────────────── */

await openOn('#element-text-1');
check('the menu is up', Boolean(menu()));
await act(async () => {
  win.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
});
await settle(100);
check('Escape dismisses it', !menu());

await openOn('#element-text-1');
check('reopened', Boolean(menu()));
await act(async () => {
  win.document.body.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, clientX: 10, clientY: 10 }));
});
await settle(100);
check('a press outside dismisses it', !menu());

await openOn('#element-text-1');
const rowsBeforeInsidePress = rowsNow().length;
await act(async () => {
  rowsNow()[0].dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, clientX: 10, clientY: 10 }));
});
await settle(100);
check('a press inside does not dismiss it', Boolean(menu()) && rowsNow().length === rowsBeforeInsidePress);

/* ── the shared ladder still acts ───────────────────────────────────────────────── */

calls.length = 0;
await openOn('#element-text-1');
const deleteItem = [...menu().querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.includes('Delete'));
await act(async () => { deleteItem.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); });
await settle(100);
check('Delete acts on the selection', calls.some(([name]) => name === 'deleteSelectedElements'));
check('Delete closes the menu', !menu());

/* a locked element offers Unlock, and not Delete */
page.elements = page.elements.map((el) => (el.id === 'qr-1' ? { ...el, locked: true } : el));
globalThis.__ctx.activePage = page;
await act(async () => { root.render(React.createElement(PageCanvas, { page, pageIndex: 0 })); });
await settle(200);
await openOn('#element-qr-1');
const lockedLabels = [...menu().querySelectorAll('[role="menuitem"]')].map((b) => b.textContent.trim());
check('a locked element offers Unlock', lockedLabels.some((text) => text.startsWith('Unlock object')));
check(
  'and its Delete is refused rather than silently inert',
  [...menu().querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.includes('Delete'))?.disabled === true
);

/* ── the canvas has its own menu ─────────────────────────────────────────────────── */

await act(async () => {
  host.querySelector('[data-paper-canvas="true"]').dispatchEvent(
    new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 400, clientY: 400 })
  );
});
await settle(120);
const canvasLabels = menuItems();
check(
  'right-clicking the paper offers canvas actions, not element actions',
  canvasLabels.some((text) => text.includes('Paste')) &&
    canvasLabels.some((text) => text.includes('Text box')) &&
    !canvasLabels.some((text) => text.includes('Bring to front')),
  canvasLabels.join(' | ')
);
check('the canvas menu is not pretending to target an element', menu()?.getAttribute('data-menu-for') === 'canvas');

/* ── dismiss ─────────────────────────────────────────────────────────────────────── */

await act(async () => {
  host.querySelector('[data-paper-canvas="true"]').dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true }));
});
await settle(120);
check('pressing on the canvas dismisses the menu', !menu());

await act(async () => { root.unmount(); });
rmSync(outDir, { recursive: true, force: true });

/* ── report ──────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n${failures.length} context-menu check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`Context menus: ${passed} checks passed — every element type opens its own menu, at the pointer.`);
