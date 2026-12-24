# WordArt customisation

A WordArt preset used to be all-or-nothing: 56 looks, each a welded bundle of a gradient, a rim, a keyline, a
3D block, a light and an arc. If you wanted the clay of *Award Trophy Gold* in teal, you had to give up the clay.
Now a preset is a **seed** and the box carries the differences.

- **Types:** `WordArtCustomConfig` in [`src/types/publisher.ts`](../src/types/publisher.ts).
- **Resolver:** `resolveWordArtConfig` / `resolveWordArtPaint` / `resolveWordArtCurve` in
  [`src/utils/wordArt.ts`](../src/utils/wordArt.ts).
- **The bar:** [`WordArtActionBar.tsx`](../src/components/canvas/WordArtActionBar.tsx).
- **The panel:** [`WordArtRailPanel.tsx`](../src/components/canvas/WordArtRailPanel.tsx).
- **The gates:** `npm run check:wordart-config` (826 checks) and `npm run check:wordart-backdrop`
  (314 checks, the plate behind the letters).

## The data, and why it is deltas

`TextElement.wordArtConfig` holds **only what was changed**. That is the whole design, and it is what keeps a
7-stop chrome gradient a 7-stop chrome gradient when somebody moves its angle: an override carries a decision,
not a snapshot of the preset.

