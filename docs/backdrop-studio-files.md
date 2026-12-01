# Backdrop Studio — files and CSS

Everything the feature touches, what each file is for, and the hand-written CSS in full.

Repo paths are relative to the repository root. Line numbers are as of `993ca77` and will drift.

---

## 1. Hand-written CSS

There are exactly **two** additions to `src/index.css`, and they are the only hand-written CSS the feature owns.
Everything else in the modal is Tailwind utility classes over the theme's `@theme inline` tokens (`bg-surface`,
`border-line`, `text-ink-muted`, `bg-accent-soft`, `shadow-elevated`, …), so there is no per-tool stylesheet.

Both live in one contiguous block at **`src/index.css` ≈ lines 2604–2675**, immediately after the page-backdrop
helpers and immediately before the Home release banner.

### 1a. The notification card (pre-existing shape, unchanged)

Used by `notify.confirm` and `notify.notice` — the dialog that waits for an answer. Listed because the toast below
had to be distinguishable from it, not because this work changed it.

```css
/* The app's own notification.

   A dialog that arrives over the work rather than a system sheet centre-stage. The card rises 4 px and fades
   in one breath; nothing scales, because a dialog that grows is a dialog you wait for. The scrim is a wash of
   ink at 24% — enough to separate the card from artwork behind it, not enough to black out the page you were
   looking at, since the point is to answer one question and go back to it. */
.sp-notify-scrim {
  background-color: color-mix(in srgb, var(--sp-ink) 24%, transparent);
  animation: spNotifyScrim 120ms ease-out both;
}

.sp-notify-card {
  animation: spNotifyCard 160ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes spNotifyScrim {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes spNotifyCard {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* A notification is information, not decoration: under reduced motion it simply exists. */
@media (prefers-reduced-motion: reduce) {
  .sp-notify-scrim,
  .sp-notify-card {
    animation: none;
  }
}
```

### 1b. The toast (new)

The receipt `Apply backdrop` raises. A toast has no question, takes no focus, dims nothing, and leaves on its own —
the CSS only has to supply the arrival, because the position, the pill and the shadow are utilities on the element.

```css
/* The toast — a receipt, not a dialog.

   It rises into place and does not take the pointer. The lift is 6px rather than a full slide because a receipt that
   travels draws the eye away from the page it is describing, and the page is the thing that just changed.

   This rule was written *inside* the reduced-motion block above — the block was missing its closing brace, so the
   animation was only ever declared for readers who had asked for no animation, and the opt-out below then set it to
   `none` for that same group. In other words it has never animated for anyone. `check:css` now asserts that every
   block in this file is balanced, because a missing brace here does not fail a build: it silently re-scopes the rules
   that follow. */
.sp-notify-toast {
  animation: spNotifyToast 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes spNotifyToast {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sp-notify-toast {
    animation: none;
  }
}
```

**Provenance:** the toast CSS was added in `b2cdce5`, and the missing brace in front of it was fixed in this round.
Before the fix the declaration sat inside the `prefers-reduced-motion` block — so it only applied to readers who had
asked for no motion, and the opt-out then set it to `none` for that same group. It animated for nobody. `npm run
check:css` (added with the fix) reproduces that exact fault.

### What the CSS does *not* cover

| Thing | Where it lives instead | Why |
| --- | --- | --- |
| The docked panel (`fixed inset-y-0 right-0`, `w-[340px]`, the clamp, the `pointer-events` gutter) | utilities in `BackdropStudioModal.tsx` | Geometry follows the theme's spacing; there is no scrim to style |
| Pill shape, border, shadow, `bottom-6`, `z-[320]` | Tailwind utilities on the element in `NotifyProvider.tsx` | Tokens only; no literal colours |
| `pointer-events-none` on the layer, `auto` on the card | utility classes | It is the behaviour that makes a toast not block the page, so it sits next to the markup |
| Modal shell, two columns, footer | utilities in `BackdropStudioModal.tsx` | Follows the other tools |
| The artwork itself | canvas 2D painting in `backdropEngine.ts` | It *is* the image; literals are allowed there |

---

## 2. Source — the studio

| File | Lines | What it is |
| --- | --- | --- |
| `src/components/modals/BackdropStudioModal.tsx` | 895 | The tool. A docked right-hand panel: a chosen-summary strip, the controls, a footer, and the `reserveCanvasEdge` publish. |
| `src/utils/canvasOcclusion.ts` | 107 | Two stores: `covered` (a floating panel, room only if it covers the paper) and `reserved` (a dock, room always). |
| `src/utils/canvasInsets.ts` | 180 | The geometry, including `dockInsets` — a declared edge, because a fixed dock is taller than the viewport. |
| `src/utils/canvasFit.ts` | 105 | `usableInsets` composes both stores; `measureUsableViewport` is what the fit button and the zoom menu read. |
| `src/components/canvas/CanvasArea.tsx` | 1453 | Applies the room: `wantsRoom()`, the 160 ms tween, and the padding single view gets instead of a scrollbar. |
| `src/utils/backdropEngine.ts` | 743 | The painter. Zero dependencies, no React, no DOM beyond a canvas. |
| `src/utils/pageBackdrop.ts` | 121 | Turns a rendered backdrop into a page's background, exactly. Shared by every insertion path. |
| `src/components/canvas/PageCanvas.tsx` | 1790 | Paints the live draft as the page's ground, hides the published one, mounts the canvas **sized to the page** — a canvas is a replaced element, so its 640 px buffer would otherwise be its CSS box. |

