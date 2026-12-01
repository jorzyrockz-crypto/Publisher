# The AI Image Generator

The AI Image Generator (`src/components/modals/AIImageModal.tsx`) was a three-column form: prompt, engine and style in
a left column, one preview in a middle column, a prompt-library strip on the right, and a second tab for a workflow
that could not work — every provider worth offering refuses to be framed, so that tab's main control could only say
why its column was empty.

It is now one bar and one gallery.

## The shape

```
 ⬒  AI Image Generator                        Options  ⓘ About  ?  ✕
    Watercolour Wash · Square (1:1) · 3 takes
 ╭────────────────────────────────────────────────────────────────────────────╮
 │ Describe your image… │ Kind ▾ │ Size ▾ │ Look ▾ │ Variation ▾ │  Create →   │
 ╰────────────────────────────────────────────────────────────────────────────╯
 Explore ideas  My images (3)                                          28 ideas
───────────────────────────────────────────────────────────────────────────────
 ▌▌▌ the masonry gallery — 2 / 3 / 4 columns, scrolling ───────────────────────
 ░ frosted dock ░ thumbnails · Puter AI · 768×768 · seed 428193 · actions ─────
```

**The header is the other three tools' header**, not a fourth design. Same `58px` row, same tinted `36px` emblem
(`#efeafd` behind `#5c4bb8`), the name at `13.5px` bold `#161a22`, and the spec line stacked under it as a `10.5px`
subtitle rather than trailing the name on the same line. The tool is named for the card that opens it — **AI Image
Generator**, the same four words in the Tools sidebar and in the dialog title — so there is no second name to learn.
The `?` reopens the first-run guide; `×` is `Close`, like its siblings, not `Close Studio`.

**The chrome's hexes are the tools' hexes** (`#161a22`, `#7b8794`, `#eef1f5`, `#efeafd`, `#5c4bb8`, `#8a94a0`,
`#f4f6f9`) rather than the studio's own tokens, because `index.css` remaps every one of them under `html.dark` with a
`:not([data-paper-canvas="true"] *)` guard — checked before adopting, so the dark theme is not a later surprise. The
`aiStudio/*` files keep their tokens: this is a header and a set of dividers, not a rewrite of the workspace.

The shell is the same card as the other three modals — `fixed inset-0`, `p-4`, a `max-h-full` cap rather than a `vh`
one, because inside the 125 % shell `html` is zoomed and `vh` still measures the window. **It does not close on a
backdrop click.** A studio holding a live batch, an open Options sheet and up to twenty-four pictures made this session
must not be discarded by a click that overshot the card; the × in the header and `Escape` are the two ways out, and
`Escape` closes a picker first because the popovers and the sheet stop the key as it bubbles.

**The bar is one floating pill**: elevated surface, hairline rules between segments instead of six separate boxes,
`md:rounded-full`. The five segments share a scroll strip so Create can never be the control that scrolls out of reach
below about 1000 px, and while a batch is in flight the Create button becomes the Cancel button rather than a spinner
that cannot be stopped.

**The dock is anchored to the bottom of the body and frosted** (`--sp-glass-strong` over `--sp-glass-blur`, both theme
tokens). It floats over the gallery rather than being stacked above it, so a result never pushes the ideas down, and
the gallery's bottom padding is measured from the dock's own height with a `ResizeObserver` — a hard-coded pad breaks
the moment a batch is wide enough to wrap.

**The bar** carries everything Create needs: the prompt, the kind of image, its shape, what it should look like, and
how many takes. The prompt is the only segment that flexes (`flex-1 min-w-[220px]`); the rest are `shrink-0`, and
Create is sized by its content. Percentages were tried first and summed to 115 %.

**Look** is a dropdown of eight styles named for this app's users rather than for a designer's mood board — Bold
Vector, Paper Cut, Watercolour Wash, Cartoon Cute, Classic Crest, Office Clean, Painted Poster, Photo Real. Each tile
shows a real thumbnail from artwork that already ships, and each style carries a `promptSuffix` so a cloud model
responds to it. `Neon Cyber Glow` was retired: there is no school document in which it is the right answer.

**Variation** is 1, 3 or 5. Cloud AI and Auto Hybrid cap at three, and the option is visibly disabled rather than
silently throttled. The clamp happens in the same handler as the engine
change (`handleEngineChange`), not in an effect — an effect would leave one rendered frame with five selected under a
cloud engine, and a Create pressed in that frame would fan out five requests.

**A batch is `Promise.allSettled`.** A batch of three that returns two is a success with a shortfall, not a failure:
the survivors render, the tray says how many did not come back in amber, and only a batch where nothing survived
raises an error.

