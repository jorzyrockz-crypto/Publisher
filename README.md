# Microsoft Publisher (Web Clone)

An authentic, modern, desktop-grade clone of **Microsoft Publisher** built with React 19, TypeScript, Tailwind CSS, and Vite.

![StudioPress identity](public/brand/studiopress-icon-192.png)

---

## 🌟 Key Features

### 0. Home Screen (default view)
- **The app opens on Home, not on a blank page**: a navigation rail, a search-first hero, a Recent Designs strip and a visual template grid. See `docs/home-screen.md`.
- **Frosted chrome**: the top bar and rail are glass over four soft pastel blooms, and the gallery slides under the bar — with opaque fallbacks for engines without `backdrop-filter` and for `prefers-reduced-transparency`.
- **Six pastel shortcut cards** in the hero — Tarpapel (3×2), Reading Corner, A4 Poster, Photo Collage, Social Media, Blank Canvas — each with its own clay-rendered illustration, its own tint, hairline and coloured title, in light and dark.
- **Create a Design** popover: Blank A4, Tarpapel 3×2, Landscape Banner or a custom size — a tarpapel canvas arrives with its 3 × 2 print grid already set.
- **Recent Designs**: every save keeps a copy in IndexedDB (with a page-1 thumbnail) so it can be reopened from the strip or from My Projects.
- **Resume Editing** in the Home top bar returns to the exact document you left; the editor is unmounted while Home is on screen, so nothing is lost and nothing intercepts your typing.
- **Story Kits** shelf: the asset packs with their artwork, plus one-click `.zip` import and removal.
- The gallery is one scrollable category row plus a `Portrait / Landscape / Tiled` filter over a responsive four-column grid, with hairline cards, sheet badges and a hover `Use Template`.

