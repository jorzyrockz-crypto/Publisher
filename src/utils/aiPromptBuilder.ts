/**
 * One place that turns the studio's controls into the prompt text actually sent to an AI.
 *
 * Both tabs need this. "Built-in AI" sends it to Puter or Gemini; "Your Own AI" copies it so a teacher can paste it
 * into their own assistant. If the two assembled it separately they would drift, and the copy-paste workflow would
 * quietly stop matching what the built-in generators produce — which is exactly the thing the tab promises: the
 * same prompt, made anywhere.
 */
import {
  AI_ART_STYLES,
  AI_CREATION_TYPES,
  AspectRatioSpec,
  AICreationType,
  AIArtStyle,
} from './aiImageGenerator';

export interface PromptCompositionInput {
  prompt: string;
  creationType: AICreationType;
  style: AIArtStyle;
  ratio: AspectRatioSpec;
  negativePrompt?: string;
}

export interface ComposedPrompt {
  /** The prompt as a generator would receive it, without the ratio clause. */
  text: string;
  /** The full string to copy: `text`, then the aspect-ratio hint. */
  full: string;
  /** Per-clause breakdown, so the preview can show what was added and why. */
  parts: { label: string; value: string }[];
}

/**
 * Compose the prompt.
 *
 * Order matters and is the same order the generators use: what the teacher typed first (it is the subject), then
 * what the creation type implies, then the style, then what to avoid. Only non-empty clauses survive, so a blank
 * negative prompt never leaves a dangling "avoid:" in the text.
 */
export function composePrompt(input: PromptCompositionInput): ComposedPrompt {
  const typed = input.prompt.trim();
  const typeEntry = AI_CREATION_TYPES.find((t) => t.id === input.creationType);
  const styleEntry = AI_ART_STYLES.find((s) => s.id === input.style);
  const avoid = input.negativePrompt?.trim() || '';

  const parts: { label: string; value: string }[] = [];
  if (typed) parts.push({ label: 'Your idea', value: typed });
  if (typeEntry?.suffix) parts.push({ label: typeEntry.label, value: typeEntry.suffix });
  if (styleEntry?.promptSuffix) parts.push({ label: styleEntry.label, value: styleEntry.promptSuffix });
  if (avoid) parts.push({ label: 'Avoid', value: avoid });

  // The ratio is spelled out in words as well as as a ratio: a model reading "16:9" often ignores it, but
  // "widescreen 16:9 aspect ratio" is the phrasing these assistants act on.
  const ratioHint = `${input.ratio.label} aspect ratio`;

  const text = parts.map((p) => (p.label === 'Avoid' ? `avoid: ${p.value}` : p.value)).join(', ');
  return {
    text,
    full: text ? `${text}, ${ratioHint}` : ratioHint,
    parts: [...parts, { label: 'Aspect ratio', value: ratioHint }],
  };
}
