# Can Story Kit and School Clipart be combined?

Studied answer: **yes in one place, no in one list — and the place already exists.**

This is a plan, not a change. Nothing in `src/` was touched. Written against `04314c2`.

---

## 0. What "combined" could mean

Four different products would each be called "combining them", and they have very different costs:

| # | Reading | Cost | Verdict |
|---|---|---|---|
| A | One **drawer** that shows both | small | **do it** |
| B | One **flat list/tab** that mixes both catalogues | medium | **no** — §3 |
| C | One **card in Tools** with one way in | small | part of A |
| D | Merge the two **data models** (kit pieces become Studio graphics, or vice versa) | large, wrong | **no** — §4 |

The recommendation is A + C. B and D are argued down below, because both look obviously right from a screenshot and are wrong in this codebase specifically.

---

## 1. What exists today

Four surfaces, three of them already share one catalogue, and nothing says so.

| Surface | Shows | How you browse | Files |
|---|---|---|---|
| **Tools ▸ Story Kit** | installed + included kits | by kit, then by **layer** (backdrop → frame → sticker → badge) | `AssetPackPanel.tsx` |
| **Tools ▸ School Clipart** | the 24 studio pieces | by **group** (corners, side, ribbons, dividers, seals, props) | `SchoolClipartPanel.tsx`, `constants/schoolClipart.ts` |
| **Visuals ▸ Stickers** (and the floating sticker menu) | everything: vibe packs, certificates, *and the School Kit* | 16 **category** chips; `school-kit` is one of them, with the six groups as a second row | `StickerLibrary.tsx` |
| **Rail ▸ Stock** | network libraries **+ kit pieces**, only under a query | source row: All · Photos · Kits · … | `StockArtPanel.tsx` |

The load-bearing fact: **the 24 School Clipart pieces are already inside the sticker catalogue.** `stickerLibrary.ts` line 655 spreads `SCHOOL_CLIPART.map(...)` into `STICKER_CATALOG` with `category: 'school-kit'` and `subcategory: item.group`. The Sticker panel already filters them, searches them, and inserts them.

So the architecture already did the combining — at the **catalogue** level. What is duplicated is the **door**: two cards, two panels, two search boxes, two filter idioms, for one set of 24 files.

---

## 2. A — one Tools card, one drawer, two modes

### 2a. The card

Nine `ToolBanner`s sit in `SidebarTools.tsx` (five modal jobs, two in-place libraries, plus Brand Kit and one more). The two libraries both open a full-sidebar view with an `ArrowLeft` back to Tools. They are the *only* two that behave that way, which is why the split is invisible to a reader: two cards that both replace the drawer look like two unrelated tools.

Collapse them into one card, **Studio graphics**, that opens one library with two tabs:

```
Tools
├─ AI Image Generator        (modal)
├─ Backdrop Studio           (modal)
├─ Collage Maker             (modal)
├─ Tarpapel Printer          (modal)
├─ Merge & Print             (modal)
├─ Story Kits & School Clipart   ← one card
└─ Brand Kit
```

That is 9 cards → 8, and it is the *only* merge in this file that does not invent a new product. The card's hint has to carry both halves, because a reader scanning Tools needs to know the 24 pieces are in there:

> `title="Story Kits & School Clipart"` · `hint="Sets that match · 24 school pieces"`

The title is 27 characters against `AI Image Generator`'s 18, in a 72 px card with a 58 px art column. It **will** truncate at the 336 px drawer width. Two options, and I would take the second:

- shorten to *Story Kits & Clipart* (21 chars) — drops the word that names the source family;
- keep the full title on the card's `title`/tooltip and let the **hint** carry the length: `hint="Sets · school clipart"`. §2e of `docs/plans/ai-image-generator-chrome.md` already decided this question for the AI card — "a title is not a datum, do not shorten the name to make a card fit" — and the same answer applies.

### 2b. The drawer

One panel, two tabs, **different filter idiom per tab**, because the two catalogues are browsed differently and pretending otherwise makes both worse:

```
┌ Story Kits │ School Clipart ┐        ← tabs, like Stock's source row
│ [ Kit ▾ ]  [search…]        │        ← Story Kit tab: pick a kit, then a layer
│ Backdrops · Frames ·        │        ←   the layer row from AssetPackPanel
│ Stickers · Badges            │
└──────────────────────────────┘

┌ Story Kits │ School Clipart ┐
│ [search…]                   │        ← School Clart tab: search + six groups
│ Corners · Side · Ribbons ·  │
│ Dividers · Seals · Props    │
└──────────────────────────────┘
```

