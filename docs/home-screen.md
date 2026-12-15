# The Home screen

**Status:** shipped
**Replaces:** the Templates Gallery that lived in `File ▸ New`, and the indigo File-menu sidebar it sat in.

The app used to open on a blank page. That is a strange thing for a publishing tool to do: the
blank page answers "what am I making?" with silence. At the time, the 93 templates that could answer it were
two levels down a File menu — the same menu a 1998 desktop publisher used, in the same shape, with
the same words about documents that do not exist yet (New, Save As, Print, Export).

Home is the new first screen, and the gallery is its content rather than a mode inside it.

---

## 1. Where the app starts

`PublisherContext` owns `view: 'home' | 'editor'`, and it starts on `'home'`.

The document is *not* part of `view`. Projects, tabs, selection, zoom, pan and open panels all live
in the context already; switching views only decides which shell is on screen. That is what makes
"Resume Editing" instant and lossless.

The editor is **unmounted** while Home is showing, not hidden with `display:none`. Two reasons, both
found by reading the canvas rather than by guessing:

- `CanvasArea` fits the artboard on first mount and retries for 60 frames if the container is
  smaller than 160px. A `display:none` editor would spend those 60 frames at 0 × 0, give up, and
  never fit again — the document would open at a stale zoom.
- The canvas listens for keys on `window` (`CanvasArea`, `PageCanvas`, the ribbon). A hidden editor
  still receives them, so typing in the Home search would delete elements and Ctrl+P would print.

Nothing is lost by unmounting: every piece of document state is in the context. What *is* lost is
in-component state — a drag in progress, the ribbon's folded/unfolded state — which is not worth
keeping. Zoom is deliberately re-fitted when you return, because you have been away.

### `hasActiveDocument`

The "Resume Editing" pill only appears when there is something to resume. The workspace hands you a
blank `proj-blank` at boot; "resume the empty page you never started" is a lie, so a tab counts as
work only when it is not that blank, or the blank has artwork on it.

---

## 2. The rail

`HomeNavRail` — `w-56` on desktop, an icon rail below 1100px, and collapsible by hand.

| | |
|---|---|
| Brand | logo, name, "Freedom to Paint" |
| **+ Create a Design** | popover: Blank A4 · Tarpapel 3×2 · Landscape Banner · Custom Size |
| Home | hero, recents, a taste of the gallery |
| Templates | the whole gallery, with its own search field |
| My Projects | documents open now, documents saved on this device, Open File |
| Story Kits | the asset packs, thumbnails first, import/remove |

`Save As`, `Print` and `Export` were **removed** from this rail. They act on a document; on a screen
whose job is to choose one, they were the three buttons that always had nothing to act on. They are
still in the editor's File menu, which now opens from a plain **File** button in the Quick Access
Toolbar — the brand emblem next to it goes Home instead.

`BackstageSection` therefore dropped `'new'`. File is about the document you already have.

Everything in the rail is written against the tokens (`border-line`, `text-ink`, `bg-accent`,
`bg-accent-soft`…), so `html.dark` restyles it by redefining the variables — no second set of
selectors, and no white card glowing on a dark ground. Its own surface is now glass (§9): the rail
is `home-glass home-glass-strong` rather than `bg-surface`.

---

## 3. Hero and search

`HomeHero` is the headline, the field and the shortcut row — and nothing else. No card around them:
a bordered, tinted panel on a page that is already a surface is a box inside a box, and the
`overflow: hidden` that came with its rounded corner was what clipped the shortcut cards' hover
shadow at the top and bottom edge. The page's warm ground (`.home-ground`, below) is the only
background, and `.home-hero-wash` is gone with the panel.

No sentence above the field and no caption under it either. The headline carries the question, the
gallery's own heading counts what matched, and the count otherwise survives as a polite live region
(`role="status"` + `sr-only`) — so "7 templates match tarpapel" still reaches a screen reader
without a second line of grey type between the field and the cards.

The search **is** the hero's function: `onChange` sets the same filter state the grid below uses, so
results change as you type. There is no submit button, and the placeholder quotes the real template
count (`TEMPLATES.length`, 93) so it can never claim a library size the build does not have.

The six ways to start live under the field as mini cards rather than chips; see §4.

---

## 4. The six ways to start