Key positions in `BackdropStudioModal.tsx`:

| Line | Symbol | Role |
| --- | --- | --- |
| 274 | `handleApply` | Stays open, raises a toast |
| 316 | `handleInsertAsImage` | The other door: a card on the page, 72 % of page size |
| 352 | `if (!isBackdropStudioOpen) return null` | Unmounts rather than hiding |
| 368 | `data-backdrop-studio` | The card; the overlay is its parent |
| 465 | `<canvas data-backdrop-canvas>` | Declares `width`/`height` so frame one is never 300 × 150 |

Key positions in `backdropEngine.ts`:

| Line | Export | Role |
| --- | --- | --- |
| 261 | `resolveBackdropSize` | `{width, height, scale}`; HD doubles then clamps the longest side to `BACKDROP_MAX_SIDE` (2400) |
| 298 | `paintBackdrop(ctx, config, w, h)` | The whole painter. Shared by preview and export, which is why they cannot drift |
| 601 | `/* Paper grain */` | Per-pixel noise over everything — ~90 % of the paint cost, and the reason `paintBackdrop` is memoised by config rather than re-run |
| 645 | `renderBackdropToCanvas` | Canvas plumbing |
| 665 | `renderBackdropDataUrl` | Export; WebP where available, else PNG |
| 681 | `defaultBackdropConfig` | The starting motif, palette and seed |

---

## 3. Source — wiring

| File | What changed |
| --- | --- |
| `src/utils/aiImageGenerator.ts` | Offline Art left the generator; `'procedural'` returns `OFFLINE_ART_MOVED` so callers are pointed at the studio rather than failing silently |
| `src/components/modals/AIImageModal.tsx` | Cloud AI only. Links offline users to the studio; `handleInsert` / `handleSetAsBackground` route through the shared backdrop path |
| `src/components/modals/aiStudio/OptionsSheet.tsx` | Three engines became two |
| `src/components/modals/aiStudio/LookMenu.tsx`, `BarSegment.tsx`, `IdeaGallery.tsx` | The generator's own chrome, from the rename to AI Image Generator |
| `src/context/PublisherContext.tsx` | `applyImageBackdrop({src, name, scope, locked, motif?, seed?})` ≈ L1822, `insertBackdropAsImage({…})` ≈ L2997; both in one history step, replace-never-stack |
| `src/types/publisher.ts` | `PageBackdrop` gains the provenance fields (`motif`, `seed`) |
| `src/App.tsx` | Lazy-mounts the studio beside the generator |
| `src/components/sidebar/SidebarTools.tsx` | The Tools card, beside AI Image Generator |
| `src/constants/toolGuides.ts` | The first-open guide |
| `src/components/common/NotifyProvider.tsx` | `notify.toast(...)` — the API, the listener set (L123), and the layer that renders `[data-notify-toast]` (L304) |
| `src/context/PublisherContext.tsx` | `liveBackdropPreview` / `setLiveBackdropPreview` (state at L945) — the ephemeral draft, deliberately outside `project` |

## 4. Assets

| File | What it is |
| --- | --- |
| `public/tool-art/backdrop-studio-clay.webp` | The Tools card's clay render, light |
| `public/tool-art/backdrop-studio-clay-dark.webp` | Dark-mode variant |
| `public/tool-art/ai-studio-clay{,-dark}.webp` | The generator's card, after the rename |

---

## 5. Verification

| Script | Checks | What it holds |
| --- | --- | --- |
| `scripts/check-backdrop-studio.mjs` | 142 | Structure, the removal of the in-panel preview, the dock's *reserved* edge and declared side, the workspace fold on open, the live-preview lifecycle, insertion geometry, no raw hex |
| `scripts/probe-backdrop-studio.mjs` | 81 | Runs the real modal in jsdom: the reserved rect is the panel box, the edge is declared, unmount gives it back, no in-panel preview, live drafts, toasts, Escape |
| `scripts/probe-notify.mjs` | 20 | Holds `toast` and `notice` apart — focus, pointer, auto-dismiss, replace-not-stack |
| `scripts/check-css-blocks.mjs` | 8 | Every block balanced; nothing re-scoped by a missing brace |
| `scripts/check-canvas-fit.mjs` | 48 | Geometry of composing a dock with a floating panel: the right edge, no double-count, a dock wider than the canvas |

`check:css` is wired into `package.json`. The rest were already in the gate.

## 6. Docs

| File | What it covers |
| --- | --- |
| `docs/backdrop-studio.md` | Why the tool exists, the two doors, the content preview, why Apply stays open, the paint ordering |
| `docs/plans/offline-art-tool.md` | The plan that preceded the build (`fceefe8`) |
| `docs/ai-studio.md` | The generator after Offline Art left it |

---

## 7. Running it

```bash
npm run dev                 # the app
npm run check:backdrop-studio
npm run check:css
node --experimental-strip-types --no-warnings --import ./scripts/ts-resolve.mjs scripts/probe-backdrop-studio.mjs
node --experimental-strip-types --no-warnings --import ./scripts/ts-resolve.mjs scripts/probe-notify.mjs
```

Type-check with the app config, not the solution one — `tsconfig.json` has `"files": []`, so a bare
`npx tsc --noEmit` checks nothing at all:

```bash
npx tsc --noEmit -p tsconfig.app.json
```