### 1. One Shell: The Designer
- **A single workspace.** The editor used to ship two shells — a Publisher-style ribbon and a Microsoft-Designer-style studio — and the studio is the one that survived. `docs/designer-migration.md` is the record: a command-by-command audit, four phases, and the deletion of ~2,240 lines of ribbon.
- **Top bar**: instant save (`.spress`), undo/redo, export to PDF, print, Backstage, install/theme/shortcuts, and a live artboard-size chip with orientation and in-place resize.
- **Left tool rail with one drawer**: Edit (page size, orientation, **margins**, fill, view mode), Text, Media, Stock Art, Tools (collage, tarpaulin, Story Kits, School Clipart), Visuals (photos, shapes, lines, tables, QR, editorial blocks, **stickers**), Collage, Brand, Pages (thumbnails, list/spreads/booklet, add/duplicate/reorder/delete, rename, master page), Settings. There is no View drawer: zoom lives in the status bar, the canvas layouts on the canvas pill, and the display overlays in a **Display** popover on the status bar. Layers is not in there: it is the one surface that is *not* a drawer, and it is pinned above the canvas pill on purpose (see below).
- **Pinned Layers panel**: a `Layers` button in the sheet bar, immediately before `Templates`, opens the layer list in a floating panel that **stays open until you close it** — canvas clicks, selections, page switches and drawer toggles leave it alone; the `✕`, `Escape`, the trigger, or a full-screen modal close it. It is clamped to the canvas workspace (`[data-canvas-workspace]`): opening the Inspector or dragging a drawer re-lays it out instead of covering them, and it sits above the canvas pill so the pill stays usable. 264 px wide, 40 px rows, a page filmstrip at its head, collapse to a one-line strip. **Opening it makes room rather than covering the work**: if the panel lands over the active paper, the canvas scales that paper *down* and slides it into the space left of the panel in 160 ms — and on close puts the view back, unless you have zoomed or panned since. A panel that covers nothing moves nothing, nothing rescales mid-gesture, and ⤢ fits beside it. See `docs/layers-canvas-fit-plan.md`. It is where layers are *worked in*: click / Ctrl-click / Shift-range select, a six-button action bar at two or more (group, ungroup, front, back, duplicate, delete), right-click or press-and-hold for the row menu (rename, duplicate, select-same-type, group, lock, hide, delete), drag to reorder, and `Ctrl+G` / `Ctrl+]` / `Ctrl+[` are the canvas's own handlers, not a second implementation. **Drag a layer onto another to make a folder** — drop on the middle of a row to group, on its edge to reorder, on an existing folder to file it there. Folders are named and coloured (eight label colours), rename on double-click or `F2`, collapse with the chevron, and member rows carry the folder's colour as a left rule. The drawer used to carry a `Pages | Layers` segmented control; the switch is gone, `Pages` is the drawer's only job, and the layer list exists once. Plan: `docs/pages-layers-plan.md`.
- **Requirements**: Chrome/Edge 112, Safari 16.5 or Firefox 128 — and any 2-core machine from around 2016 with hardware acceleration on. No WebGL, no workers, nothing to install. The floor, the tiers and the reasoning are in `docs/requirements.md`, and `npm run check:floor` fails if the source starts using something newer.
- **Document limits**: 150 pages or 4,000 elements, whichever comes first — about 26,000 DOM nodes at the caps, measured rather than guessed (`npm run measure:pages`, `docs/canvas-capacity.md`). At either cap the add and duplicate controls grey out with the reason in the tooltip; nothing is silently dropped.
- **Per-artboard chrome** in artboard view, arranged around the paper: the **name above** it (drag to move, double-click or `F2` to rename), **add / duplicate / delete in a column down its right edge**, and the **size below**. Nothing disappears or shrinks at any zoom: the chrome is one fixed size, and the space for it is reserved up front — artboards sit 240 px apart, across and down, which is what the action column needs beside a paper and the name plus size need between two rows at the canvas's smallest zoom (20 %). Documents that arrive tighter than that are tidied once on load, and a snap never lands a paper inside its neighbour's gutter. Papers can also be dragged to any position with edge snapping.
- **Empty canvas is the escape hatch**: clicking the pasteboard — or the blank part of the paper — clears the selection *and* folds the drawer, the Inspector and the pinned Layers panel in one click. A marquee drag is measured and does not count as a click, and clicking artwork or chrome dismisses nothing.
- **Contextual pill** on the canvas for the selection: rotate, crop, image adjustments, fill, stroke, align, group, union, z-order, flip, lock, duplicate, delete.
- **Where the ribbon's commands went**: File/Backstage → top bar · Formatting → the contextual pill and the text bar · Insert → the Visuals drawer plus the `+` menu (page number, mail merge, tarpaulin) · Page Design → the Edit drawer and Brand Studio · View → the status bar (zoom, **Display** overlays), the canvas pill (layouts) and the Pages drawer (master page). The audit behind that mapping is `src/constants/designerAffordances.ts` — 51 affordances, each with a file and symbol, checked by `npm run check:affordances`.

### 2. Desktop Publishing Page Layout Engine
- **Multi-Page Management**: Add, duplicate, reorder, and delete pages with live miniature preview thumbnails.
- **Precision Rulers**: Dynamic horizontal and vertical rulers marked in inches with real-time mouse coordinate tracking.
- **Magnetic Snapping & Smart Guides**:
  - Drag from rulers to pull out custom cyan guide lines.
  - Magnetic alignment to page borders, margins, and center points.
  - Pink/cyan smart guide lines show up dynamically when elements align with one another.
- **Transform & Manipulation**:
  - 8-point bounding box resize handles.
  - 360-degree rotation handle with live angle readouts and snap increments.
  - Marquee drag selection to select multiple elements at once.
  - Arrow keys nudging (1px standard, 10px with Shift).

### 3. Classic Microsoft Publisher Elements
- **Text Boxes / Frames**:
  - Rich typography (font family, size, weights, line height, colors).
  - Multi-column layout (1, 2, or 3 columns with gutter spacing).
  - Drop Caps (classic large decorative initial letter).
  - WordArt styling (Rainbow Gradient, Gold 3D Extrusion, Cyan Outline, Retro Pop).
- **Geometric Vector Shapes**:
  - Rectangles, Rounded Rectangles (with corner radius), Circles, Triangles, Stars, Banners, Callouts, Block Arrows, Diamonds, Hearts.
  - Custom fills, stroke widths, dash patterns, drop shadows, and embedded text labels.
