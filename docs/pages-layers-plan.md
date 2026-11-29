# Layers is a pinned popover; Pages owns the drawer

**Status:** revision 3, **P1, P2 and P3 built.** The layer list exists exactly once, in the pinned panel;
the drawer is `Pages` alone. Supersedes revisions 1–2 (drawer split, then right-column stack).

**What P2 shipped:** `layers` drawer id → `pages` (`studioDrawers.ts`), rail label `Pages` with a
`Files` glyph, the `Pages | Layers` segmented header replaced by a plain `PAGES` title plus the 40 px
add-page button, the drawer's 486-line layer block and all of its state deleted (`PageThumbnails`
1395 → 752 lines, net −643), `onCollapse` and the `isLeftPanelOpen` sync re-pointed at `pages`, the panel's
duplicate **Master** toggle removed (master page is a document job and stays in Pages), and three
affordance rows re-surfaced from `Layers drawer` to `Pages drawer`. Bundle: 622.2 kB → 608.1 kB raw.

**What P1 actually shipped:** `popoverTokens.ts`, `pinnedRect.ts` (the pure clamp), `PinnedPanel.tsx`,
`LayersPanel.tsx` + `layersModel.ts`, `LayersPopover.tsx` (trigger + panel), `isLayersPanelOpen` /
`isLayersPanelCollapsed` in the context persisted as `studiopress_layers_open`, and three affordance
rows. Numbers as built: **264 px** wide, anchored **56 px above the workspace floor** so the canvas
pill stays usable, `max-height = workspace − 56 − 96` so it never reaches the centred selection bar,
`12 px` from the right edge, header 36 px, rows 40 px, filmstrip chips 32 × 44 px.
**Question:** a designer spends their minutes in layers and only glances at pages. Where should the
layer list live, and how do the two stop sharing one panel?

---

## 1. Revision log, so the discarded shapes are not re-proposed

| rev | shape | why it was dropped |
| --- | --- | --- |
| 1 | Two sibling drawers on the rail (`Layers`, `Pages`) | Spends a rail slot on a surface used twice a session. |
| 1 | One drawer, `Pages` as a drill-down behind the filmstrip's `⋯` | Pages becomes a menu item; discoverability is carried entirely by a `⋯`. |
| 2 | `Layers` stacked under the Inspector in the right column | Costs the Inspector half its height, every second, whether or not you are editing layers. |
| 2 | `Layers` as a floating draggable card on desktop | The most-touched surface in the least stable container: no home, it moves. |
| **3** | **`Layers` as a *pinned* popover from the sheet bar; rail becomes Pages alone** | **Accepted.** Always one tap away, never eats layout width or Inspector height, and it holds its position until closed. |

## 2. The decision

> **Pages owns the drawer. Layers owns a popover that stays open until you close it — opened from a
> `Layers` button in the sheet bar, immediately before `Templates`.**

1. **One trigger.** `DocumentTabsBar` gains a `Layers` button to the left of the existing `Templates`
   shortcut, same 20 px chrome, `Layers` glyph, and a count badge (`12`). Pressing it toggles the
   panel; the button stays tinted while the panel is open.
