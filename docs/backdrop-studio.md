# Backdrop Studio

A ground behind your words, drawn in this browser. No key, no sign-in, no connection.

This tool used to be the third engine inside the AI Image Generator — one option in a segmented control, behind a
prompt box, rendering at one of four picture ratios. It is now its own card in **Tools**, rendering at the page's own
pixels. That move is the whole point of the tool, so it is worth stating why it was necessary.

## Why it stopped being an engine

The generator asks *what should this picture be?* A backdrop asks *what does the page look like behind its text?*
Those are different questions with different answers:

| | AI Image Generator | Backdrop Studio |
|---|---|---|
| what it makes | a picture of a thing | the page's ground |
| size | four fixed picture ratios | `activePage.width × activePage.height` |
| how you ask | a sentence a model reads | a motif, a palette, a seed |
| where it lands | on the page, as a sticker or a picture | *behind* the page's elements |
| if it fails | nothing, unless you are online | nothing — there is nothing to fail |

The size row is the concrete one. Rendering a 768² square and covering it into a 794 × 1123 A4 sheet throws away
**46 % of the height** the motif was drawn for. There is no amount of styling that fixes that: the renderer has to be
told the page's pixels, which means it cannot sit behind a fixed ratio picker.

The prompt row is the quieter one. The procedural renderer never understood a sentence — it mined it for palette
keywords and hashed the rest into a seed. A text box in front of it promised a conversation the renderer could not
hold. There is no prompt box in Backdrop Studio, on purpose.

## The shape

```
     ┌──────────────────────────────────────────────┐
     │ ⬒ Backdrop Studio                      ?   ✕ │  54 px
     │   Draft on this page · Apply to keep          │
     ├──────────────────────────────────────────────┤
     │ Parchment  Soft paper behind a big heading   │  the chosen summary:
     │ Certificate Cream & Gold · 794 × 1123 px     │  what the page cannot say
     │ ■■■■                        Live  Shuffle HD ⤓│
     ├──────────────────────────────────────────────┤
     │ MOTIF                          Soft colour…  │
     │  Gradients  Aurora Mesh  Pastel Wash  Radial  │
     │  Paper      Parchment  Watercolour  Slate     │
     │  Patterns   Grid  Confetti  Ruled  Ornament   │
     │ PALETTE                                      │
     │  ●●●● Certificate Cream & Gold   ●●●● DepEd…  │
     │  ▢ ▢ ▢ ▢  custom swatches                     │
     │ TEXT SAFE ZONE   None │ Light │ Dark   40 %   │
     │ FINE-TUNE        Detail  ▬▬▬▬ 5/10            │
     │                  Grain   ▬▬▬ 24 %             │
     │ ┌──────────────────────────────────────────┐ │
     │ │ ✦ Need a subject?  Cloud AI draws …      │ │  the hand-off, demoted
     │ └──────────────────────────────────────────┘ │
     ├──────────────────────────────────────────────┤
     │ This page │ All pages (5)  ☑ Lock   As image │
     │                                        Apply │
     └──────────────────────────────────────────────┘
       340 px, docked right; the page keeps the rest
       and is re-framed into it (see below)
```

## The engine — `src/utils/backdropEngine.ts`

Zero dependencies: no React, no app state, no CSS tokens. It draws to a canvas you hand it, which is what lets the
modal preview it, export it and the gate reason about it without a browser.

```ts
renderBackdropToCanvas(canvas, config)  // live preview
renderBackdropDataUrl(config)           // the export
```

Both call the same `paintBackdrop()`, so a preview and its export cannot drift.

**Exact dimensions, with an honest cap.** `config.width` and `config.height` are the page's; nothing here assumes a
ratio. `hdPrint` doubles, then `resolveBackdropSize` clamps the *longest* side to `BACKDROP_MAX_SIDE` (2400 px) —
**scaling both axes by the same factor**, because clamping one axis alone would stretch the motif. A tabloid sheet at
1056 × 1632 rendered at 2× would be 2112 × 3264; the cap brings it back to a bitmap a browser will actually allocate.

**Eleven motifs in three categories**, chosen as *grounds* rather than as picture subjects:

| group | motifs | what they are for |
|---|---|---|
| Gradients | Aurora Mesh, Pastel Wash, Radial Spotlight | soft colour behind a heading |
| Paper & Surfaces | Parchment, Watercolour Paper, Chalkboard Slate, Subtle Linen | certificates, invitations, programmes |
| Patterns | Geometric Grid, Polka Confetti, Notebook Ruled, Corner Ornament | tables, bingo cards, worksheets, frames |

**Eight palettes, named for the job** — Certificate Cream & Gold, DepEd Navy & Gold, Warm Classroom, Chalkboard Slate,
Fresh Mint, Clean Office, Fiesta Warm, Soft Lavender — plus four editable swatches (`bg1`, `bg2`, `accent1`,
`accent2`). The names are the point: "Fiesta Warm" is a decision a teacher can make in a second, `#c2410c` is not.

