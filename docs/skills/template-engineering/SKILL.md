---
name: template-engineering
description: Implement reusable design intelligence and template improvements safely in Publisher Studio.
---

# Template Engineering Skill

## Objective
Translate design principles into maintainable application behavior without breaking existing editor capabilities.

## Inspect the architecture first
Before editing:
- locate template definitions and their types;
- identify template loading, gallery, preview, and editor flows;
- identify rendering and export paths;
- inspect shared layout, typography, asset, and color utilities;
- inspect existing tests and validation scripts;
- determine which behavior is already implemented.

Do not assume a file path, component, or API. Search the repository.

## Implementation principles
- Prefer reusable layout and design utilities over template-specific hacks.
- Keep content data separate from layout logic where the architecture allows.
- Use normalized or canvas-relative geometry for responsive templates.
- Preserve editability and independent selection of elements.
- Keep text editable; do not flatten required copy into a background image.
- Preserve stable template IDs and user documents.
- Handle long titles, long school names, missing optional details, and alternate aspect ratios.
- Define sensible type-size limits and explicit overflow behavior.
- Make asset selection and replacement predictable.
- Avoid hidden fallback behavior that silently discards content.
- Keep print metadata separate from visible artwork.

## Design intelligence architecture
Where appropriate, separate these concerns:
1. **Brief interpretation:** classify purpose, audience, content density, format, and tone.
2. **Layout selection:** choose a composition archetype.
3. **Design tokens:** palette, type roles, spacing, radii, line weights, and effects.
4. **Content fitting:** measure and place text without destructive shrinking.
5. **Asset direction:** select and position coherent imagery.
6. **Quality checks:** detect measurable defects and provide actionable findings.
7. **Rendering/export:** produce the actual editable and printable output.

Do not describe a rules-based heuristic as an AI model. Clearly identify deterministic rules, model-generated decisions, and human review.

## Testing
- Add or update focused tests for new behavior.
- Test representative short and long text.
- Test portrait and landscape dimensions.
- Test missing or unavailable assets.
- Test editor rendering and exported output.
- Preserve existing import/export, selection, editing, undo/redo, and print behavior.
- Run relevant repository checks and report actual results.

## Completion criteria
A change is complete only when:
- the intended design behavior exists in code;
- existing user content and editability are preserved;
- the actual rendered result has been inspected;
- relevant tests pass;
- unresolved limitations are documented.
