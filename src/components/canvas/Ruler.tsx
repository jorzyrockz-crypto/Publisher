import React from 'react';

/**
 * The rulers measure the **paper**, not the pasteboard.
 *
 * What was here: a hardcoded `step = 96` (paper's px/in) and a `40px` offset applied by the caller. Two
 * independent lies. The offset meant zero sat wherever the fixed strip happened to be — measured on a
 * 75 % Letter page, ruler `0"` was **184 px (2.56 in) left of the paper** — and the 96 meant that on a
 * banner, which is authored at 48 px per printed inch, every tick labelled `1"` was really two inches.
 *
 * Both are gone. `origin` is measured from the page's own rectangle by the caller (so it survives zoom,
 * scroll, a dragged paper and a spread), and `pxPerInch` comes from the page (`pxPerInchFor`), so an inch
 * is an inch on a letter sheet and on a tarpaulin.
 *
 * The ladder adapts to what is on screen: labels are only drawn when they would not collide, so a 4 ft
 * banner zoomed out reads `1'` and the same banner at 240 % reads `½"`-style subdivisions. Everything is
 * emitted in whole eighths of an inch, because that is the finest a tape measure gets and it keeps the
 * labels exact instead of `0.8333"`.
 */

/** Physical steps a ruler may label, in inches — the fractions a tape measure actually carries. */
const LADDER_IN = [1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 12, 24] as const;

/** Minimum space between two labels, in layout px. Below this they read as a smudge, so the step climbs. */
const MIN_LABEL_PX = 56;

/** Nothing draws a ruler that needs more than this many ticks; it means the maths has gone wrong. */
const MAX_TICKS = 4000;

export interface RulerTick {
  /** Distance from the page's edge, in **design** px. */
  position: number;
  /** Carries a number. */
  major: boolean;
  label?: string;
}

const EIGHTHS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'] as const;

/**
 * `0"`, `½"`, `6"`, `1'` — whole eighths, so the label is exact instead of `0.8333"`.
 *
 * A fraction has no whole part (`½"`, not `0½"`), and a tick that lands exactly on a foot is written in
 * feet. Everything else keeps the inch mark.
 */
export function formatInches(value: number): string {
  const eighths = Math.round(value * 8);
  const whole = Math.floor(eighths / 8);
  const rest = eighths - whole * 8;
  if (rest === 0 && whole === 0) return '0"';
  if (rest === 0 && whole % 12 === 0) return `${whole / 12}'`;
  return `${whole > 0 ? whole : ''}${EIGHTHS[rest]}"`;
}

/**
 * The ticks for one axis.
 *
 * `unit` is layout px per design px (`zoom / uiScale`), so the spacing test is against what is actually
 * painted. The labelled step is the smallest on the ladder whose spacing clears `MIN_LABEL_PX`; minors
 * are two rungs finer, which is four subdivisions where the ladder allows it.
 */
export function rulerTicks(lengthPx: number, pxPerInch: number, unit: number): RulerTick[] {
  const perInch = pxPerInch > 0 ? pxPerInch : 96;
  const scale = unit > 0 ? unit : 1;
  const spacing = (stepIn: number) => stepIn * perInch * scale;

  const labelStep = LADDER_IN.find((step) => spacing(step) >= MIN_LABEL_PX) ?? LADDER_IN[LADDER_IN.length - 1];
  const minorIndex = Math.max(0, LADDER_IN.indexOf(labelStep) - 2);
  const minorStep = LADDER_IN[minorIndex];

  // A page whose length is not a whole number of steps still gets its last tick inside the paper.
  const total = lengthPx / perInch;
  const ticks: RulerTick[] = [];
  const count = Math.ceil(total / minorStep) + 1;
  if (count > MAX_TICKS) return [];

  for (let i = 0; i < count; i += 1) {
    const inches = i * minorStep;
    const position = inches * perInch;
    if (position > lengthPx + 0.5) break;
    const ratio = inches / labelStep;
    const major = Math.abs(ratio - Math.round(ratio)) < 1e-6;
    ticks.push(major ? { position, major, label: formatInches(inches) } : { position, major });
  }
  return ticks;
}

