# Edit — the drawer that follows the selection

Every other tab on the rail is about a **source**: Text, My media, Stock, Visuals, Tools, Collage, Brand,
Pages. "Edit" was the leftover — and you could tell, because it held page size, a view switch, and two buttons
that were really links across the screen to the Inspector. Nothing in it was about *editing*.

It has a subject now: **the thing you have selected**, and it changes to match.

| Selection | Drawer | What it holds |
| --- | --- | --- |
| nothing | **Page** | page size, orientation, margins, page fill; the seamless background pattern (catalogue, ink, tile size, strength, weight, angle); the master page (pick, edit, hide); rulers, grid, snap, select/pan; the four view modes |
| one element | **Selection** | name, lock, hide; X / Y / W / H and rotation as numbers; opacity; arrange ×4; duplicate, delete; align to the page ×6; and the editing that fits the kind — typography and colour for text, the five WordArt sections for a headline, the crop / mask / style / tone / finish cards for a picture (`PicturePanel.tsx`), a table's themes and rows (`TablePanel.tsx`), a QR's content and colours (`QrPanel.tsx`), and for ordinary text the typography block (`TypographyPanel.tsx`) |
| several | **Arrange** | align ×6, distribute across/down (three or more), group, ungroup, boolean ops when they are all shapes, lock/unlock all, duplicate, delete |

The title in the drawer header says which: *Page*, *Selection* or *Arrange*.

- **Panel:** [`DesignerEditPanel.tsx`](../src/components/workspace/DesignerEditPanel.tsx)
- **Host:** [`DesignerToolRail.tsx`](../src/components/workspace/DesignerToolRail.tsx) — `pane === 'edit'`
- **Gates:** `npm run check:edit-panel` (68 checks) and `npm run check:page-patterns` (34, the pattern card's
  behaviour against the real provider — the page carries the pattern, the card writes it)

## Why this shape

1. **It is the only tab that can be contextual.** The others are sources; this one is "where I am working", so
   it can be Page when there is nothing to edit and a property sheet when there is. The contextual bar at the top
   of the canvas already works this way, and so do the WordArt sections.
2. **Editing was already happening here.** `textControlSection` and `collageControlSection` make the rail show a
   nested panel *in the Edit pane* (`pane = sidePanel ? 'edit' : activeDrawer`). Typography, word-art fill and
   collage layouts already open inside this drawer; it was just pretending to be a page-settings card the rest of
   the time.
3. **It ends the reach across the screen.** Aligning one element to the page used to mean opening the right-hand
   Inspector, finding the right card, and aiming at the canvas past it. Now it is one click in the drawer your
   hand is already in.

## Moving and sizing are different verbs

A **move** is two numbers: `{ x }` / `{ y }` patched straight onto the element. A **width** on a text box is not a
number — it is a new measure, so it goes through `resizeTextBox`, the same arithmetic the side handles use: the
words rewarp, the frame follows, `autoFit` becomes `shrink`. Setting **height** stays literal, because there the
user is choosing the frame; the document's growth pass still refuses to clip the words inside it.

The gate holds the distinction, because the obvious shortcut —"just call the resize helper for everything"— would
silently re-measure (and sometimes grow) a box that was only being nudged.

Numbers commit on Enter or blur, not on each keystroke: typing `120` would otherwise park the element at `1`
first, and every keystroke is an undo step. The arrows step and commit at once.

## The Inspector is now "Advanced"

The legacy right-hand panel (about 2,900 lines, down from 5,376) still holds the long tail: the Character and Paragraph
extras (case and OpenType, tab stops, drop cap, gradient fill), per-side margins, print checks, the page-cost readout. It is reachable from the drawer's footer
(**Advanced**), and **Design ideas** sits beside it — both deliberate, neither automatic. Nothing in the Edit
drawer opens the right panel on its own; a panel that follows the selection is a panel you have to close again
before you can see the page.

### The migration, as a plan rather than a promise

Card by card, the Inspector's contents move into the drawer that owns them, and a card is deleted from the
Inspector once its replacement is in and used:

