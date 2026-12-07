import type { TextElement, WordArtCustomConfig } from '../types/publisher';
import { fitTextBoxToEffects } from './textEffectsFit';
import { wordArtFacePatch } from '../constants/wordArtFonts';

/**
 * One write for a WordArt setting: fold the patch into the box's overrides, then refit the box so the
 * new rim or shadow is not clipped by the frame that was sized for the old one.
 *
 * Shared by the WordArt panel and the Smart Colour panel, because a colour picked in the drawer and a
 * colour picked from the panel's own row must produce the same document — same merge, same refit, same
 * one history step. Two copies of this arithmetic would eventually disagree about the fit.
 */
export function wordArtConfigPatch(
  element: TextElement,
  patch: WordArtCustomConfig
): Partial<TextElement> {
  const nextConfig: WordArtCustomConfig = { ...(element.wordArtConfig ?? {}), ...patch };
  const fit = fitTextBoxToEffects({ ...element, wordArtConfig: nextConfig });
  return { wordArtConfig: nextConfig, ...(fit ?? {}) };
}

/**
 * What picking a preset writes to an element.
 *
 * There were three answers to this in three places, and one of them was wrong. Picking a preset is picking
 * its **paint**, so the overrides the user made against the *old* preset have to go with it — otherwise a
 * `Depth 12` set on Gold 3D follows them to Neon Glow and the neon sign arrives with a 3D block the style
 * never authored. Only the rail panel cleared them; the Text drawer did not, so the same style chosen from
 * two doors produced two different documents.
 *
 * One function, because "the same preset" has to mean "the same document" wherever it was chosen.
 */
export function wordArtPresetPatch(
  styleId: NonNullable<TextElement['wordArtStyle']>
): Partial<TextElement> {
  return {
    isWordArt: true,
    wordArtStyle: styleId,
    // The old overrides belonged to the old style.
    wordArtConfig: undefined,
    ...wordArtFacePatch(styleId),
  };
}
