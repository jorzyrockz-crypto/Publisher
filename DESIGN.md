---
name: StudioPress
description: Calm, high-contrast studio chrome with Iris Violet accents for browser-based print-ready publishing.
colors:
  iris-accent: "#6e56cf"
  iris-hover: "#5c4bb8"
  iris-ink: "#5c4bb8"
  iris-soft: "#efeafd"
  iris-soft-hover: "#f4f2ff"
  iris-line: "#d3c9f9"
  iris-focus: "#b3a4f2"
  ink-primary: "#161a22"
  ink-body: "#3d4854"
  ink-secondary: "#4a5661"
  ink-muted: "#5b6673"
  ink-subtle: "#66727e"
  ink-placeholder: "#6a7682"
  ink-faint: "#8d99a5"
  surface-primary: "#ffffff"
  surface-sunken: "#f8fafb"
  canvas-ground: "#edf0f3"
  line-default: "#e5e9ee"
  line-soft: "#eef1f5"
typography:
  lead:
    fontSize: "13px"
    lineHeight: 1.35
  body:
    fontSize: "12px"
    lineHeight: 1.45
  meta:
    fontSize: "11px"
    lineHeight: 1.4
  micro:
    fontSize: "10px"
    lineHeight: 1.4
rounded:
  chip: "6px"
  tile: "8px"
  feature: "14px"
components:
  button-primary:
    backgroundColor: "{colors.iris-accent}"
    textColor: "{colors.surface-primary}"
    rounded: "{rounded.chip}"
  button-primary-hover:
    backgroundColor: "{colors.iris-hover}"
  card-feature:
    backgroundColor: "{colors.surface-primary}"
    rounded: "{rounded.feature}"
---

# Design System: StudioPress

## Overview

**Creative North Star: "The Tactile Print Studio"**

StudioPress is designed as a calm, high-contrast neutral workspace where user artwork, classroom posters, and print layouts take center stage. The interface uses crisp white paper surfaces, cool slate-gray pasteboard grounds, and a single disciplined **Iris Violet** (`#6e56cf`) interactive accent—deliberately distinct from classic Microsoft Publisher and Office greens.

On the Home screen, frosted glass chrome floats over soft pastel blooms to create an inviting entry point without sacrificing legibility. Inside the Designer workspace, the chrome recedes into 1 px hairline borders and compact integer-scaled typography so the artboard remains the focal point.

**Key Characteristics:**
- Calm neutral studio chrome (`#ffffff`, `#f8fafb`, `#edf0f3`) that never competes with user artwork.
- WCAG AA-compliant Iris Violet interactive accent (`5.4:1` with white text, `6.7:1` as text on white).
- Integer-only UI type scale (`10px`–`13px`) tuned for dense desktop publishing controls.
- Frosted glass Home chrome with opaque fallbacks for `prefers-reduced-transparency`.

## Colors

A disciplined neutral ink-and-paper ramp paired with a single Iris Violet interactive accent, plus a separate brand-mark palette reserved strictly for identity artwork.

### Primary
- **Iris Accent** (`#6e56cf`): Primary interactive fills, active tool states, and primary action buttons (`5.4:1` contrast with white text).
- **Iris Hover / Ink** (`#5c4bb8`): Hover state for primary fills and accessible accent text on light surfaces (`6.7:1` contrast on `#ffffff`).
- **Iris Soft** (`#efeafd`) / **Iris Soft Hover** (`#f4f2ff`): Tinted selection backgrounds and active pill fills.
- **Iris Line** (`#d3c9f9`) / **Iris Focus** (`#b3a4f2`): Tinted borders and focus rings.

### Neutral
- **Ink Primary** (`#161a22`): Primary headings, active labels, and high-emphasis UI text (`16.9:1` on `#ffffff`).
- **Ink Body** (`#3d4854`): Standard body copy and control labels (`10.2:1`).
- **Ink Secondary** (`#4a5661`): Secondary labels and panel headers (`8.1:1`).
- **Ink Muted** (`#5b6673`) / **Ink Subtle** (`#66727e`): Metadata, dimensions, and helper text (`5.8:1` / `4.9:1`).
- **Ink Placeholder** (`#6a7682`): Input placeholders (`4.6:1`).
- **Ink Faint** (`#8d99a5`): Decorative icons and dividers only (not for readable text).
- **Surface Primary** (`#ffffff`) / **Surface Sunken** (`#f8fafb`) / **Canvas Ground** (`#edf0f3`): Paper, recessed panels, and editor pasteboard.
- **Line Default** (`#e5e9ee`) / **Line Soft** (`#eef1f5`): 1 px structural hairlines.

