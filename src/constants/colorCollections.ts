/**
 * Curated colours: six mood sets of eight, and sixteen gradients.
 *
 * Everything in the panel so far was *derived* — mined from the document, harmonised from its anchor, filtered for
 * contrast. That is the right answer to "what fits this document", and it is a poor answer to "I want the neon
 * look". A teacher who has decided on a mood does not want twenty swatches of their own blue; they want eight
 * greens that were chosen to be greens together.
 *
 * So this module is deliberately plain data: no React, no imports, nothing computed. Two lists:
 *
 *   · `COLOR_COLLECTIONS` — six sets of eight, each one a mood. They are **fixed**: a Pastel swatch is the hex it
 *     says it is, on any document, in any role. That is the whole point of a curated set, and it is why the panel
 *     does not re-derive or re-hue them.
 *   · `GRADIENT_PRESETS` — sixteen two-stop linear gradients, four moods, each with the angle it was drawn at.
 *
 * The one thing this file does *not* decide is contrast. A curated hex applied to text may be unreadable on the page
 * it lands on, and the panel nudges it there — see `utils/colorCollections.ts`, which owns that rule. This file has
 * no opinion because it has no document to have it about.
 */

/** One curated set of eight swatches. `id` is the stable key the panel persists. */
export interface ColorCollection {
  id: string;
  /** What the pill says. Short: five of these have to fit across a 250 px drawer. */
  label: string;
  /** The longer name, for a tooltip and a screen reader. */
  name: string;
  /** The mood in a sentence, so the pill strip explains itself. */
  hint: string;
  /** Exactly eight, in the order they are painted. */
  colors: readonly string[];
}

export const COLOR_COLLECTIONS: readonly ColorCollection[] = [
  {
    id: 'pastel',
    label: 'Pastel',
    name: 'Pastel',
    hint: 'Chalk-soft tints for worksheets, certificates and anything a child reads.',
    colors: ['#FFD6E0', '#FFE5B4', '#FFF3B0', '#D8F3DC', '#CDEAC0', '#BDE0FE', '#E2D1F9', '#F8EDEB'],
  },
  {
    id: 'neon',
    label: 'Neon',
    name: 'Neon',
    hint: 'Highlighter brights for posters and sports day — loud on purpose.',
    colors: ['#FF007F', '#FF3F00', '#FFE600', '#39FF14', '#00F5D4', '#00BBF9', '#9B5DE5', '#FF6EC7'],
  },
  {
    id: 'earth',
    label: 'Earth',
    name: 'Earth & Warm',
    hint: 'Clay, sand and olive — the palette of a kraft-paper bulletin board.',
    colors: ['#8C4A27', '#C1663E', '#D99B66', '#E6CCB2', '#6B705C', '#A5A58D', '#3D405B', '#5E3023'],
  },
  {
    id: 'jewel',
    label: 'Jewel',
    name: 'Jewel',
    hint: 'Deep, saturated stones — for awards, invitations and formal notices.',
    colors: ['#9B1D20', '#0F4C5C', '#1B4332', '#3C096C', '#7209B7', '#B5179E', '#C9A227', '#1D3557'],
  },
  {
    id: 'retro',
    label: 'Retro',
    name: 'Retro / Pop',
    hint: 'Seventies print: warm reds, mustard, a green that means business.',
    colors: ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93', '#FF924C', '#F4A261', '#264653'],
  },
  {
    id: 'minimal',
    label: 'Minimal',
    name: 'Minimal / Ink',
    hint: 'A black-to-white ladder with nothing in it but grey — the quiet option.',
    colors: ['#09090B', '#27272A', '#52525B', '#71717A', '#A1A1AA', '#D4D4D8', '#F4F4F5', '#FFFFFF'],
  },
] as const;

/** A curated two-stop gradient. `angle` is CSS degrees: 135 runs down-right, 180 runs top to bottom. */
export interface GradientPreset {
  id: string;
  name: string;
  category: string;
  from: string;
  to: string;
  angle: number;
}

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  // Vibrant / SaaS
  { id: 'aurora', name: 'Aurora', category: 'Vibrant', from: '#6366F1', to: '#EC4899', angle: 135 },
  { id: 'hyper', name: 'Hyper', category: 'Vibrant', from: '#EC4899', to: '#F59E0B', angle: 135 },
  { id: 'electric-violet', name: 'Electric Violet', category: 'Vibrant', from: '#4776E6', to: '#8E54E9', angle: 135 },
  { id: 'cyber-neon', name: 'Cyber Neon', category: 'Vibrant', from: '#F953C6', to: '#00F5D4', angle: 135 },
  // Warm & Sunset
  { id: 'sunset', name: 'Sunset', category: 'Warm', from: '#FF512F', to: '#F09819', angle: 135 },
  { id: 'coral-reef', name: 'Coral Reef', category: 'Warm', from: '#FF7E5F', to: '#FEB47B', angle: 135 },
  { id: 'gold-rush', name: 'Gold Rush', category: 'Warm', from: '#F7971E', to: '#FFD200', angle: 135 },
  { id: 'crimson-dusk', name: 'Crimson Dusk', category: 'Warm', from: '#93291E', to: '#ED213A', angle: 135 },
  // Cool & Nature
  { id: 'ocean', name: 'Ocean', category: 'Cool', from: '#2E3192', to: '#1BFFFF', angle: 135 },
  { id: 'skyline', name: 'Skyline', category: 'Cool', from: '#1488CC', to: '#2B32B2', angle: 135 },
  { id: 'mint-breeze', name: 'Mint Breeze', category: 'Cool', from: '#11998E', to: '#38EF7D', angle: 135 },
  { id: 'forest-dew', name: 'Forest Dew', category: 'Cool', from: '#134E5E', to: '#71B280', angle: 135 },
  // Soft Pastel & Dark
  { id: 'peach-glow', name: 'Peach Glow', category: 'Soft', from: '#FF9A9E', to: '#FAD0C4', angle: 135 },
  { id: 'cotton-candy', name: 'Cotton Candy', category: 'Soft', from: '#A18CD1', to: '#FBC2EB', angle: 135 },
  { id: 'midnight', name: 'Midnight', category: 'Dark', from: '#0F2027', to: '#2C5364', angle: 180 },
  { id: 'obsidian', name: 'Obsidian', category: 'Dark', from: '#18181B', to: '#3F3F46', angle: 180 },
] as const;

/** The CSS a gradient tile is painted with — one expression, so a tile and the paint can never disagree. */
export const gradientCss = (preset: Pick<GradientPreset, 'from' | 'to' | 'angle'>): string =>
  `linear-gradient(${preset.angle}deg, ${preset.from}, ${preset.to})`;

/** Every hex this module curates, for the gate that checks them. */
export const CURATED_HEXES: readonly string[] = [
  ...COLOR_COLLECTIONS.flatMap((collection) => collection.colors),
  ...GRADIENT_PRESETS.flatMap((preset) => [preset.from, preset.to]),
];
