/**
 * The PWA install offer, lifted out of the top bar.
 *
 * `beforeinstallprompt` fires once, early, and the event is the *only* way to show the browser's
 * install dialog later — it cannot be re-read or re-created. Holding it in a component's state meant
 * the offer was lost if that component mounted after the event, and it kept a one-time prompt in the
 * permanent chrome of the top bar.
 *
 * So it is captured at module scope (imported for its side effect from `main.tsx`, before React
 * mounts) and read through an external store, which lets the status bar — a surface that is supposed
 * to carry transient state — offer it and let it go. Dismissal is remembered: an offer that comes
 * back on every visit is a nag.
 */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const DISMISS_KEY = 'studiopress_install_dismissed';

export interface InstallOffer {
  /** Present only while Chromium is willing to show its install dialog. */
  event: InstallPromptEvent | null;
  /** True once the user has said no; the offer does not come back. */
  dismissed: boolean;
}

let snapshot: InstallOffer = { event: null, dismissed: false };
const listeners = new Set<() => void>();

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function publish(next: Partial<InstallOffer>) {
  snapshot = { ...snapshot, ...next };
  for (const listener of listeners) listener();
}

if (typeof window !== 'undefined') {
  snapshot = { event: null, dismissed: readDismissed() };

  window.addEventListener('beforeinstallprompt', (event) => {
    // Without preventDefault the browser shows its own mini-infobar and the event is spent.
    event.preventDefault();
    publish({ event: event as InstallPromptEvent });
  });

  window.addEventListener('appinstalled', () => {
    publish({ event: null });
  });
}

export function subscribeInstallOffer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getInstallOffer(): InstallOffer {
  return snapshot;
}

/** Server snapshot — this app is client-only, but the store shape needs one. */
export function getInstallOfferServer(): InstallOffer {
  return { event: null, dismissed: true };
}

/** Shows the browser's install dialog. Safe to call twice: the event is cleared either way. */
export async function promptInstall(): Promise<void> {
  const { event } = snapshot;
  if (!event) return;
  publish({ event: null });
  try {
    await event.prompt();
    await event.userChoice;
  } catch {
    // The prompt can reject if it was already used or the browser changed its mind.
  }
}

/** "Not now" — remembered, so the chip does not reappear on the next visit. */
export function dismissInstallOffer(): void {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Storage unavailable: dismissing still hides it for this session.
  }
  publish({ event: null, dismissed: true });
}
