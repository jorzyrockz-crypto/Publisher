# Telling you what changed

**Status:** built, revision 2 — decisions answered (status-bar chip · stays as a quiet entry · this release
only).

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
  items: [
    { title: 'Layers is a panel, not a drawer', detail: 'Pin it open and work in it…' },
    …
  ],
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

`ToolbarPopover`'s card, opening up and right-aligned above the status bar, ~280 px wide — a list of
sentences, not 40 px rows, so it is a small dedicated card rather than a menu:

```
┌───────────────────────────────┐
│ WHAT'S NEW        November 2026│
│                               │
│ ✷  Layers is a panel, not a drawer
│    Pin it open and work in it…│
│ ✷  The paper makes room        │
│    Open Layers and the page…   │
│ ✷  Zoom is a menu              │
│    …                           │
│ ───────────────────────────── │
│ Got it                        │
└───────────────────────────────┘
```

Opening marks the release seen (the dot goes). `Got it` closes and does the same, so either gesture is
final — no "mark as read" chore.

## Build

| phase | what |
| --- | --- |
| W1 | `src/constants/whatsNew.ts` (release + three-deep history) and `src/utils/whatsNew.ts` (`readSeenRelease`, `markReleaseSeen`, `hasUnseenRelease`; key `studiopress.seenRelease`). Pure, checkable. |
| W2 | `WhatsNewChip.tsx` in the status bar's utility tail, with the entrance keyframes in `index.css` next to the splash ones, and a reduced-motion block that removes them. |
| W3 | `WhatsNewPanel` card — the popover, the items, `Got it`. |
| W4 | `npm run check:whatsnew` (ids unique and descending, every item has a title and a detail, the current release is the newest, unseen logic round-trips), affordance row, README line, this doc. |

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
| W3 | The card: 296 px, popover tokens, five icon + title + detail lines, a hairline, `Got it` with the release id in the corner | same file |
| W4 | `spWhatsNewIn` (260 ms rise), `spWhatsNewDot` (one 1.3 s ring pulse), `spWhatsNewPanel` (140 ms), all removed under `prefers-reduced-motion`; `npm run check:whatsnew` (19 checks); affordance row; README | `src/index.css`, `scripts/check-whats-new.mjs` |

**Three things the build settled.**

1. **Opening is reading.** There is no "mark as read" gesture and no timer: the click that opens the panel
   also writes the release id, and the dot is derived from that write. One gesture, one source of truth, no
   way for the dot to outlive the reading.
2. **The animation is the whole signal.** No modal on load, no focus steal, no toast to catch. A 5 px dot, a
   260 ms rise, one ring pulse — and under `prefers-reduced-motion` the dot is simply there, because the
   information was never the motion.
3. **The notes are written, not generated.** Five sentences someone had to type, each explaining a behaviour
   rather than name-dropping a file. The check enforces the shape (ids, ordering, a real detail on every item,
   titles without full stops) because the failure mode is a half-finished sentence shipped to a user.

**Not verified here.** The feel of 260 ms and the ring pulse — there is no browser in this sandbox. The
durations are in one CSS block, so tuning them is a one-line change.
