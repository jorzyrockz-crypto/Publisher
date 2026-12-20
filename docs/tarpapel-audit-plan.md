# Tarpapel Posters — audit and plan

**Status:** Historical. The earlier ten school-specific designs were retired during cleanup; the live catalogue now has ten refreshed school specs plus the retained Dive Into Reading banner. The three former Champs Reading tarpapels remain excluded.
**Scope:** Audit and delivery record for the earlier designs. For the live catalogue, see `src/constants/schoolTarpapelTemplates.ts` and `docs/skills/tarpapel-design-skill.md`.

---

## 1. What these templates are supposed to be

A tarpapel is one poster printed across a grid of A4 sheets and glued. The Tarpaulin Printer
**slices a single page** into that grid (`slicePageIntoTarpapelTiles`), then fits the result into
the assembled poster's physical proportions.

That means a tarpapel template must open at **one page the size of the assembled poster** — the same
decision `champsTarpapel.ts` already documents. It does not.

## 2. The audit

| Template | Page it opens at | Elements | Score | Problems |
|---|---|---|---|---|
| School Welcome (Letter Base) | 816 × 1056 — **one letter sheet** | 6 | 91 A | Says "2×2 or 3×2" but prints one sheet. Placeholder photo is **empty**. Sparkle + grad-cap stickers. |
| Celebration (A4 Base) | 794 × 1123 — **one A4 sheet** | 6 | 84 B | Says "3 photo slots"; **all three empty**. Low contrast. |
| Sports & Pep Rally (Legal Base) | 816 × 1344 — **one legal sheet** | 4 | 90 A | Empty photo frame. Four objects for a 6–8 sheet banner. |
| Grand Stage Backdrop (Tabloid Landscape) | 1632 × 1056 — **one tabloid sheet** | 4 | 98 A | Empty frame. Reads "stage backdrop", but "ROAD TO THE CHAMPIONSHIP". |

**The headline defect is the page size, not the artwork.** All four are wrong by the same factor: for a
3 × 2 A4 tarpapel the page should be 3293 × 1550; these are 816–1632 wide. A teacher who sends one to a
printer gets a poster on one sheet, not a glued banner.

The second defect: **eleven empty image frames** across the four. An empty `src` renders as nothing, so
the "three photo slots" are invisible until someone drags a photo in — there is no frame, no hint, no
placeholder. The Champs tarpapels have no empty frames at all.

Third: **4–6 elements of flat vector and clip-art**, against the Champs reference's 24–59 elements
built from the packs. No pack artwork is used anywhere in the category, though the school-programs
pack alone ships **136** pieces made for exactly this.

## 3. What is available to build with

All of it already ships; none of it needs generating:

| Pack | Pieces | Fits |
|---|---|---|
| `school-programs-v1` | 136 — themed backdrops, frames, badges, stickers for **Buwan ng Wika, Nutrition Month, GAD, PTA meeting, Faculty meeting** | the four ceremony/occasion tarpapels |
| `storybook-reading-v1` | ~150 — storybook, fiesta, eco, underwater, plus ~90 clip-art children/plants | reading corner, celebration |
| `champs-cultural-v1` | 28 — hablon, banig, capiz, jeepney, badges & parol | Filipino/heritage occasions |
| `champs-christmas-v1` | 23 — parol, belen, pasko | the December tarpapel |
| `champs-underwater-v1` | 22 — reef, coral, sea creatures | reading corner theme |

The four school-program themes are the obvious win: **`sp-backdrop-buwan-ng-wika-school-entrance-v1`,
`sp-frame-buwan-ng-wika-banderitas-top-v1`, `sp-sticker-nutrition-month-healthy-plate-v1`** and their
siblings are purpose-drawn backdrops for posters a school actually hangs at the gate.

## 4. The plan

Rebuild the category on the **`champsTarpapel.ts` system** rather than editing four hand-typed pages:
a spec in millimetres, layers in normalized coordinates, and a builder that emits one page at assembled
size. That system already solves the seam problem (no letter may sit on a glue strip, artwork may cross
freely) and already renders what the printer slices.

