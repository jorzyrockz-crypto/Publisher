# Opening Layers should give the paper its room back

**Status:** built, revision 3 — all four phases are in. What could be checked without a browser is
checked (`npm run check:fit`); the 160 ms feel and the 20 %–150 % sweep still want human eyes.

## The ask

When the Layers panel opens, the paper should move left and scale down so the part the panel covers is
not the part you are working on.

## What happens today

The Layers panel is a `PinnedPanel`: `position: fixed`, 264 px wide, clamped to the workspace's
bottom-right corner — 12 px off the right edge, starting above the canvas pill and running up to
`maxHeight` (workspace height − 152 px). On a 1280 × 800 window that is a **276 px column over the
right edge of the canvas, up to ~648 px tall** — roughly a fifth of the work area.

The canvas does not know it is there. `zoomFit()` measures `[data-canvas-viewport]` and fits
`activePage` into the *whole* viewport minus 72 px across and 96 px down. At fit-on-open, a landscape
page spans about 209–990 px of a 1200 px viewport; the panel starts at 924. So the overlap begins
immediately, and once you zoom past fit (the normal working state) the right fifth of the page — the
part you are usually dragging things into — sits under the panel.

## The idea

Stop treating pinned panels as pure overlays **for fitting**. A panel publishes the rectangle it
covers; the canvas keeps a *usable* rectangle = viewport − rulers − covered strips; fitting and
centring use that. That is one concept serving both the existing `⤢` fit button and the new behaviour,
so there is not one "fit" for the button and another for the panel.

Rejected alternatives, for the record:

* **Reflow the canvas** (shrink the viewport so the panel takes layout space). It would move the
  pasteboard under the cursor on every open and close, fight the Inspector's own reflow, and make the
  panel feel modal. The panel is a *tool you keep open*, not a mode.
* **Auto-recentre continuously** while the panel is open (re-fit on every selection change or drag).
  Scaling under a moving mouse is nauseating and makes precise dragging impossible.

## The rules

1. **Only adjust when it matters.** On open, if the active paper does not intersect the panel's rect,
   do nothing at all. Opening Layers while a small page sits comfortably at 150 % must not jerk the
   view — that is the regression this rule exists to prevent.
2. **Scale down, never up.** The new zoom is `min(currentZoom, fitIntoUsableRect)`. The panel makes
   room by shrinking; it never magnifies what you were looking at.
3. **Then centre in what is left.** The paper's centre goes to the usable rect's centre, not the
   viewport's — on the right-hand panel that means shifting the paper left by roughly half the covered
   width.
4. **Undo it on close, but only if nothing else happened.** Closing restores the zoom and scroll that
   were in effect at open, provided the user has not zoomed or panned since. Any manual zoom/pan, a
   page switch, or a document switch cancels the restore — the panel is a peek, and a peek puts the
   view back where it found it; a working session does not.
5. **Never rescale mid-gesture.** No re-fit during a drag, a marquee, a zoom gesture, or a text edit.
   Re-evaluate on: open, close, collapse/expand, page switch while open, window resize, Inspector
   toggle.
6. **One fit, both places.** `zoomFit()` (the `⤢` button, the initial fit on load, single-view page
   changes) uses the same usable rect, so pressing fit while Layers is open frames the page beside it
   rather than under it.
7. **Every view that can be occluded.** Artboard *and* single-page view. Single view has no
   pasteboard and no scroll range worth the name — its one page is positioned by layout — so there the
   room is given as animated padding on the centring wrapper instead of scroll. The spread layouts,
   which frame two pages of their own, are left alone.
8. **Move with the panel, once.** The fit is animated over ~160 ms alongside the panel's own transition,
   and any input cancels it. Both zoom and scroll are tweened: zoom through `useLiveZoom`'s live painter
   (a CSS custom property, so the pasteboard does not re-render per frame) and scroll by writing
   `scrollLeft`/`scrollTop` in the same rAF loop. Under `prefers-reduced-motion: reduce`, or when the
   change is under 2 %, it is instant.

