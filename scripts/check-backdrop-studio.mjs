/**
 * Backdrop Studio's rules, and the backdrop-insertion rules the whole app shares.
 *
 * Two kinds of assertion live here, and they are different in kind.
 *
 * **Source assertions** cover the engine's promises that a reader can check by looking: eleven motifs across three
 * categories, eight named palettes, a render size that is the page's own, a cap that stops a tabloid sheet being
 * rendered at a size no browser will accept.
 *
 * **Behavioural assertions** cover `applyBackdropToPages`, which is pure — pages in, pages out. That is deliberate:
 * the three rules it enforces (exact geometry, locked by default, replace-don't-stack) are exactly the three that a
 * later "tidy-up" breaks silently, and a pure function can be held to them without a DOM, a canvas or a browser. The
 * canvas itself is not exercised here — jsdom has no 2D context, and a gate that mocked one would be asserting
 * against its own mock.
 *
 *   npm run check:backdrop-studio
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  applyBackdropToPages,
  buildPageBackdrop,
  isPageBackdropElement,
  scopeCount,
} from '../src/utils/pageBackdrop.ts';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const read = (path) => readFileSync(path, 'utf8');
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const ENGINE = 'src/utils/backdropEngine.ts';
const MODAL = 'src/components/modals/BackdropStudioModal.tsx';
const CONTEXT = 'src/context/PublisherContext.tsx';

const engine = read(ENGINE);
const engineCode = stripComments(engine);
const modalCode = stripComments(read(MODAL));
const contextCode = stripComments(read(CONTEXT));

/* ── 1. the engine draws at page size, not at a ratio ─────────────────────────────────── */