| # | Template | Page | Art | Why |
|---|---|---|---|---|
| 1 | **Buwan ng Wika Tarpapel** (3 × 2, A4) | 3293 × 1550 | Buwan backdrop + banderitas frame + 3 stickers | The Filipino-language month is the one date every Philippine school decorates for. |
| 2 | **Nutrition Month Tarpapel** (2 × 2, A4) | 1550 × 2208 | Nutrition backdrop + garden frame + plate/veggie stickers | July, mandated, and the pack has a full set. |
| 3 | **Reading Corner Banner** (3 × 2, A4 landscape) | 3293 × 1550 | storybook backdrop + canopy frame + readers | Reading corner is already the most-used group; the category has no banner for it. |
| 4 | **Recognition / Graduation Backdrop** (3 × 2, A4) | 3293 × 1550 | program backdrop + laurel frame + medal badges | The stage backdrop that actually says "graduation". |
| 5 | **PTA Meeting Poster** (2 × 2, A4 portrait) | 1550 × 2208 | PTA backdrop + notes frame + handshake sticker | Every school holds them; nothing in the catalogue serves it. |
| 6 | **Christmas / Pasko Tarpapel** (2 × 2, A4) | 1550 × 2208 | parol backdrop + garland frame + parol stickers | December, and a whole pack is sitting unused. |

Each one: 25–40 layers, no empty image frames (a frame is either filled with pack art or is a labelled
placeholder carrying `isPlaceholder`), all type inside the seam-safe centre column, and a
`check:tarpapel` gate that walks every text box against every glue band.

**Kept, not deleted:** the four existing templates are re-pointed to assembled sizes and their empty
frames replaced with pack art or real placeholders. Nothing leaves the catalogue; the user asked for an
improvement, and six new occasions on top of four fixed ones is a better category than six replacements.

## 5. The decision this plan cannot make for you

`src/constants/*.ts` ships in the JS bundle. `.webp` files in `public/` do not. So six spec-driven
tarpapels are **cheap in bytes and expensive in work**, and four hand-typed pages are the reverse.

| Option | Bundle cost | What you get |
|---|---|---|
| **A. Rebuild the 6 above** | est. **+8–12 kB** | 10 tarpapels, all at correct size, all pack-art. Needs the budget raised to ~966 kB. |
| **B. Rebuild 3, fix the 4** | est. **+4–6 kB** | 7 tarpapels. Budget to ~960 kB. |
| **C. Fix the 4 in place only** | est. **+0.5–1 kB** | Correct page size, no empty frames, better composition — but still 4 flat pages, no pack art, no new occasions. |

I will not raise the ceiling without being told to. My recommendation is **A**: the category is the
first thing a school reaches for after certificates, and four of its seven entries are currently
unprintable at the size they claim.

## 6. Not in this plan

- Generating new artwork. The packs cover the occasions; `generate_image` output would need hosting,
  weighing, and an asset-pack manifest entry, and would not be free.
- Panel-split guides for oversize rolls (see `tarpaulin.md`, "Not done, on purpose").
- Changing the printer. It slices correctly; these four templates were drawn as single sheets.

---

# 7. Historical delivery (option A; later retired)

Ten tarpapels, all at assembled size, all seam-clean, all drawing shipped art. The four original ids
are unchanged, so saved documents and the gallery's chip still address them.

## 7.1 What shipped

| id | grid | canvas | elements | grade |
|---|---|---|---|---|
| `tarpapel-letter-welcome` *(existing)* | 2×2 A4 portrait | 1550 × 2208 | 16 | A 91 |
| `tarpapel-a4-birthday` *(existing)* | 2×2 A4 portrait | 1550 × 2208 | 17 | A 91 |
| `tarpapel-legal-pep` *(existing)* | 2×2 A4 portrait | 1550 × 2208 | 15 | A 89 |
| `tarpapel-tabloid-stage` *(existing)* | 3×2 A4 landscape | 3293 × 1550 | 15 | A 88 |
| `tarpapel-buwan-ng-wika` | 3×2 A4 landscape | 3293 × 1550 | 19 | A 91 |
| `tarpapel-reading-corner` | 3×2 A4 landscape | 3293 × 1550 | 19 | A 91 |
| `tarpapel-graduation-backdrop` | 3×2 A4 landscape | 3293 × 1550 | 18 | A 94 |
| `tarpapel-nutrition-month` | 2×2 A4 portrait | 1550 × 2208 | 19 | A 93 |
| `tarpapel-pta-meeting` | 2×2 A4 portrait | 1550 × 2208 | 18 | A 95 |
| `tarpapel-pasko` | 2×2 A4 portrait | 1550 × 2208 | 17 | A 94 |

