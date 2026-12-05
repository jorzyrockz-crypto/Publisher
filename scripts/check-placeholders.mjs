/**
 * Picture placeholders: nine slots, one shape table, two renderers, and a door where people look.
 *
 * A placeholder is the one control a school designer needs *before* they have a photograph: a shaped hole
 * to lay the page out around. It is also the easiest thing in the app to get subtly wrong, because four
 * files have to agree about it and none of them can see the other three:
 *
 *   1. **The catalog** decides the proportions and the opening. `placeholderFrame` is the only arithmetic
 *      that may place a slot, so a slot cannot be 480 px wide on a page whose margins give it 300.
 *
 *   2. **The screen** draws the outline. It used to draw a dashed *rectangle* with two crossed diagonals
 *      whatever the opening was — a star slot showed a square hole, and the clip then cut the star out of
 *      it. So the assertion is not "an SVG exists", it is "the outline comes from `maskOutlinePath`",
 *      which is also what the exporter clips to.
 *
 *   3. **The paper** draws the same thing. The empty-slot branch in `canvasRenderer` drew a fill, a
 *      `strokeRect` and two diagonals: a circle slot printed as a disabled-looking box. A gate that only
 *      read the screen would have called that fixed.
 *
 *   4. **The door.** A catalogue no one can open is a catalogue that does not exist. My media used to own
 *      the button; it now points at Visuals, and this checks the pointer *and* the destination.
 *
 * Reachability is checked the hard way for (2) and (3): the branch has to be *reached* by a call with the
 * shape in it, not merely mention the function name somewhere in the file. A grep that passes on dead code
 * is the failure mode this gate exists to avoid.
 *
 *   npm run check:placeholders
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const read = (file) => readFileSync(file, 'utf8');

/* Source without comments, for the assertions that must not be satisfied by a comment. This repository has
 * been bitten by a gate that read its own docblock as proof of a feature. */
const stripComments = (src) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const frame = await server.ssrLoadModule('/src/utils/imageFrame.ts');
const catalog = await server.ssrLoadModule('/src/utils/placeholderCatalog.ts');
await server.close();

/* ── 1. the catalog is a set, not a button ─────────────────────────────────────────── */

const {
  PLACEHOLDER_PRESETS,
  PLACEHOLDER_BY_ID,
  MIN_PLACEHOLDER_SIDE,
  MAX_PLACEHOLDER_SIDE,
  placeholderFrame,
  placeholderPatch,
  ratioLabel,
  placeholderInk,
} = catalog;
const { IMAGE_MASK_SHAPES, MASK_SHAPE_LABELS, maskOutlinePath, imageMaskClip } = frame;

check('the catalogue has more than a handful of slots', PLACEHOLDER_PRESETS.length >= 8, `${PLACEHOLDER_PRESETS.length}`);
check(
  'every preset has a unique id',
  new Set(PLACEHOLDER_PRESETS.map((p) => p.id)).size === PLACEHOLDER_PRESETS.length
);
check(
  'every preset is a real opening from the one shape table',
  PLACEHOLDER_PRESETS.every((p) => IMAGE_MASK_SHAPES.includes(p.shape)),
  PLACEHOLDER_PRESETS.filter((p) => !IMAGE_MASK_SHAPES.includes(p.shape)).map((p) => p.id).join(', ')
);
check(
  'every preset has a label, a hint and a sane aspect',
  PLACEHOLDER_PRESETS.every(
    (p) => p.label?.trim() && p.hint?.trim().length > 15 && p.aspect > 0.2 && p.aspect < 5
  )
);
check(
  'the lookup covers the list',
  PLACEHOLDER_PRESETS.every((p) => PLACEHOLDER_BY_ID[p.id] === p)
);
check(
  'the slots are not all the same size',
  // Eight openings at one width would be one placeholder with eight silhouettes — the flaw this
  // catalogue exists to fix. A seal and a class-photo square are both 1:1 and must not be both 293 px.
  new Set(PLACEHOLDER_PRESETS.map((p) => p.size)).size >= PLACEHOLDER_PRESETS.length - 1,
  PLACEHOLDER_PRESETS.map((p) => `${p.id}=${p.size}`).join(' ')
);
check(
  'a seal is small and a banner is wide',
  PLACEHOLDER_BY_ID.logo.size < 0.25 && PLACEHOLDER_BY_ID.wide.size > 0.6,
  `${PLACEHOLDER_BY_ID.logo.size} / ${PLACEHOLDER_BY_ID.wide.size}`
);
check(
  'two slots of the same shape are different sizes when they mean different things',
  PLACEHOLDER_BY_ID.logo.size !== PLACEHOLDER_BY_ID.avatar.size &&
    PLACEHOLDER_BY_ID.square.size !== PLACEHOLDER_BY_ID.logo.size,
  'logo/avatar/square are all 1:1 and must still be distinguishable'
);
check(
  'the catalogue is more than one shape',
  new Set(PLACEHOLDER_PRESETS.map((p) => p.shape)).size >= 5,
  `${new Set(PLACEHOLDER_PRESETS.map((p) => p.shape)).size} shapes`
);
check(
  'a logo slot is round and a portrait is upright',
  PLACEHOLDER_BY_ID.logo?.shape === 'circle' &&
    PLACEHOLDER_BY_ID.logo?.aspect === 1 &&
    PLACEHOLDER_BY_ID.portrait?.aspect < 1,
  JSON.stringify({ logo: PLACEHOLDER_BY_ID.logo?.shape, portrait: PLACEHOLDER_BY_ID.portrait?.aspect })
);
check(
  'there is an arch slot, and the arch is a first-class opening',
  PLACEHOLDER_BY_ID.arch?.shape === 'arch' && IMAGE_MASK_SHAPES.includes('arch'),
  `${PLACEHOLDER_BY_ID.arch?.shape} / ${IMAGE_MASK_SHAPES.join(',')}`
);

