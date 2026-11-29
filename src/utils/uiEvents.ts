/**
 * Tiny cross-component event bus for shell-level UI actions (no context churn).
 */

export const OPEN_SHORTCUTS_EVENT = 'studiopress:open-shortcuts';

/** Opens the keyboard cheatsheet from anywhere in the app. */
export function openShortcutsModal(): void {
  window.dispatchEvent(new CustomEvent(OPEN_SHORTCUTS_EVENT));
}


export const CLOSE_DRAWER_EVENT = 'studiopress:close-drawer';

/**
 * Ask the tool rail to fold its drawer.
 *
 * The drawer's open state is local to the rail (it owns the drawer, and the rail stays mounted), so
 * a canvas gesture cannot set it directly. This is the same one-way request the shortcuts modal uses,
 * and the rail's own tab press goes through the same setter — one close path, one behaviour.
 */
export function requestDrawerClose(): void {
  window.dispatchEvent(new CustomEvent(CLOSE_DRAWER_EVENT));
}

/**
 * Fired when the display-scale preference changes. The value itself lives in `localStorage`; this is only
 * the nudge that says "read it again", so the setting and the runner never share a source of truth.
 */
export const UI_SCALE_EVENT = 'sp:ui-scale-change';

export const requestUiScaleChange = (): void => {
  window.dispatchEvent(new CustomEvent(UI_SCALE_EVENT));
};