`scoreLayout` before → after, on the four that existed: **85 → 91**, **94 → 91**, **94 → 89**,
**98 → 88** (the 98 was a single 1632 px sheet that scored well because it had nothing on it; it is now
a real 3×2 banner). No template has a `bad` finding left; three carry one `warn` about gap rhythm,
which is what a poster with a triptych footer looks like.

## 7.2 The two defects, fixed at the root

- **Wrong canvas.** Every tarpapel now opens at the assembled poster size, computed from the grid the
  printer slices (`tarpapelGeometry`), and `check:tarpapel` recomputes the grid, the canvas and the
  mm dimensions independently for all ten.
- **Empty photo frames.** Gone. There are no `src: ''` images in the category; every image layer points
  at a shipped `.webp`, and the gate fails by id if one ever does not.

## 7.3 The composition rule the category now follows

A 3 × 2 banner has three columns, so it reads as a triptych: title held in the centre column between
both vertical seams, marks in the outer columns, a three-cell footer. A 2 × 2 portrait has two
columns of 0.488 — too narrow for a centred title — so those are built **words left, pictures right**,
with the vertical glue strip as the design's own axis. Both are checked against the printer's real
seam geometry, not against the nominal mm bands.

## 7.4 Where the money went

| Budget | was | now | measured |
|---|---|---|---|
| `elements` | 2000 | 2100 | 2030 |
| `projectDataRaw` | 712 kB | 760 kB | 749.85 kB |
| `projectDataGzip` | 79 kB | 86 kB | 82.52 kB |
| `viewportThumbs` | 1.2 MB | 1.4 MB | 1273.90 kB |
| `thumbsTotal` | 3 MB | 3.4 MB | 3225.87 kB |
| `jsGzip` | 954 kB | 962 kB | 958.35 kB |
| `catalogueChunkGzip` | 189 kB | 200 kB | 193.03 kB |

The JS raise is inside the ~966 kB the option-A decision authorised. The art lines are the ones worth
arguing about: the first draft drew from 68 distinct pieces (1.80 MB of gallery thumbs) for 1.5 MB of
posters. Two redesign passes brought that to **34 pieces / 919.9 kB** by giving all ten a shared accent
set (star medal, laurel, trophy, gift stack) and dropping the 40 kB+ signature stickers that were
decoration rather than the poster's point. The remaining 25 % is one ground image per card, which is
what a poster is.

## 7.5 The gate

At the time, `npm run check:tarpapel` walked the ten school tarpapels and asserted, by id:

1. one page, at the assembled canvas, matching the grid and the mm dimensions;
2. every layer inside the page;
3. no empty image `src`, and every pack path present in `public/`;
4. no text or WordArt crossing a seam — tested against the union of the nominal band table and the
   grid geometry, widened by half a print margin, because the printer re-centres the design;
5. the four original catalogue ids remained present.

The gate now exercises the shared geometry builder with an in-memory fixture, checks any replacement
specs, and guards against the retired ids returning.

## 7.6 Not done

- No new artwork, no downloads, no hotlinks: everything points into `public/asset-packs`.
- The printer is untouched. It was always correct; the templates were drawn as one sheet.
- The three former Champs Reading tarpapels were outside this audit's original `Tarpapel` category
  scope. They have since been removed as part of the same catalogue cleanup; the reusable printer and
  spec-to-project engine remain.

# 8. The design skill, and what it changes

`docs/skills/tarpapel-design-skill.md` landed after the ten posters were built, and it contradicts one
assumption the whole set was drawn on. The seam rule in §1 of this plan — *no word crosses a glue
strip* — produced two patterns the skill bans by name: the **Left-Column Prison** on every 2×2 (words
squeezed into a 0.488 column, pictures stacked in the other) and **giant dead voids over the row
seam** on the 3×2s (READING / CORNER, RECOGNITION / DAY, split to dodge the cut). The skill's ruling is
the one a printer would give: a tarpapel is one wall seen from four metres, so the hierarchy runs down
the middle of the sheet and crosses the seams **on cards** — the two halves of a card are glued
together and cannot drift. Bare type still never straddles the glue, and `check:tarpapel` keeps that
rule, now with the card exception the skill authorises.

## 8.1 The asset audit (step 1)

Two hazards, measured over all 383 bitmaps in the five pack folders:

- **Baked-in checkerboards — 6 assets.** Opaque white and opaque dark-grey squares, 14–30 px, on 55–141
  rows. The three Nutrition Month food plates are the costly ones (a plate of rice is exactly what a
  canteen poster wants); the GAD heart badge's grid is inside its ribbon V, the garden-harvest badge's
  inside its rosette, and the storybook charm bracelet's inside its locket.
