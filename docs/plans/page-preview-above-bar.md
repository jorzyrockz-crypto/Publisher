# A page preview above the layout pill

A small preview of the page you are working on, pinned above the **bottom-right pill** (select / hand /
layout), where the layout button's chevron opens it — and the preview itself opens the Pages panel when
pressed. Confirmed against the screenshot.

Written against `cb3e2d9`. No code changed yet.

---

## 1. The surface, precisely

The pill in the screenshot is `CanvasArea.tsx:1414` — `absolute bottom-3 right-3 z-20`, containing:

```
[ select | hand ]   [ CanvasLayoutMenu ]  ^
   segmented            the file-ish glyph + chevron
```

That chevron belongs to `CanvasLayoutMenu` (`src/components/canvas/CanvasLayoutMenu.tsx`), which is a
`ToolbarPopover` listing the four view modes (Artboard / Single page / Scroll / 2-page spread). A
`ToolbarPopover` always opens **upward** (`bottom-full`) with a heading and 40 px rows.

So "above this one, and toggled by its chevron" means: **the layout popover gains a preview at its top**, and
the preview is itself a button that opens the Pages panel. One chevron, one surface, two outcomes that belong
together — "what am I looking at" and "which page am I on".

```
                    ┌─────────────────────────┐
                    │ ┌─────┐  2 / 5          │  ← preview card, 96–120 px wide
                    │ │ page│  Poinsettia …   │     + page name + count
                    │ └─────┘                 │
                    │ ─────────────────────── │
                    │  ▣  Artboard         ✓  │  ← existing rows
                    │  ▤  Single page         │
                    │  ▥  Scroll              │
                    │  ▦  2-page spread       │
                    └────────────┬────────────┘
                                 ↑ opens upward from
              [ select | hand ] [ ⧉ ⌃ ]
```

Pressing the preview (anywhere on it) closes the popover and opens the rail's **Pages** drawer. That is the
gesture you described: thumbnail toggles the pages panel.

---

## 2. The structural problem that turned out not to exist

The plan expected to need an `OPEN_DRAWER_EVENT` in `uiEvents.ts`, mirroring `requestDrawerClose`. **It
did not.** `PublisherContext` already has exactly this:

```ts
studioPanelRequest: { drawer: DesignerDrawerTab; serial: number } | null;
requestStudioPanel: (drawer: DesignerDrawerTab) => void;
```

with the rail answering it at `DesignerToolRail.tsx:76` — `setActiveDrawer(request.drawer);
setDrawerOpen(true)`, the same two setters its own tab press uses — and a serial number so asking twice
re-opens a drawer the user has since closed. So the card calls `requestStudioPanel('pages')`, one line, no
new bus and no new state. That is the single best argument for reading before building: the mechanism the
plan was about to invent already existed two files away.

## 3. The preview card

Reuse, not a new renderer:

- **`FastPage`** (`src/components/canvas/FastPage.tsx`) already draws ground + pictures + pale text bars,
  is `pointer-events: none`, `aria-hidden`, and its `badge` prop is documented as *off for the paint inside a
  thumbnail*. That is exactly this use.
- **Geometry** comes from `PageThumbnails` (`PageThumbnails.tsx:160–165`): `page.width * scale`, a full-size
  child with `transform: scale(s)` and `transformOrigin: top left`, height capped so a tall page fits. The
  preview is those three lines at a different cap.

Card: **112 px wide**, height `min(148, page.height * 112 / page.width)` — so A4 lands at ~158 and a tarpapel
is capped rather than running off the screen. 8 px radius, hairline `#e5e9ee`, `shadow-[0_8px_24px_…]`,
`bg-white`, and under it one line: `2 / 5` in tabular 9.5 px, then the page name truncated.

**Interactive bits** (the only `pointer-events-auto` region):
- the card → `requestDrawerOpen('pages')`
- that is all. No page arrows in v1; the Pages panel is one press away and already has them.

**Accessibility**: `<button aria-label="Page 2 of 5 — Poinsettia Candle Glow. Open the Pages panel">`. The
`FastPage` inside stays `aria-hidden`, so the button's label is the only thing announced.

---

## 4. When the preview appears

The popover only exists while the chevron is open, so the preview inherits that for free. Two further rules:

| condition | preview |
|---|---|
| page count is 1 | **hidden** — nothing to switch between, and the card would be a picture of the page you are already looking at |
| Pages drawer already open | shown, but the press becomes **toggle** — it asks for `pages` and the rail's shared handler closes it (consistent with the rail tab, which toggles) |
| lite profile | shown; it is one small `FastPage`, and the popover is already transient — this is not the same cost as a permanently-floating bar |

