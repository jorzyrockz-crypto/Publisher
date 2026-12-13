import React, { useEffect, useMemo, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { STICKER_CATALOG, type StickerCategory, type StickerDef } from '../../constants/stickerLibrary';
import { schoolClipartCatalog, stickerEntryFor } from '../../constants/schoolClipartCatalog';
import { thumbSrc } from '../../utils/assetThumb';
import {
  SCHOOL_CLIPART,
  SCHOOL_CLIPART_GROUPS,
  schoolClipartInsertOptions,
  schoolClipartSrc,
  type SchoolClipartGroup,
} from '../../constants/schoolClipart';

/**
 * The sticker catalogue, as a library rather than a menu.
 *
 * Every sticker in the app — the vector catalogue, the vibe packs, the certificate seals and the
 * 36-piece School & Classroom Kit with its six sub-filters — inserted from one component. It exists
 * because the same library has to be reachable from three places: the Publisher ribbon's dropdown,
 * the Designer's Visuals drawer, and (later) wherever a sheet picker needs it. Two copies of this
 * grid would drift the first time a category was added.
 *
 * The rules it carries:
 *
 *   · **Kit pieces insert flat.** Corners, borders, ribbons, dividers, seals and the die-cut props
 *     are all pre-cut, so `isSticker: false` — sticker mode would build a contour stack over art
 *     that already has its rim in the pixels (`schoolClipartInsertOptions` owns that contract).
 *   · **Vector stickers insert as stickers.** They are SVG with no baked rim, so the renderer draws
 *     the white contour and the matte finish for them.
 *   · **A piece whose art is missing hides itself** instead of drawing a broken tile, so the
 *     catalogue can be written ahead of the files.
 *   · **Tiles are lazy.** `content-visibility` on the tile and `loading="lazy"` on the image: this
 *     list is the one surface that scales to hundreds of items.
 */

const CATEGORIES: { id: 'all' | 'vibe' | StickerCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'vibe', label: 'Vibe Packs' },
  { id: 'school-kit', label: 'School Kit' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'people', label: 'People' },
  { id: 'animals', label: 'Animals' },
  { id: 'plants', label: 'Plants' },
  { id: 'objects', label: 'Objects' },
  { id: 'school-office', label: 'School/Office' },
  { id: 'celebration', label: 'Celebration' },
  { id: 'love', label: 'Love' },
  { id: 'holiday', label: 'Holiday' },
  { id: 'travel', label: 'Travel' },
  { id: 'kawaii', label: 'Kawaii' },
  { id: 'doodles', label: 'Doodles' },
  { id: 'nature', label: 'Nature' },
];

type CategoryId = (typeof CATEGORIES)[number]['id'];

export interface StickerLibraryProps {
  /**
   * `dropdown` is the floating menu: compact, four columns, its own scroll box.
   * `pane` is a drawer: three columns, fills the height it is given.
   */
  variant?: 'dropdown' | 'pane';
  /** Called after a sticker has been placed — the dropdown closes itself with this. */
  onInserted?: () => void;
  initialCategory?: CategoryId;
}

/**
 * What a search term is allowed to match.
 *
 * A name, first — typing "owl" should find the owl. But the kit's tiles also carry the words a teacher would actually
 * use: the hint describes the piece ("Ceremonial gold torch with flame and laurel sprigs") and the keywords carry the
 * synonyms ("torch", "achievement"). Searching only the name meant a piece whose file says `sc-academic-apple-v1` could
 * not be found by "fruit" even though it lists fruit as a synonym, which is the whole reason the keywords exist.
 */
function stickerMatches(stk: StickerDef, needle: string): boolean {
  if (stk.name.toLowerCase().includes(needle)) return true;
  if (stk.hint?.toLowerCase().includes(needle)) return true;
  return (stk.keywords ?? []).some((word) => word.toLowerCase().includes(needle));
}

/** The insertion contract, in one place so both shells behave identically. */
function useStickerInsertion(onInserted?: () => void) {
  const { addImage } = usePublisher();
  return (stk: StickerDef) => {
    const piece = stk.category === 'school-kit' ? SCHOOL_CLIPART.find((item) => item.id === stk.id) : undefined;
    if (piece) {
      addImage(schoolClipartSrc(piece), schoolClipartInsertOptions(piece));
    } else {
      addImage(stk.dataUri, {
        name: stk.name,
        width: 140,
        height: 140,
        objectFit: 'contain',
        effectPreset: 'sticker',
        isSticker: true,
        stickerOutlineColor: '#ffffff',
        stickerOutlineWidth: 5,
        stickerFinish: 'matte',
        borderWidth: 0,
      });
    }
    onInserted?.();
  };
}

