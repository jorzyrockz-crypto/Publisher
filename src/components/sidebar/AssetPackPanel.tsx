import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Box, Download, Layers, Loader2, Package, Search, Trash2 } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ART_SOURCES, kitOriginLabel } from '../../constants/artSources';
import { piecePlacement } from '../../utils/kitPlacement';
import {
  AssetPackError,
  FEATURED_PACK_ZIP,
  filterAssets,
  getAssetDataUrl,
  getAssetUrl,
  importAssetPackZip,
  listAssetPacks,
  uninstallAssetPack,
  type AssetEntry,
  type AssetLayer,
  type PackSummary,
} from '../../utils/assetStore';

/**
 * Asset packs: one kit, laid out by what it is for.
 *
 * A pack is a set of pieces that were drawn to be used together — a backdrop, the frames that
 * sit on it, the stickers that go over both — so the picker is organised by layer rather than by
 * file name. Clicking a piece puts it on the page at the size the layer implies: a backdrop fills
 * the page and goes to the back, a frame spans the width at the edge it was drawn for, a sticker
 * arrives as a sticker.
 *
 * Everything is resolved through the asset store, which means the built-in kit and an imported
 * `.zip` behave the same, and an imported one still works with the network off.
 */

const LAYER_ORDER: AssetLayer[] = ['backdrop', 'frame', 'sticker', 'badge'];

const LAYER_LABELS: Record<AssetLayer | 'all', string> = {
  all: 'All',
  backdrop: 'Backdrops',
  frame: 'Frames',
  sticker: 'Stickers',
  badge: 'Badges',
};

