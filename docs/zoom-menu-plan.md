# A zoom menu, not a zoom field

**Status:** built, revision 2 — the three decisions are answered (drop typed entry · drop the fit icon ·
Fill covers). What a check can hold is held; the popover's feel wants eyes.

## The ask

Clicking the zoom percentage in the status bar should open a list of preset zoom levels, the way Canva
does: `300% 200% 125% 100% 75% 50% 25%`, a hairline, then `Fit ✓` and `Fill`. Today that click turns
the number into a text field instead.

## What it was

The status bar's right cluster is five controls wide:

| | | |
| --- | --- | --- |
| `⤢` | `zoomFit()` — one click, fits the page in the window | `Maximize`, 12 px |
| `−` `⯇━━━⯈` `+` | `zoomOut` / `setZoom` on a range input / `zoomIn`, 10 points a click, 20 %–300 % | slider hidden on compact widths |
| `54 %` | click → inline `<input>`, `title="Click to type a zoom level"`; `Enter` commits, `Escape` cancels | `zoomDraft` state in `StatusBar` |
| `👁 2 ⌃` | `DisplayPopover` — the overlays, a `ToolbarPopover` | shared menu shell |
| `⌨` | shortcuts | |

So the number is the *only* control that opens nothing, and the values you actually want — 50 %, 100 %,
fit — are either typed by hand or a slider drag away. The field also throws away the one thing a menu
gets for free: showing you where you are.

`MIN_ZOOM` is 0.2 and `MAX_ZOOM` is 3.0 (`src/constants/artboard.ts`), so Canva's `10 %` row has no
equivalent here; `25 %` is the lowest preset that the canvas will actually hold.

## Proposal

The percentage becomes the trigger of a menu — the same card, rows and tokens every other floating menu
in the app uses (`popoverTokens.ts`, `ToolbarPopover`), opening upward and right-aligned above the
status bar:

```
┌──────────────┐
│ 300%         │
│ 200%         │
│ 125%         │
│ 100%         │
│  75%         │
│  50%         │
│  25%         │       ← tick on the one the view is exactly at
├──────────────┤
│ Fit        ✓ │       ← ticks when the current zoom *is* the fit
│ Fill         │
└──────────────┘
```

* **Rows are 40 px and full-bleed** — the tokens' furniture, unchanged. The panel is as wide as its
  widest row, not 148 px of empty card.
* **The trigger always reads the true zoom**, including values that are not presets (`54%`), and keeps
  the `⌃` every other menu trigger has.
* **Fit and Fill tick themselves.** Fit compares the current zoom against `fitZoomFor()` over the
  usable rect — the same function the `⤢` button, the initial fit and the Layers-open fit use, so a
  ticked Fit with Layers open means "fitted beside the panel". Fill is the cover equivalent:
  `max(usableW / pageW, usableH / pageH)`, clamped to 20 %–300 %.
* **A preset is a check row** (choosing it closes the menu); the menu is not a switch panel.

### What it replaces

`⤢` and the percentage do the same job at different granularity. Once `Fit` is a row with a tick in the
menu, a permanent fit icon in the rail is a second copy of one choice — the thing that was removed from
the canvas pill in task 119. The proposal is to drop it and let the menu own the named levels, keeping
`−` / slider / `+` for continuous adjustment.

### Build

| phase | what |
| --- | --- |
| Z1 | `ToolbarPopover` grows two optional props — `triggerLabel` (text beside the icon) and a `separator` flag on an item for the hairline. Nothing else changes where they are unused. |
| Z2 | `src/components/statusbar/ZoomMenu.tsx`: the preset list, tick logic, Fit and Fill. `StatusBar` swaps `zoomDraft` + the `⤢` button for it. `zoom100` (already in the context, currently unused) becomes the `100%` row. |
| Z3 | Checks in `scripts/check-canvas-fit.mjs` (rows descending, every row inside 20 %–300 %, fit = `min`, fill = `max` clamped, tick tolerance), an affordance row, README line, `docs/artboard-actions-plan.md` §13 cross-reference. |

