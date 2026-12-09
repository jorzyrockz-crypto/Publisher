# Templates: artwork, polish, and composition

The template library used to be hand-authored pages, each one laid out once and never looked at
again. That is how a gallery ends up with 63 templates where a third of them have type that sits
7px off the margin, three different gap sizes inside one text stack, and nothing but flat colour
behind a poster. None of it is *wrong*; all of it is unfinished.

This pass gives every template the same three things a studio would give it: real artwork, a
tidied grid, and — where the page is type-led — a composition.

## 0. Six templates the polish pass does not touch

Every rule below is a repair, and repairs move things. Six templates — the theme-linked starters — are built so that
nothing may move: their geometry is authored and their colour follows the document's scheme through `themeLinks`.
They skip `enhanceProject` and `polishProject` entirely, and `npm run check:theme-templates` compares what ships
against what was drawn. See [theme-templates.md](theme-templates.md).

## 1. Artwork is ours

Eight images were generated for the library and committed to `public/templates/` (1.3 MB total,
resized to a 1600px long edge, stripped, progressive).

| id | tone | orientation | made for |
|---|---|---|---|
| `abstract-violet-flow` | dark | landscape | posters, social, hero banners, email |
| `portrait-violet` | dark | portrait | posters, invitations, social |
| `editorial-desk-warm` | light | landscape | brochures, newsletters, covers, reports |
| `architecture-light` | mid | landscape | covers, newsletters, reports, programs |
| `botanical-shadow` | light | landscape | menus, cards, postcards, collages, calendars |
| `portrait-cream` | light | portrait | invitations, certificates, menus, cards |
| `coastline-duotone` | dark | landscape | flyers, tarpaulins, programs, hero banners |
| `golden-haze` | light | landscape | flyers, posters, invitations, cards, tarpaulins |

They are registered in `src/constants/generatedArtwork.ts` with their tone, orientation, the
categories they suit, and a keyword list. Templates reference them by path (`./templates/<id>.jpg`),
so:

- nothing is hotlinked — the files ship with the build, they cannot expire or 404 at a third party;
- duplicating or exporting a template keeps its artwork, because it is just an `src`;
- a template's artwork is a normal image element: it can be replaced, moved, cropped, or deleted.

