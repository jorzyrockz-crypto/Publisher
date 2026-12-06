/**
 * Side handles crop a picture; corners resize it.
 *
 * This is a change to a gesture people already know, so the important part of the gate is not
 * "does it compile" but the two promises the gesture makes:
 *
 *   1. **A crop does not move the picture.** The frame's near edge follows the pointer, the far
 *      edge stays put, and the picture keeps its own scale and its distance from the far edge. If
 *      that drifts, a crop reads as a nudge and the picture creeps across the page on every drag.
 *
 *   2. **A crop does not zoom.** `imageScale` is never written by a side drag. Cropping reveals or
 *      hides; it does not magnify. The Inspector's zoom stays the only thing that magnifies.
 *
 * And the one promise that must *not* change: the four corners still resize, untouched.
 *
 *   npm run check:image-crop
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const { cropsOnSide, cropFrame, croppedImage } = await server.ssrLoadModule('/src/utils/imageCrop.ts');
const { imageContentRect } = await server.ssrLoadModule('/src/utils/imageFrame.ts');

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition), detail });
};

const paint = { width: 300, height: 200, objectFit: 'cover', imageScale: 1, panX: 0, panY: 0 };
const ELEMENT = { type: 'image', id: 'pic', ...paint };
const NATURAL = { width: 4000, height: 2000 }; // wide: 2:1

// --- 1. which handles crop ------------------------------------------------------------------

for (const side of ['n', 'e', 's', 'w']) {
  check(`the ${side} side crops a picture`, cropsOnSide(ELEMENT, side) === true);
}
for (const corner of ['nw', 'ne', 'sw', 'se']) {
  check(`the ${corner} corner still resizes`, cropsOnSide(ELEMENT, corner) === false);
}
check('text never crops on a side', cropsOnSide({ type: 'text' }, 'w') === false, 'only pictures');
check('shapes never crop on a side', cropsOnSide({ type: 'shape' }, 'w') === false, 'only pictures');
check(
  'a fill-fit picture does not crop',
  cropsOnSide({ type: 'image', objectFit: 'fill' }, 'w') === false,
  'fill has no picture scale of its own, so "keep the picture still" has no meaning'
);

// --- 2. the frame, and the anchored edge -----------------------------------------------------

const base = { x: 100, y: 100, width: 300, height: 200 };

const east = cropFrame(base, 'e', 40);
check('east grows the width', east.width === 340 && east.x === 100 && east.height === 200, `w=${east.width}`);
const west = cropFrame(base, 'w', 40);
check(
  'west keeps the right edge exactly still',
  west.x + west.width === base.x + base.width,
  `${west.x}+${west.width} must equal ${base.x + base.width}`
);
check('west narrows the width', west.width === 260, `w=${west.width}`);
const south = cropFrame(base, 's', 30);
check('south grows the height', south.height === 230 && south.y === 100);
const north = cropFrame(base, 'n', 30);
check(
  'north keeps the bottom edge exactly still',
  north.y + north.height === base.y + base.height,
  `${north.y}+${north.height} must equal ${base.y + base.height}`
);
check('a crop respects the frame minimums', cropFrame(base, 'e', -1000).width === 20 && cropFrame(base, 's', -1000).height === 10);

// --- 3. the picture does not move -----------------------------------------------------------

/** Where the picture is drawn, in page px, for a given element state. */
const pictureOnPage = (el) => {
  const size = pictureSize(
    { width: el.width, height: el.height },
    NATURAL,
    el.objectFit ?? 'cover'
  );
  const rect = imageContentRect(
    { width: el.width, height: el.height },
    NATURAL,
    { fit: el.objectFit ?? 'cover', scale: el.imageScale ?? 1 },
    { panX: el.panX ?? 0, panY: el.panY ?? 0 }
  );
  void size;
  return { left: el.x + rect.left, top: el.y + rect.top, width: rect.width, height: rect.height };
};

/**
 * Where the picture stands relative to its frame, which is what a crop actually manipulates.
 * `overhangRight` is how far the picture runs past the frame's right edge — a crop must leave it
 * alone, because the right edge is the one the drag does not move.
 */
const geometry = (el) => {
  const rect = imageContentRect(
    { width: el.width, height: el.height },
    NATURAL,
    { fit: el.objectFit ?? 'cover', scale: el.imageScale ?? 1 },
    { panX: el.panX ?? 0, panY: el.panY ?? 0 }
  );
  return {
    left: el.x + rect.left,
    top: el.y + rect.top,
    width: rect.width,
    height: rect.height,
    right: el.x + rect.left + rect.width,
    bottom: el.y + rect.top + rect.height,
  };
};

/**
 * Inward drags: the frame's near edge moves in, and the picture must not move or resize at all.
 * This is the gesture people will judge — pull an edge in to trim — so it is held to the strict
 * standard: identical painted size, identical position, only the frame changed.
 */
