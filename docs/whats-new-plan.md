# Telling you what changed

**Status:** built, revision 4 — the flat list is sliced per group and paginated (chevron next/back, an image
only where one is applicable), and the notes now load on first open instead of with the app.

## The ask

A subtle animation when the app has been updated, and somewhere to read what changed.

## What happens today

Nothing. The app has no release identity (`package.json` says `0.0.0`, and it is not read at runtime), no
toast, no changelog, and no way to know that the build you are looking at is not the one you left open
yesterday. The work of the last weeks — the pinned Layers panel, the Layers-open fit, the zoom menu, the
display scale — arrived silently, which is how a good feature goes unnoticed.

## Proposal

### One release identity, authored

`src/constants/whatsNew.ts`:

```ts
export const CURRENT_RELEASE = {
  id: '2026.11',
  label: 'November 2026',
  groups: [
    {
      id: 'features',
      title: 'New features',
      image: '/home/mini-poster.webp',   // optional — omit it and the slide still works
      imageAlt: 'A poster laid out in StudioPress, the layers panel beside it',
      imageFit: 'contain',
      items: [{ title: 'Layers is a panel, not a drawer', detail: 'Pin it open and work in it…' }, …],
    },
    { id: 'improvements', title: 'Improvements', items: […] },   // no image: none was applicable
    …
  ],
  // groups.flatMap(g => g.items) — kept so checks and simple consumers need no group logic
  items: [ … ],
};
export const RELEASE_HISTORY = [CURRENT_RELEASE, …];   // newest first, three deep
```

Authored, not generated: a changelog assembled from commit subjects reads like a git log, and half of this
release is behaviour that needs a sentence. Three releases deep keeps the file reviewable.

### A quiet chip in the status bar

The status bar is where the app's own nouns live — page *n* of *m*, the artboard size, save state, zoom. A
release belongs there, in the utility tail beside Display and `?`:

```
…  Saved locally · 5 KB   |   👁 2 ⌃   🕐 What's new ●   ⌨
```

* **Unseen** (the stored release id is not the current one): a 5 px accent dot, one entrance — opacity 0 → 1
  and 4 px rise over 260 ms — and **one** soft ring pulse on the dot (1.2 s, once, then it rests). Under
  `prefers-reduced-motion: reduce` the dot appears with no motion at all.
* **Seen**: no dot, no motion. The chip is just there, and keeps working.
* Accessible: the chip is a normal button with `title`; the first appearance announces itself through a
  visually-hidden `role="status"` line, so it is not a mystery to a screen reader either.

The animation is the *whole* of the "update" signal: no modal on load, no blocking announcement, nothing
that steals focus. One dot, one breath.

### The panel

`ToolbarPopover`'s card, opening up and right-aligned above the status bar, 320 px wide — a list of
sentences, not 40 px rows, so it is a small dedicated card rather than a menu. Seven paragraphs in one card
was a wall of text, so the card is a **carousel of groups**:

```
┌─────────────────────────────────┐
│ WHAT'S NEW       November 2026 1/4
│ ┌─────────────────────────────┐ │
│ │ ‹      [ image, 128 px ]   › │ │   ← the image is optional; the chevrons are not
│ └─────────────────────────────┘ │
│ New features            4 things│
│ ✷ Layers is a panel, not a drawer
│   Pin it open and work in it…   │
│ ✷ WordArt you can take apart    │
│   …                             │
│            ● ○ ○ ○              │
│ ─────────────────────────────── │
│ ✓ Got it                 2026.11│
└─────────────────────────────────┘
```

* **One group per slide**, sliced by what the reader is looking for: *New features*, *Improvements*, *Look &
  feel*, and *Print & export* when a release has printing work worth its own page. Titles and details are the
  authored ones, unchanged — slicing is grouping, not rewriting.
* **Chevron next/back.** The chevrons sit on the image when the group has one (white discs, legible over any
  artwork) and in the group's heading row when it does not, so the control is always in the same place on the
  card. Either way they wrap: the last group's next is the first. `ArrowLeft` / `ArrowRight` do the same, and
  a horizontal swipe moves the slide on touch screens.
* **A dot per group** under the slide doubles as the position and a jump target, and `1 / 4` in the header says
  where you are in words. The footer is unchanged: `Got it`, with the release id in the corner.
