# The UI on a big screen

**Status:** built, revision 2 — decisions answered (Auto + override · capped at 125 % · chrome only, the
artwork keeps its size).

## The problem

The shell is drawn in CSS pixels, tuned against a ~1440 × 900 window: an 11 px status bar, a 46 px rail, a
26 px popover trigger, a 34 px sheet bar. On a 27" 2560-wide monitor at 100 % those numbers are the same
*screen* size they always were — which is the problem. A 1440-wide layout on a 2560-wide screen leaves the
extra 1,120 px to the canvas, and every label, icon and hit target shrinks to about 56 % of its apparent
size on the designer's monitor. A 4K panel at 100 % is worse. The person resizes the browser to 125 % by
hand, which also zooms the artwork.

Nothing in the app compensates. There is no root font-size to lean on either: the tokens are Tailwind
arbitrary values in px (`text-[11px]`, `h-[34px]`), so `rem`-based scaling would only move the handful of
default utilities and leave the rest fixed. The unit that has to change is the CSS pixel itself.

## The mechanism

One number, `--sp-ui-scale`, set on `:root`:

```css
html { zoom: var(--sp-ui-scale, 1); }
#app-shell { width: calc(100vw / var(--sp-ui-scale, 1)); height: calc(100vh / var(--sp-ui-scale, 1)); }
```

`zoom` is the only unit that scales *and re-lays out* — the shell sees a smaller CSS viewport and lays
itself out for it, which is exactly what we want: a 1440-wide layout on a 2560 monitor at 1.25 becomes a
2048-wide layout, so the chrome keeps its proportions and the canvas gets a wider viewport rather than a
fatter margin. (`transform: scale` would paint a scaled copy of a 2560-wide layout, so the rail would
still be 46 px of a 2560-wide design — bigger, but wrong proportions.)

The viewport arithmetic: `100vw`/`100vh` are *not* scaled by zoom, so the shell divides by the scale to
occupy exactly the window. Media queries and `window.innerWidth` keep reporting real CSS pixels, which is
what the compact-width breakpoints already assume.

### The one seam that has to be handled

Inside a scaled shell, `getBoundingClientRect()` reports **scaled** pixels while `scrollLeft`,
`clientWidth` and `offsetWidth` report **layout** pixels. Every place that measures a rect and then feeds
a length to a scroll API has to divide by the scale — and every place that compares two rects is fine,
because both are scaled.

Rather than trust a browser's zoom semantics, `uiScale()` measures the live factor:

```
rect.width / offsetWidth   on the shell  →  1.25 when scaling is in effect, 1 when it is not
```

Three call sites convert rect pixels into scroll pixels, and all three get the division:

| where | what |
| --- | --- |
| `CanvasArea.fitBesidePanel` | the offset from the usable-area centre to the scroll container's centre |
| `PublisherContext.centreActivePage` | the half-panel nudge after `scrollIntoView` |
| (`zoomFit`'s nudge goes through `centreActivePage`) | — |

Nothing else mixes the two spaces: the pinned panel clamps against a rect and positions with `fixed`
pixels (both scaled), the canvas's own drag maths uses `clientX` against rects (both scaled), and
`--sp-zoom` painting is inside the same space as the paper.

## Where the number comes from

`Auto` by default, with an explicit override, in **Settings ▸ Appearance** — the same card that holds the
theme switcher, because it is the same kind of preference.

| viewport width | scale |
| --- | --- |
| under 1600 | 100 % |
| 1600–1919 | 110 % |
| 1920–2559 | 125 % |
| 2560 and up | 150 % |

Two guards:

* **Short windows stay at 100 %.** A 2560 × 720 ultrawide strip has the width of a big monitor and the
  height of a small one; scaling it to 150 % would leave the canvas 480 px tall. Below 760 px of height,
  Auto picks the next step down.
* **Auto is a default, not a verdict.** A 4K monitor already running at 200 % OS scaling presents a 1920 px
  CSS viewport — Auto will say 125 % there, which is too big for a screen that has already compensated.
  The override exists for exactly that; the control names the detected size so the choice is informed
  ("1920 × 1080 detected — Auto: 125 %").

The preference persists in `localStorage` next to the theme, and a `matchMedia('(min-width: …)')` listener
re-resolves Auto on resize, so docking a laptop and dragging the window between screens does not need a
reload.

## What scales, and what does not

* **Everything in the shell scales**: rail, top bar, status bar, sheet bar, drawers, Inspector, popovers,
  the pinned Layers panel, the canvas chrome (artboard names, the action column, size lines).
* **The canvas keeps its own semantics**: the paper is still drawn at `zoom × page size` in layout pixels,
  and the viewport it fits into is now the *scaled* viewport, so the paper's apparent size grows with
  everything else. `Fit` still means "fits the window", which is what it should mean at any scale.
* **Pointer maths is untouched**: `clientX`/`clientY` are screen pixels, the rects they are measured
  against are scaled pixels, and the `/ zoom` that follows is layout pixels — the same two-step it has
  always done.
* **Snapping thresholds** that are written in px (6 px of slack, `EDGE_SLACK = 64`) become 7.5 and 80
  *screen* pixels at 1.25. That is the point of scaling, and they stay one number in the source.
* **The rulers keep their pointer maths and lose their layout maths.** Tick positions are design units turned
  into layout pixels, so they take the divided scale (`layoutScale={1 / uiScale}`); the click-to-add-a-guide
  conversion stays `clientX / zoom`, because a pointer delta is a screen distance and a design unit's screen
  size has not changed. `unitScale` in `CanvasArea` (`zoom / uiScale`) is the same number for the pasteboard
  positions, the snap guides and the drag compensation that keeps a carried paper under the cursor.
* **Single view's room is divided too.** That padding is layout pixels, and the occlusion it answers is
  measured in visual ones — `panelRoom.right / uiScale`, or the page would be shoved 25 % further than the
  panel is wide.

## Build

| phase | what |
| --- | --- |
| S1 | `src/utils/uiScale.ts`: `UI_SCALE_STEPS`, `resolveUiScale(preference, viewport)`, `readUiScalePreference`/`writeUiScalePreference`, `uiScale()` (the live measurement). Pure except the last two lines. |
| S2 | `useUiScale()` in `src/hooks/`: resolves on mount and on resize, writes `--sp-ui-scale` on `documentElement`; `index.css` gets the `zoom` rule and the shell sizing; `App.tsx`'s `w-screen h-screen` becomes the shell's compensated box. |
| S3 | Settings ▸ Appearance: **Display scale** as a five-way segmented control (`Auto · 100 · 110 · 125 · 150`) with the detected size underneath. |
| S4 | The three scroll divisions, and `fitScaleFor`-style checks re-run at 1.25 to prove the fit still lands the page in the free area. |
| S5 | `scripts/check-ui-scale.mjs` (mapping, monotonicity, clamps, persistence key), a `zoom` row in `scripts/check-browser-floor.mjs`, affordance row, `docs/display-scale.md` is this file, README line. |

## Risks

* **Browser zoom semantics.** `zoom` has been in Chrome and Safari for ever and in Firefox since 126 (our
  floor is 128). Chrome's *standardised* zoom landed in 128, so 112–127 behave differently around
  computed styles. The mobile-safe answer is the runtime measurement above, which is right under both.
* **`position: fixed` inside a zoomed shell.** The pinned panels and popovers portal to `document.body`,
  outside the shell — their `fixed` coordinates are viewport pixels and their measured rects are scaled
  pixels, so a panel that positions itself from a rect would be off by the factor. Fix: portal into the
  shell, so they live in the same space as the rect they clamp to.
* **A scaled canvas is a slower canvas** on weak GPUs (more device pixels per layout pixel). The floor is
  unchanged, but 150 % on a 4K screen is 1.35× the pixels of 100 %; the tier table in
  `docs/requirements.md` already warns about 4K.
* **This sandbox has no browser**, so the seam is reasoned, measured at runtime and checked at 1.25 in the
  geometry suite — not observed. The failure mode is loud (the fit lands the page half a panel off), so one
  look on the real monitor settles it.

## Decisions

| question | answer | what it means in code |
| --- | --- | --- |
| Who chooses? | **Auto, plus an override** | `resolveUiScale(preference, viewport)`; Auto is the default and a stored 100 / 110 / 125 wins. Four-way control in Settings ▸ Appearance, with the detected window beside it. |
| How far? | **Cap at 125 %** | `UI_SCALE_STEPS = [1, 1.1, 1.25]`; nothing above 1.25 exists, so the seam work is bounded by a factor of 1.25. |
| Does the canvas scale? | **Chrome only — the paper keeps its size** | The shell is zoomed, so the canvas paints `--sp-zoom` **divided** by the scale: a page at 76 % is still 76 % of its design size on screen, and only the room around it grows. |

## As built

| phase | built as | where |
| --- | --- | --- |
| S1 | `resolveUiScale`, the steps, the preference store, and — the important one — `liveUiScale()`, which measures `rect.width / offsetWidth` on `#root` instead of trusting a browser's zoom semantics | `src/utils/uiScale.ts` |
| S2 | `useUiScaleRunner()` at the top of the tree: resolves from the preference and the window, writes `--sp-ui-scale` on `documentElement`, re-runs on resize and on a preference change event. CSS carries media-query defaults matching Auto, so the first paint is already right | `src/hooks/useUiScale.ts`, `src/index.css`, `src/App.tsx` |
| S3 | **Display scale** in Settings ▸ Appearance: Auto / 100 / 110 / 125, the detected window and applied percentage beside it | `src/components/workspace/DesignerSettingsPanel.tsx` |
| S4 | The seam: `toLayoutPx`/`toLayoutRect` at every place a measured rect becomes a scroll offset or a `fixed` coordinate — the canvas open-fit, `centreActivePage`, the pinned panel, the two floating menus, the layer row menu, the group colour menu | `src/components/canvas/CanvasArea.tsx`, `src/context/PublisherContext.tsx`, `src/components/common/*`, `src/components/sidebar/*` |
| S5 | `npm run check:scale` (24 checks: the table, the guards, the cap, the preference's patience), a `CSS zoom` row in the floor gate, affordance row `ui-scale`, README | `scripts/check-ui-scale.mjs`, `scripts/check-browser-floor.mjs` |

**Four things the build settled.**

1. **The paper had to be divided, not multiplied.** Scaling the shell is one line; keeping the artwork out
   of it is the line that matters — every place that paints `--sp-zoom` (the container style, `useLiveZoom`'s
   painter, the pinch anchor maths) now divides by the live factor, so the fit still means "fits the window"
   and 100 % still means "design size".
2. **Zoom creates a second pixel space, and it is contagious.** Rects are visual, `scrollLeft`/`offsetWidth`
   are layout. Every conversion is one function (`toLayoutPx`) at four kinds of call site, and the clamp maths
   in the floating menus had to scale their own assumed sizes *up* before comparing them with
   `window.innerWidth`, which stays visual.
3. **The pinned panel clamps in layout pixels.** Its own 264 px width is layout, so the workspace rect is
   converted *before* `computePinnedRect` — otherwise the panel would be right by its width times the factor
   minus one, which is exactly the kind of "nearly right" that looks broken.
4. **Print resets the scale.** A print is laid out in millimetres; inheriting a 1.25 zoom would have printed
   the chrome a quarter larger. `@media print { html { zoom: 1 !important } }`.

5. **The canvas needed a second scale name, not a second design.** `unitScale = zoom / uiScale` is now the
   one conversion for anything the canvas positions in layout pixels (papers on the pasteboard, snap guides,
   the add-artboard button, the drag compensation, the rulers). Everything that was `* zoom` used to mean
   "design units → layout pixels"; at scale 1 nothing changed, and at 1.25 there is exactly one line to read.

**Still the one thing a sandbox cannot see.** Whether the two pixel spaces agree on a real engine — the
measurement in (1) is designed to be right either way, and the failure mode is loud (a page half a panel off
centre, or a menu beside its trigger), so the first look on the 2560-wide monitor settles it.
