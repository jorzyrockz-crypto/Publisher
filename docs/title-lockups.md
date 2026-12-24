# Title Lockups — the Buwan ng Wika set

A teacher making an August tarpapel needs more than a WordArt *style*: they need the whole title —
a wide-tracked kicker, the big word, an okir divider, the quotation, the school name — placed,
aligned, sized to the page, and grouped so it behaves like one object.

The Text drawer's preset area now has two halves, in one segmented control under **Add body text**:

| Tab | What it offers |
|---|---|
| `WordArt` | the existing style grid (`Text & WordArt Styles`, `AI Ideas →`, filter pills, 2-column tiles) |
| `Title Lockups` | six ready-to-paste titles, one full-width card each |

There is **no new drawer, no new tab of the rail and no new element type**. A lockup is a way of
inserting ordinary layers.

## Files

| File | Job |
|---|---|
| `src/constants/titleLockups.ts` | the six lockups, as data: relative rects inside a 1000 × 460 reference box, the words, the WordArt style each one is built around, the artwork file and its natural size, and a vector fallback per image |
| `src/utils/titleLockupBuild.ts` | the pure builder: reference box → page pixels, one-line type fit, effect fit, grouping, centring |
| `src/components/common/TitleLockupsPane.tsx` | the card stack, its chips and the insert |
| `src/components/common/TitleLockupPreview.tsx` | a card's picture — the real elements, scaled, drawn by `ElementRenderer` |
| `src/components/workspace/DesignerToolRail.tsx` | **the `Text editing` panel**: the segmented toggle (lazy-loads the pane) |
| `src/context/PublisherContext.tsx` | `insertElementGroup` — the one-commit write |
| `src/constants/wordArt.ts` → `src/utils/wordArt.ts` | the six heritage styles: catalogue entries, `heritage` category, paint specs |
| `src/index.css` | generated from those specs by `npm run wordart:css` |

## Grouping

Grouping is the studio's own mechanism, unchanged: `PublisherElement.groupId` plus the folder
metadata in `Project.elementGroups`. `insertElementGroup(elements, group)` calls
`commitElementsAndGroups`, which

- writes the new layers and the folder in **one** `commitProject` — so one Undo takes the lockup and
  its folder away together, and one Redo puts both back;
- runs `projectTextGeometry`, like every other committed writer, so a WordArt title makes room for its
  own rim at the moment it lands;
- leaves the new group selected, so it drags and resizes as one unit immediately.

Ungroup is the existing Ungroup command: the layers stay, the folder goes. Double-clicking a child
still opens it for text editing.

## The six styles

`wika-maroon-gold`, `wika-bamboo-ochre`, `wika-tricolor-fiesta`, `wika-inabel-teal`,
`wika-kalayaan-gold`, `wika-capiz-pearl` — filtered by a `Heritage` chip of their own. The two pale
faces (kalayaan gold, capiz pearl) are flagged `dark` in the catalogue, so their tiles are dark and
the swatch shows the style instead of a white rectangle.

Fredoka's own Bold is 700 and Lora ships 400/700 here, so those styles say `weight: '700'`; asking
for 800 would make the browser synthesise a smear rather than use the drawn face. Playfair Display
has a real 800.

## Spacing: ink, not boxes

Three placement promises are declared in the catalogue instead of being nudged by hand, because a
lockup's spacing bugs are all the same bug — a box that is not where its ink is:

| Declaration | On | What it does |
| --- | --- | --- |
| `gapAbove` | any seed | Air above this layer, in reference units, measured from the **previous seed's ink**. |
| `onBand` | text | Sets the caption inside a picture's flat face (`band`) and caps its size to that face. |
| `centreOn` | image | Centres a picture's ink on another seed's — the sunburst goes behind the word. |
| `maxLines` | text, WordArt | Lines the slot is designed for. One-line slots are fitted until the app's own layout agrees. |
| `curve` | text | Curve strength on the Curve tool's own scale (`textCurve`): positive arches up, ±100 rings. |

`LOCKUP_ART_INSET` (constants) records where each picture's ink actually starts, as fractions of its
frame, measured from the shipped WebPs. It matters more than it sounds: the woven divider is 37 %
transparent padding above its thread, so a gap measured between *frames* there is no gap at all.

Two rules follow, and both are what stopped the layers colliding:

