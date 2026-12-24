/**
 * The Home release banner, exercised.
 *
 * `check:home` can hold the banner's *source* to its shape, but the things worth knowing about a banner are
 * things only a mounted component can answer: does the picture actually load, does "See what's new" open the
 * same notes the status bar opens, does reading it clear the unseen dot everywhere, and does hiding it clear
 * the space rather than leaving a violet smear with nothing in it.
 *
 * So this harness builds the real component with Vite — the way the app builds it — mounts it in jsdom, and
 * clicks it. The release copy itself is stubbed: this is a check about the banner's behaviour, and holding it
 * to the exact sentences would mean editing two files every time a release is rewritten. `check:whatsnew` is
 * what holds the copy.
 *
 *   npm run check:home-live
 */
import { createRequire } from 'node:module';
import { mkdirSync as ensureDir, rmSync } from 'node:fs';
import { join } from 'node:path';
// The dismissed-banner key carries the release label, so the check reads it from the release
// rather than pinning a month that the next bump would silently break.
import { CURRENT_RELEASE_LABEL } from '../src/constants/currentRelease.ts';

const require = createRequire(import.meta.url);
const failures = [];
let passed = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

/* ── a browser, approximately ───────────────────────────────────────────────────────── */

const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/Publisher/' });
const { window: win } = dom;

globalThis.window = win;
globalThis.document = win.document;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = win.HTMLElement;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no sessionStorage on `globalThis` under some configurations; the banner reads it from `window`.
globalThis.sessionStorage = win.sessionStorage;
globalThis.localStorage = win.localStorage;

/* ── build the component the way the app builds it ─────────────────────────────────── */

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { build } = await import('vite');

const outDir = join(process.cwd(), 'node_modules', '.cache', 'home-live');
ensureDir(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });

await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      // The release copy lives in the app's real module; stub it so this check is about the banner, not about
      // which sentences this month's release happens to contain.
      name: 'stub-release',
      enforce: 'pre',
      resolveId: (id) => (id.includes('utils/whatsNew') ? '\0wn' : undefined),
      load: (id) =>
        id !== '\0wn'
          ? undefined
          : `export const WHATS_NEW_KEY = 'studiopress.seenRelease';
             export const readSeenRelease = () => { try { return localStorage.getItem(WHATS_NEW_KEY); } catch { return null; } };
             export const markReleaseSeen = (id = 'test-release') => { try { localStorage.setItem(WHATS_NEW_KEY, id); } catch {} };
             export const hasUnseenRelease = (id = 'test-release') => readSeenRelease() !== id;`,
    },
    {
      // The notes are a whole card of slides; replacing it keeps the bundle small and lets the checks assert
      // *that the banner opens the notes*, without mounting the real carousel a second time.
      name: 'stub-panel',
      enforce: 'pre',
      resolveId: (id) => (id.includes('statusbar/WhatsNewPanel') ? '\0panel' : undefined),
      load: (id) =>
        id !== '\0panel'
          ? undefined
          : `import React from 'react';
             export const WhatsNewPanel = ({ onClose, drop, anchorRef }) => {
               globalThis.__panelDrop = drop;
               globalThis.__panelAnchor = Boolean(anchorRef && anchorRef.current);
               return React.createElement('div', { 'data-testid': 'notes' },
                 React.createElement('span', null, 'notes open'),
                 React.createElement('button', { type: 'button', onClick: onClose }, 'Got it'));
             };`,
    },
  ],
  build: {
    lib: { entry: 'src/components/home/HomeWhatsNewBanner.tsx', formats: ['es'], fileName: 'banner' },
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime'] },
  },
});

const { HomeWhatsNewBanner } = await import(`file://${join(outDir, 'banner.js')}`);

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);

const settle = async (ms = 60) => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};

const mount = async () => {
  await act(async () => {
    root.render(React.createElement(HomeWhatsNewBanner));
  });
  await settle(120);
};

