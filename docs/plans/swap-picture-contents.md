# Swapping two pictures from the contextual toolbar

**The ask:** when two pictures are selected together, the contextual toolbar gains a swap — one press and the two
pictures trade places.

Written against `9e0fdcb`. No code changed yet — this is the plan.

---

## 1. What "swap" has to mean

"Trade places" is three possible operations and they differ in what survives:

| option | what moves | what stays | who it is for |
|---|---|---|---|
| **A. Contents swap** | each picture's image `src` | both frames: size, crop, filters, border, rotation | the same photograph in two different sizes, or a portrait and a landscape trading holes in a layout |
| B. Frames swap | size, position, crop, effects | the picture's place on the page | a grid where the picture should move, not the hole |
| C. Both | everything | nothing | — this is indistinguishable from A on a page where both frames are identical |

**A is what "the two pictures trade places" means, and it is what I will build.** The reason is the one the
existing collage shuffle already relies on: a *frame* is a design decision (this slot is 4×3 with a face crop),
a *picture* is content. Swapping the content is what a person means when they say "these two are the wrong way
round", and it keeps every framing decision that was made on purpose.

The other two options are one `updateElementsBatch` call away from A, so this is a decision that costs little
to revisit, but it should be revisited deliberately rather than by accident.

### On frames of different shapes

Two identical frames swap perfectly. Two *different* frames — a 4:5 portrait and a 16:9 landscape — do not:
the replacement picture keeps its own `objectFit` and crop, and an image that was cropped to a face will be
cropped to something else by the new frame's geometry. That is not a bug, it is what "swap the contents in
place" means. What matters is that the result is **visible before it is committed** (see §4, the probe) and
**one undo away** (see §3).

## 2. Where it goes

`DesignerContextBar.tsx` — the floating bar above the selection. It already owns multi-selection actions
(align, distribute, layer order, group, union) and it already computes the exact predicate this needs:

```ts
const isImageBatch = selectedElements.length >= 2 && selectedElements.every((el) => el.type === 'image');
```

That predicate already hands a multi-picture selection its Picture panel. The swap button joins that branch:

- **Exactly two pictures** → a labelled `Swap pictures` button (`ArrowLeftRight`, 14 px), placed with the other
  multi-select actions, before the divider.
- **Three or more** → not shown. "Swap" has no meaning for an unordered set of five, and a button that silently
  ignores the third picture is worse than a button that is not there. There is a case for a "shuffle" for N —
  the collage bar has one — but it is a different verb and belongs in the Picture panel, not the bar.
- The button carries no state (it is not a toggle), so it is `labeledBtn()` inactive at all times.

Two pictures is not the same as "two of the same thing": the predicate is on `type === 'image'`, so two
*pictures* swap, while a picture and a sticker do not (a sticker carries `isSticker` and a finish/glow model
that an ordinary photo has no value for — swapping a photo's `src` into a sticker frame would paint a photo with
a puffy outline). Same rule the batch panel uses.

## 3. How it is done — one commit, one undo

A new action in `PublisherContext`, next to `moveGuide`/`clearGuides` and the other element actions:

```ts
swapImageContents: (idA: string, idB: string) => void;
```

and a pure helper in `src/utils/swapImageContents.ts`:

```ts
export interface SwapFields { src: string; alt?: string; originalSrc?: string; bgRemoved?: boolean; }
export function swapPatchFor(a: ImageElement, b: ImageElement): [Partial<ImageElement>, Partial<ImageElement>];
```

Three things it must get right, each of which is a bug if it does not:

1. **One undo step.** The context action builds a single `updateElementsBatch({ [a.id]: patchA, [b.id]: patchB })`
   call, which is already one `commitProject` and therefore one history entry. `check:guides` proved the
   opposite failure mode is real: two `updateElement` calls would be two entries and a half-swapped page if the
   user pressed Ctrl+Z once.
2. **The whole identity of the picture moves, not just the `src`.** Everything derived from the *source pixels*
   rather than from the frame: `src`, `alt`, `originalSrc` (the un-background-removed copy), `bgRemoved`. Leave
   `alt` behind and the screen reader describes picture B with picture A's description; leave `originalSrc`
   behind and "restore background" on B brings back A's pixels.
3. **Not the backdrop.** A picture tagged `isPageBackdrop` is the page's ground; two backdrops in a selection
   would mean the document already has two grounds, and swapping them is a document-integrity question rather
   than a layout one. The button is hidden for a selection that contains one, and the action itself is a no-op
   for one — belt and braces, because a keyboard shortcut or a future caller can reach the action without the
   bar ever being rendered.

