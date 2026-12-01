/**
 * The notification layer's two shapes, held apart.
 *
 * `notify.notice()` is a card that waits: it takes the top layer, moves focus to its button, and needs an answer.
 * `notify.toast()` is a receipt: it appears, says one thing, and leaves. The difference is not cosmetic — the studio
 * used the first for "Applied to this page", which meant a `z-[300]` card rendered *over* the page it was confirming,
 * with an OK button to dismiss a message nobody asked a question about.
 *
 * So this probe drives the real provider and asserts the things that make a toast a toast:
 *
 *   · it renders, is announced politely, and takes no focus;
 *   · it does not block the page underneath it (`pointer-events-none` on the layer);
 *   · it leaves on its own;
 *   · a second toast replaces the first rather than stacking two cards;
 *   · and a *notice* still behaves like a notice — card, focus, waiting for OK — so the two have not merged.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/ts-resolve.mjs scripts/probe-notify.mjs
 */
import { build } from 'vite';
import { JSDOM } from 'jsdom';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const cacheDir = mkdtempSync(join(tmpdir(), 'notify-probe-'));

writeFileSync(
  resolve('.probe-notify-entry.tsx'),
  "import React from 'react';\n" +
    "import { NotifyProvider, notify } from './src/components/common/NotifyProvider';\n" +
    "import { ColorInput } from './src/components/common/ColorInput';\n" +
    'export const Harness: React.FC = () => (\n' +
    '  <NotifyProvider>\n' +
    '    <button type="button" id="behind">behind</button>\n' +
    '  </NotifyProvider>\n' +
    ');\n' +
    'export { notify };\n'
);
const entry = resolve('.probe-notify-entry.tsx');

