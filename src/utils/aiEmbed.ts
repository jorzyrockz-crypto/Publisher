/**
 * Whether one of these assistants may be shown *inside* Publisher.
 *
 * The short answer is no, and not because of anything this app does. ChatGPT, Gemini, Bing Image Creator and
 * Ideogram all answer with `X-Frame-Options: SAMEORIGIN` or a CSP `frame-ancestors` directive that excludes every
 * origin but their own. That is a response header: the browser refuses to paint the frame and logs
 * "refused to connect". No amount of client code can override it, and Google additionally refuses to complete a
 * sign-in inside an embedded frame, so even a frame that painted would be unusable.
 *
 * So the panel does two things. It embeds when a provider actually permits it — a school's own deployment, a
 * tool built in-house — and it says so plainly, with a working button, when it does not. Showing an empty grey
 * rectangle and calling it a bug would be worse than saying why.
 *
 * `framing` records what each provider is known to send, so the decision is data that a check can hold rather
 * than a guess buried in JSX. A provider marked `blocked` is never embedded: attempting it costs the user a
 * confusing error they cannot act on.
 */

export type FramingPolicy =
  /** Sends `X-Frame-Options: SAMEORIGIN` / `frame-ancestors 'self'` — a frame cannot paint it. */
  | 'blocked'
  /** No framing restriction the app knows of; worth attempting an embed. */
  | 'likely-allowed';

export interface EmbedRule {
  /** Matches `CompanionProvider.id`; `custom` is whatever the teacher saved. */
  id: string;
  framing: FramingPolicy;
  /** What the panel says instead of a frame, naming the actual obstacle. */
  blockedReason?: string;
}

/**
 * What each provider is known to send.
 *
 * These are the four providers' documented/observed framing policies as of this writing. They are recorded here,
 * not inferred at runtime, because the browser does not expose "why" a frame failed — `onload` never fires for a
 * blocked frame, and a cross-origin `contentDocument` is unreadable. If a provider ever relaxes its policy, this
 * table is the one line that changes.
 */
export const EMBED_RULES: EmbedRule[] = [
  {
    id: 'gemini',
    framing: 'blocked',
    blockedReason:
      'Gemini refuses to be shown inside another site, and Google blocks sign-in within embedded frames.',
  },
  {
    id: 'chatgpt',
    framing: 'blocked',
    blockedReason: 'ChatGPT sends X-Frame-Options: SAMEORIGIN, so the browser will not paint it here.',
  },
  {
    id: 'bing',
    framing: 'blocked',
    blockedReason: 'Bing Image Creator sends X-Frame-Options, so the browser will not paint it here.',
  },
  {
    id: 'ideogram',
    framing: 'blocked',
    blockedReason: 'Ideogram refuses to be shown inside another site.',
  },
];

/**
 * Whether the panel should attempt a real embed for this provider.
 *
 * Custom URLs are the interesting case: a teacher's own deployment may well allow framing, and a `data:` or
 * `about:` address never would, so only a normal http(s) address is considered — `normaliseCompanionUrl` has
 * already rejected everything else by the time this is asked.
 */
export function canEmbed(providerId: string): boolean {
  if (providerId === 'custom') return true;
  return EMBED_RULES.find((rule) => rule.id === providerId)?.framing === 'likely-allowed';
}

/** The explanation to show in place of a frame, or `null` when an embed is worth attempting. */
export function embedBlockedReason(providerId: string): string | null {
  if (canEmbed(providerId)) return null;
  return (
    EMBED_RULES.find((rule) => rule.id === providerId)?.blockedReason ??
    'This site refuses to be shown inside another site.'
  );
}
