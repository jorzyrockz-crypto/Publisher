# Design skills — what is implemented, and what is only instruction

`docs/skills/` holds a pack of agent operating instructions for design work in this app. This page is
the audit of that pack against the actual code, because two of its own rules demand it: *"do not
describe a rules-based heuristic as an AI model"* (`template-engineering`) and *"never claim that an
agent has persistent memory, visual inspection, automatic scoring, or self-correction unless the
runtime and the application actually provide those capabilities"* (`AGENT_DESIGN_MEMORY`).

So: every skill, and what happens when this repository runs it.

| Skill | Status | Where it lives in code |
|---|---|---|
| `AGENT_DESIGN_MEMORY.md` | **Instruction only** | Agent-facing. The app does not have persistent design memory; the file is read by an agent at the start of a task. |
| `design-audit` | **Implemented** | `src/utils/designAudit.ts` — findings with evidence, impact, priority, correction and verification; `sortFindings`, `summariseAudit`. Surfaced in the Design Ideas panel. Gate: `npm run check:design-audit`. Repeated-pattern detection across the collection is `npm run check:template-families` (see below). |
| `layout-intelligence` | **Partly implemented** | Measured: alignment, rhythm, balance, whitespace (`src/utils/layoutScore.ts`). *Archetype selection* is not automated — `src/utils/editorialComposition.ts` offers preset compositions and `templatePolish` keeps the better candidate, but nothing classifies a brief and picks an archetype. |
| `typography-intelligence` | **Partly implemented** | Measured: headline-to-body ratio, characters per line, contrast against the actual backdrop (`layoutScore`), real-face text measurement and non-destructive growth (`typographyIntelligence.ts`). *Font pairing* is a curated set of role-based schemes (`constants/fontSchemes.ts`, applied by `fontCustomization.ts`), not a selector.  |
| `color-and-contrast` | **Implemented** | `documentPalette.ts` (`contrastRatio`), `colorCollections.ts`, `smart-colour` / `documentColorMode` for colour modes. Contrast is judged against the object behind the text, not the page fill. CMYK is real: `cmyk.ts`, `iccCmykTransform.ts`, `iccProfiles.ts` — but see the note below. |
| `asset-art-direction` | **Partly implemented** | Hazards are detected for real: `scripts/tarpapel-asset-manifest.mjs` measures every shipped bitmap and generates `tarpapelAssetHazards.ts` (checkerboard, white-box). *Relevance to the occasion* is a hand-written rule table in `scripts/check-tarpapel-templates.mjs`, not a model. |
| `tarpapel-large-format` | **Implemented** | `docs/skills/tarpapel-design-skill.md` (v2) is the production standard; `src/constants/tarpapelTemplateEngine.ts` is the shared chassis. `src/constants/schoolTarpapelTemplates.ts` registers ten refreshed school posters plus the retained Dive Into Reading banner; gates `check:tarpapel`, `check:tarpapel-templates`, and `check:margins` remain. |
| `template-engineering` | **Instruction only** | This is the process the repository already follows (`AGENTS.md`). Nothing to implement. |
| `visual-qa` | **Implemented, with a hard limit** | `scripts/preview-tarpapel.mjs` renders the polished page offline; `src/utils/designCritic.ts` asks a **vision model** (Gemini, user-supplied key) to score a render and name three fixes. The local scorer is deterministic geometry, not vision — the two are labelled separately in the panel for exactly this reason. |

## What a preview can and cannot prove

`scripts/preview-tarpapel.mjs` is the visual-QA loop for tarpapels, and it only earns that role because
it now runs the *application's* layout engine rather than an imitation of it: it imports `layoutText`,
`verticalOffset`, `runBaseline` and `buildFontString`, registers the same faces from `public/fonts`, and
paints the runs where those functions put them. Two bugs are worth recording because both produced
confident, wrong reviews of a correct poster:

- **The preview placed glyphs its own way** — centred each line by its measured width and put the
  baseline three quarters down an em box. On a 620 pt title that is tens of pixels, and it made a
  correctly centred sign look like it had a hole under it. Anything that places type outside
  `layoutText` will drift from the renderer the moment a style is added.
- **It drew type at document size on a scaled canvas**, so every line painted 1/S too big. Positions
  were right and the letters were monstrous, which looks like a layout bug and is not one.

Neither would have been caught by the gates, which measure element data rather than a picture. That is
the standing reason `visual-qa` says to look at the render: the gates and the picture fail in different
directions.

## The two honest limits

**1. Vision needs a key and a network.** `critiqueDesign` returns `null` with no key and leaves the
local score in place. It is an upgrade, never a dependency. Anything in the skill that requires
*looking* — asset relevance, distinctiveness against sibling templates, crop quality, tile alignment —
is only closed by a preview render or by the vision critic, never by the element data.

**2. Colour modes are not a claim of print accuracy.** The skills say not to call a palette print-safe
without checking the export path. The app has a CMYK mode and ICC handling; that is not the same as a
certified soft-proof, and the docs do not claim it is. See `docs/cmyk-print.md`.

## Repetition across the collection

`design-audit` also asks for *"repeated layout patterns across a template collection"*, and
`layout-intelligence` forbids *"new templates by changing only background color, font color, or sticker
placement"*. Both are measurable from type geometry, so `npm run check:template-families` does it:
every page's text boxes become a relative-position signature, colour is excluded on purpose, and pages
are compared.

It distinguishes the two things that look alike and are not:

- a **series** — identical skeleton, different words. The three DepEd K3 certificates and the four
  presentation starters are this, and they are correct: a series *should* share its skeleton.
- a **duplicate** — identical skeleton *and* identical words. That is one design shipped twice, and it
  is the only case the check fails on.

Current state: 88 distinct compositions across 93 comparable pages, 0 duplicates, 9 series pairs.

## How the audit decides what it can see

`designAudit` scores six dimensions from measurements — message repetition, hierarchy, typography,
colour/contrast, composition, content — and returns `null` with a reason for the four it cannot see
from element data (assets, distinctiveness, editability, production). A null is deliberate: a
plausible-looking 3/5 for "asset relevance" invented from filenames would be precisely the dishonesty
the pack forbids.

## Reading order for an agent

1. `AGENT_DESIGN_MEMORY.md` — the working principles, every time.
2. The specialist skill for the job at hand (the index in `docs/skills/README.md`).
3. `docs/skills/tarpapel-design-skill.md` — mandatory before any tarpapel work, and it is v2.
4. This file — before claiming any of it is "already handled".