## How it is built

| step | file | what |
| --- | --- | --- |
| P1 | `src/utils/canvasInsets.ts` (new) | Pure geometry: `usableRect(viewport, covered[], padding)` → `{left, top, right, bottom}` plus `fitScale(page, usable, min, max)`. No DOM, so it is checkable in a script. |
| P1 | `src/components/common/pinnedRect.ts` | Expose the panel's *visible* rect in viewport coordinates (it already computes `right`/`bottom`/`width`/`maxHeight`; add the resolved `top`, which needs the measured height). |
| P2 | `src/components/common/PinnedPanel.tsx` | On open/rect change, publish `{ id, rect }` through the existing `src/utils/uiEvents.ts` bus; publish `null` on close/unmount. One event, any future pinned panel gets the behaviour for free. |
| P2 | `src/context/PublisherContext.tsx` | Hold `canvasOcclusions: Record<string, Rect>`; expose it. 264 px is already a token (`PINNED_WIDTH`), so no new magic number. |
| P3 | `src/components/canvas/CanvasArea.tsx` | The open/close effect: measure viewport + occlusion, decide by rule 1, apply zoom and scroll (instant, no smooth scroll — a *fit* is not a journey). Uses `useLiveZoom`'s committed zoom, so call its `flush()` before measuring. |
| P3 | `src/context/PublisherContext.tsx` | `zoomFit()` reads insets; add the restore snapshot (`zoom`, `scrollLeft`, `scrollTop`, cancelled-by-manual-input). |
| P4 | `src/constants/designerAffordances.ts` | One row: "Layers open — the canvas fits beside the panel". |
| P4 | `npm run check:artboard` (extend) | Assert the geometry: a fitted page inside a 276 px inset never crosses into it; scale is never increased; restore returns the exact previous zoom. |

## Open risks

* **Smooth scrolling on open is a trap.** `scrollIntoView({behavior:'smooth'})` is already used for
  page switches; an animation running beside it would race, so the fit cancels any pending smooth
  scroll before it starts and drives both axes itself.
* **The live zoom hook** writes `--sp-zoom` optimistically; measuring before `flush()` gives a
  half-applied scale. This is the one place the plan touches code with a timing contract.
* **Restoring into a changed world.** If the page was deleted, or the window resized while the panel
  was open, the remembered scroll may be meaningless — restore is skipped when the page id or viewport
  size changed.
* **Collapsed panel.** The collapsed strip is one line tall (~40 px), so it occludes almost nothing;
  the panel should publish its *collapsed* rect too and the canvas should follow collapse/expand. That
  is free once the rect is measured rather than computed.

## Phases

* **P1 — geometry only.** `canvasInsets.ts` + its checks. Nothing visible changes.
* **P2 — publish the rect.** `PinnedPanel` reports what it covers; the canvas stores it but does
  nothing with it yet. Verify by logging the rect at 1280 × 800, 1440 × 900, collapsed, with the
  Inspector open.
* **P3 — the behaviour.** Open/close/resize effect, `zoomFit` insets, restore rule. This is the phase
  that needs a real browser to judge; the sandbox here has none, so it wants your eyes on 20 %–150 %
  zoom, landscape and portrait pages.
* **P4 — the trail.** Affordance row, checks, `docs/artboard-actions-plan.md` §13, README line.

## Decisions

| question | answer | what it means in code |
| --- | --- | --- |
| Restore the view on close? | **Restore if untouched** | Snapshot `{ zoom, scrollLeft, scrollTop, pageId, viewportSize }` at open; restore on close when nothing has invalidated it, and on the same 160 ms curve. |
| When does the canvas move? | **Only when the panel covers the paper** | Rule 1 is a hard guard, not a nicety: an occlusion test on the active paper before any geometry is applied. |
| Animated or instant? | **Animated, ~160 ms** | One rAF tween for zoom + scroll, cancelled by wheel/pinch/spacebar/drag/`Escape`/page switch, instant under `prefers-reduced-motion`. |

