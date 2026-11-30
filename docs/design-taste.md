# Design taste: what the page needs, scoring, learning, and a second opinion

The Design Ideas panel used to *produce* suggestions and leave the judging to you. Taste is not
magic — most of what makes a layout look designed can be measured, the rest can be learned from
the person using the app, and the last part can be borrowed from a vision model without training
anything or copying anyone's templates.

Four layers, in the order they run. The first decides whether anything should be offered at all.

## 0. `designIntent` — what this page is, and what it needs

Before a single suggestion is worth showing, two questions are answered from the page's own
evidence (`diagnosePage(page)` → `{ purpose, verdict, score, headline, reason }`):

**Purpose.** `classifyPagePurpose` reads the page title and the text in the boxes — never element
ids or names, which are implementation labels — and scores each purpose: title hits weigh 3, body
words 1 (capped at 3), and a certificate is reinforced by its furniture (two or more rules, a seal)
and its phrasing ("is proudly presented to", "in recognition of"). The winner has to clear a floor
of 3, lead the runner-up by 2, *and be corroborated* — two different words, its furniture, or its
phrasing. So "Office Memorandum" is a formal document, "Certificate of Recognition" is a
certificate, "Community Festival Event Poster" is an event poster, and "Award-winning coffee" is
a poster like any other.

Purpose is an **eligibility rule, not a styling preference** (`ELIGIBLE_LAYOUTS`): a memo or a
certificate keeps its information architecture and is offered only its own page, tightened (plus
three formal treatments for a certificate); an event poster is not offered a product bento or an
editorial reframe; a general page may be offered anything that passes the gates below.

**Verdict.** The page is scored under its purpose's profile (below) and told one of three things:

| verdict | when | what the shelf shows |
|---|---|---|
| `redesign` | empty page; any *bad* issue (text overlapping, something off the trim, contrast under 3:1); or under 72 | everything safe and eligible that beats the page |
| `refine` | sound bones, but under 85 or any *warn* issue | only what beats the page by **4 or more**; the tidy-up by any margin |
| `leave-alone` | 85+, nothing flagged | at most **three alternatives**, labelled as such — none is an improvement by definition |

The panel leads with the verdict banner (headline + reason), so "Your page is already working"
is an answer the panel can give. "Show alternatives anyway" drops the uplift bar for a user who
wants a different direction; it never drops the safety gate.

**A design may be suitable without being better. A good assistant must know the difference.**

*Eligible is not better.* A layout can be the right *kind* of layout for a café menu — in its
eligibility set — and still score below the menu the user already has. That is the standing rule
of this feature, and the checks below are how it is kept: please carry it into every future change
to eligibility, ranking or copy. Eligibility decides what
may be offered; uplift decides whether it is worth offering. The six documents below hold the
panel to that: on the café menu and the on-grid flyer, suitable layouts exist and every one of
them is shown, if at all, with a negative chip — never as an improvement. An empty shelf says
which of the two reasons applied: "nothing else suits this document" only when the purpose
allows nothing but a tidy-up (`onlyTidyIsEligible`), otherwise "nothing here beats your page by
enough".

## 1. `layoutScore` — a designer's eye, written down

`scoreElements(elements, page, profile)` scores a page 0–100 and returns the reasons. The
`profile` ('poster' by default, 'certificate' or 'document') is what the purpose is judged by:
a certificate's two large lines (title and recipient) must clear the body, not each other.

| metric | weight | what it measures |
|---|---|---|
| alignment | 0.16 | fraction of boxes on a line other boxes also sit on (±1px); a box on a near-miss pair of lines gets no credit |
| rhythm | 0.12 | how close the gaps are to a 4/8px step |
| hierarchy | 0.16 | heading:next text size ratio — 1.5–3.2x is right (see profile above) |
| whitespace | 0.12 | ink coverage; 12–72% of the page is comfortable — over reads crowded, under reads unfinished (the issue says which) |
| contrast | 0.16 | every text element against the thing actually behind it |
| collisions | 0.16 | text-on-text overlaps, objects past the trim, objects past the margins — counts returned alongside the score |
| balance | 0.06 | visual-weight centroid vs page centre (a third of the page is free) |
| measure | 0.06 | characters per line — 45–75 reads well |

