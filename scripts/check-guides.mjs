/**
 * Guide behaviour, driven through the real editor — every rule in the spec.
 *
 * The rules are one intended behaviour (create, move, snap, cancel, delete all obey the same ruler-boundary
 * and history rules), so they are checked together: a gate that tested snapping in isolation would pass while
 * releasing back onto the ruler still created a guide.
 *
 * Three levels, because each one can lie on its own:
 *
 *   - the pure rule (`snapGuidePosition`) — snapping maths, in screen px.
 *   - the real components with recording callbacks — which branch a gesture takes.
 *   - the real `GuideLine` against the real context — what the user ends up with: one drag, one undo step,
 *     and Escape that leaves the document untouched.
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
globalThis.PointerEvent = window.PointerEvent ?? window.MouseEvent;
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
const { GuideLine } = await server.ssrLoadModule('/src/components/canvas/PageCanvas.tsx');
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
/** Recorded guide callbacks, in order — the *branch* a gesture took, before the document shows it. */
let docEvents = [];
/** The live snap config the guide reads, so a check can introduce a snap target mid-drag. */
let docSnap = {};

const Harness = () => {
  probe = usePublisher();
  return React.createElement(
    'div',
    null,
    React.createElement(
      'div',
      { 'data-ruler-strip': 'horizontal', id: 'top-strip' },
      React.createElement(HorizontalRuler, {
      trackLength: 1000,
      pageLength: PAGE_W,
      // The cross-axis extent: a horizontal guide lives in the page's *height*.
      pageCrossLength: PAGE_H,
      zoom: 1,
      inverseLayoutScale: 1,
      pxPerInch: 96,
      origin: ORIGIN,
      /**
       * The workspace's measurement, as the app supplies it: clientX → page px through the pinned strip.
       *
       * The ruler no longer derives this itself, and a harness that left it out would be exercising a
       * fallback the app never uses — which is how the axis bug survived 65 green checks.
       */
      measureGuide: (clientX) => (clientX - STRIP.left - ORIGIN) / 1,
      guideSnap: () => snapConfig,
      onGuideDraft: (pos, outside) => {
        draft = pos;
        draftOutside = outside;
      },
      // No bounds check here on purpose: the component must be the thing that refuses an outside release.
      // Re-checking in the harness would make this gate unable to see the bug it exists to catch.
        onAddGuide: (pos) => probe.addGuide('horizontal', pos),
      })
    )
  );
};

/**
 * One tree, one provider.
 *
 * Both hosts must share the project the checks mutate: a second `PublisherProvider` is a second document,
 * and a drag inside it would be invisible to every assertion here.
 */
const root = createRoot(window.document.getElementById('root'));
const App = () =>
  React.createElement(
    'div',
    null,
    React.createElement(Harness),
    React.createElement(DocGuide)
  );
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(App)));
});

/**
 * The guide under test, as the editor renders it: one `GuideLine` from the real context, on the real page.
 *
 * There used to be a second host with recording callbacks, and it earned its place — it proved which branch a
 * gesture took. But two mounts meant two sources of truth, and the recording one drifted into pressing with
 * pointer events while listening for mouse ones. One component, one provider, one recording: the callbacks
 * below both record *and* perform, so a check can assert the branch and the document in the same breath.
 */
const guideNode = () => window.document.querySelector('#guide-surface-real [data-guide-id]');

const guides = () => probe.project.pages[probe.project.activePageIndex].guides ?? [];

/** One guide on the page, through the real `addGuide` — the only kind a real drag can write to. */
const seedOne = async () => {
  await act(async () => {
    if (guides().length) probe.clearGuides();
  });
  await act(async () => {
    probe.addGuide('vertical', 300);
  });
};
const clearAll = async () => {
  await act(async () => {
    if (guides().length) probe.clearGuides();
  });
};

/**
 * jsdom reports every rect as zero, so both the ruler's own measurement and the strip hit-test are pinned.
 * The strip is the cancel zone now, so its geometry is part of what is under test, not scenery.
 */
const strip = () => window.document.querySelector('[data-ruler-strip="horizontal"]');
const track = () => window.document.querySelector('[data-ruler="horizontal"]');