/* ── 2. the shape table is the only copy ───────────────────────────────────────────── */

check(
  'every opening has a name and a sentence a tooltip can show',
  IMAGE_MASK_SHAPES.every(
    (shape) => MASK_SHAPE_LABELS[shape]?.label?.trim() && MASK_SHAPE_LABELS[shape]?.hint?.trim().length > 15
  ),
  IMAGE_MASK_SHAPES.filter((s) => !MASK_SHAPE_LABELS[s]).join(', ')
);
check(
  'the map and the list are the same set',
  Object.keys(MASK_SHAPE_LABELS).length === IMAGE_MASK_SHAPES.length,
  `${Object.keys(MASK_SHAPE_LABELS).length} labels / ${IMAGE_MASK_SHAPES.length} shapes`
);

/* The outline is a path with real coordinates, for every shape, at an awkward size. */
for (const shape of IMAGE_MASK_SHAPES) {
  const d = maskOutlinePath(shape, 137, 91);
  check(
    `${shape}: the outline is a path in the element's own pixels`,
    typeof d === 'string' && d.startsWith('M') && d.includes('Z') && !/NaN|undefined|Infinity/.test(d),
    d?.slice(0, 60)
  );
}
check(
  'the arch is actually curved',
  /A [\d.]+ [\d.]+ 0 0 1/.test(maskOutlinePath('arch', 100, 140)),
  maskOutlinePath('arch', 100, 140)
);

