# Stock vs Kits

**Status:** built. `npm run check:art-sources` (26) holds the vocabulary and the claims it makes; the copy in five
components now reads from one module.

## The ask

*Clarify stocks vs kits.* The app had four drawers that hand you art, and nothing said how they differ. The words used
were "Stock", "Stock Art & Clipart", "Story Kit", "Story Kits", "art packs", "asset packs", "Built-in", "School
Clipart", and "Visuals" — nine names for three ideas, spread over six surfaces.

## What was actually wrong

It was not a naming problem. It was that no surface stated the **distinction**, so every surface invented a way to
describe its own drawer instead:

| Surface | Said | What that tells a reader |
| --- | --- | --- |
| Rail tab | `Stock` | that there is art somewhere |
| Stock drawer | `Stock Art & Clipart` · *Unified search across 9 sources* | how the drawer works, not what it is for |
| Stock tab | `Built-in` | how it is bundled |
| Tools card | `Story Kit` · *Backdrops, frames, stickers* | the kit's inventory, as if that were the difference |
| Home shelf | *Asset packs for backdrops, frames and stickers* | a fourth phrasing of the same inventory |
| Visuals | shapes, decoration, stickers, scenes | a third overlapping catalogue, unlabelled |

So the reader's real question — *I need a bunting; which drawer is that in?* — had no answer anywhere, and the two
drawers most likely to contain one (`Stock`, `Story Kit`) both described themselves in terms of what they contain.

## The rule

Three questions, asked in this order. The answers are the three families, and they are exhaustive:

1. **Was it drawn to go with something else?** → **Story Kit**.
   A *set*: a backdrop, the frames cut for it, the stickers drawn over it, badges that match. The pieces are only right
   together — the frame's clear centre is the backdrop's safe area. So a kit arrives as a unit, installs once, works
   offline, and is browsed **by layer** in stacking order (backdrop → frame → sticker → badge).
2. **Is it one piece, found by asking for it?** → **Stock**.
   Standalone art with no set and no shared geometry: a photo of a rice field, an icon of a microscope, a museum
   painting. The only way to find one among thousands is to search, so the drawer is a search box over nine libraries
   with licence and source filters.
3. **Is it the small catalogue we ship?** → **Studio graphics**.
   Hand-checked and fixed: stationery grounds, certificate borders, dividers, the 24-piece school clipart set. Small
   enough to show in context, so it is offered *where it is used* — Visuals for shapes and decoration, Tools ▸ School
   Clipart for the set — and it also appears in Stock under a **Studio** tab, so a search for "border" does not send
   anyone to another drawer.

**Brand Kits are not in this family.** A brand kit ships no art; it is a recipe (colours, faces, a logo) applied to art
you already chose. That is why it lives under Brand.

Two consequences worth stating, because they look like inconsistencies and are not:

- **The shipped catalogue appears in two places.** In Visuals it is decoration to add while composing; in Stock it is
  an answer to a search. Same artwork, two errands — and the Studio tab is named so nobody mistakes it for a tenth
  library.
- **Shipped results appear in `All`.** A shipped border is usually a better answer to "border" than anything the
  network returns, so it sits in the mixed view with its source label like every other result. Filing by provenance
  instead of usefulness would be the tidier-looking wrong answer.

## Is a kit "built-in"?

No — and the question found a false promise in the copy this change had just written.

There are **three kits in the build** (`Story Kit`, `Underwater Reading Reef`, `Local Cultural Motifs`), living in
`public/asset-packs/` and listed by `BUILTIN_PACKS`. They are not installed anywhere: they are fetched, through the
same manifest reader as an imported `.zip`. So "built-in" is true of them in one sense — they come with the app — and
false in the sense the word usually carries, that they are a distinct kind of thing from an imported kit. The store
resolves both through one code path; what a kit *is* has nothing to do with where it came from.

The copy said **"installed and offline"**, and both halves were wrong:

| said | actually |
| --- | --- |
| *installed* | three of them ship in the build and are never installed — only an imported `.zip` is |
| *offline* | a shipped kit's artwork is fetched; it is only in the service worker's cache once a piece has been viewed, and its manifest is explicitly `no-cache` |

So the two origins are now named, in `artSources.ts`, with neither called "built-in" in copy:

- **`included`** — in the build. Nothing to do, cannot be removed, comes back with the app.
- **`imported`** — a `.zip` this device installed. Stored in IndexedDB, removable, gone if site data is cleared.

Both words come from `kitOriginLabel()`, so the drawer's header and Home's shelf cannot disagree. The one offline
claim left is the true one: an imported pack keeps working without a connection, and clearing site data removes it —
which is the thing a reader needs before deleting a pack to save space.

**This is the answer to "should kits be considered built in?"** They are *included*, which is a stronger and more
honest word than *built-in*: it says where they came from without claiming they are a separate species. The family
(what the art is for) and the origin (where this copy came from) are two different questions, and conflating them is
what produced the false sentence.

## Do zipped kits show up in Stock's search?

They did not — and neither did the included ones. Stock's search model was the studio catalogue plus nine network
libraries; `All` mixed only those. A kit's pieces were reachable exclusively through the Kit drawer, by layer, one kit at
a time, which meant a reader who typed "sea" into Stock was told there was no sea on their machine while three sea
backdrops sat in an installed pack.

