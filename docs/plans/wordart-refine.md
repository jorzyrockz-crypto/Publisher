# Refine WordArt

`/plan` — **Scope A is now built** (commit `c900de4`); B and C remain unbuilt proposals. This records what I
found reading the subsystem, what was actually wrong, and the two scopes still on the table.

Written against `dda3182`. The WordArt *engine* is in good shape: 2,395 lines of paint specs, a canvas exporter
that reads the same numbers, and three gates (`check:wordart-parity`, `check:wordart-config`,
`check:wordart-curve`) that keep CSS and canvas honest. Most of what follows is **not** engine work.

---

## 1. What exists today

| surface | file | role |
|---|---|---|
| 3-section rail panel | `canvas/WordArtRailPanel.tsx` (520) | Presets / Fill & Stroke / 3D & Shadow / Curve |
| contextual bar | `canvas/WordArtActionBar.tsx` (284) | preset chip, font, size, fill, effects, curve |
| "AI Ideas" modal | `modals/WordArtPickerModal.tsx` (294) | pick a style + type a word → insert |
| *inline* grid | `workspace/DesignerToolRail.tsx` (~455–515) | **a fourth picker, inside Text → presets** |
| engine | `utils/wordArt.ts` (2,395), `utils/wordArtCanvas.ts` (331) | paint, resolve, export |

**56 styles registered, 49 in the gallery** — 7 held back as "colourway duplicates" but still renderable.
**17 config keys** in `WORD_ART_CONFIG_KEYS`; the UI drives **9 sliders + 9 colour rows**.

So the feature is not thin. What is wrong is *consistency*.

---

## 2. The flaws, in order of how much they cost

### A. Three pickers, three behaviours, one of them lossy

Picking a preset means "this is the new paint". Only one of the three places does that properly.

```tsx
// WordArtRailPanel.tsx — correct
updateElement(selected.id, { isWordArt: true, wordArtStyle: styleId,
                             wordArtConfig: undefined,        // ← clears your edits
                             ...wordArtFacePatch(styleId) });

// DesignerToolRail.tsx:471 — does NOT clear wordArtConfig
updateElement(selectedTextElement.id, { isWordArt: true, wordArtStyle: style.id,
                                        ...wordArtFacePatch(style.id) });
```

**The consequence is visible and wrong.** Set *Depth 12* on Gold 3D, then pick Neon Glow from the Text drawer:
the old `extrusionDepth` override survives, and the neon sign gets a 3D block the new preset never had. Pick the
same style from the rail and it doesn't. Two doors, two documents.

`DesignerToolRail` also iterates **`WORD_ART_STYLES`** (56) while the other two iterate
**`WORD_ART_GALLERY_STYLES`** (49) — so the Text drawer offers seven styles nobody else shows, including four
`cartoon-bubble-*` the gallery deliberately retired.

### B. "New" is six releases old and still pinned to the top

`isNew: true` sits on six `cartoon-bubble-*` styles. All three pickers **sort them first**. The current release
is `2026.12.2 · Story Spread`; those styles shipped in `2026.12.1`. So every user, forever, sees a bubble-sign
family floated above the genuinely current styles. That is a promo badge that has curdled into a permanent
reordering — it makes the gallery *harder* to scan, which is the opposite of why it was added.

There is no mechanism to expire it: `isNew` is a bare boolean with no release attached.

### C. The most capable panel is behind the narrowest door

The rail panel's Fill & Stroke can set gradient angle, rim colour, rim width, outer keyline colour and width.
The **contextual bar's fill chip** only toggles solid/gradient. A user who never discovers the Text → drawer →
Presets path gets a strictly smaller WordArt than exists. `WordArtActionBar` does open all four sections, so the
wire exists — the question is whether the bar *looks* like it leads anywhere.

### D. The bar is 284 px of chips before you reach the words

Preset · Font · Size (− / value / +) · Fill · Effects · Curve · align ×3 · plus/minus · palette · reset · close.
On a 1280 px canvas with a 360 px drawer open, that is a wide ribbon over the very thing you are styling. Shown
next to a 400 px WordArt sign it is most of the visual budget.

### E. `WordArtPickerModal` is named for a job it doesn't do

It is reachable only from `App.tsx` (lazy, mounted globally) via a button labelled **"AI Ideas →"**. It is not AI
and not ideas — it is a preset picker with a text field. The name is why it looks like a fourth thing.

### F. Curve is the thinnest control on the richest axis

`none | arch-up | arch-down | wave`, plus one 0–100 amount. `textLayout` supports arbitrary bends and the canvas
exporter honours them, but there is no way to author an *arc height* independent of *amount*, and no circle-arc.
This is the one item where "refine" means new capability rather than cleanup — and it is also the one I would
defer, because it is the only one that needs new geometry.

---

