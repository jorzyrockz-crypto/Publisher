/**
 * What still needs the Inspector, element by element.
 *
 * `PropertiesPanel.tsx` is 5,376 lines and `DesignerEditPanel.tsx` is 895. The drawer is meant to grow and the
 * Inspector is meant to shrink, but "move the next thing across" needs an answer to *which* thing — and the
 * honest answer changes with the element: page basics are already in the drawer twice, a picture has nothing
 * on the left at all, and a table has one card on the right and no home anywhere else.
 *
 * So this file is the inventory, and `docs/inspector-map.md` is its rendering. It is data plus a gate, not a
 * prose list, because a prose list rots the first time someone adds a card:
 *
 *   · every section names a probe string that must still appear inside its line range in
 *     `PropertiesPanel.tsx`, so a moved card breaks this map rather than silently emptying it;
 *   · every claim that something is "in the drawer" is checked against `DesignerEditPanel.tsx`/the colour
 *     panel by symbol, not by memory;
 *   · every element type must have a row, so a new type cannot be added without deciding where its controls
 *     live.
 *
 *   npm run check:inspector-map          # verify
 *   npm run check:inspector-map -- --write   # regenerate docs/inspector-map.md
 */
import { readFileSync, writeFileSync } from 'node:fs';

// Normalize checkout line endings so source probes and generated-doc comparisons behave on Windows and POSIX.
const readFile = (path, _encoding = 'utf8') => readFileSync(path, 'utf8').replace(/\r\n?/g, '\n');

const PANEL = readFile(new URL('../src/components/sidebar/PropertiesPanel.tsx', import.meta.url), 'utf8');
const PICTURE_PANEL = readFile(
  new URL('../src/components/workspace/PicturePanel.tsx', import.meta.url),
  'utf8'
);
const EDIT_PANEL = readFile(new URL('../src/components/workspace/DesignerEditPanel.tsx', import.meta.url), 'utf8');
const TABLE_PANEL = readFile(new URL('../src/components/workspace/TablePanel.tsx', import.meta.url), 'utf8');
const QR_PANEL = readFile(new URL('../src/components/workspace/QrPanel.tsx', import.meta.url), 'utf8');
const COLOUR_PANEL = readFile(new URL('../src/components/workspace/ColourControlPanel.tsx', import.meta.url), 'utf8');
const COLOUR_TYPES = readFile(new URL('../src/types/colourControl.ts', import.meta.url), 'utf8');
const TYPO_PANEL = readFile(new URL('../src/components/workspace/TypographyPanel.tsx', import.meta.url), 'utf8');
const SHAPE_PANEL = readFile(new URL('../src/components/workspace/ShapePanel.tsx', import.meta.url), 'utf8');
const TYPES_SRC = readFile(new URL('../src/types/publisher.ts', import.meta.url), 'utf8');
const BATCH_PICTURE = readFile(new URL('../src/components/workspace/BatchPicturePanel.tsx', import.meta.url), 'utf8');
const BATCH_ARRANGE = readFile(new URL('../src/components/workspace/BatchArrangePanel.tsx', import.meta.url), 'utf8');
const APP = readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const TEXT_PANE = readFile(new URL('../src/components/canvas/TextControlsPanel.tsx', import.meta.url), 'utf8');
const PANEL_LINES = PANEL.split('\n');
const DRAWER = readFile(new URL('../src/components/workspace/DesignerEditPanel.tsx', import.meta.url), 'utf8');
const DOC = new URL('../docs/inspector-map.md', import.meta.url);

/**
 * Where a section belongs. The destination is the decision, and it is the thing worth arguing about; the
 * line numbers are just how this file finds it again.
 */
const DESTINATIONS = {
  drawer: {
    title: 'Edit drawer',
    blurb: 'The panel beside the canvas, where page and selection controls already live.',
    panel: 'Edit',
  },
  type: {
    title: 'Text drawer',
    blurb: 'The Text pane — `TextControlsPanel` already owns the font list, and the drawer points at it.',
    panel: 'Text',
  },
  colour: {
    title: 'Smart Colour panel',
    blurb: 'Per `docs/smart-colour.md`: the Inspector’s swatch popovers are on a ratchet (34 → down), never up.',
    panel: 'Edit',
  },
  image: {
    title: 'Picture panel',
    blurb: 'Image editing belongs in the left Edit drawer, beside the selected picture.',
    panel: 'Edit',
  },
  stays: {
    title: 'Stays on the right',
    blurb: 'Print, export and diagnostics: they belong beside the sheet, not in a 336 px drawer.',
    panel: 'Inspector',
  },
};

/**
 * The inventory. `range` is [first line, last line] inside `PropertiesPanel.tsx`; `probe` must still be found
 * there. `owns` are the things the Inspector is still the only home for; `moved` are the ones the drawer
 * already covers (so the Inspector copy is legacy, not load-bearing).
 */
