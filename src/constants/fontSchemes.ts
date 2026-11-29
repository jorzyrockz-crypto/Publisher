import type { FontScheme } from '../types/publisher';

/**
 * Eight typographic voices, in the same shape as `COLOR_SCHEMES`.
 *
 * A scheme is four families, not one: a document needs a display face for titles, a script for names and
 * headlines, a body for prose and a meta for captions and small print. Asking a person to pick four is
 * asking them to do typography; offering eight voices is asking them to have taste, which is easier.
 *
 * Every family here is in `GOOGLE_FONTS_CATALOG`, so nothing arrives from nowhere and the check can hold
 * that promise. Faces not already in `index.html` are fetched by `loadGoogleFontStylesheet` the moment a
 * scheme is applied — the first page after the click is never measured in a fallback face.
 *
 * `docs/font-schemes-plan.md`.
 */
export const FONT_SCHEMES: FontScheme[] = [
  {
    id: 'deped-prestige',
    name: 'DepEd Prestige',
    display: 'Playfair Display',
    script: 'Kaushan Script',
    body: 'Plus Jakarta Sans',
    meta: 'Plus Jakarta Sans',
  },
  {
    id: 'k3-classroom',
    name: 'K–3 Classroom',
    display: 'Fredoka',
    script: 'Baloo 2',
    body: 'Nunito',
    meta: 'Nunito',
  },
  {
    id: 'modern-studio',
    name: 'Modern Studio',
    display: 'Montserrat',
    script: 'Pacifico',
    body: 'Plus Jakarta Sans',
    meta: 'Inter',
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    display: 'Cormorant Garamond',
    script: 'Dancing Script',
    body: 'Lora',
    meta: 'Montserrat',
  },
  {
    id: 'bold-impact',
    name: 'Bold Poster',
    display: 'Oswald',
    script: 'Permanent Marker',
    body: 'Inter',
    meta: 'Montserrat',
  },
  {
    id: 'classic-academic',
    name: 'Classic Academic',
    display: 'Merriweather',
    script: 'Kaushan Script',
    body: 'Open Sans',
    meta: 'Open Sans',
  },
  {
    id: 'playful-comic',
    name: 'Playful Pop',
    display: 'Lilita One',
    script: 'Chewy',
    body: 'Quicksand',
    meta: 'Nunito',
  },
  {
    id: 'swiss-minimal',
    name: 'Swiss Minimal',
    display: 'Space Grotesk',
    script: 'Space Grotesk',
    body: 'Inter',
    meta: 'Inter',
  },
];

/** The custom scheme id — one scheme the document carries itself rather than pointing at this list. */
export const CUSTOM_FONT_SCHEME_ID = 'custom';
