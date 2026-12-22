# What already exists — Text & WordArt, and Alignment & Smart Guides

Measured on `master` at `4e1d094` (PR #119 merged). Every claim below was read out of the source, not remembered.

---

## 1. Text & WordArt

### The type is already very complete

`TextElement` (`src/types/publisher.ts:213–298`) extends `BaseElement` (`:125–157`) and carries **42 text-specific fields**. The ones that matter for planning:

| Group | Fields |
|---|---|
| Basic | `text`, `fontFamily`, `fontSize`, `fontWeight` (7 steps), `fontStyle`, `textDecoration`, `color` |
| Type detail | `textTransform`, `fontVariant` (small-caps), `letterSpacing`, `wordSpacing`, `baselineShift`, `textIndent`, `hyphenate`, `kerning`, `ligatures`, `script` (`super`/`sub`) |
| Frame | `backgroundColor`, `borderColor`/`Width`/`Style`, `borderRadius`, `textAlign` (4), `verticalAlign`, `columns` (1–3), `columnGap`, `lineHeight`, `padding` |
| Flow | `listStyle`, `listIndent`, `hangingIndent`, `tabStops[]`, `tabLeader`, `autoFit` (`shrink`), `autoSizeText`, `dropCap`, `linkedNextId` |
| Fill | `textFillType` (solid/gradient), `textGradientColor2`, `textGradientAngle`, `textStrokeWidth`/`Color`, `shadow*`, `highlightColor` |
| Effects | `textEffect` (9 non-none), `textEffectColor`, `textCurve` (−100…100), `effectInset`/`effectRoom` |
| WordArt | `isWordArt`, `wordArtStyle`, `wordArtConfig` |
| Semantics | `textStyleId`, `fontRole` |

**Unimplemented fields — free ground:** `linkedNextId` appears **only** in the type: there is no linked-text-box flow anywhere (grep across `src`). Everything else is read by the renderer.

### WordArt: 56 presets, not 37

- `WordArtStyle` is a union of **57 ids** (`none` + 56 styles) — `publisher.ts:29–100`.
- `WORD_ART_STYLES` has **all 73 usable styles**; the gallery shows every one: the 21 curated tiles by category (3 Editorial, 4 Bold, 5 Playful, 3 Painted, 6 Heritage), plus the rest under a **More WordArt styles** group (with a `More` filter tab). The Text drawer also carries the `WordArt | Title Lockups` toggle: the six ready-made Buwan ng Wika titles live on the second half, and insert as one group — see `docs/title-lockups.md`.
- Each style is a full paint spec: face gradient, rim stroke, keyline, 3D extrusion + angle + colour, cast shadow, optional painted backdrop (brush swipe, pill, ribbon, wood plank — `brushSwipeCommands`, `pillCommands`, `ribbonBannerCommands`, `woodPlankCommands`).
- **Every preset is also editable** via `wordArtConfig` (15 optional overrides, `resolveWordArtConfig`/`resolveWordArtPaint` at `wordArt.ts:2185/2252`). `wordArt.ts` is 2,383 lines; `wordArtCanvas.ts` renders the same paint to a canvas for export (`renderWordArtCanvas`).
- Sibling data: `wordArtFonts.ts` (the face each style brings), `posterWordArtTemplates.ts` (**53** template definitions that use poster WordArt).
- Curves: `textCurve` geometry + `curveType` words, `TEXT_CURVE_PRESETS` (6: Flat, Arch, Bowl, Bridge, Ring, Trough).

### The editing surfaces (five, not one)

| Surface | File | Role |
|---|---|---|
| **Text bar** | `canvas/TextActionBar.tsx` (256 ln) | The one-click row: font, size ±, B/I/U, alignment cycle, colour. Mounted inside `DesignerContextBar.tsx:250`, shows itself only when the selection is all text. |
| **WordArt bar** | `canvas/WordArtActionBar.tsx` (284 ln) | Replaces the text bar for `isWordArt` (`DesignerContextBar.tsx:108`). Direct actions + entry points into the four `wordart-*` sections. |
| **Rail panel** | `canvas/TextControlsPanel.tsx` (292 ln) | 7 sections (`constants/textControls.ts`): Fonts, Letters & spacing, Text colour, WordArt presets, Fill & Stroke, 3D & Shadow, Curve. Hosts font catalogue (system + Google, with previews), `SmartColourPanel`, `TypographyPanel`. Mounted at `DesignerToolRail.tsx:395`. |
| **Inspector** | `sidebar/PropertiesPanel.tsx` | Character/Paragraph tabs (Quick Styles, lists, tabs, hyphenation, fitting) plus the whole-text controls — the widest surface. |
| **Drawer** | `workspace/DesignerEditPanel.tsx:738` | The "Typography" group in the Edit drawer, for single-text selections. |
| **Effects panel** | `workspace/TextEffectsPanel.tsx` (352 ln) | The 9 `textEffect`s + colour. |
| **WordArt picker** | `modals/WordArtPickerModal.tsx` + `common/WordArtPresetGrid.tsx` | The gallery, lazy-loaded from `App.tsx:231`. |

**Typography system above single boxes:**
- 8 font schemes — DepEd Prestige, K–3 Classroom, Modern Studio, Editorial Serif, Bold Poster, Classic Academic, Playful Pop, Swiss Minimal (`constants/fontSchemes.ts`), applied by **role** (`fontRole` + `inferFontRole`), custom scheme supported.
- 7 Quick Styles (Title, H1–H3, Body, Caption, Quote) generated **from the active brand kit** (`PropertiesPanel.tsx:1036`), with "apply this look to all N blocks" via `textStyleId`.

**Gates:** `check:text-wiring` (~36), `check:wordart-config` (~116), `check:wordart-presets` (~19), `check:edit-panel` (~41), `check:placeholders`, `check:fit`, `check:fonts`.
**Docs:** `docs/text-toolbar-context-panel-plan.md` (319 ln), `docs/wordart-custom.md` (137), `docs/text-box-growth.md`, `docs/font-schemes-plan.md`.

---

## 2. Alignment & Smart Guides

### Object-to-object snapping: exists, in `calculateSnap`

`src/utils/snapping.ts` (175 ln) is the whole element-snap engine. For a dragged box it collects, **per axis**, page edges, page centre, **both margins**, every guide, **and every other element's left/centre/right (or top/middle/bottom)** — then takes the nearest within threshold, snapping whichever of the three edges is closest. Returns `{x, y, verticalGuide?, horizontalGuide?}`.

- Threshold is passed by the caller as `6 / zoom` → a constant **6 screen px** at any zoom.
- Called from exactly **one** place: `PageCanvas.tsx:767`, the single-element drag path.
- The grid is folded in as an extra candidate (`grid.step`), and loses to a closer guide.

### The visual feedback is a single line

`PageCanvas.tsx:1580–1592` draws **one** 1.5 px pink (#ec4899) line per axis at the snapped coordinate, only while dragging one element. There is no:
- distance/measurement chip (`← 24 px →`),
- **equal-spacing indicator** (grep for `equalGap|spacingIndicator|gapIndicator` → nothing),
- per-edge "which edge snapped" hint,
- multi-object or centre-of-selection guide.

### Guides & grid

- `utils/guideSnap.ts` (191 ln) — creating/dragging a ruler guide snaps to margins, other guides, grid, quarter-inch, with `GUIDE_SNAP_PX = 6`, shift-steps.
- `utils/guideGesture.ts` (167 ln) + `utils/toolGuides.ts` — the drag-from-ruler gesture, Escape cancels, threshold 2 px.
- `utils/gridStep.ts` — step follows the publication (½ inch on paper, 6 inches on a banner, one sheet on a tarpapel).
- `utils/artboardSnapping.ts` (138 ln) — **separate** engine for lining up **pages** on the pasteboard (with `ARTBOARD_GAP` room for chrome). Called from `CanvasArea.tsx:313`.

### Align / Distribute: exists, in two places, text-only labels in the Inspector

- `alignSelected` (`PublisherContext.tsx:3200`) — 6 alignments. **1 element** → aligns to the *page* (margins for left/right/top/bottom, page centre for centre/middle). **2+** → aligns to the *selection's bounding box*.
- `distributeSelected` (`:3251`) — horizontal/vertical, equal **gaps**, requires ≥3, one `commitProject`.
- **UI 1:** Inspector → "Align & Distribute" (`PropertiesPanel.tsx:717`) — 6 buttons + 2 distribute (the latter only at ≥3).
- **UI 2:** Edit drawer (`DesignerEditPanel.tsx:820`) — "N selected" group with 6 icon buttons + Across/Down, properly disabled below 3.
- **UI 3:** "Align to page" group (`DesignerEditPanel.tsx:666`), single selection.
- **Not** in the canvas contextual bar: `PageCanvas` offers Group/Ungroup and Arrange in the right-click menu but **no Align/Distribute**.

### Where the gaps actually are (each verified, not assumed)

1. **Object snap ignores the rest of a multi-selection.** `calculateSnap` receives `element.id` only; during a multi-drag the other selected boxes are still in the candidate set — dragging a group of three snaps it to its own members.
2. **Locked and hidden elements are snap targets.** `snapping.ts` filters by id alone.
3. **No equal-spacing snap or indicator.** Nothing in the codebase.
4. **Resize does not snap to other objects** — only to the grid (`SelectionBox.tsx:179`). Extension handles have no guide feedback.
5. **One guide line, no measurement.** No distance readout, no "3 px to the margin" chip.
6. **Object-vs-object snap has no test.** `check:grid` covers the grid and `check:guides` covers guides; the object branch of `calculateSnap` is untested.
7. **Align to page for a single object is in the drawer only** — the Inspector's 6 buttons behave differently for 1 vs 2+ selections without saying so.
