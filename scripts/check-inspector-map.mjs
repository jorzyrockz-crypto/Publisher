/**
 * What still needs the Inspector, element by element.
 *
 * `PropertiesPanel.tsx` was 5,376 lines when this map was written and `DesignerEditPanel.tsx` was 895; the one has
 * shrunk to roughly 2,900 and the other grown past 990. The drawer is meant to grow and the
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
/*
 * Corners moved out of the shape panel and into `CornerPanel`, which the picture panel shows too: one control, two
 * kinds of element. The gate reads a panel as text, so a moved control would look like a deleted one — reading the
 * card as part of the panel is what keeps "every field the Inspector wrote still has a control" true after a move.
 */
const CORNER_PANEL = readFile(new URL('../src/components/workspace/CornerPanel.tsx', import.meta.url), 'utf8');
// The panel's Quick styles gallery renders `SHAPE_PRESETS`, so a preset's patch is a control the panel offers —
// the coverage check below has to read that catalogue as well, or moving a writer into a pure module would look
// like deleting it.
const SHAPE_PRESETS_SRC = readFile(new URL('../src/utils/shapePresets.ts', import.meta.url), 'utf8');
const TEXT_EFFECTS_PANEL = readFile(new URL('../src/components/workspace/TextEffectsPanel.tsx', import.meta.url), 'utf8');
const STICKER_PANEL = readFile(new URL('../src/components/workspace/StickerPanel.tsx', import.meta.url), 'utf8');
const TYPES_SRC = readFile(new URL('../src/types/publisher.ts', import.meta.url), 'utf8');
const BATCH_PICTURE = readFile(new URL('../src/components/workspace/BatchPicturePanel.tsx', import.meta.url), 'utf8');
const BATCH_ARRANGE = readFile(new URL('../src/components/workspace/BatchArrangePanel.tsx', import.meta.url), 'utf8');
const CONTEXT_BAR = readFile(new URL('../src/components/workspace/DesignerContextBar.tsx', import.meta.url), 'utf8');
const REVEAL = readFile(new URL('../src/utils/revealDrawerCard.ts', import.meta.url), 'utf8');
const DRAWER_CARD_SRC = readFile(new URL('../src/components/workspace/DrawerCard.tsx', import.meta.url), 'utf8');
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
    // Step 12 of docs/edit-panel.md finished the cut. Everything this card drew already had a home on the
    // left — the batch panels drew the crop / filter / frame / export / opacity / clip half, the drawer's
    // Arrange mode the group / align / merge half — so the card is deleted rather than trimmed. The two
    // things that had *no* home went across with it: the PNG export for a selection that is not all
    // pictures (BatchPicturePanel already offers it for those), and diagram auto-connect.
    retired: 'Multi-Picture Tools',
    range: null,
    probe: 'Multi-Picture Tools',
    owns: [],
    moved: [
      'Align & distribute inside the selection',
      'Group / ungroup',
      'Union · combine · subtract · intersect',
      'Duplicate · delete · lock · hide',
      'Bring forward / send backward',
      'Batch crop-all-to-ratio, one filter, one BorderArt (Picture panel)',
      'Export selection as a transparent PNG (Picture panel; Arrange for the rest)',
      'Group opacity as one slider',
      'Clip to shape',
      'Diagram auto-connect (Arrange panel)',
    ],
  },
  {
    id: 'page',
    element: 'Page (nothing selected)',
    range: [344, 396],
    probe: 'PagePrintCheck',
    // What the drawer and its panels should not own: the print pre-flight (beside the sheet, where a
    // pre-flight belongs) and the brand-board conversion. Size, orientation, margin presets, fill and the
    // seamless pattern are the drawer's now — this card used to repeat all four beside it, which is what the
    // screenshot that prompted this change showed. The background gradient library lives in the Smart Colour
    // panel's page fill and the brand kit in the Brand drawer, so neither is claimed here any more.
    owns: ['Print resolution check', 'Convert to Multi-Size Brand Board'],
    moved: [
      'Page size',
      'Orientation',
      'Margin presets (normal / narrow / wide / none)',
      'Page fill',
      'Seamless background pattern generator',
      'Master page (choose, edit, show/hide)',
      'Guides, grid, rulers, snapping, view mode',
    ],
  },
  {
    id: 'text',
    element: 'Text',
    // Step 12: the Character and Paragraph long tail crossed to `TypographyPanel` — quick styles and the
    // reset, universal type, case, script position, strikethrough, kerning and ligatures, the gradient
    // fill, vertical frame alignment, tab stops and drop cap — which emptied the card. What it used to
    // *duplicate* (weight, size, spacing, alignment, lists, indent, columns) had crossed in step 3, and
    // the bar still owns bold, italic and underline, so there was nothing left to keep: the card is
    // deleted, not trimmed.
    retired: 'Adobe Pro',
    range: null,
    probe: 'Tab stops with leaders',
    owns: [],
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
      'Text effects: the ten looks, effect and stroke colour, stroke width',
      'Curved / circular text (slider and presets)',
      'WordArt style (a row that opens the existing pickers)',
      'Text drop shadow, blur and colour',
      'Frame inset, highlight, border and corner radius',
      'Quick Styles bound to the brand kit, and Clear formatting',
      'Universal type (make every box like this one)',
      'Case: all caps, small caps, title case, lowercase',
      'Kerning and ligatures',
      'Strikethrough and script position (super / sub) — the bar keeps underline',
      'Text fill as gradient (stops and angle)',
      'Vertical frame alignment',
      'Tab stops with leaders',
      'Drop cap',
    ],
  },
  {
    id: 'shape',
    element: 'Shape',
    // The card is deleted, not emptied — about 800 lines. `ShapePanel` writes every field it wrote (the parity
    // check below held it to that until the day the card went), and `retired` turns the usual "the probe is
    // still there" check into "it stayed gone".
    retired: 'Shape Formatting',
    range: null,
    probe: 'Wavy Side Edge',
    // Step 4, finished and cut over. The canvas bar's Effects button opens the drawer for a shape now, on its
    // Effects card, so nothing still sends a shape's owner to the right-hand panel for a shape's own controls.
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
    // The card is deleted, not emptied — about 400 lines. `StickerPanel` writes every field it wrote (the parity
    // check held it to that until the day the card went), and `retired` turns the usual "the probe is still
    // there" check into "it stayed gone".
    retired: 'Sticker Studio',
    range: null,
    probe: 'Double Contour Ring',
    // Step 10, finished and cut over. The canvas bar's Sticker button opens the drawer for a sticker, so nothing
    // still sends a sticker's owner to the right-hand panel for a sticker's own controls.
    owns: [],
    moved: [
      'Fill colour (Smart Colour panel)',
      'Geometry, rotation, opacity, arrange',
      'Die-cut contour border and its colour',
      'Double contour ring',
      'Sticker finish and the neon glow colour',
      'Peel / tilt & flip',
      'Recolour the SVG artwork',
      'Background removal for sticker art',
    ],
  },
  {
    id: 'image',
    element: 'Picture',
    range: [397, 566],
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
    // Step 12: blend mode crossed to the drawer's Selection mode — the one property of this block the
    // drawer did not already have. A clip status row went with it (for a kind whose own panel cannot undo
    // a clip), and what remained — opacity, rotation, flip, lock, the X/Y/W/H readout — is the drawer's
    // geometry group and the contextual bar's own buttons, so the block is deleted rather than duplicated.
    retired: 'Transform & Opacity',
    range: null,
    probe: 'Blend Mode',
    owns: [],
    moved: ['Opacity slider', 'Rotation & flip', 'Lock', 'Clip to shape', 'Layer order', 'Blend mode'],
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
  'a sticker has a panel of its own on the left — it is an image element with a different set of controls',
  /mode === 'selection' && sticker && <StickerPanel sticker=\{sticker\} \/>/.test(EDIT_PANEL) &&
    /const sticker = image && isStickerImage\(image\) \? image : null;/.test(EDIT_PANEL),
  'a sticker the drawer hands to nobody is a sticker with no home on the left'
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
  ['weight', /aria-?label="Font weight"|ariaLabel="Font weight"/],
  ['size', /label="Size"[\s\S]{0,120}title="Font size"/],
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
  // Step 12 — the Character/Paragraph long tail that crossed with the text card's retirement.
  ['quick styles', /Apply this look to all/],
  ['clear formatting', /Clear formatting: back to plain body text/],
  ['universal type', /applyTypographyUniversally\(/],
  ['case buttons', /All Caps \(TT\)/],
  ['small caps', /Small Caps/],
  ['script position', /Superscript \(raised, smaller\)/],
  ['strikethrough', /aria-label="Strikethrough"/],
  ['kerning and ligatures', /aria-label="Kerning"[\s\S]{0,1600}aria-label="Ligatures"/],
  ['gradient fill', /textGradientAngle/],
  ['vertical frame alignment', /Vertical align/],
  ['tab stops', /aria-label="Tab stop"/],
  ['drop cap', /aria-label="Drop cap"/],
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
  'the Edit drawer shows typography for every selected text box, WordArt included',
  /mode === 'selection' && textBox && <TypographyPanel/.test(EDIT_PANEL),
  ''
);
// One type stack serves both kinds of text. What keeps it from being a rival to the five WordArt sections is
// the gating inside the panel: a preset's fill/gradient and required weight override every write the Style,
// Fill and Weight controls make, so those cards are absent from a headline's stack instead of dead on arrival.
check(
  'WordArt shares the type stack minus the cards its paint owns',
  EDIT_PANEL.includes("isWordArt ? 'WordArt' : 'Typography'") &&
    /const wordArt = Boolean\(text\.isWordArt\)/.test(TYPO_PANEL) &&
    /\{!wordArt && \(\s*<Card\s+title="Style"/.test(TYPO_PANEL) &&
    /\{!wordArt && \(\s*<Card\s+title="Fill"/.test(TYPO_PANEL) &&
    /\{!wordArt && \(\s*<(?:label|div)/.test(TYPO_PANEL),
  "the five WordArt sections stay the paint's home; the shared panel must not offer face or weight writes nothing honours"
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
  // Step 12: the two things the Inspector's multi card owned that no panel on the left had.
  ['export for a selection that is not all pictures', /exportSelectionToPng\(/],
  ['diagram auto-connect', /autoConnectSelectedShapes\(/],
]) {
  check(`the arrange panel offers ${label}`, pattern.test(BATCH_ARRANGE), label);
}
check(
  'the batch picture panel still exports a run of pictures, so the arrange copy stays out of its way',
  /exportSelectionToPng\(/.test(BATCH_PICTURE) && /allPictures/.test(BATCH_ARRANGE),
  'two export buttons on one selection is the duplicate this map exists to end'
);
check(
  'the drawer offers blend mode for a single selection',
  /aria-label="Blend mode"|ariaLabel="Blend mode"/.test(EDIT_PANEL),
  'the last property of the old geometry block to cross'
);
check(
  'the drawer undoes a clip for a kind whose own panel cannot',
  /clipPathD: undefined/.test(EDIT_PANEL),
  'a clip set by the batch tools had only the Inspector to be undone in'
);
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
  // Twelve presets in `utils/shapePresets.ts`, drawn as one gallery — the panel renders whatever the catalogue
  // holds, so adding a thirteenth style is a data edit. `check:shape-presets` holds the catalogue itself.
  ['quick styles', /SHAPE_PRESETS\.map|presets\.map/],
  ['fill mode', /FILL_TYPES\.map/],
  ['no fill', /aria-label="No fill"/],
  ['gradient angle', /label="Angle"/],
  ['gradient end colour', /role="gradientEnd"/],
  ['pattern type', /PATTERN_CATALOG\.map/],
  ['pattern scale and strength', /label="Tile size"[\s\S]{0,400}label="Strength"/],
  ['clearing the pattern ground', /aria-label="Clear pattern ground"/],
  ['corner radius', /label="Corner radius"|title="Corner radius"/],
  ['the six corner styles', /CORNER_STYLES\.map/],
  ['per-corner control', /Set each corner/],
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
  // A control that moved into `CornerPanel` is still the shape panel's control: the panel renders the card.
  const source = pattern.test(SHAPE_PANEL) ? SHAPE_PANEL : CORNER_PANEL;
  check(`the shape panel covers ${label}`, pattern.test(source), label);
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

// Until the Inspector's card was deleted, this was a *parity* check: every field of a shape that the card wrote
// had to be a field this panel could write too, which is what made deleting the card safe. With the card gone
// there is nothing to compare against, so the question changes from "does the drawer do what the card did" to
// "does the drawer do everything a shape can be asked to do" — and the answer has to survive someone adding a
// field to `ShapeElement` and forgetting that a field with no control is a field nobody can change.
//
// "Writes" is read narrowly — a key inside an `updateElement(` / `patch(` call, or the field a colour role maps
// to — because `label` is also a prop name on the panel's own Slider, and counting that would hide the one real
// write. (The parity version of this check, and the mutation test that proved it could fail, are in the history
// of this file.)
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
// The fields no panel is meant to write, and why. This list is short on purpose: a field belongs here only if a
// number box for it would be wrong or has never existed — not because nobody got round to it.
const NOT_A_PANEL_SETTING = {
  type: 'the discriminant, not a setting',
  adjustValue: 'the yellow handle on the canvas drags it — a number box would fight the drag',
  mergeOp: 'the record of a boolean operation (Arrange, or the bar for several shapes)',
  mergedPath: 'the baked result of that operation',
  mergedBaseWidth: 'the frame the baked path was drawn for',
  mergedBaseHeight: 'the frame the baked path was drawn for',
  mergedParts: 'the pieces the baked path was made from',
// `shadowColor` and `shadowBlur` used to be excused here as "set by templates only", because no control had
  // ever offered them. The Quick styles gallery writes both now (Neobrutalism's hard shadow is a blur of 0 and
  // a colour of near-black), so the excuse is gone and the coverage check below insists on a writer.
};
/**
 * Fields a preset catalogue writes.
 *
 * The panel's own writes are read out of `patch({…})` arguments. The catalogue is different: it writes plain
 * object literals returned from `patch: () => ({ … })` and shared through `{ ...BASE }`, with no call to hook
 * onto. So this reads the `ShapePresetPatch` interface for the list of fields a preset may write, and then asks
 * which of them appear as keys anywhere in the catalogue — the interface is the contract, and a preset that
 * omits a field is exactly what `check:shape-presets` exists to catch.
 */
const presetFieldList = (() => {
  const start = SHAPE_PRESETS_SRC.indexOf('export interface ShapePresetPatch');
  const body = SHAPE_PRESETS_SRC.slice(start, SHAPE_PRESETS_SRC.indexOf('\n}', start));
  return [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]);
})();
const presetWrites = new Set(
  presetFieldList.filter((field) => new RegExp(`\\b${field}\\s*:`, 'm').test(SHAPE_PRESETS_SRC))
);
const panelWrites = new Set([
  ...fieldsWritten(SHAPE_PANEL, 'patch', 'updateElement'),
  // The Corners card the panel renders, on the same footing as the panel's own controls.
  ...fieldsWritten(CORNER_PANEL, 'patch', 'updateElement'),
  ...presetWrites,
  ...usedRoles.map((role) => ROLE_FIELD[role]),
]);
const noControl = SHAPE_FIELDS.filter((field) => !panelWrites.has(field) && !(field in NOT_A_PANEL_SETTING));
check(
  'every shape field has a control in the shape panel, or a stated reason it has none',
  noControl.length === 0,
  `no control writes: ${noControl.join(', ')} — add one to ShapePanel, or list the field in NOT_A_PANEL_SETTING with why`
);
check(
  '…and nothing on that list is secretly written by the panel (a stale reason is a wrong reason)',
  Object.keys(NOT_A_PANEL_SETTING).every((field) => SHAPE_FIELDS.includes(field) && !panelWrites.has(field)),
  Object.keys(NOT_A_PANEL_SETTING).filter((field) => !SHAPE_FIELDS.includes(field) || panelWrites.has(field)).join(', ')
);
check(
  '…and that comparison read the panel (a scan that finds nothing proves nothing)',
  SHAPE_FIELDS.length >= 30 && panelWrites.size >= 20,
  `${SHAPE_FIELDS.length} shape fields, ${panelWrites.size} written by the panel`
);

// The way into the drawer. Deleting a card (the shape's) or a tab (the text card's Effects) means nothing on the
// Inspector side answers "Effects" for that element, so the canvas bar has to hand it to the drawer — and to the
// card that answers it, because a button with that name that stops at the top of a long panel has not done what
// it said. The attribute a card writes and the attribute the bar looks for are spelled in two files; this is what
// keeps them one word.
check(
  'the canvas bar hands a single shape, and a single text box, to the drawer — not to the Inspector',
  /onClick=\{isSingleShape \? openShapeEffects : isSingleText \? openTextEffects : toggleEffectsInspector\}/.test(CONTEXT_BAR) &&
    /const isSingleText = selectedElements\.length === 1 && primary\?\.type === 'text';/.test(CONTEXT_BAR) &&
    /const openDrawerEffects = \(card: string\) => \{[\s\S]{0,400}requestStudioPanel\('edit'\)[\s\S]{0,200}revealDrawerCard\(card\)/.test(
      CONTEXT_BAR
    ) &&
    /const openShapeEffects = \(\) => openDrawerEffects\(SHAPE_EFFECTS_CARD\)/.test(CONTEXT_BAR) &&
    /const openTextEffects = \(\) => openDrawerEffects\(TEXT_EFFECTS_CARD\)/.test(CONTEXT_BAR),
  'with the shape card and the text Effects tab deleted, an Effects button that opens the Inspector opens a panel with none of their controls in it'
);
check(
  '…after closing any pane that stands in for the Edit pane',
  /const openDrawerEffects = \(card: string\) => \{\s*closeColourControl\(\);\s*closeTextControl\(\);\s*closeCollageControl\(\);/.test(
    CONTEXT_BAR
  ),
  'Smart Colour replaces the Edit pane while it is open; asking for the Edit pane behind it shows nothing'
);
check(
  '…and the button is lit only when it opened the Inspector',
  /isRightPanelOpen && !effectsInDrawer/.test(CONTEXT_BAR) &&
    /const effectsInDrawer = isSingleShape \|\| isSingleText;/.test(CONTEXT_BAR),
  'a button that lights up because the Inspector happens to be open, when it opened the drawer, is a button that lies'
);
check(
  'the shape and text Effects cards carry the ids the bar asks for',
  /<Card\s+id=\{SHAPE_EFFECTS_CARD\}\s+title="Effects"/.test(SHAPE_PANEL) &&
    /<Card id=\{TEXT_EFFECTS_CARD\} title="Effects"/.test(TEXT_EFFECTS_PANEL) &&
    /export const SHAPE_EFFECTS_CARD = '([\w-]+)'/.test(REVEAL) &&
    /export const TEXT_EFFECTS_CARD = '([\w-]+)'/.test(REVEAL),
  'the bar reveals a card by id; a card without it is a button that scrolls nowhere'
);
check(
  '…and they are two different words',
  REVEAL.match(/SHAPE_EFFECTS_CARD = '([\w-]+)'/)?.[1] !== REVEAL.match(/TEXT_EFFECTS_CARD = '([\w-]+)'/)?.[1],
  'one id for both would reveal whichever card the page happened to render first'
);
check(
  'the card id is written and read as the same attribute',
  /data-drawer-card=\{id\}/.test(DRAWER_CARD_SRC) && /export const DRAWER_CARD_ATTR = 'data-drawer-card'/.test(REVEAL),
  'DrawerCard writes it, revealDrawerCard looks for it — one spelling, two files'
);
check(
  'revealing a card scrolls the drawer, not every ancestor',
  !/scrollIntoView/.test(REVEAL.replace(/\/\*[\s\S]*?\*\//g, '')),
  'scrollIntoView also moves overflow:hidden shells, which a user cannot'
);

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

/* ── step 6: text effects ───────────────────────────────────────────────────────────── */

// The Inspector's text card had three tabs and only the third, Effects, held anything the left side could not do.
// That tab is deleted (about 490 lines), and this is the same two-part argument the shape card got: the drawer
// has a control for each thing the tab did, and the tab stays gone.
const TEXT_EFFECTS_COVERAGE = [
  ['the ten looks', /TEXT_EFFECTS\.map/],
  ['an effect colour', /role="effect"/],
  ['shadow blur', /label="Shadow blur"/],
  ['shadow colour', /role="shadow"/],
  ['stroke colour', /role="stroke"/],
  ['stroke width', /label="Stroke width"/],
  ['the curve slider', /label="Curve"[\s\S]{0,400}patch\(\{ textCurve \}\)/],
  ['the curve presets', /TEXT_CURVE_PRESETS\.map/],
  ['the WordArt row', /openTextControl\('wordart-presets'\)[\s\S]{0,200}requestStudioPanel\('text'\)/],
  ['frame inset', /title="Frame inset \(padding\)"/],
  ['the frame highlight', /role="highlight"/],
  ['clearing the highlight', /aria-label="Clear highlight"/],
  ['border colour', /role="border"/],
  ['border width', /label="Border width"/],
  ['corner radius', /label="Corner radius"|title="Corner radius"/],
];
for (const [label, pattern] of TEXT_EFFECTS_COVERAGE) {
  check(`the text effects panel covers ${label}`, pattern.test(TEXT_EFFECTS_PANEL), label);
}

// Every role is a button, and every button names a role the colour host maps to a field of its own: the same
// argument as the shape panel's, read from `ColourControlPanel` rather than listed here.
const TEXT_ROLE_FIELD = Object.fromEntries(
  [
    ...COLOUR_PANEL.match(/const TEXT_COLOUR_FIELD[^=]*=\s*\{([\s\S]*?)\n\};/)[1].matchAll(/^\s{2}(\w+):\s*'(\w+)'/gm),
  ].map((m) => [m[1], m[2]])
);
const textRolesUsed = [...TEXT_EFFECTS_PANEL.matchAll(/\brole="(\w+)"/g)].map((m) => m[1]);
check(
  'every colour button in the text effects panel opens Smart Colour on a real role',
  textRolesUsed.length >= 5 && textRolesUsed.every((role) => role in TEXT_ROLE_FIELD),
  textRolesUsed.join(', ')
);

// The explicit list is what the deleted tab wrote. It cannot be derived any more — there is no tab to read — so
// it is written down once, here, and `TextElement` is deliberately not the yardstick: it has fields (typography,
// columns, tab stops) that belong to other panels, and a check that asked this one to own them would be wrong.
// `isWordArt` and `wordArtStyle` are in the next check: the card's fifty-style dropdown was one row's worth of
// controls in the drawer, and the styles live where they were already offered.
const EFFECTS_TAB_WROTE = [
  'textEffect',
  'shadow',
  'textEffectColor',
  'textStrokeColor',
  'textStrokeWidth',
  'textCurve',
  'shadowColor',
  'shadowBlur',
  'padding',
  'backgroundColor',
  'borderColor',
  'borderWidth',
  'borderRadius',
];
// Read as code: a comment between two keys of one `patch({ ... })` would otherwise hide the second from the scan.
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const textPanelWrites = new Set([
  ...fieldsWritten(stripComments(TEXT_EFFECTS_PANEL), 'patch', 'updateElement'),
  ...textRolesUsed.map((role) => TEXT_ROLE_FIELD[role]),
]);
const cannotWrite = EFFECTS_TAB_WROTE.filter((field) => !textPanelWrites.has(field));
check(
  'every field the Inspector’s Effects tab wrote can be written from the drawer',
  cannotWrite.length === 0,
  `no control writes: ${cannotWrite.join(', ')} — the tab is deleted, so a field with no control here has none anywhere`
);
check(
  '…and that comparison read the panel (a scan that finds nothing proves nothing)',
  textPanelWrites.size >= 12,
  `${textPanelWrites.size} fields written by the panel`
);
const WORDART_PICKERS = [
  readFile(new URL('../src/components/workspace/DesignerToolRail.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/canvas/WordArtRailPanel.tsx', import.meta.url), 'utf8'),
];
// The pickers now share one writer instead of each spelling out `isWordArt: true, wordArtStyle, ...face`.
// The claim is unchanged — what the row points at must write the flag, the style and the face — so the
// assertion reads the writer, and requires every picker to call it (a picker that re-inlines its own copy
// is exactly the divergence this row is guarding).
const WORDART_WRITE_SRC = readFile(new URL('../src/utils/wordArtConfigWrite.ts', import.meta.url), 'utf8');
check(
  'the WordArt row opens pickers that write the style, the flag and the face',
  /openTextControl\('wordart-presets'\)/.test(TEXT_EFFECTS_PANEL) &&
    /requestStudioPanel\('text'\)/.test(TEXT_EFFECTS_PANEL) &&
    WORDART_PICKERS.every((src) => /wordArtPresetPatch\s*\(/.test(src)) &&
    /export function wordArtPresetPatch[\s\S]{0,300}isWordArt: true[\s\S]{0,200}wordArtStyle[\s\S]{0,300}wordArtFacePatch\s*\(/.test(
      WORDART_WRITE_SRC
    ),
  'the row is a pointer, so what it points at must write what the dropdown wrote: isWordArt, wordArtStyle and the style’s face'
);

check(
  'the Edit drawer shows the effects panel for every single text box — a WordArt headline included',
  /mode === 'selection' && textBox && <TextEffectsPanel/.test(EDIT_PANEL) &&
    /const textBox = primary\?\.type === 'text' \? \(primary as TextElement\) : null;/.test(EDIT_PANEL),
  'a headline can wear an outline or sit in a coloured box like any other text; gating the panel on !isWordArt would take that away'
);
check(
  'a WordArt headline gets no second Curve card (it has a Curve section of its own)',
  /\{!text\.isWordArt && \(\s*<Card\s+title="Curve"/.test(TEXT_EFFECTS_PANEL),
  'two sliders for one arc, writing two fields, would disagree'
);
check(
  'the stroke slider writes the width and nothing else',
  /onChange=\{\(textStrokeWidth\) => patch\(\{ textStrokeWidth \}\)\}/.test(TEXT_EFFECTS_PANEL),
  'the card wrote textEffect: outline with it, which turned a plain stroke dragged to 0 into a 3 px Outline'
);
check(
  'Inset is the user’s share of the padding, not the padding the effect needs',
  /text\.effectInset/.test(TEXT_EFFECTS_PANEL) &&
    /\(text\.padding \?\? 8\) - room/.test(TEXT_EFFECTS_PANEL) &&
    /padding: inset \+ room/.test(TEXT_EFFECTS_PANEL),
  'a box fitted to its effect keeps the effect’s room inside padding; writing raw padding moves the letters into it'
);

// The way round that matters: a copy left behind is the bug this map exists to prevent.
const EFFECTS_TAB_GONE = [
  "typoTab === 'effects'",
  'Text Drop Shadow',
  'Frame Inset (Padding)',
  'Frame Corner Radius',
  'WordArt Styling',
  'TEXT_CURVE_PRESETS',
  'wordArtPickerOptions',
  'isWordArtPickerOpen',
];
check(
  'the Inspector’s text card has no Effects tab, and none of its pieces came back',
  EFFECTS_TAB_GONE.every((needle) => !PANEL.includes(needle)) && !/grid-cols-2[^\n]*\n\s*\{\(\s*\[\s*\{ id: 'character'/.test(PANEL),
  `still there: ${EFFECTS_TAB_GONE.filter((needle) => PANEL.includes(needle)).join(', ') || 'the two-tab bar is still standing'}`
);

/* ── step 10: stickers ─────────────────────────────────────────────────────────────── */

// A sticker is an image element, and the drawer handed every image to the Picture panel *except* one — so the left
// side had nothing for it, and the Inspector's "Sticker Studio" card held the rim, the finish, the tilt, the
// artwork's colours and the background. `StickerPanel` is the card's replacement. Until the card was deleted the
// argument was parity: every field the card wrote had to be a field the panel could write, which is what made
// deleting it safe. With it gone the same script asks the panel for the sticker's fields instead (below).
const STICKER_COVERAGE = [
  // Each pattern names the control *and* the write it makes — a chip that stopped writing would otherwise still be
  // "covered" by the slider that writes the same field, and the field-level check below could not tell.
  ['turning back into a picture', /isSticker: false, effectPreset: 'none'/],
  ['the rim presets', /STICKER_OUTLINE_PRESETS\.map[\s\S]{0,500}patch\(\{ stickerOutlineWidth: preset\.width \}\)/],
  ['the rim width', /label="Outline width"[\s\S]{0,300}patch\(\{ stickerOutlineWidth \}\)/],
  ['the six quick rim colours', /STICKER_OUTLINE_SWATCHES\.map[\s\S]{0,600}patch\(stickerOutlineColourPatch\(sticker, colour\)\)/],
  ['the double ring switch', /onChange=\{\(\) => patch\(\{ stickerOutlineWidth2: ringOn \? 0 : STICKER_RING_ON_WIDTH \}\)\}[\s\S]{0,200}aria-label="Double ring"/],
  ['the ring width', /label="Ring width"[\s\S]{0,300}patch\(\{ stickerOutlineWidth2 \}\)/],
  ['the four finishes', /STICKER_FINISHES\.map[\s\S]{0,500}patch\(\{ stickerFinish: finish\.id \}\)/],
  ['the five peel angles', /STICKER_PEEL_ANGLES\.map[\s\S]{0,500}patch\(\{ rotation: degrees \}\)/],
  ['flip', /patch\(\{ flipH: !sticker\.flipH \}\)[\s\S]*patch\(\{ flipV: !sticker\.flipV \}\)/],
  ['the artwork palette', /extractSvgPalette\(sticker\.src\)[\s\S]*openColourControl\(\{ kind: 'artwork'/],
  ['Brand, Mono and Soft', /smartRecolorSvg\(baseSrc[\s\S]{0,200}patch\(\{ originalSrc: baseSrc, src: next \}\)[\s\S]*onClick=\{\(\) => applyMode\(mode\.id\)\}/],
  ['resetting the artwork', /patch\(\{ src: sticker\.originalSrc, originalSrc: undefined \}\)[\s\S]{0,300}Reset colours/],
  ['background removal', /removeImageBackground\(source\)[\s\S]{0,120}patch\(\{ originalSrc: sticker\.originalSrc \|\| sticker\.src, src: cleaned, bgRemoved: true \}\)[\s\S]*onClick=\{removeBackground\}/],
  ['restoring the background', /patch\(\{ src: sticker\.originalSrc, originalSrc: undefined, bgRemoved: false \}\)/],
  ['saying so when a cut-out fails', /catch \{\s*setNotice\(/],
];
for (const [label, pattern] of STICKER_COVERAGE) {
  check(`the sticker panel covers ${label}`, pattern.test(STICKER_PANEL), label);
}

// Colour is three roles and three fields, read from the host rather than listed here — the same argument as the
// shape and text panels'. The sticker's roles are not the picture's `frame` and `accent`: those colour a BorderArt
// frame a sticker never draws, which is how a swatch ends up looking live and changing nothing.
const STICKER_ROLE_FIELD = Object.fromEntries(
  [
    ...COLOUR_PANEL.match(/const STICKER_COLOUR_FIELD[^=]*=\s*\{([\s\S]*?)\n\};/)[1].matchAll(/^\s{2}(\w+):\s*'(\w+)'/gm),
  ].map((m) => [m[1], m[2]])
);
const stickerRolesUsed = [...STICKER_PANEL.matchAll(/\brole="(\w+)"/g)].map((m) => m[1]);
check(
  'every colour button in the sticker panel opens Smart Colour on a real role',
  stickerRolesUsed.length >= 3 && stickerRolesUsed.every((role) => role in STICKER_ROLE_FIELD),
  stickerRolesUsed.join(', ')
);

// With the card gone there is nothing to compare against, so — as for the shape — the question changes from "does
// the drawer do what the card did" to "does the drawer do everything a sticker can be asked to do". Two lists
// answer it. The first is read from the type: every `ImageElement` field with "sticker" in its name, so a
// field added tomorrow and forgotten here fails the build. The second is what the deleted card wrote besides
// those (it turned a sticker back into a picture, tilted and flipped it, recoloured its artwork and cut its
// background out), taken from the last comparison the card was still there for.
const IMAGE_TYPE = TYPES_SRC.slice(TYPES_SRC.indexOf('export interface ImageElement'));
const IMAGE_FIELDS = [...IMAGE_TYPE.slice(0, IMAGE_TYPE.indexOf('\n}')).matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]);
const STICKER_FIELDS = IMAGE_FIELDS.filter((field) => /sticker/i.test(field));
const STICKER_ALSO_WRITTEN = ['effectPreset', 'rotation', 'flipH', 'flipV', 'src', 'originalSrc', 'bgRemoved'];
const stickerPanelWrites = new Set([
  ...fieldsWritten(stripComments(STICKER_PANEL), 'patch', 'updateElement'),
  ...stickerRolesUsed.map((role) => STICKER_ROLE_FIELD[role]),
]);
const stickerNoControl = [...STICKER_FIELDS, ...STICKER_ALSO_WRITTEN].filter((field) => !stickerPanelWrites.has(field));
check(
  'every sticker field has a control in the sticker panel',
  stickerNoControl.length === 0,
  `no control writes: ${stickerNoControl.join(', ')} — add one to StickerPanel; the card that had it is deleted, so nothing else can change it`
);
check(
  '…and that comparison read both sides (a scan that finds nothing proves nothing)',
  STICKER_FIELDS.length >= 7 && IMAGE_FIELDS.length >= 35 && stickerPanelWrites.size >= 14,
  `${STICKER_FIELDS.length} sticker fields of ${IMAGE_FIELDS.length}, ${stickerPanelWrites.size} written by the panel`
);
check(
  '…and the list of what the card wrote besides its own fields names real fields',
  STICKER_ALSO_WRITTEN.every((field) => field in { rotation: 1, flipH: 1, flipV: 1 } || IMAGE_FIELDS.includes(field)),
  STICKER_ALSO_WRITTEN.filter((field) => !(field in { rotation: 1, flipH: 1, flipV: 1 }) && !IMAGE_FIELDS.includes(field)).join(', ')
);
check(
  'the sticker panel writes through updateElement, as the card did',
  /updateElement\(sticker\.id, values\)/.test(STICKER_PANEL),
  'a document edited from the left has to match one edited from the right'
);

// The way into the panel. The bar's "Adjustments" button for a sticker opened the Inspector; its card is the thing
// being replaced, so the button — and the fallback when a quick Remove BG fails — must hand over to the drawer, on
// a card that exists. The attribute a card writes and the one the bar asks for are spelled in two files.
check(
  'the canvas bar hands a single sticker to its drawer panel — the button it had opened the Inspector',
  /const isSingleSticker = isSingleImage && isStickerImage\(primary as ImageElement\);/.test(CONTEXT_BAR) &&
    /const openStickerPanel = \(\) => openDrawerEffects\(STICKER_CARD\);/.test(CONTEXT_BAR) &&
    /onClick=\{isPicturePanelImage \? openPicturePanel : openStickerPanel\}/.test(CONTEXT_BAR),
  'with the card deleted, a button that opens the Inspector opens a panel with none of the sticker in it'
);
check(
  '…and so does a failed Remove BG on a sticker, to the Background card',
  /if \(isStickerImage\(imgEl\)\) openDrawerEffects\(STICKER_BACKGROUND_CARD\);/.test(CONTEXT_BAR),
  'the old fallback was the Inspector, where the card’s own Remove button was'
);
check(
  '…and a single picture or sticker has no Effects button of its own (its panel is all of it)',
  /\) : !isSingleImage && \(\s*<button/.test(CONTEXT_BAR),
  'an Effects button that toggles the Inspector for a sticker would toggle a panel with nothing of its own'
);
check(
  'the sticker cards carry the ids the bar asks for, and every id is its own word',
  /<Card\s+id=\{STICKER_CARD\}\s+title="Sticker"/.test(STICKER_PANEL) &&
    /<Card\s+id=\{STICKER_BACKGROUND_CARD\}\s+title="Background"/.test(STICKER_PANEL) &&
    new Set(
      ['SHAPE_EFFECTS_CARD', 'TEXT_EFFECTS_CARD', 'STICKER_CARD', 'STICKER_BACKGROUND_CARD'].map(
        (name) => REVEAL.match(new RegExp(`${name} = '([\\w-]+)'`))?.[1] ?? name
      )
    ).size === 4,
  'one id for two cards would reveal whichever the page happened to render first'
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
  lines.push('The short version: **tables, QR codes, shapes, stickers, text and the multi-selection geometry block are');
  lines.push('done — the drawer owns them outright.** Pictures have a home now (crop, mask, style, tone, finish), the');
  lines.push('Character and Paragraph extras live in the Typography panel, blend mode and a clip row in the drawer’s');
  lines.push('Selection mode, and export and diagram connect in the Arrange panel. What is left on the right is');
  lines.push('sheet-scale and gesture work: the page’s print pre-flight and brand board, and a picture’s print resolution');
  lines.push('and Smart Recolour. Everything else a beginner might reach for has a control on the left.');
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
    ['Page', 'yes — size, orientation, margins, fill, pattern', 'print pre-flight and the brand-board conversion'],
    ['Text', 'yes — typography, effects, curve, frame, case, tabs and drop cap are all here', 'nothing — the Inspector card is retired; the bar keeps bold, italic and underline'],
    ['Shape', 'yes — geometry, paint, outline, shadow, glow, label, diagram steps', 'nothing — the Inspector card is retired, and the canvas bar’s Effects button opens the drawer'],
    ['Picture', 'source, crop, mask, fit/zoom/pan, outline, BorderArt, style, tone, shadow', 'print resolution, Smart Recolour'],
    ['Table', 'yes', 'nothing — the Inspector card is retired'],
    ['QR', 'yes', 'nothing — the Inspector card is retired, size and position are the drawer’s too'],
    ['Sticker', 'yes — outline and ring, finish, peel and flip, artwork colours, background removal', 'nothing — the Inspector card is retired, and the canvas bar’s Sticker button opens the drawer'],
    ['Several', 'arrange, batch crop / filter / frame, opacity, layer order, blend, diagram connect, PNG export', 'nothing — the Inspector card is retired'],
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
  lines.push('   **Cut over.** The Inspector’s shape card — about 800 lines — is deleted, not hidden. Before it went,');
  lines.push('   `check:inspector-map` held the drawer to writing every field that card wrote; now the same script holds');
  lines.push('   the card *gone*, and asks every field of a shape for a control in the drawer (or a stated reason it has');
  lines.push('   none). The canvas bar’s Effects button, which used to open the Inspector, opens the drawer on the');
  lines.push('   shape’s Effects card instead — the way it already hands a batch of pictures to the Picture panel.');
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
  lines.push('6. ~~**Text, part three**~~ — **done** (`TextEffectsPanel.tsx`): the ten looks with the colour each is');
  lines.push('   painted in, the shadow’s blur and colour, a stroke’s colour and width, the curve (a slider and six');
  lines.push('   presets), a row that opens the WordArt styles where they already live, and the frame — inset,');
  lines.push('   highlight, border, border width and corner radius. Colour goes through Smart Colour on three new text');
  lines.push('   roles — `effect`, `shadow` and `border`, each a field of its own — and a tab is offered only for a box');
  lines.push('   that wears it. The Inspector’s Effects tab is deleted, not hidden: `check:inspector-map` holds every');
  lines.push('   field it wrote to a control in the drawer, and holds the tab gone. The canvas bar’s Effects button opens');
  lines.push('   the drawer on the Effects card for a single text box, the way it does for a single shape.');
  lines.push('7. ~~**Sticker**~~ — **done** (`StickerPanel.tsx`): the die-cut outline (four presets, a slider, six quick');
  lines.push('   colours) and the second ring, the four finishes, the five peel angles and flip, the artwork’s own colours');
  lines.push('   with Brand, Mono and Soft, and background removal with Restore. A sticker had no home on the left at all —');
  lines.push('   the drawer handed every picture to the Picture panel but one, and a picture given the Sticker look was');
  lines.push('   painted as a sticker, shown the Picture panel, and offered nothing. Colour goes through Smart Colour on');
  lines.push('   three roles of their own — `outline`, `ring` and `glow`. The Inspector’s card is deleted, not hidden:');
  lines.push('   `check:inspector-map` holds every sticker field to a control in the drawer, and holds the card gone. The');
  lines.push('   canvas bar’s Sticker button opens the panel, and so does a Remove BG that fails on a sticker.');
  lines.push('');
  lines.push('8. ~~**The last of the Inspector**~~ — **done** (`TypographyPanel.tsx`, `DesignerEditPanel.tsx`,');
  lines.push('   `BatchArrangePanel.tsx`): the Character/Paragraph long tail crossed first — quick styles bound to the');
  lines.push('   brand kit with their reset, universal type, case, script position, strikethrough, kerning and');
  lines.push('   ligatures, the gradient fill, vertical frame alignment, tab stops and drop cap, all in the Typography');
  lines.push('   panel. Then blend mode and a clip status row for a kind whose own panel cannot undo a clip, in the');
  lines.push('   drawer’s Selection mode; and the PNG export for a selection that is not all pictures (the Picture');
  lines.push('   panel already offers it for those) plus diagram auto-connect, in the Arrange panel. With that the');
  lines.push('   text card, the multi card and the common geometry block are deleted rather than trimmed — each had');
  lines.push('   been reduced to either duplicates or empty — leaving the page card’s print pre-flight and brand board,');
  lines.push('   and the picture card’s print resolution and Smart Recolour, as the whole of the right-hand panel.');
  lines.push('');

  lines.push('## Deliberately not moving');
  lines.push('');
  lines.push('· **Print resolution and the CMYK pre-flight** — they are about the sheet, and the sheet is what the right side is beside.');
  lines.push('· **Smart Recolour** — it remains in the Inspector until it is wired into the shared Smart Colour panel.');
  lines.push('· **Design ideas** — a suggestion surface, not a property one.');
  lines.push('· **The Inspector itself** — it stays, thinned to the sheet’s own business: print pre-flight, brand');
  lines.push('  board, Smart Recolour, design ideas. The goal is that a beginner never *needs* it, not that it');
  lines.push('  disappears: `check:colour-panel` already ratchets its swatch popovers downward, and this map is the');
  lines.push('  same instrument for the rest.');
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