**Picking.** `artworkFor(category, orientation, hint)` scores the candidates on three things: does
it have the orientation the frame needs, does it match the words the template uses (a "Sunset
Rooftop" flyer gets `golden-haze`, not polar water), and a stable jitter keyed on the hint so two
posters in the same category do not end up with the same photograph. The hint is the template's
name plus all of its copy — the artwork is chosen from what the page actually says.

Adding more art means dropping a file in `public/templates/` and adding one entry to
`GENERATED_ARTWORK`. Nothing else has to change.

## 2. Six rules (`src/utils/templatePolish.ts`)

| rule | what it does | how often it fires |
|---|---|---|
| artwork | fills placeholder image slots; adds a veiled hero on a page with no imagery | 77 slots, 31 heroes |
| margins | snaps edges to the page margins when within 24px | 227 |
| grid | snaps everything to the 8px step | 363 |
| rhythm | makes stacked gaps multiples of 8, moving the stack below with it | 94 |
| contrast | walks text colour toward ink/white until it clears 4.5:1 against *what is behind it* | 27 |
| density | shrinks the biggest *unlocked* decoration 0.88× while ink is over 72% | 55 |

Two of these are worth calling out.

**The hero is veiled.** A photograph dropped behind body copy makes the page unreadable — the copy
is already the colour it was designed for, and the backdrop is now texture. The veil is a
full-page shape in the page's own colour: 0.85 on a light page (the photo reads as a tinted panel),
0.50 on a dark one (white type on a dark photograph is readable already, and dimming it to nothing
loses the art). Because the veil is a shape, `textBackdrop` resolves through it, so the contrast
rule fixes any type that is still wrong.

**Stacking order is preserved, not flattened.** Elements are lifted above the hero by a constant,
never collapsed to one level. Collapsing them destroyed the ties that decide whether a heading sits
on its colour bar or behind it — which is how a white masthead on a green bar turned grey and
unreadable the first time it ran.

## 3. Composition (`src/utils/editorialComposition.ts`)

Tidying cannot rescue a page that was never composed. For **Poster, Flyer and Invitation** — the
big-format, type-led categories — the pass also builds an editorial candidate: a picture panel, a
type panel, an eyebrow, a headline, an accent rule, a measured body block, and a footer on the
baseline.

- **The template keeps its voice.** The headline keeps its family, weight, colour and alignment.
  A serif centred poster stays a serif centred poster; a crimson headline stays crimson. If the
  inherited ink cannot read on the panel it is replaced by true ink, never by the half-way grey a
  contrast walk alone would produce.
- **Nothing is lost.** Copy that does not earn a slot is appended to the body block, so a redesign
  never quietly deletes the RSVP line.
- **It fits.** The headline is measured pessimistically and shrunk until it wraps into the box; body
  copy comes down a point at a time until it clears the rule above the footer; if blocks still
  collide at every size the composition is abandoned rather than shipped overlapping.
- **Landscape canvases are left alone.** A side-by-side picture panel reads as a layout on a
  portrait page; on a 16:9 thumbnail it just looks like two rectangles.

## 4. Nothing gets worse

`polishPage` scores three candidates — the page as authored (post-`enhanceProject`), the tidied
version, and the composition — and keeps the best. A rule that helps most templates but hurts one
cannot ship on that one, and a template that was already right comes through untouched.

That guard is the reason this pass was safe to run across the whole library on a single commit.
It is also why the numbers below are honest: they are what the templates score, not what the rules
intended.

## 5. Forms are exempt

`TEMPLATES` pipes every project through `enhanceProject` and then `polishProject`. That is right for a
poster — the passes place artwork, tidy the grid and pick the better of three candidates — and wrong
for a form. A reading log's millimetre margins, its fifteen 9 mm rows and its percentage column widths
*are* the design; a pass that "improves the rhythm" by nudging a text frame 4px down silently moves the
row rules off the printing baseline, and the page is then no longer the document the school asked for.

So `category: 'Champs Reading'` returns the authored project untouched, and the four sheets live in
`src/constants/champsReadingTemplates.ts`:

| template | paper | what it is |
|---|---|---|
| `champs-passport-a4` — Learner Reading Passport (Half-Fold) | A4 landscape, 2 sheets | folded cover + pupil details, home reflection on the back, 20-book log inside |
| `champs-circulation-log` — Book Circulation & ARAL Usage Log | A4 landscape, 1 sheet | gold ribbon, School/Grade/Month/Teacher strip, 15 borrow rows with session checkboxes, totals and signatures |
| `champs-level-labels` — Color-Coded Leveling & Bin Labels (8-Up) | A4 portrait, 2 sheets | 8-up 92 × 64 mm cards on dashed cut lines: green/blue/gold level bands, then picture-labelled genre bins |
| `champs-story-spread` — Read-Aloud Story Spread | A4 portrait, 1 sheet | a book plate: cream margins and a double rule, the forest scene printed as a vignetted oval with the toadstool bookshop set into its floor, then the story in one measure — title, three paragraphs, byline, shelf mark |

The story spread is the one sheet here that is not a form: it is a *page*, so the reason it skips the
design passes is the opposite one. Nothing about it may be re-flowed — the vignette, the caption and
the story measure are one composition, and a pass that "improved the rhythm" would move the plate off
its rule. Its first draft printed the story over the painted forest and lost: every sentence fought a
tree trunk. The lesson is in the template — a children's book puts the picture *inside* a border and
the type on calm paper, which is two greys, an ellipse and an empty text box, not a new asset. Its art is the built-in `storybook-reading-v1` pack by id
(`packUri()` in that file), which is why the template audit checks every pack piece for existence, a
rendition beside it, a layer name and a lock.

The legend inside each form is part of the form, not decoration: the log's four `F B A H` checkboxes sit
under the letters that name them, and the passport's `G B O` dots sit under the letters that name them, so
a teacher never has to remember which box is which. The three level bands carry the
`champs-level-emergent` / `-beginning` / `-transitional` word-art styles — deliberately **stroked with
nothing but a two-tone cream**: at 25px inside a 14 mm band an outline eats the letterform, and these
cards are read from across a room and photocopied in mono.

Two things about the geometry are worth knowing before editing one:

- **Millimetres first.** Every measurement is `mm(n)` at 96 dpi (12 mm margin → 45px, 92 × 64 mm card
  → 347 × 244px), so a photocopier reproduces the sheet at 100% with no scaling. If a number in that
  file is not a millimetre conversion, it is an inset measured from one.
- **Rules, not tables.** The log's columns are 15 / 40 / 12 / 18 / 15 percent, which `TableElement`
  cannot express: it draws uniform cells and stamps a 6px corner radius on every one. The tables here
  are therefore drawn from `rule()` and `vRule()` — filled hairlines and thin rectangles — which land
  on exact pixel boundaries, print identically from the DOM and the canvas exporter, and keep the
  header, the column guides and the row rules in one coordinate system.

The colour-coded cards ship as the templates that fill them: the eight genre icons (big book, decodable
blocks, pop-up book, audio station, puppets, return bin, local tales, storybooks) are pieces in the
built-in Story Kit, so a teacher who renames a bin can swap the picture with art already on the shelf.

## 6. Tarpapel: one banner, six sheets

A tarpapel is not a big page. It is a canvas measured in millimetres, printed on a grid of A4 sheets
and glued together, and the app prints sheets, not canvases. `src/constants/champsTarpapel.ts` holds
both halves of that gap:

- **the spec**, authored the way the school writes it — a canvas in mm, a tile grid with a 10 mm glue
  overlap, and every layer in normalized 0–1 coordinates, so the layout survives any tile count;
- **`tarpapelToProject`**, which turns that into the document the app already knows how to print:
  **one page per sheet**, each A4, each showing its own window of the canvas.

Three templates ship from it:

| template | tiling | assembled | what it is |
|---|---|---|---|
| `champs-tarpapel-3x2` — Champs Reading Corner Banner | 3 × 2 A4 landscape | one 871 × 410 mm page | a wooden signboard hung in a bright sky: a fan of sun beams behind it, chunky `READING` / `CORNER` lettering on the board — one line above the middle seam, one below — a cartoon boy and girl reading on the ends of the board, the DepEd line on a cream plaque, a Grade & Section hem |
| `champs-tarpapel-tree` — Tree of Knowledge Tarpapel | 2 × 2 A4 portrait | one 410 × 584 mm page | one big cut-out tree with nine blank fruit to write words or names on; the headline is split `TREE OF` / `KNOWLEDGE` so the seam falls in the gap between the words; four editable subject tags, instruction strips and footer also split two-and-two. Hung alone |
| `champs-wordwall-2x2` — Word Wall | 2 × 2 A4 portrait | one 410 × 584 mm page | twenty-four blank cards, 83 × 53 mm on paper, in four 2 × 3 blocks with both glue seams landing in the wide central gutters. `WORD` / `WALL` headline, subject line and instruction footer split at the seam |

A tarpapel template opens as **one page the size of the assembled poster** — 410 × 584 mm for a 2 × 2.
The sheets are a print-time idea, not a document one: opening four pages shows a quarter of the poster
per page (and, untrimmed, four copies of it), while the gallery thumbnail shows a fragment. The
Tarpaulin Printer tiles the page and already suggests the right grid from its size.

The tree and the word wall used to be one template with a card grid above a mounted landscape print. They
are two jobs: the tree is a **poster to hang alone**, the word wall is **furniture that cards hang on**.
Separating them is what let the word wall grow from 18 cards to 24 at a readable size, and what let the
tree get the whole canvas.

Four things the code knows that a hand-typed page would get wrong:

- **A seam is not a cut, but it is a strip.** Neighbouring sheets print identical pixels along their
  overlap — sheet 2 covers x ≤ 1123 and sheet 3 covers 1085–2208, and the 38 px they share is
  duplicated artwork — so a *picture* may cross a seam and join cleanly. Type may not: a ±2 mm shift
  shows as a doubled letter. Every template, the banner included, keeps its text inside a column
  and off the horizontal strip, and `npm run check:tarpapel` fails if one does not.
- **A4 art cannot hold 871 mm.** A 1024 px backdrop stretched across 3293 px prints at ~30 dpi, so
  the banner's sky is a **vector wash**, its beams and clouds are vector shapes, and its board is
  vector joinery — gradient, keyline, grain. The only bitmaps on it are the two readers, cut-outs
  set at 150 mm tall, which is ~130 dpi: the honest limit of a 450 px drawing, and a size you can
  reach without turning a cartoon into a smudge.
- **White type needs a bar.** The footer line is white, so it gets a teal bar; the navy header gets a
  cream pill so it can sit over leaves.
- **The glue strip is the margin.** Seam hairlines and the `SHEET n OF 6 · GLUE 10 MM OVERLAP` label
  sit inside the 10 mm strip that the neighbouring sheet covers, so they vanish in the assembly.

**Theme swap.** Every visual layer names its art by id, so `withTarpapelTheme(spec, 'underwater')`
swaps four keys — wash colours, top frame, and both title word-art styles — and moves nothing else.
The four looks are Champs Default, Forest, Underwater and Local Cultural, one row each in
`TARPAPEL_THEMES`. Three of the word-art styles they name (`champs-basa-blue`, `-kasadya-coral`,
`-gold-ribbon`) shipped with the forms; `underwater-bubble` and `cultural-hablon` were added for this.

**Asset ids.** The school's spec names a `champs-reading-v1` pack that does not exist as a folder — the
pieces live across three packs. Rather than rewrite their layout, `ASSET_ALIASES` maps each id once
(`bg-champs-nook` → the Story Kit's `bg-cozy-reading-nook`, `frame-hanging-vines` → `frame-top-canopy`,
`sticker-champs-trophy` → `badge-star-medal`, and so on).

## The twelve certificates, drawn in parts

`src/constants/certificateTemplates.ts` held six object literals that had drifted apart: one pair of
signature rules on the honor roll, `'______________________\nNames'` typed into a text box on the
other five, `Inter` and `Poppins` on pages that never load them, and nothing at all behind the paper.
They are now pages built from the same four parts, so the pieces that must agree physically cannot
drift:

| part | what it is | why it is built this way |
|---|---|---|
| paper | `page.backgroundPattern` — dots or a grid at 5–6%, tiled at 28–40px | the sheet needs tooth; a *shape* cannot supply it. See below. |
| signature | a real `line` at 1.5px, the name in bold, the role in muted letter-spaced small caps | runs are not styled, so "bold name over muted role" is three elements — and the rule is a line, not eight underscores |
| logo slot | a circular `image` with `src: ''` and `slotKind: 'logo'` — 64px on the first six, 60px on the DepEd letterhead | it is meant to be empty until the school drops its crest in |
| QR | a 96px (STEM) or 72px (training) `qr` pointing at a verification URL | the two certificates that certify attendance get one |

Everything else is the individual design: a navy→indigo gradient banner with a gold accent bar and
two logo slots flanking a `trophy-gold` honor-roll title; a `champs-gold-ribbon` sub-banner and star
confetti on the star award; a navy→teal sidebar with a `#22d3ee` lit edge on the STEM award; a
gold→lemon bar on the employee award; a wave-edged teal header band on the completion certificate;
and a double gold hairline inside the burgundy frame on the appreciation award. Each title is
`isWordArt` with a style that carries its own contrast, and each is set in a family the app actually
loads — Playfair Display, Fredoka, Montserrat, Plus Jakarta Sans — with Kaushan Script for the
handwritten name.

**The paper is a page pattern, not a watermark shape.** A `fillType: 'pattern'` shape was the first
attempt. It paints `'transparent'` between its motifs, and every contrast check reads a shape's
`fillColor` as "the colour behind this type" — so the design pass saw transparent-as-ink, decided the
type was illegible, and walked it 50% toward white. Half the sheet's copy came out grey. Writing the
paper tone into `fillColor` fixes that one shape, but the page's own pattern is the mechanism the
model already has: it renders in the canvas, the gallery preview and the rasteriser, it sits behind
every element by definition, and it cannot be misread as ink.

## The DepEd set, drawn on the sheet

Six more certificates cover the Department's own calendar — academic excellence under DO 015, s. 2026,
a K–3 merit award, the Core Values citation, perfect attendance, leadership, and INSET/LAC
participation. They invert the first six's geometry: there, the paper was a page pattern and the
frame was a locked stroke; here the paper *and* the frame are drawn assets from the library, full
bleed at 1056×816 with `objectFit: 'fill'` and `locked: true` on both, at `zIndex` 1 and 2.

That inverts the layout problem too. The margin no longer bounds the type — **the frame's own ink
does**, and it is not a rectangle: the laurel clusters on `cert-border-royal-gold` climb to x 204 and
x 851 by the signature rows, and the stars on `cert-border-k3-crayon-stars` reach x 180 and x 923.
So each frame was measured at 1056×816 — alpha > 24, the free run in every row — and every box is
placed inside the run of the rows it actually occupies, not inside one generous rectangle derived
from the middle of the page. `check:certs` re-does that measurement and fails any element whose box
touches frame ink at all; the proofs are rendered from the same numbers.

Three consequences were designed rather than dodged:

- **The letterhead is one helper.** `depedHeader(id, { x, y, width })` draws crest, "Republic of the
  Philippines • Department of Education", "Region VI – Western Visayas • [School]", crest. Its width
  is deliberately 4 more than a multiple of 8: the crests are 60 wide, so a 0-mod-8 width would put
  the right crest 4px off the step and the align pass would nudge a *logo frame*, which is the one
  thing a certificate must not do. A 4-mod-8 width puts both crests on the step, at the cost of a 2px
  offset from the sheet's centre line.
- **The coral title gets a board to stand on.** `champs-kasadya-coral` runs rose → wine; its own paint
  cannot clear every ground, so `enhanceText` would repaint it. `cert-deped-perfect-attendance` puts
  it on a plum `#4a1526` plaque instead — the classroom blackboard the award belongs on — and the
  style survives both passes untouched, cream-rimmed letters on a dark board.
- **Elements that must not move are drawn still.** Every box is on the 8px step and every stack gap
  is a multiple of 8, so `alignToGrid` and `normaliseRhythm` have nothing to fix; `check:certs`
  diffs the shipped page against both the enhanced and the tidied candidate and reports the largest
  move, which is 0 for all six.

The names follow the sheet: Kaushan Script 50px for the DO 015 and leadership awards, Baloo 2 for the
K–3 and attendance pages, and the citations quote the instrument they rest on — School Form 2 (SF2)
for attendance, DepEd Order No. 015 for the general average — because a certificate that does not
name its basis is a poster.

## The drawn asset library (`public/assets/certificates/`)

Fifteen pieces of certificate art live beside the templates, drawn once so the twelve can point at
them instead of restyling a rectangle:

| file | size | what it is |
|---|---|---|
| `cert-bg-parchment-guilloche.webp` | 1600×1200, opaque | ivory parchment, faint gold guilloché eased out of the type zone |
| `cert-bg-modern-blue-geo.webp` | 1600×1200, opaque | white sheet, royal/sky-blue facets down both edges |
| `cert-bg-k3-pastel-sky.webp` | 1600×1200, opaque | cream-to-sky wash with clouds and stars around the border only |
| `cert-bg-maroon-heritage.webp` | 1600×1200, opaque | cream paper, faint hablon geometry in burgundy and gold |
| `cert-border-royal-gold.png` | 1600×1200, transparent | navy + gold double filigree, laurel corners |
| `cert-border-k3-crayon-stars.png` | 1600×1200, transparent | scalloped rainbow edge, hand-drawn stars and confetti |
| `cert-border-emerald-modern.png` | 1600×1200, transparent | emerald + champagne corner brackets |
| `cert-line-blue-ribbon.png` | 1200×120, transparent | blue double hairline with gold ends |
| `cert-line-k3-stars.png` | 1200×120, transparent | pastel dotted rule with three stars |
| `cert-line-gold-flourish.png` | 1200×120, transparent | metallic gold scrollwork, diamond star at dead centre |
| `cert-seal-gold-foil.png` | 512×512, transparent | serrated gold foil, laurel rim, navy swallowtail ribbons, blank centre |
| `cert-seal-torch-laurel.png` | 512×512, transparent | gold torch inside a green laurel wreath |
| `cert-stk-k3-gold-star.png` | 512×512, transparent | glossy smiling star medal on a red/blue striped ribbon, white die-cut edge |
| `cert-stk-perfect-attendance.png` | 512×512, transparent | cartoon alarm clock, red apple and sparkles |
| `cert-stk-values-heart.png` | 512×512, transparent | glowing heart held by two laurel leaves, gold sparkles |

Grounds, frames and rules register in `sampleGraphics.ts` under the **Certificates** category; the
seals and K-3 stickers register in `stickerLibrary.ts` under a `certificates` sticker category, so a
template reaches them through `stickerUri(id)` exactly as it reaches `stk-gold-seal` — `StickerDef`
requires an inline `svg` plus a `dataUri`, and `makeRasterSticker` fills both for a drawn PNG (the
`svg` wraps an `<image>` of the file). Seals insert as images, not as grounds; the K-3 stickers carry
their own die-cut white edge so they read on cream paper without the app drawing one.

**The gold rule is assembled, not drawn.** The generator will not draw a 10:1 ornament that is all
ornament — a flourish asking for a divider comes back at 5:1, and squeezing it into 1200×120 shrinks
it to two-thirds of the canvas. So the ornament keeps its own height and a hairline in its own gold
is carried from each tip out to the edge; the rule therefore fills its canvas, stays symmetrical
about the diamond star, and is still one file at the size the template expects.

**Grounds insert as the page.** `SampleGraphic` gained `width`, `height` and `insertAs: 'page'`.
A ground is placed at 0,0 at the page's own size, `objectFit: 'fill'`, `zIndex: 1`, ratio unlocked —
a 1600×1200 certificate background that arrives as a 220×165 chip in the middle of the sheet has to
be resized by hand before it is worth anything. Dividers keep their 10:1 ratio but insert small,
because a rule is something you place under a line of type, not a ground.

**How the cut-outs are made.** The art is generated on white, then matted: a flood from the image
border clears the outside, frames also open the white their border encloses (the gap inside a double
rule, the pockets between laurel leaves) so nothing reads as a white patch on cream paper, and the
result is trimmed to its ink, given 1.2% transparent breathing room and scaled to its canvas.
Backgrounds take the opposite treatment: the outer 3% comes off (the generator likes to draw a sheet
on a desk, shadow included) and the middle is eased toward the paper tone so a watermark medallion
never fights the name printed over it. Stickers are the one cut that cannot be found by keying white — their outline *is* white on white, so
the flood has nothing to stop at. The matte grows the object a few pixels into the flood instead: the
ring it keeps is the die-cut edge, and the line lands where a sticker's edge belongs rather than on
the artwork. The matte is a probe, not product code — the shipped files
are the deliverable, and `check:certs` asserts every one of them resolves, is the size it claims, and
carries an alpha channel where it must.

## Three places the passes fought a certificate

The certificates were fixed in place, but three behaviours in the pipeline had to be corrected —
each is a general bug that any footer-and-frame page hits, and none of them change what a template
outside this file looks like:

- **A stroke-only frame was read as a backdrop.** `textBackdrop` returned the frame's
  `fillColor` (`'transparent'`) for any text inside it, and `fixContrast` then treated transparent as
  ink of no colour. That is what washed out `certificate-award` and `artisan-bistro-menu`, which
  ship today with grey type where they were drawn with `#1c1917` and `#451a03`; those two templates
  now come through with the colours they were authored with (16:1 and 13:1 on their paper). Only a
  shape that paints no flat ink is looked through — gradients and pattern fills still count.
- **The density pass resized pinned furniture.** A border rule covering 82% of a certificate counts
  as its dominant ink, so relief shrank it by 12% and left it floating inside the frame it belongs
  to. Locked elements are now skipped: locking is the author's statement that this box is furniture.
- **The artwork pass filled logo slots.** An empty image slot whose name mentions a logo now carries
  `slotKind: 'logo'` and is left empty; a crest is the one thing a school will replace first.

Geometry is authored on the 8px step and inside the margin snap's dead zone (or locked), so both
stages — the page as shipped, and the tidied candidate that the ranking might pick on another day —
come out byte-identical to the design. `check:certs` asserts exactly that, and prints which candidate
won.

## Before / after

Measured with `scoreLayout` over all 72 pages of the 63 templates, same scorer both sides:

| | avg | median | A | B | C | D |
|---|---|---|---|---|---|---|
| before (enhance only) | 85.7 | 88 | 25 | 33 | 12 | 2 |
| after (enhance + polish) | **88.8** | **89** | **35** | 29 | 8 | **0** |

Per page: **41 better · 31 unchanged · 0 worse.** Issue frequency across the library fell from
rhythm 47 / margins 38 / whitespace 23 / contrast 12 to margins 29 / rhythm 24 / whitespace 18 /
contrast 2, with collisions at 1.

The two worst templates improved the most: Reading Corner Cinematic Poster 65 → 84 (it now takes
the composed layout, keeping its serif voice) and Certificate of Excellence 68 → 80.

## Also fixed: the balance pass no longer reorders a page

`balancePage` in `templateEnhance.ts` used to pull a block *up* to the top of its band to even out
the spacing. On "Neon Cyber Product Launch" that moved the subtitle from y330 to y84 — above the
headline it belonged under. It now only ever pushes down, and a run that would push its last block
past the bottom margin is not spread at all.

## Verification

- `npx tsc -b` clean.
- `npx oxlint src` — 0 errors.
- `npx vite build` succeeds; `public/templates/*.jpg` are copied as-is.
- Every page was rasterised (Pillow, DejaVu) and inspected page by page: the veils, the composed
  posters and invitations, and the pages the guard left alone all read correctly. The renderer
  lives outside the repo (it is a probe, not product code).
- `npm run check:certs` — 2328 assertions over the twelve certificates and their art: family is one the app loads,
  no typed-in signature, a rule at 1.5px under every name, the requested WordArt style and face on
  every title, logo slots still empty, QR blocks holding a URL, every non-WordArt colour clearing
  4.5:1 (3:1 at display sizes) against the shape actually behind it, and both pipeline stages
  leaving the geometry and the palette untouched; and, for every registered certificate asset, that
  the file exists, is the size it declares, is under the weight budget, and carries alpha where it
  must. The transparent pieces are also read pixel by pixel (`readRgba8`, a 60-line PNG decoder in
  the script, because a header cannot describe alpha): every silhouette must step from opaque to
  clear through a half-covered pixel — zero `255 ↔ 0` jump — or a cut-out looks saw-toothed on a dark
  page; a frame's middle third must be alpha 0 all the way across, so the parchment shows through
  rather than a remembered white; a frame may keep no more than 0.1% of its area as opaque white
  paper; and a seal or sticker must leave its canvas edge untouched, because an opaque border there
  is the white rectangle the matte used to leave behind. Break any of those four and the run fails
  by name — which was checked by doctoring a frame until it did.

## The seam rule

A 2 × 2 tarpapel is four A4s glued with a 10 mm overlap. Anything printed across that strip is
printed twice, 10 mm apart, and arrives on the wall as a doubled, misaligned ghost. So the layout
rule for every poster here is simple and tested:

> **No letter may ever land on the glue strip. Art may.**

Everything that carries words is split at the seam and reads as one line after gluing — `TREE OF`
right-aligned to the strip, `KNOWLEDGE` left-aligned from it, and the same for the subtitle, the
instruction strips, the subject tags (two a side) and the footer (Grade & Section | Adviser).

The tree itself crosses both seams, and that is deliberate: a subject that fills four sheets cannot
avoid a strip running through it, and a cut trunk is a seam a teacher expects. A cut letter is not.
`/tmp`-style checks are not the guard — the check lives in the tarpapel test and fails the build if
any text box intersects a seam band.

## One page, not four

The document a tarpapel template hands over is a single page of 1550 × 2208 px (410 × 584 mm) holding
the whole poster. An earlier cut built one page per sheet, each carrying the whole canvas shifted by its
offset; with the paper edge not trimming, every sheet painted its neighbours' artwork over itself and
the workarea showed the same poster two, three, four times — which reads as "two identical tarpapels
inside one template".

Pages can carry `clipContent`, and the canvas trims to the paper when they do, but no tarpapel needs it
now: there is only ever one page. The check asserts a tarpapel project is exactly one page, and that
the page is the size the grid adds up to.
