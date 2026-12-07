/**
 * A side-handle drag, end to end, through the real editor.
 *
 * Every other crop test in this repo stops at `croppedImage()`. That is how a broken feature passed
 * its own tests: the helper computed a correct patch — frame, `imageScale`, `panX`, `panY` — and then
 * `PageCanvas` rebuilt the update as `{ x, y, width, height }` and threw the other three away. The
 * maths was right and the editor was wrong, and no test looked at the seam between them.
 *
 * So this gate mounts the real `PublisherProvider` and the real `PageCanvas`, dispatches real mouse
 * events at the real handles, and then reads the element out of the real context via `updateElement`
 * — the same door the editor uses. It asserts what actually reached the document, not what a helper
 * returned.
 *
 * It covers:
 *
 *   · all four sides crop, and all four corners still resize;
 *   · the picture's painted rect is identical before and after a crop, unzoomed and zoomed;
 *   · `imageScale` and `panX`/`panY` survive the trip into the document;
 *   · the frame never extends past the painted picture;
 *   · a cropped element survives deselection and reselection, and undo restores it.
 *
 *   npm run check:crop-live
 */
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition), detail });
};

// --- a DOM before React is imported -----------------------------------------------------------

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
globalThis.KeyboardEvent = window.KeyboardEvent;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// `useImageAspect` loads a real `Image` off the main thread. jsdom does not fetch, so it is stubbed
// to report the intrinsic size this test's picture is pretending to have. That is the one thing a
// DOM-less environment cannot do for itself, and it is the same size the assertions use.
// The project loader reads a File through FileReader. jsdom has `File` but not a working reader, so
// the reader is stubbed to hand back the file's text — the loader's own JSON path still runs.
globalThis.FileReader = class {
  readAsText(file) {
    Promise.resolve().then(() => {
      this.result = file._text ?? '';
      if (this.onload) this.onload({ target: { result: this.result } });
    });
  }
};
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 0;
    this.naturalHeight = 0;
    this.onload = null;
    this.onerror = null;
  }
  set src(value) {
    this._src = value;
    this.naturalWidth = 4000;
    this.naturalHeight = 2000;
    if (this.onload) setTimeout(() => this.onload(), 0);
  }
  get src() {
    return this._src;
  }
};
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

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const publisher = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
const { PageCanvas } = await server.ssrLoadModule('/src/components/canvas/PageCanvas.tsx');
const { imageContentRect } = await server.ssrLoadModule('/src/utils/imageFrame.ts');

const { PublisherProvider, usePublisher } = publisher;

// Every `console.error` is a failure: React reports a throwing handler there and then swallows it,
// which is how a dead selection chrome went unnoticed in an earlier round.
const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(args.map(String).join(' '));
  originalError(...args);
};

/**
 * The picture under test: a 4000x2000 photo in a 300x200 frame. `cover` fits it to 400x200, so the
 * painted rect is 400 wide inside a 300 frame — 100px of hidden picture, 50 on each side.
 */
const PICTURE = {
  id: 'pic-under-test',
  type: 'image',
  src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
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
  visible: true,
};

const NATURAL = { width: 4000, height: 2000 };

/** The painted rectangle of a picture element, in page coordinates — the renderer's own geometry. */
const paintedRect = (element) => {
  const rect = imageContentRect(
    { width: element.width, height: element.height },
    NATURAL,
    { fit: element.objectFit ?? 'cover', scale: element.imageScale ?? 1 },
    { panX: element.panX ?? 0, panY: element.panY ?? 0 }
  );
  return {
    left: element.x + rect.left,
    top: element.y + rect.top,
    width: rect.width,
    height: rect.height,
    right: element.x + rect.left + rect.width,
    bottom: element.y + rect.top + rect.height,
  };
};

// --- a harness that reads the real document out of the real context ---------------------------

// The probe component records the live element and the selection helpers, so a drag can be driven
// and the resulting document inspected without guessing.
let probe = null;
const Probe = () => {
  const context = usePublisher();
  probe = context;
  return React.createElement(PageCanvas);
};

