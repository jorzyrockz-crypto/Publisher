# Publisher → Designer: the ribbon is retired

**Status:** complete. `src/components/ribbon/` no longer exists; the editor has one shell.
**Data:** `src/constants/designerAffordances.ts` — 37 rows, held to the source by `npm run check:affordances`.
**Companion:** [`docs/designer-workspace-plan.md`](designer-workspace-plan.md) is the design study (what a
design-first editor should feel like). This document is the *record*: what the second shell owned, how
each thing got a home, and what was removed.

---

## 0. The end state

```
App
├── TopBar                    (was: QuickAccessToolbar in the ribbon, or the Ribbon itself)
├── DesignerToolRail          (was: PageThumbnails rail + Pages & Layers sidebar)
│   └── drawer: edit · text · media · stock · tools · visuals · collage · brand · layers · view · settings
├── CanvasArea                (unchanged engine; one contextual bar)
├── PropertiesPanel           (unchanged — the Inspector)
├── DocumentTabsBar · StatusBar
└── modals                    (unchanged)
```

The Designer is the default and the only shell. A stored `studiopress_workspace_mode` key is no
longer read: the workspace switch, its settings row and its localStorage key are gone with the ribbon.

## 1. What was Publisher-only, and where it went

Audited command by command while both shells existed. The list never grew: **38 catalogued, one true
gap, zero at the end.**

| | count | what it means |
| --- | --- | --- |
| at parity | 28 | same affordance, one press or one drawer away |
| reachable by another door | 10 | reachable, but not where the ribbon put it |
| still Publisher-only | 0 | — |

`src/constants/designerAffordances.ts` keeps the surviving half of that audit: one row per affordance,
each naming the file and the symbol that proves it is still reachable, plus `surface` (where it is now)
and `origin` (the ribbon surface it replaced). Deleting a control without deciding what happens to it
fails the gate.

### 1.1 The one gap, closed in phase 1: the sticker catalogue

`Insert ▸ Stickers` was ~200 items — vector stickers, vibe packs, certificate seals and the 24-piece
School Kit with its six sub-filters and search — and in the Designer the tile opened the AI-image
modal instead: a stub that *generated* a picture rather than offering the catalogue.

`src/components/common/StickerLibrary.tsx` now owns the grid, the 16 category pills, the search, the
School Kit sub-filters, the missing-art guard and the insertion contract (kit pieces flat, vector
stickers in sticker mode). It had two mounts while both shells lived; the ribbon one is history:

| shell | mount | variant |
| --- | --- | --- |
| Designer | `Visuals ▸ Stickers` | `pane` — 3 columns, fills the drawer, back link to Visuals |
| Publisher (retired) | `Insert ▸ Stickers` dropdown | `dropdown` — 4 columns, own scroll box |

The catalogues could not drift between the shells because there was one implementation of the grid.

### 1.2 Reachable by a different door

Worth knowing for support, and for anyone re-reading the audit:

| affordance | old ribbon home | where it is now |
| --- | --- | --- |
| Story Kits / asset packs | its own docked column | **Tools ▸ Story Kit** (`SidebarTools` mounts the same `AssetPackPanel`) |
| School & Classroom clipart | Insert ▸ School Kit + sidebar | **Tools ▸ School Clipart**, plus the sticker library's School Kit filter |
| Mail merge | an entire tab for one wizard | `+` menu → Mail Merge (same modal) |
| Dynamic page number | Insert tab | `+` menu |
| Margins | Page Design ▸ Margins dropdown | **Edit drawer**, a four-way row (Normal / Narrow / Wide / None) |
| Drop cap / multi-column | Home ▸ Paragraph | Inspector section |
| Cut / copy / paste | Home ▸ Clipboard buttons | Ctrl+X/C/V and the right-click menu |
| Templates | Page Design ▸ Templates | document tab strip → New |
| Page thumbnails | the Pages sidebar tab | **Layers drawer** (the same `PageThumbnails`) |
| Stock art search | a docked column | **Stock drawer** (the same `StockArtPanel`, embedded) |

### 1.3 Deliberately not ported

- **Precision/print tooling** (bleed, crop marks) stays in `BackstageModal`, shared by everything.
- **Brand Studio** was already the *fuller* surface — schemes, kits, board sizes, per-scope apply.
- **Keyboard-first operations** are shell-independent by construction, which is why the deletion was
  survivable at all.

---

## 2. The phases, as executed

### Phase 1 — close the gaps (`phase-1-close-gaps`) — done

1. `StickerLibrary` extracted; the ribbon's dropdown and the Designer's drawer mounted it.
2. Margins in the Edit drawer beside page size and orientation.
3. The stub tile removed — Visuals ▸ Stickers opens the library.
4. `check:performance`'s lazy/`cv-tile` rules re-pointed at `StickerLibrary.tsx`, so they follow the
   code rather than the ribbon.

**Gate met:** the audit's gap budget went to **0** in the same change, so the ribbon could no longer
own a feature the Designer could not reach.

### Phase 2 — the Designer becomes the default (`phase-2-default`) — done

1. `PublisherContext` fell back to `'designer'` on an empty preference; a stored `'publisher'` was
   honoured for the remainder of the overlap.
2. The first run opens on the **Edit** drawer rather than Text — page size, margins and the studio
   panels are what a newcomer needs first.

