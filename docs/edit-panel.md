# Edit — the drawer that follows the selection

Every other tab on the rail is about a **source**: Text, My media, Stock, Visuals, Tools, Collage, Brand,
Pages. "Edit" was the leftover — and you could tell, because it held page size, a view switch, and two buttons
that were really links across the screen to the Inspector. Nothing in it was about *editing*.

It has a subject now: **the thing you have selected**, and it changes to match.

| Selection | Drawer | What it holds |
| --- | --- | --- |
| nothing | **Page** | page size, orientation, margins, page fill; the seamless background pattern (catalogue, ink, tile size, strength, weight, angle); the master page (pick, edit, hide); rulers, grid, snap, select/pan; the four view modes |
| one element | **Selection** | name, lock, hide first; then the editing that fits the kind, because that is why the drawer opened — the type navigation and the typography block (`TypographyPanel.tsx`) for any text box, WordArt included (a headline's preset owns its Style, Fill and Weight, so those three stand down while the rest of the stack shares), the five WordArt sections for a headline, the crop / mask / style / tone / finish cards for a picture (`PicturePanel.tsx`), a table's themes and rows (`TablePanel.tsx`), a QR's content and colours (`QrPanel.tsx`); then Colour; then the placement every element shares — X / Y / W / H and rotation as numbers, opacity, arrange ×4, duplicate, delete, align to the page ×6 |
| several | **Arrange** | align ×6, distribute across/down (three or more), group, ungroup, boolean ops when they are all shapes, lock/unlock all, duplicate, delete |

The title in the drawer header says which: *Page*, *Selection* or *Arrange*.

One selection opens it by itself: **a WordArt headline.** It is the one kind with no default panel — the
WordArt bar owns its sections and opens them on demand — so a selection that becomes a single WordArt box
hands the drawer the Edit pane (`DesignerToolRail`). A nested panel already open at that moment wins, since
it lives in this pane too; and only the selection edge acts, so picking another pane while the box stays
selected, or closing a panel later, leaves the drawer where the user put it.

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
   would be two things to reconcile); a WordArt headline shares this stack too — the drawer mounts it for any
   text selection, while the five WordArt sections keep the paint and the Style, Fill and Weight cards stand
   down for a headline (a preset's fill/gradient and its required weight would override every write those
   make, so showing them would be controls that change nothing — `docs/plans/wordart-typography.md`); and any
   change that moves the measure — columns, gap, indent, size — goes through `resizeTextBox`, so the frame is
   re-measured with the handles' own arithmetic rather than grown by a guess. Text effects followed it (step 8).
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
11. **Done:** the page's seamless background pattern → `PagePatternCard`, in Page mode directly under Page fill,
   and the Inspector block deleted (170 lines, 2,919 → 2,745). It was the last page control with no home on the
   left. Four things it had to keep true: **Clear writes `undefined`**, not `{ type: 'none' }`, so the page stays
   one a template can re-colour; **the ink is a role of its own** (`page-pattern-ink`), because pointing it at
   `page-fill` would have written `backgroundColor` and painted nothing — the same trap the shape's “Pattern ink”
   fell into; **a drag is one undo step**, one `beginInteraction` for the gesture rather than one entry per
   pointer move; and **the paint is untouched** — the canvas, the preview card, the thumbnails, Design ideas and
   the PNG/PDF exporter all still read `backgroundPattern` directly, so this moved controls and not pixels.
   `check:inspector-map` moved the row from `owns` to `moved`, `check:colour-panel` gained the new kind at both
   ends, and `check:page-patterns` holds the behaviour.