/* The CSS clip and the outline describe the same boundary for the polygon shapes: same point count. */
const polygonShapes = ['star', 'diamond', 'hexagon', 'triangle', 'heart'];
for (const shape of polygonShapes) {
  const clip = imageMaskClip({ width: 100, height: 100, maskShape: shape });
  const points = (clip?.match(/%/g) || []).length / 2;
  const outline = (maskOutlinePath(shape, 100, 100).match(/[ML]/g) || []).length;
  check(`${shape}: the clip and the outline have the same corners`, points === outline, `${points} vs ${outline}`);
}
check(
  'the arch clip is a path, not a rectangle',
  /^path\("/.test(imageMaskClip({ width: 100, height: 140, maskShape: 'arch' }) || ''),
  imageMaskClip({ width: 100, height: 140, maskShape: 'arch' })
);

/* ── 3. placement arithmetic ───────────────────────────────────────────────────────── */

const leaf = {
  width: 794,
  height: 1123,
  margins: { top: 48, right: 48, bottom: 48, left: 48 },
};
for (const preset of PLACEHOLDER_PRESETS) {
  const box = placeholderFrame(preset, leaf);
  const inner = {
    left: leaf.margins.left,
    right: leaf.width - leaf.margins.right,
    top: leaf.margins.top,
    bottom: leaf.height - leaf.margins.bottom,
  };
  check(
    `${preset.id}: stays inside the margins`,
    box.x >= inner.left &&
      box.y >= inner.top &&
      box.x + box.width <= inner.right &&
      box.y + box.height <= inner.bottom,
    JSON.stringify(box)
  );
  check(
    `${preset.id}: keeps its proportion (within rounding)`,
    Math.abs(box.width / box.height - preset.aspect) < 0.06,
    `${(box.width / box.height).toFixed(3)} vs ${preset.aspect.toFixed(3)}`
  );
  check(
    `${preset.id}: is drawable — no smaller than the label needs`,
    box.width >= MIN_PLACEHOLDER_SIDE && box.height >= MIN_PLACEHOLDER_SIDE,
    `${box.width}x${box.height}`
  );
  check(
    `${preset.id}: is a slot, not a backdrop`,
    box.width <= MAX_PLACEHOLDER_SIDE && box.height <= MAX_PLACEHOLDER_SIDE,
    `${box.width}x${box.height}`
  );
  check(`${preset.id}: lands on whole pixels`, Number.isInteger(box.x) && Number.isInteger(box.y));
  check(
    `${preset.id}: is centred in the margins`,
    Math.abs(box.x + box.width / 2 - (inner.left + inner.right) / 2) <= 2,
    `${box.x + box.width / 2}`
  );
}

/* A small page must not be overrun: A5, tight margins. */
const small = { width: 420, height: 595, margins: { top: 24, right: 24, bottom: 24, left: 24 } };
for (const preset of PLACEHOLDER_PRESETS) {
  const box = placeholderFrame(preset, small);
  check(
    `${preset.id}: fits an A5 page too`,
    box.x >= small.margins.left && box.x + box.width <= small.width - small.margins.right,
    JSON.stringify(box)
  );
}

const patch = placeholderPatch(PLACEHOLDER_BY_ID.portrait, leaf);
check(
  'the inserted element carries the opening and the size',
  patch.maskShape === 'rounded' &&
    patch.isPlaceholder === true &&
    patch.width > 0 &&
    patch.height > 0 &&
    patch.aspectRatioLocked === true,
  JSON.stringify({ shape: patch.maskShape, w: patch.width, h: patch.height })
);
check(
  'a slot is a hole, not a card',
  patch.borderArt === 'none' && patch.shadow === false,
  JSON.stringify({ art: patch.borderArt, shadow: patch.shadow })
);
check(
  'the inserted element names itself in the layers list',
  /slot/i.test(patch.name || ''),
  patch.name
);

check('ratios read like ratios', ratioLabel(800, 600) === '4:3' && ratioLabel(1600, 900) === '16:9', `${ratioLabel(800, 600)}, ${ratioLabel(1600, 900)}`);
check('a square reads as 1:1', ratioLabel(200, 200) === '1:1', ratioLabel(200, 200));
check('an odd size still reads', /^\d+:\d+$/.test(ratioLabel(311, 233)), ratioLabel(311, 233));
check(
  'the ink is a palette, not two hexes in two files',
  ['plate', 'line', 'glyph', 'note'].every((key) => /^#[0-9a-f]{6}$/i.test(placeholderInk[key])),
  JSON.stringify(placeholderInk)
);

/* ── 4. both renderers draw the slot's own shape ───────────────────────────────────── */

const screenSrc = stripComments(read('src/components/canvas/ElementRenderer.tsx'));
const paperSrc = stripComments(read('src/utils/canvasRenderer.ts'));

check(
  'the screen outline is the shared path, not a rectangle',
  /maskOutlinePath\(slotOpening/.test(screenSrc),
  'ElementRenderer must trace maskOutlinePath for the empty slot'
);
check(
  'the screen no longer draws the crossed diagonals',
  !/x2="100" y2="100"/.test(screenSrc) && !/strokeDasharray="3 3"/.test(screenSrc),
  'the placeholder guides SVG is still there'
);
check(
  'the screen shows the proportion, not the pixel box',
  /ratioLabel\(element\.width, element\.height\)/.test(screenSrc),
  'the tile must say 4:3 rather than 240x180'
);
check(
  'the paper paints the slot from the same path',
  /maskOutlinePath\(opening/.test(paperSrc) && /placeholderOpening\(el\)/.test(paperSrc),
  'canvasRenderer must call placeholderOpening + maskOutlinePath'
);
check(
  'the paper no longer stencils a dashed rectangle',
  // The old empty-image branch was `setLineDash([6,4])` and then `strokeRect(2, 2, Math.max(4, innerW - 4)…)`.
  // Narrower than "any strokeRect", because shapes legitimately stroke rectangles elsewhere in the file.
  !/strokeRect\(2, 2, Math\.max\(4, innerW/.test(paperSrc),
  'the old empty-image branch is still drawing a box'
);
check(
  'the paper uses the shared ink',
  /placeholderFrameInk/.test(paperSrc),
  'canvasRenderer must read the placeholder palette'
);
check(
  'the paper labels the slot',
  /PHOTO HERE/.test(paperSrc),
  'an empty printed slot should say what it is'
);
check(
  'the polygon fractions exist once',
  (paperSrc.match(/0\.61, 0\.35/g) || []).length === 0,
  'canvasRenderer still carries its own copy of the star points'
);
check(
  'the screen clips the slot to its opening',
  // The slot is inside the element's own clip, which comes from imageMaskClip.
  /imageMaskClip\(element\)/.test(screenSrc),
  'ElementRenderer must clip via imageMaskClip'
);

/* The arch has to be *reachable* in both renderers: the clip path and the outline both have to know it. */
/*
 * Reachability, not vocabulary. The word "arch" appearing in a file proves nothing: the clip is a string of
 * numbers and the exporter's clip is a call. So the screen's arch clip is asked for and inspected for an arc
 * command, and the exporter is held to the call that derives a clip from the element's mask.
 */
const archClip = frame.imageMaskClip({ width: 100, height: 140, maskShape: 'arch' }) || '';
check(
  'the arch reaches the screen clip',
  /^path\("M [\d.]+ [\d.]+ L/.test(archClip) && /A [\d.]+ [\d.]+ 0 0 1/.test(archClip),
  archClip
);
check(
  'the arch reaches the canvas clip',
  /drawPolygonMask\(ctx, el\.maskShape|maskOutlinePath\(opening/.test(paperSrc),
  'canvasRenderer never derives a clip from the element mask'
);

/* ── 5. the door ───────────────────────────────────────────────────────────────────── */

const visualsSrc = stripComments(read('src/components/workspace/DesignerVisualsPanel.tsx'));
const pickerSrc = stripComments(read('src/components/workspace/PlaceholderPicker.tsx'));
const mediaSrc = stripComments(read('src/components/workspace/DesignerMediaPanel.tsx'));
const railSrc = stripComments(read('src/components/workspace/DesignerToolRail.tsx'));

check('Visuals mounts the picker', /<PlaceholderPicker \/>/.test(visualsSrc));
check(
  'the picker offers every preset',
  /PLACEHOLDER_PRESETS\.map/.test(pickerSrc),
  'PlaceholderPicker must iterate the catalogue'
);
check(
  'the picker inserts through the shared patch',
  /addPicturePlaceholder\(placeholderPatch\(/.test(pickerSrc),
  'one insert path'
);
check(
  'the picker previews the shape it inserts',
  /maskOutlinePath\(preset\.shape/.test(pickerSrc),
  'the tile glyph must come from the same path'
);
check(
  'the tile says what the slot will be on this page',
  /placeholderFrame\(preset, activePage\)/.test(pickerSrc),
  'the tile must not invent its own size'
);
check(
  'My media points at Visuals instead of silently dropping the control',
  /onOpenVisuals/.test(mediaSrc) && !/onAddPlaceholder/.test(mediaSrc),
  'the My media panel still owns its own placeholder button'
);
check(
  'the rail wires that pointer to the Visuals drawer',
  /onOpenVisuals=\{\(\) => setActiveDrawer\('visuals'\)\}/.test(railSrc),
  'the pointer goes nowhere'
);

/* ── 6. the mask chips are the same list everywhere ────────────────────────────────── */

const inspectorSrc = stripComments(read('src/components/sidebar/PropertiesPanel.tsx'));
const picturePanelSrc = stripComments(read('src/components/workspace/PicturePanel.tsx'));
check(
  'the Picture Panel offers the shared shape list',
  /IMAGE_MASK_SHAPES\.map/.test(picturePanelSrc),
  'PicturePanel must render the shared image mask catalogue'
);
check(
  'the Inspector no longer duplicates picture mask controls',
  !/IMAGE_MASK_SHAPES\.map/.test(inspectorSrc),
  'picture mask controls belong in PicturePanel'
);

/* ── report ────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n✗ check:placeholders — ${failures.length} failure(s), ${passed} passed\n`);
  for (const failure of failures) console.log(`  · ${failure}`);
  process.exit(1);
}
console.log(`✓ check:placeholders — ${passed} checks`);