Three details matter more than the weights:

- **Almost aligned is not aligned.** A line is a position ≥2 boxes put an edge on, measured from
  the line's first member — not chained, so 69 / 71 / 72 / 73 / 74 is four positions, not a
  column. Two shared lines within 6px of each other are a near-miss: the eye finds them and
  cannot unsee them, so their boxes score nothing and the issue says "Edges nearly line up — N
  objects sit a few pixels off a shared edge". `sharedEdgeLines` is the one definition both the
  score and the tidy-up use.
- **Backgrounds are not content.** A shape covering ~the whole page is furniture: it is excluded
  from ink, from margins and from the weight centroid. Without this, every blueprint with a
  coloured background scored as "too crowded".
- **Contrast looks behind the text, not just at the page.** The backdrop is the highest object
  under the text's centre; a white headline on a navy shape is 16:1, not 1:1. An image backdrop
  stands the check down rather than guessing a colour.

Output is `{ total, grade, metrics, issues, highlights, collisionCounts }`. Issues are ordered
worst-first, in sentences a person can act on ("“Empowering future-ready…” sits at 4.4:1 — below
the 4.5:1 a body text needs"), and highlights are sorted by how well each thing is done, so two
good layouts do not read identically.

## 2. `designFeedback` + `designCandidates` — ranked, and learning

`rankDesignCandidates(page, advice, { limit, feedback, showAll })` takes the blueprints the
generators already emit, adds the two recompositions and a "Your page, tightened" candidate, and
holds every one of them to four gates before the user sees it:

| gate | rule |
|---|---|
| **eligible** | suits the page's purpose (`ELIGIBLE_LAYOUTS`) — recompositions included, or an editorial reframe could sneak back in for a memo |
| **safe** | `contentLoss` finds no missing element and no changed word; `introducesHarm` finds no added overlap or off-trim object. Not a ranking preference: a suggestion that deletes a signature is withdrawn, however well it scores |
| **worth it** | by the verdict's bar (above). A candidate's `uplift` is its score minus the page's own, and the card shows it ("+13 vs yours", or "Alternative · −4") |
| **ranked** | `score + affinity` (±9), with the exploration bump once there is something learned |

"Your page, tightened" (`documentVariant`) is the refinement the verdict asks for, in three
passes that re-measure each other: collapse near-miss lines onto one line, pull anything within
24px onto a margin, then put anything within 6px onto a line its neighbours share. A page of five
boxes at 69–74 is not a page that needs a new layout; it needs those boxes on one line, and this
is the suggestion that does exactly that (and the scorer can now see the difference: +13).

The recompositions ("Editorial Reframe", "Centered Showcase") used to run the user's page through
`composeDesignForTarget` — a *lossy* artboard-fit compositor that keeps a kicker, a hero, two
subtitles and a CTA — and promise "your content, re-composed". On a certificate that deleted the
citation and both signatures. `anchorDropped` now stacks anything the compositor did not place
under what it did, so the preview is honest and the safety gate can judge it.

### The recipe shelf

`generateDesignRecommendations(page, advice)` builds seven full layouts from the page's own
elements, plus two conditional ones:

| recipe | the idea | built from |
|---|---|---|
| Wave Banner Hero | a gradient wave across the top, headline riding inside it | `waveEdge` shape + WordArt |
| Bento Card Studio | a 3×2 grid of elevated cards: type, photo, details strip | rounded cards |
| Editorial Split L/R | picture one side, a 4-step type hierarchy the other | column blocks |
| Prestige Framed | ivory, double border, gold rule — the certificate grammar | frames + line |
| Playful Classroom | cream, chunky rounded type, photos pinned at ±3° | polaroid frames |
| Midnight Executive | slate, accent rail, optional neon WordArt | gradient wash |
| Full-Bleed Hero *(needs a picture)* | edge-to-edge photo under a contrast card | scrim card |
| Custom *(needs advice)* | the advice's layout wearing the advice's palette | any of the above |

Two rules hold every recipe together:

- **Nothing is dropped.** QR codes take a footer corner, tables get a padded column, stickers sit in
  a headline or footer corner, rules stay where they read. Builders reserve those slots as they
  lay out; a final pass anchors anything a builder did not place.
- **The text never crosses the furniture.** Display sizes are capped by a conservative wrap
  estimate (`fitDisplay`), because a headline that reflows after the webfont loads is the usual way
  a layout breaks, and the browser's own measurement cannot see that coming.

Learning is per **family**, not per class: dismissing *Editorial Split Left* makes that layout
less likely, not every blueprint. Each family keeps an accept/dismiss count in
`studiopress_design_feedback_v1`, smoothed as `(accepted + 1) / (total + 2)`, which maps to
**±9 points** on the 100-point score — taste is a tiebreaker, never an override. Once any family
has three signals, the best *unjudged* family within 12 points of the leader gets a small
exploration bump, so the ranking keeps learning instead of collapsing onto its first favourite.

The panel shows the score and grade on each card, one line of "why" (the strongest highlight for a
good layout, the worst issue for a poor one), a dismiss button, a live score for the current page
with its top three issues, and "Reset learned preferences" when there is anything to forget.

## 3. `designCritic` — a second opinion, keyless-first

The local scorer measures what can be measured. Whether the thing *looks* good is a judgement, and
`critiqueDesign(page)` borrows one: the page is rendered with the same renderer the exporter uses
(1.5x, JPEG 0.85), sent to a vision model with a rubric, and returned as
`{ score, verdict, fixes[3] }`.

- No key, no connection, no render → `null`, and the panel simply keeps the local score. The
  feature is an upgrade, never a dependency; nothing leaves the machine without a key.
- Rendering races an 8s timeout, so a photo that never loads cannot leave the panel spinning.
- The request half is a separate function (`requestDesignCritique`) so it is testable without a
  browser and a different provider is a new function, not a fork.

## What is not here

A *trained* ranker — features from layer 1, labels from layer 2's accept/dismiss signals — is the
natural next step, and layer 2 is now collecting exactly those labels. It is not in this change on
purpose: it needs a corpus of signals that does not exist yet, and Canva's templates are neither
licensed for training nor necessary. Once a few hundred signals exist, a small gradient-boosted
ranker over the layer-1 metrics is a contained piece of work.

## Verification

```
npm run check:design-ideas   55 checks
npm run check:layout-score    23 checks

purpose       "Sample Page" with event-* element ids → general; "Community Festival Event Poster" → event-poster;
              "Office Memorandum" → formal-document; "Certificate of Excellence" → certificate;
              "Award-winning coffee" → general (one word is a mention, not an identity)
verdict       empty → redesign; overlapping text → redesign ("Text is overlapping");
              five boxes at 69–74 → refine ("Edges nearly line up"); the same boxes on one line → leave-alone
alignment     69/71/72/73/74 scores 0.0 (five near-missed); two columns at 48 and 420 score 1.0
tidy-up       five boxes at 69–74 → all five at the margin; +13 over the page
gates         refine: every recipe ≥ +4, tidy > 0; redesign: everything > 0; leave-alone: ≤ 3 alternatives,
              none of them the tidy-up; showAll reveals the rest unlabelled
safety        no candidate on 10 archetypes loses an element, changes a word, or adds an overlap;
              recompositions keep all 7 elements of a six-paragraph page and all 9 of a certificate
profile       certificate hierarchy 1.00 as a certificate, 0.72 judged as a poster; memo has no "breathe more"
```

The older figures below are from the first cut of the scorer and are kept for the learning and
critic layers, which have not changed.

```
tidy layout   91 A   Edges line up across the layout
messy layout  37 D   Text is overlapping, Low contrast, Edges do not line up, Too crowded

"Yours"      present on a messy page: 46 vs the page's own 37 (improves it)
ranking      sorted by rank, 8 candidates, learnKey per family
recipes      7 layouts, +1 when the page has a picture, +1 when advice arrives
preserved    11/11 elements kept across a poster with QR, table, 2 seals and a rule
             no text over a table, seal or button; no QR under a shape
learning     dismiss swiss-minimal x5 → position 0 → 3; keep gradient-pop → stays ahead
critic       parses / clamps 0-100 / caps fixes at 3 / null on bad json, empty, 429, throw
             no key → fetch never called
panel        page 74/100 B with its real issues; cards 94 A, 93 A, 92 A, 91 A, sorted
             dismiss records blueprint:split-left; second opinion disabled without a key
             0 runtime errors
```

## Popovers must not live inside an overflow container

An absolutely positioned menu is clipped by *any* ancestor that establishes a scroll container, and
`overflow-x: auto` is the trap: setting only one axis makes the other compute to `auto` as well, so a
pill written to "scroll the toolbar on narrow screens" silently cut off a menu that opened above it.
The layout button looked dead — it toggled, the menu mounted, and nothing appeared.

Rules that follow:

* **A trigger and its popover must share a non-clipping ancestor.** If the container needs
  `overflow-*` for its contents, the popover does not belong inside it (move it out, or open it from
  a sibling that is positioned absolutely).
* **Don't keep `overflow-x-auto` "just in case".** It was there for a four-button toolbar; when the
  toolbar shrank to two controls the overflow was dead weight that only broke things.
* **Popovers open *away* from their bar** — the status-bar chips and this canvas pill all open
  upward (`bottom-full`) — so the vertical space above the trigger has to stay unclipped too.

## A menu dismisses on the next click; a panel you work in must not

`ToolbarPopover` and `PinnedPanel` are the same card — same radius, same shadow, same 40 px rows,
same shared tokens in `src/components/common/popoverTokens.ts`. They differ in one decision, and it is
the decision that matters:

| | `ToolbarPopover` | `PinnedPanel` |
| --- | --- | --- |
| outside click | closes | **ignored** |
| selection / page / view change | closes | **ignored** |
| `Escape` | closes | closes |
| `✕` | none (one choice closes it) | yes |
| collapse | none | to a one-line strip |

The rule: **choose the behaviour from the number of actions it takes to finish the job.** One choice →
a menu, and any click elsewhere is the user moving on. Several actions in a row — reorder, hide, lock,
rename — → a panel, and every stray dismissal is a cost the user pays again. A panel that closes when
you touch the canvas is a panel nobody leaves open.

Two consequences:

* **Pinned panels are portalled and `position: fixed`**, so no `overflow` ancestor can clip them
  (above), and their rect can be **clamped to the workspace** they are allowed to cover. The Layers
  panel is clamped to `[data-canvas-workspace]`: opening the Inspector, dragging a drawer or resizing
  the window re-lays it out instead of covering them. Never clamp with the *window* rect — the window
  includes the chrome the panel must not sit on.
* **Pinned panels close on a full-screen modal**, because a non-modal surface cannot honestly sit
  above a modal one.

## Empty canvas is the "give me the page" gesture

Clicking a panel's own close button is a decision about that panel. Clicking empty canvas is a
decision about *everything*: the pasteboard and the blank part of the paper are the only surfaces on
screen that belong to nobody, which makes them the natural place for "I am done with the chrome" —
so one click there clears the selection **and** folds the drawer, the Inspector and the pinned Layers
panel together (`closeWorkspacePanels()`).

Two rules keep it from being hostile:

* **A drag is not a click.** Marquee-selecting across the page must not fold the panels you are
  selecting with; the gesture is measured, not inferred from `mousedown` (4 px threshold, the same
  number the pasteboard pan uses).
* **Artwork and chrome are not canvas.** Clicking an element, a row, a chip or a panel never dismisses
  anything — that is what makes the pinned Layers panel safe to work in. The exception is the *empty*
  surface only.

This is also the one thing that overrides a pinned panel's "never dismisses itself" promise: the
promise exists so stray clicks are harmless, not so that the canvas stops being an escape hatch.
