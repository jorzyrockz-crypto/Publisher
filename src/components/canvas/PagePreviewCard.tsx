import React from 'react';
import { ChevronDown, ChevronRight, Files } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ElementRenderer } from './ElementRenderer';
import { buildPatternBackgroundStyle } from '../../utils/patternGenerator';

/** The paper's width. 148 px is where a three-column A4 page still reads as three columns. */
const CARD_WIDTH = 148;
/** Tall pages (a tarpapel, a banner) would run off the top of the window unaided. */
const PAPER_MAX_HEIGHT = 196;

/**
 * The page you are on, floating above the canvas pill.
 *
 * It is the page, drawn the way the Pages drawer draws it — the full element tree, through
 * `ElementRenderer`, at a scale. That is the whole point: an earlier version used `FastPage`, the
 * reduced renderer the *off-screen* artboard pages use, and it looked nothing like the thumbnail
 * people already knew. Shapes, accents, tables and WordArt were missing wherever the layout leaned on
 * them, so the card read as a broken picture of the page rather than a small one.
 *
 * The cost is bounded on purpose:
 *
 *   · it mounts only while the pill's layout button is hovering or focused open, and is unmounted,
 *     not hidden, when that closes — see `CanvasArea`;
 *   · one page, one card, at a fixed scale — nothing measures, nothing observes layout;
 *   · `assetVariant: 'thumb'` so a picture is the file that already sits in the thumbnail budget and
 *     is already in the HTTP cache from the drawer, rather than a second full-size download;
 *   · `pointer-events: none` on the paint — the element tree is a picture here, and every press
 *     belongs to the card underneath it.
 *
 * Pressing it opens the Pages drawer, which is where you go to do anything about the page you have
 * just recognised. A preview you cannot act on is decoration.
 */
export const PagePreviewCard: React.FC<{
  /** Called after the press, so the floating card can fold away behind the drawer it opened. */
  onOpenPages?: () => void;
  /** Folds the card away. The same preference the pill's chevron sets, so both doors are one latch. */
  onCollapse?: () => void;
}> = ({ onOpenPages, onCollapse }) => {
  const { activePage, project, requestStudioPanel, getMasterElementsForPage } = usePublisher();

  if (!activePage) return null;

  const page = activePage;
  const rawScale = CARD_WIDTH / page.width;
  const bound = Math.min(PAPER_MAX_HEIGHT, Math.round(page.height * rawScale));
  // The scale that fits *both* arms, then the box measured from it. Sizing the box to CARD_WIDTH and
  // scaling the page inside it leaves a strip of bare ground down a portrait page's right edge.
  const scale = Math.min(rawScale, bound / page.height);
  const width = Math.round(page.width * scale);
  const height = Math.round(page.height * scale);
  const index = project.pages.findIndex((candidate) => candidate.id === page.id);
  const pageNumber = index >= 0 ? index + 1 : project.activePageIndex + 1;
  const total = project.pages.length;
  const name = page.name || `Page ${pageNumber}`;
  const elements = [...getMasterElementsForPage(page), ...page.elements].filter(
    (element) => element.visible !== false
  );

  return (
    <div className="pointer-events-auto flex w-[188px] flex-col overflow-hidden rounded-[12px] border border-[#e5e9ee] bg-white shadow-[0_10px_30px_rgba(28,44,58,0.18)]">
      {/* The handle. A chevron pointing down onto the pill, because that is where the card goes when
          you press it — the card is not closed, it is folded back into the bar it came from. */}
      <div className="flex items-center justify-between border-b border-[#eef1f5] pl-2.5 pr-1 py-0.5">
        <span className="text-[9px] font-bold uppercase tracking-[0.07em] text-[#8a8fa3]">
          Page preview
        </span>
        <button
          type="button"
          onClick={onCollapse}
          title="Hide the page preview"
          aria-label="Hide the page preview"
          aria-expanded="true"
          className="flex h-6 w-6 touch-manipulation items-center justify-center rounded-[6px] text-[#8a8fa3] transition hover:bg-[#f4f2ff] hover:text-[#5c4bb8]"
        >
          <ChevronDown size={13} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          requestStudioPanel('pages');
          onOpenPages?.();
        }}
        title={`Open the Pages panel — ${name}`}
        aria-label={`Page ${pageNumber} of ${total}, ${name}. Open the Pages panel.`}
        className="flex touch-manipulation flex-col items-center gap-1 px-2 pb-2 pt-2.5 transition hover:bg-[#f5f6f8] active:scale-[0.99]"
      >
        {/* The paper. The child is the page at full size, transformed down — the same trick the Pages
            drawer uses, so the two cannot disagree about what the page looks like. */}
        <span
          className="relative block overflow-hidden rounded-[3px] border border-[#e5e9ee] shadow-[0_1px_5px_rgba(28,44,58,0.12)]"
          style={{
            width,
            height,
            backgroundColor: page.backgroundColor,
            ...buildPatternBackgroundStyle(page.backgroundPattern, scale),
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 block select-none"
            style={{
              width: page.width,
              height: page.height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            {elements.map((element) => (
              <div
                key={element.id}
                style={{
                  position: 'absolute',
                  left: `${element.x}px`,
                  top: `${element.y}px`,
                  width: `${element.width}px`,
                  height: `${element.height}px`,
                  transform: `rotate(${element.rotation}deg)`,
                  transformOrigin: 'center center',
                  zIndex: element.zIndex,
                  opacity: element.opacity !== undefined ? element.opacity : 1,
                }}
              >
                <ElementRenderer
                  element={element}
                  isSelected={false}
                  pageNumber={pageNumber}
                  totalPages={total}
                  assetVariant="thumb"
                />
              </div>
            ))}
          </span>
        </span>

        <span className="mt-0.5 flex w-full items-center justify-between gap-1">
          <span className="flex items-center gap-1 text-[10px] font-bold tabular-nums text-[#5c4bb8]">
            <Files size={10} className="text-[#8a8fa3]" />
            {pageNumber} / {total}
          </span>
          <span className="flex items-center gap-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-[#8a8fa3]">
            Pages
            <ChevronRight size={9} />
          </span>
        </span>
        <span className="w-full truncate text-center text-[10.5px] font-medium leading-[1.3] text-[#3d4854]">
          {name}
        </span>
      </button>
    </div>
  );
};