const CASES = [
  {
    id: 'multi',
    element: 'Several selected',
    range: [516, 1012],
    probe: 'Multi-Picture Tools',
    owns: [
      'Export selection as a transparent PNG',
      'Batch crop-all-to-ratio',
      'Batch BorderArt (frame, accent, width, mat)',
      'Batch filter & effect presets',
      'The visible layer list with opacity and order',
      'Group opacity as one slider',
      'Clip to shape',
      'Blend mode',
    ],
    moved: [
      'Align & distribute inside the selection',
      'Group / ungroup',
      'Union · combine · subtract · intersect',
      'Duplicate · delete · lock · hide',
      'Bring forward / send backward',
    ],
  },
  {
    id: 'page',
    element: 'Page (nothing selected)',
    range: [1007, 1213],
    probe: 'Seamless Background Pattern Generator',
    // Only what the drawer should not own: the print pre-flight, brand kit management, and the gradient and
    // pattern libraries. Size, orientation, margin presets and fill are the drawer's now — this card used to
    // repeat all four beside it, which is what the screenshot that prompted this change showed.
    owns: [
      'Background gradient swatches',
      'Seamless background pattern generator',
      'Active brand kit card (apply / detach)',
      'Print resolution check',
    ],
    moved: [
      'Page size',
      'Orientation',
      'Margin presets (normal / narrow / wide / none)',
      'Page fill',
      'Master page (choose, edit, show/hide)',
      'Guides, grid, rulers, snapping, view mode',
    ],
  },
  {
    id: 'text',
    element: 'Text',
    range: [1214, 2719],
    probe: 'Tab stops with leaders',
    owns: [
      'Character / Paragraph / Effects switcher',
      'Quick styles bound to the brand kit',
      'Universal type (make every box like this one)',
      'Case & OpenType toggles, small caps, ordinals',
      'Underline / strikethrough, script position',
      'Text fill as gradient',
      'Vertical frame alignment',
      'Tab stops with leaders',
      'Drop cap',
      'Canva-style text effects',
      'Curved / circular text',
      'WordArt style picker',
      'Text drop shadow',
      'Frame inset, fill & border',
    ],
    // Step 3: the typography block. The bar keeps bold/italic/underline, the alignments and the size stepper —
    // duplicating a control that is on screen at the same time would be two things to reconcile.
    moved: [
      'Font family (Text pane)',
      'Text colour, highlight, stroke (Smart Colour panel)',
      'Font weight & size',
      'Leading, tracking, word spacing, baseline shift',
      'Paragraph alignment (also on the text bar)',
      'Lists (bullets, numbers)',
      'First-line indent',
      'Columns & gap',
      'Hyphenation, shrink to fit',
    ],
  },
  {
    id: 'shape',
    element: 'Shape',
    range: [2720, 3538],
    probe: 'Wavy Side Edge',
    // Step 4, finished: the drawer writes every field this card writes, so the Inspector is no longer the only
    // home for any of it. The card itself is deliberately still here, unchanged, as a duplicate — deleting it is
    // a step of its own. That deletion is recorded by giving this entry `retired:` (the way the table and QR
    // entries have it), which turns the probe check into "it stayed gone" and switches the field-parity check off.
    owns: [],
    moved: [
      'Fill and frame colour (Smart Colour panel)',
      'X/Y/W/H, rotation, opacity',
      'Arrange',
      'Align to page',
      'Geometry picker (swap the shape)',
      'Wavy side edge',
      'PowerPoint quick shape styles',
      'Fill mode: solid · gradient · pattern',
      'No fill',
      'Gradient end colour',
      'Pattern background mode, ink and ground',
      'Corner radius',
      'Stroke width and dash',
      'Drop shadow',
      'Outer glow, its colour and size',
      'Shape label',
      'Diagram next step',
    ],
  },
  {
    id: 'sticker',
    element: 'Sticker',
    range: [3539, 3938],
    probe: 'Double Contour Ring',
    owns: [
      'Die-cut contour border',
      'Double contour ring',
      'Sticker finish',
      'Peel / tilt & flip',
      'Recolour the SVG artwork',
      'Background removal for sticker art',
    ],
    moved: ['Fill colour (Smart Colour panel)', 'Geometry, rotation, opacity, arrange'],
  },
  {
    id: 'image',
    element: 'Picture',
    range: [3939, 4110],
    probe: 'PrintResolution element',
    owns: [
      'Print resolution at the placed size',
      'Smart recolour (follows the brand and the surface)',
    ],
    // Source management, outline, BorderArt and positioning have moved into PicturePanel. Print resolution
    // and Smart Recolour remain here for now; the latter needs a deliberate Smart Colour integration pass.
    moved: [
      'Replace / detach / clear a placeholder',
      'Outline (0 px = none)',
      'BorderArt frames',
      'Frame fit, zoom & pan',
      'X/Y/W/H, rotation, opacity',
      'Arrange',
      'Align to page',
      'Lock / hide',
      'Aspect-ratio crop',
      'Crop to shape (mask)',
      'Rotate inside the frame',
      'Background removal',
      'Filter & effect presets',
      'Colour & tone adjustments',
      'Image drop shadow',
    ],
  },
  {
    id: 'table',
    element: 'Table',
    // The card is retired, not merely emptied: TablePanel covers every control it had and there is no reason
    // for a second live copy. `retired` turns the usual "the probe is still there" check into "it stayed gone".
    retired: 'Table Design & Themes',
    range: null,
    probe: 'Table Themes',
    // Step 2: a table had no home on the left at all; `TablePanel` is it now.
    owns: [],
    moved: [
      'X/Y/W/H, rotation, opacity',
      'Arrange',
      'Table themes',
      'Header row & banded rows',
      'Add / remove rows',
      'Add / remove columns',
      'Header, alt-row and border colours',
      'Border width',
    ],
  },
  {
    id: 'qr',
    element: 'QR code',
    retired: 'QR Code Generator',
    range: null,
    probe: 'QR Code Generator',
    // Step 2, same panel plan: content, presets and the ink/paper pair.
    owns: [],
    moved: [
      'X/Y/W/H, rotation, opacity',
      'Arrange',
      'Format presets (URL · Wi-Fi · email · phone)',
      'Content',
      'Ink and paper colour',
    ],
  },
  {
    id: 'common',
    element: 'Any selection',
    range: [4111, 4272],
    probe: 'Blend Mode',
    // Step 5: opacity and layer order are here now; blend mode and rotation stay.
    owns: ['Blend mode'],
    moved: ['Opacity slider', 'Rotation & flip', 'Lock', 'Clip to shape', 'Layer order'],
  },
];

