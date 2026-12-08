# Theme links: which colours follow the colour scheme

**The ask:** switching a document's colour scheme should recolour the colours that came from the scheme, and leave
alone every colour a person chose. No questions, no dialogs, no "would you like to keep…" prompt — one rule,
applied everywhere, decided by where the colour came from.

Written against `8b8fc1d`. This one is built, not proposed: `src/utils/themeLinks.ts`, the Theme group in
`SmartPalette`, and `scripts/check-theme.mjs` are the implementation, and `npm run check:theme` holds it.

---

## 1. The state before

Every field is a raw hex — `ShapeElement.fillColor`, `TableElement.headerBg`, `page.backgroundPattern.color`. A
scheme switch therefore had to *guess* which hexes were "the scheme's". `setColorScheme` guessed by building a pool
of every scheme's `primary`, `secondary`, `accent` and `light`, and rewriting any element whose colour appeared in
it. Three defects came out of that single sentence:

| # | defect | what a teacher saw |
|---|---|---|
| 1 | the pool held **every** scheme's roles, not the document's | a hand-picked amber that is Neon's accent was rewritten by a scheme switch it had nothing to do with |
| 2 | tables were **overwritten outright** — `headerBg`, `altRowBg`, `borderColor` were set to the new scheme's colours with no test at all | a `TABLE_THEMES` preset, chosen on purpose, was destroyed by changing the scheme |
| 3 | the page was **never reached** — `backgroundColor`, `backgroundGradient`, `backgroundPattern.color` were not in the code path | the document recoloured but the paper stayed on the old palette, and theming the pattern ink was impossible |

There is no repair that keeps guessing: the information needed ("was this hex the theme's, or the user's?") is not
in a hex. It had to be recorded.

## 2. The model — Architecture A, raw hex plus a recorded decision

**A: keep the hex, add a link.** The alternative, Architecture B, replaced stored hexes with token references
(`"primary"` in the field, resolved at paint). It is a cleaner model and a much larger change: every renderer, the
PNG/PDF exporter, the template constants, the brand-kit rebrand and twelve gates read those strings as colours, and
each one would need a resolver or would silently paint nothing.

So the stored value stays a hex and the decision is written beside it:

```ts
interface BaseElement {
  fillColor: string;          // unchanged: what to paint, today
  themeLinks?: Partial<Record<ThemeField, ThemeRole>>;   // new: what it is following
}
```

```ts
type ThemeRole = 'primary' | 'secondary' | 'accent' | 'dark' | 'light' | 'background';
// { fillColor: 'primary', strokeColor: 'accent' }
```

* **A field in the map is themed.** A scheme switch rewrites it to the new role's colour.
* **A field not in the map is bespoke.** Its hex is the user's; no switch will touch it, ever.
* **The map is sparse and optional.** A document that has no `themeLinks` anywhere is byte-for-byte the document
  it was, and still opens, exports and prints identically. Nothing that reads a colour had to change.

`Page` gets the same map, with page-only names (`pageBackground`, `gradientColor1`, `gradientColor2`,
`patternColor`) so a page's link can never be confused with a text box's `backgroundColor` on the next sheet over.

## 3. The rule, and why the pick's origin decides it

> **A pick from the Theme group links the field. Any other pick unlinks it.**

Six surfaces used to reach the same three fields and each did something slightly different. One rule, enforced in
one place, is the only version of this that can be explained in a sentence — and therefore the only one that
survives contact with a teacher who is not reading the documentation.

The rule is enforced in `updateElement`, not at twelve call sites:

```ts
updateElement(id, { fillColor: hex, themeField: 'fillColor', themeRole: role })
//                                    ^ the field         ^ set when the pick came from the Theme group
```

* a `themeRole` → `withLink(map, field, role)`, so the field follows that role from now on;
* no `themeRole` → `withoutLink(map, field)`, so it follows nothing;
* no `themeField` → the write is not a colour pick (a move, a resize, a text edit) and the map is untouched.

The role travels **in the patch** rather than as a fourth argument because a colour pick is often also a geometry
write — a stroke colour brings a two-pixel stroke, a rim colour brings a rim — and the two must stay one write, and
therefore **one Undo step**.

Nothing prompts, because there is nothing to ask: the origin of the pick already answered the question.

## 4. The Theme group

`ColourControlPanel`'s Suggestions now opens with a group the document's own scheme supplies, built in
`buildSmartPalettes` from the active `ColorScheme`:

1. six roles — Primary, Secondary, Accent, Ink (`dark`), Tint (`light`), Paper (`background`);
2. tints of the primary at 20 / 40 / 62 / 80 %, and shades at 18 / 36 %, so a theme is a palette and not six chips;
3. **each swatch is still contrast-scored for the current `ColorTarget`** (`fill`, `text`, `stroke`, `background`)
   and a swatch that fails is adjusted or dropped, exactly like a mined one. A Theme swatch is not a licence to
   paint unreadable text;
4. capped at ten, and first in the list, so "match the theme" is a pick rather than a hunt through the mined
   colours for the hex that happens to be the primary. The mined groups are unchanged and still below it.

Each swatch carries `role`, which is what `SmartColourPanel.onPick(hex, role?)` hands to the field's owner. A themed
swatch also announces itself — `Theme: Ink · dark` — because "this one links, the others do not" is the one thing a
colour cannot show.

## 5. Where links are set and cleared, by surface

| surface | links | clears |
|---|---|---|
| Theme swatch in the drawer (shape, text, table, page fill, pattern ink) | the field it writes | — |
| Hex field, eyedropper, Recent, a mined/harmony/neutral swatch | — | the field it writes |
| Page pattern card → `Match theme` | `patternColor` → `primary` | — |
| Page pattern card → a tile, a slider | untouched (`keepLink`) | — |
| Page pattern card → Clear | — | `patternColor`, with the pattern |
| `TABLE_THEMES` preset (Table panel or the context bar's cycle) | — | all six table colours (`themeLinks: {}`) |
| New table (`addTable`) | `headerBg` → `primary`, `altRowBg` → `light` | — |

`setPageBackgroundPattern` is the one writer with three meanings, so it takes them explicitly: `role` for a colour
pick, `{ keepLink: true }` for a tile or a slider (which says nothing about the colour and must not unlink it), and
neither for Clear — a page with no pattern has no ink to follow.

Two surfaces are deliberately **not** linkable, and both say why in the code: a word's stroke/effect/shadow/border
belongs to the effect that paints it (a scheme that recoloured a neon glow would be changing the design, not the
palette), and a sticker or picture BorderArt colour is artwork — the scheme recolours document ink, not somebody's
clip art. `TEXT_THEME_FIELD` names the two text fields that *are* document ink: the words and their highlight.

## 6. What `setColorScheme` does now

```
for every element and every page:
  for each theme field:
    linked?   → write the new colour for that role
    unlinked? → leave it alone
document.colorScheme = new id
one commit, so one Undo step
```

A linked document is handled entirely by its links. **Tables are never touched by the legacy path** — not because a
preset is precious (it is), but because a preset cannot be told from a themed table by its hex: every
`TABLE_THEMES` entry is built from hexes the schemes also use (white paper, slate ink, a pale banded row). The old
code resolved that ambiguity by overwriting all of them. A table now changes by a link, a Theme pick, or the Table
panel.

**Documents with no links at all** (everything saved before this) still switch, and the switch still does something
sensible: a field whose colour is *exactly* one of the previous scheme's six hexes is rewritten. That is narrower
than before in the two ways that matter — it reads `prevScheme` only, so another palette's accent is no longer
hijacked, and it never guesses at a table.

## 7. What this does not do

* **No migration.** Opening an old document adds no links; it behaves exactly as documented above. Links appear the
  first time somebody picks from the Theme group.
* **No token in the stored value.** Exports, print, templates and every reader of a hex are untouched.
* **No prompt anywhere.** Not on switch, not on clear, not on a preset.
* **No new colour of its own.** The Theme group is the scheme's colours and tints of them; nothing is invented.
* The brand-kit rebrand (`brandRebrand.ts`) still writes its own colours over a document. It is a rebrand, not a
  theme, and it is a separate decision.

## 8. How this is held

`scripts/check-theme.mjs` drives the real provider, and then presses the real panel:

* the vocabulary, and `withLink`/`withoutLink` not mutating what they are given;
* the Theme group first, with roles, tints, shades and a contrast score on every swatch, and the mined groups still
  present below it;
* a Theme pick links an element field; a pick with no role unlinks that field and leaves the others' links alone;
  moving an element touches nothing;
* a scheme switch recolours linked fields and **never** a bespoke colour that is another palette's accent;
* new tables are themed; a preset makes a table bespoke and it survives three subsequent switches; a Theme pick on
  its header links it again;
* the page fill, the pattern ink and the gradient follow their links, a custom pick unlinks, and a slider resize
  does not;
* a document with no links still recolours, does not touch an unattributable colour, and does not overwrite a
  legacy table;
* one switch is one Undo step, returning both fields and the scheme id;
* and the drawer: pressing a Theme swatch links the field, pressing a mined one in the same panel unlinks it — the
  failure a test of `updateElement` alone would never see.

`npm run check:theme` — 45 checks. It is gate 69 in `npm run check`.