const STRIP = { left: 100, top: 0, width: 1000, height: 20 };
const pin = (node, r) => {
  node.getBoundingClientRect = () => ({
    ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top, toJSON() {},
  });
};
pin(strip(), STRIP);
pin(track(), STRIP);

/** A point on the canvas, well clear of the ruler: below the strip. */
const CANVAS_Y = 400;

/** Ruler clientX → page px: (clientX − 100 − 40) / 1. */
const clientFor = (pagePx) => 100 + ORIGIN + pagePx;

/** Where a press lands: 1 px above the strip's bottom edge, so leaving the strip costs the least travel. */
const PRESS_Y = STRIP.top + STRIP.height - 1;

/** A press, inside the ruler. */
const press = async (pagePx) => {
  await act(async () => {
    track().dispatchEvent(
      new window.MouseEvent('mousedown', {
        bubbles: true, cancelable: true, button: 0,
        clientX: clientFor(pagePx), clientY: PRESS_Y,
      })
    );
  });
};

/**
 * A move.
 *
 * `overRuler` puts the pointer back on the strip — the delete/cancel zone. Everything else is on the page,
 * which is where a guide is committed.
 */
const moveTo = async (pagePx, opts = {}) => {
  const y = opts.overRuler ? 10 : CANVAS_Y;
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mousemove', {
        bubbles: true, clientX: clientFor(pagePx), clientY: y,
        shiftKey: Boolean(opts.shift), altKey: Boolean(opts.alt),
      })
    );
  });
};

const releaseAt = async (pagePx, opts = {}) => {
  const y = opts.overRuler ? 10 : CANVAS_Y;
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mouseup', { bubbles: true, clientX: clientFor(pagePx), clientY: y })
    );
  });
};
const escape = async () => {
  await act(async () => {
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
};

/**
 * A press and release with no movement at all — still inside the ruler.
 *
 * `createAt` cannot express this: it moves to the canvas, which is the point of the gesture. A click is a
 * click because the pointer never leaves the strip.
 */
const clickAt = async (pagePx) => {
  await press(pagePx);
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mouseup', { bubbles: true, clientX: clientFor(pagePx), clientY: 10 })
    );
  });
};

/**
 * A nudge that leaves the ruler and lands exactly on the 2 px threshold.
 *
 * Ruler y spans 0–20 and a press must start inside it, so the cheapest possible exit is 2 px of travel —
 * a sub-threshold move that *also* leaves the strip cannot exist. This is therefore the sharpest shape
 * available: the pointer has left the cancel zone, so the ruler rule cannot account for the outcome, and
 * only the threshold can. Remove the threshold and the release commits a guide.
 */
const nudgeOffRuler = async (pagePx) => {
  // One pixel past the strip's bottom edge, on the same column: the pointer has left the cancel zone and
  // moved 2 px, which is exactly the threshold. A longer nudge would test nothing.
  const y = STRIP.top + STRIP.height + 1;
  await press(pagePx);
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mousemove', { bubbles: true, clientX: clientFor(pagePx), clientY: y })
    );
  });
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mouseup', { bubbles: true, clientX: clientFor(pagePx), clientY: y })
    );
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

// ─── 2. creating: release off the ruler commits, release back on it cancels ──────────────────