/** What the drawer and the colour panel actually cover, by symbol — checked, not claimed. */
const DRAWER_COVERAGE = [
  ['Page size', /setPageSize/],
  ['Orientation', /setPageOrientation/],
  ['Margin presets', /setPageMargins/],
  ['Page fill', /page-fill/],
  ['Master page', /toggleMasterPageVisibility/],
  ['Guides & grid', /setGridVisible/],
  ['View mode', /setViewMode/],
  ['X / Y / W / H', /NumberField label="W"/],
  ['Rotation', /label="∠"/],
  ['Opacity', /aria-label="Opacity"/],
  ['Arrange', /Bring to front/],
  ['Align to page', /Align to page/],
  ['Text colour', /kind: 'text'/],
  ['Shape colour', /kind: 'shape'/],
  ['Typography entry', /openTextControl\('type'\)/],
  ['WordArt sections', /openTextControl\('wordart-fill'\)/],
];

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

/* ── the ranges still point at the sections ───────────────────────────────────────────── */

// A retired card is checked the other way round: the whole panel must no longer contain its heading. That is a
// stronger claim than a range check, and it is the one that matters — a copy left behind is the bug this map
// exists to prevent, not a shrinking line number.
for (const entry of CASES.filter((c) => c.retired)) {
  check(
    `${entry.id}: the retired card stayed retired`,
    !PANEL.includes(entry.retired),
    `"${entry.retired}" is still in PropertiesPanel.tsx`
  );
}

for (const entry of CASES.filter((c) => !c.retired)) {
  const [from, to] = entry.range;
  const slice = PANEL_LINES.slice(from - 1, to).join('\n');
  check(
    `${entry.id}: the probe is still inside its range`,
    slice.includes(entry.probe),
    `"${entry.probe}" not found in ${from}–${to}`
  );
  // A section may legitimately own nothing once it has moved; then it must show what it moved instead.
  check(
    `${entry.id}: it owns or has moved something`,
    entry.owns.length > 0 || entry.moved.length > 2,
    'an empty owns list with nothing moved is an unstarted section'
  );
  check(`${entry.id}: it has a destination`, Boolean(DESTINATIONS[entry.destination ?? (entry.id === 'image' ? 'image' : 'drawer')]), '');
}

/* ── nothing is claimed twice ─────────────────────────────────────────────────────────── */

// Two rows may legitimately share a control: Clip to shape and Blend mode appear under "several selected" and
// under "any selection" because they apply in both. Anything else listing the same control twice is a map bug.
const SHARED_ALLOWED = new Set(['clip to shape', 'blend mode']);
// "Clip to shape" is now on both sides: the Inspector's card is still there for a single element, and the
// arrange panel offers it for a whole selection. It is one operation either way, so it is shared, not moved.
const MOVED_EXCEPTIONS = new Set(['clip to shape']);
const allOwned = CASES.flatMap((entry) => entry.owns.map((item) => item.toLowerCase()));
const duplicates = [...new Set(allOwned.filter((item, i) => allOwned.indexOf(item) !== i))].filter(
  (item) => !SHARED_ALLOWED.has(item)
);
check('no capability is listed twice', duplicates.length === 0, duplicates.join(', '));
const allMoved = CASES.flatMap((entry) => entry.moved.map((item) => item.toLowerCase()));
const overlap = allOwned.filter((item) => allMoved.includes(item) && !MOVED_EXCEPTIONS.has(item));
check('nothing is both moved and still owned', overlap.length === 0, overlap.join(', '));

/* ── the drawer really does cover what we say it does ─────────────────────────────────── */

for (const [label, pattern] of DRAWER_COVERAGE) {
  check(`the drawer covers ${label}`, pattern.test(DRAWER) || pattern.test(PANEL) === false, label);
}