const mountEditor = async (element) => {
  const host = window.document.createElement('div');
  window.document.getElementById('root').appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      React.createElement(PublisherProvider, null, React.createElement(Probe))
    );
  });
  // Put the picture on the page and select it, through the context the editor itself uses.
  // `updateElement` only mutates an element that already exists — the page opens empty — so this
  // goes in through `addElement`, the same door the Insert panel uses.
  await act(async () => {
    probe.addElement(element);
  });
  await act(async () => {
    probe.selectElement(element.id, false);
  });
  return { root, host };
};

/** The element as the document currently holds it. */
const readElement = (id) => {
  const pages = probe.project.pages;
  for (const page of pages) {
    const found = page.elements.find((el) => el.id === id);
    if (found) return found;
  }
  return null;
};

const handleNode = (id) => window.document.querySelector(`[data-handle="${id}"]`);

const dragHandle = async (handleId, dx, dy) => {
  const node = handleNode(handleId);
  if (!node) return false;
  await act(async () => {
    node.dispatchEvent(
      new window.MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 500,
        clientY: 500,
      })
    );
  });
  // Several moves, because a real drag is many events and a closure bug only shows on the second.
  for (const step of [0.34, 0.67, 1]) {
    await act(async () => {
      window.dispatchEvent(
        new window.MouseEvent('mousemove', {
          bubbles: true,
          clientX: 500 + dx * step,
          clientY: 500 + dy * step,
        })
      );
    });
  }
  await act(async () => {
    window.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
  });
  return true;
};

// --- 1. the picture reaches the document ------------------------------------------------------

const { host } = await mountEditor(PICTURE);

{
  const stored = readElement(PICTURE.id);
  check('the picture is in the document', Boolean(stored), stored ? `${stored.width}x${stored.height}` : 'missing');
  check(
    'the selection box is rendered for it',
    Boolean(handleNode('nw')),
    handleNode('nw') ? 'handles present' : 'no handles — the element is not selected'
  );
}

// --- 2. a side drag crops, and the whole patch reaches the document ---------------------------

// Every one of these drags **inward**, so each removes picture and must change the frame. An
// outward drag on a side with no hidden picture correctly does nothing, which is a different
// assertion and is made further down.
for (const [side, dx, dy] of [
  ['e', -40, 0],
  ['w', 40, 0],
  ['s', 0, -30],
  ['n', 0, 30],
]) {
  const stored = readElement(PICTURE.id);
  const before = paintedRect(stored);
  const errorsBefore = consoleErrors.length;

  const started = await dragHandle(side, dx, dy);
  const after = readElement(PICTURE.id);
  const paintedAfter = paintedRect(after);

  check(`the ${side} handle starts a drag`, started, started ? '' : 'handle not found');
  check(
    `the ${side} drag throws nothing`,
    consoleErrors.length === errorsBefore,
    consoleErrors.slice(errorsBefore).join(' | ')
  );
  check(
    `the ${side} drag crops the frame`,
    after && (side === 'e' || side === 'w' ? after.width !== stored.width : after.height !== stored.height),
    after ? `frame ${stored.width}x${stored.height} → ${after.width}x${after.height}` : 'element vanished'
  );
  check(
    `the ${side} drag leaves the painted picture exactly where it was`,
    Math.abs(before.left - paintedAfter.left) < 1 &&
      Math.abs(before.top - paintedAfter.top) < 1 &&
      Math.abs(before.width - paintedAfter.width) < 1 &&
      Math.abs(before.height - paintedAfter.height) < 1,
    `${before.width.toFixed(0)}x${before.height.toFixed(0)} @ ${before.left.toFixed(0)},${before.top.toFixed(0)} → ` +
      `${paintedAfter.width.toFixed(0)}x${paintedAfter.height.toFixed(0)} @ ${paintedAfter.left.toFixed(0)},${paintedAfter.top.toFixed(0)}`
  );
  check(
    `the ${side} drag writes imageScale and both pan values through to the document`,
    after && typeof after.imageScale === 'number' && typeof after.panX === 'number' && typeof after.panY === 'number',
    after ? `imageScale=${after.imageScale} panX=${after.panX} panY=${after.panY}` : 'element vanished'
  );

  // Reset for the next side.
  await act(async () => {
    probe.updateElement(PICTURE.id, PICTURE, { transient: true });
  });
}

