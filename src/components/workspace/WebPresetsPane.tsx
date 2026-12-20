import React, { useMemo, useState } from 'react';
import { Palette, Search, X } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ModernSelect, type SelectOption } from '../common/ModernSelect';
import {
  DEFAULT_WEB_PALETTE,
  WEB_DESIGN_PRESETS,
  WEB_PRESET_CATEGORIES,
  WEB_PRESET_CATEGORY_LABELS,
  getWebPresetPreviewUri,
  paletteFromBrandKit,
  toWebPresetDataUri,
  type WebDesignPreset,
  type WebPresetCategory,
} from '../../constants/webDesignPresets';

export const WebPresetsPane: React.FC = () => {
  const { activeBrandKit, activePage, addElementsBatch, addImage, setToolMode } = usePublisher();

  const [category, setCategory] = useState<'all' | WebPresetCategory>('all');
  const [query, setQuery] = useState('');
  const [useBrandKit, setUseBrandKit] = useState(true);

  const palette = useMemo(
    () => (useBrandKit ? paletteFromBrandKit(activeBrandKit) : DEFAULT_WEB_PALETTE),
    [useBrandKit, activeBrandKit]
  );

  const categoryOptions = useMemo<SelectOption[]>(() => {
    const counts = new Map<WebPresetCategory, number>();
    for (const preset of WEB_DESIGN_PRESETS) {
      counts.set(preset.category, (counts.get(preset.category) ?? 0) + 1);
    }
    return [
      { value: 'all', label: WEB_PRESET_CATEGORY_LABELS.all, count: WEB_DESIGN_PRESETS.length },
      ...WEB_PRESET_CATEGORIES.map((cat) => ({
        value: cat,
        label: WEB_PRESET_CATEGORY_LABELS[cat],
        count: counts.get(cat) ?? 0,
      })),
    ];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WEB_DESIGN_PRESETS.filter((preset) => {
      if (category !== 'all' && preset.category !== category) return false;
      if (!q) return true;
      return (
        preset.name.toLowerCase().includes(q) ||
        preset.hint.toLowerCase().includes(q) ||
        WEB_PRESET_CATEGORY_LABELS[preset.category].toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const handleInsert = (preset: WebDesignPreset) => {
    const safeW = Math.max(120, activePage.width - activePage.margins.left - activePage.margins.right);
    const safeH = Math.max(120, activePage.height - activePage.margins.top - activePage.margins.bottom);
    const x = Math.round(activePage.margins.left + Math.max(0, (safeW - preset.width) / 2));
    const y = Math.round(activePage.margins.top + Math.max(0, (safeH - preset.height) / 2));

    if (preset.kind === 'native-group') {
      const stamp = Date.now();
      const groupId = `grp-web-${stamp}`;
      const headingFont = useBrandKit ? activeBrandKit.headingFont || 'Plus Jakarta Sans' : 'Plus Jakarta Sans';
      const bodyFont = useBrandKit ? activeBrandKit.bodyFont || 'Plus Jakarta Sans' : 'Plus Jakarta Sans';
      const elements = preset.buildElements(x, y, palette, headingFont, bodyFont, groupId, `${preset.id}-${stamp}`);
      addElementsBatch(elements);
    } else {
      const uri = toWebPresetDataUri(preset.buildSvg(palette));
      addImage(uri, {
        name: preset.name,
        x,
        y,
        width: preset.width,
        height: preset.height,
        objectFit: 'contain',
        aspectRatioLocked: true,
      });
    }
    setToolMode('select');
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Compact sticky controls */}
      <div className="flex-shrink-0 space-y-1.5 border-b border-line-soft pb-2">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11.5px] font-semibold text-ink">Web Presets</span>
          <span className="text-[9.5px] tabular-nums text-ink-muted">
            {filtered.length} / {WEB_DESIGN_PRESETS.length}
          </span>
        </div>

        <label className="relative block">
          <Search
            size={12}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search cards, frames, waves…"
            className="h-7 w-full rounded-[9px] border border-line-soft bg-surface-sunken/70 pl-7 pr-7 text-[11px] text-ink placeholder:text-ink-placeholder transition focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink"
            >
              <X size={10} />
            </button>
          )}
        </label>

        <div className="flex items-center gap-1.5">
          <div className="min-w-0 flex-1">
            <ModernSelect
              ariaLabel="Filter web presets by category"
              value={category}
              options={categoryOptions}
              onChange={(val) => setCategory(val as 'all' | WebPresetCategory)}
            />
          </div>
          <button
            type="button"
            onClick={() => setUseBrandKit((v) => !v)}
            aria-pressed={useBrandKit}
            title={`Match active Brand Kit (${activeBrandKit.name})`}
            className={`flex h-7 flex-shrink-0 cursor-pointer items-center gap-1 rounded-[9px] border px-2 text-[10px] font-semibold transition ${
              useBrandKit
                ? 'border-accent-line bg-accent-soft text-accent-ink'
                : 'border-line-soft bg-surface-sunken/70 text-ink-muted hover:text-ink'
            }`}
          >
            <Palette size={11} />
            <span>Brand</span>
          </button>
        </div>
      </div>

      {/* 2-column preset grid */}
      <div className="min-h-0 flex-1 overflow-y-auto pt-2.5 pb-4">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-[11px] text-ink-muted">
            No web presets match &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {filtered.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleInsert(preset)}
                title={preset.hint}
                className="group flex flex-col overflow-hidden rounded-[9px] border border-line-soft bg-surface text-left transition hover:border-accent hover:shadow-xs cursor-pointer"
              >
                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-surface-sunken/70 p-2">
                  <img
                    src={getWebPresetPreviewUri(preset, palette)}
                    alt={preset.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain transition-transform group-hover:scale-[1.04]"
                  />
                  <span
                    className={`absolute right-1 top-1 rounded px-1 py-0.25 text-[8px] font-bold uppercase tracking-wide ${
                      preset.kind === 'native-group'
                        ? 'bg-accent/90 text-white'
                        : 'bg-ink/70 text-white'
                    }`}
                  >
                    {preset.kind === 'native-group' ? 'Edit' : 'SVG'}
                  </span>
                </div>
                <span className="block w-full truncate px-1.5 py-1 text-[10px] font-medium text-ink group-hover:text-accent-ink">
                  {preset.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