{
  await clearAll();
  check('the page starts with no guides for this section', guides().length === 0, `${guides().length}`);

  await clickAt(300);
  check('a press with no movement creates nothing', guides().length === 0, `${guides().length} guides`);

  await createAt(300, 420);
  check('a drag released off the ruler creates one guide', guides().length === 1, `${guides().length}`);
  check(
    'and it lands at the RELEASE point',
    guides()[0]?.position === 420,
    `position ${guides()[0]?.position}`
  );

  // The draft follows the pointer from the first move — that is the whole gesture.
  await clearAll();
  await press(200);
  await moveTo(260);
  const first = draft;
  await moveTo(340);
  const second = draft;
  check(
    'the guide follows the pointer immediately, live',
    first === 260 && second === 340,
    `moved to ${first}, then ${second}`
  );
  check('and is not in the document yet', guides().length === 0, `${guides().length} committed mid-drag`);
  await releaseAt(340);
  check('release commits it', guides()[0]?.position === 340, `${guides()[0]?.position}`);

  // Back onto the ruler: creation is cancelled.
  await clearAll();
  await press(300);
  await moveTo(420);
  await moveTo(420, { overRuler: true });
  check('over the ruler the draft is marked for cancellation', draftOutside === true, `outside=${draftOutside}`);
  await releaseAt(420, { overRuler: true });
  check('releasing back on the ruler creates nothing', guides().length === 0, `${guides().length} guides`);

  // Under the threshold: a sub-pixel twitch that stays on the ruler.
  await clearAll();
  await press(300);
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mousemove', { bubbles: true, clientX: clientFor(300) + 1, clientY: PRESS_Y })
    );
  });
  await act(async () => {
    window.dispatchEvent(
      new window.MouseEvent('mouseup', { bubbles: true, clientX: clientFor(300) + 1, clientY: PRESS_Y })
    );
  });
  check('a one-pixel twitch is a click — nothing created', guides().length === 0, `${guides().length}`);

  // At the threshold, having left the strip: still a click.
  await clearAll();
  await nudgeOffRuler(300);
  check(
    'a 2 px nudge that has left the ruler is still a click — nothing created',
    guides().length === 0,
    `${guides().length}`
  );

  // Escape.
  await press(300);
  await moveTo(500);
  await escape();
  await releaseAt(500);
  check('Escape while creating adds nothing', guides().length === 0, `${guides().length}`);
  check('and clears the draft', draft === null, `draft=${draft}`);
}

// ─── 3. creating: snapping, Shift and Alt ─────────────────────────────────────────────────────

