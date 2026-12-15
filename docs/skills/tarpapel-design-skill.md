# Tarpapel Design Skill & Production Standard
**Version:** 2.0  
**Purpose:** Design, generate, edit, and validate large-format tiled school posters (“tarpapel”) that read as one professionally composed wall display.

> **MANDATORY OPERATING RULE**  
> Read and apply this standard before creating, modifying, reviewing, or refactoring any tarpapel/poster template or its rendering code. Treat the requirements as production constraints, not optional inspiration. Do not declare a design complete until the visual and structural pre-flight checks have passed.

---

## 1. Design Objective: One Poster, Not Separate Sheets

A tiled tarpapel is one unified composition assembled from multiple printed sheets. The design must read as a single poster from approximately 2–4 meters away.

### Non-negotiable composition rules

- **No left-column prison (2×2 portrait):** Do not place all text in the left half and stack decorative stickers in the right half merely to avoid the center seam. Use a centered, full-width hierarchy.
- **No artificial horizontal void:** Do not separate stacked title words to create a large blank band at the horizontal seam. Keep title-line gaps tight—normally no more than 15% of the primary title line height—or bridge the seam with a deliberate, centered divider.
- **Seams are not layout boundaries:** Backgrounds, gradients, broad ribbons, and large decorative forms may cross seams naturally. Keep small text, faces, critical details, thin borders, and fine icons away from likely glue strips.
- **Read at a distance:** The main message must be identifiable at thumbnail size and readable at room distance. Decorative detail must never compete with the title.
- **Use the whole canvas intentionally:** Balance visual weight across the composition. Empty space is useful only when it creates hierarchy or breathing room; it must not look like an accidental blank panel.

## 2. Start With the Physical Print Plan

Before laying out content, establish the output format and print assembly.

### Supported layout archetypes

#### A. 3×2 Landscape
Example working canvas: **3293 × 1550 px**.

- Full-bleed thematic background.
- Centered hero title block, normally **55–70% of canvas width** and **25–35% of canvas height**.
- Place focal subjects in the outer thirds or lower corners. They should frame—not crowd—the title.
- Bottom footer bar: normally **110–130 px** high, full width, with up to three evenly spaced information fields.
- Footer text: normally **34–42 px bold** at the example canvas size.

#### B. 2×2 Portrait
Example working canvas: **1550 × 2208 px**.

- Top hero zone: centered title lockup/banner spanning approximately **75–85% of canvas width**, positioned in the upper third.
- Middle focal zone: one clear information card, illustration, or event-specific visual. Preserve approximately **20–30% breathing room** around the main focal block where the content permits.
- Bottom footer zone: centered, high-contrast ribbon or bar for school name, date, venue, and school year.
- Do not force all information into a narrow column. Use centered blocks and balanced full-width groupings.

### Other sizes and formats

Do not copy example pixel measurements blindly to other canvas sizes. Calculate layout values proportionally from the actual canvas dimensions. Preserve the intended physical print proportions and the 3×2 or 2×2 sheet arrangement.

### Print assembly and seam-safe zones

1. Determine the number of sheets, orientation, page order, and final assembled dimensions before designing.
2. Calculate the actual seam coordinates from the print grid. Do not assume seams are exactly at the geometric midpoint if the print plan says otherwise.
3. Create a seam-safe zone around each glue strip. As a starting point, reserve roughly **2–3% of the relevant canvas dimension on either side** of a seam for critical content; adjust for printer margins, overlap, trimming, and assembly method.
4. Keep faces, small text, dates, logos, QR codes, thin outlines, and other precision-dependent details outside seam-safe zones.
5. Allow broad backgrounds and intentional large forms to cross seams. Do not split a face, word, small icon, or important symbol across a seam.
6. If the application supports print guides, show seam guides in the editor but exclude them from the exported artwork.
7. Verify that the exported page tiles align without gaps, duplicated strips, unexpected scaling, or missing bleed.

---

## 3. Content Hierarchy and Layout Planning

Plan the information before placing decorative assets.

### Three-level hierarchy

- **Tier 1 — Hero message:** Event name or primary message. This is the dominant focal point and should be at least about **3× the visual size** of supporting text.
- **Tier 2 — Supporting message:** Theme, short subtitle, call to action, or essential event detail. Use a clear, bold sans-serif style.
- **Tier 3 — Metadata:** School name, date, venue, school year, organizer, or other secondary details. Keep it concise and legible.

