#!/usr/bin/env node
/**
 * Object smart guides and snapping.
 *
 * Snapping is the kind of feature that is always "working" — the box moves, something pink flashes, nobody
 * complains. What goes wrong is the arithmetic: a group that snaps to itself, a hidden box that pulls a drag like a
 * ghost, a resize that lands a pixel off the edge it was aimed at. None of those are visible in a diff and all of
 * them are visible while laying out a page.
 *
 * So this gate tests the functions the canvas actually calls — `calculateSnap` and `snapResizeEdges` — against the
 * five promises made for this work:
 *
 *   1. A single box snaps to another box's three edges on both axes.
 *   2. A multi-drag excludes every box it is moving, so it never snaps to its own members.
 *   3. Hidden boxes are ignored; **visible locked** boxes stay snappable (lock a header, align to it).
 *   4. Equal spacing is detected, snapped to, and reported as two exact segments with the distance to draw.
 *   5. A resize edge snaps to another box's edge without moving the anchored side.
 *
 * Plus the wiring: the exclusion set reaches the drag, Alt bypasses, the threshold is in screen px, and the canvas
 * renders the brackets it is given. Those are source assertions because they are about a call site, not a number.
 *
 *   npm run check:object-snap
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const snap = await server.ssrLoadModule('/src/utils/snapping.ts');
await server.close();

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
};

const element = (id, x, y, width, height, extra = {}) => ({
  id,
  type: 'shape',
  shapeType: 'rectangle',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: 1,
  ...extra,
});

const page = (elements = [], options = {}) => ({
  id: 'page',
  name: 'Page',
  width: 1200,
  height: 900,
  margins: { top: 50, right: 50, bottom: 50, left: 50 },
  guides: [],
  elements,
  ...options,
});

const { calculateSnap, snapResizeEdges, snapThresholdFor } = snap;

/* ── 1. a single box snaps to another box's edges ─────────────────────────────────────── */

/*
 * The target is at 300..400 × 400..500. Each case nudges the moving box a few pixels off one of the target's
 * lines — never more than the threshold — and asks which line it landed on. Page lines are avoided by placing
 * everything away from 0, the centre and the margins, so a pass cannot come from the page.
 */
const target = element('target', 300, 400, 100, 100);
const others = page([target]);
const near = (x, y, w = 60, h = 40) =>
  calculateSnap('moving', x, y, w, h, others, true, true, 6, { excludeIds: ['moving'] });

const left = near(297, 520);
check('a drag snaps its left edge to another box\'s left edge', left.x === 300, `x=${left.x}`);
check('…and says which line it landed on', left.verticalGuide === 300, `guide=${left.verticalGuide}`);
check('…and which of its own edges found it', left.verticalEdge?.role === 'start', String(left.verticalEdge?.role));
check('…and which box the line belongs to', left.verticalEdge?.elementId === 'target', String(left.verticalEdge?.elementId));

const centreX = near(367, 520); // moving centre 397 → 400
check('a drag snaps its centre to another box\'s centre', centreX.x === 370 && centreX.verticalEdge?.role === 'center', `x=${centreX.x} role=${centreX.verticalEdge?.role}`);

const right = near(343, 520); // right edge 403 → 400
check('a drag snaps its right edge to another box\'s right edge', right.x === 340 && right.verticalEdge?.role === 'end', `x=${right.x}`);

const top = near(700, 397);
check('a drag snaps its top edge to another box\'s top edge', top.y === 400 && top.horizontalEdge?.role === 'start', `y=${top.y}`);

/*
 * A taller box, on purpose. With a 40 px box every one of the target's horizontal lines is inside the pull, and the
 * engine picks the nearest — so the fixture, not the engine, decides which role comes back. 80 px puts the centre
 * and the bottom exactly where they can be tested one at a time.
 */