Everything else stays: `objectFit`, `imageScale`, `panX/panY`, `brightness`/`contrast`/`saturate`, `maskShape`,
`effectPreset`, `borderArt*`, `shadow*`. Those are decisions about *this frame*.

## 4. What makes this a design and not just an operation

**The two pictures stay selected after the swap,** so the button says what it just did and can be pressed again
to put it back — a swap is its own inverse, which makes "try it and see" free. A toolbar that cleared the
selection after acting would make the undo path the only way back, and undo for a *look* is a worse tool than
undo for a *document*.

**A hover preview is worth it, and cheap.** On pointer-enter, `swapPatchFor` is applied to the two
`data-element-id` nodes' `src` attributes only, in the DOM, and reverted on leave. Nothing touches the project,
nothing records history. This is the `probe` pattern the guides drag already uses — show the outcome, then
commit it — and it answers the only real question a person has about this button ("which one is A and which is
B?") without a modal. It also makes §1's different-shaped-frames caveat visible *before* the press rather than
after.

**No confirmation, no modal, no toast beyond the standard one.** Two clicks (select, swap) for an action that is
one undo away and visibly instant.

## 5. What it must not break

- `BatchPicturePanel.tsx` — "make these match" still works on a selection that has just been swapped. The swap
  changes `src`, and the batch card keys its controls off the elements, not the sources.
- The layers list, the page preview and every thumbnail re-render from `project`, so a single commit updates
  them together; there is no second code path that caches a `src`.
- A locked picture can be swapped: lock means "do not move this by dragging", not "this content is frozen",
  and refusing inside a two-picture selection would silently swap one of them. Both move, or the button is not
  offered.

## 6. How this gets proven — `check:swap` (new gate)

Following the lesson from `9e0fdcb`: the last 65 green checks certified a gesture no browser could perform,
so the gate must assert the **document** through the **real component**, not the source text.

| assertion | why it is the one that matters |
|---|---|
| the bar shows `Swap pictures` for exactly two pictures, and not for one, three, or a picture + a shape | §2, the predicate |
| pressing it exchanges the two `src` values | the ask |
| `alt`, `originalSrc` and `bgRemoved` travel with the `src` | §3.2 — the invisible half of the identity |
| `objectFit`, `panX`, `brightness`, `maskShape`, `borderArtPadding` are unchanged on both | §3.3 — the frame is not the picture |
| **one** `undo()` puts both pictures back | §3.1 — half a swap is the bug a user would actually hit |
| both pictures are still selected after the swap | §4 — pressing it twice is the same as not pressing it |
| the hover preview changes the rendered `src`s and leaves `project` untouched | §4 — a preview must not be a commit |
| a selection containing a page backdrop offers no button, and the action is a no-op if called | §3.4 |

**Break-probes, each of which must fail its named check:** swap only `src` (identity check fails) · swap the
frame fields too (frame check fails) · two `updateElement` calls instead of one batch (undo check fails) ·
clear the selection after swapping (selection check fails) · render on hover as a real commit (preview check
fails) · show the button for any count ≥ 2 (predicate check fails).

The gate is jsdom + `PublisherProvider`, the shape `check:guides` and `check:interactions` already use, so it
runs in the same `npm run check` pass and costs about the same as one of them.

## 7. Also on this branch, while the file is open

`designerAffordances.ts` gains a row for this (`swap-pictures`, surface "Canvas bar (two pictures selected)",
designer `{ file: 'src/components/workspace/DesignerContextBar.tsx', symbol: 'swapImageContents' }`), so
`check:affordances` will fail if the button is ever deleted. Its `AFFORDANCE_COUNTS.total` derives from the
array length, so the count moves with it and needs no edit.

## 8. Effort

Small and contained: one pure helper, one context action, one button, one hover preview, one gate. No document
model change — `ImageElement` keeps its shape, so every saved document, every template and every `.spress` file
is unaffected. Budgets untouched (no new dependency, no new art).

## 9. The decision I want from you

**Which swap?** §1's **A** (contents trade places, frames keep their size, crop and effects) is what I have
planned, because it is what "these two are the wrong way round" means and it is what the collage shuffle
already does. If you actually want the *pictures* to move around the page — B, frames trading places — say so
and I will change §3's field list before writing any code; it is a one-line difference in the helper and a very
different gesture on a page with two differently shaped frames.