Do not create extra competing headline tiers. If the poster contains many details, group them into a clean information card rather than shrinking every line.

### Layout balance

- Establish one primary focal point and, only when useful, one secondary focal point.
- Use alignment deliberately: centered, left-aligned, or grid-aligned content should follow a consistent system.
- Balance visual weight, not merely the number of objects on each side.
- Use negative space to separate content groups and improve readability.
- Avoid excessive stickers, repeated icons, unnecessary badges, and decorative elements that do not communicate the event theme.
- Never reduce the hero title just to accommodate unnecessary decoration. Remove or simplify decoration first.

---

## 4. Asset Hygiene and Thematic Integrity

Never place built-in assets blindly by filename. Inspect the actual visual content, transparency, crop, and suitability of every asset.

### Asset acceptance checks

1. **White-box border assets:** Assets with opaque white rectangular interiors (for example, floral frames, fruit borders, book-corner frames, or collaboration borders) must not be used as empty floating rectangles or clipped edge strips. Use them only as complete frames with content intentionally placed inside, or omit them.
2. **Transparency:** Reject PNGs or images with a baked-in grey/white checkerboard pattern. Confirm that transparent assets have genuine alpha transparency.
3. **Theme relevance:** Every illustration must support the event or message.
   - Medals, trophies, and laurels: Recognition, Graduation, Awards, and Sports only.
   - Christmas gifts, parols, candy canes, and other holiday-specific items: Christmas/Pasko designs only.
   - Do not reuse unrelated background thumbnails as floating stickers.
4. **Edge integrity:** Non-background decorations such as wreaths, canopies, garlands, and characters must remain fully inside the canvas unless intentionally designed as full-bleed corner framing.
5. **Aspect ratio:** Never stretch or squash illustrations, logos, photographs, or word-art. Use proportional scaling and intentional cropping.
6. **Image quality:** Avoid pixelated, watermarked, low-resolution, visibly compressed, or mismatched-style assets in large-format output.
7. **Visual consistency:** Avoid mixing unrelated illustration styles (for example, flat clipart, glossy 3D characters, and realistic photography) unless the design intentionally establishes a coherent mixed-media treatment.
8. **Logo integrity:** Do not redraw, distort, recolor, or crop an official school/agency logo unless explicitly requested. Maintain clear space around it.
9. **People and faces:** Do not cover faces with text, ribbons, stickers, or seam lines. Do not use decorative imagery that could be mistaken for real event participants.

### Thematic asset audit

For every placed asset, be able to answer:
- Does it directly support the poster's topic?
- Is its style compatible with the other assets?
- Is its crop and scale intentional?
- Is its transparency genuine?
- Is it positioned safely inside the canvas?
- Does it improve the composition?

If not, remove it.

---

## 5. Typography, Contrast, and Text Containers

### Typography

- Use a small, coordinated font system: normally one display face for the hero and one highly readable sans-serif family for supporting text.
- Avoid using many unrelated typefaces, excessive outlines, novelty fonts for body copy, or long passages in all caps.
- Preserve the shape and proportions of text. Never stretch text horizontally or vertically to force a fit.
- Use line breaks intentionally. Do not split names, dates, or meaningful phrases awkwardly.
- Keep stacked title lines visually connected. The vertical gap should normally be **≤15% of the primary title line height**.
- At the example 3×2 size, Tier 2 text should generally be **42–56 px or larger** where the content allows. Scale proportionally for other canvas sizes.
- Footer and metadata must remain readable in a reduced preview. Do not solve a crowded layout by making essential information microscopic.

### Contrast

- Dark background → bright white, gold, or cream text.
- Light background → deep navy, maroon, forest green, or charcoal text.
- Never place pale text on a pale background or dark text directly over a dark/busy photograph.
- Check contrast against the **immediate surface** behind each text element, not just the overall background.
- If the image behind text is busy, change the image crop, move the text, or add a clean theme-matched backing.

### Text backing

**Default title treatment: open-sky/open-wall WordArt.** Place hero lettering directly over a clear part of the backdrop; do not put titles in giant bordered rectangle boxes or oversized plaques. When a title's footprint must be reserved for seam checks, add a `seamGuard`: an invisible shape beneath the WordArt, with transparent fill, zero opacity, and no visible stroke. It is geometry only and must not render as a box. Use visible ribbons, pills, and cards for short kickers, subtitles, dates, and information blocks—not as large title panels. A compact visible title backing is an exception only when open-sky/open-wall lettering cannot provide adequate contrast or seam safety; keep it restrained and document the reason.

