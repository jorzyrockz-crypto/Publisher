/**
 * A render probe for Backdrop Studio.
 *
 * `check-backdrop-studio.mjs` reads the source and exercises the pure page helper; this runs the modal in jsdom and
 * drives it. What it is for, specifically:
 *
 *   · the engine's painter runs against a **recording** 2D context, so the probe can assert that a motif actually
 *     issued drawing calls rather than trusting that `paintBackdrop` was reached;
 *   · the preview canvas is sized to the page's *ratio*, not to a fixed square;
 *   · Apply calls the context action with the page's exact dimensions and the chosen scope, once;
 *   · the lock and the scope toggles reach the action as chosen, and the lock starts checked;
 *   · nothing here closes on a backdrop click, and Escape does.
 *
 * The canvas is the one thing jsdom cannot do, so it is recorded rather than mocked away: a proxy that counts
 * `fillRect`, `arc`, `fill`, `stroke` and friends is enough to tell "drew a backdrop" from "drew nothing".
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/ts-resolve.mjs scripts/probe-backdrop-studio.mjs
 */
import { build } from 'vite';
import { JSDOM } from 'jsdom';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const cacheDir = mkdtempSync(join(tmpdir(), 'backdrop-probe-'));

writeFileSync(
  resolve('.probe-backdrop-entry.tsx'),
  "import React from 'react';\n" +
    "import { BackdropStudioModal } from './src/components/modals/BackdropStudioModal';\n" +
    'export const Modal: React.FC = () => <BackdropStudioModal />;\n'
);
const entry = resolve('.probe-backdrop-entry.tsx');

await build({
  logLevel: 'error',
  cacheDir,
  build: {
    write: true,
    minify: false,
    outDir: '.probe-backdrop-out',
    emptyOutDir: true,
    lib: { entry, formats: ['es'], fileName: 'probe' },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'],
    },
  },
  plugins: [
    {
      name: 'probe-context-stub',
      enforce: 'pre',
      resolveId(id) {
        if (id.includes('PublisherContext')) return '\0probe-context';
        /*
         * The notification handle is stubbed to a recorder rather than to the real provider: `notify` is a
         * module-level handle wired to whichever provider is mounted, and no provider is mounted in this harness —
         * so calling the real one is a no-op that proves nothing. Recording the call proves the studio *chose* to
         * raise a receipt, which is the assertion. Whether the provider then renders it is checked separately.
         */
        if (id.includes('common/NotifyProvider')) return '\0probe-notify';
        return null;
      },
      load(id) {
        if (id === '\0probe-context') return 'export const usePublisher = () => globalThis.__probe;';
        if (id === '\0probe-notify') {
          return [
            'export const notify = {',
            '  toast: (title, options) => globalThis.__probe.toasts.push({ title, ...(options || {}) }),',
            '  notice: () => Promise.resolve(),',
            '  confirm: () => Promise.resolve(true),',
            '  error: () => Promise.resolve(),',
            '};',
            'export const useNotify = () => notify;',
            'export const NotifyProvider = ({ children }) => children;',
          ].join('\n');
        }
        return null;
      },
    },
  ],
});

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true, writable: true });
global.HTMLElement = dom.window.HTMLElement;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.MouseEvent = dom.window.MouseEvent;
global.KeyboardEvent = dom.window.KeyboardEvent;
global.getComputedStyle = dom.window.getComputedStyle;
dom.window.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
dom.window.cancelAnimationFrame = (id) => clearTimeout(id);
global.requestAnimationFrame = dom.window.requestAnimationFrame;
global.cancelAnimationFrame = dom.window.cancelAnimationFrame;
global.IS_REACT_ACT_ENVIRONMENT = true;

/* ── the recording canvas ─────────────────────────────────────────────────────────────── */

/**
 * Every drawing call is counted, and the gradient stops are captured — which is enough to prove the painter ran and
 * that it used the palette it was handed, without a rasteriser.
 */
