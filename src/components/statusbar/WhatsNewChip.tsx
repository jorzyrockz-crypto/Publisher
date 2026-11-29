import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bird,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Layers,
  Monitor,
  Printer,
  Sparkles,
  Type,
  ZoomIn,
  Move,
  Check,
} from 'lucide-react';
import { CURRENT_RELEASE, type WhatsNewItem } from '../../constants/whatsNew';
import { hasUnseenRelease, markReleaseSeen } from '../../utils/whatsNew';
import { POPOVER_HEADING, POPOVER_PANEL } from '../common/popoverTokens';

const ICONS: Record<WhatsNewItem['icon'], React.ReactNode> = {
  layers: <Layers size={11} />,
  fit: <Move size={11} />,
  zoom: <ZoomIn size={11} />,
  screen: <Monitor size={11} />,
  capacity: <Gauge size={11} />,
  type: <Type size={11} />,
  print: <Printer size={11} />,
  brand: <Bird size={11} />,
};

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
 * The notes are sliced per group (New features, Improvements, Look & feel, Important fixes…) and paginated:
 * one group per slide, a chevron next/back, dots, and an image only where one is applicable. Chevrons wrap
 * around, ArrowLeft/ArrowRight and a horizontal swipe move the same way, and opening the panel always
 * lands on the first group.
 *
 * `docs/whats-new-plan.md`.
 */
export const WhatsNewChip: React.FC = () => {
  const [unseen, setUnseen] = useState(() => hasUnseenRelease());
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  const groups = CURRENT_RELEASE.groups;
  const total = groups.length;
  const current = groups[Math.min(index, total - 1)];
  const hasMultiple = total > 1;

  const goTo = useCallback(
    (next: number) => {
      if (!hasMultiple) return;
      setIndex(((next % total) + total) % total);
    },
    [hasMultiple, total]
  );
  // Wrap around: the last group's next is the first — there is no dead end in a two-page panel.
  const goNext = useCallback(() => setIndex((i) => (hasMultiple ? (i + 1) % total : i)), [hasMultiple, total]);
  const goPrev = useCallback(
    () => setIndex((i) => (hasMultiple ? (i - 1 + total) % total : i)),
    [hasMultiple, total]
  );

  const read = () => {
    markReleaseSeen();
    setUnseen(hasUnseenRelease());
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key === 'ArrowRight') goNext();
      if (event.key === 'ArrowLeft') goPrev();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, goNext, goPrev]);

  const onTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null || !hasMultiple) return;
    const end = event.changedTouches[0]?.clientX ?? start;
    const delta = end - start;
    if (delta <= -40) goNext();
    else if (delta >= 40) goPrev();
  };

  const chevronButton =
    'flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#3d4854] shadow-[0_1px_6px_rgba(28,44,58,0.22)] transition cursor-pointer hover:bg-white hover:text-[#5c4bb8] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6e56cf]';

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => {
          // Opening always lands on the first group — the carousel is not a scroll position to resume.
          if (!open) setIndex(0);
          setOpen((value) => !value);
          // Opening *is* reading it: one gesture, no "mark as read" chore.
          read();
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={unseen ? `Updated — what's new in ${CURRENT_RELEASE.label}` : "What's new"}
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
          Updated. What&apos;s new in {CURRENT_RELEASE.label}, in the status bar.
        </span>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={`What's new in ${CURRENT_RELEASE.label}`}
          aria-roledescription="carousel"
          className={`absolute bottom-full right-0 z-50 mb-1.5 flex max-h-[calc(100vh-88px)] w-[320px] max-w-[calc(100vw-16px)] flex-col p-2 ${POPOVER_PANEL} sp-whatsnew-panel`}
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
          <div
            key={current.id}
            className="sp-whatsnew-slide flex min-h-0 flex-col"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {current.image ? (
              <div
                className={`relative overflow-hidden rounded-[8px] ${
                  current.imageFit === 'contain' ? 'bg-[#180C80]' : 'bg-[#efeafd]'
                }`}
              >
                <img
                  src={current.image}
                  alt={current.imageAlt ?? current.title}
                  className={`h-[128px] w-full ${current.imageFit === 'contain' ? 'object-contain' : 'object-cover'}`}
                  loading="lazy"
                />
                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label={`Previous group, before ${current.title}`}
                      title="Previous"
                      className={`${chevronButton} absolute left-1.5 top-1/2 -translate-y-1/2`}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label={`Next group, after ${current.title}`}
                      title="Next"
                      className={`${chevronButton} absolute right-1.5 top-1/2 -translate-y-1/2`}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </>
                )}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 px-1 pb-1 pt-2">
              <p className="min-w-0">
                <span className="block truncate text-[12.5px] font-bold leading-snug text-[#161a22]">
                  {current.title}
                </span>
                <span className="block text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]">
                  {current.items.length} {current.items.length === 1 ? 'thing' : 'things'}
                </span>
              </p>
              {!current.image && hasMultiple && (
                <p className="flex flex-shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label={`Previous group, before ${current.title}`}
                    title="Previous"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#4a5661] transition cursor-pointer hover:bg-[#f4f2ff] hover:text-[#5c4bb8]"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label={`Next group, after ${current.title}`}
                    title="Next"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#4a5661] transition cursor-pointer hover:bg-[#f4f2ff] hover:text-[#5c4bb8]"
                  >
                    <ChevronRight size={15} />
                  </button>
                </p>
              )}
            </div>

            <ul className="min-h-0 max-h-[216px] flex-1 space-y-2.5 overflow-y-auto px-1 pb-1 pr-1.5">
              {current.items.map((item) => (
                <li key={item.title} className="flex gap-1.5">
                  <span className="mt-[3px] flex-shrink-0 text-[#6e56cf]">{ICONS[item.icon]}</span>
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-semibold leading-snug text-[#161a22]">
                      {item.title}
                    </span>
                    <span className="block text-[10.5px] leading-snug text-[#4a5661]">{item.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <span aria-live="polite" className="sr-only">
            {current.title}, slide {index + 1} of {total} in {CURRENT_RELEASE.label}.
          </span>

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
                    i === index
                      ? 'w-4 bg-[#6e56cf]'
                      : 'w-1.5 bg-[#d8dde3] hover:bg-[#b9c0c9]'
                  }`}
                />
              ))}
            </div>
          )}

          <div className="my-1 h-px bg-[#e5e9ee]" />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex h-9 w-full items-center gap-1.5 rounded-[7px] px-1.5 text-left text-[11.5px] font-semibold text-[#5c4bb8] transition cursor-pointer hover:bg-[#f4f2ff]"
          >
            <Check size={12} />
            <span>Got it</span>
            <span className="flex-1" />
            <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]">
              {CURRENT_RELEASE.id}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