1. **Done:** page geometry and master pages → Edit ▸ Page.
2. **Done:** position/size/rotation and arrange — the drawer is the front door, the Inspector the long tail.
3. **Done:** pictures → `PicturePanel` in Selection mode: crop to a ratio, crop to a shape, rotate inside the
   frame, remove the background, filter presets, the seven tone sliders and the drop shadow. What stays right is
   deliberate — print resolution, BorderArt frames and fit/zoom/pan are sheet-scale, collage-scale and gesture
   work, and duplicating the gesture sliders would let them disagree with the drag.
4. **Done:** tables and QR codes → `TablePanel` (themes, header/banding, rows and columns, border width) and
   `QrPanel` (content, four presets, ink and paper). Both colour through the Smart Colour panel, which is what
   `check:colour-panel` requires of anything in a drawer — the Inspector cards for them are now duplicates to
   retire.
5. **Done:** typography → `TypographyPanel`: weight, size, leading, tracking, word space, baseline, alignment,
   lists, first-line indent, columns and gap, hyphenation, shrink-to-fit. It is in the Edit drawer for a
   selected text box and as a **Letters** section in the Text pane. Three deliberate splits: bold / italic /
   underline and the size stepper stay on the contextual bar (visible at the same time, so a second control
   would be two things to reconcile); a WordArt headline keeps the five WordArt sections; and any change that
   moves the measure — columns, gap, indent, size — goes through `resizeTextBox`, so the frame is re-measured
   with the handles' own arithmetic rather than grown by a guess. Text effects followed it (step 8).
6. **Done:** shapes → `ShapePanel`: the eighteen catalogue glyphs in one grid, the twelve Quick styles preset
   gallery (`utils/shapePresets.ts`, see below), solid (or no
   fill) / gradient / pattern paint, outline width and dash, drop shadow, outer glow (colour and size), corner
   radius, the wavy edge for rectangles, the centre label, and `Add connected step` for diagrams. Its colour
   buttons need eight colour *roles* — `gradientEnd`, `patternInk`, `patternGround`, `patternGround2`, `label` and
   `glow` joined `fill` and `stroke` as real `ShapeColourRole`s, because the panel writes one named field per role
   and pointing "pattern ink" at `fill` would have written `fillColor` and changed nothing visible. The colour
   panel only tabs the colours a shape is wearing, so a solid shows three tabs rather than eight. The Inspector's
   "Shape Formatting" card was kept as a duplicate for the length of this step — `check:inspector-map` held the
   drawer to writing every field it wrote — and is deleted in step 7.
7. **Done — retired:** the Inspector's table, QR and shape cards are deleted, not disabled. `TablePanel`,
   `QrPanel` and `ShapePanel` cover every control those cards had, and two live copies of "Banded Rows" — or of
   "Drop shadow" — was the exact problem the migration exists to fix. `check:inspector-map` now asserts the
   headings are *gone* rather than merely present in a range, so a copy left behind fails the build. That is 270
   lines off the Inspector for the table and QR cards and another 818 for the shape card, which took the panel
   from 4,271 lines to 3,448. The shape card cost one more change than the others did. The canvas bar's
   **Effects** button opened the Inspector for every kind of element, and for a shape that would now be a panel
   with nothing of the shape's in it — so for a single shape it opens the Edit drawer instead, closing any Smart
   Colour, text or collage pane that was standing in for it, and scrolls to the Effects card
   (`revealDrawerCard`) rather than stopping at the top of a long panel. And with no Inspector copy left to
   compare against, the parity check became a coverage one: every field of `ShapeElement` needs a control in the
   panel or a stated reason it has none, so a control that quietly disappears from the drawer fails the build
   instead of going unnoticed.
