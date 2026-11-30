/**
 * Where the canvas popover goes.
 *
 * Kept in its own module, and not next to the menu component, on purpose: a component file that also exports a
 * plain function cannot be hot-swapped. Vite reports "Could not Fast Refresh (\"placePopover\" export is
 * incompatible)" and falls back to a **full page reload** — and because `view` is deliberately not persisted,
 * a reload always lands on Home. Editing anything that imports the menu could therefore throw you out of the
 * document you were working on. The rule has no components in it; it belongs here.
 */

/** The gap between the press (or the row a submenu hangs off) and the panel, in pixels. */
export const GAP = 6;

/**
 * Where to put a popup of `size` for a press at `point`.
 *
 * A right-click menu belongs under the cursor — that is the only place you are looking, and the only place you
 * can flick to with one small movement. This used to be anchored to the element's rectangle instead: right-click
 * near the far corner of a full-width headline and the menu opened at the element's bottom-right, hundreds of
 * pixels from the pointer, which reads as a menu that opened somewhere else entirely.
 *
 * So the pointer decides, and the element rectangle is only a fallback for a press with no point. The menu opens
 * down-right of the cursor by default, and flips to the other side when that edge has no room, so it never runs
 * off screen. Kept as a plain function so the rule can be read — and tested — without a browser.
 */
export function placePopover(
  point: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  prefer: { x?: 'right' | 'left'; y?: 'below' | 'above' } = {}
): { left: number; top: number; side: 'right' | 'left'; flip: 'below' | 'above'; maxHeight: number } {
  const preferX = prefer.x ?? 'right';
  const preferY = prefer.y ?? 'below';

  const roomRight = viewport.width - point.x;
  const roomLeft = point.x;
  const side: 'right' | 'left' =
    preferX === 'right'
      ? roomRight >= size.width + GAP || roomRight >= roomLeft
        ? 'right'
        : 'left'
      : roomLeft >= size.width + GAP || roomLeft >= roomRight
        ? 'left'
        : 'right';

  const roomBelow = viewport.height - point.y;
  const roomAbove = point.y;
  const flip: 'below' | 'above' =
    preferY === 'below'
      ? roomBelow >= size.height + GAP || roomBelow >= roomAbove
        ? 'below'
        : 'above'
      : roomAbove >= size.height + GAP || roomAbove >= roomBelow
        ? 'above'
        : 'below';

  // A window smaller than the menu cannot hold it — a 380 px menu in a 300 px window has nowhere to go. Cap the
  // height to the viewport and let it scroll; hanging off the bottom would hide items with no way to reach them.
  const maxHeight = Math.max(120, viewport.height - GAP * 2);
  const effectiveHeight = Math.min(size.height, maxHeight);

  const wanted =
    side === 'right'
      ? point.x + GAP
      : point.x - GAP - Math.min(size.width, viewport.width - GAP * 2);
  const wantedTop = flip === 'below' ? point.y + GAP : point.y - GAP - effectiveHeight;

  const left = Math.max(GAP, Math.min(wanted, viewport.width - size.width - GAP));
  const top = Math.max(GAP, Math.min(wantedTop, viewport.height - effectiveHeight - GAP));

  return { left, top, side, flip, maxHeight };
}

