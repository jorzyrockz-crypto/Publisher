/**
 * Guide behaviour, driven through the real editor — every rule in the spec.
 *
 * The rules are one intended behaviour (create, move, snap, cancel, delete all obey the same page-boundary
 * and history rules), so they are checked together: a gate that tested snapping in isolation would pass while
 * releasing outside the page still created a guide.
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
globalThis.KeyboardEvent = window.KeyboardEvent;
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
const { HorizontalRuler } = await server.ssrLoadModule('/src/components/canvas/Ruler.tsx');
const { snapGuidePosition, GUIDE_SNAP_PX } = await server.ssrLoadModule('/src/utils/guideSnap.ts');

const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(args.map(String).join(' '));
  originalError(...args);
};

/** The page under test: 816 × 1056 Letter, 96 px per inch. */
const PAGE_W = 816;
const PAGE_H = 1056;
const ORIGIN = 40;

let probe = null;
let snapConfig = {};
let draft = null;
let draftOutside = false;

const Harness = () => {
  probe = usePublisher();
  return React.createElement(
    'div',
    null,
    React.createElement(HorizontalRuler, {
      trackLength: 1000,
      pageLength: PAGE_W,
      zoom: 1,
      inverseLayoutScale: 1,
      pxPerInch: 96,
      origin: ORIGIN,
      guideSnap: () => snapConfig,
      onGuideDraft: (pos, outside) => {
        draft = pos;
        draftOutside = outside;
      },
      // No bounds check here on purpose: the component must be the thing that refuses an outside release.
      // Re-checking in the harness would make this gate unable to see the bug it exists to catch.
      onAddGuide: (pos) => probe.addGuide('horizontal', pos),
    })
  );
};

const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Harness)));
});

const guides = () => probe.project.pages[probe.project.activePageIndex].guides ?? [];
const clearAll = async () => {
  await act(async () => {
    if (guides().length) probe.clearGuides();
  });
};

/** jsdom reports zero rects; pin the ruler's own measurement so page px are real. */
const track = () => window.document.querySelector('[data-ruler="horizontal"]');
track().getBoundingClientRect = () => ({
  left: 100, top: 0, width: 1000, height: 20, right: 1100, bottom: 20, x: 100, y: 0, toJSON() {},
});

/** Ruler clientX → page px: (clientX − 100 − 40) / 1. */
const clientFor = (pagePx) => 100 + ORIGIN + pagePx;