`HomeShortcuts` (markup) reads `HOME_SHORTCUTS` from `shortcutCatalog.ts` (data) and renders one row
of mini cards inside the hero, on the line where the pills used to be:

| card | opens | built or from the library |
|---|---|---|
| Tarpapel (3×2) | a tarpapel canvas with its 3 × 2 grid already set | built |
| Reading Corner | the first `Champs Reading` sign | library |
| A4 Poster | the first A4 portrait poster | library |
| Photo Collage | the first collage layout | library |
| Social Media | a 1080 × 1080 square post | built |
| Blank Canvas | a blank A4 | built |

A pill labels a thing; a card shows it. The row keeps the pills' behaviour exactly — every card
**starts a document**, and where a format has a design worth starting from it opens that design, so
the next screen is always the editor. What changed is that the row now speaks the same language as
the rest of Home: tinted ground, hairline, a bold colour-matched title, one line of hint under it,
and a clay object on the right.

The list is data rather than six copies of the same JSX because `check:home` loads it: it asserts
each card's destination still exists (the group still has templates in it, the search still finds a
result, the blank size is one the builder knows, the tarpapel builder still makes a landscape
sheet), that the artwork is in `public/home/` and under 40 kB, that no two cards wear the same
pastel, and that a subtitle still fits one line on a 200 px card.

There is one row of cards on Home, not two. A big three-card row under the hero and a second row of
mini cards inside it read as the same idea twice, and pushed the gallery below the fold on a laptop.

### Colour

A card carries four variables — `--sp-tone-glow`, `--sp-tone-ink`, `--sp-tone-sub` and
`--sp-tone-line` — and both tints are mixed from the glow into `--sp-surface`. That is why dark mode
is a small block of the same four rather than a second set of rules, and why the border, the hover
shadow and the lift all follow the tone without being restated. Six tones: violet, amber, teal, rose,
sky, slate. Title and subtitle clear WCAG AA on the card's own ground in both themes — 6.6 / 4.8,
5.7 / 5.4, 5.8 / 5.6, 6.7 / 5.5, 6.5 / 4.9, 7.9 / 4.9 on light; 7.6 / 6.1, 7.8 / 5.7, 8.2 / 7.0,
7.3 / 5.9, 7.7 / 6.7, 7.8 / 6.1 on dark.

The row is centred and scrolls sideways rather than wrapping: a second line of cards under the
search box is the one thing that would push the gallery out of the first screenful. `justify-content:
safe center` centres it when it fits and falls back to left alignment when it overflows, so the
first card is never stranded outside the reach of the scroll box. The strip carries vertical padding
of its own (offset with a negative margin, so the layout does not move) because `overflow-x: auto`
clips on both axes — without it every lifted card loses its top and bottom edge.

### Artwork

Six clay renders in `public/home/mini-*.webp`, 300 px wide with alpha, 6.6–27.6 kB each, on the same
pastel ground as the UI so the cut-out sits *on* the tint instead of in a white box.

They are matted off a white background with a **border-plane cutout**: fit a plane through the
frame's edge pixels per channel, take each pixel's distance from it as the matte, then flood the
background in from the border and *fill every hole the flood cannot reach*. That last step is the
whole reason it works — a plain white key eats the tape strips holding the tarpapel together and the
sign face in the reading corner. The matte is eroded a pixel and feathered so no white fringe
survives on a tinted card, the image is trimmed to its content, and the **baked drop shadow is faded
rather than cut**: grey, unsaturated and darker than the paper gets reduced alpha, so the object
keeps its contact with the ground without dragging a grey slab onto the card. `.home-shortcut-art`
then adds a drop shadow that follows the cut-out silhouette.

---

## 5. Recent Designs

`RecentDesignsStrip` — a horizontal strip under the hero, hidden entirely while there are no saved
designs (an empty shelf with a label on it is worse than no shelf).

The data comes from `src/utils/recentDesigns.ts`:

| store | holds | read when |
|---|---|---|
| `meta` | id, name, page size, page count, timestamp, thumbnail | every time Home opens |
| `projects` | the document JSON | only when a card is clicked |

Splitting them is the whole point: rendering eight cards must not mean deserialising eight
documents. The thumbnail is page 1 through `renderPageModelToCanvas` — the same painter the PNG and
PDF exports use, so the card shows the artwork rather than a DOM screenshot that disagrees with it.

