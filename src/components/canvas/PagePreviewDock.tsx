import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PagePreviewCard } from './PagePreviewCard';

/** How long the card takes to slide away. Matches the class below; one number, read twice. */
const SLIDE_MS = 170;

/**
 * The card's dock: a page preview that behaves like a small panel with a handle on its edge.
 *
 * The idea is the studio drawer's — `DesignerToolRail` puts a handle on the drawer's edge, `‹` to
 * fold it away and `›` to bring it back, and `check:drawer-handle` exists to keep it to exactly one.
 * This is that idea where it has to float over a page instead of sitting on a panel edge: a circle
 * of glass with the card tucked to its left.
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
    <div className="flex flex-col items-end gap-1">
      {mounted && (
        <div id="page-preview-card" data-page-preview="true" aria-hidden={!open}>
          {/* The motion lives on a wrapper inside the dock, never on the dock itself.
              `animation-fill-mode: both` keeps the keyframe's final `translateX(0)` applied for as
              long as the card is up, and the handle is a sibling *inside* this element — so
              animating this box dragged the handle 16 px to the left with it and left the chevron
              sitting off its centre. The handle must not be inside anything that moves. */}
          <div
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
        </div>
      )}

      {/* The handle: a circle of glass under the card, with a chevron that says what pressing it
          does — `‹` opens the preview, `›` closes it. That reading matches the studio drawer's `›`
          tab, which opens a drawer folded to its left; here it is turned through 90°.

          Stacked under the card rather than beside it: the bottom-right corner already has a shape
          (the pill under everything), and a circle tucked in a column above it reads as part of
          that stack. Round because this one floats over artwork rather than living on a panel edge.

          Glass: translucent white, `backdrop-blur`, a white hairline. Same treatment the pill beside
          it carries. On a lite profile `index.css` turns the blur off for every `backdrop-blur-*`
          utility at once — the circle stays legible as plain translucent white, which is why the
          tint does not depend on the blur to be readable.

          It is here whether the card is out or folded, so the way back is always visible. */}
      <button
        type="button"
        data-page-preview-handle
        onClick={onToggle}
        aria-expanded={open}
        aria-controls="page-preview-card"
        title={open ? 'Hide the page preview' : 'Show the page preview'}
        aria-label={open ? 'Hide the page preview' : 'Show the page preview'}
        className="flex h-8 w-8 flex-shrink-0 touch-manipulation items-center justify-center rounded-full border border-[var(--sp-glass-spec)] bg-white/55 text-ink-placeholder shadow-[0_4px_16px_rgba(28,44,58,0.16)] backdrop-blur-md transition hover:bg-white/80 hover:text-accent-ink active:scale-95"
      >
        {open ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
      </button>
    </div>
  );
};