**A text safe zone** (`none | soft-light | soft-dark`, adjustable 10–100 %) lays a radial wash over the middle after
the grain, so a heading placed there stays legible. It is painted last on purpose — legibility outranks texture.

## The insertion rules — `src/utils/pageBackdrop.ts`

Pure: pages in, pages out. That is deliberate, because the three rules it enforces are the three a later tidy-up
breaks silently, and a pure function can be held to them without a DOM.

1. **Exact geometry.** `x: 0, y: 0, width: page.width, height: page.height, zIndex: 0, objectFit: 'cover'`.
2. **Locked by default.** A backdrop's position *is* the page's position; one stray drag during layout slides the
   ground out from under the design. `locked` stops the canvas picking it up, and the element stays in the layers
   list, so it is still editable deliberately.
3. **Replace, never stack.** Applying a second backdrop removes the first. Without this the old one stays in the
   document — a full-page bitmap identical in cost to the visible one, that nobody can see or click.

Elements are tagged `isPageBackdrop` so the replace path can find them. A *locked, full-page, at-origin* photograph is
still recognised, for backdrops that predate the tag — but a deliberately stretched photo is not, because deleting a
teacher's photograph on the next Apply would be data loss.

`scope: 'all'` writes to every page **in one `commitProject`**, so a five-page handout comes back with one Undo
rather than five.

## The panel docks beside the page, and the page previews live

The studio used to be a full-screen card with a dimmed scrim, and the card's own canvas was the only view of the
ground. That was the wrong shape for this tool: its output is a change *to the page you are looking at*, and its whole
purpose is judging that change. Covering the page to ask "how does this look on my page?" answers nothing, and the scrim
dimmed exactly the thing under judgement.

So the panel **docks to the right edge** — `fixed inset-y-0 right-0`, 340 px, clamped off the edge on a narrow window.
The document stays fully visible, undimmed and interactive beside it (`aria-modal="false"`; panning, zooming and
selecting all still work).

### The dock reserves its space, and the page moves left

A `fixed` panel that says nothing is a panel *on top of* the page it was opened to show: the canvas keeps centring the
paper underneath it, so half the page slides out of sight behind the dock — the one thing this tool must not do.

The workspace already answers this for its pinned panels, through `utils/canvasOcclusion`: a floating surface
publishes the rectangle it covers, and `CanvasArea` fits the paper into what is left, animating the room on the same
curve the side drawers use. The dock needs the same store and a **different verb**, and that distinction is the whole
design:

| | A pinned panel | A dock |
| --- | --- | --- |
| What it is | floating over the pasteboard | a work surface the reader opened |
| When the canvas moves | only if the panel covers the paper | **always** — it took the edge |
| Why | a panel opening must not jerk a view that was already fine | at fit zoom the paper is usually *clear* of the dock, so an overlap test would move nothing, and the page would stay centred with half of it behind the panel |

So the studio publishes to a separate **reserved** store (`reserveCanvasEdge`), whose rectangles are unconditional.
`CanvasArea` asks `reserved.length > 0 || paperIsCovered()` instead of `paperIsCovered()`; the fit button and the zoom
menu compose both stores through `usableInsets` in `utils/canvasFit.ts`, so ⤢ frames the paper beside the dock too.

**The edge is declared, not inferred.** `edgeInsets` picks the edge a rectangle is *nearest*, which is right for a
pinned panel floating inside the workspace. A dock is `fixed` to the *window*: it starts above the canvas viewport
(which begins below the toolbars) and ends below it. Its rect is therefore taller than the viewport, and nearest-edge
arithmetic read it as a **top** inset — the page got its room from the wrong side. That was a real failure found by
`check:fit`, not a hypothetical. A dock knows which edge it is on, so it says so (`edge: 'right'`), and `dockInsets`
takes the thickness on that axis only.

The rect itself is measured (`getBoundingClientRect`, re-published on `ResizeObserver`), not computed: the panel's
height is its content's, and a constant would be wrong the moment the strip or the footer changed. A box of zero size
publishes nothing rather than a zero strip — an unlaid-out panel must not go quiet until the next resize. It is
withdrawn on close and on unmount, so the page is never left padded beside an empty edge; the unmount path is asserted
separately, because every handler also withdraws and a check made only after `×` would pass without it.

**Opening the studio clears the workspace.** Three full-height columns on a 1280 px window leave the page a sliver, and
an open Inspector would sit *under* the dock — it is fixed to the window's right edge. So opening runs the same gesture
as clicking empty canvas, `closeWorkspacePanels`, which folds the drawer, the Inspector and the pinned Layers panel
through one existing path rather than four flags set here.