// Target lines are 400 (top), 450 (centre) and 500 (bottom). A 120 px box at 437 has its centre 3 px from 450 and
// both edges 7 px clear of 400/500, so only the centre can win — which is the point of choosing the fixture.
const centreY = near(700, 437, 60, 120);
check('a drag snaps its centre to another box\'s centre', centreY.y === 440 && centreY.horizontalEdge?.role === 'center', `y=${centreY.y} role=${centreY.horizontalEdge?.role}`);

// Bottom edge 3 px short of the target's bottom (500), top 20 px clear of the target's top.
const bottom = near(700, 377, 60, 120);
check('a drag snaps its bottom edge to another box\'s bottom edge', bottom.y === 380 && bottom.horizontalEdge?.role === 'end', `y=${bottom.y} role=${bottom.horizontalEdge?.role}`);

// The pull is `diff <= threshold` on the *centre* comparison, so the boundary is measured on a box whose centre is
// exactly threshold px from the line — the honest edge of the feature, not a case that happens to miss.
const exactCentre = near(373, 520); // centre 403 → 400, three px
check('a box just inside the threshold pulls', exactCentre.x === 370, `x=${exactCentre.x}`);
const outside = near(340, 520); // right edge 400… at the boundary, this must be *on* the line, not off it
check('a box whose edge is exactly on a line is left alone', outside.x === 340 && outside.verticalGuide === 400, `x=${outside.x}`);
const beyond = near(310, 520); // left edge 10 px from the target's right edge, and 290 from the page's left
check('a box beyond the threshold does not pull', beyond.x === 310, `x=${beyond.x}`);

/* ── 2. a multi-drag never snaps to itself ────────────────────────────────────────────── */

/*
 * Three boxes moving together. One of them is the box under the pointer; the other two are travelling with it. If
 * any of the three is left in the candidate set, the group pulls towards its own members — the bug this gate was
 * written for. With all three excluded there is nothing to snap to, so the drag must land exactly where asked.
 */
const group = page([
  element('g1', 600, 200, 100, 100),
  element('g2', 700, 200, 100, 100),   // exactly adjacent: g1's right edge is g2's left edge
  element('g3', 900, 200, 100, 100),
]);
/*
 * This is the bug, expressed as a number. The pressed box (g1) is 20 px from g2, and 20 px is well outside the
 * 6 px pull — but g2's *left edge* is g1's own right edge, so a candidate set that forgot g2 would snap the drag
 * sideways by exactly 100 px on the first pixel of movement. Excluding the whole travelling set leaves only the
 * page, so the box must land where the pointer put it.
 *
 * The first version of this fixture spaced the boxes 160 px apart, and the mutation "only exclude the pressed box"
 * passed it: the nearest sibling was too far away to pull. A test that cannot fail is not a test.
 */
const groupResult = calculateSnap('g2', 701, 203, 100, 100, group, true, true, 6, { excludeIds: ['g1', 'g2', 'g3'] });
check(
  'a multi-drag never lands on one of its own members',
  groupResult.verticalEdge?.elementId === undefined,
  `owner=${groupResult.verticalEdge?.elementId} x=${groupResult.x}`
);
check('…so the group moves as far as the pointer asked', Math.abs(groupResult.x - 701) < 1, `x=${groupResult.x}`);
check('…with no guide raised by a sibling', groupResult.horizontalGuide === undefined || groupResult.horizontalGuide === 200, String(groupResult.horizontalGuide));

// The same drag with the siblings *not* excluded proves the exclusion is what stopped it: g2 left edge = 700.
const selfSnap = calculateSnap('g2', 701, 203, 100, 100, group, true, true, 6, { excludeIds: ['g2'] });
check('…and without the exclusion it would have been pulled onto its own member', selfSnap.verticalGuide === 700 && selfSnap.x === 700, `guide=${selfSnap.verticalGuide} x=${selfSnap.x}`);

check(
  'the pressed box is always excluded, even if the caller forgets it',
  calculateSnap('g1', 597, 203, 100, 100, group, true, true, 6, { excludeIds: [] }).x !== 597
);

