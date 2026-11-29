# What the app needs

Two questions, two answers: which **browser** can run it (a hard floor — a device has it or does not),
and how much **machine** it wants (a judgement, and the one people actually ask about).

## The browser: Chrome / Edge 112, Safari 16.5, Firefox 128

That is not a preference, it is what the styles already assume:

| what the app uses | first shipped in |
| --- | --- |
| `oklch()` in the palette (Tailwind 4's default colours) | Chrome 111 · Safari 15.4 · Firefox 113 |
| `color-mix()` for the glass surfaces (`--sp-glass` in `index.css`) | Chrome 111 · Safari 16.2 · Firefox 113 |
| `@property` registered custom properties (Tailwind 4's fallback layer) | Chrome 85 · Safari 16.4 · Firefox 128 |
| CSS nesting (`&:hover` in `App.css`) | Chrome 112 · Safari 16.5 · Firefox 117 |
| ES2020+ syntax, `ResizeObserver`, `IntersectionObserver` | Chrome 84+ · Safari 13.1+ · Firefox 69+ |

Older browsers do not crash — they paint the glass panels transparent and the accent colours wrong,
which is worse than a clean refusal. `npm run check:floor` holds this: it scans the source for the
standards in use, works out the oldest browser they allow, and fails if that drifts past the floor
above (or if the doc you are reading stops saying the same numbers).

**Not required:** WebGL, WebGPU, OffscreenCanvas, background workers, the HTML popover API, view
transitions, Safari's private APIs, or any plugin. The app is DOM and CSS; there is nothing to install.

## The machine

|  | Minimum | Recommended | Comfortable |
| --- | --- | --- | --- |
| CPU | 2 cores, ~2 GHz (Intel i3-6100U, Ryzen 3 2200U, any Apple M) | 4 cores (i5-8250U / M1) | 8+ cores |
| RAM | 4 GB | 8 GB | 16 GB |
| GPU | any integrated GPU from ~2015, **with hardware acceleration on** | same | same, or discrete |
| Display | 1280 × 720 | 1440 × 900 | 1920 × 1080 |
| Disk | ~50 MB of browser cache | — | — |
| Network | needed for web fonts and the AI / stock-photo features; the editor itself works offline once loaded | broadband | — |

What each tier actually feels like:

* **Minimum.** Boots in 2–4 s. Smooth with 10–20 artboards and a few hundred elements. The 150-page
  cap is reachable but not pleasant: dragging a row of dense pages at 20 % zoom drops frames. The
  first thing to stutter is the blurred chrome — 31 surfaces use `backdrop-filter`, which is the most
  expensive thing on a weak GPU.
* **Recommended.** The whole capped document — 150 pages or 4,000 elements — scrolls and drags at
  60 fps; zoom and marquee stay responsive; exports are a few hundred ms a page.
* **Comfortable.** No observable limit inside the app's own caps.

**The one setting that matters more than the hardware:** hardware acceleration. A 2014 laptop with it
on is faster than a 2019 one with it off. If a machine's GPU is blocklisted by the browser and Chrome
falls back to software rendering, the pasteboard visibly janks and no amount of RAM helps — check
`chrome://gpu` first when someone says "the app is slow".

## Where the numbers come from

* **Startup.** 374 kB gzip of JavaScript before the editor can paint (shell 152 + document model 156 +
  React 66), 24.5 kB gzip of CSS. On a 2-core 2016 laptop that is roughly 0.4–0.8 s of parse and
  compile, on a modern machine ~0.15 s. Everything else — jsPDF, the AI tools, the modals — is loaded
  on demand.
* **A document.** Elements cost ~5.6 DOM nodes each and pages 26 more, so a document at the caps is
  about 26,000 nodes. The caps exist to keep it there: `docs/canvas-capacity.md`.
* **GPU memory.** A composited layer is the size of the paper, not of the screen: a letter sheet at 2×
  device pixels is ~14 MB. Only the active page is promoted now; every other sheet paints into its
  parent layer.
* **Export.** PDF and image export rasterise each page at 2× on the CPU (a letter page is a 1632 × 2112
  canvas, ~14 MB, plus a JPEG at quality 0.95) and hand it to jsPDF. Budget ~0.3 s per page on a
  modern laptop and ~1 s per page at the minimum tier: a 20-page booklet is seconds, a 150-page
  document is minutes. That is the slowest operation in the app, and it is CPU-bound, so a faster GPU
  does not help.
* **Artwork.** 23 MB of assets ship with the app; a catalogue view pulls thumbnails (≤ 1.2 MB for a
  viewport's worth), the canvas pulls originals only for what it draws.
* **Fonts.** 14 display families come from Google Fonts with `display=swap`; offline they fall back to
  the system stack, so a document may reflow slightly.

## Not required

WebGL, WebGPU, a discrete GPU, worker threads, Node.js, an SSD, a stylus, a second monitor, or an
account. Touch works (targets are 44 px on coarse pointers); a keyboard is needed only for the
shortcuts, and every one of them has a visible control.

## Checking a specific machine

`docs/check-my-machine.md` has the thirty-second version: what to read in `chrome://gpu`, a console one-liner
for cores / RAM / GPU, and a table that turns those three numbers into a verdict.

## Re-checking

```
npm run check:floor      # the browser floor, derived from what the source uses
npm run measure:pages    # the document weight behind the caps
npm run check:perf       # startup and catalogue budgets
```
