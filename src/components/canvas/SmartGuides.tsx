import React from 'react';
import type { EqualGap, SnapEdge } from '../../utils/snapping';

/**
 * Smart guides, as the person sees them.
 *
 * The drag used to draw one full-width pink line per axis. That is enough to say "something is aligned" and not
 * enough to say *what with*: a line across the whole sheet does not tell you whether your left edge found a margin
 * or another box, and it cannot express the one measurement that matters when setting a row — the gap.
 *
 * So this draws three things, each answering a question the line could not:
 *
 *   · **A line that spans only the boxes involved**, plus a hairline the rest of the way, so the alignment is
 *     local and the page stays legible while you work. The `centre` / `edge` badge says which of your three edges
 *     found the line, because "centred" and "left" are different layouts that look the same at a glance.
 *   · **Equal-spacing brackets** — two calibrated spans with end ticks, drawn on the moving box's own centre line —
 *     when the gap you are creating matches the gap beside it.
 *   · **A distance pill** per gap, centred on the span, in the same pixels the Inspector reports so the number is
 *     never a surprise when the box is dropped.
 *
 * Everything is `pointer-events-none` and hidden from assistive tech: it is a visual confirmation of what the drag
 * is already doing, and a screen reader gets the same information from the geometry it can query afterwards.
 */

const GUIDE = '#ec4899'; // pink-500 — the colour the guides have always been
const TICK = 6;

const EdgeBadge: React.FC<{ edge: SnapEdge; vertical: boolean }> = ({ edge, vertical }) => {
  const label = edge.role === 'center' ? 'centre' : edge.role === 'start' ? (vertical ? 'left' : 'top') : vertical ? 'right' : 'bottom';
  return (
    <span
      className="absolute z-50 pointer-events-none select-none rounded-[3px] px-1 py-px text-[9px] font-bold uppercase tracking-wide text-white"
      style={{
        background: GUIDE,
        ...(vertical
          ? { left: edge.line + 4, top: `calc(50% - 9px)` }
          : { top: edge.line + 4, left: `calc(50% - 18px)` }),
      }}
    >
      {label}
    </span>
  );
};

/**
 * One guide line. `span` is the interval along the line the two boxes share — the line is solid there and a
 * hairline everywhere else, which is the difference between "aligned to that box" and "aligned to something".
 */
const GuideLine: React.FC<{ edge: SnapEdge; vertical: boolean; span?: { from: number; to: number }; page: number }> = ({
  edge,
  vertical,
  span,
  page,
}) => {
  const from = Math.max(0, Math.min(span?.from ?? 0, page));
  const to = Math.max(from, Math.min(span?.to ?? page, page));
  return (
    <>
      {/* The full-length hairline: the line's existence, quietly. */}
      <div
        className="absolute z-40 pointer-events-none"
        style={{
          background: GUIDE,
          opacity: 0.28,
          ...(vertical ? { top: 0, bottom: 0, width: 1, left: edge.line } : { left: 0, right: 0, height: 1, top: edge.line }),
        }}
      />
      {/* The solid part: the stretch the two boxes actually share. */}
      <div
        className="absolute z-40 pointer-events-none"
        style={{
          background: GUIDE,
          boxShadow: `0 0 4px ${GUIDE}`,
          ...(vertical
            ? { left: edge.line, width: 1.5, top: from, height: Math.max(2, to - from) }
            : { top: edge.line, height: 1.5, left: from, width: Math.max(2, to - from) }),
        }}
      />
    </>
  );
};

/** The two calibrated spans of an equal gap, with a pixel pill centred on each. */
const GapBrackets: React.FC<{ gap: EqualGap }> = ({ gap }) => {
  const horizontal = gap.axis === 'x';
  return (
    <>
      {[gap.first, gap.second].map((segment, index) => {
        const length = Math.max(0, segment.to - segment.from);
        if (length < 1) return null;
        const distance = Math.round(length);
        return (
          <React.Fragment key={index}>
            {/* The span itself. */}
            <div
              className="absolute z-40 pointer-events-none"
              style={{
                background: GUIDE,
                ...(horizontal
                  ? { top: segment.across, height: 2, left: segment.from, width: length }
                  : { left: segment.across, width: 2, top: segment.from, height: length }),
              }}
            />
            {/* End ticks, so a span reads as a measurement rather than a dash. */}
            {[segment.from, segment.to].map((position) => (
              <div
                key={`${index}-${position}`}
                className="absolute z-40 pointer-events-none"
                style={{
                  background: GUIDE,
                  ...(horizontal
                    ? { left: position - 0.75, width: 1.5, top: segment.across - TICK / 2, height: TICK }
                    : { top: position - 0.75, height: 1.5, left: segment.across - TICK / 2, width: TICK }),
                }}
              />
            ))}
            {/* The distance, in the same units the Inspector shows. */}
            <span
              className="absolute z-50 pointer-events-none select-none rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums text-white"
              style={{
                background: GUIDE,
                ...(horizontal
                  ? {
                      left: segment.from + length / 2,
                      top: segment.across - 15,
                      transform: 'translateX(-50%)',
                    }
                  : {
                      top: segment.from + length / 2,
                      left: segment.across + 8,
                      transform: 'translateY(-50%)',
                    }),
              }}
            >
              {distance}px
            </span>
          </React.Fragment>
        );
      })}
    </>
  );
};

export interface SmartGuidesProps {
  vertical?: SnapEdge;
  horizontal?: SnapEdge;
  /** The interval along each guide the two boxes share; omitted means the whole page. */
  verticalSpan?: { from: number; to: number };
  horizontalSpan?: { from: number; to: number };
  gap?: EqualGap | null;
  /** The page's width and height in design px, for clamping. */
  pageWidth: number;
  pageHeight: number;
}

export const SmartGuides: React.FC<SmartGuidesProps> = ({
  vertical,
  horizontal,
  verticalSpan,
  horizontalSpan,
  gap = null,
  pageWidth,
  pageHeight,
}) => {
  if (!vertical && !horizontal && !gap) return null;
  return (
    <>
      {vertical && <GuideLine edge={vertical} vertical span={verticalSpan} page={pageHeight} />}
      {horizontal && <GuideLine edge={horizontal} vertical={false} span={horizontalSpan} page={pageWidth} />}
      {gap && <GapBrackets gap={gap} />}
      {vertical && <EdgeBadge edge={vertical} vertical />}
      {horizontal && <EdgeBadge edge={horizontal} vertical={false} />}
    </>
  );
};