export const AssetPackPanel: React.FC<{ embedded?: boolean; onBack?: () => void }> = ({ embedded = false, onBack }) => {
  const { addImage, activePage } = usePublisher();
  const [packs, setPacks] = useState<PackSummary[]>([]);
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [layer, setLayer] = useState<AssetLayer | 'all'>('all');
  const [query, setQuery] = useState('');
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  // Which piece is being fetched and encoded right now. A built-in piece is a real fetch of the
  // full-size WebP before it can be embedded, and on a first click that is long enough to feel like
  // nothing happened.
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const next = await listAssetPacks();
    setPacks(next);
    setActivePackId((current) =>
      current && next.some((p) => p.packId === current) ? current : (next[0]?.packId ?? null)
    );
    if (next.length === 0) {
      setNotice({ kind: 'error', text: 'The starter kit is missing from this build.' });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activePack = useMemo(
    () => packs.find((p) => p.packId === activePackId) ?? null,
    [packs, activePackId]
  );

  // Thumbs are resolved once per pack: an imported pack reads blobs out of IndexedDB, and doing
  // that on every render would be the one slow thing in this panel.
  useEffect(() => {
    let cancelled = false;
    if (!activePack) return;
    (async () => {
      const entries = await Promise.all(
        activePack.assets.map(async (asset) => [asset.id, await getAssetUrl(activePack, asset, 'thumb')] as const)
      );
      if (cancelled) return;
      setThumbs((prev) => {
        const next = { ...prev };
        for (const [id, url] of entries) if (url) next[`${activePack.packId}:${id}`] = url;
        return next;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [activePack]);

  const layers = useMemo(() => {
    if (!activePack) return [] as Array<AssetLayer | 'all'>;
    const present = new Set(activePack.assets.map((a) => a.layer));
    return ['all' as const, ...LAYER_ORDER.filter((l) => present.has(l))];
  }, [activePack]);

  const visible = useMemo(
    () => (activePack ? filterAssets(activePack.assets, { layer, query }) : []),
    [activePack, layer, query]
  );

  const place = useCallback(
    async (asset: AssetEntry) => {
      if (!activePack || placingId) return;
      setNotice(null);
      setPlacingId(asset.id);
      try {
        const src = await getAssetDataUrl(activePack, asset, 'full');
        if (!src) {
          setNotice({ kind: 'error', text: `“${asset.label}” could not be read from the pack.` });
          return;
        }
        /*
         * Where it lands is `utils/kitPlacement`, not this component.
         *
         * It used to be thirty lines here, and that was fine while this drawer was the only way to reach a kit piece.
         * Stock's search can now surface one too, and two placement paths is how a frame ends up page-wide when picked
         * by layer and a 220 px chip when found by typing — the same drawing, two results.
         */
        addImage(src, piecePlacement(asset, activePage));
      } catch (err) {
        setNotice({
          kind: 'error',
          text: err instanceof AssetPackError ? err.message : 'That asset could not be placed.',
        });
      } finally {
        setPlacingId(null);
      }
    },
    [activePack, addImage, activePage, placingId]
  );

  /**
   * Fetch-and-encode ahead of the click. The picker's thumbnails are already local; the full-size
   * piece is not, so a pointer resting on a tile for a moment is the difference between "instant"
   * and "did my click register?".
   */
  const prefetch = useCallback(
    (asset: AssetEntry) => {
      if (!activePack) return;
      void getAssetDataUrl(activePack, asset, 'full').catch(() => undefined);
    },
    [activePack]
  );

  const onImport = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setBusy(true);
      setNotice(null);
      try {
        const pack = await importAssetPackZip(file);
        await refresh();
        setActivePackId(pack.packId);
        setLayer('all');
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
    [refresh]
  );

  const onRemove = useCallback(async () => {
    if (!activePack || activePack.source !== 'installed') return;
    setBusy(true);
    try {
      await uninstallAssetPack(activePack.packId);
      await refresh();
      setNotice({ kind: 'info', text: `Removed “${activePack.name}”.` });
    } catch {
      setNotice({ kind: 'error', text: 'That pack could not be removed.' });
    } finally {
      setBusy(false);
    }
  }, [activePack, refresh]);

  const Wrapper = embedded ? 'div' : 'aside';
  const total = activePack?.assets.length ?? 0;

  return (
    <Wrapper
      className={
        embedded
          ? 'flex min-h-0 flex-1 flex-col'
          : 'flex h-full min-h-0 w-[340px] flex-shrink-0 flex-col border-l border-line-soft bg-surface'
      }
    >
      <div className="flex-shrink-0 space-y-1 border-b border-line-soft px-2.5 pt-1.5 pb-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0 flex items-center gap-1.5">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="flex-shrink-0 rounded-[6px] p-0.5 -ml-0.5 text-accent-ink transition hover:bg-accent-soft cursor-pointer"
                title="Back to Tools"
                aria-label="Back to Tools"
              >
                <ArrowLeft size={14} />
              </button>
            ) : (
              <Box size={13} className="flex-shrink-0 text-accent" />
            )}
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="truncate text-[12px] font-semibold text-ink">{activePack?.name ?? 'Asset packs'}</span>
                {activePack && <span className="flex-shrink-0 text-[9px] text-ink-muted">{total} pcs</span>}
              </div>
              <div className="truncate text-[9px] leading-tight text-ink-faint">
                {activePack
                  ? `v${activePack.version} · ${kitOriginLabel(activePack.source)}`
                  : `Nothing installed — ${ART_SOURCES.kit.hint.toLowerCase()}, browsed by layer`}
              </div>
            </div>
          </div>
          {activePack?.source === 'installed' && (
            <button
              type="button"
              onClick={onRemove}
              disabled={busy}
              title="Remove this pack from this device"
              className="rounded-chip border border-line-soft p-1 text-ink-muted transition hover:bg-surface-sunken hover:text-ink disabled:opacity-50"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>

        {packs.length > 1 && (
          <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {packs.map((pack) => (
              <button
                key={pack.packId}
                type="button"
                onClick={() => setActivePackId(pack.packId)}
                className={`flex-shrink-0 rounded-chip border px-2 py-0.5 text-[10px] font-medium transition ${
                  pack.packId === activePackId
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-line-soft text-ink-muted hover:bg-surface-sunken'
                }`}
              >
                {pack.name}
              </button>
            ))}
          </div>
        )}

        <label className="relative block">
          <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search this pack — owl, leaves, sign…"
            className="w-full rounded-chip border border-line-soft bg-surface py-1 pl-7 pr-2 text-[11px] text-ink placeholder:text-ink-placeholder focus:border-accent focus:outline-none"
          />
        </label>

        <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {layers.map((item) => {
            const count =
              item === 'all'
                ? (activePack?.assets.length ?? 0)
                : (activePack?.assets.filter((a) => a.layer === item).length ?? 0);
            return (
              <button
                key={item}
                type="button"
                onClick={() => setLayer(item)}
                className={`flex-shrink-0 rounded-chip border px-2 py-0.5 text-[10px] font-medium transition ${
                  layer === item
                    ? 'border-accent bg-accent text-white'
                    : 'border-line-soft text-ink-muted hover:bg-surface-sunken'
                }`}
              >
                {LAYER_LABELS[item]} <span className="opacity-60">{count}</span>
              </button>
            );
          })}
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

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-10 text-center text-meta text-ink-muted">
            <Layers size={18} className="text-ink-faint" />
            <span>{query ? `Nothing matches “${query}”.` : 'No pieces in this layer.'}</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {visible.map((asset) => {
              const url = thumbs[`${activePack?.packId}:${asset.id}`];
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => void place(asset)}
                  onPointerEnter={() => prefetch(asset)}
                  onFocus={() => prefetch(asset)}
                  aria-busy={placingId === asset.id}
                  title={`${asset.label} · ${asset.width}×${asset.height}`}
                  className={`group flex flex-col overflow-hidden rounded-tile border bg-surface-sunken text-left transition hover:border-accent ${
                    placingId === asset.id ? 'border-accent' : 'border-line-soft'
                  }`}
                >
                  <div className="relative flex aspect-square items-center justify-center bg-[repeating-conic-gradient(#e9edf2_0%_25%,#f6f8fa_0%_50%)] bg-[length:14px_14px]">
                    {url ? (
                      <img
                        src={url}
                        alt=""
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                        draggable={false}
                      />
                    ) : (
                      <div className="h-6 w-6 animate-pulse rounded bg-line-soft" />
                    )}
                    <span className="absolute left-1 top-1 rounded-chip bg-black/55 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
                      {asset.layer}
                    </span>
                    {/* The full-size piece is fetched and base64'd before it can be embedded, so
                        the tile says so instead of leaving the click looking ignored. */}
                    {placingId === asset.id && (
                      <span className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-white/70 backdrop-blur-[1px]">
                        <Loader2 size={13} className="animate-spin text-accent" />
                        <span className="text-[9px] font-semibold uppercase tracking-wide text-accent">
                          Placing
                        </span>
                        {/* A marching pulse rather than a keyframe: the sheet has no @keyframes to
                            hand (the WordArt block is generated), and four delayed segments read
                            as movement without one. */}
                        <span className="absolute inset-x-0 bottom-0 flex h-0.5 gap-0.5 overflow-hidden">
                          {[0, 1, 2, 3].map((i) => (
                            <span
                              key={i}
                              className="h-full flex-1 animate-pulse bg-accent"
                              style={{ animationDelay: `${i * 140}ms` }}
                            />
                          ))}
                        </span>
                      </span>
                    )}
                  </div>
                  <span className="truncate px-1.5 py-0.5 text-[10px] font-medium text-ink group-hover:text-accent">
                    {asset.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex-shrink-0 space-y-1 border-t border-line-soft px-2.5 py-1.5">
        <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-tile border border-line-soft px-3 py-1.5 text-[11px] font-semibold text-ink transition hover:bg-surface-sunken">
          <Download size={12} />
          <span>{busy ? 'Importing…' : 'Import a .zip pack'}</span>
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
        {/* Every piece we author is already in the kit above, so this is not an "add" button — it
            is the file to hand someone who wants a pack to copy, and the thing the import route was
            tested against. One line, no primary action. */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <a
            href={FEATURED_PACK_ZIP}
            download="eco-fiesta-v1.zip"
            className="flex min-w-0 items-center gap-1 text-[10px] leading-snug text-ink-faint underline decoration-dotted hover:text-accent"
          >
            <Package size={10} className="flex-shrink-0" />
            <span className="truncate">Sample pack (.zip)</span>
          </a>
          <span className="flex-shrink-0 text-[9px] text-ink-faint">Stored on this device</span>
        </div>
        {/*
          The format, stated once. "Keep working offline" was an assertion nobody had tested as written: an imported
          pack lives in IndexedDB, so it survives a reload and a lost connection, but it does not survive the browser
          clearing site data — which is the thing a reader actually needs to know before removing a pack to save space.
        */}
        <p className="px-0.5 text-[9px] leading-[1.3] text-ink-faint">
          Imported packs work offline; clearing site data removes them.
        </p>
      </div>
    </Wrapper>
  );
};
