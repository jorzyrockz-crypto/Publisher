import React from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { prepareImageForInsert } from '../../utils/aiImageGenerator';
import { ImagePlus, Sparkles, X } from 'lucide-react';

/**
 * The picture made in your own AI, offered where it can be used.
 *
 * An assistant tab is not a document, so the import cannot be inserted from there — there is no page under it. This
 * sits on the editor instead, which is exactly where the teacher lands when they switch back to their document, and
 * places the image with the same sizing and the same `addImage` the studio's Insert buttons use. One click, no
 * duplicated placement logic, and a portrait page still gets a portrait insertion.
 */
export const ImportedImageToast: React.FC = () => {
  const { lastImportedImage, setLastImportedImage, addImage, activePage } = usePublisher();
  if (!lastImportedImage) return null;
  const image = lastImportedImage;

  /**
   * Size it the way the studio does: a third of the page's width, never past the printable area, and the picture's
   * own aspect ratio kept — a square paste stays square on a letter page instead of being stretched to fill.
   */
  const place = async (asSticker: boolean) => {
    const maxW = Math.max(160, activePage.width - 80);
    const ratio = image.width / Math.max(1, image.height);
    const width = Math.min(maxW, Math.round(activePage.width * 0.34));
    const height = Math.round(width / Math.max(0.05, ratio));
    const src = await prepareImageForInsert(image.dataUrl, asSticker);
    const boxW = asSticker ? Math.min(200, width) : width;
    const boxH = asSticker ? Math.min(200, height) : height;

    addImage(src, {
      name: `${asSticker ? 'Sticker' : 'AI Art'}: ${image.prompt.slice(0, 22)}`,
      width: boxW,
      height: boxH,
      x: Math.round((activePage.width - boxW) / 2),
      y: Math.round((activePage.height - boxH) / 2),
      objectFit: asSticker ? 'contain' : 'cover',
      borderWidth: 0,
      ...(asSticker
        ? {
            effectPreset: 'sticker' as const,
            isSticker: true,
            stickerOutlineColor: '#ffffff',
            stickerOutlineWidth: 5,
            stickerFinish: 'matte' as const,
          }
        : {}),
    });
    setLastImportedImage(null);
  };

  return (
    <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 rounded-tile border border-[#d3c9f9] bg-white px-3 py-2 shadow-[0_12px_32px_rgba(21,35,45,0.18)]">
      <img
        src={image.dataUrl}
        alt=""
        className="h-10 w-10 rounded-lg border border-line-soft object-cover flex-shrink-0"
      />
      <div className="min-w-0">
        <p className="text-caption font-bold text-ink">Picture from your AI</p>
        <p className="text-2xs text-ink-muted truncate max-w-[180px]">
          {image.provider} · {image.width}×{image.height}
        </p>
      </div>
      <button
        type="button"
        onClick={() => void place(false)}
        className="flex h-7 items-center gap-1.5 rounded-chip bg-accent px-2.5 text-2xs font-bold text-white transition hover:bg-accent-hover cursor-pointer"
      >
        <ImagePlus size={12} />
        <span>Insert</span>
      </button>
      <button
        type="button"
        onClick={() => void place(true)}
        className="flex h-7 items-center gap-1.5 rounded-chip border border-[#e5e9ee] bg-surface px-2.5 text-2xs font-bold text-ink-body transition hover:bg-surface-sunken cursor-pointer"
      >
        <Sparkles size={12} />
        <span>Sticker</span>
      </button>
      <button
        type="button"
        onClick={() => setLastImportedImage(null)}
        className="p-1 rounded-full text-ink-muted transition hover:bg-surface-sunken hover:text-ink cursor-pointer"
        title="Dismiss"
      >
        <X size={13} />
      </button>
    </div>
  );
};
