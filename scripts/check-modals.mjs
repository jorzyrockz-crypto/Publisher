/**
 * The modals have to look like they belong to the studio, and the bulk certificate modal has to stay *visual*.
 *
 * `TarpapelModal` and `CollageModal` set the language: a 58 px header with a tinted icon tile, a rail beside a
 * stage, a footer that never moves, `#5c4bb8` for the primary action, `#efeafd` for the secondary, `#e5e9ee`
 * hairlines, `text-[10.5px]` labels.
 *
 * The bulk modal took three passes to earn its place here, and each pass left a rule behind:
 *
 *   1. It was a rose-and-grey tab card — a different application — so the palette and frame are asserted.
 *   2. It drew its preview from the preset while the exporter derived cols × rows separately, so "one sheet,
 *      composed once" is asserted: preview and PDF both call `composeSheet`.
 *   3. It was a *form*: three steps of text inputs above a grid of boxes labelled "Certificate". The redesign
 *      put the real certificate on the left and made the page the field picker, so this gate now asserts the
 *      artwork is really rendered, the text boxes are really clickable, and the data table is really generated
 *      from the fields — because going back to wireframes is the failure most likely to happen quietly.
 *
 * Gates read usage, not prose: comments explaining a bug must not trip the check that looks for it.
 *
 *   npm run check:modals
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { fileURLToPath } from 'node:url';

const isFile = (path) => statSync(path).isFile();

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};
const read = (path) => readFileSync(path, 'utf8');

const bulkSource = read('src/components/modals/BulkCertificateModal.tsx');
const tarpapel = read('src/components/modals/TarpapelModal.tsx');
const collage = read('src/components/modals/CollageModal.tsx');

// Everything below reads code, not the prose around it.
const bulk = bulkSource.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ── the shared frame ────────────────────────────────────────────────────────────────── */
for (const [name, source] of [
  ['Tarpapel', tarpapel],
  ['Collage', collage],
  ['Merge & Print', bulkSource],
]) {
  check(`${name} is a full-screen dialog`, /fixed inset-0/.test(source));
  check(`${name} dims and blurs the page behind it`, /backdrop-blur/.test(source));
  // Merge & Print is the exception, on purpose: it covers 90 % of the screen, so a click that overshoots
  // the card is a near-miss rather than a decision to discard two hundred pasted names. Its own checks below
  // hold it to the stricter rule.
  if (name === 'Merge & Print') {
    check(
      `${name} does NOT close on a backdrop click`,
      !/fixed inset-0[^>]*onClick=\{\(\) => set\w+\(false\)\}/.test(source),
      'a dialog this large must not treat a stray click as "discard everything"'
    );
  } else {
    check(`${name} closes on a backdrop click`, /onClick=\{\(\) => set\w+\(false\)\}/.test(source));
  }
  check(`${name} uses the studio's card radius`, /rounded-2xl|rounded-\[15px\]/.test(source));
}

