# Tarpaulin: sizes, and DPI that means something

**Status:** shipped · rev 1 · 2026-11-26
**Code:** `src/constants/pageSizes.ts` (nine presets), `src/utils/printSize.ts`, `src/utils/pdfExport.ts`, `src/components/statusbar/ArtboardChip.tsx`, `src/components/sidebar/PropertiesPanel.tsx`
**Gate:** `npm run check:tarpaulin` (50 checks)

---

## The problem

The app had "Event Poster (12 × 18 in)" and "Website Hero Banner (1920 × 640 px)" and no idea that a tarpaulin
is a *material*: a PVC flex banner bought by the square foot, cut to sizes in feet, printed at 100–150 DPI and
finished with a hem and eyelets. Two things were missing, and they are the same thing seen from both ends:

1. **Sizes.** Nobody orders a "12 × 18 in poster" when they want a 4 × 8 ft banner — and a page that claims to
   be one must be printable at that size.
2. **Resolution.** "Is my picture good enough?" is not a megapixel question. It is DPI *at the printed size*,
   and six megabytes of phone photo is 400 DPI on a certificate and 12 DPI across a banner.

## Decision 1 — banners are 48 pixels per inch

A design pixel has always been one print pixel at 96 to the inch. That cannot hold for a banner: 4 × 8 ft is
48 × 96 in, which at 96 px/in is a 4 608 × 9 216 px page, and the largest cut — 6 × 8 ft — would be 36 864 px
wide. No browser paints that, no laptop scrolls it, and no document that size is editable.

So banner presets carry their own `pxPerInch` of **48**, the same page is 2 304 × 4 608 px, and the size keeps
its meaning because every calculation that needs inches asks the page for its own value
(`pxPerInchFor(page)`), never for a constant.

| ft | page px | print target | export |
| --- | --- | --- | --- |
| 2 × 3 | 1152 × 1728 | 150 dpi | 2× → 96 dpi |
| 2 × 4 | 1152 × 2304 | 150 dpi | 2× → 96 dpi |
| 3 × 4 | 1728 × 2304 | 150 dpi | 2× → 96 dpi |
| 4 × 6 | 2304 × 3456 | 100 dpi | 2× → 96 dpi |
| 2 × 8 | 1152 × 4608 | 100 dpi | 2× → 96 dpi |
| 3 × 8 | 1728 × 4608 | 100 dpi | 2× → 96 dpi |
| 4 × 8 | 2304 × 4608 | 100 dpi | 1.74× → 83 dpi |
| 4 × 10 | 2304 × 5760 | 100 dpi | 1.55× → 75 dpi |
| 6 × 8 | 3456 × 4608 | 100 dpi | 1.42× → 68 dpi |

The last three columns of the table are the honest part: an export cannot allocate a 6 × 8 ft page at 96 dpi
(6 912 × 9 216 = 63 M pixels, 254 MB of canvas), so `pdfRenderScale` over-samples less on the biggest cuts and
reports what it actually produced. `MAX_EXPORT_PIXELS` is 32 M — about 128 MB — because a crashed export is
worse than a slightly softer one.

150 up to four feet (read from a few steps away), 100 beyond it (read from across a room) — the trade's rule of
thumb, and it is why 300 DPI on a 4 × 8 ft banner is a myth that only produces a slower RIP.

## Decision 2 — the PDF page box was 96 times too large

Found while wiring this up, and fixed here. `pdfExport` built its sheet as `page.width * 72` points — one design
pixel treated as one inch. A letter page therefore left the app **816 × 1056 inches** (68 ft wide), and any print
shop that accepted the file would have scaled it down or rejected it. It reads the page's resolution now:

```ts
trimWidthPt = (page.width / pxPerInchFor(page)) * 72
```

- Letter (816 px at 96) → **612 × 792 pt** = 8.5 × 11 in ✓
- 4 × 8 ft banner (2 304 px at 48) → **3 456 × 6 912 pt** = 48 × 96 in ✓

Bleed and crop-mark margins are still inches *on paper*, so they stay at 72 pt per inch; only the artwork's
conversion goes through `pxPerInch`. Bleed pixels are now `bleedIn × pxPerInch` rather than a fraction of the
page, or a banner would get a hem 48 times too wide.

