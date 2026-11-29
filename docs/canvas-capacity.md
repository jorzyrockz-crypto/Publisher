# How much can the pasteboard hold?

The short answer: **150 pages, or 4,000 elements across them, whichever comes first.** Those are the
caps in `src/constants/documentBudget.ts`, enforced in the one place every add path goes through
(`insertPageAt`), and reflected in the UI — at either cap the `＋`, `⧉⁺` and "Add Artboard" controls grey
out with the reason in their tooltip.

This is where the numbers come from. Everything below is measured with `npm run measure:pages`, which
renders the real `ElementRenderer` and counts what it produces.

## What one element costs

| element | DOM nodes | markup |
| --- | --- | --- |
| text run | 7 | 898 B |
| shape | 3 | 184 B |
| photo | 5 | 481 B |

A page adds 26 more for its frame and its chrome (name row, action column, size line).

## What a page costs

| elements on the page | nodes | nodes per element |
| --- | --- | --- |
| 7 (the median shipped page) | 71 | 10.1 |
| 14 (the mean) | 110 | 7.9 |
| 25 | 173 | 6.9 |
| 60 | 362 | 6.0 |
| 157 (the heaviest shipped page) | 911 | 5.8 |

The shipped templates run 87 documents, 98 pages and 1,361 elements — median 7 elements a page, mean
13.9, heaviest 157.

## What a document costs at its caps

| document | nodes |
| --- | --- |
| 150 pages at median density | 9,800 |
| 150 pages at 60 elements each | 54,300 |
| the element cap (4,000 elements, ~150 pages) | 26,300 |

A static tree of 10,000–25,000 nodes is comfortable in every browser; 30,000+ starts to cost on every
style recalc, and 50,000+ is where scrolling feels like work. **26,300 is the design point:** big enough
that a real 100-page booklet or a 40-artboard brand board fits, small enough that a style invalidation —
which happens on every click, every drag frame — stays under a frame's budget.

That is why there are *two* caps and not one. A page count alone cannot describe weight: 150 empty pages
are 3,900 nodes (fine) and 150 dense pages are 54,300 (not fine), while 4,000 elements spread over 30
dense pages is the same weight as 150 median ones. The element cap catches the dense case the page cap
would let through, and the page cap catches the large-but-light case the element cap would let through.

## The cost that is not nodes

Two things dominate before node count does, and both are handled:

**Compositing layers.** `will-change: transform` promotes an element to its own GPU surface, and the
surface is the size of the element, not of what you can see. A letter sheet is 816 × 1056 CSS px —
3.4 MB at 1 × device pixels, ~14 MB at 2 ×. With a hint on every paper, 30 artboards reserved ~400 MB
before a single glyph was drawn. The hint is now on the active page only (the one being dragged or
zoomed); every other sheet paints into its parent layer.

**Decoded images.** A photo element keeps its bitmap, and a 2,000 × 1,500 photo is ~12 MB decoded. This
is why the caps are expressed partly in elements: 4,000 text runs are cheap, 400 photos are not. Images
on the pasteboard are painted at full resolution on purpose (a design view is where the pixels are
looked at). If photo-heavy documents start to feel heavy, the lever already exists and is unused here:
`ElementRenderer` accepts `assetVariant="thumb"` and `assetFor()` falls back to the original for
anything without a thumb — non-active pages could paint the 400 px thumb instead.

**The drag.** A drag is a transform preview: nothing is written to the document until the pointer is
released, and the frame loop is throttled. Two costs sat on top of that, both fixed and both now held by
`npm run check:drag-cost`:

- the element row handed `ElementRenderer` three fresh arrows per render, which defeats `React.memo`
  — so a drag re-rendered every element on the page, sixty times a second. Handlers are now cached per
  element object ([`handlerCache.ts`](../src/utils/handlerCache.ts)).
- a WordArt's paint is a chain of `drop-shadow` passes — up to eight for `synth-chrome` — and the layer
  was only promoted on the first frame of movement, so that frame paid to rasterise the whole box. The
  layer is now promoted on press, while nothing is moving.

A decorated headline is 48 nodes at its worst and an ordinary text box is 8 — the DOM was never the
problem; paint is. Each `drop-shadow` pass covers the element's whole box, so the ceiling on passes is a
budget, not a detail.

## What has not been built

**Viewport culling.** The pasteboard renders every paper. Past ~40 visible-at-once pages that is more
work than the browser needs to do, and the fix is to mount only papers near the viewport with a
placeholder for the rest. It is not built yet because of one hard constraint: printing renders
`.print-page` elements, so culling must be disabled until `beforeprint` has re-rendered everything —
otherwise a 100-page document prints one page. Until that is done properly, the cap is the guard.

If 150 pages turns out to be too small: build the culling first (it is the only change that raises the
ceiling), then raise the cap. Nothing else in this document changes.

## Re-measuring

```
npm run measure:pages     # the tables above
npm run check:artboard    # the gate: caps inside the node budget, caps behave, spacing holds
```

If a change makes elements heavier — a new element type, a richer text run — the measurement moves and
`MAX_ELEMENTS` should follow it down or up. The gate fails if the caps ever stop fitting inside
`NODE_BUDGET`.
