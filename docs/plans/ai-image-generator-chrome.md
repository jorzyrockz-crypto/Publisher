# Rename the studio, and give it the tools' chrome

Two asks, one plan.

1. **The name.** "Create an image" is the `<h2>`; the tool has no name of its own anywhere a reader sees it. You want
   **AI Image Generator** — the phrase the docs and the code have used all along.
2. **The chrome.** The studio should look like Collage, Tarpapel and Merge & Print rather than like a bespoke surface.

The second one is not a matter of taste, and it is not a coat of paint. **The three tools resolve their ink to a
different palette, in light mode, than the studio does — and in dark mode the studio is the only one of the four with a
card that does not black out.** Both facts are measured below.

Written against `a314136`. No code changed yet.

---

## 1. The name

| where | today | becomes |
|---|---|---|
| `<h2>` | `Create an image` | `AI Image Generator` |
| `aria-label` on the dialog | `Create an image` | `AI Image Generator` |
| Tools card title (from the previous plan) | *— none —* | `AI Image Generator` |
| Tools card hint | — | `Posters, stickers, handouts` |
| first-run guide title | — | `AI Image Generator` |
| the ×'s label | `Close Studio` | `Close` — what the other three say |

Two notes on that last row. `Close Studio` is not wrong, but "Studio" is a word this dialog uses for itself and nowhere
else in the app, and it is one more reason the modal reads as a different thing bolted on. The other three say
`aria-label="Close"`. `check:ai-studio` asserts the string `Close Studio` today, so the gate changes with the label.