const screen = () => host.textContent.replace(/\s+/g, ' ');
const byText = (label) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, ' ').trim().includes(label));
const press = async (button) => {
  if (!button) {
    check('a control to press exists', false, 'the button was not rendered');
    return;
  }
  await act(async () => {
    button.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true }));
    button.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  });
  await settle(200);
};

/* ── it is a banner, and its picture is the release's own art ──────────────────────── */

await mount();

const img = host.querySelector('img');
check('the banner renders a picture', Boolean(img));
/*
 * The hero reuses the current release's *first* group banner rather than carrying an illustration of its own. Read
 * from the release module instead of pinned to a filename: the file the hero names has to change every release, and
 * hard-coding it here meant the next release needed this line edited by hand — which is exactly the kind of edit that
 * gets forgotten, leaving Home advertising the previous release over its old artwork.
 */
const currentBanners = (() => {
  const source = require('node:fs').readFileSync('src/constants/whatsNewRelease.ts', 'utf8');
  // The release's groups sit directly above CURRENT_RELEASE. Two shapes have existed there: the current one holds
  // the group objects themselves (`const GROUPS_<release>: WhatsNewGroup[] = [{ image: ... }]`), the older one
  // listed group names (`const GROUPS_<release> = [GROUPS_A, GROUPS_B]`) defined above with their own image. Read
  // whichever is present — a parser pinned to the old shape found no banners the moment the file grew its type
  // annotation, and the check went red for a reason that had nothing to do with the art.
  const listAt = source.indexOf('export const CURRENT_RELEASE');
  const declAt = source.lastIndexOf('const GROUPS_', listAt);
  if (declAt < 0) return [];
  const decl = source.slice(declAt, listAt);
  const inline = [...decl.matchAll(/image: '\.\/whats-new\/([^']+)'/g)].map((m) => m[1]);
  if (inline.length) return inline;
  const list = /const (GROUPS_[A-Z0-9_]+)(?::[^=]+)? = \[([^\]]*)\]/.exec(decl);
  if (!list) return [];
  return list[2]
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => new RegExp(`const ${name}: WhatsNewGroup = \\{[\\s\\S]*?image: '\\.\/whats-new\/([^']+)'`).exec(source))
    .map((match) => match?.[1])
    .filter(Boolean);
})();
check(
  'the picture is the release banner already in the repo',
  currentBanners.length > 0 && img?.getAttribute('src') === `./whats-new/${currentBanners[0]}`,
  `${String(img?.getAttribute('src'))} vs ./whats-new/${currentBanners[0] ?? '(none found)'}`
);
/*
 * Certificates used to have no banner, so this asserted a fixed count of four. It has one now — the app's own
 * certificate ground, cropped and titled — so the count is no longer the fact worth holding.
 *
 * The fact worth holding is that the art is *reused*: no group got a second render of a picture that already
 * exists. One asset per current group, nothing spare; earlier releases may still share those existing files.
 */
