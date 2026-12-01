import { useSyncExternalStore } from 'react';
import { getCanvasOcclusions, getCanvasReserved, subscribeCanvasOcclusion } from '../utils/canvasOcclusion';
import type { DockReservation, ViewportRect } from '../utils/canvasInsets';

/** The rectangles floating panels are covering over the canvas. Empty when nothing is open. */
export function useCanvasOcclusions(): ViewportRect[] {
  return useSyncExternalStore(subscribeCanvasOcclusion, getCanvasOcclusions, getCanvasOcclusions);
}

/** The rectangles docks have taken out of the canvas. Empty when nothing is docked. */
export function useCanvasReserved(): DockReservation[] {
  return useSyncExternalStore(subscribeCanvasOcclusion, getCanvasReserved, getCanvasReserved);
}