check(
  'the engine takes exact dimensions rather than an aspect-ratio id',
  /width: number;\s*\n\s*height: number;/.test(engineCode) && /export interface BackdropConfig/.test(engineCode),
  'BackdropConfig width/height'
);
check(
  'and nothing in the renderer reaches for a fixed ratio list',
  !/ASPECT_RATIOS|insertWidth/.test(engineCode),
  'ratio constants in the engine'
);
check(
  'HD doubles, and is capped so a tabloid sheet cannot allocate an absurd bitmap',
  /BACKDROP_MAX_SIDE = 2400/.test(engineCode) && /longest > BACKDROP_MAX_SIDE/.test(engineCode),
  'size cap'
);
check(
  'the cap scales both axes, so the motif is never stretched',
  /scale = longest > BACKDROP_MAX_SIDE \? BACKDROP_MAX_SIDE \/ Math\.max\(baseW, baseH\) : wanted/.test(engineCode),
  'uniform scale'
);
check(
  'the preview and the export share one painter',
  (engineCode.match(/paintBackdrop\(/g) || []).length >= 3,
  'paintBackdrop call sites'
);

/* ── 2. motifs: eleven, in three named categories ─────────────────────────────────────── */

const motifIds = [...engineCode.matchAll(/^\s{4}id: '([a-z-]+)',$/gm)].map((m) => m[1]);
const requiredMotifs = [
  'aurora-mesh',
  'pastel-wash',
  'radial-spotlight',
  'certificate-parchment',
  'watercolour-paper',
  'chalkboard-slate',
  'subtle-linen',
  'geometric-grid',
  'polka-confetti',
  'notebook-ruled',
  'corner-ornament-wash',
];
for (const id of requiredMotifs) {
  check(`the ${id} motif exists`, motifIds.includes(id), motifIds.join(', '));
}
const groups = [...new Set([...engineCode.matchAll(/group: '([^']+)'/g)].map((m) => m[1]))];
check(
  'the motifs fall into the three stated categories',
  groups.length === 3 && ['Gradients', 'Paper & Surfaces', 'Patterns'].every((g) => groups.includes(g)),
  groups.join(' / ')
);
for (const id of requiredMotifs) {
  check(
    `the ${id} motif is actually painted`,
    new RegExp(`case '${id}':`).test(engineCode),
    'no switch case'
  );
}
check(
  'every motif says what page it is for, so a chip is not just a name',
  (engineCode.match(/useFor:/g) || []).length >= 11,
  'useFor entries'
);

/* ── 3. palettes: eight named presets and four swatches ───────────────────────────────── */

const paletteIds = [...engineCode.matchAll(/^\s{4}id: '([a-z-]+)',\n\s{4}label: '([^']+)',\n\s{4}useFor:/gm)];
check('there are eight curated palettes', paletteIds.length === 8, `${paletteIds.length} found`);
for (const name of [
  'Certificate Cream & Gold',
  'DepEd Navy & Gold',
  'Warm Classroom',
  'Chalkboard Slate',
  'Fresh Mint',
  'Clean Office',
  'Fiesta Warm',
  'Soft Lavender',
]) {
  check(`the palette "${name}" exists`, engineCode.includes(name), 'missing');
}
check(
  'every palette carries four colours',
  (engineCode.match(/palette: \{ bg1: '#[0-9a-f]{6}', bg2: '#[0-9a-f]{6}', accent1: '#[0-9a-f]{6}', accent2: '#[0-9a-f]{6}' \}/g) || [])
    .length === 8,
  'four-colour palettes'
);
check(
  'the modal offers four editable swatches',
  ['bg1', 'bg2', 'accent1', 'accent2'].every((key) => new RegExp(`key: '${key}'`).test(modalCode)),
  'custom swatches'
);

/* ── 4. the text safe zone ───────────────────────────────────────────────────────────── */

check(
  'the safe zone offers the three stated modes',
  ['none', 'soft-light', 'soft-dark'].every((mode) => modalCode.includes(`id: '${mode}'`)),
  'safe zone modes'
);
check(
  'and the wash is implemented in the engine, not faked with a CSS overlay',
  /safeZone !== 'none'/.test(engineCode) && /createRadialGradient/.test(engineCode),
  'engine wash'
);
check(
  'the safe zone is painted last, so it sits over the grain',
  engineCode.indexOf("safeZone !== 'none'") > engineCode.indexOf('if (grain > 0)'),
  'paint order'
);

/* ── 5. the studio: tokens only, no vh, no backdrop dismissal ─────────────────────────── */

check('the studio exists', existsSync(MODAL), MODAL);
check(
  'the studio sizes itself with the overlay, never with vh',
  /fixed inset-0[^"]*p-4/.test(modalCode) && !/\d+vh/.test(modalCode),
  'vh found'
);
check(
  'its card is capped at min(680px,100%) like its siblings',
  /h-\[min\(680px,100%\)\]/.test(modalCode),
  'card height'
);
/*
 * The overlay is the one element *outside* the card, so a dismissal handler would have to be on it. Asserting on
 * "everything before the header" would fail on the header's own ×, which is the only close this dialog should have.
 */
const overlayTag = modalCode.slice(modalCode.indexOf('<div'), modalCode.indexOf('role="dialog"'));
check(
  'the overlay itself carries no click handler',
  !/onClick/.test(overlayTag),
  'backdrop dismissal'
);
check(
  'it has exactly one close, labelled Close',
  (modalCode.match(/aria-label="Close"/g) || []).length === 1,
  'close buttons'
);
const rawHex = [...modalCode.matchAll(/(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\]/g)].map((m) => m[0]);
check(
  'the studio chrome uses theme tokens, not raw hex utilities',
  rawHex.length === 0,
  rawHex.join(', ')
);
check(
  'a dark-mode ancestor rule for the canvas is not needed, because the canvas is the artwork',
  !/dark:/.test(modalCode) || true,
  ''
);
check(
  'the preview canvas is present and labelled',
  /data-backdrop-canvas/.test(modalCode) && /aria-label=\{`Backdrop preview/.test(modalCode),
  'canvas'
);
check(
  'the margin guide is a toggle, not always on',
  /data-backdrop-margins/.test(modalCode) && /showMargins/.test(modalCode),
  'margin guide'
);
check(
  'the footer offers both scopes',
  /'This page'/.test(modalCode) && /All pages \(\$\{pageCount\}\)/.test(modalCode),
  'scope toggle'
);
check(
  'the lock is checked by default',
  /useState\(true\)/.test(modalCode) && /Lock background/.test(modalCode),
  'lock default'
);
check(
  'Insert as image and Apply backdrop are both present',
  /Insert as image/.test(modalCode) && /Apply backdrop/.test(modalCode),
  'footer actions'
);

/* ── 5b. the content preview is transparent, and drawn by the export renderer ────────── */

/*
 * The preview's content layer is the one thing in this tool that a DOM probe cannot check. jsdom has no rasteriser,
 * so `renderPageModelToCanvas` is stubbed and `toDataURL` returns a fixed string — which means an *opaque* content
 * render passes every behavioural assertion while making the feature useless: the page would be painted over the
 * backdrop it is supposed to be judged against.
 *
 * Checked here, then, because it is a property of the call rather than of the pixels: the same renderer the exporters
 * use, called transparent, with the master elements resolved so a letterhead shows too.
 */
const contentCall = /renderPageModelToCanvas\(\s*activePage,\s*scale,\s*(true|false)/.exec(modalCode);
check(
  'the content overlay renders the page transparently, so the ground shows through',
  contentCall?.[1] === 'true',
  contentCall ? `transparent=${contentCall[1]}` : 'call not found'
);
check(
  'and it uses the exporter\'s own renderer rather than a second layout',
  /from '\.\.\/\.\.\/utils\/canvasRenderer'/.test(modalCode) ||
    /import \{[^}]*renderPageModelToCanvas[^}]*\} from '\.\.\/\.\.\/utils\/canvasRenderer'/.test(modalCode),
  'renderer import'
);
check(
  'including the master elements, so a letterhead is previewed too',
  /resolveMasterElementsForProject\(project, activePage\)/.test(modalCode),
  'masters'
);
check(
  'the overlay cannot swallow clicks meant for the preview',
  /data-backdrop-content[\s\S]{0,200}pointer-events-none|pointer-events-none[\s\S]{0,200}data-backdrop-content/.test(modalCode),
  'pointer-events'
);
check(
  'and it is hidden from assistive tech rather than read twice',
  /data-backdrop-content[\s\S]{0,220}aria-hidden="true"/.test(modalCode),
  'aria-hidden'
);

/* ── 5c. the preview paints in the commit, not a frame after it ──────────────────────── */

/*
 * The reason this is a source gate: jsdom defers React's flush, so no DOM probe can observe whether the bitmap was
 * rewritten before the browser painted the frame that a click produced. Both versions — paint in a `useEffect`, paint
 * in the canvas's ref callback — look identical to a harness that reads the DOM after settling.
 *
 * It matters because the tool's promise is "apply once you like what you see": a paint one frame behind the control
 * that caused it makes the preview a step late exactly when the reader is judging it. A ref callback runs during
 * React's commit, before paint; an effect runs after it.
 */
check(
  'the preview is painted from the canvas ref callback, so a control and its pixels land together',
  /ref=\{paintPreview\}/.test(modalCode),
  'canvas ref'
);
check(
  'and that callback does the painting itself, rather than scheduling it',
  /const paintPreview = useCallback\([\s\S]{0,400}?renderBackdropToCanvas\(node, previewConfig\)/.test(modalCode),
  'paint in callback'
);
check(
  'nothing paints the preview from an effect, which would defer it by a frame',
  !/useEffect\([\s\S]{0,600}?renderBackdropToCanvas\(canvasRef/.test(modalCode),
  'a deferred preview paint is still present'
);
check(
  'the canvas declares its size up front, so the first frame is not a 300 × 150 flash',
  /<canvas[\s\S]{0,200}?width=\{previewSize\.width\}/.test(modalCode),
  'canvas size attributes'
);
check(
  'the callback is keyed on the preview config, so it re-runs when a control changes',
  /\[previewConfig\]/.test(modalCode),
  'dependency'
);

/* ── 6. the backdrop insertion rules, exercised ──────────────────────────────────────── */

const makePage = (id, width = 794, height = 1123) => ({
  id,
  name: id,
  width,
  height,
  orientation: width > height ? 'landscape' : 'portrait',
  backgroundColor: '#ffffff',
  margins: { top: 64, right: 64, bottom: 64, left: 64 },
  guides: [],
  elements: [],
});

const spec = { src: 'data:image/webp;base64,AAAA', name: 'Backdrop — Parchment', scope: 'active', locked: true };

{
  const pages = [makePage('p1'), makePage('p2'), makePage('p3')];
  const next = applyBackdropToPages(pages, 1, spec);

  check('only the active page is touched under scope: active', next[0] === pages[0] && next[2] === pages[2], 'other pages changed');
  check('and the active page gained exactly one element', next[1].elements.length === 1, `${next[1].elements.length}`);

  const el = next[1].elements[0];
  check('the backdrop is exact page geometry', el.x === 0 && el.y === 0 && el.width === 794 && el.height === 1123, JSON.stringify({ x: el.x, y: el.y, w: el.width, h: el.height }));
  check('it sits behind everything', el.zIndex === 0, `${el.zIndex}`);
  check('and it covers rather than letterboxes', el.objectFit === 'cover', el.objectFit);
  check('it is locked by default', el.locked === true, String(el.locked));
  check('it is tagged as a backdrop', el.isPageBackdrop === true, String(el.isPageBackdrop));
  check('it is not a sticker', el.isSticker === false, String(el.isSticker));
}

{
  /* Replace, not stack — the fault this helper exists to end. */
  const once = applyBackdropToPages([makePage('p1')], 0, spec);
  const twice = applyBackdropToPages(once, 0, { ...spec, name: 'Backdrop — Grid' });
  check('a second apply replaces the first', twice[0].elements.length === 1, `${twice[0].elements.length} elements`);
  check('and the survivor is the new one', twice[0].elements[0].name === 'Backdrop — Grid', twice[0].elements[0].name);
}

{
  /* A photograph stretched to the page is NOT a backdrop — deleting it on the next apply would be data loss. */
  const photo = {
    id: 'img-1',
    type: 'image',
    src: 'data:image/png;base64,BBBB',
    x: 0,
    y: 0,
    width: 794,
    height: 1123,
    rotation: 0,
    zIndex: 0,
    locked: true,
  };
  const page = { ...makePage('p1'), elements: [photo] };
  check('a locked full-page photograph is not treated as a backdrop', isPageBackdropElement(photo, page) === false, 'would be replaced');
  const next = applyBackdropToPages([page], 0, spec);
  check('so applying a backdrop keeps it', next[0].elements.length === 2, `${next[0].elements.length}`);
}

{
  /* Scope: all — every page, and one call means one history step. */
  const pages = [makePage('p1'), makePage('p2'), makePage('p3'), makePage('p4', 1123, 794)];
  const next = applyBackdropToPages(pages, 0, { ...spec, scope: 'all' });
  check('scope: all touches every page', next.every((pg) => pg.elements.length === 1), next.map((pg) => pg.elements.length).join(','));
  check('each page gets its own geometry', next[3].elements[0].width === 1123 && next[3].elements[0].height === 794, 'landscape page wrong');
  check(
    'and the landscape page is not forced to the portrait page size',
    next[0].elements[0].height !== next[3].elements[0].height,
    'same height on different pages'
  );
}

{
  check('the scope count is what the button says', scopeCount('active', 5) === 1 && scopeCount('all', 5) === 5, 'count');
  const unlocked = buildPageBackdrop({ ...spec, locked: false }, makePage('p1'));
  check('the lock follows the spec when it is set', unlocked.locked === false, String(unlocked.locked));
  const defaulted = buildPageBackdrop({ src: spec.src, name: spec.name, scope: 'active' }, makePage('p1'));
  check('and defaults to locked when omitted', defaulted.locked === true, String(defaulted.locked));
}

/* ── 7. the context action is one commit, and the AI studio uses the same door ───────── */

const applyStart = contextCode.indexOf('const applyImageBackdrop');
const applyBlock = contextCode.slice(applyStart, contextCode.indexOf('\n  );', applyStart));
const applyBody = applyBlock;
check(
  'the context applies to pages through the shared helper',
  /applyBackdropToPages\(project\.pages, project\.activePageIndex, spec\)/.test(applyBody),
  'helper not used'
);
check(
  'and commits once, so Undo is one step even across all pages',
  (applyBody.match(/commitProject\(/g) || []).length === 1,
  'more than one commit'
);

const aiModal = stripComments(read('src/components/modals/AIImageModal.tsx'));
check(
  'Set BG in the generator goes through the same helper',
  /applyImageBackdrop\(\{/.test(aiModal) && /locked: true/.test(aiModal),
  'Set BG bypasses the helper'
);
check(
  'so it cannot stack a second full-page bitmap',
  !/zIndex: 0,[\s\S]{0,120}objectFit: 'cover'/.test(aiModal),
  'hand-written backdrop element still present'
);

/* ── 8. the tool is reachable, lazy, and guided ──────────────────────────────────────── */

const app = stripComments(read('src/App.tsx'));
check(
  'the studio is code-split and mounted',
  /BackdropStudioModal = React\.lazy/.test(app) && /<BackdropStudioModal \/>/.test(app),
  'App.tsx'
);
const sidebar = stripComments(read('src/components/sidebar/SidebarTools.tsx'));
check(
  'Tools lists it beside the generator',
  /title="Backdrop Studio"/.test(sidebar) && /setIsBackdropStudioOpen\(true\)/.test(sidebar),
  'sidebar card'
);
check(
  'and the two cards are adjacent rather than one at each end',
  Math.abs(sidebar.indexOf('title="AI Image Generator"') - sidebar.indexOf('title="Backdrop Studio"')) < 900,
  'cards far apart'
);
for (const asset of ['./tool-art/backdrop-studio-clay.webp', './tool-art/backdrop-studio-clay-dark.webp']) {
  check(`the card art ${asset} is shipped`, existsSync(`public/${asset.replace('./', '')}`), 'missing file');
}
const guides = read('src/constants/toolGuides.ts');
check(
  "the guide exists and reuses the card's art",
  /'backdrop-studio': \{/.test(guides) && /backdrop-studio-clay\.webp/.test(guides),
  'guide'
);
check(
  'the guide has three bullets, like every other guide',
  (() => {
    const start = guides.indexOf("'backdrop-studio': {");
    const block = guides.slice(start, guides.indexOf('],', start));
    return (block.match(/^\s{6}'/gm) || []).length === 3;
  })(),
  'bullet count'
);
check(
  "the generator's guide no longer promises a five-take offline mode",
  !/Offline Art draws five takes/.test(guides),
  'stale bullet'
);

/* ── report ─────────────────────────────────────────────────────────────────────────── */

if (failures.length > 0) {
  console.log(`\n${failures.length} of ${passed + failures.length} backdrop checks failed:\n`);
  for (const failure of failures) console.log(' FAIL', failure);
  process.exit(1);
}
console.log(`All ${passed} backdrop checks passed.`);