- **White-box frames — 21 assets.** Frames, corners and borders whose centre is flat opaque white
  (61–100 % of the middle). Legitimate as a full-bleed container; a white rectangle the moment they are
  placed as a stamp.

The generated manifest is `src/constants/tarpapelAssetHazards.ts` (`npm run assets:tarpapel-hazards`);
the detector is in `scripts/tarpapel-asset-manifest.mjs` and the note on every entry carries the
numbers that decided it.

Finding the checkerboards took eight discarded heuristics. Grey-and-white fractions, flip counts,
two-dominant-spikes, run-length modes, hue/saturation gates and long-run tests all flagged snow, cream
paper and soft die-cut edges — *and* missed the plates, whose grey is level 84, far below any "light
grey" floor. The rule that works is **alternation with a stable period**: a row that crosses the same
two flat neutrals at least seven times, in runs that are all 4–64 px and within 30 % of their median,
allowing single anti-aliased pixels between squares. Nothing else in the packs alternates on a fixed
grid.

## 8.2 The gate (step 2)

`npm run check:tarpapel-templates` turns the skill's pre-flight checklist into assertions — bounds,
card padding, title lockup gap, the 2×2 centred hero, muddy overlays, the 3×2 footer, asset hazards and
theme matching — and it runs inside `npm run check`. `AGENTS.md` now carries the rule that any future
tarpapel work reads the skill first.

The gate names the eight posters still to migrate in `PENDING_MIGRATION`; their findings print as
warnings. Removing an id from that set is the definition of "this template is done", and the two pilots
below are already out of it.

## 8.3 The two pilots (step 3)

- **Buwan ng Wika (3×2).** The translucent maroon plate is gone; in its place a solid cream signboard
  hung on the gate, carrying WIKA / AT KULTURA / PAMBANSANG BUWAN NG WIKA as one tight lockup at 290 /
  95 / 17 pt. The clipped top wreath and the empty white floral box are gone; banderitas bunting now
  hangs on the sign's own corners. The floating gold medal is gone, replaced by the pack's sun medallion
  and sampaguita rosette, both grounded on the tarmac in the outer thirds. The footer keeps its
  three blanks, raised to 17 pt with the fields inset inside the bar.
- **Nutrition Month (2×2).** The left column is gone: NUTRITION / MONTH is a centred lockup on a cream
  card across 80 % of the width, the theme line is a green ribbon spanning the sheet, and the healthy
  plate is the focal subject centred on the row seam with the fruit basket and watering can beside it.
  The baked checkerboard bowl, the clamped fruit border and the gold star medal are gone; the baked
  garden-harvest rosette was dropped too. The footer is a two-line green bar.

Both now pass every rule in the skill; the remaining eight keep their current design until their turn.

## 8.4 One change outside the posters

`scoreLayout`'s hierarchy metric capped the headline at 3.2× the next text size, which is right for an
A4 page and wrong for a banner: the skill asks a 3×2 hero to be *at least* 3× its supporting type, and
after the redesign WIKA at 320 pt sits over a 17 pt kicker. A correct poster was scoring 0.00 on
hierarchy — the same as a poster with no hierarchy at all. The ceiling now scales with the page's long
edge (3.2× at A4, ~13× at 871 mm), so a page is still judged as a page. Buwan ng Wika went from a
`B 76` to an `A 92` and Nutrition Month from `B 78` to `A 94`; the eight unmigrated posters moved by at
most four points and none changed grade.

`check-margins` also stopped testing WordArt against its own box height. A word-art box is a handle,
not a frame — the renderer gives it `overflow: visible` — so a 397 px box holding 560 pt glyphs is a
correct poster, not a clipped line. The width test stays, because a line wider than its box really is
broken into chunks by the wrapper.

## 9. The rollout — all ten rebuilt against skill v1 (step 4)

The two pilots set the standard and the other eight were brought to it. Every poster shares one
architecture, which is what makes them a *set* on a school corridor wall rather than ten unrelated
banners:

> cream/white hero card with a colour rule inside it → kicker → one two-line word-art lockup →
> full-width ribbon carrying the sub-line → the focal subject centred, with two shared accents in the
> outer thirds → a clean card for the blanks → a two-line colour footer.

**3×2 (871 × 410 mm).** Buwan ng Wika, Reading Corner, Graduation & Recognition, Grand Stage.
**2×2 (410 × 584 mm).** Nutrition Month, PTA Meeting, Pasko, School Welcome, Celebration, Pep Rally.

