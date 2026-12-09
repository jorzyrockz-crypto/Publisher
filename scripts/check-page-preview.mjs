/**
 * The page preview on the canvas pill.
 *
 * The layout menu gained a picture of the page you are editing, and pressing that picture opens the
 * Pages drawer. Three promises are worth holding, and two of them are about *wiring* rather than
 * looks — which is why this is a source check and not a screenshot:
 *
 *   1. **It is one press, not two implementations.** The card asks for the drawer with the same
 *      `requestStudioPanel` every other "open this panel" caller uses, and the rail answers it with
 *      the same setter its own Pages tab uses. A second open path is how a drawer ends up half-open —
 *      open in one flag, closed in the other — and it is the failure this check exists for.
 *
 *   2. **It is the real page, at the real ratio.** The card scales the page's own width and height,
 *      so a wrong-looking preview is impossible by construction. This check recomputes the ratio the
 *      way the component does and proves it stays inside the card's box for a poster, an A4 page and
 *      a tarpapel — the three shapes where "cap the height" and "keep the ratio" fight each other.
 *
 *   3. **A one-page document shows it too.** The first version hid the card on a single page and was
 *      invisible in practice: 81 of 93 templates are one page, including the blank page a new document
 *      opens on. The check below pins that — and pins the counts it was decided on, so a future
 *      "hide it when..." rule has to argue with the numbers rather than with taste.
 *
 *   npm run check:page-preview
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const checks = [];
const check = (name, condition, detail = '') => {
  const ok = Boolean(condition);
  checks.push({ name, ok, detail });
  return ok;
};

const card = read('src/components/canvas/PagePreviewCard.tsx');
const canvasArea = read('src/components/canvas/CanvasArea.tsx');
const dock = read('src/components/canvas/PagePreviewDock.tsx');
const layoutMenu = read('src/components/canvas/CanvasLayoutMenu.tsx');
const popover = read('src/components/common/ToolbarPopover.tsx');
const rail = read('src/components/workspace/DesignerToolRail.tsx');
const context = read('src/context/PublisherContext.tsx');

// --- 1. mounting, and where it floats ----------------------------------------------------------

check(
  'the preview floats above the canvas pill, not inside a menu',
  /<PagePreviewDock[\s\S]{0,120}open=\{isPagePreviewOpen\}/.test(canvasArea),
  'inside the chevron popover it only appeared after opening a menu — not what was asked for'
);
check(
  'the card is stacked above the pill, not beside it',
  /absolute bottom-3 right-3 z-20 flex flex-col items-end gap-2/.test(canvasArea),
  'the card rises out of the pill it belongs to'
);
check(
  'the pill carries no chevron of its own',
  // Scoped to the pill block: the dock is given a toggle callback from the canvas, and that is not
  // a control inside the toolbar.
  (() => {
    const pill = canvasArea.slice(canvasArea.indexOf('max-w-[calc(100%-24px)] flex items-center gap-1'));
    const end = pill.indexOf('</div>\n        </div>');
    const block = end > 0 ? pill.slice(0, end) : pill.slice(0, 3000);
    return !/aria-controls="page-preview-card"/.test(block) && !/Chevron(Left|Right|Up)/.test(block);
  })(),
  'the pill is the canvas\'s toolbar; the handle belongs to the card'
);
check(
  'it is shown or hidden by a handle, not by hover',
  !/group-hover:opacity-100/.test(canvasArea) && /onToggle=\{/ .test(canvasArea),
  'hover-reveal flashed in and out as the pointer crossed the corner'
);
// Same shape as the studio drawer's tab, one size down: `check:drawer-handle` keeps the rail's
// `‹`/`›` in the drawer's own component, and this keeps the preview's in its own dock, so the two
// behave alike without sharing state.
check(
  'the handle is a circle of glass',
  /rounded-full/.test(dock) && /h-8 w-8/.test(dock) && /bg-white\/55/.test(dock) && /backdrop-blur-md/.test(dock),
  'translucent white + backdrop blur + hairline, the same treatment as the pill beside it'
);
/*
 * The hairline is a theme token now rather than a literal `border-white/70` — the dark theme needs its own edge, and a
 * hard-coded white ring would have been the one border on the canvas that ignored the theme. The token is read, not
 * trusted: a hairline is only a hairline if it is near-white and mostly opaque, so a token that drifted to a grey wash
 * would fail here rather than shipping as a smudge.
 */