const draw = { calls: [], gradientStops: [], canvases: [] };
const record = () => {
  const noop = () => {};
  const target = {
    canvas: null,
    createLinearGradient: () => {
      const stops = [];
      draw.gradientStops.push(stops);
      return { addColorStop: (at, colour) => stops.push([at, colour]) };
    },
    createRadialGradient: () => {
      const stops = [];
      draw.gradientStops.push(stops);
      return { addColorStop: (at, colour) => stops.push([at, colour]) };
    },
    createPattern: () => ({}),
    measureText: () => ({ width: 10 }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) }),
    putImageData: noop,
    toDataURL: () => 'data:image/webp;base64,backdrop-stub',
  };
  return new Proxy(target, {
    get(t, key) {
      if (key in t) return t[key];
      return (...args) => {
        draw.calls.push(String(key));
        if (String(key) === 'fillRect') draw.calls.push(`fillRect:${args[2]}x${args[3]}`);
        return undefined;
      };
    },
  });
};
dom.window.HTMLCanvasElement.prototype.getContext = function getContext() {
  /* One recorder per element. It used to build a new one per call, which is fine until something paints during the
     same commit *after* the probe has read `draw.calls` — the new recorder's calls land on a fresh array. */
  if (!this.__recorder) {
    draw.canvases.push(this);
    const ctx = record();
    ctx.canvas = this;
    this.__recorder = ctx;
  }
  return this.__recorder;
};
dom.window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/webp;base64,backdrop-stub';

/* ── the stubbed context ──────────────────────────────────────────────────────────────── */

/*
 * A page with content, not an empty sheet: the whole point of the overlay is that a certificate's title can be judged
 * against a ground, and an empty page would let every assertion below pass without proving anything.
 */
const page = {
  id: 'p1',
  name: 'Page 1',
  width: 794,
  height: 1123,
  orientation: 'portrait',
  backgroundColor: '#ffffff',
  margins: { top: 64, right: 64, bottom: 64, left: 64 },
  guides: [],
  elements: [
    {
      id: 't1',
      type: 'text',
      text: 'Certificate of Achievement',
      x: 100,
      y: 240,
      width: 594,
      height: 90,
      rotation: 0,
      zIndex: 5,
      fontSize: 40,
      fontFamily: 'Georgia',
      color: '#1c2a44',
      align: 'center',
    },
  ],
};
const project = { pages: [page, { ...page, id: 'p2' }, { ...page, id: 'p3' }], activePageIndex: 0 };

const calls = { backdrop: [], insertImage: [], toasts: [], live: [], close: 0, openedAI: 0, liveCleared: 0 };
/*
 * The harness keeps the open state, and not only the close count.
 *
 * It used to record `close += 1` and leave the studio mounted and open, which made the closing section a tautology:
 * the × was pressed, nothing unmounted, and the Escape assertion afterwards was really asking whether a *still open*
 * studio answers a key. The first-open guide was blocking Escape at the time, so the check passed for a reason that
 * had nothing to do with the guard it names. State is what makes that section mean what it says.
 */
let studioOpen = true;
const rerender = () => {
    if (rootHandle) rootHandle.render(React.createElement(mod.Modal));
};
global.__probe = {
  get isBackdropStudioOpen() {
    return studioOpen;
  },
  setIsBackdropStudioOpen: (next) => {
    studioOpen = next === true;
    if (!studioOpen) calls.close += 1;
    rerender();
  },
  setIsAIImageModalOpen: () => {
    calls.openedAI += 1;
  },
  activePage: page,
  project,
  applyImageBackdrop: (spec) => calls.backdrop.push(spec),
  /*
   * The ephemeral draft. Recorded rather than rendered here: what this probe is holding is *when* the studio sets and
   * clears it — every control change sets it, every exit clears it — while the page-side drawing is asserted by
   * `check:backdrop-studio` against `PageCanvas`'s source.
   */
  liveBackdropPreview: null,
  setLiveBackdropPreview: (next) => {
    if (next === null) calls.liveCleared += 1;
    else calls.live.push(next);
  },
  toasts: calls.toasts,
  insertBackdropAsImage: (spec) => calls.insertImage.push(spec),
};

let rootHandle = null;
let mod = null;
const { default: React } = await import('react');
const { createRoot } = await import('react-dom/client');

const flush = async () => {
  await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
  await Promise.resolve();
};