**Zipped is an origin, not a hiding place.** Both origins go through `listAssetPacks`, so both are indexed:

| | before | after |
| --- | --- | --- |
| Kits tab | — | **Kits** (`listAssetPacks` → every piece, filtered by `matchesPieceQuery`) |
| `All` view | studio + 9 libraries | + kit pieces **when there is a query** |
| Placing a piece | by layer, in the Kit drawer only | by layer, from either surface |

Three decisions worth stating:

- **Kits join `All` only for a search.** Browsing everything is the Kit drawer's job; 57 extra tiles in the empty-query
  grid would bury the studio catalogue behind art that already has a drawer of its own.
- **The tile carries the layer.** `Under the Sea · backdrop` — because the same drawing can be a sticker on one page and
  a border on another, and the picture does not say which.
- **No die-cut-sticker shortcut on a kit piece.** That button overrides the element's role; a kit piece's layer is the
  whole point of it arriving correctly.

### One placement function, because two drift

The Kit drawer had thirty lines computing where a piece lands. Fine while it was the only door. With a second door, a
frame picked by layer would be page-wide and the same frame found by typing would be a 220 px chip — the same drawing,
two results. So the rules moved to **`utils/kitPlacement.ts`**, a pure function with no DOM, called by both panels:

| layer | x / y | size | fit | z |
| --- | --- | --- | --- | --- |
| backdrop | 0, 0 | the page | cover | **0** — behind everything, locked |
| frame, `fit: 'page'` | 0, 0 | the page | **fill** — a frame inset from the edge is not a frame | 20 |
| frame, strip | hugging its slot | spans the edge | contain | 20 |
| sticker / badge | centred | ≤ 260 / ≤ 180 | contain | 20 |

Every piece also arrives *pristine*: no placeholder plate, crop, zoom or border, because those defaults belong to images
the reader is framing, and a kit piece was drawn right.

**The gate found a real bug while being written.** A strip's orientation came from its `slot`. But in the shipped kits
the two disagree: *Hanging Canopy Leaves* is 1024 × 408 (a horizontal garland) and declares `slot: 'top'`; *Side Ivy
Border* is 244 × 1024 and declares `slot: 'left'`. Asking for a side border in `check:art-sources` returned a **2819 px**
wide strip on a 794 px page. Orientation now comes from the artwork's own ratio and `slot` decides only which edge it
hugs — and both dimensions are clamped to the page, because a frame that leaves the paper is not a frame.

## Where the copy lives

`src/constants/artSources.ts` — one record per family, with `label` (what the drawer is called), `hint` (the card's
two-word slot), `blurb` (the drawer's sentence) and `question` (the phrase a reader would use). `ART_SOURCE_DOORS` adds
where each family is reached from, so a later move has one place to correct rather than a comment in three components.

Every surface now reads from it:

| Surface | Reads | Shows |
| --- | --- | --- |
| Tools card | `kit.label`, `kit.hint` | **Story Kit** · *A set that matches* |
| Tools drawer intro | `kit.label`, `stock.label` | the one sentence that separates the two libraries in the list |
| Home ▸ Story Kits | `kit.blurb` | the same sentence as the drawer |
| Rail ▸ Stock | `stock.label`, `stock.hint` | **Stock** · *One piece, searched* (plus the library count, outside the drawer) |
| Stock tab + result labels | `studio.label` | **Studio**, not `Built-in` |
| School Clipart card | — | *Part of Studio graphics, not a kit* |

## Why a gate

This is copy, and copy rots by being re-typed. The failure mode is not a crash: it is a card quietly saying "Art packs"
again while the drawer says "A set that matches", and the reader being back where they started. `check:art-sources`
therefore holds three things:

1. **The model still says the distinction** — a kit is defined by matching, stock by being searched, studio by being
   small; each family answers a question ending in `?`; Brand Kits are explicitly excluded and the brand family has not
   crept in.
2. **Every surface reads the model** — and none of the old strings survive in JSX (comments may quote them; code may
   not).
3. **The claims are true** — nine libraries really are searched; the built-in kits really are listed in the build (and
   their manifests exist on disk); both origins really do share one code path; a kit really is ordered backdrop →
   frame → sticker → badge; the studio catalogue really is dozens, not thousands. And the copy no longer says
   "offline", because a shipped kit's artwork is not offline until it has been fetched.

Eight mutations were reverted into the tree and each failed by name: the inventory hint returning to the card, the
source count returning as Stock's subtitle, the Studio tab being renamed back to `Built-in`, the "installed and
offline" claim returning to the model, Home's shelf re-typing the origin badge, slot-only strip orientation (the
overflow bug), a ground that is neither behind nor locked, and a kit branch made unreachable with `if (false && …)` —
that last one is why the gate now asserts the branch is *reachable*, not merely that its text exists.

## Not done, and why

- **Merging Stock and Story Kit into one drawer.** They share a surface, not a job: a search wants a query and paging,
  a kit wants layers and a pack switcher. A merged drawer would be two modes behind one title, which is the confusion
  this change is trying to end.
- **Putting the whole studio catalogue in Stock.** It is offered where it is used because it is small; a hundred more
  results in `All` would bury the network sources behind the ones that were already on the page.
- **Renaming `School Clipart`.** It is a folder name teacher-facing copy can keep: the card now says what it *is* (part
  of Studio graphics) without asking anyone to relearn where it lives.