### Phase 3 — freeze the ribbon (`phase-3-freeze`) — done

1. The audit became a review checklist: with a zero gap budget, a ribbon-only affordance could not
   land without failing `npm run check:affordances`.
2. No new commands were added to `HomeTab`, `InsertTab`, `PageDesignTab`, `MailingsTab`, `ViewTab` or
   `SettingsTab` after this point. `InsertTab` shrank to 586 lines when the sticker library left it.

### Phase 4 — delete it (`phase-4-delete`) — done

**Deleted** (≈2,240 lines):

| file | lines | where its work went |
| --- | --- | --- |
| `ribbon/Ribbon.tsx` | 107 | the tab bar itself — no replacement needed; one shell |
| `ribbon/HomeTab.tsx` | 446 | context bar (align, z-order, group), Inspector (distribute, front/back), text bar (styles) |
| `ribbon/InsertTab.tsx` | 586 | Visuals drawer (photos, shapes, lines, tables, QR, editorial blocks), `+` menu, `StickerLibrary` |
| `ribbon/PageDesignTab.tsx` | 315 | Edit drawer (size, orientation, margins, fill), Brand Studio, tab strip |
| `ribbon/MailingsTab.tsx` | 81 | `+` menu → Mail Merge |
| `ribbon/ViewTab.tsx` | 182 | status bar (zoom, **Display** overlays), canvas pill (layouts), Layers drawer (master page), `TopBar` (tarpaulin) |
| `ribbon/SettingsTab.tsx` | 326 | Settings drawer (`DesignerSettingsPanel`, a superset) |
| `canvas/SelectionToolbar.tsx` | 197 | the contextual bar and the Inspector's arrange section |

**State removed from `PublisherContext`:** `activeTab`/`setActiveTab`, `workspaceMode`/`setWorkspaceMode`/
`toggleWorkspaceMode` (and the `studiopress_workspace_mode` key), `isStockArtPanelOpen`/
`setIsStockArtPanelOpen`, `isAssetPackPanelOpen`/`setIsAssetPackPanelOpen`.

**In their place:** `studioPanelRequest` + `requestStudioPanel(drawer)` — the shell's way to open a
drawer for someone else. Home's Story Kit card used to dock a column; now it asks for Tools and the
rail opens it as the editor mounts. The drawer names live in `src/constants/studioDrawers.ts` so the
two ends cannot drift.

**Other wiring removed:**

- `App.tsx`: the `Ribbon` branch, the `PageThumbnails` rail branch, the docked `StockArtPanel` and
  `AssetPackPanel` branches, and the narrow-viewport backdrop's asset-pack term. `hasNarrowDrawerOpen`
  is now just the two panels the rail actually owns.
- `CanvasArea`: the `workspaceMode` branch around the contextual bar; `SelectionToolbar` unmounted.
- `PropertiesPanel`: the two legacy nested panels (`CollageControlsPanel`, `TextControlsPanel`) that
  only existed because the ribbon shell had no drawer.
- `PageThumbnails`: opens on Layers (it is the Layers drawer), workspace mode no longer consulted.
- `DesignerSettingsPanel`: the Publisher/Designer switch block.
- `QuickAccessToolbar` → **`TopBar`** (`src/components/workspace/TopBar.tsx`): the mode switch, the
  `setActiveTab` dependency and the `workspaceMode`-gated format chip are gone. The folder it lived in
  is deleted.

**Checks:**

- `check:parity` became **`check:affordances`** (new script, new manifest): the audit lost its
  publisher column, gained a one-way-door section, and keeps structural assertions — no
  `src/components/ribbon/`, no `workspaceMode`, no import of a deleted tab, one top bar, one rail.
- `check:performance` already pointed at `StickerLibrary.tsx`; `check:clipart` still holds every kit
  piece to `isSticker: false`.

**Verified:** `npm run check` green (home · certs 4,662 · clipart 381 · cache 39 · affordances ·
perf 122), `npx tsc -b` clean, `npx vite build` clean.

---

## 3. Hazards and open threads

- **Do not port precision tooling into the Designer.** Bleed, crop marks and the print dialog stay in
  Backstage. One shell is not the same as one smaller app.
- **Keyboard parity is the safety net.** Every retired ribbon command has a shortcut or a context
  menu. Phase 3's shortcut audit is the one thread still open: walk the affordance map against the
  shortcut table (and `ShortcutsModal`) once more before shipping the parchment-style "classic
  shortcuts" training material.
- **Touch:** anything in a drawer must stay ≥44 px and not hover-dependent — the sticker library's
  3-column pane follows that; audit any future additions (`docs/touch-readiness.md`).
- **A second shell would be a new project.** The gate refuses `workspaceMode` and a `src/components/
  ribbon/` folder. If a second shell is ever warranted, it starts with a new migration doc and a
  deliberate deletion of these assertions — not an import.

## 4. See also

- `src/constants/designerAffordances.ts` — the affordance map, with a symbol per claim.
- `src/constants/studioDrawers.ts` — the drawer names, shared by the rail and its callers.
- `scripts/check-designer-affordances.mjs` — the gate that keeps the map true and the door shut.
- [`docs/designer-workspace-plan.md`](designer-workspace-plan.md) — the design study behind the shell.
- [`docs/sidebar-ia-plan.md`](sidebar-ia-plan.md) — the drawer's information architecture.
