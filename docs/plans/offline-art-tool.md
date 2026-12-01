# Promote Offline Art into a tool of its own

A plan for taking the background generator out of the AI Image Generator and making it a card in **Tools**, so a
teacher who wants a page backdrop does not have to walk through a prompt-and-look studio to reach one.

Written against `ea0b796`. No code changed yet.

---

## 0. First: the premise as stated does not hold, and it changes the plan

The ask was "promote it to a tool that way" — meaning, I take it, the same treatment the studio just got: a Tools card,
the shared chrome, a first-run guide. Before planning that, the honest reading of the code:

**Offline Art is not a separate thing that can be promoted. It is the engine *inside* the studio.** It is
`generateProceduralArtwork()` (`aiImageGenerator.ts:519`), called by the same `generate()` that calls Puter and Gemini,
and it shares the studio's bar, gallery, tray, Options sheet and insert paths with them. There is no surface to lift
out; there is one dialog with a three-way engine switch.

So this is not a promotion. It is **a second door into one part of an existing tool** — and the design question is
whether a second door is worth its cost, not whether it is possible.

**Two things already exist that the plan has to reckon with:**

1. **`Set BG` is already a button.** `ResultTray.tsx:137`, wired to `handleSetAsBackground` (`AIImageModal.tsx:546`):
   it inserts the current result at `x:0 y:0`, full page, `zIndex: 0`, `objectFit: 'cover'`, named
   *"Page Background: …"*. The single-picture-to-backdrop path is done and it works for all three engines.
2. **Nothing verifies it.** `check:ai-studio` and the probe both have **zero** mentions of `Set BG`,
   `handleSetAsBackground`, or the `zIndex: 0` / full-page geometry. Grepping both files returns nothing. The one
   feature this whole plan is about is unguarded.

That second fact is the plan's first work item, because everything below makes the path load-bearing.

---

## 1. What a background tool actually needs that a picture generator does not

The difference is not "fewer buttons". It is a different question being asked:

| | AI Image Generator | a background tool |
|---|---|---|
| the question | *what should this picture be?* | *what should the page look like behind my text?* |
| the output | one picture, placed as a sticker or a picture | the **page itself**, at page size |
| the size | four fixed ratios (768², 800×600, 600×800, 960×540) | whatever the page is |
| the repeat | no | one image per page, or the same image on all pages |
| the safety | a sticker on top of the page | **behind every element**, never catching a click |
| text | optional, added later | the point of it — the background must not fight the ink |

Read down that right column and the case for a separate tool is real: the studio's output is a 768 px square stamped
`objectFit: 'cover'` onto a 794 × 1123 page. It works, and it is the wrong shape for the job by 46 %.

---

## 2. The five faults a dedicated tool would expose

Each measured against the code, not assumed.

### 2a. The backdrop is not locked, and that is a usability fault

`handleSetAsBackground` inserts an ordinary `ImageElement` with `zIndex: 0`. `addImage` does not set `locked`, and the
element types support it (`BaseElement.locked`, `publisher.ts:129`). So the backdrop is selectable, draggable and
resizable like any sticker — and a stray drag during layout moves the page's ground out from under the design.

A backdrop should arrive **locked**. The element stays selectable through the layers panel, so it remains editable —
`locked` means "not picked up by a click on the canvas", not "uneditable".

**Open question for you:** locked-by-default, or a `Lock` toggle on the Set BG button? I would ship locked, because
the failure mode (accidental drag) is more common than the need to nudge it.

### 2b. It is one page at a time, and the copy never says so

`handleSetAsBackground` writes to `activePage` only. A five-page handout therefore needs five passes through the modal.
There is no "apply to all pages" anywhere in the context — `setPageBackgroundColor`, `setPageBackgroundGradient`,
`applyPageBackdrop` are all active-page-only, by design.

**This is the largest real gap**, and it is why a background tool deserves to exist at all: a teacher making a
certificate set wants one ground on every sheet. But see §5 — the cheapest version of "all pages" is not the modal.

### 2c. Page size is not a thing the studio knows

The studio's four ratios are fixed, and the page is not one of them. A backdrop built for 768² then covered into
794 × 1123 loses 46 % of its height. The tool would need to render **at the page's own pixels** (794 × 1123 for A4,
816 × 1056 for Letter, 1123 × 794 landscape) and re-render when the page size changes.

`generateProceduralArtwork` already accepts an arbitrary `ratio: AspectRatioSpec` — it does not care where the width
and height came from. So a page-sized ratio is a four-line addition, not a rewrite. That is the one place the existing
engine is already shaped for this job.

### 2d. Dark mode: a generated background is a picture, not a surface

`index.css` remaps the app's chrome under `html.dark` with a `:not([data-paper-canvas="true"] *)` guard, so the paper
is never touched. A generated backdrop is paper *content* — a bright cream wash on a night-mode editor is correct and
must not be darkened. Worth stating so nobody later "fixes" it.

### 2e. The name is already taken in three places

"Offline Art" appears as an engine label in Options, as a source stamp on every result (`ResultTray.tsx:39`,
`MyImages.tsx:26`), and as an Options section heading. A Tools card with the same words would be the fourth meaning:
*the engine* and *the tool* would read as the same thing, and they would not be — the card would open a tool, the
label would describe who drew a picture.

