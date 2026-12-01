# What the editor costs on a small device

**Status:** shipped. `npm run check:tablet-perf` holds it (42 checks).
**Code:** `src/utils/pageFidelity.ts`, `src/components/canvas/FastPage.tsx`, `src/utils/deviceProfile.ts`.
**Related:** [`display-scale.md`](display-scale.md) (the chrome scale), [`asset-weight.md`](asset-weight.md) (the wire).

## 1. Why this document exists

The editor was built on a desktop, and it shows. Every architecture decision in it is the right one for a
workstation and a questionable one for the tablet in a classroom:

| Decision | Cost on a desktop | Cost on a low-end tablet |
|---|---|---|
| A page is live DOM, not an image | a paint you do not notice | 30–200 composited boxes per page |
| The artboard shows every page at once | the point of the view | 8–20 pages × those boxes, all painted |
| Floating bars blur what is behind them | a texture readback | a full-page copy + blur **per bar, per frame it moves** |
| The paper carries a 25 px shadow | a second raster | another page-sized layer, every scroll |

None of this was measurable where it was written. That is the whole problem: a performance bug that cannot
be reproduced on the machine of the person who wrote it is indistinguishable from a design choice.

## 2. What was measured, and what was not

Honest limits first: **there is no browser in this sandbox**, so nothing below is a frame timing. The numbers
are structural — nodes and bytes — measured by rendering the actual components to static markup in jsdom,
which is the right measure for "how much work does the browser have to do", and the wrong measure for "how
long does it take".

Sampled from the shipped catalogue (`src/constants/templates.ts`), first page of each:

| Template | Elements | Full render | Light render | Nodes |
|---|---:|---:|---:|---:|
| `certificate-award` | 12 | 73 nodes / 8.3 kB | 23 nodes / 3.1 kB | **−68 %** |
| `community-newsletter` | 9 | 106 nodes / 15.4 kB | 60 nodes / 8.0 kB | **−43 %** |
| `editorial-mag-spread` | 8 | 154 nodes / 27.7 kB | 36 nodes / 4.9 kB | **−77 %** |
| `cert-gold-distinction` | 5 | 32 nodes / 4.7 kB | 16 nodes / 3.2 kB | **−50 %** |

Lighter still on the numbers that matter for a GPU: no `filter`, no `backdrop-filter`, no `text-shadow`, no
`will-change`, no font shaping. A text box becomes one `<div>` and N `<span>` bars at 18 % opacity; a WordArt
sign — a drop-shadow chain — becomes nothing at all.

## 3. The three changes

### 3.1 A page you are not looking at is drawn light (`pageFidelity.ts`)

`pageFidelity({ isActive, inView, zoom })` returns `'full'` or `'fast'`, and the rule is one sentence:

> Full when it is the page being edited, full when it is on screen, full when the zoom is high enough that
> somebody is reading it. Fast otherwise.

- **The active page is never degraded.** It is the page being edited; it has to be exact. The check asserts
  this first, because getting it wrong would be a far worse bug than the one being fixed.
- **On screen is full**, through `useInView` — the same hook Home uses for its cards, with a 240 px margin.
- **Zoom ≥ 85 % is full even off screen.** At "fit the whole document" (25–40 %) a fast page and a full page
  differ by nothing; at reading zoom they differ by everything.
- **NaN fails safe to full.** A blank page is worse than a slow one.

`FastPage` is the light version: the page's pictures (through the same `imageMaskClip` and `imageFit` the
canvas and the exporter use, so a masked photo stays masked), and pale bars where the text was, at the
element's own type size and in its own box. Shapes, accents, tables, QR codes and WordArt are dropped.

It is `pointer-events: none`, `aria-hidden`, and it **measures nothing** — no `getBoundingClientRect`, no
`offsetWidth`. A layout read per off-screen page would be the cost it exists to remove.

It says **"Reduced for speed"** in 8 px. A page that looks slightly wrong without saying why is a bug report;
one that says why is a feature.

The frame also carries `data-fast` and a `content-visibility: auto` rule, so the browser can skip the box
entirely while it is off screen — `contain-intrinsic-size` reserves its space, so nothing jumps when it wakes.

### 3.2 A lite device stops paying for blur (`deviceProfile.ts`)

`backdrop-filter` is the most expensive thing in the shell: the compositor copies whatever is *behind* the
element into a buffer, blurs it, and blends it — every frame the element moves, and what is behind these bars
is a page. The bars are already 90–95 % opaque; the blur is 1–2 px of the effect. On a lite profile they go
fully opaque and the whole pass disappears.

The profile is decided from hints the platform already publishes — `hardwareConcurrency`, `deviceMemory`,
`(pointer: coarse)` — not from a benchmark. A device having a bad day must not be re-profiled mid-edit, and a
fast device must not be made slow by a measurement that went the wrong way. `≤ 4` cores **and** a coarse
pointer is lite; `≤ 2` cores is lite behind a mouse too (a two-core netbook docked to a monitor is still a
two-core netbook); no hints at all is **full**, because Node and a locked-down browser publish nothing and
guessing "slow" would silently penalise them.

It is applied in `main.tsx` **before the first paint**, not in an effect: an effect runs one frame late, which
is one frame of the exact cost, on the device least able to pay it. The result is stamped on `<html>` as
`data-sp-perf`, so CSS can act on it — an attribute selector is the one thing that outranks a Tailwind utility
without `!important` in twenty places.

The preference wins over the hint, and Settings ▸ Speed offers Auto / Full / Lite with the evidence beside it
("Auto · 4 cores, 2 GB, touch"), because "Auto" without the reason is indistinguishable from a bug.

### 3.3 What did *not* change

- **Print and export.** `canvasRenderer` and the PDF path never ask for fidelity. A light page prints exactly
  as the full one.
- **The active page.** Always exact.
- **The wire.** No chunk grew; the whole change is a handful of modules the app already loaded. The bundle
  budgets in `check:perf` did not move.
- **The `full` profile.** On a workstation nothing here is visible: same blur, same pages, same paint.

## 4. What the gate holds

`npm run check:tablet-perf` — 42 checks. It is written against the failure modes that survive a review:

1. **A degraded active page** — the rule is checked as a pure function, all four arms.
2. **A light page that drifts** — the source is read for `imageMaskClip`/`imageFit`; a private idea of "what
   shape is this picture" is exactly how this app's earlier mask bugs happened.
3. **A light page that measures** — asserted absent.
4. **A profile nobody applies**, a preference that needs a reload, **a blur rule that leaks out of the lite
   profile** (which would disable the effect for everybody and look identical in a diff).
5. **A deferred `initPerformanceProfile`** — `setTimeout(() => initPerformanceProfile(), 0)` is still "a call
   to it", and is exactly the one frame late this avoids. The check asserts the statement is module-level.

Five mutations were run against the gate — an active page sent to the fast branch, a blur rule leaked to the
default profile, a light page with its own `objectFit`, a deferred profile init, and an observer whose result
never reaches the decision — and **each failed before being reverted**. The last two initially passed, which is
why their assertions were rewritten mid-task.