- **Picture Tools**:
  - Image insertion, aspect ratio lock, brightness/contrast adjustments.
  - Masking to shapes (Circle, Rounded, Star).
  - Publisher "BorderArt" decorative borders.
- **Interactive Tables**:
  - Editable cell contents, custom header and cell background colors, and border widths.
- **Stock Art Sources**: nine live sources (ten with a Pexels key), searched together:
  - **Built-in graphics**, **Iconify** (200k+ icons) and **Wikimedia Commons** — no key.
  - **Openverse** — keyless CC imagery that works on static hosts.
  - **Clipart.Free** — optional key, with a CORS proxy.
  - **Pixabay** — server-side `api/pixabay.js` relay with type/orientation filters, paging and photographer credits.
  - **Unsplash** — hotlinked photos with UTM-tagged attribution and the required download-event tracking.
  - **Public-domain museum art** — Art Institute of Chicago and the Cleveland Museum of Art via `api/openaccess.js`; keyless, CC0, and the best source for engravings, ornaments and botanical plates.
  - **Openclipart** — 100k+ CC0 SVGs via `api/openclipart.js`; the only true-vector source, so a drawing stays crisp at poster size.
  - **Pexels** — fully implemented behind `api/pexels.js`, but **self-hiding**: Pexels paused new key issuance in late 2026, so the tab appears only when a deployment already holds `PEXELS_API_KEY`.
- **Search that respects the network**: results are fetched on intent (Enter or a ~700 ms pause, never on a single character) and each query is cached for five minutes, so retyping is instant.
- **Building Blocks**:
  - Tear-off Coupons with dashed scissor lines.
  - Pull Quotes with large quotation marks.
  - Newspaper Mastheads with volume and date bars.
  - Award badges and ribbon seals.

### 3b. School & Classroom Clipart Kit
- **24 text-free transparent PNGs** in `public/assets/cliparts/school/`, filed by what they do on a page — **Corners** (4), **Side Borders** (4), **Ribbons** (4), **Dividers** (2), **Seals** (3), **School Props** (7) — and reachable from *Stickers ▸ School Kit* (with the six sub-filters) and from the sidebar's own **School Clipart** panel. Ornaments ship with a clean alpha edge and only the seven props carry a die-cut rim, but **every piece inserts with `isSticker: false`** — pre-cut art has nothing for the renderer's contour stack to draw. The two dividers are finished by the cutter's **sampled-gold hairline extension**, which carries each side's rule out to the margin in the line's own colour, so a rule spans edge to edge.
- **Ornaments carry no sticker rim**: corners, side borders, ribbons, dividers and seals are cut with clean alpha edges and insert with `isSticker: false` and `objectFit: contain`, so they sit on white, ivory or tinted paper without a cut-out line. Only the **cartoon props** are die-cut, with the dilated foreground-mask rim baked into their pixels — and because that rim is already in the art, they insert flat too (`isSticker: false`): turning sticker mode on would build an 8–16 layer `drop-shadow` stack over pixels that need none.
- **One corner covers four**: every corner is authored top-left and every side border is centred in its canvas, so the existing **Flip H / Flip V** buttons mirror them across all four edges without re-drawing anything. The art contains no words, letters or numbers — the teacher's own editable text always goes on top.

### 4. Pre-Built Professional Templates
1. **Corporate Trifold Brochure**: 3-panel corporate layout with inside flaps, mission statements, and coupons.
2. **Global AI & Tech Summit Flyer**: Event flyer with banner, WordArt headline, agenda table, and register CTA.
3. **Award Certificate of Excellence**: Formal framed certificate with gold seal badge and signature lines.
4. **Executive Business Card**: Standard 3.5" × 2" format with modern typography and contact layout.
5. **Community Newsletter**: 2-page newspaper layout with 2-column article, drop cap, and event sidebars.
6. **Blank Publication**: Clean canvas ready for custom design.

