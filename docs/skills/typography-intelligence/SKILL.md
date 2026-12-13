---
name: typography-intelligence
description: Establish readable typographic hierarchy, font pairing, text fitting, and distance-aware type for Publisher Studio designs.
---

# Typography Intelligence Skill

## Objective
Make typography communicate the message clearly and contribute to the visual identity.

## Define roles
Use a controlled type system:
- **Display:** Primary headline or event name.
- **Supporting:** Theme, subtitle, or short explanatory line.
- **Functional:** Date, venue, school name, labels, and metadata.
- **Long-form:** Paragraphs or instructions, where present.

Use one display family and one highly readable text family as a normal starting point. Add another family only when it has a clear role.

## Hierarchy
- The primary message must dominate.
- Supporting text must remain visibly secondary but readable.
- Metadata must not compete with the headline.
- Use weight, size, spacing, and contrast consistently.
- Do not make every line bold, outlined, shadowed, or uppercase.

## Fit and layout
- Measure actual rendered text where the application permits; do not rely only on character count.
- Account for font metrics, line height, ascenders, descenders, and wrapping.
- Use intentional line breaks. Avoid splitting names, dates, or meaningful phrases awkwardly.
- Maintain internal padding in text containers.
- Never stretch or squash glyphs to fit.
- Do not use arbitrary font shrinking as the default overflow fix.
- First consider a wider text region, different line breaks, a shorter display face, a revised container, or a different composition.
- If text still cannot fit, surface the overflow rather than hiding or deleting content.

## Large-format readability
For tarpapel and stage backdrops, prioritize short, large, high-contrast messages. Supporting information should be limited to what viewers need at a distance. Scale type based on final physical dimensions and expected viewing distance, not only on editor pixel values.

## Effects
- Use outlines only when needed to separate type from the background.
- Keep shadows restrained and consistent.
- Avoid multiple competing effects on the same text.
- Use text backing only when it improves contrast and is integrated into the composition.

## QA
Check actual rendered glyphs, clipping, collisions, wrapping, contrast, and hierarchy at both thumbnail and full-size views.
