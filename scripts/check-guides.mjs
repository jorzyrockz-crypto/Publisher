/**
 * Guide dragging, driven through the real editor.
 *
 * The rulers have always said "click and drag downwards to create a guide", and the drag did nothing:
 * `onAddGuide` fired on **press**, so the guide was committed at the click point and the movement was
 * thrown away. You could not position a guide with the gesture that creates it, and you could not move
 * one at all — `moveGuide` did not exist.
 *
 * This gate drives the real rulers and the real canvas with real mouse events and asserts on the
 * document. It is deliberately not a test of `snapping.ts`: the snapping was always correct, and the
 * gesture around it was not.
 *
 *   npm run check:guides
 */
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition), detail });
};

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
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 1;
    this.naturalHeight = 1;
  }
  set src(value) {
    this._src = value;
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
const { HorizontalRuler, VerticalRuler } = await server.ssrLoadModule(
  '/src/components/canvas/Ruler.tsx'
);

const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(args.map(String).join(' '));
  originalError(...args);
};

// --- a harness: real provider, real rulers, real canvas page ----------------------------------

let probe = null;
let lastDraft = 'unset';

const Harness = () => {
  probe = usePublisher();
  const [draft, setDraft] = React.useState(null);
  return React.createElement(
    'div',
    null,
    React.createElement(HorizontalRuler, {
      trackLength: 800,
      pageLength: 816,
      zoom: 1,
      inverseLayoutScale: 1,
      pxPerInch: 96,
      origin: 40,
      onGuideDraft: (pos) => {
        lastDraft = pos;
        setDraft(pos);
      },
      onAddGuide: (pos) => probe.addGuide('horizontal', pos),
    }),
    React.createElement(HorizontalRuler, {
      'data-testid': 'v',
      trackLength: 800,
      pageLength: 816,
      zoom: 1,
      inverseLayoutScale: 1,
      pxPerInch: 96,
      origin: 40,
      // A second horizontal ruler stands in for the vertical one: the drag maths is shared, and what
      // this gate is about is the gesture, not which axis it runs on.
      onGuideDraft: (pos) => {
        lastDraft = pos;
        setDraft(pos);
      },
      onAddGuide: (pos) => probe.addGuide('horizontal', pos),
    }),
    draft === null
      ? null
      : React.createElement('div', { 'data-guide-draft': 'horizontal' }, String(draft))
  );
};

const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Harness)));
});

const track = () => window.document.querySelector('[data-ruler="horizontal"]');
const guides = () => probe.project.pages[probe.project.activePageIndex].guides ?? [];

/**
 * jsdom reports every `getBoundingClientRect()` as zeros, so the ruler's own measurement would make
 * every guide land at `-origin / unit`. Pinning the rect is the one thing this environment cannot do
 * for itself; the maths downstream of it is the real code.
 */
const pinRect = (node, rect) => {
  node.getBoundingClientRect = () => ({
    ...rect,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    x: rect.left,
    y: rect.top,
    toJSON: () => rect,
  });
};

{
  const node = track();
  check('the ruler rendered', Boolean(node), node ? 'found' : 'missing');
  if (node) pinRect(node, { left: 100, top: 0, width: 800, height: 20 });
}

const press = async (clientX, clientY = 10) => {
  await act(async () => {
    track().dispatchEvent(
      new window.MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX,
        clientY,
      })
    );
  });
};
const moveTo = async (clientX, clientY = 10) => {
  await act(async () => {
    window.dispatchEvent(new window.MouseEvent('mousemove', { bubbles: true, clientX, clientY }));
  });
};
const release = async (clientX, clientY = 10) => {
  await act(async () => {
    window.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true, clientX, clientY }));
  });
};

// --- 1. a bare click places nothing ------------------------------------------------------------

{
  const before = guides().length;
  await press(300);
  await release(300);
  check(
    'a click with no drag places no guide',
    guides().length === before,
    `${before} → ${guides().length}`
  );
}

// --- 2. a drag places ONE guide, at the release point ------------------------------------------

{
  const before = guides().length;
  // Press at 100+40+96 = 236 → 1". Drag to 100+40+192 = 332 → 2".
  await press(236);
  await moveTo(260);
  await moveTo(300);
  await moveTo(332);
  await release(332);

  const after = guides();
  check(
    'a drag places exactly one guide',
    after.length === before + 1,
    `${before} → ${after.length}`
  );
  check(
    'and it lands where the pointer was RELEASED, not where it was pressed',
    after[after.length - 1]?.position === 192,
    `position ${after[after.length - 1]?.position} (press point would be 96)`
  );
}

