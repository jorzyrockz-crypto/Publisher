/**
 * The plate behind a WordArt headline, held to the four things that can go wrong silently:
 *
 *  1. **A plate appears where none was drawn.** A backdrop is a preset's artwork, not an option, so
 *     exactly nine styles carry one and every other style must resolve to nothing however the box
 *     is configured. "Enhance the backdrop" must never mean "add one".
 *  2. **The plate stops tracking the type.** Padding is authored at the 72 px reference; if it is
 *     applied as fixed pixels, a 140 px title gets a plate sized for a caption.
 *  3. **The editor and the export drift.** Both painters must take their geometry from
 *     `wordArtBackdropLayers`, and the canvas must be handed the *resolved* backdrop rather than the
 *     style id — the bug that made every override invisible in the PNG.
 *  4. **A command type the canvas cannot replay.** The exporter walks `M`/`L`/`Q`; a cubic would
 *     paint in the DOM and vanish from every export.
 *
 *   npm run check:wordart-backdrop
 */
import { readFileSync } from 'node:fs';
import {
  WORD_ART_CONFIG_KEYS,
  WORD_ART_STYLES,
  WORDART_REFERENCE_SIZE,
  resolveWordArtBackdrop,
  resolveWordArtConfig,
  resolveWordArtPaint,
  unionBackdropBox,
  WORDART_TILE_GLYPH_BOX,
  wordArtBackdropLayers,
  wordArtHasBackdrop,
  wordArtPaint,
  wordArtPlatePlacement,
} from '../src/utils/wordArt.ts';
import { WORDART_COLOUR_KEYS } from '../src/types/colourControl.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

const BOX = { x: 40, y: 100, width: 420, height: 96 };

/** A CSS percentage against its expected value, allowing the two-decimal rounding it is written at. */
const place_ok = (given, expected) => Math.abs(parseFloat(given) - Math.round(expected * 100) / 100) < 0.011;

/** Every style that was drawn with a plate, and the plate it was drawn with. */
const PLATE_STYLES = [
  ['brush-sunshine', 'brush-swipe'],
  ['brush-blush', 'brush-swipe'],
  ['pill-highlight', 'pastel-pill'],
  ['wood-plank-action', 'wood-plank'],
  ['eco-ribbon', 'ribbon-banner'],
  ['parchment-script', 'brush-swipe'],
  ['folklore-wood', 'wood-plank'],
  ['storytime-banner', 'ribbon-banner'],
  ['champs-gold-ribbon', 'ribbon-banner'],
];

/** @type {import('../src/types/publisher.ts').TextElement} */
const base = {
  id: 'txt-backdrop',
  type: 'text',
  x: 40,
  y: 100,
  width: 420,
  height: 96,
  rotation: 0,
  zIndex: 3,
  text: 'SARI-SARI',
  fontFamily: 'Fredoka',
  fontSize: WORDART_REFERENCE_SIZE,
  fontWeight: 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#1e293b',
  textAlign: 'left',
  verticalAlign: 'top',
  columns: 1,
  columnGap: 12,
  lineHeight: 1.2,
  padding: 0,
  isWordArt: true,
  wordArtStyle: 'brush-sunshine',
};

// ── 1. Which styles carry a plate, and which must never gain one ────────────────────────────────
const carriers = WORD_ART_STYLES.filter((style) => wordArtHasBackdrop(style.id)).map((style) => style.id);
check('nine styles carry a plate', carriers.length === 9, String(carriers.length));
for (const [id, type] of PLATE_STYLES) {
  check(`${id} carries a plate`, carriers.includes(id));
  check(`${id} paints a ${type}`, wordArtPaint(id)?.backdrop?.type === type, wordArtPaint(id)?.backdrop?.type);
}

for (const style of WORD_ART_STYLES) {
  const plate = resolveWordArtBackdrop({ ...base, wordArtStyle: style.id });
  const expected = wordArtHasBackdrop(style.id);
  check(`${style.id}: a plate only where one was drawn`, Boolean(plate) === expected);
}