### Risks

* **The menu must not be clipped.** The status bar is not an `overflow` container and `ToolbarPopover`
  already right-aligns with `bottom-full`; the widest row is `Fit`, so the panel stays ~120 px wide.
* **The slider and a tick disagree by rounding.** A slider stops on whole percentages; the tick
  tolerance is 0.5 %, so `50 %` ticks from the menu *and* from the slider.
* **Touch.** 40 px rows are the accepted compromise (the `popoverTokens` note); the trigger grows to
  the same 26 → 40 px hit area on coarse pointers, like the other status-bar popovers.
* **Losing typed entry** is a real loss for anyone who types `33%`. That is decision 1.

## Decisions

| question | answer | what it means in code |
| --- | --- | --- |
| Typed entry? | **Dropped** | `zoomDraft`, the inline `<input>` and `commitZoomDraft` are gone from `StatusBar`. The list is levels, Fit and Fill — one click each, nothing to type, nothing to remember. |
| The rail? | **`⤢` dropped, `−`/slider/`+` stay** | Fit is a row with a tick; a permanent fit icon beside it was a second copy of one choice. Stepping and dragging keep the rail, which is what a mouse wants and a menu cannot give. |
| Fill? | **Cover** | `fillScaleFor` = `max(usableW / pageW, usableH / pageH)`, clamped 20 %–300 %; the overflowing edge is the crop. |

## As built

| phase | built as | where |
| --- | --- | --- |
| Z1 | `ToolbarPopover` grew `triggerLabel` (a readout instead of a glyph) and `separator` on an item (the hairline above Fit) — two optional props, so the Display popover and the canvas pill are untouched | `src/components/common/ToolbarPopover.tsx` |
| Z2 | `ZoomMenu`: `ZOOM_PRESETS` rows, Fit, Fill, ticks; the status bar mounts it where the number was | `src/components/statusbar/ZoomMenu.tsx`, `src/constants/artboard.ts` |
| Z3 | `zoomFill` in the context (cover scale + centre), `zoomFit` and the ticks now read one measurement | `src/context/PublisherContext.tsx`, `src/utils/canvasFit.ts` |
| Z4 | 13 more `check:fit` assertions (levels in range and ordered, Fit = the button's fit, Fill = cover and clamped, tick vs 2 dp), the `zoom` affordance row rewritten, README | `scripts/check-canvas-fit.mjs`, `src/constants/designerAffordances.ts` |

**Three things the build settled.**

1. **`canvasFit.ts` is the policy, `canvasInsets.ts` the arithmetic.** The menu ticks by asking what
   `Fit` *would* do; the button clicks by asking the same question. Both call `fitScaleFor`, both start
   from `measureUsableViewport()` — which subtracts exactly the occlusion the Layers panel publishes —
   so the tick cannot claim fit while the button fits somewhere else.
2. **Centring is `scrollIntoView` plus half the panel,** not new geometry: fit and fill both end with
   `centreActivePage(insets)`, which scrolls the paper to the middle and then by `(right − left) / 2`.
   Fill centres even with nothing covering the canvas, because a cover-scaled page is bigger than the
   window by definition.
3. **A preset never ticks while Fit or Fill does.** At a page whose fit happens to be exactly 50 %, both
   rows would be true; the list shows one tick, on the row that explains the number (`Fit`), because two
   ticks in a radio list read as two selections.

4. **The panel is as wide as its widest number.** `ToolbarPopover`'s 148 px floor is for menus of
   sentences; the zoom menu passes `minPanelWidth="min-w-0"` and hugs `300%`, so the card is ~76 px
   instead of a third of the status bar. To keep it from breathing when a tick appears, every check row
   now reserves the tick's 13 px column whether or not it is drawn — a menu that widens by a glyph as
   you move through it is a menu that moves under the pointer.

**Not verified here.** No browser in the sandbox: the popover's placement above the 34 px status bar, the
trigger's width with the chevron at 300 %, and the coarse-pointer height are reasoned from the tokens,
not observed. Everything numeric is checked.
