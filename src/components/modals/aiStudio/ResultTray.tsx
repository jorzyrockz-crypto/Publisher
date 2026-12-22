/**
 * The result dock: the takes from one Create, and the things you can do with them.
 *
 * It replaces a 290 px dashed box that said "Ready to Create Artwork" and, once something existed, showed exactly one
 * picture. With one, three or five takes the dock has to be a tray: a row of thumbnails, the selected one driving the
 * preview and every action, and a partial-failure notice that is not an error (a batch of three that returned two is
 * a success with a shortfall, not a failure).
 *
 * It is anchored to the bottom of the modal and frosted (`--sp-glass-strong` over `--sp-glass-blur`), so the gallery
 * scrolling underneath stays faintly visible and the dock reads as a layer rather than as another row of the page. The
 * glass tokens are theme-aware, which is what keeps it legible in both modes.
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
  /** Generates another take from this result with a fresh seed. */
  onMoreLikeThis: () => void;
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
  onMoreLikeThis,
  insertAllBusy,
  insertAllFits,
  shortfall,
}) => {
  const current = batch[selectedIndex] ?? batch[0] ?? null;
  const tray = useVariationTray(batch.length, selectedIndex, onSelectIndex);

  if (!current) return null;

  return (
    <div
      data-result-dock
      className="shrink-0 border-t border-line bg-[var(--sp-glass-strong)] px-5 py-3 backdrop-blur-[var(--sp-glass-blur)]"
    >
      <div className="flex flex-wrap items-center gap-3">
        {/* The tray. Focusable as a group so the arrow keys have somewhere to live that is not the page. */}
        <div
          ref={tray.trayRef}
          data-variation-tray
          tabIndex={batch.length > 1 ? 0 : -1}
          onKeyDown={tray.onKeyDown}
          aria-label={batch.length > 1 ? `Variation tray, ${batch.length} images` : undefined}
          className="flex shrink-0 items-center gap-1.5 rounded-[var(--radius-tile)] outline-none focus-visible:ring-2 focus-visible:ring-accent-focus"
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
                className={`h-11 w-11 overflow-hidden rounded-[var(--radius-tile)] border border-line bg-surface-sunken transition-shadow cursor-pointer ${
                  selected
                    ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                <img src={item.dataUrl} alt="" className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>

        {/* A short batch is a success with a footnote. It rides beside the thumbnails, never above the results. */}
        {shortfall && (
          <span
            title={shortfall}
            className="max-w-[190px] shrink-0 truncate rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9.5px] font-bold text-amber-800"
          >
            {shortfall.split(' — ')[0]}
          </span>
        )}

        {/* Identity: what made it, how big, which seed. One line, elided. */}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-meta text-ink-muted" title={current.prompt}>
            {current.modelLabel || sourceLabel(current.source)}
            {` · ${current.width}×${current.height}`}
            {` · seed ${current.seed}`}
            {batch.length > 1 && ` · take ${selectedIndex + 1} of ${batch.length}`}
          </p>
          <p className="truncate text-2xs text-ink-faint" title={current.prompt}>
            {current.prompt}
          </p>
        </div>

        {/* Actions. Insert-all appears only when it means something, and says why when it cannot fit. */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={isRemovingBg}
            onClick={onToggleBg}
            className={`flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-meta font-medium transition-colors cursor-pointer disabled:opacity-50 ${
              current.bgRemoved
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-line bg-surface text-ink hover:bg-surface-sunken'
            }`}
          >
            <Eraser size={11} />
            <span>{isRemovingBg ? 'Removing…' : current.bgRemoved ? 'Restore BG' : 'Remove BG'}</span>
          </button>

          <button
            type="button"
            onClick={onMoreLikeThis}
            title="Make another take like this one"
            className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-meta font-medium text-ink transition-colors hover:bg-surface-sunken cursor-pointer"
          >
            More like this
          </button>

          <button
            type="button"
            onClick={onSetBackground}
            title="Use this picture as the page background"
            className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-meta font-medium text-ink transition-colors hover:bg-surface-sunken cursor-pointer"
          >
            Set BG
          </button>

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
              className="flex items-center gap-1 rounded-full bg-accent px-3.5 py-1.5 text-meta font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-45 cursor-pointer disabled:cursor-default"
            >
              {insertAllBusy ? (
                <>
                  <Loader2 size={11} className="animate-spin" />
                  <span>{insertAllBusy}</span>
                </>
              ) : (
                <>
                  <Sparkles size={11} />
                  <span>Insert all as stickers</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onInsertSticker}
            title="Insert with a die-cut sticker outline"
            className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-meta font-medium text-ink transition-colors hover:bg-surface-sunken cursor-pointer"
          >
            As sticker
          </button>

          <button
            type="button"
            onClick={onInsert}
            className="flex items-center gap-1 rounded-full bg-accent px-3.5 py-1.5 text-meta font-medium text-white transition-colors hover:bg-accent-hover cursor-pointer"
          >
            <ImagePlus size={11} />
            <span>Insert</span>
          </button>

          <button
            type="button"
            onClick={onDownload}
            title="Download this picture"
            aria-label="Download this picture"
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-sunken cursor-pointer"
          >
            <Download size={12} />
          </button>
        </div>
      </div>

      {/* The line abbreviated above, in full, for the batch that lost some takes. */}
      {shortfall && (
        <p className="mt-1.5 rounded-[var(--radius-tile)] border border-amber-200 bg-amber-50 px-2 py-1 text-2xs font-semibold text-amber-800">
          {shortfall}
        </p>
      )}
    </div>
  );
};
