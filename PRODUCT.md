# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Teachers, school staff, and community or small-business print creators who need to design and export print-ready materials—such as classroom tarpapels (tiled posters), tarpaulin banners, certificates, brochures, flyers, newsletters, and social graphics—directly in the browser.

## Product Purpose

StudioPress provides a desktop-grade, browser-based page layout and publishing studio. It enables users to start from curated templates or blank canvases, compose multi-page layouts with precision rulers, snapping, typography, shapes, tables, and curated clipart/stock art, and export commercial-ready print files without installing desktop software.

## Positioning

Browser-based, zero-install print-ready publishing with native support for school tarpapel tiling (3×2 and 2×2), physical-unit tarpaulin banner sizing with DPI warnings, and open DeviceCMYK PDF export with bleed and crop marks.

## Operating Context

- **Entry & Persistence:** Opens on a Home screen with quick-start shortcuts, a template gallery, Story Kits, and an IndexedDB-backed Recent Designs strip; saves and loads local `.spress` project files (with legacy `.pub` support).
- **Workspace:** Single studio shell with a top bar, left tool rail and drawer, floating pinned Layers panel, contextual selection pill, and status bar with zoom and display overlays.
- **Print & Classroom Workflows:** Direct browser printing, 300 DPI PNG/JPEG and batch ZIP exports, commercial sRGB/CMYK PDFs, and automated quality gates (`check:tarpapel`, `check:tarpaulin`, `check:cmyk`, `check:floor`).

## Capabilities and Constraints

- **Browser Floor:** Chrome/Edge 112+, Safari 16.5+, Firefox 128+; no WebGL or required workers.
- **Document Limits:** Up to 150 pages or 4,000 elements per document.
- **Offline/Local-First:** Core editing, IndexedDB recent designs, and `.spress` file I/O work locally; optional stock-art relays (`api/pixabay.js`, `api/openaccess.js`, `api/openclipart.js`, `api/pexels.js`) require server/key configuration.

## Brand Commitments

- **Identity:** StudioPress brand identity (`public/brand/studiopress-icon-192.png`) and Home-first workspace.
- **Core Workflows:** Tarpapel 3×2 / 2×2 tiled poster workflows, Tarpaulin physical-unit banners, and commercial print export (DeviceCMYK PDF, bleed, crop marks).
- **Design Contracts:** Tarpapel and poster templates follow `docs/skills/tarpapel-design-skill.md` and `docs/skills/AGENT_DESIGN_MEMORY.md`.

## Evidence on Hand

- Production codebase in `src/` with 51 mapped designer affordances (`src/constants/designerAffordances.ts`).
- Built-in school tarpapel catalogue (`src/constants/schoolTarpapelTemplates.ts`), Story Kits, and 24-piece School & Classroom Clipart Kit (`public/assets/cliparts/school/`).
- Extensive verification scripts in `package.json` (`check:home`, `check:tarpapel`, `check:tarpaulin`, `check:cmyk`, `check:floor`, `check:affordances`).

## Product Principles

1. **Zero-install print fidelity:** Physical units, DPI awareness, bleed, crop marks, and DeviceCMYK output must be accurate enough for real print shops.
2. **Home-first, single-shell clarity:** Users start from visual shortcuts and templates on Home and work inside one unified studio workspace.
3. **Local-first reliability:** Projects save cleanly to `.spress` files and IndexedDB without requiring cloud accounts.
4. **Accessible hardware floor:** Keep rendering fast and DOM-based within the 2-core, no-WebGL browser floor.

## Accessibility & Inclusion

- Supports `prefers-reduced-transparency` with opaque fallbacks for frosted glass surfaces (`backdrop-filter`).
- Keyboard-accessible canvas nudging, layer management, and shortcut support.
