# Corners: one control for shapes and pictures

**The ask:** a corner-shape tool, for shapes *and* images, so rounding a corner is easy.

Written against `157a303`. **Built** in the same pass — see §10 for the three places the build differed from this
plan. `check:corners` (102 checks) holds it; it is gate 71.

---

## 1. What exists today, and why it is not that

Four corner mechanisms already live in the codebase and none of them is reachable the same way twice:

| surface | control | writes | what it actually rounds |
|---|---|---|---|
| Shape drawer ▸ Edge | "Corner radius" slider, 0–80 | `ShapeElement.cornerRadius` | **only** a `rounded-rect`, all four corners equally, in **pixels** |
| Canvas bar ▸ shape | `Round +` button (+4 px, capped 40) | `cornerRadius` | same, and silently **nothing** on any other shape |
| Canvas adjust handle (yellow diamond) | drag | `ShapeElement.adjustValue` | a `rounded-rect`'s corners — but as a *fraction of half the short side*, so it and the drawer's slider are two different numbers for one visual result, and neither shows the other's |
| Picture drawer ▸ Crop to shape | "Rounded" chip | `maskShape: 'rounded'` | **24 px, hard-coded**, with a `borderRadius` of 8 px that the canvas only honours when `maskShape` is *unset* |
| Picture drawer / Inspector | (no control) | `ImageElement.borderRadius` | nothing, most of the time — it is read in three places that disagree |

So the honest summary: **a picture cannot have a chosen corner radius at all**, a shape's radius is written from two places that do not agree on units, and "Round corners" is offered on shapes where corners are not the thing being drawn (a star, an arrow — where `adjustValue` is already doing something else entirely).

Three specific bugs fall out of that, which this work fixes as a matter of course:

1. **`FastPage` disagrees with the canvas.** `FastPage:80` computes `borderRadius: ${element.borderRadius || 8}px` for a `rounded` mask (8 px), `ElementRenderer` uses `getMaskRadius()` (24 px), `canvasRenderer` uses `24` again, and `imageFrame.maskOutlinePath` draws a 24 px path with `Math.min(24, …)` clamped. Three constants, one shape.
2. **`element.borderRadius` is a landmine.** `ElementRenderer:1598` reads it for images, `canvasRenderer:753/856` reads it for images, `ElementRenderer:363` reads it for text — and `TextEffectsPanel` is the only writer in the app. An image that ever carried one would round differently on screen and in the export.
3. **`assetVariant === 'thumb'` previews** (sidebar, gallery) go through `FastPage`, so whatever this plan decides has to be decided *once*, in a function every renderer calls.

## 2. The decision: one corner model, two storage sites

The model is **per-corner radii in pixels**, with a shape that says what the four positions mean:

```ts
/** Which corners are being rounded, and on which axis the maximum is measured. */
type CornerStyle = 'square' | 'round' | 'cut' | 'ticket' | 'leaf' | 'squircle';

interface CornerShape {
  style: CornerStyle;
  /**
   * Top-left, top-right, bottom-right, bottom-left — in this order, clockwise, always four entries.
   * Pixels. Each is clamped by its own edge, so a 40 px radius on a 30 px-tall box is 15 px, drawn
   * the way the browser draws `border-radius` rather than overflowing the shape.
   */
  radii: [number, number, number, number];
  /** One slider, four corners: true means every move of the slider moves all of them proportionally. */
  linked: boolean;
}
```

**Where it is stored.** `ShapeElement.cornerShape` and `ImageElement.cornerShape`, both optional. Not on `BaseElement`: a table has no corners of its own (its header does), and a text box's `borderRadius` is already owned by `TextEffectsPanel` and its own gate. Keeping the field off the base type means the type checker names every renderer that has to learn about it, which is the point.

**Why not reuse `cornerRadius`?** It is in sixty template constants and a saved document, and it is what the `rounded-rect` renderer already reads. It stays, as the **fallback** and as the **legacy writer target** (§5). `cornerShape`, when present, wins. Nothing migrates on open; nothing stops printing.

**Why not reuse `adjustValue`?** Because it is not a corner control. For a `rounded-rect` it is a fraction; for a star it is the inner radius; for a banner the notch; for an arrow the head. The yellow handle keeps doing what it does. On a rounded-rect the handle and the drawer must *agree* (§5.3), which is a conversion, not a shared field.

