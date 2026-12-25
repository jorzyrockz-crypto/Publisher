import React from 'react';
import { beginGuideGesture } from '../../utils/guideGesture';
import { isOverRuler, type GuideSnapInput } from '../../utils/guideSnap';

/** The default for a caller that has no snap context — an isolated ruler in a test or a preview. */
const emptyGuideSnap = () => ({}) as Omit<
  GuideSnapInput,
  'raw' | 'pageSize' | 'zoom' | 'orientation' | 'shift' | 'alt'
>;

/**
 * The rulers measure the **paper**, across the **whole track**.
 *
 * Two bugs lived here, both visible by measuring a screenshot:
 *
 *   1. A hardcoded `40px` strip offset meant zero sat wherever the fixed strip happened to be. On a 75 %
 *      Letter page ruler `0"` was 184 px (2.56 in) left of the paper, and the error grew with zoom because
 *      a fixed offset does not scale while the paper does.
 *   2. `step = 96` assumed paper's resolution. A tarpaulin is authored at 48 px per printed inch, so on a
 *      banner every tick labelled `1"` was really two inches.
 *
 * What replaced them:
 *
 *   - `origin` is measured from the page's own `getBoundingClientRect()` against the ruler's rect, so zero
 *     is the paper's edge at every zoom, scroll, window size and panel state.
 *   - `pxPerInch` comes from the page (`pxPerInchFor`), so an inch is an inch on paper and on a banner.
 *   - The track is drawn for its **whole length**, including the negative region left of / above the paper
 *     and the region past its far edge, so the ruler no longer stops dead at `11"`.
 *   - Everything outside `[origin, origin + pageSpan]` is shaded `#f1f5f9` and the paper span is white, so
 *     the sheet's exact bounds are readable at a glance on both axes.
 */

/** Physical steps a ruler may label, in inches — the fractions a tape measure actually carries. */
const LADDER_IN = [1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 12, 24] as const;

/** Minimum space between two labels, in layout px. Below this they read as a smudge, so the step climbs. */
const MIN_LABEL_PX = 56;

/** Nothing draws a ruler that needs more than this many ticks; it means the maths has gone wrong. */
const MAX_TICKS = 4000;

/**
 * The two tones, per theme.
 *
 * Light: the paper is bright and everything that is not paper is muted, so the sheet's bounds read at a glance.
 *
 * Dark: the same *relationship*, inverted. A #ffffff band twelve pixels tall across the top of a #131720 canvas
 * is the brightest object in the app — and it is a measuring instrument, not content. The paper keeps a touch
 * more light than the pasteboard (so the sheet's edge is still findable) and stops being a light source. The
 * ruler takes the muted step for the region beyond the paper, the way it takes the bright one in light mode.
 */
const FILLS = {
  light: { paper: '#ffffff', outside: '#f1f5f9' },
  dark: { paper: '#222836', outside: '#131720' },
} as const;

type RulerTheme = keyof typeof FILLS;

/**
 * What the ruler is counting.
 *
 * A tarpaulin is sold by the foot, so it reads in feet; paper reads in inches. A **tarpapel is not a length at
 * all** — it is N sheets of A4 glued together, and the thing the teacher lays out against is where the sheets
 * meet. So it reads in sheets: whole ones labelled, the seam itself the major tick.
 */
export interface SheetRuler {
  /** Printed width of one sheet as it lands on the page, in design px (printable area, not the cut sheet). */
  sheetSize: number;
  /** Sheets across this axis. */
  count: number;
  /**
   * Where the printer actually cuts, in design px from the page's leading edge — `count − 1` seams.
   *
   * Not `i × page / count`: the sheets advance by `printable − overlap` after the artwork is fitted and
   * centred, so on a Letter poster the first seam is 2.6 cm from an even split. When this is missing the ruler
   * falls back to an even split, which is right only for a grid that happens to divide the page.
   */
  seams?: number[];
}

export interface RulerTick {
  /** Distance from the track's start, in **layout** px. Negative to the left of / above the paper. */
  position: number;
  /** Signed inches from the paper's edge — the number under the tick. Unused by the sheet dialect. */
  inches: number;
  /** Carries a number. */
  major: boolean;
  label?: string;
}

