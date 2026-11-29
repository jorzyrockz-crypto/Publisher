import type { TextElement, WordArtCustomConfig } from '../types/publisher';
import { fitTextBoxToEffects } from './textEffectsFit';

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
