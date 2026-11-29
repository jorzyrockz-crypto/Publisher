# Artboard card chrome: name on top, actions on the left, size below

**Status:** revision 3, **built** (P1–P4). Supersedes the top-right icon stack in revision 1 and the
stacked-left block in revision 2: the size moved below the paper and the actions became one column on
the paper's right edge. As-built notes in §12.
**Question:** what does each artwork carry, and what survives at 20 % zoom?

---

## 1. The shape

Every paper gets one chrome block, **left-aligned to its own left edge, sitting above the paper** —
three lines, top to bottom:

```
⣿  Page 3                        ← 1. name · the grab handle · double-click to rename
[＋] [⧉⁺] [🗑]                    ← 2. actions, left-aligned row
8.5" × 11"                       ← 3. size
┌────────────────────────────────┐
│                                │
│           the paper            │
│                                │
└────────────────────────────────┘
```

At **20 % zoom** the block collapses to one line — the buttons — and the grip survives as a small chip
at the left of that line:

```
⣿ [＋] [⧉⁺] [🗑]
┌───────┐
│ paper │
└───────┘
```

That is the whole decision: **the name and the size are captions, and captions belong to the zoomed-in
view; the buttons are actions, and actions stay reachable at every zoom.** A 20 % workspace is where you
arrange papers, so it is exactly where add / duplicate / delete must not disappear.

## 2. Why this beats revision 1

Revision 1 hung a vertical stack of three icons on the paper's **top-right** and kept the old text pill
on the top-left. That put two chrome clusters on one paper, split across two corners, and left the drag
surface as a pill that also contained a destructive button.

This revision puts *all* of a paper's chrome in one place, in one reading order:

| line | what it is | why there |
| --- | --- | --- |
| name | identity + drag handle | the first thing you read on a card; and the thing you grab to move the whole card |
| actions | add · duplicate · delete | they act *on this paper*, so they sit under its name, not in a far corner |
| size | dimension details | a caption: read once, then it is background |

And the zoom rule falls out of that reading order naturally — a caption is the first thing to go.

## 3. Numbers

| item | value |
| --- | --- |
| block | left-aligned to the paper's left edge, **8 px above the paper**, 4 px line gaps |
| name row | 20 px tall · grip glyph 11 px · name 11 px semibold · truncates at 220 px · name is `#161a22`, grip `#8a8fa3` |
| actions row | 3 buttons, **32 × 32** (radius 8, 12 px glyphs), 6 px apart → 108 px wide |
| delete | rose glyph **on hover only**; disabled (40 % opacity) at one page |
| size line | 9.5 px mono, `#8a8fa3` — `8.5" × 11"`; orientation is already in the status bar's Artboard chip, so it is not repeated here |
| chrome | no panel, no border, no shadow: the block is **text and buttons on the pasteboard**, not a card. Only the hovered button gets a fill (`#f4f2ff`) |
| pointer | 32 px on mouse, **44 px on coarse pointers**; the block grows downward, never sideways |
| z-index | 30 — above the paper, above the canvas pill (20), below the Layers panel (40) |
| hover | the whole block is invisible until the paper is hovered, **except** the active paper, whose block is always visible |

## 4. Zoom bands

| zoom | name | actions | size | grip |
| --- | --- | --- | --- | --- |
| **≥ 22 %** (`compactHandles` today) | visible, editable | 32 px row | visible | in the name row |
| **20 – 22 %** | hidden | 32 px row | hidden | 16 px chip at the left of the row |
| **< 20 %** | hidden | 32 px row | hidden | 16 px chip |

No third state below 20 %: the buttons are already at their floor and the paper is a postage stamp —
that is a workspace for arranging, and arranging needs `＋`, not a name.

Why 22 %: it is the threshold the existing pill already uses (`const compactHandles = zoom < 0.5`), so
one number governs this instead of two that drift.

## 5. Behaviour

* **Drag** — the name row is the drag surface *and* a text control, so the two are separated by distance,
  not by a modifier: `mousedown` does not start a move until the pointer has travelled **4 px**, the same
  threshold the canvas and the pasteboard already use. A double-click therefore never drags.