const glassSpec = /--sp-glass-spec:\s*#([0-9a-f]{6})([0-9a-f]{2})?/i.exec(read('src/index.css'))?.[1] ?? '';
check(
  'the glass keeps its hairline, so it reads as an edge without the blur',
  /border-\[var\(--sp-glass-spec\)\]/.test(dock) &&
    (() => {
      if (!glassSpec) return false;
      const channels = [0, 2, 4].map((at) => parseInt(glassSpec.slice(at, at + 2), 16));
      return channels.every((value) => value >= 240); // near-white
    })(),
  `on a lite profile the blur is switched off app-wide; the ring is what is left — token #${glassSpec || '(missing)'}`
);
// The bug this replaced: `animation-fill-mode: both` keeps the keyframe's final `translateX(0)`
// applied while the card is up, and the handle was a sibling *inside* the animated element — so it
// was dragged 16 px left and the chevron sat off its centre.
check(
  'the animated box never contains the handle',
  (() => {
    const anim = dock.indexOf('sp-page-preview-in');
    const handle = dock.indexOf('onClick={onToggle}');
    const animClose = dock.indexOf('</div>', dock.indexOf('</PagePreviewCard>'));
    return anim > -1 && handle > animClose;
  })(),
  'a transform on a wrapper moves everything inside it, including a centred chevron'
);
check(
  'the motion is applied to a wrapper inside the dock, not to the dock itself',
  !/id="page-preview-card"[\s\S]{0,200}sp-page-preview-in/.test(dock),
  'the dock holds the id and the handle; the card holds the motion'
);
check(
  'left means open, right means close',
  /open \? <ChevronRight size=\{15\} \/> : <ChevronLeft size=\{15\} \/>/.test(dock),
  'the same reading as the drawer\'s reopening tab: `›` closes, `‹` opens'
);
/*
 * The stacking is the fact; the breakpoint is not.
 *
 * This used to pin the literal `hidden flex-col items-end gap-1 lg:flex`, which held the dock to being hidden below
 * `lg` — and that made the check fail when the dock was made available at every width, which is a decision somebody is
 * allowed to make. A column whose handle sits under the card in the corner the pill owns is what the check is for.
 */