## Where everything went

| Was | Is |
|---|---|
| "Your Own AI" tab, provider pills, copy-and-open | **Removed from this modal.** The assistant tab (`AssistantTabPanel.tsx`) still does that job; the modal's copy of it was a column that could not embed anything. |
| Drop zone and ⌘V paste in that tab | **My images**, which owns importing now. An imported picture is labelled `Imported`, never as generated. |
| 290 px dashed "Ready to Create Artwork" box | **The result tray**: a row of takes, the selected one driving every action, plus Insert all as stickers. |
| Palette, motif, seed, detail, grain | **Backdrop Studio**, its own tool (see `docs/backdrop-studio.md`). These controls belonged to the local renderer, which answers a different question — what does the page look like behind its text? — at a different size, the page's own. Keeping a copy here would mean two places to tune one engine, and the copy in a prompt box would be the worse one. What is left in Options is a line and a button pointing at the tool. |
| The `procedural` engine itself | **Moved to `src/utils/backdropEngine.ts`.** This modal now offers two engines, both cloud. Asking for the old mode throws `OFFLINE_ART_MOVED` rather than quietly substituting local art. |
| Prompt library, 28 text cards in a column | **Explore ideas**: a masonry gallery of 28 pictures, one deliberate notebook card. |

## Artwork for the gallery

All 28 ideas show a picture, and **no new art was made**. `src/constants/promptLibraryArt.ts` maps each idea to a
`packId + assetId` from the three kits already in `public/`, resolved by `src/utils/ideaArt.ts` through the same
`thumbs/` convention every other raster in the app uses. A reference that 404s falls back to the notebook card, so a
re-cut or uninstalled pack degrades rather than breaking.

## Previews for the Looks

The Look picker is a gallery: the picture is the thing a teacher judges before spending a generation. That makes a
mismatched preview a broken promise rather than a cosmetic flaw, and the first version was full of them — it borrowed
thumbnails from the shipped kits, whose shapes run from 89 × 160 to 400 × 300, and asked for `object-cover` in a wide
box. `cover` fills the box and discards the rest, so `sticker-reading-owl` (147 × 160) lost the top of its head and
`sticker-gold-laurel` (160 × 146) was sliced through the wreath. `photo-real` was illustrated with a What's New banner.

Two rules now, and the gate holds both:

1. **A drawn preview is the tile's shape.** Nine Looks have hand-authored SVGs in `public/assets/ai-looks/`, every one
   at `viewBox="0 0 240 120"` — exactly 2:1, like the tile — so `cover` has nothing to crop. They are vector, under
   3 KB, and contain no `<text>`: a specimen that names itself in lettering is a mock.
2. **A subject that must not be trimmed is contained.** `sampleFit: 'contain'` fits the whole sample inside the tile
   with `bg-surface-sunken` showing around it — the token that follows the theme instead of a white rectangle in dark
   mode. Two Looks need it, both borrowed from a kit: the owl and the laurel.
![The sixteen Look tiles at their real 152 × 76 size, drawn with the same cover/contain rules the picker uses]
(images/look-tiles.png)

3. **The sixteen are two shelves.** Illustration (eight) and Classroom & visual aids (eight) draw as labelled groups in
   one scroll box, so a teacher who came for a worksheet is not scrolling past eight watercolours. The shelf is derived
   from `CLASSROOM_ART_STYLES`, and `check:ai-studio` asserts that list and the table's order agree.

Every entry states its `sampleFit` explicitly rather than relying on the `cover` default, so adding a portrait sample
is a decision the author makes rather than a crop nobody noticed.

## Gates

- `npm run check:ai-studio` — 87 checks: the bar's five segments and its pill, the engine clamp, the palette's scope,
  `allSettled`, the tray's keyboard scoping, the dock's position and glass, the measured clearance under it, the
  backdrop that does not close, every idea's thumbnail existing on disk, every library `artStyle` resolving, all
  sixteen Looks, every Look sample resolving to a file in `public/`, the nine drawn previews declaring their 2:1
  viewBox and staying under 3 KB, and the picker's framing contract (the 76 px sunken tile, `contain` for a subject
  that must not be trimmed, a two-column grid that scrolls instead of growing), every menu panel anchored to one
  edge with the right edge per segment, the studio card's pinned height, and the gallery's no-crop rule plus the
  400 px floor on every kit thumb.