const EIGHTHS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'] as const;

/**
 * `0"`, `½"`, `6"`, `1'`, `-2"` — whole eighths, so the label is exact instead of `0.8333"`.
 *
 * A fraction has no whole part (`½"`, not `0½"`), a tick that lands exactly on a foot is written in feet,
 * and the negative region past the paper's leading edge keeps its sign.
 */
export function formatInches(value: number): string {
  const sign = value < 0 ? '-' : '';
  const eighths = Math.round(Math.abs(value) * 8);
  const whole = Math.floor(eighths / 8);
  const rest = eighths - whole * 8;
  if (rest === 0 && whole === 0) return '0"';
  if (rest === 0 && whole % 12 === 0) return `${sign}${whole / 12}'`;
  return `${sign}${whole > 0 ? whole : ''}${EIGHTHS[rest]}"`;
}

/** `Sheet 1`, `Sheet 2` … counting from one, the way a courier counts. */
export function formatSheet(index: number): string {
  return `S${index}`;
}

/** Layout px per printed inch, for this page at this zoom. */
const pxPerInchLayout = (pxPerInch: number, unit: number) =>
  (pxPerInch > 0 ? pxPerInch : 96) * (unit > 0 ? unit : 1);

/**
 * The labelled step: the smallest on the ladder whose spacing clears `MIN_LABEL_PX` on screen.
 * Minors are two rungs finer, which is four subdivisions wherever the ladder allows it.
 */
export function labelStepFor(pxPerInch: number, unit: number): number {
  const perInch = pxPerInchLayout(pxPerInch, unit);
  return LADDER_IN.find((step) => step * perInch >= MIN_LABEL_PX) ?? LADDER_IN[LADDER_IN.length - 1];
}

/** The minor step that goes with a given label step. */
const minorStepFor = (labelStep: number): number => {
  const index = LADDER_IN.indexOf(labelStep as (typeof LADDER_IN)[number]);
  return LADDER_IN[Math.max(0, index - 2)];
};

/**
 * Ticks for the **whole track**, in layout px, including the negative region.
 *
 * `origin` is the page's leading edge in layout px and `pageLength` is the page's extent in design px, so
 * the paper occupies `[origin, origin + pageLength * unit]`. Ticks are stepped in inches from the paper's
 * own zero, which is what makes `-2"` and `12"` mean what they say.
 */
export function trackTicks(
  trackLength: number,
  origin: number,
  pageLength: number,
  pxPerInch: number,
  unit: number
): RulerTick[] {
  void pageLength; // the paper's extent is drawn as shading, not as a tick range
  const scale = unit > 0 ? unit : 1;
  const perInch = pxPerInchLayout(pxPerInch, scale);
  const labelStep = labelStepFor(pxPerInch, scale);
  const step = minorStepFor(labelStep);

  const span = step * perInch;
  if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(trackLength) || trackLength <= 0) return [];

  const first = Math.floor((0 - origin) / span);
  const last = Math.ceil((trackLength - origin) / span);
  if (last - first > MAX_TICKS) return [];

  const ticks: RulerTick[] = [];
  for (let i = first; i <= last; i += 1) {
    const inches = i * step;
    const position = origin + inches * perInch;
    const ratio = inches / labelStep;
    const major = Math.abs(ratio - Math.round(ratio)) < 1e-6;
    ticks.push(major ? { position, inches, major, label: formatInches(inches) } : { position, inches, major });
  }
  return ticks;
}

/**
 * Ticks for a **tarpapel**, in layout px: every seam the printer makes is a major tick and every quarter sheet a
 * minor one, so the grid on the ruler is the grid the sheets are cut on.
 *
 * A sheet is `sheetSize` design px and the seams come from `sheet.seams` where the caller knows them. The page is
 * rarely a whole number of advances, so the last sheet is its remainder: ticks stop at the page's far edge rather
 * than marching past it into sheets that do not exist.
 *
 * Materials are counted in **numbering** fashion: the paper is 1-based, so `S1` is sheet 1 and no seam is `S2`.
 */
