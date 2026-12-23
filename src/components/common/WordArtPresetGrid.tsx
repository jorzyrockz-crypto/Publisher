import React, { useState } from 'react';
import {
  WORDART_REFERENCE_SIZE,
  WORDART_TILE_GLYPH_BOX,
  wordArtBackdropLayers,
  wordArtPaint,
  wordArtPlatePlacement,
  type WordArtCategory,
  type WordArtOption,
} from '../../utils/wordArt';
import type { WordArtStyle } from '../../types/publisher';
import { WordArtPlate } from './WordArtPlate';

type FilterTab = 'all' | WordArtCategory;

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'bold', label: 'Bold' },
  { id: 'playful', label: 'Playful' },
  { id: 'painted', label: 'Painted' },
  // Buwan ng Wika's six heritage styles get a chip rather than a place at the end of `More`: in
  // August a teacher is looking *for* them, and a chip is the difference between finding a style and
  // scrolling past it.
  { id: 'heritage', label: 'Heritage' },
  { id: 'school', label: 'More' },
];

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
  /** Tile size. `rail` is the drawer's compact card, `modal` the ideas dialog's larger card. */
  size?: 'rail' | 'modal';
  /** Optional grid class override — the modal scrolls its own list, the drawer scrolls the panel. */
  className?: string;
}> = ({ styles, activeId, onPick, size = 'rail', className = 'grid grid-cols-2 gap-1.5' }) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const showFilters = styles.some((s) => Boolean(s.category));
  const visible =
    filter === 'all' ? styles : styles.filter((style) => style.category === filter);
  const curated = visible.filter((style) => style.category !== 'school');
  const school = visible.filter((style) => style.category === 'school');

  const renderTiles = (list: WordArtOption[]) => (
    <div className={className}>
      {list.map((style) => {
        const active = style.id === activeId;
        const paint = wordArtPaint(style.id);
        // The plate is part of what a style *is*: a brush swipe sold as "Sunshine Brush Swipe" that
        // previews as plain blue script is a broken promise. Same geometry as the editor and the
        // exporter — only the glyph box differs, so the plate is stretched to the preview word.
        const plate = paint?.backdrop
          ? wordArtBackdropLayers(paint.backdrop, WORDART_TILE_GLYPH_BOX, WORDART_REFERENCE_SIZE)
          : undefined;
        const lockup = size === 'modal' ? paint?.lockup : undefined;
        const tile =
          size === 'modal'
            ? `p-2.5 rounded-xl cursor-pointer text-center flex flex-col items-center justify-center min-h-24 transition-all hover:scale-[1.02] ${
                style.dark ? 'bg-slate-900' : 'bg-slate-50/80 hover:bg-slate-100/80'
              } ${
                active
                  ? style.dark
                    ? 'ring-2 ring-[#8a6ff0]'
                    : 'ring-2 ring-indigo-600'
                  : ''
              }`
            : `h-[64px] px-1.5 rounded-lg flex flex-col items-center justify-center transition cursor-pointer overflow-hidden ${
                active
                  ? style.dark
                    ? 'ring-2 ring-[#8a6ff0] bg-slate-900'
                    : 'ring-2 ring-[#6e56cf] bg-[#f4f2ff]'
                  : style.dark
                    ? 'bg-[#111827] hover:bg-[#1e293b]'
                    : 'bg-slate-50/90 hover:bg-[#f4f2ff]'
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
            <span className="relative inline-flex items-center justify-center max-w-full">
              {plate && (
                <WordArtPlate
                  plate={plate}
                  uid={`tile-${style.id}`}
                  marker={`tile-${style.id}`}
                  style={wordArtPlatePlacement(plate.box, WORDART_TILE_GLYPH_BOX)}
                />
              )}
              <span
                className={`relative font-extrabold leading-tight overflow-visible ${style.className} ${
                  size === 'modal'
                    ? 'text-xl font-black max-w-full whitespace-nowrap'
                    : 'text-[15px]'
                }`}
                data-text="WordArt"
              >
                WordArt
              </span>
            </span>
            {lockup && (
              <span
                className="mt-1 text-[7.5px] leading-none truncate max-w-full px-1.5 py-0.5 rounded-full"
                style={{
                  fontFamily: `'${lockup.kickerFamily}', sans-serif`,
                  fontWeight: lockup.kickerWeight,
                  letterSpacing: `${lockup.kickerTrackingEm}em`,
                  textTransform: lockup.kickerUppercase ? 'uppercase' : undefined,
                  backgroundColor: lockup.kickerPillColor,
                  color: lockup.kickerPillTextColor ?? (style.dark ? '#cbd5e1' : '#64748b'),
                }}
              >
                {lockup.sampleKicker}
              </span>
            )}
            <span
              className={`truncate max-w-full ${
                size === 'modal'
                  ? `text-[10px] font-semibold mt-1.5 ${style.dark ? 'text-slate-300' : 'text-slate-500'}`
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

  return (
    <div className="space-y-2">
      {showFilters && (
        <div
          role="tablist"
          aria-label="Filter WordArt styles"
          className="flex flex-wrap items-center gap-1"
        >
          {FILTER_TABS.map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#6e56cf] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}
      {filter === 'all' ? (
        <>
          {curated.length > 0 && renderTiles(curated)}
          {school.length > 0 && (
            <div className="pt-1">
              <div className="mb-1 flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                  More WordArt styles
                </span>
                <span className="text-[9px] tabular-nums text-slate-400">{school.length}</span>
              </div>
              {renderTiles(school)}
            </div>
          )}
        </>
      ) : (
        renderTiles(visible)
      )}
      {visible.length === 0 && (
        <p className="py-3 text-center text-[11px] text-slate-400">No styles in this category.</p>
      )}
    </div>
  );
};
