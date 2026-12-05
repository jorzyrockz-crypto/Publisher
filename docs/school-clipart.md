# School & Classroom Clipart Kit

Seventy-two transparent PNGs a teacher can mix, match and flip onto any sheet. Everything here is
**text-free** — no month, no "Well Done", no school name — because the type on a certificate is the
teacher's, always.

```
public/assets/cliparts/school/
  clip-corner-navy-gold.png        768×768    ┐ authored for the TOP-LEFT corner;
  clip-corner-gold-dots.png        768×768    │ flipH / flipV covers all four
  clip-corner-leaf-gold.png        768×768    │
  clip-corner-star-stitch.png      768×768    ┘
  clip-corner-maroon-heritage.png  768×768    ┐ six additional corner styles:
  clip-corner-emerald-geometric.png 768×768   │ heritage, geometric, pastel,
  clip-corner-pastel-rainbow.png    768×768    │ minimal, cultural, celebration
  clip-corner-minimal-black-gold.png 768×768   │
  clip-corner-bamboo-cultural.png   768×768    │
  clip-corner-confetti-celebration.png 768×768 │
  clip-corner-maroon-gold.png       768×768 ┘
  clip-side-silver-laurel.png      400×1000   ┐ vertical, centred in the canvas,
  clip-side-green-leaves.png       400×1000   │ flipH turns a left margin into a right one
  clip-side-gold-filigree.png      400×1000   │
  clip-side-crayon-dots.png        400×1000   ┘
  clip-side-bamboo-leaves.png      400×1000   ┐ six additional side styles:
  clip-side-navy-dots.png          400×1000   │ bamboo, dotted, scroll, stars,
  clip-side-maroon-scroll.png      400×1000   │ geometric, pastel wave
  clip-side-rainbow-stars.png      400×1000   │
  clip-side-emerald-geometric.png  400×1000   │
  clip-side-pastel-wave.png        400×1000   ┘
  clip-ribbon-navy-stitched.png   1200×300    ┐ wide, blank centre for the heading
  clip-ribbon-split-gold.png      1200×300    │
  clip-ribbon-split-red.png       1200×300    │
  clip-ribbon-pastel-wave.png     1200×300    ┘
  clip-ribbon-maroon-heritage.png 1200×300    ┐ six additional ribbon styles:
  clip-ribbon-emerald-academic.png 1200×300   │ heritage, emerald, royal blue,
  clip-ribbon-royal-blue.png      1200×300    │ kindergarten, minimal, cultural
  clip-ribbon-kindergarten-rainbow.png 1200×300 │
  clip-ribbon-minimal-black.png   1200×300    │
  clip-ribbon-cultural-weave.png  1200×300    │
  clip-ribbon-maroon-gold.png     1200×300    ┘
  clip-div-gold-scroll.png        1200×120    ┐ rules under a name
  clip-div-gold-diamond.png       1200×120    │
  clip-div-emerald-leaf.png       1200×120    │
  clip-div-silver-dotted.png      1200×120    │
  clip-div-navy-dashed.png        1200×120    │
  clip-div-maroon-flourish.png    1200×120    │
  clip-div-rainbow-stars.png      1200×120    │
  clip-div-cultural-weave.png     1200×120    │
  clip-div-laurel-green.png       1200×120    │
  clip-div-minimal-black.png      1200×120    ┘
  clip-seal-navy-rosette.png       512×512    ┐ round marks
  clip-seal-blank-wreath.png       512×512    │ (punched centres let the paper show)
  clip-seal-blue-ribbon.png        512×512    │
  clip-seal-gold-star.png          512×512    │
  clip-seal-maroon-heritage.png    512×512    │
  clip-seal-emerald-wreath.png     512×512    │
  clip-seal-rainbow-sun.png        512×512    │
  clip-seal-royal-blue.png          512×512    │
  clip-seal-blank-shield.png        512×512    │
  clip-seal-cultural-sun.png        512×512    │
  clip-seal-maroon-gold.png          512×512    │
  clip-seal-emerald-star.png         512×512    ┘
  clip-prop-*.png                  640×640    ┐ eighteen cartoon props, the only die-cut pieces
  clip-prop-globe-books.png        640×640    │
  clip-prop-pencil-ruler.png       640×640    │
  clip-prop-backpack.png           640×640    │
  clip-prop-academic-medal.png     640×640    │
  clip-prop-classroom-globe.png    640×640    │
  clip-prop-science-microscope.png  640×640    │
  clip-prop-art-palette.png         640×640    │
  clip-prop-chalkboard-easel.png    640×640    │
  clip-prop-school-backpack.png     640×640    │
  clip-prop-open-storybook.png      640×640    │
  clip-prop-honor-torch.png         640×640    ┘
```

## The two finishing rules

