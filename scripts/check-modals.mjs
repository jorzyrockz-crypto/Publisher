/**
 * The modals have to look like they belong to the studio.
 *
 * `TarpapelModal` and `CollageModal` set the language: a 58 px header with a tinted icon tile, a rail beside a
 * stage, a footer that never moves, `#5c4bb8` for the primary action, `#efeafd` for the secondary, `#e5e9ee`
 * hairlines, `text-[10.5px]` labels. `BulkCertificateModal` was built outside that language — a rose-and-grey
 * three-tab card that read like a different application — and was rebuilt to match.
 *
 * This gate holds the rebuild in place. It is deliberately about *tokens and structure*, not pixels: nobody can
 * assert a modal "feels right", but a modal that abandons the palette or grows a second source of truth for the
 * sheet layout is measurable, and both were true before.
 *
 *   npm run check:modals
 */
import { readFileSync } from 'node:fs';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};
const read = (path) => readFileSync(path, 'utf8');

const bulk = read('src/components/modals/BulkCertificateModal.tsx');
// Gates read usage, not prose: the file *explains* the greedy pattern in a comment, and a naive regex over the
// whole file would fail on the explanation of the bug rather than on the bug.
const bulkCode = bulk.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
// Everything outside the one helper that is allowed to name the numbers.
const bulkOutsideImposition = bulkCode.replace(/const imposition = [\s\S]*?\n\};\n/, '');
const tarpapel = read('src/components/modals/TarpapelModal.tsx');
const collage = read('src/components/modals/CollageModal.tsx');

/* ── the shared frame ────────────────────────────────────────────────────────────────── */
for (const [name, source] of [
  ['Tarpapel', tarpapel],
  ['Collage', collage],
  ['Bulk Certificates', bulk],
]) {
  check(`${name} is a full-screen dialog`, /fixed inset-0/.test(source));
  check(`${name} dims and blurs the page behind it`, /backdrop-blur/.test(source));
  check(`${name} closes on a backdrop click`, /onClick=\{\(\) => set\w+\(false\)\}/.test(source));
  check(`${name} uses the studio's card radius`, /rounded-2xl|rounded-\[15px\]/.test(source));
}

/* ── the palette ────────────────────────────────────────────────────────────────────── */
// The primary action is #5c4bb8 everywhere; #6e56cf is the interactive accent and appears on tiles and chips.
check(
  'the bulk modal uses the studio primary, not a colour of its own',
  bulk.includes('#5c4bb8'),
  'Tarpapel and Collage both use it for the primary action'
);
check(
  'the bulk modal uses the hover state that goes with it',
  bulk.includes('#4c3d9e'),
  'a primary without its own hover is a dead-looking button'
);
check(
  'the secondary action uses the lilac fill',
  bulk.includes('#efeafd') && bulk.includes('#4a3f9e'),
  'Add as pages / Use this list are secondary to Export'
);
check(
  'hairlines are the studio grey',
  bulk.includes('#e5e9ee') && bulk.includes('#eef1f5'),
  ''
);
check(
  'labels use the same type scale as the other modals',
  bulk.includes('text-[10.5px]') && bulk.includes('text-[11.5px]'),
  ''
);
// The old modal was rose: #be123c / #f43f5e / rose-50 and a background gradient. None of it is house style.
check(
  'the bulk modal has no rose theme left',
  !/bg-gradient-to-r from-rose|rose-700|rose-500|text-rose-/.test(bulk),
  'the rose header was the loudest thing making it feel like another app'
);
check(
  'the bulk modal went through the house tokens, not ad-hoc colours',
  !/bg-rose-6|bg-slate-950\/45/.test(bulk),
  ''
);

