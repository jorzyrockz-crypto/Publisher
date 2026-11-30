# The Create studio

The AI Image Studio (`src/components/modals/AIImageModal.tsx`) was a three-column form: prompt, engine and style in
a left column, one preview in a middle column, a prompt-library strip on the right, and a second tab for a workflow
that could not work — every provider worth offering refuses to be framed, so that tab's main control could only say
why its column was empty.

It is now one bar and one gallery.

## The shape

```
Create an image   Watercolour Wash · Square (1:1)        Options  ⓘ About  ✕
 ╭────────────────────────────────────────────────────────────────────────────╮
 │ Describe your image… │ Kind ▾ │ Size ▾ │ Look ▾ │ Variation ▾ │  Create →   │
 ╰────────────────────────────────────────────────────────────────────────────╯
 Explore ideas  My images (3)                                          28 ideas
───────────────────────────────────────────────────────────────────────────────
 ▌▌▌ the masonry gallery — 2 / 3 / 4 columns, scrolling ───────────────────────
 ░ frosted dock ░ thumbnails · Puter AI · 768×768 · seed 428193 · actions ─────
```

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

**Variation** is 1, 3 or 5. Offline Art draws locally and may offer five; Cloud AI and Auto Hybrid cap at three, and
the option is visibly disabled rather than silently throttled. The clamp happens in the same handler as the engine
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
| Palette, motif, seed, detail, grain | **Options → Offline Art**, rendered only when `engineMode === 'procedural'`. The palette is read by the procedural renderer and by nothing else; showing it on the bar implied a promise two engines out of three could not keep. |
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

- `npm run check:ai-studio` — 76 checks: the bar's five segments and its pill, the engine clamp, the palette's scope,
  `allSettled`, the tray's keyboard scoping, the dock's position and glass, the measured clearance under it, the
  backdrop that does not close, every idea's thumbnail existing on disk, every library `artStyle` resolving, all
  sixteen Looks, every Look sample resolving to a file in `public/`, the nine drawn previews declaring their 2:1
  viewBox and staying under 3 KB, and the picker's framing contract (the 76 px sunken tile, `contain` for a subject
  that must not be trimmed, a two-column grid that scrolls instead of growing).
- `scripts/probe-ai-studio.mjs` — 51 runtime checks in jsdom: the gallery renders real URLs, all sixteen Look tiles
  render with a preview and the right fit, a Look sets Kind, the
  engine clamp lands in one click, an Offline Art batch produces three takes and lands in the dock below the gallery,
  insert-all places every one inside the page margins, the tray refuses ArrowRight while the prompt has focus, a
  backdrop click leaves the studio open, × and `Escape` both close it, and every menu panel is walked up its own
  ancestor chain to prove nothing between it and the pill has an `overflow` that would clip it.
- `check-modals` now follows a modal's own relative imports when looking for its scroll region, because the scrolling
  area moved into `aiStudio/` sub-components.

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
