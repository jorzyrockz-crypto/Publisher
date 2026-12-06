/**
 * The crop, read off the real `<img>` in the real canvas.
 *
 * The previous gate asserted on `imageContentRect()`'s output — the same maths that produced the bug.
 * It passed while the picture visibly jumped in the browser, because the thing that moved it was not
 * in that maths at all: it was `img, video { max-width: 100%; height: auto }` from the base
 * stylesheet, clamping the frame's `<img>` the moment a crop narrowed the frame past it.
 *
 * So this gate does what the bug report demanded: it mounts the real `PageCanvas`, loads the base
 * stylesheet rule **out of the built CSS** so the test breaks if Tailwind ever changes it, finds the
 * actual `<img>` element, and reads `style.left/top/width/height` straight off it — during every
 * move and after the release — for all four sides, on three differently-shaped pictures.
 *
 * Page coordinates are `frame.x + parseFloat(img.style.left)`, exactly as specified, so none of this
 * needs a layout engine: the numbers are the ones the browser is handed.
 *
 *   npm run check:crop-dom
 */
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition), detail });
};

/**
 * The base stylesheet rule that broke the crop.
 *
 * Read from the built CSS when there is a build, and otherwise compiled from the same stylesheet the
 * app imports — CI runs `npm run check` *before* `npm run build`, so depending on `dist/` existing
 * would make this gate fail for a reason that has nothing to do with cropping.
 */
async function preflightImageRule() {
  const dir = new URL('../dist/assets/', import.meta.url);
  let css = '';
  try {
    const files = readdirSync(dir).filter((f) => f.endsWith('.css'));
    css = files.map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  } catch {
    css = '';
  }
  if (css.includes('max-width:100%')) return css.match(/img\s*,\s*video\s*\{[^}]*\}/)?.[0] ?? null;

  // No build: compile the same stylesheet through Vite, which is where it comes from anyway.
  const { createServer } = await import('vite');
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'error',
  });
  const compiled = (await server.transformRequest('/src/index.css'))?.code ?? '';
  await server.close();
  css = compiled;
  return css.match(/img\s*,\s*video\s*\{[^}]*\}/)?.[0] ?? null;
}

const baseRule = await preflightImageRule();
check(
  'the shipped stylesheet still carries a global img rule (which is why this gate exists)',
  baseRule !== null,
  baseRule ?? 'no img rule found in dist — run a build first, or the rule was retired'
);

// --- DOM, with the real stylesheet rule applied -----------------------------------------------

const dom = new JSDOM(
  `<!doctype html><html><head><style>${baseRule ?? ''}</style></head><body><div id="root"></div></body></html>`,
  { pretendToBeVisual: true }
);
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.MouseEvent = window.MouseEvent;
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

// Intrinsic sizes for the three pictures under test. jsdom cannot decode, so the hook that measures
// pictures is answered from here — the same numbers the assertions expect.
const NATURAL = {
  'wide.gif': { width: 4000, height: 2000 },
  'tall.gif': { width: 2000, height: 4000 },
  'square.gif': { width: 3000, height: 3000 },
};
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 0;
    this.naturalHeight = 0;
  }
  set src(value) {
    this._src = value;
    const size = Object.entries(NATURAL).find(([name]) => String(value).includes(name))?.[1];
    this.naturalWidth = size ? size.width : 0;
    this.naturalHeight = size ? size.height : 0;
    if (this.onload) setTimeout(() => this.onload(), 0);
  }
  get src() {
    return this._src;
  }
};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const { PublisherProvider, usePublisher } = await server.ssrLoadModule(
  '/src/context/PublisherContext.tsx'
);
const { PageCanvas } = await server.ssrLoadModule('/src/components/canvas/PageCanvas.tsx');

const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(args.map(String).join(' '));
  originalError(...args);
};

let probe = null;
const Probe = () => {
  probe = usePublisher();
  return React.createElement(PageCanvas);
};

const host = window.document.createElement('div');
window.document.getElementById('root').appendChild(host);
const root = createRoot(host);
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Probe)));
});

const PICTURES = [
  // narrow frame, picture wider than it: the case the max-width clamp attacked hardest
  { name: 'wide picture in a narrow frame', src: 'wide.gif', width: 300, height: 200 },
  // picture taller than the frame
  { name: 'tall picture in a wide frame', src: 'tall.gif', width: 300, height: 150 },
  // already zoomed and panned off-centre
  {
    name: 'zoomed and panned picture',
    src: 'square.gif',
    width: 300,
    height: 200,
    imageScale: 1.6,
    panX: 22,
    panY: -15,
  },
];

