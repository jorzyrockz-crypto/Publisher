/**
 * The three things the Create bar must offer before a teacher presses Create, written once so both the bar and the
 * gate read the same table.
 *
 * Nothing here is UI. These are the values, their labels, and the rules that keep two of them from contradicting
 * each other — a Look that implies a sticker should not leave Kind on Photo, and a Variation of five should not
 * survive a switch to a cloud engine that can only do three at a time.
 */
import type { AICloudModel, AICreationType, AIArtStyle, AIEngineMode } from '../utils/aiImageGenerator';

/* ── Kind ──────────────────────────────────────────────────────────────────────────────── */

/** How Kind reads in the bar. The generation labels stay in `AI_CREATION_TYPES`; these are shorter. */
export const KIND_LABELS: Record<AICreationType, string> = {
  photo: 'Photo',
  clipart: 'Sticker',
  logo: 'Logo',
  backdrop: 'Backdrop',
};

/* ── Engine ────────────────────────────────────────────────────────────────────────────── */

/**
 * Engine, as the teacher chooses it.
 *
 * `procedural` is the only one that draws everything locally, which is why it is the only one that may offer five
 * variations and the only one that owns the palette. The other two are round trips through somebody else's queue.
 */
export const ENGINE_LABELS: Record<AIEngineMode, string> = {
  hybrid: 'Auto',
  cloud: 'Cloud AI',
  procedural: 'Offline Art',
};

export const ENGINE_DESCRIPTIONS: Record<AIEngineMode, string> = {
  hybrid: 'Tries Cloud AI first, falls back to Offline Art. Best default.',
  cloud: 'Cloud AI only. Fails rather than falling back.',
  procedural: 'Drawn in this browser. Instant, offline, no sign-in.',
};

export const CLOUD_MODEL_LABELS: Record<AICloudModel, string> = {
  puter: 'Puter Free AI',
  aihorde: 'AI Horde (Free)',
  gemini: 'Gemini (key)',
};

/* ── Variation ─────────────────────────────────────────────────────────────────────────── */

/**
 * How many pictures one Create produces.
 *
 * The seed fan-out is `base + 137·i`, which is the step the two-image batch has always used; three and five are the
 * same arithmetic continued, so a third image is a sibling of the first two rather than a differently-generated
 * stranger.
 */
export const VARIATION_STEPS = [0, 137, 274, 411, 548] as const;

export interface VariationOption {
  count: 1 | 3 | 5;
  label: string;
  /** The line under the tile in the picker. */
  note: string;
  /** Which engines may offer it. Offline draws locally, so it can afford five. */
  engines: AIEngineMode[];
}

export const VARIATION_OPTIONS: VariationOption[] = [
  { count: 1, label: 'One', note: 'A single picture', engines: ['hybrid', 'cloud', 'procedural'] },
  {
    count: 3,
    label: 'Three',
    note: 'Three takes on the same idea',
    engines: ['hybrid', 'cloud', 'procedural'],
  },
  {
    count: 5,
    label: 'Five',
    note: 'Cloud AI — up to three at a time',
    engines: ['procedural'],
  },
];

/** The largest variation an engine may actually run. */
export const maxVariationFor = (mode: AIEngineMode): 1 | 3 | 5 =>
  mode === 'procedural' ? 5 : 3;

/**
 * Keep a variation legal for an engine.
 *
 * The clamp is a function, not an effect: an effect that watched `engineMode` would leave one rendered frame with
 * five selected under a cloud engine, and a Create pressed inside that frame would fan out five requests. Both
 * values change in the same handler instead, so there is no frame to press.
 *
 * It only ever clamps down. Switching back to Offline Art does not restore five, because "the teacher wanted five"
 * is not something this app knows — they asked for it once, then switched engines.
 */
export const clampVariation = (variation: number, mode: AIEngineMode): 1 | 3 | 5 => {
  const cap = maxVariationFor(mode);
  if (variation >= 5) return cap;
  if (variation >= 3) return cap >= 3 ? 3 : 1;
  return 1;
};

/* ── Look implies Kind ─────────────────────────────────────────────────────────────────── */

/**
 * A Look that only makes sense as one kind of picture.
 *
 * Picking "Classic Crest" and then generating a photograph is a mismatch the teacher should not have to notice, so
 * the Look sets Kind where the pairing is unambiguous — exactly the rule the prompt library already follows when a
 * card carries a `creationType`. A Look with no opinion leaves Kind alone.
 *
 * That last clause is why the classroom set is mostly absent from this table. A worksheet, a textbook diagram, a
 * crayon drawing and a chalkboard are all *sheets*: they belong on a handout whichever of Photo/Sticker/Logo/Backdrop
 * the four kinds a teacher is choosing between. Mapping them would move a control the teacher had already set, for no
 * gain. The three that do map are the ones that are unambiguously one kind of object — a clay figure and a felt
 * cut-out are stickers, a diorama is a scene.
 */
export const LOOK_IMPLIES_KIND: Partial<Record<AIArtStyle, AICreationType>> = {
  'cartoon-cute': 'clipart',
  'classic-crest': 'logo',
  'photo-real': 'photo',
  'painted-poster': 'backdrop',
  '3d-clay': 'clipart',
  'felt-craft': 'clipart',
  'isometric-scene': 'backdrop',
};

/**
 * The seed offset applied at `VARIATION_STEPS[0]`, which is zero, and which is what the caller multiplies.
 * Exported as a helper so the gate can assert it against `VARIATION_STEPS` rather than re-deriving it.
 */
export const variationSeedOffsets = (count: number): number[] =>
  VARIATION_STEPS.slice(0, Math.min(count, VARIATION_STEPS.length)) as unknown as number[];