The dock wrapper is also `pointer-events-none` with an `auto` card inside, so its 12 px gutter is genuinely empty: a
click there reaches the page rather than a full-height invisible sheet.

### There is no preview inside the panel

There was one: a canvas at the page's ratio, the reader's own content rendered over it by `renderPageModelToCanvas`,
and a margin guide on top. It was the right thing when the studio was a full-screen card and that canvas was the only
view of the ground. Once the draft paints on the real page — at the real zoom, with the reader's real text, frames and
stickers over it, and the workspace's own margin guides already there — it became a second, smaller, *less accurate*
copy of a decision already on screen. Two previews of one decision is a UI that asks to be compared with itself.

Removing it also removed: an offscreen page render per element edit, the data URL for it, a canvas repaint per control
change, and three controls (`Margins`, `Content`) that existed only to drive those.

What took its place is the one thing the page cannot show — *which* motif and palette produced what you are looking at.
A strip above the controls names them, shows the live palette's four colours (including a hand-edited one), and carries
the actions that need no picture: Shuffle, HD, and download the ground as a PNG. The live on/off switch lives on that
strip too, next to the thing it describes; in the header it was a fifth icon competing with Cloud AI and Close over a
340 px row.

### The chrome, and what it stopped doing

The dock is a column of choices, so the chrome is sized for choices rather than for a window:

- **A 54 px header** holding the title, one line of state (`Draft on this page · Apply to keep`), the guide and the ×.
- **Cloud AI is demoted out of the header.** It was a third button beside them — a door to another tool outranking the
  controls of this one. It is not a control of this tool: you reach for it when the ground needs a *subject*, which no
  procedural motif draws. It now sits at the end of the controls, as a sentence ("Need a subject?") for the reader who
  has already decided the motifs are not it.
- **One heading component, one slider component.** Six sections each carried their own copy of the same heading string,
  and three sliders each carried their own copy of label-plus-value; that is how a column drifts a quarter-pixel at a
  time. `SectionTitle` and `SliderRow` make the rhythm a decision rather than six coincidences, and give every slider
  the same always-visible, tabular value.
- **A footer that fits.** The scope pills, `Lock`, `As image` and `Apply backdrop` sit on one row of a 340 px strip, and
  every control on the panel carries a visible `focus-visible` ring — the keyboard path through thirty controls was
  previously unmarked.

### The draft is not in the document

Every control change renders the backdrop at **640 px on the long side** into a canvas and hands it to
`setLiveBackdropPreview` on the context. `PageCanvas` paints it as the page's ground at `zIndex: 0`, under every real
element, and hides the published backdrop it is standing in for — so the reader sees their heading, frames and
stickers over the ground they are choosing.

The draft lives **outside `project`**, and that is the whole design:

| | In the document | As a live preview |
| --- | --- | --- |
| Undo entries while tweaking | one per change | **none** |
| Autosave writes while dragging | one per change, each ~40 kB | **none** |
| Closing without applying | the change stays | **the page reverts** |

### One frame per frame, and no encoding

The render is scheduled on `requestAnimationFrame` and any pending frame is cancelled first, so a drag produces at most
one render per painted frame however fast the pointer moves.

The first version returned a `toDataURL('image/webp')` and measured **35 ms a frame**: 7 ms of painting, **22 ms of
encoder**, and the rest base64. That cannot hold 60 fps no matter how cheap the painting gets. The canvas is now handed
over as-is and drawn directly onto the page — nothing to encode, nothing to decode. Measured after the change:

| | median |
| --- | --- |
| canvas handoff (what ships) | **8.0 ms** |
| the same frame, encoded | 34.8 ms |
| handoff at grain 60 | 8.6 ms |
| handoff on a tabloid page | 8.9 ms |

A `<canvas>` cannot be a React child — React would have to adopt an element the studio owns — so `LiveBackdropCanvas`
mounts it into a host div. Its buffer is 640 px while its display size is the page's; that asymmetry is what makes a
frame cheap without the preview lying about the composition.

### Apply keeps it, everything else reverts

- **Apply** renders at full resolution (`resolveBackdropSize`, honouring `hdPrint`), commits through
  `applyImageBackdrop` — one undo step, locked, replace-never-stack, `'active' | 'all'` — clears the draft and closes.
- **`×`, Escape, Cloud AI** go through one `closeStudio`, which clears the draft and closes. Three exits that each had
  to remember to clear would eventually be four.
- **Unmount** clears it too, for the paths that bypass every handler — a route change, a tab switch, an error boundary.

## The preview is scheduled on a frame, and handed over as pixels

