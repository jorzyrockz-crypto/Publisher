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

## The gate

`npm run check:colour-panel` (79 checks) holds: the palette is rendered by exactly two components, no
`canvas/` toolbar opens a popover, the brand panel is the only allowed exception, the Inspector's count can
only fall from 34, every request kind resolves, every WordArt colour key has a row, the writer is shared, and
the hex field — the rule for when typed text is a colour (three tables) and how `HexField` applies it (see
`edit-panel.md`, *Fixed along the way*).

**Not measured:** how the panel *feels* at 336 px with a long harmony line in the header — that needs eyes.
