import React from 'react';
import type { ImageElement, Page, TextElement } from '../../types/publisher';
import { fastPageElements, textBars, FAST_PAGE_BADGE } from '../../utils/pageFidelity';
import { imageBoxStyle, imageContentRect, imageFit, imageMaskClip } from '../../utils/imageFrame';
import { cornerCssRadius, imageCornerShape } from '../../utils/cornerShape';
import { useImageAspect } from '../../hooks/useImageAspect';

/**
 * A page drawn light.
 *
 * The shape of the page, without the cost of it: the ground, the pictures (already in the browser's
 * texture cache, and the thing that makes a page recognisable), and pale bars where the text was. Shapes,
 * accents, tables, QR codes and WordArt signs are dropped — their silhouettes are geometry that a bar or
 * nothing at all reads for, and every one of them is a box the compositor has to reason about.
 *
 * Two rules this file keeps, because they are what make the fast path safe to switch to at any zoom:
 *
 *   1. **It cannot drift from the real page.** Pictures come from the same `imageMaskClip` and the same
 *      `objectFit` helpers the real renderer uses, so a masked photo is masked in both. Nothing here
 *      measures, generates a layout, or invents a size.
 *   2. **It is not interactive and not selectable.** No handlers, `pointer-events: none`, `aria-hidden`.
 *      A click lands on the page wrapper, which is what promotes the page to full — see `PageCanvas`.
 *
 * The badge is small on purpose. A page that looks *slightly* wrong without saying why is worse than one
 * that says "reduced for speed" in 9 px, and it is the difference between a feature and a bug report.
 */
export const FastPage: React.FC<{
  page: Page;
  /** Whether to say, in words, that this page is drawn light. Off for the paint inside a thumbnail. */
  badge?: boolean;
}> = React.memo(({ page, badge = true }) => {
  const { images, text } = fastPageElements(page.elements);

  return (
    <div
      className="absolute inset-0 overflow-hidden select-none"
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
      data-fast-page="true"
    >
      {images.map((el) => (
        <FastImage key={el.id} element={el} />
      ))}

      {text.map((el) => (
        <FastText key={el.id} element={el} />
      ))}

      {badge && (
        <span
          className="absolute bottom-1 left-1 rounded-full px-1.5 py-0.5 text-[8px] font-semibold tracking-wide"
          style={{
            backgroundColor: 'rgba(22,26,34,0.55)',
            color: '#ffffff',
          }}
        >
          {FAST_PAGE_BADGE}
        </span>
      )}
    </div>
  );
});

/**
 * A picture, held in its element box exactly as the real renderer holds it.
 *
 * The `<img>` is placed by `imageBoxStyle` over the same `imageContentRect` the full renderer uses,
 * so a cropped and zoomed picture looks the same in a thumbnail as it does on the page — and, more
 * importantly, a thumbnail cannot be the one surface where the base stylesheet's `max-width` gets to
 * resize a plate that the page holds still.
 */
const FastImage: React.FC<{ element: ImageElement }> = ({ element }) => {
  const clip = imageMaskClip(element);
  const natural = useImageAspect(element.src);
  const picture = imageContentRect(
    { width: element.width, height: element.height },
    natural ?? { width: element.width, height: element.height },
    { fit: imageFit(element), scale: element.imageScale || 1 },
    { panX: element.panX || 0, panY: element.panY || 0 }
  );
  /*
   * The picture's corners, from the same function the sheet and the export use.
   *
   * This line used to read `${element.borderRadius || 8}px` for a `rounded` mask, while `ElementRenderer` painted 24
   * and `canvasRenderer` 24 — so a rounded picture in a thumbnail, in the sidebar and in the gallery was a different
   * shape from the one on the page. It is 24 px here now because it is 24 px there, by construction.
   */
  const cornerShape = imageCornerShape(element, element.width, element.height);
  const radius = cornerShape
    ? cornerCssRadius(cornerShape, element.width, element.height)
    : undefined;
  return (
    <div
      style={{
        position: 'absolute',
        left: element.x,
        top: element.y,
        width: element.width,
        height: element.height,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        transformOrigin: 'center center',
        zIndex: element.zIndex,
        opacity: element.opacity !== undefined ? element.opacity : 1,
        clipPath: clip,
        WebkitClipPath: clip,
        borderRadius: radius,
        backgroundColor: element.src ? undefined : '#eef1f5',
        overflow: 'hidden',
      }}
    >
      {element.src && (
        <img
          src={element.src}
          alt=""
          loading="lazy"
          decoding="async"
          style={imageBoxStyle(picture)}
        />
      )}
    </div>
  );
};

/** A text box, as the bars its lines would have been. */
const FastText: React.FC<{ element: TextElement }> = ({ element }) => {
  const bars = textBars(element);
  return (
    <div
      style={{
        position: 'absolute',
        left: element.x,
        top: element.y,
        width: element.width,
        height: element.height,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        transformOrigin: 'center center',
        zIndex: element.zIndex,
        opacity: element.opacity !== undefined ? element.opacity : 1,
        overflow: 'hidden',
      }}
    >
      {bars.map((bar, index) => (
        <span
          key={index}
          style={{
            position: 'absolute',
            left: 0,
            top: bar.top,
            width: `${bar.fraction * 100}%`,
            height: bar.height,
            borderRadius: 2,
            // The element's own ink at a fifth of its weight: it reads as the same paragraph in the
            // same place, and cannot be mistaken for live type.
            backgroundColor: element.color || '#4a5661',
            opacity: 0.18,
          }}
        />
      ))}
    </div>
  );
};