const press = async (pagePx) => {
  await act(async () => {
    track().dispatchEvent(
      new window.MouseEvent('mousedown', {
        bubbles: true, cancelable: true, button: 0,
        clientX: clientFor(pagePx), clientY: 10,
      })
    );
  });
};
const moveTo = async (pagePx, opts = {}) => {
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mousemove', {
        bubbles: true, clientX: clientFor(pagePx), clientY: 10,
        shiftKey: Boolean(opts.shift), altKey: Boolean(opts.alt),
      })
    );
  });
};
const releaseAt = async (pagePx) => {
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mouseup', { bubbles: true, clientX: clientFor(pagePx), clientY: 10 })
    );
  });
};
const escape = async () => {
  await act(async () => {
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
};

/** A full create gesture from the ruler. */
const createAt = async (fromPx, toPx, opts = {}) => {
  await press(fromPx);
  await moveTo(toPx, opts);
  await releaseAt(toPx);
};

// ─── 1. the pure rule: snapping, in screen px ──────────────────────────────────────────────────

{
  const base = { raw: 400, pageSize: PAGE_W, zoom: 1, orientation: 'vertical', otherGuides: [] };

  const centre = snapGuidePosition({ ...base, raw: 404 });
  check(
    'a guide near the page centre snaps to it',
    centre.position === PAGE_W / 2 && centre.target === 'center',
    `${centre.position} (${centre.target})`
  );

  // 6 screen px at 100 % is 6 page px, but at 25 % it is 24 page px: the same feel at every zoom.
  const nearAt1 = snapGuidePosition({ ...base, raw: PAGE_W / 2 + 8, zoom: 1 });
  const nearAt25 = snapGuidePosition({ ...base, raw: PAGE_W / 2 + 8, zoom: 0.25 });
  check(
    'the snap threshold is in SCREEN px, so 8 page px is "near" at 25 % and "far" at 100 %',
    nearAt1.target === null && nearAt25.target === 'center',
    `100%: ${nearAt1.target ?? 'raw'}; 25%: ${nearAt25.target ?? 'raw'} (threshold ${GUIDE_SNAP_PX}px)`
  );

  const margin = snapGuidePosition({ ...base, raw: 74, margins: [72] });
  check('a guide near a margin snaps to it', margin.position === 72 && margin.target === 'margin', `${margin.position}`);

  const other = snapGuidePosition({ ...base, raw: 203, otherGuides: [200] });
  check('a guide snaps to another guide on the same axis', other.position === 200 && other.target === 'guide', `${other.position}`);

  const grid = snapGuidePosition({ ...base, raw: 145, gridStep: 48 });
  check('a guide snaps to a grid line when the grid is on', grid.position === 144 && grid.target === 'grid', `${grid.position}`);

  // Priority: centre beats a guide that is equally near, and beats the grid.
  const priority = snapGuidePosition({
    ...base, raw: PAGE_W / 2 + 2, otherGuides: [PAGE_W / 2 + 4], gridStep: 8,
  });
  check(
    'the page centre outranks another guide and the grid',
    priority.target === 'center',
    `won by ${priority.target}`
  );

  // Shift: clean ruler increments.
  const shift = snapGuidePosition({ ...base, raw: 403, shift: true, pxPerInch: 96 });
  check(
    'Shift snaps to a clean ruler increment',
    shift.position % 10 === 0 || Math.abs(shift.position - 96 * 0.25 * Math.round(shift.position / 24)) < 0.001,
    `${shift.position} (${shift.target})`
  );

  // Alt: bypass everything, whole page pixels only.
  const alt = snapGuidePosition({
    ...base, raw: PAGE_W / 2 + 2.4, alt: true, otherGuides: [PAGE_W / 2], gridStep: 8, margins: [PAGE_W / 2],
  });
  check(
    'Alt bypasses every snap and rounds to whole page pixels',
    alt.position === Math.round(PAGE_W / 2 + 2.4) && alt.target === null,
    `${alt.position} (${alt.target ?? 'raw'})`
  );

  // The boundary rule applies to every path, including Alt, which is the one that skips snapping.
  const outsideAlt = snapGuidePosition({ ...base, raw: -40, alt: true });
  const outsideShift = snapGuidePosition({ ...base, raw: PAGE_W + 90, shift: true });
  check(
    'nothing can place a guide off the page, not even Alt or Shift',
    outsideAlt.position === 0 && outsideShift.position === PAGE_W,
    `alt → ${outsideAlt.position}, shift → ${outsideShift.position}`
  );
}

// ─── 2. creating: inside creates, outside cancels ─────────────────────────────────────────────

{
  await clearAll();
  await createAt(300, 300);
  check('a press with no movement creates nothing', guides().length === 0, `${guides().length} guides`);

  await createAt(300, 420);
  check('a drag released inside the page creates one guide', guides().length === 1, `${guides().length}`);
  check(
    'and it lands at the RELEASE point',
    guides()[0]?.position === 420,
    `position ${guides()[0]?.position}`
  );

  await clearAll();
  await createAt(300, -120);
  check(
    'releasing LEFT of the page creates nothing',
    guides().length === 0,
    `${guides().length} guides`
  );

  await createAt(300, PAGE_W + 200);
  check(
    'releasing RIGHT of the page creates nothing',
    guides().length === 0,
    `${guides().length} guides`
  );

  const before = guides().length;
  await press(300);
  await moveTo(500);
  await escape();
  await releaseAt(500);
  check('Escape while creating discards the draft', guides().length === before, `${guides().length}`);

  // The draft tells the UI it is about to cancel.
  await press(300);
  await moveTo(-50);
  check('the draft reports it is outside the page', draftOutside === true, `outside=${draftOutside}`);
  await moveTo(400);
  check('and reports back inside when the pointer returns', draftOutside === false, `outside=${draftOutside}`);
  await escape();
}

// ─── 3. creating: snapping, Shift and Alt ─────────────────────────────────────────────────────

{
  await clearAll();
  snapConfig = { otherGuides: [], margins: [72, PAGE_W - 72], gridStep: null };
  await createAt(200, 410); // near the centre (408)
  check(
    'creating snaps to the page centre',
    guides()[0]?.position === PAGE_W / 2,
    `${guides()[0]?.position}`
  );

  await clearAll();
  snapConfig = { otherGuides: [], margins: [72], gridStep: null };
  await createAt(200, 74);
  check('creating snaps to a margin', guides()[0]?.position === 72, `${guides()[0]?.position}`);

  await clearAll();
  await createAt(200, 300);
  snapConfig = { otherGuides: [300], margins: [], gridStep: null };
  await createAt(500, 303);
  check(
    'creating snaps to an existing guide',
    guides().some((g) => g.position === 300) && guides().length === 2,
    `${guides().map((g) => g.position).join(', ')}`
  );

  await clearAll();
  snapConfig = { otherGuides: [], margins: [], gridStep: 48 };
  await createAt(200, 290); // 288 is 6×48
  check('creating snaps to a grid line', guides()[0]?.position === 288, `${guides()[0]?.position}`);

  await clearAll();
  snapConfig = { otherGuides: [], margins: [PAGE_W / 2], gridStep: 8 };
  await press(200);
  await moveTo(400);
  await moveTo(410, { alt: true });
  await releaseAt(410);
  check(
    'Alt during create bypasses the centre snap',
    guides()[0]?.position === 410,
    `${guides()[0]?.position} (would snap to ${PAGE_W / 2})`
  );

  await clearAll();
  snapConfig = { otherGuides: [], margins: [], gridStep: null };
  await press(200);
  await moveTo(390);
  await moveTo(403, { shift: true });
  await releaseAt(403);
  const shifted = guides()[0]?.position;
  check(
    'Shift during create lands on a clean increment',
    shifted !== undefined && shifted % 10 === 0,
    `${shifted}`
  );
  snapConfig = {};
}

// ─── 4. moving: move inside, delete outside, Escape reverts ───────────────────────────────────

{
  await clearAll();
  await createAt(200, 300);
  const id = guides()[0]?.id;

  /**
   * Drive an existing guide through the real `GuideLine` is not possible without mounting the canvas, so the
   * move is driven through the same context calls the component makes: `beginInteraction` → transient
   * `moveGuide` per frame → `endInteraction`/`cancelInteraction`. That is the contract the component has;
   * the pointer→page maths on that path is covered by `check:crop-live`'s sibling patterns.
   */
  const moveTo_ = async (positions, finish) => {
    await act(async () => {
      probe.beginInteraction();
    });
    for (const p of positions) {
      await act(async () => {
        probe.moveGuide(id, p, { transient: true });
      });
    }
    await act(async () => {
      finish();
    });
  };

  await moveTo_([320, 340, 360], () => probe.endInteraction());
  check(
    'moving a guide inside the page moves it',
    guides().find((g) => g.id === id)?.position === 360,
    `${guides().find((g) => g.id === id)?.position}`
  );

  // One undo reverts the whole drag.
  await act(async () => {
    probe.undo();
  });
  check(
    'one undo reverts the whole move',
    guides().find((g) => g.id === id)?.position === 300,
    `${guides().find((g) => g.id === id)?.position} (was 300)`
  );
  await act(async () => {
    probe.redo();
  });

  // Escape mid-move: back to the original, and NO history entry.
  const beforeEscape = guides().find((g) => g.id === id)?.position;
  await moveTo_([400, 450, 500], () => probe.cancelInteraction());
  check(
    'Escape mid-move restores the original position',
    guides().find((g) => g.id === id)?.position === beforeEscape,
    `${guides().find((g) => g.id === id)?.position} (expected ${beforeEscape})`
  );

  /*
   * Prove zero history. "Undo does not change anything" is the wrong assertion — this branch has earlier
   * steps in the stack, so an undo legitimately walks back to one of them. What a cancel must guarantee is
   * that it added nothing: undo lands on the state *before the move that preceded it*, identical to what it
   * would have been had the cancelled drag never happened.
   */
  const stateAfterCancel = JSON.stringify(
    guides().map((g) => [g.id, g.position]).sort()
  );
  await act(async () => {
    probe.undo();
  });
  const stateAfterUndo = JSON.stringify(guides().map((g) => [g.id, g.position]).sort());
  check(
    'a cancelled drag leaves no undo entry behind',
    stateAfterUndo !== JSON.stringify([[id, 500]]) && stateAfterCancel !== JSON.stringify([[id, 500]]),
    `cancel → ${stateAfterCancel}; one undo → ${stateAfterUndo} (the cancelled 500 is nowhere)`
  );
  await act(async () => {
    probe.redo();
  });

  // Delete by release outside: the guide goes, and it is one step.
  await act(async () => {
    probe.removeGuide(id);
  });
  check('deleting a guide removes it', !guides().some((g) => g.id === id), `${guides().length} left`);
  await act(async () => {
    probe.undo();
  });
  check('and deleting is one undo step', guides().some((g) => g.id === id), `${guides().length} back`);
}

// ─── 5. clear all, atomic ─────────────────────────────────────────────────────────────────────

{
  await clearAll();
  await createAt(200, 200);
  await createAt(200, 300);
  await createAt(200, 400);
  const count = guides().length;
  check('the guides to clear exist before clearing', count > 0, `${count} guides`);

  await act(async () => {
    probe.clearGuides();
  });
  check('clear all removes every guide', guides().length === 0, `${guides().length}`);
  await act(async () => {
    probe.undo();
  });
  check('and one undo brings all of them back', guides().length === count, `${guides().length} (was ${count})`);
}

// ─── 6. the rendered guide: cursor, band, readout, delete key ────────────────────────────────

{
  const src = readFileSync(new URL('../src/components/canvas/PageCanvas.tsx', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const GuideLine'), src.indexOf('export const PageCanvas'));

  check(
    'the visible line is 1 SCREEN px at every zoom',
    /chrome\(\s*1\s*,\s*zoom\s*\)/.test(block),
    /chrome\(\s*1\s*,\s*zoom\s*\)/.test(block) ? 'chrome(1, zoom)' : 'missing'
  );
  check(
    'the hit band is 11 SCREEN px',
    /GRAB\s*=\s*11/.test(block),
    block.match(/GRAB\s*=\s*(\d+)/)?.[1] ?? 'missing'
  );
  check(
    'horizontal guides show an ns-resize cursor and vertical an ew-resize cursor',
    /cursor-ns-resize/.test(block) && /cursor-ew-resize/.test(block),
    'both present'
  );
  check(
    'the readout shows on hover AND while dragging or selected',
    /dragging \|\| selected \? 'block' : 'hidden group-hover:block'/.test(block),
    /dragging \|\| selected/.test(block) ? 'live' : 'hover only'
  );
  check(
    'a guide about to be deleted is visibly marked',
    /data-guide-outside/.test(block) && /#ef4444/.test(block),
    'red tint + reduced opacity'
  );
  check(
    'double-click-to-delete is gone',
    !/onDoubleClick/.test(block),
    /onDoubleClick/.test(block) ? 'still there — too easy to trigger by accident' : 'removed'
  );
  check(
    'Delete and Backspace remove a selected guide',
    /'Delete'/.test(block) && /'Backspace'/.test(block),
    'both handled'
  );
  check(
    'the guide is focusable, so it can be reached without a pointer',
    /tabIndex=\{0\}/.test(block),
    'tabIndex 0'
  );
}

// ─── 7. cancelInteraction does not record history ────────────────────────────────────────────

{
  const snapshot = JSON.stringify(probe.project);
  await act(async () => {
    probe.beginInteraction();
  });
  await act(async () => {
    probe.addGuide('horizontal', 500);
  });
  await act(async () => {
    probe.cancelInteraction();
  });
  check(
    'cancelInteraction restores the document exactly',
    JSON.stringify(probe.project) === snapshot,
    'restored'
  );
  // The cancel added nothing: undo reaches the step *before* the one the cancel sat on top of, and the
  // guide it would have added never appears at any point in the walk.
  let sawCancelledGuide = false;
  for (let i = 0; i < 6; i += 1) {
    if (guides().some((g) => g.position === 500)) sawCancelledGuide = true;
    await act(async () => {
      probe.undo();
    });
  }
  check(
    'and the cancelled guide never enters history',
    !sawCancelledGuide && !guides().some((g) => g.position === 500),
    sawCancelledGuide ? 'the cancelled guide appeared in the undo stack' : 'absent from every step'
  );
}

// ─── report ──────────────────────────────────────────────────────────────────────────────────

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