2. **Pinned, not dismissible.** The panel is a *non-modal* floating surface: clicks on artwork, on
   chrome and on the panel itself, selection changes, page switches, view-mode changes, drawer toggles,
   document-tab switches and scrolling all leave it open. What closes it: its own `✕`, the trigger
   again, `Escape`, leaving the editor (Home, or a full-screen modal), and — added later, by request —
   a click on **empty canvas**, which folds the drawer and the Inspector with it
   (`closeWorkspacePanels`, see `docs/design-taste.md` § "Empty canvas is the give-me-the-page
   gesture"). This is the whole point of the change — the panel used to be dismissed by everything,
   and the surviving dismissal is the one a person asks for.
3. **It adjusts, it never overlaps.** The panel is clamped to the **work area** (rail → right column,
   top bar → sheet bar). When the Inspector opens or the drawer changes width, the panel re-lays-out
   inside the remaining space instead of covering the Inspector. §4.
4. **The rail becomes Pages.** The `layers` drawer id is deleted; the drawer is `Pages` alone (list,
   spreads, print pairs, booklet maths, drag-reorder, rename, master-page footer). The in-panel
   `Pages | Layers` switch, its `sidebarTab` state and its "press the active tab to hide" gesture all go.
5. **Layers keeps a filmstrip at its head.** One row, 52 px, capped regardless of page count: tap to
   switch, `+` to add, long-press for duplicate/delete. Switching pages never costs a drawer visit,
   and page *structure* never appears here.

### Why this beats the earlier shapes

The panel now costs **zero layout width and zero Inspector height** — the two resources revisions 1
and 2 were fighting over — and it is still a single tap from the sheet bar, which is where a designer's
cursor already is when they switch documents or pages. What it costs instead is **occlusion**, and
occlusion is the one cost a pinned panel can make cheap: fixed width, corner-hugging, collapsible.

## 3. Anatomy

```
                                        ┌ Layers 12 ✕ ┐   ← 28 px header, drag-free
                                        │ [1][2][3][+]│   ← filmstrip, 52 px
                                        │ [search…]   │
                                        │ ▸ Header 👁🔒│   ← 40 px rows
                                        │ ▸ Group ·3  │
                                        │ ▸ Logo      │
                                        │ Master page │   ← unchanged footer
                                        └─────────────┘
┌────┬──────────────┬──────────────────────────────┬──────────────┐
│rail│ Pages drawer │            canvas            │  Inspector   │
└────┴──────────────┴──────────────────────────────┴──────────────┘
│ Sheet 1 │ Sheet 2 │ +                       [ Layers ] [Templates] │
```

| item | value |
| --- | --- |
| width | **264 px** fixed (min 232, max 300); no resize handle in v1 |
| height | content-sized to `min(460, workArea.height − 24)`, list scrolls |
| position | right edge aligned with the **work area's** right edge − 12, bottom 12 above the sheet bar; flips left if that would cross the drawer |
| header | 28 px: title, count, `✕` (44 px hit area, visually 24) |
| rows | 40 px, 12 px text, always-visible eye/lock, 44 px targets |
| radius / shadow | 11 px / `0 -6px 24px rgba(28,44,58,0.14)` — the same tokens as `ToolbarPopover` |
| collapsed | 44 px chip at the same anchor: `Layers 12 ⌃` |

## 4. The clamp rule (what "adjust within the workspace" means)

```
workArea = { left: rail+w?? → right column left edge, top: top bar bottom + 12,
             bottom: sheet bar top − 12 }            // measured, never assumed
panel.right  = min(workArea.right, trigger.right) − 12
panel.left   = clamp(panel.right − 264, workArea.left + 12, …)
panel.height = clamp(contentHeight, 240, workArea.bottom − workArea.top)
```

Recomputed on: window resize, `isRightPanelOpen`, `studiopress_right_panel_width` drags,
`isLeftPanelOpen`, sheet-bar wrapping, and viewport crossing 1024 px. **Never** on selection or
document changes — that is what makes the panel feel bolted down rather than jumpy.

* **< 1024 px** (the right column already overlays the canvas there): the popover becomes a
  **bottom-anchored sheet**, 60 % of the work area's height, full width minus 24 px. Same component,
  same pinned rules, no second implementation — the clamp function simply returns a different rect.
* **Instrumentation for the gate:** a `data-layers-panel` attribute carrying its rect, so
  `check:layers` can assert the rect is inside the work area and does not intersect the Inspector.

## 5. Artboard mode: it adopts the card

In `viewMode === 'artboard'` the header gains a card chip with the same vocabulary the canvas prints
on each card (`P2 · Letter`), and **Follow selection** defaults on: selecting an element that sits on
another card makes that card the active page, so the list is always about what you just touched.

The panel does **not** move and does not re-anchor to the card. Position stability is what makes it
hittable; the contents are what make it contextual.

## 6. Technical shape

| file | role |
| --- | --- |
| `src/components/sidebar/LayersPanel.tsx` *(new)* | the body only: filmstrip, search, filter chips, selection bar, rows, master footer. Extracted from `PageThumbnails` (~450 lines, no behaviour change). |
| `src/components/common/PinnedPanel.tsx` *(new)* | portal, `position: fixed`, **no outside-click dismiss**, `Escape` + `✕` + trigger toggle, `role="dialog"` `aria-modal="false"`, clamp props `{ anchorRect, bounds }`, collapse-to-chip. |
| `src/components/common/popoverTokens.ts` *(new)* | the shared class strings (panel, heading, row, switch, badge) lifted out of `ToolbarPopover` so the pinned panel and the toolbar popovers cannot drift. |
| `src/components/workspace/DocumentTabsBar.tsx` | the `Layers` trigger, before `Templates`. |
| `src/components/sidebar/PageThumbnails.tsx` | becomes Pages only: segmented header, `sidebarTab`, layer imports and layer JSX removed. |
| `src/components/workspace/DesignerToolRail.tsx`, `src/constants/studioDrawers.ts` | `layers` id deleted; rail renders Pages. |

State lives in the Publisher context next to `isLeftPanelOpen` / `isRightPanelOpen`:
`isLayersPanelOpen` (persisted as `studiopress_layers_open`) and `isLayersPanelCollapsed` (ephemeral).

## 7. Phases

### P1 — the panel exists, nothing is deleted yet  ✅ built
Build `popoverTokens` + `PinnedPanel` + `LayersPanel`, wire the sheet-bar trigger, pin semantics,
clamp, persistence.
*As built:* the body is a leaner rewrite for a 264 px column (search, filmstrip, 40 px rows, master
footer) rather than a lift of the drawer's 600-line block, which carries group rows, drag state and
two context menus that P3 will re-introduce deliberately. Until P2 there are therefore **two layer
lists** on screen — the drawer's and the panel's — and that duplication is the one thing P2 exists to
delete.
**Gate:** canvas click / selection / page switch / view mode / drawer toggle all leave it open;
`Escape`, `✕`, trigger toggle close it; a modal open closes it; rect stays inside the work area with
the Inspector open at 288 and at 440.

### P2 — the move, in one commit  ✅ built
`PageThumbnails` loses the switch and every layer row; rail entry becomes `Pages`; `layers` drawer id
deleted; `LayersPanel` mounted in the pinned panel; `sidebarTab` removed.
**Gate:** rail has no layer destination; `LayersPanel` has exactly one importer; no layer control
exists in Pages and no page-structure control exists in the panel; `npm run check` green including
`check:affordances` re-pointed rows.
*As built:* all four hold. `LayersPanel` has one importer (`LayersPopover`); the filmstrip in the panel
switches and adds pages, and that is the only page verb on that side — spreads, booklet, reorder and
rename stayed in Pages; master page stayed in Pages and its duplicate button in the panel was deleted.

### P3 — layer routines  ✅ built
Multi-select (Shift range, Cmd/Ctrl toggle), selection bar at ≥ 2, row context menu, drag reorder,
`Ctrl+G` / `Ctrl+]` parity with the canvas — same handlers, so panel and canvas cannot disagree.
**Gate:** group / reorder / hide / lock / delete are reachable without touching the canvas.

*As built:* the action bar carries six targets at ≥ 2 selected (group, ungroup, front, back,
duplicate, delete) — one line, 32 px each, between the search and the list, so the list never moves by
more than a row. The row menu is deliberately **eight** items, not twelve: z-order belongs to the bar
and the keyboard, and a taller menu would be taller than the panel it belongs to.
`Ctrl+]` / `Ctrl+[` (with `Shift` to jump to an end) were added to `PageCanvas`'s handler, so the
panel and the canvas share one implementation instead of agreeing by accident, and the cheatsheet
(`?`) lists them. Press-and-hold opens the row menu on touch — a finger has no right-click, and a
long-press *lift* would have competed with scrolling the list.

### P4 — touch, asset economics, checks
48 px filmstrip thumbs (≥ 44 px tap), chip collapse, `scripts/check-layers.mjs` asserting the trigger
sits before `Templates`, the panel has no outside-click handler, the rail has no `layers` id, and the
clamp math is a pure function with a unit test. Affordance rows: `layers-popover-trigger`,
`layers-popover-pinned`, `layers-collapse`, `page-filmstrip`.

## 7b. Group folders (shipped with P3)

Dragging a layer **onto** another layer makes a folder, because that is the gesture people already use
to stack things — and because "group these two" is the most common arrangement and it should not need
the selection bar first.

| interaction | result |
| --- | --- |
| drop on the **middle** of a layer row | both layers become one folder |
| drop on the **top / bottom edge** of a row | reorder, as before |
| drop on a **folder row** | the layer joins that folder |
| drag a member of an existing group | the whole group comes with it (a drag never tears a group apart) |
| double-click the folder name | rename (also `F2`) |
| click the swatch | eight label colours — no free-form picker |
| `Ctrl+G` on a selection | the same folder, named and coloured for you |
| ungroup | the folder is deleted with its last member; no orphan names |

Names and colours live on the document (`project.elementGroups`) rather than on a page, so a duplicated
page keeps its folders' names, and a group spanning master and page elements has one identity. Documents
saved before folders existed have no metadata and fall back to *Group* in the default violet.

The colours are a closed palette of eight because a folder colour is a **label**, not a design colour:
it has to survive being drawn as a 12 px glyph and a 2 px rule beside member rows, and stay
distinguishable from the other seven. A hue wheel would let two folders land on the same olive.

Chevron collapses a folder; member rows carry a left rule in the folder's colour, so a folder's extent
is visible without reading its name.

## 8. Risks and the mitigations already decided

| risk | mitigation |
| --- | --- |
| Occludes the artwork | 264 px, hugs the right edge over empty pasteboard, collapses to a 44 px chip, one tap to close. |
| Feels like a stray popover that forgot to close | It is anchored to a persistent button that stays tinted, has a header with `✕`, and collapses rather than vanishing. |
| Two layer lists drift | Exactly one importer of `LayersPanel`; the drawer's Layers tab is deleted, not hidden. |
| Popover clipped by an overflow ancestor | `position: fixed` in a portal — the pill lesson in `docs/design-taste.md`. |
| Pages becomes hard to find after losing its filmstrip neighbour | It keeps its rail entry; the panel's filmstrip covers the glance, not the structure. |

## 9. What not to do

* **Do not put Layers back in a drawer or a column.** That is revisions 1 and 2.
* **Do not let the panel dismiss on outside click.** If it does, it is just a bigger `ToolbarPopover`
  and the problem returns.
* **Do not move the panel when the selection or page changes.** Clamp on layout change only.
* **Do not duplicate layer controls in Pages** to "keep them handy".
* **Do not give the panel a resize handle in v1.** One width, clamped; revisit after use.

## 10. See also

* `docs/pages-layers-plan.md` §1 for the frequency table this rests on.
* `docs/sidebar-ia-plan.md` — the rail's IA, and where `layers` was added.
* `docs/design-taste.md` — popover chrome, overflow, and "one UI per widget class".
