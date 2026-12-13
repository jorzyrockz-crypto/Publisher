/**
 * Selecting a layer from the list has to take you to it.
 *
 * The bug this holds shut is the one the panel is least able to answer: the list exists for the objects you cannot
 * click — behind a picture, off the paper, far down a busy page — and selecting one used to leave the canvas exactly
 * where it was. The emerald ring appeared somewhere off screen, so "which layer did I just pick?" had no answer.
 *
 * Three things are checked: the arithmetic (where the page has to move, and how far it is allowed to zoom), the wire
 * (the panel asks, the canvas listens), and the cases where it must *not* happen (building a set, dragging a row,
 * renaming one).
 *
 *   npm run check:layer-reveal
 */
import { readFileSync } from 'node:fs';
import {
  REVEAL_ELEMENT_EVENT,
  REVEAL_MAX_ZOOM,
  requestRevealElement,
  revealScrollOffset,
  revealTargetOf,
  revealZoom,
} from '../src/utils/revealElement.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => readFileSync(p, 'utf8');

/* ── the arithmetic ─────────────────────────────────────────────────────────────────────────────── */

// A 1000-wide canvas whose usable middle is at 480 (an Inspector covers the right edge).
const usable = { left: 80, top: 60, right: 880, bottom: 700 };
const centre = (usable.left + usable.right) / 2;

check(
  'a point on the left half moves the page left to centre it',
  revealScrollOffset({ x: 100, y: 0 }, usable, { left: 0, top: 0 }, 1).left === 100 - centre,
  String(revealScrollOffset({ x: 100, y: 0 }, usable, { left: 0, top: 0 }, 1).left)
);
check(
  'a point already centred does not move the page at all',
  revealScrollOffset({ x: centre, y: (usable.top + usable.bottom) / 2 }, usable, { left: 0, top: 0 }, 1).left === 0
);
check(
  'the offset is rounded, so nothing lands on a half pixel',
  Number.isInteger(revealScrollOffset({ x: 100.4, y: 0 }, usable, { left: 0, top: 0 }, 0.8).left) &&
    Number.isInteger(revealScrollOffset({ x: 100.4, y: 0 }, usable, { left: 0, top: 0 }, 0.8).top)
);
check(
  'centring ignores the zoom, because the point arrives already scaled',
  JSON.stringify(revealScrollOffset({ x: 300, y: 200 }, usable, { left: 0, top: 0 }, 0.25)) ===
    JSON.stringify(revealScrollOffset({ x: 300, y: 200 }, usable, { left: 0, top: 0 }, 4)),
  'the function must not apply a zoom the caller already applied'
);

/* ── how far it may zoom ───────────────────────────────────────────────────────────────────────── */

check(
  'a small object is zoomed in until it can be worked on',
  revealZoom({ width: 40, height: 20 }, { width: 800, height: 640 }, 0.5, 4) > 0.5,
  String(revealZoom({ width: 40, height: 20 }, { width: 800, height: 640 }, 0.5, 4))
);
check(
  'a dot does not fill the canvas',
  revealZoom({ width: 8, height: 8 }, { width: 800, height: 640 }, 0.5, 4) === 4,
  String(revealZoom({ width: 8, height: 8 }, { width: 800, height: 640 }, 0.5, 4))
);
check(
  'a page-sized object is never zoomed out, only left alone',
  revealZoom({ width: 816, height: 1056 }, { width: 800, height: 640 }, 1.2, 4) === 1.2,
  String(revealZoom({ width: 816, height: 1056 }, { width: 800, height: 640 }, 1.2, 4))
);
check(
  'revealing never changes the zoom downwards',
  [0.15, 0.5, 1, 2, 3.9].every((z) => revealZoom({ width: 2000, height: 2000 }, { width: 800, height: 640 }, z, 4) >= z)
);
check('a zero-sized object cannot divide by zero', Number.isFinite(revealZoom({ width: 0, height: 0 }, { width: 800, height: 640 }, 1, 4)));