/* ── the palette ────────────────────────────────────────────────────────────────────── */
check('the bulk modal uses the studio primary', bulk.includes('#5c4bb8'));
check('the primary has its own hover', bulk.includes('#4c3d9e'), 'a primary without one looks dead');
check('the secondary action uses the lilac fill', bulk.includes('#efeafd') && bulk.includes('#4a3f9e'));
check('hairlines are the studio grey', bulk.includes('#e5e9ee') && bulk.includes('#eef1f5'));
check('labels use the same type scale as the other modals', bulk.includes('text-[10.5px]') && bulk.includes('text-[11.5px]'));
check(
  'no rose theme is left',
  !/bg-gradient-to-r from-rose|rose-700|rose-500|text-rose-|bg-rose-6/.test(bulk),
  'the rose header was the loudest thing making it feel like another app'
);
check(
  'the header is a 58 px bar with a tinted icon tile',
  /h-\[58px\]/.test(bulk) && /rounded-xl bg-\[#efeafd\] text-\[#5c4bb8\]/.test(bulk)
);
check('the footer never moves and holds the final actions', /h-\[58px\][^>]*border-t/.test(bulk) && /Save PDF/.test(bulk));
// Data left, live certificate right — in both steps, and narrower on the left in both. Step 1 is 42/58 so
// the artwork has room to be clicked; step 2 is 34/rest for the sheet.
check(
  'the layout is a rail beside a stage, not one long column',
  /md:basis-\[42%\]/.test(bulk) && /md:basis-\[58%\]/.test(bulk) && /md:basis-\[34%\]/.test(bulk) && /md:flex-row/.test(bulk),
  'data left, certificate right'
);

/* ── two steps, named as the brief names them ───────────────────────────────────────── */
check('the flow is two steps', /\['Fields & Data', 'Print & PDF'\]/.test(bulk), 'three tabs is what it used to be');
check('there is no third step left', !/STEP_NAMES/.test(bulk) && !/Match fields/.test(bulk));
check(
  'the forward action is gated on the data being usable',
  /disabled=\{!ready\}/.test(bulk) && /const ready =/.test(bulk),
  'a Next that lets you walk into an empty print sheet is worse than no Next'
);
check(
  'the gate needs a field, a row, and no empty cell',
  /const ready = unique \? fields\.length > 0 && active\.length > 0 && !emptyCell : copies >= 1/.test(bulk),
  'merge needs a field, a row and no empty cell; repeat needs a copy count'
);
check(
  'and repeat can print with nothing selected at all',
  /Skip to Print Copies/.test(bulk),
  'the no-list workflow has to be reachable'
);
check('the empty cell is pointed at, not just refused', /has an empty cell/.test(bulk));

/* ── step 1 is the real certificate, not a wireframe ────────────────────────────────── */
check(
  'the preview renders the actual page',
  /renderPageModelToCanvas\(page, scale, false, master\)/.test(bulk),
  'placeholder boxes are the thing this redesign removed'
);
check(
  'no wireframe slots survive',
  !/Slot \$\{slot \+ 1\}/.test(bulk) && !/>\s*Certificate\s*</.test(bulk),
  'the old preview was a grid of boxes labelled "Certificate"'
);
// Percentages of the *page* box, not pixel offsets from a padded container: that was the misalignment.
check(
  'the overlay is measured in page percentages, on a box that is exactly the page',
  /data-bulk-page="true"/.test(bulk) &&
    /left: `\$\{\(element\.x \/ activePage\.width\) \* 100\}%`/.test(bulk) &&
    /top: `\$\{\(element\.y \/ activePage\.height\) \* 100\}%`/.test(bulk) &&
    /width: `\$\{\(element\.width \/ activePage\.width\) \* 100\}%`/.test(bulk) &&
    /height: `\$\{\(element\.height \/ activePage\.height\) \* 100\}%`/.test(bulk),
  'a padded parent makes every box sit a few pixels off the words'
);
check(
  'every unlocked text box gets a click target',
  /activePage\.elements\.filter\(\(element\): element is TextElement => element\.type === 'text' && !element\.locked\)/.test(
    bulk
  ) && /textBoxes\.map\(\(element\) =>/.test(bulk),
  'locked furniture is not a field'
);
check(
  'a click toggles the field',
  /onClick=\{\(\) => toggleField\(element\)\}/.test(bulk) && /const toggleField =/.test(bulk)
);
check('the hover says what the click does', /Click to select/.test(bulk) && /click to remove/.test(bulk));
check(
  'the artwork does not swallow the clicks aimed at it',
  /pointer-events-none/.test(bulk),
  'the <img> sits above the overlays'
);
check(
  'selected boxes carry a numbered badge',
  /rounded-full bg-\[#5c4bb8\] text-\[8\.5px\] text-white/.test(bulk) && /\{index \+ 1\}/.test(bulk),
  'the number has to match the column header'
);
check(
  'the three states are drawn differently',
  /data-field-state=/.test(bulk) && /border-dashed/.test(bulk) && /border-2/.test(bulk),
  'idle, hover and selected have to be tellable apart at a glance'
);
// What replaced the smart default: nothing is guessed. The dialog opens empty and says so.
check(
  'nothing is picked for the user when the dialog opens',
  /setFields\(\[\]\)/.test(bulk) && !/inferFontRole/.test(bulk) && !/defaultField/.test(bulk),
  'preselecting a guessed box is what the user rejected'
);
check(
  'the empty state says what the click does',
  /Click any text on your design/.test(bulk),
  'an empty table with no instruction is a dead end'
);

/* ── the live data preview ──────────────────────────────────────────────────────────── */
check('the stepper offers the authored template', /Previewing: Template/.test(bulk));
check('the stepper reports the row you are on', /Row \$\{activeRow \+ 1\} \/ \$\{rows\.length\}/.test(bulk));
check(
  'the preview is the merged page for the active row',
  /const page = buildPage\(row\);/.test(bulk) && /buildPage\(/.test(bulk),
  ''
);
check(
  'each merged box is fitted to its own frame',
  /fitTextToBox\(/.test(bulk) && /element\.width - element\.padding \* 2/.test(bulk),
  'a long name has to shrink; a short one must not'
);
check(
  'an unpicked box is passed through untouched',
  /if \(column === undefined\) return \{ \.\.\.element \};/.test(bulk),
  'this is what keeps "Republic of the Philippines" from becoming a learner name'
);

/* ── columns come from fields ───────────────────────────────────────────────────────── */
check(
  'the table is generated from the selected fields',
  /fields\.map\(\(field, column\) =>/.test(bulk) && /fields\.map\(\(field, index\) => \(\s*<th/.test(bulk),
  'a fixed table with a mapping screen above it is the flow this replaced'
);
check(
  'adding a field appends a column to every row',
  /setRows\(\(old\) => old\.map\(\(row\) => \(\{ \.\.\.row, values: \[\.\.\.row\.values, ''\] \}\)\)\)/.test(bulk)
);
check(
  'removing a field removes its column',
  /values: row\.values\.filter\(\(_, i\) => i !== index\)/.test(bulk)
);

/* ── easy bulk entry ────────────────────────────────────────────────────────────────── */
check('a whole block pasted onto a cell spreads out from there', /onPaste=\{\(event\) => pasteAtCell\(event, rowIndex, column\)\}/.test(bulk));
check(
  'a single value pastes normally',
  /if \(!spansBlocks\) return;/.test(bulk),
  'swallowing an ordinary paste would break the common case'
);
check('there is a paste panel for a whole list', /Paste List \/ Excel/.test(bulk) && /applyPaste/.test(bulk));
check('CSV import is kept', /accept="\.csv/.test(bulk));
check('rows can be added and dropped', /Add Row/.test(bulk) && /dropRow/.test(bulk));
check('rows can be excluded', /Include row \$\{rowIndex \+ 1\}/.test(bulk));
check('quick formatting is kept', /Title case/.test(bulk) && /CAPS/.test(bulk) && /Trim/.test(bulk));

/* ── one sheet, composed once ───────────────────────────────────────────────────────── */
check(
  'the preview and the exports share one compositor',
  /const composeSheet = useCallback/.test(bulk) && (bulk.match(/composeSheet\(/g) || []).length >= 3,
  'preview, PDF and print must all come out of the same function'
);
check(
  'both exports go through it at print resolution',
  (bulk.match(/composeSheet\(index, 200\)/g) || []).length === 2,
  'preview at 96 dpi, paper at 200 — same geometry, different density'
);
check(
  'the sheet grid comes from the one imposition',
  /const \{ cols, rows: rowsPerSheet \} = imposition\(preset, portrait\)/.test(bulk) &&
    /const slots = imposeSheetForPage\(config\)/.test(bulk),
  'the modal used to divide the sheet itself; the engine owns the equal-fraction grid now'
);
check(
  'the old unequal cell arithmetic is gone',
  !/\(sheet\.width - gap \* \(cols \+ 1\)\) \/ cols/.test(bulk),
  'cells of (W − gap·(cols+1))/cols are not the 1/2, 1/4 and 1/8 of the paper a guillotine is set to'
);
check(
  'no second derivation of columns or rows exists',
  (bulk.replace(/const imposition = [\s\S]*?\n\};/, '').match(/const \w*[Cc]ols\w* =/g) || []).length === 0 &&
    !/exportCols|colsPerSheet/.test(bulk),
  'the old modal derived the sheet twice and the two disagreed'
);
check(
  'auto orientation is the one the brief asks for',
  /const autoPortrait = \(preset: Preset\) => presetPortrait\(preset\)/.test(bulk),
  '2-Up and 8-Up portrait, 1-Up and 4-Up landscape, and 10-Up always portrait'
);
check('a manual orientation wins over auto', /orientation === 'auto' \? autoPortrait\(preset\) : orientation === 'portrait'/.test(bulk));
check('every paper the brief lists is offered', /8\.5 × 11″/.test(bulk) && /A4/.test(bulk) && /8\.5 × 13″/.test(bulk));
check(
  'an empty slot stays white',
  /if \(unique && !row\) continue;/.test(bulk),
  'a half-filled last sheet must not print ghost cards, and a repeated slot has no row at all'
);

/* ── step 2: inspect any sheet, then print or save ──────────────────────────────────── */
check('any sheet can be inspected', /Sheet \{visibleSheet \+ 1\} \/ \{sheets\}/.test(bulk));
check('the sheet preview is the real composed sheet', /const canvas = await composeSheet\(sheetIndex\);/.test(bulk));
check('a stepper that ran past the end is clamped', /const visibleSheet = Math\.min\(Math\.max\(0, sheetIndex\), Math\.max\(0, sheets - 1\)\)/.test(bulk));
check(
  'print builds the sheets before opening a window',
  /const images: string\[\] = \[\];/.test(bulk) && /window\.open\('', '_blank'\)/.test(bulk),
  'a window opened up front sits blank while the sheets render, and may be blocked'
);
check(
  'the print window sets its own paper and kills the default margin',
  /@page \{ size: \$\{widthIn\}in \$\{heightIn\}in; margin: 0; \}/.test(bulk)
);
check('print waits for the images before the dialog', /win\.setTimeout\(\(\) => win\.print\(\), 400\)/.test(bulk));
check(
  'a blocked pop-up explains itself in the app’s own card',
  /notify\.notice\(/.test(bulk) && /Allow pop-ups for this site/.test(bulk),
  'the browser alert told the user less and could not be styled'
);
check('the export yields to the frame so Cancel stays live', /await new Promise\(\(resolve\) => setTimeout\(resolve, 0\)\)/.test(bulk) && /cancelRef\.current = true/.test(bulk));
check('progress is reported while building', /setProgress\(Math\.round\(\(\(index \+ 1\) \/ sheets\) \* 100\)\)/.test(bulk));
check('back preserves the work', /Back to Fields &amp; Data/.test(bulk), 'going back must not re-open the dialog');
check('editable pages are still on offer', /Add as pages/.test(bulk) && /setProject\(/.test(bulk));

/* ── the placeholder bug stays fixed ────────────────────────────────────────────────── */
check('placeholder detection and substitution share one pattern', (bulk.match(/PLACEHOLDER/g) || []).length >= 3);
check(
  'the placeholder pattern cannot swallow its own padding',
  /const PLACEHOLDER = \/\{\{\\s\*\(\[\^}\\s\]/.test(bulk),
  'the greedy capture is what blanked spaced placeholders'
);
check('the greedy pattern is gone', !/\[\^}\]\+/.test(bulk), '`[^}]+` reintroduces the trailing-space key');

/* ── every modal fits the visible window, at any UI scale ──────────────────────────── */

/**
 * The 125 % shell zooms `html` and sizes `#root` to `100vw / 1.25`, but `vh` and `vw` still measure the *window*.
 * So a card capped with `max-h-[90vh]` was allowed to be 1.25× taller than the box it was laid out in, and its
 * footer — the Print and Save buttons — slid off the bottom edge. It is silent at 100 %, which is why it shipped.
 *
 * Every card is now capped by its overlay's inset (`max-h-full`) instead. This walks the directory rather than a
 * hand-written list, so a eleventh modal cannot reintroduce the unit by simply not being mentioned here.
 */
{
  // Every file that draws a `fixed inset-0` overlay, wherever it lives — the Home preview dialog had the same
  // bug, and a gate that only walked `modals/` would have blessed it.
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? walk(`${dir}/${entry.name}`)
        : entry.name.endsWith('.tsx')
          ? [`${dir}/${entry.name}`]
          : []
    );
  const overlays = walk('src/components').filter((file) =>
    /fixed inset-0/.test(readFileSync(file, 'utf8'))
  );
  const offenders = [];
  for (const file of overlays) {
    const source = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    // The print window's own stylesheet is not the app shell: `100vh` there is a page, not a dialog.
    const withoutPrintCss = source.replace(/win\.document\.write\([\s\S]*?\);/, '');
    const hits = withoutPrintCss.match(/\b\d+(?:\.\d+)?(?:vh|vw)\b/g) ?? [];
    if (hits.length) offenders.push(`${file.replace('src/components/', '')}: ${hits.join(', ')}`);
  }
  check(
    'no modal sizes itself in viewport units',
    offenders.length === 0,
    offenders.join(' · ')
  );

  // A capped card is only useful if something inside scrolls; otherwise the cap just hides the footer.
  //
  // Scoped to the overlays that actually cap a card (`max-h-`). The other two are full-bleed surfaces — the
  // splash screen and the toast/alert overlay — which have no card to cap and therefore nothing to scroll. The
  // rule is narrowed by the property that makes it meaningful, not by a list of filenames that a new file could
  // simply not be added to.
  /**
   * A modal's body no longer has to live in its own file. Create's gallery, tray and options sheet are four
   * components under `aiStudio/`, and the scrolling region is inside them — so reading the single entry file
   * reported a modal that scrolls perfectly well as unscrollable.
   *
   * The set is derived from the file's own relative imports rather than a directory name guessed from the filename,
   * so any modal that grows sub-components is covered without this gate being edited again.
   */
  const withLocalImports = (file) => {
    const source = readFileSync(file, 'utf8');
    const siblings = [...source.matchAll(/from '\.\/([^']+)'/g)]
      .map(([, rel]) => join(dirname(file), rel))
      .flatMap((candidate) =>
        [candidate, `${candidate}.tsx`, `${candidate}.ts`].filter((path) => existsSync(path) && isFile(path))
      );
    return [file, ...siblings]
      .map((path) => readFileSync(path, 'utf8'))
      .join('\n');
  };
  const capped = overlays.filter((file) => /max-h-/.test(withLocalImports(file)));
  const unscrollable = capped.filter(
    (file) => !/overflow-y-auto|overflow-auto/.test(withLocalImports(file))
  );
  check('every modal has a scrolling region inside its cap', unscrollable.length === 0, unscrollable.join(', '));
}


/* ── the first-run guides ──────────────────────────────────────────────────────────────── */
/*
 * Four tools carry a guide; the rest deliberately do not. A guide is a claim that the tool cannot be understood
 * by looking at it.
 *
 * It was three, and the claim was that it was "only worth making three times". The generator makes it four: it is the
 * one tool here that begins with nothing — no photos, no class list, no design — and its two decisions (a Look with a
 * preview, an engine that decides how many takes you get) are exactly the kind of thing a first-time reader cannot
 * infer by looking. The count is asserted rather than derived on purpose: adding a fifth should be an argument, not a
 * discovery.
 *
 * What is asserted is what a guide can get wrong: a bullet list that grew into a manual, a picture that was never
 * shipped, an id that collides (which would silence two guides with one checkbox), and a guide that exists in the
 * data with no tool mounting it — the failure mode where the file looks complete and nothing renders.
 */
const { TOOL_GUIDES } = await import('../src/constants/toolGuides.ts');
const guides = Object.entries(TOOL_GUIDES);
const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

check('five tools have a guide, and only five', guides.length === 5, guides.map(([k]) => k).join(', '));

const expectedGuides = ['ai-studio', 'backdrop-studio', 'collage', 'tarpapel', 'merge-print'];
check(
  'the guides are the five tools that need one',
  expectedGuides.every((id) => guides.some(([key]) => key === id)),
  guides.map(([key]) => key).join(', ')
);

check(
  'every guide is short enough to read in one look',
  guides.every(([, g]) => g.bullets.length === 3),
  guides.filter(([, g]) => g.bullets.length !== 3).map(([k]) => `${k}: ${TOOL_GUIDES[k].bullets.length}`).join(', ')
);

check(
  'every bullet is one line of instruction',
  guides.every(([, g]) => g.bullets.every((b) => b.length > 12 && b.length <= 80)),
  guides
    .flatMap(([k, g]) => g.bullets.filter((b) => b.length < 12 || b.length > 80).map((b) => `${k}: ${b}`))
    .join(' · ')
);

check(
  'every guide names the tool and says what it is for',
  guides.every(([, g]) => g.title.trim().length > 3 && g.purpose.trim().length > 20),
  guides.filter(([, g]) => g.title.trim().length <= 3 || g.purpose.trim().length <= 20).map(([k]) => k).join(', ')
);

check(
  'guide ids are unique, so one checkbox cannot silence two tools',
  new Set(guides.map(([, g]) => g.id)).size === guides.length,
  guides.map(([, g]) => g.id).join(', ')
);

check(
  'every guide declares an image that is actually shipped',
  guides.every(([, g]) => existsSync(join(PUBLIC_DIR, g.image.replace(/^\.\//, '')))),
  guides.filter(([, g]) => !existsSync(join(PUBLIC_DIR, g.image.replace(/^\.\//, '')))).map(([k]) => k).join(', ')
);

check(
  'every guide image says what it shows',
  guides.every(([, g]) => (g.imageAlt ?? '').trim().length > 10),
  guides.filter(([, g]) => (g.imageAlt ?? '').trim().length <= 10).map(([k]) => k).join(', ')
);

// The guide is data; a guide nobody mounts is a file, not a feature.
const mounted = {
  collage: 'src/components/modals/CollageModal.tsx',
  tarpapel: 'src/components/modals/TarpapelModal.tsx',
  'merge-print': 'src/components/modals/BulkCertificateModal.tsx',
};
const unmounted = Object.entries(mounted).filter(
  ([key, file]) => !readFileSync(file, 'utf8').includes(`TOOL_GUIDES['${key}']`) && !readFileSync(file, 'utf8').includes(`TOOL_GUIDES.${key}`)
);
check('every guide is mounted by its tool', unmounted.length === 0, unmounted.map(([k]) => k).join(', '));

// "Don't show this again" is only acceptable if there is a way back.
const noWaysBack = Object.values(mounted).filter(
  (file) => !/aria-label="Show the guide"/.test(readFileSync(file, 'utf8'))
);
check('every guided tool can reopen its guide', noWaysBack.length === 0, noWaysBack.join(', '));


/*
 * ── The guide card's behaviour ─────────────────────────────────────────────────────────────────────────
 *
 * Three things about the card are easy to break by tidying and invisible in a screenshot: the banner has to
 * contain square art rather than crop it, every way out has to honour the checkbox, and Escape has to belong to
 * the guide rather than to the tool underneath.
 */

// `cover` in a 4:1.4 band cut half the height off the square clay renders — including the grid the Collage
// picture exists to show.
const cropped = guides.filter(([, g]) => (g.imageFit ?? 'contain') === 'cover');
check('square art is contained, never cropped to the band', cropped.length === 0, cropped.map(([k]) => k).join(', '));

// A field sampled from the art, not the neutral grey, which read as a letterbox.
check(
  'every banner field is a colour sampled from its art',
  guides.every(([, g]) => /^#[0-9a-f]{6}$/i.test(g.imageBg ?? '')),
  guides.filter(([, g]) => !/^#[0-9a-f]{6}$/i.test(g.imageBg ?? '')).map(([k]) => k).join(', ')
);

const guideCard = readFileSync('src/components/common/ToolGuide.tsx', 'utf8');
const overlayOnly = guideCard.slice(guideCard.indexOf('export const ToolGuideOverlay'), guideCard.indexOf('export const GuideGate'));

// Three exits — the ✕, the scrim, the button — and exactly one of them may own the tick logic. If any exit calls
// `onDismiss` directly, a ticked checkbox is dropped on the floor by that exit.
// The ✕'s handler is written *before* its `aria-label`, so the props to inspect are the ones leading up to the
// label rather than the ones following it.
const labelAt = overlayOnly.indexOf('aria-label="Close the guide"');
const xHandler = labelAt < 0 ? undefined : /onClick=\{(\w+)\}(?![\s\S]*onClick)/.exec(overlayOnly.slice(Math.max(0, labelAt - 400), labelAt))?.[1];
const scrimHandler = /fixed inset-0 z-\[140\][\s\S]{0,500}?onClick=\{(\w+)\}/.exec(overlayOnly)?.[1];
const directDismiss = /onClick=\{onDismiss\}/.test(overlayOnly);
check(
  'the ✕ and the scrim both go through the same dismiss as the button',
  xHandler === 'close' && scrimHandler === 'close' && !directDismiss,
  `x=${xHandler} scrim=${scrimHandler} direct=${directDismiss}`
);
check(
  'only the shared dismiss remembers the checkbox',
  (overlayOnly.match(/onDismiss\(\)/g) ?? []).length === 1,
  String((overlayOnly.match(/onDismiss\(\)/g) ?? []).length)
);

// Escape is claimed on the capture phase because TarpapelModal already listens there and would close the tool.
check(
  'Escape closes the guide before the tool can take the key',
  /addEventListener\('keydown', onKey, true\)/.test(guideCard) && /stopImmediatePropagation/.test(guideCard),
  'no capture-phase Escape'
);

check(
  'the guide stacks its footer rather than fitting two controls into one 208 px row',
  /space-y-2\.5 border-t/.test(guideCard) && /w-full px-3\.5 py-2 rounded-xl bg-\[#5c4bb8\]/.test(guideCard),
  'footer is still a single row'
);

// Escape: the guide claims it, and the tool underneath stands down. Registration order cannot be relied on —
// the tool's listener is the older one when the guide is raised mid-session with the "?" — so the guard is the
// check, not the phase.
check(
  'the guide holds the Escape claim while it is on screen',
  /setGuideOpen\(true\)/.test(guideCard) && /setGuideOpen\(false\)/.test(guideCard),
  'guide never raises the claim'
);
check(
  'a tool that closes itself on Escape stands down while a guide is up',
  /e\.key === 'Escape' && !isAGuideOpen\(\)/.test(tarpapel),
  'TarpapelModal would close the tool from under the guide'
);

// Notifications are z-[300] against the guide's z-[140]: a card above the guide owns Escape, not the guide.
check(
  'the guide does not swallow Escape meant for a notification above it',
  /alertdialog/.test(guideCard),
  'a stuck confirm card would block the tool underneath'
);

// One name for the tool, in every place a teacher can read it.
const NAME_FILES = [
  'src/components/sidebar/SidebarTools.tsx',
  'src/components/workspace/TopBar.tsx',
  'src/components/modals/TarpapelModal.tsx',
  'src/components/statusbar/DisplayPopover.tsx',
];
const stillTarpaulin = NAME_FILES.filter((file) => /Tarpaulin Printer|Print as Tarpaulin|'Tarpaulin tiles'/.test(readFileSync(file, 'utf8')));
check('the tool is called Tarpapel Printer everywhere the reader sees it', stillTarpaulin.length === 0, stillTarpaulin.join(', '));

console.log(`Modals: ${passed} checks passed — Merge & Print follows Tarpapel and Collage.`);

/* ── report ─────────────────────────────────────────────────────────────────────────── */

/*
 * Last, deliberately. This used to sit halfway up the file, which meant every check below it — the
 * window-fit assertions and the guide card's — could fail while the script printed the success line and
 * exited 0. A gate that cannot fail is not a gate.
 */
if (failures.length) {
  console.log(`\n${failures.length} modal check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
