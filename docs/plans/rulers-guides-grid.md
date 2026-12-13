# Rulers, guides, grid, and the tile overlay

An assessment of whether these four things actually do their job today, and the order to fix them.
Written against `584a2fc`. No code changed yet — this is the plan.

**Short answer: they don't.** The four overlays were written as independent decorations and never
introduced to the paper they are supposed to describe. There is no shared geometry module, so each one
re-invents its own idea of where the page is, how big an inch is, and which region is safe to print in.
They disagree, and the disagreements are what you are seeing.

---

## What "serving its purpose" means here

One sentence, which the rest of this document measures against:

> The ruler says where an inch is on **this** sheet; the guides and grid say where the **safe area** is;
> both are true at every zoom, on every paper, and the safe area is what the printer will actually deliver.

Today not one of the four meets that.

---

## The findings

### 1. The rulers are not aligned to the paper (and never were)

`CanvasArea.tsx` offsets the rulers by a hardcoded 40 px:

```tsx
<div style={{ marginLeft: '40px' }}>      // horizontal ruler, :740
<div style={{ marginTop: '40px' }}>       // vertical ruler, :761
```

That `40px` is the pasteboard's padding (`px-32` = 128 px in artboard view) plus a guess at where the
paper sits. The pasteboard's padding is not 40, the paper is not at the top-left of its container, and
in **artboard view the page is at `(page.x − originX) × zoom`, which changes as papers are dragged and
as the zoom changes**. So:

- Ruler 0 is not the paper's left edge. It is a fixed point on a pasteboard the paper moves around on.
- The offset does not scale with zoom, so the error grows with it.
- Holding `zoom` constant, dragging a paper sideways slides the artwork out from under the ruler.
- Scale view (`px-32 py-16`, centred) and artboard view have *different* origins, and both get 40 px.

Measured: at 100 % on a Letter page in single-page view the paper's left edge sits at ~128 px in the
viewport; the ruler's 0 is at 40 px. **The ruler is off by ~88 px — nearly an inch — before any zoom.**
The scale labels (`0"`, `1"`, …) are therefore lying, and the pointer tracker draws at
`cursorX * zoom * layoutScale` on top of that lie.

### 2. The inch is always 96 px, so the ruler is wrong on every banner

`Ruler.tsx:24` and `:105`:

```ts
const step = 96; // 1 inch = 96px
```

But banner presets are **48 design px per printed inch** (`pageSizes.ts`, `pxPerInch: 48`, so a 4 × 8 ft
tarpaulin is 2 304 × 4 608 instead of 36 864 px). On a tarpaulin the ruler draws a line every **2 real
inches** and calls it 1. Every "2 inches from the edge" measurement a teacher makes on a banner is
wrong by 2×. `docs/tarpaulin.md` and `printSize.ts` both say `pxPerInchFor(page)` is the only correct
conversion; the ruler is the one surface that never calls it.

### 3. There is no grid  — **DONE**
> **Resolved.** The grid is now real and it snaps. `calculateSnap` takes a `SnapGrid` (`{ step, offset }`) and
> treats it as one more candidate per axis, so a guide or the page centre still wins when it is closer. The step
> follows the publication the way the ruler does — half an inch on paper (48 design px), six inches on a banner
> (288 px at its own 48 px/in) — and `PageCanvas` draws the overlay at that same number, so the lines on screen
> are the lines a drag lands on.
>
> It applies to **both** gestures: the drag passes `snapToGrid ? { step: gridStep } : null` into `calculateSnap`,
> and `SelectionBox` quantises only the edges a resize handle actually moves, so the anchored side never creeps.
>
> The Edit drawer's combined Snap pill was showing `snapToGuides || snapToGrid` and toggling on
> `!(snapToGuides || snapToGrid)`: with guides off and grid on it reported "on" and one click turned both off. It
> now reads `snapToGuides && snapToGrid` and its title names which half is on.
>
> Verified by `check-grid.mjs` (29 checks): the grid on/off difference, the threshold, the centre edge, guides
> beating a grid line, a zero step being ignored, and source checks that the switch reaches both the drag and the
> resize. Removing the grid from `calculateSnap` fails two of them; dropping `gridStep` from `SelectionBox` fails
> five.