8. **Done:** text effects → `TextEffectsPanel`, mounted after Typography for every single text box (a WordArt
   headline included). Four cards. **Effects**: the ten looks, the colour the chosen one is painted in, the
   shadow's blur and colour, a stroke's colour and width. **Curve**: the arc as a slider and six presets (hidden for
   WordArt, whose own Curve section writes `wordArtConfig`, so a second slider would be a rival writing another
   field). **WordArt**: one row that names the style and opens the pickers that already exist — the Text tab's
   *Apply Style Preset*, or the WordArt Presets section — rather than a third copy of the fifty-style dropdown.
   **Frame**: inset, highlight (the box's fill — it is called Highlight because that is what the Smart Colour panel
   calls the same field), border, border width and corner radius. Colour goes through Smart Colour on three new
   text roles, `effect`, `shadow` and `border`, each a field of its own, and a tab is offered only for a box that
   wears it: Effect for lift, echo, splice, neon and fire; Shadow only on Shadow; Border only with a border.
   The Inspector's **Effects tab is deleted** — about 490 lines, and the card keeps its Character and Paragraph
   tabs — and `check:inspector-map` now holds every field that tab wrote to a control in the drawer, and holds the
   tab gone. As with the shape, the canvas bar's **Effects** button hands a single text box to the drawer, on its
   Effects card; a selection of several things, a table and a QR code still open the Inspector. Where the drawer
   deliberately differs from the tab it replaced — each a place the tab was wrong, not a feature: a swatch shows
   what is painted (the tab's effect swatch was one fixed purple over every effect); the Shadow tile is the
   switch, so its blur and colour are never hidden behind a second one; a stroke width writes only a width (the
   tab turned a plain stroke dragged to 0 into a 3 px Outline); a stroke colour on an Outline no longer thins it
   from 3 px to 2; and Inset is the user's share of the padding, so a box fitted to its effect does not show the
   effect's room as if it were yours.
9. **Done:** multi-selection — two panels. `BatchPicturePanel` (two or more pictures): crop to one ratio, one
   filter, one BorderArt, export as a single PNG, match them to one size. `BatchArrangePanel` (any selection):
   group opacity, layer order, clip to a shape. Every press is one `updateElementsBatch` map, so a batch is one
   undo step. Per-kind colour stays per-kind. **And the migration paid its own bill:** moving these in pushed
   the entry chunk past its budget, so `PropertiesPanel` is now lazy — 5.1k lines that render nothing while the
   panel is closed. Entry went from 690 kB raw / 174 gzipped to 505 / 135, and the Inspector arrives when it is
   opened.
10. **Done:** the page's seamless background pattern → `PagePatternCard`, in Page mode directly under Page fill,
   and the Inspector block deleted (170 lines, 2,919 → 2,745). It was the last page control with no home on the
   left. Four things it had to keep true: **Clear writes `undefined`**, not `{ type: 'none' }`, so the page stays
   one a template can re-colour; **the ink is a role of its own** (`page-pattern-ink`), because pointing it at
   `page-fill` would have written `backgroundColor` and painted nothing — the same trap the shape's “Pattern ink”
   fell into; **a drag is one undo step**, one `beginInteraction` for the gesture rather than one entry per
   pointer move; and **the paint is untouched** — the canvas, the preview card, the thumbnails, Design ideas and
   the PNG/PDF exporter all still read `backgroundPattern` directly, so this moved controls and not pixels.
   `check:inspector-map` moved the row from `owns` to `moved`, `check:colour-panel` gained the new kind at both
   ends, and `check:page-patterns` holds the behaviour.
11. **Last:** the print and colour checks → a `Print` section, or the Backstage where export already lives.

### Quick styles — twelve presets, data only

The gallery is `src/utils/shapePresets.ts`, and four rules keep it honest (`npm run check:shape-presets`, 233
checks):

- **Data only.** A preset writes nothing but `ShapeElement` fields that already exist, so the canvas and the
  PNG/PDF export show the same picture by construction rather than by two implementations agreeing.
- **Complete patches.** `updateElement` merges, so every preset names every visual field including the ones it
  switches *off* — otherwise Neon → Elevated Card leaves the glow shining through the card.
- **One light source.** `shadow` and `glow` are exclusive in the exporter (`canvasRenderer.ts` draws one or the
  other), so no preset switches both on; on screen it would look right and in the PDF it would not.
- **Geometry is not appearance.** No preset touches `shapeType`, `cornerRadius`, `adjustValue` or the wave
  settings. Verified live: a `rx="12"` rounded rect keeps `rx="12"` through every style.

Seven presets derive from `COLOR_SCHEMES` (Soft Tint, Hairline Outline, Tactile Accent, Aurora Gradient, Pill
Badge, Neon Glow, Dashed Callout); the four neutrals — Elevated Card, Bento Surface, Frosted Glass, Dark
Specular — are fixed so they look the same in every document, and so is Neobrutalism, whose `#FDE047` *is* the
style. The swatch above each name is drawn from the same patch the press applies (`presetSwatch`), so it cannot
promise a shadow the press does not set.

A preset that sets `strokeWidth: 0` still names a real `strokeColor`. It paints nothing at zero width — raising
the width later shows a colour rather than an empty outline, and the Outline card never sits on a blank swatch.

Two things the brief asked for that this app cannot do, and the substitutes:

- **`backdrop-filter` glass** is impossible in data only: it would blur the page's own ground in the browser and
  vanish in the PNG. Frosted Glass is a milky fill, a crisp light rim and a soft shadow — it reads as glass in
  both.
- **White type on primary → accent** fails contrast on three of the six palettes (white on amber is 2.15 : 1). The
  gate caught it. Aurora Gradient now deepens its far stop until white clears 3 : 1 (or flips to the dark ink),
  and Pill Badge flips its label rather than painting white on a pale accent.

`docs/inspector-map.md` is the live inventory of what is left, with the reasons; `npm run check:inspector-map`
fails if a claim in it stops being true.

`designerAffordances.ts` tracks the surfaces that already moved (`page-setup`, `view-modes`, `design-ideas`), so
the registry and the code cannot drift apart silently.

## Honest limits

- The drawer is 296 px wide: it fits two numeric fields across, not four. A per-side margin editor lands here when
  there is room for it.
- The Inspector still duplicates page margins and view; both write the same state, so they cannot disagree, but
  two homes for one control is exactly what step 2 above is for.
- Drop shadow and outer glow stack on screen, but the exporter (`canvasRenderer.ts`) draws the shadow *or* the
  glow — the shadow wins — so a shape with both switched on loses its glow in a PNG or PDF. They also export
  *smaller* than they look: a canvas shadow's blur and offset are in device pixels and ignore the export's
  scale, so a 20 px shadow reaches 21 px at 1×, 10.5 px at 2× (the PDF) and 6.6 px at the default 3.125× PNG —
  measured through the real exporter, for a shape. WordArt compensates for this; the image and sticker paths
  use the same fixed pixel values as the shape path does. The old Inspector card behaved identically, and the
  drawer exposes the same state without changing the renderer.
- The canvas bar's **Effects** button opens the drawer for a single shape or a single text box, but it still opens
  the Inspector for a table or a QR code, whose Inspector cards went in step 7 — it lands on the common geometry
  block and nothing of theirs. Handing those two to their own drawer panels is the same few lines as the shape's,
  and has not been done. A selection of several text boxes gets the Inspector's multi-selection cards, which have
  no text effects in them — as before; the old Effects tab was for one box too.
- **A glow is cut off by its text box on an ordinary page.** Neon, Fire and Echo paint outside the words, and
  `updateElement` commits straight to the project without re-fitting the box (`projectTextGeometry` runs only on
  the `commitCurrentElements` and `commitElementsAndGroups` paths), so choosing the effect does not make room for
  it. Measured at 2× on a fresh heading, as how far the nearest ink is from the box edge (0 means the glow runs
  into the edge and is cut flat): Neon 0 px on the left and top, Fire 0 on the left, Neon, Fire and Echo all touch
  the bottom edge, and a Shadow just fits with 2 px to spare. The Inspector's tab did exactly the same, so the
  move loses nothing, and the Effects card makes no promise about room. `docs/text-box-growth.md` calls `projectTextGeometry` the
  single funnel; for this path it is not. The fix is small and has not been made: run it over the page's
  elements in the non-transient branches of `updateElement` and `updateElementsBatch`.
- The WordArt dropdown became one row that opens the style pickers that already exist, and they are not the
  dropdown. Neither has its note that a style which paints its own colours ignores the text colour. The Text tab's
  gallery (the route for plain text) has no search box and marks new styles in a tile's caption; the WordArt
  Presets section (the route for a headline) has a search box and only sorts new styles first. And
  `choosePreset` there clears `wordArtConfig` when it applies a style, which the dropdown did not.
- No browser here: the mode split, the wiring and the arithmetic are checked; how the panel *looks* with a
  long layer name in it is not.
- The picture panel is 296 px wide, so its seven tone sliders are stacked, and five cards is a long scroll in a
  drawer. That is the honest cost of putting them on the left; if it feels long in use, the tone sliders are the
  block to fold behind one disclosure.