/** The one `<img>` the canvas painted for the picture under test. */
const findImg = () => {
  const all = Array.from(window.document.querySelectorAll('img'));
  return all.find((img) => img.getAttribute('src')?.includes('cropped-under-test')) ?? all[0] ?? null;
};

/** The frame the `<img>` sits in, read from the document rather than assumed. */
const frameOf = (id) => {
  for (const page of probe.project.pages) {
    const found = page.elements.find((el) => el.id === id);
    if (found) return found;
  }
  return null;
};

/** Page-space rect of the painted picture, straight off the element's inline style. */
const paintedFromDom = (id) => {
  const img = findImg();
  const frame = frameOf(id);
  if (!img || !frame) return null;
  const style = img.style;
  return {
    left: frame.x + parseFloat(style.left),
    top: frame.y + parseFloat(style.top),
    width: parseFloat(style.width),
    height: parseFloat(style.height),
  };
};

const handleNode = (id) => window.document.querySelector(`[data-handle="${id}"]`);

/**
 * Dispatch a drag and record the painted rect after every move and after the release.
 *
 * `samples` is the whole point: a crop can look right at the end and wrong in the middle, and the
 * live preview is a separate render path from the committed one.
 */
const dragAndSample = async (handleId, dx, dy, elementId) => {
  const node = handleNode(handleId);
  if (!node) return null;
  // `handleId` is the handle; `elementId` is the picture. Conflating the two silently reads
  // `frameOf('e')` and finds nothing — which is exactly what this gate reported first time round.
  const id = elementId;
  const samples = { during: [], after: null, framesDuring: [] };

  await act(async () => {
    node.dispatchEvent(
      new window.MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 600,
        clientY: 600,
      })
    );
  });

  for (const step of [0.25, 0.5, 0.75, 1]) {
    await act(async () => {
      window.dispatchEvent(
        new window.MouseEvent('mousemove', {
          bubbles: true,
          clientX: 600 + dx * step,
          clientY: 600 + dy * step,
        })
      );
    });
    samples.during.push(paintedFromDom(id));
    samples.framesDuring.push(frameOf(id).width + 'x' + frameOf(id).height);
  }

  await act(async () => {
    window.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
  });
  samples.after = paintedFromDom(id);
  return samples;
};

const same = (a, b, tol = 0.5) =>
  a && b && Math.abs(a.left - b.left) < tol && Math.abs(a.top - b.top) < tol &&
  Math.abs(a.width - b.width) < tol && Math.abs(a.height - b.height) < tol;

const describe = (r) =>
  r ? `left=${r.left.toFixed(1)} top=${r.top.toFixed(1)} ${r.width.toFixed(1)}x${r.height.toFixed(1)}` : 'nothing';

// --- the stylesheet must not be able to resize the picture -------------------------------------

