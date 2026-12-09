# Background patterns — where they belong

**The ask:** *"where should we integrate background patterns? so it won't open in the Inspector"* — the page's
seamless patterns need a home on the left, and the Inspector's card should stop being the only one.

Written against `d907737`. No code changed yet — this is the plan.

---

## 1. What exists today, measured

There are **two unrelated pattern systems**, and that is the first thing to settle, because "background patterns"
could mean either:

| | **Seamless page patterns** | **Backdrop Studio motifs** |
|---|---|---|
| engine | `utils/patternGenerator.ts` — a tiled SVG data-URI, 10 tiles | `utils/backdropEngine.ts` — a painted canvas, 11 motifs |
| what it is | a *fill*: dots, grid, stripes, chevron, hexagon, waves, terrazzo, isometric, checker, crosshatch | a *ground*: gradients, paper, and four pattern motifs |
| how it lands | `page.backgroundPattern` (a page field, live, editable forever) | a flattened PNG, inserted as a locked full-page picture (`utils/pageBackdrop.ts`) |
| controls | ink colour, tile size, strength, weight, angle | motif, palette, seed, grain, text safe zone, HD |
| where the controls are today | **the Inspector, card “Seamless Background Pattern Generator”** (`PropertiesPanel.tsx:1005–1175`, ~170 lines) | Backdrop Studio dock, from **Tools** |

The ask is about the first one. The second one already has a home and a documented shape
(`docs/backdrop-studio.md`); it is not the problem, and nothing below moves it.

**Also already on the left:** every *shape* can be filled with the same 10 tiles (`ShapePanel` → Paint → Pattern,
paying for it with three extra Smart Colour roles: `patternInk`, `patternGround`, `patternGround2`). So the drawer
already knows how to present this catalogue, this ink, this tile size and this strength — for shapes. The page's
copy of those controls is the only one stranded on the right.

**Why it is stranded there:** `docs/inspector-map.md` lists it as a page thing the Inspector *still owns*, and the
reasoning attached to that row is “the gradient and pattern libraries” — libraries, plural, on the theory that a
library is a browsing experience rather than a control. 170 lines later, the row is simply out of date.

## 2. Recommendation

**Move the page's pattern controls into the Edit drawer, Page mode — as a “Background” card beside Page fill —
and delete the Inspector block.** One home, one writer, same document.

```
  Edit ▸ Page (nothing selected)
  ┌──────────────────────────────────────────┐
  │ PAGE                                     │
  │  size  A4 ▾   ⟳   margins  Norm ▾        │
  │  Page fill                          ■    │
  ├──────────────────────────────────────────┤
  │ BACKGROUND                               │
  │  pattern  ▢▨▤▥▦▧▩▪▫◫   (10 tiles)   Clear│   ← the catalogue, as swatches
  │  Ink       ●  #4F46E5        Match theme │   ← opens Smart Colour (page-pattern-ink)
  │  Tile size ▬▬▬▬▬▬ 32px                   │
  │  Strength  ▬▬▬▬▬ 45%                     │
  │  Weight    ▬▬▬ 2px                       │
  │  Angle     ▬▬▬▬ 0°                       │
  ├──────────────────────────────────────────┤
  │ MASTER PAGE …                            │   ← unchanged
  ```

The card is a near-copy of `ShapePanel`'s pattern block, which is the point: a shape's pattern and a page's pattern
are the same idea, so they should be the same controls with the same words. The four differences that matter are
listed in §4.

### Why the drawer and not somewhere else

