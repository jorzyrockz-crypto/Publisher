import { edgeInsets, fitZoomFor, heightOf, insetRect, widthOf, NO_INSETS, type Insets, type ViewportRect } from './canvasInsets';
import { getCanvasOcclusions } from './canvasOcclusion';
import { MAX_ZOOM, MIN_ZOOM } from '../constants/artboard';

/**
 * "How big should the paper be, and where" — the one answer, shared.
 *
 * `zoomFit` (⤢, first load, page changes), the Layers-open fit in the canvas and the ticks in the zoom
 * menu all have to agree about what fitting means, or pressing Fit while the menu says Fit is already
 * ticked does nothing visible. The arithmetic lives in `canvasInsets.ts`; this module supplies the two
 * policies — the padding a fit keeps, and the cover scale Fill uses — plus the one DOM measurement they
 * start from.
 */

/** Breathing room a fit keeps inside the usable area: the value `zoomFit` has always used. */
export const FIT_PAD = { x: 72, y: 96 };
/** A fit never magnifies past 120 % — a business card should not fill the window at 400 %. */
export const FIT_CAP = 1.2;

export interface UsableViewport {
  viewport: ViewportRect | null;
  insets: Insets;
  usable: ViewportRect | null;
}

/**
 * The canvas viewport minus whatever a floating panel is covering right now.
 *
 * Reads the same occlusion store the canvas publishes into, so "beside the Layers panel" means the same
 * thing to the fit button, the zoom menu and the open-panel animation.
 */
export function measureUsableViewport(covered: ViewportRect[] = getCanvasOcclusions()): UsableViewport {
  const el = document.querySelector('[data-canvas-viewport]') as HTMLElement | null;
  const box = el?.getBoundingClientRect();
  if (!box) return { viewport: null, insets: NO_INSETS, usable: null };
  const viewport: ViewportRect = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
  const insets = edgeInsets(viewport, covered);
  return { viewport, insets, usable: insetRect(viewport, insets) };
}

/** Fit: the whole page inside the free area, with the padding kept, never above 120 %. */
export function fitScaleFor(
  page: { width: number; height: number },
  usable: ViewportRect,
  cap = FIT_CAP
): number {
  return fitZoomFor(page, usable, FIT_PAD, MIN_ZOOM, MAX_ZOOM, cap);
}

/** Fill: the page covers the free area — the overflowing edge is what gets cropped, as in Canva. */
export function fillScaleFor(page: { width: number; height: number }, usable: ViewportRect): number {
  const cover = Math.max(widthOf(usable) / page.width, heightOf(usable) / page.height);
  if (!Number.isFinite(cover)) return 1;
  return Number(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cover)).toFixed(3));
}
