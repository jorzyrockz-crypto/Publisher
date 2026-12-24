# WordArt backdrops

**Built.** Scoped — by decision — to the **nine gallery styles that already ship a plate**; no style
gains artwork it was not drawn with, and no new plate kinds were added.

The plan started wider (ten kinds, opt-in plates on any headline). The answer to the scoping question was
*"only those with backdrop"*, so this records the narrower feature that shipped, and what it deliberately
leaves out.

---

## 1. What shipped

A preset's plate — brush swipe, pastel pill, wood plank, ribbon banner — became **yours to recolour,
resize or remove**, on the nine styles drawn with one:

| style | plate |
|---|---|
| Sunshine Brush Swipe, Pastel Blush Ribbon, Parchment Brush Script | `brush-swipe` |
| Pastel Pill Highlight | `pastel-pill` |
| Rustic Wood Plank, Folklore Wood Sign | `wood-plank` |
| Forest Ribbon Banner, Storytime Ribbon, Champs Gold Ribbon | `ribbon-banner` |

Four delta keys on `WordArtCustomConfig` (21 keys total, `WORD_ART_CONFIG_KEYS`):

| key | meaning |
|---|---|
| `backdropHidden` | hide the plate; the rest of the preset is untouched |
| `backdropColor` | the plate's colour, defaulting to the preset's own |
| `backdropSpread` | 0.5–2× the authored padding |
| `backdropScope` | `line` — one plate per line, how the presets are drawn — or `block`, one banner around a wrapped headline |

### UI

- A **Backdrop chip** in the contextual bar, rendered **only** when `wordArtHasBackdrop(element.wordArtStyle)`.
- A fifth rail section, `wordart-backdrop`, alongside Presets / Fill & Stroke / 3D & Shadow / Curve —
  the existing `textControlSection` popover pattern, so no new drawer, tab, element type or grouping field.
- Plate on / No plate, colour, size, *Each line* / *Whole block*, and *Reset to preset* underneath.
- On a style without a plate the section explains why there is nothing to control — but it is unreachable
  from the bar there, so nobody is offered a switch that does nothing.

---

## 2. The two engineering decisions

**Padding follows the type.** It was fixed px (24/10) in element space, so the same gutter was generous on a
caption and invisible on a 140 px headline. Padding is now authored at the 72 px reference like every other
width in a paint spec and resolved as `padding × spread × fontSize / 72`: pixel-identical at 72 px, and it
tracks the type everywhere else. This is the one intentional visual change on existing documents — a
backdrop-bearing headline set at a size other than 72 px now gets a plate proportional to its letters.

**One fold, two painters.** `resolveWordArtPaint` was already copying `backdrop` into the spec, but both
painters ignored it — the DOM read `element.wordArtStyle` and the canvas was handed `spec.id`, so no
config-level plate could ever reach an export. Now:

| step | file |
|---|---|
| fold + resolve | `resolveWordArtPaint`, `resolveWordArtBackdrop`, `unionBackdropBox` — `utils/wordArt.ts` |
| geometry | `wordArtBackdropLayers(source, box, fontSize)` — the single source of every path command |
| editor | `WordArtBackdrops` in `canvas/ElementRenderer.tsx` — one `<svg>` per line, or one union for `block` |
| export | `drawBrushBackdrop(ctx, box, backdrop, scale, fontSize)` + `skipBackdrop` — `utils/wordArtCanvas.ts`, called from `canvasRenderer.ts` |
| design pass | `layoutScore` and `editorialComposition` now ask the **element**, so a hidden plate scores the letters against the page again |

PNG, PDF, CMYK and print all run through `renderPageModelToCanvas` → `drawTextElement`, so one canvas
change covers four exports.

---

## 3. Verification

- **`npm run check:wordart-backdrop` — 314/314.** Exactly nine carriers, and every other style resolves to
  nothing whatever the box says; padding arithmetic at 36/72/144 px and with `spread`; every layer's commands
  are `M`/`L`/`Q` only (the canvas replay drops anything else silently); determinism; union maths for `block`;
  seed values; and source checks that both painters read the resolved plate.
- **Mutation-tested**: forcing `typeRatio = 1` fails 2 checks; reverting the canvas to `spec.id` fails 2
  more. Restored, 314/314 again.
- **Pixel parity**: a harness rendered six cases twice — DOM on the left, `renderPageModelToCanvas` on the
  right — preset plate, recoloured + 1.6×, hidden, `block` two-line, `line` two-line, and a 120 px headline.
  Every plate matched in colour, size and position.
- **In the running app**: nine tiles carry a plate and the other forty do not — Sunshine Brush Swipe, Pastel
  Blush Ribbon, Pastel Pill Highlight, Rustic Wood Plank, Forest Ribbon Banner, Parchment Brush Script,
  Folklore Wood Sign, Storytime Ribbon, Champs Gold Ribbon — each rendering the exporter's own path strings.
- **In the running app**: the chip appears on Sunshine Brush Swipe and **not** after switching the same
  element to Rainbow Gradient; the plate measures 135 px → 145 px with the size slider; hiding drops it to 0
  and restoring brings it back; a two-line headline goes 2 plates → **1** on *Whole block* → 2 on *Each line*.
