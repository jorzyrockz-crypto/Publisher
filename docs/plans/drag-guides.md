# Guides you can drag, like Photoshop

`/plan` — **built and normalised** (`c3cc5da` for the drag, `a196149` for the rule set below). Short answer to
the original question: **you could already create a guide, but you could not drag one.**

## What the normalisation changed (later work)

The first pass left two rules inconsistent — no snapping while moving, and no boundary check on create. The
spec that followed asked for one rule everywhere, and the root cause was structural: creating and moving were
two implementations of the same interaction. They are now one (`utils/guideGesture.ts` + `utils/guideSnap.ts`),
with the boundary, threshold, Escape and history rules living in a single place.

- **Boundary**: a guide may only exist in `[0, pageSize]`; release outside cancels a create or deletes a move.
- **Cancel**: new `cancelInteraction` restores without recording. Escape works on create *and* move.
- **Snap**: centre and margins, then guides, then grid; thresholds in screen px (`6 / zoom`).
- **Modifiers**: Shift → clean ruler increments, Alt → bypass everything, both still clamped.
- **Delete**: no double-click; select (click or Tab) + `Delete`/`Backspace`, drag off the page, or clear all.
- **Visuals**: `ns-resize`/`ew-resize` cursors, readout on hover *and* while dragging, red tint when a release
  would delete.

`check:guides` went 19 → 43 checks, and each rule was proven by breaking it (removing the clamp, making the
threshold zoom-independent, dropping Alt, restoring solve-on-release).

### Two bugs found while testing, both in shipped code

1. The release re-solved the position, so the modifier state on `mouseup` decided a drag that had already been
   shown — releasing Alt rewrote 410 to 408. The release now commits what the draft displayed.
2. `otherGuides` was dereferenced unconditionally, so a caller with no snap context threw.

---

## The original investigation

Written against `44b808f`.

---

## 1. What works today

| behaviour | status |
|---|---|
| Click / drag down from the top ruler → horizontal guide | **works** |
| Click / drag right from the left ruler → vertical guide | **works** |
| Elements snap to guides | **works** (`snapping.ts:73`) |
| Double-click a guide → delete it | works |
| Show/hide guides | works (`DisplayPopover`) |
| **Drag a guide to a new position** | **missing** — `moveGuide` does not exist |
| **Drag a guide back onto the ruler to delete** | **missing** |
| Rest cursor on a guide to show its measurement | partial — tooltip only on hover |
| Clear all guides | **missing** |
| Guide stays the same thickness at any zoom | **broken** (see §3, bug B) |

So this is not "build guides". It is **finish** them: the create path exists and is well tested
(`check:rulers`, 89 checks), and the *manipulate* path was never built.

---

## 2. Why the drag is the whole ask

Photoshop's guide gesture is one continuous motion: pull from the ruler, keep the button down, and *that same
drag* positions the guide — you release where you want it. Publisher works the same way.

Today `Ruler.handleMouseDown` fires `onAddGuide(position)` on **press**, and the guide appears at the click
point. There is no drag phase at all: `CanvasArea` passes `onAddGuide={(pos) => addGuide(...)}` straight to
`addGuide`, which commits a new `PageGuide` to the document immediately.

That produces three specific disappointments:

1. **You cannot adjust it.** A guide is placed once, and the only way to correct it is double-click to delete
   and click again — two gestures and a guess, per line.
2. **You cannot feel where it goes.** Because the guide is committed on press and never follows the pointer,
   there is no feedback while you position it. Every other drag in this editor (`SelectionBox`,
   `cropFrame`) moves the thing under your finger; guides are the one exception.
3. **The ruler hint lies.** Both rulers carry
   `title="Click and drag downwards to create a horizontal guide line"`. Dragging does not create it — the
   click already did, and the drag is ignored. It is promising the gesture people actually want and then not
   delivering it.

---

## 3. Three bugs to fix on the way

**A. A committed guide per press — history noise.** `addGuide` calls `commitProject`, which pushes a history
entry. Press-drag-release creates the guide at the *press* point and leaves one undo step; a user who then
deletes and retries has two. The correct model is Photoshop's: the guide is **live** during the drag and
commits **once** on release. `beginInteraction` / `endInteraction` already exist for exactly this and are used
by every other drag.

**B. Guides scale with the page.** `PageCanvas` renders them as `h-[1px]` / `w-[1px]` **inside** the
`transform: scale(var(--sp-zoom))` paper. A 1 px border is 1 *design* px, so at 25 % zoom a guide paints 0.25
screen px — invisible — and at 200 % it is a 2 px slab. Every other piece of on-canvas chrome already solves
this with `chrome(n, zoom)` / `var(--sp-chrome)`. Guides are the one overlay that was never converted.

**C. The hit target is 1 px.** Even once dragging exists, a 1 px line is not grabbable — the selection handles
beside it are 8–10 px. A guide needs an invisible grab band (≈ 9 screen px) centred on the line, with the
visible hairline drawn at constant screen thickness inside it.

