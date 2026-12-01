import { CURRENT_RELEASE_ID } from '../constants/currentRelease';

/**
 * Whether this build's notes have been read.
 *
 * One key, one value: the release id that was last opened. Everything else — the dot, the entrance
 * animation, the panel's "already read" state — is derived from it, so there is no second flag to keep in
 * step and no way for the dot to outlive the reading.
 */
export const WHATS_NEW_KEY = 'studiopress.seenRelease';

export function readSeenRelease(): string | null {
  try {
    return localStorage.getItem(WHATS_NEW_KEY);
  } catch {
    return null;
  }
}

export function markReleaseSeen(releaseId: string = CURRENT_RELEASE_ID): void {
  try {
    localStorage.setItem(WHATS_NEW_KEY, releaseId);
  } catch {
    // Private mode or a locked-down profile: the panel still opens, it just greets you again next time.
  }
}

export function hasUnseenRelease(releaseId: string = CURRENT_RELEASE_ID): boolean {
  return readSeenRelease() !== releaseId;
}

/**
 * For the check script: the release history as ids, newest first. Imports the copy on demand — nothing on
 * the startup path should pull the panel's chunk in just to name a release.
 */
export const releaseIds = async (): Promise<string[]> => {
  const { RELEASE_HISTORY } = await import('../constants/whatsNewRelease');
  return RELEASE_HISTORY.map((release) => release.id);
};

/*
 * Where the release card is.
 *
 * The card is portalled to `document.body` so it can escape the status bar's stacking context, which means it is
 * not inside the chip that opened it. The chip's outside-click handler tested only its own subtree, so every
 * click *in* the card — the Next chevron above all — read as a click outside and closed the panel before the
 * click was handled. The chevron looked dead.
 *
 * Living here rather than beside the component for two reasons: the chip is deliberately eager and the card is
 * lazily imported, so importing a symbol from the card would pull the whole panel into the startup bundle; and a
 * component file that exports a helper trips `react(refresh)`, whose rule is that a module exports components
 * *or* other things, not both.
 *
 * A single module-level element, not React state: exactly one panel is ever open, and the value is only read from
 * an event handler.
 */
let panelRoot: HTMLElement | null = null;

/** Called by the card's ref callback. `null` on unmount, which is when the outside-click test stops mattering. */
export const markPanelRoot = (node: HTMLElement | null): void => {
  if (node) panelRoot = node;
  else if (panelRoot && !panelRoot.isConnected) panelRoot = null;
};

/** True for a click on the open card, wherever the card happens to sit in the document. */
export const isInsideWhatsNewPanel = (target: Node | null): boolean =>
  Boolean(panelRoot && target && panelRoot.contains(target));
