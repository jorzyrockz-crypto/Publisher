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
 * The one rule, in every direction: **the picture does not move and does not resize**.
 *
 * The picture's painted rectangle is the invariant. A crop is a window sliding over a fixed
 * painting, so the rect before and after a drag must be identical — inward or outward, on all four
 * sides. This is the assertion the user actually made ("it should crop without resizing"), and it
 * is checked against the rect the renderer paints, not against the numbers we passed in.
 */
for (const [side, delta, label] of [
  ['e', 60, 'out'],
  ['e', -60, 'in'],
  ['w', 60, 'in'],
  ['w', -60, 'out'],
  ['s', 40, 'out'],
  ['s', -40, 'in'],
  ['n', 40, 'in'],
  ['n', -40, 'out'],
]) {
  const before = geometry({ ...ELEMENT, ...base });
  const frame = cropFrame(base, side, delta);
  const patch = croppedImage({ ...ELEMENT, ...base }, frame, side, NATURAL);
  const after = geometry({ ...ELEMENT, ...base, ...patch });

  check(
    `cropping the ${side} ${label} leaves the picture exactly where it was`,
    Math.abs(before.left - after.left) < 0.5 &&
      Math.abs(before.top - after.top) < 0.5 &&
      Math.abs(before.width - after.width) < 0.5 &&
      Math.abs(before.height - after.height) < 0.5,
    `${before.width.toFixed(0)}x${before.height.toFixed(0)} @ ${before.left.toFixed(0)},${before.top.toFixed(0)} → ` +
      `${after.width.toFixed(0)}x${after.height.toFixed(0)} @ ${after.left.toFixed(0)},${after.top.toFixed(0)}`
  );

  // The frame may only move the edge the drag names.
  if (side === 'e') {
    check(`cropping the ${side} keeps the frames left edge`, Math.abs(patch.x - base.x) < 0.5, `${base.x} → ${patch.x}`);
  } else if (side === 'w') {
    check(
      `cropping the ${side} keeps the frames right edge`,
      Math.abs(patch.x + patch.width - (base.x + base.width)) < 0.5,
      `${base.x + base.width} → ${patch.x + patch.width}`
    );
  } else if (side === 's') {
    check(`cropping the ${side} keeps the frames top edge`, Math.abs(patch.y - base.y) < 0.5, `${base.y} → ${patch.y}`);
  } else {
    check(
      `cropping the ${side} keeps the frames bottom edge`,
      Math.abs(patch.y + patch.height - (base.y + base.height)) < 0.5,
      `${base.y + base.height} → ${patch.y + patch.height}`
    );
  }

  // No gap: the frame may never be wider or taller than the picture it shows.
  check(
    `cropping the ${side} ${label} leaves no gap`,
    after.width >= patch.width - 0.5 && after.height >= patch.height - 0.5,
    `picture ${after.width.toFixed(0)}x${after.height.toFixed(0)} vs frame ${patch.width}x${patch.height}`
  );
}

/**
 * Dragging an edge out stops at the picture's edge instead of growing the picture. That is the
 * visible difference between a crop tool and a resize handle, so it is pinned here with numbers a
 * person can read: the frame stops exactly where the painting ends.
 */
{
  const before = geometry({ ...ELEMENT, ...base });
  const patch = croppedImage({ ...ELEMENT, ...base }, cropFrame(base, 'e', 400), 'e', NATURAL);
  check(
    'dragging the right edge far out stops the frame at the paintings right edge',
    Math.abs(patch.x + patch.width - before.right) < 1,
    `frame ends at ${(patch.x + patch.width).toFixed(1)}, picture ends at ${before.right.toFixed(1)}`
  );
  check(
    'and the picture still did not grow',
    Math.abs(geometry({ ...ELEMENT, ...base, ...patch }).width - before.width) < 0.5,
    `${before.width.toFixed(0)} → ${geometry({ ...ELEMENT, ...base, ...patch }).width.toFixed(0)}`
  );
  check(
    'the frame did grow, up to that edge',
    patch.width > base.width,
    `frame ${base.width} → ${patch.width}`
  );
}

{
  const before = geometry({ ...ELEMENT, ...base });
  const patch = croppedImage({ ...ELEMENT, ...base }, cropFrame(base, 'w', -400), 'w', NATURAL);
  check(
    'dragging the left edge far out stops the frame at the paintings left edge',
    Math.abs(patch.x - before.left) < 1,
    `frame starts at ${patch.x}, picture starts at ${before.left.toFixed(1)}`
  );
  const down = croppedImage({ ...ELEMENT, ...base }, cropFrame(base, 's', 400), 's', NATURAL);
  check(
    'dragging the bottom edge far down stops at the paintings bottom edge',
    Math.abs(down.y + down.height - before.bottom) < 1,
    `frame ends at ${(down.y + down.height).toFixed(1)}, picture ends at ${before.bottom.toFixed(1)}`
  );
}

/**
 * The case that matters most in practice: a photo the user has already zoomed into. There is hidden
 * picture on every side, so an outward drag must *reveal* it — bigger frame, same painting — and an
 * inward drag must hide it. Both are real crops, and the painting is frozen through both.
 */
{
  const zoomed = { ...ELEMENT, ...base, imageScale: 1.5 };
  const before = geometry(zoomed);
  for (const [side, delta, expect] of [
    ['e', 120, 'reveal'],
    ['w', -120, 'reveal'],
    ['s', 80, 'reveal'],
    ['n', -80, 'reveal'],
    ['e', -60, 'hide'],
    ['w', 60, 'hide'],
  ]) {
    const patch = croppedImage(zoomed, cropFrame(base, side, delta), side, NATURAL);
    const after = geometry({ ...zoomed, ...patch });
    const grew = side === 'e' || side === 's' ? patch.height > base.height || patch.width > base.width : patch.width > base.width || patch.height > base.height;
    check(
      `a zoomed photo ${expect}s picture when the ${side} edge is dragged ${expect === 'reveal' ? 'out' : 'in'}`,
      expect === 'reveal' ? grew : !grew,
      `frame ${base.width}x${base.height} → ${patch.width}x${patch.height}`
    );
    check(
      `a zoomed photo is frozen during that ${side} ${expect}`,
      Math.abs(before.left - after.left) < 0.5 &&
        Math.abs(before.top - after.top) < 0.5 &&
        Math.abs(before.width - after.width) < 0.5 &&
        Math.abs(before.height - after.height) < 0.5,
      `${before.width.toFixed(0)}x${before.height.toFixed(0)} → ${after.width.toFixed(0)}x${after.height.toFixed(0)}`
    );
  }
}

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