Do not use muddy grey or brown translucent rectangles as generic text holders.

Use one of the following:
- Solid or high-opacity theme-matched ribbon/card with a clean edge.
- A clear, uncluttered background region with bold text and a restrained outline or shadow.
- A deliberate gradient backing only when it improves legibility and remains visually integrated.

### Padding and clipping

- Text containers must have at least **24–36 px internal padding** at the example canvas size; scale proportionally for other sizes.
- Maintain enough room for ascenders, descenders (`p`, `y`, `g`), line spacing, and multi-line wrapping.
- No text, punctuation, year, or decorative glyph may touch or cross its container border.
- Check the final rendered text—not only the text box dimensions—because font metrics, line height, and wrapping can cause clipping.
- Use complete, clean placeholders, such as `[Month] [Day], 2026`, not dangling punctuation such as `[Month] [Day],`.
- Do not invent missing event details. Use clearly labeled placeholders when information has not been supplied.

---

## 6. Color and Visual Treatment

- Build a restrained palette from the event theme: one dominant color, one or two supporting colors, and one accent.
- Use accent colors to direct attention, not to decorate every object.
- Ensure the actual background fill matches the design specification. If the brief says “deep navy,” the rendered background must visibly be deep navy.
- Avoid muddy overlays, low-contrast gradients, excessive glow, and heavy drop shadows.
- Use shadows and outlines consistently and sparingly. They should separate elements from the background, not make the design look embossed or cluttered.
- Maintain consistent corner radii, border weights, ribbon styles, and card treatments.
- Do not use color alone to communicate critical information; preserve readable text labels.

---

## 7. Layer Stack and Element Ordering

Build the composition from back to front using this default order:

1. **Base background:** Full-bleed illustration, photograph, solid color, or gradient.
2. **Atmosphere:** Optional subtle vignette or low-opacity wash (normally 10–20%) to calm busy regions.
3. **Edge framing:** Corner garlands, ribbons, arches, or framing shapes that do not obstruct the content.
4. **Focal subjects:** Theme-matched people, characters, objects, or illustrations.
5. **Text backing:** Solid ribbons, cards, pills, and footer bars.
6. **Supporting typography:** Theme line, subtitle, labels, and metadata.
7. **Hero typography:** Main headline and any foreground word-art.
8. **Finishing details:** Small intentional accents that do not compete with the message.

This is a default stack, not permission to let decorative assets cover text. Adjust individual layers when the composition requires it, while preserving legibility and clear visual priority.

---

## 8. Responsive and Data-Driven Template Behavior

When implementing this skill in a design application:

- Use the actual canvas width and height as the source of truth. Avoid hard-coded positions that only work at one sample resolution.
- Prefer normalized coordinates, relative sizing, and reusable layout constraints for elements that must adapt to different poster sizes.
- Preserve aspect ratios for images and logos.
- Keep editable text as text; do not rasterize essential copy into a background image.
- Ensure title and footer layouts respond to longer school names, event titles, and dates without clipping or overlap.
- Provide sensible minimum and maximum font sizes. If content cannot fit within the allowed range, report the overflow and recommend a layout/content adjustment rather than silently shrinking text indefinitely.
- Treat seam guides, safe zones, bleed, and page-tile boundaries as print metadata, not visible artwork.
- Keep template content editable and make decorative assets independently selectable where the application supports it.
- Do not silently discard user-provided content when a template is resized or a layout is changed.
- When replacing an asset, preserve the intended focal hierarchy and re-check all affected spacing and contrast.

---

## 9. Required Production Workflow

Follow this sequence for every new design or substantial revision.

### Step 1 — Interpret the brief
Identify the poster purpose, audience, event, required wording, supplied logos/assets, output format, and missing details. Do not invent factual information.

### Step 2 — Establish the print plan
Confirm canvas dimensions, orientation, sheet grid, page order, margins, bleed, and seam coordinates. If a required print specification is unknown, use a clearly stated working assumption and keep it editable.

### Step 3 — Plan the hierarchy
Write down the hero message, supporting line, and metadata. Choose the focal point and decide where each content group belongs before adding decoration.

