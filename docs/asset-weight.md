# Asset weight: plates, thumbs, and the gate that keeps them honest

The catalogue is 87 templates over 1361 elements, and none of that is what makes the app feel slow.
**Artwork is.** A template card paints its whole page at about 252 × 162 CSS px, so a certificate
whose frame is a 1056 × 816 PNG asks the network for 1–2.4 MB to fill a postage stamp. Before this
rule existed, eight cards in view cost about **8 MB**; the same eight now cost **910 kB**.

Four rules, one command each.

## 1. Art a preview draws gets a thumb beside it

Every bitmap under `public/assets` has a **≤400 px** WebP in a `thumbs/` folder next to it — and the
clipart kit, which fills a three-column grid of ~130 px tiles, is cut to 256 px instead. A thumb is
sized for the slot it fills, not for the art behind it: twenty-four 512 px thumbs cost a third more
bytes than anyone can see, and a 400 px RGBA thumb is ~0.6 MB decoded against a plate's ~3.4 MB.

```
public/assets/certificates/cert-frame-swoosh-maroon.png        1.28 MB   ← canvas, crop, PDF export
public/assets/certificates/thumbs/cert-frame-swoosh-maroon.webp  56 kB   ← gallery cards, previews
public/assets/cliparts/school/thumbs/clip-prop-trophy.webp        13 kB  ← 130 px tiles, 256 px source
public/assets/thumbs.json                                                 ← what was made from what
```

**When you add or re-cut art:**

```bash
npm run assets:thumbs      # encodes whatever is missing or stale (≈1.5 s for the whole shelf)
```

Nothing else is required — but nothing else is optional either. The generator writes
`public/assets/thumbs.json`, which records the byte size each thumb was built from. That manifest is
what makes a *stale* thumb detectable: file mtimes mean nothing once the repo is cloned, sizes do.

## 2. Renderers say which rendition they want

`ElementRenderer` takes `assetVariant?: 'full' | 'thumb'` (default `full`) and resolves through
`src/utils/assetThumb.ts`:

| surface | variant | why |
|---|---|---|
| `TemplateCard` (Home gallery) | `thumb` | 252 px wide; the plate is invisible detail |
| `TemplatePagePreview` default | `thumb` | it exists to draw pages *small*; Backstage grid uses it too |
| `TemplatePreviewDialog` | `full` | the one surface where the artwork is inspected |
| Backstage print inspection | `full` | "will my tarpapel look right" needs real pixels |
| `PageCanvas`, crop, export | `full` | the actual document |

Data URIs, blob URLs and remote photos pass through `thumbSrc` untouched, and `ImageRenderer` falls
back to the original plate if a thumb is missing, so a stale manifest degrades instead of breaking.

The two catalogues carry the answer with the item, so a panel never has to know the convention:
`StickerDef.thumbSrc` and `SampleGraphic.thumbSrc` sit beside `dataUri` / `src` and are filled in once
— `makeRasterSticker` for stickers, a `.map()` over the raw list for built-ins. Listing surfaces read
`item.thumbSrc ?? item.src`; the canvas is handed `src`. `check:perf` fails if a file-backed graphic
or raster sticker has no thumb on disk, so the field cannot rot.

## 1b. Listing surfaces defer everything they can

Every `<img>` in a listing surface (clipart sidebar and sticker drawer, stock panels, Home cards)
carries `decoding="async"`, and every file-backed one carries `loading="lazy"` — the canvas itself is
eager, because a lazy full-res image flashes in on the sheet being edited. Grids add
`content-visibility: auto` (`src/index.css`: `.cv-card`, `.cv-tile`) with an intrinsic size, so a card
that has scrolled away keeps its space but costs no paint and no image decode.

`check:perf` reads the source of those surfaces and fails on an `<img>` that skipped either
attribute, or a grid that dropped its `cv-` class — the discipline has to survive the next person who
adds a tile, and at 24 cliparts nobody would notice; at 500 they would.

## 1c. Packs that do not ship with the app

External packs go through `src/utils/remoteAssetCache.ts`: fetched with CORS, stored as Blobs in
IndexedDB (`studiopress_asset_cache`), drawn from object URLs so exports never taint. A pack is
cached on first load and then costs no network at all — see
[`docs/remote-asset-packs.md`](remote-asset-packs.md).

## 3. The gate

```bash
npm run check          # home + certificates + clipart + asset cache + performance
npm run check:perf     # just the weight budgets
npm run check:cache    # the remote-pack loader
```

`check:perf` runs `scripts/build-asset-thumbs.mjs --check` and fails, naming files, when:

- a bitmap has no thumb (`missing …`),
- art changed after its thumb was made (`stale …`),
- the manifest is absent,
- a card's art, the eight-card viewport, the whole shelf, or the app's JS crosses its budget,
- **opening the app** (entry script + the chunks `index.html` preloads) crosses 520 kB gzip — chunks held back
  behind `React.lazy` are measured in the whole-app budget, not the startup one, because nobody downloads them
  until they open that surface; and a chunk classed as held back must not appear in `index.html` at all,
- a listing surface fetches an image eagerly, or a grid has lost its `content-visibility`.

`check:certs` independently fails if a template references a plate with no thumb, so a new template
cannot land without its rendition either.

CI runs `npm run check` on every push and pull request (`.github/workflows/check.yml`).

## 4. What is *not* worth optimising

Measured, so nobody has to wonder again: the 87-template baseline is 495 kB raw / **55 kB
gzipped** — the 92-template catalogue today is 625.8 kB raw / **67.3 kB gzipped**, against a 640 kB /
68 kB ceiling. The 20-page professional school presentation suite adds 124.7 kB raw / 11.1 kB gzip;
its four photographic covers use high-quality JPEG plates (about 645 kB combined) with the same
fresh WebP gallery renditions as every other bitmap. Cloning the heaviest template takes 0.5 ms and
building a certificate through `enhanceProject` + `polishProject` takes 0.46 ms. The catalogue data
is not the problem, and it does not need code-splitting. Keep the art in shape and the rest follows.

## Related

- [`docs/asset-packs.md`](asset-packs.md) — the same thumb/full split inside user-importable packs,
  including the `./asset-packs/<pack>/full/` → `thumbs/` mapping that keeps a kit-dressed template
  card from pulling the full cut-out.
- [`docs/remote-asset-packs.md`](remote-asset-packs.md) — CDN/Worker packs, cached in IndexedDB.
- [`docs/canvas-performance.md`](canvas-performance.md) — zoom and drag, the other half of "feels fast".
