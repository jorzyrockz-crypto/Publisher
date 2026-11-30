/**
 * The app's own notification card, exercised.
 *
 * This replaced `window.alert` / `window.confirm`, and the reason to replace them is not cosmetic: a review of
 * the deployed site showed a grey system sheet headed `jorzyrockz-crypto.github.io says`, over artwork, asking
 * whether to throw away a pasted list. So the checks below are the things a browser dialog gave us for free and
 * a hand-rolled one has to earn:
 *
 *   · the safe answer takes focus, so Enter never performs the destructive act
 *   · Escape cancels, and cancelling resolves the promise `false` rather than hanging or agreeing
 *   · focus goes back to whatever had it, which is how a dialog closes without stranding the keyboard
 *   · a second request queues behind the first instead of stacking two cards
 *   · with no provider mounted the promise still settles — a missing dialog must not wedge an export
 *
 *   npm run check:notify
 */
import { createRequire } from 'node:module';
import { mkdirSync as ensureDir, rmSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const failures = [];
let passed = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

/* ── a browser, approximately ───────────────────────────────────────────────────────── */

const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><button id="opener">opener</button></body></html>', {
  url: 'https://example.test/',
});
const { window: win } = dom;
globalThis.window = win;
globalThis.document = win.document;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = win.HTMLElement;
globalThis.KeyboardEvent = win.KeyboardEvent;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/* ── build the way the app builds ──────────────────────────────────────────────────── */

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { build } = await import('vite');

const outDir = join(process.cwd(), 'node_modules', '.cache', 'notify-live');
ensureDir(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });
await build({
  configFile: false,
  logLevel: 'error',
  build: {
    lib: { entry: 'src/components/common/NotifyProvider.tsx', formats: ['es'], fileName: 'notify' },
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime'] },
  },
});

const { NotifyProvider, notify } = await import(`file://${join(outDir, 'notify.js')}`);

const settle = async (ms = 80) => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};
const dialog = () => win.document.querySelector('[role="alertdialog"]');
const label = () => win.document.querySelector('[role="alertdialog"]')?.textContent.replace(/\s+/g, ' ').trim() ?? '';
const button = (text) => {
  const cards = win.document.querySelectorAll('[role="alertdialog"] button');
  return [...cards].find((b) => b.textContent.replace(/\s+/g, ' ').trim() === text);
};
const press = async (node) => {
  if (!node) {
    check('a button to press exists', false, 'not rendered');
    return;
  }
  await act(async () => {
    node.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  });
  await settle();
};

/* ── with no provider, nothing hangs ───────────────────────────────────────────────── */

let orphan = null;
await act(async () => {
  void notify.confirm({ title: 'Nobody is listening' }).then((value) => {
    orphan = value;
  });
});
await settle(40);
check('a question with no provider still answers', orphan === true, String(orphan));
check('and it renders nothing', dialog() === null);

/* ── mount the card ───────────────────────────────────────────────────────────────── */

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);
await act(async () => {
  root.render(React.createElement(NotifyProvider, null, React.createElement('span', null, 'app')));
});
await settle(60);
check('the provider renders its children', host.textContent.includes('app'));
check('and nothing else until asked', dialog() === null);

/* ── a destructive question ───────────────────────────────────────────────────────── */

const opener = win.document.getElementById('opener');
opener.focus();

let answered = null;
await act(async () => {
  void notify
    .confirm({
      tone: 'question',
      destructive: true,
      title: 'Close Merge & Print?',
      message: 'The list you pasted and the fields you chose will be cleared.',
      confirmLabel: 'Close and clear',
      cancelLabel: 'Keep editing',
    })
    .then((value) => {
      answered = value;
    });
});
await settle(120);

check('the card is an alertdialog', Boolean(dialog()));
check('it is modal', dialog()?.getAttribute('aria-modal') === 'true');
check('it is labelled by its title', Boolean(win.document.getElementById(dialog().getAttribute('aria-labelledby'))));
check(
  'and described by its message',
  Boolean(win.document.getElementById(dialog().getAttribute('aria-describedby'))),
  'a title alone does not say what will be lost'
);
check('the title reads as a question', label().includes('Close Merge & Print?'));
check('the body says what is at stake', label().includes('will be cleared'));
check('both answers are present', Boolean(button('Keep editing')) && Boolean(button('Close and clear')));
check('there is no generic "OK" to misread', !button('OK'));
check(
  'focus lands on the safe answer, never the destructive one',
  win.document.activeElement === button('Keep editing'),
  win.document.activeElement?.textContent?.trim()
);
check(
  'the destructive act is styled as one, not as the primary',
  !button('Close and clear').className.includes('bg-accent'),
  "a red-leaning action, not the app's ordinary continue"
);

/* Escape cancels. */
await act(async () => {
  win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
});
await settle(120);
check('Escape answers the safe way', answered === false, String(answered));
check('Escape closes the card', dialog() === null);
check(
  'focus goes back to where it came from',
  win.document.activeElement === opener,
  win.document.activeElement?.id ?? win.document.activeElement?.tagName
);

/* The confirm path. */
answered = null;
await act(async () => {
  void notify.confirm({ title: 'Close?', confirmLabel: 'Close and clear', cancelLabel: 'Keep' }).then((v) => {
    answered = v;
  });
});
await settle(120);
await press(button('Close and clear'));
check('the confirm answers true', answered === true, String(answered));
check('and the card closes', dialog() === null);

/* Enter on a non-destructive question accepts; on a destructive one it does not. */
answered = null;
await act(async () => {
  void notify.confirm({ title: 'Delete?', destructive: true, confirmLabel: 'Delete' }).then((v) => {
    answered = v;
  });
});
await settle(120);
await act(async () => {
  win.document.body.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
await settle(120);
check('Enter never performs the destructive act', answered === false, String(answered));

/* ── a notice is an acknowledgement, not a choice ─────────────────────────────────── */

let noticed = false;
await act(async () => {
  void notify.notice({ tone: 'error', title: 'Your browser blocked the print window', message: 'Allow pop-ups.' }).then(
    () => {
      noticed = true;
    }
  );
});
await settle(120);
check('a notice renders', Boolean(dialog()));
check('a notice offers one answer', Boolean(button('OK')) && !button('Cancel'));
check('a notice has no close X to hunt for', dialog()?.querySelectorAll('button').length === 1);
await press(button('OK'));
check('acknowledging resolves', noticed === true);
check('and closes', dialog() === null);

/* ── two requests do not stack ────────────────────────────────────────────────────── */

let first = null;
let second = null;
await act(async () => {
  void notify.confirm({ title: 'First', confirmLabel: 'Go' }).then((v) => {
    first = v;
  });
  void notify.confirm({ title: 'Second', confirmLabel: 'Go' }).then((v) => {
    second = v;
  });
});
await settle(120);
check('only one card is on screen at a time', win.document.querySelectorAll('[role="alertdialog"]').length === 1);
check('and it is the first one asked', label().includes('First'), label());
await press(button('Go'));
await settle(120);
check('the first answer settles', first === true);
check('the queued question takes its place', label().includes('Second'), label());
await press(button('Go'));
await settle(120);
check('and the second settles too', second === true);
check('the queue is empty', dialog() === null);

await act(async () => {
  root.unmount();
});
host.remove();
rmSync(outDir, { recursive: true, force: true });

/* ── report ────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n${failures.length} notification check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`Notification (live): ${passed} checks passed — the browser never asks its own questions.`);
