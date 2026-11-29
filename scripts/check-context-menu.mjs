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
import { readFileSync, rmSync, mkdirSync } from 'node:fs';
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
// lands beside the element; *which side* it should choose is arithmetic, and arithmetic can be asked directly.
const placeDir = join(process.cwd(), 'node_modules', '.cache', 'ctx-place');
await build({
  configFile: false,
  logLevel: 'error',
  build: {
    lib: { entry: 'src/components/canvas/CanvasContextMenu.tsx', formats: ['es'], fileName: 'place' },
    outDir: placeDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'] },
  },
});
const { placePopover } = await import(`file://${join(placeDir, 'place.js')}`);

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

const menu = () => host.querySelector('[data-context-menu="true"]');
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
const withSlotRows = [...host.querySelectorAll('[role="menuitem"]')].map((b) => b.textContent.trim());
check(
  'a picture can be dropped into an empty frame',
  withSlotRows.some((text) => text.startsWith('Photo for…')),
  withSlotRows.join(' | ')
);
{
  const photoFor = [...host.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.includes('Photo for…'));
  await act(async () => { photoFor.dispatchEvent(new win.MouseEvent('mouseover', { bubbles: true })); });
  await settle(80);
  const slotRows = [...host.querySelectorAll('[role="menuitem"]')].map((b) => b.textContent.trim());
  check('the submenu names the frame it will fill', slotRows.some((text) => /Empty frame 1/.test(text)), slotRows.join(' | '));
  const pick = [...host.querySelectorAll('[role="menuitem"]')].find((b) => /Empty frame 1/.test(b.textContent));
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

const V = { width: 1440, height: 900 };
const M = { width: 232, height: 380 };
const rectAt = (left, top, width = 300, height = 150) => ({
  left, top, right: left + width, bottom: top + height,
});
const fits = (p, v, size) =>
  p.left >= 0 && p.top >= 0 && p.left + size.width <= v.width && p.top + Math.min(size.height, p.maxHeight) <= v.height;
const covers = (p, r, size) =>
  p.left < r.right && p.left + size.width > r.left && p.top < r.bottom && p.top + Math.min(size.height, p.maxHeight) > r.top;

for (const [label, anchor, viewport] of [
  ['middle of the window', rectAt(600, 300), V],
  ['flush to the right edge', rectAt(1240, 300, 200), V],
  ['flush to the bottom edge', rectAt(600, 800), V],
  ['the bottom-right corner', rectAt(1250, 800, 190), V],
  ['the top-left corner', rectAt(0, 0), V],
  // Wider than the window minus a menu on either side: no side has room, so the only correct answer is to stay
  // on screen and overlap. `innerWidth - 200` puts this menu at -138 and it disappears off the left edge.
  ['a full-width element', { left: 20, right: 1432, top: 300, bottom: 450 }, V],
]) {
  const p = placePopover(anchor, M, viewport);
  check(`placement · ${label}: stays on screen`, fits(p, viewport, M), `${p.left},${p.top}`);
  check(`placement · ${label}: does not cover the element`, !covers(p, anchor, M), `${p.left},${p.top}`);
}
check(
  'placement · a full-width element still gets an on-screen menu',
  (() => {
    const p = placePopover({ left: 20, right: 1432, top: 300, bottom: 450 }, M, V);
    return p.left >= 0 && p.left + M.width <= V.width;
  })()
);
check(
  'placement · flips left when there is no room right',
  (() => {
    const p = placePopover(rectAt(1240, 300, 200), M, V);
    // The old clamp put it at innerWidth - 200 = 1240, exactly on the element. Measuring puts it left of it.
    return p.side === 'left' && p.left + M.width <= 1240;
  })(),
  // The old clamp put it at innerWidth - 200 = 1240, which is exactly on top of the element.
  'innerWidth - 200 lands on the element'
);
check('placement · flips above when there is no room below', placePopover(rectAt(600, 800), M, V).flip === 'above');
check(
  'placement · stays right and below in open space',
  (() => {
    const p = placePopover(rectAt(400, 200), M, V);
    return p.side === 'right' && p.flip === 'below';
  })()
);
check(
  'placement · caps its height instead of hanging off a short window',
  (() => {
    const short = { width: 800, height: 300 };
    const p = placePopover(rectAt(300, 100), M, short);
    return p.maxHeight <= short.height && fits(p, short, M);
  })()
);

/* ── the menu opens beside the element ────────────────────────────────────────────── */

const opensBeside = async (id, label) => {
  await openOn(`#element-${id}`);
  const box = menu();
  if (!box) return check(`${label}: menu opens`, false);
  const left = parseFloat(box.style.left);
  const top = parseFloat(box.style.top);
  const target = host.querySelector(`#element-${id}`);
  const rect = target.getBoundingClientRect();
  const width = 232;
  const height = 380; // a deliberate over-estimate; the real one is measured in the browser
  const clearRight = left >= rect.right + 4;
  const clearLeft = left + width <= rect.left - 4;
  const clearBelow = top >= rect.bottom + 4;
  const clearAbove = top + height <= rect.top - 4;
  const offscreen = left < 0 || top < 0 || left + width > win.innerWidth || top + height > win.innerHeight;
  // The element must not be under the menu: that is what "opens next to it" means when there is no room beside.
  const covered =
    left < rect.right && left + width > rect.left && top < rect.bottom && top + height > rect.top;
  check(
    `${label}: menu sits beside the element`,
    !offscreen && (clearRight || clearLeft || clearBelow || clearAbove) && !covered,
    `menu ${left},${top} · element ${rect.left},${rect.top}→${rect.right},${rect.bottom}`
  );
  return { left, top };
};

await opensBeside('text-1', 'a text box in the top-left');

// Now move an element to the bottom-right corner and right-click it there — the case the old clamp broke.
page.elements = page.elements.map((el) =>
  el.id === 'shape-1' ? { ...el, x: 1180, y: 820 } : el
);
globalThis.__ctx.activePage = page;
await act(async () => { root.render(React.createElement(PageCanvas, { page, pageIndex: 0 })); });
await settle(200);
await opensBeside('shape-1', 'a shape in the bottom-right corner');

const flipped = menu();
check(
  'a menu near the right edge flips to the left of the element',
  parseFloat(flipped.style.left) < 1180,
  `left=${flipped.style.left}`
);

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
const allRows = () => [...host.querySelectorAll('[role="menuitem"]')].map((b) => b.textContent.replace(/\s+/g, ' ').trim());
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
const front = [...host.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.includes('Bring to front'));
await act(async () => { front.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); });
await settle(100);
check('a submenu item acts on the canvas', calls.some(([name]) => name === 'bringToFront'));
check('and closes the menu', !menu());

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
console.log(`Context menus: ${passed} checks passed — every element type opens its own menu, beside itself.`);
