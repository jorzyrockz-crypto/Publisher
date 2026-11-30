/**
 * Ctrl/⌘ + wheel must zoom the workspace and nothing else.
 *
 * The bug this holds shut is not arithmetic, it is event plumbing: React 19 attaches `wheel`,
 * `touchstart` and `touchmove` at the root **passively** (react-dom special-cases exactly those three
 * names to `{ passive: true }`), so `e.preventDefault()` inside an `onWheel` prop is a no-op. The
 * browser then does what it was always going to do with Ctrl + wheel — page zoom — and the whole shell
 * scales: ribbon, rails, drawers, status bar, artwork.
 *
 * So there are two things worth checking without a browser, and this does both:
 *
 *   1. **The plumbing.** A wheel event dispatched at the canvas is cancelled when the app's listener is
 *      on the node, and is *not* cancelled when the only listener is a React prop. That is the bug,
 *      reproduced as a failing case, using jsdom's own event model (`defaultPrevented`).
 *   2. **The call site.** The canvas really does install a non-passive listener, and it no longer
 *      pretends a React `onWheel` prop can cancel anything.
 *
 *   npm run check:zoom
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { useNonPassiveTouch, useNonPassiveWheel } from '../src/hooks/useNonPassiveWheel.ts';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

let failures = 0;
let passed = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

const React = require('react');
const { act } = require('react');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/* ── 1. the plumbing ─────────────────────────────────────────────────────────────────────────── */

const dom = new JSDOM('<!doctype html><html><body><div id="viewport"></div></body></html>', {
  url: 'http://localhost/',
});
const { window: win } = dom;
globalThis.window = win;
globalThis.document = win.document;

/** A wheel that is Ctrl-held: the gesture in question. */
const ctrlWheel = () =>
  new win.WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    ctrlKey: true,
    deltaY: -100,
    clientX: 200,
    clientY: 200,
  });

/**
 * What a passive listener can do with the event. jsdom honours `{ passive: true }` the way a browser
 * does: `preventDefault()` is ignored and `defaultPrevented` stays false.
 */
const dispatchAndSee = (node, event) => {
  node.dispatchEvent(event);
  return event.defaultPrevented;
};

// The bug, reproduced: a passive listener cannot cancel the gesture, so the browser page-zooms.
const passiveNode = win.document.createElement('div');
win.document.body.appendChild(passiveNode);
passiveNode.addEventListener('wheel', (e) => e.preventDefault(), { passive: true });
const passiveResult = dispatchAndSee(passiveNode, ctrlWheel());
check(
  'a passive wheel listener cannot cancel — which is the bug, reproduced',
  passiveResult === false,
  'jsdom says a passive preventDefault took effect, so this harness proves nothing'
);

// The fix: the same handler on a non-passive listener.
const activeNode = win.document.createElement('div');
win.document.body.appendChild(activeNode);
activeNode.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
const activeResult = dispatchAndSee(activeNode, ctrlWheel());
check('a non-passive wheel listener cancels the browser zoom', activeResult === true);

// And that the event was cancellable in the first place, so the pair above means what it looks like.
check('the test wheel is cancellable', ctrlWheel().cancelable === true);

/* ── 2. the hook installs it on the node, and unmounts clean ─────────────────────────────────── */

const HookProbe = ({ nodeRef, onWheel }) => {
  useNonPassiveWheel(nodeRef, onWheel);
  return null;
};
const TouchProbe = ({ nodeRef, onMove }) => {
  useNonPassiveTouch(nodeRef, { onMove });
  return null;
};

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const { createRoot } = require('react-dom/client');
const root = createRoot(host);
const target = win.document.createElement('div');
win.document.body.appendChild(target);
const targetRef = { current: target };

let fired = 0;
await act(async () => {
  root.render(React.createElement(HookProbe, { nodeRef: targetRef, onWheel: (e) => { fired += 1; e.preventDefault(); } }));
});
const hookedEvent = ctrlWheel();
const hookedResult = dispatchAndSee(target, hookedEvent);
check('the hook fires the app handler', fired === 1, `fired ${fired}`);
check('and the app handler cancels the browser zoom', hookedResult === true);

