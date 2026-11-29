/**
 * The floating-surface tokens.
 *
 * `ToolbarPopover` (the status bar's Overlays, the canvas pill's page layout) and `PinnedPanel`
 * (the pinned Layers panel) are different *behaviours* of the same object: a small white card with
 * one radius, one shadow, 40 px rows. Keeping two copies of those strings is how the two menus
 * drifted apart in task 117 — one wider, one with a tinted heading block — so the numbers live here
 * and both shells read them.
 *
 * Rules that are numbers below and therefore cannot be re-argued per component:
 *
 *   · panel   11 px radius, white, `#e5e9ee` hairline, one shadow
 *   · heading 9.5 px uppercase, 14 px tall — a label, not a title block
 *   · row     40 px, full-bleed (the target is the row, not the icon), 12 px text, 14 px glyphs
 *   · tint    `#efeafd` behind `#5c4bb8` for the active/selected state, everywhere
 *
 * See docs/design-taste.md — popovers must not live inside an `overflow` container.
 */

/** The card itself: radius, hairline, shadow. Pair with a width and a position. */
export const POPOVER_PANEL =
  'rounded-[11px] border border-[#e5e9ee] bg-white shadow-[0_-6px_24px_rgba(28,44,58,0.14)]';

/** Small uppercase section label. */
export const POPOVER_HEADING =
  'whitespace-nowrap px-1.5 pb-1 pt-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]';

/** One row: full-bleed, thumb-sized, always the same height. */
export const POPOVER_ROW =
  'flex h-10 w-full touch-manipulation items-center gap-2 rounded-[7px] px-1.5 text-left text-[12px] font-medium transition cursor-pointer';

export const POPOVER_ROW_ACTIVE = 'bg-[#efeafd] text-[#5c4bb8]';
export const POPOVER_ROW_IDLE = 'text-[#3d4854] hover:bg-[#f5f6f8]';

/** Quiet count, on a trigger or in a header. */
export const POPOVER_BADGE =
  'rounded-[5px] bg-[#efeafd] px-1 text-[9px] font-bold leading-4 tabular-nums text-[#5c4bb8]';

/** A trigger button that owns a floating surface. */
export const POPOVER_TRIGGER =
  'flex touch-manipulation items-center gap-1 rounded-[7px] px-1.5 transition cursor-pointer';

export const POPOVER_TRIGGER_ACTIVE = 'bg-[#efeafd] text-[#5c4bb8]';
export const POPOVER_TRIGGER_IDLE = 'text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]';
