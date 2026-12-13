import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CaretsToAxisDashedHorizontal, CaretsToAxisDashedVertical, CloudDownload, HardDriveDownload } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { remoteClipartInsertOptions } from '../../utils/remoteAssetCache';
import { remotePackUrl, useRemoteClipartPack } from '../../hooks/useRemoteClipartPack';
import {
  SCHOOL_CLIPART,
  SCHOOL_CLIPART_GROUPS,
  schoolClipartInsertOptions,
  schoolClipartSrc,
  schoolClipartThumbSrc,
  type ClipartRef,
  type SchoolClipart,
  type SchoolClipartGroup,
} from '../../constants/schoolClipart';
import { schoolClipartCatalog } from '../../constants/schoolClipartCatalog';

/**
 * The School & Classroom Clipart Kit, in the sidebar.
 *
 * The kit is filtered by *what the piece does on the page* — a corner is not a "decoration" and a
 * divide is not a "shape" — because that is the question a teacher is actually asking when they
 * open this panel: "I need two corners and a rule under the name."
 *
 * Two habits are baked into the tiles. Ornaments arrive with `isSticker: false` and a `contain` fit,
 * so their clean alpha edge sits on tinted paper without a cut-out rim; the cartoon props arrive as
 * stickers with their die-cut already in the pixels. And every corner and side border is drawn for
 * one edge only — the hint under the header points at Flip H / Flip V, which is the whole reason
 * the art was authored top-left and centred.
 */