* **The image is a judgement, not a quota.** New features gets a poster; Print & export gets the tarpapel it
  is about; Look & feel gets the hummingbird mark (`contain`, on the indigo ground so the transparent PNG has a
  home); Improvements has none, because no shipped picture explains "the view fits your screen" better than
  the sentence does. The check requires every *declared* image to exist in `public/` and to have alt text, and
  requires at least one group to have one — it does not require all of them to.
* **Opening lands on the first group**, always: the panel is a carousel, not a scroll position to resume, and
  the first slide is the one that answers "what's new".
* Images are `loading="lazy"` and the slide is capped at 216 px of scrolling text, so a long group scrolls
  inside the card instead of pushing the footer off the bottom of the screen.

Opening marks the release seen (the dot goes). `Got it` closes and does the same, so either gesture is
final — no "mark as read" chore.

## Build

| phase | what |
| --- | --- |
| W1 | `src/constants/whatsNew.ts` (release + three-deep history) and `src/utils/whatsNew.ts` (`readSeenRelease`, `markReleaseSeen`, `hasUnseenRelease`; key `studiopress.seenRelease`). Pure, checkable. |
| W2 | `WhatsNewChip.tsx` in the status bar's utility tail, with the entrance keyframes in `index.css` next to the splash ones, and a reduced-motion block that removes them. |
| W3 | `WhatsNewPanel` card — the popover, one group per slide with a chevron next/back, an optional image, dots, `Got it`. |
| W4 | `npm run check:whatsnew` (ids unique and descending, every item has a title and a detail, the current release is the newest, unseen logic round-trips), affordance row, README line, this doc. |


### Two modules, because only one of them is a button

The chip has to exist at startup; the notes do not. Keeping them in one file meant a 26 px button carrying
seven paragraphs, eight icon imports and the chevrons in the entry bundle — and the entry bundle is where the
catalogue already lives (`check:perf`).

| module | what | when it loads |
| --- | --- | --- |
| `src/constants/currentRelease.ts` | the id and the label, nothing else | startup |
| `src/utils/whatsNew.ts` | `readSeenRelease` / `markReleaseSeen` / `hasUnseenRelease` over the id | startup |
| `src/components/statusbar/WhatsNewChip.tsx` | the button, the dot, "is it open", the outside click | startup |
| `src/components/statusbar/WhatsNewPanel.tsx` | the carousel: slides, chevrons, dots, images, `Got it` | first open (`React.lazy`, 3.6 kB gzip) |
| `src/constants/whatsNewRelease.ts` | the authored copy and the three-deep history | first open, with the panel |

`readSeenRelease` resolves the history with a dynamic `import()` only in `releaseIds()`, which exists for the
check script — so nothing on the mount path can pull the panel chunk in by accident.

**The check catches both failure modes.** Two places holding one release id can disagree, so the ids and
labels are compared; and the boundary itself can rot, so `check:whatsnew` fails if the chip imports the copy,
if the panel stops being lazy, or if the unseen logic imports the copy. That is 33 checks now.

**A measurement bug this uncovered.** `check:perf` called every chunk except jsPDF/html2canvas/JSZip "startup",
which counted lazy modals that preload nowhere — the budget was effectively full before this release and
nothing could shrink it. It now sums the entry script plus the chunks `index.html` really preloads (394.6 kB on
this branch, against the same 520 kB ceiling), and a new check fails if a chunk it calls deferred appears in
the document. The 3.6 kB panel chunk is deferred; the app opens lighter than master did.

## Risks

* **The status bar is the most crowded 34 px in the app.** The chip is icon + two words and hides below the
  existing `isVeryCompact` width, exactly like the install offer; Display, `?` and zoom never move.
* **A dot that never goes away is worse than no dot.** Anything that opens the panel clears it, and the
  stored key is written at the same moment — no effect that runs later and can fail independently.
* **Don't animate on every reload.** The entrance is gated on the unseen check, which is a `localStorage`
  read, not a mount count.
* **A first-ever visit** has no stored release: it shows the dot too. That is deliberate — a new user landing
  on a build is the one person who most needs to know what it does.

## Decisions