### Step 4 — Build the composition
Create the background and major zones first. Add focal subjects, text backing, typography, and only then finishing details. Respect seam-safe zones.

### Step 5 — Audit assets and text
Inspect every asset for theme relevance, transparency, quality, aspect ratio, and clipping. Check all supplied wording, spelling, dates, names, and placeholders.

### Step 6 — Inspect at multiple scales
Review:
- Full-canvas view for overall balance.
- Actual-size or print-scale view for detail quality.
- Thumbnail view for hierarchy and immediate readability.
- Each individual print tile for alignment and seam safety.

### Step 7 — Validate and revise
Run the pre-flight checklist below. Fix failures; do not merely report them. Re-render and re-check after any change that affects geometry, typography, assets, or print output.

### Step 8 — Deliver
Provide the final editable design/template and the required print-ready output. State any unresolved assumptions or limitations plainly.

---

## 10. Automated and Visual Pre-Flight QA

A design is not complete until every applicable item passes. Use programmatic checks where possible and visual inspection for issues that code cannot reliably judge.

### Geometry and tiling
- [ ] Correct canvas dimensions, orientation, and print-grid configuration.
- [ ] Seam coordinates match the actual tile layout.
- [ ] Critical text, faces, logos, QR codes, and fine details avoid seam-safe zones.
- [ ] Backgrounds and intentional wide elements cross seams without gaps.
- [ ] No unintended negative coordinates or out-of-bounds non-background elements.
- [ ] No unintended clipping at canvas edges.
- [ ] Tile exports align with no gaps, duplicated strips, or scaling mismatch.

### Composition and hierarchy
- [ ] 2×2 portrait hero title is centered and normally spans at least 70% of canvas width.
- [ ] No left-column prison or decorative sticker dump.
- [ ] Stacked title-line gap is ≤15% of primary title line height, unless a deliberate divider is used.
- [ ] One clear primary focal point; decoration does not overpower the message.
- [ ] No accidental blank band or dead void across a horizontal seam.
- [ ] Layout remains balanced at thumbnail and full-canvas views.

### Text and typography
- [ ] All required text is present and accurate.
- [ ] No text clipping, collision, awkward wrapping, or distorted glyphs.
- [ ] Text fits inside its parent container with at least 24 px padding at the example canvas size, scaled proportionally elsewhere.
- [ ] Contrast is sufficient against the immediate background.
- [ ] Title, supporting text, and metadata follow the three-tier hierarchy.
- [ ] Footer and essential information remain legible at reduced preview size.
- [ ] Placeholders are complete and do not contain dangling punctuation.

### Assets and styling
- [ ] No white-box border assets used as floating empty rectangles.
- [ ] No checkerboard-baked transparency.
- [ ] All assets are relevant to the event/theme.
- [ ] No unrelated thumbnail/background stickers.
- [ ] No stretched or squashed images, logos, or word-art.
- [ ] No low-resolution, watermarked, or visibly damaged assets.
- [ ] No unintended edge clipping or inconsistent illustration styles.
- [ ] No muddy grey translucent title boxes.
- [ ] Color palette and actual background match the design brief.

### Print readiness
- [ ] Export dimensions and resolution meet the target print requirements.
- [ ] Bleed, trim, overlap, and printer margins are accounted for where applicable.
- [ ] Seam guides are excluded from the final artwork.
- [ ] Individual tiles are in the correct order and orientation.
- [ ] Text and critical details remain intact after tile generation/export.

### Required footer rule for the example 3×2 format
- [ ] Footer bar is normally at least **110 px** high, with bold, legible information fields. Scale proportionally for other canvas dimensions.

---

## 11. Failure Handling: Do Not Hide Design Defects

If a check fails:

1. Identify the exact failing element and the reason.
2. Correct the layout, asset, typography, or export settings.
3. Re-render the affected design.
4. Re-run the relevant checks.
5. Report only genuine unresolved limitations.

Do not:
- Mark a design as passed because it looks acceptable at one zoom level.
- Ignore overflow because the editor canvas hides it.
- shrink all text to force a fit;
- move all content away from seams at the expense of composition;
- add unrelated stickers to fill empty space;
- claim print readiness without checking the tile export.

**Completion standard:** The tarpapel must read as one coherent, balanced, theme-appropriate poster; remain legible at distance; assemble cleanly from its print tiles; and pass the applicable QA checks.
