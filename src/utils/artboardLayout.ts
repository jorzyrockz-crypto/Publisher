import { ARTBOARD_GAP } from '../constants/artboard';
import type { DocumentProject } from '../types/publisher';

/**
 * Papers whose tops are within this many design px of each other belong to the same row. Generous on
 * purpose: a row nudged by hand still reads as one row, while real rows are hundreds of px apart.
 */
const ROW_TOLERANCE = 40;

/** Slack for "this is already spaced", so float noise cannot make a tidy document look tight. */
const SLACK = 1;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width - SLACK &&
  b.x < a.x + a.width - SLACK &&
  a.y < b.y + b.height - SLACK &&
  b.y < a.y + a.height - SLACK;

const right = (r: Rect) => r.x + r.width;
const bottom = (r: Rect) => r.y + r.height;

/**
 * A laid-out grid, read off the document: rows top to bottom, each row left to right.
 *
 * Three signals make a set of papers a *grid* rather than an arrangement: nothing overlaps, the rows
 * share a left margin, and each row reads left to right. A brand board, a generated row, a template —
 * all of them line up on the left. A diagonal, a stagger, a wall assembled by eye — none of them do,
 * and none of them are touched.
 */
function readGrid(rects: Rect[]): number[][] | null {
  // A collage is a deliberate arrangement, not a layout that needs spacing.
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      if (overlaps(rects[i], rects[j])) return null;
    }
  }

  const order = rects.map((_, index) => index).sort((a, b) => rects[a].y - rects[b].y || rects[a].x - rects[b].x);
  const rows: number[][] = [];
  for (const index of order) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(rects[row[0]].y - rects[index].y) <= ROW_TOLERANCE) row.push(index);
    else rows.push([index]);
  }
  rows.forEach((row) => row.sort((a, b) => rects[a].x - rects[b].x));

  const left = Math.min(...rects.map((rect) => rect.x));
  for (const row of rows) {
    // Every row starts at the same margin, and reads left to right without overlap.
    if (Math.abs(rects[row[0]].x - left) > SLACK) return null;
    for (let i = 1; i < row.length; i++) {
      if (rects[row[i]].x < right(rects[row[i - 1]]) - SLACK) return null;
    }
  }

  return rows;
}

/** True when some pair of papers is closer than the chrome's room, which is what "too tight" means. */
function isTight(rows: number[][], rects: Rect[]): boolean {
  for (const row of rows) {
    for (let i = 1; i < row.length; i++) {
      if (rects[row[i]].x - right(rects[row[i - 1]]) < ARTBOARD_GAP - SLACK) return true;
    }
  }
  for (let r = 1; r < rows.length; r++) {
    const previousBottom = Math.max(...rows[r - 1].map((index) => bottom(rects[index])));
    const thisTop = Math.min(...rows[r].map((index) => rects[index].y));
    if (thisTop - previousBottom < ARTBOARD_GAP - SLACK) return true;
  }
  return false;
}

/**
 * Give the artboard chrome the room it needs, once, on the way into the workspace.
 *
 * The chrome hangs *outside* every paper — the name above it, the action column down its right edge,
 * the size below it — and it is a constant size while the pasteboard scales. A document laid out for
 * the old 80 px gutter therefore has a row's size line sitting on the next row's name, and a column of
 * buttons on the next paper. This rebuilds the same grid — same rows, same order inside each row — with
 * `ARTBOARD_GAP` between columns and between rows.
 *
 * It is deliberately conservative. It reads the document as a grid only when that is what it is: no
 * two papers overlapping, every row starting at the same left margin, every row reading left to right.
 * A collage, a staggered wall or a diagonal is returned untouched. Only `x` and `y` of the papers
 * change; nothing inside a paper moves, and a document that is already spaced is returned as the same
 * object.
 */
export function tidyArtboards(project: DocumentProject): DocumentProject {
  const pages = project.pages;
  if (pages.length < 2) return project;
  if (pages.some((page) => page.x === undefined || page.y === undefined)) return project;

  const rects: Rect[] = pages.map((page) => ({
    x: page.x as number,
    y: page.y as number,
    width: page.width,
    height: page.height,
  }));

  const rows = readGrid(rects);
  if (!rows || !isTight(rows, rects)) return project;

  const left = Math.min(...rects.map((rect) => rect.x));
  let y = Math.min(...rects.map((rect) => rect.y));

  const positions = new Map<number, { x: number; y: number }>();
  for (const row of rows) {
    let x = left;
    let rowHeight = 0;
    for (const index of row) {
      positions.set(index, { x, y });
      x += rects[index].width + ARTBOARD_GAP;
      rowHeight = Math.max(rowHeight, rects[index].height);
    }
    y += rowHeight + ARTBOARD_GAP;
  }

  const tidied = pages.map((page, index) => {
    const position = positions.get(index) as { x: number; y: number };
    return page.x === position.x && page.y === position.y ? page : { ...page, x: position.x, y: position.y };
  });
  return { ...project, pages: tidied };
}