await act(async () => { root.unmount(); });
const afterUnmount = ctrlWheel();
dispatchAndSee(target, afterUnmount);
check('unmounting removes the listener', afterUnmount.defaultPrevented === false);

/* the touch twin, same shape */
const touchTarget = win.document.createElement('div');
win.document.body.appendChild(touchTarget);
const touchRootHost = win.document.createElement('div');
win.document.body.appendChild(touchRootHost);
const touchRoot = createRoot(touchRootHost);
let moves = 0;
await act(async () => {
  touchRoot.render(
    React.createElement(TouchProbe, {
      nodeRef: { current: touchTarget },
      onMove: (e) => { moves += 1; if (e.cancelable) e.preventDefault(); },
    })
  );
});
const touchEvent = new win.TouchEvent('touchmove', { bubbles: true, cancelable: true });
// jsdom's TouchEvent carries no touches; the listener only needs the event itself here.
dispatchAndSee(touchTarget, touchEvent);
check('the touch twin fires and cancels a pinch move', moves === 1 && touchEvent.defaultPrevented === true);
await act(async () => { touchRoot.unmount(); });

/* ── 3. the call site ────────────────────────────────────────────────────────────────────────── */

const strip = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const canvasArea = strip(readFileSync('src/components/canvas/CanvasArea.tsx', 'utf8'));

check(
  'the canvas installs a non-passive wheel listener',
  /useNonPassiveWheel\(\s*containerRef/.test(canvasArea),
  'no useNonPassiveWheel(containerRef, …) in CanvasArea'
);
check(
  'and a non-passive touch listener for the pinch',
  /useNonPassiveTouch\(\s*workspaceRef/.test(canvasArea),
  'no useNonPassiveTouch(workspaceRef, …) in CanvasArea'
);
// Scoped to the handler body, not the file: CanvasArea has three other `preventDefault()` calls (pan,
// marquee, a key), and a file-wide regex is happy with any of them — which is how a gate can sit green
// over the exact line it claims to guard. This one reads the function it is about.
const wheelHandler = (() => {
  const at = canvasArea.indexOf('const handleWheel');
  if (at < 0) return '';
  const rest = canvasArea.slice(at);
  // The handler ends at the first `\n  );` that closes the useCallback.
  const end = rest.indexOf('\n  );');
  return end < 0 ? rest : rest.slice(0, end);
})();
check('the wheel handler exists', wheelHandler.length > 0, 'no handleWheel in CanvasArea');
check(
  'the wheel handler cancels the browser zoom',
  /e\.preventDefault\(\)/.test(wheelHandler),
  'handleWheel no longer calls preventDefault'
);
check(
  'and still gates on ctrl or meta, so an ordinary scroll still scrolls',
  /ctrlKey \|\| e\.metaKey/.test(wheelHandler),
  'handleWheel lost its modifier gate'
);
check(
  'a React onWheel prop no longer claims the gesture',
  // Keeping one would be dead code that reads like protection.
  !/onWheel=\{/.test(canvasArea),
  'CanvasArea still passes an onWheel prop'
);

const touchHook = strip(readFileSync('src/hooks/useCanvasTouchGestures.ts', 'utf8'));
check(
  'the pinch cancels before it scales',
  /if \('cancelable' in e && e\.cancelable\) e\.preventDefault\(\);/.test(touchHook),
  'the pinch move does not cancel the browser pinch-zoom'
);

/* the hook itself is the thing that must stay non-passive */
const hookSource = strip(readFileSync('src/hooks/useNonPassiveWheel.ts', 'utf8'));
check(
  'both listeners are registered passive: false',
  (hookSource.match(/passive: false/g) ?? []).length >= 2,
  'a listener lost its passive: false'
);

if (failures > 0) {
  console.log(`\n${failures} zoom check(s) failed\n`);
  process.exit(1);
}
console.log(`Zoom: ${passed} checks passed — ctrl+wheel scales the workspace, never the chrome.`);