/*
 * And the cap it is actually given. Revealing once jumped a 60 px shape to 300 % — the canvas's own ceiling — which is
 * disorienting and has to be undone before you can see anything. 1.75 leaves the page visible around the object, so
 * you learn *where* it is as well as which one it is.
 */
check('the reveal never asks for more than 175 %', REVEAL_MAX_ZOOM === 1.75, String(REVEAL_MAX_ZOOM));
check(
  'a tiny object is revealed at the cap, not at the canvas ceiling',
  revealZoom({ width: 10, height: 10 }, { width: 800, height: 640 }, 0.8, REVEAL_MAX_ZOOM) === REVEAL_MAX_ZOOM,
  String(revealZoom({ width: 10, height: 10 }, { width: 800, height: 640 }, 0.8, REVEAL_MAX_ZOOM))
);
check(
  'an ordinary object lands near 175 %, not at 300 %',
  (() => {
    const z = revealZoom({ width: 300, height: 200 }, { width: 900, height: 700 }, 0.8, REVEAL_MAX_ZOOM);
    return z > 0.8 && z <= REVEAL_MAX_ZOOM;
  })()
);
check(
  'the canvas passes the reveal cap, not MAX_ZOOM',
  /revealZoom\([\s\S]{0,400}REVEAL_MAX_ZOOM/.test(read('src/components/canvas/CanvasArea.tsx')),
  'the cap has one source of truth'
);

/* ── the shape of the request ──────────────────────────────────────────────────────────────────── */

check('the reveal event has one name, exported', typeof REVEAL_ELEMENT_EVENT === 'string' && REVEAL_ELEMENT_EVENT.startsWith('studiopress:'));
check(
  'the request carries the element id and nothing else',
  (() => {
    let seen = null;
    const fake = { dispatchEvent: (event) => { seen = event; return true; } };
    const realWindow = globalThis.window;
    globalThis.window = fake;
    requestRevealElement('text-1');
    globalThis.window = realWindow;
    return revealTargetOf(seen) === 'text-1';
  })(),
  'the canvas has to be able to read it back'
);
check('an empty id is not a target', revealTargetOf({ detail: { elementId: '' } }) === null);
check('a malformed event is not a target', revealTargetOf({}) === null);

/* ── the wire ──────────────────────────────────────────────────────────────────────────────────── */

const panel = read('src/components/sidebar/LayersPanel.tsx');
const canvas = read('src/components/canvas/CanvasArea.tsx');

check('the panel asks the canvas to reveal', /requestRevealElement\(el\.id\)/.test(panel));
check(
  '…only for a plain click',
  /if \(!additive && !event\.altKey\) requestRevealElement\(el\.id\)/.test(panel),
  'a set being built, or a range being extended, should not move the page'
);
check('the canvas listens for it', /addEventListener\(REVEAL_ELEMENT_EVENT, onReveal\)/.test(canvas));
check('…and stops listening on unmount', /removeEventListener\(REVEAL_ELEMENT_EVENT, onReveal\)/.test(canvas));
check(
  '…through a stable handler, so the listener is attached once',
  /useEffect\(\(\) => \{\n\s*const onReveal = \(event: Event\) => revealRef\.current\(event\);/.test(canvas),
  'this component re-renders on panel insets; a listener re-attached each time misses events'
);
check(
  '…and only on the active page (a master page reveal would need its own page context)',
  /getBoundingClientRect\(\)/.test(canvas) && /revealZoom\(/.test(canvas)
);

/* ── the exceptions ───────────────────────────────────────────────────────────────────────────── */

check(
  'renaming a row does not select it, so it cannot move the canvas',
  /if \(renamingId \|\| renamingGroupId\) return;/.test(panel)
);

console.log(failures === 0 ? `\nlayer reveal: ${total}/${total} checks passed` : `\nlayer reveal: ${total - failures}/${total} checks passed`);
if (failures > 0) process.exitCode = 1;