---

## 4. The plan

### 4.1 One drag gesture, live and committing once

Replace the "create on press" path with a single gesture owned by the ruler:

```
pointerdown on a ruler strip
  → beginInteraction()                      (snapshot for undo, as every other drag does)
  → a live, uncommitted guide follows the pointer from the very first move
  → Escape cancels (guide discarded, snapshot restored)
  → pointerup: endInteraction() + addGuide(orientation, snappedPosition)
```

The live guide is local state in `CanvasArea` (`draftGuide`), not document state — a 60 fps write to the project
would re-render the ribbon, both sidebars and every thumbnail per frame, which is the exact cost
`PageCanvas`'s move-drag comment was written to avoid.

`Ruler` keeps `onAddGuide` for compatibility with `check:rulers` (89 checks assert click-to-place, and that
behaviour should *survive* — a click with no movement still drops a guide), but gains
`onGuideDraft(position | null)` so the parent can paint the preview.

### 4.2 Dragging an existing guide

New `moveGuide(id, position)` in `PublisherContext`, beside `addGuide`/`removeGuide`, plus a transient variant so
the drag does not spam history. The guide's own element gets:

- `onPointerDown` → `beginInteraction()`, capture the pointer, remember the grab offset;
- `onPointerMove` → snap the position (to other guides, page centre, margins, grid, then to a whole inch
  when `Shift` is held — Photoshop's behaviour);
- `onPointerUp` → one `commitProject` via `endInteraction()`.

**Delete by dragging onto the ruler** — the Photoshop affordance — is a release-target test: if the pointer is
over a ruler strip (or outside the paper by more than the grab band) on release, `removeGuide` instead of
moving. That needs no new UI and is how people already try to remove them.

### 4.3 Constant screen thickness

Wrap both guides and the draft in `chromeScale(zoom)`, matching `SelectionBox`'s chrome. 1 screen px at every
zoom, `no-print` preserved.

### 4.4 The small finishing touches

- **Rest cursor on a guide → measurement readout.** Today the tooltip is `hidden group-hover:block` on a
  1 px-tall element, so it is effectively unreachable. A grab band fixes that for free.
- **Delete / Backspace with a guide focused**, matching how a selected element is removed.
- **Clear all guides** in `DisplayPopover` next to the visibility toggle (there is no way to remove them in
  bulk today).
- **Fix the `title` strings** so they describe what the drag now does.

---

## 5. What I will not do

- **Guides are per-page** (`Page.guides`). I am not making them global; that is a document-model change and a
  different feature.
- **No rulers-on-any-edge.** Photoshop lets you move the ruler origin. Out of scope.
- **No guide locking, no guide colours, no guide groups.** None of these are asked for and each is its own
  decision.

## 6. How this gets proven

The crop work taught the lesson twice over: a source-matching gate certifies spelling, and a helper test
certifies maths — neither proves the gesture. So:

**`check:guides` (new)** — mounts the real `PublisherProvider` + `PageCanvas` + rulers in jsdom and drives real
`pointerdown → pointermove ×N → pointerup`:

| assertion | why it is the one that matters |
|---|---|
| a press-move-release from the ruler commits **one** guide at the release point, not the press point | §2, the actual ask |
| **one** history entry per drag | bug A |
| the guide follows the pointer through **every** move (`draftGuide` present, at the right position) | live preview |
| dragging an existing guide moves it and it survives deselect/reselect | §4.2 |
| release over the ruler removes it | delete-by-drag |
| Escape mid-drag leaves the document untouched | cancel |
| both rulers still place a guide on a plain click | `check:rulers` behaviour preserved |
| the guide's painted thickness is constant across zoom 0.25 / 1 / 2 | bug B |
| the grab band is ≥ 8 screen px | bug C |

Plus: `check:rulers` unchanged and still green (89), and the full suite at **EXIT 0**.

**Proven by reintroducing each bug** — commit on release only, then commit on press and confirm the
"one guide at the release point" check fails.

## 7. Effort

Roughly one focused PR. No document-model change, no new dependency, no migration — `PageGuide` keeps its
shape, so every saved document and every template is unaffected.

## 8. The one decision I want

**What should a click with no drag do?**

- **(a) Place a guide** — today's behaviour, keeps `check:rulers`'s 89 checks meaningful, and matches
  Illustrator. *(my recommendation)*
- **(b) Do nothing** — Photoshop places nothing on a bare click; the gesture is always a drag.

I lean (a) because it already works, it is tested, and losing it would be a regression for anyone using it now.

## 9. Where the cancel zone actually is: the ruler, not the page edge

The first pass drew the boundary at the page's edge — releasing off the sheet cancelled a create or deleted a
move. That was wrong, and wrong in the direction that matters: it *forbade* the thing Publisher lets you do
freely, which is park a guide on the pasteboard outside the paper, and it made the delete gesture depend on
finding an edge the user was not aiming at.

The cancel zone is the **ruler the guide came from**. Pull a guide out of the top ruler and it comes with you;
put it back on any ruler and let go, and it is gone. Everything between the rulers is a valid place for a guide
to sit, on the sheet or on the pasteboard beside it.

Concretely:

- `isOverRuler(clientX, clientY, tolerance)` hit-tests `[data-ruler-strip]` rectangles. The call sites pass a
  **0 px tolerance**: a press begins *inside* the strip, so the predicate reads `false` at the start of every
  gesture and only becomes true once the pointer has left and come back. With tolerance the gesture would be
  cancelled the instant it began.
- `Ruler.tsx` (creating) and `PageCanvas.tsx` (moving) both answer `outside` with that one function, so create
  and move cannot disagree about where the zone is.
- Geometry is hit-tested rather than computed from coordinates, so it survives zoom, scroll, and both view
  modes without a second source of truth to drift.

Two consequences worth stating, because they look like bugs until they are not:

1. **A sub-threshold move that leaves the strip does not exist.** The strip is 20 px tall and a press starts
   inside it, so the cheapest possible exit is ~2 px — exactly the threshold. The sharpest available test of
   the 2 px rule is therefore a nudge that leaves the strip and lands *on* 2 px; a longer nudge (say 390 px down
   to the canvas, which is what the first draft of the check did) tests nothing but the ruler rule.
2. **The delete needs no extra write.** The snapshot taken by `beginInteraction` still holds the guide at its
   start position, so the delete's single undo step restores it exactly where it was picked up. An earlier
   `onMove(id, start)` before `onRemove` was dead code — it could be deleted with every check still green,
   which is how it was found.

### How it is proven now (`check:guides`, 65 checks)

Three levels, because each can pass while the others lie:

| level | what it proves | example |
|---|---|---|
| pure rule | the snapping maths, in **screen** px | raw 528 does not snap at zoom 1, snaps to centre at zoom 0.25 |
| real components, recording callbacks | which branch a gesture takes | drag back onto the strip → `outside` flips, release removes rather than commits |
| real `GuideLine` + real context | what the document looks like afterwards | one drag → one `undo()` puts the guide back where it started |

Break-probes, each confirmed to fail its named check: threshold deleted · create ignores the ruler · move
ignores the ruler · Escape records a step · Escape keeps the move's writes · move writes each pixel to history ·
snap dropped from move · Alt bypass dropped · snap chain never reaches the config.

## 10. Two bugs that only a real browser could see

65 green checks certified a gesture that could not be performed. Both bugs are invisible to jsdom and both
were found by driving the built app in Chromium — the lesson is not "write more checks" but "the checks were
driving an event sequence the browser never produces".

### The top ruler placed guides by the pointer's x

`beginGuideDrag(axis)` used one `axis` for two different questions: which way the ruler's ticks run, and which
field of the pointer the guide's position comes from. A horizontal ruler ticks along **x**, so `axis = 'x'`
read `clientX` — for a **horizontal guide**, which lives at a **y**. Pulling down therefore never changed the
number: the draft froze at the x of the press and the release committed it there. The left ruler was
coincidentally right, so the gesture "worked" in one direction and not the other.

`pageSize` was the same confusion: the top ruler passed the page's **width** as the guide's bounds, so every
horizontal guide was clamped to 816 px and snapped against the wrong axis' centre. On a Letter page that
silently capped the guides at three-quarters of the sheet.

Both are now stated as what they are — `guideAxis` is the guide's axis, `pageCrossLength`/`guideAxisSize` is
the page's extent *across* it — and the ruler no longer does this arithmetic at all: the workspace hands it
`measureGuide`, one `getBoundingClientRect()` of the active sheet per pointer move.

### The guide could be grabbed but never dragged

`GuideLine` starts its drag on `pointerdown` and calls `preventDefault()`. The default action of `pointerdown`
includes firing the compatibility mouse events, so suppressing it suppresses `mousemove` and `mouseup` too.
The gesture engine listened for `mousemove`/`mouseup`. Result: one move (the press), no release, no commit —
press, drag, release, and nothing happens, which is exactly how it was reported.

The engine now decides its event family from how the gesture started: pointer-down listens for
`pointermove`/`pointerup`, mouse-down (the rulers) listens for the mouse pair. And the checks drive the same
family the component does — the old harness pressed with a `PointerEvent` and moved with `MouseEvent`s, which
jsdom happily delivers and no browser ever would.

### Still worth knowing

- The ruler's cached `origin` also goes stale (269 px against an actual 251) when the paper moves without a
  resize event; `measureGuide` removes the dependence rather than chasing the cases.
- A guide created exactly at the page's bottom edge is legitimately at the clamp — dragging it *up* works,
  dragging it *down* correctly does nothing.