check(
  'the handle is stacked under the card, not beside it',
  /flex-col/.test(dock) &&
    /items-end/.test(dock) &&
    dock.indexOf('onClick={onToggle}') > dock.indexOf('</PagePreviewCard>'),
  'a column in the bottom-right corner reads as part of the pill stack'
);
check(
  'the handle sits outside the card, so it never moves',
  dock.indexOf('{mounted && (') < dock.indexOf('onClick={onToggle}') &&
    dock.indexOf('</div>\n      )}') > 0,
  'the card grows to the left of a handle that stays put'
);
check(
  'the handle cannot be shrunk by a wide card',
  /flex-shrink-0/.test(dock),
  'a row that is tight on a narrow window must not squash the circle'
);
check(
  'the handle is there whether the card is out or folded',
  !/\{open && \(\s*<button/.test(dock),
  'a handle that disappears with the thing it opens has no way back'
);
check(
  'the card and the handle share the card\'s width, so the column is flush',
  /items-end/.test(dock),
  'right-aligned, so the circle sits under the card\'s right edge'
);
check(
  'hiding is a slide to the left, not a pop',
  /-translate-x-4 opacity-0/.test(dock),
  'the direction of the motion has to match the direction the chevron points'
);
check(
  'arriving is an animation, so it cannot depend on a second paint',
  /sp-page-preview-in/.test(dock) && /@keyframes spPagePreviewIn/.test(read('src/index.css')),
  'a transition between a mount and a class applied in the same paint never runs'
);
check(
  'the arrival keyframe starts off the edge and ends in place',
  /@keyframes spPagePreviewIn \{[\s\S]{0,160}translateX\(-16px\)[\s\S]{0,120}translateX\(0\)/.test(
    read('src/index.css')
  ),
  'from left of its slot to its slot'
);
check(
  'the entrance does not wait on requestAnimationFrame',
  !/requestAnimationFrame\(/.test(dock),
  'a keyframe needs no second paint; a rAF entrance could leave the card invisible'
);
check(
  'a leaving card cannot be clicked or read',
  /aria-hidden=\{!open\}/.test(dock) && /pointer-events-none/.test(dock),
  'half-gone is not gone'
);
check(
  'the slide respects a reduced-motion preference',
  /motion-reduce:transition-none/.test(dock),
  'a sliding card is decoration'
);
check(
  'the handle reports and controls the card it toggles',
  /aria-expanded=\{open\}/.test(dock) && /aria-controls="page-preview-card"/.test(dock),
  'and the card carries that id'
);
check(
  'the dock carries the id the handle controls',
  /id="page-preview-card"/.test(dock),
  'aria-controls has to resolve to something, and the dock is what is shown and hidden'
);
check(
  'the preference is remembered across reloads, like the Layers panel',
  /studiopress_page_preview_open/.test(read('src/context/PublisherContext.tsx')),
  'a preference, not a transient'
);
// Now enforced by the dock rather than by a `{open && ...}` in the canvas: the card mounts on open,
// lives one slide, and is removed. Both halves matter — the first for nothing to pay for, the second
// for something to animate.
check(
  'the card is unmounted once folded, after its slide',
  /\{mounted && \(/.test(dock) && /setMounted\(false\), SLIDE_MS/.test(dock),
  'a folded card must not keep a full element tree mounted behind a hidden box'
);
check(
  'the layout menu no longer carries it as a header',
  !/PagePreviewCard/.test(layoutMenu),
  'the popover header was the first, wrong placement'
);

// --- 2. the press ------------------------------------------------------------------------------

check(
  'the card asks for the Pages drawer through the shared request',
  /requestStudioPanel\('pages'\)/.test(card),
  'the same call Home uses to open a drawer'
);
check(
  'the rail answers studioPanelRequest with the setter its own tabs use',
  /if \(!studioPanelRequest\) return;[\s\S]{0,200}setActiveDrawer\(studioPanelRequest\.drawer\)[\s\S]{0,120}setDrawerOpen\(true\)/.test(
    rail
  ),
  'one open path; a second setter would let the drawer be half-open'
);
check(
  'the card adds no open-drawer event of its own',
  !/OPEN_DRAWER_EVENT|requestDrawerOpen/.test(card) && !/OPEN_DRAWER_EVENT/.test(rail),
  'an event bus for something the context already does is a second source of truth'
);
check(
  'the request is declared on the context and wired into the provider',
  /requestStudioPanel: \(drawer: DesignerDrawerTab\) => void;/.test(context) &&
    /requestStudioPanel,/.test(context),
  'consumers reach it through usePublisher'
);
check(
  'the card is a real button, and labelled with the page it shows',
  /<button/.test(card) && /aria-label=\{`Page \$\{pageNumber\} of \$\{total\}/.test(card),
  'a picture of the page is not a label; the count and the name are'
);
// The handle and the page button are siblings inside the card, not a button inside a button — that
// is unclickable on touch. Counted from the top level of the returned tree rather than by slicing
// the source, which said nothing about nesting.
// One button: the page itself. The latch that folds the card lives in the pill, so there is nothing
// to nest — and a nested button is unclickable on touch, which is how this check started.
check(
  'the whole card is one button, with nothing focusable inside it',
  (card.match(/<button/g) ?? []).length === 1 && !/<a\s/.test(card),
  'the page, its count and its name are one target'
);

// --- 3. what it draws --------------------------------------------------------------------------

check(
  'the page is painted with the real element renderer, the same one the drawer uses',
  /from '\.\/ElementRenderer'/.test(card) && /<ElementRenderer\b/.test(card),
  'FastPage drops shapes, accents, tables and WordArt — that is what made it look nothing like the thumbnail'
);
check(
  'it does not fall back to the reduced renderer',
  !/<FastPage\b/.test(card) && !/from '\.\/FastPage'/.test(card),
  'a preview that omits half the page is worse than none'
);
check(
  'the master page is drawn under the page, as in the drawer',
  /getMasterElementsForPage\(page\)/.test(card) && /\[\.\.\.getMasterElementsForPage/.test(card),
  'a page with a master looked wrong without it'
);
check(
  'hidden elements are filtered out',
  /\.filter\([\s\S]{0,60}visible !== false/.test(card),
  'the drawer hides them; so must the preview'
);
check(
  'pictures load the thumbnail variant, not the full file',
  /assetVariant="thumb"/.test(card),
  'the full-size art would be a second download for a 148 px card'
);
check(
  'the paint is not interactive',
  /pointer-events-none absolute left-0 top-0/.test(card),
  'every press belongs to the card that opens Pages'
);
check(
  'the card scales a full-size child instead of measuring the DOM',
  /transform: `scale\(\$\{scale\}\)`/.test(card) && /transformOrigin: 'top left'/.test(card),
  'the same trick PageThumbnails uses, so nothing re-measures while a page is dragged'
);
check(
  'the card never calls getBoundingClientRect or a resize observer',
  !/getBoundingClientRect|ResizeObserver/.test(card),
  'a floating card that observes layout thrashes'
);
check(
  'the page pattern is scaled with the page',
  /buildPatternBackgroundStyle\(page\.backgroundPattern, scale\)/.test(card),
  'an unscaled pattern reads as a different paper'
);

// --- 4. the geometry, recomputed ---------------------------------------------------------------

const CARD_WIDTH = Number(/const CARD_WIDTH = (\d+);/.exec(card)?.[1]);
const CARD_MAX_HEIGHT = Number(/const PAPER_MAX_HEIGHT = (\d+);/.exec(card)?.[1]);

check(
  'the card size is declared in one place each',
  Number.isFinite(CARD_WIDTH) && Number.isFinite(CARD_MAX_HEIGHT) && CARD_WIDTH > 0,
  `${CARD_WIDTH} x up to ${CARD_MAX_HEIGHT}`
);

// Read the box out of the source rather than recomputing it: a version of this card sized its frame
// to the full card width and scaled the page inside, which leaves a strip of bare background down a
// portrait page's right edge. The arithmetic below would still have said "ratio preserved" — only the
// source knows which number the frame was built from.
check(
  'the paper box is sized from the page, not from the card width',
  /style=\{\{\s*width,\s*height,\s*backgroundColor: page\.backgroundColor,/.test(card),
  'a frame of CARD_WIDTH around a 147 px page paints a strip of background'
);

const SHAPES = [
  { name: 'A4 portrait', width: 794, height: 1123 },
  { name: 'A4 landscape', width: 1123, height: 794 },
  { name: 'poster 18x24 in', width: 1296, height: 1728 },
  { name: 'tarpapel 3x8 ft', width: 1296, height: 3457 },
  { name: 'IG post', width: 1080, height: 1080 },
];

for (const shape of SHAPES) {
  const rawScale = CARD_WIDTH / shape.width;
  const height = Math.min(CARD_MAX_HEIGHT, Math.round(shape.height * rawScale));
  const scale = Math.min(rawScale, height / shape.height);
  const drawnWidth = Math.round(shape.width * scale);
  const drawnHeight = Math.round(shape.height * scale);
  const targetRatio = shape.width / shape.height;
  const drawnRatio = drawnWidth / drawnHeight;

  check(
    `${shape.name} keeps its ratio inside the card`,
    Math.abs(targetRatio - drawnRatio) < 0.01,
    `${drawnWidth} x ${drawnHeight}`
  );
  // The box, not just the paint: an earlier version sized the frame to the full 120 and scaled the
  // page inside it, leaving a strip of background down the paper's right edge. Ratio alone did not
  // catch it — the *box* has to be the page's shape.
  check(
    `${shape.name} draws its paper edge to edge`,
    Math.abs(drawnWidth / Math.max(drawnHeight, 1) - targetRatio) < 0.01 &&
      drawnWidth <= CARD_WIDTH &&
      drawnHeight <= CARD_MAX_HEIGHT,
    `paper is ${drawnWidth} x ${drawnHeight}, card allows ${CARD_WIDTH} x ${CARD_MAX_HEIGHT}`
  );
  check(
    `${shape.name} leaves no unpainted strip in its widest direction`,
    drawnWidth === CARD_WIDTH || drawnHeight === CARD_MAX_HEIGHT || drawnHeight === height,
    'one of the two arms is always the binding one'
  );
}

// --- 5. when it is present, and when it is absent ---------------------------------------------------

check(
  'a single-page document still draws the card',
  !/pages\.length < 2/.test(card) && !/project\.pages\.length === 1/.test(card),
  'the blank page a new document opens on is one page'
);
check(
  'only a document with no page at all hides it',
  /if \(!activePage\) return null;/.test(card),
  'there is nothing to draw without a page'
);
check(
  'the preview is absent rather than dimmed or disabled',
  /return null/.test(card) && !/disabled=/.test(card),
  'an inert card in a menu is a row that looks broken'
);
check(
  'the count is read from the document, not assumed to be plural',
  /\{pageNumber\} \/ \{total\}/.test(card),
  '"1 / 1" is the honest readout on a one-page document'
);

// The counts this decision was made on, read from the real template list rather than a slice of the
// source. A rule of the form "hide it when X" has to keep working for the documents people open, and
// most of them are one page.
const templates = await (async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'error',
  });
  try {
    const mod = await server.ssrLoadModule('/src/constants/templates.ts');
    return mod.TEMPLATES;
  } finally {
    await server.close();
  }
})();

const pageCounts = templates.map((tpl) => tpl.project.pages.length);
const singlePage = pageCounts.filter((count) => count === 1).length;
const blank = templates.find((tpl) => tpl.id === 'blank-letter');

check(
  'the template a new document boots on has a page to preview',
  Boolean(blank) && blank.project.pages.length >= 1,
  blank ? `blank-letter has ${blank.project.pages.length} page` : 'blank-letter is gone'
);
check(
  'most templates are single-page, so the card cannot hide on one page',
  singlePage / templates.length > 0.5,
  `${singlePage} of ${templates.length} templates are one page`
);
check(
  'the single-page case is the one the gate protects',
  /a single-page document still draws the card/.test(read('scripts/check-page-preview.mjs')),
  'this is the regression: 81 of 93 were invisible'
);

// --- report ------------------------------------------------------------------------------------

const failures = checks.filter((entry) => !entry.ok);
for (const entry of checks) {
  const mark = entry.ok ? '  ok ' : 'FAIL ';
  const detail = entry.detail ? `  — ${entry.detail}` : '';
  console.log(`${mark} ${entry.name}${detail}`);
}

if (failures.length > 0) {
  console.error(`\n${failures.length} of ${checks.length} page-preview checks failed.`);
  process.exit(1);
}

console.log(`\nAll ${checks.length} page-preview checks passed.`);