12. **Done — retired:** the last of the Inspector's own cards. The **Character/Paragraph long tail** crossed to
   `TypographyPanel` — quick styles bound to the active brand kit with their reset, universal type (make every
   box like this one), case, script position, strikethrough, kerning and ligatures, the gradient fill, vertical
   frame alignment, tab stops and drop cap — all behind the Typography panel's full mode. **Blend mode** and a
   **clip status row** (for a text box, a table, a QR or a sticker, whose own panels cannot undo a clip) went to
   the drawer's Selection mode. The **PNG export** for a selection that is not all pictures and **diagram
   auto-connect** went to `BatchArrangePanel` — the Picture panel already offers export for a run of pictures,
   so the arrange copy stands down (`!allPictures`) rather than doubling the button. Then the Inspector's text
   card, the multi card and the common geometry block are **deleted**: each had been reduced to duplicates
   (`check:inspector-map` had been failing them for a while) or to controls the contextual bar already had.
   The panel that used to be 4,357 lines keeps only the page's print pre-flight and brand-board conversion, and
   the picture's print resolution and Smart Recolour. `check:inspector-map` regenerated against the new truth:
   the three cards are `retired`, the text card's two-tab bar probe flipped to *gone*, and the Typography,
   Arrange and drawer panels each gained coverage pins for what crossed.
13. **Last:** the print and colour checks → a `Print` section, or the Backstage where export already lives.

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
  no text effects in them — as before; the old Effects tab was for one box too. A single picture or sticker has no
  Effects button at all: a picture's tools are behind its **Picture** button, a sticker's behind **Sticker**.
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

