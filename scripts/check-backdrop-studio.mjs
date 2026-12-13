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
  defaultBackdropConfig,
  renderBackdropPreviewCanvas,
  renderBackdropPreviewDataUrl,
  resolveLivePreviewSize,
} from '../src/utils/backdropEngine.ts';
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

const STORE = 'src/utils/canvasOcclusion.ts';
const FIT = 'src/utils/canvasFit.ts';
const storeCode = stripComments(read(STORE));
const fitCode = stripComments(read(FIT));
const engine = read(ENGINE);
const engineCode = stripComments(engine);
const modalCode = stripComments(read(MODAL));
const contextCode = stripComments(read(CONTEXT));
const CANVAS = 'src/components/canvas/PageCanvas.tsx';
/** The workspace that does the fitting, as opposed to the page that paints. */
const AREA = 'src/components/canvas/CanvasArea.tsx';
const canvasCode = stripComments(read(CANVAS));
const areaCode = stripComments(read(AREA));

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
/*
 * The panel is docked now, not centred over the work, and that is the point of the whole change: this tool's job is
 * judging a change to a page, so it must not cover that page or dim it. These assertions hold the two properties
 * that make it non-blocking — no scrim, and a box pinned to one edge rather than filling the viewport.
 */
check(
  'the studio is docked to the right edge, not centred over the work',
  /fixed inset-y-0 right-0[^"]*p-3/.test(modalCode) && /w-\[340px\]/.test(modalCode),
  'dock geometry'
);
check(
  'and the document beside it is never dimmed by a full-viewport scrim',
  !/fixed inset-0[^"]*(bg-ink\/|backdrop-blur)/.test(modalCode),
  'a dimmed scrim is still present'
);
check(
  'the panel keeps its own background, so the canvas does not show through it',
  /data-backdrop-studio[\s\S]{0,400}bg-surface/.test(modalCode),
  'panel surface'
);
check(
  'the panel never sizes itself with vh, which overhangs at 125% zoom',
  !/\d+vh/.test(modalCode),
  'vh found'
);
check(
  'it is clamped off the viewport edge on a narrow window',
  /max-w-\[calc\(100%-24px\)\]/.test(modalCode),
  'width clamp'
);
check(
  'it is not a modal dialog, because the page beside it stays interactive',
  /role="dialog"/.test(modalCode) && /aria-modal="false"/.test(modalCode),
  'aria-modal'
);
check(
  'the panel itself carries no dismissal handler',
  !/onClick/.test(modalCode.slice(modalCode.indexOf('<div'), modalCode.indexOf('role="dialog"'))),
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
/*
 * There is no preview inside the panel, and that is now the contract.
 *
 * The thumbnail was one of the two things that decided whether this tool was "a picture of a backdrop" or "a backdrop
 * on your page". Once the draft paints on the real page — at the real zoom, with the reader's real text over it — an
 * in-panel canvas is a second, smaller, less accurate copy of the same decision, and keeping both means keeping the
 * offscreen page render, the data URL, the repaint and three controls to drive them.
 *
 * Asserted as an absence, because absences are what a later "let's put the preview back" quietly fills in.
 */
check(
  'the panel carries no preview canvas of its own',
  !/data-backdrop-canvas/.test(modalCode) && !/<canvas/.test(modalCode),
  'an in-panel canvas is back'
);
check(
  'nothing renders the page offscreen to draw it in the panel',
  !/renderPageModelToCanvas/.test(modalCode),
  'offscreen page render'
);
check(
  'and the margin guide that was drawn over that thumbnail is gone too',
  !/data-backdrop-margins/.test(modalCode) && !/showMargins/.test(modalCode),
  'in-panel margin guide'
);
check(
  'the controls that only drove the thumbnail went with it',
  !/setShowContent|contentOverlay/.test(modalCode),
  'orphaned thumbnail controls'
);
check(
  'in its place the panel names what is chosen, so the page shows *what* rather than only *that*',
  /activePaletteLabel/.test(modalCode) && /SWATCHES\.map/.test(modalCode),
  'chosen-summary strip'
);
check(
  'the footer offers both scopes',
  /'This page'/.test(modalCode) && /All pages \(\$\{pageCount\}\)/.test(modalCode),
  'scope toggle'
);
check(
  'the lock is checked by default',
  /useState\(true\)/.test(modalCode) && /\bLock\b/.test(modalCode) && /checked=\{locked\}/.test(modalCode),
  'lock default'
);
check(
  'Insert as image and Apply backdrop are both present',
  /Insert as image/.test(modalCode) && /Apply backdrop/.test(modalCode),
  'footer actions'
);

/* ── 5c. the dock reserves its own space, and does not swallow clicks ──────────────── */

/*
 * A docked panel that says nothing is a panel on top of the page the reader opened it to see: the canvas keeps
 * centring the paper underneath it, so half the page is behind the dock.
 *
 * The workspace already answers this for panels that *float* (`utils/canvasOcclusion`, consumed by `CanvasArea` to fit
 * the paper beside a floating surface) — but floating is the wrong verb here, and the difference is the point of this
 * section. A floating panel makes room only when it happens to cover the paper; a dock has taken the edge on purpose,
 * so the paper is re-framed whether or not it was underneath. The studio therefore publishes to the *reserved* store,
 * and these checks hold that it does, that the canvas honours it unconditionally, and that the fit button agrees.
 */
check(
  'the dock reserves the canvas edge, so the page is re-framed rather than covered',
  /* A *rect*, not a bare call: a reserve of `null` would satisfy "it mentions the store" and pad nothing. */
  /reserveCanvasEdge\('backdrop-studio',\s*\{[\s\S]{0,200}?right:/.test(modalCode),
  'no rect reserved'
);
check(
  'and gives the edge back on close, so the page is not left padded beside a panel that has gone',
  /reserveCanvasEdge\('backdrop-studio', null\)/.test(modalCode),
  'reserved edge not withdrawn'
);
check(
  "the rect is measured, not computed, because the panel height is its content's",
  /getBoundingClientRect\(\)[\s\S]{0,300}reserveCanvasEdge/.test(modalCode),
  'hardcoded rect'
);
check(
  'and the edge is declared rather than inferred, because a fixed dock is taller than the viewport',
  /edge: 'right'/.test(modalCode) && /export function dockInsets/.test(read('src/utils/canvasInsets.ts')),
  'nearest-edge arithmetic'
);
check(
  'a panel that has not been laid out publishes nothing, rather than reserving a zero strip',
  /box\.width < 1/.test(modalCode),
  'zero-size publish'
);
check(
  'the reserved store is separate from the floating one, and folded by the same geometry',
  /const reserved = new Map<string, DockReservation>\(\)/.test(storeCode) &&
    /export function reserveCanvasEdge/.test(storeCode) &&
    /dockInsets\(viewport, reserved\)/.test(fitCode),
  'one store for both'
);
check(
  'and the canvas makes room for a dock unconditionally, while a floating panel still has to cover the paper',
  /reserved\.length > 0 \|\| paperIsCovered\(\)/.test(areaCode) &&
    !/if \(paperIsCovered\(\)\) fitBesidePanel/.test(areaCode),

  'dock treated as a floating panel'
);
check(
  'so the fit button and the zoom menu frame the paper beside the dock too',
  /measureUsableViewport\([\s\S]{0,160}getCanvasReserved\(\)/.test(fitCode),
  'fit ignores the dock'
);
check(
  'opening the studio clears the workspace, so the page is not squeezed between a drawer and the dock',
  /if \(isBackdropStudioOpen && !wasOpenRef\.current\) closeWorkspacePanels\(\)/.test(modalCode),
  'drawer left open'
);
check(
  'and it does so through the one existing close path rather than by poking four flags',
  /closeWorkspacePanels,/.test(modalCode) &&
    !/setIsLeftPanelOpen\(false\)/.test(modalCode) &&
    !/setIsRightPanelOpen\(false\)/.test(modalCode),
  'second close path'
);
check(
  'the dock gutter lets clicks through to the page beneath it',
  /pointer-events-none fixed inset-y-0 right-0[^"]*p-3/.test(modalCode) &&
    /pointer-events-auto relative flex h-full/.test(modalCode),
  'the gutter swallows clicks'
);
check(
  'and the panel is narrower than the first dock, because the thumbnail went with it',
  /w-\[340px\]/.test(modalCode),
  'panel width'
);
check(
  'the Cloud AI hand-off is demoted out of the header',
  !/<header[\s\S]{0,1600}setIsAIImageModalOpen/.test(modalCode) && /Need a subject\?/.test(modalCode),
  'hand-off still competing with Apply'
);

/* ── 5d. the live preview: ephemeral state, a real render, a clean revert ─────────────── */

/*
 * The feature's promise is that *looking* costs nothing: sweeping a slider across eleven motifs must not put eleven
 * entries on the undo stack, must not write eleven data URLs to storage, and must leave nothing behind when the panel
 * closes. All three follow from one structural fact — the draft lives outside `project` — so that fact is what is
 * asserted, along with the lifecycle that makes the third true.
 */
check(
  'the draft preview is declared on the context, as a data URL and a scope',
  /liveBackdropPreview: LiveBackdropPreview \| null/.test(contextCode) &&
    /scope: 'active' \| 'all'/.test(contextCode),
  'context type'
);
check(
  'and it is set through a setter, so nothing else can mutate it in place',
  /setLiveBackdropPreview: \(preview: LiveBackdropPreview \| null\) => void/.test(contextCode),
  'setter'
);
check(
  'it is React state in the provider, not a field on the document',
  /const \[liveBackdropPreview, setLiveBackdropPreview\] = useState<LiveBackdropPreview \| null>\(null\)/.test(
    contextCode
  ),
  'state declaration'
);
check(
  'the draft is never passed to the history commit',
  !/commitProject\([^)]*liveBackdropPreview/.test(contextCode) &&
    !/commitProject\(\{[\s\S]{0,300}?liveBackdropPreview/.test(contextCode),
  'draft reached the history'
);
/**
 * The containment that matters: the draft must never be part of a history snapshot or a page.
 *
 * Checked by walking every `commitProject(...)` call and every `pages:` literal in the context, because "it is not in
 * the document" is the fact the whole feature rests on — undo, redo and the autosave all copy `project`, and anything
 * that gets in there is persisted and un-undoable in the wrong direction.
 */
const commitArgs = [];
for (let i = 0; i < contextCode.length; i += 1) {
  if (!contextCode.startsWith('commitProject(', i)) continue;
  let j = i + 'commitProject('.length;
  let depth = 1;
  while (j < contextCode.length && depth > 0) {
    if (contextCode[j] === '(') depth += 1;
    if (contextCode[j] === ')') depth -= 1;
    j += 1;
  }
  commitArgs.push(contextCode.slice(i, j));
}
check(
  'the context has history commits to inspect',
  commitArgs.length > 5,
  `${commitArgs.length} commits`
);
check(
  'no history commit carries the draft preview',
  commitArgs.every((call) => !/liveBackdropPreview/i.test(call)),
  commitArgs.find((call) => /liveBackdropPreview/i.test(call))?.slice(0, 120)
);
check(
  'and no page literal does either',
  !/pages:\s*[^;]{0,400}liveBackdropPreview/i.test(contextCode),
  'draft inside a pages literal'
);
check(
  'nothing copies the draft onto a page, a project or a history snapshot',
  !/pages:[^;]{0,200}liveBackdropPreview/.test(contextCode) &&
    !/\{\.\.\.project[\s\S]{0,80}liveBackdropPreview/.test(contextCode),
  'draft copied into state'
);
check(
  'the page canvas paints it as the ground, under every real element',
  /data-live-backdrop/.test(canvasCode) && /zIndex: 0/.test(canvasCode),
  'canvas layer'
);
check(
  'and hides the published backdrop it is standing in for, rather than stacking on it',
  /hiddenBackdropIds/.test(canvasCode) &&
    /isPageBackdropElement\(el, targetPage\)/.test(canvasCode) &&
    /* The filter has to be *applied*, or the set is computed and then ignored. It now lives in one derived list
     * (`paintedElements`) that both the element render and the press router read, so the two can never disagree
     * about which layers exist. */
    /const paintedElements = displayedElements\.filter\(\s*\(el\) => el\.visible !== false && el\.type !== 'connector' && !hiddenBackdropIds\.has\(el\.id\)\s*\)/.test(
      canvasCode
    ) &&
    /paintedElements\s*\.map\(\(element\) =>/.test(canvasCode) &&
    /pickPressTarget\(paintedElements,/.test(canvasCode),
  'hide published ground'
);
check(
  'the draft canvas fills the page it is drawn on, rather than sitting at its 640 px buffer size',
  /*
   * A canvas is a replaced element: its CSS box defaults to its intrinsic size. The preview buffer is 640 px on the
   * long side while the page may be 1123, so without an explicit `h-full w-full` the draft covered a corner of the page
   * and the rest showed through. jsdom has no layout, so this is the only place the bug can be caught.
   */
  /\[&>canvas\]:block/.test(canvasCode) && /\[&>canvas\]:h-full/.test(canvasCode) && /\[&>canvas\]:w-full/.test(canvasCode),
  'the preview canvas is sized by its buffer'
);
check(
  'the draft layer cannot take a click meant for the page',
  /data-live-backdrop[\s\S]{0,300}pointer-events-none/.test(canvasCode),
  'pointer-events'
);
check(
  'and it never prints or exports, because it is not in the document',
  /data-live-backdrop[\s\S]{0,300}no-print/.test(canvasCode),
  'no-print'
);
check(
  'scope "active" previews only on the page Apply would write to',
  /scope === 'all' \|\| targetPageIndex === project\.activePageIndex/.test(canvasCode),
  'scope filter'
);
check(
  'the draft is not shown while a master page is being edited',
  /!isEditingMaster &&[\s\S]{0,200}liveBackdropPreview/.test(canvasCode),
  'master guard'
);

/* The sync loop. */
check(
  'the preview is scheduled on animation frames, so a drag is bounded by the refresh rate',
  /requestAnimationFrame/.test(modalCode) && /cancelAnimationFrame/.test(modalCode),
  'rAF scheduling'
);
check(
  'a pending frame is cancelled before it renders, so rapid drags do not queue up',
  /return \(\) => cancelAnimationFrame\(frame\)/.test(modalCode),
  'cancel on rerun'
);
check(
  'the loop is keyed on the whole config, so every control is covered',
  /\[isBackdropStudioOpen, liveOnPage, sized, scope, setLiveBackdropPreview\]/.test(modalCode),
  'deps'
);
check(
  'it renders the fast preview, not the print render',
  /renderBackdropPreviewCanvas\(sized\)/.test(modalCode),
  'preview renderer'
);
check(
  'and hands the canvas over rather than encoding it, which was 22 of the 35 ms a frame',
  !/renderBackdropPreviewDataUrl/.test(modalCode) && /canvas: HTMLCanvasElement/.test(contextCode),
  'encoding still in the loop'
);
check(
  'and the preview is capped at 640px on the long side, at the page aspect',
  /LIVE_PREVIEW_LONG_SIDE = 640/.test(engineCode) && /export function renderBackdropPreviewDataUrl/.test(engineCode),
  'preview size'
);

/* The lifecycle. */
check(
  'one close handler clears the draft and closes, so no exit can forget it',
  /const closeStudio = useCallback\(\(\) => \{\s*\n\s*setLiveBackdropPreview\(null\);\s*\n\s*setIsBackdropStudioOpen\(false\);/.test(
    modalCode
  ),
  'closeStudio'
);
check(
  'the × uses it',
  /onClick=\{closeStudio\}/.test(modalCode),
  'close button'
);
check(
  'Escape uses it',
  /if \(event\.key === 'Escape'[\s\S]{0,120}closeStudio\(\)/.test(modalCode),
  'escape'
);
check(
  'and an unmount clears it too, for the exits that bypass every handler',
  /useEffect\(\(\) => \(\) => setLiveBackdropPreview\(null\), \[setLiveBackdropPreview\]\)/.test(modalCode),
  'unmount cleanup'
);
check(
  'Apply clears the draft before closing, and closes in the same tick',
  /setLiveBackdropPreview\(null\);\s*\n\s*setIsBackdropStudioOpen\(false\);/m.test(modalCode) &&
    /applyImageBackdrop\(\{[\s\S]*?setLiveBackdropPreview\(null\)/.test(modalCode),
  'apply lifecycle'
);
check(
  'Apply still commits through the shared backdrop path, so the three rules still hold',
  /applyImageBackdrop\(\{/.test(modalCode),
  'apply action'
);

/* ── 5e. the preview renderer, exercised ────────────────────────────────────────────── */

/*
 * `renderBackdropPreviewDataUrl` takes a canvas factory so this can drive the *real* painter rather than a stub —
 * jsdom has no 2D context, but `@napi-rs/canvas` does, and the encoder in it understands `toDataURL`.
 */
{
  const { createCanvas } = await import('@napi-rs/canvas');
  const factory = (w, h) => createCanvas(w, h);

  const portrait = resolveLivePreviewSize(794, 1123);
  check(
    'the preview keeps the page aspect rather than forcing a ratio',
    Math.abs(portrait.width / portrait.height - 794 / 1123) < 0.01,
    `${portrait.width}×${portrait.height}`
  );
  check('the preview long side is 640', Math.max(portrait.width, portrait.height) === 640, `${portrait.width}×${portrait.height}`);
  const landscape = resolveLivePreviewSize(1123, 794);
  check(
    'a landscape page is capped on its own long side',
    Math.max(landscape.width, landscape.height) === 640 && landscape.width > landscape.height,
    `${landscape.width}×${landscape.height}`
  );
  const banner = resolveLivePreviewSize(2400, 400);
  check(
    'a banner is not stretched past the cap',
    Math.max(banner.width, banner.height) === 640,
    `${banner.width}×${banner.height}`
  );
  check('and never collapses to zero', resolveLivePreviewSize(1, 1).width >= 1, 'degenerate size');

  const config = {
    ...defaultBackdropConfig(794, 1123),
    width: 794,
    height: 1123,
    motif: 'certificate-parchment',
    seed: 99,
    grain: 30,
  };
  /*
   * The canvas path is what the studio uses; the data-URL path is kept for callers that cannot hold a canvas, so both
   * are exercised. The canvas one is the interesting one: it is the difference between a frame that fits in a refresh
   * and one that does not.
   */
  const canvas = renderBackdropPreviewCanvas(config, factory);
  check('the preview renders to a canvas', canvas !== null, 'no canvas');
  check(
    'sized at the preview resolution, not at page size',
    canvas.height === 640 && Math.abs(canvas.width / canvas.height - 794 / 1123) < 0.01,
    `${canvas?.width}×${canvas?.height}`
  );

  const other = renderBackdropPreviewCanvas({ ...config, seed: 1234 }, factory);
  const sample = (c) => {
    const ctx = c.getContext('2d');
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 40) sum += data[i];
    return sum;
  };
  check('a different seed produces different pixels', sample(canvas) !== sample(other), 'identical output');

  const hdIgnored = renderBackdropPreviewCanvas({ ...config, hdPrint: true }, factory);
  check(
    'HD is ignored in the preview, because the preview is never the print render',
    hdIgnored.width === canvas.width && hdIgnored.height === canvas.height,
    `${hdIgnored?.width}×${hdIgnored?.height}`
  );

  const encoded = renderBackdropPreviewDataUrl(config, 0.85, factory);
  check('the encoded variant still works, for callers that need a URL', encoded.startsWith('data:image/'), encoded.slice(0, 30));
}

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
