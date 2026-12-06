# A story template drawn from the Story Kit

A read-aloud story spread, authored on A4 portrait, filed under **Reading Corner**, with the palette,
frames and stickers coming from `public/asset-packs/storybook-reading-v1/` rather than from new art.

Written against `1338ee5`. No code changed yet.

---

## 1. What ships

One template: **`champs-story-spread` — Read-Aloud Story Spread**.

| field | value |
|---|---|
| `category` | `Champs Reading` |
| `pageSizeName` | `a4` (794 × 1123) |
| pages | 1 sheet, read as a folded spread |
| margins | 38 px (10 mm) |
| `thumbnailColor` | `#14532d` with a forest-to-cream gradient |

`Champs Reading` is not a cosmetic choice. `TEMPLATES` short-circuits that category before
`enhanceProject`/`polishProject` (`src/constants/templates.ts:5008`), so the spread ships **exactly as
authored** — only each text box gets a `fontRole` tag so font schemes keep working. For a picture-book
page whose whole merit is where the art sits, that is the property we want; the generic passes would
re-flow the story column and re-place the stickers.

It is also the reason the template is cheap to verify: there is one authored page and no pass output
to chase.

---

## 2. The shape, and the one tension in the answers

You picked *big-book landscape spread* and *A4 portrait*. Those disagree, so here is how I read them:
the sheet stays **A4 portrait**, and the spread becomes **two leaves side by side on one sheet** — the
same half-fold logic `champs-passport-a4` already uses, so it prints at 100% and folds once.

```
┌──────────────────────────────────────────────┐
│  full-bleed scene art (bg-enchanted-forest)  │  ← cover, all four edges
│  ┌────────────────────┬────────────────────┐ │
│  │  LEFT LEAF          │  RIGHT LEAF        │ │
│  │  illustration       │  story text        │ │
│  │  cluster            │  (3 short paras)   │ │
│  │                     │                    │ │
│  │  fox · bunny        │  ── story title    │ │
│  │  hedgehog           │  body copy…        │ │
│  │  mushroom shop      │                    │ │
│  └────────────────────┴────────────────────┘ │
│         oak-acorn page frame, 4 corners      │  ← fit: page
└──────────────────────────────────────────────┘
        gutter / fold rule at x = 397
```

If you would rather have true spread geometry, it is a one-line change: `pageSizeName: 'a4-landscape'`
and 1123 × 794, with the same two leaves 515 px wide. Say so and the plan switches; everything below
survives except the coordinates.

---

## 3. Composition, piece by piece

Every image below is an existing file in the shipped pack — no generation, no new art, no new budget.

| element | source | geometry | why this one |
|---|---|---|---|
| `sb-bg-scene` | `bg-enchanted-forest` | 0,0 · 794×1123 · cover · **locked** | the only backdrop drawn as a whole scene rather than a room |
| `sb-frame-page` | `frame-corner-oak-acorns` (`fit: page`) | 0,0 · 794×1123 · fill · **locked** | corner clusters that belong on the sheet's own corners |
| `sb-photo-well` | — | 38,196 · 348×420 · cream plate | the illustration bay; a plain plate keeps the scene legible under four stickers |
| `sb-art-fox` | `sticker-fox-lantern` | inside the bay · contain · **locked** | the storyteller — reads at 200 px |
| `sb-art-bunny` | `sticker-bunny-bookworm` | inside the bay · contain · **locked** | the listener |
| `sb-art-hedgehog` | `sticker-hedgehog-teacup` | inside the bay · contain · **locked** | the small one, bottom-right of the bay |
| `sb-art-shop` | `sticker-mushroom-bookshop` | 400,40 · 340×300 · contain · **locked** | the story's setting, sitting on the fold |
| `sb-title` | text, `Fredoka` 34 bold, `#0f172a` | 430,470 · 330×90 | editable; *The Fox Who Read to the Rain* as sample copy |
| `sb-body` | text, `Inter` 13.5 / 1.45, `#3f3a34` | 430,570 · 330×300 | three short paragraphs, ~85 words, editable |
| `sb-byline` | text, `Inter` 10.5, `#6b6560` | 430,880 · 330×24 | *Retold by … · Grade …* |
| `sb-fold` | shape, hairline `#d9d2c5` | 397,30 · 1×1063 | the fold, so a printer's crease lands on it |
| `sb-leaf-left` / `sb-leaf-right` | shape, 1 px `#e7e0d2` | 38,196 · 348×780 / 408,196 · 348×780 | the two leaves, drawn as frames |

**Element ids** use the prefix `sb-`, which collides with nothing today (1,641 element ids exist; none
start `sb-`). The page id is `champs-story-page-1`; project id `proj-champs-story`.

**Counts:** 10 images/shapes + 4 text = **~14 elements**, against a per-template budget of 260 and a
catalogue budget of 2,000 (currently 1,692).

---

## 4. Budgets — measured, not estimated

| budget | now | after | ceiling |
|---|---|---|---|
| templates | 91 | **92** | 110 |
| catalogue project data, raw | 634.8 kB | ~639 kB | 655.4 kB |
| catalogue project data, gzip | 67.7 kB | ~68.2 kB | 69.6 kB |
| catalogue elements | 1,692 | ~1,706 | 2,000 |
| gallery groups | 18 | **18** (Reading Corner already exists) | — |

