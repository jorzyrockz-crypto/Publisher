# Design Ideas — User Acceptance Testing

**Milestone:** Publisher Studio – Design Ideas UAT.
**Branch:** `arena/650630b4-publisher` · **PR:** #79 · **Base commit under test:** `d99a02d` (CI `check` green).
**Status of the work under test:**

| | |
|---|---|
| **Testing — ready** | type checks, production build, 45 automated suites (engine 131 · live panel + real provider 77), CI, document preservation, undo/redo, serialization — all pass. |
| **Production readiness — pending** | this UAT, and approval of its results, before merge or release. Nothing is merged until then. |

The feature decides three things before it offers anything — *what this page is* (purpose), *what it
needs* (**Leave it / Refine / Redesign**), and *which suggestions are both suitable and actually
better*. UAT judges those decisions on real documents. It does **not** judge whether the suggested
layouts are attractive.

> **A design may be suitable without being better. A good assistant must know the difference.**
> A layout can be the right *kind* of layout for a document and still be worse than what the user
> already has. The feature's promise is that it knows this: on a document that already works, it
> says so and shows weaker layouts only as labelled alternatives, or not at all.

## Ground rules

1. **Never test on an original.** Duplicate the document (or work on a copy of the file) and apply
   recommendations to the copy. Applying replaces the page's elements and background; undo restores
   them, but originals stay originals.
2. **Judge the decision, not the look.** For each document, the questions are: did it read the
   document correctly, did it choose the right verdict, and is everything it offers suitable *and*
   an improvement (or honestly labelled as not one)?
3. **Record what the panel says verbatim.** Copy the banner text, the "Read as …" line, the score
   and the chips into the results. "It felt wrong" cannot be reproduced; "Read as a certificate
   on a poster" can.
4. **One variable at a time.** Change nothing else on the page between reading the verdict and
   applying a card; a moved box changes the diagnosis.
5. **A negative chip is not a bug.** `Alternative · −6` and `−3 vs yours` are the feature being
   honest. Report them only if the *label* is wrong (an improvement shown as an alternative, or
   the reverse) or if the page was misread.

## Reaching the panel, and what it shows

Open a document in the editor → right panel → **Design Ideas** tab (beside **Inspector**).
Top to bottom:

- **Verdict banner** — the headline and the verdict word, the reason, the score badge `NN / 100 · A`,
  and the line `Read as a <purpose> — only layouts that suit one are offered.`
  Headlines by verdict: **Leave it** → "Already working — leave it" · **Refine** → "Nearly there —
  tighten, don't rebuild" · **Redesign** → "This page needs a rethink" (or "Text is overlapping",
  "Something falls off the page", "This page is empty" …). Under it: `N thing(s) to fix (…)` —
  the issue names are `Text is overlapping` · `Something falls off the page` · `Uneven spacing` ·
  `Nothing leads` · `Edges nearly line up` — or `nothing to fix`.
- **Category filter** — `All · Layouts · Themes · Photos`.
- **Cards** — each with a title, a one-line subtitle, the one thing it would fix, and a chip:
  `+13 vs yours` (scores 13 above this page) or `Alternative · −4` (a different direction, 4 below).
  `Your page, tightened` is the user's own layout snapped to margins and shared edges.
- **Shelf controls** — `Only alternatives are shown — see every safe suggestion` /
  `Only what beats this page is shown — see every safe suggestion` drops the improvement bar;
  `Showing every safe suggestion — back to only what is worth applying` restores it.
  An empty shelf states its reason (`Nothing here beats your page by enough to be worth applying.`
  or `A formal document keeps its own structure.` …) and offers `Show alternatives anyway`.
- `Reset learned preferences (N signals)` appears once a card has been applied or dismissed.
- `Second opinion` (AI review) needs a Gemini key — **not part of this UAT** unless a key is configured.

Applying: click a card. Undo **Ctrl+Z**, redo **Ctrl+Y** (canvas focused) or the toolbar buttons.
Save produces a `.spress` file; the Home screen lists recent designs.

## The six documents, and what "right" looks like

Use real documents — the ones you actually publish. The expected decision below is what the
feature's rules produce for a typical document of that kind; the document's own content decides.

