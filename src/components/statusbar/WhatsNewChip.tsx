import React, { useEffect, useRef, useState } from 'react';
import { Bird, Gauge, Layers, Monitor, Printer, Sparkles, Type, ZoomIn, Move, Check } from 'lucide-react';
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
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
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
          className={`absolute bottom-full right-0 z-50 mb-1.5 w-[296px] max-w-[calc(100vw-16px)] p-2 ${POPOVER_PANEL} sp-whatsnew-panel`}
        >
          <div className="flex items-baseline justify-between gap-2 px-1 pb-1.5">
            <p className={POPOVER_HEADING}>What&apos;s new</p>
            <p className="whitespace-nowrap text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]">
              {CURRENT_RELEASE.label}
            </p>
          </div>

          <ul className="space-y-2 px-1 pb-1">
            {CURRENT_RELEASE.items.map((item) => (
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