* **Rename** — double-click the name (or `F2` while the row is focused) → inline input in place, `Enter`
  or blur commits via `renamePage(pageId, name)`, `Escape` reverts. Empty input is rejected, not applied.
* **Add page** — `insertPageAfter(pageId)`: a blank paper the same size, inserted at `index + 1` and
  placed to this paper's right. Not "append at the far right" — the paper must appear where you pressed.
* **Duplicate page** — `duplicatePageById(pageId)`: byte-for-byte clone with fresh element ids, inserted
  at `index + 1`, offset `width + 80` right. Works on the paper under the button, not the active one.
* **Delete page** — `deletePageById(pageId)`, disabled at one page. No confirmation: `commitProject`
  records it, so `Ctrl+Z` restores it, and a modal for a recoverable action trains people to dismiss modals.
* **Hover-to-reveal, active-to-keep** — a passive grid of nine papers should not display nine chrome
  blocks; the active paper shows its block always, the others show theirs on hover. At ≤ 22 %, where the
  block is only the action row, **every paper keeps its buttons** (the zoom band's whole point).
* **Hidden while dragging** its own paper — the paper should move alone.
* **Keyboard** — grip, name, and the three buttons are all reachable in paper order; the name row is
  `role="button"` with `aria-label="Page 3, drag to move, F2 to rename"`; every button carries an
  `aria-label` and a 2 px `#6e56cf` focus ring.

## 6. Collisions

| neighbour | rule |
| --- | --- |
| the paper above it in a row | the block occupies the 8 px + ~56 px band above the paper, which is the gap the artboard grid already reserves (`x + width + 80` pitch leaves 80 px) |
| the selection bar (top-centre of the workspace, 46 px) | only the topmost row of papers can reach it; the block is left-aligned, the bar is centred — they intersect only over a paper dragged under the bar, where the bar already wins |
| the canvas pill (bottom-right, z-20) | different corner of the viewport; the block only meets it if a paper is dragged there, and the block is z-30 |
| the Layers panel (`PinnedPanel`, z-40) | wins over the block, correctly — it is a surface you are working in |
| a paper dragged off the top of the viewport | the block is clamped to stay attachable: if the paper's top edge is above the viewport, the block is pinned to the paper's visible top edge (the `handleLift` trick the pill already uses) |
| a very narrow paper at low zoom | the block hangs *above* the paper, not inside it, so a 108 px action row overhanging a 67 px paper is fine — it floats over pasteboard, not over artwork |

## 7. Context API

```ts
/** Blank page the same size, inserted after THIS page and placed to its right. */
insertPageAfter: (pageId: string) => void;
/** Clone THIS page (not the active one) and insert it after itself. */
duplicatePageById: (pageId: string) => void;
```

* `addPage` and `duplicateActivePage` keep their current behaviour for the dashed "Add Artboard" button
  and the sheet bar, and both delegate to the same helpers — the canvas and the drawer cannot drift.
* `deletePageById` and `renamePage` already exist and already guard their edge cases; no change.

## 8. Phases

### P1 — page commands
`insertPageAfter` + `duplicatePageById`; existing `addPage` / `duplicateActivePage` delegate to them.
**Gate:** duplicating paper 2 of 4 while paper 4 is active inserts at index 2 and activates the copy;
`insertPageAfter` places the new paper beside its parent; each is one undo step.

### P2 — the block
New `src/components/canvas/ArtboardCardChrome.tsx` (name row, action row, size line) mounted in the
artboard branch; the old pill is deleted, so the trash is gone from it and the name becomes editable.
**Gate:** no page action exists twice on the canvas; the file has one importer; the drag threshold is a
named constant (4 px) shared with the canvas; with one page the grip still exists and delete is disabled.

### P3 — zoom bands and touch
The three bands in §4, hover-vs-active rule, 44 px on coarse pointers, focus rings, block hidden while
its own paper is dragged.
**Gate:** at 20 % the block is exactly the action row plus a grip chip (name and size absent from the
DOM, not merely transparent); at 100 % all three lines present; no button under 32 px at any zoom.

### P4 — verification
Affordance rows `artboard-add-page`, `artboard-duplicate-page`, `artboard-delete-page`,
`artboard-rename-page`, `artboard-drag-handle`; README + this doc get as-built notes; `npm run check`.

## 9. Rejected

| alternative | why not |
| --- | --- |
| Actions on the paper's top-**right**, name on the left (revision 1) | two chrome clusters on one card, and the actions were not where the reading order puts them |
| Keep the name hidden at all zooms | the name is how you tell nine papers apart; it belongs to the view where you are working on their *content* |
| Keep the size line at 20 % | a caption that matters is a caption at 100 %; at 20 % you are arranging boxes and every pixel is a target |
| Zoom-scaled block | 7 px buttons at 20 %, dinner plates at 200 % |
| A floating toolbar for the active paper only | "every artwork is a thing with actions" is the model; one shared toolbar makes it "the workspace has a toolbar" |
| Confirmation on delete | undo covers it; the cost is a modal per mistake |

## 10. Risks

| risk | mitigation |
| --- | --- |
| 3 lines × 9 papers = a lot of text over the pasteboard | only the active paper shows its block at ≥ 22 %; the rest appear on hover; at ≤ 22 % there is no text at all |
| A name long enough to overlap the next paper | truncates at 220 px with a `title` tooltip; the input is full width while editing |
| Mis-tap delete next to duplicate | delete is the third button, rose only on hover, separated by 6 px, and disabled at one page |
| Drag vs rename on the same row | 4 px movement threshold separates them; a double-click never drags; the grip glyph is also a drag surface for people who prefer a handle |
| Artwork living where the block hangs | the block is *above* the paper, over pasteboard — it never covers artwork |

## 11. See also

* `docs/pages-layers-plan.md` — Pages owns page *structure*; these are the same verbs, reached from the
  artwork, calling the same context commands.
* `src/utils/artboardSnapping.ts` — unchanged; dragging keeps snapping at `8 / zoom`.
* `docs/design-taste.md` — one UI per widget class, 40 px rows, quiet-at-rest floating chrome.

---

## 12. As built — revision 7

The chrome is no longer one block. It is three fragments positioned against the paper's own box, which
is what lets each one live on a different side of it:

| fragment | where | at any zoom |
| --- | --- | --- |
| grip + name | above the paper, left-aligned, 6 px clear | present |
| `＋` `⧉⁺` `🗑` | one column, 8 px right of the paper, top-aligned | present |
| `8.5" × 11"` | below the paper, left-aligned, 5 px clear | present |

One size, one style, no per-zoom rules and no zoom state where something is missing. What makes that
safe is the gutter, not the chrome: `ARTBOARD_GAP` is set from the smallest zoom the ladder allows.

| plan | built |
| --- | --- |
| P1 commands | `insertPageAfter(pageId)` and `duplicatePageById(pageId)` in the context, both delegating to one `insertPageAt` + `buildBlankPage`; `addPage` and `duplicateActivePage` go through the same helpers, so the drawer, the sheet bar and the card cannot disagree about where a new paper lands |
| P2 chrome | `src/components/canvas/ArtboardCardChrome.tsx` — three absolutely positioned fragments inside a `display: contents` root (so the pan guard and the press guard still see one chrome element while each fragment keeps its own opacity). The old drag pill is deleted |
| P3 spacing | `ARTBOARD_GAP = 240` in `src/constants/artboard.ts`, derived from `CHROME_ROOM_X`/`CHROME_ROOM_Y` (40 beside a paper, 44 above and below it) at `MIN_ZOOM = 0.2`. One number for the column gap *and* the row gap. No scaling code at all |
| P3b tidy + snapping | `tidyArtboards` re-spaces a too-tight document once on load; `snapPaperPosition` pushes a snapped paper out of its neighbour's gutter |
| P4 verification | 80 affordance checks, 34 artboard-layout checks, `npm run check` green, build |

**Three things the build settled that the plan had left open.**

1. **The bands are fixed px, not zoom-scaled.** `CHROME_BAND_TOP = 40`, `CHROME_BAND_BOTTOM = 26`,
   `CHROME_BAND_RIGHT = 48` — empty space added around the artboard plane (paper `top`, card height,
   container width/height, the horizontal snapping guide, the "add artboard" button). Chrome is drawn
   at a constant size, so the space it needs does not shrink at 40 %. Without the bands the default
   document (one row at `y=80`) drew the name over the artwork — the old 22 px pill only got away with
   it because it was inside the paper's top edge.
2. **The gutter pays; nothing scales, nothing hides.** Two earlier cuts of this were wrong in the same
   way: the first hid the captions below a threshold, the second shrank the buttons at one. Both were
   per-zoom special cases papering over a sizing mistake. The chrome is a constant size and the
   pasteboard is spaced to hold it at the tightest zoom the canvas allows — `max(40, 44) / 0.2 = 220`,
   so `ARTBOARD_GAP = 240` with 20 px of air, used for the column gap **and the row gap**. The row gap
   is what stops one row's size line sitting on the next row's name. 20 % is then simply the narrowest
   gutter, not a different design.
3. **The block is always visible; the plan's hover-reveal was dropped.** Hidden-until-hover chrome
   means invisible hit targets next to every paper — a click there would add or delete a page on a card
   the person was not even looking at. Quiet styling carries the same load without the mis-click.

4. **A document that arrives too tight is tidied once.** Papers saved with an earlier gutter have no
   room for the chrome, so `tidyArtboards` (`src/utils/artboardLayout.ts`) re-spaces them on the way
   into the workspace — at boot, when a tab is hydrated from IndexedDB, and when a template or an
   opened file becomes a tab. It reads the document as a grid only when it *is* one: nothing overlaps,
   every row starts at the same left margin, every row reads left to right. A collage, a stagger, a
   diagonal is returned untouched. Rows are re-laid in their existing order with `ARTBOARD_GAP` between
   columns and between rows; only `x` and `y` change. `npm run check:artboard` holds those refusals.
5. **A snap keeps the gutter.** `snapPaperPosition` still snaps edges, centres and the origin, but a
   paper that would land 0–240 px from a neighbour it overlaps on the other axis is pushed out to the
   gutter instead of being dropped on top of it — the alignment the person was going for, with the room
   for the chrome kept. Papers that already overlap are a deliberate stack and are left alone, and a
   free drag (no snap) is left exactly where it was put.

6. **The document has a ceiling.** The `＋` and `⧉⁺` buttons are the ones people press a hundred times, so
   the caps live next to them: 150 pages or 4,000 elements, enforced in `insertPageAt` and shown as a
   disabled button with its reason. The numbers, the measurements behind them and the culling that is
   not built yet are in `docs/canvas-capacity.md`.

**Also settled in passing:**

* A press on the name row activates that page, so touching a card is how you switch to it.
* The root carries `artboard-card-chrome`, and the workspace's `mousedown` pan guard checks it — the
  fragments sit outside `.print-page`, so without the guard a grab on the name would pan the pasteboard.
* Master-page view is untouched: the chrome renders only in the artboard branch.

## 13. Fitting the paper beside the Layers panel

The chrome is arranged around the paper on the assumption that the paper is what you can see. The pinned
Layers panel floats over the pasteboard's right edge, so at 1280 × 800 it covers 276 px of a ~1,200 px
viewport — enough that a page fitted to the canvas is already underneath it when the panel opens.

The canvas therefore treats an open panel as an inset rather than an overlay: the active paper is scaled
**down** (never up) and centred in the space the panel leaves, animating zoom and scroll together over
160 ms. Nothing happens if the panel does not actually cover the paper, and nothing rescales mid-gesture;
on close the pre-open view returns unless it has been touched. `⤢` and the initial/page-change fits use
the same usable rectangle, so one fit serves both cases. Geometries live in `src/utils/canvasInsets.ts`,
the behaviour in `fitBesidePanel` (`src/components/canvas/CanvasArea.tsx`), and the reasoning in
`docs/layers-canvas-fit-plan.md`; `npm run check:fit` holds the arithmetic. In single-page view — the
default — there is no pasteboard to scroll, so the same room arrives as animated padding on the page's
centring wrapper; the guard and the restore rule are identical.

Why not resize the canvas instead: the panel is a tool, not a mode. Reflowing the pasteboard when it opens
would make every paper jump — the chrome above each one moves with it — and then jump back on close. The
paper moves, the world does not.
