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

## Assets

The artwork is the shipped `buwan-ng-wika-v2` pack (`public/asset-packs/buwan-ng-wika-v2/full/`).
All six files the lockups reference are present, so **no fallback is used today**; every image seed
still declares one (a vector divider or banner in the same rect and group), and the builder draws it
when the file is not in `availableAssets`. `scripts/check-title-lockups.mjs` stats every file, and
compares the natural sizes in the catalogue with the pack's own manifest.

## Rules the gate holds

`npm run check:title-lockups` (115 checks) proves, among others:

- the six styles exist, are in the `Heritage` chip, carry the face and stops they were designed with,
  and the pale two are on dark tiles;
- each lockup inserts inside the page, centred on it, as **one** `groupId` with a named, coloured
  folder, with every picture at its own aspect ratio and every title measured onto one line;
- a missing pack file falls back to a shape inside the same group;
- through the real provider, for **all six** lockups: the layers and the folder arrive together, the
  group is selected, and one Undo removes both; and for a full round trip, Redo restores both and
  Ungroup leaves editable layers with no orphan folder.

`npm run check:wordart-presets`, `check:wordart`, `check:wordart-parity`, `check:wordart-config` and
`check:wordart-curve` cover the styles themselves (73 registered, 21 curated).
