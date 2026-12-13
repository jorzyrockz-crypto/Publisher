---
name: visual-qa
description: Inspect rendered designs, identify visual defects, and verify revisions before approval.
---

# Visual QA Skill

## Objective
Evaluate the actual rendered output and close the loop between critique and correction.

## Required preview scales
1. **Thumbnail:** Is the subject and hierarchy immediately clear?
2. **Normal view:** Does the layout feel balanced and readable?
3. **Detail view:** Are text, image crops, borders, and small elements clean?
4. **Output view:** Does the exported image/PDF match the editor?
5. **Tile view:** For tiled printing, does every page align and preserve content?

## Review categories
- content accuracy and completeness;
- focal point and hierarchy;
- composition and balance;
- typography and text fit;
- palette and contrast;
- image quality and crop;
- asset consistency;
- spacing and alignment;
- edge safety and clipping;
- template distinctiveness;
- export and print integrity.

## Severity
- **Blocker:** Incorrect or missing required content; broken rendering/export; unreadable critical text; major clipping.
- **High:** Weak hierarchy, severe imbalance, poor contrast, wrong asset, seam collision.
- **Medium:** Inconsistent spacing, weak grouping, repetitive styling, minor crop or scale issues.
- **Low:** Minor decorative or optical refinements.

## Correction loop
1. Capture or render the current output.
2. Record specific defects and their locations.
3. Fix the highest-severity defects first.
4. Render again.
5. Confirm the intended correction and check for regressions.
6. Run relevant automated checks.

## Honest reporting
Distinguish:
- checks actually run;
- visual inspections actually performed;
- issues inferred from source code;
- issues still unverified.

Never report “all checks passed” unless they were run. Never report “visually verified” unless the rendered output was inspected.