## Decision 3 — the warning is DPI at the size it prints

The inspector's picture card gains one line:

> **2 000 × 1 500 px · 15 dpi at this size**
> Too low for this size — 100 dpi needs about 12 800 px wide

and the page card gains a count:

> **4 × 8 ft · prints at 100 dpi**
> 2 of 3 pictures below 100 dpi — soft in print.

`imagePrintDpi` is deliberately fussy about the fit, because that is where people lose resolution without
noticing: `cover` draws the picture larger than the frame (so the DPI is lower than the frame suggests),
`contain` letterboxes (higher), and the picture's own zoom (`imageScale`) divides again. The verdict steps
through **sharp** (≥ target), **soft** (≥ 60 % of it) and **too low**, so a picture that only just misses is told
so, rather than being called a disaster.

## The PNG path, and a label that was lying

`Image Export: 300 DPI PNG` was true of a flyer and false of everything else: the renderer used a flat 2× on every
page, which is 192 DPI at paper resolution and 96 DPI on a banner. Over-sampling is now derived from the *printed*
size — 300 DPI is 3.125× at 96 px/in and 6.25× at 48 — and capped by the same 32 M-pixel budget, so the button
reads `PNG Image (300 DPI)` on a letter page and `PNG Image (83 DPI)` on a 4 × 8 ft banner. A label that changes
to the truth is worth more than one that is flattering.

## Verification

`npm run check:tarpaulin` — 44 checks, all pure arithmetic plus a few source-shape assertions:

| Claim | Check |
| --- | --- |
| Nine presets, the cuts shops actually sell, names honest to the pixel size | `tarpaulin-4x8 really is 4 × 8 ft` (per preset) |
| Exports stay inside the canvas budget, and say what DPI they got | `no export allocates more canvas than the cap`, `the biggest cut still exports at a usable resolution` |
| PNG export is 300 DPI where it can be, and honest where it cannot | `a paper PNG is a real 300 DPI`, `a banner PNG reports what it can actually do`, `no PNG allocates more canvas than the cap` |
| The largest preset is still paintable (≤ 20 M px) | `the largest preset is still paintable` |
| 150 for short cuts, 100 for long ones | `the small cuts ask for 150 …` |
| Banners read in feet, paper in inches | `letter is 8.5 × 11 in`, `a 4 × 8 ft banner reads as 48 × 96 in` |
| The PDF box is the physical sheet, both ways | `letter exports as a letter sheet (612 × 792 pt)`, `a 4 × 8 ft banner exports as 48 × 96 in`, `the banner PDF is not 48 times too big` |
| Bleed and marks are inches | `bleed and marks extend the sheet by inches` |
| DPI at size, with fit and zoom | `a phone photo is far too small for a banner`, `cover loses resolution that contain keeps`, `zooming … halves the DPI` |
| Verdict thresholds, required pixels, degenerate input | `verdicts step from sharp to soft to hopeless`, `requiredPixels answers in source pixels`, `degenerate inputs never divide by zero` |
| The wiring stays wired | `the PDF exporter asks printSize for the page box`, `a page keeps the resolution it was created at` |

**Not proven here:** the shop-side truth. A browser cannot tell you whether an actual eco-solvent printer honours
the page box, how the CMYK conversion shifts a saturated blue, or whether the eyelet line clips a headline. Those
are checked with the printer's proof, not with a test.

## Not done, on purpose

- **Panel splits for oversize work.** Rolls are 36–126 in wide, so wider jobs are printed in panels and welded.
  That is a real feature (seam guides, per-panel overprint) and it is not in this one.
- **Hem and eyelet marks on the paper.** The safe margin is right (1.5 in) but the guides are not drawn yet.
- **Cost per square foot.** Prices are shop-specific; the sizes are what an app can be sure of.
- **Banners in Brand Boards.** A multi-size board is a paper-and-social idea; a tarpaulin would be one giant
  artboard among postage stamps.
- **A 4 × 8 ft page exported at its full 100 dpi.** That is a 4 608 × 9 216 canvas, allocated as a JPEG, on a
  device that also has the editor open. Exports land between 68 and 96 dpi depending on the cut — right for the
  viewing distance, capped for the machine, and stated in the table above rather than promised.
