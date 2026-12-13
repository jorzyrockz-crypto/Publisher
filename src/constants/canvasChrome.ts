/**
 * How heavy the editing chrome is — in **screen** pixels, not paper pixels.
 *
 * The selection box, its handles and the hover outline are drawn inside the page, and the page is
 * painted under `transform: scale(--sp-zoom)`. So a border written as `1.5px` is 1.5 px *of paper*:
 * at 40 % zoom — the zoom a poster or an A3 sheet is actually worked at — it lands at 0.6 screen px
 * and disappears into the artwork. The same arithmetic turned the twelve-pixel border band that
 * moves a selected box into a 4.8 px sliver, which is why a selected headline felt stuck.
 *
 * Everything here is therefore expressed in screen pixels and divided by the canvas zoom before it
 * is handed to CSS. `chrome()` does that, and `--sp-chrome` (a scalar: 1 / zoom, set on the paper by
 * `PageCanvas`) does the same job for the rules in `index.css` that cannot see the zoom prop.
 */
export const CANVAS_CHROME = {
  /** The emerald box around what you have selected. */
  selectionRing: 2,
  /** White hairline outside the ring, so a green box on green art still reads. */
  selectionHalo: 1,
  /** Corner and edge dots: the visible dot, then the part that catches the pointer. */
  handleDot: 9,
  handleBorder: 2,
  handleGrab: 26,
  /** The band inside the box that moves it. Ten screen px, never more than a fifth of the box. */
  dragBand: 10,
  dragBandMax: 0.2,
  /** What the pointer is over, before it is selected. Purple: "you can grab this". */
  hoverRing: 1.5,
  /** One element is emerald; several also get a grouped bounds box. */
  groupRing: 1,
  groupInset: 6,
  /** A locked element is selectable but not movable, and says so in amber. */
  lockRing: 2,
  /** The yellow diamond that morphs a shape. */
  adjustDot: 9,
  /** Rotation dot, stem and the gap it sits in above the box. */
  rotateDot: 18,
  rotateStem: 9,
  rotateGap: 6,
  /** How far a press must travel before it is a drag rather than a click. */
  dragThreshold: 4,
} as const;

/**
 * The floor for the selected object's transform chrome, on the page.
 *
 * Whatever the document has stacked, the chrome has to be in front of it. It used to be a child of the element's own
 * box, where a `z-index` is confined to that box's stacking context: the chrome was only ever compared with its own
 * backdrop, so the next element forward drew over all of it. Selecting a picture with a text box in front gave the
 * drag to the text box — and the far-back layers, the ones you cannot even click except from the layer list, are
 * precisely the ones with something in front of them.
 *
 * So the chrome is now its own layer, above the element list. Its height is *computed* from the tallest element on the
 * page rather than fixed here, because element `zIndex` is document data with no ceiling — `Bring to front` adds one
 * to the maximum every time it is pressed. This constant is the floor for a page with nothing much on it; it also
 * clears the app's own overlays, which are small and fixed: guides, the grid and the taped-poster grid stop at 40, the
 * connector overlay is 45, the marquee 50. The only thing deliberately above the chrome is the group frame at 5000,
 * which is thin, white-haloed and `pointer-events-none`.
 */
export const SELECTION_Z = 60;

/** Below this the chrome would have to be absurdly large in paper units to stay visible. */
export const MIN_CHROME_ZOOM = 0.05;

/** Screen pixels → paper pixels at this zoom, rounded so inline styles stay short. */
export const paperPx = (screenPx: number, zoom: number): number => {
  const value = screenPx / Math.max(zoom, MIN_CHROME_ZOOM);
  return Math.round(value * 100) / 100;
};

/** Screen pixels → a CSS length inside the page. */
export const chrome = (screenPx: number, zoom: number): string => `${paperPx(screenPx, zoom)}px`;

/**
 * The one scalar CSS needs: every rule that has to stay the same size on screen multiplies its
 * screen-pixel figure by this. `var(--sp-chrome, 1)` falls back to unscaled for anything rendered
 * outside a paper (galleries, print).
 */
export const chromeScale = (zoom: number): number =>
  Math.round((1 / Math.max(zoom, MIN_CHROME_ZOOM)) * 1000) / 1000;