| question | answer | what it means |
| --- | --- | --- |
| Where? | **Status-bar chip** | In the utility tail beside Display and `?`, hidden below the very-compact width like the install offer. Nothing floats over the canvas. |
| After reading? | **Stays, quietly** | The dot clears; the chip does not. A release you can look back at, not a notification you had to catch. |
| How much? | **This release only** | One release rendered; `RELEASE_HISTORY` is three deep and the check holds it newest-first, so next time there is somewhere to put the previous one. |

## As built

| phase | built as | where |
| --- | --- | --- |
| W1 | `CURRENT_RELEASE` (id `2026.11`, five items with icon keys, titles and a paragraph each) and a three-deep `RELEASE_HISTORY`; `readSeenRelease` / `markReleaseSeen` / `hasUnseenRelease` over one key | `src/constants/whatsNew.ts`, `src/utils/whatsNew.ts` |
| W2 | `WhatsNewChip`: the trigger, the dot, outside-click and Escape, and a visually-hidden `role="status"` line so the arrival is announced rather than mysterious | `src/components/statusbar/WhatsNewChip.tsx` |
| W3 | The card: 320 px, popover tokens, one group per slide (heading, optional 128 px image with chevron discs over it, icon + title + detail lines, dots), a hairline, `Got it` with the release id in the corner | same file |
| W4 | `spWhatsNewIn` (260 ms rise), `spWhatsNewDot` (one 1.3 s ring pulse), `spWhatsNewPanel` (140 ms), `spWhatsNewSlide` (160 ms, one per group change), all removed under `prefers-reduced-motion`; `npm run check:whatsnew` (28 checks, 9 of them on the slices); affordance row; README | `src/index.css`, `scripts/check-whats-new.mjs` |
| W5 | Revision 3: the release is sliced into `groups` with an optional image, the panel paginates with chevrons / arrows / swipe / dots, and `CURRENT_RELEASE.items` is derived from the slices so there is one list, not two | `src/constants/whatsNew.ts`, `src/components/statusbar/WhatsNewChip.tsx` |
| W6 | Revision 4, after merging master: the panel moved to its own lazy chunk and the copy moved with it, so the chip no longer drags four groups of paragraphs, eight icons and `lucide`'s chevrons into the entry bundle. `check:perf` was corrected to measure what `index.html` actually preloads | `WhatsNewPanel.tsx`, `whatsNewRelease.ts`, `currentRelease.ts`, `scripts/check-performance.mjs` |

**Three things the build settled.**

1. **Opening is reading.** There is no "mark as read" gesture and no timer: the click that opens the panel
   also writes the release id, and the dot is derived from that write. One gesture, one source of truth, no
   way for the dot to outlive the reading.
2. **The animation is the whole signal.** No modal on load, no focus steal, no toast to catch. A 5 px dot, a
   260 ms rise, one ring pulse — and under `prefers-reduced-motion` the dot is simply there, because the
   information was never the motion.
3. **The notes are written, not generated.** Seven sentences someone had to type, each explaining a behaviour
   rather than name-dropping a file. The check enforces the shape (ids, ordering, a real detail on every item,
   titles without full stops) because the failure mode is a half-finished sentence shipped to a user.
4. **Slicing is grouping, not rewriting.** The seven authored notes were split across four groups — four are
   features, one is print & export, two are improvements, one is the look & feel — and every sentence is the
   one that shipped. `items` is now derived with `groups.flatMap`, so the flat list can never disagree with
   the slides, and the check proves it ("the slices hold every item, once", "the flat list is the slices, in
   order").
5. **The image had to earn its place.** The temptation was a banner on every slide; a card with four banners
   is a brochure. Instead: a poster for features, the tarpapel for printing, the brand mark for the look, and
   nothing for improvements — the chevrons move to the heading row there, which is the same gesture in the
   same corner of the card.

**Not verified here.** The feel of 260 ms, the ring pulse and the 160 ms slide — there is no browser in this
sandbox. The durations are in one CSS block, so tuning them is a one-line change; the images were checked for
aspect ratio and existence, not yet seen inside the card on a real screen.

**Verified without a browser.** A jsdom harness bundled the real `WhatsNewChip` (with its lazy panel) and drove
it: nothing renders before the click, the panel appears after it, the four groups come up in order with their
images and alt text, both chevrons wrap, `ArrowRight` moves the same way, and `Got it` closes the card, writes
`studiopress.seenRelease = 2026.11` and clears the dot.