| Field | Meaning |
| --- | --- |
| `fillMode` | solid face, or the preset's gradient |
| `fillColor1` / `fillColor2` | first and last gradient stop — Colour 1 is the whole face when solid |
| `fillAngle` | gradient angle, CSS degrees (180 = top→bottom) |
| `strokeColor` / `strokeWidth` | the rim **on** the letters; the width is the width you see |
| `outerStrokeColor` / `outerStrokeWidth` | the keyline outside the rim (a sticker's dark edge) |
| `extrusionDepth` / `extrusionAngle` / `extrusionColor` | the 3D block: depth in px, direction in degrees (0° right, 90° down), and the colour of its far end |
| `shadowColor` / `shadowBlur` / `shadowOffsetX` / `shadowOffsetY` | the cast shadow / glow, with independent horizontal and vertical offsets |
| `curveType` / `curveAmount` | `none`, `arch-up`, `arch-down`, `wave`; amount on the Curve control's 0–100 scale |
| `backdropHidden` | hide the plate the preset paints behind its letters |
| `backdropColor` | the plate's colour; unset keeps the preset's own |
| `backdropSpread` | multiplier on the plate's authored padding, 0.5–2 |
| `backdropScope` | `line` (one plate per line, how the presets are drawn) or `block` (one banner around the headline) |

A box with no `wordArtConfig` paints from the preset object itself — not a copy — so every existing document
looks exactly as it did. `Reset` and *Reset to preset* delete the object, which is the whole undo.

## Seeding: what the controls show

`resolveWordArtConfig(el)` returns `Required<WordArtCustomConfig>`: the preset's numbers first, the overrides on
top. Two consequences worth knowing:

1. **A control that has been moved must be able to be moved *back*.** Every seeded value is checked to be a
   no-op: writing the seed for `fillAngle`, `strokeWidth`, `outerStrokeWidth`, `extrusionDepth`, `shadowBlur`,
   `shadowOffsetY` or `curveAmount` changes nothing visible for any of the 56 styles. If that ever stops being
   true, moving an unrelated slider would shift the headline — so `check:wordart-config` asserts it per style,
   per key.
2. **The shadow control edits the preset's shadow where there is one shadow, and adds one where the preset's
   light is a stack.** Neon has three glows and Retro has two flat blocks; overwriting one of them would be a
   change nobody asked for, so the configured shadow is painted *beside* the stack. Styles with no shadow seed a
   neutral one (blur 0, offset 0), which paints nothing.

The rim width is seeded as the **visible** width (`wordArtRimWidth`, which doubles `heavyStroke` presets), and an
override writes it with `heavyStroke: false` — so `12` means 12 px of white die-cut, not 24. The depth is seeded
to a tenth of a pixel for the same reason: a rounded seed made the first touch of the slider change a 9.2 px block
to 9 px.

## Painting: one resolved paint, three painters

```
PAINT[style]  ──resolveWordArtPaint(el)──▶  WordArtPaint  ──┬─▶ wordArtCss  → DOM (ElementRenderer)
                  (preset + deltas)                         ├─▶ wordArtSpec → canvas (canvasRenderer → PNG/PDF)
                                                            └─▶ textEffectBleed → the box grows to hold it

wordArtBackdropLayers(backdrop, box, fontSize) ──▶ WordArtPlate ──┬─▶ the editor (`WordArtBackdrops`)
                                                                 └─▶ the gallery tile (`WordArtPresetGrid`)
```

`wordArtCss(style, paint)` and `wordArtSpec(style, paint)` take an optional resolved paint; called without one
they behave exactly as before. That is the only API change the painters needed, and it means the editor, the PNG
export and the PDF export cannot disagree — they are reading the same object.

Because a WordArt rim is authored in `em` (a fraction of the letter), the CSS side expresses the configured pixel
width at the artwork reference size: 6 px → `0.083em`. The canvas uses the same 6 px against the same reference.
A fat rim over a gradient is still painted as a silhouette layer under the glyphs, which is why the override shows
up in `wordArtCss().rimStroke` rather than `webkitTextStroke` for those styles.

The box follows: `wordArtConfig` is in `TEXT_EFFECT_KEYS`, so a thicker rim or a deeper block grows the frame and
insets the text instead of being clipped by it, and it is in `TEXT_GROWTH_KEYS` because a curve changes the height
the words need.

## Curve, including the one shape the arc could not do

`textCurve` is still the geometry: a signed percentage of a full turn. `curveType` is the word for it, and it is
resolved by `resolveCurvePlan` in `textLayout`, in this order:

1. `wordArtConfig.curveType` — `arch-up` is `+amount`, `arch-down` is `-amount`, `none` is flat;
2. otherwise the old behaviour: `textCurve`, else the preset's arc while the type fits on one line.

`wave` is not a bend. It is a sine placement — every glyph on `y = A·sin(2πu)` along the row, rotated to the
tangent, amplitude `1.6em × amount/100` — built by `buildWaveLayout` and consumed by both painters through the
same `layout.curve.chars` the arc uses. So a wave survives the PNG and the PDF, and a wrapped headline ripples per
line rather than stacking its rows on one crest.

The legacy inspector's arc slider still works: touching it clears `curveType`/`curveAmount`, because a named shape
would outrank it and a control that does nothing is a control that lies.

## The plate behind the letters

Nine of the gallery styles are drawn with a plate: a brush swipe, a pastel pill, a wood plank, a ribbon
banner. It is **artwork, not an option** — `wordArtHasBackdrop(style)` decides whether the Backdrop
controls exist at all, and `resolveWordArtBackdrop(el)` returns nothing for the other forty styles however
the box is configured. The four keys above therefore recolour, resize or remove that plate; they cannot
add one.

Two things are worth knowing:

- **Padding is authored at the 72 px reference**, like every other width in a paint spec, and resolved as
  `padding × spread × fontSize / 72`. At 72 px the plate is exactly the one the preset was drawn with; a
  140 px title gets a plate that tracks its type instead of a 24 px gutter meant for a caption.
- **The gallery tile mounts the same plate.** `WordArtPresetGrid` renders `WordArtPlatePreview` behind
  its sample word for every style that has a backdrop, so "Sunshine Brush Swipe" previews with its yellow
  swipe instead of as plain blue script.
- **The tile authors the plate for the word it measured.** A fixed reference box stretched onto a short
  sample word squashed the silhouette by up to a fifth, so the tile showed a different stroke from the one
  the page paints — the complaint behind "preview vs output". The preview measures its own word
  (`offsetWidth`, re-measured by a `ResizeObserver` when a web font lands), authors the geometry for that
  box at the tile's type size, and expresses the position as an inset of the span (`wordArtPlatePlacement`).
  The box is `width × fontSize`, the same rule `lineGlyphBoxes` uses on the page; the span's *line* box is
  about 25 % taller than the type, and padding around it drew a fatter plate than any headline gets.
  Server-rendered markup (no measurement yet) still falls back to `WORDART_TILE_GLYPH_BOX`, so the first
  paint has a plate rather than bare text.
- **A plate's depth is layers, not filters.** A brush swipe is a quadratic through its bristle points with
  tapered ends; a ribbon gets a fabric ramp, a fold wedge under each tail and a lit top edge; a plank gets a
  thickness shadow, an inner top lip and a knot; a pill gets a soft under-shadow and a bright inner rim. All
  of it is `M`/`L`/`Q` plus per-layer fill, gradient, stroke, `dy` and `alpha` — the same contract the canvas
  replay already understands, so the editor, the tile and every export get the depth for free, and the
  shapes stay deterministic (a rerender cannot twitch a swipe).
- **The letters sit where CSS puts them, and the plate is measured from the same anchor.** The run span
  centres its type in the *line* box — `top: line.y`, `height: line.height` — which is CSS's own half-leading.
  Anchoring that box at `line.textTop` instead (the em-box top, which has already applied the half-leading)
  applied it a second time and dropped every run `(lineHeight - fontSize) / 2` px too low: on an all-caps
  headline that read as bottom alignment inside the plate, a band of empty wood above the letters and almost
  none under the baseline. The SVG keyline measures from `textTop` with `runBaseline(font, size)` — no line
  height to re-add — and the face ramp spans `lineGlyphBoxes`, the box the canvas ramps over, so fill,
  keyline and export share one baseline.
- **Both painters take their geometry from `wordArtBackdropLayers`.** The DOM builds one `<svg>` per line
  box (or one around the union for `block`), the exporter replays the same `M`/`L`/`Q` commands through
  `drawBrushBackdrop` — including the per-layer gradient, stroke, tilt and alpha. A cubic would paint in
  the editor and vanish from the PNG, which is why the command subset is checked. For `block` scope the
  exporter paints the union plate once and passes `skipBackdrop` to the per-line pass, so a two-line
  title never stacks two banners.

## The bar: nested vs direct

Selecting one WordArt box shows the WordArt bar and nothing else — no generic Bold/Underline row, and no
section panel opening by itself. The bar never opens the rail; **selection** does: a box that *becomes* the
selection hands the drawer the Edit pane, because a WordArt has no default panel to open — unless a nested
panel is already standing in for it, which lives in the Edit pane too. The edge is the selection itself:
choosing another pane while the box stays selected is not overwritten, and a box that turns WordArt under an
unchanged selection (a preset applied from the gallery) leaves the gallery alone. The split is deliberate:

- **nested** (preset pill, Font, Fill & Stroke with its colour dot, 3D & Shadow, Curve) *navigate*: they open the
  Designer Rail on that section, and close it again if it is already open there. They change nothing themselves.
- **direct** (size −/+, align left/centre/right, Reset, Remove WordArt) *act*: one click, one consequence, and the
  rail is never opened.

Reset appears only when there is something to reset. Remove WordArt sets `isWordArt: false` and leaves the words
and the config alone, so turning the treatment back on brings the customisation back with it.

The size control stops at **600 px**, not the text bar's old 200: a certificate title or a tarpaulin headline is
set at 300–400 px, and a bar showing "356" while its own `+` refused to pass 200 could not describe the thing it
was editing. Both bars now use the same ceiling.

The chrome is the toolbar's own, deliberately: 40 px chips on a `#f8fafb` ground with a hairline border, the
accent border when the section is open, 36 px inner buttons for the stepper and the alignment group, hairline
separators, a bare icon button for Reset and the red one for Remove — the same measurements as `TextActionBar`,
so a WordArt headline's bar reads as the same toolbar with different contents. It leads with the preset chip
rather than a "WordArt" label, and it is **one row, always**: it neither wraps onto a second line (which covers the
page) nor scrolls (which is how the remove button ended up half off-screen with the rail open). When space runs
out the two *labels* that can afford it — the preset name and the font family — ellipsize, while the stepper,
the alignment group and the destructive buttons are `flex-shrink-0` and stay whole.

## The panel

Five sections in the rail, one at a time, reading the resolved config and writing one key each:
`Presets` · `Fill & Stroke` · `3D & Shadow` · `Curve` · `Backdrop`, plus *Reset to preset* at the bottom.
`Backdrop` is only reachable from the styles that carry a plate — the bar's chip is not rendered on the
others — and it explains itself on the styles that do not, rather than offering a control that would do
nothing.

Picking a preset replaces `wordArtStyle`, applies the typeface that style was drawn for, and **clears the
overrides** — a new seed, not the old seed's paint on a new style.

Undo is per gesture, not per tick: a slider calls `beginInteraction()` on pointer-down, writes `transient` states
while it moves, and `endInteraction()` on release, which closes exactly one history step. The panel also computes
`fitTextBoxToEffects` into the transient patch, because a transient write skips the document's geometry pass — a
16 px block would otherwise be clipped by its box until the pointer came up.

Alongside these five sections the drawer mounts the same **type stack** plain text gets (`TypographyPanel`):
spacing, case and OpenType, paragraph (alignment, lists, first-line indent, hyphenation, columns, vertical
align), tab stops and drop cap all write fields the shared render path honours, and the cap wears its own
ramp so a drop cap on a gradient style matches the exporter instead of painting flat. The cards whose writes
a preset would override stand down rather than sit there dead: **Style** and **Fill** (every style paints its
own fill or gradient, owned here by Fill & Stroke) and the **Weight** select (a required `paint.weight` on
all of them). Plan and audit: `docs/plans/wordart-typography.md`.

## Honest limits

- The four shadow controls describe **one** shadow. A style built from a stack keeps the stack and gains this one;
  it is not a light editor.
- `extrusionAngle` rotates the extrusion direction without changing its depth. `extrusionColor` is one colour: the block's near end is derived from it (the same colour in shadow). Writing the
  colour therefore re-derives the ramp — writing the depth alone does not.
- `wave` is a sine on one period per row; it is not a free-form path.
- No browser here: the gate checks markup, arithmetic, paint objects and layout, not pixels on screen.
- A plate is never *added* to a style, and its shape is the preset's own — no shape picker. The size slider
  moves the whole plate, not its corner radius.
- A tile previews the plate for its *sample* word, so a shape tied to the word's proportions (a brush swipe's
  bristle spacing, a ribbon's tails) reads longer on a long headline. The stroke, the padding ratio and the
  ends are the document's own — only the word's length differs.
