import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PagePreviewCard } from './PagePreviewCard';

/** How long the card takes to slide away. Matches the class below; one number, read twice. */
const SLIDE_MS = 170;

/**
 * The card's dock: a page preview that behaves like a small panel with a handle on its edge.
 *
 * The shape is the studio drawer's, at a smaller size — `DesignerToolRail` puts a
 * `rounded-full border bg-white shadow-sm` tab on the drawer's edge, `‹` to fold it away and `›` to
 * bring it back, and `check:drawer-handle` exists to keep it to exactly one. This is that idea stood
 * on end and shrunk: a compact tab pinned at the corner above the canvas pill, with the card tucked
 * to its left.
 *
 * Why a handle rather than a chevron in the pill: the pill is a toolbar for the canvas, and a control
 * that is not about the canvas does not belong in it. The handle also stays in one place — it never
 * moves when the card comes and goes, because it is the last thing in a right-aligned row and the
 * card grows to its left. Nothing jumps under the pointer.
 *
 * The card leaves the tree when it is folded, after the slide — so a folded preview costs nothing.
 * While it is leaving it is `pointer-events: none` and `aria-hidden`, so a half-gone card cannot be
 * clicked or read.
 *
 * **Arriving is a keyframe, leaving is a transition.** A transition needs two painted frames to run
 * between, so a card that mounts and gains `translate-x-0` in the same paint simply appears — which
 * is what the first version leaned on a `requestAnimationFrame` for. An animation has no such
 * requirement: it runs from its own first keyframe the moment the element exists.
 */
export const PagePreviewDock: React.FC<{ open: boolean; onToggle: () => void }> = ({
  open,
  onToggle,
}) => {
  // Mounted while open, and for one slide after it stops being open.
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <div className="hidden items-center gap-1 lg:flex">
      {mounted && (
        <div
          id="page-preview-card"
          data-page-preview="true"
          aria-hidden={!open}
          className={`origin-bottom-right ${
            open
              ? 'sp-page-preview-in'
              : // Leaving: a transition rather than the reverse animation, so pressing the handle
                // again half-way through does not make the card jump.
                'pointer-events-none -translate-x-4 opacity-0 transition-[transform,opacity] duration-[170ms] ease-out motion-reduce:transition-none'
          }`}
        >
          <PagePreviewCard />
        </div>
      )}

      {/* The handle. Same family as the drawer's — rounded pill, hairline, one shadow, a chevron that
          points the way the card will move — just shorter. It is here whether the card is out or
          folded, so the way back is always visible. */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls="page-preview-card"
        title={open ? 'Hide the page preview' : 'Show the page preview'}
        aria-label={open ? 'Hide the page preview' : 'Show the page preview'}
        className="flex h-12 w-[18px] touch-manipulation items-center justify-center rounded-full border border-[#e5e9ee] bg-white text-[#6a7682] shadow-sm transition hover:border-[#d9d0f7] hover:text-[#5c4bb8] active:scale-95"
      >
        {open ? <ChevronLeft size={11} /> : <ChevronRight size={11} />}
      </button>
    </div>
  );
};
