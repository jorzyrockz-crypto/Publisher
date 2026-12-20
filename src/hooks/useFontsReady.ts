import { useEffect, useState } from 'react';
import { clearTextMeasureCache } from '../utils/textLayout';

/**
 * A counter that ticks when the document's fonts settle.
 *
 * Type is laid out by measuring it, and a measurement taken before the webfont arrives is a
 * measurement of the fallback: `layoutText` caches that fit, the glyphs then paint in a much wider
 * face, and a name ends up shifted right and clipped at the frame. The gallery makes this worse than
 * the canvas does, because it renders seventy-odd templates at once, so the stylesheet is still
 * resolving while the first tiles are already laid out.
 *
 * So the measurement is repeated whenever the answer could have changed:
 *
 * - `document.fonts.ready` resolves once the initial set has loaded — usually a few hundred
 *   milliseconds after mount, long after the first render;
 * - `loadingdone` fires again for every face that arrives later, which is what happens when a
 *   template brings in a family the page had not used yet.
 *
 * The value is the tick count, meant to be a dependency, not to be read.
 */
export function useFontsReady(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (!fonts) return;

    let alive = true;
    const bump = () => {
      if (!alive) return;
      // The tick re-runs `layoutText`, so the widths it reads must come from the faces that just
      // arrived, not from the fallback widths cached while they were loading.
      clearTextMeasureCache();
      setTick((count) => count + 1);
    };

    // A rejected `ready` (a font that failed to load) still means "nothing more is coming".
    fonts.ready.then(bump).catch(bump);
    fonts.addEventListener('loadingdone', bump);
    return () => {
      alive = false;
      fonts.removeEventListener('loadingdone', bump);
    };
  }, []);

  return tick;
}
