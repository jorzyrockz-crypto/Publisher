import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bird,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Layers,
  Monitor,
  Printer,
  Type,
  ZoomIn,
  Move,
  Check,
  Palette,
  Squircle,
} from 'lucide-react';
import type { WhatsNewItem } from '../../constants/whatsNew';
import { CURRENT_RELEASE } from '../../constants/whatsNewRelease';
import { POPOVER_HEADING, POPOVER_PANEL } from '../common/popoverTokens';
import { liveUiScale, toLayoutPx } from '../../utils/uiScale';
import { markPanelRoot } from '../../utils/whatsNew';

/** The card's width in layout pixels; the positioner needs it to clamp against the window's right edge. */
const PANEL_WIDTH = 320;

/**
 * The release notes, as a carousel of groups.
 *
 * Split out of `WhatsNewChip` and loaded on first open (`React.lazy` in the chip): the chip is a 26 px
 * button that must exist at startup, and the notes are a paragraph-and-picture card that nobody sees until
 * they ask for it. Keeping the two in one file meant the icons, the slides and the copy were in the entry
 * bundle for the sake of a button — and the entry bundle has a budget (`check:perf`) that the catalogue
 * already uses most of.
 *
 * One group per slide, a chevron next/back that wraps, `ArrowLeft`/`ArrowRight` and a swipe doing the same,
 * dots that double as a jump target, and an image only on the groups where one is applicable. The caller
 * owns "is it open" and the outside click; this card owns "which group".
 *
 * `docs/whats-new-plan.md`.
 */

const ICONS: Record<WhatsNewItem['icon'], React.ReactNode> = {
  layers: <Layers size={11} />,
  fit: <Move size={11} />,
  zoom: <ZoomIn size={11} />,
  screen: <Monitor size={11} />,
  capacity: <Gauge size={11} />,
  type: <Type size={11} />,
  print: <Printer size={11} />,
  brand: <Bird size={11} />,
  palette: <Palette size={11} />,
  corners: <Squircle size={11} />,
};

const ITEM_TITLE = 'block text-[11.5px] font-semibold leading-snug text-[#161a22]';
const ITEM_DETAIL = 'block text-[10.5px] leading-snug text-[#4a5661]';

/**
 * The slide's next/back, in one place so the gesture sits in the same spot either way: white discs over the
 * group's image when there is one, quiet circles in the heading row when there is not. Nothing renders for a
 * single-group release — a chevron that cannot move anything is furniture.
 */
const Chevrons: React.FC<{
  over: 'image' | 'heading';
  onPrev: () => void;
  onNext: () => void;
  show: boolean;
}> = ({ over, onPrev, onNext, show }) => {
  if (!show) return null;
  const disc =
    'flex h-7 w-7 items-center justify-center rounded-full transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6e56cf]';
  const skin =
    over === 'image'
      ? `${disc} bg-white/90 text-[#3d4854] shadow-[0_1px_6px_rgba(28,44,58,0.22)] hover:bg-white hover:text-[#5c4bb8]`
      : `${disc} text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]`;
  return (
    <div
      className={
        over === 'image'
          ? 'absolute inset-x-1.5 top-1/2 flex -translate-y-1/2 justify-between'
          : 'flex flex-shrink-0 items-center gap-1'
      }
    >
      <button type="button" onClick={onPrev} aria-label="Previous group" title="Previous" className={skin}>
        <ChevronLeft size={15} />
      </button>
      <button type="button" onClick={onNext} aria-label="Next group" title="Next" className={skin}>
        <ChevronRight size={15} />
      </button>
    </div>
  );
};