export function sheetTicks(
  trackLength: number,
  origin: number,
  pageLength: number,
  sheet: SheetRuler,
  unit: number
): RulerTick[] {
  if (!(sheet.sheetSize > 0) || !(sheet.count > 0) || !(trackLength > 0) || !Number.isFinite(unit)) return [];
  const scale = unit > 0 ? unit : 1;

  // The seam positions in design px: the printer's own where we have them, an even split otherwise.
  const seamsInPage =
    sheet.seams && sheet.seams.length === Math.max(0, sheet.count - 1)
      ? sheet.seams
      : Array.from({ length: Math.max(0, sheet.count - 1) }, (_, i) => ((i + 1) * pageLength) / sheet.count);
  // Sheet boundaries, 0 … pageLength, are the sheet edges; the interior ones are the seams.
  const boundaries = [0, ...seamsInPage, pageLength].sort((a, b) => a - b);

  const paperStart = origin;
  const paperEnd = origin + pageLength * scale;
  const ticks: RulerTick[] = [];
  const push = (designPx: number, major: boolean, label?: string) => {
    const position = paperStart + designPx * scale;
    if (position < paperStart - 0.5 || position > paperEnd + 0.5) return;
    ticks.push({ position, inches: designPx / 96, major, label });
  };

  // How many sheets fit on screen before the labels collide.
  const perSheetLayout = sheet.sheetSize * scale;
  const labelEvery =
    perSheetLayout >= MIN_LABEL_PX ? 1 : perSheetLayout * 2 >= MIN_LABEL_PX ? 2 : Math.max(1, Math.ceil(MIN_LABEL_PX / perSheetLayout));

  boundaries.forEach((edge, i) => {
    const isFirst = i === 0;
    const isLast = i === boundaries.length - 1;
    // S1 at the page's start, then S2 at the first seam — numbering runs in step with the sheets.
    const labelWanted = i % labelEvery === 0 && !isLast;
    push(edge, true, labelWanted ? formatSheet(i + 1) : undefined);
    if (isFirst || isLast) return;

    // Quarter-sheet minors inside the span between this seam and the next boundary.
    const next = boundaries[i + 1];
    const span = next - edge;
    if (span <= 0) return;
    const divisions = labelEvery === 1 ? 4 : 2;
    for (let q = 1; q < divisions; q += 1) push(edge + (span * q) / divisions, false);
  });

  if (ticks.length > MAX_TICKS) return [];
  return ticks;
}

/**
 * The page's own ladder, from 0 to its far edge, in **design** px.
 *
 * `unit` is not used for the positions — those are a property of the page — it only decides how fine the
 * ladder can be before the labels collide. `trackTicks` is the other half of the pair and works in *layout*
 * px, because it starts from a measured origin; the two units are named in both signatures for that reason.
 */
export function rulerTicks(lengthPx: number, pxPerInch: number, unit: number): RulerTick[] {
  const perInch = pxPerInch > 0 ? pxPerInch : 96;
  const labelStep = labelStepFor(pxPerInch, unit);
  const step = minorStepFor(labelStep);

  const total = lengthPx / perInch;
  const ticks: RulerTick[] = [];
  const count = Math.ceil(total / step) + 1;
  if (count > MAX_TICKS) return [];

  for (let i = 0; i < count; i += 1) {
    const inches = i * step;
    const position = inches * perInch;
    if (position > lengthPx + 0.5) break;
    const ratio = inches / labelStep;
    const major = Math.abs(ratio - Math.round(ratio)) < 1e-6;
    ticks.push(major ? { position, inches, major, label: formatInches(inches) } : { position, inches, major });
  }
  return ticks;
}