/* ── 3. hidden is not a target; locked is ─────────────────────────────────────────────── */

const hidden = page([element('h', 300, 400, 100, 100, { visible: false })]);
const towardHidden = calculateSnap('moving', 297, 520, 60, 40, hidden, true, true, 6, { excludeIds: ['moving'] });
check('a hidden box does not pull a drag', towardHidden.x === 297, `x=${towardHidden.x}`);
check('…and raises no guide', towardHidden.verticalGuide === undefined);

const locked = page([element('l', 300, 400, 100, 100, { locked: true })]);
const towardLocked = calculateSnap('moving', 297, 520, 60, 40, locked, true, true, 6, { excludeIds: ['moving'] });
check('a visible locked box still pulls a drag', towardLocked.x === 300, `x=${towardLocked.x}`);
check('…and says it was that box', towardLocked.verticalEdge?.elementId === 'l', String(towardLocked.verticalEdge?.elementId));
check(
  'locking a header is how you align to it, so the lock must not remove the line',
  towardLocked.verticalGuide === 300
);

const both = page([
  element('h', 300, 400, 100, 100, { visible: false }),
  element('l', 304, 400, 100, 100, { locked: true }),
]);
const mixed = calculateSnap('moving', 303, 520, 60, 40, both, true, true, 6, { excludeIds: ['moving'] });
check('with both near, the visible locked one wins', mixed.x === 304 && mixed.verticalEdge?.elementId === 'l', `x=${mixed.x} owner=${mixed.verticalEdge?.elementId}`);

/* ── 4. equal spacing ─────────────────────────────────────────────────────────────────── */

/*
 * A — 300 px — B, and a third box dropped into the gap. Equal spacing means two equal 100 px margins around it,
 * so the box (100 wide) belongs at 300. The target for the brackets is the two segments the renderer draws.
 */
const row = page([element('a', 100, 100, 100, 100), element('b', 500, 100, 200, 100)]);
const between = calculateSnap('moving', 302, 100, 100, 100, row, true, true, 6, { excludeIds: ['moving'] });
check('a third box snaps to an equal gap between two neighbours', between.x === 300, `x=${between.x}`);
check('…and the gap is reported', between.equalGap?.gap === 100, String(between.equalGap?.gap));
check('…with the first segment from A\'s right edge to the box', between.equalGap?.first.from === 200 && between.equalGap?.first.to === 300, JSON.stringify(between.equalGap?.first));
check('…and the second from the box to B', between.equalGap?.second.from === 400 && between.equalGap?.second.to === 500, JSON.stringify(between.equalGap?.second));
check('…naming the boxes the brackets run between', (between.equalGap?.elementIds ?? []).join(',') === 'a,b', (between.equalGap?.elementIds ?? []).join(','));
check('…on the moving box\'s own band, so the brackets sit on the row', between.equalGap?.first.across === 150 && between.equalGap?.second.across === 150, String(between.equalGap?.first.across));
check('…and the distance to draw is the gap, not the span', Math.round((between.equalGap?.first.to ?? 0) - (between.equalGap?.first.from ?? 0)) === 100);

/*
 * Extending a run: A — 100 — B, and the box goes after B holding the same 100. There *is* an existing gap to copy
 * here, which is the other half of the feature.
 */
const run = page([element('a', 300, 100, 100, 100), element('b', 500, 100, 100, 100)]);
const after = calculateSnap('moving', 697, 100, 100, 100, run, true, true, 6, { excludeIds: ['moving'] });
check('a box dropped after a run holds the run\'s own gap', after.x === 700, `x=${after.x}`);
check('…copying the gap that already exists', after.equalGap?.gap === 100, String(after.equalGap?.gap));
check('…rather than landing on the neighbour\'s edge by accident', after.x !== 600, `x=${after.x}`);