- **Export**: a 300 DPI PNG of a page with the plate at 2× inspected — the plate is in the pixels.
- Full suite: `check:wordart`, `check:wordart-parity`, `check:wordart-curve`, `check:wordart-config` 826/826,
  `check:text-wiring` 80, `check:edit-panel` 68, `check:interactions` 13, `check:whatsnew` 63,
  `check:title-lockups` 154, `tsc -b`, `npm run build`, oxlint, `wordart:css --check`.

---

## 3b. The artwork pass

The first build shipped the presets' plates *as they were* — jagged brush polygons, a flat pill, flat
ribbons, flat planks. On white at 46 px they read as cut paper. The geometry pass (same layer contract, so
no painter needed a change) gives each one depth:

| plate | before | after |
|---|---|---|
| brush swipe | 8 straight segments with bristle jitter, blocky ends | a quadratic through the same samples, tapered dry start and a lifted tail |
| ribbon | one flat fill, swallowtail outline | fabric ramp (light top → deep foot), a fold wedge under each tail, a lit top hairline |
| wood plank | flat dark box, four thin grain lines | thickness shadow beneath, lit inner lip, a knot, warmer ramp, same sawn silhouette |
| pastel pill | flat stadium | soft under-shadow, vertical ramp, bright inner rim |

Easing the plank's sawn corners was tried and reverted in the same pass: it turned the board into a bar of
soap. Depth belongs in the paint, not in the silhouette.

**This is a deliberate visual change** to the nine backdrop styles on every document that uses them — plate
geometry and shading only. Their faces, rims, colours and keylines are untouched.

## 3c. The fidelity pass

The tile and the page drew visibly different strokes for the same preset. Two causes, both fixed:

- **Bristle count was fixed.** `brushSwipeCommands` placed eight samples whatever the plate's width, so a
  212 px swipe got the same eight wobbles as a 64 px one: the page read as a flat lift, the tile as a jagged
  splat. Bristles are now spaced by the stroke's *height*, not counted — `steps = clamp(round(aspect × 2.6),
  6, 30)` — so the wobble wavelength is proportional to the plate on both surfaces.
- **The tile stretched a fixed box.** It authored the plate for `WORDART_TILE_GLYPH_BOX` (240 × 72, aspect
  3.08) and stretched it onto a word whose padded box was aspect 2.57 — a 20 % squash, and the plank's
  bites, the ribbon's folds and the swipe's tail were all distorted with it. `WordArtPlatePreview` now
  measures its word and authors the geometry for that box at the tile's own type size.

The plate box height is `fontSize` (what `lineGlyphBoxes` gives the page), not the span's line box: the line
box is ~25 % taller, and padding around it produced a plate visibly fatter than a headline's.

## 3d. The baseline pass

The plate was right and the letters were wrong. The run span centred its type in a box anchored at
`line.textTop` — the em-box top, half-leading already applied — but sized `line.height`, so the
half-leading was counted twice and every run sat `(lineHeight - fontSize) / 2` px too low (7.6 px at
38 px type with the 1.4 default). All-caps text exposed it: 25 px of plate above the letters, 4 px below.

Three anchors now agree, the way the canvas painter always had them:

| what | anchor |
|---|---|
| run span (fill, gradient clip, highlight) | `top: line.y`, `height: line.height` — the line box, CSS's own |
| SVG keyline / rim / extrusion | `textTop + runBaseline(font, size)` — em-box top, no second half-leading |
| face ramp | `lineGlyphBoxes` — the glyph box `createAngledGradient` gets |

The canvas was already correct (`textBaseline: 'top'` at `textTop` sets the em box there), so exports did
not move — the editor moved up to meet them. Measured on the plank repro: 25/4 px above/below the letters
became 15/14, and a keylined style (Eco Champion Gold) keeps its outline glued to the fill.

`preview-tarpapel` mirrored the old arithmetic and was corrected with it; the tarpapel gate already
computed the right baseline, which is how the mirror was caught.

## 4. Deliberately not done

- **New plate kinds** (`wash`, `plate`, `tape`, `torn-paper`): art, not wiring. They were the centre of the
  first draft and are out until a style is authored to use them.
- **Opt-in plates on the other forty styles.** A backdrop is the preset's ground; bolting a ribbon behind a
  style that was drawn without one produces a headline straddling two designs.
- **Image-backed plates.** Async loading inside the export path for a look the procedural layers already give.
- **Element bounds / bleed.** Plates overflow their frame exactly like rims and keylines already do;
  touching geometry would move every existing document.
- ~~Gallery tile previews.~~ **Built** (`WordArtPlate`, shared by the editor and `WordArtPresetGrid`). The
  stylesheet's `--wordart-backdrop` variable went with it: it was emitted for a tile preview that never
  existed, and no rule ever read it.

## 5. Follow-ups

1. A **What's New** entry for the release after this one (release copy is authored per release, so it was
   not edited here).
2. `wordArtCarriesContrast(style)` still answers from the *style*; with a hidden plate a rim-carrying style
   keeps its contrast, but a plate-only style should stop claiming separation. Cheap to fold in when the
   design pass is next touched.
3. The `dark` tile flag is a hand-set list of 19 styles. Most are light-on-transparent paint that needs a dark
   swatch ground; a few metals may not. Worth deriving it from the paint's luminance instead of maintaining a
   list — a swatch decision, not a document one.