---

## 3. Three candidate scopes

Honest comparison, cheapest first.

### A — The backdrop path, done properly (no new card)

| work | file |
|---|---|
| lock the backdrop element on insert | `AIImageModal.tsx:549` |
| page-sized render option: a fifth entry in the ratio list, `Page (794 × 1123)`, computed from `activePage` | `aiImageGenerator.ts:158`, `AIImageModal.tsx` |
| an "All pages" toggle beside `Set BG` | `AIImageModal.tsx`, `PublisherContext` (new `setBackgroundOnAllPages`) |
| gates for all three | `check:ai-studio`, probe |

**Cost:** one file plus two small additions. **Reach:** every teacher already in the studio. **Risk:** low — nothing
new to find, nothing renamed.

### B — A Tools card that opens the studio with Offline Art pre-selected

`SidebarTools` gains a card; `setIsAIImageModalOpen(true)` gains a companion `openAIImageModal({ engine: 'procedural' })`
or an `aiInitialEngine` in the store. The card opens the same dialog with the engine already set and the bar reading
*Offline Art*.

**Cost:** one card, one store field, one guide, one tone, one render. **Reach:** discoverability, which is what the
previous two rounds were about. **Risk:** the card promises a background tool and delivers a prompt box with four
ratio buttons — the gap in §2c is then the thing the reader notices first.

### C — A genuinely separate modal

New `BackgroundModal.tsx`, its own bar (motif, palette, grain, page scope), a live page-shaped preview, `Set BG` and
`Set all`. No prompt at all — a matcher over the prompt library instead of free text, because the engine's palette is
keyword-driven and asking for a sentence implies it understands one.

**Cost:** a new modal (~250 lines), its own guide, its own checks, a second entry point into the same engine, and two
places to keep in sync when the engine changes. **Reach:** the job, done properly. **Risk:** the app now has two AI
surfaces, and the next round asks which one the `?` belongs to.

---

## 4. Recommendation

**A now, then B if you want the card.** Concretely:

1. Lock the backdrop, add the page-sized ratio, add the all-pages scope. This is the work that makes the feature good,
   and it is three edits in places that already exist.
2. Then add the Tools card, and have it open the studio **with the engine preset and with the page-sized ratio
   already chosen** — so the card's first screen is already a background tool, rather than a prompt box that needs
   reconfiguring. Same dialog, different starting state.
3. **Do not build C unless A and B prove insufficient.** The engine is shared; a second modal would be a second
   client of it, and the drift risk is exactly the kind of thing `check:ai-studio` exists to catch.

The one thing I would *not* do is the literal reading of the ask — a card that opens the studio unchanged. It would
add a sixth card that duplicates the first card's destination one pixel apart in function, and the reader would have
two doors marked *AI* with nothing to choose between them.

---

## 5. Open questions

1. **Locked by default, or a toggle?** (§2a) I would lock; it is one line and it prevents the common fault.
2. **All pages, or active page?** The next-action answer differs by job: certificates and handouts want all, a poster
   wants one. A two-state toggle beside `Set BG` is honest; defaulting to all is not.
3. **Does "Offline Art" survive as the card's name?** (§2e) Alternatives: *Page Backgrounds*, *Backdrop Studio*,
   *Paper Grounds*. I would name it for the deliverable — a card is a door to a job, and the engine's name is already
   used for something else. The engine keeps its name in Options.
4. **Does the tool need a prompt at all?** If the card is named for backgrounds, a free-text box is a promise the
   renderer cannot keep (it reads keywords, not sentences). A motif-and-palette picker with a short keyword hint would
   be more truthful. This is the one decision that would push toward C.

---

## 6. What has to move in the gates, whichever scope

| gate | change |
|---|---|
| `check:ai-studio` (101) | **new:** `handleSetAsBackground` inserts at `x:0 y:0`, page size, `zIndex: 0`, `objectFit: 'cover'`; and that it sets `locked`. This is currently unguarded — the highest-value check in the plan. |
| `check:ai-studio` | a page-sized ratio exists and is derived from `activePage`, not hard-coded to A4 |
| `check:ai-studio` | the all-pages path writes to every page, not just the active one (scope A) |
| `check:modals` (98) | guide count 4 → 5 and the id list, if scope B ships |
| `check:dark` (21) | nothing — a backdrop is content, and §2d says why it must stay undarkened |
| probe (62) | Set BG produces an element with the expected geometry; the card opens the dialog with the engine preset (scope B) |
| `check:perf` (123) | one more tool render at ~3.6 kB, if scope B ships |

---

## 7. Order of work

1. Gates first, failing: the three backdrop assertions from §6 against today's code. They fail on `locked` and on the
   hard-coded ratio, which is the point.
2. Lock the element; page-sized ratio; all-pages scope. Gates green.
3. Only then the card (scope B), with its tone, render, guide and the "opens with the engine preset" assertion.
4. `docs/ai-studio.md` gains the scope paragraph; a new `docs/backgrounds.md` only if scope C is ever built.