| candidate | verdict |
|---|---|
| **Edit ▸ Page** (recommended) | It is a page property, and Page mode is exactly “nothing selected, editing the sheet”. Page fill already lives here — a pattern *is* the page fill, textured. |
| Tools ▸ Backdrop Studio | Wrong tool: that one *renders a picture* and cannot be un-applied. A live pattern must stay a page field. Adding a “pattern” tab there would create two homes with different undo behaviour for the same word. |
| Visuals drawer | It is a library of things to *insert*; a page fill is not inserted. Also it is the tile shelf for shapes, and the page's tiles would read as more shapes. |
| The canvas bar | The bar only exists when something is selected (`DesignerContextBar` returns `null` with an empty selection). A page fill needs a selected element to show a bar, which is backwards. |
| Status bar / sheet bar | No room, and it is a colour decision, not a display one. |
| Keep the Inspector as a second copy | This is the migration's oldest rule: two live copies of one control is the failure it exists to end (`docs/edit-panel.md`, step 7). |

## 3. The one thing that must not break

The pattern is drawn by **five** surfaces reading `page.backgroundPattern`:

- `PageCanvas` (the page itself), `PagePreviewCard`, `PageThumbnails`, `DesignIdeasPanel` (all through
  `buildPatternBackgroundStyle`), and
- `utils/canvasRenderer.ts` (PNG / PDF export, through `buildPatternSvg`).

None of them changes. The move is a *control* move, not a model change: `setPageBackgroundPattern` is the writer
today and stays the writer. If a pattern looks different after this, it is a bug in the card, not a migration.

## 4. The card, precisely

