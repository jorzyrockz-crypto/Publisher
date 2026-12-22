/**
 * The Create studio's behaviour, held to the rules the redesign promised.
 *
 * The old modal had no gate at all: `check-performance` only mentioned it as a lazy chunk. That is how it became a
 * three-column form with a second tab whose main control could never work. This file asserts the things that are easy
 * to regress quietly — the bar's shape, the engine's variation cap, the palette staying with the engine that reads it,
 * every idea having artwork that exists on disk, and the arithmetic that places a batch on a page.
 *
 * The second pass is about the surface rather than the workflow: the bar is one floating pill, the tray is a dock
 * anchored to the bottom of the body (so the gallery is never pushed down by a result), the backdrop no longer closes
 * the studio on a stray click, and every one of those is the kind of thing a later "tidy-up" removes without noticing.
 *
 * Gates read usage, not prose: a comment explaining a bug must not satisfy the check that looks for the fix.
 *
 *   npm run check:ai-studio
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const read = (path) => readFileSync(path, 'utf8');
/*
 * Comments are stripped before any structural scan, and that matters here more than usual: several doc blocks quote
 * the broken shape they explain, so a raw regex finds the bug inside the explanation and reports the fix as the bug.
 * A gate reads code.
 */
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const MODAL = 'src/components/modals/AIImageModal.tsx';
const BAR = 'src/components/modals/aiStudio/PromptBar.tsx';
const OPTIONS = 'src/components/modals/aiStudio/OptionsSheet.tsx';
const GALLERY = 'src/components/modals/aiStudio/IdeaGallery.tsx';
const TRAY = 'src/components/modals/aiStudio/ResultTray.tsx';
const LOOK = 'src/components/modals/aiStudio/LookMenu.tsx';
const TRAY_KEYS = 'src/components/modals/aiStudio/useVariationTray.ts';
const BAR_OPTIONS = 'src/constants/studioBarOptions.ts';
const ART = 'src/constants/promptLibraryArt.ts';
const STYLES = 'src/utils/aiImageGenerator.ts';
const LIBRARY = 'src/constants/promptLibrary.ts';
const LAYOUT = 'src/utils/studioInsertLayout.ts';

const modal = read(MODAL);
const bar = read(BAR);
const options = read(OPTIONS);
const gallery = read(GALLERY);
const tray = read(TRAY);
const lookMenu = read(LOOK);
const trayKeys = read(TRAY_KEYS);
const barOptions = read(BAR_OPTIONS);
const art = read(ART);
const styles = read(STYLES);
const library = read(LIBRARY);

/* ── 1. the own-AI workflow is gone from the modal ─────────────────────────────────────── */

const REMOVED_TOKENS = [
  'studioTab',
  'aiProvider',
  'customAiUrl',
  'handleCopyAndOpen',
  'importedThisSession',
  'companionProviders',
  'openCompanionWindow',
];
for (const token of REMOVED_TOKENS) {
  check(
    `the modal no longer carries the own-AI workflow (${token})`,
    !modal.includes(token),
    token
  );
}

check(
  'the assistant tab still exists for anyone who needs their own AI',
  existsSync('src/components/workspace/AssistantTabPanel.tsx') &&
    read('src/components/workspace/AssistantTabPanel.tsx').includes('composePrompt'),
  'AssistantTabPanel.tsx'
);

/* ── 2. the bar is five segments, and the prompt is the only one that flexes ──────────── */

/*
 * Four menus, one of which lives in its own file: `LookMenu` owns the Look popover because framing a preview correctly
 * needs per-style data. The count has to span both files, or it would go on passing with three menus and no picker.
 */
const segmentCount =
  (bar.match(/<Popover/g) ?? []).length + (bar.match(/<LookMenu/g) ?? []).length;
check('the bar has four menu segments plus Create', segmentCount === 4, `${segmentCount} popovers`);
check(
  'Create is the last control on the bar',
  bar.indexOf('<span>Create</span>') > Math.max(bar.lastIndexOf('<Popover'), bar.lastIndexOf('<LookMenu')),
  'Create after the last menu'
);

check(
  'the prompt segment flexes and keeps a 220px floor',
  /flex-1 min-w-\[220px\]/.test(bar),
  'flex-1 min-w-[220px]'
);
const shrinkCount =
  (bar.match(/shrink-0/g) ?? []).length + (lookMenu.match(/shrink-0/g) ?? []).length;