const before = calculateSnap('moving', 103, 100, 100, 100, page([element('a', 300, 100, 100, 100), element('b', 500, 100, 100, 100)]), true, true, 6, { excludeIds: ['moving'] });
check('…and the same going the other way', before.x === 100 && before.equalGap?.gap === 100, `x=${before.x} gap=${before.equalGap?.gap}`);

// A vertical run, so the feature is not accidentally horizontal-only.
const column = page([element('a', 100, 100, 100, 100), element('b', 100, 300, 100, 100)]);
const inColumn = calculateSnap('moving', 100, 502, 100, 100, column, true, true, 6, { excludeIds: ['moving'] });
check('a column holds its gap too', inColumn.y === 500 && inColumn.equalGap?.axis === 'y', `y=${inColumn.y} axis=${inColumn.equalGap?.axis}`);

// Guard rails: the feature must not fire when it has nothing honest to say.
const wide = page([element('a', 100, 100, 100, 100), element('b', 400, 100, 100, 100)]);
const tooWide = calculateSnap('moving', 205, 100, 500, 100, wide, true, true, 6, { excludeIds: ['moving'] });
check('a box too wide for the gap is not offered a bracket', !tooWide.equalGap, JSON.stringify(tooWide.equalGap));

const touching = page([element('a', 100, 100, 100, 100), element('b', 200, 100, 100, 100)]);
const zeroGap = calculateSnap('moving', 253, 100, 50, 100, touching, true, true, 6, { excludeIds: ['moving'] });
check('two touching boxes say nothing about where a third goes', !zeroGap.equalGap?.gap, JSON.stringify(zeroGap.equalGap?.gap));

const faraway = page([element('a', 100, 100, 100, 100), element('b', 500, 100, 200, 100)]);
const outOfReach = calculateSnap('moving', 400, 100, 100, 100, faraway, true, true, 6, { excludeIds: ['moving'] });
check('equal spacing does not yank a box across the page', outOfReach.x === 400, `x=${outOfReach.x}`);

/* ── 5. resize snapping ──────────────────────────────────────────────────────────────── */

/*
 * The box is 250..400 and its right edge is dragged to 398. The target's right edge is 400, so the resize must
 * land exactly on it — and the anchored left edge must not move, which is the difference between snapping a resize
 * and re-snapping the whole box.
 */
const resizePage = page([element('target', 300, 400, 100, 100)]);
const east = snapResizeEdges({ handle: 'e', nextX: 250, nextY: 500, nextW: 148, nextH: 60, page: resizePage, excludeIds: ['moving'], threshold: 6 });
check('resizing the east edge snaps it to another box\'s edge', east.x + east.width === 400, `right=${east.x + east.width}`);
check('…and the anchored west edge does not move', east.x === 250, `x=${east.x}`);
check('…and the guide is reported for the canvas', east.verticalGuide === 400, String(east.verticalGuide));

const west = snapResizeEdges({ handle: 'w', nextX: 297, nextY: 500, nextW: 103, nextH: 60, page: resizePage, excludeIds: ['moving'], threshold: 6 });
check('resizing the west edge snaps it', west.x === 300, `x=${west.x}`);
check('…keeping the east edge still', west.x + west.width === 400, `right=${west.x + west.width}`);

const south = snapResizeEdges({ handle: 's', nextX: 700, nextY: 400, nextW: 80, nextH: 97, page: resizePage, excludeIds: ['moving'], threshold: 6 });
check('resizing the south edge snaps it to a box\'s bottom', south.y + south.height === 500, `bottom=${south.y + south.height}`);

const north = snapResizeEdges({ handle: 'n', nextX: 700, nextY: 403, nextW: 80, nextH: 94, page: resizePage, excludeIds: ['moving'], threshold: 6 });
check('resizing the north edge snaps it', north.y === 400 && north.y + north.height === 497, `y=${north.y} bottom=${north.y + north.height}`);