interface RulerBaseProps {
  /** The page's extent along this axis, in design px. */
  length: number;
  /** Design px → visual px. */
  zoom: number;
  /**
   * Visual px → layout px, when the shell is scaled (docs/display-scale.md). Pointer maths keeps
   * `zoom`, because a pointer delta is a screen distance; tick positions need the painted scale.
   */
  layoutScale?: number;
  /** Design px per printed inch for **this page** — 96 on paper, 48 on a banner (`pxPerInchFor`). */
  pxPerInch: number;
  /** Where the page's edge sits inside the ruler strip, in layout px. Measured by the caller. */
  origin: number;
  /** Pointer position along the axis, in design px, when the pointer is over the page. */
  cursor?: number;
  onAddGuide: (position: number) => void;
}

interface HorizontalRulerProps extends RulerBaseProps {
  cursorX?: number;
}

export const HorizontalRuler: React.FC<HorizontalRulerProps> = ({
  length,
  zoom,
  layoutScale = 1,
  pxPerInch,
  origin,
  cursorX,
  onAddGuide,
}) => {
  /** Design unit → layout pixel, for everything drawn. */
  const unit = zoom * layoutScale;
  const ticks = rulerTicks(length, pxPerInch, unit);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // A pointer delta is a visual distance, so `zoom` — not `unit` — is the divisor. The rect is the
    // page's own left edge now, so this is a distance from the paper, not from the strip.
    const pos = Math.round((e.clientX - rect.left) / zoom);
    onAddGuide(pos);
  };

  return (
    <div
      data-ruler="horizontal"
      className="relative h-5 bg-white/80 backdrop-blur-xs border-b border-slate-200 select-none overflow-hidden cursor-row-resize"
      style={{ width: `${length * unit}px`, marginLeft: `${origin}px` }}
      onMouseDown={handleMouseDown}
      title="Click and drag downwards to create a horizontal guide line"
    >
      {ticks.map((tick) => {
        const x = tick.position * unit;
        return (
          <React.Fragment key={tick.position}>
            <div
              className={`absolute top-0 w-[1px] ${tick.major ? 'bottom-0 bg-slate-300' : 'bottom-0 bg-slate-200'}`}
              style={{ left: `${x}px`, height: tick.major ? undefined : '4px' }}
            />
            {tick.label !== undefined && (
              <span
                className="absolute top-0.5 text-[8.5px] font-mono font-medium text-slate-400 pl-1 pointer-events-none whitespace-nowrap"
                style={{ left: `${x}px` }}
              >
                {tick.label}
              </span>
            )}
          </React.Fragment>
        );
      })}

      {/* Hairline cursor tracker */}
      {cursorX !== undefined && cursorX >= 0 && cursorX <= length && (
        <div
          className="absolute top-0 bottom-0 w-[1.5px] bg-indigo-600 pointer-events-none z-10 shadow-xs"
          style={{ left: `${cursorX * unit}px` }}
        />
      )}
    </div>
  );
};

interface VerticalRulerProps extends RulerBaseProps {
  cursorY?: number;
}

export const VerticalRuler: React.FC<VerticalRulerProps> = ({
  length,
  zoom,
  layoutScale = 1,
  pxPerInch,
  origin,
  cursorY,
  onAddGuide,
}) => {
  /** Design unit → layout pixel, for everything drawn. */
  const unit = zoom * layoutScale;
  const ticks = rulerTicks(length, pxPerInch, unit);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.round((e.clientY - rect.top) / zoom);
    onAddGuide(pos);
  };

  return (
    <div
      data-ruler="vertical"
      className="relative w-5 bg-white/80 backdrop-blur-xs border-r border-slate-200 select-none overflow-hidden cursor-col-resize"
      style={{ height: `${length * unit}px`, marginTop: `${origin}px` }}
      onMouseDown={handleMouseDown}
      title="Click and drag rightwards to create a vertical guide line"
    >
      {ticks.map((tick) => {
        const y = tick.position * unit;
        return (
          <React.Fragment key={tick.position}>
            <div
              className={`absolute left-0 w-full ${tick.major ? 'h-[1px] bg-slate-300' : 'h-[1px] bg-slate-200'}`}
              style={{ top: `${y}px`, width: tick.major ? undefined : '4px' }}
            />
            {tick.label !== undefined && (
              <span
                className="absolute left-0.5 text-[8.5px] font-mono font-medium text-slate-400 pointer-events-none whitespace-nowrap"
                style={{ top: `${y + 1}px` }}
              >
                {tick.label}
              </span>
            )}
          </React.Fragment>
        );
      })}

      {cursorY !== undefined && cursorY >= 0 && cursorY <= length && (
        <div
          className="absolute left-0 right-0 h-[1.5px] bg-indigo-600 pointer-events-none z-10 shadow-xs"
          style={{ top: `${cursorY * unit}px` }}
        />
      )}
    </div>
  );
};