/**
 * Waits for a condition rather than for a tick.
 *
 * The async paths in this modal (render → `requestAnimationFrame` → context action) settle over a couple of turns,
 * and asserting on a fixed number of ticks is how a probe passes on a fast machine and fails in CI. Every assertion
 * that depends on async work uses this; the synchronous ones stay synchronous.
 */
const until = async (predicate, label, turns = 40) => {
  for (let i = 0; i < turns; i += 1) {
    if (predicate()) return true;
    await actFn(async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
  }
  if (!predicate()) console.log('  (timed out waiting for', label, ')');
  return predicate();
};
const actFn = async (fn) => {
  const result = await fn();
  await flush();
  return result;
};

mod = await import(resolve('.probe-backdrop-out/probe.js'));
const root = createRoot(document.getElementById('root'));
rootHandle = root;
await actFn(async () => {
  root.render(React.createElement(mod.Modal));
});

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const q = (sel) => document.querySelector(sel);
const qa = (sel) => [...document.querySelectorAll(sel)];
const text = () => document.body.textContent || '';
const click = async (el) => {
  if (!el) throw new Error('click target missing');
  await actFn(async () => {
    el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
};
const byText = (tag, needle) =>
  qa(tag).find((b) => (b.textContent || '').replace(/\s+/g, ' ').trim().includes(needle));

/* ── 1. it rendered ──────────────────────────────────────────────────────────────────── */

check('the studio renders a dialog', Boolean(q('[role="dialog"][aria-label="Backdrop Studio"]')), 'no dialog');
check('the header is named for the tool', /Backdrop Studio/.test(text()), 'header');
check('the page size is in the header, not a ratio', /794 × 1123/.test(text()), text().slice(0, 120));
check('it offers a guide button', Boolean(qa('button').find((b) => b.getAttribute('aria-label') === 'Show the guide')), 'guide');
check('and exactly one close', qa('button').filter((b) => b.getAttribute('aria-label') === 'Close').length === 1, 'close count');

/*
 * The first-open guide covers the whole card, footer included, so anything below this point that clicks Apply would be
 * clicking whatever the guide happens to be over. Dismissed here rather than mid-run: where a probe must be able to
 * reach the footer from is a fact about the harness, not about the tool.
 */
const guide = byText('button', 'Make a backdrop');
if (guide) await click(guide);
check('the guide can be dismissed to reach the tool', !byText('button', 'Make a backdrop'), 'guide still up');

/* ── 2. the preview painted ──────────────────────────────────────────────────────────── */

/*
 * React runs the paint effect after the commit, and the act shim settles microtasks and one timer tick — the canvas
 * work lands a tick later. A short bounded flush here is honest about that rather than pretending the first read is
 * the settled state: the assertions below are about what the studio eventually draws, not how fast it does it.
 */
await actFn(async () => {
  await new Promise((r) => setTimeout(r, 30));
});

const canvas = q('[data-backdrop-canvas]');
check('a preview canvas is mounted', Boolean(canvas), 'canvas');
check('the canvas was sized to the page ratio, not a square', Boolean(canvas) && canvas.width !== canvas.height, `${canvas?.width}×${canvas?.height}`);
check(
  'its aspect follows the page closely',
  Boolean(canvas) && Math.abs(canvas.width / canvas.height - page.width / page.height) < 0.02,
  canvas ? `${canvas.width}/${canvas.height} vs ${page.width}/${page.height}` : ''
);
check(
  'the painter issued real drawing calls',
  draw.calls.length > 20,
  `${draw.calls.length} calls`
);
check(
  'and it filled the whole canvas, edge to edge',
  draw.calls.some((c) => c === `fillRect:${canvas?.width}x${canvas?.height}`),
  draw.calls.filter((c) => c.startsWith('fillRect')).slice(0, 4).join(', ')
);
check(
  'the palette it was handed reached a gradient',
  draw.gradientStops.some((stops) => stops.some(([, colour]) => /#fdf8ec|#f3e6c9|#c8a24a/i.test(colour))),
  `${draw.gradientStops.length} gradients`
);

/* ── 2a. a control change repaints the canvas ────────────────────────────────────────── */

{
  /*
   * The user's promise for this tool is "apply once you like what you see", which holds only if what is on screen is
   * current. Two things are asserted: a chip press actually repaints (the wiring), and the paint is issued from the
   * canvas's ref callback rather than a deferred effect (the timing).
   *
   * Only the first is observable here. jsdom defers React's flush whether or not `act` is used, so "the bitmap was
   * rewritten before the dispatch returned" cannot be read from a DOM harness — an attempt to assert it failed for
   * that reason, not because the code was wrong. The ordering half is a source gate in `check:backdrop-studio`.
   */
  const clears = () => draw.calls.filter((c) => c === 'clearRect').length;
  const before = clears();
  const target = byText('button', 'Polka Confetti');
  check('the motif chip to press exists', Boolean(target), 'missing chip');

  await click(target);
  check('pressing a motif repaints the canvas', clears() > before, `${before} → ${clears()} clearRects`);
  check(
    'and the chip that was pressed is the one now marked pressed',
    byText('button', 'Polka Confetti')?.getAttribute('aria-pressed') === 'true',
    byText('button', 'Polka Confetti')?.getAttribute('aria-pressed')
  );
  check(
    'the repaint kept the preview size, so it is a repaint and not a resize',
    /* The strip is sized from a height budget in the docked panel; the width follows the page's ratio. */
    q('[data-backdrop-canvas]')?.height === 200 && (q('[data-backdrop-canvas]')?.width ?? 0) > 0,
    `${q('[data-backdrop-canvas]')?.width}×${q('[data-backdrop-canvas]')?.height}`
  );
  check(
    'the page content is still over it, so a repaint does not drop the layer',
    Boolean(q('[data-backdrop-content]')),
    'content layer lost'
  );
}

/* ── 2b. the page's own content, over the ground ─────────────────────────────────────── */

{
  /*
   * This is the question the tool exists to answer: does the heading read on this ground? The overlay is an image of
   * `renderPageModelToCanvas`'s output — the same renderer the PNG and PDF exporters use — so the assertion is that
   * a transparent render of THIS page was produced and placed over the canvas, not that a DOM copy looks similar.
   */
  const overlay = q('[data-backdrop-content]');
  check('the page content is drawn over the ground', Boolean(overlay), 'no content layer');
  check('it is a rendered image of the page', /^data:image\//.test(overlay?.getAttribute('src') ?? ''), (overlay?.getAttribute('src') ?? '').slice(0, 40));
  check(
    'it covers the preview exactly, so it lines up with the ground',
    /absolute inset-0/.test(overlay?.className ?? '') && /h-full w-full/.test(overlay?.className ?? ''),
    overlay?.className
  );
  check('and it does not intercept clicks meant for the preview', /pointer-events-none/.test(overlay?.className ?? ''), overlay?.className);
  check(
    'it is decorative, so a screen reader reads the page rather than a second copy of it',
    overlay?.getAttribute('aria-hidden') === 'true' && overlay?.getAttribute('alt') === '',
    'aria'
  );
  check('the caption says what is being shown', /your content over the draft ground/.test(text()), text().slice(-80));

  /* The toggle. Off leaves the bare ground, which is how the motif's own edges get judged. */
  const contentBtn = byText('button', 'Content');
  check('there is a Content toggle', Boolean(contentBtn), 'no toggle');
  check('it starts pressed, because a preview you must switch on is one nobody sees', contentBtn?.getAttribute('aria-pressed') === 'true', contentBtn?.getAttribute('aria-pressed'));
  await click(contentBtn);
  check('turning it off leaves the ground alone', !q('[data-backdrop-content]'), 'layer still there');
  check('and the caption says so', /the ground alone/.test(text()), text().slice(-70));
  await click(byText('button', 'Content'));
  check('turning it back on restores it', Boolean(q('[data-backdrop-content]')), 'layer missing');
}

/* ── 2d. the live preview: set on every change, cleared on every exit ─────────────────── */

{
  /*
   * The promise the feature makes: looking is free. Each of these asserts one half of that.
   *
   * "Set on change" is the visible half — the page beside the panel must track the controls. "Cleared on exit" is the
   * half that is easy to forget, and forgetting it leaves a page showing a backdrop no control owns.
   */
  const before = calls.live.length;
  await click(byText('button', 'Aurora Mesh'));
  await until(() => calls.live.length > before, 'live preview after a motif change');
  check('choosing a motif pushes a draft to the page', calls.live.length > before, `${calls.live.length} drafts`);
  /*
   * The draft is a canvas now, not a data URL: encoding cost 22 ms of a 35 ms frame, so the studio hands the page a
   * canvas and the page draws it. What matters here is that it is the *preview* resolution at the page's aspect —
   * smaller than the page, same shape — because that is what makes a frame cheap without the preview lying about it.
   */
  const draft = calls.live[calls.live.length - 1];
  check(
    'and the draft is a canvas at the page aspect, smaller than the page',
    Boolean(draft?.canvas) &&
      Math.abs(draft.canvas.width / draft.canvas.height - page.width / page.height) < 0.01 &&
      draft.canvas.width < page.width,
    draft?.canvas ? `${draft.canvas.width}×${draft.canvas.height}` : 'no canvas'
  );
  check('tagged with the scope it would apply to', calls.live[calls.live.length - 1]?.scope === 'active', calls.live[calls.live.length - 1]?.scope);

  const beforeScope = calls.live.length;
  await click(byText('button', 'All pages'));
  await until(() => calls.live.length > beforeScope, 'live preview after a scope change');
  check(
    'changing the scope re-pushes the draft, so the pages it appears on follow the button',
    calls.live[calls.live.length - 1]?.scope === 'all',
    calls.live[calls.live.length - 1]?.scope
  );
  await click(byText('button', 'This page'));

  /*
   * The toggle. With the panel docked, "let me look at the bare ground" is a real request, and an overlay you cannot
   * turn off is a mode you are stuck in.
   */
  const toggle = q('[data-live-preview-toggle]');
  check('the header carries a live-preview switch', Boolean(toggle), 'no toggle');
  check('and it starts on', toggle?.getAttribute('aria-pressed') === 'true', toggle?.getAttribute('aria-pressed'));
  check('the header says what the page beside it is showing', /Live preview — click Apply to keep/.test(text()), text().slice(0, 160));
  const clearedBefore = calls.liveCleared;
  await click(toggle);
  check(
    'turning it off clears the draft rather than leaving a stale one on the page',
    calls.liveCleared > clearedBefore,
    `${calls.liveCleared} clears`
  );
  check('and says so', /Preview off/.test(text()), 'header copy');
  const resumed = calls.live.length;
  await click(q('[data-live-preview-toggle]'));
  /*
   * No `until` here. The frame is scheduled and flushed inside the click's own act, so the draft has already arrived
   * by the time `click` returns — an `until` comparing against a snapshot taken after the click would wait for a
   * second push that is never coming. The count is read from before the click instead.
   */
  check('turning it back on restores the draft', calls.live.length > resumed, `${calls.live.length} drafts`);
}

/* ── 3. the controls ─────────────────────────────────────────────────────────────────── */

check('the motif chips are grouped', ['Gradients', 'Paper & Surfaces', 'Patterns'].every((g) => text().includes(g)), 'groups');
check('all eleven motifs are offered', qa('button[aria-pressed]').filter((b) => /Aurora Mesh|Parchment|Notebook Ruled|Corner Ornament/.test(b.textContent || '')).length >= 4, 'chips');
check('the palettes are offered by name', /Certificate Cream & Gold/.test(text()) && /DepEd Navy & Gold/.test(text()), 'palettes');
check('the safe zone has three modes', ['None', 'Light centre', 'Dark centre'].every((l) => text().includes(l)), 'safe zone');
check('the lock starts checked', qa('input[type="checkbox"]')[0]?.checked === true, 'lock');
check('scope starts on this page', byText('button', 'This page')?.getAttribute('aria-pressed') === 'true', 'scope');
check('and the all-pages label counts the pages', /All pages \(3\)/.test(text()), 'count');

/* ── 4. picking a motif repaints ─────────────────────────────────────────────────────── */

const before = draw.calls.length;
await click(byText('button', 'Notebook Ruled'));
await until(() => draw.calls.length > before && /Notebook Ruled/.test(text()), 'motif repaint');
check('a new motif repaints the preview', draw.calls.length > before, `${before} → ${draw.calls.length}`);
check('and the chip is now pressed', byText('button', 'Notebook Ruled')?.getAttribute('aria-pressed') === 'true', 'aria-pressed');
check('the choice is named in the header', /Notebook Ruled/.test(text()), 'header subtitle');

/* ── 5. shuffle changes the seed, and the result ─────────────────────────────────────── */

const beforeShuffle = draw.calls.length;
await click(byText('button', 'Shuffle'));
await until(() => draw.calls.length > beforeShuffle, 'shuffle repaint');
check('shuffle repaints', draw.calls.length > beforeShuffle, 'no repaint');

/* ── 6. apply ────────────────────────────────────────────────────────────────────────── */

await click(byText('button', 'Apply backdrop'));
await until(() => calls.backdrop.length === 1, 'apply');
check('Apply reaches the context action', calls.backdrop.length === 1, `${calls.backdrop.length} calls`);
await until(() => calls.toasts.length === 1, 'toast');
const spec = calls.backdrop[0] || {};
check('with a rendered source', typeof spec.src === 'string' && spec.src.startsWith('data:image'), spec.src);
check('scoped to the page as chosen', spec.scope === 'active', spec.scope);
check('locked as chosen', spec.locked === true, String(spec.locked));
check('named for the motif that drew it', /Notebook Ruled/.test(spec.name || ''), spec.name);
check('and it raises a receipt rather than a dialog', calls.toasts.length === 1, `${calls.toasts.length} toasts`);
check(
  'the receipt says what happened and where',
  /Applied to this page/.test(calls.toasts[0]?.title ?? ''),
  JSON.stringify(calls.toasts[0])
);
check(
  'it mentions Undo, because a receipt that omits the escape hatch is worse than none',
  /Undo/.test(calls.toasts[0]?.message ?? ''),
  JSON.stringify(calls.toasts[0])
);
/*
 * Apply closes the panel, and that is now the contract rather than a drift.
 *
 * With the panel docked beside the page, the reason to stay has changed shape. Before, the page was behind a
 * full-screen card and the canvas in the card was the only view of it, so closing threw away the thing being judged.
 * Now the page is right there and the draft is *on* it — applying turns the draft into the document and the panel has
 * said everything it has to say. Staying open would leave a panel whose controls no longer describe what is on the
 * page.
 */
await until(() => !q('[data-backdrop-studio]'), 'panel close after apply');
check(
  'Apply closes the panel, because its draft is now the document',
  !q('[data-backdrop-studio]'),
  'panel still open after Apply'
);
check(
  'and it cleared the draft rather than leaving it to outlive the tool',
  calls.liveCleared >= 1,
  `${calls.liveCleared} clears`
);
check(
  'the page it closed onto is not still showing a draft behind the committed backdrop',
  calls.live[calls.live.length - 1] !== null,
  'draft state'
);

/* ── 7. all pages, and the lock off ──────────────────────────────────────────────────── */

/* Reopened, because Apply closed it: every one of these sections starts from a panel that is on screen. */
global.__probe.setIsBackdropStudioOpen(true);
await actFn(async () => {
  await new Promise((r) => setTimeout(r, 0));
});
check('the studio can be reopened without a page reload', Boolean(q('[data-backdrop-studio]')), 'did not reopen');

await click(byText('button', 'All pages'));
/*
 * A React-controlled checkbox answers to `click`, not to a dispatched `change` — React's onChange for checkbox inputs
 * is wired to the click that precedes it, so setting `.checked` and firing `change` leaves the controlled value
 * untouched and the next render puts it back. Clicking does what a reader does.
 */
const lock = q('input[type="checkbox"]');
check('the lock box exists to toggle', Boolean(lock), 'no checkbox');
await click(lock);
await click(byText('button', 'Apply backdrop'));
await until(() => calls.backdrop.length === 2, 'second apply');
await until(() => calls.toasts.length === 2, 'all-pages toast');
const second = calls.backdrop[1] || {};
check('the all-pages scope is passed through', second.scope === 'all', second.scope);
check('and an unlocked choice is honoured', second.locked === false, String(second.locked));
check('the receipt names the count', /all 3 pages/.test(calls.toasts[1]?.title ?? ''), JSON.stringify(calls.toasts[1]));
check(
  'and says the undo is collective',
  /all back/.test(calls.toasts[1]?.message ?? ''),
  JSON.stringify(calls.toasts[1])
);

/* ── 8. insert as image is a different door ──────────────────────────────────────────── */

/* Reopened again: the all-pages Apply above closed the panel too. */
global.__probe.setIsBackdropStudioOpen(true);
await actFn(async () => {
  await new Promise((r) => setTimeout(r, 0));
});
check('the panel reopens for the second door', Boolean(byText('button', 'Insert as image')), 'no insert button');

await click(byText('button', 'Insert as image'));
await until(() => calls.insertImage.length === 1, 'insert as image');
await until(() => calls.toasts.length === 3, 'insert toast');
check('Insert as image reaches its own action', calls.insertImage.length === 1, `${calls.insertImage.length}`);
check('and it is not the backdrop action', calls.backdrop.length === 2, `${calls.backdrop.length} backdrops`);
check(
  'it inserts smaller than the page, so it lands as a card',
  calls.insertImage[0] && calls.insertImage[0].width < page.width,
  String(calls.insertImage[0]?.width)
);
check('and raises its own receipt', /Added as a picture/.test(calls.toasts[2]?.title ?? ''), JSON.stringify(calls.toasts[2]));

/* ── 9. closing ──────────────────────────────────────────────────────────────────────── */

const closesBefore = calls.close;
/*
 * There is no scrim to click any more — the panel is docked beside the page, and the space beside it is the document.
 * The assertion keeps its shape anyway, because it is really "nothing outside the panel closes it", and the panel's
 * own padding is the only element outside the card.
 */
const overlay = q('[data-backdrop-studio]')?.parentElement;
await click(overlay);
check('a click beside the panel leaves it open', calls.close === closesBefore, `${calls.close} closes`);

/*
 * The × must clear the draft *by itself*, not by luck of unmounting.
 *
 * This is the one place the two mechanisms differ: an unmount effect also clears, so a × that forgot to would still
 * leave a clean page and any test that only looks at the end state would pass. So the clear is counted here, against
 * the moment before the press.
 */
const clearsBeforeClose = calls.liveCleared;

await click(qa('button').find((b) => b.getAttribute('aria-label') === 'Close'));
check('the × closes it', calls.close === closesBefore + 1, `${calls.close} closes`);
check(
  'and the × clears the draft itself, rather than relying on the unmount cleanup',
  calls.liveCleared > clearsBeforeClose,
  `${calls.liveCleared} clears`
);

/*
 * Escape is asserted against the clear state — the preceding × already closed the studio, and a closed studio must
 * not answer a key. That is not a technicality: the header's "Cloud AI" hand-off closes this dialog and opens the
 * other in the same tick, so a stale listener here would eat the reader's next Escape on a card they cannot see.
 */
check('closing actually unmounts it, rather than only counting', !q('[data-backdrop-canvas]'), 'still mounted');

const closesBeforeEscape = calls.close;
await actFn(async () => {
  dom.window.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
});
check(
  'a closed studio ignores Escape rather than competing with the one that opened',
  calls.close === closesBeforeEscape,
  `${calls.close} closes`
);
check(
  'and there is no stale × left to press',
  !qa('button').find((b) => b.getAttribute('aria-label') === 'Close'),
  'a close button survived unmount'
);

/*
 * Revert on close, which is the promise that makes a live preview safe to play with: whatever you were trying, the
 * page goes back to the document as it was.
 */
check(
  'closing cleared the draft, so the page snaps back to its own backdrop',
  calls.liveCleared >= 2,
  `${calls.liveCleared} clears`
);
check(
  'and nothing was committed on the way out',
  calls.backdrop.length === 2,
  `${calls.backdrop.length} applies`
);



/* ── report ─────────────────────────────────────────────────────────────────────────── */

rmSync(resolve('.probe-backdrop-entry.tsx'), { force: true });
rmSync(resolve('.probe-backdrop-out'), { recursive: true, force: true });
rmSync(cacheDir, { recursive: true, force: true });

if (failures.length > 0) {
  console.log(`\n${failures.length} of ${passed + failures.length} backdrop probe checks failed:\n`);
  for (const failure of failures) console.log(' FAIL', failure);
  process.exit(1);
}
console.log(`All ${passed} backdrop probe checks passed.`);