export const SchoolClipartPanel: React.FC<{ embedded?: boolean }> = () => {
  const { addImage } = usePublisher();
  const [group, setGroup] = useState<SchoolClipartGroup | 'all'>('all');
  const [query, setQuery] = useState('');
  // A piece whose source art is missing hides itself rather than drawing a broken tile. A failed
  // thumbnail first falls back to the original: a preview-rendition problem must not make an
  // otherwise complete catalogue look empty.
  const [missing, setMissing] = useState<string[]>([]);
  // An external pack is optional: without a URL this panel is exactly what it was before. With one,
  // the pieces arrive from IndexedDB (or the network, once) as same-origin object URLs, so they can
  // be placed and exported like any shipping clipart.
  const packUrl = useMemo(() => remotePackUrl(), []);
  const remote = useRemoteClipartPack(packUrl);
  /*
   * The kit's words — the tooltip and the search synonyms — are an asset, fetched here, because Home should not ship
   * 12 kB of gzip for a drawer nobody has opened. The panel is the drawer, so it is exactly the right place to ask: the
   * tiles paint from geometry on the first frame, and the tooltips and search fill in when the file lands.
   */
  const [catalog, setCatalog] = useState<SchoolClipart[] | null>(null);
  useEffect(() => {
    let live = true;
    void schoolClipartCatalog().then((kit) => {
      if (live) setCatalog(kit);
    });
    return () => {
      live = false;
    };
  }, []);

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    /* Before the words arrive the tiles are still drawn from geometry, so nothing is empty while the chunk loads. */
    const source: (SchoolClipart | ClipartRef)[] = catalog ?? SCHOOL_CLIPART;
    return source.filter((item: SchoolClipart | ClipartRef) => {
      if (missing.includes(item.id)) return false;
      if (group !== 'all' && item.group !== group) return false;
      if (!needle) return true;
      const words = item as Partial<SchoolClipart>;
      return `${item.name} ${item.hint ?? ''} ${item.group} ${(words.keywords ?? []).join(' ')}`
        .toLowerCase()
        .includes(needle);
    });
  }, [group, query, missing]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-[#eef1f5] px-3 pb-2 pt-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.09em] text-[#9aa4b0]">
            School &amp; Classroom
          </span>
          <span className="flex items-center gap-1 text-[9px] font-semibold text-[#8a94a0]">
            <CaretsToAxisDashedVertical size={10} /> flip in Format
          </span>
        </div>
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search classroom clipart…"
          className="mb-2 w-full rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] px-2.5 py-1 text-[11px] outline-none focus:border-[#b3a4f2] focus:bg-white"
        />
        <div className="flex flex-wrap items-center gap-1">
          {[{ id: 'all' as const, label: 'All' }, ...SCHOOL_CLIPART_GROUPS].map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setGroup(entry.id)}
              className={`cursor-pointer rounded-[6px] px-2 py-0.5 text-[10px] font-semibold transition ${
                group === entry.id
                  ? 'bg-[#efeafd] text-[#5c4bb8]'
                  : 'bg-[#f3f5f7] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
        <div className="grid grid-cols-3 gap-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.hint ?? item.name}
              onClick={() => addImage(schoolClipartSrc(item), schoolClipartInsertOptions(item))}
              className="cv-tile group/item flex cursor-pointer flex-col items-center gap-1 rounded-[8px] border border-[#e5e9ee] bg-white p-1.5 transition hover:border-[#6e56cf] hover:bg-[#f4f2ff]"
            >
              <span className="flex h-14 w-full items-center justify-center overflow-hidden">
                <img
                  src={schoolClipartThumbSrc(item)}
                  alt={item.name}
                  onError={(event) => {
                    const image = event.currentTarget;
                    if (image.dataset.originalFallback !== 'true') {
                      image.dataset.originalFallback = 'true';
                      image.src = schoolClipartSrc(item);
                      return;
                    }
                    setMissing((current) => (current.includes(item.id) ? current : [...current, item.id]));
                  }}
                  loading="lazy"
                  decoding="async"
                  className="max-h-14 max-w-full object-contain"
                />
              </span>
              <span className="w-full truncate text-center text-[9.5px] font-semibold text-[#161a22]">
                {item.name}
              </span>
            </button>
          ))}
        </div>
        {items.length === 0 && (
          <p className="pt-6 text-center text-[11px] text-[#8a94a0]">Nothing matches “{query}”.</p>
        )}

        {packUrl && (
          <section className="mt-3 rounded-[10px] border border-[#e5e9ee] bg-white p-2">
            <header className="mb-1.5 flex items-center justify-between gap-1">
              <span className="flex min-w-0 items-center gap-1 text-[9px] font-bold uppercase tracking-[0.09em] text-[#9aa4b0]">
                <CloudDownload size={10} />
                <span className="truncate">
                  {remote.pack?.manifest.name ?? 'External pack'}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[9px] font-semibold text-[#8a94a0]">
                {remote.status === 'loading' && (
                  <>
                    {remote.progress.total
                      ? `${remote.progress.done}/${remote.progress.total}`
                      : 'loading…'}
                  </>
                )}
                {remote.status === 'ready' && (
                  <>
                    <HardDriveDownload size={9} />
                    {remote.pack && remote.pack.items.every((i) => i.cached) ? 'offline' : 'cached'}
                  </>
                )}
                {remote.status === 'error' && <AlertTriangle size={9} className="text-[#c0392b]" />}
              </span>
            </header>

            {remote.status === 'error' && (
              <p className="text-[10px] leading-snug text-[#8a3b32]">{remote.error}</p>
            )}

            {remote.pack && remote.pack.items.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5">
                {remote.pack.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.hint ?? item.name}
                    onClick={() => addImage(item.url, remoteClipartInsertOptions(item))}
                    className="cv-tile group/remote flex cursor-pointer flex-col items-center gap-0.5 rounded-[6px] border border-[#eef1f5] bg-[#fbfcfd] p-1 transition hover:border-[#6e56cf] hover:bg-[#f4f2ff]"
                  >
                    <img
                      src={item.thumbUrl || item.url}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-9 w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}

            {remote.pack && remote.pack.failed.length > 0 && (
              <p className="mt-1 text-[9.5px] leading-snug text-[#8a6d3b]">
                {remote.pack.failed.length} file(s) could not be fetched — the rest of the pack is
                ready.
              </p>
            )}
          </section>
        )}

        <div className="mt-3 rounded-[10px] border border-[#e7e3f8] bg-[#faf8ff] p-2.5 text-[10px] leading-relaxed text-[#5c5470]">
          <span className="mb-1 flex items-center gap-1 font-bold text-[#5c4bb8]">
            <CaretsToAxisDashedHorizontal size={11} /> One corner, four corners
          </span>
          Every corner and side border is drawn for one edge. Select it, then use{' '}
          <span className="font-semibold">Format ▸ Flip H</span> /{' '}
          <span className="font-semibold">Flip V</span> to mirror it across the other three — the
          art is anchored so the ornament lands exactly on the opposite corner.
        </div>
      </div>
    </div>
  );
};