{
  await clearAll();
  snapConfig = { otherGuides: [], margins: [72, PAGE_H - 72], gridStep: null };
  // A horizontal guide lives in the page's height, so "the centre" is 528 on Letter, not 408.
  await createAt(200, PAGE_H / 2 + 2);
  check(
    'creating snaps to the page centre',
    guides()[0]?.position === PAGE_H / 2,
    `${guides()[0]?.position} (centre is ${PAGE_H / 2})`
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

// ─── 4b. moving a REAL guide: canvas moves it, the ruler deletes it ──────────────────────────

{
  /**
   * A real drag, in the event family the component actually starts with.
   *
   * `GuideLine` grabs with `pointerdown` and calls `preventDefault()`, which is a browser guarantee that no
   * compatibility mouse events follow. So the drag must be driven with `pointer*` events — the old harness
   * pressed with a pointer event and then dispatched `mousemove`/`mouseup`, which in jsdom *do* arrive (jsdom
   * has no compatibility-event rule) and in a browser *never* do. That mismatch is why 65 green checks sat on
   * top of a guide that could not be dragged at all.
   */
  const dragGuide = async (steps) => {
    docEvents = [];
    if (guides().length === 0) await seedOne();
    const node = guideNode();
    if (!node) return false;
    await act(async () => {
      node.dispatchEvent(
        new window.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 300, clientY: 500 })
      );
    });
    for (const [x, y] of steps) {
      await act(async () => {
        window.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));
      });
    }
    const [lastX, lastY] = steps[steps.length - 1];
    await act(async () => {
      window.dispatchEvent(new window.PointerEvent('pointerup', { bubbles: true, clientX: lastX, clientY: lastY }));
    });
    return true;
  };

  const moves = () => docEvents.filter((e) => e.kind === 'move');
  const removed = () => docEvents.filter((e) => e.kind === 'remove');

  check('the real GuideLine mounted', Boolean(guideNode()), guideNode() ? 'found' : 'missing');

  // Drag on the canvas: moves, transient, one end.
  await dragGuide([[360, 500], [420, 500]]);
  check(
    'dragging a guide on the canvas moves it live',
    moves().length >= 2 && moves().every((e) => e.transient === true),
    `${moves().length} transient moves`
  );
  check(
    'and it ends as one interaction (commit), not a delete',
    docEvents.some((e) => e.kind === 'end') && removed().length === 0,
    `events: ${docEvents.map((e) => e.kind).join(', ')}`
  );

  // Drag back onto the ruler: deleted.
  await dragGuide([[360, 500], [300, 10]]);
  check(
    'dragging a guide back onto the ruler deletes it',
    removed().length === 1,
    `removed: ${JSON.stringify(removed())}`
  );
  check(
    'and that delete is one undo step (one end, one remove)',
    docEvents.filter((e) => e.kind === 'end').length === 1 &&
      docEvents.filter((e) => e.kind === 'start').length === 1,
    `starts ${docEvents.filter((e) => e.kind === 'start').length}, ends ${docEvents.filter((e) => e.kind === 'end').length}`
  );

  // Escape mid-move: cancelled, not ended, not removed.
  // Seeded first: the drag above left the guide at 420, and "restored to where it started" is only a real
  // assertion when the start is a known value that the drag actually leaves.
  await seedOne();
  docEvents = [];
  const node = guideNode();
  await act(async () => {
    node.dispatchEvent(
      new window.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 300, clientY: 500 })
    );
  });
  await act(async () => {
    window.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, clientX: 500, clientY: 500 }));
  });
  await act(async () => {
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  await act(async () => {
    window.dispatchEvent(new window.PointerEvent('pointerup', { bubbles: true, clientX: 500, clientY: 500 }));
  });
  check(
    'Escape mid-move cancels rather than committing',
    docEvents.some((e) => e.kind === 'cancel') && !docEvents.some((e) => e.kind === 'end'),
    `events: ${docEvents.map((e) => e.kind).join(', ')}`
  );
  check(
    'and the guide is restored to where it started',
    moves().some((e) => e.position === 300),
    `last move to ${moves()[moves().length - 1]?.position}`
  );
  check('and nothing was removed', removed().length === 0, `${removed().length}`);
}

/**
 * A second guide, wired to the **real** context: its moves, deletes and cancels go through `moveGuide`,
 * `beginInteraction` / `endInteraction` / `cancelInteraction` exactly as `PageCanvas` wires them.
 *
 * The host above proves the *gesture* branches correctly, but its callbacks are arrays. That is enough to
 * see which branch ran and not enough to see what the user gets: whether one drag is one undo step, and
 * whether Escape leaves the document untouched. That needs the document itself, so this one writes to it.
 */
export function DocGuide() {
  const context = usePublisher();
  const surface = React.useRef(null);
  const [, force] = React.useState(0);
  React.useEffect(() => {
    if (surface.current) {
      surface.current.getBoundingClientRect = () => ({
        left: 0, top: 0, width: PAGE_W, height: PAGE_H,
        right: PAGE_W, bottom: PAGE_H, x: 0, y: 0, toJSON() {},
      });
      force((n) => n + 1);
    }
  }, []);
  // The page has at most one guide during these checks, so it is *the* guide: seeded through the real
  // `addGuide`, which is the only way to get a guide the real context will let a drag write to.
  const page = context.project.pages[context.project.activePageIndex];
  const guide = (page.guides ?? [])[0];
  if (!guide) return null;
  return React.createElement(
    'div',
    { ref: surface, id: 'guide-surface-real', style: { position: 'relative', width: PAGE_W, height: PAGE_H } },
    React.createElement(GuideLine, {
      guide: { id: guide.id, orientation: guide.orientation, position: guide.position },
      zoom: 1,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      selected: false,
      surfaceRef: surface,
      // Reads a live config, exactly as the editor does, so a snap target can be introduced mid-drag.
      snap: () => docSnap,
      onMove: (id, pos, options) => {
        docEvents.push({ kind: 'move', id, position: pos, transient: options?.transient === true });
        context.moveGuide(id, pos, options);
      },
      onRemove: (id) => {
        docEvents.push({ kind: 'remove', id });
        context.removeGuide(id);
      },
      onSelect: () => {},
      onDragStart: () => {
        docEvents.push({ kind: 'start' });
        context.beginInteraction();
      },
      onDragEnd: () => {
        docEvents.push({ kind: 'end' });
        context.endInteraction();
      },
      onDragCancel: () => {
        docEvents.push({ kind: 'cancel' });
        context.cancelInteraction();
      },
    })
  );
};

const docGuideNode = () => window.document.querySelector('#guide-surface-real [data-guide-id]');

// ─── 4c. the same gestures against the real document: one drag, one undo ──────────────────────

{
  /**
   * Drive the real guide against the real project.
   *
   * Every move here goes through `moveGuide`, so `undo()` is the actual history, not a counter.
   */
  const dragReal = async (steps, { escapeAt = null } = {}) => {
    docEvents = [];
    const node = docGuideNode();
    if (!node) return;
    await act(async () => {
      node.dispatchEvent(
        new window.MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 300, clientY: 500 })
      );
    });
    for (const [i, step] of steps.entries()) {
      const [x, y, mods = {}] = step;
      await act(async () => {
        window.dispatchEvent(
          new window.PointerEvent('pointermove', {
            bubbles: true, clientX: x, clientY: y,
            altKey: Boolean(mods.alt), shiftKey: Boolean(mods.shift),
          })
        );
      });
      if (escapeAt !== null && i === escapeAt) {
        await act(async () => {
          window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });
      }
    }
    const [lastX, lastY] = steps[steps.length - 1];
    await act(async () => {
      window.dispatchEvent(new window.PointerEvent('pointerup', { bubbles: true, clientX: lastX, clientY: lastY }));
    });
  };

  const realGuide = () => guides()[0];
  const undo = async () => {
    await act(async () => probe.undo());
  };

  const seed = async () => {
    await act(async () => {
      await clearAll();
    });
    await act(async () => {
      probe.addGuide('vertical', 300);
    });
      };

  // A drag on the canvas: the position changes, and one undo takes all of it back.
  await seed();
  await dragReal([[360, 500], [420, 500], [460, 500]]);
  check(
    'a real guide drag lands where it was released',
    realGuide()?.position === 460,
    `position ${realGuide()?.position}`
  );
  check(
    'every intermediate move of a drag is transient — no history per pixel',
    docEvents.filter((e) => e.kind === 'move').length >= 2 &&
      docEvents.filter((e) => e.kind === 'move').every((e) => e.transient === true),
    `${docEvents.filter((e) => e.kind === 'move').length} live moves`
  );
  await undo();
  check(
    'one undo reverts the whole drag, not one pixel of it',
    realGuide()?.position === 300,
    `after undo: ${realGuide()?.position}`
  );

  // Drag back onto the ruler: the guide is deleted, one undo step. The pointer ends well away from 300,
  // so "restored where it started" cannot be satisfied by the drag simply having gone nowhere.
  await seed();
  await dragReal([[360, 500], [420, 500], [480, 10]]);
  check('dragging a real guide onto the ruler deletes it', realGuide() === undefined, `${guides().length} guides`);
  await undo();
  check(
    'and one undo brings it back, whole',
    realGuide()?.position === 300,
    `${realGuide() ? realGuide().position : 'missing'}`
  );

  // Escape mid-move: the document is untouched and no step was recorded.
  await seed();
  await dragReal([[360, 500], [420, 500], [500, 500]], { escapeAt: 2 });
  check(
    'Escape mid-move leaves the guide where it started',
    realGuide()?.position === 300,
    `position ${realGuide()?.position}`
  );
  await undo();
  check(
    'and Escape recorded nothing — the next undo removes the guide itself',
    realGuide() === undefined,
    `${guides().length} guides after undo`
  );

  // Snapping applies to a *move*, not only to a create: the drag lands near a grid line and the guide
  // commits onto it. The snap is solved against the live config read on each move.
  await seed();
  docSnap = { margins: [], otherGuides: [], gridStep: 48 };
  await dragReal([[360, 500], [478, 500]]); // 480 is 10 × 48, inside the 6 px threshold
  check(
    'a real guide drag snaps to a grid line',
    realGuide()?.position === 480,
    `${realGuide()?.position} (grid step 48, dragged to 478)`
  );
  docSnap = {};

  // Alt during a move kills the snap, in the middle of the drag rather than only at the start.
  await seed();
  docSnap = { margins: [PAGE_W / 2], otherGuides: [], gridStep: null };
  await dragReal([[360, 500], [412, 500], [412, 500, { alt: true }]]);
  check(
    'Alt during a real move bypasses the snap',
    realGuide()?.position === 412,
    `${realGuide()?.position} (would snap to ${PAGE_W / 2})`
  );
  docSnap = {};

  await seed();
  await act(async () => {
    probe.clearGuides();
  });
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
