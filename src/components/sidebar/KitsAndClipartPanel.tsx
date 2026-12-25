import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CaretsToAxisDashedHorizontal,
  CloudDownload,
  Download,
  HardDriveDownload,
  Layers,
  Loader2,
  Package,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ModernSelect, type SelectOption } from '../common/ModernSelect';
import { ART_SOURCES } from '../../constants/artSources';
import { piecePlacement } from '../../utils/kitPlacement';
import { remoteClipartInsertOptions } from '../../utils/remoteAssetCache';
import { remotePackUrl, useRemoteClipartPack } from '../../hooks/useRemoteClipartPack';
import {
  AssetPackError,
  FEATURED_PACK_ZIP,
  getAssetDataUrl,
  getAssetUrl,
  importAssetPackZip,
  listAssetPacks,
  matchesPieceQuery,
  uninstallAssetPack,
  type AssetEntry,
  type AssetLayer,
  type PackSummary,
} from '../../utils/assetStore';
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

const LAYER_ORDER: AssetLayer[] = ['backdrop', 'frame', 'sticker', 'badge'];

const LAYER_LABELS: Record<AssetLayer | 'all' | 'clipart', string> = {
  all: 'All',
  backdrop: 'Backdrops',
  frame: 'Frames',
  sticker: 'Stickers',
  badge: 'Badges',
  clipart: 'Clipart',
};

type PackFilter = 'all' | 'clipart' | string;
type AllLayerFilter = 'all' | AssetLayer | 'clipart';

type UnifiedItem =
  | { kind: 'kit'; key: string; pack: PackSummary; asset: AssetEntry }
  | { kind: 'clipart'; key: string; item: SchoolClipart | ClipartRef };

interface KitsAndClipartPanelProps {
  onBack?: () => void;
}

/**
 * One unified library combining Story Kits (matching multi-layer asset packs)
 * and School Clipart (the shipped school-print catalogue): single search bar,
 * single pack/source selector, single filter row, and one grid.
 */