export const WhatsNewPanel: React.FC<{
  onClose: () => void;
  /**
   * Which way the card hangs from its trigger.
   *
   * The status-bar chip sits on the bottom edge of the window, so its card opens upward; Home's release
   * banner is the first thing on the page, so its card opens downward. Same card, same content, one anchor
   * flipped — rather than a second copy of the notes for the second place that shows them.
   */
  drop?: 'up' | 'down';
  /**
   * The element the card hangs from. Passed in rather than inferred, because the card is portalled: once it is
   * out of the tree its `parentElement` is `document.body`, which has no useful rect.
   */
  anchorRef: React.RefObject<HTMLElement | null>;
}> = ({ onClose, drop = 'up', anchorRef }) => {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  /**
   * Where the card hangs.
   *
   * The card is portalled to `document.body` and positioned `fixed` from its anchor's rect, which is the only
   * way it can be trusted to land on top. Keeping it inside the trigger meant it inherited every ancestor's
   * stacking context: the release banner sat under the top bar's `z-20`, and the template cards — which are
   * `position: relative` and come later in the DOM — painted the notes out of existence. A popover is the one
   * element that has to escape its container's fate, so it escapes the container.
   *
   * Both anchor sites already wrap the trigger in `position: relative`, so `parentElement` is the row to hang
   * from: the status-bar chip's button, or Home's "See what's new" row.
   */
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;

    /**
     * Place the card from the anchor's rect.
     *
     * `top` is the card's top edge in both directions, so an upward card has to *subtract its own height* —
     * putting `rect.top` there hangs a 250 px card downward from above the trigger, and most of it lands below
     * the status bar and off the bottom of the window. That is the bug the 125 % layout exposed; the earlier
     * version only looked right because nothing had been measured.
     *
     * The height is read rather than assumed: the card sizes itself from the release ('Got it' row, dots, and
     * a scrolling list capped at 216 px), so there is no constant to hard-code.
     */
    // Declared inside the effect, so a new slide gets a fresh memo without a reset statement that can drift out of
    // the try/finally of the control flow — which is exactly how the first version of this ended up unreachable.
    let lastKey = '';
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const scale = liveUiScale();
      /*
       * Nothing that can move the card has changed, so do not re-place it.
       *
       * Keyed on the anchor's rect in visual pixels plus the card's own height — the only two inputs. A scroll of
       * the notes list leaves both identical, and returning here is what stops the per-event creep. Rounded to a
       * pixel because sub-pixel jitter from a transform is not a move.
       */
      const key = `${Math.round(rect.top)},${Math.round(rect.bottom)},${Math.round(rect.right)},${
        cardRef.current?.offsetHeight ?? 0
      },${Math.round(window.innerWidth)}`;
      if (key === lastKey) return;
      lastKey = key;
      const margin = 8 * scale;
      const height = cardRef.current?.offsetHeight ?? 0;
      // Clamp in visual pixels, then convert: the rect is visual and the card is laid out in layout pixels.
      const left = Math.max(
        margin,
        Math.min(rect.right - PANEL_WIDTH * scale, window.innerWidth - PANEL_WIDTH * scale - margin)
      );
      const above = rect.top - 6 * scale - height;
      // Fall back to opening downward when there is no room above — the card must be on screen either way.
      const top = drop === 'down' || above < margin ? rect.bottom + 6 * scale : above;
      setCoords({ top: toLayoutPx(top), left: toLayoutPx(left) });
    };

    place();
    // A second pass once the card has laid out: the first read happens before its height is known.
    const frame = window.requestAnimationFrame(place);
    window.addEventListener('resize', place);
    /*
     * Capture, because the Home banner's anchor sits inside a scrolling container rather than on the window
     * (`check:home` holds that). The capture phase sees every scroll in the document — including the notes list's
     * own — so `place()` runs far more often than the anchor moves, which is why it has to be cheap and, more to
     * the point, why it must not round.
     *
     * The guard lives inside `place`: if the anchor has not moved in visual pixels, it returns without setting
     * state. Without it, a scroll over the notes re-rendered the card with a freshly rounded `top` on every
     * event, and the card crept a pixel at a time — "the panel floats as we go to next" on screen.
     */
    window.addEventListener('scroll', place, { capture: true, passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, { capture: true });
    };
    /*
     * `index` is in the deps on purpose, and the memo below has to be reset by it.
     *
     * The first pass runs before the slide's content has laid out, so the height read on mount belongs to an
     * empty list; re-running per slide is what keeps an upward card pinned by its bottom edge. `lastKey` starts
     * empty on every run, because the key includes the card's height and comparing across slides would either
     * skip a real move or re-place for a difference that is entirely expected.
     */
  }, [drop, anchorRef, index]);

  const groups = CURRENT_RELEASE.groups;
  const total = groups.length;
  const current = groups[Math.min(index, total - 1)];
  const hasMultiple = total > 1;

  const goTo = useCallback(
    (next: number) => setIndex(((next % total) + total) % total),
    [total]
  );
  // Wrap around: the last group's next is the first — there is no dead end in a two-page panel.
  const goNext = useCallback(() => goTo(index + 1), [goTo, index]);
  const goPrev = useCallback(() => goTo(index - 1), [goTo, index]);

  // Arrow keys move the slides; Escape closes. The chip handles outside clicks and its own Escape state.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (!hasMultiple) return;
      if (event.key === 'ArrowRight') goNext();
      if (event.key === 'ArrowLeft') goPrev();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, goNext, goPrev, hasMultiple]);

  const onTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null || !hasMultiple) return;
    const delta = (event.changedTouches[0]?.clientX ?? start) - start;
    if (delta <= -40) goNext();
    else if (delta >= 40) goPrev();
  };

  return createPortal(
    <div
      ref={(node) => {
        cardRef.current = node;
        // The chip has to be able to tell a click on this card from a click outside it, and the card lives at
        // the end of `document.body`, not in the chip's subtree. See `markPanelRoot`.
        markPanelRoot(node);
      }}
      role="dialog"
      aria-label={`What's new in ${CURRENT_RELEASE.label}`}
      style={coords ? { top: coords.top, left: coords.left } : { visibility: 'hidden' }}
      className={`fixed z-[60] flex max-h-[calc(100vh-88px)] w-[320px] max-w-[calc(100vw-16px)] flex-col p-2 ${POPOVER_PANEL} sp-whatsnew-panel`}
    >
      <div className="flex items-baseline justify-between gap-2 px-1 pb-1.5">
        <p className={POPOVER_HEADING}>What&apos;s new</p>
        <p className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]">
            {CURRENT_RELEASE.label}
          </span>
          {hasMultiple && (
            <span className="text-[9.5px] font-bold tabular-nums text-[#8a8fa3]">
              {index + 1} / {total}
            </span>
          )}
        </p>
      </div>

      {/* One group per slide. The image is only where one is applicable; the chevrons are always there. */}
      <div key={current.id} className="sp-whatsnew-slide flex min-h-0 flex-col" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {/*
          The band is always drawn, picture or not.
          
          Only one group carries an image in the release before this one, and paging to a group without one
          dropped 108 px of card height in a single frame — the panel jumped under the pointer and looked like a
          different card. Reserving the band keeps the card one size from slide to slide, and a gap at the top of
          a panel whose every sibling has a picture reads as a rendering fault, so the empty case gets the quiet
          accent field instead.
        */}
        <div className="relative overflow-hidden rounded-[8px] bg-[#f4f2ff]">
          {current.image ? (
            <img
              src={current.image}
              alt={current.imageAlt ?? current.title}
              className="h-[108px] w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="h-[108px] w-full" aria-hidden="true" />
          )}
          <Chevrons over="image" show={hasMultiple} onPrev={goPrev} onNext={goNext} />
        </div>

        <div className="flex items-center justify-between gap-2 px-1 pb-1 pt-2">
          <p className="min-w-0 truncate text-[12.5px] font-bold leading-snug text-[#161a22]" aria-live="polite">
            {current.title}
          </p>
          {!current.image && <Chevrons over="heading" show={hasMultiple} onPrev={goPrev} onNext={goNext} />}
        </div>

        {/*
          A fixed height, not a max.
          
          With `max-h` the card measured differently for every group: a group with one item was ~120 px shorter
          than a group with five, so each Next resized the panel and re-flowed everything below it — the "floats
          as we go to next" the reader sees. Three items fit without scrolling; five scroll inside the band. The
          card is now exactly one size for the whole release.
        */}
        <ul className="h-[216px] min-h-0 flex-shrink-0 space-y-2.5 overflow-y-auto px-1 pb-1 pr-1.5">
          {current.items.map((item) => (
            <li key={item.title} className="flex gap-1.5">
              <span className="mt-[3px] flex-shrink-0 text-[#6e56cf]">{ICONS[item.icon]}</span>
              <span className="min-w-0">
                <span className={ITEM_TITLE}>{item.title}</span>
                <span className={ITEM_DETAIL}>{item.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {hasMultiple && (
        <div className="flex items-center justify-center gap-1.5 px-1 pb-1 pt-1.5">
          {groups.map((group, i) => (
            <button
              key={group.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Go to ${group.title}`}
              aria-current={i === index ? 'true' : undefined}
              title={group.title}
              className={`h-1.5 rounded-full transition cursor-pointer ${
                i === index ? 'w-4 bg-[#6e56cf]' : 'w-1.5 bg-[#d8dde3] hover:bg-[#b9c0c9]'
              }`}
            />
          ))}
        </div>
      )}

      <div className="my-1 h-px bg-[#e5e9ee]" />
      <button
        type="button"
        onClick={onClose}
        className="flex h-9 w-full items-center gap-1.5 rounded-[7px] px-1.5 text-left text-[11.5px] font-semibold text-[#5c4bb8] transition cursor-pointer hover:bg-[#f4f2ff]"
      >
        <Check size={12} />
        <span>Got it</span>
        <span className="flex-1" />
        <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]">
          {CURRENT_RELEASE.id}
        </span>
      </button>
    </div>,
    document.body
  );
};
