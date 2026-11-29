/**
 * The clamp maths for `PinnedPanel`, kept out of the component file so it is a plain function that
 * can be tested without a DOM (and so the component file exports only a component — the fast-refresh
 * rule in oxlint is a good hint about where behaviour ends and layout begins).
 *
 * Coordinates are viewport-relative, the same as `getBoundingClientRect()`, so "right" and "bottom"
 * mean *distance from the right/bottom edge of the viewport* exactly as CSS does.
 */

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PinnedRect {
  right: number;
  bottom: number;
  width: number;
  maxHeight: number;
}

/** Anchored to the workspace's bottom-right corner, above the canvas pill. */
export const PINNED_WIDTH = 264;
/** Breathing room from the workspace edges. */
export const PINNED_GAP = 12;
/** The canvas pill is 36 px tall and sits 12 px off the bottom — the panel starts above it. */
export const PILL_CLEARANCE = 56;
/** The centred selection bar lives in the top ~90 px of the workspace; do not grow into it. */
export const TOP_CLEARANCE = 96;
/** Below this the panel is a sliver, not a panel — but the workspace still wins (see below). */
export const PINNED_MIN_HEIGHT = 160;

/**
 * Where the panel goes.
 *
 *   · horizontally it never leaves the workspace: a workspace narrower than the panel wins, and the
 *     panel shrinks — it must never cover the Inspector or the drawer it is clamped inside.
 *   · vertically it starts above the canvas pill (`PILL_CLEARANCE`) and stops short of the centred
 *     selection bar (`TOP_CLEARANCE`), so the two floating surfaces it shares the canvas with stay
 *     usable. `PINNED_MIN_HEIGHT` is the floor: on a workspace shorter than that the panel keeps a
 *     readable size and would rather nudge into the selection-bar band than disappear.
 */
export function computePinnedRect(bounds: Bounds, width: number = PINNED_WIDTH): PinnedRect {
  const usableWidth = bounds.right - bounds.left - PINNED_GAP * 2;
  const usableHeight = bounds.bottom - bounds.top - PILL_CLEARANCE - TOP_CLEARANCE;
  return {
    right: bounds.right - PINNED_GAP,
    bottom: bounds.bottom - PILL_CLEARANCE,
    width: usableWidth > 0 ? Math.min(width, usableWidth) : width,
    maxHeight: Math.max(PINNED_MIN_HEIGHT, usableHeight),
  };
}
