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
import { readFileSync, readdirSync } from 'node:fs';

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

/* ── report ─────────────────────────────────────────────────────────────────────────── */
if (failures.length) {
  console.log(`\n${failures.length} modal check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}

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
  const unscrollable = overlays.filter(
    (file) => !/overflow-y-auto|overflow-auto/.test(readFileSync(file, 'utf8'))
  );
  check('every modal has a scrolling region inside its cap', unscrollable.length === 0, unscrollable.join(', '));
}


console.log(`Modals: ${passed} checks passed — Merge & Print follows Tarpapel and Collage.`);