Headroom is thin but real: ~16 kB raw and ~1.4 kB gzip after this template. A second story page would
want a budget raise with a written reason, which is the convention that file already documents.

---

## 5. The one real problem: gallery thumbs for pack art

`TemplatePagePreview` renders a card at `assetVariant: 'thumb'`, and `assetFor` only maps
`./assets/…` → `./assets/…/thumbs/…`. Pack art lives at `./asset-packs/…/full/…`, so **a card showing
this template would paint the full-size files**. Measured for a card of this composition:

| | thumb-budgeted | as it would actually load |
|---|---|---|
| this card, 7 images | 258 kB | **1,335 kB** |
| eight cards in view | 2.0 MB | 10.4 MB |

The gate would not even catch it: `check-performance.mjs:232` collects `./assets/` sources only, so
pack art is invisible to both `viewportThumbs` and `thumbsTotal`. Today that is latent — the five
existing templates that use pack art are forms whose cards are rarely eight-up — but a poster-shaped
template puts it on the Home screen.

Three options:

- **(a) Teach `thumbSrc` about packs.** `./asset-packs/<pack>/full/<id>.webp` → `…/thumbs/<id>.webp`,
  and add pack sources to the gate's `referenced`/`perCard` collections so `viewportThumbs` and
  `thumbsTotal` start counting them. Cost: a small, well-tested function change plus a budget question
  — 4,938 kB of pack thumbs on disk against a 1.6 MB `thumbsTotal` — so the gate has to count only
  *referenced* pack thumbs (this template: ~258 kB), not the shelf.
- **(b) Ship it and eat the cost.** 1.3 MB per card on a phone is the exact sin `check-performance`'s
  header is written against. I would not.
- **(c) Draw the card art from `./assets/` instead.** Defeats the brief.

**Recommendation: (a), in the same PR**, because it is the honest fix and it closes a real hole — the
gate cannot currently see any pack art. It is also the smaller change: one function, one collection.

---

## 6. Gates that move, and one that should be added

**Updated assertions**
- `docs/templates.md` — the §5 forms table gains the spread; the counts in prose follow.
- `docs/slideshow-visual-review.md` — *"91 templates and 118 pages"* → 92 / 119 in two places.
- `docs/home-screen.md:86` — says `TEMPLATES.length`, 73. Already stale by 18; correct it to the real
  number rather than repeating it.

**New gate worth having** — `check:templates` today explicitly *skips* proving that pack art exists
(`scripts/check-template-audit.mjs:60`, the `void path` branch). This template is the first
poster-shaped one that depends on pack files, so the audit should check what it currently waves
through:

> every `./asset-packs/<pack>/full/<id>.webp` a template references exists on disk, has a matching
> `thumbs/<id>.webp`, is `locked`, and is `name`d — the same four promises `check-slideshows` makes of
> slideshow artwork.

That turns "the card looks broken" into a named failure, and it retroactively covers the five forms
already using pack art.

**Unchanged and must stay green:** `check:home` (group ownership, 92 templates in 18 groups, no
orphans), `check:art-sources`, `check:margins` (the story text is inside the 38 px safe area — the
*backdrop and frame* deliberately are not, and `Champs Reading` is exempt from that rule),
`check:layout-score`, `check:perf`, `build`.

---

## 7. Steps

1. `src/constants/champsReadingTemplates.ts` — add `storySpreadPage()` and the fourth definition,
   reusing the existing `text`/`shape`/`piece`/`page` factories and `packUri`. Keeps the file's
   convention: every element states its own box, `startPage()` resets the z-stack.
2. `src/utils/assetThumb.ts` — extend `thumbSrc` for `./asset-packs/**/full/x.webp` → `thumbs/x.webp`
   (decision (a)).
3. `scripts/check-performance.mjs` — collect pack sources for `perCard` and `referenced`, and count
   referenced pack thumbs only.
4. `scripts/check-template-audit.mjs` — replace the `void path` branch with the existence/thumb/lock/
   name check for pack art.
5. Docs: `templates.md`, `slideshow-visual-review.md`, `home-screen.md`, and `asset-packs.md` gains one
   line noting the pack now dresses a template.
6. Verify: `npm run check` (52/52), `npx tsc --noEmit`, `npm run build`, `npm run packs:thumbs -- --check`, and the new template's card inspected in the running dev server.

---

## 8. Open questions

- **Sample copy.** *The Fox Who Read to the Rain*, three paragraphs, ~85 words — or blank story lines
  for a teacher to fill during class? A template that demonstrates rhythm teaches more than an empty
  frame, so I would ship the story and let it be overwritten.
- **One sheet or two.** A second sheet (the story continued, illustration on the right this time) is
  the honest big-book shape, but it costs another ~5 kB gzip against 1.4 kB of headroom. I would ship
  one sheet now and add the facing sheet with a budget bump.
- **The fold on A4 portrait.** If teachers will print this without folding, the gutter rule is noise.
  Keep it (it is 1 px) or drop it?
