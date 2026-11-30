/**
 * Opening a teacher's own AI beside StudioPress.
 *
 * The whole point of the "Your Own AI" tab is that the app gets out of the way: the teacher copies a prompt, the
 * companion sits on the right edge of the screen, and the picture comes back through Ctrl+V. That only works if
 * the window is positioned predictably, which is why the geometry lives here rather than inline in a component —
 * it can be checked without a browser.
 *
 * Every value comes with a floor. A `window.open` call with a zero or negative dimension is either ignored or
 * produces an unusable sliver, and `screen.availLeft` is 0 on Windows (where the taskbar is not a side edge) but
 * non-zero on a multi-monitor Mac, so it is treated as optional rather than assumed.
 */

/** Reusing one name is what makes a second click focus the dock instead of stacking another popup. */
export const COMPANION_WINDOW_NAME = 'studiopress_ai_companion';

export interface CompanionProvider {
  id: string;
  label: string;
  /** Shown in the helper line, so "Paste it in Gemini" reads naturally. */
  shortName: string;
  url: string;
}

/**
 * The assistants a teacher is most likely to already have, plus the two image specialists.
 *
 * `custom` has no URL of its own — it is whatever the teacher saved — so it is added by the caller and never
 * carries a hard-coded address that could drift.
 */
export const COMPANION_PROVIDERS: CompanionProvider[] = [
  { id: 'gemini', label: 'Gemini', shortName: 'Gemini', url: 'https://gemini.google.com/app' },
  { id: 'chatgpt', label: 'ChatGPT', shortName: 'ChatGPT', url: 'https://chatgpt.com/' },
  {
    id: 'bing',
    label: 'Bing Create',
    shortName: 'Bing Image Creator',
    url: 'https://www.bing.com/images/create',
  },
  { id: 'ideogram', label: 'Ideogram', shortName: 'Ideogram', url: 'https://ideogram.ai/' },
];

/** Everything the tab's pills can offer, including the saved custom address. */
export function companionProviders(customUrl: string): CompanionProvider[] {
  return [...COMPANION_PROVIDERS, { id: 'custom', label: 'Custom', shortName: 'your AI', url: customUrl }];
}

/**
 * `Screen` with the two non-standard members the docking maths needs.
 *
 * `availLeft` / `availTop` are not in TypeScript's `Screen` and are not universal: Windows leaves them at 0
 * because its taskbar is not a side edge, multi-monitor macOS uses them to report which display's origin is
 * active. Optional here for exactly that reason — the caller falls back to 0.
 */
export type DockingScreen = Partial<Pick<Screen, 'availWidth' | 'availHeight'>> & {
  availLeft?: number;
  availTop?: number;
};

export interface CompanionRect {
  width: number;
  height: number;
  left: number;
  top: number;
}

/**
 * The right-docked rectangle for the companion.
 *
 * Wide enough for a chat composer (380 px is the narrowest that does not reflow a prompt box into a column),
 * never wider than 480 px so the document stays visible behind it, and never taller than the screen it is
 * standing on. `screenX`/`screenY` are the legacy aliases some browsers still only implement.
 */
export function companionRect(screen: DockingScreen | undefined): CompanionRect {
  const availWidth = Math.max(640, Math.round(screen?.availWidth || 1280));
  const availHeight = Math.max(600, Math.round(screen?.availHeight || 900));
  const width = Math.min(480, Math.max(380, Math.round(availWidth * 0.34)));
  const height = Math.max(600, availHeight - 60);
  const availLeft = Math.round(screen?.availLeft ?? 0);
  const availTop = Math.round(screen?.availTop ?? 0);
  return {
    width,
    height,
    left: Math.max(0, availLeft + availWidth - width),
    top: Math.max(0, availTop + 20),
  };
}

/**
 * Open (or focus) the docked companion window.
 *
 * Returns `null` when the browser blocked the popup — the caller shows a plain link instead of an error, because a
 * blocked popup is a browser setting, not a mistake the teacher made. No `noopener` here on purpose: the window
 * must be reachable by name so the next click reuses it.
 */
export function openCompanionWindow(
  url: string,
  screen: DockingScreen | undefined = window.screen
): Window | null {
  const { width, height, left, top } = companionRect(screen);
  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    'resizable=yes',
    'scrollbars=yes',
  ].join(',');
  try {
    return window.open(url, COMPANION_WINDOW_NAME, features);
  } catch {
    // A sandboxed iframe throws instead of returning null; both mean "no window".
    return null;
  }
}

/**
 * Copy text, falling back to a hidden textarea when the async clipboard is unavailable.
 *
 * `navigator.clipboard.writeText` rejects in a plain-http context, in an iframe without `clipboard-write`, and in
 * Safari without a trusted gesture. None of those are worth an error message in front of a teacher, so the legacy
 * `execCommand` path is tried and the boolean result tells the UI whether to say "Copied!".
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea path.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    // Off-screen but still focusable: `display:none` cannot be selected in several engines.
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.left = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, area.value.length);
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Whether a URL is safe to hand to `window.open`.
 *
 * Only http(s). A pasted `javascript:` URL would execute in the origin of whatever it opened, and `file:` would
 * read the teacher's disk, so anything else is rejected rather than sanitised — this is a text field, not a URL
 * bar.
 */
export function normaliseCompanionUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
