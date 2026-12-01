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
3. **The claims are true** — nine libraries really are searched; a kit really does install for offline use and really
   is ordered backdrop → frame → sticker → badge; the studio catalogue really is dozens, not thousands.

Three mutations were reverted into the tree and each failed by name: the inventory hint returning to the card, the
source count returning as Stock's subtitle, and the Studio tab being renamed back to `Built-in`.

## Not done, and why

- **Merging Stock and Story Kit into one drawer.** They share a surface, not a job: a search wants a query and paging,
  a kit wants layers and a pack switcher. A merged drawer would be two modes behind one title, which is the confusion
  this change is trying to end.
- **Putting the whole studio catalogue in Stock.** It is offered where it is used because it is small; a hundred more
  results in `All` would bury the network sources behind the ones that were already on the page.
- **Renaming `School Clipart`.** It is a folder name teacher-facing copy can keep: the card now says what it *is* (part
  of Studio graphics) without asking anyone to relearn where it lives.