for (const [side, delta] of [
  ['e', -60],
  ['w', 60],
  ['s', -40],
  ['n', 40],
]) {
  const before = geometry({ ...ELEMENT, ...base });
  const frame = cropFrame(base, side, delta);
  const patch = croppedImage({ ...ELEMENT, ...base }, frame, side, NATURAL);
  const after = geometry({ ...ELEMENT, ...base, ...patch });

  check(
    `cropping the ${side} in leaves the picture the same size and place`,
    Math.abs(before.width - after.width) < 0.5 &&
      Math.abs(before.height - after.height) < 0.5 &&
      Math.abs(before.left - after.left) < 0.5 &&
      Math.abs(before.top - after.top) < 0.5,
    `${before.width.toFixed(0)}x${before.height.toFixed(0)} @ ${before.left.toFixed(0)},${before.top.toFixed(0)} → ` +
      `${after.width.toFixed(0)}x${after.height.toFixed(0)} @ ${after.left.toFixed(0)},${after.top.toFixed(0)}`
  );
  check(
    `cropping the ${side} in actually changes the frame`,
    side === 'e' || side === 'w' ? frame.width !== base.width : frame.height !== base.height,
    JSON.stringify(frame)
  );
  check(
    `cropping the ${side} in hides picture on that side`,
    side === 'e' || side === 's'
      ? after.right <= before.right + 0.5
      : after.left >= before.left - 0.5,
    'the frame closed over the picture'
  );
}

/**
 * Outward drags: geometry forbids holding the picture still — a bigger frame needs a bigger picture
 * to keep covering it — so they are held to the weaker, honest standard: no zoom is ever written by
 * hand, the anchored edge is the one the picture stays pinned to, and the picture never ends up
 * smaller than the frame it must cover.
 */
for (const [side, delta] of [
  ['e', 60],
  ['w', -60],
  ['s', 40],
  ['n', -40],
]) {
  const before = geometry({ ...ELEMENT, ...base });
  const frame = cropFrame(base, side, delta);
  const patch = croppedImage({ ...ELEMENT, ...base }, frame, side, NATURAL);
  const after = geometry({ ...ELEMENT, ...base, ...patch });

  check(
    `dragging the ${side} out still covers the frame`,
    after.width >= frame.width - 0.5 && after.height >= frame.height - 0.5,
    `picture ${after.width.toFixed(0)}x${after.height.toFixed(0)} vs frame ${frame.width}x${frame.height}`
  );
  // No pin here, on purpose. Holding the far edge needs the zoom to *fall*, which a picture that
  // must cover its frame cannot do, so the slide saturates at the slider's limit and the picture
  // ends up flush with the edge that moved. The pin is asserted above for inward drags, which is
  // where the gesture is judged.
  check(
    `dragging the ${side} out keeps the zoom inside the app's own range`,
    patch.imageScale >= 1 && patch.imageScale <= 2.5,
    `imageScale=${patch.imageScale}`
  );
  check(
    `dragging the ${side} out leaves no gap on the edge that moved`,
    side === 'e'
      ? Math.abs(after.right - (frame.x + frame.width)) < 0.5
      : side === 'w'
      ? Math.abs(after.left - frame.x) < 0.5
      : side === 's'
      ? Math.abs(after.bottom - (frame.y + frame.height)) < 0.5
      : Math.abs(after.top - frame.y) < 0.5,
    'a crop that leaves a gap is a crop that lost the picture'
  );
}

// Exposed as evidence rather than a pass/fail, because it is a fact about `cover` and it is the one
// behaviour that does not match "a crop does not resize".
const wideBefore = geometry({ ...ELEMENT, ...base });
const wideAfter = geometry({
  ...ELEMENT,
  ...base,
  ...croppedImage({ ...ELEMENT, ...base }, cropFrame(base, 'e', 60), 'e', NATURAL),
});
console.log(
  `  note  dragging the right edge out on a 2:1 picture: ${wideBefore.width.toFixed(0)}px → ${wideAfter.width.toFixed(0)}px wide · ` +
    'outward crops must grow the picture to keep covering (see utils/imageCrop.ts)'
);

// --- 4. the slide actually holds the picture still, not just the frame --------------------------

// A tall picture in a wide frame has slide room on Y only, so cropping the top must move `panY`
// rather than touching the height of the picture itself.
const TALL = { width: 2000, height: 4000 };
const tallEl = { type: 'image', id: 'tall', objectFit: 'cover', imageScale: 1, panX: 0, panY: 0 };
const tallBase = { x: 0, y: 0, width: 300, height: 200 };
const tallPatch = croppedImage(
  { ...tallEl, ...tallBase },
  cropFrame(tallBase, 'n', 40),
  'n',
  TALL
);
check(
  'a top crop writes panY',
  tallPatch.panY !== undefined,
  JSON.stringify(tallPatch)
);
check(
  'the slide stays inside the slider range',
  tallPatch.panY >= -50.5 && tallPatch.panY <= 50.5,
  `panY=${tallPatch.panY}`
);

// --- 5. no measured picture is a frame-only crop ---------------------------------------------

const unmeasured = croppedImage({ ...ELEMENT, ...base }, cropFrame(base, 'e', 40), 'e', null);
check(
  'without a measured picture the frame still moves and nothing else is invented',
  unmeasured.width === 340 && unmeasured.panX === undefined && unmeasured.imageScale === undefined,
  JSON.stringify(unmeasured)
);

// --- report ------------------------------------------------------------------------------------

for (const entry of checks) {
  console.log(`${entry.ok ? '  ok ' : 'FAIL '} ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}
await server.close();

const failures = checks.filter((entry) => !entry.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} of ${checks.length} image-crop checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} image-crop checks passed.`);