export const KitsAndClipartPanel: React.FC<KitsAndClipartPanelProps> = ({ onBack }) => {
  const { addImage, activePage } = usePublisher();

  const [packs, setPacks] = useState<PackSummary[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [catalog, setCatalog] = useState<SchoolClipart[] | null>(null);
  const [missingClipart, setMissingClipart] = useState<string[]>([]);

  const [packFilter, setPackFilter] = useState<PackFilter>('all');
  const [layerFilter, setLayerFilter] = useState<AllLayerFilter>('all');
  const [groupFilter, setGroupFilter] = useState<SchoolClipartGroup | 'all'>('all');
  const [query, setQuery] = useState('');
  const [displayLimit, setDisplayLimit] = useState(60);

  const [busy, setBusy] = useState(false);
  const [placingKey, setPlacingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const packUrl = useMemo(() => remotePackUrl(), []);
  const remote = useRemoteClipartPack(packUrl);

  const refreshPacks = useCallback(async () => {
    const next = await listAssetPacks().catch(() => [] as PackSummary[]);
    setPacks(next);
    setPackFilter((current) => {
      if (current === 'all' || current === 'clipart') return current;
      return next.some((p) => p.packId === current) ? current : 'all';
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void listAssetPacks()
      .catch(() => [] as PackSummary[])
      .then((next) => {
        if (cancelled) return;
        setPacks(next);
        setPackFilter((current) => {
          if (current === 'all' || current === 'clipart') return current;
          return next.some((p) => p.packId === current) ? current : 'all';
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Lazy-load clipart search words/tooltips so first paint stays instant.
  useEffect(() => {
    let live = true;
    void schoolClipartCatalog().then((kit) => {
      if (live) setCatalog(kit);
    });
    return () => {
      live = false;
    };
  }, []);

  // Resolve thumbnails for packs currently relevant to the view.
  const packsToThumb = useMemo(() => {
    if (packFilter === 'clipart') return [] as PackSummary[];
    if (packFilter === 'all') return packs;
    const match = packs.find((p) => p.packId === packFilter);
    return match ? [match] : [];
  }, [packFilter, packs]);

  useEffect(() => {
    let cancelled = false;
    if (packsToThumb.length === 0) return;
    (async () => {
      const updates: Record<string, string> = {};
      for (const pack of packsToThumb) {
        const entries = await Promise.all(
          pack.assets.map(async (asset) => [asset.id, await getAssetUrl(pack, asset, 'thumb')] as const)
        );
        if (cancelled) return;
        for (const [id, url] of entries) {
          if (url) updates[`${pack.packId}:${id}`] = url;
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setThumbs((prev) => ({ ...prev, ...updates }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [packsToThumb]);

  const activePack = useMemo(
    () => (packFilter !== 'all' && packFilter !== 'clipart' ? packs.find((p) => p.packId === packFilter) ?? null : null),
    [packFilter, packs]
  );

  const clipartSource = useMemo<(SchoolClipart | ClipartRef)[]>(
    () => catalog ?? SCHOOL_CLIPART,
    [catalog]
  );

  const needle = query.trim().toLowerCase();

  // Base pools matching packFilter + search query (before layer/group pill counts).
  const matchingKitItems = useMemo(() => {
    if (packFilter === 'clipart') return [] as Array<{ pack: PackSummary; asset: AssetEntry }>;
    const sourcePacks = activePack ? [activePack] : packs;
    const out: Array<{ pack: PackSummary; asset: AssetEntry }> = [];
    for (const pack of sourcePacks) {
      for (const asset of pack.assets) {
        if (!needle || matchesPieceQuery(asset, needle) || pack.name.toLowerCase().includes(needle)) {
          out.push({ pack, asset });
        }
      }
    }
    return out;
  }, [packFilter, activePack, packs, needle]);

  const matchingClipartItems = useMemo(() => {
    if (packFilter !== 'all' && packFilter !== 'clipart') return [] as (SchoolClipart | ClipartRef)[];
    return clipartSource.filter((item) => {
      if (missingClipart.includes(item.id)) return false;
      if (!needle) return true;
      const words = item as Partial<SchoolClipart>;
      return `${item.name} ${item.hint ?? ''} ${item.group} ${(words.keywords ?? []).join(' ')} clipart school`
        .toLowerCase()
        .includes(needle);
    });
  }, [packFilter, clipartSource, missingClipart, needle]);

  // Filter chip options and counts adapt to the active pack filter.
  const layerChips = useMemo(() => {
    const counts: Record<string, number> = {
      all: matchingKitItems.length + (packFilter === 'all' ? matchingClipartItems.length : 0),
      clipart: matchingClipartItems.length,
    };
    for (const { asset } of matchingKitItems) {
      counts[asset.layer] = (counts[asset.layer] ?? 0) + 1;
    }
    const keys: AllLayerFilter[] = ['all', ...LAYER_ORDER.filter((l) => (counts[l] ?? 0) > 0)];
    if (packFilter === 'all' && matchingClipartItems.length > 0) keys.push('clipart');
    return keys.map((id) => ({ id, label: LAYER_LABELS[id], count: counts[id] ?? 0 }));
  }, [matchingKitItems, matchingClipartItems, packFilter]);

  const visibleItems = useMemo<UnifiedItem[]>(() => {
    const out: UnifiedItem[] = [];
    if (packFilter === 'clipart') {
      for (const item of matchingClipartItems) {
        if (groupFilter !== 'all' && item.group !== groupFilter) continue;
        out.push({ kind: 'clipart', key: `clip:${item.id}`, item });
      }
      return out;
    }

    if (layerFilter !== 'clipart') {
      for (const { pack, asset } of matchingKitItems) {
        if (layerFilter !== 'all' && asset.layer !== layerFilter) continue;
        out.push({ kind: 'kit', key: `kit:${pack.packId}:${asset.id}`, pack, asset });
      }
    }
    if (packFilter === 'all' && (layerFilter === 'all' || layerFilter === 'clipart')) {
      for (const item of matchingClipartItems) {
        out.push({ kind: 'clipart', key: `clip:${item.id}`, item });
      }
    }
    return out;
  }, [packFilter, groupFilter, layerFilter, matchingKitItems, matchingClipartItems]);

  const selectPack = (next: PackFilter) => {
    setPackFilter(next);
    setLayerFilter('all');
    setGroupFilter('all');
    setDisplayLimit(60);
  };

  const placeKitAsset = useCallback(
    async (pack: PackSummary, asset: AssetEntry) => {
      const key = `kit:${pack.packId}:${asset.id}`;
      if (placingKey) return;
      setNotice(null);
      setPlacingKey(key);
      try {
        const src = await getAssetDataUrl(pack, asset, 'full');
        if (!src) {
          setNotice({ kind: 'error', text: `“${asset.label}” could not be read from the pack.` });
          return;
        }
        addImage(src, piecePlacement(asset, activePage));
      } catch (err) {
        setNotice({
          kind: 'error',
          text: err instanceof AssetPackError ? err.message : 'That asset could not be placed.',
        });
      } finally {
        setPlacingKey(null);
      }
    },
    [addImage, activePage, placingKey]
  );

  const prefetchKitAsset = useCallback((pack: PackSummary, asset: AssetEntry) => {
    void getAssetDataUrl(pack, asset, 'full').catch(() => undefined);
  }, []);

  const onImport = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setBusy(true);
      setNotice(null);
      try {
        const pack = await importAssetPackZip(file);
        await refreshPacks();
        setPackFilter(pack.packId);
        setLayerFilter('all');
        setNotice({
          kind: 'info',
          text: `Imported “${pack.name}” — ${pack.assets.length} pieces, on this device.`,
        });
      } catch (err) {
        setNotice({
          kind: 'error',
          text: err instanceof AssetPackError ? err.message : 'That pack could not be imported.',
        });
      } finally {
        setBusy(false);
      }
    },
    [refreshPacks]
  );

  const onRemove = useCallback(async () => {
    if (!activePack || activePack.source !== 'installed') return;
    setBusy(true);
    try {
      await uninstallAssetPack(activePack.packId);
      await refreshPacks();
      setPackFilter('all');
      setNotice({ kind: 'info', text: `Removed “${activePack.name}”.` });
    } catch {
      setNotice({ kind: 'error', text: 'That pack could not be removed.' });
    } finally {
      setBusy(false);
    }
  }, [activePack, refreshPacks]);

  const totalCount =
    packs.reduce((sum, pack) => sum + pack.assets.length, 0) +
    clipartSource.filter((item) => !missingClipart.includes(item.id)).length;

  const visibleClipartCount = clipartSource.filter((item) => !missingClipart.includes(item.id)).length;

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = { all: matchingClipartItems.length };
    for (const item of matchingClipartItems) {
      counts[item.group] = (counts[item.group] ?? 0) + 1;
    }
    return counts;
  }, [matchingClipartItems]);

  const hasActiveFilter =
    packFilter !== 'all' || layerFilter !== 'all' || groupFilter !== 'all' || query.trim().length > 0;

  const resetFilters = () => {
    setPackFilter('all');
    setLayerFilter('all');
    setGroupFilter('all');
    setQuery('');
    setDisplayLimit(60);
  };

  const renderedItems = useMemo(
    () => visibleItems.slice(0, displayLimit),
    [visibleItems, displayLimit]
  );
  const remainingCount = visibleItems.length - renderedItems.length;

  const packOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: 'All packs', count: totalCount },
      { value: 'clipart', label: 'School Clipart', count: visibleClipartCount },
      ...packs.map((pack) => ({ value: pack.packId, label: pack.name, count: pack.assets.length })),
    ],
    [totalCount, visibleClipartCount, packs]
  );

  const filterOptions = useMemo<SelectOption[]>(
    () =>
      packFilter === 'clipart'
        ? [
            { value: 'all', label: 'All categories', count: groupCounts.all ?? 0 },
            ...SCHOOL_CLIPART_GROUPS.map((entry) => ({
              value: entry.id,
              label: entry.label,
              count: groupCounts[entry.id] ?? 0,
            })),
          ]
        : layerChips.map((chip) => ({ value: chip.id, label: chip.label, count: chip.count })),
    [packFilter, groupCounts, layerChips]
  );

  const showClipartTip =
    packFilter === 'clipart' || (packFilter === 'all' && (layerFilter === 'all' || layerFilter === 'clipart'));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-shrink-0 space-y-1.5 border-b border-line-soft px-2.5 pt-2.5 pb-2">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="group flex flex-shrink-0 cursor-pointer items-center gap-1 rounded-[6px] px-1 py-0.5 -ml-1 text-[11px] font-bold text-accent-ink transition hover:bg-accent-soft"
                title="Back to Tools"
                aria-label="Back to Tools"
              >
                <ArrowLeft size={13} className="transition-transform group-hover:-translate-x-0.5" />
                Tools
              </button>
            )}
            <span className="truncate text-[11.5px] font-semibold text-ink">
              {ART_SOURCES.kit.label} &amp; Clipart
            </span>
          </div>
          <div className="flex flex-shrink-0 items-center gap-1">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="cursor-pointer rounded px-1 py-0.5 text-[9.5px] font-semibold text-accent-ink hover:bg-accent-soft"
                title="Reset search and filters"
              >
                Reset
              </button>
            )}
            <span className="text-[9.5px] text-ink-muted">{visibleItems.length} / {totalCount}</span>
            {activePack?.source === 'installed' && (
              <button
                type="button"
                onClick={() => void onRemove()}
                disabled={busy}
                title="Remove this pack from this device"
                className="cursor-pointer rounded-chip border border-line-soft p-1 text-ink-muted transition hover:bg-surface-sunken hover:text-ink disabled:opacity-50"
              >
                <Trash2 size={11} />
              </button>
            )}
          </div>
        </div>

        <label className="relative block">
          <Search size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setDisplayLimit(60);
            }}
            placeholder="Search kits & clipart…"
            className="h-7 w-full rounded-[9px] border border-line-soft bg-surface-sunken/70 pl-7 pr-7 text-[11px] text-ink placeholder:text-ink-placeholder transition focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDisplayLimit(60);
              }}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink"
            >
              <X size={10} />
            </button>
          )}
        </label>

        {/* Two modern side-by-side dropdowns: Pack + Filter */}
        <div className="grid grid-cols-2 gap-1.5">
          <ModernSelect
            ariaLabel="Filter by pack"
            value={packFilter}
            options={packOptions}
            onChange={(val) => selectPack(val)}
          />
          <ModernSelect
            ariaLabel={packFilter === 'clipart' ? 'Filter by clipart category' : 'Filter by layer'}
            value={packFilter === 'clipart' ? groupFilter : layerFilter}
            options={filterOptions}
            onChange={(val) => {
              if (packFilter === 'clipart') setGroupFilter(val as SchoolClipartGroup | 'all');
              else setLayerFilter(val as AllLayerFilter);
              setDisplayLimit(60);
            }}
          />
        </div>
      </div>

      {notice && (
        <div
          className={`flex flex-shrink-0 items-start gap-1.5 border-b border-line-soft px-2.5 py-2 text-[11px] ${
            notice.kind === 'error' ? 'text-rose-600' : 'text-ink-muted'
          }`}
        >
          <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2">
        {visibleItems.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-10 text-center text-meta text-ink-muted">
            <Layers size={18} className="text-ink-faint" />
            <span>{query ? `Nothing matches “${query}”.` : 'No pieces in this filter.'}</span>
          </div>
        ) : (
          <>
          <div className="columns-3 gap-1.5">
            {renderedItems.map((entry) => {
              if (entry.kind === 'kit') {
                const { pack, asset, key } = entry;
                const url = thumbs[`${pack.packId}:${asset.id}`];
                const isPlacing = placingKey === key;
                const ratio = asset.width > 0 && asset.height > 0 ? `${asset.width} / ${asset.height}` : undefined;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => void placeKitAsset(pack, asset)}
                    onPointerEnter={() => prefetchKitAsset(pack, asset)}
                    onFocus={() => prefetchKitAsset(pack, asset)}
                    aria-busy={isPlacing}
                    title={`${asset.label} · ${pack.name}`}
                    className={`cv-tile group mb-1.5 inline-flex w-full break-inside-avoid cursor-pointer flex-col overflow-hidden rounded-[8px] border bg-surface-sunken text-left align-top transition hover:border-accent ${
                      isPlacing ? 'border-accent' : 'border-line-soft'
                    }`}
                  >
                    <div
                      className="relative flex w-full items-center justify-center overflow-hidden bg-[repeating-conic-gradient(#e9edf2_0%_25%,#f6f8fa_0%_50%)] bg-[length:12px_12px]"
                      style={{ aspectRatio: ratio, maxHeight: '200px' }}
                    >
                      {url ? (
                        <img
                          src={url}
                          alt={asset.label}
                          loading="lazy"
                          decoding="async"
                          className="block h-full w-full object-contain"
                          draggable={false}
                        />
                      ) : (
                        <div className="h-5 w-5 animate-pulse rounded bg-line-soft" />
                      )}
                      <span className="absolute left-1 top-1 rounded bg-black/55 px-1 py-0.25 text-[8px] font-semibold uppercase tracking-wide text-white">
                        {asset.layer}
                      </span>
                      {isPlacing && (
                        <span className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
                          <Loader2 size={13} className="animate-spin text-accent" />
                        </span>
                      )}
                    </div>
                    <span className="block w-full truncate px-1 py-0.5 text-[9.5px] font-medium text-ink group-hover:text-accent">
                      {asset.label}
                    </span>
                  </button>
                );
              }

              const { item, key } = entry;
              const ratio = item.width > 0 && item.height > 0 ? `${item.width} / ${item.height}` : undefined;
              return (
                <button
                  key={key}
                  type="button"
                  title={item.hint ?? item.name}
                  onClick={() => addImage(schoolClipartSrc(item), schoolClipartInsertOptions(item))}
                  className="cv-tile group/item mb-1.5 inline-flex w-full break-inside-avoid cursor-pointer flex-col items-center gap-0.5 overflow-hidden rounded-[8px] border border-line-soft bg-surface p-1 align-top transition hover:border-accent hover:bg-accent-soft"
                >
                  <span
                    className="flex w-full items-center justify-center overflow-hidden"
                    style={{ aspectRatio: ratio, maxHeight: '160px' }}
                  >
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
                        setMissingClipart((current) =>
                          current.includes(item.id) ? current : [...current, item.id]
                        );
                      }}
                      loading="lazy"
                      decoding="async"
                      className="block h-full w-full object-contain"
                    />
                  </span>
                  <span className="block w-full truncate text-center text-[9.5px] font-medium text-ink group-hover/item:text-accent">
                    {item.name}
                  </span>
                </button>
              );
            })}
          </div>
          {remainingCount > 0 && (
            <button
              type="button"
              onClick={() => setDisplayLimit((prev) => prev + 60)}
              className="mt-2 w-full cursor-pointer rounded-tile border border-line-soft bg-surface py-1.5 text-[10.5px] font-semibold text-ink-secondary transition hover:border-accent hover:text-accent-ink"
            >
              Show more ({remainingCount} remaining)
            </button>
          )}
          </>
        )}

        {packUrl && (packFilter === 'all' || packFilter === 'clipart') && (
          <section className="mt-3 rounded-[10px] border border-line-soft bg-surface p-2">
            <header className="mb-1.5 flex items-center justify-between gap-1">
              <span className="flex min-w-0 items-center gap-1 text-[9px] font-bold uppercase tracking-[0.09em] text-ink-muted">
                <CloudDownload size={10} />
                <span className="truncate">{remote.pack?.manifest.name ?? 'External pack'}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[9px] font-semibold text-ink-muted">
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
                {remote.status === 'error' && <AlertTriangle size={9} className="text-rose-600" />}
              </span>
            </header>
            {remote.status === 'error' && (
              <p className="text-[10px] leading-snug text-rose-600">{remote.error}</p>
            )}
            {remote.pack && remote.pack.items.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5">
                {remote.pack.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.hint ?? item.name}
                    onClick={() => addImage(item.url, remoteClipartInsertOptions(item))}
                    className="cv-tile flex cursor-pointer flex-col items-center gap-0.5 rounded-[6px] border border-line-soft bg-surface-sunken p-1 transition hover:border-accent"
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
          </section>
        )}

        {showClipartTip && (
          <div className="mt-3 rounded-[10px] border border-accent-line bg-accent-soft/50 p-2 text-[9.5px] leading-relaxed text-ink-secondary">
            <span className="mb-0.5 flex items-center gap-1 font-bold text-accent-ink">
              <CaretsToAxisDashedHorizontal size={11} /> One corner, four corners
            </span>
            Select a corner or side border, then use the <span className="font-semibold">Flip horizontal / Flip vertical</span> buttons in the floating toolbar to mirror it across the other three.
          </div>
        )}
      </div>

      <div className="flex flex-shrink-0 items-center gap-2 border-t border-line-soft px-2.5 py-1.5">
        <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-tile border border-line-soft px-2 py-1 text-[10.5px] font-semibold text-ink transition hover:bg-surface-sunken">
          <Download size={11} />
          <span className="truncate">{busy ? 'Importing…' : 'Import .zip pack'}</span>
          <input
            ref={importRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(event) => {
              void onImport(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        <a
          href={FEATURED_PACK_ZIP}
          download="eco-fiesta-v1.zip"
          className="flex flex-shrink-0 items-center gap-1 text-[10px] text-ink-faint underline decoration-dotted hover:text-accent"
          title="Download sample pack (.zip)"
        >
          <Package size={10} />
          <span>Sample</span>
        </a>
      </div>
    </div>
  );
};
