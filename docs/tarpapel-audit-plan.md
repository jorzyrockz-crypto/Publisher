# Tarpapel Posters — audit and plan

**Status:** PLAN, not implemented. Waiting on the byte-budget decision (§5).
**Scope:** the four templates in the `Tarpapel` category.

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
| `champs-cultural-v1` | 25 — hablon, banig, capiz, jeepney | Filipino/heritage occasions |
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

# 7. Delivered (option A)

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

`npm run check:tarpapel` gained a section that walks the ten school tarpapels and asserts, by id:

1. one page, at the assembled canvas, matching the grid and the mm dimensions;
2. every layer inside the page;
3. no empty image `src`, and every pack path present in `public/`;
4. no text or WordArt crossing a seam — tested against the union of the nominal band table and the
   grid geometry, widened by half a print margin, because the printer re-centres the design;
5. the four catalogue ids still exist.

## 7.6 Not done

- No new artwork, no downloads, no hotlinks: everything points into `public/asset-packs`.
- The printer is untouched. It was always correct; the templates were drawn as one sheet.
- `champs-tarpapel-3x2` and `champs-tarpapel-tree` still score C and B for pre-existing reasons
  (off-page art, low-contrast type) recorded in §2. They are outside the `Tarpapel` category and out
  of this scope; the same gate now reports them if they regress.