check('the art ships no second render', (() => {
  const { readdirSync, readFileSync } = require('node:fs');
  const files = readdirSync('public/whats-new');
  // Counted from the source rather than by importing it: this script runs without the TypeScript loader, and
  // the release module's own imports are extensionless.
  const source = readFileSync('src/constants/whatsNewRelease.ts', 'utf8');
  // The boundary is the most recent *frozen* release before `CURRENT_RELEASE`, found rather than hard-coded:
  // pinning a release id here meant the next patch silently measured the previous release's banners too.
  const currentEnd = source.indexOf('export const CURRENT_RELEASE');
  const currentStart = source.lastIndexOf('const RELEASE_', currentEnd);
  const current = source.slice(currentStart, currentEnd);
  const banners = [...current.matchAll(/image: '\.\/whats-new\/([^']+)'/g)].map((m) => m[1]);
  return (
    currentStart >= 0 &&
    banners.length > 0 &&
    files.filter((f) => f.startsWith('features-')).length === 1 &&
    new Set(banners).size === banners.length &&
    banners.every((banner) => files.includes(banner))
  );
})(), 'one picture per group, and the shared look-clay asset');
check(
  'the art is decorative rather than described twice',
  img?.getAttribute('alt') === '' && img?.getAttribute('aria-hidden') === 'true',
  'the headline already says what the banner is'
);
check('it decodes off the main thread', img?.getAttribute('decoding') === 'async');
check('and it is lazy', img?.getAttribute('loading') === 'lazy');
check('the scrim sits over the art', Boolean(host.querySelector('.home-release-scrim')));
check('the banner is named for the release', /What's new in/i.test(host.querySelector('section')?.getAttribute('aria-label') ?? ''));
check('the section is a labelled landmark', host.querySelector('section')?.tagName === 'SECTION');
check('the hero line is a heading under the h1', Boolean(host.querySelector('h2')));

/* ── the notes open from here, and are the same notes ──────────────────────────────── */

const trigger = byText("See what's new");
check('there is one way into the notes', Boolean(trigger));
check('it reports its collapsed state', trigger?.getAttribute('aria-expanded') === 'false');

await press(trigger);

check('pressing it opens the notes', Boolean(host.querySelector('[data-testid="notes"]')), screen());
check('the trigger now reports expanded', byText("See what's new")?.getAttribute('aria-expanded') === 'true');
check('the card is told to hang downward', globalThis.__panelDrop === 'down', String(globalThis.__panelDrop));
check(
  'and is given the row to hang from',
  globalThis.__panelAnchor === true,
  'a portalled card cannot infer its anchor from the tree'
);
check(
  'opening the notes marks the release read',
  win.localStorage.getItem('studiopress.seenRelease') === 'test-release',
  String(win.localStorage.getItem('studiopress.seenRelease'))
);
check(
  'and it is the key the status bar reads, not a second flag',
  win.localStorage.length === 1 && win.localStorage.getItem('studiopress.seenRelease') === 'test-release',
  'one key, so the dot cannot outlive the reading'
);

await press(byText('Got it'));
check('the notes close from their own button', !host.querySelector('[data-testid="notes"]'));

/* ── hiding it clears the space, for the session only ──────────────────────────────── */

await press(host.querySelector('button[aria-label^="Hide the release banner"]'));
check('the banner can be hidden', host.querySelector('section') === null, screen().slice(0, 40));
check(
  'the squash is remembered for the session',
  win.sessionStorage.getItem('studiopress.homeReleaseDismissed') === CURRENT_RELEASE_LABEL,
  `${String(win.sessionStorage.getItem('studiopress.homeReleaseDismissed'))} vs ${CURRENT_RELEASE_LABEL}`
);
check(
  'but not for good — localStorage never learns about it',
  win.localStorage.getItem('studiopress.homeReleaseDismissed') === null,
  'a dismissal is not a preference'
);

/* A remount in the same session is still hidden; clearing the key brings it back. */
await act(async () => {
  root.unmount();
});
const host2 = win.document.createElement('div');
win.document.body.appendChild(host2);
const root2 = createRoot(host2);
await act(async () => {
  root2.render(React.createElement(HomeWhatsNewBanner));
});
await settle(80);
check('a remount in the same session stays hidden', host2.querySelector('section') === null);

win.sessionStorage.clear();
await act(async () => {
  root2.unmount();
});
const host3 = win.document.createElement('div');
win.document.body.appendChild(host3);
const root3 = createRoot(host3);
await act(async () => {
  root3.render(React.createElement(HomeWhatsNewBanner));
});
await settle(80);
check('a new session shows it again', Boolean(host3.querySelector('section')));

await act(async () => {
  root3.unmount();
  root.unmount();
});
rmSync(outDir, { recursive: true, force: true });

/* ── report ────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n${failures.length} home banner check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`Home release banner (live): ${passed} checks passed — the release gets the hero.`);