- `scripts/probe-ai-studio.mjs` — 56 runtime checks in jsdom: the gallery renders real URLs, all sixteen Look tiles
  render with a preview and the right fit, a Look sets Kind, the
  engine clamp lands in one click, a cloud batch produces three takes and lands in the dock below the gallery,
  insert-all places every one inside the page margins, the tray refuses ArrowRight while the prompt has focus, a
  backdrop click leaves the studio open, × and `Escape` both close it, switching to My images does not remount the
  card or change its pinned height, and every menu panel is walked up its own ancestor chain to prove nothing between
  it and the pill has an `overflow` that would clip it.
- `check-modals` now follows a modal's own relative imports when looking for its scroll region, because the scrolling
  area moved into `aiStudio/` sub-components.

## A dropdown cannot hang off two edges

![The bar's four menus before and after: with both edges anchored the Variation panel runs 64px past the card; with one
edge each, all four stay inside](images/menu-anchors.png)

The bar's menus carried `absolute right-0 left-0` and hoped. Those two properties do not constrain a panel's width —
they over-constrain its position, and with a fixed `w-64` on the box the browser resolves the contradiction by dropping
`right`. So every panel opened rightward from its segment's *left* edge. For Kind, at the far left, that is fine. For
Variation, three segments along and next to Create, a 256 px panel started ~270 px in and ran off the end of the card,
which clipped it — the sheared panel in the bug report, with "up to three at a time" cut mid-sentence.

The panel now takes an `align` prop and sets **one** edge: `left` grows rightward, `right` grows leftward. Kind, Size and
Look grow right; Variation grows left. There is no runtime auto-detection, because this is a five-segment bar whose
contents are known, and a layout that resolves differently depending on where the panel happens to land is worse than
one that is decided.

## The card does not resize when the view changes

Explore ideas and My images are two views of one body, and the body's height used to be whatever the current view
contained. Switching to an empty My images therefore shrank the whole dialog and moved the tab row and the bar under the
pointer, mid-click. The card is now `h-[min(680px,100%)]` — a floor with the overlay as its ceiling, so it is as tall as
the overlay allows and never a pixel taller. `100%` rather than `vh`, because the 125 % shell zooms `html` and sizes
`#root` to `100vw / 1.25` while `vh` still measures the window.

## The gallery looked worse than the art it was drawing

![The gallery at four columns after the fix: the reading nook shows its cushions, the mascot owl shows its books, and
the linework is sampled down from 400px rather than up from 160px](images/gallery-sharp.png)

Two arithmetic problems, both invisible in a build log:

1. The kit thumbs were **160 px** on the long edge — cut for the sidebar's ~96 px tiles. The gallery draws them at
   268 px (four columns) to 549 px (two), so every idea was a 1.7× upscale at best and 3.4× on a retina screen. They are
   now **400 px** (`npm run packs:thumbs`), which is a downscale at every breakpoint.
2. The card asked for `max-h-[280px] w-full object-cover`, which stretched a 160 px-wide source to fill a 267–324 px box
   and then cropped everything outside a 280 px band. It is now `w-full h-auto` with **no** `object-fit` and **no**
   height cap: the box takes the picture's own ratio, so a wide backdrop stays wide and a sticker stays whole.

A height cap was tried twice — a fixed `320px`, then `56%` of the scroll area — and both were removed. At two columns
the reading-nook backdrop is ~735 px tall, and any cap small enough to fit cropped away the cushions and rug the card is
named after. A masonry column is *supposed* to hold pictures of different heights; the area scrolls, and the dock's
clearance is already reserved as bottom padding.

## A dropdown cannot live in a scroll box

The pill's five segments were briefly wrapped in `overflow-x-auto`, to keep Create from sliding out of reach on a
narrow window. `overflow-x-auto` computes `overflow-y` to `auto`, which makes that strip the containing block *and*
the clip box for every absolutely-positioned descendant — and the menus are `absolute` children of the segment
buttons. Every dropdown opened sheared off at the strip's bottom edge.

The strip was solving a problem the bar does not have. There is no width floor: the prompt keeps its 220 px and the
segments are sized by their labels, so the bar simply gives the prompt less room on a small window. Both the class and
any future ancestor that grows one are now gated twice — a source check in `check:ai-studio`, and a runtime walk in
the probe that names the offending element. jsdom has no stylesheet, so that walk reads the utility class and inline
style rather than `getComputedStyle`; the computed version stayed green with the bug deliberately restored.

## Insert-all

`src/utils/studioInsertLayout.ts` fits a set of stickers to the page: one shared size, chosen as the largest that
lets the set run across in one row, then as many rows as it needs at that size, centred as a block. Five stickers on
A4 are 120 px each on one row; the same five on a 336 × 152 px card wrap to three-and-two at 60 px. It never exceeds
the margins, and a set that cannot be drawn at a readable size disables the button and says why.
