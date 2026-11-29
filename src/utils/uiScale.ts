/**
 * How big the interface is, on this screen.
 *
 * The shell is drawn in CSS pixels tuned against a ~1440 × 900 window: an 11 px status bar, a 46 px rail,
 * a 26 px popover trigger. On a 27" 2560-wide monitor at 100 % those numbers are the same *physical* size
 * they always were, while the window around them is nearly twice as wide — so the chrome looks shrunken and
 * the canvas keeps growing to absorb the difference. The fix is to scale the unit the shell is drawn in,
 * which is what `--sp-ui-scale` does: `html { zoom: var(--sp-ui-scale) }` makes the shell lay itself out for
 * a 2048-wide CSS viewport, so the chrome keeps its proportions and the canvas gets a wider viewport rather
 * than a fatter margin.
 *
 * Two things follow that everything else has to respect:
 *
 *   1. **A scaled shell has two pixel spaces.** `getBoundingClientRect()` reports *visual* pixels (scaled);
 *      `scrollLeft`, `clientWidth` and `offsetWidth` report *layout* pixels. Rects may be compared with
 *      rects, but a rect-derived length handed to `scrollLeft` or a `position: fixed` `left` is off by the
 *      factor. `toLayoutPx()` is the conversion, and it lives here so there is one of it.
 *   2. **The artwork does not grow with the chrome.** The canvas paints `--sp-zoom` divided by the scale, so
 *      a page at 76 % is still 76 % of its design size on screen; what grows is the room around it.
 *
 * The factor is *measured* rather than assumed (`liveUiScale()`), because browsers disagree about whether a
 * zoomed element's `getBoundingClientRect()` includes the zoom — Chrome before 128 did not in some cases,
 * Chrome 128+, Safari and Firefox 126+ do. Measuring `rect.width / offsetWidth` on the scaled element is
 * right under both behaviours, and right at 1 when nothing is scaled.
 *
 * `docs/display-scale.md` is the reasoning and the decisions.
 */

export type UiScalePreference = 'auto' | 1 | 1.1 | 1.25;

/** Every scale the interface will ever apply. Capped at 1.25 — see the doc's decision table. */
export const UI_SCALE_STEPS = [1, 1.1, 1.25] as const;

export const UI_SCALE_KEY = 'studiopress.uiScale';

/** The element the scale is applied to, and the one `liveUiScale()` measures. */
const SCALE_ROOT_ID = 'root';

const isPreference = (value: unknown): value is UiScalePreference =>
  value === 'auto' || (typeof value === 'number' && (UI_SCALE_STEPS as readonly number[]).includes(value));

/** Auto: the window's width, stepped, with a guard for short windows. Capped at 125 %. */
export function resolveUiScale(
  preference: UiScalePreference,
  viewport: { width: number; height: number }
): number {
  if (preference !== 'auto') return preference;

  let scale: number = 1;
  if (viewport.width >= 1920) scale = 1.25;
  else if (viewport.width >= 1600) scale = 1.1;

  // A 2560 × 720 strip has a big monitor's width and a small one's height: scaling it up would leave the
  // canvas a few hundred pixels tall. Two ceilings, easy to state and to check.
  if (viewport.height < 760 && scale > 1) scale = Math.min(scale, 1.1);
  if (viewport.height < 660) scale = 1;

  return Math.min(1.25, Math.max(1, scale));
}

export function readUiScalePreference(): UiScalePreference {
  try {
    const raw = localStorage.getItem(UI_SCALE_KEY);
    if (raw === null) return 'auto';
    const parsed = raw === 'auto' ? 'auto' : Number(raw);
    return isPreference(parsed) ? parsed : 'auto';
  } catch {
    return 'auto';
  }
}

export function writeUiScalePreference(preference: UiScalePreference): void {
  try {
    localStorage.setItem(UI_SCALE_KEY, String(preference));
  } catch {
    // Private mode, quota, a locked-down profile: the session keeps working, it just forgets.
  }
}

/* ── the live value ─────────────────────────────────────────────────────────────────────────── */

let currentScale = 1;
const listeners = new Set<() => void>();

export const getUiScale = (): number => currentScale;

export function subscribeUiScale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Applied to `:root` as well as broadcast, so CSS and JS can never disagree about the factor. */
export function setUiScale(scale: number): void {
  const next = Math.min(1.25, Math.max(1, Number(scale.toFixed(3))));
  if (next === currentScale) return;
  currentScale = next;
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--sp-ui-scale', String(next));
  }
  listeners.forEach((listener) => listener());
}

/**
 * The factor actually in effect, measured on the shell: 1.25 when zoom is applied, 1 when it is not,
 * whatever the browser thinks `getBoundingClientRect` should report.
 */
export function liveUiScale(): number {
  if (typeof document === 'undefined') return currentScale;
  const root = document.getElementById(SCALE_ROOT_ID);
  if (!root || !root.offsetWidth) return currentScale;
  const measured = root.getBoundingClientRect().width / root.offsetWidth;
  return Number.isFinite(measured) && measured > 0.5 && measured < 4 ? measured : currentScale;
}

/** Visual (rect) pixels → layout pixels, for anything a scroll API or a `fixed` offset will consume. */
export const toLayoutPx = (visualPx: number): number => visualPx / liveUiScale();

/** The same for a whole rect, which is what most call sites actually have. */
export function toLayoutRect<T extends { left: number; top: number; right: number; bottom: number }>(
  rect: T
): T {
  const scale = liveUiScale();
  return {
    ...rect,
    left: rect.left / scale,
    top: rect.top / scale,
    right: rect.right / scale,
    bottom: rect.bottom / scale,
  };
}
