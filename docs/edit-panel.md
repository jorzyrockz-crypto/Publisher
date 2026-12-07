# Edit — the drawer that follows the selection

Every other tab on the rail is about a **source**: Text, My media, Stock, Visuals, Tools, Collage, Brand,
Pages. "Edit" was the leftover — and you could tell, because it held page size, a view switch, and two buttons
that were really links across the screen to the Inspector. Nothing in it was about *editing*.

It has a subject now: **the thing you have selected**, and it changes to match.

| Selection | Drawer | What it holds |
| --- | --- | --- |
| nothing | **Page** | page size, orientation, margins, page fill; the master page (pick, edit, hide); rulers, grid, snap, select/pan; the four view modes |
| one element | **Selection** | name, lock, hide; X / Y / W / H and rotation as numbers; opacity; arrange ×4; duplicate, delete; align to the page ×6; and the editing that fits the kind — typography and colour for text, the five WordArt sections for a headline, the crop / mask / style / tone / finish cards for a picture (`PicturePanel.tsx`), a table's themes and rows (`TablePanel.tsx`), a QR's content and colours (`QrPanel.tsx`), and for ordinary text the typography block (`TypographyPanel.tsx`) |
| several | **Arrange** | align ×6, distribute across/down (three or more), group, ungroup, boolean ops when they are all shapes, lock/unlock all, duplicate, delete |

The title in the drawer header says which: *Page*, *Selection* or *Arrange*.

- **Panel:** [`DesignerEditPanel.tsx`](../src/components/workspace/DesignerEditPanel.tsx)
- **Host:** [`DesignerToolRail.tsx`](../src/components/workspace/DesignerToolRail.tsx) — `pane === 'edit'`
- **Gate:** `npm run check:edit-panel` (59 checks)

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

The legacy right-hand panel (about 2,500 lines, down from 5,376) still holds the long tail: the Character and Paragraph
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
6. **Done:** shapes → `ShapePanel`: the eighteen catalogue glyphs in one grid, the six quick styles, solid (or no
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
10. **Done — retired:** stickers → `StickerPanel`, mounted for a single picture the renderers treat as a sticker. Six
    cards. **Sticker**: turn it back into a picture. **Die-cut outline**: None / Thin / Classic / Bold (0, 3, 6, 10
    px), a 0–14 px slider, six quick colours and a Smart Colour button, and a **Double ring** switch that brings a
    second ring's width (1–10 px) and colour. **Finish**: matte, glossy, puffy or neon, and neon's glow colour. **Peel
    angle**: −12° to 12°, and flip left-right / top-bottom. **Artwork colours** (SVG artwork only): a dot for each
    colour in the drawing, the Brand, Mono and Soft recolours, and Reset. **Background**: auto-remove, and Restore.
    Colour goes through Smart Colour on three sticker roles — `outline`, `ring` and `glow`, writing
    `stickerOutlineColor`, `stickerOutlineColor2` and `stickerGlowColor` — and a tab is offered only for what the
    sticker is wearing, so a plain sticker shows one and a ringed, neon one shows three. What a sticker *is*, and what
    an unset field is painted as, now lives in one file, `stickerStyle.ts`, which the screen renderer, the exporter
    and the panel all read. The test used to be spelled out in eight places and two of them — the drawer and the
    canvas bar — had drifted: they asked `isSticker` alone, while the renderers also count `effectPreset ===
    'sticker'`, the flag the Picture panel's **Sticker** look sets. A picture given that look was painted as a die-cut
    sticker and handed the *Picture* panel, whose frame and outline controls do nothing in sticker mode, and no
    sticker controls at all (reproduced on the code before this step; fixed here). On the canvas bar, **Adjustments**
    on a sticker (it opened the Inspector) is now **Sticker**, which opens the drawer on this panel; **Effects** is
    gone for a single sticker; and a failed **Remove BG** lands on the Background card rather than the Inspector.
    `check:sticker-panel` holds the panel's arithmetic and wiring, `check:colour-panel` holds the three roles, and
    `check:inspector-map` held every field the card wrote to a control in the drawer until the card went. The
    Inspector's **Sticker Studio** card is deleted, not hidden: about 400 lines, with the state only it used (four
    background-removal options that no control anywhere ever set, and an in-flight flag) and three imports, which
    takes the panel from 2,919 lines to 2,518. The map now asks every `ImageElement` field with "sticker" in its name,
    and the handful the card wrote besides, for a control in the panel, and holds the card's heading gone;
    `check:sticker-panel` holds the sticker-mode test to one spelling across the whole source tree. A selected sticker
    gets only the geometry block in the Inspector, and the Picture card's guard asks `isStickerImage` like everything
    else. Where the panel deliberately differs from the card — each a place the card was wrong, not a feature: a
    colour on a sticker with no rim brings the default 5 px with it (the card's swatches wrote the colour and nothing
    changed on the page); a cut-out that fails says so (the card awaited it in a `try`/`finally` with no `catch`, so a
    picture it could not clean was an unhandled rejection and a button that quietly did nothing); and Restore is a
    button that is always there but disabled until there is an original to put back.
