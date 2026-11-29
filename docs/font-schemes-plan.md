# Universal font styles

**Status:** shipped · rev 1 · 2026-11-26
**Code:** `src/constants/fontSchemes.ts`, `src/utils/fontCustomization.ts`, `src/context/PublisherContext.tsx` (`setFontScheme`, `applyTypographyUniversally`), `src/components/workspace/DesignerBrandPanel.tsx`, `src/components/sidebar/PropertiesPanel.tsx`
**Gate:** `npm run check:fonts` (71 checks)

---

## The problem

Colour was a solved problem: a document names a scheme, every element names a slot in it, and one call rewrites
the page coherently. Type had no equivalent. A certificate carries four different jobs — an Old English header,
a script recipient name, a serif title, body prose and 10 px tracked fine print — and the model knew none of
them. "Restyle all with this style" existed as a `textStyleId` tag, but nothing could answer *which other boxes
are doing this same job*.

So the feature is two halves, and the second only exists because of the first:

1. **Roles.** Every text element is `display`, `script`, `body`, `meta` or `fixed`.
2. **Operations over roles.** A scheme (four families, one click) and a universal restyle (one box's type
   spread to its peers).

## Decisions

| Decision | Why |
| --- | --- |
| A scheme is **four** families, not one | A document that sets its titles, names, prose and captions in one face has no hierarchy. Four is the smallest number that produces one. |
| Roles are **inferred**, `fontRole` only overrides | Nobody is going to tag fifty boxes before trying a font. The inference has to be good enough that the override is a correction, not a chore. |
| `fixed` covers **the Old English face and anything locked** | The DepEd certificate header is the one piece of type in this app that must never move. Encoding it as a *role* rather than a list of ids in a component means every future operation inherits the protection for free. |
| **Include DepEd / Fixed Headers starts unchecked** | A checkbox that is pre-ticked is a checkbox nobody reads. The safe state is the default state. |
| `locked` is never restyled, **even when the box is ticked** | Two different promises, and the stronger one wins. `includeFixed` grants permission over *roles*; a lock is permission over the element. |
| Every changed box is **refitted** (`fitTextToBox`) | A wider face in an unchanged box clips. The fitter only ever brings the size down, so a swap cannot grow a heading into its neighbour. |
| Refit is an **estimate**, run synchronously | The blueprints' fitter is arithmetic over the string, not a DOM measurement, so the commit does not have to wait for webfont load to lay out correctly. Faces are still fetched before the commit so the next paint is real, not four fallbacks that re-flow. |
| **One commit** per action | Same as `setColorScheme`: one swap, one `Ctrl+Z`. A document-wide font change is one decision. |
| Colour is copied in `full-style` **except on word art** | Word art's colour is its paint, not a type setting; repainting it is not what "copy this style" means. |
| Scope is `'all' \| 'active'`, default `'all'` | Matches `applyBrandKit`'s vocabulary and the expectation that a scheme is a document decision. Masters follow the document scope and never a page scope. |

### The eight schemes

| id | Name | Display | Script | Body | Meta |
| --- | --- | --- | --- | --- | --- |
| `deped-prestige` | DepEd Prestige | Playfair Display | Kaushan Script | Plus Jakarta Sans | Plus Jakarta Sans |
| `k3-classroom` | K–3 Classroom | Fredoka | Baloo 2 | Nunito | Nunito |
| `modern-studio` | Modern Studio | Montserrat | Pacifico | Plus Jakarta Sans | Inter |
| `editorial-serif` | Editorial Serif | Cormorant Garamond | Dancing Script | Lora | Montserrat |
| `bold-impact` | Bold Poster | Oswald | Permanent Marker | Inter | Montserrat |
| `classic-academic` | Classic Academic | Merriweather | Kaushan Script | Open Sans | Open Sans |
| `playful-comic` | Playful Pop | Lilita One | Chewy | Quicksand | Nunito |
| `swiss-minimal` | Swiss Minimal | Space Grotesk | Space Grotesk | Inter | Inter |

Every family is a `GOOGLE_FONTS_CATALOG` entry; the check holds that line, so a scheme can never reference a face
the picker does not know. Faces outside `index.html` are fetched on apply.

### Role inference, in order

1. explicit `fontRole`
2. `UnifrakturMaguntia` or `locked` → `fixed`
3. `textStyleId` `title`/`h1`/`h2`/`h3` → `display`; `caption` → `meta`; `body`/`quote` → `body`
4. a script face (Kaushan, Dancing, Pacifico, Lobster, Baloo 2, Patrick Hand) at ≥ 28 px → `script`
5. word art, or ≥ 26 px → `display`
6. ≤ 12 px with letter-spacing ≥ 1 → `meta`
7. otherwise `body`

## What the UI does

- **Brand ▸ Schemes ▸ Font Styles** — eight preset cards, each previewing its own `Aa` in its display face and its
  body family beneath the name, with a ring on the applied one. Below them, **Custom Universal Fonts**: four
  pickers, a This Page / All Pages toggle, **Include DepEd / Fixed Headers** (unchecked), and **Apply Custom Fonts**.
  The custom voice is stored on the project as `customFontScheme`.
- **Properties ▸ Typography ▸ Universal** — a subtle `Role: Display` label (the working of the inference, visible)
  and **Apply to All…**, whose three actions are font-only across pages, font-only on this page, and the full face
  across pages. The trigger disables itself for `fixed` and locked selections, because there is nothing honest to
  offer.

> Note on the original brief: it named `src/components/ribbon/PageDesignTab.tsx` as the home for a **Fonts** dropdown
> beside **Schemes**. The ribbon was retired in the Designer migration, and the Schemes control now lives in the Brand
> drawer — so the Fonts surface sits beside it there. Nothing was rebuilt in a deleted file.

## Verification

Provable here, without a browser:

| Claim | Check |
| --- | --- |
| Old English survives a document-wide scheme; `includeFixed` is the only way in | `the fixed face survives a scheme`, `includeFixed restyles the fixed header` |
| Locked text is never restyled, even with the box ticked | `locked text survives a scheme`, `includeFixed still never unlocks locked text` |
| Recipient names follow `script`, titles follow `display`, captions `meta`, prose `body` | `script names take the script family` and its neighbours |
| Masters and every page are in scope; a page-scoped swap leaves them | `the master page is in scope`, `a page-scoped scheme skips masters` |
| No clipping: boxes are refitted, never enlarged, floor honoured | `an over-wide editorial face is refitted, not clipped`, `refit never enlarges type`, `refit never goes below the floor` |
| One commit per swap | By construction: both actions call `commitProject` once and never `updateElement` — the same shape as `setColorScheme`, which is already the app's one-Undo-step pattern. |
| Same-role matching, `font-only` vs `full-style`, word art unpainted, locked skipped | the universal-restyle block |
| No mutation of the input project | `the input project is not mutated` (both operations) |

**Not provable here:** the click-through of the brief's acceptance script — open a DepEd certificate, run a scheme,
peek under the header, press `Ctrl+Z` then `Ctrl+Y`. There is no browser in this sandbox. The behaviour those
keypresses exercise is the checked behaviour above (fixed protection, role mapping, refit, one commit); the key
handling itself is the pre-existing, already-shipped history path.

## Not done, on purpose

- **Per-page font schemes.** A scheme is a document decision, like colour.
- **Font schemes in brand kits.** Kits carry `headingFont`/`bodyFont`; folding four roles into them would be a
  second, quieter role system. If it happens, kits should *reference* a scheme id.
- **Migrating existing documents.** No file changes: `fontRole` and `fontScheme` are optional, and inference handles
  every document that predates this file.
