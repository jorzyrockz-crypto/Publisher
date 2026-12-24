# WordArt × Typography: sharing the panel (audit + plan)

Status: **implemented** — accepted with "proceed"; gates and live verification green.
Branch: `arena/b4aca810-publisher` (base `40d9144`).

## 1. What was asked

> "i hope some of the costumization available for text is also applicable to wordart can you
> audit probably make them share the same panel?"

Two deliverables: (a) audit which of the text customizations WordArt actually honours, and
(b) a design where WordArt and plain text share one panel — without duplicating what the
WordArt surfaces already own.

## 2. Audit

### 2.1 Where the split stands today

| Surface | Plain text | WordArt |
| --- | --- | --- |
| Drawer card stack (`DesignerEditPanel:1035`) | mounts `TypographyPanel` (full: Style, Weight & size, Spacing, Case & OpenType, Fill, Paragraph, Tab stops, Drop cap) | **does not mount** — the gate `bodyText` (`primary.type === 'text' && !primary.isWordArt`, `:532`) excludes it |
| Drawer group buttons (`:790`) | Font / Letters / Colour / Text Box | same four **plus** Fill & stroke / 3D / Curve / Presets |
| Rail section swap (drawer pane → `TextControlsPanel` → `TypographyPanel`) | `letters` → `mode="styles"` (Weight & size + Spacing), `textbox` → `mode="full"` | **no `isWordArt` gate anywhere** (`DesignerToolRail:270,273`, `TextControlsPanel:201,214,257,267`) — WordArt already reaches the panel, but only as a rail swap, never as the standing card stack beside the selection |
| WordArt-native surfaces | — | bar (Presets / Font / Fill & Stroke / 3D / Curve / Backdrop, size steppers, alignment, reset, remove), `wordart-*` rail sections (`WordArtRailPanel`), shared `TextEffectsPanel` |
| Renderer | shared text path (`ElementRenderer:380-430`) — WordArt runs through the same layout and container style | same path, plus `waCss` (paint) overrides |

So the panel is *already* one component; what is missing is the drawer mounting it for WordArt,
plus honest gating of the controls WordArt's render path ignores.

### 2.2 Field-by-field: does WordArt honour it?

Renderer truth: container style `ElementRenderer:380-430`; `waCss = wordArtCss(style, resolveWordArtPaint(element))`
(`wordArt.ts:3074`); layout shared via `layoutText` (`textLayout.ts`).

