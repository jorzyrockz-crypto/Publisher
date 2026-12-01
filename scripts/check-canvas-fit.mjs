/**
 * The canvas fitting itself beside an open panel.
 *
 * The Layers panel floats over the pasteboard's right edge, so the paper only stays visible if the fit
 * knows what is covered. That is geometry, and geometry is checkable without a browser:
 *
 *   · a panel attached to an edge becomes an inset; one floating in the middle is ignored;
 *   · the fitted paper ends up inside the free area and centred in it;
 *   · the fit never magnifies — a panel makes room by shrinking;
 *   · the scroll that centres a point is the point times the zoom, minus where it should land.
 *
 *   npm run check:fit
 */
import {
  dockInsets,
  edgeInsets,
  fitZoomFor,
  insetRect,
  overlaps,
  scrollToCentre,
  widthOf,
  heightOf,
  NO_INSETS,
} from '../src/utils/canvasInsets.ts';
import { computePinnedRect } from '../src/components/common/pinnedRect.ts';
import { fillScaleFor, fitScaleFor, usableInsets, FIT_CAP } from '../src/utils/canvasFit.ts';
import { MIN_ZOOM, MAX_ZOOM, ZOOM_PRESETS } from '../src/constants/artboard.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};
const near = (a, b, tolerance = 0.5) => Math.abs(a - b) <= tolerance;

/** A 1280 × 800 workspace, its canvas viewport, and the panel the pinned maths produces. */
const workspace = { left: 0, top: 48, right: 1280, bottom: 800 };
const viewport = { left: 20, top: 48, right: 1280, bottom: 760 };
const pinned = computePinnedRect(workspace);
const panel = {
  left: pinned.right - pinned.width,
  top: pinned.bottom - 648,
  right: pinned.right,
  bottom: pinned.bottom,
};

// --- insets -------------------------------------------------------------------------------
const insets = edgeInsets(viewport, [panel]);
check('a right-hand panel is a right inset', near(insets.right, viewport.right - panel.left), String(insets.right));
check('and takes nothing from the other sides', insets.left === 0 && insets.top === 0 && insets.bottom === 0);

const floating = { left: 400, top: 300, right: 600, bottom: 500 };
check('a panel floating in the middle is ignored', edgeInsets(viewport, [floating]).right === 0);
check('and nothing at all means no insets', JSON.stringify(edgeInsets(viewport, [])) === JSON.stringify(NO_INSETS));

const leftPanel = { left: viewport.left, top: 100, right: 300, bottom: 700 };
check('a left-hand panel is a left inset', near(edgeInsets(viewport, [leftPanel]).left, 280));

const usable = insetRect(viewport, insets);
check('the free area is the viewport minus the panel', near(widthOf(usable), widthOf(viewport) - insets.right));
check('the free area keeps its full height', near(heightOf(usable), heightOf(viewport)));

// --- the fit -------------------------------------------------------------------------------
// A smaller viewport, where the panel really takes room the paper needs.
const small = { left: 20, top: 48, right: 920, bottom: 668 };
const smallPanel = { left: small.right - 276, right: small.right - 12, top: small.top + 96, bottom: small.bottom - 56 };
const smallInsets = edgeInsets(small, [smallPanel]);
const smallUsable = insetRect(small, smallInsets);
check('the panel eats the right of the small viewport', near(smallInsets.right, 276), String(smallInsets.right));

const landscape = { width: 1056, height: 816 };
const pad = { x: 72, y: 96 };
const before = 0.74;

const place = (zoom, area) => {
  const offset = { x: (area.left + area.right) / 2 - small.left, y: (area.top + area.bottom) / 2 - small.top };
  const point = { x: landscape.width / 2, y: landscape.height / 2 };
  const scroll = scrollToCentre(point, zoom, offset);
  const left = small.left - scroll.left;
  const top = small.top - scroll.top;
  return { left, top, right: left + landscape.width * zoom, bottom: top + landscape.height * zoom };
};

const beforePlaced = place(before, small);
check('worked at 74 %, that paper is under the panel', overlaps(beforePlaced, smallPanel), JSON.stringify(beforePlaced));

