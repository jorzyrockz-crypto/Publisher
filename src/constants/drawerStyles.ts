import type { CSSProperties } from 'react';

/**
 * The drawer's shared shapes: a labelled card, a toggleable chip, and the swatch a colour button wears.
 *
 * They lived inside `PicturePanel` until a second kind-specific panel needed them; a copy per panel would be
 * three places to change a border radius, and the drawer is meant to read as one surface. Strings, not
 * components — that keeps this module free of JSX so the component that renders them can still hot-reload.
 */
export const DRAWER_LABEL = 'block text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#6a7682] mb-1';
export const DRAWER_CARD = 'space-y-2 p-2.5 rounded-[10px] border border-[#e5e9ee] bg-[#f8fafb]';

export const drawerChip = (active = false) =>
  `h-7 rounded-[7px] border text-[10.5px] font-semibold transition cursor-pointer px-1.5 ${
    active
      ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
      : 'bg-white border-[#e5e9ee] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
  }`;

/**
 * What a colour button's dot is painted with. `transparent` is a real colour — no fill, no highlight — so its
 * dot is a checkerboard, the same one the Smart Colour panel draws; a plain `background-color: transparent`
 * would be an empty ring that reads as "no swatch" rather than "no colour".
 */
const CHECKER = 'repeating-conic-gradient(#e5e9ee 0% 25%, #ffffff 0% 50%) 50% / 6px 6px';
export const drawerSwatch = (colour: string): CSSProperties =>
  colour === 'transparent' ? { background: CHECKER } : { backgroundColor: colour };