interface RulerBaseProps {
  /**
   * Which theme's tones to draw with.
   *
   * Passed rather than read from the context: these two components are pure measuring instruments that a check
   * renders directly, and the theme is the one piece of app state they need. Reading it here would put a context
   * hook on the hot path of a component that re-renders on every zoom.
   */
  theme?: RulerTheme;
  /** The ruler track's full length in layout px — the strip it fills, not just the paper. */
  trackLength: number;
  /** The paper's extent along this axis, in design px. */
  pageLength: number;
  /**
   * Pointer → design px along the guide's own axis, measured against **the paper on screen**.
   *
   * Supplied by the workspace, which is the only thing that knows where the active sheet actually is. It
   * replaces the old `rect + origin + unit` arithmetic here, which was wrong three ways at once: it used the
   * ruler's own axis (`clientX` on the top ruler, so pulling *down* never moved the guide), it measured the
   * origin from whichever strip the press landed on rather than the axis the guide lives in, and it trusted a
   * `origin` state that goes stale whenever the paper moves without a resize event.
   */
  measureGuide?: (clientX: number, clientY: number, orientation: 'horizontal' | 'vertical') => number;
  /**
   * The paper's extent on the **other** axis, in design px — its height for the top ruler, its width for the
   * left one.
   *
   * This is the size of the guide the ruler creates: the top ruler draws a vertical guide, whose position is
   * a y value, so it is bounded by the page's height. Optional so an isolated ruler (a check, a preview) can
   * stand alone; when absent it falls back to `pageLength`, which is right for a square page.
   */
  pageCrossLength?: number;
  /** Design px → visual px. */
  zoom: number;
  /**
   * **Layout px per visual px** — the reciprocal of the shell scale, i.e. `1 / uiScale`.
   *
   * Named for the direction it is applied, because the divide/multiply confusions here are not hypothetical:
   * a visual delta (a `clientX` difference, a measured rect width) becomes layout px by multiplying by this,
   * and layout px becomes visual by dividing by it. `docs/display-scale.md`.
   */
  inverseLayoutScale?: number;
  /** Design px per printed inch for **this page** — 96 on paper, 48 on a banner (`pxPerInchFor`). */
  pxPerInch: number;
  /**
   * The paper's own measured extent along this axis, in **layout** px, from `getBoundingClientRect()`.
   *
   * When present it *is* the paper's far edge, so `unit = measuredPageLength / pageLength` and the white
   * band ends exactly where the sheet does — no accumulation of an assumed zoom that is a hair off the
   * browser's own rendering. Absent (before the first measurement) it falls back to `zoom * inverseLayoutScale`.
   */
  measuredPageLength?: number;
  /** Layout px from the track's start to the paper's leading edge. Measured by the caller. */
  origin: number;
  /**
   * When set, this axis is a **tarpapel**: it ticks sheets instead of inches, because that is the unit the
   * poster is assembled in. Absent for paper and banners, which measure length.
   */
  sheet?: SheetRuler;
  /** Pointer position along the track, in layout px from the track's start. */
  cursor?: number;
  /**
   * A live, uncommitted guide position while the pointer is down on the ruler, or `null` when the
   * gesture ends. The parent paints it; nothing is written to the document until the drag finishes.
   *
   * Present only because the old `onAddGuide`-on-press made the drag meaningless: the guide was
   * committed at the press point and the movement was thrown away, so the gesture could not position
   * what it created.
   */
  onGuideDraft?: (position: number | null, outside: boolean) => void;
  /** Committed on release, inside the page only. A press with no movement commits nothing. */
  onAddGuide: (position: number) => void;
  /**
   * Everything snapping needs except the pointer: other guides, margins, grid, the inch scale. Called on
   * every move so a toggle flipped mid-drag takes effect immediately.
   */
  guideSnap?: () => Omit<GuideSnapInput, 'raw' | 'pageSize' | 'zoom' | 'orientation' | 'shift' | 'alt'>;
}

/**
 * A press on a ruler begins a guide drag; the release commits it.
 *
 * Photoshop's gesture, and the one the rulers have always *claimed* in their tooltips: pull from the
 * ruler, keep the button down, release where you want the line. The old code committed on press, so
 * the drag did nothing and the only way to correct a guide was delete-and-retry.
 *
 * A press with no movement is deliberately a no-op now: the guide is created by dragging, not by
 * clicking. `onAddGuide` therefore fires only when the pointer has actually moved.
 */