Five of the six 2×2 posters had been stacking type down a narrow left column on a 410 mm page — the
"left-column prison" the skill names by hand. All six now centre their hero across ≥ 70 % of the width,
and the occasions stopped borrowing each other's art: Christmas pieces stay on Pasko, fiesta pieces on
Celebration, sports pieces on Pep Rally. Graduation finally shows the stage and trophies its name
promises instead of a laurel wreath.

**Two gates were measuring the wrong thing, and that mattered more than the posters:**

* `check:tarpapel-templates` loaded the raw specs, not `TEMPLATES`. The polish pass pulled a 1454 px
  hero card in to 1279 and grew 96 pt titles to 119 pt, so the gate was passing geometry that never
  renders. It now loads what the editor renders, and tarpapels opt out of the repair passes that
  assume a sketch.
* Word-art widths were estimated with Arial metrics at the wrong weight. Fredoka is ~20 % wider, so a
  title that wrapped mid-word measured as fitting. The gate measures the shipped `.woff2` at 900.

---

## 10. Skill v2 — six new rules, and what they found

`docs/skills/tarpapel-design-skill.md` is now **v2.0** (the v1 text is kept at
`tarpapel-design-skill-v1-archive.md`). It is the same contract with a production standard bolted on:
a required workflow, a numbered pre-flight checklist, and rules the gate could not previously see.
Six of those are now assertions.

### 10.1 What was added to the gate

| Rule | v2 says | Assertion |
|---|---|---|
| `stretch` | never stretch art; keep aspect ratios | every bitmap's own shape is read from its header and compared with the box it is drawn in — `fill` may not disagree by > 2 %, a `contain` stamp by > 12 % |
| `hero` | a 3×2 hero block spans 55–70 % of the width | measured as the union of the title's *painted* glyphs, or the board it sits on when it has one |
| `hierarchy` | the hero is ≥ ~3× its supporting text | title vs. the largest non-title line — a two-line title is one message, not two tiers |
| `contrast` | verify contrast against the immediate surface | WCAG ratio of text colour vs. the card under its centre (or the page fill); 4.5:1 body, 3:1 large |
| `footer` | footer type 34–42 px bold | the floor moved 30 → 34 px |
| `pad` | 24–36 px inside a text container | unchanged at 24 px, which is v2's own floor at both example canvases |

### 10.2 What the new rules found

**Every backdrop was stretched.** `objectFit: 'fill'` on a ground maps a 1376 × 768 painting onto a
1550 × 2208 portrait canvas — a 60 % horizontal squash on six posters and a 185 % stretch on one. It
was invisible on screen because the paintings are busy, and it would have printed as a visibly wrong
building. Grounds are now `cover`: cropped, never deformed. `preview-tarpapel.mjs` learned `cover` at
the same time, because it had been drawing the same lie.

**Every sticker was floating in a box it did not fill.** 33 boxes were 20–500 % off their art's shape,
so each one sat in a transparent gap: a handshake hovering above an empty card, a trophy with a
trophy-shaped hole around it. All 33 are now cut to their bitmaps, using shapes read from the shipped
files (`TARPAPEL_ASSET_ASPECT` in the generated manifest) at each poster's canvas ratio.

**All eight 2×2 posters were telling two-tier stories.** HAPPY / BIRTHDAY!, PTA / MEETING, WELCOME /
STUDENTS!, MALIGAYANG / PASKO, GO TIGERS! / CHAMPIONS — each was two type sizes and two treatments
where the skill asks for one lead. Each pair is now one size (PTA keeps its blue-over-purple, because
two faces can share one size and still read as one word), which also collapsed the "three competing
type sizes in a lockup" problem.

**The 3×2 signboards were too small for their banners.** All four title boards were 0.57 of the width
where v2 asks 55–70 % *and* the letters inside them filled less than half. Buwan's board is now 0.656
wide with WIKA at the largest size that clears its inner rule; Reading and Graduation already sat at
57–61 % once measured to the board rather than the box.

### 10.3 The lesson worth keeping

Two of these checks had to be written twice before they were right, and both times the first version
failed a *correct* poster. A word-art box is a handle, not a frame: its glyphs centre in it and paint
outside it, so a hero measured by its box reports 52 % where the letters fill 60 %, and a lockup
measured by its boxes reports a gap where the words are touching. **Measure the pixels, not the
handles** — and when a gate and the preview disagree about a word-art face, the preview is right.