11. **Last:** the print and colour checks → a `Print` section, or the Backstage where export already lives.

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
  no text effects in them — as before; the old Effects tab was for one box too. A single picture or sticker has no
  Effects button at all: a picture's tools are behind its **Picture** button, a sticker's behind **Sticker**.
- **A glow is cut off by its text box on an ordinary page.** Neon, Fire and Echo paint outside the words, and
  `updateElement` commits straight to the project without re-fitting the box (`projectTextGeometry` runs only on
  the `commitCurrentElements` and `commitElementsAndGroups` paths), so choosing the effect does not make room for
  it. Measured at 2× on a fresh heading, as how far the nearest ink is from the box edge (0 means the glow runs
  into the edge and is cut flat): Neon 0 px on the left and top, Fire 0 on the left, Neon, Fire and Echo all touch
  the bottom edge, and a Shadow just fits with 2 px to spare. The Inspector's tab did exactly the same, so the
  move loses nothing, and the Effects card makes no promise about room. `docs/text-box-growth.md` calls `projectTextGeometry` the
  single funnel; for this path it is not. The fix is small and has not been made: run it over the page's
  elements in the non-transient branches of `updateElement` and `updateElementsBatch`.
- **A glossy sticker prints as a matte one.** The sheen is an overlay in `ElementRenderer`; `canvasRenderer.ts` has
  no path for it, so a PNG or a PDF carries none. The Inspector's card had the same gap, and the Finish card does
  not say so.
- **Every drawer slider is an undo step per tick.** A `DrawerSlider` calls `updateElement` on each change, which
  commits one history entry per call, and the history keeps about thirty, so one drag across a slider can push
  everything before it off the undo stack. The Inspector's sliders did the same; the WordArt rail's `SliderRow` batches a drag into one step,
  and the drawer's slider does not.
- **The popover's hex field still reads its text through `normalizeHex`.** `ColorInput.commitHexDraft` emits whatever
  `normalizeHex` returns, and `normalizeHex` takes any 3, 4, 6 or 8 characters after a `#` without checking that they
  are hex digits (`zzz` gives `#zzzzzz`, `#nonsense` gives `#nonsen`). Read from the source and by running the
  function; not reproduced through the UI, and not changed here. The same field is in the eight Inspector popovers
  that remain, the Brand panel and three modals; the Smart Colour panel's field no longer uses that rule (see
  *Fixed along the way*).
- **A side crop slides a quarter-turned picture.** The Picture panel's **Rotate** writes `imageRotation`, and the crop
  solver (`croppedImage`) never reads it; neither does a crop gate (`check:image-crop`, `check:crop-live` and
  `check:crop-dom` set no `imageRotation`). Measured with the same real drags and pixel readings as the flip fix
  below, on a square picture in a square frame, dragging each edge in by a fifth of the frame: at 180° every edge
  moved the picture by a fifth of the frame (the same as turned both ways), and at 90° and 270° every edge moved it
  by about a tenth on *both* axes and, on two of the four edges, it also grew (576 → 600 px of pink). A picture
  turned 0° is steady. Not fixed here: 180° is the mirror's arithmetic, but a quarter turn swaps the picture's
  axes, and why it grows has not been worked out, so what a crop of a quarter-turned picture should hold still is
  a design question and not a one-line change.
- The Design ideas seal layout (`designRecommendations.ts`, two places) still asks `isSticker` alone, so a picture
  that has the Sticker look is not counted as a seal there. Whether it should be is a product call that was not made
  here.
- The WordArt dropdown became one row that opens the style pickers that already exist, and they are not the
  dropdown. Neither has its note that a style which paints its own colours ignores the text colour. The Text tab's
  gallery (the route for plain text) has no search box; the WordArt Presets section (the route for a headline) has
  one. Since master's one-picker change both draw the same tiles (`WordArtPresetGrid`) and apply a style with the
  same write (`wordArtPresetPatch`, which clears `wordArtConfig`), as does the ideas modal, so a style picked from
  any of the three makes the same document. The dropdown kept the old style's overrides; that difference went
  with the dropdown.