The public props of both panels stay as they are (`AssetPackPanel` takes no props; `SchoolClipartPanel` takes `{ embedded?: boolean }`), so this is a **new parent** that mounts one or the other, not an edit inside either. That matters for the gates in §5: neither panel's internals change, so no existing assertion about their behaviour needs rewriting.

### 2c. The seam that makes this cheap

`SchoolClipartPanel` is already `embedded`-aware — Tools mounts it as `<SchoolClipartPanel embedded />` inside a wrapper that draws the back arrow. The new drawer supplies its own tab row and mounts both children the same way. The `ArrowLeft` moves up to the combined drawer, once, instead of being duplicated in two `view ===` branches.

---

## 3. B — one flat list — no

The tempting version is a single tab: every kit piece and all 24 studio pieces in one grid, one search box. It is wrong here for a reason that is written down in two places already.

`AssetPackPanel`'s own docblock: *"A pack is a set of pieces that were drawn to be used together … so the picker is organised by **layer** rather than by file name."* A kit is browsed in **stacking order** — you put the backdrop down, then the frame, then the stickers — and that order is the whole product. A flat grid throws it away: the frame and the backdrop end up as two unrelated tiles, and the thing that made them a kit is exactly what the grid does not show.

`kitPlacement.ts` makes the same point from the other side: placement depends on the layer (backdrop → page size at 0,0, z0, locked; frame → one edge, orientation from the artwork; sticker ≤ 260). A mixed grid is fine because placement is per-piece — that part works. It is **browsing** that breaks, not inserting.

There is one case where the flat view is right, and it already exists: **search**. `StockArtPanel` flattens kit pieces into `source: 'kits'` tiles, but only under a query — line 1092 spells out why: *"Kits join the mixed view only for a search. Browsing everything is Story Kit's job, and 57 extra tiles in the All view would…"*. That is the correct shape, and the combined drawer must not contradict it.

**So the rule the combined drawer has to keep:** browsing is per-family, searching is cross-family. The School Clipart tab gets a search box over its 24; the Story Kit tab keeps the kit picker plus its own search; and neither pretends to search the other. If a cross-family search is ever wanted, `Stock` already is it.

---

## 4. D — merging the data models — no

The two catalogues look mergeable because both end in `addImage(src, options)`. They are not.

| | Story Kit pieces | School Clipart |
|---|---|---|
| Where the data lives | a **manifest JSON** per kit, fetched at runtime, listed through `assetStore.ts` | a **TypeScript array** compiled into the bundle |
| Origin | `included` (in `public/asset-packs/`) or `imported` (a `.zip` in IndexedDB) | always in the build |
| Can be removed | yes, if imported | no |
| Grouping | `layer`: backdrop / frame / sticker / badge | `group`: corners / side / ribbons / dividers / seals / props |
| Placement | `piecePlacement()` — layer decides geometry | `schoolClipartInsertOptions()` — art decides size, `isSticker: false` always |
| Size | varies by layer | `insertWidth` fixed per piece |
| Offline | only once a piece has been viewed (manifest is `no-cache`) | always |

Forcing one model means either making the 24 studio pieces importable (they are not — they ship) or making imported kits compile-time constants (they cannot — they are user data). The `artSources.ts` model exists precisely to keep these apart: **kit = "does it have to match something?"**, **studio = "is it already drawn for this?"**. Merging the storage would delete the distinction the vocabulary was built on, and `check:art-sources` (57 checks) is written against it — §1 of that gate asserts the vocabulary lives in one module and every surface reads it.

**What should be merged is the *door*, not the *data*.** A reader should not have to learn two storage stories to find 24 files.

---

## 5. What has to move

