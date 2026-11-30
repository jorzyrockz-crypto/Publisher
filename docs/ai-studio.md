# The Create studio

The AI Image Studio (`src/components/modals/AIImageModal.tsx`) was a three-column form: prompt, engine and style in
a left column, one preview in a middle column, a prompt-library strip on the right, and a second tab for a workflow
that could not work — every provider worth offering refuses to be framed, so that tab's main control could only say
why its column was empty.

It is now one bar and one gallery.

## The shape

```
Create                                              ⓘ About   ✕
┌──────────────────────────────────────────────────────────────────┐
│ Describe your image…  │ Kind ▾ │ Size ▾ │ Look ▾ │ Variation ▾ │ Create → │
└──────────────────────────────────────────────────────────────────┘
Explore ideas   My images                      28 ideas   Options
─────────────────────────────────────────────────────────────────────
[ result tray, once something exists ]
[ masonry gallery of ideas, or of your own pictures ]
```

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

## Gates

- `npm run check:ai-studio` — 48 checks: the bar's five segments, the engine clamp, the palette's scope, `allSettled`,
  the tray's keyboard scoping, every idea's thumbnail existing on disk, every library `artStyle` resolving.
- `scripts/probe-ai-studio.mjs` — 25 runtime checks in jsdom: the gallery renders real URLs, a Look sets Kind, the
  engine clamp lands in one click, an Offline Art batch produces three takes, insert-all places every one inside the
  page margins, and the tray refuses ArrowRight while the prompt has focus.
- `check-modals` now follows a modal's own relative imports when looking for its scroll region, because the scrolling
  area moved into `aiStudio/` sub-components.

## Insert-all

`src/utils/studioInsertLayout.ts` fits a set of stickers to the page: one shared size, chosen as the largest that
lets the set run across in one row, then as many rows as it needs at that size, centred as a block. Five stickers on
A4 are 120 px each on one row; the same five on a 336 × 152 px card wrap to three-and-two at 60 px. It never exceeds
the margins, and a set that cannot be drawn at a readable size disables the button and says why.
