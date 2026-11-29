/**
 * The pasteboard's spacing, held to its one rule: **an artboard's chrome hangs outside the paper, so
 * the pasteboard has to leave room for it — in the layout, in the snapping, and on the way in.**
 *
 * Three things are pinned here:
 *
 *   1. the gap is wide enough for the chrome at the smallest zoom the ladder allows, across and down;
 *   2. a document that was laid out too tight is tidied into the same grid with room to breathe, and a
 *      document that was composed on purpose (a collage, a stagger, a diagonal) is not;
 *   3. a snap never lands a paper inside its neighbour's gutter.
 *
 *   npm run check:artboard
 */
import {
  ARTBOARD_GAP,
  CHROME_ROOM_X,
  CHROME_ROOM_Y,
  MAX_ZOOM,
  MIN_ZOOM,
} from '../src/constants/artboard.ts';
import {
  MAX_ELEMENTS,
  MAX_PAGES,
  NODES_PER_ELEMENT,
  NODES_PER_PAGE,
  NODE_BUDGET,
} from '../src/constants/documentBudget.ts';
import { tidyArtboards } from '../src/utils/artboardLayout.ts';
import { estimateNodes, pageBudget } from '../src/utils/documentBudget.ts';
import { snapPaperPosition } from '../src/utils/artboardSnapping.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

/** @param {number} x @param {number} y */
const page = (x, y, width = 816, height = 1056) => ({
  id: `page-${x}-${y}`,
  name: `Page ${x},${y}`,
  width,
  height,
  backgroundColor: '#ffffff',
  margins: { top: 48, right: 48, bottom: 48, left: 48 },
  guides: [],
  elements: [],
  x,
  y,
});

const doc = (pages) => ({ id: 'doc', name: 'Doc', pages, activePageIndex: 0 });

// --- the pasteboard is wide enough for the chrome at every zoom on the ladder --------------
for (const room of [CHROME_ROOM_X, CHROME_ROOM_Y]) {
  for (const zoom of [MAX_ZOOM, 1, 0.5, 0.33, 0.25, MIN_ZOOM]) {
    check(
      `${room} px of chrome fits the gutter at ${Math.round(zoom * 100)} %`,
      room <= ARTBOARD_GAP * zoom,
      `${room} > ${Math.round(ARTBOARD_GAP * zoom)}`
    );
  }
}
check(
  'the gap is sized for the smallest zoom on the ladder',
  Math.max(CHROME_ROOM_X, CHROME_ROOM_Y) / MIN_ZOOM <= ARTBOARD_GAP,
  `${Math.max(CHROME_ROOM_X, CHROME_ROOM_Y) / MIN_ZOOM} needed, ${ARTBOARD_GAP} given`
);
check('the tightest gutter still has air in it', ARTBOARD_GAP * MIN_ZOOM > CHROME_ROOM_Y);

// --- a document laid out too tight is tidied ----------------------------------------------
const legacyRow = [page(80, 80), page(80 + 816 + 80, 80), page(80 + 2 * (816 + 80), 80, 400)];
const legacyDoc = doc(legacyRow);
const tidiedRow = tidyArtboards(legacyDoc);
check('a tight row is re-spaced', tidiedRow !== legacyDoc && tidiedRow.pages[1].x !== legacyRow[1].x);
check('the row keeps its left margin', tidiedRow.pages[0].x === 80, String(tidiedRow.pages[0].x));
check(
  'each gap becomes the pasteboard gap',
  tidiedRow.pages[1].x === 80 + 816 + ARTBOARD_GAP &&
    tidiedRow.pages[2].x === tidiedRow.pages[1].x + 816 + ARTBOARD_GAP,
  `${tidiedRow.pages[1].x} / ${tidiedRow.pages[2].x}`
);
check('the row keeps its baseline', tidiedRow.pages.every((p) => p.y === 80));
check('re-tidying is a no-op', tidyArtboards(tidiedRow) === tidiedRow);

// The shape a brand board produces: rows of mixed-size papers, ragged heights, too close together.
const board = [
  page(80, 80, 816, 612),
  page(80 + 816 + 90, 80, 1085, 1920),
  page(80, 80 + 1920 + 90, 1280, 720),
  page(80 + 1280 + 90, 80 + 1920 + 90, 400, 300),
];
const boardDoc = doc(board);
const tidiedBoard = tidyArtboards(boardDoc);
check('a tight board is tidied', tidiedBoard !== boardDoc);
check(
  'the rows keep their order and their left margin',
  tidiedBoard.pages[0].x === 80 && tidiedBoard.pages[2].x === 80,
  `${tidiedBoard.pages[0].x} / ${tidiedBoard.pages[2].x}`
);
check(
  'columns inside a row get the pasteboard gap',
  tidiedBoard.pages[1].x - (tidiedBoard.pages[0].x + tidiedBoard.pages[0].width) === ARTBOARD_GAP &&
    tidiedBoard.pages[3].x - (tidiedBoard.pages[2].x + tidiedBoard.pages[2].width) === ARTBOARD_GAP,
  JSON.stringify(tidiedBoard.pages.map((p) => [p.x, p.y]))
);
check(
  'the second row clears the tallest paper of the first',
  tidiedBoard.pages[2].y === 80 + 1920 + ARTBOARD_GAP,
  String(tidiedBoard.pages[2].y)
);
check('the board keeps its top-left corner', tidiedBoard.pages[0].y === 80);
check('nothing inside a paper moves', tidiedBoard.pages.every((p, i) => p.width === board[i].width && p.id === board[i].id));