function beginGuideDrag(
  event: React.MouseEvent<HTMLDivElement>,
  /** The axis of the guide this ruler creates — `y` for a horizontal guide off the top ruler. */
  guideAxis: 'x' | 'y',
  inverseLayoutScale: number,
  origin: number,
  unit: number,
  /** The page's extent **along this ruler's ticks** — its width for the top ruler, its height for the left. */
  pageSize: number,
  /**
   * The page's extent **across** the guide this ruler creates — its height for the top ruler, its width for
   * the left. The guide is measured against this, not against `pageSize`: a horizontal guide runs across the
   * page's width but *lives* in its height, so clamping to the width put every horizontal guide at 816 px and
   * limited a Letter page to 816 of its 1056. The two differ on every non-square page.
   */
  guideAxisSize: number,
  onGuideDraft: ((position: number | null, outside: boolean) => void) | undefined,
  onAddGuide: (position: number) => void,
  snap: () => Omit<GuideSnapInput, 'raw' | 'pageSize' | 'zoom' | 'orientation' | 'shift' | 'alt'>,
  zoom: number,
  measureGuide?: (clientX: number, clientY: number, orientation: 'horizontal' | 'vertical') => number
) {
  if (event.button !== 0) return;
  event.preventDefault();

  const rect = event.currentTarget.getBoundingClientRect();
  const scale = inverseLayoutScale > 0 ? inverseLayoutScale : 1;
  /**
   * The top ruler's ticks run along **x**; the guide it creates is **horizontal**, which lives at a **y**.
   *
   * The two axes were the same variable here, and that is what made the top ruler unusable in the browser:
   * every pointer move was measured with `clientX`, which does not change as you pull *down*, so the draft
   * froze at the x where the press began and the release committed that. The left ruler was coincidentally
   * right, which is why the gesture "worked" in one direction and not the other.
   */
  const horizontalGuide = guideAxis === 'y';
  /**
   * Pointer → design px, measured against the paper.
   *
   * `measureGuide` is the real answer: the workspace reads the active sheet's rect, so the guide lands on the
   * tick under the pointer at every zoom, scroll and panel state. The arithmetic below is the fallback for a
   * ruler rendered on its own (a check, a preview) with no workspace to ask — it is right for the left ruler
   * and only approximate for the top one, which is exactly the bug this prop exists to remove from the app.
   */
  const orientation = horizontalGuide ? 'horizontal' : 'vertical';
  const designAt = (e: MouseEvent | React.MouseEvent) =>
    measureGuide
      ? measureGuide(e.clientX, e.clientY, orientation)
      : ((horizontalGuide ? e.clientY - rect.top : e.clientX - rect.left) * scale - origin) /
        (unit > 0 ? unit : 1);

  beginGuideGesture(event, {
    orientation,
    zoom,
    pageSize: guideAxisSize,
    pagePositionAt: designAt,
    /*
     * The cancel zone is the ruler you pulled from, not the page's edge.
     *
     * A guide dragged out of the top ruler is abandoned by dragging it *back onto* that ruler — Publisher's
     * model, and the one that lets a guide sit anywhere on the pasteboard rather than only over the sheet.
     * A press begins inside the strip, so this reads false until the pointer has left and returned.
     */
    isOutsidePage: (e) => isOverRuler(e.clientX, e.clientY, 0),
    snap,
    onDraft: (position, outside) => onGuideDraft?.(position, outside),
    onCommit: (position) => onAddGuide(position),
    // Released back on the ruler: creating is cancelled. Nothing is added and nothing is recorded.
    onOutside: () => onGuideDraft?.(null, false),
    onCancel: () => onGuideDraft?.(null, false),
  });
}

/** Where the paper sits along the track, in layout px. Shared by both axes. *//** Where the paper sits along the track, in layout px. Shared by both axes. */
function paperSpan(trackLength: number, origin: number, pageLength: number, unit: number) {
  const span = pageLength * (unit > 0 ? unit : 1);
  const left = Math.max(0, Math.min(trackLength, origin));
  const right = Math.max(0, Math.min(trackLength, origin + span));
  return { start: left, width: Math.max(0, right - left) };
}

interface HorizontalRulerProps extends RulerBaseProps {
  cursorX?: number;
}