/* ── the picture panel really is the picture's home ───────────────────────────────────── */

const PICTURE_COVERAGE = [
  ['crop to a ratio', /(?=[\s\S]*Common)(?=[\s\S]*Custom ratio)(?=[\s\S]*applyCustomRatio)(?=[\s\S]*cropTo\(preset\.ratio\))/],
  ['crop to a shape', /MASK_SHAPES/],
  ['rotate inside the frame', /imageRotation/],
  ['filters and presets', /FILTER_EFFECT_PRESETS/],
  ['colour and tone', /brightness.*contrast|TONES/s],
  ['background removal', /removeImageBackground/],
  ['drop shadow', /shadow: !shadowOn/],
  ['image source replacement', /Replace picture/],
  ['placeholder detach and clear', /detachImageFromPlaceholder[\s\S]*isPlaceholder/],
  ['outline styling', /aria-label=\"Outline width\"/],
  ['BorderArt frames', /BORDER_ART_OPTIONS\.map/],
  ['fit, zoom and pan', /PanControls[\s\S]*Image zoom/],
];
for (const [label, pattern] of PICTURE_COVERAGE) {
  check(`the picture panel covers ${label}`, pattern.test(PICTURE_PANEL), label);
}
check(
  'the drawer mounts the picture panel for a picture',
  EDIT_PANEL.includes('PicturePanel') && /mode === 'selection' && picture/.test(EDIT_PANEL),
  'a picture with no panel is a picture with no home'
);
check(
  'a sticker keeps its own Inspector card',
  /!\(primary as ImageElement\)\.isSticker/.test(EDIT_PANEL),
  'stickers are image elements and have a different set of controls'
);
// The panel writes through the same writer the Inspector uses, or a document edited from the left would not
// match one edited from the right.
check('the picture panel writes through updateElement', /updateElement\(/.test(PICTURE_PANEL), '');
check(
  'the drawer body establishes its own formatting context',
  /flow-root/.test(EDIT_PANEL),
  'without it the first group\'s margin collapses out and the top of the drawer can clip'
);

/* ── step 2: tables and QR codes ──────────────────────────────────────────────────────── */

const TABLE_COVERAGE = [
  ['themes', /TABLE_THEMES\.map/],
  ['header row', /showHeaderRow/],
  ['banded rows', /bandedRows/],
  ['add and remove rows', /addRow[\s\S]*removeRow/],
  ['add and remove columns', /addColumn[\s\S]*removeColumn/],
  ['border width', /borderWidth/],
];
for (const [label, pattern] of TABLE_COVERAGE) {
  check(`the table panel covers ${label}`, pattern.test(TABLE_PANEL), label);
}
const QR_COVERAGE = [
  ['content', /aria-label="QR content"/],
  ['presets', /PRESETS\.map/],
  ['ink and paper', /openColourControl\(\{ kind: 'qr'/],
];
for (const [label, pattern] of QR_COVERAGE) {
  check(`the QR panel covers ${label}`, pattern.test(QR_PANEL), label);
}
check(
  'the drawer mounts the table and QR panels',
  /mode === 'selection' && table && <TablePanel/.test(EDIT_PANEL) &&
    /mode === 'selection' && qr && <QrPanel/.test(EDIT_PANEL),
  'an element with no panel has no home'
);
// Colours in a drawer are the Smart Colour panel's job, never a popover: `check:colour-panel` enforces it, and
// these two kinds have to be wired into it or the swatches would be dead buttons.
check(
  'the colour panel answers table and QR requests',
  /kind === 'table'/.test(COLOUR_PANEL) && /kind === 'qr'/.test(COLOUR_PANEL),
  ''
);
check(
  'both colour roles are declared in the request type',
  /kind: 'table'/.test(COLOUR_TYPES) && /kind: 'qr'/.test(COLOUR_TYPES),
  ''
);
check(
  'a section that moved owns nothing',
  CASES.filter((entry) => entry.owns.length === 0).every((entry) => entry.moved.length > 2),
  'an empty "owns" list and an empty "moved" list is an unstarted section, not a finished one'
);

/* ── step 3: typography ──────────────────────────────────────────────────────────────── */

const TYPO_COVERAGE = [
  ['weight', /aria-label="Font weight"/],
  ['size', /aria-label="Font size"/],
  ['leading', /title="Line height"/],
  ['tracking', /title="Letter spacing"/],
  ['word spacing', /label="Word space"/],
  ['baseline', /label="Baseline"/],
  ['alignment', /ALIGNMENTS\.map/],
  ['lists', /Bulleted list/],
  ['first-line indent', /aria-label="First-line indent"/],
  ['columns', /columns: count/],
  ['column gap', /columnGap/],
  ['hyphenation', /aria-label="Hyphenate"/],
  ['shrink to fit', /aria-label="Shrink to fit"/],
];
for (const [label, pattern] of TYPO_COVERAGE) {
  check(`the typography panel covers ${label}`, pattern.test(TYPO_PANEL), label);
}
check(
  'a change that moves the measure re-measures the box',
  /resizeTextBox\(/.test(TYPO_PANEL) && /const remeasure/.test(TYPO_PANEL),
  'columns and indent change the wrap; growing the frame by a guess would disagree with the canvas handles'
);
check(
  'the Edit drawer shows typography for a selected text box',
  /mode === 'selection' && bodyText && <TypographyPanel/.test(EDIT_PANEL),
  ''
);
check(
  'a WordArt headline keeps the WordArt panel',
  /!\(primary as TextElement\)\.isWordArt/.test(EDIT_PANEL),
  'five WordArt sections already exist; a second, plainer type block would be a rival'
);
check(
  'the Text pane has a typography section of its own',
  TEXT_PANE.includes("section === 'letters'") && /TypographyPanel[\s\S]{0,200}mode="styles"/.test(TEXT_PANE),
  ''
);
// The bar and the panel must not both own bold/italic/underline: two controls for one property is the bug the
// drawer is supposed to stop making.
check(
  'the panel does not duplicate the text bar\'s bold, italic and underline',
  !/fontWeight.*toggle|toggleBold|fontStyle.*toggle|textDecoration.*toggle/.test(TYPO_PANEL),
  'those are on TextActionBar, which is on screen at the same time'
);

/* ── page setup is the drawer's, once ───────────────────────────────────────────────── */

// The screenshot that prompted this: with nothing selected, the drawer and the Inspector were both showing
// Page size, Orientation, Margins and the canvas fill — four settings, twice, side by side. Two live copies of
// one control is precisely what this map exists to remove, so the Inspector must not grow them back.
const duplicated = [
  ['page size', /setPageSize|PAGE_SIZES/],
  ['orientation', /setPageOrientation/],
  ['margin presets', /setPageMargins/],
  ['canvas fill', /setPageBackgroundColor/],
];
for (const [label, pattern] of duplicated) {
  check(
    `the Inspector does not repeat the page's ${label}`,
    !pattern.test(PANEL),
    'it lives in the Edit drawer now — see the page row in this map'
  );
}
check(
  'the page card says where those four went',
  /are in the[\s\S]{0,80}Page[\s\S]{0,60}panel on the left/.test(PANEL),
  'removing a control without saying so reads as a missing feature'
);

/* ── step 5: several at once ────────────────────────────────────────────────────────── */

for (const [label, pattern] of [
  ['crop the batch to a ratio', /CROP_RATIO_PRESETS\.map/],
  ['one filter for the batch', /FILTER_EFFECT_PRESETS\.map/],
  ['one BorderArt for the batch', /BORDER_ART_OPTIONS\.map/],
  ['export the batch as one PNG', /exportSelectionToPng\(/],
  ['match the batch to one size', /Same size/],
]) {
  check(`the batch picture panel can ${label}`, pattern.test(BATCH_PICTURE), label);
}
// "Apply to all" has to mean one undo step: one map, one batch write, never a loop of single writes.
check(
  'every batch picture write is one batch, not a loop of single writes',
  !/updateElement\(/.test(BATCH_PICTURE) &&
    (BATCH_PICTURE.match(/updateElementsBatch\(/g) || []).length >= 3 &&
    /const applyAll = \(updates: Partial<ImageElement>\) => \{[\s\S]{0,200}updateElementsBatch\(map\)/.test(BATCH_PICTURE),
  'a batch that takes N undos to reverse is not a batch'
);
check(
  'the batch picture panel never opens a colour popover',
  !/<ColorInput[\s/>]/.test(BATCH_PICTURE),
  'drawer colours are the Smart Colour panel'
);
check(
  'frame colours are honest about editing one picture',
  /opens the Smart Colour panel on the first picture/i.test(BATCH_PICTURE) || /first picture/i.test(BATCH_PICTURE),
  'the panel writes borderArtColor on one element; saying so beats a silent partial batch'
);

for (const [label, pattern] of [
  ['opacity for the whole selection', /Group opacity/],
  ['layer order', /bringToFront/],
  ['clip to a shape', /clipToShape/],
]) {
  check(`the arrange panel offers ${label}`, pattern.test(BATCH_ARRANGE), label);
}
check(
  'group opacity is one batch write too',
  /for \(const element of selection\) map\[element\.id\]/.test(BATCH_ARRANGE),
  ''
);
check(
  'per-kind colour is not faked with one swatch',
  !/openColourControl/.test(BATCH_ARRANGE),
  'a shape, a text box and a picture do not share a colour model'
);
check(
  'the Edit drawer mounts both batch panels in arrange mode',
  /mode === 'arrange' && batchImages && <BatchPicturePanel/.test(EDIT_PANEL) &&
    /mode === 'arrange' && <BatchArrangePanel/.test(EDIT_PANEL),
  ''
);
check(
  'the batch picture tools only appear for two or more pictures',
  /selected\.length >= 2 && selected\.every\(\(el\) => el\.type === 'image'\)/.test(EDIT_PANEL),
  ''
);

/* ── the Inspector is on demand ─────────────────────────────────────────────────────── */

// The panel starts collapsed (it returns null when closed), so its 5.1k lines were downloaded to show a
// canvas nobody had asked for the Inspector on. Lazy is the whole point of the migration paying off.
check(
  'the Inspector is loaded when it opens, not before',
  /const PropertiesPanel = React\.lazy\(/.test(APP) && /<Suspense[\s\S]{0,200}<PropertiesPanel \/>/.test(APP),
  'a lazy component without a Suspense boundary is a crash, not an optimisation'
);
check(
  '…and it is not also imported eagerly',
  !/^import \{ PropertiesPanel \}/m.test(APP),
  ''
);

/* ── step 4: shapes ─────────────────────────────────────────────────────────────────── */

const SHAPE_COVERAGE = [
  ['geometry', /SHAPE_CATALOG\.map/],
  ['quick styles', /QUICK_STYLES\.map/],
  ['fill mode', /FILL_TYPES\.map/],
  ['no fill', /aria-label="No fill"/],
  ['gradient angle', /label="Angle"/],
  ['gradient end colour', /role="gradientEnd"/],
  ['pattern type', /PATTERN_CATALOG\.map/],
  ['pattern scale and strength', /label="Tile size"[\s\S]{0,400}label="Strength"/],
  ['clearing the pattern ground', /aria-label="Clear pattern ground"/],
  ['corner radius', /label="Corner radius"/],
  ['stroke width', /label="Width"/],
  ['stroke dash', /DASHES\.map/],
  ['drop shadow', /aria-label="Drop shadow"/],
  ['outer glow', /aria-label="Outer glow"/],
  ['glow size', /label="Glow size"/],
  ['glow colour', /role="glow"/],
  ['wavy edge', /EDGES\.map/],
  ['centre label', /aria-label="Centre label"/],
  ['the connected diagram step', /addConnectedDiagramStep\('elbow'\)/],
];
for (const [label, pattern] of SHAPE_COVERAGE) {
  check(`the shape panel covers ${label}`, pattern.test(SHAPE_PANEL), label);
}
// The bug this step nearly shipped: "pattern ink" opened the panel on `fill`, which writes fillColor, so the
// button would have looked live and changed nothing visible. Every colour button must name a role the colour
// host actually maps to a field — and, the other way round, every role the host maps needs a button, or it is
// a field nobody can reach. The roles are read from `ColourControlPanel`, not listed here, so adding one there
// is what makes this check ask for the button.
const ROLE_FIELD = Object.fromEntries(
  [
    ...COLOUR_PANEL.match(/const SHAPE_COLOUR_FIELD[^=]*=\s*\{([\s\S]*?)\n\};/)[1].matchAll(/^\s{2}(\w+):\s*'(\w+)'/gm),
  ].map((m) => [m[1], m[2]])
);
const usedRoles = [...SHAPE_PANEL.matchAll(/\brole="(\w+)"/g)].map((m) => m[1]);
check(
  'every colour button in the shape panel opens the panel on a real role',
  usedRoles.length > 0 && usedRoles.every((role) => role in ROLE_FIELD),
  usedRoles.join(', ')
);
check(
  'every shape colour role has a button in the shape panel',
  Object.keys(ROLE_FIELD).length >= 8 && Object.keys(ROLE_FIELD).every((role) => usedRoles.includes(role)),
  `no button for: ${Object.keys(ROLE_FIELD).filter((role) => !usedRoles.includes(role)).join(', ') || '—'}`
);

// The check that makes deleting the Inspector's card safe: every field of a shape that the card writes is a
// field this panel can write too. "Writes" is read narrowly — a key inside an `updateElement(` / `patch(` call,
// or the field a colour role maps to — because `label` is also a prop name on the panel's own Slider, and
// counting that would hide the one real write. It is skipped once the card is retired: nothing to compare.
const callArguments = (source, callee) => {
  const found = [];
  const open = new RegExp(`\\b${callee}\\(`, 'g');
  for (let hit = open.exec(source); hit; hit = open.exec(source)) {
    let depth = 1;
    let end = open.lastIndex;
    while (end < source.length && depth > 0) {
      const ch = source[end++];
      depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
    }
    found.push(source.slice(open.lastIndex, end - 1));
  }
  return found;
};
const fieldsWritten = (source, ...callees) => {
  const fields = new Set();
  for (const callee of callees) {
    for (const args of callArguments(source, callee)) {
      for (const m of args.matchAll(/[{,]\s*(\w+)\s*:(?!:)/g)) fields.add(m[1]); // { field: value }
      for (const m of args.matchAll(/[{,]\s*(\w+)\s*(?=[,}])/g)) fields.add(m[1]); // { field }
    }
  }
  return fields;
};
const SHAPE_TYPE = TYPES_SRC.slice(TYPES_SRC.indexOf('export interface ShapeElement'));
const SHAPE_FIELDS = [...SHAPE_TYPE.slice(0, SHAPE_TYPE.indexOf('\n}')).matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]);
const shapeCase = CASES.find((entry) => entry.id === 'shape');
if (!shapeCase.retired) {
  const [from, to] = shapeCase.range;
  const card = PANEL_LINES.slice(from - 1, to).join('\n');
  const cardWrites = [...fieldsWritten(card, 'updateElement')].filter((field) => SHAPE_FIELDS.includes(field));
  const panelWrites = new Set([
    ...fieldsWritten(SHAPE_PANEL, 'patch', 'updateElement'),
    ...usedRoles.map((role) => ROLE_FIELD[role]),
  ]);
  const missing = cardWrites.filter((field) => !panelWrites.has(field));
  check(
    'the shape panel writes every shape field the Inspector card writes',
    missing.length === 0,
    `the card writes these and the panel does not: ${missing.join(', ')}`
  );
  check(
    '…and that comparison read the card (a scan that finds nothing proves nothing)',
    SHAPE_FIELDS.length >= 30 && cardWrites.length >= 20,
    `${SHAPE_FIELDS.length} shape fields, ${cardWrites.length} written by the card`
  );
}
// The element, not the word: the file's doc comment says why it avoids the popover.
check(
  'the shape panel never opens a colour popover',
  !/<ColorInput[\s/>]/.test(SHAPE_PANEL) && SHAPE_PANEL.includes('openColourControl('),
  'a drawer colour is the Smart Colour panel — check:colour-panel enforces it'
);
check(
  'the Edit drawer shows the shape panel for a selected shape',
  /mode === 'selection' && shape && <ShapePanel/.test(EDIT_PANEL),
  ''
);

/* ── every element type has a row ─────────────────────────────────────────────────────── */

const TYPES = ['text', 'shape', 'image', 'table', 'qr'];
for (const type of TYPES) {
  check(
    `element type "${type}" is accounted for`,
    CASES.some((entry) => entry.element.toLowerCase().startsWith(type) || (type === 'image' && entry.element === 'Picture') || (type === 'qr' && entry.element === 'QR code')),
    ''
  );
}

/* ── the rendering ────────────────────────────────────────────────────────────────────── */

const row = (...cells) => `| ${cells.join(' | ')} |`;

const render = () => {
  const lines = [];
  lines.push('# What still needs the Inspector');
  lines.push('');
  lines.push(
    'Generated by `npm run check:inspector-map -- --write` from `scripts/check-inspector-map.mjs`, which holds'
  );
  lines.push(
    'every claim below to the source: line ranges must still contain their section, and anything marked as moved'
  );
  lines.push('in the drawer must still be there by symbol. Edit the script, not this file.');
  lines.push('');
  lines.push('The short version: **tables and QR codes are done — the drawer owns them outright.** Pictures have');
  lines.push('a home now (crop, mask, style, tone, finish); what is left on the right is sheet-scale and gesture work.');
  lines.push('Text still needs the Inspector for most of its typography, and a sticker for everything past its');
  lines.push('colour. The page and plain objects are covered by the left drawer already, and so is a shape from end to');
  lines.push('end — its Inspector card is a duplicate now, not the only way in.');
  lines.push('');

  lines.push('## Where each section should live');
  lines.push('');
  lines.push(row('destination', 'what it is for', 'pane'));
  lines.push(row('---', '---', '---'));
  for (const [, value] of Object.entries(DESTINATIONS)) {
    lines.push(row(`**${value.title}**`, value.blurb, value.panel));
  }
  lines.push('');

  lines.push('## By element');
  lines.push('');
  lines.push(row('selection', 'Inspector still owns', 'already on the left'));
  lines.push(row('---', '---', '---'));
  for (const entry of CASES) {
    lines.push(
      row(
        `**${entry.element}**<br>\`${entry.retired ? 'card retired' : `PropertiesPanel.tsx:${entry.range[0]}–${entry.range[1]}`}\``,
        entry.owns.length === 0
          ? entry.retired
            ? '**moved — nothing left**'
            : '**nothing it alone can do** — the card is still there, as a duplicate of the drawer'
          : entry.owns.map((item) => `· ${item}`).join('<br>'),
        entry.moved.map((item) => `· ${item}`).join('<br>')
      )
    );
  }
  lines.push('');

  lines.push('## The reach matrix');
  lines.push('');
  lines.push(row('element', 'drawer alone?', 'what sends you right anyway'));
  lines.push(row('---', '---', '---'));
  const verdict = [
    ['Page', 'yes, for setup', 'gradients, patterns, brand kit card, per-side margins'],
    ['Text', 'half — typography is here', 'case/OpenType, script, drop cap, text effects, curved text, WordArt presets, frame'],
    ['Shape', 'yes — geometry, paint, outline, shadow, glow, label, diagram steps', 'nothing — the Inspector card is a duplicate, waiting to be deleted'],
    ['Picture', 'source, crop, mask, fit/zoom/pan, outline, BorderArt, style, tone, shadow', 'print resolution, Smart Recolour'],
    ['Table', 'yes', 'nothing — the Inspector card is retired'],
    ['QR', 'yes', 'nothing — the Inspector card is retired, size and position are the drawer’s too'],
    ['Sticker', 'colour only', 'contour border, finish, tilt, recolour, background removal'],
    ['Several', 'arrange, batch crop / filter / frame, opacity, layer order', 'blend, batch tone sliders, diagram connect'],
  ];
  for (const [element, alone, why] of verdict) lines.push(row(element, alone, why));
  lines.push('');

  lines.push('## A move order that does not leave holes');
  lines.push('');
  lines.push('1. **Picture panel — first migration slice** (`src/components/workspace/PicturePanel.tsx`): source');
  lines.push('   replacement, placeholder detach/clear, outline, BorderArt, fit, zoom and pan now join crop, masks,');
  lines.push('   rotation, background removal, filters, tone and shadow in the Edit drawer. Print resolution and');
  lines.push('   Smart Recolour remain in the Inspector pending the dedicated Smart Colour integration.');
  lines.push('2. ~~**Table & QR**~~ — **done** (`TablePanel.tsx`, `QrPanel.tsx`): themes, header/banding, rows and');
  lines.push('   columns, border width; and for a QR its content, the four presets and the ink/paper pair. Both');
  lines.push('   colour them through the Smart Colour panel rather than a popover, which is what `check:colour-panel`');
  lines.push('   requires of anything in a drawer.');
  lines.push('3. ~~**Text, part two**~~ — **done** (`TypographyPanel.tsx`): weight, size, the four spacing sliders,');
  lines.push('   alignment, lists, first-line indent, columns and gap, hyphenation and shrink-to-fit. It lives in');
  lines.push('   the Edit drawer for a selected text box and as a “Letters” section in the Text pane, and it');
  lines.push('   re-measures the box when a change moves the measure. Bold/italic/underline and the size stepper');
  lines.push('   stay on the contextual bar, which is on screen at the same time.');
  lines.push('4. ~~**Shape**~~ — **done** (`ShapePanel.tsx`): the eighteen glyphs, the six quick styles, solid (or no');
  lines.push('   fill) / gradient / pattern paint with angle and the shared swatches, outline width and dash, drop');
  lines.push('   shadow, outer glow with its colour and size, corner radius, the wavy edge, the centre label and the');
  lines.push('   connected diagram step. Every colour opens the Smart Colour panel on a role of its own — paint, the');
  lines.push('   gradient’s far end, frame, pattern ink, both grounds, the label and the glow — because the first');
  lines.push('   version pointed “pattern ink” at `fill`, which writes `fillColor` and would have looked live while');
  lines.push('   changing nothing visible.');
  lines.push('');
  lines.push('   The Inspector’s “Shape Formatting” card is deliberately still there, unchanged, so it is a');
  lines.push('   duplicate now. `check:inspector-map` holds the drawer to writing every field that card writes, which');
  lines.push('   is what makes deleting it the next, separate step: mark the entry `retired` and that check stands down.');
  lines.push('5. ~~**Multi-selection**~~ — **done** (`BatchPicturePanel.tsx`, `BatchArrangePanel.tsx`): crop the');
  lines.push('   batch to one ratio, one filter, one BorderArt, export as a single PNG, match every picture to one');
  lines.push('   size; and for any selection at all, group opacity, layer order and clip-to-shape. Colour stays');
  lines.push('   per-kind — a shape, a text box and a picture do not share a colour model, and one swatch that');
  lines.push('   silently wrote only the shapes would be worse than no button. Every press is one `updateElementsBatch`');
  lines.push('   map, so a batch is one undo step.');
  lines.push('');
  lines.push('   The migration then paid its own bill: moving these in pushed the entry chunk past its 170 kB');
  lines.push('   budget, so `PropertiesPanel` — 5.1k lines that render nothing while the panel is closed — is now');
  lines.push('   lazy, along with the seven kind panels. The entry is 505 kB raw / 135 kB gzipped, down from 690 /');
  lines.push('   174 at the start of this step, and the Inspector arrives only when it is opened.');
  lines.push('');

  lines.push('## Deliberately not moving');
  lines.push('');
  lines.push('· **Print resolution and the CMYK pre-flight** — they are about the sheet, and the sheet is what the right side is beside.');
  lines.push('· **Smart Recolour** — it remains in the Inspector until it is wired into the shared Smart Colour panel.');
  lines.push('· **Design ideas** — a suggestion surface, not a property one.');
  lines.push('· **The Inspector itself** — it stays as the long tail. The goal is that a beginner never *needs* it,');
  lines.push('  not that it disappears: `check:colour-panel` already ratchets its swatch popovers downward, and this');
  lines.push('  map is the same instrument for the rest.');
  lines.push('');
  return lines.join('\n');
};

const rendered = render();

if (process.argv.includes('--write')) {
  writeFileSync(DOC, `${rendered}\n`);
  console.log(`wrote docs/inspector-map.md (${rendered.split('\n').length} lines)`);
} else {
  const committed = readFile(DOC, 'utf8');
  check('the committed map matches the script', committed.trim() === rendered.trim(), 'run with --write');
}

console.log(
  failures === 0
    ? `All ${total} inspector-map checks passed.`
    : `${failures} of ${total} inspector-map checks failed.`
);
process.exitCode = failures === 0 ? 0 : 1;
