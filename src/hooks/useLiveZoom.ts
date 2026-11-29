import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';
import { MAX_ZOOM, MIN_ZOOM } from '../constants/artboard';
import { liveUiScale } from '../utils/uiScale';

/**
 * Zoom that never re-renders React.
 *
 * Zoom lives in a context, so every step of a pinch or a wheel gesture used to re-render the
 * ribbon, both sidebars, the thumbnails and every element on every page — sixty times a second,
 * to change one number. That is where zooming felt heavy.
 *
 * Instead the visual scale is a CSS custom property, `--sp-zoom`, read by the artboard frames and
 * the page canvases (`calc(… * var(--sp-zoom))`, `scale(var(--sp-zoom))`). A gesture writes that
 * one property straight onto the scroll container: the compositor scales, the layout of the
 * pasteboard follows, and React is not involved until the gesture settles. Then the value is
 * committed to state once, which is also what the zoom readout, the rulers and every drag
 * calculation use.
 *
 * Because state lags by the settle time, `flush()` is called before anything that measures —
 * a drag, a marquee, a click — so those always work from the committed zoom.
 *
 * **Crispness.** A compositing layer is a texture, and a texture stretched by a scale change is blur:
 * cheap while a gesture runs, wrong the moment it stops. So the viewport carries `data-sp-zooming`
 * only for the length of a gesture (the wheel, the pinch, the zoom menu, a fit animation all paint
 * through here). While it is set, src/index.css promotes the active paper — the one layer worth
 * stretching — and when it clears, the hint goes with it: the layer is dropped and the page is painted
 * again at the scale you stopped at. `will-change` used to sit on the paper permanently, which is
 * exactly why zooming in made the page you were working on soft while its neighbours stayed sharp.
 */

const SETTLE_MS = 180;

export function useLiveZoom({
  containerRef,
  zoom,
  setZoom,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  zoom: number;
  setZoom: (value: number) => void;
}) {
  const commitRef = useRef(setZoom);
  useEffect(() => {
    commitRef.current = setZoom;
  }, [setZoom]);

  const committedRef = useRef(zoom);
  /** Zoom currently painted on screen, when it is ahead of the committed one. */
  const paintedRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  /** The only thing that says "a scale change is in flight" — see the note above. */
  const markZooming = useCallback(
    (on: boolean) => {
      const container = containerRef.current;
      if (!container) return;
      if (on) container.setAttribute('data-sp-zooming', 'true');
      else container.removeAttribute('data-sp-zooming');
    },
    [containerRef]
  );

  // A zoom that came from somewhere else (the toolbar, Fit, a keyboard shortcut) wins over a
  // pending gesture value: drop ours rather than overwrite theirs a moment later.
  useEffect(() => {
    committedRef.current = zoom;
    paintedRef.current = null;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    markZooming(false);
  }, [zoom, markZooming]);

  const paint = useCallback(
    (value: number) => {
      paintedRef.current = value;
      // Before the scale changes, so the promotion is in place for the frame that stretches it.
      markZooming(true);
      // The shell is scaled by `--sp-ui-scale`; the artwork is not. Divide, so "76 %" stays 76 % of the
      // design size on a screen whose chrome has been enlarged (docs/display-scale.md).
      containerRef.current?.style.setProperty('--sp-zoom', String(value / liveUiScale()));
    },
    [containerRef, markZooming]
  );

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const painted = paintedRef.current;
    paintedRef.current = null;
    markZooming(false);
    if (painted === null) return;
    if (Math.abs(painted - committedRef.current) < 0.0005) return;
    commitRef.current(painted);
  }, [markZooming]);

  /**
   * Paints `value` immediately and commits it once the gesture stops moving.
   * With `anchor`, the pasteboard point under the pointer stays under the pointer.
   */
  const zoomLive = useCallback(
    (value: number, anchor?: { clientX: number; clientY: number }) => {
      const container = containerRef.current;
      if (!container) return;

      const from = paintedRef.current ?? committedRef.current;
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
      if (Math.abs(next - from) < 0.0005) return;

      // Three spaces meet here: pointer coordinates are visual, `scrollLeft` is layout, and the plane is in
      // design units. `scale` converts visual → layout; the plane is painted at `value / scale`.
      const scale = liveUiScale();
      let contentPoint: { x: number; y: number } | null = null;
      let pointerOffset = { x: 0, y: 0 };
      if (anchor) {
        const rect = container.getBoundingClientRect();
        pointerOffset = {
          x: (anchor.clientX - rect.left) / scale,
          y: (anchor.clientY - rect.top) / scale,
        };
        contentPoint = {
          x: (container.scrollLeft + pointerOffset.x) / (from / scale),
          y: (container.scrollTop + pointerOffset.y) / (from / scale),
        };
      }

      paint(next);

      if (contentPoint && anchor) {
        container.scrollLeft = contentPoint.x * (next / scale) - pointerOffset.x;
        container.scrollTop = contentPoint.y * (next / scale) - pointerOffset.y;
      }

      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const painted = paintedRef.current;
        paintedRef.current = null;
        // The gesture is over: drop the promotion, and the page is painted again at this scale.
        markZooming(false);
        if (painted !== null && Math.abs(painted - committedRef.current) >= 0.0005) {
          commitRef.current(painted);
        }
      }, SETTLE_MS);
    },
    [containerRef, paint, markZooming]
  );

  /** Current on-screen zoom, gesture value included. */
  const currentZoom = useCallback(() => paintedRef.current ?? committedRef.current, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      containerRef.current?.removeAttribute('data-sp-zooming');
    },
    [containerRef]
  );

  return { zoomLive, flush, currentZoom };
}
