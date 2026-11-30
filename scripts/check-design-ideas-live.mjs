/**
 * The Design Ideas panel, exercised.
 *
 * `check:design-ideas` holds the engine to account — purpose, verdict, gates — on plain page
 * objects. This check mounts the real panel the way the app builds it and asks what only a
 * mounted component can answer: does the verdict banner actually lead, does a page told to leave
 * it show alternatives *labelled* as alternatives, does "show alternatives anyway" change the
 * shelf, does applying a card hand the engine's page to the editor, does dismissing record a
 * signal, and does an empty shelf say why instead of showing nothing.
 *
 * The context, the canvas renderer and the vision critic are stubbed: this is a check about the
 * panel's decisions, not about drawing. Everything that decides — designIntent, layoutScore,
 * designCandidates, designRecommendations, designFeedback — is the real module.
 *
 *   npm run check:design-ideas-live
 */
import { createRequire } from 'node:module';
import { mkdirSync as ensureDir } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const failures = [];
let passed = 0;
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failures.push(detail ? `${name} — ${detail}` : name);
  }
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
globalThis.sessionStorage = win.sessionStorage;
globalThis.localStorage = win.localStorage;

/* ── pages the panel will be shown ─────────────────────────────────────────────────────── */

const text = (id, t, x, y, w, h, fs, extra = {}) => ({
  id, type: 'text', name: id, x, y, width: w, height: h, rotation: 0, zIndex: 5,
  text: t, fontFamily: 'Plus Jakarta Sans', fontSize: fs, fontWeight: 'bold', fontStyle: 'normal',
  color: '#172033', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 0, lineHeight: 1.2, padding: 0, ...extra,
});
const base = { width: 816, height: 1056, backgroundColor: '#ffffff', margins: { top: 48, right: 48, bottom: 48, left: 48 } };

const PAGES = {
  clean: {
    ...base, id: 'clean', name: 'Fun Run 2026',
    elements: [
      text('k', 'FUN RUN 2026', 48, 48, 720, 24, 14, { letterSpacing: 2 }),
      text('h', 'RUN FOR A CAUSE', 48, 96, 720, 112, 56),
      text('d', 'Join us for a morning of running, community and charity. All proceeds go to the local school library fund.', 48, 240, 480, 120, 18, { fontWeight: '400' }),
      text('dt', 'MARCH 14, 2026 · 6:00 AM', 48, 936, 420, 24, 16),
    ],
  },
  messy: {
    ...base, id: 'messy', name: 'Fun Run 2026',
    elements: [
      text('k', 'FUN RUN 2026', 73, 61, 600, 28, 14),
      text('h', 'RUN FOR A CAUSE', 71, 128, 620, 100, 48),
      text('d', 'Join us for a morning of running, community and charity. All proceeds go to the local school library fund.', 74, 253, 580, 120, 18, { fontWeight: '400' }),
      text('dt', 'MARCH 14, 2026 · 6:00 AM', 69, 871, 420, 30, 15),
      text('loc', 'Rizal Memorial Park', 72, 903, 300, 26, 13),
    ],
  },
  empty: { ...base, id: 'empty', name: 'Untitled', elements: [] },
  certificate: {
    ...base, id: 'cert', name: 'Certificate of Recognition',
    elements: [
      text('title', 'CERTIFICATE OF RECOGNITION', 100, 120, 616, 64, 38, { textAlign: 'center', fontFamily: 'Playfair Display' }),
      text('intro', 'is proudly presented to', 100, 220, 616, 28, 16, { textAlign: 'center', fontStyle: 'italic', fontWeight: '400' }),
      text('name', 'Maria Santos', 100, 270, 616, 60, 36, { textAlign: 'center' }),
      text('cite', 'For outstanding leadership and service to the school community.', 140, 360, 536, 80, 16, { textAlign: 'center', fontWeight: '400' }),
      text('sig1', 'Mrs. Ana Reyes\nPrincipal', 100, 880, 240, 52, 13, { textAlign: 'center' }),
      text('sig2', 'Mr. Jose Cruz\nPTA President', 476, 880, 240, 52, 13, { textAlign: 'center' }),
      { id: 'l1', type: 'line', name: 'Line', x: 100, y: 870, width: 240, height: 2, rotation: 0, zIndex: 2, strokeColor: '#777', strokeWidth: 1 },
      { id: 'l2', type: 'line', name: 'Line', x: 476, y: 870, width: 240, height: 2, rotation: 0, zIndex: 2, strokeColor: '#777', strokeWidth: 1 },
      { id: 'seal', type: 'image', name: 'Seal', x: 370, y: 560, width: 80, height: 80, rotation: 0, zIndex: 3, src: 'data:image/png;base64,AA==', isSticker: true },
    ],
  },
  memo: {
    ...base, id: 'memo', name: 'Office Memorandum',
    elements: [
      text('mt', 'OFFICE MEMORANDUM', 48, 48, 720, 40, 28),
      text('ms', 'SUBJECT: Submission of Reports', 48, 112, 720, 28, 17),
      text('mb', 'All concerned personnel are requested to submit the required reports on or before the stated deadline.', 48, 160, 720, 100, 14, { fontWeight: '400' }),
    ],
  },
};