const after = fitZoomFor(landscape, smallUsable, pad, MIN_ZOOM, MAX_ZOOM, before);
const placed = place(after, smallUsable);
check('the fit shrinks the paper', after < before, `${after} vs ${before}`);
check('the fit never magnifies', fitZoomFor(landscape, smallUsable, pad, MIN_ZOOM, MAX_ZOOM, 0.2) <= 0.2);
check('the fit respects the zoom floor', after >= MIN_ZOOM);
check('the fitted paper is clear of the panel', !overlaps(placed, smallPanel), JSON.stringify(placed));
check(
  'the fitted paper is inside the free area',
  placed.left >= smallUsable.left - 0.5 && placed.right <= smallUsable.right + 0.5,
  JSON.stringify({ placed, smallUsable })
);
check(
  'and inside vertically',
  placed.top >= smallUsable.top - 0.5 && placed.bottom <= smallUsable.bottom + 0.5,
  JSON.stringify(placed)
);
check(
  'and centred in it',
  near((placed.left + placed.right) / 2, (smallUsable.left + smallUsable.right) / 2, 1) &&
    near((placed.top + placed.bottom) / 2, (smallUsable.top + smallUsable.bottom) / 2, 1),
  JSON.stringify(placed)
);
check('a page that already fits is only ever moved, never zoomed in', fitZoomFor({ width: 200, height: 100 }, smallUsable, pad, MIN_ZOOM, MAX_ZOOM, before) === before);

// --- the zoom menu's levels ------------------------------------------------------------------
check('the presets run largest first', ZOOM_PRESETS.every((value, i) => i === 0 || value < ZOOM_PRESETS[i - 1]), ZOOM_PRESETS.join(','));
check('no preset is outside what the canvas can hold', ZOOM_PRESETS.every((value) => value >= MIN_ZOOM && value <= MAX_ZOOM), ZOOM_PRESETS.join(','));
check('no preset repeats', new Set(ZOOM_PRESETS).size === ZOOM_PRESETS.length);
check('100% is one of them', ZOOM_PRESETS.includes(1));
check('every preset prints as a whole percentage', ZOOM_PRESETS.every((value) => Number.isInteger(Math.round(value * 100))));

const menuFit = fitScaleFor(landscape, smallUsable);
check('the menu\'s Fit is the fit button\'s fit', menuFit === after, `${menuFit} vs ${after}`);
check('Fit follows the panel, not the window', menuFit < fitScaleFor(landscape, small), `${menuFit} vs ${fitScaleFor(landscape, small)}`);
check('Fit never magnifies a small page past the cap', fitScaleFor({ width: 40, height: 30 }, smallUsable) === FIT_CAP);

const menuFill = fillScaleFor(landscape, smallUsable);
check('Fill covers the free area', menuFill >= menuFit, `${menuFill} vs ${menuFit}`);
check('Fill crops rather than shrinks', menuFill * landscape.height >= heightOf(smallUsable) - 0.5 && menuFill * landscape.width >= widthOf(smallUsable) - 0.5);
check('Fill is clamped at 300%', fillScaleFor({ width: 10, height: 10 }, smallUsable) === MAX_ZOOM);
check('Fill is clamped at 20%', fillScaleFor({ width: 100000, height: 100000 }, smallUsable) === MIN_ZOOM);
// The button commits zoom to 2 dp; the menu ticks within 0.005. Those have to agree.
check(
  'the tick tolerance covers 2 dp rounding',
  Math.abs(Number(menuFit.toFixed(2)) - menuFit) < 0.005,
  `${menuFit} rounded to 2 dp`
);

// --- single view: room as padding, not scroll ---------------------------------------------
// A centred page gets the panel's width as padding on its centring wrapper. Model that literally: the
// page centres in (viewport − inset), and the fitted page must stay clear of the panel.
const singleViewport = { left: 0, top: 48, right: 1150, bottom: 760 };
const singlePanel = { left: singleViewport.right - 276, top: 200, right: singleViewport.right - 12, bottom: 700 };
const singleInsets = edgeInsets(singleViewport, [singlePanel]);
check('the single-view room is the panel’s width', near(singleInsets.right, 276), String(singleInsets.right));
check('and nothing else is taken', singleInsets.left === 0 && singleInsets.top === 0 && singleInsets.bottom === 0);

const singleUsable = insetRect(singleViewport, singleInsets);
const singleFit = fitZoomFor(landscape, singleUsable, pad, MIN_ZOOM, MAX_ZOOM, 3);
const centredIn = (zoom, area) => {
  const width = landscape.width * zoom;
  const middle = (area.left + area.right) / 2;
  return { left: middle - width / 2, right: middle + width / 2 };
};
const withRoom = centredIn(singleFit, singleUsable);
const withoutRoom = centredIn(singleFit, singleViewport);
check('with the room, the fitted page is clear of the panel', withRoom.right <= singlePanel.left + 0.5, JSON.stringify(withRoom));
check('without it, the same page would sit under the panel', withoutRoom.right > singlePanel.left, JSON.stringify(withoutRoom));
check('the page still fits the room it is given', withRoom.left >= 0 && withRoom.right <= singleViewport.right - singleInsets.right + 0.5, JSON.stringify(withRoom));

