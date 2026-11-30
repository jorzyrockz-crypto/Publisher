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
 * The six documents are the same fixtures `check:design-ideas` runs the engine against
 * (scripts/fixtures/design-documents.mjs), so the panel and the engine are held to the same
 * pages. The context, the canvas renderer and the vision critic are stubbed: this is a check
 * about the panel's decisions, not about drawing. Everything that decides — designIntent,
 * layoutScore, designCandidates, designRecommendations, designFeedback — is the real module.
 *
 *   npm run check:design-ideas-live
 */
import { createRequire } from 'node:module';
import { mkdirSync as ensureDir, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOCUMENTS, EMPTY_PAGE } from './fixtures/design-documents.mjs';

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

// Where the panel keeps what it has learned about this user's taste (src/utils/designFeedback.ts).
const FEEDBACK_KEY = 'studiopress_design_feedback_v1';

/* ── the pages the panel will be shown: the six documents, plus an empty one ──────────────── */

const PAGES = Object.fromEntries(DOCUMENTS.map((doc) => [doc.id, doc.page]));
const EXPECT = Object.fromEntries(DOCUMENTS.map((doc) => [doc.id, doc]));
PAGES.empty = EMPTY_PAGE;

// What the panel is shown, and what it handed to the editor.
globalThis.__pub = { page: PAGES['flyer-on-grid'], applied: [] };

// The two things not under test, stubbed at build time; everything that decides is the real module.
// Drawing: a placeholder per element is enough to count cards and see ids. The vision critic needs
// a key and a network; the panel must simply keep the local score.
const stubRenderer = {
  name: 'stub-renderer',
  enforce: 'pre',
  resolveId: (id) => (id.includes('canvas/ElementRenderer') ? '\0el' : undefined),
  load: (id) =>
    id !== '\0el'
      ? undefined
      : `import React from 'react';
         export const ElementRenderer = ({ element }) => React.createElement('div', { 'data-el': element.type, 'data-id': element.id });`,
};
const stubCritic = {
  name: 'stub-critic',
  enforce: 'pre',
  resolveId: (id) => (id.includes('utils/designCritic') ? '\0critic' : undefined),
  load: (id) =>
    id !== '\0critic'
      ? undefined
      : `export const storedCriticKey = () => '';
         export const critiqueDesign = async () => null;`,
};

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
    stubRenderer,
    stubCritic,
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
  // Each flow starts with nothing learned, so no flow inherits another's signals.
  win.localStorage.removeItem(FEEDBACK_KEY);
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
// Every flow below opens with: the panel's verdict is the fixture's expected verdict.
const expectVerdict = (id) => check(`${EXPECT[id].label}: the panel shows the fixture's verdict`,
  banner()?.getAttribute('data-verdict') === EXPECT[id].verdict, `${banner()?.getAttribute('data-verdict')} vs ${EXPECT[id].verdict}`);

/* ── a page that already works is told so, and shown alternatives as alternatives ───── */

await show(PAGES['flyer-on-grid']);
check('the verdict banner leads the panel', Boolean(banner()), 'no [data-verdict] element');
expectVerdict('flyer-on-grid');
check('an on-grid flyer with nothing flagged is told to leave it', banner()?.getAttribute('data-verdict') === 'leave-alone', banner()?.getAttribute('data-verdict'));
check('the banner says why, with the score', /96\/100, nothing to fix/i.test(banner()?.textContent || ''), banner()?.textContent);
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

await show(PAGES['poster-nearly-aligned']);
expectVerdict('poster-nearly-aligned');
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
check('the applied page keeps every original element', globalThis.__pub.applied[0] && PAGES['poster-nearly-aligned'].elements.every((el) => globalThis.__pub.applied[0].elements.some((x) => x.id === el.id)));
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

// A damaged page: the banner is the damage, every card beats the page, and no "show everything" toggle.
await show(PAGES['poster-overlapping']);
expectVerdict('poster-overlapping');
check('overlapping text is a redesign, and the banner says so', /text is overlapping/i.test(banner()?.textContent || ''), banner()?.textContent);
const brokenCards = cards();
check('a redesign shelf is not empty', brokenCards.length > 0, String(brokenCards.length));
check('every card on a redesign page beats the page it replaces',
  brokenCards.every((c) => { const up = upliftOf(c); return up !== null && up > 0; }), brokenCards.map(upliftOf).join(','));
