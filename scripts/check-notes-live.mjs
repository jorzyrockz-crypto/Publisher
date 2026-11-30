/**
 * The release notes card, exercised where it actually goes wrong: the tree it is dropped into.
 *
 * The clip bug and the paint-order bug were both layout bugs, and both were invisible to a source check — the
 * card's markup was correct each time. What was wrong was *where it was*: first clipped by a rounded ancestor
 * with `overflow: hidden`, then painted behind template cards that came later in the DOM inside a lower
 * stacking context.
 *
 * jsdom does no layout, so "is it on top" cannot be measured here. What it *can* prove is the thing that
 * causes the answer: the card must not be inside the anchor's subtree at all. So this harness mounts a fake
 * hero — a `relative z-0` wrapper, a banner with `overflow: hidden`, a later sibling card, all matching the
 * real nesting — hangs the panel off a button inside it, and asserts the card left the tree.
 *
 *   npm run check:notes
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
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/' });
const { window: win } = dom;
globalThis.window = win;
globalThis.document = win.document;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = win.HTMLElement;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.localStorage = win.localStorage;
// jsdom does not implement rAF. The panel uses it for a second placement pass once its height is known, so the
// harness has to provide one that actually fires — a stub that never calls back would skip the very placement
// these checks exist to observe.
if (typeof win.requestAnimationFrame !== 'function') {
  win.requestAnimationFrame = (callback) => win.setTimeout(() => callback(Date.now()), 0);
  win.cancelAnimationFrame = (id) => win.clearTimeout(id);
}
globalThis.requestAnimationFrame = win.requestAnimationFrame;
globalThis.cancelAnimationFrame = win.cancelAnimationFrame;

/* ── build the real component ──────────────────────────────────────────────────────── */

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { build } = await import('vite');

const outDir = join(process.cwd(), 'node_modules', '.cache', 'notes-live');
ensureDir(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });
await build({
  configFile: false,
  logLevel: 'error',
  build: {
    lib: { entry: 'src/components/statusbar/WhatsNewPanel.tsx', formats: ['es'], fileName: 'panel' },
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime'] },
  },
});

const { WhatsNewPanel } = await import(`file://${join(outDir, 'panel.js')}`);

const { createServer } = await import('vite');
const reader = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { CURRENT_RELEASE } = await reader.ssrLoadModule('/src/constants/whatsNewRelease.ts');
await reader.close();

const settle = async (ms = 80) => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};

/* ── the hostile tree: everything the real hero has ───────────────────────────────── */

/**
 * Mounted as plain DOM rather than React, because the point is the *ancestors*: a `relative z-0` scrolling
 * column, an `overflow: hidden` rounded banner, and a sibling card after it that used to paint over the notes.
 */
const mountHost = () => {
  const shell = win.document.createElement('div');
  shell.className = 'relative flex min-w-0 flex-1 flex-col';
  shell.innerHTML = `
    <main class="home-scroll relative z-0 overflow-y-auto">
      <section class="home-release relative isolate rounded-[14px] border">
        <img alt="" />
        <div class="home-release-scrim"></div>
        <div class="flex items-center justify-between p-4">
          <h2>release</h2>
          <div id="anchor" class="relative flex items-center gap-1.5">
            <button id="trigger" type="button">See what's new</button>
          </div>
        </div>
      </section>
      <div id="later-card" class="relative">a template card that must not cover the notes</div>
    </main>
  `;
  win.document.body.appendChild(shell);
  return shell;
};

const mountPanel = async (host, anchorId, drop) => {
  const anchorRef = { current: host.querySelector(`#${anchorId}`) };
  const root = createRoot(win.document.createElement('div'));
  await act(async () => {
    root.render(
      React.createElement(WhatsNewPanel, {
        onClose: () => {},
        drop,
        anchorRef,
      })
    );
  });
  await settle(120);
  return root;
};

const shell = mountHost();
const root = await mountPanel(shell, 'anchor', 'down');

const card = win.document.querySelector('[role="dialog"]');
check('the notes render', Boolean(card));
check('they are a labelled dialog', card?.getAttribute('role') === 'dialog');

/* ── the two bugs, held shut ──────────────────────────────────────────────────────── */

check(
  'the card is not inside the banner',
  !shell.querySelector('[role="dialog"]'),
  'nested inside the overflow-hidden banner is how it got clipped'
);
check(
  'the card is a direct child of body',
  card?.parentElement === win.document.body,
  card?.parentElement?.className || card?.parentElement?.tagName
);
check(
  'so no ancestor can clip it',
  (() => {
    for (let node = card?.parentElement; node && node !== win.document.body; node = node.parentElement) {
      const style = win.getComputedStyle(node);
      if (style.overflow === 'hidden') return false;
    }
    return true;
  })(),
  'an overflow-hidden ancestor would crop it again'
);
check(
  'it is positioned out of flow, not laid out in the column',
  card?.className.includes('fixed') && !card?.className.includes('absolute'),
  card?.className.split(' ').filter((c) => /^(fixed|absolute|relative)$/.test(c)).join(' ')
);
check('it sits above the app chrome', /z-\[60\]|z-50|z-\[/.test(card?.className ?? ''), card?.className);
check(
  'the later sibling can no longer paint over it',
  (() => {
    const later = shell.querySelector('#later-card');
    // Different containing block: the later card is inside the scrolling column, the notes are in the body's
    // fixed layer. There is no ancestor of the notes that the later card shares.
    return !later.contains(card) && !card.contains(later);
  })()
);

/* ── it is still anchored, and still hidden until placed ─────────────────────────── */

check(
  'it waits for a position rather than flashing at 0,0',
  Boolean(card?.style.top) || card?.style.visibility === 'hidden',
  `top=${card?.style.top || 'unset'} visibility=${card?.style.visibility || 'visible'}`
);

await act(async () => {
  win.dispatchEvent(new win.Event('resize'));
});
await settle(60);
check('a resize does not detach it', win.document.querySelector('[role="dialog"]') === card);

/* ── the other anchor: upward from the status bar ────────────────────────────────── */

await act(async () => {
  root.unmount();
});
await settle(60);
check('unmounting removes it from the body', !win.document.querySelector('[role="dialog"]'));

const chipShell = win.document.createElement('div');
chipShell.innerHTML = `<div id="chip" class="relative"><button id="chip-trigger">What's new</button></div>`;
win.document.body.appendChild(chipShell);
const chipRoot = await mountPanel(chipShell, 'chip', 'up');
const chipCard = win.document.querySelector('[role="dialog"]');
check('the status-bar card also leaves its subtree', Boolean(chipCard) && chipCard.parentElement === win.document.body);
check(
  'and it is placed from the anchor rather than left at zero',
  chipCard?.style.top !== '' && chipCard?.style.top !== '0px',
  `top=${chipCard?.style.top || 'unset'} — jsdom reports zero rects, so this holds that placement ran`
);

/* ── the copy is untouched by any of this ────────────────────────────────────────── */

{
  const text = chipCard?.textContent ?? '';
  check('the first group is shown', text.includes(CURRENT_RELEASE.groups[0].title), CURRENT_RELEASE.groups[0].title);
  check('the release label is shown', text.includes(CURRENT_RELEASE.label));
  check(
    'the slide counter is shown',
    text.includes(`1 / ${CURRENT_RELEASE.groups.length}`),
    `${CURRENT_RELEASE.groups.length} groups`
  );
}

await act(async () => {
  chipRoot.unmount();
});
rmSync(outDir, { recursive: true, force: true });

/* ── report ────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n${failures.length} release-notes check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`Release notes (live): ${passed} checks passed — the card leaves the tree that clipped it.`);