That first rule is the important one: a single-page poster is one of the app's most common documents
(`poster`, `flyer`, `ig-post`), and a preview of the only page is noise.

---

## 5. The cost question, honestly

`ToolbarPopover` is transient and closes on outside click, Escape, or a choice — so this mounts one
`FastPage` for as long as a menu is open, which is the cheapest version of this feature available and the
same DOM weight `PageThumbnails` already pays for a whole page list.

The one thing to keep true: **the preview must not re-measure the page.** It reads `activePage` identity and
`project.pages.length`, nothing else; no `getBoundingClientRect`, no resize observer. A popover that
observes layout is a popover that thrashes while the page is being dragged.

---

## 6. Files

| file | change |
|---|---|
| `src/components/canvas/CanvasLayoutMenu.tsx` | render the preview above the rows; pass it through `ToolbarPopover`'s existing `items`/`heading` API — likely a new optional `header?: React.ReactNode` slot |
| `src/components/common/ToolbarPopover.tsx` | **new** `header` slot above the rows — a node, or `(close) => node` when pressing it should fold the menu |
| `src/components/canvas/PagePreviewCard.tsx` | **new** — the card + ratio maths + the press |
| ~~`src/utils/uiEvents.ts`~~ | **not needed** — `requestStudioPanel` already exists on the context |
| `src/constants/designerAffordances.ts` | a `page-preview-on-canvas` row, so the press cannot be deleted silently |
| `docs/design-taste.md` or the workspace doc naming floating surfaces | one row for the new header slot |

No context changes: `activePage`, `project.pages.length` and `activeDrawer` are all already available, and
`setActivePageIndex` is not needed for v1.

---

## 7. Gates

**Must stay green**
- `check:affordances` — a new pressable in a shared popover; register it or rule it out explicitly.
- `check:modals` — `ToolbarPopover` is shared by the status bar's Display menu; a new slot must not change
  how that one looks.
- `check:tablet-perf` — the popover is transient, but confirm the new node count against the budget.
- `check:dark` — the card's white paper is correct on a dark ground *only* because it is paper; the label
  underneath is not, and must use the dark-safe ink.
- `check:perf` — a `FastPage` import in the canvas chunk, already there; confirm rather than assume.

**Worth adding** — `check:page-preview`, in the style of `check-selection-chrome`:

> the preview is absent for a single-page document; its rendered aspect equals the page's within 1 px; the
> card is the only focusable part and it carries the page name and count in its label; pressing it fires
> `requestDrawerOpen('pages')`; and the rail's event handler calls the same function its tab press does.

The last clause is the one that catches the real regression — two open paths that drift.

---

## 8. What was built, and what is still open

Built on `arena/5fc1d1c0-publisher`: `PagePreviewCard` (120 x 152 max, `FastPage` at `badge={false}`), the
`header` slot on `ToolbarPopover` (node or `(close) => node`), one line in `CanvasLayoutMenu`, and
`check:page-preview` — 35 checks, wired into `npm run check`.

Two things the build settled that the plan had guessed wrong:

- **The card is vertical, not a paper-plus-caption column.** A 120 px card beside a caption needs 244 px and
  the panel's ceiling is 236, so the name would have truncated in a menu that never asked to be that wide.
  Count and door on one line under the paper, name under that.
- **The frame is measured from the page, not set to the card width.** Sizing the box to 120 and scaling the
  page inside it left a strip of bare background down every portrait page's right edge. The check that
  catches it reads the box out of the source, because recomputing the arithmetic agreed with the bug.

Still open, and worth a look before this is called done:

- **Toggle vs. always-open.** The press currently *toggles* — if Pages is already open it closes, because
  it goes through the same handler as the rail tab. "Always open" may be the better promise for a door.
- **Name length.** Truncation at `#8a8fa3`-weight 10 px holds about 18 characters. Long page names clip.
- **Where it disappears.** Now only on a document with no page at all. The first build also hid it on a
  single page — which turned out to hide it in nearly every session, because **81 of 93 templates are one
  page** and the blank page a new document boots on (`blank-letter`) is one of them. The gate now reads the
  real template list and fails if the card hides on one page again.
- **Hiding in `artboard` and `spread` views.** Still an open question — every page is already on screen
  there, though the preview also tells you *which* one is active, which the artboard does less clearly.
