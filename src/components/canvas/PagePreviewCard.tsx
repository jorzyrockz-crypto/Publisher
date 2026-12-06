import React from 'react';
import { ChevronRight, Layers } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { FastPage } from './FastPage';
import { buildPatternBackgroundStyle } from '../../utils/patternGenerator';

/** The card's width in the panel. Wide enough to read a layout at a glance, narrow enough that the
 *  menu above the pill stays a menu rather than becoming a window. */
const CARD_WIDTH = 120;
/** A tall page (a tarpapel, a banner) would run the panel off the top of the screen unaided. */
const CARD_MAX_HEIGHT = 152;

/**
 * The page you are on, drawn small, at the top of the layout menu.
 *
 * This is the answer to a question the pill cannot answer. The pill says *how many* pages are on
 * screen; nothing near the canvas says *which* page you are editing, in a form you can recognise
 * without reading. The rail's Pages list has always had it — but it is a drawer, on the far side of
 * the window, and glancing at it costs you your place on the page.
 *
 * Three decisions worth stating:
 *
 *   1. **It is the real page, drawn light.** `FastPage` is the same renderer the off-screen pages in
 *      the artboard already use: ground, pictures, pale bars for text. Reusing it is what stops the
 *      thumbnail drifting from the page — a second renderer always drifts, and a preview that is
 *      subtly the wrong shape is worse than no preview, because it lies.
 *
 *   2. **It is a door, not a picture.** Pressing it opens the Pages drawer, which is where you go to
 *      do anything about the page you just recognised. A preview you cannot act on is a decoration
 *      in a menu that only has room for controls.
 *
 *   3. **It shows on one page too.** The first version hid itself when a document had a single page,
 *      on the reasoning that a preview of the only page says nothing. That was wrong by the numbers:
 *      81 of the app's 93 templates are one page, including the blank page a new document opens on —
 *      so the card was invisible in almost every session, which reads as a feature that does not
 *      exist. On one page it still earns its place, because it answers "is my page still empty" and
 *      the drawer it opens is where you add the second page.
 */
export const PagePreviewCard: React.FC<{
  /** Called after the press, so the menu the card sits in can fold away behind the drawer it opened. */
  onOpenPages?: () => void;
}> = ({ onOpenPages }) => {
  const { activePage, project, requestStudioPanel } = usePublisher();

  // Only a document with no page at all has nothing to show. A single-page document still does: it is
  // what most of this app's documents are.
  if (!activePage) return null;

  const page = activePage;
  const rawScale = CARD_WIDTH / page.width;
  const height = Math.min(CARD_MAX_HEIGHT, Math.round(page.height * rawScale));
  // The scale that fits *both* arms, then the box measured from it. Sizing the box to CARD_WIDTH and
  // scaling the page inside it would leave a strip of bare background down the right edge of every
  // portrait page — the paper would be the wrong shape, which is the one thing this card cannot be.
  const scale = Math.min(rawScale, height / page.height);
  const width = Math.round(page.width * scale);
  const drawnHeight = Math.round(page.height * scale);
  const index = project.pages.findIndex((candidate) => candidate.id === page.id);
  const pageNumber = index >= 0 ? index + 1 : project.activePageIndex + 1;
  const total = project.pages.length;
  const name = page.name || `Page ${pageNumber}`;

  return (
    <button
      type="button"
      onClick={() => {
        requestStudioPanel('pages');
        onOpenPages?.();
      }}
      title={`Open the Pages panel — ${name}`}
      aria-label={`Page ${pageNumber} of ${total}, ${name}. Open the Pages panel.`}
      className="group mb-0.5 flex w-full touch-manipulation flex-col items-center gap-1 rounded-[8px] px-1 pb-1.5 pt-1 text-left transition hover:bg-[#f5f6f8] active:scale-[0.99]"
    >
      {/* The paper. Width and height are the page's ratio at this scale; the child is the page at
          full size, transformed down — the same trick the rail's thumbs use, so nothing measures. */}
      <span
        className="relative flex-shrink-0 overflow-hidden rounded-[4px] border border-[#e5e9ee] shadow-[0_1px_4px_rgba(28,44,58,0.10)]"
        style={{
          width,
          height: drawnHeight,
          backgroundColor: page.backgroundColor,
          ...buildPatternBackgroundStyle(page.backgroundPattern, scale),
        }}
      >
        <span
          className="pointer-events-none absolute left-0 top-0 block select-none"
          style={{
            width: page.width,
            height: page.height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {/* `badge={false}`: the "reduced for speed" chip is honest on a page you are editing and
              meaningless on a 120 px card — nobody reads a page at this size. */}
          <FastPage page={page} badge={false} />
        </span>
      </span>

      {/* Two lines under the paper, not a column beside it: the panel is 148–236 px wide and a
          120 px card plus a caption needs 244, which is a truncated name in a menu that never asked
          to be that wide. Count and door on one line, the page's name under it. */}
      <span className="flex w-full items-center justify-between gap-1">
        <span className="flex items-center gap-1 text-[9.5px] font-bold tabular-nums text-[#5c4bb8]">
          <Layers size={9} className="text-[#8a8fa3]" />
          {pageNumber} / {total}
        </span>
        <span className="flex items-center gap-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-[#8a8fa3] transition group-hover:text-[#5c4bb8]">
          Pages
          <ChevronRight size={8} />
        </span>
      </span>
      <span className="w-full truncate text-[10px] font-medium leading-[1.25] text-[#3d4854]">
        {name}
      </span>
    </button>
  );
};
