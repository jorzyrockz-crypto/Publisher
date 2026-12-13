# Tarpapel Design Skill & Layout Guidelines

> **MANDATORY:** Read and enforce every rule in this document **before** generating, editing, or refactoring any tarpapel or poster template. Do not rely on guesswork—treat these as hard layout and QA constraints.

---

## 1. Core Tiling Philosophy (Stop Over-Avoiding Glue Seams)

A tarpapel is viewed as **one unified wall poster** from 2–4 meters away—never as 4 or 6 separate A4 flyers.

- **Ban the "Left-Column Prison" on 2×2 Portrait Tarpapels:** Never cram all text into the left half and dump a vertical stack of stickers in the right half just to dodge the vertical center glue seam. Use a **centered, full-width poster hierarchy**.
- **No Giant Dead Voids Over Horizontal Seams:** Do not push stacked title words far apart (e.g., `READING` / `CORNER` or `RECOGNITION` / `DAY`) to leave a massive blank band across the middle seam. Keep vertical gaps between stacked title lines tight ($\le 15\%$ of the primary line height), or bridge the seam cleanly with a centered decorative divider.
- **Smart Seam Safety:** Keep small body text, faces, and fine icons off the glue strips, but let backgrounds, wide title ribbons, and full-width header cards span across the canvas naturally.

---

## 2. Layout Archetypes by Format

### A. 3×2 Landscape Tarpapel (e.g., `3293 × 1550 px`)
- **Canvas:** Full-bleed thematic background (scene, stage, or deep rich solid/gradient).
- **Hero Title Block:** Centered horizontally, spanning **55–70% of canvas width** and **25–35% of canvas height**. Stack lines tightly as one cohesive lockup.
- **Flanking Elements:** Anchor focal subjects (e.g., reading kids, trophies, garlands) in the left and right outer thirds, grounded near the bottom bar or framing the corners.
- **Footer Bar:** Full-width solid high-contrast bar along the bottom edge, **110–130 px tall**, with 3 evenly spaced placeholder fields in **34–42 px bold** text.

### B. 2×2 Portrait Tarpapel (e.g., `1550 × 2208 px`)
- **Top Hero Zone:** Centered title banner/lockup spanning **75–85% of canvas width**, anchored in the upper third.
- **Middle Focal Zone:** Clean, centered info card or focal illustration with generous breathing room (20–30% open space around key blocks).
- **Bottom Footer Zone:** High-contrast ribbon or footer bar for school name, date, venue, and school year—centered and readable from across a room.

---

## 3. Asset Hygiene & Strict Thematic Matching

Never place built-in assets blindly by filename. Every graphic must pass these checks:

1. **Ban White-Box Border Assets as Floating Stickers:**
   - Assets that have an opaque white rectangular interior (floral frames, fruit borders, book-corner frames, collaboration borders) must **never** be placed as empty floating rectangles or clipped strips along the canvas edge.
   - Either use them properly as a full container frame with text centered inside, or omit them completely.
2. **Ban Broken Transparency:**
   - Never use any PNG/image asset that has a baked-in grey/white checkerboard background.
3. **Strict Theme Relevance (No Filler Stickers):**
   - **Medals, trophies, and laurels:** Use *only* on Recognition, Graduation, Awards, and Sports templates. Never place gold star medals on Reading Corner, Buwan ng Wika, Nutrition Month, School Welcome, or Birthday posters.
   - **Holiday assets:** Keep Christmas gifts, parols, and candy canes strictly on Christmas (`Pasko`) templates—never on School Welcome or Birthday posters.
   - **No unrelated mini-photos:** Do not paste tiny thumbnail versions of another template's background (e.g., a Buwan ng Wika bamboo gate on a Sports Pep Rally, or a stage photo on a Birthday poster) as floating stickers.
4. **No Accidental Edge Clipping:**
   - Non-background decorative assets (wreaths, canopies, garlands) must sit cleanly inside the canvas bounds unless intentionally designed as full-bleed corner framing. Never leave tiny chopped-off strips poking down from the top edge.
5. **Preserve Aspect Ratios:**
   - Never stretch or squish text, word-art, or illustrations.

---

## 4. Typography, Contrast & Backing Rules

1. **Ban Muddy Grey Translucent Boxes:**
   - Never slap dull, semi-transparent grey/brown rectangles over bright artwork to hold text.
   - Instead, use either:
     - Crisp, solid or high-opacity theme-matched ribbons/cards with clean borders, **or**
     - Bold text with strong outlines/drop-shadows placed over a clean, uncluttered region of the background.
2. **Strict Contrast Enforcement:**
   - **Dark background $\rightarrow$ bright white/gold/cream text.**
   - **Light background $\rightarrow$ deep navy/maroon/forest/charcoal text.**
   - Never place pale yellow/lavender/cream text on a pale background, or dark red/purple/green text directly over dark or busy photography.
   - If the template description specifies a dark background (e.g., "deep-navy field"), verify the actual background fill matches it.
3. **Scale & Hierarchy (3 Tiers Only):**
   - **Tier 1 (Hero Title):** Dominant focal point, at least $3\times$ larger than supporting text.
   - **Tier 2 (Subtitle / Theme Line):** Bold, clean sans-serif, minimum **42–56 px** on 3×2 banners (proportionally scaled on 2×2).
   - **Tier 3 (Footer / Metadata):** Clean, bold, legible in thumbnail previews and at wall distance.
4. **Anti-Clipping & Inner Padding:**
   - Every card, pill, or ribbon containing text must include at least **24–36 px of inner padding** on all four sides.
   - No descenders (`p`, `y`, `g`), last lines, or years (e.g., `2026`) may touch or overflow the container border.
   - Verify placeholder formatting has no dangling punctuation (e.g., `[Month] [Day], 2026`, not `[Month] [Day],`).

---

## 5. Layer Stack (`zIndex` Order)

Always build elements from back to front in this exact order:

1. **Base Background:** Full-bleed illustration, solid color, or gradient.
2. **Subtle Atmosphere:** Soft vignette or low-opacity wash (10–20%) if needed to calm busy areas.
3. **Edge Framing:** Corner garlands, ribbons, or architectural arches (never blocking the center text).
4. **Focal Subjects:** Theme-matched characters, trophies, parols, or illustrations.
5. **Text Backing:** Solid ribbons, clean cards, pills, and the bottom footer bar.
6. **Typography & Word-Art:** Subtitles and metadata first, hero headline on top.

---

## 6. Automated Pre-Flight QA Checklist (Run Before Finishing)

Before committing or outputting any template, verify every item programmatically or by coordinate inspection:

- [ ] **No Left-Column Prison:** On 2×2 posters, the hero title is centered and spans $\ge 70\%$ of the canvas width.
- [ ] **Tight Title Lockup:** Vertical gap between stacked title lines is $\le 15\%$ of the primary title height.
- [ ] **Zero Text Clipping:** Every text element's rendered bounding box fits inside its parent card/pill with $\ge 24\text{ px}$ padding on top, bottom, left, and right.
- [ ] **No Out-of-Bounds Stickers:** No non-background element has negative `x`/`y` coordinates or overflows `canvasWidth`/`canvasHeight`.
- [ ] **Zero Muddy Overlays:** No dull grey translucent rectangles behind titles.
- [ ] **Contrast Verified:** Every text element has high contrast against its immediate background (card, ribbon, or canvas).
- [ ] **Asset Audit Passed:** Zero white-box border stamps, zero checkerboard PNGs, and 100% theme-matched stickers.
- [ ] **Readable Footer:** Footer bar is $\ge 110\text{ px}$ tall (on 3×2) with bold, legible placeholder text.