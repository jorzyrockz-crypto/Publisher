import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, Monitor, Smartphone } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { PAGE_SIZES } from '../../constants/pageSizes';

const INCH = 96;

/** 816 px is 8.5″, but 1080 px is 11.25″ — a phone asset should not be read as inches. */
function isInchPage(width: number, height: number): boolean {
  return width % INCH === 0 && height % INCH === 0;
}

function formatDims(width: number, height: number): string {
  if (isInchPage(width, height)) {
    return `${width / INCH}″ × ${height / INCH}″`;
  }
  return `${width} × ${height} px`;
}

/**
 * The artboard's identity, in the status bar.
 *
 * It used to be a chip beside the document name in the top bar, and for a while the status bar
 * printed the same dimensions right below it — the same fact twice, 34 px apart. The rule that
 * settled it: **the top bar carries verbs, the status bar carries nouns.** Size and orientation are
 * properties of the page you are looking at, like the page number next to them, so they moved here
 * and the top bar kept only things you press.
 *
 * It is a menu, not just a readout: orientation toggle and the full page-size list open upward from
 * the bar. On touch the 34 px target is small — the Edit drawer's page-setup block is the
 * touch-first door to the same settings, and both call the same context commands.
 */
export const ArtboardChip: React.FC = () => {
  const { activePage, setPageSize, setPageOrientation } = usePublisher();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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

  const { width, height, orientation } = activePage;
  const currentName = PAGE_SIZES.find(
    (size) => size.width === width && size.height === height
  )?.name;

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Page size and orientation — open the artboard menu"
        className={`flex items-center gap-1 rounded-[6px] px-1 -mx-0.5 transition cursor-pointer ${
          open
            ? 'bg-[#efeafd] text-[#5c4bb8]'
            : 'text-[#5b6673] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
        }`}
      >
        {isInchPage(width, height) ? (
          <Monitor size={11} className="text-[#6e56cf]" />
        ) : (
          <Smartphone size={11} className="text-[#6e56cf]" />
        )}
        <span className="whitespace-nowrap tabular-nums">{formatDims(width, height)}</span>
        {/* The orientation word costs ~60 px; it is the first thing to drop when the bar tightens. */}
        <span className="hidden xl:inline whitespace-nowrap capitalize text-[#8a8fa3]">
          · {orientation}
        </span>
        <ChevronUp
          size={11}
          className={`text-[#8a8fa3] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Artboard format"
          className="absolute bottom-full left-0 z-50 mb-1.5 max-h-[min(70vh,420px)] w-[210px] max-w-[calc(100vw-16px)] overflow-hidden rounded-[11px] border border-[#e5e9ee] bg-white p-1 shadow-[0_-6px_24px_rgba(28,44,58,0.14)]"
        >
          <div className="px-1.5 pb-1 pt-0.5">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]">
              Orientation
            </p>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {(['portrait', 'landscape'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPageOrientation(value)}
                  className={`h-9 touch-manipulation cursor-pointer rounded-[7px] border text-[11.5px] font-medium capitalize transition ${
                    orientation === value
                      ? 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8]'
                      : 'border-[#e5e9ee] bg-white text-[#4a5661] hover:bg-[#f8fafb]'
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[300px] overflow-y-auto pt-1">
            {PAGE_SIZES.map((size) => {
              const active = size.name === currentName;
              return (
                <button
                  key={size.name}
                  type="button"
                  onClick={() => {
                    setPageSize(size.name);
                    setOpen(false);
                  }}
                  className={`flex min-h-[36px] w-full touch-manipulation cursor-pointer items-center justify-between gap-2 rounded-[7px] px-1.5 text-left transition ${
                    active ? 'bg-[#efeafd]' : 'hover:bg-[#f8fafb]'
                  }`}
                >
                  <span
                    className={`min-w-0 truncate text-[11px] ${
                      active ? 'font-semibold text-[#5c4bb8]' : 'text-[#3d4854]'
                    }`}
                  >
                    {size.displayName}
                  </span>
                  <span className="flex-shrink-0 text-[10px] tabular-nums text-[#8a8fa3]">
                    {formatDims(size.width, size.height)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
