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
size. projectTextGeometry, the single element-write funnel in PublisherContext, applies that
measurement when text, font metrics, width, spacing, columns or text effects change.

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

## The seam it must not cross

A grown box is still a box: growth changes height (and y for centre/bottom anchoring), which is
not in TEXT_GROWTH_KEYS, so growth cannot feed itself. Growth is idempotent — apply the same
patch twice and the second call returns null. The npm run check:textbox regression check verifies
that typing and resizing use the same content-height calculation.
