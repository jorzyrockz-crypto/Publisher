# Text boxes grow to hold their words

**The rule.** A text box keeps its chosen type size and gets taller rather than cutting words off.
Growth is downward for top-aligned text, so the top-left stays where the box was put. Centre- and
bottom-aligned text keep their alignment as the frame grows.

Growth never shrinks a box. Getting smaller is what **Fit box to text** in the Text panel is for.
**Shrink to fit** is a separate, explicit option: it scales the type down inside a fixed frame, and
resizing never turns it on automatically.

**The fixed-frame opt-out** is autoSizeText === false. It is used by deliberately fixed frames and
WordArt extremes.

## One rule across editing and resizing

textBoxContentHeight in utils/textBoxGrowth.ts measures the space required at the chosen type
size. projectTextGeometry applies that measurement when text, font metrics, width, spacing, columns or
text effects change. PublisherContext runs it on every committed element write: a master page, an added
or removed element and a reorder (`commitCurrentElements`), a committed `updateElement` or
`updateElementsBatch` on an ordinary page, and `commitElementsAndGroups`. It is several call sites and
not one funnel, so a new writer has to ask for it; `npm run check:text-wiring` drives each of them through
the real provider and fails for one that does not. A transient write is a preview in the middle of a gesture
and skips it on purpose: the caller that previews paint or words (the WordArt rail) carries its own fit.

The resize helper uses the same measurement:

| Action | Result |
|---|---|
| Typing or pasting more text | Frame grows when needed; font size stays the same |
| Deleting words | Frame keeps its height |
| Changing font, size, spacing or columns | Text reflows; frame grows when needed |
| Side-handle resize | Width changes, text reflows, frame grows if needed |
| Corner-handle resize | Type scales proportionally; frame still cannot clip the text |
| Top/bottom-handle resize | Requested height is respected unless it would clip the text |
| **Fit box to text** | One-shot fit to the content height |
| **Shrink to fit** enabled | Type scales down inside the frame, by explicit choice |
| autoSizeText: false | Manual frame resizing; automatic growth is disabled |

Resizing preserves the current autoFit setting. In particular, it does not silently switch a
normal text box to autoFit: 'shrink'. This keeps the editing rule predictable: the user controls
the font size, and the box makes room for the words.

## Room for paint moves the frame, not the type

`fitTextBoxToEffects` (utils/textEffectsFit.ts) grows a box on every side by the reach of its paint — a glow, a
shadow, a WordArt block — and records the amount in `effectInset`; `padding` carries the same amount. The promise
is that **the letters do not move when an effect is chosen**, and it needs the layout to cooperate: `padding` moves
a straight block in from the left and right, and nothing in it ever moved a block down from the top. So the fit
also writes `effectRoom`, the part of the inset the layout treats as room: `verticalOffset` adds it above a
straight block, and a curve is shaped from `padding − effectRoom` (how wide a row may be, how big the circle can
get, where a wave centres) while it still starts `padding` in. `effectRoom` follows the growth (`room + grow`,
never below 0), so it goes down when the paint does.

A box saved before `effectRoom` existed has an inset and no room, and is laid out exactly as it always was:
setting its type down by its inset would have moved every WordArt headline in every saved document, because a
gallery style is born fitted. See `docs/edit-panel.md`, *Fixed along the way*.

`check:wordart-config` (section 5b) asks the layout where the letters are before and after the document's geometry
pass, for top, middle and bottom alignment, a wrapped paragraph, an arc, a near-full ring and a wave; walks a box
through bigger and smaller effects; and pins saved boxes — straight and curved — against numbers taken before the
change.

## The seam it must not cross

A grown box is still a box: growth changes height (and y for centre/bottom anchoring), which is
not in TEXT_GROWTH_KEYS, so growth cannot feed itself. Growth is idempotent — apply the same
patch twice and the second call returns null. The npm run check:textbox regression check verifies
that typing and resizing use the same content-height calculation.
