import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ElementRenderer } from '../canvas/ElementRenderer';
import {
  buildTitleLockupElements,
  scaleLockupElements,
  titleLockupBounds,
} from '../../utils/titleLockupBuild';
import { LOCKUP_REF_HEIGHT, LOCKUP_REF_WIDTH, type TitleLockup } from '../../constants/titleLockups';
import { useFontsReady } from '../../hooks/useFontsReady';

/**
 * A lockup card's picture — the lockup itself, drawn by the canvas's own renderer.
 *
 * The alternative was a hand-drawn thumbnail, and it fails in the way thumbnails always fail: it
 * drifts from the thing it is a picture of. A card whose title has the wrong rim, or whose ribbon is
 * squashed to a comfortable 3:1, teaches the teacher something the insert then contradicts.
 *
 * So this builds the **real elements** through `buildTitleLockupElements`, then scales every number by
 * one factor — the measured width of the card over the width of the artwork. Text is not re-laid out at
 * a smaller size in a wider box; it is the same box, smaller, which is why the card and the page agree.
 * The tile is therefore not a screenshot: it is the insert, at card size, using the same renderer that
 * paints the page.
 */
export const TitleLockupPreview: React.FC<{ lockup: TitleLockup }> = ({ lockup }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  // The lockup's type is measured to fit its own slot, so a card built before the webfont arrives
  // would be built against fallback metrics and keep them. The tick rebuilds it when the faces land.
  const fontsReady = useFontsReady();

  /*
   * The builder only needs *a* page: the layout is proportional, so a reference-shaped page produces
   * the same composition the active page gets. Fraction 1 means "use the reference box as it is",
   * which keeps the card's numbers stable whatever the page is.
   */
  const built = useMemo(
    () =>
      buildTitleLockupElements(
        lockup,
        {
          width: LOCKUP_REF_WIDTH,
          height: LOCKUP_REF_HEIGHT,
          margins: { top: 0, right: 0, bottom: 0, left: 0 },
        },
        { widthFraction: 1, maxHeightFraction: 1, stamp: 0, groupId: `preview-${lockup.id}` }
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the tick is the point: it re-measures.
    [lockup, fontsReady]
  );

  // The artwork's own bounds, not the reference box: a lockup whose title is taller than its
  // designed slot must not lose its top in the tile.
  const bounds = useMemo(() => titleLockupBounds(built.elements), [built]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const measure = () => setWidth(host.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const k = width > 0 ? width / bounds.width : 0;
  const elements = useMemo(
    () => (k > 0 ? scaleLockupElements(built.elements, k, { x: bounds.x, y: bounds.y }) : []),
    [built.elements, bounds, k]
  );

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="relative w-full select-none overflow-hidden"
      style={{ aspectRatio: `${bounds.width} / ${bounds.height}` }}
    >
      {elements.map((element) => (
        <div
          key={element.id}
          className="absolute"
          style={{
            left: element.x,
            top: element.y,
            width: element.width,
            height: element.height,
            zIndex: element.zIndex,
          }}
        >
          <ElementRenderer element={element} isSelected={false} assetVariant="thumb" />
        </div>
      ))}
    </div>
  );
};