check('no card on a redesign page is labelled an alternative', brokenCards.every((c) => !chips(c).some((t) => /^Alternative/.test(t))));
check('a redesign page offers no way to drop the bar — nothing is being held back', !button('see every safe suggestion'));

await show(PAGES.certificate);
expectVerdict('certificate');
check('a certificate is read as one', /Read as a certificate/i.test(banner()?.textContent || ''), banner()?.textContent);
check('a certificate is offered only its three formal treatments',
  cards().length === 3 && cards().every((c) => /Classic Academic|Modern Formal|Heritage Prestige/.test(c.textContent)),
  cards().map((c) => c.textContent.slice(0, 40)).join(' | '));
const layoutsChip = button('Layouts');
await press(layoutsChip);
check('a filtered-out category says so rather than going blank', /No layout suggestions for this page/i.test(screen()), screen().slice(0, 200));
await press(button('All'));

await show(PAGES.memo);
expectVerdict('memo');
check('a memo is read as a formal document', /Read as a formal document/i.test(banner()?.textContent || ''), banner()?.textContent);
check('an empty shelf on a memo explains that only its own layout may be offered',
  cards().length === 0 && /formal document keeps its own structure/i.test(screen()), screen().slice(0, 300));
const memoShowEverything = button('Show alternatives anyway');
check('the memo shelf still offers to drop the bar', Boolean(memoShowEverything));
await press(memoShowEverything);
check('dropping the bar on a memo changes nothing and says so — not "unsafe"',
  cards().length === 0 && /even with the bar dropped, nothing else suits it/i.test(screen()) && !/lost content|unsafe/i.test(screen()),
  screen().slice(0, 400));

// The principle, in the UI: product-suitable layouts exist, every one is worse than the menu,
// and the panel says so — first by showing nothing, then by showing them with negative chips.
await show(PAGES['cafe-menu']);
expectVerdict('cafe-menu');
check('a café menu is read as a product page', /Read as a product page/i.test(banner()?.textContent || ''), banner()?.textContent);
check('nothing beats the menu by enough, so the shelf is empty and says why',
  cards().length === 0 && /nothing here beats your page by enough/i.test(screen()), `cards=${cards().length} :: ${screen().slice(-400)}`);
const menuShowEverything = button('Show alternatives anyway');
check('the empty shelf offers to show alternatives anyway', Boolean(menuShowEverything));
await press(menuShowEverything);
const menuCards = cards();
check('dropping the bar reveals the product-suitable layouts', menuCards.length > 0, String(menuCards.length));
check('every revealed layout scores BELOW the page — suitability is not improvement',
  menuCards.every((c) => { const up = upliftOf(c); return up !== null && up < 0; }), menuCards.map(upliftOf).join(','));
check('none of them is labelled an alternative or an improvement', menuCards.every((c) => !chips(c).some((t) => /^Alternative/.test(t))));
check('a way back to only what is worth applying is offered', Boolean(button('back to only what is worth applying')));

/* ── "Show alternatives anyway" belongs to the page it was chosen on ──────────────────────── */
// PropertiesPanel mounts <DesignIdeasPanel /> once, un-keyed, so switching pages re-renders the
// same component. Every flow above remounts per document; this one does not.
const renderInPlace = async (page) => {
  globalThis.__pub.page = page;
  await act(async () => {
    root.render(React.createElement(DesignIdeasPanel, { key: 'one-mounted-panel' }));
  });
  await settle(120);
};
globalThis.__pub.applied = [];
win.localStorage.removeItem(FEEDBACK_KEY);
await renderInPlace(PAGES['flyer-on-grid']);
expectVerdict('flyer-on-grid');
await press(button('see every safe suggestion'));
const droppedOnFlyer = cards().length;
check('flyer: the bar drops in place — every safe suggestion is shown', droppedOnFlyer > 3, String(droppedOnFlyer));
check('flyer: the toggle now offers a way back', Boolean(button('back to only what is worth applying')));
await renderInPlace(PAGES['cafe-menu']);
expectVerdict('cafe-menu');
check('a new page never inherits the dropped bar — the menu starts from its own verdict',
  cards().length === 0 && Boolean(button('Show alternatives anyway')) && !button('back to only what is worth applying'),
  screen().slice(-300));