| # | Document | Should read as | Expected verdict | Must / must not |
|---|---|---|---|---|
| 1 | **School certificate** | `Read as a certificate` | **Leave it** if well set (score A, nothing flagged); **Refine** if spacing is uneven | Only formal treatments and `Your page, tightened` are ever offered — never a poster, grid or classroom layout. Recipient, citation text, both signatures and the seal survive every apply. |
| 2 | **School event poster** | `Read as an event poster` | Boxes nearly aligned → **Refine** ("edges nearly line up"), the tidy-up offered with `+N vs yours`. Text overlapping or off the page → **Redesign**, every card `+N vs yours`. Clean → **Leave it**. | A page with overlapping text must **not** be "Leave it". On a Refine page every chip is `+N vs yours` with N ≥ 4 (the tidy-up: any positive N). |
| 3 | **Formal memorandum** | `Read as a formal document` | **Refine** (uneven spacing) or **Leave it** | At most the tidy-up is offered; an empty shelf says `A formal document keeps its own structure.` Never a poster layout. |
| 4 | **Recognition / announcement poster** | Depends on content — a poster with "Certificate of Recognition" wording may legitimately read as a certificate | Per content | **Trap document.** Check the "Read as" line first. If a poster is read as a certificate (or the reverse), record the title text and the largest heading verbatim — that is a classifier finding. |
| 5 | **Product / promotional layout** | `Read as a product page` | **Refine** or **Leave it**; the empty shelf says `Nothing here beats your page by enough…` | Only product-suitable layouts. `Show alternatives anyway` may reveal layouts with negative chips — correct, not a bug. |
| 6 | **A professionally designed document** | Per its kind | **Leave it** — "Already working — leave it" | **The principle test.** At most 3 cards, all `Alternative · −N`; no `+N vs yours` anywhere; `Your page, tightened` absent; "see every safe suggestion" reveals more, every one negative. Any positive chip here is a finding. |

## Test areas — what to verify, and what passes

Run every area on every document, in this order.

| Area | What to verify | Passes when |
|---|---|---|
| **1. Document recognition** | The `Read as a …` line | It names the kind of document a person would name. A wrong reading is recorded verbatim with the title and main heading text. |
| **2. Design diagnosis** | Verdict word + reason + score | The verdict matches what a designer would say. Hard rules: overlapping or off-page text ⇒ never "Leave it"; a document a professional signed off ⇒ never "Redesign"; an empty page ⇒ "This page is empty". |
| **3. Recommendation quality** | Every card's kind and chip | On **Refine**: every chip `+N vs yours` with N ≥ 4 (`Your page, tightened`: any positive N). On **Leave it**: ≤ 3 cards, all `Alternative · −N`. On **Redesign**: every chip positive. No card of an unsuitable kind (a "Swiss Grid Poster" on a certificate is a finding). Ask of each: *would applying this make the page better, not just different?* |
| **4. Preview accuracy** | Thumbnail vs. applied page | After applying, the page's arrangement is the thumbnail's: same positions, same relative sizes, nothing in the thumbnail missing on the page. A thumbnail that promises what the page does not deliver is a finding. |
| **5. Content preservation** | Element count and text before/after (Layers panel) | Every text, image, line and shape survives; no word changes. On the certificate: recipient, citation, both signatures, seal. **Any loss is a blocker.** |
| **6. Editing workflow** | Apply → Ctrl+Z → Ctrl+Y → Save → reopen | Undo restores the page exactly (banner and score included); redo restores the applied page; the saved `.spress` reopens as the applied page and is not told to redesign. |
| **7. User experience** | Wording and controls | A non-designer understands each reason ("edges nearly line up", "uneven spacing"). `see every safe suggestion` / `back to only what is worth applying` toggle both ways; on another page the bar is back (the choice belongs to the page it was made on). `Reset learned preferences` clears the signals. Nothing crashes. |
| **8. Responsiveness** | Desktop ≥ 1280 px · tablet 768–1024 · phone < 640 | The Design Ideas tab is reachable, the banner and chips are readable and not clipped, and a tap applies a card. |

## Results

Fill one row per document. `P` pass · `P~` partial (works, with a logged finding) · `F` fail.

| # | Document (real file name) | 1 Recognition | 2 Diagnosis | 3 Recommendations | 4 Preview | 5 Content | 6 Workflow | 7 UX | 8 Responsive | Overall |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | | | |
| 2 | | | | | | | | | | |
| 3 | | | | | | | | | | |
| 4 | | | | | | | | | | |
| 5 | | | | | | | | | | |
| 6 | | | | | | | | | | |

### Findings log

| ID | Doc | Area | What the panel said (verbatim) | What was expected | Severity | Screenshot / file |
|---|---|---|---|---|---|---|
| F-01 | | | | | | |

**Severity.** **Blocker** — content lost; a verdict that would lead a user to damage a good page;
a crash. **Should fix** — wrong "Read as"; misleading copy; a card labelled improvement that is
not; preview ≠ result. **Nit** — wording, spacing, polish.

### Proposed acceptance bar (yours to set)

- Zero blockers across the six documents.
- Content preservation 6/6.
- Diagnosis and recognition correct on at least 5 of 6 documents; any miss explained, recorded,
  and accepted.
- Every "should fix" either fixed on this branch or explicitly accepted before merge.

## Known limits — not findings

- No new layout recipes ship with this work; suggestions are the existing catalogue, chosen better.
- The AI "vibe" prompt has no effect on a certificate (unchanged from before).
- The tidy-up snaps to margins and shared lines; it does not yet even out vertical spacing
  ("uneven spacing" pages are told so and shown the layouts instead).
- Learned preferences need three signals before they influence anything, and then they only
  reorder the shelf — they never change what passes the gates.
- `Second opinion` requires a Gemini key and network; out of scope here.