The animation is the one part that must not fight an existing gesture: `useLiveZoom` already owns the
`--sp-zoom` custom property for pinch and wheel zoom, so the tween borrows the same painter and calls
its `flush()` — rather than writing `zoom` state per frame, which would re-render the toolbar, both
sidebars and every page sixty times a second.

## As built

| phase | built as | where |
| --- | --- | --- |
| P1 geometry | `ViewportRect`, `Insets`, `edgeInsets`, `insetRect`, `fitZoomFor`, `scrollToCentre`, `overlaps` — pure functions, no DOM | `src/utils/canvasInsets.ts` |
| P2 publish | `PinnedPanel` measures its own box in a layout effect (and on `ResizeObserver`), publishes it under a key, and publishes `null` when it closes or collapses | `src/utils/canvasOcclusion.ts`, `src/hooks/useCanvasOcclusions.ts` |
| P3 behaviour | `fitBesidePanel()` + the open/close effect, `animateViewTo()` tweening zoom through `useLiveZoom`'s painter and the scroll in the same rAF | `src/components/canvas/CanvasArea.tsx` |
| P3b one fit | `zoomFit()` subtracts the same insets before it measures, so `⤢`, first fit and page-change fit all frame beside an open panel | `src/context/PublisherContext.tsx` |
| P4 trail | affordance row `artboard-fit-beside-panel`, `npm run check:fit` (21 checks, wired into `check`), README, `docs/artboard-actions-plan.md` §13 | this repo |

**Revision 3 — single view learned the trick late.** The first cut fitted in artboard view only, on the
reasoning that single view cannot be occluded the same way. Watching it in use: a 1056 × 816 page at
119 % sits under the panel, and nothing happens, because `viewMode` starts at `single`. Single view is
where most work happens, so it is now part of the fit — same occlusion guard, same 160 ms curve, same
restore rule, but the room arrives as `padding-right` on the page's centring wrapper (0 → 276 px), which
moves a layout-positioned page the way `scrollLeft` moves a pasteboard. Two details that made it stable:
the page wrapper carries `data-canvas-page-id` so it can be measured and covered like an artboard, and
the occlusion test *subtracts* the room it has already given, or the second look would see a page that is
no longer covered and take the room straight back.

**Three things the build settled.**

1. **The store is external, not context.** The covered rect goes into a module-level `useSyncExternalStore`
   rather than `PublisherContext`. Context state would re-render the top bar, both sidebars and every page
   because one floating panel moved — for a fact exactly one component reads. `PinnedPanel` publishes; the
   canvas subscribes; nothing else re-renders.
2. **"Untouched" is a comparison, not a listener.** Rather than marking the view dirty on every wheel,
   pointer and scroll event, the fit records where it settled (a frame later, because zooming out shrinks
   the pasteboard and the browser then clamps the scroll) and the close compares against it — zoom within
   0.003, scroll within 8 px. One fewer set of listeners to get right, and no way to miss an input.
3. **A panel counts for the edge it is nearest.** The pinned panels sit 12 px inside the workspace corner,
   so "flush to the edge" never matches. `edgeInsets` takes the nearest edge within `EDGE_SLACK = 64 px`;
   a panel floating in the middle of the canvas is ignored, because shrinking the paper cannot uncover it.

**Not verified here.** No browser or Playwright in this sandbox: the animation's smoothness, the scroll
clamp during a shrink, and behaviour at the 20 % floor on a small window are reasoned, not observed. The
geometry they rest on is checked, and the fallbacks are deliberate — instants instead of tweens under
`prefers-reduced-motion`, no restore when the world moved, no fit at all when the panel covers nothing.
