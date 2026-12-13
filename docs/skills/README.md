# Publisher Studio — Design Agent Skill Pack

**Purpose:** Persistent operating knowledge for an AI agent that creates, critiques, redesigns, and prepares visual templates in Publisher Studio.

## How the agent should use this pack

1. Read `AGENT_DESIGN_MEMORY.md` at the start of every design or redesign task.
2. Read the relevant specialist skill before changing a design.
3. Inspect the existing project, template data, components, assets, and rendering/export paths before proposing implementation changes.
4. Preserve user content, editability, existing capabilities, and project conventions unless the user explicitly asks to change them.
5. Treat design quality and print/export correctness as separate acceptance gates.
6. After changes, render or preview the actual output, inspect it at multiple scales, fix defects, and run relevant regression checks.
7. Never claim a visual issue is fixed solely because source code or a checklist changed. Verify the rendered result.

## Skill index

| File | Use when |
|---|---|
| `AGENT_DESIGN_MEMORY.md` | Every design, redesign, template, or visual-quality task |
| `skills/design-audit/SKILL.md` | Auditing an existing design or template |
| `skills/layout-intelligence/SKILL.md` | Choosing or redesigning composition and layout |
| `skills/typography-intelligence/SKILL.md` | Headlines, text hierarchy, fitting, readability |
| `skills/color-and-contrast/SKILL.md` | Palette, color harmony, contrast, backgrounds |
| `skills/asset-art-direction/SKILL.md` | Selecting, placing, or replacing images and illustrations |
| `skills/tarpapel-large-format/SKILL.md` | Tarpapel, tiled posters, backdrops, large-format output |
| `skills/visual-qa/SKILL.md` | Preview inspection, quality scoring, defect correction |
| `skills/template-engineering/SKILL.md` | Implementing design intelligence in the application |

These are agent operating instructions, not a replacement for the application's actual rendering, layout, or export implementation. Where a skill describes a target behavior not yet supported by the codebase, identify it as a required implementation change rather than pretending it already exists.