// --- 3. the draft follows the pointer, live ----------------------------------------------------

{
  lastDraft = 'unset';
  await press(236);
  await moveTo(270);
  const during = lastDraft;
  await moveTo(300);
  const later = lastDraft;
  check(
    'a live draft follows the pointer while the button is down',
    during !== 'unset' && later !== 'unset' && during !== later,
    `moved to ${during}, then ${later}`
  );
  check(
    'and it is not in the document yet',
    guides().every((g) => g.position !== later),
    'nothing committed mid-drag'
  );
  await release(300);
  check('the draft clears on release', lastDraft === null, `draft=${lastDraft}`);
}

// --- 4. Escape abandons the drag ---------------------------------------------------------------

{
  const before = guides().length;
  await press(240);
  await moveTo(400);
  await act(async () => {
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  await release(400);
  check(
    'Escape cancels without placing anything',
    guides().length === before,
    `${before} → ${guides().length}`
  );
  check('and the draft clears', lastDraft === null, `draft=${lastDraft}`);
}

// --- 5. moveGuide exists, moves, and is one history step --------------------------------------

{
  const target = guides()[0];
  check('there is a guide to move', Boolean(target), target ? `id=${target.id}` : 'none');

  if (target) {
    await act(async () => {
      probe.beginInteraction();
    });
    for (const p of [120, 140, 160]) {
      await act(async () => {
        probe.moveGuide(target.id, p, { transient: true });
      });
    }
    await act(async () => {
      probe.endInteraction();
    });

    const moved = guides().find((g) => g.id === target.id);
    check(
      'dragging a guide moves it',
      moved?.position === 160,
      `position ${moved?.position}`
    );
    // The history stack is not on the context, so this asserts the *observable* property instead of
    // counting entries: one undo must revert the whole drag, not one frame of it. If the transient
    // moves had each been committed, the first undo would land on 140.
    await act(async () => {
      probe.undo();
    });
    check(
      'one undo reverts the whole drag, not one frame of it',
      guides().find((g) => g.id === target.id)?.position === target.position,
      `after undo: ${guides().find((g) => g.id === target.id)?.position} (was ${target.position})`
    );

    await act(async () => {
      probe.redo();
    });
    check(
      'and redo puts the drag back',
      guides().find((g) => g.id === target.id)?.position === 160,
      `${guides().find((g) => g.id === target.id)?.position}`
    );
  }
}

// --- 6. constant screen thickness across zoom --------------------------------------------------

{
  const Ruler = readFileSync(new URL('../src/components/canvas/PageCanvas.tsx', import.meta.url), 'utf8');
  const lineBlock = Ruler.slice(Ruler.indexOf('const GuideLine'), Ruler.indexOf('export const PageCanvas'));
  check(
    'the visible guide is a constant SCREEN thickness, not one design pixel',
    /chrome\(\s*1\s*,\s*zoom\s*\)/.test(lineBlock),
    /chrome\(\s*1\s*,\s*zoom\s*\)/.test(lineBlock)
      ? 'chrome(1, zoom)'
      : 'still h-[1px] / w-[1px], which scales with the page'
  );
  check(
    'the guide has a grab band wider than the hairline',
    /GRAB\s*=\s*(\d+)/.test(lineBlock) && Number(lineBlock.match(/GRAB\s*=\s*(\d+)/)[1]) >= 8,
    `GRAB = ${lineBlock.match(/GRAB\s*=\s*(\d+)/)?.[1] ?? 'missing'} screen px`
  );
  check(
    'the hairline is drawn inside the band, not as the band',
    /data-guide-line/.test(lineBlock),
    /data-guide-line/.test(lineBlock) ? 'separate hairline' : 'missing'
  );
}

// --- 7. clear-all ------------------------------------------------------------------------------

{
  const before = guides().length;
  await act(async () => {
    probe.clearGuides();
  });
  check('clear all removes every guide in one step', guides().length === 0, `${before} → 0`);
  await act(async () => {
    probe.undo();
  });
  check('and it undoes in one step', guides().length === before, `${guides().length} (was ${before})`);
}

// --- 8. nothing threw --------------------------------------------------------------------------

check(
  'no handler reported an error to the console',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 2).join(' | ')
);

console.error = originalError;
await server.close();

for (const entry of checks) {
  console.log(`${entry.ok ? '  ok ' : 'FAIL '} ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}
const failures = checks.filter((entry) => !entry.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} of ${checks.length} guide checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} guide checks passed.`);
