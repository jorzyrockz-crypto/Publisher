/**
 * My images — everything the studio has produced this session, in one place.
 *
 * Three of these used to be three things: a "Recent Creations" strip under the preview, a drop zone inside the
 * removed own-AI column, and the current result. They were the same list of pictures, so they are one surface now.
 *
 * The drop zone and the paste handler are inherited from the column that used to host them: a picture made in
 * another app still lands here, still without being uploaded anywhere, and still labelled as imported rather than
 * generated. That is the whole of what the removed tab did that could not be done anywhere else.
 */
import React, { useRef, useState } from 'react';
import { ImagePlus, Upload, MousePointerClick } from 'lucide-react';
import type { GeneratedImageResult } from '../../../utils/aiImageGenerator';

export interface MyImagesProps {
  images: GeneratedImageResult[];
  activeImage: GeneratedImageResult | null;
  onSelect: (image: GeneratedImageResult) => void;
  onImport: (file: File) => void;
  isImporting: boolean;
  importNotice: string | null;
  importError: string | null;
}

const sourceLabel = (source: GeneratedImageResult['source']): string =>
  source === 'cloud' ? 'Cloud AI' : source === 'imported' ? 'Imported' : 'Offline Art';

export const MyImages: React.FC<MyImagesProps> = ({
  images,
  activeImage,
  onSelect,
  onImport,
  isImporting,
  importNotice,
  importError,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const pasteKey = /Mac|iPhone|iPad/i.test(
    typeof navigator !== 'undefined' ? navigator.platform || navigator.userAgent || '' : ''
  )
    ? '⌘V'
    : 'Ctrl+V';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {images.length > 0 ? (
          <div className="columns-2 gap-3.5 md:columns-3 lg:columns-4">
            {images.map((image, index) => {
              const selected = activeImage?.dataUrl === image.dataUrl;
              return (
                <div key={`${image.seed}-${index}`} className="mb-3.5 break-inside-avoid">
                  <button
                    type="button"
                    onClick={() => onSelect(image)}
                    aria-pressed={selected}
                    className={`group relative block w-full overflow-hidden rounded-[var(--radius-feature)] border bg-surface-sunken text-left transition-all hover:-translate-y-0.5 hover:border-accent-line hover:shadow-elevated cursor-pointer ${
                      selected ? 'border-accent ring-1 ring-accent' : 'border-line-soft'
                    }`}
                  >
                    <img
                      src={image.dataUrl}
                      alt={image.prompt}
                      loading="lazy"
                      className="block w-full object-cover"
                    />
                    <span className="absolute bottom-1.5 left-1.5 rounded-full border border-line bg-surface px-1.5 py-0.5 text-[9px] font-bold text-accent-ink">
                      {image.modelLabel || sourceLabel(image.source)}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyDropZone
            onBrowse={() => fileRef.current?.click()}
            isImporting={isImporting}
            pasteKey={pasteKey}
            onDropFile={onImport}
            notice={importNotice}
            error={importError}
          />
        )}
      </div>

      {/* Once there are pictures, the drop zone shrinks to a footer line rather than disappearing — the way back in
          should not be a thing you have to find again. */}
      {images.length > 0 && (
        <div className="mt-2 flex items-center gap-2 border-t border-line pt-2">
          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-2xs font-semibold text-ink-body transition-colors hover:border-accent-line disabled:opacity-50 cursor-pointer"
          >
            <Upload size={11} />
            <span>{isImporting ? 'Reading…' : 'Import a picture'}</span>
          </button>
          <span className="text-[9.5px] text-ink-faint">
            or paste one ({pasteKey}) / drop it anywhere on this tab
          </span>
          {importNotice && <span className="ml-auto text-2xs font-semibold text-accent-ink">{importNotice}</span>}
          {importError && <span className="ml-auto text-2xs text-rose-700">{importError}</span>}
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImport(file);
          e.target.value = '';
        }}
      />
    </div>
  );
};

const EmptyDropZone: React.FC<{
  onBrowse: () => void;
  isImporting: boolean;
  pasteKey: string;
  onDropFile: (file: File) => void;
  notice: string | null;
  error: string | null;
}> = ({ onBrowse, isImporting, pasteKey, onDropFile, notice, error }) => {
  const [dragging, setDragging] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = Array.from(e.dataTransfer.files || []).find((f) => f.type.startsWith('image/'));
        if (file) onDropFile(file);
      }}
      className={`flex flex-col items-center justify-center gap-1.5 rounded-[14px] border-2 border-dashed px-6 py-12 text-center transition-colors ${
        dragging ? 'border-accent bg-accent-soft' : 'border-line bg-surface-sunken'
      }`}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-accent-soft text-accent-ink">
        <ImagePlus size={18} />
      </span>
      <p className="text-meta font-bold text-ink">Nothing made yet</p>
      <p className="max-w-xs text-2xs leading-snug text-ink-muted">
        Type an idea in the bar and press Create, or borrow one from Explore ideas. Pictures you import land here
        too — nothing is uploaded, they are read in this browser.
      </p>
      <button
        type="button"
        disabled={isImporting}
        onClick={onBrowse}
        className="mt-1 flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-2xs font-semibold text-ink-body transition-colors hover:border-accent-line disabled:opacity-50 cursor-pointer"
      >
        <MousePointerClick size={11} />
        <span>Import a picture</span>
      </button>
      <p className="text-[9.5px] text-ink-faint">or paste one with {pasteKey}</p>
      {notice && <p className="mt-1 text-2xs font-semibold text-accent-ink">{notice}</p>}
      {error && <p className="mt-1 text-2xs font-semibold text-rose-700">{error}</p>}
    </div>
  );
};