The paint used to be an effect that ran after the commit; it moved into a ref callback so a control and its pixels
landed in the same commit. That was right for a canvas inside the panel, which React owned and re-rendered. It is wrong
for this design, where the pixels are drawn on *another* component's page: the draft is context state, so the frame that
sets it is a render, and painting during that render's commit would be a render-phase side effect in a component that
does not own the surface being painted.

So the loop is `requestAnimationFrame`, and the frame is doing two jobs at once:

- **it coalesces.** A drag emits pointer events faster than the browser can paint; cancel-and-reschedule means one
  render per *painted* frame, bounded by the refresh rate rather than by how fast the pointer moves.
- **it defers.** The draft arrives a frame after the input, which nobody can see, and never inside a commit.

What must not be deferred is the *handoff*. The preview is not a data URL: `renderBackdropPreviewCanvas` returns a real
canvas at 640 px on the long side, `setLiveBackdropPreview` stores it, and `PageCanvas` mounts it into a host div. An
encode per frame measured 22 ms of the 35 ms a frame; handing the canvas over measured **8 ms**. A `<canvas>` cannot be
a React child — React would have to adopt an element the studio owns — so `LiveBackdropCanvas` mounts it imperatively
and clears the host on unmount.

One detail that had to be got right and is now gated: a canvas is a *replaced* element, so its CSS box is its intrinsic
size — the 640 px buffer, not the page. Without `h-full w-full` on the canvas the draft covers a 640 px box in the
corner of an 1123 px page. The buffer being smaller than the display is the whole point; the display being smaller than
the page is the bug.

## Applying: why it does not close

Apply raises a **toast** and leaves the studio open. Both halves of that are deliberate.

The studio stays because **the live preview is the loop**. The old `Set BG` closed the generator, because the
generator's own surface showed you a 768 px square, not your page — closing was the only way to find out what you
had done. Here the page is already on screen at its true proportions, so a close would interrupt the very thing the
preview exists for: try a motif, look, try another. Applying again replaces the backdrop rather than stacking one,
so iterating is safe.

What *was* wrong was the confirmation. It used to be a line in the footer — inside the card, describing something
behind the card — and the first fix attempt (the app's `notify.notice`) would have been worse: that is a `z-[300]`
`role="alertdialog"` with a scrim and an OK button, i.e. a dialog to dismiss a message nobody asked a question about.
So `NotifyProvider` gained a third shape, `notify.toast`:

| | `confirm` | `notice` | `toast` |
|---|---|---|---|
| asks a question | yes | no | no |
| waits for an answer | yes | **yes** | **no** |
| takes the top layer | yes | yes | yes |
| takes focus | yes | yes | **never** |
| dims the page | yes | yes | **no** — `pointer-events-none` |
| leaves on its own | no | no | **yes**, ~3.2 s |

A toast is `aria-live="polite"`, has no button, and is replaced rather than stacked when a second one arrives. The
provider owns it, so a receipt survives the component that raised it — which matters for the hand-off to Cloud AI.

## The two doors into it

- **Tools → Backdrop Studio** — the primary route.
- **AI Image Generator → Options → "No connection?"** — one line and a button, for the reader who got there first.
  It closes the generator before opening the studio; two `z-50` overlays with independent Escape listeners is how a
  reader ends up pressing Escape three times to get back to their page.

`Set BG` in the generator's result tray now goes through the same `applyImageBackdrop` helper, so it inherits the
lock and the replace rule instead of writing its own unlocked, stacking element.

## Gates

`npm run check:backdrop-studio` (142) asserts the engine's contracts and exercises `applyBackdropToPages` directly:
one page under `active`, every page under `all`, each page's own geometry, the lock default, the replace rule, and
the photograph-is-not-a-backdrop case. Each rule was mutation-tested — breaking it fails the check by name.

`scripts/probe-backdrop-studio.mjs` (81) runs the modal in jsdom against a **recording** 2D context, so it can tell
"drew a backdrop" from "drew nothing": it asserts the painter issued real drawing calls, filled the canvas edge to
edge, used the palette it was handed, sized the preview to the page's aspect rather than a square, passed the
chosen scope and lock through to the context action, and raised a receipt — while the studio stayed open. It also holds the dock: the reserved rect is the panel's own box (not a
constant), its edge is declared, the workspace is asked to fold on open, and the reservation is withdrawn on close
*and* on unmount.

`scripts/probe-notify.mjs` (20) drives the notification provider itself and holds the two shapes apart: a toast
renders without taking focus or blocking the page, leaves on its own, and is replaced rather than stacked; a notice
is still a dialog that waits for OK and gives focus back.

## Not done, and why

- **Seamless tiling** — one render covers one page. A repeat mode is a different feature with a different engine.
- **Backdrop from a cloud image** — the generator's `Set BG` covers it; a model is not needed to make a ground.
- **Re-opening a saved backdrop to edit it** — the motif and seed are stored on the element, so it is possible; it is
  not built.
