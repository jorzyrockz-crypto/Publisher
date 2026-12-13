# What you can see, and what you can grab

Two complaints, one cause: the editing chrome was drawn in **paper** pixels.

The selection ring, the eight dots, the band that moves a box and the amber "locked" outline all live
inside the page, and the page is painted under `transform: scale(var(--sp-zoom))`
([`PageCanvas.tsx`](../src/components/canvas/PageCanvas.tsx)). So `border: 1.5px` was 1.5 px *of paper*:

| canvas zoom | ring on screen | drag band on screen |
| --- | --- | --- |
| 100 % | 1.5 px | 12 px |
| 50 % | 0.75 px | 6 px |
| 30 % (a poster, fit to window) | **0.45 px** | **3.6 px** |

A poster is *always* worked at 25–40 %, so the ring was effectively invisible and the only way to move a
selected headline was a four-pixel sliver of hairline. That is what "it won't let me move it" meant.

## The rule

**Chrome is measured in screen pixels and divided by the zoom at the last moment.** Every figure lives in
[`canvasChrome.ts`](../src/constants/canvasChrome.ts); `chrome(px, zoom)` converts for inline styles, and
`--sp-chrome` — a scalar of `1 / zoom` set on the paper — gives the same conversion to the rules in
`index.css` that cannot see the zoom prop.

The invariant the gate holds: **chrome × zoom is constant**, checked at 15 %, 25 %, 40 %, 50 %, 75 %, 100 %,
150 %, 200 % and 400 %.

| element | on screen |
| --- | --- |
| selection ring | 2 px emerald + 1 px white halo |
| resize dot | 9 px, 2 px emerald border, 26 px invisible grab (13 / 3 px on touch) |
| drag band | 10 px inside each edge, never more than 20 % of the box |
| hover outline | 1.5 px purple at 55 %, plus a 3.5 % tint |
| group frame | 1 px purple at 50 %, inset 6 px around the union |
| locked | 2 px dashed amber + badge |
| rotation dot / readouts | 18 px dot, 11 px label |

## Three states, three colours

- **Purple is "you can grab this"** — a pseudo-element on hover, so hovering costs no React work at all.
- **Emerald is "you have this"** — the ring, the dots and the rotation stem, all in the same colour now.
- **Amber is "this one will not move"** — locked, selectable, draggable nowhere.

Two or more selected keep their emerald boxes *and* get one purple frame around the union
(`data-group-bounds`), so a group reads as a group without any element losing its own handles. Rotation is
ignored in that frame on purpose: one tilted headline should not make the frame lean.

## A press that stays put is a click; a press that travels is a drag

The other half of "it won't let me move it": a *selected* text box decided on mousedown. Press its body and
you were typing; the only way to drag it was the border. Now
[`dragOrClick`](../src/utils/pointerIntent.ts) waits for **4 screen px** of travel:

- travel further → the press becomes a drag, exactly the drag that already existed (rAF-throttled,
  transform-previewed, one document write on release);
- release inside 4 px → the box opens for typing, as before.

Because the click now lands *after* the editor has mounted, the click point is carried across the commit
([`textCaret.ts`](../src/utils/textCaret.ts)) and the caret goes **where you clicked** — previously it went to
the end of the text, because the browser's own caret was thrown away when the editable node appeared.

A tablet is unaffected: touch already dragged instead of editing, and double-tap still opens the box.

## What is not measured

There is no browser here. The arithmetic, the wiring, the intent logic and the rendered markup are checked
(`npm run check:selection-chrome`, 53 checks, including a real render of the component at 40 % and 100 %);
how a 2 px emerald ring reads against a dark photograph is a judgement to make with eyes on it.

## Which layer a press belongs to

The browser picks the target of a press front-to-back, and that is usually right. It stops being right once
the Layers panel exists: the panel exists to reach the objects other things sit on top of, and a press on a
covered object would be handed straight back to whatever covers it. So the page box adjudicates the press
itself, in paper space, from
[`pickPressTarget`](../src/utils/hitTest.ts):

- **a press inside an already-selected object acts on that object**, even when something covers it — the
  frontmost *selected* layer under the pointer wins;
- **with nothing selected under the pointer**, the frontmost layer wins, exactly as the browser decided;
- **Shift/Ctrl presses are exempt** and stay front-to-back: extending a selection across a stack is a
  deliberate act, and reaching for the object *behind* the one you can see is how a multi-selection gets built.

The hit test turns the *point* back by -θ about the box centre rather than turning the rect, matching the
`rotate()` + `transform-origin: center center` the renderer paints with — so a tilted object is hit where it is
drawn, not in the empty corners of its unrotated rect.

The decision runs as a capture listener on the page box, ahead of any element's own handler. It only acts when
its answer differs from the box the browser picked, and it then dispatches the press to that layer's handler and
cancels the original, so exactly one drag ever arms. Hidden layers, locked layers, connectors, a replaced
backdrop, a clipped tarpapel sheet and the resize handles are all left to the existing paths.

This pairs with the press fix that came before it: the gesture moves the effective press selection, never the
selection from the previous render, so a plain press on an unselected object moves that object alone.
