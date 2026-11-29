# Remote clipart packs, cached offline

The kit in `public/assets/cliparts/school/` is the pack that ships. Everything else arrives the same
way a template does: as files on a server, loaded on demand. This is the machinery for that, and the
two rules it will not break — **no network on the second visit**, and **no tainted canvas, ever**.

```
src/utils/remoteAssetCache.ts     manifest → files → IndexedDB → object URLs
src/hooks/useRemoteClipartPack.ts  loads a pack once, revokes its URLs on unmount
public/packs/demo/manifest.json    a working example, pointing at art already in the repo
npm run check:cache                39 checks: parsing, caching, CORS, insertion
```

## Seeing it work

```
npm run dev
# then open the app with the demo pack switched on:
http://localhost:5173/?pack=/packs/demo/manifest.json
```

A **External pack** section appears under the School & Computer drawer. The first visit fetches the
manifest and six files; the badge reads `cached`. Reload — the badge reads `offline`, and the network
panel shows nothing. That is the whole promise, and the demo exercises every step of it without
duplicating a byte of art.

The URL can also come from the build (`VITE_CLIPART_PACK_URL`) or from
`localStorage['studiopress.clipartPack']`, which is how a division pins its own pack for every teacher
without a rebuild.

## The manifest

```json
{
  "name": "Division of Aklan Clipart",
  "version": "2026.11",
  "base": "art/",
  "items": [
    { "id": "corner-spark-gold", "name": "Gold Spark", "group": "Corners",
      "src": "corner-spark-gold.webp", "thumb": "thumbs/corner-spark-gold.webp",
      "width": 768, "height": 768, "hint": "Top-left; flip for the rest." }
  ]
}
```

- `base` is resolved against the manifest's own URL, so a pack can live anywhere and still use
  relative paths.
- `src` is required; `id` is required and unique. `name`, `group`, `thumb`, `width`, `height` and
  `hint` are optional and get sensible fallbacks (`name` ← `id`, `group` ← `"Pack"`, size ← 512).
- `version` is part of every cache key. Re-publishing a pack under the same URL with a new version
  invalidates it cleanly — no stale-file hunts.
- **`.webp` is the expectation** (small, alpha-capable, universally supported now). The loader does
  not enforce the extension; it enforces that a file comes back.

## Why the bytes go through a Blob

A cross-origin `<img>` drawn to a canvas **taints** it. A tainted canvas throws on `toDataURL`, which
is how every certificate and poster leaves this app — so the failure would not show up until a teacher
tried to export, far away from the cause.

So each file is fetched with `mode: 'cors'` and stored as a `Blob`; the panel draws an object URL,
which is same-origin and untainted. If the server does not send `Access-Control-Allow-Origin`, the
error says exactly that, at load time:

> Could not reach https://… — The pack server must send Access-Control-Allow-Origin for this origin —
> otherwise the image would taint the canvas and every export would fail. A Cloudflare Worker in front
> of the folder is the usual fix.

That is also why a Drive *folder link* will not work and a Worker-proxied endpoint will: the Worker
gets to set the CORS header, and gets to redirect to the file.

## The cache

`studiopress_asset_cache`, two object stores:

| store | key | value |
| --- | --- | --- |
| `assets` | `<pack>@<version>::<url>` | `{ blob, url, contentType, storedAt }` |
| `manifests` | the manifest URL | the parsed JSON |

- Cache-first: IndexedDB, then network, then back into IndexedDB. `cached: true` on an item means the
  bytes came from disk.
- Thumbs are cached under their own key, so scrolling the panel never refetches a full-size image;
  a missing thumb is not an error (the full file is already in hand).
- One broken file does not sink a pack: it lands in `failed` with its reason, and the rest still
  arrives — one dead link in a division's folder should not leave a teacher with an empty panel.
- `readCacheStats()` and `clearAssetCache()` exist for a "clear downloaded packs" control.
- No IndexedDB (SSR, private mode, a hostile browser) falls back to an in-memory map with the same
  shape: packs still work for the session, they just are not kept. That fallback is what
  `npm run check:cache` exercises in Node.

## What a pack item inserts as

```ts
remoteClipartInsertOptions(item) // { width: 220, height: 220 * h / w, objectFit: 'contain', isSticker: false }
```

Flat, proportional, no sticker outline — the same contract as every piece of the shipping kit, for the
same reason: pre-cut art has nothing for `ElementRenderer`'s 8–16 layer contour stack to draw, and a
pack of 500 pieces that each turned that stack on would be the lag the whole exercise is avoiding.

## Limits, stated plainly

- **A placed pack item is stored as its object URL.** That URL is regenerated on every load, so a
  saved project that used pack art needs the same pack configured when it is reopened — otherwise the
  element falls back to its alt text. For a division pinning one pack via `VITE_CLIPART_PACK_URL`
  this never shows; for a one-off `?pack=` look, it does.
- **The cache is per-origin and per-browser.** 500 pieces at 900 kB is 450 MB on disk before the
  browser starts evicting; `readCacheStats()` exists so a settings screen can say so.
- **The loader does not police art.** Text-free, transparent, sensibly sized — those are the pack
  author's job, exactly as they are for the bundled kit (`docs/school-clipart.md`).
- **A thumb is never required.** A pack with no `thumb` entries works; the panel just paints the full
  file in a 56 px tile, which is exactly the weight this whole exercise is about avoiding.

## Building a pack

Two commands' worth of work, no tooling required:

1. Export the art as **WebP, 512–1024 px on the long edge, transparent background, no text**, plus a
   thumb per piece at ≤400 px in a `thumbs/` folder.
2. Write the manifest. Publish both under one prefix.

```
npm run assets:thumbs      # the local equivalent: art dropped in public/assets gets its thumb
npm run check:cache        # the loader's own suite
```

Sizing advice that matches this repo: a tile is ~64–130 px, so a 512 px file is already three times
what anyone sees; five hundred pieces at 900 kB each is 450 MB of decoded RAM the moment the panel
opens. Keep the artwork at the size the page uses.

## See also

- `docs/asset-weight.md` — thumbs, `thumbSrc`, lazy images, `content-visibility`, and the gate.
- `docs/school-clipart.md` — the bundled kit and the rules its art is cut by.
