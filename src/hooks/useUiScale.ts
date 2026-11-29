import { useEffect, useSyncExternalStore } from 'react';
import {
  getUiScale,
  readUiScalePreference,
  resolveUiScale,
  setUiScale,
  subscribeUiScale,
  type UiScalePreference,
} from '../utils/uiScale';
import { UI_SCALE_EVENT } from '../utils/uiEvents';

/**
 * Resolves the interface scale from the preference and the window, and applies it.
 *
 * Mounted once, high in the app: it writes `--sp-ui-scale` (which `html { zoom }` reads) and broadcasts the
 * value, so a component can subscribe when it needs to *re-render* on a scale change rather than just read
 * it. Only a handful do — the canvas, because it paints the paper's scale into a custom property, and the
 * settings panel, because it shows the number.
 */
export function useUiScaleRunner(): void {
  useEffect(() => {
    const apply = () => {
      const preference = readUiScalePreference();
      setUiScale(resolveUiScale(preference, { width: window.innerWidth, height: window.innerHeight }));
    };

    apply();

    let frame: number | null = null;
    const onResize = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      // One frame of quiet: a window drag fires this at pointer rate.
      frame = requestAnimationFrame(() => {
        frame = null;
        apply();
      });
    };

    window.addEventListener('resize', onResize);
    window.addEventListener(UI_SCALE_EVENT, apply);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener(UI_SCALE_EVENT, apply);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);
}

/** The scale in effect, subscribing to changes (so painting code re-renders when it moves). */
export function useUiScale(): number {
  return useSyncExternalStore(subscribeUiScale, getUiScale, getUiScale);
}

export type { UiScalePreference };