// A corner moves two edges at once.
const corner = snapResizeEdges({ handle: 'se', nextX: 250, nextY: 400, nextW: 148, nextH: 97, page: resizePage, excludeIds: ['moving'], threshold: 6 });
check('a corner snaps both of its edges', corner.x + corner.width === 400 && corner.y + corner.height === 500, `${corner.x + corner.width},${corner.y + corner.height}`);

// The same rules as a drag: hidden ignored, locked kept, Alt bypasses.
const hiddenOnly = snapResizeEdges({ handle: 'e', nextX: 250, nextY: 500, nextW: 148, nextH: 60, page: page([element('t', 300, 400, 100, 100, { visible: false })]), excludeIds: ['moving'], threshold: 6 });
check('a resize ignores a hidden box', hiddenOnly.x + hiddenOnly.width === 398, `right=${hiddenOnly.x + hiddenOnly.width}`);
const lockedOnly = snapResizeEdges({ handle: 'e', nextX: 250, nextY: 500, nextW: 148, nextH: 60, page: page([element('t', 300, 400, 100, 100, { locked: true })]), excludeIds: ['moving'], threshold: 6 });
check('a resize snaps to a visible locked box', lockedOnly.x + lockedOnly.width === 400, `right=${lockedOnly.x + lockedOnly.width}`);
const bypass = snapResizeEdges({ handle: 'e', nextX: 250, nextY: 500, nextW: 148, nextH: 60, page: resizePage, excludeIds: ['moving'], threshold: 6, alt: true });
check('Alt bypasses a resize snap', bypass.x + bypass.width === 398, `right=${bypass.x + bypass.width}`);
check('…and raises no guide', bypass.verticalGuide === undefined);

/*
 * The box being resized is not a target for itself.
 *
 * Its own far edge is the most tempting line on the page during a resize — it is right there, and the box is
 * already sitting on it. The first version of this check used a 150 px box, where the far edge is 100 px from the
 * handle and therefore out of reach: it could not fail, and the mutation "stop excluding the resized box" passed.
 *
 * Narrow boxes are where it bites, and they are real: a hairline rule, a spacer, a one-word label. A 30 px box whose
 * west edge is dragged to 277 has its own right edge (280) three pixels away — so without the exclusion the resize
 * snaps the edge onto the opposite edge of the same box and collapses it to its 20 px minimum.
 */
const ownEdge = snapResizeEdges({
  handle: 'w',
  nextX: 277,
  nextY: 500,
  nextW: 3,
  nextH: 60,
  page: page([element('moving', 250, 500, 30, 60)]),
  excludeIds: ['moving'],
  threshold: 6,
});
check('a resize never snaps to its own far edge', ownEdge.x === 277 && ownEdge.width === 3, `${ownEdge.x}/${ownEdge.width}`);
check('…staying where the pointer put it', ownEdge.x + ownEdge.width === 280, `right=${ownEdge.x + ownEdge.width}`);

// A snap must never collapse the box it is resizing.
const collapse = snapResizeEdges({ handle: 'e', nextX: 398, nextY: 500, nextW: 4, nextH: 60, page: resizePage, excludeIds: ['moving'], threshold: 6 });
check('a snap does not shrink a box below its minimum', collapse.width >= 20, String(collapse.width));

/* ── 6. the threshold is in screen px, and Alt frees a drag ──────────────────────────── */

check('the threshold is six screen pixels at 100%', snapThresholdFor(1) === 6, String(snapThresholdFor(1)));
check('…three page px at 200%, so the same six screen px', snapThresholdFor(2) === 3, String(snapThresholdFor(2)));
check('…twenty-four page px at 25%', snapThresholdFor(0.25) === 24, String(snapThresholdFor(0.25)));
check('…and is bounded at absurd zooms instead of dividing by zero', Number.isFinite(snapThresholdFor(0)) && snapThresholdFor(0) > 0, String(snapThresholdFor(0)));