await build({
  logLevel: 'error',
  cacheDir,
  build: {
    write: true,
    minify: false,
    outDir: '.probe-notify-out',
    emptyOutDir: true,
    lib: { entry, formats: ['es'], fileName: 'probe' },
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'] },
  },
  plugins: [
    {
      name: 'probe-context-stub',
      enforce: 'pre',
      resolveId(id) {
        if (id.includes('PublisherContext')) return '\0probe-context';
        return null;
      },
      load(id) {
        if (id === '\0probe-context') return 'export const usePublisher = () => globalThis.__probe;';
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
global.KeyboardEvent = dom.window.KeyboardEvent;
global.getComputedStyle = dom.window.getComputedStyle;
global.IS_REACT_ACT_ENVIRONMENT = true;

const { default: React } = await import('react');
const { createRoot } = await import('react-dom/client');

const flush = async () => {
  await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
  await Promise.resolve();
};
const actFn = async (fn) => {
  const result = await fn();
  await flush();
  return result;
};
const until = async (predicate, label, turns = 40) => {
  for (let i = 0; i < turns; i += 1) {
    if (predicate()) return true;
    await actFn(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
  if (!predicate()) console.log('  (timed out waiting for', label, ')');
  return predicate();
};

const mod = await import(resolve('.probe-notify-out/probe.js'));
const root = createRoot(document.getElementById('root'));
await actFn(async () => {
  root.render(React.createElement(mod.Harness));
});

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const q = (sel) => document.querySelector(sel);
const qa = (sel) => [...document.querySelectorAll(sel)];
const { notify } = mod;

/* ── 1. a toast appears, politely ────────────────────────────────────────────────────── */

const behind = q('#behind');
behind.focus();
check('focus starts on the page, not on a dialog', document.activeElement === behind, String(document.activeElement?.id));

/*
 * The provider's subscription is an effect, so it exists only after the first commit has been flushed. It is also
 * what happens in the app: a mount is a commit, and nothing raises a receipt in the same tick as the provider
 * appears. `until` covers it rather than sleeping a fixed number of ticks.
 */
/* An extra settled turn, so the provider's subscribe effect has certainly run before the first receipt. */
await until(() => q('#behind') !== null, 'mount');
await actFn(async () => {
  await new Promise((r) => setTimeout(r, 20));
});

await actFn(async () => {
  notify.toast('Applied to this page', { message: 'One Undo brings it back.' });
});
await until(() => Boolean(q('[data-notify-toast]')), 'toast render');

const toast = q('[data-notify-toast]');
check('the toast renders', Boolean(toast), 'missing');
check('it says what happened', /Applied to this page/.test(toast?.textContent ?? ''), toast?.textContent);
check('and carries its one extra sentence', /One Undo/.test(toast?.textContent ?? ''), toast?.textContent);
check('it is not a dialog', !toast?.closest('[role="alertdialog"]'), 'inside an alertdialog');
check(
  'it is announced politely, so it interrupts nothing',
  q('[aria-live="polite"]') !== null && q('[aria-live="assertive"]') === null,
  'aria-live'
);
check('it takes no focus', document.activeElement === behind, String(document.activeElement?.id));
check('it has no button to dismiss', qa('[data-notify-toast] button').length === 0, 'buttons inside the toast');

/* ── 2. it does not block the page underneath ────────────────────────────────────────── */

const layer = q('[data-notify-toast]')?.parentElement;
check('the layer lets clicks through', /pointer-events-none/.test(layer?.className ?? ''), layer?.className);
check('only the toast itself takes them', /pointer-events-auto/.test(toast?.className ?? ''), toast?.className);
check('and there is no scrim', !document.querySelector('.sp-notify-scrim'), 'a scrim appeared');

/* ── 3. a second toast replaces the first ────────────────────────────────────────────── */

await actFn(async () => {
  notify.toast('Applied to all 3 pages', { message: 'One Undo brings them all back.' });
});
await until(() => /all 3 pages/.test(q('[data-notify-toast]')?.textContent ?? ''), 'replacement');
check('a second receipt replaces the first', qa('[data-notify-toast]').length === 1, `${qa('[data-notify-toast]').length} toasts`);
check('and the newest is the one on screen', /all 3 pages/.test(q('[data-notify-toast]')?.textContent ?? ''), q('[data-notify-toast]')?.textContent);

/* ── 4. it leaves on its own ─────────────────────────────────────────────────────────── */

await actFn(async () => {
  notify.toast('Short receipt', { durationMs: 120 });
});
await until(() => Boolean(q('[data-notify-toast]')), 'short toast');
const leftOnItsOwn = await until(() => !q('[data-notify-toast]'), 'auto-dismiss', 60);
check('a toast leaves without being dismissed', leftOnItsOwn, 'still on screen');

/* ── 5. a notice is still a notice ───────────────────────────────────────────────────── */

const pending = notify.notice({ title: 'Not ready to print yet', message: 'Tick at least one row.' });
await until(() => Boolean(q('[role="alertdialog"]')), 'notice card');
const card = q('[role="alertdialog"]');
check('a notice is a dialog', Boolean(card), 'no alertdialog');
check('it has an OK button', qa('[role="alertdialog"] button').some((b) => /OK/.test(b.textContent ?? '')), 'no OK');
check('and it takes focus, because it is waiting for an answer', document.activeElement !== behind, 'focus untouched');
check(
  'the two shapes are distinguishable in the DOM',
  Boolean(q('[data-notify-toast]')) === false && Boolean(card),
  'a toast and a notice are mixed up'
);

await actFn(async () => {
  qa('[role="alertdialog"] button')
    .find((b) => /OK/.test(b.textContent ?? ''))
    ?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
});
await pending;
check('OK settles it', !q('[role="alertdialog"]'), 'still open');
check('and focus goes back where it came from', document.activeElement === behind, String(document.activeElement?.id));

/* ── report ─────────────────────────────────────────────────────────────────────────── */

rmSync(resolve('.probe-notify-entry.tsx'), { force: true });
rmSync(resolve('.probe-notify-out'), { recursive: true, force: true });
rmSync(cacheDir, { recursive: true, force: true });

if (failures.length > 0) {
  console.log(`\n${failures.length} of ${passed + failures.length} notify probe checks failed:\n`);
  for (const failure of failures) console.log(' FAIL', failure);
  process.exit(1);
}
console.log(`All ${passed} notify probe checks passed.`);
