/**
 * The result dock: the takes from one Create, and the four things you can do with them.
 *
 * It replaces a 290 px dashed box that said "Ready to Create Artwork" and, once something existed, showed exactly one
 * picture. With one, three or five takes the dock has to be a tray: a row of thumbnails, the selected one driving the
 * preview and every action, and a partial-failure notice that is not an error (a batch of three that returned two is
 * a success with a shortfall, not a failure).
 *
 * Arrow keys step the tray, but only while the tray has focus — see `useVariationTray` for why a textarea must win
 * that argument.
 */
import React from 'react';
import { Download, Eraser, ImagePlus, Loader2, Sparkles } from 'lucide-react';
import type { GeneratedImageResult } from '../../../utils/aiImageGenerator';
import { useVariationTray } from './useVariationTray';

export interface ResultTrayProps {
  batch: GeneratedImageResult[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onToggleBg: () => void;
  isRemovingBg: boolean;
  onDownload: () => void;
  onSetBackground: () => void;
  onInsertSticker: () => void;
  onInsert: () => void;
  onInsertAll: () => void;
  insertAllBusy: string | null;
  insertAllFits: boolean;
  /** The amber line for a short batch. Never an error. */
  shortfall: string | null;
}

const sourceLabel = (source: GeneratedImageResult['source']): string =>
  source === 'cloud' ? 'Cloud AI' : source === 'imported' ? 'Imported' : 'Offline Art';

export const ResultTray: React.FC<ResultTrayProps> = ({
  batch,
  selectedIndex,
  onSelectIndex,
  onToggleBg,
  isRemovingBg,
  onDownload,
  onSetBackground,
  onInsertSticker,
  onInsert,
  onInsertAll,
  insertAllBusy,
  insertAllFits,
  shortfall,
}) => {
  const current = batch[selectedIndex] ?? batch[0] ?? null;
  const tray = useVariationTray(batch.length, selectedIndex, onSelectIndex);

  if (!current) return null;

  return (
    <div className="mb-3 shrink-0 rounded-[14px] border border-line bg-surface px-2.5 py-2">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* The tray. Focusable as a group so the arrow keys have somewhere to live that is not the page. */}
        <div
          ref={tray.trayRef}
          data-variation-tray
          tabIndex={batch.length > 1 ? 0 : -1}
          onKeyDown={tray.onKeyDown}
          aria-label={batch.length > 1 ? `Variation tray, ${batch.length} images` : undefined}
          className="flex shrink-0 items-center gap-1.5 rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-accent-focus"
        >
          {batch.map((item, index) => {
            const selected = index === selectedIndex;
            return (
              <button
                key={`${item.seed}-${index}`}
                data-variation-thumb
                type="button"
                onClick={() => onSelectIndex(index)}
                aria-pressed={selected}
                title={batch.length > 1 ? `Take ${index + 1}` : undefined}
                className={`h-11 w-11 overflow-hidden rounded-[8px] border-2 transition-colors cursor-pointer ${
                  selected ? 'border-accent' : 'border-line opacity-80 hover:opacity-100'
                }`}
              >
                <img src={item.dataUrl} alt="" className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>

        {/* Identity: what made it, how big, which seed. */}
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent-ink">
              {current.modelLabel || sourceLabel(current.source)}
            </span>
            <span className="text-2xs text-ink-faint">
              {current.width}×{current.height}
              {batch.length > 1 && ` · take ${selectedIndex + 1} of ${batch.length}`}
            </span>
          </div>
          <p className="mt-0.5 truncate text-2xs text-ink-muted" title={current.prompt}>
            {current.prompt}
          </p>
        </div>

        <button
          type="button"
          disabled={isRemovingBg}
          onClick={onToggleBg}
          className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-2xs font-bold transition-colors cursor-pointer ${
            current.bgRemoved
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-accent-line bg-accent-soft text-accent-ink'
          }`}
        >
          <Eraser size={11} />
          <span>{isRemovingBg ? 'Removing…' : current.bgRemoved ? 'Restore BG' : 'Remove BG'}</span>
        </button>

        {/* Actions. Insert-all appears only when it means something, and says why when it cannot fit. */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {batch.length > 1 && (
            <button
              type="button"
              disabled={!insertAllFits || insertAllBusy !== null}
              onClick={onInsertAll}
              title={
                insertAllFits
                  ? `Place all ${batch.length} on the page as stickers`
                  : `The page is too small for ${batch.length} stickers — import fewer or use a larger sheet`
              }
              className="flex items-center gap-1 rounded-[9px] border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-2xs font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-45 cursor-pointer disabled:cursor-default"
            >
              {insertAllBusy ? (
                <>
                  <Loader2 size={11} className="animate-spin" />
                  <span>{insertAllBusy}</span>
                </>
              ) : (
                <>
                  <Sparkles size={11} />
                  <span>Insert all {batch.length}</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onDownload}
            className="flex items-center gap-1 rounded-[9px] border border-line bg-surface px-2.5 py-1.5 text-2xs font-semibold text-ink-body transition-colors hover:bg-line-soft cursor-pointer"
          >
            <Download size={11} />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={onSetBackground}
            className="rounded-[9px] border border-accent-line bg-accent-soft px-2.5 py-1.5 text-2xs font-semibold text-accent-ink transition-colors hover:bg-accent-soft-hover cursor-pointer"
          >
            Set as BG
          </button>
          <button
            type="button"
            onClick={onInsertSticker}
            className="rounded-[9px] border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-2xs font-bold text-amber-800 transition-colors hover:bg-amber-100 cursor-pointer"
          >
            As Sticker
          </button>
          <button
            type="button"
            onClick={onInsert}
            className="flex items-center gap-1 rounded-[9px] bg-accent px-3 py-1.5 text-2xs font-bold text-white transition-colors hover:bg-accent-hover cursor-pointer"
          >
            <ImagePlus size={11} />
            <span>Insert</span>
          </button>
        </div>
      </div>

      {/* A short batch is a success with a footnote. It is never red. */}
      {shortfall && (
        <p className="mt-1.5 rounded-[8px] border border-amber-200 bg-amber-50 px-2 py-1 text-2xs font-semibold text-amber-800">
          {shortfall}
        </p>
      )}
    </div>
  );
};