### Named Rules
- **The Identity-vs-UI Rule.** Brand artwork colors (`--sp-brand-indigo`, `--sp-brand-mint`, `--sp-brand-coral`, `--sp-brand-amber`) drive marks and identity surfaces only—never interactive buttons, because mint on white fails contrast.
- **The Single-Token Rule.** Components reference semantic Tailwind bindings (`text-accent-ink`, `bg-surface`, `border-line`) rather than raw hex values.

## Typography

Compact, integer-only UI type scale designed for dense publishing toolbars, inspectors, and layer lists, paired with system UI sans-serif rendering.

### Hierarchy
- **Lead** (`13px`, line-height `1.35`): Section headers, panel titles, and primary card titles.
- **Body** (`12px`, line-height `1.45`): Default control labels, menu items, and body copy.
- **Meta** (`11px`, line-height `1.4`): Secondary labels, status bar readouts, and artboard dimensions.
- **Micro (`2xs`)** (`10px`, line-height `1.4`): Compact badges, sheet indicators, and keyboard shortcut hints.

## Layout

- **Display Scale:** Shell CSS pixels are tuned for `~1440 × 900` viewports and scale proportionally via root `zoom` so controls stay legible on wider displays.
- **Single-Shell Workspace:** Top bar, left tool rail with a single expandable drawer, floating pinned Layers panel (`264px` wide, `40px` rows), contextual selection pill, and bottom status bar.
- **Artboard Spacing:** Multi-artboard views reserve `240px` gutters between papers so per-artboard chrome (title above, action column right, size below) never overlaps at minimum zoom (`20%`).

## Elevation & Depth

Layered tonal surfaces with crisp `1px` hairline borders in the editor, frosted glass on Home chrome, and a single subtle ambient shadow for floating panels.

- **Shadow Vocabulary:** `--shadow-elevated: 0 8px 28px #1c2c3a12` for floating popovers, contextual pills, and the pinned Layers panel.
- **Home Glass Chrome:** `--sp-glass` (`68%` surface + `16px` blur) and `--sp-glass-strong` (`82%` surface + `16px` blur) with `--sp-glass-line` borders, falling back to opaque surfaces under `prefers-reduced-transparency`.

## Shapes

Three intentional corner radii—two for UI controls and one softer radius for Home feature cards:
- **Chip** (`6px`): Buttons, inputs, toolbar chips, and compact controls.
- **Tile** (`8px`): Template gallery tiles, drawer cards, and floating panels.
- **Feature** (`14px`): Home hero shortcut cards so they read as tactile objects rather than flat panels.

## Components

- **Buttons:** `6px` radius (`rounded-chip`), Iris Accent (`#6e56cf`) primary fill with white text, shifting to `#5c4bb8` on hover and `#b3a4f2` focus ring.
- **Home Feature Cards:** `14px` radius (`rounded-feature`), pastel-tinted grounds with `1px` hairline borders and clay-rendered illustrations.
- **Floating Panels (Layers / Popovers):** `8px` radius (`rounded-tile`), `#ffffff` surface, `1px` `--sp-line` border, and `--shadow-elevated`.

## Do's and Don'ts

- **Do** use semantic CSS/Tailwind tokens (`--sp-accent`, `text-ink-muted`, `border-line`) instead of hardcoding hex values.
- **Do** keep UI font sizes on the integer scale (`10px`, `11px`, `12px`, `13px`).
- **Don't** use Office/Publisher greens or brand-mark pastels (`--sp-brand-mint`) for interactive text or buttons.
- **Don't** add heavy drop shadows to editor panels; rely on `1px` hairlines and tonal contrast.
