import {
  dockInsets,
  edgeInsets,
  fitZoomFor,
  heightOf,
  insetRect,
  widthOf,
  NO_INSETS,
  type DockReservation,
  type Insets,
  type ViewportRect,
} from './canvasInsets';
import { getCanvasOcclusions, getCanvasReserved } from './canvasOcclusion';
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
 * The insets a viewport should keep back: what docks have reserved, composed with what floats over it.
 *
 * Reserved edges are unconditional — a dock has said "this much is mine" — while a floating panel only counts
 * for the edge it sits against and only while it is open. Because a right-edge dock publishes a rect covering
 * the full height of its strip, `edgeInsets` reports it as a *right* inset and the maximum per side is the only
 * composition that cannot double-count: the Layers panel sitting inside a reserved strip is already accounted
 * for by the wider of the two.
 */
export function usableInsets(
  viewport: ViewportRect,
  covered: ViewportRect[],
  reserved: DockReservation[] = []
): Insets {
  const floating = edgeInsets(viewport, covered);
  const docked = dockInsets(viewport, reserved);
  const insets: Insets = {
    left: Math.max(docked.left, floating.left),
    top: Math.max(docked.top, floating.top),
    right: Math.max(docked.right, floating.right),
    bottom: Math.max(docked.bottom, floating.bottom),
  };
  // A dock wider than the canvas would make the usable rect negative; half is the most either side may take.
  const vw = widthOf(viewport);
  const vh = heightOf(viewport);
  if (insets.left + insets.right >= vw) {
    insets.left = Math.min(insets.left, vw / 2);
    insets.right = Math.min(insets.right, vw / 2);
  }
  if (insets.top + insets.bottom >= vh) {
    insets.top = Math.min(insets.top, vh / 2);
    insets.bottom = Math.min(insets.bottom, vh / 2);
  }
  return insets;
}

/**
 * The canvas viewport minus whatever a floating panel is covering and whatever a dock has reserved.
 *
 * Reads the same store the canvas publishes into, so "beside the Backdrop Studio dock" means the same thing
 * to the fit button, the zoom menu and the open-panel animation.
 */
export function measureUsableViewport(
  covered: ViewportRect[] = getCanvasOcclusions(),
  reserved: DockReservation[] = getCanvasReserved()
): UsableViewport {
  const el = document.querySelector('[data-canvas-viewport]') as HTMLElement | null;
  const box = el?.getBoundingClientRect();
  if (!box) return { viewport: null, insets: NO_INSETS, usable: null };
  const viewport: ViewportRect = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
  const insets = usableInsets(viewport, covered, reserved);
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