1. **The catalogue.** Ten tiles, drawn from the live `buildPatternBackgroundStyle` over the page's own fill colour
   (the same way the Inspector's swatches are drawn), each `aria-pressed`. Selecting a tile sets `type`; the first
   selection seeds `{ scale: 18, opacity: 0.45 }` so a first press is visible without touching a slider.
2. **Clear** returns `backgroundPattern` to `undefined` — not `{ type: 'none' }`. Both mean “no pattern” to the
   renderer and the exporter, but only one of them is a page a template can be re-coloured into.
3. **Ink** opens the Smart Colour panel, not a bare `<input type=color>`. That needs one new request kind,
   `{ kind: 'page-pattern-ink' }`, and one line in `ColourControlPanel`: `value={pat.color}`,
   `onPick={(hex) => setPageBackgroundPattern({ ...pat, color: hex })}`. This is the same rule the shape's
   “Pattern ink” followed (a role must name a field the panel actually writes — see `check:colour-panel`), and it
   keeps the drawer's promise that a colour is always chosen in one place.
4. **Tile size / Strength / Weight / Angle** are four `DrawerSlider`s over `scale` (12–120), `opacity` (5–100 %),
   `strokeWidth` (1–8) and `rotation` (0–180°, step 5) — the exact ranges the Inspector uses, so nothing a person
   can reach today becomes unreachable.
5. **Undo.** The four sliders share one `beginInteraction`/`endInteraction` pair, the way a drag does elsewhere, so
   a single drag is one undo step instead of forty. `DrawerSlider` itself has no batching (its doc comment says so),
   so the card wraps the group — not each slider — and a tile press or Clear is one `commitProject` on its own.
6. **Both halves can be on.** A page can have a gradient *and* a pattern: `PageCanvas` already composes them
   (`pattern` tile first, gradient under it, `backgroundRepeat: 'repeat, no-repeat'`). The card sits under Page
   fill, and the pattern's **Ink** colour is the only thing that decides whether it is legible over that fill —
   which is why “Match theme” stays, and why the swatches are drawn over the page's real fill rather than white.

## 5. What happens to the Inspector block

Deleted, not disabled — ~170 lines, in the same spirit as the shape, table and QR cards. That takes
`PropertiesPanel.tsx` from ~2,919 to ~2,750 lines and is the last library on the page card, so the page card's own
copy shrinks to: print check, brand kit card, and the “these live on the left” line.

Two gates must move with it:

- **`check:inspector-map`** — the `page` case's `range`/`probe` (`'Seamless Background Pattern Generator'`) and the
  two `owns` rows (“Background gradient swatches”, “Seamless background pattern generator”) change: patterns move to
  `moved`, and the probe becomes whatever remains (the brand kit card). `docs/inspector-map.md` is regenerated with
  `-- --write`, never hand-edited.
- **`check:edit-panel`** — gains a row holding the new card's controls: the catalogue, ink → Smart Colour, four
  sliders with their ranges, and Clear writing `undefined`.
- **`check:colour-panel`** — the new `page-pattern-ink` kind has to appear in both ends (the request union and the
  host's branch), or the gate fails on a role nobody can reach. That is the check that caught the shape's
  “pattern ink → fill” bug, and it should catch this one first.

A new `check:page-patterns` (small, ~20 checks) holds the arithmetic the card hands to the page: ranges, one-tile
`type` set, Clear → `undefined`, one undo per drag, and one export that still contains the tiles.

## 6. The honest alternative, if you would rather not move it

Keep the Inspector block and add **one button in Edit ▸ Page — “Pattern…”** that opens the Inspector on that card
(what the drawer's **Advanced** footer already does). It is ~10 lines, it satisfies “reachable without knowing the
Inspector exists”, and it leaves the two copies. I do not recommend it: the block is the only page control the
drawer does not own, and the gate that would keep the two copies honest does not exist for it today.

## 7. Order of work

1. `page-pattern-ink` in `types/colourControl.ts` + `ColourControlPanel` (+ `check:colour-panel` row).
2. `PagePatternCard.tsx` in `src/components/workspace/` — pure props, no context, so it can be gated headlessly.
3. Mount it in `DesignerEditPanel` Page mode, under Page fill.
4. Delete `PropertiesPanel.tsx:1005–1175`; regenerate `docs/inspector-map.md`; update `check:inspector-map`,
   `check:edit-panel`, add `check:page-patterns`.
5. `designerAffordances.ts`: extend `page-setup`'s row to name the pattern card, or add a `page-patterns` row
   pointing at `setPageBackgroundPattern`.
6. Chromium pass: set a pattern, drag strength, undo once, reload, export a PNG and look at the tiles.

## 8. Built — what changed against this plan

`522a5dd` was the plan; the build follows it with three deviations worth naming:

1. **The card is titled “Pattern”, not “Background”.** “Background” then “PATTERN” underneath was a heading
   stacked on a heading; the drawer's own card titles are one line.
2. **It sits *inside* `pageSection`, directly under the Page group** — not after `pageSection`, which put it below
   Master page, Guides & grid and View, four groups away from the fill it is a texture of.
3. **No new `check:page-patterns` count of ~20 — it is 34**, because the drag-as-one-undo check needed to drain the
   history and count behaviourally (`canUndo`) rather than read a private array. Every check was verified against a
   deliberate break: no batching, Clear writing `{ type: 'none' }`, a tile press that writes nothing, the ink
   opening `page-fill`, and a slider writing the wrong field.

Two facts found while building, both worth keeping:

- **jsdom's range inputs do not reach React's `onChange` by assignment.** `input.value = x` updates React's value
  tracker along with the DOM, so the synthesised `input` event looks like no change. The gate calls the
  `HTMLInputElement.prototype` value setter instead, which leaves the tracker behind — the same state a real
  gesture produces. Without this the sliders read as frozen and the gate blames the product.
- **A Playwright click on a control near the bottom of the drawer can land on the What's-new bubble.** The first
  live run reported “strength does not drag” when the slider was at y = 929 under that bubble; `scrollIntoViewIfNeeded`
  before the drag is the difference between a product bug and a probe bug. Verified live afterwards: strength
  20 % → 93 %, tile 32 → 95 px, weight 2 → 6 px, and one Ctrl+Z returned exactly the weight.

## 9. Decision recorded

**Recommendation: Edit ▸ Page, a “Background” card beside Page fill; Inspector block deleted.** The gradient
swatches next to it stay put for now — they are a separate question (a gradient is one of two fill modes and arguably
belongs in the same card) and folding them in here would make the change “the page fill moves” instead of “patterns
stop being Inspector-only”.