// --- a dock reserves an edge, unconditionally -------------------------------------------
//
// Backdrop Studio does not float over the paper in the hope of being missed: it takes the right edge and the page is
// re-framed into what is left, whether or not it was ever underneath. The difference from a pinned panel is *only* the
// trigger — both are rects folded by the same geometry — so the composition has to be the maximum per side, and the
// dock has to win even when it covers nothing.
const dockViewport = { left: 0, top: 48, right: 1280, bottom: 760 };
/* A `fixed` dock: pinned to the window, so taller than the canvas viewport, which begins below the toolbars. */
const dock = { left: 928, top: 12, right: 1268, bottom: 788 };
const dockReservation = { edge: 'right', rect: dock };
const reservedRight = dockInsets(dockViewport, [dockReservation]);
check('a dock fixed to the right edge is a right inset', near(reservedRight.right, 352), String(reservedRight.right));
check(
  'and it is *not* read as a top inset, which nearest-edge arithmetic would do',
  reservedRight.top === 0 && reservedRight.bottom === 0,
  JSON.stringify(reservedRight)
);
check(
  'a dock that misses the viewport entirely reserves nothing',
  JSON.stringify(dockInsets(dockViewport, [{ edge: 'right', rect: { left: 2000, top: 0, right: 2300, bottom: 100 } }])) ===
    JSON.stringify(NO_INSETS)
);
const clearPaper = { left: 200, top: 200, right: 700, bottom: 500 };
check(
  'a dock reserves its edge even when the paper is nowhere near it',
  !overlaps(clearPaper, dock) && usableInsets(dockViewport, [], [dockReservation]).right === 352,
  JSON.stringify(usableInsets(dockViewport, [], [dockReservation]))
);
check(
  'with nothing docked and nothing floating, nothing is reserved',
  JSON.stringify(usableInsets(dockViewport, [], [])) === JSON.stringify(NO_INSETS)
);
/*
 * Composition. A pinned panel inside the dock's strip must not add to it — the wider of the two is the truth — and a
 * pinned panel on the *other* side must survive alongside the dock.
 */
const pinnedInsideDock = { left: 1000, top: 300, right: 1256, bottom: 700 };
check(
  'a panel sitting inside a dock strip does not double-count the same edge',
  near(usableInsets(dockViewport, [pinnedInsideDock], [dockReservation]).right, 352),
  JSON.stringify(usableInsets(dockViewport, [pinnedInsideDock], [dockReservation]))
);
const pinnedLeft = { left: dockViewport.left, top: 100, right: 300, bottom: 700 };
const both = usableInsets(dockViewport, [pinnedLeft], [dockReservation]);
check('a panel on the other side survives alongside the dock', near(both.left, 300) && near(both.right, 352), JSON.stringify(both));
check(
  'and the page fitted into that composition fits between the two',
  (() => {
    const usable = insetRect(dockViewport, both);
    const zoom = fitZoomFor(landscape, usable, pad, MIN_ZOOM, MAX_ZOOM, 3);
    const box = centredIn(zoom, usable);
    return box.right <= dock.left + 0.5 && box.left >= pinnedLeft.right - 0.5;
  })(),
  JSON.stringify(both)
);
/* A dock wider than the canvas must not produce a negative usable rect: half is the most either side may take. */
const narrow = { left: 0, top: 0, right: 600, bottom: 800 };
const wideDock = { edge: 'right', rect: { left: 100, top: 0, right: 600, bottom: 800 } };
const clamped = usableInsets(narrow, [], [wideDock]);
check('a dock wider than the canvas is clamped rather than inverting the usable rect', clamped.right <= 300, JSON.stringify(clamped));

// --- scroll maths -----------------------------------------------------------------------------
check('a point at the origin needs no scroll', JSON.stringify(scrollToCentre({ x: 0, y: 0 }, 1, { x: 0, y: 0 })) === '{"left":0,"top":0}');
check('scroll is content minus where it should land', near(scrollToCentre({ x: 400, y: 300 }, 2, { x: 100, y: 50 }).left, 700));
check('no overlap of two distant rectangles', !overlaps({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 20, top: 20, right: 30, bottom: 30 }));
check('touching rectangles do not overlap', !overlaps({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 10, top: 0, right: 20, bottom: 10 }));

console.log(
  failures === 0
    ? `All ${total} canvas-fit checks passed.`
    : `${failures} of ${total} canvas-fit checks failed.`
);
process.exitCode = failures === 0 ? 0 : 1;