| Gate | Count today | Change |
|---|---|---|
| `check:art-sources` | 57 | §5 `ART_SOURCE_DOORS.studio` currently reads *"Rail ▸ Visuals (shapes, decoration, stickers) · Tools ▸ School Clipart"*. It becomes the combined drawer, and the door list must name it once, not twice. No count change if the string is edited in place; +1 if the gate asserts the old two-card layout is gone. |
| `check:affordances` | 66 rows / 96 | the `story-kits` row (`SidebarTools.tsx · AssetPackPanel`) and the `school-clipart` row (`SidebarTools.tsx · SchoolClipartPanel`) both still resolve if the components are mounted by a new parent — but their `surface` strings say "Tools drawer" and the note says *"Three doors, one catalogue"*. That note becomes **two** doors (combined drawer + Visuals ▸ Stickers), and the row count stays 66 unless a row is retired. |
| `check:art-sources` §2 | — | the eight "every surface reads the model" checks are about drawer copy; the combined drawer's tab labels must come from `ART_SOURCES`, not be typed again. This is the one *new* assertion worth adding: the tab labelled **Story Kits** and the copy `ART_SOURCES.kit.label` are the same string. |
| `check:perf` | 123 | no change — the same two components are in the same chunk; the new parent is a tab row. |
| `check:modals` | 98 | no change — Tools cards are not modals. |
| `docs/sidebar-ia-plan.md` | — | §3's responsibility matrix gains a row; `Story Kit` and `School Clipart` collapse into one line. |
| `docs/plans/offline-art-tool.md`-style precedent | — | the two prior tool plans both shipped a card + chrome change together; this is the same shape. |

**What must not be deleted:** the Sticker panel's `school-kit` category chip. It is the third door, it is where a reader finds the 24 pieces *while decorating*, and `check:affordances`' `stickers` row asserts the catalogue is one `STICKER_CATALOG`. Removing it to "avoid duplication" would break the one surface that needs no drawer at all.

---

## 6. Risks

1. **Two doors become one, and the one that leaves is somebody's muscle memory.** `Tools ▸ School Clipart` is referenced by name in `ART_SOURCE_DOORS`, in the affordance note, and in `docs/sidebar-ia-plan.md`. A single card means the words "School Clipart" appear only as a **tab**, inside a drawer called something else. Mitigation: the tab label stays exactly `School Clipart`, the card hint names it, and Stock's search still finds the pieces by typing — three signposts for one move.
2. **The drawer becomes two drawers wearing a tab.** If the two tabs have nothing in common, the tab row is a filing cabinet with one folder each. They do have something in common — *art you place, offline, from a fixed set* — but the tabs must not be the only thing that says so: the drawer needs one shared header line, from `ART_SOURCES`, that covers both.
3. **The 24 pieces are `isSticker: false` and the kit stickers are stickers.** In one drawer, two visibly different rendering contracts sit one tab apart. That is correct (§4) and it is worth one sentence in the drawer, not a merge.
4. **A tab row inside a 296 px drawer** is tight: `Story Kits │ School Clipart` at 11 px is ~200 px with padding — it fits, but only at full drawer width, and the drawer has a compact mode. Check `drawerWidthClass` for the Tools pane before choosing the labels.

---

## 7. Recommendation

**Yes — combine the door, keep the catalogues.**

Three steps, in this order, because the first is free and the third is the one that could be argued against:

1. **Rename, do not move.** Change the two Tools cards' hints so both say what the other one is (`Story Kit` → *"Sets that match · stickers and frames"*, `School Clipart` → *"24 school pieces · also under Visuals ▸ Stickers"*). Zero code, and it tests whether the split actually confuses anyone before spending a drawer on it.
2. **Collapse to one card and one drawer with two tabs** (§2). This is the real answer to the question asked, and it is cheap: no panel internals change, no data model changes, one new parent component.
3. **Only if step 2 still leaves people lost**, add the cross-family search — and that is `Stock`, not a fifth mode.

Do **not** flatten the two catalogues into one list (§3), and do **not** unify their storage (§4). Those are the two ways this refactor goes wrong, and both look like simplifications from the outside.

---

## 8. Open questions

1. **Does the combined card keep the name "Story Kit"?** It is the more recognisable of the two, but it names only half of what the drawer now holds. `Studio graphics` is the vocabulary the app already uses for the 24 pieces and is wrong for kits. My answer: **Story Kits & School Clipart** on the card, truncated freely, with the tab row doing the disambiguating.
2. **Does School Clipart get a place in Stock's source row?** Today the 24 pieces are reachable only by typing (the `Studio` tab). If they are now one tab inside one drawer, is a `Clipart` source chip in Stock a third door or the fix for the missing one? I would leave Stock alone until step 1 has been live.
3. **Should the layer row survive when a kit has only one layer?** Three of the four shipped kits have 3–4 layers, so the row is never trivial today — but an imported kit with only stickers would show a one-item filter row. That is an existing bug in `AssetPackPanel`, not one this plan introduces, and `layers` already computes only the present layers.
