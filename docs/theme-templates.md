# Theme-linked starter templates

Six templates whose colour is a setting rather than a paint. Switch the document's colour scheme and the header
band, the seal, the CTA pill, the table's header and its alternating rows all move together, in one undo step, with
no element selected and no word changed.

![The six templates in two schemes, rendered through the export path](images/theme-templates.png)

| id | job | sheet |
|---|---|---|
| `theme-event-flyer` | event flyer | Letter 816 × 1056 |
| `theme-certificate` | certificate of achievement | Certificate 1056 × 816 |
| `theme-newsletter` | two-column newsletter | Letter 816 × 1056 |
| `theme-promo-poster` | modern promo poster | Letter 816 × 1056 |
| `theme-workshop-handout` | workshop handout | Letter 816 × 1056 |
| `theme-invitation` | announcement card | Greeting card 480 × 672 |

The code is `src/constants/themeStarterTemplates.ts`; the gate is `npm run check:theme-templates`.

## The mechanism is `themeLinks`, and it was already there

`utils/themeLinks.ts` records which of an element's colour fields follow the scheme: `{ fillColor: 'primary' }` means
"this fill *is* the scheme's primary", and `setColorScheme` rewrites exactly those fields. Every field not in the map
is the user's own hex and is never touched.

None of the library's other 93 templates carried a link. That is not a defect — they were drawn before links existed,
and their hexes are bespoke by definition — but it did mean the feature had no showcase. These six are it: every
decorative fill, band, badge, divider, seal and table row is linked; every word on the page is not.

## Three rules the set is built to

### 1. Text is never linked

This is the rule that matters, and it is the one a first attempt gets wrong.

A *linked ink* sounds right and is a trap: white on `primary` is 5.18:1 at worst across the six schemes, and white on
`accent` is **1.53:1** in Warm Terracotta. A template that links its text has shipped an unreadable page in at least
one of the six schemes. Worse, a design pass that "fixes" the contrast by walking the hex toward ink silently unlinks
it, so the page stops following the theme and nothing reports it.

So the fills move and the ink stays. The two inks are chosen against the **worst** scheme, not the one that happens to
be stored:

| surface | worst case across the six | ink |
|---|---|---|
| `primary` | 5.18:1 (Warm Terracotta) | `#ffffff` |
| `dark` | 9.72:1 | `#ffffff` |
| `accent` | 5.13:1 (Emerald's amber) | `#000000` — true black, not the near-black used elsewhere |
| `light` | 9.23:1 | `#1e293b` |
| `background` | 9.72:1 | `#1e293b` |
| `secondary` | 3.56:1 with white, 3.32:1 with black | **no type at all** |

Two rows deserve their own sentence. The accents are amber, sky, yellow, rose, amber, sky — all bright by design — and
near-black clears only four of them, so an accent block is a true-black surface. And `secondary` has no ink that reads
on all six, so it appears only as decoration: a seal ring, a rule, a border. A palette whose secondary were dark
enough for body copy would not be a palette.

### 2. Nothing is allowed to move

These six skip `enhanceProject` and `polishProject` (see `isThemeStarterTemplate` in `constants/templates.ts`). That
pass exists to repair hand-drawn pages — gaps of 13 px, boxes 9 px off a margin, type never checked against its
backdrop — and every repair moves something. On a themed page that is wrong three times over: it re-seats blocks, it
adds a stock photograph behind a page designed as flat colour, and it rewrites text colour using a bespoke hex, which
is rule 1 all over again.

The only pass that runs is the shared image-frame normaliser, which repairs fit metadata without touching geometry.
`check:theme-templates` compares every element against the authored numbers, so a future edit that re-enables a pass
fails by id.

### 3. A themed fill gets its own text box

`textBackdrop` reads the object under a text box's **centre point**. Copy laid across two panels therefore resolves
against whichever is higher in z, and a page that is readable in one scheme becomes unreadable in another. Every band,
badge and card in this set owns the copy that sits on it.

## What the gate proves

`npm run check:theme-templates` — 1383 assertions, driving the real provider and the real catalogue:

1. **The page is a page.** Every element is a type the editor renders, has finite coordinates and a real size, sits
   wholly inside the sheet, carries a zIndex, is set in a family the editor loads, and — for text — has a box big
   enough to draw its type at all. Geometry is compared against the authored numbers. The sheet's `orientation` flag
   is checked against its own measurements, and every guide against the sheet.
2. **The theme reaches everything, and nothing else.** Every painted shape, line and table carries links on the fields
   it paints; no text element carries one at all; every link names a real role and a real field. The page ground is
   linked too.
3. **All six schemes, on the real provider.** For each template and each of the six `COLOR_SCHEMES`, every linked
   field is read back and must equal that scheme's role value; the sheet must equal the scheme's paper; every word
   must clear 4.5:1 on the surface actually behind it; and every table cell must clear 4.5:1 on its own row fill.
4. **One undo step.** History drains, a template is applied with a different scheme, and one undo restores the
   previous document including the scheme.
5. **The editor paints it.** A real `PageCanvas` mount is switched between schemes and the painted DOM is read back,
   so a themed fill that never reached the renderer cannot pass.

### The bug this gate found

The handout's table first linked `headerColor → primary` and `cellColor → background`. It reads as "the header text
follows the theme's primary", and it resolves as *the header text is painted the same hex as the header fill*: after
any scheme switch the header row exported blank and the cells exported white-on-white. Every other check in the gate
passed it, because `textBackdrop` knows nothing about a table's cells.

It was found by rendering the templates through `renderPageModelToCanvas` — the PNG/PDF export path — and looking at
them. The cell-contrast check in step 3 was added afterwards to make that failure impossible to ship again, and it
was mutation-tested by reinstating the two bad links.

Only the grounds are linked now: `headerBg`, `cellBg`, `altRowBg`, `borderColor`.

## Release notes

Shipped as **2026.12.6 · Themed Templates**, in two groups — *Six templates that take your colours* (three items, one
banner) and *Palettes you can trust* (one item, one banner), each with its own `public/whats-new/*.webp`. `check:whatsnew`
holds the copy to a vocabulary pinned per release id, so the sentences cannot quietly stop describing the work.

## Adding one

1. Draw it in `themeStarterTemplates.ts` with `fill`/`frame`/`rule`/`text`/`agendaTable` — they take a role, not a hex.
2. Give every band its own copy; never lay a sentence across two fills.
3. Keep text ink bespoke, chosen against the worst scheme.
4. Add its row to `JOBS` in `scripts/check-theme-templates.mjs`.
5. `npm run check:theme-templates` — and render it, because a gate cannot see a dead quarter of a page.
