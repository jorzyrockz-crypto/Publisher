import { PAPER_PX_PER_INCH, pxPerInchFor } from './printSize';
import type { Page } from '../types/publisher';

/**
 * The grid overlay's step, in page px, for this publication.
 *
 * Half an inch on paper, six on a banner — where an inch is a smudge across a room. It lived inline in
 * `PageCanvas` and is now shared, because the guide snap needs the same number the grid draws: two
 * definitions of "one grid line" is how a guide ends up snapping to a line that is not on screen.
 */
export function gridStepFor(page: Page): number {
  const perInch = pxPerInchFor(page);
  const isBanner = perInch < PAPER_PX_PER_INCH;
  return Math.max(8, Math.round((isBanner ? 6 : 0.5) * perInch));
}