await renderInPlace(PAGES['poster-overlapping']);
expectVerdict('poster-overlapping');
check('a page told to redesign shows its cards and no bar to drop',
  cards().length > 0 && !button('see every safe suggestion') && !button('back to only what is worth applying'));
await renderInPlace(PAGES['flyer-on-grid']);
expectVerdict('flyer-on-grid');
check('coming back, the flyer remembers its own choice — the choice is per page, not per panel',
  cards().length === droppedOnFlyer && Boolean(button('back to only what is worth applying')), String(cards().length));
check('switching pages applied nothing and recorded nothing',
  globalThis.__pub.applied.length === 0 && !win.localStorage.getItem(FEEDBACK_KEY));

await act(async () => {
  root.unmount();
});

/* ── the real context: applying a card is one undo step, and the document round-trips ───────── */
// Everything above stubs the context. Here the real PublisherProvider is mounted around the real
// panel, so undo and redo are the app's own; and the document is saved and opened with the app's
// own file functions, not a JSON.stringify of this check's invention.
const realEntryDir = join(process.cwd(), 'node_modules', '.cache', 'design-ideas-live-real-entry');
const realOutDir = join(process.cwd(), 'node_modules', '.cache', 'design-ideas-live-real');
ensureDir(realEntryDir, { recursive: true });
const realEntry = join(realEntryDir, 'entry.ts');
writeFileSync(
  realEntry,
  [
    `export { PublisherProvider, usePublisher } from '${join(process.cwd(), 'src/context/PublisherContext.tsx')}';`,
    `export { DesignIdeasPanel } from '${join(process.cwd(), 'src/components/sidebar/DesignIdeasPanel.tsx')}';`,
    `export { saveProjectToFile, loadProjectFromFile } from '${join(process.cwd(), 'src/utils/imageExport.ts')}';`,
  ].join('\n')
);
await build({
  configFile: false,
  logLevel: 'error',
  plugins: [stubRenderer, stubCritic],
  build: {
    lib: { entry: realEntry, formats: ['es'], fileName: 'real' },
    outDir: realOutDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime'] },
  },
});
const { PublisherProvider, usePublisher, DesignIdeasPanel: RealPanel, saveProjectToFile, loadProjectFromFile } =
  await import(`file://${join(realOutDir, 'real.js')}`);

// jsdom has no object URLs and no downloads: capture the file the save would have downloaded.
let savedBlob = null;
let savedName = '';
const captureUrl = (blob) => {
  savedBlob = blob;
  return 'blob:saved';
};
win.URL.createObjectURL = captureUrl;
win.URL.revokeObjectURL = () => {};
URL.createObjectURL = captureUrl;
URL.revokeObjectURL = () => {};
win.HTMLAnchorElement.prototype.click = function click() {
  savedName = this.download;
};
globalThis.FileReader = win.FileReader;

const realHost = win.document.createElement('div');
win.document.body.appendChild(realHost);
const realRoot = createRoot(realHost);
let ctx = null;
const Probe = () => {
  ctx = usePublisher();
  return React.createElement(RealPanel);
};
await act(async () => {
  realRoot.render(React.createElement(PublisherProvider, null, React.createElement(Probe)));
});
await settle(300);
check('the real provider mounts around the real panel', Boolean(ctx) && typeof ctx.undo === 'function' && typeof ctx.applyDesignRecommendation === 'function');

const poster = DOCUMENTS.find((doc) => doc.id === 'poster-nearly-aligned');
const fixtureProject = {
  id: 'proj-fixture',
  name: 'Nearly aligned poster',
  version: 1,
  width: poster.page.width,
  height: poster.page.height,
  // The fixture exactly as the engine sees it — only the page id is the editor's business.
  pages: [{ ...JSON.parse(JSON.stringify(poster.page)), id: 'page-fixture' }],
  activePageIndex: 0,
};
await act(async () => {
  ctx.createNewTab(fixtureProject);
});
await settle(300);