/* ── the structure the other two share ──────────────────────────────────────────────── */
check(
  'the header is a 58 px bar with a tinted icon tile',
  /h-\[58px\]/.test(bulk) && /rounded-xl bg-\[#efeafd\] text-\[#5c4bb8\]/.test(bulk),
  'TarpapelModal and CollageModal both open this way'
);
check(
  'the footer never moves and holds the final actions',
  /h-\[58px\][^>]*border-t/.test(bulk) && /Export PDF/.test(bulk),
  ''
);
check(
  'the layout is a rail beside a stage, not one long column',
  /md:w-\[340px\]/.test(bulk) && /md:flex-row/.test(bulk),
  'a single scrolling column is what made the first version read as a form'
);

/* ── one source of truth for the sheet ──────────────────────────────────────────────── */
// The first version drew its preview grid from the preset and computed the export grid from the preset *and*
// the paper, in two places. That is the bug a teacher notices on paper, so the imposition is now one function.
// The numbers have to come from one place. `imposition()` returns them once; the preview reads `cols` into its
// grid template and the exporter reads the same `cols` into its slot maths. A local `const exportCols = …` is a
// second source of truth even when it happens to agree today, so any new cols-or-rows literal is a failure.
check(
  'the preview and the export share one imposition',
  /const imposition = \(preset: Preset, portrait: boolean\)/.test(bulk) &&
    (bulk.match(/const \{ cols, rows: rowsPerSheet \} = imposition\(preset, portrait\)/g) || []).length === 1,
  'the numbers must arrive by one call'
);
check(
  'no second derivation of columns or rows exists',
  (bulkCode.match(/\b(?:exportCols|exportRows|colsPerSheet|rowsPerSheet)\b/g) || []).every(
    (token) => token === 'rowsPerSheet'
  ) && (bulkOutsideImposition.match(/const \w*[Cc]ols\w* =/g) || []).length === 0,
  'the old modal derived the sheet twice and the two disagreed'
);
check(
  'the preview grid and the exporter both consume cols',
  /gridTemplateColumns: `repeat\(\$\{cols\}/.test(bulkCode) &&
    /const col = slot % cols/.test(bulkCode),
  ''
);
check(
  'the preview grid is drawn from those numbers',
  /gridTemplateColumns: `repeat\(\$\{cols\}, minmax\(0, 1fr\)\)`/.test(bulk) &&
    /gridTemplateRows: `repeat\(\$\{rowsPerSheet\}, minmax\(0, 1fr\)\)`/.test(bulk),
  ''
);

/* ── what the box says is what prints ──────────────────────────────────────────────── */
// The recipient box used to only update `raw` on change and parse on blur. Paste thirty names, press Next, and
// the modal exported the three demonstration names — no warning, no error, just the wrong certificates. That is
// the worst kind of bug here because the result looks plausible on paper.
check(
  'the recipient box parses as you type, not on blur',
  /onChange=\{\(event\) => ingest\(event\.target\.value\)\}/.test(bulkCode) &&
    !/onChange=\{\(event\) => setRaw\(/.test(bulkCode),
  'a stale row list behind a current textarea is how the demo names got exported'
);
check(
  'the count in the header comes from the parsed rows',
  /const active = rows\.filter/.test(bulkCode) && /\$\{active\.length\}/.test(bulk),
  'the chip must report what will print, not what the default state held'
);
check(
  're-parsing keeps a column mapping chosen by hand',
  /setMapping\(\(previous\) => \{/.test(bulkCode) && /if \(!next\[key\]\) next\[key\] = column/.test(bulkCode),
  'fixing a typo in the list must not silently unmap the name column'
);

/* ── the placeholder bug stays fixed ────────────────────────────────────────────────── */
// `[^}]+` is greedy: it swallowed the padding, so `{{ name }}` produced the tag "name " and never matched the
// mapping key "name". One pattern is used for both detection and substitution, and it starts and ends on a
// non-space character.
check(
  'placeholder detection and substitution share one pattern',
  (bulk.match(/PLACEHOLDER/g) || []).length >= 3,
  ''
);
check(
  'the placeholder pattern cannot swallow its own padding',
  /const PLACEHOLDER = \/\{\{\\s\*\(\[\^}\\s\]/.test(bulk),
  'the greedy capture is what blanked spaced placeholders'
);
check(
  'spaced and unspaced placeholders both resolve',
  !/\[\^}\]\+/.test(bulkCode),
  '`[^}]+` reintroduces the trailing-space key'
);

/* ── it still does the job ──────────────────────────────────────────────────────────── */
for (const [label, pattern] of [
  ['paste or import recipients', /parseRecipients/],
  ['auto-map name-like fields', /name\|recipient\/i/],
  ['edit a row', /aria-label=\{`Row \$\{rowIndex \+ 1\}/],
  ['choose per-sheet count', /PRESETS\.map/],
  ['export a PDF', /new jsPDF/],
  ['add editable pages', /setProject\(/],
]) {
  check(`the bulk modal can ${label}`, pattern.test(bulk), label);
}
check(
  'the export still yields to the frame so Cancel stays live',
  /setTimeout\(resolve, 0\)/.test(bulk) && /cancelRef\.current = true/.test(bulk),
  'a long run that blocks the thread cannot be cancelled'
);

/* ── report ─────────────────────────────────────────────────────────────────────────── */
if (failures.length) {
  console.log(`\n${failures.length} modal check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`Modals: ${passed} checks passed — Bulk Certificates follows Tarpapel and Collage.`);