// --- 3. corners still resize -----------------------------------------------------------------

{
  const stored = readElement(PICTURE.id);
  await dragHandle('se', 40, 40);
  const after = readElement(PICTURE.id);
  check(
    'a corner still resizes both dimensions',
    after && after.width > stored.width && after.height > stored.height,
    after ? `${stored.width}x${stored.height} → ${after.width}x${after.height}` : 'element vanished'
  );
  await act(async () => {
    probe.updateElement(PICTURE.id, PICTURE, { transient: true });
  });
}

// --- 4. the frame cannot grow past the painted picture ---------------------------------------
//
// A 300x200 frame showing a 400x200 painting: dragging the right edge out 60px would need the frame
// to be 360 wide, but the painting only reaches 50px past the frame's right edge. So the frame stops
// at the painting's edge — it does not scale the picture to keep up.
{
  const stored = readElement(PICTURE.id);
  const before = paintedRect(stored);
  await dragHandle('e', 400, 0);
  const after = readElement(PICTURE.id);
  const paintedAfter = paintedRect(after);
  check(
    'an outward drag stops the frame at the paintings edge',
    Math.abs(after.x + after.width - before.right) < 2,
    `frame ends at ${(after.x + after.width).toFixed(1)}, picture ends at ${before.right.toFixed(1)}`
  );
  check(
    'and the picture did not grow to keep up',
    Math.abs(paintedAfter.width - before.width) < 1,
    `picture ${before.width.toFixed(0)} → ${paintedAfter.width.toFixed(0)}`
  );
  await act(async () => {
    probe.updateElement(PICTURE.id, PICTURE, { transient: true });
  });
}

// --- 5. a zoomed picture reveals hidden content ----------------------------------------------
//
// At 1.5x the painting is 600x300 in a 300x200 frame — 150px hidden on each side and 50 above and
// below. Dragging the right edge out must reveal some of it: bigger frame, same painting.
{
  const zoomed = { ...PICTURE, imageScale: 1.5 };
  await act(async () => {
    probe.updateElement(PICTURE.id, zoomed, { transient: true });
  });
  const stored = readElement(PICTURE.id);
  const before = paintedRect(stored);
  await dragHandle('e', 80, 0);
  const after = readElement(PICTURE.id);
  const paintedAfter = paintedRect(after);
  check(
    'a zoomed picture gets a wider frame when the edge is dragged out',
    after.width > stored.width + 20,
    `${stored.width} → ${after.width}`
  );
  check(
    'and it reveals picture rather than growing it',
    Math.abs(paintedAfter.width - before.width) < 1,
    `picture ${before.width.toFixed(0)} → ${paintedAfter.width.toFixed(0)}`
  );
  await act(async () => {
    probe.updateElement(PICTURE.id, PICTURE, { transient: true });
  });
}

// --- 6. the crop survives deselection, reselection and undo ----------------------------------

