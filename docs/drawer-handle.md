# One drawer handle, never two

The studio drawer has a tab on its edge: `<` to fold it away, `>` to bring it back. Both are absolutely
positioned, so when both are on screen at once they do not overlap — they sit side by side, six pixels apart,
and the user reads a double chevron with no idea which one to press. That is the bug: a `>` re-open tab
appeared *inside* an open drawer, immediately left of its `<` collapse tab.

## How it got there

The rail keeps two flags:

```ts
const sidePanel = /* text control | collage control | colour control, or null */;
const drawerVisible = drawerOpen || Boolean(sidePanel);
```

A nested panel — the colour panel, the font list, a collage layout — holds the drawer open *without* setting
`drawerOpen`. The re-open tab was gated on `!drawerOpen`, so opening a colour from the canvas bar made it true
while the drawer was plainly on screen. The collapse tab, gated on the same flag from the other side, was
already drawn. Two arrows, one edge.

## The rule

**The handle follows what is visible, not what is open.** One flag decides it:

| state | `drawerVisible` | handle | points |
| --- | --- | --- | --- |
| nothing open | false | one `>` on the drawer's edge | in |
| drawer open on a pane | true | one `<` on the drawer's edge | out |
| drawer open, nested panel over it | true | one `<` | out |
| folded, nested panel holds it open | true | one `<` | out |
| folded, panel just closed | false | one `>` | in |

Two consequences fell out of writing that table:

1. **The `<` must close the whole stack.** Folding the drawer with a colour panel open would leave the panel
   holding it up — a button that appears to do nothing. It now closes text, collage and colour controls first,
   then folds the flag, so one press means "put the drawer away".
2. **The `<` lives inside the drawer block.** It is not gated separately at all: the drawer is on screen, so
   the tab on its edge is too. That removes the pair of flags from the decision entirely — there is nothing
   left to get out of step.

Both handles are anchored to the same x: `right-0 translate-x-1/2` on the drawer (half inside, half over the
canvas — and correct for `PageThumbnails`, which brings its own width) and `left: RAIL_WIDTH,
translate-x-1/2` on the rail when nothing is open. `RAIL_WIDTH` is the constant the rail's own `w-[70px]` uses,
so the `>` is on the edge the drawer will occupy rather than on a number that was true the day it was typed.

## The gate

`npm run check:drawer-handle` (19 checks) simulates all five states above and asserts **exactly one handle,
pointing the way the drawer can move**; then reads the source to assert the re-open tab is gated on
`!drawerVisible`, the collapse tab is inside the drawer block, the `<` closes nested panels, and no handle is
positioned at a hardcoded offset.

**Not verified here:** the feel of the 24 × 56 px tab on touch — it is the same target it was, just centred on
the edge now.