// What the panel is shown, and what it handed to the editor.
globalThis.__pub = { page: PAGES.clean, applied: [] };

/* ── build the panel the way the app builds it ──────────────────────────────────────── */

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { build } = await import('vite');

const outDir = join(process.cwd(), 'node_modules', '.cache', 'design-ideas-live');
ensureDir(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });

await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stub-context',
      enforce: 'pre',
      resolveId: (id) => (id.includes('context/PublisherContext') ? '\0ctx' : undefined),
      load: (id) =>
        id !== '\0ctx'
          ? undefined
          : `export const usePublisher = () => ({
               project: { pages: [globalThis.__pub.page], activePageIndex: 0 },
               activePage: globalThis.__pub.page,
               applyDesignRecommendation: (page) => { globalThis.__pub.applied.push(page); },
             });`,
    },
    {
      // Drawing is not under test; a placeholder per element is enough to count cards and see ids.
      name: 'stub-renderer',
      enforce: 'pre',
      resolveId: (id) => (id.includes('canvas/ElementRenderer') ? '\0el' : undefined),
      load: (id) =>
        id !== '\0el'
          ? undefined
          : `import React from 'react';
             export const ElementRenderer = ({ element }) => React.createElement('div', { 'data-el': element.type, 'data-id': element.id });`,
    },
    {
      // The vision critic needs a key and a network; the panel must simply keep the local score.
      name: 'stub-critic',
      enforce: 'pre',
      resolveId: (id) => (id.includes('utils/designCritic') ? '\0critic' : undefined),
      load: (id) =>
        id !== '\0critic'
          ? undefined
          : `export const storedCriticKey = () => '';
             export const critiqueDesign = async () => null;`,
    },
  ],
  build: {
    lib: { entry: 'src/components/sidebar/DesignIdeasPanel.tsx', formats: ['es'], fileName: 'panel' },
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime'] },
  },
});

const { DesignIdeasPanel } = await import(`file://${join(outDir, 'panel.js')}`);

const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);

const settle = async (ms = 60) => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};
const show = async (page) => {
  globalThis.__pub.page = page;
  globalThis.__pub.applied = [];
  await act(async () => {
    root.render(React.createElement(DesignIdeasPanel, { key: page.id }));
  });
  await settle(120);
};
const screen = () => host.textContent.replace(/\s+/g, ' ');
const buttons = () => [...host.querySelectorAll('button')];
const button = (label) => buttons().find((b) => b.textContent.replace(/\s+/g, ' ').trim().includes(label));
const press = async (b) => {
  if (!b) return false;
  await act(async () => {
    b.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true }));
    b.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  });
  await settle(120);
  return true;
};
// A card is a div with role="button"; its chips are spans inside it.
const cards = () => [...host.querySelectorAll('[role="button"]')];
const chips = (card) => [...card.querySelectorAll('span')].map((s) => s.textContent.replace(/\s+/g, ' ').trim());
const upliftOf = (card) => {
  const chip = chips(card).find((c) => /vs yours$/.test(c));
  return chip ? Number(chip.replace(/[^\d+-]/g, '')) : null;
};
const banner = () => host.querySelector('[data-verdict]');

/* ── a page that already works is told so, and shown alternatives as alternatives ───── */

await show(PAGES.clean);
check('the verdict banner leads the panel', Boolean(banner()), 'no [data-verdict] element');
check('an aligned page with nothing flagged is told to leave it', banner()?.getAttribute('data-verdict') === 'leave-alone', banner()?.getAttribute('data-verdict'));
check('the banner says why in a sentence', /nothing to fix/i.test(banner()?.textContent || ''), banner()?.textContent);
const cleanCards = cards();
check('at most three alternatives are shown', cleanCards.length > 0 && cleanCards.length <= 3, String(cleanCards.length));
check('every one is labelled an alternative, not an improvement', cleanCards.every((c) => chips(c).some((t) => /^Alternative/.test(t))));
check('"Your page, tightened" is not offered as an alternative to itself', !cleanCards.some((c) => /tightened/i.test(c.textContent)));
check('the empty-shelf prompt is not shown when alternatives exist', !/Show alternatives anyway/i.test(screen()));
const showEverything = button('see every safe suggestion');
check('a page told to leave it offers to show the rest anyway', Boolean(showEverything));
await press(showEverything);
const everythingCards = cards();
check('showing the rest reveals more than the three alternatives', everythingCards.length > cleanCards.length, `${everythingCards.length} vs ${cleanCards.length}`);
check('the revealed cards are not labelled alternatives', everythingCards.every((c) => !chips(c).some((t) => /^Alternative/.test(t))));
check('a way back to only what is worth applying is offered', Boolean(button('back to only what is worth applying')));

