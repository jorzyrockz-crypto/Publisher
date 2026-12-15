# Working in this repository

## Any design work: read the design memory first

**Before creating, auditing, redesigning or reviewing any template, poster or visual layout, read
[`docs/skills/AGENT_DESIGN_MEMORY.md`](docs/skills/AGENT_DESIGN_MEMORY.md).** It is the standing design
contract: inspect before changing, preserve what users rely on, design from purpose rather than a
formula, hierarchy before decoration, and the two separate gates — *design quality* and *production
quality* — both of which have to pass.

The specialist skills beside it are for the job at hand:

| Skill | Use when |
|---|---|
| [`design-audit`](docs/skills/design-audit/SKILL.md) | auditing an existing design or template |
| [`layout-intelligence`](docs/skills/layout-intelligence/SKILL.md) | choosing or redesigning a composition |
| [`typography-intelligence`](docs/skills/typography-intelligence/SKILL.md) | headlines, hierarchy, fitting, distance readability |
| [`color-and-contrast`](docs/skills/color-and-contrast/SKILL.md) | palette, harmony, contrast, backgrounds |
| [`asset-art-direction`](docs/skills/asset-art-direction/SKILL.md) | choosing, placing or replacing imagery |
| [`tarpapel-large-format`](docs/skills/tarpapel-large-format/SKILL.md) | tarpapels, tiled posters, backdrops |
| [`visual-qa`](docs/skills/visual-qa/SKILL.md) | previewing, scoring, closing the correction loop |
| [`template-engineering`](docs/skills/template-engineering/SKILL.md) | implementing design behaviour in the app |

**Check [`docs/skills/IMPLEMENTATION.md`](docs/skills/IMPLEMENTATION.md) before claiming any of it is
already handled.** It maps each skill to the code that actually implements it, and names the two things
this app honestly cannot do without a render or a key. Two rules from the pack itself apply to every
answer you give about design quality:

- **Do not report a check as passed unless you ran it.**
- **Do not report a design as visually verified unless you looked at the render.** The audit scores
  what geometry can prove and returns `null`, with a reason, for what it cannot.

## Tarpapel and poster templates: read the skill first

**Before creating, editing, restyling or reviewing any tarpapel or poster template, read
[`docs/skills/tarpapel-design-skill.md`](docs/skills/tarpapel-design-skill.md) in full.** It is the
design contract for the `Tarpapel` category — **version 2.0**, the production standard: the required
workflow, the 3×2 and 2×2 archetypes, the seam-safe zones, asset hygiene, the type/contrast/backing
rules and a numbered pre-flight checklist. Do not lay out a poster from guesswork or from the look of
the last one. (v1, which the former ten posters were first built against, is kept beside it as
`tarpapel-design-skill-v1-archive.md` for history; it is not the contract.)

The built-in school tarpapel catalogue is in `src/constants/schoolTarpapelTemplates.ts`; it contains
ten refreshed poster specs and the retained Dive Into Reading banner. The shared spec-to-canvas builder
is `src/constants/tarpapelTemplateEngine.ts`.

Two automated gates must pass, and they are not optional:

```bash
npm run check:tarpapel            # the spec tiling, the seam envelope and the shipped files
npm run check:tarpapel-templates  # docs/skills/tarpapel-design-skill.md, as assertions
```

Preview each new or materially revised spec by its catalogue ID before committing.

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
