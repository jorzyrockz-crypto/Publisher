# Design taste: scoring, learning, and a second opinion

The Design Ideas panel used to *produce* suggestions and leave the judging to you. Taste is not
magic — most of what makes a layout look designed can be measured, the rest can be learned from
the person using the app, and the last part can be borrowed from a vision model without training
anything or copying anyone's templates.

Three layers, in the order they run.

## 1. `layoutScore` — a designer's eye, written down

`scoreElements(elements, page)` scores a page 0–100 and returns the reasons.

| metric | weight | what it measures |
|---|---|---|
| alignment | 0.16 | fraction of boxes that share an edge (±2px) with another box |
| rhythm | 0.12 | how close the gaps are to a 4/8px step |
| hierarchy | 0.16 | heading:next text size ratio — 1.5–3.2x is right |
| whitespace | 0.12 | ink coverage; 35–72% of the page is the comfortable band |
| contrast | 0.16 | every text element against the thing actually behind it |
| collisions | 0.16 | text-on-text overlaps, objects past the trim, objects past the margins |
| balance | 0.06 | visual-weight centroid vs page centre (a third of the page is free) |
| measure | 0.06 | characters per line — 45–75 reads well |

Two details matter more than the weights:

- **Backgrounds are not content.** A shape covering ~the whole page is furniture: it is excluded
  from ink, from margins and from the weight centroid. Without this, every blueprint with a
  coloured background scored as "too crowded".
- **Contrast looks behind the text, not just at the page.** The backdrop is the highest object
  under the text's centre; a white headline on a navy shape is 16:1, not 1:1. An image backdrop
  stands the check down rather than guessing a colour.

Output is `{ total, grade, metrics, issues, highlights }`. Issues are ordered worst-first, in
sentences a person can act on ("“Empowering future-ready…” sits at 4.4:1 — below the 4.5:1 a body
text needs"), and highlights are sorted by how well each thing is done, so two good layouts do not
read identically.

## 2. `designFeedback` + `designCandidates` — ranked, and learning

`rankDesignCandidates(page, advice)` takes the blueprints the generators already emit, adds an
"Your page, tightened" candidate (the user's own layout snapped to margins and edges when it is
within 24px), scores every candidate, and sorts.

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
tidy layout   91 A   Edges line up across the layout
messy layout  37 D   Text is overlapping, Low contrast, Edges do not line up, Too crowded
separation    +54 points between a tidy and a messy page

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