- No browser here: the mode split, the wiring and the arithmetic are checked; how the panel *looks* with a
  long layer name in it is not.
- The picture panel is 296 px wide, so its seven tone sliders are stacked, and five cards is a long scroll in a
  drawer. That is the honest cost of putting them on the left; if it feels long in use, the tone sliders are the
  block to fold behind one disclosure.

## Fixed along the way

Defects found while moving controls, measured before they were touched and fixed in a commit of their own, so each
can be reverted alone.

- **Flip H and Flip V did nothing to an image — on the canvas or in the export.** `ElementRenderer` mirrored the
  whole element and then mirrored the `<img>` inside it, and the exporter did the same (`ctx.scale` for the
  element, then again in `drawImageElement`), so the two cancelled. Measured through `renderPageModelToCanvas`, an
  image drawn with `flipH`, `flipV` or both was pixel-identical to the same image unflipped, and on the page the
  `<img>` carried `scaleX(-1)` inside a wrapper that also carried `scale(-1, 1)`. Every control that writes a flip
  to a picture was affected: the bar, the Inspector, the sticker panel's Peel card, the school-clipart panel's
  "flip for the other corners" and a collage slot's Flip. Dragging a flipped picture to reposition it also went
  the wrong way — `panFromDrag` already assumed the picture alone was mirrored — and was measured doing so: with
  Flip H on, a 20 px drag to the right slid the picture 20 px to the left.
  - **One mirror per element.** An image turns itself, about the middle of its frame, and its frame, its drop
    shadow and a polaroid's caption strip stay where they are; every other element is mirrored whole, as before.
    `flipsWholeElement` in `imageFrame.ts` is the one question both renderers ask. A picture that is also turned a
    quarter (the Picture panel's **Rotate**) is mirrored first and then turned, on the screen and in the export
    alike — checked in pixels, because while the two mirrors cancelled, any difference in how the renderers
    composed them could not show.
  - **The light does not turn with the picture.** CSS applies a filter, and a gradient, in an element's own
    coordinates *before* its transform: a soft-shadow `drop-shadow(0 5px)` on a `scaleY(-1)` image falls *above*
    it (measured in Chromium, as it does on `rotate(180deg)`), while a canvas shadow offset ignores the transform, so
    the export's falls below. The screen negates the offset for Flip V (`stickerShadowDrop`), so a flipped sticker is
    lit from the same side in both. The Glossy sheen is a sibling layer that is masked by the sticker's own picture;
    it was cut from the *unturned* picture and so hung over the corner a flipped picture had left. It is now turned
    with the picture and painted at the mirrored angle (`mirroredGradientAngle`), so the light still comes from the
    top-left and a flipped glossy sticker's highlight does not travel with it. The export still draws no sheen at
    all (see *A glossy sticker prints as a matte one*, above).
  - **What it changes in saved documents.** An image with `flipH` or `flipV` set now shows its content mirrored
    (with both set, turned half way round) — it was drawn unchanged before — and its frame art and outer shadow stop
    being mirrored. One shipped template flips on purpose — the Awards cover's corner ribbon, a top-left piece
    placed at the top-right with `flipH` — and was drawn hanging from the left of its box; it now runs down the
    right-hand edge, as intended (checked in the rendered slide). The school-clipart corners and a collage's flipped
    slots now do what their panels say.
  - **Held by** `check:flip`: which layer turns what (both renderers, the transform blocks pinned whole, including
    the order of the turn and the mirror), the light's arithmetic, `panFromDrag` for every flip state, and that the
    Awards corner is the only flip a template ships.

- **The flip buttons drew each other's pictures.** lucide 1.x kept `FlipHorizontal2` and `FlipVertical2` as aliases
  for the *opposite* glyphs (carets towards a horizontal axis, and towards a vertical one), so Flip H — a left-right
  mirror, which is drawn across a vertical axis — wore a top-bottom mirror's picture, and Flip V the reverse. Read
  from the rendered path data and from pixels: the canvas bar, the Inspector's Rotation & Flip row and the collage
  builder's Flip were wrong; the sticker panel's pair already named its glyphs for what they draw and was right.
  - **Asked for by what they draw.** Every site now uses `CaretsToAxisDashedVertical` for a left-right mirror and
    `CaretsToAxisDashedHorizontal` for a top-bottom one. The two School Clipart hints are not buttons, but their
    author asked for them by the same names (the first for a left-right mirror, the second for a top-bottom one), so
    they swap with the rest and now draw those.
  - **Held by** `check:flip`: no file in `src` names a lucide `Flip…` icon; every button that writes `flipH` wears
    the vertical-axis glyph and every one that writes `flipV` the horizontal-axis one (tied to the write, not to the
    label); the files that hold such a button are the known four, so a new one has to be added to the gate on
    purpose; and the icon data itself is read, so a lucide release that moves a picture fails here instead of
    shipping the wrong one.

- **The Smart Colour panel's hex field took a paste and nothing else.** It was a controlled input that applied a value
  only when it was a complete `#rrggbb`, so the first key typed was put back at once: a colour could be pasted in and
  never typed. Measured with a real keyboard — `#ec4899` typed into a sticker's outline pane, a shape's fill pane and a
  text box's stroke pane — the field snapped back to what it had shown and the element kept its colour, in all three.
  `SmartColourPanel` is the one panel every colour pane shares, so it was one defect in one place.
  - **What is typed is the field's own until the edit ends.** Six digits, `#` or not, apply the moment they are whole,
    as a paste always did, so the page shows the colour while it is typed. Anything else waits for Enter or for leaving
    the field: three digits may be the start of six, so shorthand expands only then (`f0a` is `#ff00aa`), and text that
    is not a colour is dropped and the colour in use comes back. A colour that arrives from elsewhere — a swatch, the
    other tab, Undo — ends the edit, so the field never shows text for a colour the element no longer has. Typing the
    colour that is already there adds no Undo step, and one Undo takes back a whole typed colour. Clicking in selects
    the colour; the keyboard's spelling, correction and capitals are off.
  - **Escape cancels the typed colour and stops there.** `PageCanvas` listens on `window` and leaves framing mode on
    any Escape, wherever it comes from (its other keyboard shortcuts skip an input; this one does not), so without this
    a person who changed their mind about a colour while framing a picture would lose the framing too. With nothing
    typed, Escape is not the field's and goes on as it did. Measured on a framed sticker with its frame lifted: the
    first Escape put the colour back and framing stayed; the second left framing.
  - **Only hex digits count, and `normalizeHex` is not the rule, on purpose.** Its length-only test is harmless for
    reading a colour a document already holds and wrong for deciding what a person typed: a first version of this fix
    used it, and the browser suite caught the field applying `zzz` as `#zzzzzz` and `nonsense` as `#nonsen`. An alpha
    pair (`#rrggbbaa`) is not a colour this field sets, as before: nothing is applied for it.
  - **Held by** `check:colour-panel`: the rule as three tables (when a hex is whole, what a finished edit means, when
    two texts are one colour), and the field's wiring — one `HexField`, handed the panel's own `pick` so a typed colour
    is a recent colour like any other; blur and Enter end an edit and apply only what is unapplied; a colour that
    arrives ends one; Escape.

- **A side-handle crop dragged a turned picture along with the edge.** Found by merging master's crop-from-the-sides
  with the flip fix above: neither existed on the other's side, and together they disagreed. `croppedImage` freezes
  the picture's painted rectangle and moves the frame over it, but it solved for the *unturned* rectangle, and a
  turned picture is mirrored about the middle of its frame — the middle a crop moves. Measured in Chromium on the
  merged tree with real mouse drags on a pink square on white (the pink pixels' centre, read from two identical
  screenshots in a row): dragging an edge in by a fifth of the frame moved the picture 33 or 34 px with it, for
  every edge on a turned axis — left and right for Flip H, top and bottom for Flip V, all four for both — and not at
  all for an unturned picture. That is 8 of the 16 crops.
  - **The solver measures the picture where it is seen.** The rectangle is mirrored about the frame's middle on each
    turned axis before the window is clamped to it and before the stay-still rule is applied, and the seen position
    is turned back into the stored slide (`panX` and `panY`, which mean what they always meant). An unturned picture
    takes the same path with the same numbers; no field is written that was not written before.
  - **What it changes in saved documents.** Nothing that is stored. It changes what a crop gesture on a turned
    picture writes from now on.
  - **Held by** `check:flip` (*Cropping a turned picture*): for three pictures — filled, zoomed and slid, and a
    drawing kept whole — in every flip state, in and out, on all four sides, the picture as seen is where it was,
    the window stays on it, and an edge pulled far out stops at the picture's seen edge; 22 of its checks fail
    against master's solver. And by a browser suite of 69 checks, 61 of which pass and 8 of which fail against
    master's solver (the 8 above), and all 69 with the fix.