export const HorizontalRuler: React.FC<HorizontalRulerProps> = ({
  theme = 'light',
  trackLength,
  pageLength,
  pageCrossLength,
  zoom,
  inverseLayoutScale = 1,
  pxPerInch,
  measuredPageLength,
  sheet,
  origin,
  cursorX,
  onAddGuide,
  onGuideDraft,
  guideSnap = emptyGuideSnap,
  measureGuide,
}) => {
  /**
   * Design unit → layout pixel, for everything drawn.
   *
   * The measurement wins when there is one: it is the sheet as the browser actually painted it, so the
   * white band cannot drift from the paper by a fraction of a pixel per inch. The zoom is only the
   * fallback for the frame before the first measurement lands.
   */
  const fills = FILLS[theme];
  const unit = measuredPageLength && pageLength > 0 ? measuredPageLength / pageLength : zoom * inverseLayoutScale;
  const ticks = sheet
    ? sheetTicks(trackLength, origin, pageLength, sheet, unit)
    : trackTicks(trackLength, origin, pageLength, pxPerInch, unit);
  const paper = paperSpan(trackLength, origin, pageLength, unit);

  // `rect` and `clientX` are both *visual* px, so the delta converts to layout px by multiplying by
  // `inverseLayoutScale` — the old code divided by the shell scale, which put a guide at 1/uiScale² of its
  // click. Then layout px → design px by the same `unit` the ticks are drawn with, so a guide lands where
  // the tick under the pointer says it will.
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) =>
    beginGuideDrag(
      e,
      'y',
      inverseLayoutScale,
      origin,
      unit,
      pageLength,
      pageCrossLength ?? pageLength,
      onGuideDraft,
      onAddGuide,
      guideSnap,
      zoom,
      measureGuide
    );

  return (
    <div
      data-ruler="horizontal"
      data-ruler-track="true"
      className="absolute inset-0 select-none overflow-hidden cursor-row-resize"
      style={{ width: '100%' }}
      onMouseDown={handleMouseDown}
      title="Drag down to place a horizontal guide"
    >
      {/* Outside the paper: muted. The paper span itself: white. Both span the full track height. */}
      <div
        data-ruler-shade="before"
        className="absolute inset-y-0 left-0"
        style={{ width: `${paper.start}px`, backgroundColor: fills.outside }}
      />
      <div
        data-ruler-shade="paper"
        className="absolute inset-y-0"
        style={{ left: `${paper.start}px`, width: `${paper.width}px`, backgroundColor: fills.paper }}
      />
      <div
        data-ruler-shade="after"
        className="absolute inset-y-0 right-0"
        style={{
          left: `${paper.start + paper.width}px`,
          backgroundColor: fills.outside,
        }}
      />

      {ticks.map((tick) => {
        const x = tick.position;
        if (x < -1 || x > trackLength + 1) return null;
        const onPaper = tick.position >= paper.start - 0.5 && tick.position <= paper.start + paper.width + 0.5;
        return (
          <React.Fragment key={tick.inches}>
            {/* A major tick runs the full strip height: `top-0` alone with no `bottom` anchor is a zero-length
                box, which is why the numbered ticks were invisible while the minor ones showed. */}
            <div
              className={`absolute top-0 w-[1px] ${
                tick.major ? 'bottom-0' : ''
              } ${
                tick.major
                  ? onPaper
                    ? 'bg-slate-400 dark:!bg-[#8b96a3]'
                    : 'bg-slate-300 dark:!bg-[#5b6678]'
                  : 'bg-slate-300/70 dark:!bg-[#5b6678]/70'
              }`}
              style={{ left: `${x}px`, height: tick.major ? undefined : '4px' }}
            />
            {tick.label !== undefined && (
              <span
                className={`absolute top-0.5 text-[8.5px] font-mono font-medium pl-1 pointer-events-none whitespace-nowrap ${
                  onPaper
                    ? 'text-slate-500 dark:text-slate-200'
                    : 'text-slate-400 dark:text-slate-400'
                }`}
                style={{ left: `${x}px` }}
              >
                {tick.label}
              </span>
            )}
          </React.Fragment>
        );
      })}

      {/* Hairline cursor tracker — same coordinate space as the track, so it sits under the pointer. */}
      {cursorX !== undefined && Number.isFinite(cursorX) && cursorX >= 0 && cursorX <= trackLength && (
        <div
          data-ruler-cursor="horizontal"
          className="absolute top-0 bottom-0 w-[1.5px] bg-indigo-600 pointer-events-none z-10 shadow-xs"
          style={{ left: `${cursorX}px` }}
        />
      )}
    </div>
  );
};

