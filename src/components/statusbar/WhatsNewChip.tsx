import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CURRENT_RELEASE_LABEL } from '../../constants/currentRelease';
import { hasUnseenRelease, isInsideWhatsNewPanel, markReleaseSeen } from '../../utils/whatsNew';

// The notes are a card full of icons, copy and pictures; the chip is a 26 px button. Only the button has to
// be in the startup bundle — the panel arrives on the click that opens it (`check:perf` holds the budget).
const WhatsNewPanel = lazy(() =>
  import('./WhatsNewPanel').then((module) => ({ default: module.WhatsNewPanel }))
);

/**
 * "What's new" — a quiet chip in the status bar, and the release notes behind it.
 *
 * The status bar is where the app's own nouns live (page *n* of *m*, the artboard size, save state, zoom), so
 * a release belongs there rather than in a modal that interrupts the first minute of work. The whole of the
 * "you have been updated" signal is a dot and one breath of motion: a 260 ms rise as the chip appears and a
 * single ring pulse on the dot. Nothing covers the canvas, nothing takes focus, and under
 * `prefers-reduced-motion: reduce` the dot simply exists.
 *
 * Once opened, the dot is gone for good (the release id is stored) and the chip stays as a quiet entry —
 * a release you can look back at, not a notification you had to dismiss in time.
 *
 * The notes are sliced per group (New features, Print & export, Improvements, Look & feel…) and paginated:
 * one group per slide, a chevron next/back, dots, and an image only where one is applicable. Chevrons wrap
 * around, ArrowLeft/ArrowRight and a horizontal swipe move the same way, and opening the panel always
 * lands on the first group. The card itself is `WhatsNewPanel.tsx`; this file owns the chip, the dot,
 * "is it open" and the outside click.
 *
 * `docs/whats-new-plan.md`.
 */
export const WhatsNewChip: React.FC = () => {
  const [unseen, setUnseen] = useState(() => hasUnseenRelease());
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const read = () => {
    markReleaseSeen();
    setUnseen(hasUnseenRelease());
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      // The card is portalled to `document.body`, so it is not inside `rootRef` and every click in it — a
      // chevron, a dot, "Got it" — read as an outside click and closed the panel before the click could do its
      // job. That was the reported bug: the Next chevron looked dead. Ask the card as well as the chip.
      if (rootRef.current?.contains(target)) return;
      if (isInsideWhatsNewPanel(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          // Opening *is* reading it: one gesture, no "mark as read" chore.
          read();
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={unseen ? `Updated — what's new in ${CURRENT_RELEASE_LABEL}` : "What's new"}
        className={`flex h-[26px] items-center gap-1 rounded-[7px] px-1.5 text-[10.5px] font-semibold transition cursor-pointer ${
          open ? 'bg-[#efeafd] text-[#5c4bb8]' : 'text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
        } ${unseen ? 'sp-whatsnew-in' : ''}`}
      >
        <Sparkles size={11} className={unseen ? 'text-[#6e56cf]' : 'text-[#8a8fa3]'} />
        <span>What&apos;s new</span>
        {unseen && <span aria-hidden="true" className="sp-whatsnew-dot" />}
      </button>

      {unseen && (
        <span role="status" aria-live="polite" className="sr-only">
          Updated. What&apos;s new in {CURRENT_RELEASE_LABEL}, in the status bar.
        </span>
      )}

      {open && (
        <Suspense fallback={null}>
          <WhatsNewPanel onClose={() => setOpen(false)} anchorRef={rootRef} />
        </Suspense>
      )}
    </div>
  );
};
