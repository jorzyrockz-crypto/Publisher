/**
 * The selection handles, driven for real.
 *
 * This exists because of a bug that no other gate in this repo could see. A change to how pictures
 * crop on their side handles referenced three helpers from `utils/imageCrop` and **never imported
 * them**. TypeScript was happy — the project's config does not flag an undefined identifier in that
 * position — every source-reading gate was happy, and the app came up looking completely normal. The
 * only symptom was that *no handle on a selected element did anything at all*, because the
 * `ReferenceError` was thrown on mousedown, before any drag could begin.
 *
 * So this gate does not read the source. It mounts the real `SelectionBox` in a DOM and dispatches
 * real mouse events at the real handles:
 *
 *   · all eight handles exist and are grabbable;
 *   · a corner drag resizes — the untouched behaviour;
 *   · a side drag on a picture crops, and never throws;
 *   · a side drag on anything that is not a picture still resizes, exactly as before.
 *
 * A missing import, a renamed prop, a throw inside the gesture — all of them fail here by name,
 * which is what the source-reading gates could not do.
 *
 *   npm run check:selection-drag
 */
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition), detail });
};

// --- a DOM, before React is imported ---------------------------------------------------------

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
globalThis.Event = window.Event;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// React must see the DOM above, so it is imported after it, not at the top of the file.
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const { SelectionBox } = await server.ssrLoadModule('/src/components/canvas/SelectionBox.tsx');

// Every `console.error` React or the gesture emits is a failure: a `ReferenceError` in a handler is
// reported to the console and then swallowed, which is exactly how this went unnoticed.
const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(String(args[0]));
  originalError(...args);
};

const PICTURE = {
  type: 'image',
  id: 'pic',
  x: 100,
  y: 100,
  width: 300,
  height: 200,
  rotation: 0,
  zIndex: 1,
  objectFit: 'cover',
  imageScale: 1,
  panX: 0,
  panY: 0,
};

const mount = async (element, extra = {}) => {
  window.document.getElementById('root').innerHTML = '';
  const host = window.document.createElement('div');
  window.document.getElementById('root').appendChild(host);
  // The recorder is shared with the drag helper: a fresh array per drag made every gesture look
  // like it produced nothing.
  const calls = [];
  const root = createRoot(host);
  await act(async () => {
    root.render(
      React.createElement(SelectionBox, {
        element,
        zoom: 1,
        onResize: (x, y, w, h, meta) => calls.push({ x, y, w, h, handle: meta?.handle }),
        onRotate: () => {},
        ...extra,
      })
    );
  });
  return { calls, host, root };
};

const drag = async (host, handleId, dx, dy, calls) => {
  const node = host.querySelector(`[data-handle="${handleId}"]`);
  if (!node) return { found: false, calls: calls ?? [] };
  const press = new window.MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX: 500,
    clientY: 500,
  });
  await act(async () => {
    node.dispatchEvent(press);
  });
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mousemove', { bubbles: true, clientX: 500 + dx, clientY: 500 + dy })
    );
  });
  await act(async () => {
    window.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
  });
  return { found: true, calls };
};

// --- 1. the handles are there ----------------------------------------------------------------

{
  const { host } = await mount(PICTURE, { imageNatural: { width: 4000, height: 2000 } });
  const ids = [...host.querySelectorAll('[data-handle]')].map((node) => node.getAttribute('data-handle'));
  check(
    'all eight handles are rendered and grabbable',
    ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].every((id) => ids.includes(id)),
    ids.join(',')
  );
}

// --- 2. every handle responds, and none throws ------------------------------------------------

/**
 * The bug this gate was written for: a handler that throws on mousedown leaves the whole selection
 * chrome dead. So the assertion is not "the numbers are right" (that is `check:image-crop`) but
 * "something happened and nothing was reported".
 */
{
  for (const handleId of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
    const { host, calls: recorder } = await mount(PICTURE, { imageNatural: { width: 4000, height: 2000 } });
    const before = consoleErrors.length;
    const { found } = await drag(host, handleId, 40, 40, recorder);
    const calls = recorder;
    check(
      `dragging the ${handleId} handle responds`,
      found && calls.length > 0,
      found ? 'the gesture produced no resize' : 'the handle is not in the DOM'
    );
    check(
      `dragging the ${handleId} handle throws nothing`,
      consoleErrors.length === before,
      consoleErrors.slice(before).join(' | ')
    );
    check(
      `dragging the ${handleId} handle reports itself`,
      calls.every((call) => call.handle === handleId),
      JSON.stringify(calls.at(-1))
    );
  }
}

// --- 3. corners resize; sides on a picture crop ----------------------------------------------

{
  const { host, calls: recorder } = await mount(PICTURE, { imageNatural: { width: 4000, height: 2000 } });
  await drag(host, 'se', 40, 40, recorder);
  const calls = recorder;
  const call = calls.at(-1);
  check(
    'a corner still resizes, both dimensions',
    call && call.w > PICTURE.width && call.h > PICTURE.height && call.x === PICTURE.x && call.y === PICTURE.y,
    JSON.stringify(call)
  );
}

{
  // A left-edge drag to the right narrows the frame and moves its left edge; the picture is what
  // stays put (asserted in `check:image-crop` against its real rect).
  const { host, calls: recorder } = await mount(PICTURE, { imageNatural: { width: 4000, height: 2000 } });
  await drag(host, 'w', 40, 0, recorder);
  const calls = recorder;
  const call = calls.at(-1);
  check(
    'a side handle on a picture crops the frame',
    call && call.w < PICTURE.width && call.x > PICTURE.x,
    JSON.stringify(call)
  );
}

// --- 4. a side handle on anything else still resizes -----------------------------------------

{
  const text = {
    type: 'text',
    id: 'txt',
    x: 100,
    y: 100,
    width: 300,
    height: 200,
    rotation: 0,
    zIndex: 1,
    text: 'Hello',
    fontSize: 14,
  };
  const { host, calls: recorder } = await mount(text);
  await drag(host, 'w', 40, 0, recorder);
  const calls = recorder;
  const call = calls.at(-1);
  check(
    'a side handle on a text box still resizes it',
    call && call.w < text.width,
    JSON.stringify(call)
  );
}

// --- report ----------------------------------------------------------------------------------

console.error = originalError;
await server.close();

for (const entry of checks) {
  console.log(`${entry.ok ? '  ok ' : 'FAIL '} ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}

const failures = checks.filter((entry) => !entry.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} of ${checks.length} selection-drag checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} selection-drag checks passed.`);