interface VerticalRulerProps extends RulerBaseProps {
  cursorY?: number;
}

export const VerticalRuler: React.FC<VerticalRulerProps> = ({
  theme = 'light',
  trackLength,
  pageLength,
  pageCrossLength,
  zoom,
  inverseLayoutScale = 1,
  pxPerInch,
  measuredPageLength,
  sheet,
  origin,
  cursorY,
  onAddGuide,
  onGuideDraft,
  guideSnap = emptyGuideSnap,
  measureGuide,
}) => {
  /** Design unit → layout pixel, for everything drawn. See `HorizontalRuler` for why the measurement wins. */
  const unit = measuredPageLength && pageLength > 0 ? measuredPageLength / pageLength : zoom * inverseLayoutScale;
  const ticks = sheet
    ? sheetTicks(trackLength, origin, pageLength, sheet, unit)
    : trackTicks(trackLength, origin, pageLength, pxPerInch, unit);
  const paper = paperSpan(trackLength, origin, pageLength, unit);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) =>
    beginGuideDrag(
      e,
      'x',
      inverseLayoutScale,
      origin,
      unit,
      pageLength,
      pageCrossLength ?? pageLength,
      onGuideDraft,
      onAddGuide,
      guideSnap,
      zoom,
      measureGuide
    );

  const fills = FILLS[theme];

  return (
    <div
      data-ruler="vertical"
      data-ruler-track="true"
      className="absolute inset-0 select-none overflow-hidden cursor-col-resize"
      style={{ height: '100%' }}
      onMouseDown={handleMouseDown}
      title="Drag right to place a vertical guide"
    >
      <div
        data-ruler-shade="before"
        className="absolute inset-x-0 top-0"
        style={{ height: `${paper.start}px`, backgroundColor: fills.outside }}
      />
      <div
        data-ruler-shade="paper"
        className="absolute inset-x-0"
        style={{ top: `${paper.start}px`, height: `${paper.width}px`, backgroundColor: fills.paper }}
      />
      <div
        data-ruler-shade="after"
        className="absolute inset-x-0 bottom-0"
        style={{ top: `${paper.start + paper.width}px`, backgroundColor: fills.outside }}
      />

      {ticks.map((tick) => {
        const y = tick.position;
        if (y < -1 || y > trackLength + 1) return null;
        const onPaper = tick.position >= paper.start - 0.5 && tick.position <= paper.start + paper.width + 0.5;
        return (
          <React.Fragment key={tick.inches}>
            {/* `left-0` with no `right` anchor is the vertical form of the same zero-length bug. */}
            <div
              className={`absolute left-0 h-[1px] ${
                tick.major ? 'right-0' : ''
              } ${
                tick.major
                  ? onPaper
                    ? 'bg-slate-400 dark:!bg-[#8b96a3]'
                    : 'bg-slate-300 dark:!bg-[#5b6678]'
                  : 'bg-slate-300/70 dark:!bg-[#5b6678]/70'
              }`}
              style={{ top: `${y}px`, width: tick.major ? undefined : '4px' }}
            />
            {tick.label !== undefined && (
              <span
                className={`absolute left-0.5 text-[8.5px] font-mono font-medium pointer-events-none whitespace-nowrap ${
                  onPaper
                    ? 'text-slate-500 dark:text-slate-200'
                    : 'text-slate-400 dark:text-slate-400'
                }`}
                style={{ top: `${y + 1}px` }}
              >
                {tick.label}
              </span>
            )}
          </React.Fragment>
        );
      })}

      {cursorY !== undefined && Number.isFinite(cursorY) && cursorY >= 0 && cursorY <= trackLength && (
        <div
          data-ruler-cursor="vertical"
          className="absolute left-0 right-0 h-[1.5px] bg-indigo-600 pointer-events-none z-10 shadow-xs"
          style={{ top: `${cursorY}px` }}
        />
      )}
    </div>
  );
};
