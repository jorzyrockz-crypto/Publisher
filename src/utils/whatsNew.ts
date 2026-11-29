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