## 3. What the user gets: one panel, three ways in

A new `CornerPanel` (lazy, in the drawer, like every other panel):

```
┌ Corners ────────────────────────────────────────────┐
│  Square   Round   Cut   Ticket   Leaf   Squircle     │   ← six styles, each a drawn tile, not a word
│  ┌────┐  ┌────┐  ┌────┐  ┌────┐  ┌────┐  ┌────┐     │
│  │    │  │    │  │    │  │    │  │    │  │    │     │
│  └────┘  └────┘  └────┘  └────┘  └────┘  └────┘     │
│                                                      │
│  Radius            12 px          [ 0 ──●──── 80 ]  │   ← linked: all four at once
│  [ All corners ⌄ ]                                   │   ← or one corner at a time
│  ┌──────────┬──────────┐                             │
│  │ TL  12   │ TR  12   │                             │   ← per-corner steppers, shown when unlinked
│  │ BL  12   │ BR  12   │                             │
│  └──────────┴──────────┘                             │
└──────────────────────────────────────────────────────┘
```

- **Styles.** Square (0), Round (arcs), **Cut** (a chamfer — `border-radius: 0` cannot do it, which is why it needs the path work in §4), Ticket (two opposite corners), Leaf (two adjacent), Squircle (a superellipse — the iOS icon look).
- **Where it appears.** In the Shape drawer as a card (replacing Edge ▸ Corner radius), and in the Picture drawer as a card (above *Crop to shape*, because corners are a frame property and crop-to-shape replaces the frame). Same component, two parents.
- **Canvas bar.** `Round +` becomes `Corners`: one press opens the drawer's Corners card (`revealDrawerCard`, the pattern Effects already uses) rather than nudging a number nobody can see. A long-press / right press is not added — no hidden gestures.
- **A picture with `maskShape` set** shows the card but explains itself: "**Rounded** frames use the radius; a circle, star or heart has corners of its own." Choosing *Round* in the mask row sets `maskShape: 'rounded'` **and** seeds `cornerShape` from the linked slider. Choosing any polygon clears `cornerShape` (and the picker says so), because a star with 12 px corners is a different shape, not a rounded one.

## 4. The hard part: drawing, once

`border-radius` alone cannot express a chamfer, a squircle or a superellipse, and the PDF exporter rasterises through `canvasRenderer` while the screen paints CSS. So the corner geometry lives in **one pure module**, `src/utils/cornerShape.ts`, and every renderer asks it:

```ts
cornerGeometry(shape: CornerShape, width: number, height: number): {
  /** Clamped radii, the way CSS clamps them (see §4.2). */
  radii: [number, number, number, number];
  /** For a round/leaf/ticket style — the CSS `border-radius` value, e.g. "12px 12px 0 0". */
  cssRadius: string;
  /** For any style — an SVG path in the element's own pixels, the source of truth for the rest. */
  path: string;
};
```

- **Round, Leaf, Ticket** → `cssRadius` is exact; the screen uses it, the canvas uses `roundRect` with per-corner radii, the exporter inherits. `path` is still produced, for the empty-frame dashed outline a picture shows before a photo is in it (`maskOutlinePath` already does this for polygons).
- **Cut** → no CSS primitive. The screen uses `clip-path: path(...)` (and `cornerGeometry.path` for the empty frame), and `canvasRenderer` fills the same path. A chamfered shape therefore cannot carry a `box-shadow`/`drop-shadow` differently on screen and in print — both drop the same `filter`, because `clip-path` clips the filter too. That is a *known and accepted* consequence, and it is why **Cut is offered on pictures and on shapes with a fill, not on glow** — the style tile says "no glow" and the panel disables Glow with a sentence rather than silently doing nothing.
- **Squircle** → `path` only, same as Cut.

### 4.2 Clamping, in one place

CSS clamps radii proportionally when they overflow an edge (`border-radius: 20px` on a 30 px box is 15 px, not 20). Every renderer has to clamp the *same* way or a rounded-rect looks different at 4× zoom in the export. `cornerGeometry` does it, and `check:corners` asserts the clamp against hand-computed cases.

### 4.3 Where the shape's own geometry already lives