const rcards = () => [...realHost.querySelectorAll('[role="button"]')];
const rbanner = () => realHost.querySelector('[data-verdict]');
const rpress = async (el) => {
  if (!el) return false;
  await act(async () => {
    el.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true }));
    el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  });
  await settle(150);
  return true;
};
const snapshot = () => JSON.parse(JSON.stringify(ctx.project));
const pageOf = (project) => project.pages[project.activePageIndex];
// The score badge sits beside the banner, not inside it.
const scoreOf = () => Number(realHost.textContent.replace(/\s+/g, ' ').match(/(\d+) \/ 100/)?.[1]);

const before = snapshot();
check('the real panel, inside the real context, shows the fixture verdict and offers the tidy-up',
  rbanner()?.getAttribute('data-verdict') === 'refine' && rcards().some((c) => /tightened/i.test(c.textContent)),
  rbanner()?.textContent);
check('the purpose is named with its article — "a certificate", "an event poster" — never "a event poster"',
  !/Read as a [aeiou]/i.test(realHost.textContent) && !/Read as an [^aeiou\s]/i.test(realHost.textContent));
const scoreBefore = scoreOf();
await rpress(rcards().find((c) => /tightened/i.test(c.textContent)));
const after = snapshot();
check('applying hands the engine\'s page to the editor — the elements changed',
  JSON.stringify(pageOf(after).elements) !== JSON.stringify(pageOf(before).elements));
check('the document keeps its identity — same project id, page id, page name and page size',
  after.id === before.id &&
    pageOf(after).id === pageOf(before).id &&
    pageOf(after).name === pageOf(before).name &&
    pageOf(after).width === pageOf(before).width &&
    pageOf(after).height === pageOf(before).height &&
    after.pages.length === before.pages.length);
check('nothing was dropped — every original element id is still on the page',
  pageOf(before).elements.every((el) => pageOf(after).elements.some((e) => e.id === el.id)));
check('applying is exactly one undo step', ctx.canUndo === true && ctx.canRedo === false);
check('the panel re-diagnoses the applied page, and it scores no worse',
  scoreOf() >= scoreBefore && rbanner()?.getAttribute('data-verdict') !== 'redesign', `${scoreOf()} vs ${scoreBefore}`);

await act(async () => {
  ctx.undo();
});
await settle(150);
check('UNDO restores the original document, exactly', JSON.stringify(snapshot()) === JSON.stringify(before));
check('and the panel sees it — the original verdict and score are back',
  rbanner()?.getAttribute('data-verdict') === 'refine' && scoreOf() === scoreBefore, rbanner()?.textContent);
await act(async () => {
  ctx.redo();
});
await settle(150);
check('REDO brings the applied page back, exactly', JSON.stringify(snapshot()) === JSON.stringify(after));
await act(async () => {
  ctx.undo();
});
await settle(150);
check('undo again returns to the original — redo did not consume the history', JSON.stringify(snapshot()) === JSON.stringify(before));

// Saved and opened with the app's own file functions.
const blobText = async () =>
  typeof savedBlob?.text === 'function' ? savedBlob.text() : new Promise((resolve, reject) => {
    const reader = new win.FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(savedBlob);
  });
saveProjectToFile(after);
const written = await blobText();
check('what is saved is what is in memory — an applied page is plain data', JSON.stringify(JSON.parse(written)) === JSON.stringify(after));
const reopened = await loadProjectFromFile(new win.File([written], savedName || 'poster.spress'));
check('the saved file opens as the same document', JSON.stringify(reopened) === JSON.stringify(after));
saveProjectToFile(before);
const original = await loadProjectFromFile(new win.File([await blobText()], 'original.spress'));
check('the original document saves and opens as itself', JSON.stringify(original) === JSON.stringify(before));

// … and through the editor's own open path.
await act(async () => {
  ctx.createNewTab(after);
});
await settle(300);
check('reopening the applied document through the editor yields the same page',
  JSON.stringify(pageOf(snapshot()).elements) === JSON.stringify(pageOf(after).elements));
check('a reopened document is not told to redesign', rbanner()?.getAttribute('data-verdict') !== 'redesign', rbanner()?.textContent);

await act(async () => {
  realRoot.unmount();
});

if (failures.length > 0) {
  console.error(`\n${failures.length} design-ideas-live check(s) failed:\n  - ${failures.join('\n  - ')}`);
  process.exitCode = 1;
} else {
  console.log(`\n${passed} design-ideas-live checks passed`);
}