// ── 2. Geometry: padding follows the type, the box contains the letters, the commands replay ─────
const authored = wordArtPaint('brush-sunshine').backdrop;
for (const [id] of PLATE_STYLES) {
  const plate = wordArtPaint(id).backdrop;
  const layers = wordArtBackdropLayers(id, BOX);
  check(`${id}: has layers`, Boolean(layers?.layers.length));
  check(`${id}: padding contains the glyph box`, Boolean(
    layers &&
      layers.box.x <= BOX.x &&
      layers.box.y <= BOX.y &&
      layers.box.x + layers.box.width >= BOX.x + BOX.width &&
      layers.box.y + layers.box.height >= BOX.y + BOX.height
  ));
  check(`${id}: the plate is bigger than the letters`, Boolean(
    layers && layers.box.width > BOX.width && layers.box.height > BOX.height
  ));
  check(`${id}: padding is the authored padding at the reference size`, Boolean(
    layers &&
      Math.abs(layers.box.x - (BOX.x - (plate.paddingX ?? 24))) < 0.001 &&
      Math.abs(layers.box.y - (BOX.y - (plate.paddingY ?? 10))) < 0.001
  ));
  for (const layer of layers.layers) {
    check(`${id}: only M/L/Q commands`, layer.commands.every((c) => c.c === 'M' || c.c === 'L' || c.c === 'Q'));
    check(`${id}: every layer is visible`, layer.alpha > 0, String(layer.alpha));
    // A grain line is a single stroke straight from `M` to `Q` — two commands, not two hundred.
    check(`${id}: every layer draws a path`, /^M/.test(layer.d) && layer.commands.length >= 2);
  }
  const again = wordArtBackdropLayers(id, BOX);
  check(`${id}: geometry is deterministic`, JSON.stringify(again) === JSON.stringify(layers));
}

// The reference size is the one the presets were drawn at, so the plate there is unchanged.
const atReference = wordArtBackdropLayers('brush-sunshine', BOX, WORDART_REFERENCE_SIZE).box;
check('reference padding X is the authored 28', Math.abs(atReference.width - (BOX.width + authored.paddingX * 2)) < 0.001);
const atDouble = wordArtBackdropLayers('brush-sunshine', BOX, WORDART_REFERENCE_SIZE * 2).box;
check('double type, double padding', Math.abs(atDouble.width - (BOX.width + authored.paddingX * 4)) < 0.001);
const atHalf = wordArtBackdropLayers('brush-sunshine', BOX, WORDART_REFERENCE_SIZE / 2).box;
check('half type, half padding', Math.abs(atHalf.width - (BOX.width + authored.paddingX)) < 0.001);

// Spread multiplies on top of the type ratio — the one slider the panel offers.
const spread = wordArtBackdropLayers({ ...authored, spread: 1.5 }, BOX, WORDART_REFERENCE_SIZE).box;
check('spread 1.5 widens the plate proportionally', Math.abs(spread.width - (BOX.width + authored.paddingX * 3)) < 0.001);
const none = wordArtBackdropLayers(undefined, BOX);
check('no backdrop, no layers', none === undefined);
check('no box, no layers', wordArtBackdropLayers('brush-sunshine', undefined) === undefined);

// ── 3. Resolution: the preset's plate, recoloured, resized or hidden — never invented ───────────
for (const [id] of PLATE_STYLES) {
  const preset = wordArtPaint(id).backdrop;
  const plain = resolveWordArtBackdrop({ ...base, wordArtStyle: id });
  check(`${id}: an untouched box paints the preset's plate`, plain?.color === preset.color && plain?.type === preset.type);

  const recoloured = resolveWordArtBackdrop({ ...base, wordArtStyle: id, wordArtConfig: { backdropColor: '#123456' } });
  check(`${id}: the box recolours the plate`, recoloured?.color === '#123456');
  check(`${id}: recolouring keeps the artwork`, recoloured?.type === preset.type);

  const spreadBox = resolveWordArtBackdrop({ ...base, wordArtStyle: id, wordArtConfig: { backdropSpread: 1.5 } });
  check(`${id}: the box resizes the plate`, spreadBox?.spread === 1.5);

  const hidden = resolveWordArtBackdrop({ ...base, wordArtStyle: id, wordArtConfig: { backdropHidden: true } });
  check(`${id}: the box hides the plate`, hidden === undefined);
}

