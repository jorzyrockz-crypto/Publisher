/**
 * Placing several stickers on a page without any of them leaving it.
 *
 * Inserting one sticker is a single number: the old code capped it at 200 px and centred it. Inserting five is a
 * layout problem, and the obvious answer — divide the page by five — produces 120 px stickers on A4 and 40 px ones on
 * a card, which is either unreadable or hanging off the edge.
 *
 * So the row is fitted, not divided:
 *
 *   · start by trying to put them all on one row;
 *   · shrink to `minSize` before giving up a row, then re-flow into two rows and start again;
 *   · never exceed the margins, and never exceed `maxSize` (a sticker that fills the page is not a sticker).
 *
 * The result is centred as a block, so a two-row insert of five looks deliberate rather than top-left heavy.
 */

export interface InsertLayoutInput {
  pageWidth: number;
  pageHeight: number;
  marginLeft: number;
  marginRight: number;
  marginTop: number;
  marginBottom: number;
  count: number;
  gap?: number;
  minSize?: number;
  maxSize?: number;
}

export interface StickerSlot {
  x: number;
  y: number;
  size: number;
}

export interface InsertLayout {
  slots: StickerSlot[];
  /** The size every slot shares. Equal sizes are what make a contact row look like a set. */
  size: number;
  rows: number;
  /** False when the set cannot be drawn at a readable size on this page — the button should say why. */
  fits: boolean;
}

export const INSERT_GAP = 16;
export const INSERT_MIN_SIZE = 60;
export const INSERT_MAX_SIZE = 200;

export function layoutStickerRow(input: InsertLayoutInput): InsertLayout {
  const gap = input.gap ?? INSERT_GAP;
  const minSize = input.minSize ?? INSERT_MIN_SIZE;
  const maxSize = input.maxSize ?? INSERT_MAX_SIZE;
  const count = Math.max(1, Math.floor(input.count));

  const usableW = Math.max(0, input.pageWidth - input.marginLeft - input.marginRight);
  const usableH = Math.max(0, input.pageHeight - input.marginTop - input.marginBottom);

  /**
   * One size for the whole set, then as many rows as it needs.
   *
   * The first instinct — try fewer per row until the cells are big enough — is backwards: it *shrinks* the stickers to
   * force a single row, so five on a small card become five 60 px specks on one line instead of a neat three-and-two at
   * a readable size. The rule that actually holds is:
   *
   *   1. the size is the largest that fits `count` across in one row (capped at `maxSize`);
   *   2. the stickers are laid out at that size, wrapping into rows;
   *   3. the block is centred vertically, and each row centred horizontally.
   *
   * So the size depends only on how many *could* fit side by side, and a short page merely gets more rows.
   */
  const idealSize = Math.min(maxSize, (usableW - gap * (count - 1)) / count);
  const size = Math.max(minSize, idealSize);
  const perRow = Math.max(1, Math.floor((usableW + gap) / (size + gap)));
  const rows = Math.ceil(count / perRow);

  const blockH = rows * size + gap * (rows - 1);
  const fits = idealSize >= minSize && blockH <= usableH;

  const layout: InsertLayout = { slots: [], size: Math.round(size), rows, fits };

  const originY = input.marginTop + Math.max(0, (usableH - blockH) / 2);
  for (let r = 0; r < rows; r += 1) {
    const inRow = Math.min(perRow, count - r * perRow);
    if (inRow <= 0) continue;
    const rowW = inRow * size + gap * (inRow - 1);
    const originX = input.marginLeft + Math.max(0, (usableW - rowW) / 2);
    for (let c = 0; c < inRow; c += 1) {
      layout.slots.push({
        x: Math.round(originX + c * (size + gap)),
        y: Math.round(originY + r * (size + gap)),
        size: Math.round(size),
      });
    }
  }

  return layout;
}
