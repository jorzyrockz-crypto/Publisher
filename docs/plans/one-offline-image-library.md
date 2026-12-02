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
| 3 | **School Clipart** (`schoolClipart.ts`) | TypeScript array of **paths** → `public/assets/cliparts/school/*.png` | 24 | always | no |
| 4 | **Studio graphics** (`sampleGraphics.ts`) | TypeScript array, mostly **inline SVG** + some rasters | 77 | always | no |
| 5 | **Vibe Pack stickers** | `vibePackIds` inside #2 | ⊆ #2 | always | no |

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