export const StickerLibrary: React.FC<StickerLibraryProps> = ({
  variant = 'dropdown',
  onInserted,
  initialCategory = 'all',
}) => {
  const insert = useStickerInsertion(onInserted);
  const [category, setCategory] = useState<CategoryId>(initialCategory);
  // The kit's six sub-filters only exist while the School Kit pill is the active one.
  const [clipartGroup, setClipartGroup] = useState<SchoolClipartGroup | 'all'>('all');
  const [search, setSearch] = useState('');
  // Pieces whose art has not been cut yet bow out instead of drawing a broken tile.
  const [missing, setMissing] = useState<string[]>([]);
  /*
   * The School & Classroom Kit joins the catalogue when its words arrive, not before.
   *
   * Its 218 pieces carry hints, keywords and paths — 12 kB of gzip fetched from `catalog.json` — and every one of them
   * is only reachable from this grid. Loading them into `stickerLibrary.ts` meant the template catalogue paid for a
   * drawer it never opens, so the kit registers itself here, on the one screen that browses it. A template resolving a
   * kit piece by id would find nothing until this drawer opened; none does, because a template has no reason to — the
   * pieces are searched for.
   */
  const [kit, setKit] = useState<StickerDef[]>([]);
  useEffect(() => {
    let live = true;
    void schoolClipartCatalog().then((pieces) => {
      if (live) setKit(pieces.map(stickerEntryFor));
    });
    return () => {
      live = false;
    };
  }, []);
  const catalog = useMemo(() => (kit.length ? [...STICKER_CATALOG, ...kit] : STICKER_CATALOG), [kit]);

  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return catalog.filter((stk) => {
      if (missing.includes(stk.id)) return false;
      if (needle && !stickerMatches(stk, needle)) return false;
      if (category === 'all') return true;
      if (category === 'vibe') return Boolean(stk.vibePackIds?.length);
      if (category === 'school-kit') {
        return stk.category === 'school-kit' && (clipartGroup === 'all' || stk.subcategory === clipartGroup);
      }
      return stk.category === category;
    });
  }, [catalog, category, clipartGroup, search, missing]);

  const isPane = variant === 'pane';

  return (
    <div className={isPane ? 'flex min-h-0 flex-1 flex-col' : ''}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold text-[#161a22]">Stickers ({catalog.length})</span>
        <span className="text-[9.5px] text-[#6a7682] font-semibold">Includes Vibe Pack Stickers</span>
      </div>

      <input
        type="text"
        placeholder="Search stickers (e.g. owl, leaf, grad, cat)..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full mb-2 px-2.5 py-1 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] focus:bg-white text-[11px] outline-none focus:border-[#b3a4f2]"
      />

      <div className="flex items-center gap-1 mb-2.5 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold transition cursor-pointer ${
              category === cat.id
                ? 'bg-[#efeafd] text-[#5c4bb8]'
                : 'bg-[#f3f5f7] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {category === 'school-kit' && (
        <div className="mb-2 flex flex-wrap items-center gap-1 rounded-[8px] border border-[#e7e3f8] bg-[#faf8ff] p-1.5">
          {[{ id: 'all' as const, label: 'Everything' }, ...SCHOOL_CLIPART_GROUPS].map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setClipartGroup(sub.id)}
              className={`px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-semibold transition cursor-pointer ${
                clipartGroup === sub.id
                  ? 'bg-white text-[#5c4bb8] shadow-[0_1px_2px_rgba(92,75,184,0.18)]'
                  : 'text-[#6b6480] hover:bg-white/70 hover:text-[#5c4bb8]'
              }`}
            >
              {sub.label}
            </button>
          ))}
        </div>
      )}

      <div
        className={`grid gap-2 ${
          isPane ? 'grid-cols-3 overflow-y-auto pb-2' : 'grid-cols-4 max-h-72 overflow-y-auto pr-1'
        }`}
      >
        {items.map((stk) => (
          <button
            key={stk.id}
            type="button"
            onClick={() => insert(stk)}
            className="cv-tile group/item flex flex-col items-center p-1.5 rounded-[8px] border border-[#e5e9ee] hover:border-[#6e56cf] hover:bg-[#f4f2ff] transition cursor-pointer"
            title={stk.name}
          >
            <img
              // Raster stickers carry a ≤400 px `thumbSrc`; vector ones have no smaller copy.
              src={stk.thumbSrc ?? thumbSrc(stk.dataUri)}
              alt={stk.name}
              onError={
                stk.category === 'school-kit'
                  ? (event) => {
                      const image = event.currentTarget;
                      // A missing preview file is not missing art. Try the original once; only a
                      // failure of that original should remove the School Kit tile.
                      if (image.dataset.originalFallback !== 'true') {
                        image.dataset.originalFallback = 'true';
                        image.src = stk.dataUri;
                        return;
                      }
                      setMissing((current) => (current.includes(stk.id) ? current : [...current, stk.id]));
                    }
                  : undefined
              }
              loading="lazy"
              decoding="async"
              className="w-12 h-12 object-contain mb-1"
            />
            <span className="text-[9.5px] font-semibold text-[#161a22] truncate w-full text-center">
              {stk.name}
            </span>
          </button>
        ))}

        {items.length === 0 && (
          <p className="col-span-full py-6 text-center text-[11px] text-[#8a94a0]">
            Nothing matches “{search}”.
          </p>
        )}
      </div>
    </div>
  );
};