check(
  'a style with no plate cannot be given one',
  resolveWordArtBackdrop({
    ...base,
    wordArtStyle: 'rainbow',
    wordArtConfig: { backdropColor: '#123456', backdropSpread: 2, backdropScope: 'block' },
  }) === undefined
);
check('plain text has no plate', resolveWordArtBackdrop({ ...base, isWordArt: false }) === undefined);

// One fold: the helper the DOM reads and the paint the exporter reads must be the same object.
for (const [id] of PLATE_STYLES) {
  const cfg = { backdropColor: '#0f766e', backdropSpread: 1.25 };
  const el = { ...base, wordArtStyle: id, wordArtConfig: cfg };
  check(`${id}: the DOM helper and the exporter agree`, Boolean(
    JSON.stringify(resolveWordArtBackdrop(el)) === JSON.stringify(resolveWordArtPaint(el)?.backdrop)
  ));
}

// The panel's seed must describe what is painted, or the first slider move jumps the headline.
const seeded = resolveWordArtConfig(base);
check('seed: the plate is on', seeded.backdropHidden === false);
check('seed: the spread is the authored one', seeded.backdropSpread === 1);
check('seed: one plate per line', seeded.backdropScope === 'line');
check('seed: the colour is the preset\'s own', seeded.backdropColor === authored.color, seeded.backdropColor);

// ── 4. `block` scope: one plate around every line ────────────────────────────────────────────────
const lines = [
  { x: 10, y: 20, width: 100, height: 40 },
  { x: 30, y: 70, width: 140, height: 40 },
];
const union = unionBackdropBox(lines);
check('union: left edge', union.x === 10);
check('union: top edge', union.y === 20);
check('union: right edge', union.x + union.width === 170);
check('union: bottom edge', union.y + union.height === 110);
check('union: empty list is empty', JSON.stringify(unionBackdropBox([])) === JSON.stringify({ x: 0, y: 0, width: 0, height: 0 }));

const blockPlate = wordArtBackdropLayers('brush-sunshine', union, 72);
const perLine = lines.map((line) => wordArtBackdropLayers('brush-sunshine', line, 72));
check('block: one padded plate', blockPlate !== undefined);
check(
  'block: the plate covers the union, not the sum of the lines',
  blockPlate.box.width === union.width + authored.paddingX * 2 &&
    blockPlate.box.width < perLine[0].box.width + perLine[1].box.width
);
check('block: every line sits inside it', lines.every((line) =>
  line.x >= blockPlate.box.x &&
  line.y >= blockPlate.box.y &&
  line.x + line.width <= blockPlate.box.x + blockPlate.box.width &&
  line.y + line.height <= blockPlate.box.y + blockPlate.box.height
));

// ── 5. The gallery tile previews the plate it is selling ───────────────────────────────────────
// The tile is stretched to a preview word rather than measured, so the padded box is expressed as an
// inset of the glyph box; the proportions are the editor's.
const tilePlate = wordArtBackdropLayers('brush-sunshine', WORDART_TILE_GLYPH_BOX, WORDART_REFERENCE_SIZE);
const placement = wordArtPlatePlacement(tilePlate.box, WORDART_TILE_GLYPH_BOX);
const insetX = ((tilePlate.box.x - WORDART_TILE_GLYPH_BOX.x) / WORDART_TILE_GLYPH_BOX.width) * 100;
const insetY = ((tilePlate.box.y - WORDART_TILE_GLYPH_BOX.y) / WORDART_TILE_GLYPH_BOX.height) * 100;
check('tile: the plate starts left of the word', place_ok(placement.left, insetX), placement.left);
check('tile: the plate starts above the word', place_ok(placement.top, insetY), placement.top);
check(
  'tile: the plate is wider than the word',
  place_ok(placement.width, (tilePlate.box.width / WORDART_TILE_GLYPH_BOX.width) * 100),
  placement.width
);
check(
  'tile: the plate is taller than the word',
  place_ok(placement.height, (tilePlate.box.height / WORDART_TILE_GLYPH_BOX.height) * 100),
  placement.height
);
check(
  'tile: the plate covers the word on both axes',
  parseFloat(placement.left) <= 0 &&
    parseFloat(placement.top) <= 0 &&
    parseFloat(placement.left) + parseFloat(placement.width) >= 100 &&
    parseFloat(placement.top) + parseFloat(placement.height) >= 100
);
// Every plate style must resolve geometry for the tile, and no other style may.
for (const style of WORD_ART_STYLES) {
  const backdrop = wordArtPaint(style.id)?.backdrop;
  const tile = backdrop ? wordArtBackdropLayers(backdrop, WORDART_TILE_GLYPH_BOX, WORDART_REFERENCE_SIZE) : undefined;
  check(`tile ${style.id}: a plate exactly where the style has one`, Boolean(tile) === Boolean(backdrop));
}