- **A text box is the size of its type.** The seed's `rect.h` is advisory for text; the box is built
  from the lines it holds (plus the WordArt rim). A box kept taller than its words is invisible
  spacer, and every gap measured between boxes then lies to the eye by half the slack.
- **A caption is fitted to its face.** Font size is the smaller of the design's size and what the
  band's height allows, then re-fitted to one line, so nothing is clipped by a fold at any page size.

### Captions that trace their ribbon

The three ribbon captions are **ordinary `text` blocks wearing the Curve tool's own field**
(`textCurve`), not WordArt. Nothing new was needed to draw them: `resolveTextCurve` honours
`textCurve` on any text element, `layoutText` builds the arc from glyph positions, `ElementRenderer`
places one span per glyph, and the PNG/PDF painter (`canvasRenderer`) reads the same
`layout.curve`. The Text effects panel has offered the Curve slider to ordinary text all along, so
the inserted caption's slider is already pointing at the arc it arrived with.

What *did* need care is height. A curved block is `drop + cap height` tall, so a caption fitted only
to the flat line is clipped by its own curve. `onBand` therefore fits the caption to the band
**including the arc**: the type comes down until `layoutText().contentHeight` fits, and the box is
sized to that painted block rather than to one line.

Amounts were measured from the artwork, not guessed — the sagitta of each ribbon's face across the
caption's own width:

| Lockup | Artwork's own sagitta | `curve` | Drop at A4 |
| --- | --- | --- | --- |
| Fiesta (crimson) | ~14–18 px | 10 | 13 px, ends tilted 17° |
| Ceremonial (gold arch) | ~14 px (top edge), 26 px (belly centre line) | 10 | 12 px, 17° |
| Tricolor (blue scroll) | ~2 px — flat to within a hair | 4 | 3 px, 7° |

The ceremonial's brief asked for 14–20; at 15 the drop is 18 px and the end glyphs reach the curled
side folds, which is the one thing that caption must not do. 10 puts the arc on the arch's own top
edge. Rotation is governed by the amount alone (±sweep/2), so a gentler number is also what keeps a
15 px caption readable.

Multi-line slots (`maxLines: 2`) are deliberately *not* squeezed onto one line: the break is the
design, and a width ratio that pulls "Buwan ng Wikang Pambansa" onto a single line is a silent
redesign rather than a fit.

## Assets

The artwork is the shipped `buwan-ng-wika-v2` pack (`public/asset-packs/buwan-ng-wika-v2/full/`).
All six files the lockups reference are present, so **no fallback is used today**; every image seed
still declares one (a vector divider or banner in the same rect and group), and the builder draws it
when the file is not in `availableAssets`. `scripts/check-title-lockups.mjs` stats every file, and
compares the natural sizes in the catalogue with the pack's own manifest.

## Rules the gate holds

`npm run check:title-lockups` (154 checks) proves, among others:

- the six styles exist, are in the `Heritage` chip, carry the face and stops they were designed with,
  and the pale two are on dark tiles;
- each lockup inserts inside the page, centred on its **ink**, as **one** `groupId` with a named, coloured
  folder, with every picture at its own aspect ratio and every title measured to the number of lines its slot declares;
- **the spacing contract holds in ink**: every line renders inside its box (checked with the app's
  own `layoutText`, against `maxLines`), every declared `gapAbove` lands within 1.5 px of the number
  asked for *and* inside the 8–40 px band that is visible air at A4, every caption sits inside its
  ribbon's flat face — inside the measured ink, not the frame — and none hangs below the hem;
- every picture a lockup places has its ink measured in `LOCKUP_ART_INSET`, and an unmeasured file is
  treated as filling its frame;
- the curved captions really curve, lay out as arcs rather than lines, have room for their own arc,
  keep every glyph inside their frame (the DOM's 1 em line box), and are bent by an amount a caption
  can carry — 2–22 px of drop and no more than 22° of glyph tilt;
- a missing pack file falls back to a shape inside the same group;
- through the real provider, for **all six** lockups: the layers and the folder arrive together, the
  group is selected, and one Undo removes both; and for a full round trip, Redo restores both and
  Ungroup leaves editable layers with no orphan folder.

`npm run check:wordart-presets`, `check:wordart`, `check:wordart-parity`, `check:wordart-config` and
`check:wordart-curve` cover the styles themselves (73 registered, 21 curated).