/* ── a page that nearly lines up is told to tighten, and the tidy-up is the answer ──── */

await show(PAGES.messy);
check('an almost-aligned page is told to refine', banner()?.getAttribute('data-verdict') === 'refine', banner()?.getAttribute('data-verdict'));
check('the banner names the near-miss', /nearly line up/i.test(banner()?.textContent || ''), banner()?.textContent);
const messyCards = cards();
const tidyCard = messyCards.find((c) => /tightened/i.test(c.textContent));
check('the tidy-up is offered', Boolean(tidyCard));
const tidyUplift = tidyCard ? upliftOf(tidyCard) : null;
check('the tidy-up card shows what it gains over the page', tidyUplift !== null && tidyUplift >= 10, String(tidyUplift));
check('every recipe on a refine page beats the page by at least four', messyCards.every((c) => {
  const up = upliftOf(c);
  return up === null || /tightened/i.test(c.textContent) || up >= 4;
}), messyCards.map((c) => `${(c.querySelector('[data-el]') ? '' : '')}${upliftOf(c)}`).join(','));
check('a card with a word of why is on the tidy-up', /snapped onto the margins/i.test(tidyCard?.textContent || ''), tidyCard?.textContent);

// Applying hands the engine's page to the editor.
const firstCard = messyCards[0];
await act(async () => {
  firstCard.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
});
await settle(80);
check('clicking a card applies exactly that candidate', globalThis.__pub.applied.length === 1, String(globalThis.__pub.applied.length));
check('the applied page keeps every original element', globalThis.__pub.applied[0] && PAGES.messy.elements.every((el) => globalThis.__pub.applied[0].elements.some((x) => x.id === el.id)));
check('the card confirms it was applied', /Applied/i.test(screen()));

// Dismissing records a signal.
const dismiss = [...host.querySelectorAll('button[aria-label^="Dismiss"]')][0];
check('every card can be dismissed', Boolean(dismiss));
await press(dismiss);
check('dismissing records a learned preference', /Reset learned preferences/i.test(screen()));
const feedbackKey = Object.keys(JSON.parse(win.localStorage.getItem('studiopress_design_feedback_v1') || '{}'))[0];
check('the signal is stored against the family, not the panel', Boolean(feedbackKey), String(feedbackKey));

/* ── an empty page is a start, a certificate is formal, a memo keeps its own shape ──── */

await show(PAGES.empty);
check('an empty page is told it is empty', banner()?.getAttribute('data-verdict') === 'redesign' && /empty/i.test(banner()?.textContent || ''), banner()?.textContent);
check('an empty page is offered structures to start from', cards().length > 0, String(cards().length));

await show(PAGES.certificate);
check('a certificate is read as one', /Read as a certificate/i.test(banner()?.textContent || ''), banner()?.textContent);
check('a certificate is offered only its three formal treatments',
  cards().length === 3 && cards().every((c) => /Classic Academic|Modern Formal|Heritage Prestige/.test(c.textContent)),
  cards().map((c) => c.textContent.slice(0, 40)).join(' | '));
const layoutsChip = button('Layouts');
await press(layoutsChip);
check('a filtered-out category says so rather than going blank', /No layout suggestions for this page/i.test(screen()), screen().slice(0, 200));
await press(button('All'));

await show(PAGES.memo);
check('a memo is read as a formal document', /Read as a formal document/i.test(banner()?.textContent || ''), banner()?.textContent);
check('an empty shelf on a memo explains that only its own layout may be offered',
  cards().length === 0 && /formal document keeps its own structure/i.test(screen()), screen().slice(0, 300));
const memoShowEverything = button('Show alternatives anyway');
check('the memo shelf still offers to drop the bar', Boolean(memoShowEverything));
await press(memoShowEverything);
check('dropping the bar on a memo changes nothing and says so — not "unsafe"',
  cards().length === 0 && /even with the bar dropped, nothing else suits it/i.test(screen()) && !/lost content|unsafe/i.test(screen()),
  screen().slice(0, 400));

await act(async () => {
  root.unmount();
});

if (failures.length > 0) {
  console.error(`\n${failures.length} design-ideas-live check(s) failed:\n  - ${failures.join('\n  - ')}`);
  process.exitCode = 1;
} else {
  console.log(`\n${passed} design-ideas-live checks passed`);
}