| Control (card) | Fields it writes | WordArt honoured? | Evidence |
| --- | --- | --- | --- |
| Size (Weight & size) | `fontSize` (remeasure) | **yes** | container uses `layout.fontSize`; bar steers the same field |
| Weight (Weight & size) | `fontWeight` | **no — always overridden** | `paint.weight` is **required** on `WordArtPaint` (`wordArt.ts:408`) and all 73 `PAINT` entries set it; `waCss.fontWeight ?? element.fontWeight` (`ElementRenderer:397`) |
| Style card (quick styles) | `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `color`, `textStyleId` | font **yes** (container `fontFamily`), size **yes**; weight **no**, colour **no** (same overrides); `textStyleId` tracking only | same as above; colour: `waCss.color ?? element.color` (`:393`) — every `PAINT` entry has `fill` **or** `gradient` (73/73 scanned) |
| Fill card | `color`, `textFillType`, `textGradientColor2/Angle`, `textStrokeWidth` | **no** — paint owns the face in every style; the wordart Fill & Stroke section (`fillColor1-3`, `stroke`, `outerStroke`) already edits it | `wordArtCss` always sets `color` (fill) or `backgroundImage`+`textFillTransparent` (gradient); gradient stops for WordArt exist in `wordart-fill` |
| Spacing | `letterSpacing`, `wordSpacing`, `baselineShift`, `lineHeight` | **yes** | container reads the element's own values (`:390-392`, `:406`); the paint's optional `letterSpacingEm` / `lineHeight` are computed but **no renderer reads them** (dead data, pre-existing) |
| Case & OpenType | `textTransform`, `fontVariant`, `textDecoration`, `kerning`, `ligatures` | **yes** | container `:383-384`; `fontKerning`/`fontVariantLigatures` `:867-868`; canvas `canvasRenderer:174` |
| Paragraph | `textAlign`, `verticalAlign`, `lineHeight`, lists, `textIndent`, `hyphenate`, columns, shrink-to-fit → `layout.fontSize` | **yes** — all layout-level, shared `layoutText` | `textLayout.ts` (`listMarkerFor:733`, dropCap `:656/840`); container `:386-394` |
| Tab stops | tab array | **yes** (layout resolves tabs) | shared layout |
| Drop cap | `dropCap` | **yes, but broken on gradient styles**: the cap span (`ElementRenderer:872`) sets `color: baseColor` yet inherits `WebkitTextFillColor: transparent` from a gradient container → invisible cap (and the first letter disappears from the flow) | `:398-404` vs `:872-888` |
| Italic | (contextual bar; **gated off for WordArt**) | n/a — slant comes from `paint.italic` (synthwave, liquid metal) | bar gate, task 12 |

### 2.3 Overlaps with existing WordArt surfaces (must not duplicate)

- **Bar**: Presets, Font, Fill & Stroke, 3D & Shadow, Curve, Backdrop, size steppers, alignment, reset, remove.
- **Drawer group → rail**: Font (`type`), Letters (`letters`), Colour (`colour`), Text Box (`textbox`), plus wordart-only Fill & stroke / 3D / Curve / Presets (`openTextControl`).
- **Shared already**: `TextEffectsPanel` mounts for WordArt (`textBox` includes wordart).

Therefore the shared panel must **not** offer WordArt: a Fill card (wordart-fill owns it),
quick-style colour/weight (dead), or presets (bar owns them). Duplicating bold/italic/underline
or alignment is already forbidden by `check:inspector-map` ("the panel does not duplicate the
text bar's …").

## 3. Design (the proposal)

One panel, gated by what the render path can honour:

1. **`TypographyPanel` derives `const wordArt = Boolean(text.isWordArt)` from the element itself** (no prop —
   every mount site, drawer and the rail's Letters/Text Box swap, is gated by the same single source of truth).
   - `wordArt` → **hides the Style card** and **the Fill card** (WordArt presets / Fill & Stroke own those writes; colour and weight writes are dead anyway).
   - `wordArt` → **hides the Weight `<select>`** (always overridden by `paint.weight`); the Size input stays (it works; the bar's steers are the same field as for text, so the grid drops to one column).
   - Everything else shares unchanged: Spacing, Case & OpenType, Paragraph (align, lists, first-line indent, hyphenate, vertical align, columns, shrink to fit), Tab stops, Drop cap.
2. **`DesignerEditPanel` mounts it for WordArt too.** The `bodyText` const (with its `!isWordArt` clause) is deleted; the mount uses the existing `textBox` gate (any text element) — the same gate `TextEffectsPanel` already had. Result: WordArt's drawer shows the same standing card stack text has, above the existing `TextEffectsPanel`, with the WordArt group (Font/Letters/Colour/Text Box + Fill&stroke/3D/Curve/Presets) untouched below it.
3. **Drop-cap fix (required so the shared card is not broken):** give the cap span its own face — explicit `-webkit-text-fill-color: baseColor` and, when the container is gradient-faced, its own `backgroundImage` + `background-clip: text` — so a gradient WordArt style shows its drop cap instead of swallowing the first letter. Plain text unaffected (container never sets text-fill-color there).
4. **No new buttons, no new sections, no new drawer, no element-type changes** — the bar, the `wordart-*` rail sections, and the group buttons stay as they are.

Known exception kept (documented, not gated): **italic** — WordArt has no italic control in the
panel (the bar owns B/I/U and gates it off), so nothing to hide; `paint.italic` forces slant on
exactly two styles.

## 4. Files to change

| File | Change |
| --- | --- |
| `src/components/workspace/TypographyPanel.tsx` | add `wordArt?: boolean` prop; gate Style card, Fill card, Weight select |
| `src/components/workspace/DesignerEditPanel.tsx` | widen the mount gate to all text (incl. wordart), pass `wordArt` |
| `src/components/canvas/ElementRenderer.tsx` | drop-cap span keeps its own face under a gradient container |
| `scripts/check-inspector-map.mjs` | update the two pins that freeze the old split (below) |
| `docs/inspector-map.md` | regenerate (`--write`) |
| `docs/edit-panel.md` | one paragraph: WordArt shares the typography stack, which cards are gated |
| `docs/wordart-custom.md` | one line in the reference: typography cards shared / fill+style preset-owned |

## 5. Gate updates (the pins that freeze today's split)

- `check-inspector-map.mjs` — `'the Edit drawer shows typography for a selected text box'` repinned to
  `mode === 'selection' && textBox && <TypographyPanel` (renamed: *"every selected text box, WordArt
  included"*).
- `check-inspector-map.mjs` — `'a WordArt headline keeps the WordArt panel'` (which pinned
  `!(primary as TextElement).isWordArt` with the note *"a second, plainer type block would be a rival"*)
  replaced by **'WordArt shares the type stack minus the cards its paint owns'**: it holds the WordArt
  **group** in the drawer (`isWordArt ? 'WordArt' : 'Typography'`), the derived `wordArt` gate in
  `TypographyPanel`, and the three `{!wordArt && (` wraps (Style card, Fill card, Weight label) — so a
  control that would write a field the paint overrides cannot come back without failing the build.
- Expected unchanged: `check:edit-panel`, `check:text-wiring`, `check:wordart-config`,
  `check:affordances`, `check:colour-panel` (Fill card stays for text; no `<ColorInput>` added),
  `check:margins` (`overflow: visible` truth untouched), `check:wordart-parity`.
  Re-run the full chain; fix any pin that legitimately shifts.

## 6. Verification

1. `npm run check` end-to-end (exit 0), lint, `npx tsc -b`, build.
2. Live (Playwright, `/tmp/b`): WordArt selected → drawer shows the shared cards (Spacing,
   Case & OpenType, Paragraph, Tab stops, Drop cap) with **no** Style/Fill card and no Weight
   select; letter-spacing, caps, alignment visibly apply; the WordArt group + bar still work;
   a **gradient** style + Drop cap shows the cap (fix 3); plain-text selection regression
   (all cards still there); Letters/Text Box rail swap still opens the focused view; no
   duplicate panel on screen at any point.

## 7. Out of scope / pre-existing notes (not fixed here)

- `WordArtPaint.letterSpacingEm` / `lineHeight` / `textTransform` are authored and carried into
  `WordArtCss`/`WordArtSpec` but no renderer reads them (dead data — separate cleanup).
- `paint.italic` cannot be turned off on synthwave/liquid-metal (style insists) — no control
  exists for it on WordArt anyway.
- Quick-style `textStyleId` tracking on WordArt is moot once the Style card is gated.
