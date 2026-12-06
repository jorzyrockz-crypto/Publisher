import React, { useEffect, useState } from 'react';
import { PagePreviewCard } from './PagePreviewCard';

/** How long the card takes to slide away. Matches the class below; one number, read twice. */
const SLIDE_MS = 170;

/**
 * The card's dock: where it sits, and how it leaves.
 *
 * The preview does not pop in and out. It slides — sideways, to the left, the way a small panel
 * retracts into the edge it came from. That is the same direction the pill's chevron points, so the
 * gesture and the motion agree.
 *
 * A slide needs the thing to still exist while it moves, which is why this is a component and not a
 * `{open && <Card/>}`. The card stays mounted for `SLIDE_MS` after `open` goes false and is then
 * removed — so a folded preview costs nothing once it has finished leaving, which is the point of
 * unmounting it at all. While it is leaving it is `pointer-events: none` and `aria-hidden`, so a
 * half-gone card cannot be clicked or read.
 *
 * **Arriving is a keyframe, leaving is a transition.** A transition needs two painted frames to run
 * between, so a card that mounts and immediately gains `translate-x-0` in the same paint simply
 * appears — which meant the first version's entrance depended on a `requestAnimationFrame` firing.
 * An animation has no such requirement: it runs from its own first keyframe the moment the element
 * exists, whether or not anyone has painted it yet.
 *
 * `motion-reduce:transition-none` because a sliding card is decoration; anyone who has asked their
 * system not to animate things should get it appearing and disappearing instead.
 */
export const PagePreviewDock: React.FC<{ open: boolean }> = ({ open }) => {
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

  if (!mounted) return null;

  return (
    <div
      id="page-preview-card"
      data-page-preview="true"
      aria-hidden={!open}
      className={`hidden origin-bottom-right lg:block ${
        open
          ? 'sp-page-preview-in'
          : // Leaving: a transition rather than the reverse animation, so it can be interrupted
            // half-way by pressing the chevron again without the card jumping.
            'pointer-events-none -translate-x-4 opacity-0 transition-[transform,opacity] duration-[170ms] ease-out motion-reduce:transition-none'
      }`}
    >
      <PagePreviewCard />
    </div>
  );
};
