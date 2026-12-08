# One Smart Colour panel

The smart palette — colours mined from the document, harmonies of its dominant hue, contrast-filtered for
the role — used to arrive folded into a **popover**: a floating card anchored to a swatch, 200 px wide. It
worked. It also meant the same palette was rendered in the WordArt rows, the canvas bar, the text panel and
34 places inside the Inspector, each with its own ideas about what a suggestion was.

A popover cannot show a contrast ratio, a scrollbar, a harmony line, or a 48 px target. So the palette is a
**panel** now, and the toolbars open it.

## Where the colour controls are

| surface | before | now |
| --- | --- | --- |
| canvas contextual bar — shape fill / frame | 2 popovers | open the panel |
| WordArt rows — face, colour 2, rim, outer rim, block, shadow | 6 popovers | open the panel |
| Edit drawer — selection colour, page fill | 1 popover | open the panel |
| Edit drawer — shape card: fill, gradient end, frame, pattern ink and grounds, label, glow | (the Inspector's popovers) | open the panel, each on a role of its own |
| text panel — Fill / Highlight / Stroke | already a section | same panel body, shared |
| Inspector | 34 popovers | unchanged, and only allowed to shrink (`check:colour-panel` ratchets it) |
| modals (collage, brand kit, AI image) and the brand swatches | popovers | **stay popovers** — a modal has no drawer to open inside, and a brand swatch defines one of six brand colours, not an element |

## How a colour is named

The drawer only knows *which colour* was asked for:

```ts
{ kind: 'page-fill' }
{ kind: 'shape'; elementId; role: 'fill' | 'gradientEnd' | 'stroke' | … | 'label' | 'glow' }
{ kind: 'text';  elementId; role: 'fill' | 'highlight' | 'stroke' }
{ kind: 'wordart'; elementId; key: 'fillColor1' | … | 'shadowColor' }
```

A shape is the kind with the most roles — eight, each naming the one field it writes (`fillColor`,
`gradientColor2`, `strokeColor`, `patternColor`, `patternBgColor`, `patternBgColor2`, `labelColor`,
`glowColor`). Eight tabs would be 37 px each in a 296 px drawer — the six it had already wrapped "Pattern ink"
at 49 — and a tab for a colour the shape is not wearing is a button that changes nothing visible, so the row
shows only what is on the shape: a solid has Fill, Frame and
Label; a gradient swaps Fill for Start and adds End; a pattern swaps Fill for Pattern ink and Ground (and
Ground 2 when the ground is itself a gradient); Glow appears while the glow is on. The role the panel was
opened on is always kept.

[`ColourControlPanel`](../src/components/workspace/ColourControlPanel.tsx) looks the element up **again**
on every render. That is the important part: the panel stays open while you pick, so it must read the
document as it now is, not as it was when the chip was pressed — otherwise the second pick would overwrite
the first.

The role lives in the request rather than in local state, so switching Frame → Fill is the same act as
opening the panel on Fill. Opening a colour from inside a nested section (WordArt ▸ Fill & stroke) remembers
where it came from and the back arrow returns there.

## One writer

A WordArt colour goes through
[`wordArtConfigPatch`](../src/utils/wordArtConfigWrite.ts): fold the override into the box's config, then
refit the box so a new rim is not clipped by a frame sized for the old one. The WordArt panel and the colour
panel both call it, because a colour picked from the panel's row and a colour picked from the drawer must
produce the same document.

## Any colour at all: the wheel

The row above the panel used to be: a `+`, the eyedropper, the colour in use, and five recents. The `+` was the odd
one out — the only control there that was not a colour, and the only one that changed nothing when pressed (it
re-picked the colour already stored, which is what a second press of the swatch beside it already did). It is now
the colour selection itself.

[`ColourWheel`](../src/components/common/ColourWheel.tsx) folds open under the row when its trigger is pressed:

- **The disc** is hue and saturation — a full turn of hue, with saturation running out towards the middle — so one
  gesture reaches every hue and every strength of it. It is painted by a `<canvas>` at device resolution and cached
  per size: a CSS gradient can fake the hue but not the radius.
- **The bar** is brightness, the third coordinate and the only one a disc cannot show. It is as tall as the disc
  because they are one control.
- **The wheel opens on the scheme's indigo**, not on red. The disc is rotated so the colour most of these documents
  use is at 12 o'clock, where the eye lands first. `check:colour-wheel` asserts it from the same maths the canvas
  uses.
- **The disc's size is measured**, not fixed: a 296 px drawer gets a smaller wheel than a tablet pane, and neither
  one overflows.
- **A wheel pick is bespoke.** It goes through the same `onPick(hex, role?)` as every swatch, with no role — so a
  field that was following the theme stops following it the moment somebody chooses a colour by hand. The theme rule
  does not have an exception for this control.
- **A drag is one undo step.** The wheel reports a colour on every move (`onChange`) and once at the end
  (`onCommit`); the panel brackets that with `beginInteraction`/`endInteraction`, which is the same contract every
  slider has. Sixty reported colours, one entry in the history.

Fold it away again and the panel is the panel it was: the row, the suggestions, the hex field.

## Six moods, sixteen gradients: the Collections

Everything else in this panel is *derived*: colours mined from the document, harmonies of its anchor hue,
contrast-filtered for the role they are about to take. That answers "what fits this document". It is a poor answer to
"What does a neon worksheet look like", because a person who has decided on a mood does not want twenty swatches of
their own blue.

[`colorCollections.ts`](../src/constants/colorCollections.ts) is therefore plain data, with no imports at all: six
sets of eight — Pastel, Neon, Earth & Warm, Jewel, Retro/Pop, Minimal/Ink — and sixteen two-stop gradients. The hexes
are fixed. A Pastel swatch is the hex it says it is on every document, which is the entire point of a curated set and
the reason the strip never re-derives one.

[`ColourCollections`](../src/components/common/ColourCollections.tsx) is the strip: one horizontal row of pills, then
either eight swatches or sixteen tiles.

- **Which pill.** Remembered in `localStorage` (`ms_publisher_colour_collection_v1`), like the recent colours — the
  next shape you colour usually wants the same mood as the last one.
- **Gradients appears only where a gradient is possible.** A shape's fill, its pattern ground, the page, and a
  WordArt's face. Every other role — a stroke, a pattern ink, a letter, a table cell, a QR's paper, a sticker's rim, a
  colour inside artwork — is a single colour by nature, so the pill is *absent* rather than present and inert.
  `showsGradients` is the one answer to that question and the host never decides it locally.
- **If the last pill was Gradients** and the panel opens on a role that cannot take one, the strip falls back to
  Pastel for that panel only. It does not overwrite the memory.
- **A tile in use is marked**, and so is a swatch in use: a gradient counts as applied only when *both* stops and the
  angle match, because a gradient that shares Aurora's pink but runs the other way is not Aurora.

### What a click writes

| request | a gradient writes | one Undo |
|---|---|---|
| shape `fill` / `gradientEnd` | `fillType`, `fillColor`, `gradientColor2`, `gradientAngle` | yes |
| shape `patternGround` / `patternGround2` | `patternBgType`, `patternBgColor`, `patternBgColor2`, `patternBgAngle` | yes |
| `page-fill` | the page's `backgroundGradient` — **and** the fill, through `applyPageFill` | yes |
| `wordart` `fillColor1` / `fillColor2` | `fillMode`, `fillColor1`, `fillColor2`, `fillAngle` | yes |
| everything else | nothing: no pill is offered | — |

"The fill and the gradient together" is why the page needed a new writer. A curated gradient is one choice that
happens to be two page fields, and writing it through `setPageBackgroundGradient` then `setPageBackgroundColor` would
be two history entries — one Undo would leave the colours of the gradient with the fill of the preset. `applyPageFill`
commits the pair once, and a curated solid goes through the same call with `gradient: undefined`, which is what clears
a gradient rather than leaving it painted under a fill nobody can see.

A solid pick on a shape's fill also carries `fillType: 'solid'` (`shapeSolidPatch`). Without it, "gradient, then flat
colour" leaves the gradient in place and writes a colour behind it.

### The contrast rule, per target

The one thing a curated set must not do is lie about being curated, and the one thing it must not do either is make
a document illegible. The rule is per target, in [`utils/colorCollections`](../src/utils/colorCollections.ts):

- **`fill` and `background` keep the exact curated hex.** A fill is a shape, not a word. The swatch still carries its
  measured contrast ratio as a badge — 1.2:1 on white is worth knowing — but nothing is rewritten.
- **`text` is nudged to 4.5:1** (WCAG AA) and the swatch says so: an `AA` badge and "adjusted for AA" in its tooltip.
  Pastel pink as body text on white is unreadable, and a set that insisted on it would be a bug with a colour scheme.
- **`stroke` is nudged to 1.8:1**, the "seen, not read" floor the mined palette already uses for outlines.
- **All eight swatches are always shown.** The mined palettes *drop* a colour that fails for a role; a curated strip
  that showed seven of eight would not be the Pastel strip any more. `buildCollectionSwatches` nudges instead.

Every curated pick clears the theme links of the fields it writes, in the same `updateElement` — a curated colour is
a decision, and a decision does not follow a scheme.

### The six sets

Pastel `#FFD6E0 #FFE5B4 #FFF3B0 #D8F3DC #CDEAC0 #BDE0FE #E2D1F9 #F8EDEB` · Neon `#FF007F #FF3F00 #FFE600 #39FF14
#00F5D4 #00BBF9 #9B5DE5 #FF6EC7` · Earth `#8C4A27 #C1663E #D99B66 #E6CCB2 #6B705C #A5A58D #3D405B #5E3023` · Jewel
`#9B1D20 #0F4C5C #1B4332 #3C096C #7209B7 #B5179E #C9A227 #1D3557` · Retro `#FF595E #FFCA3A #8AC926 #1982C4 #6A4C93
#FF924C #F4A261 #264653` · Minimal `#09090B #27272A #52525B #71717A #A1A1AA #D4D4D8 #F4F4F5 #FFFFFF`.

Fourteen of the sixteen gradients run at 135°; **Midnight** (`#0F2027 → #2C5364`) and **Obsidian**
(`#18181B → #3F3F46`) run at 180°, because a dark gradient wants to fall down the page rather than across it.

The sixteen, by mood: **Vibrant** Aurora, Hyper, Electric Violet, Cyber Neon · **Warm** Sunset, Coral Reef, Gold Rush,
Crimson Dusk · **Cool** Ocean, Skyline, Mint Breeze, Forest Dew · **Soft** Peach Glow, Cotton Candy · **Dark** Midnight,
Obsidian.

`GRADIENT_SWATCHES` in `constants/gradientSwatches.ts` is a different, older list, and deliberately left alone: it is
the Shape panel's gradient picker and the collage backdrop's, both of which are editing *that* control's fill, not a
mood. The Collections strip is the one place the two ideas meet, and it uses the curated list.

## The gate

`npm run check:colour-panel` (83 checks) holds: the palette is rendered by exactly two components, no
`canvas/` toolbar opens a popover, the brand panel is the only allowed exception, the Inspector's count can
only fall from 34, every request kind resolves, every WordArt colour key has a row, the writer is shared, and
the hex field — the rule for when typed text is a colour (three tables) and how `HexField` applies it (see
`edit-panel.md`, *Fixed along the way*).

`npm run check:colour-wheel` (38 checks) holds the wheel: `hexToHsv`/`hsvToHex` are inverses round the whole disc,
the top of the wheel is the scheme's indigo, a press and a drag each report a hex with **no** theme role, the marker
stays on the disc, and a drag opens exactly one gesture and closes it on release.

`npm run check:collections` (134 checks) holds the catalogue (48 exact hexes in six sets of eight, sixteen distinct
presets at the angles the spec names, no duplicates), the rule (exactly two shape roles take a gradient, every other
role — text, table, QR, picture, sticker, pattern ink, artwork — does not, and a WordArt face does while its rim does
not), the write (a preset is four fields in one patch; a gradient on the real document is one Undo back to the shape
before it, links and all; a solid afterwards takes the fill out of gradient mode; the page's fill and gradient are one
`applyPageFill` and one Undo), and the strip itself, rendered in jsdom: seven pills for a gradient role and six for a
single-colour one, eight swatches per set, sixteen named tiles, the tile in use marked, the last pill remembered, and
a stored Gradients pill falling back to Pastel rather than showing an empty strip.

**Not measured:** how the panel *feels* at 336 px with a long harmony line in the header — that needs eyes. The
wheel's disc is checked as maths and as a rendered image (`docs/images/colour-wheel-preview.png`), not as a
gesture on glass.
