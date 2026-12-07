import React from 'react';
import type { WordArtOption } from '../../utils/wordArt';
import type { WordArtStyle } from '../../types/publisher';

/**
 * The preset grid, once.
 *
 * There were three of these — the rail panel, the Text drawer's inline copy, and the ideas modal — each with
 * its own tile chrome, its own sort, and (in the drawer's case) its own idea of what picking a style writes.
 * The data flow now lives here so a style looks and behaves the same wherever it is offered, and the only
 * thing a caller chooses is which list to show and what to do with the pick.
 *
 * Deliberately dumb: it does not read the document, does not write, and does not know about overrides. That
 * is `wordArtPresetPatch`'s job, and it is the same function for all three doors.
 */
export const WordArtPresetGrid: React.FC<{
  styles: WordArtOption[];
  activeId?: WordArtStyle;
  onPick: (id: WordArtStyle) => void;
  /** Tile size. `rail` is the drawer's 68 px card, `modal` the ideas dialog's 96 px one. */
  size?: 'rail' | 'modal';
  /** Optional grid class override — the modal scrolls its own list, the drawer scrolls the panel. */
  className?: string;
}> = ({ styles, activeId, onPick, size = 'rail', className = 'grid grid-cols-2 gap-2' }) => (
  <div className={className}>
    {styles.map((style) => {
      const active = style.id === activeId;
      const tile =
        size === 'modal'
          ? `p-3 rounded-2xl border cursor-pointer text-center flex flex-col items-center justify-center h-24 transition-all hover:scale-[1.02] ${
              style.dark ? 'bg-slate-900' : 'bg-slate-50/60'
            } ${active ? 'border-indigo-600 ring-2 ring-indigo-600 shadow-xs' : 'border-[#e5e9ee] hover:border-slate-300'}`
          : `h-[68px] px-1.5 rounded-[10px] border flex flex-col items-center justify-center transition cursor-pointer overflow-hidden ${
              active
                ? 'border-[#6e56cf] ring-1 ring-[#6e56cf] bg-[#f4f2ff]'
                : style.dark
                  ? 'border-[#e5e9ee] bg-[#111827] hover:bg-[#1e293b]'
                  : 'border-[#e5e9ee] bg-[#f8fafb] hover:bg-[#f4f2ff]'
            }`;

      return (
        <button
          key={style.id}
          type="button"
          onClick={() => onPick(style.id)}
          aria-pressed={active}
          title={style.label}
          className={tile}
        >
          <span
            className={`font-extrabold leading-tight overflow-visible ${style.className} ${
              size === 'modal' ? 'text-xl font-black max-w-full whitespace-nowrap' : 'text-base'
            }`}
            data-text="WordArt"
          >
            WordArt
          </span>
          <span
            className={`truncate max-w-full ${
              size === 'modal'
                ? `text-[10px] font-semibold mt-2 ${style.dark ? 'text-slate-300' : 'text-slate-500'}`
                : `text-[9px] mt-0.5 ${style.dark ? 'text-slate-300' : 'text-[#6a7682]'}`
            }`}
          >
            {style.label}
          </span>
        </button>
      );
    })}
  </div>
);