// ── 6. Wiring: the keys exist and both painters read the resolved backdrop ──────────────────────
for (const key of ['backdropHidden', 'backdropColor', 'backdropSpread', 'backdropScope']) {
  check(`config key ${key} is registered`, WORD_ART_CONFIG_KEYS.includes(key));
  check(`config key ${key} resolved by the seed`, seeded[key] !== undefined || key === 'backdropHidden');
}
check('the plate colour is a colour the drawer can own', WORDART_COLOUR_KEYS.includes('backdropColor'));

const dom = readFileSync('src/components/canvas/ElementRenderer.tsx', 'utf8');
check('DOM: the plate is resolved from the element', /resolveWordArtBackdrop\(element\)/.test(dom));
check('DOM: the plate is built with the type size', /wordArtBackdropLayers\(plate, box, element\.fontSize\)/.test(dom));
check('DOM: block scope paints one plate', /backdropScope === 'block'/.test(dom) && /unionBackdropBox\(boxes\)/.test(dom));

const canvas = readFileSync('src/utils/wordArtCanvas.ts', 'utf8');
check('canvas: the resolved backdrop is painted, not the style id', /drawBrushBackdrop\(ctx, line\.box, spec\.backdrop, scale,/.test(canvas));
check('canvas: the style id is no longer passed', !/drawBrushBackdrop\(ctx, line\.box, spec\.id/.test(canvas));
check('canvas: a block plate can suppress the per-line one', /if \(!options\.skipBackdrop\)/.test(canvas));
check('canvas: gradients survive the replay', /layer\.gradient/.test(canvas));
check('canvas: strokes survive the replay', /layer\.stroke/.test(canvas));

const renderer = readFileSync('src/utils/canvasRenderer.ts', 'utf8');
check('export: block scope paints once', /drawBrushBackdrop\(ctx, blockPlate, spec\.backdrop/.test(renderer));
check('export: per-line plates are skipped for it', /skipBackdrop: Boolean\(blockPlate\)/.test(renderer));

const panel = readFileSync('src/components/canvas/WordArtRailPanel.tsx', 'utf8');
check('panel: the section exists', /section === 'wordart-backdrop'/.test(panel));
check('panel: the plate can be hidden', /backdropHidden: hidden/.test(panel));
check('panel: the plate can be recoloured', /colourKey="backdropColor"/.test(panel));
check('panel: the plate can be resized', /liveValue\('backdropSpread'\)/.test(panel));
check('panel: the scope can be switched', /apply\(\{ backdropScope: scope \}\)/.test(panel));
check('panel: a style without a plate says so', /paints no plate behind its letters/.test(panel));

const bar = readFileSync('src/components/canvas/WordArtActionBar.tsx', 'utf8');
check('bar: the chip opens the section', /open\('wordart-backdrop'\)/.test(bar));
check('bar: the chip only exists where a plate does', /wordArtHasBackdrop\(element\.wordArtStyle\)/.test(bar));

const plateComponent = readFileSync('src/components/common/WordArtPlate.tsx', 'utf8');
check('one plate renderer, shared', /data-wordart-backdrop/.test(plateComponent));
check('the plate keeps its gradient ramps', /wa-plate-grad-/.test(plateComponent));
check('the plate is stretched into the caller\'s box', /preserveAspectRatio="none"/.test(plateComponent));

const grid = readFileSync('src/components/common/WordArtPresetGrid.tsx', 'utf8');
check('tile: shows the plate', /<WordArtPlatePreview/.test(grid));
check('tile: only where the style has one', /paint\?\.backdrop/.test(grid));
check('tile: the word paints over the plate', /className=\{`relative font-extrabold/.test(grid));

// The preview measures its word and authors the plate for it: a fixed reference box stretched onto the
// word squashed the silhouette by up to a fifth, which is exactly what "preview vs output" was.
const preview = readFileSync('src/components/common/WordArtPlate.tsx', 'utf8');
check('tile: the plate is authored for the measured word', /wordArtBackdropLayers\(backdrop, \{ x: 0, y: 0, width: glyph\.width, height: glyph\.height \}, fontSize\)/.test(preview));
check('tile: the glyph box is the type size, like a line box', /const glyph = layout \? \{ width: layout\.width, height: fontSize \}/.test(preview));
check('tile: the type follows the tile, not a constant', /fontSize: number/.test(preview) && /fontSize=\{tileFontSize\}/.test(grid));
check('tile: a late font is measured again', /ResizeObserver/.test(preview));
check('tile: server markup still has a plate', /WORDART_TILE_GLYPH_BOX, WORDART_REFERENCE_SIZE\)/.test(preview));

const editorPlate = readFileSync('src/components/canvas/ElementRenderer.tsx', 'utf8');
check('editor: uses the same plate renderer', /<WordArtPlate/.test(editorPlate));
check('editor: passes the element as the marker', /marker=\{element\.id\}/.test(editorPlate));

// The stylesheet used to carry a colour variable no rule ever read. The tile paints real paths now,
// so a dead variable would be a promise nothing keeps.
check('no dead --wordart-backdrop variable in the generator', !/--wordart-backdrop/.test(readFileSync('src/utils/wordArt.ts', 'utf8')));
check('no dead --wordart-backdrop variable in the stylesheet', !/--wordart-backdrop/.test(readFileSync('src/index.css', 'utf8')));

const controls = readFileSync('src/constants/textControls.ts', 'utf8');
check('the section is registered with a title', /'wordart-backdrop': 'Backdrop'/.test(controls));

// ── 7. Rendered: the gallery really mounts the plate, with the geometry the canvas would paint ───
{
  const { createServer } = await import('vite');
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  try {
    const { WordArtPresetGrid } = await server.ssrLoadModule('/src/components/common/WordArtPresetGrid.tsx');
    const html = renderToStaticMarkup(
      React.createElement(WordArtPresetGrid, { styles: WORD_ART_STYLES, onPick: () => {}, size: 'rail' })
    );
    const markers = html.match(/data-wordart-backdrop="tile-[a-z0-9-]+"/g) ?? [];
    check('rendered grid: nine tiles carry a plate', markers.length === 9, String(markers.length));
    for (const [id] of PLATE_STYLES) {
      check(`rendered grid: ${id} previews its plate`, markers.includes(`data-wordart-backdrop="tile-${id}"`));
    }
    // The tile paints the same paths the exporter would — a stretched box, not different artwork.
    const tileGeometry = wordArtBackdropLayers('brush-sunshine', WORDART_TILE_GLYPH_BOX, WORDART_REFERENCE_SIZE);
    for (const layer of tileGeometry.layers) {
      check('rendered grid: the tile paints the exporter\'s path', html.includes(layer.d));
    }
    check('rendered grid: a style with no plate mounts nothing', !html.includes('tile-rainbow'));
  } finally {
    await server.close();
  }
}

console.log(
  failures === 0 ? `wordart backdrop: ${total}/${total} checks passed` : `${failures} FAILURES of ${total}`
);
process.exitCode = failures === 0 ? 0 : 1;