`rounded-rect` is currently an SVG `<rect rx>` (`ElementRenderer:997`) and a `ctx.roundRect` (`canvasRenderer:652`). Both gain: *if `cornerShape` is present, draw `path` instead*. The `rounded-rect` fallback is untouched, so every template and every saved shape draws exactly as it does today until somebody touches the new control.

**A rectangle with corners.** `cornerShape` is read for `rectangle` and `rounded-rect` only. A star with a `cornerShape` is not a star; the panel shows the card for those two types and for pictures, and says so on everything else ("Corners apply to rectangles, rounded rectangles and pictures"). That is one sentence instead of a disabled control with no explanation.

## 5. The four legacy rules this has to get right

### 5.1 `rounded-rect` and `cornerRadius` keep working

No `cornerShape` → today's code path, unchanged, byte for byte. The moment the panel is used, `cornerShape` is written and `cornerRadius` is **also** kept in sync (to `radii[0]`) so that anything that still reads it — the `Round +` maths, a template being re-saved, the `SelectionBox` handle — reads a number that is not a lie.

### 5.2 A thumbnail cannot disagree with a sheet

`FastPage` loses its `element.borderRadius || 8` and its `maskShape === 'rounded'` branch, and asks `cornerGeometry` like everyone else. `check:corners` asserts that the FastPage radius, the `ElementRenderer` radius, the `canvasRenderer` radius and the `maskOutlinePath` radius are the *same number* for the same input — which is the bug in §1.1 stated as a test.

### 5.3 The yellow handle and the slider are one number

On a `rounded-rect`, `adjustValue` is a fraction of `min(w,h)/2`. The drag handler converts: `adjustValue = radius / (min(w,h)/2)`, and `cornerRadius` follows. Dragging the handle therefore moves the slider, and moving the slider moves the handle, with no second source of truth. `check:corners` drives both directions through the real functions.

### 5.4 `element.borderRadius` on an image stops being a landmine

It has no writer, so it is dead weight that three renderers read inconsistently. Decision: **the new field replaces it for images**, and `imageMaskClip` / `canvasRenderer` / `ElementRenderer` read only `cornerShape` (falling back to `maskShape === 'rounded'` → the seeded default). The image's `borderRadius` is left on the type — a saved document may carry one — but nothing new writes it, and `check:corners` asserts no renderer branches on it for images any more. Removing it from the type would be a migration; leaving it readable but unread is the cheaper, honest middle.

## 6. One press, one undo

Every control in this panel is a slider or a stepper, so it follows the established contract: `beginInteraction` on the first move of a drag, `endInteraction` on release — one entry in the history for a whole drag. Choosing a **style** is one commit (`updateElement` once), and a style press that also seeds radii is still one commit, because it is one patch. `check:corners` walks the real history for both.

## 7. What this deliberately does not do

- **No corner-drag on the canvas.** A radius handle on each corner of the selection would be lovely and is a gesture this app has no vocabulary for yet; `SelectionBox` already owns eight resize handles plus one adjust handle per shape type. Not in this pass.
- **No per-pixel freeform outline** (`clipPathD`). That is "crop to shape", a different verb, and it stays where it is.
- **Corners are not a theme field.** They are geometry, not colour; `themeLinks` does not learn about them.
- **No corners on text frames in this panel.** `TextEffectsPanel` owns `borderRadius` for a text box and `check:inspector-map` holds it there. The new panel would be a second writer for one field, which is the failure the drawer migration exists to prevent. (If text corners should move later, that is a panel merge, not a corner feature.)
- **Still no `backdrop-filter`, no box-shadow layering.** The preset/skin rules stand: `filter` is `drop-shadow`, not `box-shadow`, so a clipped shape's shadow behaves.

## 8. How it will be held

`scripts/check-corners.mjs`, driving the geometry module directly and the panel through jsdom:

1. **Clamping** — radii over an edge clamp proportionally, the way CSS does, including the four-corners-sum-on-one-edge case.
2. **Styles** — each of the six produces a path that closes, stays inside the frame, and differs from the others; Square is exactly a rectangle path.
3. **Round** produces a `cssRadius` string that a browser and the exporter read the same way, and `path` agrees with it at the corner arcs.
4. **All four renderers agree** — `FastPage`, `ElementRenderer`, `canvasRenderer`, `maskOutlinePath` see one number for one input (the §1.1 bug).
5. **A legacy shape is untouched** — no `cornerShape` draws through the old `rx`/`roundRect` path, and `cornerRadius` is unchanged.
6. **The adjust handle and the slider are inverse** — set one, read the other, both directions.
7. **Picker over a picture clears a polygon mask**, and *Round* seeds the corners; a star never carries corners.
8. **One press, one undo**, for a style and for a drag.
9. **The panel is the only writer** — no Inspector card grows back, per the existing `check:inspector-map` rule.

