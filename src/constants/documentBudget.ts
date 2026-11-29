/**
 * How large a document can get before the pasteboard stops being comfortable.
 *
 * Measured, not guessed. A rendered element costs about 5.6 DOM nodes (a text run 7, a shape 3, a
 * photo 5 — averaged over the shipped templates, which run 14 elements a page at the median 7 and
 * peak at 157), and a page costs 26 more for its frame and its chrome. So the whole document, capped,
 * is about 26,000 nodes:
 *
 *   150 pages × 26 + 4,000 elements × 5.6 ≈ 26,300
 *
 * That is the budget where a *static* page tree is still comfortable. What makes it fine to paint is
 * that off-screen pages are skipped by the browser (`content-visibility: auto`), so the work follows
 * the viewport rather than the document — the node budget is memory, not per-frame cost.
 *
 * Two caps, because one number cannot describe both ends: 150 near-empty pages (65 nodes each) and
 * 4000 elements spread over far fewer pages are both comfortable, while 150 dense pages are not.
 */
export const MAX_PAGES = 150;
export const MAX_ELEMENTS = 4000;

/** Pages the pasteboard shows at once before culling kicks in — see `content-visibility` in PageCanvas. */
export const MAX_PAGES_RENDERED = 40;

/** Measured cost of the paint tree, used by `npm run check:artboard` to hold the caps honest. */
export const NODES_PER_ELEMENT = 5.6;
export const NODES_PER_PAGE = 26;
export const NODE_BUDGET = 60000;