for (const picture of PICTURES) {
  const id = 'cropped-under-test';
  await act(async () => {
    probe.addElement({
      id,
      type: 'image',
      src: picture.src,
      x: 120,
      y: 140,
      width: picture.width,
      height: picture.height,
      rotation: 0,
      zIndex: 1,
      objectFit: 'cover',
      imageScale: picture.imageScale ?? 1,
      panX: picture.panX ?? 0,
      panY: picture.panY ?? 0,
      visible: true,
    });
  });
  await act(async () => {
    probe.selectElement(id, false);
  });

  const img = findImg();
  check(`${picture.name}: the canvas painted an <img>`, Boolean(img), img ? 'found' : 'no img in the DOM');
  if (!img) continue;

  const cs = window.getComputedStyle(img);
  check(
    `${picture.name}: max-width is none, so the base stylesheet cannot clamp it`,
    img.style.maxWidth === 'none' && cs.maxWidth === 'none',
    `inline=${img.style.maxWidth || '(unset)'} computed=${cs.maxWidth}`
  );
  check(
    `${picture.name}: max-height is none`,
    img.style.maxHeight === 'none',
    `inline=${img.style.maxHeight || '(unset)'}`
  );
  check(
    `${picture.name}: height is an explicit pixel value, not auto`,
    /px$/.test(img.style.height),
    img.style.height || '(unset)'
  );
  check(
    `${picture.name}: the plate is positioned, not stretched to 100%`,
    img.style.position === 'absolute' && /px$/.test(img.style.width) && /px$/.test(img.style.left),
    `position=${img.style.position} left=${img.style.left} width=${img.style.width}`
  );

  // --- the four sides, sampled during and after ---------------------------------------------
  for (const [side, dx, dy] of [
    ['e', -45, 0],
    ['w', 45, 0],
    ['s', 0, -35],
    ['n', 0, 35],
  ]) {
    const baseline = paintedFromDom(id);
    const frameBefore = frameOf(id);
    const samples = await dragAndSample(side, dx, dy, id);
    if (!samples) {
      check(`${picture.name}/${side}: the handle responds`, false, 'handle not in the DOM');
      continue;
    }
    const frameAfter = frameOf(id);

    check(
      `${picture.name}/${side}: the frame actually changed`,
      side === 'e' || side === 'w'
        ? frameAfter.width !== frameBefore.width
        : frameAfter.height !== frameBefore.height,
      `${frameBefore.width}x${frameBefore.height} → ${frameAfter.width}x${frameAfter.height}`
    );

    // Live preview: the frame must move *during* the drag, not snap at the release. If a gesture
    // only wrote on `mouseup`, every frame sample here would still read the starting size.
    const frameMovedDuring = samples.framesDuring.some((size) => size !== `${frameBefore.width}x${frameBefore.height}`);
    check(
      `${picture.name}/${side}: the frame updates live, mid-drag`,
      frameMovedDuring,
      samples.framesDuring.join(' → ')
    );

    const drifted = samples.during.filter((s) => !same(baseline, s));
    check(
      `${picture.name}/${side}: the painted picture holds still through every move`,
      drifted.length === 0,
      drifted.length === 0
        ? `${samples.during.length} moves, all identical to ${describe(baseline)}`
        : `drifted on ${drifted.length}/${samples.during.length} moves: ${describe(drifted[0])}`
    );

    check(
      `${picture.name}/${side}: and still holds after the release`,
      same(baseline, samples.after),
      `before ${describe(baseline)} → after ${describe(samples.after)}`
    );

    check(
      `${picture.name}/${side}: no crop value is lost on the way to the document`,
      typeof frameAfter.imageScale === 'number' &&
        typeof frameAfter.panX === 'number' &&
        typeof frameAfter.panY === 'number',
      `imageScale=${frameAfter.imageScale} panX=${frameAfter.panX} panY=${frameAfter.panY}`
    );

    check(
      `${picture.name}/${side}: nothing was reported to the console`,
      consoleErrors.length === 0,
      consoleErrors.slice(0, 1).join(' | ')
    );

    // Reset for the next side, then let the render settle.
    await act(async () => {
      probe.updateElement(id, { ...frameBefore }, { transient: true });
    });
  }

  // --- an outward drag must not run past the painted picture --------------------------------
  {
    const baseline = paintedFromDom(id);
    const frame = frameOf(id);
    await dragAndSample('e', 500, 0, id);
    const after = frameOf(id);
    const painted = paintedFromDom(id);
    check(
      `${picture.name}: an outward drag stops at the painted picture's edge`,
      Math.abs(after.x + after.width - (baseline.left + baseline.width)) < 2 ||
        Math.abs(after.x + after.width - (frame.x + frame.width)) < 2,
      `frame right ${(after.x + after.width).toFixed(1)}, picture right ${(baseline.left + baseline.width).toFixed(1)}`
    );
    check(
      `${picture.name}: and the outward drag still did not scale the picture`,
      same(baseline, painted),
      `${describe(baseline)} → ${describe(painted)}`
    );
    await act(async () => {
      probe.updateElement(id, { ...frame }, { transient: true });
    });
  }

  // --- corners still resize -----------------------------------------------------------------
  {
    const before = frameOf(id);
    await dragAndSample('se', 40, 30, id);
    const after = frameOf(id);
    check(
      `${picture.name}: a corner still resizes the frame`,
      after.width > before.width && after.height > before.height,
      `${before.width}x${before.height} → ${after.width}x${after.height}`
    );
  }

  // Clear the plate: the three pictures share the canvas, so each starts from an empty page.
  await act(async () => {
    probe.selectElement(id, false);
  });
  await act(async () => {
    probe.deleteSelectedElements();
  });
  await act(async () => {});
}

console.error = originalError;
await server.close();

for (const entry of checks) {
  console.log(`${entry.ok ? '  ok ' : 'FAIL '} ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}
const failures = checks.filter((entry) => !entry.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} of ${checks.length} DOM crop checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} DOM crop checks passed.`);