Gate counts and `check:inspector-map`'s line ranges will need the usual recomputation; the panel is lazy-loaded like every sibling, so the ranges move once, on the commit that adds it.

## 9. Order of work

1. `utils/cornerShape.ts` + `check:corners` 1–3 (pure, no UI).
2. Types (`cornerShape` on `ShapeElement` and `ImageElement`), then `canvasRenderer` and `ElementRenderer` — the export and the canvas first, because they are what a document is judged by.
3. `FastPage` and `imageFrame` unified onto the module (kills §1.1).
4. `CornerPanel`, in the Shape drawer replacing Edge ▸ Corner radius.
5. The same panel in the Picture drawer, retiring *Rounded* in the mask row into the style row.
6. Canvas bar `Round +` → `Corners`, landing on the card.
7. `check:corners` 4–9, `docs/edit-panel.md` and `docs/inspector-map.md` updated, ranges recomputed.

Steps 1–3 change no UI at all and are shippable on their own; the panel in 4–5 is what the ask is for.

---

## 10. What the build changed about this plan

Three things, all of them found by building it rather than by thinking about it:

**1. Cut and Squircle shipped.** The open question at the bottom of the first draft was whether to offer the two
styles CSS cannot express, since the clip path that draws them also clips the drop shadow. They are in, and the card
says so in the sentence a user needs — *"Cut and Squircle are drawn as a clip path, and a clip path clips a shadow —
Glow is off while this style is on"* — rather than letting a glow silently vanish. Six styles, one note, no hidden
behaviour.

**2. A polygon crop beats a chosen corner, including one already chosen.** `imageCornerShape` originally returned
`cornerShape` first, so a picture that had once been given corners kept them after being cropped to a star. The gate
caught it (`a polygon frame has corners of its own` failed with `{"style":"leaf"}`). A star with a radius is not a
rounded star, so the polygon now wins outright — and the `cornerShape` is kept on the element, so going back to a
plain frame brings the corners back rather than making the user choose them again.

**3. The shape panel's radius slider is gone, not duplicated.** §3 said the Corners card replaces *Edge ▸ Corner
radius*; the build makes `CornerPanel` the only writer of `cornerRadius` in the drawer, and `check:inspector-map`
reads the card as part of the panel so a moved control does not look like a deleted one. The card is imported
directly by both panels rather than lazily: both are themselves lazy, so it arrives with the first of them and adds
no chunk of its own.

## 11. Where it landed

| file | what it does now |
|---|---|
| `src/utils/cornerShape.ts` | the whole geometry: six styles, CSS clamping, `cornerPath`, `cornerCssRadius`, the three legacy fallbacks, `imageCornerShape`, and the handle↔slider conversion |
| `src/components/workspace/CornerPanel.tsx` | the card: six style tiles, linked radius, per-corner mode, the clamp readout, the shadow note |
| `ShapePanel.tsx` | renders the card for a rectangle or rounded rectangle; its own radius slider is deleted |
| `PicturePanel.tsx` | renders the same card above *Crop to shape* |
| `ElementRenderer.tsx` | a shape's `cornerShape` becomes an SVG path; a picture's becomes `border-radius`, or `clip-path` for Cut/Squircle |
| `canvasRenderer.ts` | the same geometry, filled and stroked — so the PDF is the page |
| `FastPage.tsx` | the thumbnails, from the same function; the 8 px constant is gone |
| `imageFrame.ts` | `maskOutlinePath` and `imageMaskClip` read the picture's own corners, so an empty frame's dashed outline is the frame it will get |
| `PageCanvas.tsx` | the yellow handle converts its fraction to a radius, so the handle and the slider are one number |
| `DesignerContextBar.tsx` | `Round +` → `Corners`, which opens the card in the drawer |

`docs/images/corner-styles.png` is the six styles rendered from `cornerPath` itself — the picture this plan is
describing, drawn by the code that draws it.
