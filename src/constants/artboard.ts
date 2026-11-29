/**
 * The chrome beside a paper, in screen px: the clearance between the paper and its buttons, and the
 * buttons themselves.
 */
export const CHROME_CLEARANCE = 8;
export const CHROME_COLUMN = 32;

/** The zoom ladder's floor — the smallest the canvas can go. */
export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 3;

/**
 * The zoom levels the status-bar menu offers, largest first.
 *
 * Canva's list with its 10 % row dropped: `MIN_ZOOM` is 0.2 here, so 25 % is the lowest level the canvas
 * will hold — offering a preset that lands on the clamp would just look broken.
 */
export const ZOOM_PRESETS = [3, 2, 1.25, 1, 0.75, 0.5, 0.25] as const;

/**
 * What the chrome needs beside a paper, in screen px, at the tightest zoom:
 *
 *   across  — 8 px clearance + 32 px column                       = 40
 *   down    — the name above it (20 px row + 6 px gap) plus the
 *             size below it (13 px line + 5 px gap)               = 44
 *
 * The vertical figure is the one people notice: two rows of papers any closer and one row's size line
 * sits on the next row's name.
 */
export const CHROME_ROOM_X = CHROME_CLEARANCE + CHROME_COLUMN;
export const CHROME_ROOM_Y = 20 + 6 + 13 + 5;

/**
 * Distance between two artboards on the pasteboard, in design px — the gutter, and the row gap.
 *
 * It is not cosmetic and it is not a guess. The chrome is a constant size in screen px while the
 * pasteboard scales with the zoom, so the worst case is the smallest zoom on the ladder:
 *
 *   max(40 / 0.2, 44 / 0.2) = 220 design px, plus 20 px of air → 240
 *
 * That is why nothing has to scale, hide or re-style per zoom step: the space is already reserved.
 * Any artboard layout the app produces uses this gap, and any document that arrives with papers
 * closer than this is tidied once on load.
 */
export const ARTBOARD_GAP = 240;