**Ornaments get a clean alpha edge.** Corners, side borders, ribbons, dividers and seals are cut so
the boundary is the artwork's own colour — no white band, no halo, nothing that shows when the piece
lands on ivory or tinted paper. They insert as `isSticker: false` with `objectFit: 'contain'`.

**Cartoon props get the die-cut rim.** The eighteen props are the only pieces drawn to be peeled off:
a dilated foreground mask is painted white around the subject and baked into the PNG. They still insert
as `isSticker: false` — the rim is already in the pixels, and the renderer's `drop-shadow` contour
stack would trace a second rim around the first. Nothing at insert time adds an outline; `rimmed: true`
describes the artwork, it is not a rendering instruction.

**A blank centre is punched, not painted.** A seal drawn with a white face is not neutral — on ivory
it is a white disc, which reads as a mistake and hides the paper. So the cutter finds every near-white
field that is fully enclosed and large enough to be a face rather than a highlight, and cuts it out
with a one-pixel feather, exactly like the outer edge. The wreath's centre is the piece that needs
it; the other two seals are inked right through.

**A divider's rule has to meet the margins.** The model draws a flourish with short lines that stop
inside the frame, so the cutter finishes the job: for each side it fits the drawn hairline's
centre-line, takes the median colour of that line's *solid* pixels (never the dark anti-aliased tip),
and carries a tapering hairline — 1.6 px at the join down to a hairline at the margin — out to the
edge. Drawn at 4× and downsampled, so the join is smooth. That is the "sampled-gold hairline
extension" rule; it runs only on `clip-div-*`, and it leaves a side alone when the art already
reaches the edge.

Every rule above is measured, not assumed. `npm run check:clipart` takes the silhouette's edge on a
solid alpha threshold (a soft anti-aliased edge defeats any «next to transparency» sampling), and
then asks, per drawer:

| drawer | what is measured | rule |
| --- | --- | --- |
| corners | ink in the far corner, art box on the top/left edges | far corner ≤ 2%, anchored |
| side borders | air at the top and bottom of the canvas | ≤ 2% |
| ribbons | blank centre, clean ends | centre > 50%, ends < 2% |
| dividers | presence in the outer 1% band, total ink | reaches both margins, ink ≤ 25% |
| seals | far corner, body ring, centre | round, ring ≥ 50%, centre inked **or** ≤ 2% |
| props | near-white share of the boundary, pixels on the canvas frame | ≥ 55%, none on the frame |

The near-white test only calls a rim a rim when the white is still there 8–12 px further in. That
distinction matters: `clip-ribbon-split-gold` has a genuinely pale underside on its tail folds, which
a boundary fraction alone would misread as a sticker edge. Weight is held two ways — the kit at
30 MB, and each piece at 520 kB — because a 640 px cartoon with a baked 12 px rim is legitimately the
heaviest thing here, and nothing may quietly balloon past that.

## The kit, as shipped

72 pieces · 13.84 MB · 72 thumbs (256 px) · every one text-free. The heaviest single piece is the
maroon scroll side border at 391 kB; the lightest is the minimal black divider at 2 kB. Their 72 thumbs
total 788 kB. `npm run assets:thumbs` rebuilds the half of that total nobody looks at closely.

## Flip: why the anchoring matters

Corners are trimmed and then pasted **flush to the canvas top-left**; side borders are centred. That
is not cosmetic:

- a corner's art box touches the canvas's top and left edges, so mirroring the element about its own
  centre puts the ornament exactly on the opposite corner;
- a side border centred in its canvas mirrors about its own axis, so `flipH` produces the opposite
  margin at the same size.

The gate asserts both: corners must have ink on the top and left edge bands and an empty far corner;
side borders must be empty in the top and bottom 1%.

## Adding another piece

1. Drop the art into `.gen/cliparts/gen/<id>.png` (the plates are white-on-white; the cutter does the
   rest), or straight into `public/assets/cliparts/school/` if it is already transparent.
2. `python3 .gen/cliparts.py <id>` — cuts the alpha, applies the rim if the spec says `rim=True`,
   trims, fits to the canvas with the right anchoring, and prints the boundary metrics.
3. Add the row to `src/constants/schoolClipart.ts` (id, name, drawer, natural size, insert width,
   `rimmed`), which registers it in the sticker catalogue automatically.
4. `npm run assets:thumbs` — the panel tiles draw 512px renditions, not the plates.
5. `npm run check:clipart` — and the piece is in both surfaces: *Stickers ▸ School Kit* and the
   sidebar's **School Clipart** panel.

## Where the teachers meet it

| surface | what it shows |
|---|---|
| Home ▸ Insert ▸ *Stickers ▸ School Kit* | all 72, plus the six sub-filter pills (Corners, Side Borders, Ribbons, Dividers, Seals, School Props) |
| Sidebar ▸ *School Clipart* | the same catalogue as its own panel, grouped the same way, with the flip hint |

Insertion sizes come from the piece itself (`insertWidth`, with the height derived from the art's own
aspect), never from a guess at the page.