check(
  'every non-flexing segment is shrink-0 (four segments + Create)',
  shrinkCount >= 4,
  `${shrinkCount} shrink-0`
);
check(
  'no percentage widths survive on the bar',
  !/(?:^|[\s"'])w-\[\d+%\]/.test(bar) && !/width:\s*\d+%/.test(bar),
  'percentage width'
);

/* ── 3. the generator is cloud-only, and says where offline art went ──────────────────── */

/*
 * This block used to assert the opposite: that a palette control rendered only inside the `procedural` branch, and
 * that the offline engine received those four colours from the modal. Both are now wrong on purpose. The procedural
 * renderer left this file for `backdropEngine.ts` and its own tool, and the palette went with it — a colour control in
 * a prompt box is a promise that the sentence you type steers the colours, which was never true.
 *
 * What has to hold now is that the generator has exactly two engines, that the offline one is gone rather than merely
 * hidden, and that the door to where it went actually exists.
 */
const modalMarkup = stripComments(modal);
const optionsMarkup = stripComments(options);

check(
  'the engine row offers two cloud modes, not three',
  /\['hybrid', 'cloud'\] as const/.test(optionsMarkup) && !/'procedural'/.test(optionsMarkup),
  'engine list'
);
check(
  'the generator no longer draws locally',
  !/generateProceduralArtwork/.test(modalMarkup) && !/customPalette/.test(modalMarkup),
  'procedural call or palette still in the modal'
);
check(
  'the renderer itself is no longer in the generator module',
  !/function generateProceduralArtwork|KEYWORD_PALETTES/.test(stripComments(styles)),
  'procedural art still in aiImageGenerator.ts'
);
check(
  'and asking for the old mode fails loudly rather than substituting silently',
  /OFFLINE_ART_MOVED/.test(stripComments(styles)),
  'OFFLINE_ART_MOVED'
);
check(
  'the options sheet points at Backdrop Studio',
  /onOpenBackdropStudio/.test(optionsMarkup) && /Backdrop Studio/.test(optionsMarkup),
  'door to the new tool'
);
check(
  'and the door closes this dialog before opening the other',
  /setIsAIImageModalOpen\(false\)/.test(modalMarkup) && /setIsBackdropStudioOpen\(true\)/.test(modalMarkup),
  'hand-off'
);
const barMarkup = bar
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/[^\n]*/g, '');
check('the bar has no palette control', !/palette/i.test(barMarkup), 'palette in PromptBar markup');

/* ── 4. variation: allSettled, clamped at the setter, capped per engine ───────────────── */

check(
  'a batch survives partial failure (Promise.allSettled)',
  /Promise\.allSettled\(/.test(modal) && !/await Promise\.all\(\s*\n\s*seeds/.test(modal),
  'allSettled'
);
check(
  'a short batch is reported, not thrown',
  /setBatchShortfall\(/.test(modal) && /shortfall=/.test(modal),
  'shortfall'
);
check(
  'the engine clamp happens in the same handler as the engine change',
  /const handleEngineChange[\s\S]{0,220}clampVariation\(v, mode\)/.test(modal),
  'handleEngineChange'
);
check(
  'variation starts at one',
  /useState<number>\(1\)/.test(modal),
  'initial variation'
);
check(
  'only the offline engine offers five',
  /engines: \['procedural'\]/.test(barOptions) &&
    /maxVariationFor = \(mode: AIEngineMode\): 1 \| 3 \| 5 =>\s*\n?\s*mode === 'procedural' \? 5 : 3/.test(
      barOptions
    ),
  'maxVariationFor'
);
check(
  'the seed fan-out is one table, not a literal in the modal',
  /variationSeedOffsets/.test(modal) && !/baseSeed \+ 137/.test(modal),
  'variationSeedOffsets'
);

/* ── 5. the tray's arrow keys cannot steal a caret ───────────────────────────────────── */

check(
  'the tray refuses arrow keys from inputs, textareas and contenteditable',
  /ownsArrowKeys/.test(trayKeys) &&
    /TEXTAREA/.test(trayKeys) &&
    /isContentEditable/.test(trayKeys) &&
    /NON_TEXT_INPUT_TYPES\.has\(type\)/.test(trayKeys),
  'ownsArrowKeys'
);
check(
  'the tray is scoped to its own focus',
  /tray\.contains\(active\)/.test(trayKeys) && /data-variation-tray/.test(tray),
  'focus scope'
);
check(
  'the tray listens on itself rather than the document',
  /onKeyDown=\{tray\.onKeyDown\}/.test(tray) && !/document\.addEventListener\('keydown'[\s\S]{0,200}ArrowLeft/.test(trayKeys),
  'onKeyDown binding'
);

/* ── 6. insert-all geometry fits the page ────────────────────────────────────────────── */

check(
  'insert-all places every take through the fitted layout',
  /layoutStickerRow\(\{/.test(modal) && /layout\.slots\[i\]/.test(modal),
  'layoutStickerRow'
);
check(
  'the layout is disabled when it cannot fit rather than overflowing',
  /insertAllFits=\{layout\.fits\}/.test(modal) && /disabled=\{!insertAllFits/.test(tray),
  'fits'
);

/* The arithmetic itself, run rather than read. */
const layoutProbe = execFileSync(
  'node',
  [
    '--experimental-strip-types',
    '--no-warnings',
    '--import',
    './scripts/ts-resolve.mjs',
    '-e',
    `import('./${LAYOUT}').then(({ layoutStickerRow }) => {
       const a4 = { pageWidth: 794, pageHeight: 1123, marginLeft: 64, marginRight: 64, marginTop: 64, marginBottom: 64 };
       const card = { pageWidth: 384, pageHeight: 200, marginLeft: 24, marginRight: 24, marginTop: 24, marginBottom: 24 };
       const wide = layoutStickerRow({ ...a4, count: 5 });
       const narrow = layoutStickerRow({ ...card, count: 5 });
       const rowsOf = (l) => new Set(l.slots.map((s) => s.y)).size;
       const inside = (l, p) => l.slots.every((s) =>
         s.x >= p.marginLeft - 0.5 &&
         s.x + s.size <= p.pageWidth - p.marginRight + 0.5 &&
         s.y >= p.marginTop - 0.5 &&
         s.y + s.size <= p.pageHeight - p.marginBottom + 0.5);
       console.log(JSON.stringify({
         wideFits: wide.fits,
         wideRows: rowsOf(wide),
         wideInside: inside(wide, a4),
         wideSize: wide.size,
         narrowFits: narrow.fits,
         narrowRows: rowsOf(narrow),
         narrowInside: inside(narrow, card),
         narrowSize: narrow.size,
         count: wide.slots.length,
       }));
     });`,
  ],
  { encoding: 'utf8' }
);
const probe = JSON.parse(layoutProbe.trim().split('\n').pop());
check('five stickers on A4 fit on one row', probe.wideFits && probe.wideRows === 1, JSON.stringify(probe));
check('the A4 row stays inside the margins', probe.wideInside, 'wideInside');
check('the A4 stickers are a sensible size', probe.wideSize >= 60 && probe.wideSize <= 200, String(probe.wideSize));
check('all five A4 slots exist', probe.count === 5, String(probe.count));
check('a small page wraps into more rows instead of overflowing', probe.narrowInside, 'narrowInside');
check('a small page keeps the minimum size', probe.narrowSize >= 60, String(probe.narrowSize));

/* ── 7. every idea has artwork that exists, and every style is real ──────────────────── */

const refs = [...art.matchAll(/'([a-z0-9-]+)':\s*\{\s*source: '(storybook|clipart|certificates)',\s*assetId: '([a-z0-9-]+)'/g)];
check('28 ideas are mapped to artwork', refs.length === 28, `${refs.length} refs`);

/* The resolver's own shape, so a doubled prefix fails here rather than in a browser. */
{
  const { ideaThumbUrl } = await import('../src/utils/ideaArt.ts');
  const sample = ideaThumbUrl({ source: 'storybook', assetId: 'bg-cozy-reading-nook', alt: '' });
  check(
    'a thumbnail URL is relative to the site root, not to itself',
    sample === './asset-packs/storybook-reading-v1/thumbs/bg-cozy-reading-nook.webp',
    sample
  );
}

const roots = {
  storybook: 'public/asset-packs/storybook-reading-v1/thumbs',
  clipart: 'public/assets/cliparts/school/thumbs',
  certificates: 'public/assets/certificates/thumbs',
};
const missing = refs
  .map(([, id, source, assetId]) => ({ id, path: `${roots[source]}/${assetId}.webp` }))
  .filter(({ path }) => !existsSync(path));
check(
  'every idea thumbnail is a file that ships',
  missing.length === 0,
  missing.map((m) => `${m.id} → ${m.path}`).join(', ')
);

const libraryIds = [...library.matchAll(/^    id: '([a-z0-9-]+)',$/gm)].map((m) => m[1]);
check('the library still holds 28 ideas', libraryIds.length === 28, `${libraryIds.length}`);
const mappedIds = new Set(refs.map(([, id]) => id));
const unmapped = libraryIds.filter((id) => !mappedIds.has(id));
check('no library entry is missing its artwork', unmapped.length === 0, unmapped.join(', '));

/* Style ids, from the source of truth, against every artStyle the library names. */
/*
 * The style table only — not the shelves table that follows it. `id: 'illustration'` names a shelf, not a look, and a
 * regex that swept it up would report eighteen styles and fail for a reason that has nothing to do with Looks.
 */
const styleBlock = styles.slice(
  styles.indexOf('export const AI_ART_STYLES'),
  styles.indexOf('export const AI_ART_STYLE_SHELVES')
);
const styleIds = [...styleBlock.matchAll(/^    id: '([a-z0-9-]+)',$/gm)].map((m) => m[1]);
check(
  'the style list holds sixteen looks',
  styleIds.length === 16,
  `${styleIds.length}: ${styleIds.join(', ')}`
);

const CLASSROOM_IDS = [
  'worksheet-line-art',
  'textbook-diagram',
  '3d-clay',
  'storybook-gouache',
  'chalkboard-art',
  'isometric-scene',
  'crayon-pencil',
  'felt-craft',
];
const missingClassroom = CLASSROOM_IDS.filter((id) => !styleIds.includes(id));
check('all eight classroom aids are in the style list', missingClassroom.length === 0, missingClassroom.join(', '));
check(
  'the classroom shelf list and the style table agree',
  (() => {
    const shelfList = styles.slice(
      styles.indexOf('export const CLASSROOM_ART_STYLES'),
      styles.indexOf('export const artStyleShelf')
    );
    const listed = [...shelfList.matchAll(/^  '([a-z0-9-]+)',$/gm)].map((m) => m[1]);
    return (
      listed.length === 8 &&
      listed.every((id, i) => id === CLASSROOM_IDS[i]) &&
      // and no classroom id is missing from the shelf list
      CLASSROOM_IDS.every((id) => listed.includes(id))
    );
  })(),
  'CLASSROOM_ART_STYLES'
);

/*
 * Every sample, resolved. The old version checked `every(...)` and reported "sample paths" with no names, so a single
 * 404 was a line of text nobody could act on. This names the offenders.
 */
const samples = [...styleBlock.matchAll(/sample: '([^']+)'/g)].map((m) => m[1]);
const missingSamples = samples.filter((path) => !existsSync(`public/${path}`));
check(
  'every Look sample resolves to a file in public/',
  samples.length === 16 && missingSamples.length === 0,
  `${samples.length} samples; missing: ${missingSamples.join(', ') || 'none'}`
);
check(
  'no Look sample points outside public/',
  samples.every((path) => !path.startsWith('/') && !path.includes('..')),
  samples.filter((p) => p.startsWith('/') || p.includes('..')).join(', ')
);

/* The nine drawings authored at 2:1 must actually declare that viewBox, or `cover` starts cropping again. */
const AI_LOOK_DIR = 'public/assets/ai-looks';
const drawnSamples = samples.filter((p) => p.startsWith('assets/ai-looks/'));
const badViewBox = drawnSamples.filter((p) => {
  if (!existsSync(`public/${p}`)) return true;
  return !/viewBox="0 0 240 120"/.test(read(`public/${p}`));
});
check(
  'every drawn Look preview declares the 2:1 viewBox the tile assumes',
  drawnSamples.length === 9 && badViewBox.length === 0,
  `${drawnSamples.length} drawn; off-shape: ${badViewBox.join(', ') || 'none'}`
);
/* The size budget is a promise: these are thumbnails, and nine of them load every time the picker opens. */
const oversized = drawnSamples.filter(
  (p) => existsSync(`public/${p}`) && statSync(`public/${p}`).size > 3072
);
check(
  'each drawn preview stays under 3 KB',
  oversized.length === 0,
  oversized.map((p) => `${p} ${statSync(`public/${p}`).size}B`).join(', ')
);
/* Nothing drawn may carry a lettering element: a preview that names itself in text is a mock, not a specimen. */
const withText = Object.keys(
  Object.fromEntries(
    (existsSync(AI_LOOK_DIR)
      ? readdirSync(AI_LOOK_DIR).filter((f) => f.endsWith('.svg'))
      : []
    ).map((f) => [f, read(`${AI_LOOK_DIR}/${f}`)])
  )
).filter((f) => /<text|<tspan/.test(read(`${AI_LOOK_DIR}/${f}`)));
check('no drawn preview relies on rendered text', withText.length === 0, withText.join(', '));

/* `sampleFit` is the framing contract. Two Looks need `contain`; a third would mean someone added a portrait sample
   without saying how it should sit, and `cover` would silently slice it. */
const containFits = [...styleBlock.matchAll(/id: '([a-z0-9-]+)',[\s\S]{0,400}?sampleFit: 'contain'/g)].map(
  (m) => m[1]
);
check(
  'exactly the two portrait-kit Looks ask to be contained',
  containFits.length === 2 && containFits.includes('cartoon-cute') && containFits.includes('classic-crest'),
  containFits.join(', ')
);
check(
  'every style states its fit rather than leaving it to the default',
  (styleBlock.match(/sampleFit:/g) ?? []).length === 16,
  `${(styleBlock.match(/sampleFit:/g) ?? []).length} sampleFit fields`
);

/* ── the Look picker's framing contract ──────────────────────────────────────────────── */

/*
 * These four are the fix itself, written down. `sampleFit` is only data; it does nothing unless the picker reads it,
 * and the tile is only 2:1 unless the frame says so. A regression here is invisible in code review and obvious to a
 * teacher — it is the owl with its head cut off — so it gets a gate rather than a comment.
 */
check(
  'the tile frame is the fixed 76px 2:1 box with the sunken surface behind it',
  /h-\[76px\] w-full rounded-\[var\(--radius-tile\)\] bg-surface-sunken overflow-hidden/.test(lookMenu),
  'LOOK_TILE_FRAME'
);
check(
  'a contained sample is fitted, padded, and never cropped',
  /sampleFit === 'contain' \? 'h-full w-full object-contain p-1\.5' : 'h-full w-full object-cover'/.test(
    lookMenu
  ),
  "contain ? 'object-contain p-1.5' : 'object-cover'"
);
check(
  'the picker grid is two columns and scrolls at a fixed height rather than growing',
  /grid grid-cols-2 gap-1\.5/.test(lookMenu) && /max-h-\[400px\] overflow-y-auto/.test(lookMenu),
  'grid-cols-2 + max-h-[400px] overflow-y-auto'
);
check(
  'the picker sizes itself in the card, not the viewport',
  !/\dvh|\dvw/.test(lookMenu),
  'vh/vw in LookMenu'
);
check(
  'the picker uses theme tokens for its surface',
  !/bg-white|text-gray-|bg-gray-/.test(lookMenu),
  'raw surface class in LookMenu'
);
check(
  'the picker draws its previews from the style table, not a second list',
  /AI_ART_STYLES\.find/.test(lookMenu) && /artStylesOnShelf/.test(lookMenu) && !/<img[^>]*src=\{`\.\/asset/.test(lookMenu),
  'hardcoded preview path in LookMenu'
);
check('cyberpunk is retired', !styleIds.includes('cyberpunk') && !/cyberpunk/.test(styles), 'cyberpunk');
const libraryStyles = [...library.matchAll(/artStyle: '([a-z-]+)'/g)].map((m) => m[1]);
const badStyles = [...new Set(libraryStyles)].filter((id) => !styleIds.includes(id));
check('every library artStyle exists in the style list', badStyles.length === 0, badStyles.join(', '));
check('every library entry names a style', libraryStyles.length === 28, `${libraryStyles.length}`);

/* ── 8. the gallery is a gallery ─────────────────────────────────────────────────────── */

check(
  'explore ideas is a masonry grid',
  /columns-2/.test(gallery) && /break-inside-avoid/.test(gallery),
  'columns / break-inside'
);
check(
  'at least one idea is deliberately the notebook card',
  /The notebook card/.test(gallery) && /Edit prompt/.test(gallery),
  'notebook card'
);
check(
  'a thumbnail that 404s falls back rather than showing a broken image',
  /onError=\{onImageError\}/.test(gallery) && /showNotebook/.test(gallery),
  'onError fallback'
);

/* ── 8b. the surface: pill, dock, and a close you cannot do by accident ─────────────── */

check(
  'the bar is one elevated pill, not a boxed form',
  /rounded-\[var\(--radius-feature\)\]/.test(bar) &&
    /md:rounded-full/.test(bar) &&
    /divide-x/.test(bar) &&
    /shadow-elevated/.test(bar),
  'pill'
);
check(
  'the prompt keeps its label above a borderless input',
  /text-2xs font-medium text-ink-muted/.test(bar) && /placeholder:text-ink-placeholder/.test(bar),
  'Describe your image'
);
/*
 * A dropdown cannot live inside a scroll box.
 *
 * `overflow-x-auto` computes `overflow-y` to `auto`, so the strip becomes the clip box for any absolutely-positioned
 * descendant — and a popover panel is exactly that. The first pill pass put the five segments in a horizontal scroller
 * for a problem the bar did not have, and every menu opened sheared off at the strip's bottom edge. The bar has no
 * width floor of its own (the prompt keeps a 220 px floor and the segments are sized by their labels), so there is
 * nothing to scroll: what the gate asserts is that no ancestor of a menu reintroduces one.
 */
{
  const barMarkupOnly = bar.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  check(
    'the bar wraps no menu in a scroll or clip box',
    !/overflow-(?:x-|y-)?(?:auto|scroll|hidden)/.test(barMarkupOnly),
    (barMarkupOnly.match(/overflow-[^"'\s]+/g) ?? []).join(', ')
  );
  /*
   * The panel hangs from ONE edge, and which one is the caller's decision.
   *
   * The previous version of this check required `absolute right-0 left-0` — it was asserting the bug. Those two
   * properties do not constrain a panel's width, they over-constrain its position, so with a `w-64` on the box the
   * browser drops `right` and opens the panel rightward from the segment's left edge. Variation, three segments along,
   * then ran 270-odd px to the right and off the card, which clips it — the sheared panel in the bug report.
   */
  /* `stripComments` is defined at the top — the doc block here quotes the broken class, so this block needs it. */
  const popover = stripComments(read('src/components/modals/aiStudio/Popover.tsx'));
  check(
    'a menu panel is anchored to one edge, never both',
    !/right-0[^"'`]*left-0/.test(popover) && !/left-0[^"'`]*right-0/.test(popover),
    'both edges anchored'
  );
  check(
    'the anchor edge is a prop, so a menu at the end of the bar can grow leftward',
    /align === 'right' \? 'right-0' : 'left-0'/.test(popover),
    'align prop'
  );
  check(
    'a panel is still clamped to the window',
    /max-w-\[calc\(100vw-32px\)\]/.test(popover),
    'panel bounds'
  );
  /* The five segments, and which edge each of their menus hangs from. Variation sits beside Create, so it is the one
     that has to grow leftward; the other two menus in the bar have room to grow right. */
  const barCode = stripComments(bar);
  const barAligns = [...barCode.matchAll(/label="([^"]+)"[\s\S]{0,220}?align="(left|right)"/g)];
  const alignOf = Object.fromEntries(barAligns.map(([, label, side]) => [label, side]));
  check(
    'Variation grows leftward, away from the card edge',
    alignOf['How many variations'] === 'right',
    `${alignOf['How many variations']}`
  );
  check(
    'Kind and Size grow rightward, away from the other edge',
    alignOf['Kind of image'] === 'left' && alignOf['Image size'] === 'left',
    `${alignOf['Kind of image']} / ${alignOf['Image size']}`
  );
}

/* ── the card does not resize when the view changes ──────────────────────────────────── */

/*
 * Explore ideas and My images are two views of one body. The body was never a fixed height, so switching to an empty
 * My images shrank the whole dialog — the tab row and the bar moved under the pointer, mid-click. A floor with `100%`
 * as the ceiling keeps it one size; `vh` would re-measure against the window under the 125 % shell and break the
 * scaling rule that every other modal in this app obeys.
 */
{
  const modalCard = modal.slice(modal.indexOf('role="dialog"'), modal.indexOf('role="dialog"') + 1800);
  check(
    "the studio card's height is fixed, not content-driven",
    /h-\[min\(\d+px,100%\)\]/.test(modalCard),
    'fixed card height'
  );
  check(
    'that fixed height is measured against the overlay, never the window',
    !/\d+(?:\.\d+)?(?:vh|vw)/.test(modalCard),
    'viewport units on the card'
  );
}

/* ── the gallery draws its art at full resolution ───────────────────────────────────── */

/*
 * The pictures looked worse than the artwork behind them for two measurable reasons, and both are cheap to reintroduce
 * by accident. This pins the CSS half; `packs:thumbs --check` pins the file half.
 */
{
  /* Comments stripped, because the module doc quotes the old class to explain what it cost. */
  const gallery = read(GALLERY)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  check(
    'idea cards draw the picture at its own aspect ratio',
    /className="[^"]*h-auto[^"]*w-full[^"]*"/.test(gallery) && !/max-h-\[280px\] w-full object-cover/.test(gallery),
    'gallery image sizing'
  );
  /*
   * No `object-fit` and no height cap on a card's picture. Both were tried: `cover` cropped the reading nook's
   * cushions away at two columns, and every cap small enough to fit the scroll area did the same thing at some width.
   * A masonry column is allowed to contain a tall picture; the area scrolls, and the dock's clearance is padding.
   */
  check(
    'idea cards draw the whole picture, with nothing cropped',
    !/object-cover/.test(gallery) && !/max-h-\[/.test(gallery),
    'crop on gallery art'
  );
  check(
    'thumbnails decode off the main thread',
    /decoding="async"/.test(gallery),
    'decoding'
  );

  /*
   * The file half of sharpness. A 160 px thumb in a 267 px card is a 1.7x upscale that no CSS can rescue, and it is a
   * one-line change to reintroduce — so the size is checked here rather than trusted to a comment.
   */
  const packRoots = [
    'public/asset-packs/storybook-reading-v1/thumbs',
    'public/asset-packs/reading-corner-v2/thumbs',
    'public/asset-packs/champs-underwater-v1/thumbs',
    'public/asset-packs/champs-cultural-v1/thumbs',
    'public/asset-packs/champs-christmas-v1/thumbs',
  ];
  const thumbEdges = packRoots.flatMap((dir) =>
    (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.webp')) : []).map((f) => {
      // The WebP header is cheap to read; shelling out to `identify` for every thumb is not.
      const buf = readFileSync(`${dir}/${f}`);
      return { file: `${dir}/${f}`, buf };
    })
  );
  const tooSmall = thumbEdges.filter(({ buf }) => {
    // VP8X / VP8 / VP8L: read the canvas size out of the RIFF chunk rather than shelling out.
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return Math.max(w, h) < 400;
    }
    if (kind === 'VP8 ') {
      const w = (buf[26] | (buf[27] << 8)) & 0x3fff;
      const h = (buf[28] | (buf[29] << 8)) & 0x3fff;
      return Math.max(w, h) < 400;
    }
    // A fixed-dimension map or a chunk this gate cannot read: hand it to the script that owns the number.
    return false;
  });
  check(
    'every kit thumb is at least 400px on its long edge',
    tooSmall.length === 0,
    tooSmall.map((t) => t.file).slice(0, 4).join(', ')
  );
  check(
    'the thumb target is one number, read by the pack build and the re-cut',
    (() => {
      const build = read('scripts/build-asset-pack.mjs');
      const recut = read('scripts/build-pack-thumbs.mjs');
      const declared = Number((build.match(/const THUMB_LONG_EDGE = (\d+);/) ?? [])[1]);
      const mirrored = Number((recut.match(/export const THUMB_LONG_EDGE = (\d+);/) ?? [])[1]);
      return declared === 400 && mirrored === declared;
    })(),
    'THUMB_LONG_EDGE'
  );
}

check(
  'Create is a solid pill that can be cancelled while it works',
  /rounded-full bg-accent px-5 py-2\.5/.test(bar) && /onClick=\{onCancel\}/.test(bar),
  'Create / Cancel'
);
check(
  'the gallery is four breathable columns at desktop width',
  /columns-2 gap-3\.5 md:columns-3 lg:columns-4/.test(gallery),
  'masonry columns'
);
check(
  'an idea card lifts and tints its border on hover',
  /hover:border-accent-line hover:shadow-elevated/.test(gallery),
  'hover affordance'
);
check(
  'the result tray is a frosted dock on the theme glass tokens',
  /data-result-dock/.test(tray) &&
    /var\(--sp-glass-strong\)/.test(tray) &&
    /backdrop-blur-\[var\(--sp-glass-blur\)\]/.test(tray),
  'frosted dock'
);
check(
  'the selected take is a ring, not a heavier border',
  /ring-2 ring-accent/.test(tray),
  'selected thumb'
);
check(
  'the dock sits at the bottom of the body, not above the gallery',
  modal.indexOf('<div className="min-h-0 flex-1 px-5 pt-3') < modal.indexOf('<ResultTray') &&
    /absolute inset-x-0 bottom-0/.test(modal),
  'ResultTray position'
);
check(
  'the gallery is padded clear of the dock, measured rather than guessed',
  /ResizeObserver/.test(modal) &&
    /setDockHeight\(el\.offsetHeight\)/.test(modal) &&
    /paddingBottom: dockHeight \+ 16/.test(modal),
  'dock clearance'
);
check(
  'a stray click on the backdrop does not close the studio',
  !/fixed inset-0[\s\S]{0,400}?onClick=\{\(\) => setIsAIImageModalOpen\(false\)\}/.test(modal),
  'backdrop dismissal'
);
check(
  'and Escape still does, so the dialog is not mouse-only',
  /*
   * Multi-line on purpose: the binding is now three conditions across three lines (`!event.defaultPrevented` and
   * `!isAGuideOpen()` joined `event.key === 'Escape'`), and the old `[^\n]{0,80}` could only ever have matched a
   * one-liner. Scanning for the two halves inside the same listener reads the intent — the key is Escape, and what it
   * does is close the studio — without pinning the formatting of a guard that may legitimately grow again.
   */
  /event\.key === 'Escape'[\s\S]{0,240}?setIsAIImageModalOpen\(false\)/.test(stripComments(modal)),
  'Escape binding'
);
check(
  'the header names the studio and holds the only close',
  /*
   * The name is "AI Image Generator" now — the same words as the Tools card that opens it, so the card and the thing
   * it opens agree, and "Studio" is left to the internal `AIImageModal` filename rather than the interface. The close
   * button drops " Studio" with it: the other three tools label theirs `Close`, and a label that says more than its
   * three siblings do is a label that will drift.
   */
  /AI Image Generator<\/h2>/.test(modal) && /aria-label="Close"/.test(modal),
  'header'
);

/* ── 9. the modal keeps its promise about provenance ────────────────────────────────── */

check(
  'an imported picture is labelled as imported',
  /sourceLabel/.test(modal) || /'Imported'/.test(modal),
  'import label'
);
check(
  'the receipt is the same composer the generators use',
  /composePrompt\(\{/.test(modal) && /composed\.full/.test(modal),
  'composed.full'
);

/* ── 9b. a style reference picture travels only when the engine can read it ─────────── */

/*
 * "Restyle this picture" puts the picture in the style-reference slot, but only Gemini receives the picture itself.
 * The studio must not ask the model to match a picture it never got: the prompt clause and the inline picture both
 * follow `referenceActive`, and a set reference on any other model is shown as an amber warning with a way to
 * Options. Options disables its reference buttons when Gemini is not the model and says why. An unreadable
 * reference fails loudly instead of silently dropping the picture.
 */
/*
 * These checks read the raw files on purpose. `stripComments` treats the glob in `accept="image/*"` as the
 * start of a block comment and eats the Options sheet down to the next closing marker, so the stripped copy
 * has no reference controls left in it. The strings below are unique enough that a comment cannot satisfy
 * them by accident.
 */
const promptBuilder = read('src/utils/aiPromptBuilder.ts');
check(
  'a reference picture is active only when Gemini is the model',
  /const referenceActive = Boolean\(referenceSrc\) && cloudModel === 'gemini'/.test(modal),
  'referenceActive'
);
check(
  'the prompt clause follows the same active state',
  (modal.match(/referenceStyle: referenceActive/g) ?? []).length >= 2 && /if \(input\.referenceStyle\)/.test(promptBuilder),
  'referenceStyle'
);
check(
  'only the active reference picture is sent to the generator',
  /referenceImage: referenceActive \? referenceSrc \?\? undefined : undefined/.test(modal) &&
    /inlineData: referencePart/.test(styles) &&
    /referenceImagePart\(options\.referenceImage\)/.test(styles),
  'referenceImage'
);
const refBannerStart = modal.indexOf('referenceSrc && !referenceActive');
const refBanner = refBannerStart === -1 ? '' : modal.slice(refBannerStart, refBannerStart + 1100);
check(
  'a reference that will not travel shows an amber warning banner with Open Options',
  refBannerStart !== -1 &&
    /role="status"/.test(refBanner) &&
    /Style reference picture is ignored: only the Gemini Cloud model uses it\./.test(refBanner) &&
    /Open Options/.test(refBanner) &&
    /setOptionsOpen\(true\)/.test(refBanner),
  'reference warning banner'
);
check(
  'Options receives Gemini as the only reference-capable model',
  /referenceSupported=\{cloudModel === 'gemini'\}/.test(modal) &&
    /aria-disabled=\{!referenceSupported\}/.test(options) &&
    /disabled=\{!referenceSupported\}/.test(options),
  'referenceSupported'
);
check(
  'Options says a reference is ignored on another engine and offers Clear',
  /referenceSrc && !referenceSupported/.test(options) &&
    /The reference picture is ignored with this engine\. Only Gemini uses a reference picture\./.test(options) &&
    /referenceSrc \? 'Replace reference' : 'Add reference image'/.test(options) &&
    /onClick=\{onClearReference\}/.test(options),
  'Options reference note'
);
check(
  'an unreadable reference fails loudly and the studio explains it',
  /throw new Error\('REFERENCE_UNREADABLE'\)/.test(styles) &&
    /if \(!src\) return null;/.test(styles) &&
    /code === 'REFERENCE_UNREADABLE'/.test(modal) &&
    /could not be read/.test(modal),
  'REFERENCE_UNREADABLE'
);

/* ── 10. every Tools-card tone is legible in the dark ───────────────────────────────── */

/*
 * `check:dark` scans `text-[#hex]` utilities in `.tsx`, which means it cannot see a colour that reaches the DOM
 * through a data table. `TONES` is exactly that shape: `text-[#9f2948]` lives in a value, not in a className literal,
 * so a tone can ship with no dark rule at all and the gate stays green. That is how the rose card went out at 2.26:1
 * — the fourth tone arrived after the three that had rules, and nothing connected the two facts.
 *
 * So the palette is read from the component and the rules from the stylesheet, and each tone is asked for what its
 * siblings already have: a dark ground override, a dark hover, and a dark title colour that clears AA on the card's
 * night ground. Contrast is measured rather than eyeballed, because a hex that *looks* pale is not a measurement.
 */
{
  const tonesSource = stripComments(read('src/components/sidebar/SidebarTools.tsx'));
  const tonesBlock = tonesSource.slice(tonesSource.indexOf('const TONES'), tonesSource.indexOf('};', tonesSource.indexOf('const TONES')));
  const toneEntries = [...tonesBlock.matchAll(/^\s{2}(\w+):\s*\{([\s\S]*?)\n\s{2}\}/gm)].map((m) => ({
    name: m[1],
    title: (m[2].match(/title:\s*'text-\[#([0-9a-fA-F]{6})\]'/) || [])[1],
  }));
  check('the Tools cards are read from their palette, all of them', toneEntries.length === 4 && toneEntries.every((t) => t.title), `${toneEntries.length} tones`);
  check(
    'and the palette still names rose, the one that shipped broken',
    toneEntries.some((t) => t.name === 'rose'),
    toneEntries.map((t) => t.name).join(', ')
  );

  const css = stripComments(read('src/index.css'));
  /** The banner's night ground — what every tool title has to be read against. */
  const GROUND = '#1c1d24';
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lum = (h) =>
    hex(h)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  for (const tone of toneEntries) {
    const base = new RegExp(`html\\.dark \\.sp-tool-banner\\[data-tone='${tone.name}'\\]\\s*\\{`).test(css);
    const hover = new RegExp(`html\\.dark \\.sp-tool-banner\\[data-tone='${tone.name}'\\]:hover\\s*\\{`).test(css);
    const titleRule = new RegExp(
      `html\\.dark \\.sp-tool-banner\\[data-tone='${tone.name}'\\] \\.sp-tool-banner__title\\s*\\{\\s*color:\\s*(#[0-9a-fA-F]{6})`
    ).exec(css);
    check(`the ${tone.name} card has a dark border`, base, `${tone.name} base rule`);
    check(`the ${tone.name} card has a dark hover`, hover, `${tone.name} hover rule`);
    check(
      `the ${tone.name} title clears AA on the night ground`,
      Boolean(titleRule) && contrast(titleRule[1], GROUND) >= 4.5,
      titleRule ? `${titleRule[1]} on ${GROUND} = ${contrast(titleRule[1], GROUND).toFixed(2)}:1` : 'no dark title colour'
    );
  }
}

/* ── report ─────────────────────────────────────────────────────────────────────────── */

if (failures.length > 0) {
  console.log(`\n${failures.length} of ${passed + failures.length} studio checks failed:\n`);
  for (const failure of failures) console.log(' FAIL', failure);
  process.exit(1);
}
console.log(`All ${passed} studio checks passed.`);