{
  const stored = readElement(PICTURE.id);
  await dragHandle('w', 50, 0);
  const cropped = readElement(PICTURE.id);
  const croppedWidth = cropped.width;

  await act(async () => {
    probe.clearSelection();
  });
  check(
    'the crop survives deselection',
    readElement(PICTURE.id).width === croppedWidth,
    `${croppedWidth} → ${readElement(PICTURE.id).width}`
  );

  await act(async () => {
    probe.selectElement(PICTURE.id, false);
  });
  check(
    'the crop survives reselection',
    readElement(PICTURE.id).width === croppedWidth && Boolean(handleNode('nw')),
    `${readElement(PICTURE.id).width}`
  );

  // Undo must put the frame back. `beginInteraction` snapshots before the drag and `endInteraction`
  // pushes it onto the past stack, so exactly one undo should restore the pre-crop width.
  await act(async () => {
    probe.undo();
  });
  check(
    'undo restores the frame from before the crop',
    readElement(PICTURE.id).width === stored.width,
    `${croppedWidth} → ${readElement(PICTURE.id).width} (expected ${stored.width})`
  );
  await act(async () => {
    probe.redo();
  });
  check(
    'redo puts the crop back',
    readElement(PICTURE.id).width === croppedWidth,
    `${readElement(PICTURE.id).width} (expected ${croppedWidth})`
  );
}

// --- 7. the crop round-trips through save and reopen, and renders the same -------------------
//
// A project file is `JSON.stringify(project)`, so the only question is whether the crop fields are
// in it. They are plain numbers on the element, so this asserts they survive the trip unchanged and
// that the reopened element paints the same rectangle.
{
  const { loadProjectFromFile } = await server.ssrLoadModule('/src/utils/imageExport.ts');
  await dragHandle('e', -50, 0);
  const cropped = readElement(PICTURE.id);
  const paintedBeforeSave = paintedRect(cropped);

  const json = JSON.stringify(probe.project);
  const parsed = JSON.parse(json);
  const roundTripped = parsed.pages.flatMap((page) => page.elements).find((el) => el.id === PICTURE.id);

  check(
    'a saved project keeps every crop field',
    roundTripped &&
      roundTripped.x === cropped.x &&
      roundTripped.y === cropped.y &&
      roundTripped.width === cropped.width &&
      roundTripped.height === cropped.height &&
      roundTripped.imageScale === cropped.imageScale &&
      roundTripped.panX === cropped.panX &&
      roundTripped.panY === cropped.panY,
    roundTripped
      ? `scale=${roundTripped.imageScale} panX=${roundTripped.panX} panY=${roundTripped.panY}`
      : 'element missing from the file'
  );

  check(
    'a reopened crop paints the same rectangle',
    (() => {
      const after = paintedRect(roundTripped);
      return (
        Math.abs(after.left - paintedBeforeSave.left) < 0.01 &&
        Math.abs(after.top - paintedBeforeSave.top) < 0.01 &&
        Math.abs(after.width - paintedBeforeSave.width) < 0.01 &&
        Math.abs(after.height - paintedBeforeSave.height) < 0.01
      );
    })(),
    `${paintedBeforeSave.width.toFixed(1)}x${paintedBeforeSave.height.toFixed(1)}`
  );

  // The loader is on the same JSON path, and it must not reject a cropped document.
  const loaded = await loadProjectFromFile(
    Object.assign(new window.File([json], 'crop.spress', { type: 'application/json' }), {
      _text: json,
    })
  );
  check(
    'the project loader accepts a cropped document',
    loaded.pages.flatMap((page) => page.elements).some((el) => el.id === PICTURE.id),
    'reopened project has the picture'
  );
}

// --- 8. the export path reads the same geometry ----------------------------------------------
//
// The PDF/PNG exporter draws pictures through `imageContentRect` with the element's own scale and
// pan. If a crop wrote those fields and the exporter ignored them, the export would show the picture
// somewhere else than the canvas. This pins the exporter to the same function the canvas uses.
{
  const rendererText = (
    await import('node:fs')
  ).readFileSync(new URL('../src/utils/canvasRenderer.ts', import.meta.url), 'utf8');
  check(
    'the exporter applies imageScale and pan through imageContentRect',
    /imageContentRect\(/.test(rendererText) &&
      /scale:\s*el\.imageScale/.test(rendererText) &&
      /panX:\s*el\.panX/.test(rendererText),
    'a crop is meaningless if the export draws the picture somewhere else'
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
  console.error(`\n${failures.length} of ${checks.length} live crop checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} live crop checks passed.`);
