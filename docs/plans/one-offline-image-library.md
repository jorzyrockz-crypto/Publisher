# One offline image library

You asked two things in one line: **what is safest**, and **the end state is one offline image library**.
This plan answers both, and they have different answers than the previous plan because the target moved.

- Safest *move*: the smallest step that changes no behaviour and can be undone in one commit.
- Safest *architecture*: a layering of concerns that the codebase already half-has, made explicit.
- Safest *step that also serves the end state*: **the read layer, behind a gate, before any door moves.**

Plan only. Nothing in `src/` changed. Written against `881422c`.

---

## 1. There are five offline image sources, not two

The previous plan ([`story-kit-and-school-clipart.md`](story-kit-and-school-clipart.md)) answered "combine the two *doors*". That was the wrong scope for the end state you just named. Here is the actual inventory:

| # | Catalogue | Held as | Count | Offline | Can be removed |
|---|---|---|---|---|---|
| 1 | **Kits** (`assetStore.ts`) | fetched **manifest JSON** + files, or a `.zip` in IndexedDB | 39 + 9 + 9 = **57** | only once a piece has been viewed | imported kits, yes |
| 2 | **Stickers** (`stickerLibrary.ts`) | TypeScript array, inline SVG **data URIs** + rasters | ~530 | always | no |
| 3 | **School Clipart** (`schoolClipart.ts`) | TypeScript array of **paths** → `public/assets/cliparts/school/*.png` (5.6 MB) | 24 | **only after first view** | no |
| 4 | **Studio graphics** (`sampleGraphics.ts`) | TypeScript array; 59 inline **SVG**, 18 paths | 77 | mixed: SVG always, the 18 paths only after first view | no |
| 5 | **Vibe Pack stickers** | `vibePackIds` inside #2 | ⊆ #2 | always | no |

Corrected after checking `public/sw.js` — see §1a. A TypeScript array makes an entry *addressable*; it does not make its bytes offline. Only data-URI entries are truly offline at first paint.

### 1a. "Offline" has two meanings here, and the difference matters

The service worker (`public/sw.js`) is stale-while-revalidate for everything same-origin that is not code, and network-first for code. So:

- **In the browser, everything works offline after the first visit** — including every kit file and every clipart PNG. That is what the user experiences, and it is genuinely offline.
- **But nothing is offline on a cold first load** unless it is *inside the bundle*. A `TypeScript array` of paths (`./assets/cliparts/school/x.png`) is a URL, not bytes: those 5.6 MB of clipart are **not** in any `jsGzip` number, because they are not JavaScript. Same for the 18 path-backed studio graphics and every kit file (≈11.8 MB in `public/asset-packs/`).

That has one sharp consequence, and it is the thing to get right before adding anything:

> **Inline SVG/data-URI art costs bundle budget (780/170 KiB). File-backed art costs the service worker's cache and nothing else.**

So the two routes are not two flavours of the same decision — they spend from different budgets.

Three facts that decide the whole plan:

1. **#3 is already inside #2.** `stickerLibrary.ts` spreads `SCHOOL_CLIPART` in with `category: 'school-kit'`. So the clipart is *already* a single library from the catalogue's point of view. Two of the five are one list.
2. **#2 and #4 are both shipped TypeScript arrays**, and #4 is already served under the label `ART_SOURCES.studio`. They differ only in what they hold (stickers vs grounds/borders/dividers) and in how they are *grabbed* — `getStickerById` vs `SAMPLE_GRAPHICS.find`. Making them one requires no new storage, no fetch, and no migration. That is the "one library" with the highest ratio of tidiness to risk.
3. **#1 is the only one with a real data source, and it is a different *kind* of data**: fetched, versioned, installable, removable, and possibly not present. It cannot be a compile-time array. Any plan that "one library"s it into the others is a rewrite of the pack system.

So "one library" decomposes into two separate jobs, and **only one of them should be done**:

- **Job A — one catalogue for the four shipped sets** (#2, #3, #4, #5). Cheap, no behaviour change, genuinely one library.
- **Job B — kits become "sources" of that library too.** Expensive, changes what a kit is, and deletes the one distinction the app's vocabulary was built on. Recommended *against* as a data change; achievable as a **read** change (§4) without touching storage at all.

---

## 2. Why one library is right — and where it stops being right

The argument **for** is strong and you have already made it: five lists, four filter idioms, three search boxes, and a reader has no way to know that "School Kit" (a sticker category), "School Clipart" (a Tools card) and "School Props" (a filter group) are the same 24 files. A person browsing should not have to learn the storage story. One place to look is the correct product.

The argument **against** is narrower and specific: **a kit is not a bag of pieces.** Two things make it a kit, and flattening destroys both.

- **Stacking order.** `AssetPackPanel`'s docblock: *"organised by layer rather than by file name"* — backdrop, then frame, then sticker, then badge. That order *is* the product.
- **Shared geometry.** `kitPlacement.ts`: the frame's clear centre is the backdrop's safe area; the sticker's outline is the frame's ink. A piece placed outside its set is still a valid picture, but it is no longer the thing that was drawn.

Nothing about the 24 clipart pieces, the 77 studio graphics, or the stickers depends on a sibling existing. **So the line is:**

> **One catalogue, one search, one vocabulary — and kits remain a set you enter, with their own order inside it.**

That is not a compromise. It is exactly what the current code does for Stock's search, which flattens kit pieces into results *only under a query* and says why in a comment at `StockArtPanel.tsx:1092`: browsing everything is the kit picker's job.

---

## 3. The safest thing that is also the right thing: the read layer

**Do not move a door, a component or a file.** Add one module and one gate.

### 3a. `src/constants/artLibrary.ts` — a read-only index

One type, one array, one search. It imports the four shipped catalogues and **projects** them into a common shape. It owns no art and stores nothing.

```ts
export type LibraryKind = 'sticker' | 'clipart' | 'graphic';   // what it is
export type LibraryOrigin = 'shipped';                          // how it got here

export interface LibraryEntry {
  uid: string;              // namespaced: 'stk:paw-print', 'clip:clip-corner-navy-gold', 'sg:ocean-waves'
  id: string;               // the catalogue's own id, unchanged
  label: string;
  kind: LibraryKind;
  group: string;            // the existing category / clipart group / StockCategory — unrenamed
  tags: string[];           // derived: name words + group + hint words
  thumbSrc: string;
  fullSrc: string;
  width?: number; height?: number;
  insertAs?: 'page';        // the two grounds/vibe differences that already exist
}

export const ART_LIBRARY: LibraryEntry[];                   // built once, frozen
export function searchLibrary(q: string, kind?: LibraryKind): LibraryEntry[];
```

Three deliberate constraints, and each one is why this is safe:

- **Projection, not migration.** `stickerLibrary`, `schoolClipart` and `sampleGraphics` keep their shapes, their ids and their insert options. Nothing that renders them today is touched, so nothing that renders them today can break. The index is *rebuilt from* them, like `ART_SOURCES` is rebuilt from strings.
- **No kit data.** Kits are not in `ART_LIBRARY`. `listKitPieces()` stays exactly where it is, and the single path that searches both is §4.
- **Ids are namespaced, not reused.** `clip-corner-navy-gold` is a `SchoolClipart` id *and* a `StickerDef` id (registered by the spread at line 655). A flat index has to say which one it is holding; `uid` does, so a later delete or move cannot collide.

### 3b. One insert function, because there are eighteen

Eighteen `addImage(...)` call sites across twelve files. Five of them place a piece from one of these catalogues — and each carries its own placement shape: `schoolClipartInsertOptions` sets `isSticker: false`, the kit's `piecePlacement` sets `locked: true` on a ground, `StockArtPanel` has an `insertAs: 'page'` branch, `StickerLibrary` sets sticker identity.

That is five idioms for "put this art on the page". The index should come with `insertLibraryEntry()` — the one function that answers "what does this piece become", and the thing a *later* door move cannot get wrong. This is the safe half of consolidation: no UI changes, and the fifth idiom cannot be added.

### 3c. The gate that makes consolidation enforceable

`npm run check:art-library` — and it is the reason to do this first rather than last:

| assertion | why |
|---|---|
| every sticker, clipart piece and sample graphic appears exactly once | the index cannot lag a catalogue |
| every `uid` is unique, and namespaced by kind | the `clip-*` collision |
| **every catalogue entry resolves to an existing file** | see §5 — this is not hypothetical |
| every entry with `insertAs: 'page'` is a ground, and every ground has it | the placement contract |
| the index imports the catalogues and imports **no** kit module | the layering in one assertion |
| searching the index returns the same ids as the panel's own filter, for 10 sample queries | the index cannot drift from the panels it mirrors |

Once that gate is green, every later step is a refactor under test. That is what "safest" means here: **make the invariants checkable before you move anything.**

---

## 4. The end state you named, without a rewrite

"One offline image library" is achievable and honest **if the library is a façade, not a merge**:

```
                         ┌─────────────────────────────┐
  shipped art  ─────────▶│  ART_LIBRARY  (index)       │◀───── kits: read-only adapter
  (4 catalogues)          │  + searchLibrary()          │       listKitPieces()
                         │  + insertLibraryEntry()     │       (async, fetched, may be absent)
                         └─────────────────────────────┘
                                      │
                         one picker surface, one search box
                         kits still enter as a set, by layer
```

- **One library, one search box.** The picker shows everything shipped, instantly, and *kits* as a row of sets at the top — not as 57 loose tiles scattered among 630.
- **Kits are a source of the library, not part of the index**, because they are async and may be absent. That is a technical fact, and it happens to preserve the product's one real distinction.
- **Placement goes through one function** (`insertLibraryEntry`), so the kit adapter can supply its own `piecePlacement` result without either path learning the other's numbers.

This is what "one offline image library" should mean in this app: *one place to look, one search, one way to place — with sets preserved as sets.*

---

## 5. Evidence found while writing this plan

Three things in the release-candidate checklist are affected, and one is a live defect:

### 5a. Defect: a template references art that has never existed

`programAndTarpapelTemplates.ts:343`:

```ts
src: art('sg-waves') || stk('stk-sparkle'),
```

Verified by loading the module: **no graphic has id `sg-waves`**, and **no id in `sampleGraphics.ts` begins with `sg-`** at all — the catalogue uses bare ids (`ocean-waves`, `forest-pines`). So `art()` returns `''`, the fallback fires, and the "Conference Graphic" becomes `stk-sparkle` — **"Magic Sparkles", a category-`love` decoration with no natural aspect ratio** — stretched to **688 × 360** with `objectFit: 'cover'`. It renders, so nothing looks broken enough to report. It is not the picture the template intends.

`check:templates` does not catch it — nothing asserts that a template's art id resolves. This is exactly the "final 87-template / 98-page catalogue audit" line on the release checklist, and it is one assertion: **every template image element either has a literal `src` or resolves through a catalogue lookup.** That belongs in `check:art-library`.

### 5b. The three numbers on the checklist, measured

I set out to correct these and was wrong twice; they hold up. Recorded so nobody re-derives them:

| Claimed | Measured on this build |
|---|---|
| 87 templates | **87** ✓ |
| 98 pages | **98** ✓ (summed over `project.pages` across all 87 templates) |
| 107 raster placements | **117** raster, 24 SVG, **59 empty-`src`** — **200 image elements** in total. Close to 107 in spirit; plausibly counted before the placeholder catalogue landed. |
| 780 KiB / 170 KiB budgets | The **gate** is **808 KiB / 176 KiB**, raised in `e6424f5` ("Give the empty picture slot a catalogue…") with the reason written into `check-performance.mjs`: the catalogue is document state and startup did not move. |
| 783.1 KiB / 171.6 KiB measured | Over the user's ceiling, under the gate's. |

The distinction matters, because it is the whole remaining qualification: **the gate is green and the 780/170 ceiling is not.** That exception should be approved or reverted explicitly, with the measured impact, rather than left ambiguous.

The 59 empty-`src` elements are placeholders **by design** — no `src`, and no placeholder metadata on the element; the catalogue matches them by position and name. Not a defect.


### 5c. 59 of the 77 studio graphics are inline SVG

`sampleGraphics.ts` is 1247 lines; **59** of its 77 graphics are `encodeSvg` strings and 18 are file paths. That is why `thumbSrc` is `undefined` for most of them (`RAW_SAMPLE_GRAPHICS.map` only derives a thumb for `./assets/` paths), and why the Studio tab passes `width: 200, height: 200` for them. Relevant to consolidation: **SVG pieces have no natural size and no thumb**, so a unified index has to carry "unknown size" as a first-class case rather than defaulting to a square.

---

## 5d. How to *add* offline assets — three routes, ranked

"How do I add offline assets" has three answers, and they are not close in risk. The deciding question is
**"must every user have it?"** — not "is it a kit".

| | Route | Bundle cost | Cold-load offline | Cost to build | Use for |
|---|---|---|---|---|---|
| **1** | **`public/` file + one catalogue entry** (what School Clipart does) | **0 KiB** | after first view | a line of TypeScript | art that ships with the app |
| **2** | **A built-in pack** (`BUILTIN_PACKS` + manifest + files) | **0 KiB** | after first view | a pack build + a manifest | a *set* with layer structure — backgrounds that pair with frames |
| **3** | **Inline SVG / data URI** (what `stickerLibrary` and 59 studio graphics do) | **counts against 780/170** | **yes, always** | a line of TypeScript | small vector marks that must paint instantly |

**Ranked by safety: 1, then 2, then 3.** That is the opposite of what "through kits?" implies, so:

### Route 1 is safest — and it is the one to use by default

A file in `public/` plus an entry in the catalogue is the least dangerous way to add offline art to this codebase:

- **No budget impact.** The 780 KiB `jsGzip` and 170 KiB `catalogueChunkGzip` ceilings are untouched, because PNGs are not JavaScript. This is the *only* route that cannot reopen the one qualification still open on the release checklist.
- **No new runtime path.** The service worker already caches it (stale-while-revalidate), the catalogue already points at it, and `makeRasterSticker` already exists.
- **No data model.** Nothing to install, nothing to uninstall, no IndexedDB version, no manifest schema, no import UI.
- **It scales further than people expect.** School Clipart is 24 pieces at **5.6 MB** — about 230 kB each — and none of it touches the bundle.

The honest limitation: **not available on a cold first load.** If that ever matters, it is a service-worker precache list question, not a catalogue question.

### Route 2 (kits) is safest for a *set*, and overkill for anything else

A built-in pack is the right shape when the art is **structured**: Story Kit is 9 backdrops, 9 frames, 18 stickers and 3 badges, and `AssetPackPanel` browses it by layer, with `kitPlacement` giving each layer its geometry. You cannot express "this backdrop is the frame's safe area" with a flat catalogue.

But for adding art, a pack costs meaningfully more than Route 1:

- a `manifest.json` with validated fields (`parseManifest` throws on a bad one), a `thumbs/` + `full/` split, and a rebuild step (`npm run pack:storybook`);
- an entry in `BUILTIN_PACKS`, which is a **hardcoded array** — there is no discovery;
- a line in `check:art-sources`, which asserts every built-in manifest exists;
- ~55 pieces of the shipped 57 are in `public/asset-packs/` at **11.8 MB**.

That is worth it for a set you will *sell as a set*. It is not worth it for twelve dividers.

### Route 3 (inline SVG) is the only route that actually costs budget

Worth saying plainly, because it is the one people reach for: **this is the route that can fail the release.** Every data-URI byte is JavaScript. If a batch of art has to be genuinely present before any network round-trip, this is how — but it must be measured against 780/170, and the ceiling is already the open item on the checklist.

**So the answer to "through kits?": no — through `public/` files and a catalogue entry, unless the art is a structured set, in which case a built-in pack.** Kits are the right *shape*, not the cheapest *transport*.

### The gap that matters more than the route

Whichever route you pick, **there is no gate for the route itself**:

- `check:art-sources` proves each `BUILTIN_PACKS` entry has a `manifest.json`. **Nothing proves the manifest's files exist** — I checked all three by hand: 114 references, 0 missing. That is a correct answer that nothing is checking.
- The same gap produced the `sg-waves` defect (§5a): a catalogue id that has never existed, in a template, rendering a fallback nobody notices.
- A third shape of the same gap: the **exact inverse of Route 1** already exists. `stickerLibrary.ts:658` registers each of the 24 clipart pieces as a raster sticker via `makeRasterSticker`. So the same file can arrive **inline in the bundle** or **as a path**, depending on which door you came through, and no gate knows there is one file with two identities.

I suspected that last one was inflating `jsGzip`, and checked: **it is not.** `makeRasterSticker` puts the *path* in `dataUri` (`dataUri: src`, where `src` is `./assets/cliparts/school/x.png`) and wraps it in a ~200-byte `<svg><image href=…>`, so the 24 pieces contribute kilobytes, not megabytes. The bundle is clean here.

It does leave a naming lie worth fixing cheaply: **`dataUri` frequently is not a data URI.** For every raster sticker it is a URL. Any unified index has to answer "are these bytes or a pointer?" — and today the field name answers it wrongly.

---

## 5e. Can we safely add more images to Story Kits?

**Yes — and it is the safest place in the app to add art.** But there are three traps, and one of them I walked into
three times while writing this section. All three are avoidable by *hand*, which is exactly why they should be gates.

### Why it is safe by construction

- **Zero bundle budget.** Kit art lives in `public/asset-packs/` and is fetched, so it cannot move `jsGzip` or
  `catalogueChunkGzip`. This is the one kind of art that cannot reopen the 780/170 qualification.
- **No gate counts the pieces.** `check:art-sources` asserts each built-in manifest *exists* and that pieces exist per
  *layer*; `check:ai-studio` asserts *idea thumbnails* exist and are ≥400 px. Nothing asserts "39 assets" or "+1 is bad".
  Adding is additive by measurement, not by permission.
- **The picker is built for growth.** `AssetPackPanel` derives its layer chips from `present`, filters through
  `filterAssets`, renders **all** matching tiles with `loading="lazy"`, and prefetches `full/` on hover/focus.
  **No cap, no virtualization** — which is fine to roughly 100, then worth revisiting.
- **The home shelf is bounded.** `StoryKitsSection` slices 3 picks per pack and its row scrolls, so more assets do not
  lengthen the page. **But it skips a pack that yields fewer than 3 resolvable URLs — so never remove pieces.**
- **Runtime cost is the manifest only:** 13,985 bytes today, ~17.6 kB for 49 pieces. Fetched on the Story Kits view,
  not at first paint. ~172 kB per asset, so +10 pieces ≈ **+1.7 MB** of static files that no budget measures.

### Trap 1 — the build silently drops what it cannot find, then rewrites the manifest

`build-asset-pack.mjs` `continue`s past any asset whose source PNG is absent, writes a manifest containing only the
pieces it found, and prints `still to generate: <ids>` at the end. So a typo, or a run on a machine that is missing one
source file, **deletes that piece from the pack** — and if a template still points at it, that is a broken image.
Never run `npm run pack:all` to add art; run `npm run pack:storybook`.

### Trap 2 — the builder's version is already behind the shipped pack

| pack | committed manifest | `build-asset-pack.mjs` |
|---|---|---|
| storybook-reading-v1 | **1.4.0** | **1.3.0** ← drift |
| champs-underwater-v1 | 1.0.0 | 1.0.0 |
| champs-cultural-v1 | 1.0.0 | 1.0.0 |

Rebuilding Story Kit as-is would write **1.3.0 over 1.4.0**. Harmless for the cache (the manifest is `no-cache`, and
imported packs key blobs by path), but it makes the version number useless as a record of what shipped. Fix the table to
1.5.0 *as part of* the add.

### Trap 3 — the source art is not in the repo

`.pack-src/` and `.pack-src-eco/` are **gitignored and absent from this checkout**. The published images exist; the
images they were generated from do not. So "add more images" is a two-step job — get the source PNGs onto the machine,
then `npm run pack:storybook` — and the build is not reproducible from a clean clone. That is the real risk to growth,
not the add itself.

### What I got wrong three times, and why it matters

Cheap greps told me three alarming things. All three were false:

| The alarm | Why it was false |
|---|---|
| "12 dead kit ids in the templates" | Most were **element** ids (`bg-wash`, `bg-main`), not asset ids. |
| "3 dead `assetId`s: `sticker-cartoon-boy`, `tree-of-knowledge`…" | `ASSET_ALIASES` and `LOCAL_ART` map them (boy → `sticker-cartoon-boy-reading`). |
| "the template pack ids don't match the manifest ids" | `bg-cozy-reading-nook` looks like a manifest id and is one; `bg-champs-nook` looks the same and is an element id. |

Three false positives in one sitting is the strongest argument in this document for a gate: resolve ids **through the
alias table and the manifest**, not through a regex.

### The 24 pieces that must never be removed

Adding is free; *removing* is what breaks things. 24 of the 39 Story Kit assets are referenced by id from `src/`:
`champsReadingTemplates` (8, via `art:`), `champsTarpapel` (via `assetId`), and **15 from `promptLibraryArt`**, which
`check:ai-studio` reads to assert all 28 AI ideas have a real thumbnail on disk. Change a storybook id and that gate
goes red, which is the good failure. But `champsReadingTemplates.packUri()` builds
`./asset-packs/storybook-reading-v1/full/<id>.webp` **literally** — no catalogue, no null check — so a missing id is a
blank image with no error anywhere.

### The safe procedure

1. Drop `<id>.png` into `.pack-src/`; add the row to `STORYBOOK_ASSETS` (`id`, `label`, `layer`, `tags`, `cutout`).
2. Bump `version` in the **builder table** to `1.5.0` (Trap 2), then `npm run pack:storybook`.
3. Read the output: **no `still to generate:` line**, and the asset count went **up** by exactly what you added.
4. `npm run check` — `check:art-sources` (every idea thumbnail still ships) and `check:ai-studio` (thumbs ≥400 px).
5. Eyeball the picker's new tiles and the `all` chip count.

**The one new gate this needs:** *every `<id>.webp` referenced by `src/` resolves in some manifest's `assets`, through
`ASSET_ALIASES`.* That single assertion would have caught all three false alarms for me — and, unlike the `sg-waves`
defect, it is the difference between "I think this is fine" and "this cannot ship broken".

---

## 6. What is safest — ranked

Ordered by *risk*, not by tidiness. Each row is independently shippable and independently revertable.

| # | Step | Risk | Reversible | Why here |
|---|---|---|---|---|
| 1 | **`artLibrary.ts` + `check:art-library`** (§3a, §3c) | **very low** | delete two files | Projection over existing catalogues. No consumer changes. Catches §5a on day one. |
| 2 | **`insertLibraryEntry()`** and route the five catalogue call sites through it (§3b) | low | one revert | Same output as today; the gate proves it. Removes the fifth idiom. |
| 3 | **Fix the `sg-waves` art id and add the resolve check** (§5a) | **very low** | one line | A live defect; do it whether or not the rest ships. |
| 4 | **One picker surface** over the index, kits as a set row | medium | feature flag / revert | The visible change. Now safe, because 1–2 are green. |
| 5 | **Retire the redundant doors** (Tools ▸ School Clipart, and the Sticker panel's `school-kit` chip only if it is truly redundant) | medium | revert | Last, never first — this is where muscle memory lives. |
| 6 | **Kits into the index as stored data** (Job B) | **high** | no | **Do not do.** It rewrites an installable format to win a tidiness argument. §2. |

**The single safest move that moves toward the end state is row 1.** It changes no behaviour, adds no UI, touches no existing file except `package.json` and the check chain, and it turns "one library" from a proposal into a checked invariant. Everything after it is a refactor under that gate.

---

## 7. Open questions

1. **Does "one library" include the 77 studio graphics?** They are grounds, borders and dividers — not stickers — and `ART_SOURCES.studio` already presents them as the shipped catalogue. Putting them in the index is free; putting them in the *same grid* as stickers is a taste decision I would take separately.
2. **Where does the one picker live?** Today Visuals ▸ Stickers is the closest thing to it, but it is a decorator's surface. If the library is the thing a person uses most, it may deserve its own door rather than being a category chip inside another drawer.
3. **Is `isSticker` still the right flag** once everything is one catalogue? It currently means both "apply a contour" and "this came from the sticker list", and the 24 school pieces deliberately set it `false` while still being sticker *rows*. That double meaning gets worse, not better, with consolidation — worth resolving in row 2.
4. **Is the 780/170 ceiling still the standard?** It is 28 KiB and 6 KiB under `e6424f5`'s deliberate raise. The measured impact is written in `check-performance.mjs`; what is missing is a yes or a no, not evidence.
