# Working in this repository

## Tarpapel and poster templates: read the skill first

**Before creating, editing, restyling or reviewing any tarpapel or poster template, read
[`docs/skills/tarpapel-design-skill.md`](docs/skills/tarpapel-design-skill.md) in full.** It is the
design contract for the `Tarpapel` category — **version 2.0**, the production standard: the required
workflow, the 3×2 and 2×2 archetypes, the seam-safe zones, asset hygiene, the type/contrast/backing
rules and a numbered pre-flight checklist. Do not lay out a poster from guesswork or from the look of
the last one. (v1, which the ten shipped posters were first built against, is kept beside it as
`tarpapel-design-skill-v1-archive.md` for history; it is not the contract.)

The templates live in `src/constants/schoolTarpapelTemplates.ts`; the chassis that turns a spec into
canvas elements is `src/constants/champsTarpapel.ts`.

Three gates must pass, and they are not optional:

```bash
npm run check:tarpapel            # the spec tiling, the seam envelope and the shipped files
npm run check:tarpapel-templates  # docs/skills/tarpapel-design-skill.md, as assertions
npm run tarpapel:preview -- tarpapel-buwan-ng-wika /tmp/buwan.png   # look at it before you commit
```

The preview is not a formality. A word-art box is a *handle*, not a frame: the glyphs centre in it and
paint outside it, and the painted height depends on the style's own face (Kaushan's swashes, the gold
style's stacked drop-shadows). Geometric checks cannot see that overhang, so **the preview is the final
judge on a word-art lockup** — a poster is not done because the gate is green.

`check:tarpapel-templates` reads a `PENDING_MIGRATION` set in `scripts/check-tarpapel-templates.mjs`.
A template in that set has its findings printed as warnings; a template **not** in it must pass every
rule. When you bring a poster up to the skill, delete its id from that set — that is what "done"
means here, and a new template must never be added to it.

Asset hazards (baked-in checkerboards, white-interior frames) are a generated manifest,
`src/constants/tarpapelAssetHazards.ts`. Regenerate it with `npm run assets:tarpapel-hazards` after a
pack changes; never hand-edit it, and never place a white-box frame as a floating stamp.