## 3. Three scopes

### Scope A — "Make the three doors agree" ✅ **built**

Pure consistency, no new capability.

1. **One `applyPreset`.** Extract the correct write (`isWordArt` + `wordArtStyle` + `wordArtConfig: undefined` +
   face patch) into `utils/wordArtConfigWrite.ts` beside `wordArtConfigPatch`, and call it from all three pickers.
   Kills flaw A outright.
2. **One picker component.** `WordArtPresetGrid` — props: `styles`, `onPick`, `query`, `size`. Renders the grid
   the rail already has. `DesignerToolRail` stops carrying its own copy.
3. **All three iterate `WORD_ART_GALLERY_STYLES`.** The seven legacy colourways stay renderable in existing
   documents; they stop being *offered*.
4. **Retire `isNew`.** Delete the flag, the three `.sort(...)`, and the `· new` / "new in this release" copy.
   Supersede it with the `whatsNew` release notes, which already exist and are already grouped by feature.
5. **Gate it.** `check:wordart-presets` — mounts all three surfaces, picks the same preset from each, asserts the
   resulting `Partial<TextElement>` is byte-identical. Plus: no surface offers a style outside the gallery list,
   and `isNew` appears nowhere.

**Effort:** small. **Risk:** low. **Payoff:** removes a real "my WordArt has a 3D block I never asked for" bug.

**Built**, with two things the reading had not caught:

- `WordArtPickerModal.handleInsert` also assembled its own preset write, so the modal could insert a style the
  rail would not have produced. It calls `wordArtPresetPatch` now.
- Two existing gates (`check:wordart-config`, `check:inspector-map`) asserted the *old spelling* of the inline
  write, and one affordance row pointed at `WORD_ART_STYLES` as the drawer's symbol. All three were asserting
  a pattern that the refactor removes, while the claim they exist for is unchanged — they now read the shared
  writer. That is worth noting for next time: a source-matching gate certifies spelling, not behaviour, and
  will happily pass a lossy copy.

New gate: `check:wordart-presets` (27). Proven by removing the clearing line — it fails with
`still carrying {"extrusionDepth":12,"strokeWidth":9}`.

### Scope B — "Make the panel the front door"

Scope A, plus the discoverability and density work.

6. **Fill & Stroke inline in the bar.** The fill chip grows a 2-row popover: gradient/solid, both colours, angle,
   both rim rows. The rail keeps the full panel; the bar stops being a lesser door.
7. **Fold the bar.** Preset + Font + Size stay; align / plus-minus / palette / reset collapse into one `⋯`. Target
   under 200 px of ribbon.
8. **Rename the modal** `WordArtPickerModal` → `WordArtIdeasModal`, and relabel the button from "AI Ideas" to
   "WordArt styles". No behaviour change.

**Effort:** medium. **Risk:** medium — touches a bar that every WordArt user is looking at, and the drawer's
section contract (`textControlSection`) is asserted by `check:edit-panel`.

### Scope C — "Give Curve a real control"

Scope A, plus:

9. **Arc height as a separate slider** from amount — a shallow wide arc and a deep tight arc are different
   compositions and today the amount slider does both.
10. **`circle` curve type** (a true circular arc), which the layout can already place once the bend is a radius.
11. **Nudge/rotate the arc's apex**, which is what makes curved type look drawn rather than bent.

**Effort:** large — new geometry in `textLayout`, a matching branch in `wordArtCanvas`, and `check:wordart-curve`
grows a lot. **Risk:** high, because curve is the one thing where the DOM and the PDF can silently disagree.

---

## 4. My recommendation

**Scope A, then B if it feels good.** A is a bug fix wearing a refactor's clothes: the lossy preset write is a
real defect, and collapsing three pickers into one removes the class of bug rather than the instance.

C is genuinely the most *interesting* and the least urgent — nobody is blocked by curve, and it is the only
scope that can ship a wrong printed page.

## 5. What each scope needs to prove

| scope | gate | assertion |
|---|---|---|
| A | `check:wordart-presets` (new) | same preset from 3 surfaces → identical patch; no `isNew` anywhere; every offered style ∈ gallery |
| B | `check:edit-panel` (exists, extended) | the bar exposes rim/angle without the drawer; bar width under budget |
| C | `check:wordart-curve` (exists) | DOM arc and canvas arc agree to 0.5 px across 40 (type, amount, height) samples |

## 6. Open questions

1. **Scope A, B, or C?** (A is my pick.)
2. **The 7 legacy colourways** — leave them renderable-but-hidden, or delete them? Deleting is cleaner but any
   saved document using one would lose its paint, so I would keep them.
3. **Is "AI Ideas" meant to stay AI-branded?** If there is a plan to wire it to real suggestions, the name should
   wait; if not, it is a preset picker and should say so.
