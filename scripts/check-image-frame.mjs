/**
 * Image frame and resize rules: one frame ratio across all eight handles,
 * with Shift/freeform as an explicit override.
 */
import { resizeImageFrame, fittedSize, imageContentRect, panRoom, imageMaskClip, IMAGE_MASK_SHAPES } from '../src/utils/imageFrame.ts';
import { computeAspectCropUpdates } from '../src/utils/pictureEffects.ts';

let failures = 0;
const check = (name, condition, detail = '') => {
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};
const close = (a, b) => Math.abs(a - b) < 0.02;
const start = { x: 100, y: 80, width: 240, height: 160 };
const ratio = start.width / start.height;

for (const handle of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
  const raw = {
    x: handle.includes('w') ? 70 : start.x,
    y: handle.includes('n') ? 60 : start.y,
    width: handle.includes('e') || handle.includes('w') ? 300 : start.width,
    height: handle.includes('n') || handle.includes('s') ? 200 : start.height,
  };
  const resized = resizeImageFrame(raw, start, handle, true);
  check(`${handle} keeps frame ratio`, close(resized.width / resized.height, ratio), JSON.stringify(resized));
}
const east = resizeImageFrame({ x: 100, y: 80, width: 300, height: 160 }, start, 'e', true);
check('east handle anchors left edge', east.x === start.x);
check('east handle centres height change', close(east.y + east.height / 2, start.y + start.height / 2));
const west = resizeImageFrame({ x: 40, y: 80, width: 300, height: 160 }, start, 'w', true);
check('west handle anchors right edge', close(west.x + west.width, start.x + start.width));
const south = resizeImageFrame({ x: 100, y: 80, width: 240, height: 210 }, start, 's', true);
check('south handle anchors top edge', south.y === start.y);
check('south handle centres width change', close(south.x + south.width / 2, start.x + start.width / 2));

const cornerHandles = ['nw', 'ne', 'se', 'sw'];
for (const handle of cornerHandles) {
  const growsFrom = {
    x: handle.includes('w') ? start.x - 60 : start.x,
    y: handle.includes('n') ? start.y - 40 : start.y,
    width: 300,
    height: 200,
  };
  const grown = resizeImageFrame(growsFrom, start, handle, true);
  check(handle + ' corner grows proportionally', close(grown.width, 300) && close(grown.height, 200));
  const shrinksFrom = {
    x: handle.includes('w') ? start.x + 60 : start.x,
    y: handle.includes('n') ? start.y + 40 : start.y,
    width: 180,
    height: 120,
  };
  const shrunk = resizeImageFrame(shrinksFrom, start, handle, true);
  check(handle + ' corner shrinks proportionally', close(shrunk.width, 180) && close(shrunk.height, 120));
  const oppositeX = handle.includes('w') ? start.x + start.width : start.x;
  const oppositeY = handle.includes('n') ? start.y + start.height : start.y;
  check(handle + ' keeps opposite corner anchored while growing',
    close(handle.includes('w') ? grown.x + grown.width : grown.x, oppositeX) &&
    close(handle.includes('n') ? grown.y + grown.height : grown.y, oppositeY));
  check(handle + ' keeps opposite corner anchored while shrinking',
    close(handle.includes('w') ? shrunk.x + shrunk.width : shrunk.x, oppositeX) &&
    close(handle.includes('n') ? shrunk.y + shrunk.height : shrunk.y, oppositeY));
}
const north = resizeImageFrame({ x: 100, y: 30, width: 240, height: 210 }, start, 'n', true);
check('north handle anchors bottom edge', close(north.y + north.height, start.y + start.height));
check('north handle centres width change', close(north.x + north.width / 2, start.x + start.width / 2));
const westInward = resizeImageFrame({ x: 160, y: 80, width: 180, height: 160 }, start, 'w', true);
check('west side handle shrinks proportionally when dragged inward', close(westInward.width, 180) && close(westInward.height, 120));
check('west side handle keeps right edge anchored while shrinking', close(westInward.x + westInward.width, start.x + start.width));
const northInward = resizeImageFrame({ x: 100, y: 120, width: 240, height: 120 }, start, 'n', true);
check('north side handle shrinks proportionally when dragged inward', close(northInward.width, 180) && close(northInward.height, 120));
check('north side handle keeps bottom edge anchored while shrinking', close(northInward.y + northInward.height, start.y + start.height));

const free = resizeImageFrame({ x: 100, y: 80, width: 300, height: 170 }, start, 'se', false);
check('freeform override preserves requested rectangle', free.width === 300 && free.height === 170);

for (const unusual of [
  { x: 0, y: 0, width: 300, height: 20 },
  { x: 0, y: 0, width: 20, height: 300 },
]) {
  const resized = resizeImageFrame(
    { ...unusual, width: unusual.width * 0.1, height: unusual.height * 0.1 },
    unusual,
    'e',
    true
  );
  check('minimum size keeps extreme image ratio', close(resized.width / resized.height, unusual.width / unusual.height));
}
for (const maskShape of IMAGE_MASK_SHAPES) {
  const clip = imageMaskClip({ width: 160, height: 120, maskShape });
  check(`mask ${maskShape} has a matching frame clip`, maskShape === 'none' ? clip === undefined : Boolean(clip));
}

const crop = computeAspectCropUpdates(
  { ...start, type: 'image', id: 'img', src: 'photo.jpg' },
  16 / 9,
  500,
  250
);
check('ratio crop locks proportions', crop.aspectRatioLocked === true);
check('ratio crop sets requested frame ratio', close((crop.width ?? 0) / (crop.height ?? 1), 16 / 9));
check('ratio crop remains inside page bounds', start.x + (crop.width ?? 0) <= 500 && start.y + (crop.height ?? 0) <= 250);
check('ratio crop clears prior shape mask', crop.maskShape === 'none');
check('ratio crop clears custom clip path', crop.clipPathD === undefined && crop.clipBaseWidth === undefined && crop.clipBaseHeight === undefined);
check('ratio crop resets zoom and pan', crop.imageScale === 1 && crop.panX === 0 && crop.panY === 0);
check('ratio crop fills the frame proportionally', crop.objectFit === 'cover');

const contain = fittedSize({ width: 200, height: 100 }, { width: 100, height: 100 }, 'contain');
check('contain preserves the whole image', contain.width === 100 && contain.height === 100);
const cover = fittedSize({ width: 200, height: 100 }, { width: 100, height: 100 }, 'cover');
check('cover fills the frame without distortion', cover.width === 200 && cover.height === 200);
const rect = imageContentRect({ width: 200, height: 100 }, { width: 100, height: 100 }, { fit: 'cover', scale: 1.5 });
check('zoom changes image content size, not frame size', rect.width === 300 && rect.height === 300);
check('pan room exists after zoom', panRoom({ width: 200, height: 100 }, { width: 100, height: 100 }, { fit: 'cover', scale: 1.5 }).x > 0);

if (failures) {
  console.error(`Image-frame checks failed: ${failures}`);
  process.exit(1);
}
console.log('Image-frame checks passed.');