What "Grid" draws (`PageCanvas.tsx:1103-1112`) is a flat 24 px CSS background — not tied to inches, not
tied to `pxPerInch`, no major/minor distinction, no count, and **no snapping at all**. `snapToGrid` is
read in exactly three places, all of them toggles reacting to themselves:

```
DesignerEditPanel.tsx:389,393   DesignerSettingsPanel.tsx:209
```

`calculateSnap` never receives it. So the app ships a **"Snap grid" switch that connects to nothing** —
clicking it changes the switch and nothing else. Worse, the Edit drawer's `Snap` button sets
`setSnapToGuides(next); setSnapToGrid(next)` together, and its own condition is
`!(snapToGuides || snapToGrid)` — so with guides-snap off and grid-snap on, the button reports "on"
and clicking it turns *both* off. The grid is the only overlay with no purpose at all.

### 4. The safe area is fiction on 42 of 98 template pages

The dashed cyan rectangle is the page's `margins` box. It is the thing the user reads as "keep text
inside this" — and the templates shipped in the app ignore it:

| | |
|---|---|
| template pages with artwork outside their own margin box | **42 of 98** |
| text boxes partly outside the margin box | **27 of 572**, across 15 pages |

Worst offenders (share of the page's short edge):

| overflow | template | what |
|---|---|---|
| 47.5 % | Champs Reading Corner Banner (3×2 Tarpapel) | `tp-sun-beam-5` — art, arguably fine |
| 5.6 % | Eco Champions Planting Poster | five lines start at **x = 40** and end at 776; the margin box is **48 → 768** |
| 5.6 % | Eco Champions Planting Poster | `BRING A GLOVE · PLANT ONE TREE`, a **text box**, ends 46 px below the bottom margin |
| 3.9 % | STEM & Science Fair Winner | `ANNUAL / STEM / SCIENCE / FAIR`, 32 px past the box |
| 1.5 % | Executive Modern Resume | `MAYA LINDBERG` |

The Eco Champions case is the tell: every headline is authored at `x = 40 … 776`, i.e. a **40 px** inset,
while the page declares **48 px** margins. The designer worked to one ruler and the page stores another.
The templates were laid out by eye, the margins were set separately, and nothing ever compared them — so
on a green poster (5.6 % of 1056 px) the guide cuts through the type, and the user reasonably concludes
the *guide* is off.

It is worth being precise about which is broken: the guide is drawing the page's real margin, so it is
honest. The **templates** are out of spec. Both need addressing — the guide has to be trustworthy *and*
the catalogue has to stop shipping art that contradicts it.

### 5. Guides are per-page and disappear when you need them

- `addGuide` writes to `activePage.guides` only. Flip to page 2 and your column grid is gone; duplicate
  the page and the guides come with it, but a new page starts blank.
- **No guides on master pages** — so there is no way to say "every page in this document uses these
  three columns" except by adding them 98 times.
- **A guide cannot be moved.** Only double-click to delete, then click the ruler again. `cursor-row-resize`
  on the guide advertises a drag that does not exist.
- Positions are only visible on hover (`group-hover`), so a guide is an unlabelled hairline.
- There is no way to lock guides, and no list of them.

### 6. The tile overlay doesn't apply to paper

The Tarpaulin overlay (`PageCanvas.tsx:1148-1195`) calls `computeTarpapelMetrics(targetPage, printSettings)`,
which **always** uses the global `settings.paperSize` (default Letter) — not the page's own size and not
its `pxPerInch`. So on an A4 poster the tiles are Letter-shaped, and on a tarpaulin preset the page is
48 px/in while the metric treats it as 96. The overlay is drawing a grid for a printer you are not using.

It also has no notion of **eyelet/hem**, which is the actual constraint on a banner: every tarpaulin is
priced and ordered "two eyelets a foot", the perimeter is welded flat for 25–40 mm, and anything within
that band is lost. The margin box on a tarpaulin currently *is* the 1.5 in inset that `setPageSize`
applies — but that is a number in `PublisherContext`, not a property of the publication type, and the
overlay knows nothing about it. That is why the banner's safe area and its tile seams look unrelated.

### 7. Guides don't snap honestly

`calculateSnap` puts margins, page edges and guides in the same flat target list and snaps each axis on
its own, so a drag can land against the *left* margin on X and a *user guide* on Y — one edge on the
safe box, one edge on a grid that was set for something else. `snapToObjects` is hardcoded `true` at the
call site, so there is no way to snap to guides only. And since there is no grid, "snap" means two things
that are not the same thing.

---

## The plan

### P0 — make the existing four true (no new UI)

**0.1 One geometry module.** `src/utils/canvasGeometry.ts`, pure, no React:

```ts
interface PaperGeometry {
  paperOrigin: { x: number; y: number };  // viewport px of the page's top-left, for the active page
  unit: number;                            // layout px per design px (zoom / uiScale)
  pxPerInch: number;                       // from pxPerInchFor(page) — 96 paper, 48 banner
  inch: number;                            // design px per printed inch
  tickStep: (unit: Unit) => number;        // 1", ½", ¼", 1 cm / 5 mm — chosen so labels never collide
}
```

The rulers, the guide drop target, the grid and the snapping all read from it. `paperOrigin` comes from
`getBoundingClientRect()` of `[data-canvas-page-id]` minus the ruler strip's own rect — measured, not
guessed, and re-measured on scroll, zoom, and pasteboard layout change. Delete both `40px` margins.

- **Done when:** the `1"` label sits exactly one inch from the paper's left edge, at 25 %, 100 % and
  240 %, in single, spread and artboard view, and stays there while a paper is dragged.

**0.2 The inch is the page's own.** `Ruler.tsx` takes `pxPerInch` and draws in **physical** units. A
tarpaulin gets ticks every 6 in / 12 in (a 4 ft banner is 48 in; 48 one-inch ticks per foot is useless),
a letter sheet gets 1 in / ¼ in, a business card gets ½ in / ⅛ in. Step ladder:
`[1/8, 1/4, 1/2, 1, 2, 6, 12]` inches, pick the largest that keeps major labels ≥ 56 layout px apart.

- **Done when:** a 4 × 8 ft tarpaulin's ruler reads `0 ft` … `8 ft` and `check:tarpaulin` can assert
  that the number of major ticks × `pxPerInch` equals the page's `pageInches()`.

**0.3 Wire up (or remove) grid snapping. — DONE** Grid becomes a real, configurable grid: ``{ step, subdivision,
snap }` in design px, derived from the page's unit — ½ in for paper, 6 in for a banner — with a visible
major/minor rule rendered in **design space inside the page** (so it scales and clips with the paper
instead of being a screen-space background), and `calculateSnap` gains a `grid` parameter used only when
`snapToGrid` is on. If we do not do this, delete the switch; a control that does nothing is worse.

**0.4 Guides: movable, shared, and on the master.**
- Drag a guide to move it (`cursor-row-resize` finally means something), with a px/in label while moving.
- `PageGuide` gains `scope: 'page' | 'document'` (a small toggle in the guide's hover chip).
- Guide guides on the master page are inherited by every page, so a document-level column grid is one
  object, not 98.
- A "Guides" section in the Edit drawer listing them with numbers, so they can be typed.

**0.5 The tile overlay matches the printer.** Pass the page's own paper/`pxPerInch` into
`computeTarpapelMetrics`, or better: let `computeTarpapelMetrics` read them from `page` when the page
carries them. Tile lines then fall where they will really be cut, and the overlay is only offered for
jobs that actually print in tiles.

### P1 — the safe area becomes a property of the publication type

The core insight from your question — *rules should be dynamic based on the type of publication* — is
right, and it is bigger than the ruler. Right now "margin" is a single number chosen by a heuristic in
`setPageSize` (`pxPerInch ? 1.5 in : width < 520 ? 18 : 40`). It should be a **SafeArea** that knows what
the thing is:

```ts
type SafeAreaRule =
  | { kind: 'paper';    insetIn: number }                       // letter/A4: printer non-printable + gutter
  | { kind: 'tarpapel'; insetIn: number; seamClearanceIn: number }  // + keep type off the glue strips
  | { kind: 'tarpaulin'; hemIn: number; eyeletPitchIn: number }     // welded hem + eyelet band
  | { kind: 'signage';  insetIn: number; foldIn?: number };         // standee / fold lines
```

- **Tarpapel** retains a print-time seam grid and shared spec checks. Its former built-in posters have
  been retired pending replacement; the print overlay still applies to any page. This plan's proposed
  seam-safe area would extend that protection to hand-made 3 × 2 posters: the safe area becomes
  `inner box − seam bands`, drawn as a second dashed rule, and the snap targets include the seam
  clearances.
- **Tarpaulin** gets a hem band (default 30 mm, the common weld) and eyelet marks at the registered
  pitch, drawn as small circles on the perimeter. Type inside the hem band gets the same amber warning
  the print panel already uses for low DPI.
- **Paper** gets the print driver's non-printable edge (6.35 mm / ¼ in, the number already in the
  tarpapel plan) as a *hint* under the existing margin, so the difference between "inside the page" and
  "inside what the printer can reach" is visible.

The dashed guide then stops being decorative: it is the region the publication type guarantees, and it
can be asserted.

### P2 — make the catalogue agree with itself

The 27 text boxes outside their margins need fixing or the guide has to admit they are deliberate.

1. **Audit gate** (`check-margins.mjs`, or a section in `check-home`): for every template page, no `text`
   element may cross `inner box + tolerance` (0 px for text, explicit `bleed: true` opt-out for shapes
   and images). This fails today on 15 pages / 27 boxes — which is the point.
2. **Fix the 15.** Eco Champions is a five-minute fix (40 → 48 for five boxes, and lift the bottom line
   by 46 px); STEM, Resume and the two report headers need real decisions.
3. **Regression guard:** when a template is authored or edited, the gate runs. "The guide is off" cannot
   come back.

> Order note: run the audit as a *report* first (P2.1 without failing the build), fix templates, then
> switch it to failing. Otherwise the gate is red for a day and gets disabled.

---

## The gates

Every claim above is currently unchecked, which is why it drifted. The gates, in the shape the rest of
this repo uses:

| gate | asserts |
|---|---|
| `check-rulers.mjs` | `paperOrigin` from the geometry module equals the real page rect in single / spread / artboard at 25 %, 100 %, 240 %; major-tick count × `pxPerInch` = `pageInches(page)` for Letter, A4, business card, 4×8 tarpaulin, 3×2 tarpapel; **the 96 constant appears nowhere** |
| `check-grid.mjs` | the rendered grid's spacing in design px equals the configured step; a drag with `snapToGrid` lands on a multiple of the step and one without does not; each snap toggle changes exactly one thing |
| `check-guides.mjs` | a guide can be moved (position changes, count does not); a document-scoped guide appears on all pages; a master guide reaches a normal page; the marker a snap draws is at the guide's own position |
| `check-margins.mjs` | no text element crosses its page's safe area, across all 98 template pages, with a per-template allowlist for intentional full-bleed **art** |
| `check:tarpapel` (extend) | the on-screen tile overlay and the exported sheet boundaries are the same numbers |

The mutation discipline from the last change applies: for each of these, re-introduce the bug
(`40px`, `96`, unwired `snapToGrid`, a text box at x=40) and confirm a **named** check fails.

---

## Order of work

1. **0.1 geometry module + ruler alignment** — the thing you can see. Small, and it makes the rest testable.
2. **0.2 per-page inch** — same file, and it makes bannery pages honest.
3. **0.5 tile overlay** — it is reading a page it never consulted; one call site.
4. **0.3 grid + snapping** — ✅ done: the switch snaps on drag *and* resize, and shows its true state.
5. **0.4 guides movable/shared/master** — the most UI, so it follows the geometry it depends on.
6. **P1 safe-area rules per publication type** — the design work, once the plumbing is honest.
7. **P2 catalogue audit + the 15 fixes** — report, fix, then fail.

Steps 1–3 are one PR (~a day). Steps 4–5 a second. P1 is its own PR because it changes the model.
P2 touches templates, so it should not share a PR with behaviour.

---

---

## Settled: the unit is the product's own

The biggest error in the current ruler is not the 40 px offset, it is that **it counts the wrong thing**.
Each publication type is measured the way it is bought, and the ruler has to speak that language:

| type | the product is | major tick | minor tick | why |
|---|---|---|---|---|
| **Tarpaulin** | a banner, **sold per foot** — "4 × 8", priced per sq ft, eyelets per foot | **1 foot** (`1'` … `8'`) | 6 in, then 1 in when zoomed in | feet is the ordering unit; inches are the subdivision, the way a tape measure works |
| **Tarpapel** | **N sheets of a named paper**, glued | **the A4 sheet** (the seam) | ¼ sheet | a tarpapel is never ordered in feet — feet are the *result*. The teacher lays out against sheets |
| **Paper** | a printed page | **1 inch** | ¼ in | Letter/A4, margin presets already in inches |

A tarpaulin's numbers in design px make the present bug plain (`pageSizes.ts`, `pxPerInch: 48`):

| | design px |
|---|---|
| 1 inch | **48** |
| 1 foot (12 in) | 576 |
| 4 × 8 ft | 2 304 × 4 608 |

`Ruler.tsx` hardcodes `step = 96`, so every tick it labels `1"` on a banner is really **two inches**, and
a foot tick would land every 96 px instead of 576. The same constant is also why a tarpapel's seams
cannot be ticked: a seam is `printableW = 11.19 in` of a *different* paper, so the tick ladder has to be
derived from the sheet, not from the page.

### What follows from it

1. **The tick ladder is a function of the type**, not a constant. `tickUnit(page)` returns
   `{ unitIn, majors, label }` — feet for a banner, sheet-index for a tarpapel, inches for paper — and the
   step is chosen so major labels stay ≥ 56 layout px apart at the current zoom (a 4 ft banner at 25 %
   gets `1'`, at 240 % it gets 6 in).
2. **The tile overlay and the ruler share the ladder.** The seams the overlay draws and the majors the
   ruler ticks must be the same numbers. Today they disagree because the overlay computes its own
   metrics from `DEFAULT_PRINT_SETTINGS` (`paperSize: 'auto'`), which for the Champs banner produces a
   33.8 in "sheet" and a 256 × 79 cm poster — **three times** the real 84 × 39 cm A4 3 × 2.
3. **The readout follows the type too**: a tarpaulin reports `4 × 8 ft (48 × 96 in) · 32 sq ft`, a
   tarpapel reports `3 × 2 A4 · 84.0 × 38.8 cm · 6 sheets`, paper reports `8.5 × 11 in`.

## Open questions

1. ~~Units on the ruler.~~ **Settled:** per type — feet for tarpaulin (the product is sold per foot),
   the A4 sheet for tarpapel, inches for paper. Inches survive as the subdivision everywhere.
2. **Tarpaulin hem.** 30 mm is the common weld; some shops do 25 mm and some 40. Default with an
   override, and expressed in **inches** on the page (≈1.2 in) even though the ruler majors in feet.
3. **Should the 27 out-of-margin text boxes be treated as bugs to fix, or as intentional edge-to-edge
   design?** If any of them are deliberate, the margin box needs an "ignore" flag per element rather
   than a tolerance.
4. **Guides scope default.** Per page (today) or per document? I would default *document* and let a page
   opt out, since a column grid is a property of the design, not of page 3.
5. **Tarpaulin origin.** Feet marked from the top-left corner, or from the centre? Centre matters for a
   banner whose content is centred, and some shops mark eyelets from the centre.
6. **Tarpapel seam labels.** `SHEET 2` in words, or a bare tick at each seam? Words take room on a 20 px
   strip; a bare tick needs the overlay legend to say what it is.
