import { useSyncExternalStore } from 'react';
import { getCanvasOcclusions, subscribeCanvasOcclusion } from '../utils/canvasOcclusion';
import type { ViewportRect } from '../utils/canvasInsets';

/** The rectangles floating panels are covering over the canvas. Empty when nothing is open. */
export function useCanvasOcclusions(): ViewportRect[] {
  return useSyncExternalStore(subscribeCanvasOcclusion, getCanvasOcclusions, getCanvasOcclusions);
}