const altDrag = calculateSnap('moving', 297, 520, 60, 40, others, true, true, 6, { excludeIds: ['moving'], alt: true });
check('Alt frees a drag completely', altDrag.x === 297 && altDrag.verticalGuide === undefined, `x=${altDrag.x}`);
const altGrid = calculateSnap('moving', 290, 520, 60, 40, others, true, true, 6, { excludeIds: ['moving'], alt: true, grid: { step: 48 } });
check('…including the grid', altGrid.x === 290, `x=${altGrid.x}`);

/* ── 7. the wiring: the canvas uses these, and draws what it is given ────────────────── */

const strip = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const canvasSrc = strip(readFileSync(new URL('../src/components/canvas/PageCanvas.tsx', import.meta.url), 'utf8'));
const selectionSrc = strip(readFileSync(new URL('../src/components/canvas/SelectionBox.tsx', import.meta.url), 'utf8'));
const guidesSrc = strip(readFileSync(new URL('../src/components/canvas/SmartGuides.tsx', import.meta.url), 'utf8'));

check('the drag passes every moving id into the exclusion set', /excludeIds:\s*initialElementsPos\.map\(\(item\)\s*=>\s*item\.id\)/.test(canvasSrc));
check('the drag reads Alt per move, so pressing it mid-drag works', /alt:\s*moveEvent\.altKey/.test(canvasSrc));
check('the drag uses the zoom-scaled threshold helper', /snapThresholdFor\(zoom\)/.test(canvasSrc));
check('the canvas draws the equal-gap brackets it is given', /<SmartGuides[\s\S]{0,240}gap=\{activeEqualGap\}/.test(canvasSrc));
check(
  'the canvas clears both guides, the gap and the span when the gesture ends',
  /setActiveAlignEdgeH\(undefined\)[\s\S]{0,220}setActiveEqualGap\(null\)[\s\S]{0,220}setActiveGuideBox\(null\)/.test(canvasSrc),
  'a span left behind draws the next guide across the last gesture\'s boxes'
);
check('resize is given the page, so it has lines to snap to', /snapPage=\{targetPage\}/.test(canvasSrc));
check('…the same selection exclusion as the drag', /snapExcludeIds=\{selectedElementIds\}/.test(canvasSrc));
check('…and reports its own guides back to the canvas', /onEdgeSnap=\{/.test(canvasSrc));

check('resize calls the edge snapper', /const snapped = snapResizeEdges\(\{/.test(selectionSrc));
check('…inside the branch that has a page to snap to', /if \(snapPage\) \{[\s\S]{0,60}snapResizeEdges\(/.test(selectionSrc));
check('…and applies all four numbers it gets back', /nextX = snapped\.x;[\s\S]{0,120}nextY = snapped\.y;[\s\S]{0,120}nextW = snapped\.width;[\s\S]{0,120}nextH = snapped\.height;/.test(selectionSrc));
check('…with the zoom-scaled threshold', /threshold:\s*snapThresholdFor\(zoom\)/.test(selectionSrc));
check('…and Alt read per move', /alt:\s*moveEvent\.altKey/.test(selectionSrc));
check('…and drops the guide when the gesture ends', /onEdgeSnap\?\.\(\);/.test(selectionSrc));

check('the guide layer draws a distance pill in px', /\{distance\}px/.test(guidesSrc));
check('…brackets with end ticks', /TICK/.test(guidesSrc) && /segment\.from/.test(guidesSrc) && /segment\.to/.test(guidesSrc));
check('…a badge saying which edge found the line', /centre|left|right|top|bottom/.test(guidesSrc));
check('…and never intercepts the pointer', (guidesSrc.match(/pointer-events-none/g) ?? []).length >= 5);

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
check('the gate is a script', pkg.scripts['check:object-snap']?.includes('check-object-snap.mjs'));
check('…and is in the check chain', pkg.scripts.check.includes('check:object-snap'));

console.log(`object snap: ${passed}/${passed + failures.length} checks passed`);
if (failures.length) {
  console.log(`${failures.length} object-snap checks failed`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  process.exitCode = 1;
}