// --- what must not be tidied ---------------------------------------------------------------
const collage = [page(80, 80), page(300, 200)];
const collageDoc = doc(collage);
check('a collage of overlapping papers is left alone', tidyArtboards(collageDoc) === collageDoc);

const diagonal = [page(80, 80), page(80 + 816 + 40, 80 + 400)];
const diagonalDoc = doc(diagonal);
check('a stagger that does not share a left margin is left alone', tidyArtboards(diagonalDoc) === diagonalDoc);

const alreadySpaced = [
  page(80, 80, 400, 400),
  page(80 + 400 + ARTBOARD_GAP, 80, 400, 400),
  page(80, 80 + 400 + ARTBOARD_GAP, 400, 400),
];
const spacedDoc = doc(alreadySpaced);
check('a document that is already spaced is returned untouched', tidyArtboards(spacedDoc) === spacedDoc);

const unpositioned = [{ ...page(80, 80), x: undefined, y: undefined }, page(2000, 80)];
check('papers without explicit positions are left alone', tidyArtboards(doc(unpositioned)).pages === unpositioned);

const single = doc([page(80, 80)]);
check('one paper needs no tidying', tidyArtboards(single) === single);

// --- snapping keeps the gutter -------------------------------------------------------------
const neighbour = { x: 1000, y: 100, width: 400, height: 400 };
const snapGap = ARTBOARD_GAP;

const flush = snapPaperPosition({ x: 1000 - 500 + 2, y: 120, width: 500, height: 900 }, [neighbour], 12, snapGap);
check('a snap that would touch the neighbour is pushed out to the gutter', flush.x === 1000 - snapGap - 500, `${flush.x}`);

const centred = snapPaperPosition({ x: 1000, y: 100, width: 400, height: 400 }, [{ x: 2000, y: 2000, width: 10, height: 10 }], 12, snapGap);
check('alignment with a paper in another row is untouched', centred.x === 1000, `${centred.x}`);

const stacked = snapPaperPosition({ x: 1000, y: 100, width: 400, height: 400 }, [neighbour], 12, snapGap);
check('a deliberate overlap is not pushed apart', stacked.x === 1000 && stacked.y === 100, `${stacked.x},${stacked.y}`);

const free = snapPaperPosition({ x: 1000 - 500 - 2, y: 120, width: 500, height: 900 }, [], 12, snapGap);
check('without neighbours nothing moves', free.x === 1000 - 500 - 2);

// --- the document budget ------------------------------------------------------------------
const maxedNodes = estimateNodes(MAX_PAGES, MAX_ELEMENTS);
check(
  'the caps fit inside the node budget',
  maxedNodes <= NODE_BUDGET,
  `${Math.round(maxedNodes)} > ${NODE_BUDGET}`
);
check(
  'a median page is cheap enough to hold 150 of',
  estimateNodes(MAX_PAGES, MAX_PAGES * 7) < NODE_BUDGET / 2,
  String(Math.round(estimateNodes(MAX_PAGES, MAX_PAGES * 7)))
);
check(
  'dense pages hit the element cap before the page cap',
  MAX_PAGES * 60 > MAX_ELEMENTS,
  `${MAX_PAGES} × 60 elements`
);

const roomy = { id: 'd', name: 'D', activePageIndex: 0, pages: [{ ...page(0, 0), elements: [] }] };
check('a small document can still grow', pageBudget(roomy).canAddPage);
check('a small document has no reason to show', pageBudget(roomy).blockedBy === undefined);

const full = { id: 'd', name: 'D', activePageIndex: 0, pages: Array.from({ length: MAX_PAGES }, (_, i) => ({ ...page(i, 0), elements: [] })) };
check('a document at the page cap cannot grow', pageBudget(full).canAddPage === false);
check(
  'the page cap says why',
  /pages/.test(pageBudget(full).blockedBy ?? ''),
  pageBudget(full).blockedBy
);

const heavy = {
  id: 'd',
  name: 'D',
  activePageIndex: 0,
  pages: Array.from({ length: 4 }, (_, i) => ({
    ...page(i, 0),
    elements: Array.from({ length: MAX_ELEMENTS / 4 }, (_, j) => ({ id: `e${i}-${j}` })),
  })),
};
check('a document at the element cap cannot grow', pageBudget(heavy).canAddPage === false);
check(
  'the element cap says why',
  /element/.test(pageBudget(heavy).blockedBy ?? ''),
  pageBudget(heavy).blockedBy
);
check('the budget counts elements, not pages', pageBudget(heavy).elements === MAX_ELEMENTS);

console.log(
  failures === 0
    ? `All ${total} artboard-layout checks passed.`
    : `${failures} of ${total} artboard-layout checks failed.`
);
process.exitCode = failures === 0 ? 0 : 1;