**"AI Image Generator" is long for a card title** (18 characters against *Collage Maker*'s 14). The Tools banner
truncates with `truncate` at `11.5px` inside a 72 px card with a 58 px art column, so it will fit on one line at full
drawer width but clip at the 336 px drawer and in compact mode. Either accept the clip (it is a title, not a datum) or
let the hint carry the length: `AI Image Generator` on the card, and the modal's subtitle does the explaining. I would
not shorten the name to make a card fit — that was the original problem.

---

## 2. What "like the other three" actually means

Three things, and only the first is styling.

### 2a. The ink palette resolves differently — this is the real mismatch

The studio is built on theme tokens (`text-ink`, `bg-surface`, `border-line`, `bg-accent-soft`). The three tools are
built on literal hexes (`#161a22`, `#7b8794`, `#5c4bb8`, `#efeafd`, `#e5e9ee`). Those literals are **not** the same
colours as the tokens they resemble:

| role | token | value in light | tool hex | value |
|---|---|---|---|---|
| primary ink | `text-ink` | `#161a22` | `#161a22` | **same** |
| body ink | `text-ink-body` | `#3d4854` | `#3d4854` | **same** |
| muted ink | `text-ink-muted` | `#5b6673` | `#7b8794` | **lighter, greyer** |
| secondary ink | `text-ink-secondary` | `#4a5661` | `#4a5661` | **same** |
| caption ink | `text-ink-faint` | `#8d99a5` | `#8a94a0` | near-identical |
| accent ink | `text-accent-ink` | `#5c4bb8` | `#5c4bb8` | **same** |
| accent fill | `bg-accent` | `#6e56cf` | `#6e56cf` | **same** |
| accent tint | `bg-accent-soft` | `#efeafd` | `#efeafd` | **same** |
| hairline | `border-line-soft` | see `--sp-line-soft` | `#eef1f5` | near-identical |

So the palette is **already 90 % shared**. The visible differences are three:

- **`text-ink-muted` is too dark.** The tools' muted is `#7b8794`; the studio's is `#5b6673`. Nine uses in the tools,
  twenty-four in the studio. Every secondary line in the studio reads heavier than the same line in Tarpapel.
- **The studio's hairlines are `border-line`, not `#eef1f5`.** Thirty-two uses. `--sp-line` is a materially darker
  rule than the `#eef1f5` the tools draw their header and section dividers with.
- **The card is `rounded-[16px]` against the tools' `rounded-2xl` (16 px) and Collage's `rounded-[15px]`.** Identical
  in effect; no change needed, and worth saying so that nobody "fixes" it.

### 2b. The header is a different shape

| | Collage | Tarpapel | Merge & Print | **studio** |
|---|---|---|---|---|
| header height | `py-3` (~58 px) | `h-[58px]` | `h-[58px]` | auto, `pt-3 pb-1` |
| emblem | `w-9 h-9 rounded-2xl bg-[#6e56cf] text-white` | `w-9 h-9 rounded-xl bg-[#efeafd] text-[#5c4bb8]` | `w-9 h-9 rounded-xl bg-[#efeafd]` | **none** |
| title size | `text-sm` (14 px) bold | `13.5px` bold | `13.5px` bold | **`18px` semibold** |
| subtitle | yes, `11px #7b8794` | yes, `10.5px #7b8794` | yes, `10.5px #7b8794` | **meta text beside the title** |
| close | `X size={18}`, `p-2` | `X size={16}`, `w-8 h-8` | `X size={16}`, `w-8 h-8` | `X size={17}`, `p-1.5` |
| help "?" | yes | yes | no | **no** |
| header ground | `bg-slate-50` | white | white | surface |

The studio's 18 px title against the others' 13.5 px is the single most obvious "different application" tell — it is a
*page* heading inside a *tool* chrome. The missing emblem is the second: three cards in the Tools drawer will open
modals whose headers have a violet emblem, and the fourth will not.

### 2c. In dark mode, the studio is the only one that is not dark

`index.css:1673` remaps the light utilities — `bg-white` becomes the dark surface, `bg-slate-50`, `#eef1f5`,
`#7b8794`, `#e5e9ee`, `#5c4bb8` all have `html.dark` rules with a `:not([data-paper-canvas="true"] *)` guard so the
paper is never touched. That is why the three tools *are* dark mode compliant despite being written in hexes.

Which means:

- **Writing the studio in the tools' hexes is not a dark-mode regression.** It is the same mechanism every other
  surface in the app uses, and the guards already exist for each hex the studio would adopt.
- The studio's own tokens resolve too (`--sp-surface` is `#1a1f2b` in dark), so it is not *broken* — it is the only
  one of the four with a **non-black card** in dark mode, because `--sp-surface` in dark is `#1a1f2b` while
  `bg-white`'s override is the same value. Actually identical. Worth verifying in the browser rather than trusting
  two token dumps — noted as a check, not a change.

The one real dark-mode risk in this plan is the **Tools card** it adds (from the previous plan): `TONES.rose` has no
`html.dark` rule at all, so its title is `#9f2948` on `#1c1d24` — 2.26:1. That fix belongs to this work, because the
card cannot ship without it.

---

## 3. The change, concretely

**Scope: chrome only.** The bar, the gallery, the dock, the Options sheet and the 16 Looks keep their layout and their
token discipline. Restyling the *body* would throw away four passes of work to make a gallery look like a spreadsheet.

| file | change |
|---|---|
| `AIImageModal.tsx` | header restructured to the tools' 58 px row: a `w-9 h-9 rounded-xl bg-[#efeafd] text-[#5c4bb8]` emblem with a `Wand2`/`Sparkles` glyph, `13.5px` bold title, `10.5px #7b8794` subtitle carrying `Look · ratio · takes`, `X size={16}` in `h-8 w-8 rounded-lg`, and a `HelpCircle` "?" that bumps `guideRequest` |
| `AIImageModal.tsx` | `aria-label="Create an image"` → `"AI Image Generator"`; `aria-label="Close Studio"` → `"Close"` |
| `aiStudio/*.tsx` | `text-ink-muted` → `#7b8794` **only where it is a caption beside a title or a hint under a label** — not a blanket replace, and only after checking each site against the contrast gate |
| `aiStudio/*.tsx` | `border-line` → `border-[#eef1f5]` for section dividers (header rule, tab row, sheet headers); `border-line` stays for the bar's pill border, which is a control, not a divider |
| `SidebarTools.tsx` | new card, first in the list, `art="ai-studio"`, `tone="rose"` |
| `index.css` | `rose` gains its four dark rules (border, hover border, hover shadow, title) |
| `toolGuides.ts` | fourth guide, id `ai-studio` |
| `docs/ai-studio.md` | the header mock and the "Create an image" title in the ASCII diagram |

**Not changing:** the `z-50` overlay (the other three are `z-[120]`, but nothing overlaps the studio and raising it is
a separate decision about stacking order), the `h-[min(680px,100%)]` fixed height, the no-backdrop-dismiss rule, and
the `md:rounded-full` pill.

---

## 4. What has to move in the gates

| gate | change |
|---|---|
| `check:ai-studio` (87) | assert the new `<h2>` and `aria-label`; `Close Studio` → `Close`; assert the header carries an emblem and a 13.5 px title, so a later "tidy-up" cannot quietly regrow the 18 px one |
| `check:modals` (98) | guide count 3 → 4 and the id list gains `ai-studio`; the guides' three-bullet and ≤80-char rules already apply |
| `check:dark` (21) | a `rose` resting override exists **and** its title clears AA against `#1c1d24` — this is the check that would have caught the 2.26:1 if it had existed |
| `check:perf` (123) | the two new tool renders fit the art budget; there is ~2.8 MB of headroom |
| probe (56) | the header renders the name, the emblem and the "?"; the "?" opens the guide |

---

## 5. Open questions

1. **Which emblem.** Collage uses a *filled* violet emblem; Tarpapel and Merge & Print use a *tinted* one. The studio
   should pick one — tinted, to match the two it sits beside in the list, or filled, because it is the first card.
2. **How far does the caption palette go.** The muted-ink swap is a judgement call per site: a hint under a control is
   a caption, a value in the bar is data. I would move the captions and leave the data, and the gate should say which
   is which rather than sweeping.
3. **Does "AI Image Generator" survive the card?** At 18 characters it fits a full drawer and truncates in the 336 px
   one. Options: accept the truncation, allow two lines in the banner, or give the AI card the wider art column the
   `compact` flag already controls. I would accept it — a truncated title that opens the right tool beats a shorter
   name that hides what it does.
4. **Should the "?" also appear on Merge & Print**, the one tool of the three without one? It has a guide but no way
   to reopen it, which is the same one-way door the checkbox was designed to avoid. Out of scope here; recorded so it
   is not rediscovered.
