# Backdrop Studio

A ground behind your words, drawn in this browser. No key, no sign-in, no connection.

This tool used to be the third engine inside the AI Image Generator — one option in a segmented control, behind a
prompt box, rendering at one of four picture ratios. It is now its own card in **Tools**, rendering at the page's own
pixels. That move is the whole point of the tool, so it is worth stating why it was necessary.

## Why it stopped being an engine

The generator asks *what should this picture be?* A backdrop asks *what does the page look like behind its text?*
Those are different questions with different answers:

| | AI Image Generator | Backdrop Studio |
|---|---|---|
| what it makes | a picture of a thing | the page's ground |
| size | four fixed picture ratios | `activePage.width × activePage.height` |
| how you ask | a sentence a model reads | a motif, a palette, a seed |
| where it lands | on the page, as a sticker or a picture | *behind* the page's elements |
| if it fails | nothing, unless you are online | nothing — there is nothing to fail |

The size row is the concrete one. Rendering a 768² square and covering it into a 794 × 1123 A4 sheet throws away
**46 % of the height** the motif was drawn for. There is no amount of styling that fixes that: the renderer has to be
told the page's pixels, which means it cannot sit behind a fixed ratio picker.

The prompt row is the quieter one. The procedural renderer never understood a sentence — it mined it for palette
keywords and hashed the rest into a seed. A text box in front of it promised a conversation the renderer could not
hold. There is no prompt box in Backdrop Studio, on purpose.

## The shape

```
 ┌ header ──────────────────────────────────────────────────────────────────┐
 │  ⬒ Backdrop Studio                     794 × 1123 px · Parchment   ?   ✕ │
 ├──────────────────┬──────────────────────────────────────────────────────┤
 │                  │ Motif                                                │
 │   the page,      │  Gradients     Aurora Mesh  Pastel Wash  Radial …    │
 │   live           │  Paper         Parchment  Watercolour  Slate  Linen  │
 │   (canvas at     │  Patterns      Grid  Confetti  Ruled  Ornament       │
 │   the page's     │ Palette   ●●●● Certificate Cream & Gold  …           │
 │   aspect)        │           ▢ ▢ ▢ ▢  custom swatches                   │
 │                  │ Text safe zone   None │ Light │ Dark   ▬▬▬▬ 40 %     │
 │  Shuffle  HD  PNG│ Fine-tune   Detail ▬▬▬▬▬ 5/10   Grain ▬▬▬ 24 %      │
 ├──────────────────┴──────────────────────────────────────────────────────┤
 │ This page │ All pages (5)     Lock background ☑    Insert as image  Apply │
 └─────────────────────────────────────────────────────────────────────────┘
```

## The engine — `src/utils/backdropEngine.ts`

Zero dependencies: no React, no app state, no CSS tokens. It draws to a canvas you hand it, which is what lets the
modal preview it, export it and the gate reason about it without a browser.

```ts
renderBackdropToCanvas(canvas, config)  // live preview
renderBackdropDataUrl(config)           // the export
```

Both call the same `paintBackdrop()`, so a preview and its export cannot drift.

**Exact dimensions, with an honest cap.** `config.width` and `config.height` are the page's; nothing here assumes a
ratio. `hdPrint` doubles, then `resolveBackdropSize` clamps the *longest* side to `BACKDROP_MAX_SIDE` (2400 px) —
**scaling both axes by the same factor**, because clamping one axis alone would stretch the motif. A tabloid sheet at
1056 × 1632 rendered at 2× would be 2112 × 3264; the cap brings it back to a bitmap a browser will actually allocate.

**Eleven motifs in three categories**, chosen as *grounds* rather than as picture subjects:

| group | motifs | what they are for |
|---|---|---|
| Gradients | Aurora Mesh, Pastel Wash, Radial Spotlight | soft colour behind a heading |
| Paper & Surfaces | Parchment, Watercolour Paper, Chalkboard Slate, Subtle Linen | certificates, invitations, programmes |
| Patterns | Geometric Grid, Polka Confetti, Notebook Ruled, Corner Ornament | tables, bingo cards, worksheets, frames |

**Eight palettes, named for the job** — Certificate Cream & Gold, DepEd Navy & Gold, Warm Classroom, Chalkboard Slate,
Fresh Mint, Clean Office, Fiesta Warm, Soft Lavender — plus four editable swatches (`bg1`, `bg2`, `accent1`,
`accent2`). The names are the point: "Fiesta Warm" is a decision a teacher can make in a second, `#c2410c` is not.

**A text safe zone** (`none | soft-light | soft-dark`, adjustable 10–100 %) lays a radial wash over the middle after
the grain, so a heading placed there stays legible. It is painted last on purpose — legibility outranks texture.

## The insertion rules — `src/utils/pageBackdrop.ts`

Pure: pages in, pages out. That is deliberate, because the three rules it enforces are the three a later tidy-up
breaks silently, and a pure function can be held to them without a DOM.

1. **Exact geometry.** `x: 0, y: 0, width: page.width, height: page.height, zIndex: 0, objectFit: 'cover'`.
2. **Locked by default.** A backdrop's position *is* the page's position; one stray drag during layout slides the
   ground out from under the design. `locked` stops the canvas picking it up, and the element stays in the layers
   list, so it is still editable deliberately.
3. **Replace, never stack.** Applying a second backdrop removes the first. Without this the old one stays in the
   document — a full-page bitmap identical in cost to the visible one, that nobody can see or click.

Elements are tagged `isPageBackdrop` so the replace path can find them. A *locked, full-page, at-origin* photograph is
still recognised, for backdrops that predate the tag — but a deliberately stretched photo is not, because deleting a
teacher's photograph on the next Apply would be data loss.

`scope: 'all'` writes to every page **in one `commitProject`**, so a five-page handout comes back with one Undo
rather than five.

## The two doors into it

- **Tools → Backdrop Studio** — the primary route.
- **AI Image Generator → Options → "No connection?"** — one line and a button, for the reader who got there first.
  It closes the generator before opening the studio; two `z-50` overlays with independent Escape listeners is how a
  reader ends up pressing Escape three times to get back to their page.

`Set BG` in the generator's result tray now goes through the same `applyImageBackdrop` helper, so it inherits the
lock and the replace rule instead of writing its own unlocked, stacking element.

## Gates

`npm run check:backdrop-studio` (85) asserts the engine's contracts and exercises `applyBackdropToPages` directly:
one page under `active`, every page under `all`, each page's own geometry, the lock default, the replace rule, and
the photograph-is-not-a-backdrop case. Each rule was mutation-tested — breaking it fails the check by name.

`scripts/probe-backdrop-studio.mjs` (39) runs the modal in jsdom against a **recording** 2D context, so it can tell
"drew a backdrop" from "drew nothing": it asserts the painter issued real drawing calls, filled the canvas edge to
edge, used the palette it was handed, sized the preview to the page's aspect rather than a square, and passed the
chosen scope and lock through to the context action.

## Not done, and why

- **Seamless tiling** — one render covers one page. A repeat mode is a different feature with a different engine.
- **Backdrop from a cloud image** — the generator's `Set BG` covers it; a model is not needed to make a ground.
- **Re-opening a saved backdrop to edit it** — the motif and seed are stored on the element, so it is possible; it is
  not built.