**When entries are written.** On `Save As` (`saveProjectToFile`) and on opening a `.spress`/`.pub`
file. Not on using a template: the strip is "your work", and a template you looked at once is not
your work yet.

**Why the file is `.spress` and not `.pub`.** `.pub` is Microsoft Publisher's extension, and Windows
associates it: a double-click handed our JSON to an app that cannot read it, and a Publisher file of
the same name could overwrite ours. `saveProjectToFile` writes `.spress`, and a document's `name` is
a title with no extension — it is the save that adds one, so a template called `Honor Roll.pub` and a
file opened from an old save both end up as `Honor Roll.spress`, never `Honor Roll.pub.spress`. Both
pickers still accept `.pub` (and plain `.json`), because the files people already saved under the old
name are their work and have to open.

**What is deliberately not offered:** a card for a document that could not be cached. The body is
written before the card; if the body does not fit, the card is never created. A card that opens
nothing is worse than no card.

The `.spress`/`.pub` file is still the source of truth; this is a convenience cache, pruned to eight.

---

## 6. The gallery

`TemplateGallery` + `TemplateCard`.

**One taxonomy, one control.** The old gallery printed fourteen wrapping category pills *and* the
fourteen headed sections they filtered to — the same taxonomy twice, both of which pushed the first
row of artwork below the fold. Now the groups are a single scrollable pill row (`.home-strip`, ends
faded by `.home-fade-x`, no scrollbar) and the results are one flat grid, sorted by the catalogue.

A format filter sits beside the count: `All · Portrait · Landscape · Tiled`. *Tiled* is a job rather
than a shape — a tarpapel is one poster printed across a sheet grid — so it is classified by
category, and everything else by which way up its page is.

**The card.** Preview, one title, one muted subtitle. Gone: the two-line description (nine words
that do not help anyone choose between two posters) and the "Create Publication →" footer (a second,
quieter copy of the whole card). What is left:

- `bg-surface-sunken` ground with generous padding, a hairline border, and the page drawn on it;
- a pill badge top-left with the sheet — `A4`, `Tabloid`, `3×2 Tarpapel`, or the measurements when
  the page has no name;
- hover: `-translate-y-0.5` + `shadow-elevated` on the preview, and a scrim with a `Use Template`
  pill;
- a preview (eye) button top-right on hover, for the page-by-page dialog.

Grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5`.

**Preview cost.** A preview is not an image — it is a live page: every text box, shape and WordArt
sign, rendered by the same `ElementRenderer` the canvas uses. Seventy-three of those on mount is
several thousand elements before the hero paints, so each card builds its page only when it comes
within 320px of the viewport (`useInView`), and shows a paper-shaped placeholder until then. The
gallery therefore degrades to "everything renders" where `IntersectionObserver` is missing.

`TemplatePagePreview` was extracted from `BackstageModal` into `components/templates/` so the card,
the dialog and the File menu's print sheets all draw a page the same way.

---

## 7. Blank formats

`src/utils/blankDesign.ts`. A blank document is built, never cloned from a template — a clone drags
in whichever page size, scheme and background that template happened to have, and the first thing a
blank page does is quietly stop being blank.

| format | page | notes |
|---|---|---|
| Blank A4 | 794 × 1123 px | the school default; margins scale with the sheet |
| Tarpapel 3×2 | assembled 3 × 2 A4-landscape poster | canvas takes the *poster's* proportions, and the print settings are set to the same grid so what is drawn is what tiles |
| Landscape Banner | 1920 × 640 px | the strip above a web fold |
| Custom Size | 200–4000 px per side, clamped | named `Custom W × H` |

The tarpapel margin is a whole glue-strip wide (`7%` of the short side) rather than the usual 5.5%:
a tarpapel is taped together from overlapping sheets, and anything within a few centimetres of a
seam gets cut and doubled.

---

## 8. What did not change

- the catalogue and the two design passes (`templateEnhance`, `templatePolish`);
- `loadTemplate`'s font preload — it now also sets `view = 'editor'`, which is the only change;
- Save / Print / Export themselves, and the File menu's sections for them.

## 9. Glass

Frosted chrome over colour. Three things had to exist before any `backdrop-filter` was worth
writing:

1. **Something to blur.** `.home-blooms` lays four very soft blooms (violet top-left, apricot
   top-right, teal bottom-left, a trace of rose) on the *root*, under the rail and the scroll area.
   A translucent bar over a flat grey is a grey bar.
2. **Something moving behind it.** The top bar floats over the scroll area (`absolute inset-x-0
   top-0 z-20`) and the gallery carries `pt-14` to match, so thumbnails slide *under* the bar. That
   passing row is the effect.
3. **A static backdrop for the blur.** The blooms live outside the scroll box, so the colour behind
   the chrome does not shift as you scroll — the blur samples a settled page, not a moving one.

### What is glass, and what is not

| surface | glass | why |
|---|---|---|
| top bar | yes, `--sp-glass` (68%) | carries one title and a pill |
| nav rail | yes, `--sp-glass-strong` (82%) | a column of 12 px labels; it buys more alpha |
| search field | yes, strong | sits over the hero's bloom, and reads as glass only at high alpha |
| six shortcut cards | yes, 12 px blur + their tone as a 7–17% *wash* | the card's pastel is a wash over the frost, not an opaque ground |
| template cards | **no** | 93 blurred layers while scrolling is the one thing that stutters a school laptop, and blur pulls colour out from under the artwork — they should read as paper |
| template sheet badge | yes, strong | it sits over artwork, so frost is what makes it legible |
| Create a Design, Resume pill | **no** | the primary actions keep their weight; a translucent primary button is a hint, not a button |
| editor, modals, backstage | **no** | never — Home-scoped classes only |

### Tokens

`--sp-glass`, `--sp-glass-strong`, `--sp-glass-line`, `--sp-glass-spec`, `--sp-glass-blur`, and one
class `.home-glass` that applies colour-mix + blur + saturate(1.4) + a 1 px specular top edge. The
hairline is the ink at 9%, so it darkens over white and brightens over the blooms without being
restated per surface. Dark mode flips the specular to white at 10% and drops the alpha to 58 / 74%.

**The alphas are a contrast budget, not a taste.** Measured over the brightest bloom, at the worst
case for each label: light chrome keeps `ink-muted` at 5.5:1 (bar) and 5.6:1 (rail); the six card
titles land 5.5–7.7:1 and their subtitles 4.7–5.5:1; on dark, 5.7–5.9:1 for chrome and 7.0–8.2:1 /
5.5–6.7:1 for cards. The search field's placeholder moved from `--sp-ink-placeholder` to
`--sp-ink-muted` for exactly this reason: at 82% glass the lighter token lands at 4.47:1.

### Escape hatches

`@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))` and
`@media (prefers-reduced-transparency: reduce)` both return the pre-glass opaque surfaces. Frost is
decoration; readable chrome is not. `check:home` asserts both blocks still exist, and that the two
light alphas have not drifted out of their budget.

### Pitfalls hit while building it

- an absolutely-positioned bloom layer paints *above* static siblings, so the rail needs
  `relative z-10` or the blooms wash its labels;
- `overflow-x: auto` on the shortcut strip clips on both axes, so the strip carries vertical padding
  of its own (offset with a negative margin) — otherwise every lifted card loses its top edge;
- `backdrop-filter` cannot be animated cheaply: the hover motion is `transform` + `box-shadow` only.

---

## 10. Checks

`npm run check:home` (493 assertions over the pure parts, through Vite's module graph):

- every template belongs to exactly one group, and the group counts add up to the catalogue;
- every card can name its sheet and its subtitle;
- `Portrait + Landscape + Tiled` partitions the library (40 / 49 / 4 of 93) without losing anything;
- search finds `tarpapel`, `reading corner`, `a4`, multi-word queries in any order, and returns
  nothing for nonsense;
- blank documents are blank, one page, the size they claim, with margins that scale;
- a 3 × 2 tarpapel canvas is the *assembled poster's* ratio (~2.2:1) and its margin clears a glue
  strip;
- custom sizes clamp to 200–4000 px and round;
- each of the six shortcut cards opens something that exists, ships artwork under 40 kB, wears a
  tone the stylesheet defines, and keeps its subtitle to one line on a 200 px card;
- the glass keeps its two opaque escape hatches, its `-webkit-` prefix and its contrast budget.

Navigation and rendering were walked end to end in a jsdom harness during development: landing on
Home, live filtering, the Templates destination, template → editor, chip → editor, Resume Editing,
the Create popover's four formats, My Projects and Story Kits — plus the six shortcut cards, four of
which must land in the editor on the document they name (a tarpapel, a square post, a collage, a
blank A4). That harness needs jsdom, which this
repo does not depend on, so it is not committed; `check:home` covers everything below it.

## 11. Known limits

- Returning from Home re-fits the artboard. The zoom and pan a user set by hand live in the context
  and survive, but `CanvasArea`'s fit-on-mount wins on the way back in single view.
- `Recent Designs` needs IndexedDB. Where it is unavailable (or blocked), the strip stays hidden and
  My Projects shows only what is open — no error, because there is nothing the user can do about it.
- Home is in the initial bundle on purpose: it is the landing screen, so lazy-loading it would put a
  spinner where the app should already be.

---

## The template order, audited

**Status:** shipped. `npm run check:home` holds it.

**Current catalogue:** 109 templates across 143 pages. Ten refreshed school tarpapels plus the retained Dive Into Reading banner are registered; the three former Champs Reading tarpapels remain excluded. Four A4 school cover and narrative-report templates and two four-page Narrative Reports are also registered, and the Tarpapel Posters filter is active.

At the time of this audit, Home printed thirteen cards and then "Browse all 99". The gallery order is Home's front page, so whatever leads the catalogue is the first thing a teacher is shown. Before this audit the order happened
to be written as a corporate trifold brochure, a tech summit flyer, an executive business card, a bistro menu, a
gala invitation and a Neon Cyber Product Launch. Six of the first twelve cards had nothing to do with a school.

### The audit (historical snapshot)

The table below records the former 99-template, 24-category catalogue, classified by *how often a school needs it and how hard the deadline
is*, not by how good the artwork is — the artwork was never the problem.

| Always needed, every term | Why | Templates |
|---|---|---|
| **Certificates** | one per quarter, per section; plus the DepEd award set | 23 |
| **Programs** | recognition, graduation, seminars | 3 |
| **Tarpapel** | the gate, the stage, the corridor | 4 |
| **Reading corner** | signage, passports, circulation, word walls | 7 |
| **Posters & flyers** | campus announcements | 12 |
| **Reports & covers** | the narrative report at the end of every term | 2 |
| **Newsletters** | to parents | 4 |

| Needed, but occasionally | Why | Templates |
|---|---|---|
| Collages | photo recaps, project reports | 6 |
| Cards & invitations | thank-yous, announcements | 5 |
| Calendars | desk planners, photo calendars | 2 |
| Social media | the school's page | 11 |

| Rarely a school, still reachable | Templates |
|---|---|
| Presentations, brochures, menus, resumes, business cards, web & branding | 19 |

At the time of that audit, nothing was deleted. A later cleanup temporarily retired the thirteen tarpapel templates; this follow-up restored ten refreshed school designs and retained Dive Into Reading, while the three Champs Reading tarpapels remain retired.

### What changed

1. **The catalogue's assembly order** (`TEMPLATE_DEFINITIONS`). The themed spreads now lead — certificates, programs, reading corner, posters, GAD — and the thirty-two designs written inline in `templates.ts` follow
   them. The theme-linked starters stay last as one block.
2. **The filter bar** (`TEMPLATE_GROUPS`). Eighteen groups are ordered school work first; Tarpapel Posters is visible again with the refreshed designs.
3. **Home's thirteen cards** (`featuredTemplates`). The catalogue's head is twenty-three certificates; printed
   straight through, the first screen is a wall of them. The taste is now spread two-per-category, so every kind of
   school work is on the first screen and the rest is one press away.

### Why the order is data and not a sort

The first attempt sorted at runtime — a group ranking, a per-category lead list, a featured-weight table. It worked
and it cost **~700 B of gzipped JS**, against a ceiling with 103 B spare. Reordering the data instead costs **nothing**:
the same strings in a different order compress to almost the same bytes, while *code that reorders them* has to be
shipped and executed.

It also caught an old bug worth keeping: `filterTemplates` matched chips on `g.label`, and once most labels became
derived the match silently failed and "Presentations" returned all fifty landscape templates instead of four.

### What is not measured

There is no browser here. The order, the counts, the chips and the spread are asserted in `check:home`; whether a
teacher finds the refreshed poster designs useful and readable is a visual judgement to make with eyes on the
render.