- **Making room for an effect moved the type.** `fitTextBoxToEffects` grows a box up and to the left by the reach of
  its paint and puts the same amount into `padding`, on the promise that the letters stay where they were. They did
  not. Measured through `layoutText` and `verticalOffset` — the two functions the canvas and the export both read —
  on a heading at 100, 100 with padding 8: choosing Shadow moved the first line **up** by 15 px, Fire by 45 and Neon
  by 53, which is the inset exactly, in all three vertical alignments, while it stayed put sideways; a wrapped
  paragraph moved every line by the same 53. `padding` moves a straight block in from the left and right but never
  down from the top, so the letters rode up with the box's top edge. A curve re-shaped instead: `buildCurveLayout`
  and `buildWaveLayout` read the whole `padding` for how wide a row may be and how big the circle can get, so — with
  the gate's headless text metrics — an arc and a wave of "Add a heading" each re-wrapped onto a second row (13
  glyphs became 12: the curve layout drops the space where a row breaks) and a near-full ring's circle shrank, its
  furthest letter 104 px from where it had been. Whether a real heading wraps depends on the width of its words in
  the real font, so what a person saw depended on that. This was already true of every write that carries a fit: an
  effect chosen on a master page (measured through the real `updateElement`: the box grows by the inset and the
  letters ride up with it), a WordArt style added from the Text tab's gallery (`addTextBox` runs the fit, so the box
  is born fitted — measured on a real save), and the WordArt panel's and Smart Colour panel's WordArt writes, which
  carry the fit in their own patch (`wordArtConfigPatch`). An element added with a plain effect already on it is
  not fitted at all (`effectInset` 0), so it was never affected.
  - **The room is not part of the type.** `fitTextBoxToEffects` writes `effectRoom` beside `effectInset`: the part
    of the inset the layout treats as room around the type. `verticalOffset` adds it above a straight block (a curve,
    which already starts from `padding`, takes none), and the two curve builders take it as a separate argument and
    shape the arc and the wave from the padding without it. It follows the growth (`room + grow`, never below 0)
    rather than copying the inset, so it also goes down when the paint does.
  - **Saved documents open as they were drawn.** The obvious fix — the layout adds `effectInset` — was built first
    and measured on a real save: *Gold 3D Extrusion* added from the Text tab's gallery on the old build is stored
    fitted (x 73, y 73, 402 × 126, padding 29, `effectInset` 21), and opened on the build with that fix its letters
    sat 21 px lower with the box where it was (a text span's `top` went from 7.6 to 28.6 px). Every WordArt headline
    from the gallery is born fitted (48 of the 56 styles have an inset: 10 to 51 px, median 17, at any type size),
    so every saved one would have moved. That is why the layout reads a separate field: a box saved before
    `effectRoom` existed has an inset and no room, and is laid out exactly as it always was — the straight
    formula for every alignment, and an arc, a ring and a wave to four decimals. Shipped templates set no
    `effectInset`, so they were never in question.
  - **What it changes.** Boxes fitted from now on keep their letters still, and so does an edit to a saved box's
    effect when the paint grows (only the growth is room). The two things a saved box still does as before, because
    the old layout is what drew it: its type sits where the old layout put it, up by its inset, and taking its
    effect away puts the letters down by that much, as it always did. Not migrated: nothing on an element says
    which layout drew it except the room it carries, so no saved document is converted.
  - **Held by** `check:wordart-config` §5b: the letters' positions before and after the geometry pass for every
    alignment, a paragraph, an arc, a near-full ring and a wave; a walk through shadow, neon, fire and back that
    leaves the letters where the plain heading had them; the room above and below the block; the saved box above as
    a literal, its three arcs and the straight formula as numbers taken before the change; and an edit to a saved
    box. Eight mutants of the room's arithmetic and ten of the layout all fail it.

- **A glow was cut off by its text box on an ordinary page.** Neon, Fire, Echo and Lift paint outside the words, and
  `updateElement` and `updateElementsBatch` committed straight to the project without `projectTextGeometry` (it ran
  on a master page, on an added, removed or reordered element, and in `commitElementsAndGroups`), so choosing the
  effect — or a style from the WordArt gallery, or a bigger line height — on an ordinary page made no room for it.
  `docs/text-box-growth.md` called that function the single funnel; it was a funnel with a hole in it. The
  Inspector's tab wrote through the same two functions, so the move from the Inspector lost nothing and fixed
  nothing, and this entry was a limit of the Effects card until now.
  - **Measured** with real clicks in headless Chromium on a fresh heading, as how far the nearest ink is from the
    box edge, in screen pixels at the harness's page zoom of 0.69 (0 means the paint runs into the edge and is cut
    flat), before → after: Neon left 0 → 31.5, top 0 → 36, bottom 0 → 31; Fire left 0 → 28.5, top 1 → 32, bottom
    0 → 30; Echo bottom 0 → 12; Lift bottom 0 → 16.5. Shadow, Outline, Splice and Glitch already fitted. The darkest
    pixel on the box's outer edge (a flat cut) was 93/255 for Echo, 19 for Neon, 16 for Lift and 14 for Fire, and is
    0 for every effect now. A line height the box could not hold (3, on a one-line heading) left the box 44 px tall
    with none of the 6,287 px of the heading's ink visible; it now grows to 86 and keeps all of it. A gallery style
    (*Gold 3D Extrusion*) picked on a fresh heading left its 220.8 × 44.2 box as it was, and now grows it to
    249.8 × 75.2, with the letters at the same screen position on both builds (672.5, 199.8).
  - **One write, one rule.** The non-transient branch of each of the two writers runs `projectTextGeometry` over the
    page's elements, compared with the page as it was. A transient write is a preview in the middle of a gesture and
    still skips it, so a slider drag does not grow the box on every tick; the caller that previews paint or words
    (the WordArt rail) carries its own fit in each write, and the commit after it is compared with the state the
    preview wrote, so it grows nothing a second time. The export reads the same `layoutText` and `verticalOffset` and
    clips to the box: through the page's own exporter, a heading fitted for Neon keeps its letters on the same pixels
    (the core ink box moved 0, 0, 0, 0 px; 0, −53, 0, −53 with the previous layout) and
    the ink on the box's outer edge, where the export clips, goes from 52 px to 0 (top-aligned) and from 14 to 0
    (middle and bottom).
  - **What it changes.** Nothing in a saved document, on open. What changes is which edits grow a box: a committed
    write on an ordinary page that touches an effect or a growth key (`TEXT_EFFECT_KEYS`, `TEXT_GROWTH_KEYS`) now
    moves the box's `x`, `y`, `width`, `height`, `padding`, `effectInset` and `effectRoom`, as it did on a master
    page, and a box that grew to hold its paint is fitted from then on.
  - **Held by** `check:text-wiring` (80 checks, run in `npm run check`): both writers through the real provider —
    an effect, a size, a line height, a batch, an element on a page that is not open, a transient preview, a caller
    that carries its own fit, one Undo, a master page — against `projectTextGeometry` itself, and where the letters
    end up through `layoutText` and `verticalOffset`. 27 of its 80 checks fail on the previous provider, and
    eleven mutants of the two writers are all caught. The browser suite for it lives with the other browser suites,
    outside the repository: 42 checks on the fixed tree against 29 passing and 13 failing on the old one, and with
    only the layout half reverted it fails on the letters' drift (Neon 36.6 screen px, an arc 62.8).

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