### 5. Export & Publishing
- **CMYK PDF for print**: Backstage ▸ Export ▸ Commercial PDF has a **Colour** switch — sRGB (the shop's RIP converts, blind) or **CMYK** (we convert, in the open). The CMYK file is flattened, converted with black generation and an ink ceiling of 280 % on banner PVC / 300 % on paper, and written as a real DeviceCMYK PDF — greys on the black plate alone, no four-plate greys, crop marks as vector in the black plate. It is not an ICC transform (no CMYK profile exists in a browser), but the numbers *are* CMYK, so a shop prints them as written instead of converting your design a second time. `npm run check:cmyk` (43 checks, including a re-parse of the xref), `docs/cmyk-print.md`.
- **PDF Export**: Generates multi-page PDF documents ready for printing, and the sheet is the *physical* size — letter is 612 × 792 pt, a 4 × 8 ft banner is 48 × 96 in. (It used to treat a design pixel as an inch, which made every exported page 96 times too large; `npm run check:tarpaulin` holds both ends now.)
- **Tarpaulin**: nine banner cuts from 2 × 3 to 6 × 8 ft, in the artboard menu's own group and read in feet because that is how a shop sells them — per square foot. Banner pages carry their own pixels-per-inch (48) so a 4 × 8 ft page is 2 304 × 4 608 px rather than 36 864, and every inch-based calculation reads it: the size readout, the PDF page box, the bleed, and the picture warning. Properties shows a picture's **DPI at the size it prints**, what it would need, and how many pictures on the page fall short of the size's target — 150 dpi up to four feet, 100 beyond it, because a banner is read across a room and 300 dpi buys nothing. `npm run check:tarpaulin` (50 checks), `docs/tarpaulin.md`.
- **Print-Shop Ready**: Optional **bleed** (0.125" / 0.25") with mirrored edge extension plus **crop marks and trim guides**, so files drop straight into a commercial press workflow.
- **Image Export**: 300 DPI PNG and JPEG image exports — 300 DPI *of the printed size*, so a banner page reports the figure the canvas can afford instead of claiming one.
- **Batch Export**: **All Pages as PNG (ZIP)** renders every page at its own 300-DPI-equivalent (capped, and labelled with the real number) and packages them into a single download (JSZip loads on demand, with live progress).
- **Project File**: Save and reload `.spress` files directly to disk (files saved under the old
  `.pub` name still open).
- **Print**: Direct browser print integration formatted for exact page sizes.

### 6. UI Shell & Design System
- **"Iris" accent palette**: a Radix-Violet design token set (`#6e56cf`) defined in `src/index.css` — deliberately distinct from Microsoft Publisher's green, with an ink ramp that meets WCAG AA (≥4.5:1) at 10–11px label sizes.
- **Tokens actually bound**: the same `--sp-*` set is exposed to Tailwind through an `@theme inline` block, so components write `text-accent-ink`, `bg-surface` and `border-line` instead of re-deriving hexes — one accent family, a four-step integer type scale (10/11/12/13 px), two radii and one elevation shadow. Changing the accent is one line in `src/index.css`.
- **Light and dark**: dark mode redefines those same tokens under `html.dark`, so every token-based surface, border and text adapts in one place while the paper canvas keeps its true print colours. The switcher lives in the Quick Access Toolbar.
- **The whole editor is the studio shell**: labelled left rail, single drawer, floating contextual pill and touch-friendly panels. Its **Visuals** drawer searches the same keyless-first photo sources (Pixabay, Unsplash, Openverse, museum art) with a 500 ms intent debounce and a five-minute cache, and the top bar carries the artboard size as a live chip with orientation and resize.
- **Installable**: PWA manifest and service worker (`public/manifest.webmanifest`, `public/sw.js`) with a splash screen, so it installs like a desktop app.
- **What's new**: a quiet chip in the status bar's utility tail carries the release notes. When the stored release id is not the current build's, it gets a 5 px dot and one breath of motion — a 260 ms rise and a single ring pulse, nothing at all under `prefers-reduced-motion` — and opening it marks the release read. The chip stays afterwards as a place to look back at, because a changelog you can only see once is a changelog you have to screenshot. Notes are authored, not generated: `src/constants/whatsNewRelease.ts`, three releases deep, held to shape by `npm run check:whatsnew`. The copy travels with the panel in a chunk loaded on first open — the chip itself only needs `src/constants/currentRelease.ts` (an id and a label), so a button in the status bar does not carry four groups of paragraphs into the entry bundle. The panel shows the release **sliced per group** — New features, Print & export, Improvements, Look & feel — one group per slide, with chevron next/back (they wrap, and ArrowLeft/Right and a horizontal swipe do the same), dots and an `n / m` count, and a clay banner on every group (an easel and layered panels, a tarpapel printer, a monitor and magnifier, the hummingbird with its six palette dots — the same claymation material as the tool art on Home). The image stays optional in the data, so a release whose improvements are all invisible does not have to invent a picture. `docs/whats-new-plan.md`.
- **Universal font styles**: type is restyled by the *job* it does, not by its box. Eight schemes — DepEd Prestige, K–3 Classroom, Modern Studio, Editorial Serif, Bold Poster, Classic Academic, Playful Pop, Swiss Minimal — each four families (display, script, body, meta), inferring a role per text element from its style tag, size and face. **Brand ▸ Schemes ▸ Font Styles** applies one document-wide; **Custom Universal Fonts** builds your own four-face voice for this page or all pages. The Old English DepEd header and anything locked are `fixed` and skipped unless **Include DepEd / Fixed Headers** is ticked — it starts unchecked — and every touched box is refitted, so a wider face comes down in size instead of clipping. One change is one commit, so one Undo. Properties ▸ Typography adds **Apply to All…** to spread one box's type to every box doing the same job (`font-only` or the whole face, this page or every page), and word art keeps its paint colour. Held to 71 checks by `npm run check:fonts`; `docs/font-schemes-plan.md`.
- **Scales to the screen**: the shell is drawn in CSS pixels tuned for a ~1440 × 900 window, so on a 27" 2560-wide monitor at 100 % the chrome looked shrunken while the canvas soaked up the extra width. One number — `--sp-ui-scale` on `:root`, applied as `zoom` on the html element — makes the shell lay itself out for a smaller CSS viewport, so the chrome keeps its proportions instead of being painted bigger. **Auto** by default (1600 → 110 %, 1920 → 125 %, capped at 125 %, short windows stay small), overridable to Auto / 100 / 110 / 125 % in **Settings ▸ Appearance**. The artwork does not grow with the chrome — the canvas paints `--sp-zoom` divided by the scale — every measured rect that feeds a scroll offset or a `position: fixed` coordinate goes through one conversion (`toLayoutPx`), and print resets the scale to 1. `docs/display-scale.md`.
- **Compact chrome**: a 46px top bar carrying only identity, file access, save/undo/redo and the primary export; one drawer at a time (the rail closes it when you press the active tab, `Ctrl+F1` too); and a triaged status bar that drops non-essential metadata on narrow viewports. The division is deliberate: **the top bar carries verbs, the status bar carries nouns** — page *n* of *m*, the **artboard chip** (size, orientation, and the menu that changes both, opening upward from the bar), selection geometry, save state and zoom. The status bar also holds the **Display** popover (rulers, guides, grid, tarpaulin tiles — the one thing the retired View drawer had that nothing else did), the `?` cheatsheet and the one-time **Install app** offer (dismissible, remembered), so none of them crowd the top bar; theme lives in Settings ▸ Appearance. **Zoom has exactly one home** — that status-bar cluster: a `−` / slider / `+` rail for stepping, and the percentage itself as the trigger of a menu of levels (300 / 200 / 125 / 100 / 75 / 50 / 25 %, then **Fit** and **Fill** below a hairline, with a tick on the one you are at) — while the floating canvas pill keeps only what is scoped to the canvas: pointer mode (select/pan) and **one** page-layout button that names the current view and opens the four choices as a labelled menu — four icon-only buttons for one mutually exclusive fact was a lot of a floating surface to spend.
- **Contextual selection toolbar**: align / distribute / z-order / group / duplicate / lock / delete float at the bottom of the canvas, so common object work never requires the inspector.
- **Collapsible inspector**: every inspector section is a fold-out card with a clickable header, and the sticky header shows the current selection type.
- **Consistent zoom**: one 20–300% range everywhere. The status bar's percentage opens a menu of levels — 300 / 200 / 125 / 100 / 75 / 50 / 25 %, then **Fit** and **Fill** — with a tick on the one you are at; **Fit** ticks against the same usable rectangle the automatic fits use, so with Layers open it means *fitted beside the panel*. Stepping stays on the `−` / slider / `+` rail, and the typed field plus the separate fit icon retired: a named level is one click, and a second copy of Fit in the rail was the canvas pill's old mistake. `docs/zoom-menu-plan.md`. Zoom is painted, not re-laid-out: the paper keeps its design size and is scaled by one CSS property, and it is promoted to its own compositing layer **only for the length of a gesture** — after that the hint is withdrawn and the page is painted again at the scale you stopped at, because a promoted layer is a texture and a stretched texture is blur. That is why 240 % is sharp rather than soft; `npm run check:zoom-crisp`, `docs/zoom-crispness.md`.

### 7. Smart, Document-Aware Colour Picker
Every colour swatch in the app (37 of them — fill, stroke, text, table, page background, collage, brand kits) now opens a **smart palette** derived from the document you are editing:
- **Mined colours** — every fill, stroke, text and table colour in the project, weighted by page and by element area, so the palette reflects the artwork rather than a generic rainbow.
- **Harmonies** — complementary, split-complementary, analogous and triadic sets generated from the dominant hue, plus tints/shades and neutrals tuned to the page background.
- **Role-aware filtering** — text swatches are auto-adjusted until they clear **WCAG AA (4.5:1)** against the surface they land on, fills are rejected if they vanish into the background, and background swatches are only offered when the document's text stays readable on them.
- **Click the swatch itself** to open the palette (no extra badge crowding the control); a hex field and a **Custom colour…** button keep the system colour wheel one click away.
- Hollow dot markers flag swatches that were lightened/darkened to pass contrast; tooltips show the hex and the measured contrast ratio.

Logic lives in `src/utils/documentPalette.ts`; the UI is `src/components/common/ColorInput.tsx`, a drop-in replacement for `<input type="color">`.

### 8. Performance & Static Hosting
- **Code-split bundle**: the editor shell loads first; every modal (`Backstage`, `AI Image`, `Collage`, `Mail Merge`, `Brand Board/Kits`, `Shortcuts`) and the export stack (jsPDF, html2canvas, JSZip) are lazy chunks. Initial JS dropped from ~1.9 MB to ~0.9 MB (−52%).
- **Auto-fit on load**: the artboard measures the real viewport on first paint and zooms to frame Page 1 exactly — no clipped pages on 1280×800 laptops.
- **IndexedDB document storage**: projects save to IndexedDB, which (unlike `localStorage`'s ~5 MB) comfortably holds photo-heavy documents — a 1280px stock photo is ~550 KB as a data URL. `localStorage` keeps only a small mirror for instant boot, whichever copy has the newer timestamp wins, and `navigator.storage.persist()` asks the browser not to evict it. The status bar reports the backend and document size. Logic lives in `src/utils/workspaceStorage.ts`.
- **AI Type Studio (free, keyless)**: the WordArt gallery can write the headline and pick the treatment for you. A free text model suggests 3–4 display phrases with a matching one of the 20 WordArt styles, tuned by mood (elegant / bold / playful) and by whether the page is dark. Ideas land as **real editable text**, not a flattened image, so they stay sharp in PNG/PDF export and can be restyled afterwards. The model is reached through `api/ai.js`; when it is busy or unreachable the panel falls back to local suggestions and says so. Logic lives in `src/utils/aiTypeStudio.ts`.
- **Works on GitHub Pages and Vercel**: Cloud AI (Pollinations), Iconify, Wikimedia and Openverse are called directly from production builds (all CORS-enabled); Clipart.Free can use an optional CORS proxy, and Pixabay, museum art and Openclipart each need their bundled Vercel function (`api/pixabay.js`, `api/openaccess.js`, `api/openclipart.js`). See [docs/static-hosting.md](docs/static-hosting.md) and [`workers/clipart-proxy.js`](workers/clipart-proxy.js).
- **Vercel**: the `studiopress` project builds fine (`npm run build` → `dist/`), but push-to-deploy is disabled and Deployment Protection gates non-production URLs behind a Vercel login — see the [Vercel checklist](docs/static-hosting.md#vercel-checklist-project-studiopress) before assuming the deployment is broken.
- **Gallery art is weighed, not assumed**: every bitmap under `public/assets` has a ≤400px WebP in a `thumbs/` folder beside it (59 of them, **1.0 MB** standing in for 22 MB of art; the clipart kit is cut to 256 px for its ~130 px tiles), and the preview renderers ask for that while the canvas and export keep the original. Eight gallery cards in view cost 640 kB of art; before the renditions they cost ~8 MB. `StickerDef.thumbSrc` and `SampleGraphic.thumbSrc` carry the light copy beside the heavy one, so a panel lists with the thumb and places with the original. Listing surfaces are held to `loading="lazy"` + `decoding="async"` on every file-backed image and `content-visibility: auto` on their grids — that is what lets the clipart kit grow to hundreds of pieces without a panel that warms up on open. Add art with `npm run assets:thumbs`; `npm run check` (CI runs it on every push) fails by filename if a thumb is missing, stale, or eager. See [docs/asset-weight.md](docs/asset-weight.md).
- **Clipart packs that do not ship with the app**: `src/utils/remoteAssetCache.ts` loads a `manifest.json` plus its WebP files from a CDN or a Cloudflare-Worker-proxied Drive folder, fetches them **with CORS**, and keeps the Blobs in IndexedDB (`studiopress_asset_cache`) — so a pack works offline after its first load, and drawing it never taints `<canvas>` (an untainted export is the whole point). One dead file lands in `failed` instead of sinking the pack; `npm run check:cache` holds the loader to 39 assertions. Try it with `npm run dev` and `?pack=/packs/demo/manifest.json`. See [docs/remote-asset-packs.md](docs/remote-asset-packs.md).
- **One shell, one engine**: the ribbon retired in four phases — parity audit, gap closure, default flip, deletion — and `src/constants/designerAffordances.ts` is what is left of the audit: 37 affordances, each naming the file and symbol that prove it is still reachable from the Designer's rail, drawer, context bar or Inspector. `npm run check:affordances` fails if a control disappears, and it also refuses a second shell (no `src/components/ribbon/`, no `workspaceMode`, one top bar, one rail). The sticker catalogue — the last ribbon-only feature — now renders from a single `StickerLibrary` in the Visuals drawer. [`docs/designer-migration.md`](docs/designer-migration.md) has the phases, the deletion inventory and the hazards.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- npm

### Installation & Run
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Open **`http://localhost:5173`** in your browser.

```bash
# Template rules + weight budgets (what CI runs)
npm run check

# After adding or re-cutting art in public/assets
npm run assets:thumbs
```

---

## ⌨️ Keyboard Shortcuts

Press `?` (or the keyboard icon in the Quick Access Toolbar) for the in-app
cheatsheet with a live filter.

| Shortcut | Action |
| --- | --- |
| `Ctrl + S` | Save publication (`.spress`) |
| `Ctrl + P` | Open **File ▸ Print Publication** |
| `Ctrl + K` | Command search |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo |
| `Ctrl + C` / `Ctrl + V` | Copy / Paste |
| `Ctrl + D` | Duplicate selected element |
| `Ctrl + G` / `Ctrl + Shift + G` | Group / Ungroup selection |
| `Ctrl + ]` / `Ctrl + [` | Bring forward / send backward (add `Shift` to jump to front / back) |
| `Ctrl + A` | Select all elements on active page |
| `Delete` / `Backspace` | Delete selected element(s) |
| `Arrow Keys` | Nudge element by 1px |
| `Shift + Arrow Keys` | Nudge element by 10px |
| `Space` + drag | Pan the pasteboard |
| `H` / `V` | Hand (pan) / Select tool |
| `Ctrl + Wheel` | Zoom in / out |
| `Escape` | Deselect all / close dialog |
| `?` | Shortcuts cheatsheet |
