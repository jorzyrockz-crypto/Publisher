/**
 * Whether a tool's first-run guide has been switched off for good.
 *
 * One key per tool — `studiopress.guide.<id>.off` — so a reader who has outgrown the collage guide still gets the
 * one for Tarpaulin Printer the first time they open it. A single shared flag would silence every tool at once,
 * which is the behaviour nobody wants and everybody accidentally ships.
 *
 * Every access is guarded: private mode throws on `localStorage`, and a guide is not worth breaking a tool over.
 * The fallback when storage is unavailable is to keep showing the guide — the failure that costs a click, not the
 * one that hides help somebody may never find again.
 */
const KEY_PREFIX = 'studiopress.guide.';

const keyFor = (id: string) => `${KEY_PREFIX}${id}.off`;

export function isGuideDismissed(id: string): boolean {
  try {
    return localStorage.getItem(keyFor(id)) === '1';
  } catch {
    return false;
  }
}

export function rememberGuideDismissed(id: string): void {
  try {
    localStorage.setItem(keyFor(id), '1');
  } catch {
    // Private mode: the choice does not persist. The guide still closes for this session.
  }
}

/** For the check script and for a future Settings reset — never called on a render path. */
export function forgetGuide(id: string): void {
  try {
    localStorage.removeItem(keyFor(id));
  } catch {
    // Nothing to remove if storage is unavailable.
  }
}

/*
 * Escape arbitration between the guide and the tool that owns it.
 *
 * The guide has to claim Escape on `window` in the capture phase, because `TarpapelModal` already closes itself
 * from exactly that listener position and the capture phase runs outermost-first. But sharing a phase with a
 * listener that was registered *earlier* does not work: same-phase listeners run in registration order, and when
 * the guide is raised mid-session with the "?" the tool's listener is the older one. Escape then closed the tool
 * as well as the guide — the reader lost the workspace behind the card they were asking about.
 *
 * Phase and ordering both being unusable, the tool is asked to stand down instead. While a guide is up it holds
 * the claim; its own Escape handler sees the claim, closes only itself, and `stopImmediatePropagation` stops the
 * tool's listener from running after it. This is a plain module-level flag rather than React state because both
 * listeners are window-level and neither re-renders for it — exactly two components read it, and only while a
 * guide is open, which is one of them at a time.
 */
let openGuides = 0;

/** True while any guide is on screen. Tools that close themselves on Escape must not act while this is set. */
export const isAGuideOpen = (): boolean => openGuides > 0;

/** Called by the guide as it mounts and unmounts its Escape listener. */
export const setGuideOpen = (open: boolean): void => {
  openGuides = Math.max(0, openGuides + (open ? 1 : -1));
};
