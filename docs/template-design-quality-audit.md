# StudioPress Template Quality Audit

## Purpose

Improve the quality of the designs users actually open and edit. This initiative is not a gallery-only redesign. Existing templates should become more intentional, visually coherent, editable, and reliable in print/export. When the editor lacks a capability needed to achieve that quality, build the missing capability as a separate feature.

## Current architecture observed

- The catalog is centralized in `src/constants/templates.ts`.
- The catalog combines authored base templates with dedicated collections for collage/web, programs/tarpapels, certificates, WordArt posters, and CHAMPS reading/tarpapel designs.
- Catalog entries carry a category, description, thumbnail color, and editable `DocumentProject`.
- The exported `TEMPLATES` collection runs most templates through `enhanceProject` and then `polishProject`. CHAMPS Reading templates are explicitly exempted from those passes.
- `templateEnhance.ts` currently applies role-based text styling, WordArt selection, bullet-list conversion, drop caps, image masks/rounding, table styling, contrast adjustments, and layout balancing.
- `templatePolish.ts` currently supplies artwork/hero placement, margin and grid snapping, vertical rhythm, text contrast correction, density relief, and a candidate comparison between the original, tidied, and editorially composed page.
- The Home gallery renders live page previews through `TemplatePagePreview`; it is not simply displaying static thumbnails.

## Initial findings

### Strengths to preserve

1. There is already a central, reusable design pipeline. Improvements can benefit many templates without duplicating one-off edits.
2. The pipeline has category-aware styling and contrast checks.
3. The polishing pass compares candidates and can retain the original when a transformation scores worse.
4. Certificate templates already have a dedicated collection with school-oriented designs and reusable layout helpers.
5. Gallery previews are rendered from the same project model users edit, supporting a meaningful what-you-see-is-what-you-get workflow.

### Risks to investigate before broad changes

1. **Heuristic headline selection:** the enhancement pass identifies the largest visible text as the headline. Largest text is not always the true title; names, dates, numerals, or decorative text may be selected incorrectly.
2. **Automatic WordArt:** a broad category palette can add heavy effects to designs that need restrained typography. Certificates, reports, menus, and publications need different levels of typographic restraint.
3. **Automatic artwork placement:** adding hero art to a low-element-count page can improve an empty layout, but can also make a deliberate minimalist design feel generic. Every affected category needs visual review.
4. **Geometry-only density checks:** summed element area can overstate clutter when elements intentionally overlap (frames, background shapes, layered decorations). Density relief must be checked for unintended resizing.
5. **Template content quality:** some base catalog examples use fictional corporate names, addresses, dates, and event details. School-facing templates should use clearly editable, context-appropriate sample copy rather than accidentally presenting fictional details as real.
6. **Visual validation gap:** code-level scores do not prove that a template looks polished at normal viewing size or after long names and different content are inserted.

## Quality rubric

Score each template from 1 (weak) to 5 (excellent) in each area:

- Composition and hierarchy
- Typography and readability
- Color harmony and contrast
- Artwork relevance and quality
- Spacing, alignment, and visual rhythm
- Content usefulness and contextual fit
- Editability and resilience to longer/shorter content
- Print/export readiness

A template should not be considered upgraded based only on a higher automated score. Human visual review and content-variation checks are required.

## Recommended first category: Certificates and Awards

Why start here:
- It is a high-value school use case.
- It has a dedicated source collection and reusable helpers, making it a contained first audit.
- It tests typography, borders, seals, school identity slots, recipient-name fit, and print layout.
- It directly complements the Bulk Certificates workflow, so long-name handling and repeatable layouts matter.

### Certificate audit checklist

- Establish a restrained, consistent hierarchy: institution/school identity, certificate title, award/recognition, recipient name, citation, date, and signatories.
- Keep recipient names readable at short, typical, and unusually long lengths.
- Preserve editable logo/seal placeholders; never insert unrelated stock artwork into school identity slots.
- Check that decorative frames do not crowd text or clip at print edges.
- Use script/display fonts selectively and pair them with highly legible body type.
- Ensure the design remains balanced when optional logos or signatories are absent.
- Verify landscape certificate page dimensions and PDF output.

## Delivery sequence

1. Audit certificate templates and select a small representative set: formal recognition, academic achievement, participation/award, and stakeholder appreciation.
2. Render and inspect those templates at full size; record specific defects before editing.
3. Improve the shared certificate design helpers only where repeated defects justify a shared fix.
4. Add regression checks for element bounds, required editable fields, logo slots, long-name fit, and page dimensions.
5. Visually compare before/after output and verify export.
6. Move to Posters & Flyers, then Tarpapels/Banners, then Publications.

## Guardrails

- Work only on `feature/template-design-upgrade`.
- Do not merge this branch or any feature PR into `master` unless the user explicitly authorizes it.
- Avoid mass transformations without before/after evidence.
- Preserve existing template IDs and project compatibility.
- Prefer shared, category-aware fixes over one-off patches, but do not force a global rule onto a category where it harms the design.
- Build missing design capabilities as separate features when the current editor cannot produce the required result.
- Report checks honestly; never claim a build, browser review, or PDF export test unless it was actually run.

## First implementation target

Begin with a certificate quality review and a small set of targeted improvements. Do not redesign the gallery first; the deliverable is better editable certificate artwork, not merely a different way to browse it.
