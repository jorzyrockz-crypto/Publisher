import React, { useMemo, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { SHAPE_CATALOG } from '../../utils/shapePaths';
import { ShapePreviewIcon } from '../common/ShapePreviewIcon';
import { ModernSelect, type SelectOption } from '../common/ModernSelect';
import { PlaceholderPicker } from './PlaceholderPicker';
import { WebPresetsPane } from './WebPresetsPane';
import { StickerLibrary } from '../common/StickerLibrary';
import { SAMPLE_GRAPHICS } from '../../constants/sampleGraphics';
import type { ShapeType } from '../../types/publisher';
import {
  Search,
  Wand2,
  Sticker,
  Minus,
  Table as TableIcon,
  QrCode,
  Images,
  X,
  Tag,
  Quote,
  Newspaper,
  ChevronLeft,
  LayoutTemplate,
} from 'lucide-react';

type VisualsCategory = 'all' | 'shapes' | 'insert' | 'frames' | 'illustrations' | 'scenes';

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'All visuals' },
  { value: 'shapes', label: 'Shapes' },
  { value: 'insert', label: 'Lines & blocks' },
  { value: 'frames', label: 'Photo frames' },
  { value: 'illustrations', label: 'Illustrations' },
  { value: 'scenes', label: 'Scenes' },
];

const SHAPE_FILLS: Record<string, { fill: string; stroke: string }> = {
  rectangle: { fill: '#b91c68', stroke: '#9d174d' },
  'rounded-rect': { fill: '#a78bfa', stroke: '#7c3aed' },
  circle: { fill: '#a5f3fc', stroke: '#06b6d4' },
  triangle: { fill: '#7dd3fc', stroke: '#0284c7' },
  star: { fill: '#fcd34d', stroke: '#d97706' },
  'badge-burst': { fill: '#f9a8d4', stroke: '#db2777' },
  hexagon: { fill: '#6ee7b7', stroke: '#059669' },
  pentagon: { fill: '#c4b5fd', stroke: '#6d28d9' },
  diamond: { fill: '#fda4af', stroke: '#e11d48' },
  heart: { fill: '#fb7185', stroke: '#e11d48' },
  cloud: { fill: '#bae6fd', stroke: '#0284c7' },
  callout: { fill: '#fed7aa', stroke: '#ea580c' },
};

export const DesignerVisualsPanel: React.FC<{
  onOpenMyMedia?: () => void;
}> = ({ onOpenMyMedia }) => {
  const {
    addShape,
    addLine,
    addTable,
    addQRCode,
    addAccent,
    addImage,
    setIsAIImageModalOpen,
    requestStudioPanel,
    setToolMode,
  } = usePublisher();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<VisualsCategory>('all');
  const [showAllShapes, setShowAllShapes] = useState(false);
  const [showAllGraphics, setShowAllGraphics] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [showWebPresets, setShowWebPresets] = useState(false);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredShapes = useMemo(() => {
    if (!normalizedQuery) return SHAPE_CATALOG;
    return SHAPE_CATALOG.filter(
      (s) =>
        s.label.toLowerCase().includes(normalizedQuery) ||
        s.type.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredGraphics = useMemo(() => {
    if (!normalizedQuery) return SAMPLE_GRAPHICS;
    return SAMPLE_GRAPHICS.filter(
      (g) =>
        g.name.toLowerCase().includes(normalizedQuery) ||
        g.category.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const illustrationItems = useMemo(
    () =>
      filteredGraphics.filter((g) =>
        ['Badges', 'Clay', 'Education', 'Animals', 'Plants', 'People', 'Things'].includes(g.category)
      ),
    [filteredGraphics]
  );

  const sceneItems = useMemo(
    () =>
      filteredGraphics.filter((g) =>
        ['Nature', 'Abstract', 'Business', 'Lifestyle'].includes(g.category)
      ),
    [filteredGraphics]
  );

  const insertItems = useMemo(() => {
    const all = [
      { id: 'line', label: 'Line', hint: 'Divider line / rule', terms: 'line divider rule', icon: <Minus size={15} />, onClick: () => addLine() },
      { id: 'table', label: 'Table', hint: '3×3 editable table', terms: 'table grid rows columns', icon: <TableIcon size={15} />, onClick: () => addTable(3, 3) },
      { id: 'qr', label: 'QR Code', hint: 'Scannable QR code', terms: 'qr code barcode scan', icon: <QrCode size={15} />, onClick: () => addQRCode() },
      { id: 'coupon', label: 'Coupon', hint: 'Tear-off coupon with perforation', terms: 'coupon voucher discount tear off', icon: <Tag size={15} />, onClick: () => addAccent('coupon') },
      { id: 'pull-quote', label: 'Quote', hint: 'Large quotation block', terms: 'pull quote quotation quote', icon: <Quote size={15} />, onClick: () => addAccent('pull-quote') },
      { id: 'masthead', label: 'Masthead', hint: 'Newspaper-style nameplate', terms: 'masthead newspaper nameplate', icon: <Newspaper size={15} />, onClick: () => addAccent('masthead') },
    ];
    if (!normalizedQuery) return all;
    return all.filter((item) => `${item.label} ${item.terms}`.toLowerCase().includes(normalizedQuery));
  }, [normalizedQuery, addLine, addTable, addQRCode, addAccent]);

  const handleInsertShape = (type: ShapeType) => {
    const palette = SHAPE_FILLS[type];
    addShape(
      type,
      palette
        ? { fillColor: palette.fill, strokeColor: palette.stroke, strokeWidth: 0 }
        : undefined
    );
    setToolMode('select');
  };

  if (showStickers) {
    return (
      <div className="flex flex-1 min-h-0 flex-col px-2.5 py-2.5">
        <button
          type="button"
          onClick={() => setShowStickers(false)}
          className="mb-2 flex w-fit cursor-pointer items-center gap-1 rounded-[7px] px-1.5 py-1 text-[11px] font-semibold text-accent-ink hover:bg-accent-soft"
          title="Back to Visuals"
        >
          <ChevronLeft size={13} />
          Visuals
        </button>
        <StickerLibrary variant="pane" />
      </div>
    );
  }

  if (showWebPresets) {
    return (
      <div className="flex flex-1 min-h-0 flex-col px-2.5 py-2.5">
        <button
          type="button"
          onClick={() => setShowWebPresets(false)}
          className="mb-2 flex w-fit cursor-pointer items-center gap-1 rounded-[7px] px-1.5 py-1 text-[11px] font-semibold text-accent-ink hover:bg-accent-soft"
          title="Back to Visuals"
        >
          <ChevronLeft size={13} />
          Visuals
        </button>
        <WebPresetsPane />
      </div>
    );
  }

  const showSection = (id: VisualsCategory) => category === 'all' || category === id;
  const visibleShapes = showAllShapes || normalizedQuery || category === 'shapes'
    ? filteredShapes
    : filteredShapes.slice(0, 8);
  const visibleIllustrations = showAllGraphics || normalizedQuery || category === 'illustrations'
    ? illustrationItems
    : illustrationItems.slice(0, 6);
  const visibleScenes = normalizedQuery || category === 'scenes'
    ? sceneItems
    : sceneItems.slice(0, 4);

  const nothingMatched =
    normalizedQuery.length > 0 &&
    filteredShapes.length === 0 &&
    insertItems.length === 0 &&
    illustrationItems.length === 0 &&
    sceneItems.length === 0;

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Compact sticky search + filter header (matches Stock, Kits & Clipart, Brand) */}
      <div className="flex-shrink-0 space-y-1.5 border-b border-line-soft bg-surface px-2.5 pb-2 pt-2.5">
        <label className="relative block">
          <Search
            size={12}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shapes, blocks, art…"
            className="h-7 w-full rounded-[9px] border border-line-soft bg-surface-sunken/70 pl-7 pr-7 text-[11px] text-ink placeholder:text-ink-placeholder transition focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-1.5 top-1/2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink"
              aria-label="Clear search"
            >
              <X size={10} />
            </button>
          )}
        </label>

        <div className="flex items-center gap-1.5">
          <div className="min-w-0 flex-1">
            <ModernSelect
              ariaLabel="Filter visuals by category"
              value={category}
              options={CATEGORY_OPTIONS}
              onChange={(val) => setCategory(val as VisualsCategory)}
            />
          </div>
          <button
            type="button"
            onClick={() => requestStudioPanel('stock')}
            title="Open Photos, Kits & Clipart in Stock"
            className="flex h-7 flex-shrink-0 cursor-pointer items-center gap-1 rounded-[9px] border border-line-soft bg-surface-sunken/70 px-2 text-[10px] font-semibold text-ink-secondary transition hover:border-accent-line hover:bg-accent-soft hover:text-accent-ink"
          >
            <Images size={11} />
            <span>Stock →</span>
          </button>
        </div>
      </div>

      {/* Scrollable Sections */}
      <div className="flex-1 min-h-0 space-y-3.5 overflow-y-auto px-2.5 pb-4 pt-2.5">
        {/* Compact 2×2 Feature Launcher — all high-intent tools visible above the fold */}
        {!normalizedQuery && category === 'all' && (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setIsAIImageModalOpen(true)}
              title="Generate images with AI (needs a configured provider)"
              className="group flex h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-line-soft bg-surface px-2 text-left transition hover:border-accent-line hover:bg-accent-soft/60"
            >
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[7px] bg-accent-soft text-accent-ink">
                <Wand2 size={13} />
              </span>
              <span className="min-w-0 truncate text-[10.5px] font-semibold text-ink group-hover:text-accent-ink">
                AI Image
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuery('');
                setShowWebPresets(true);
              }}
              title="Browse 24 web & UI design elements — KPI cards, browser frames, CTAs, waves, blobs & grids"
              className="group flex h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-line-soft bg-surface px-2 text-left transition hover:border-accent-line hover:bg-accent-soft/60"
            >
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[7px] bg-indigo-50 text-indigo-600">
                <LayoutTemplate size={13} />
              </span>
              <span className="min-w-0 truncate text-[10.5px] font-semibold text-ink group-hover:text-accent-ink">
                Web Presets
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuery('');
                setShowStickers(true);
              }}
              title="Browse the sticker catalogue — vibe packs, seals & badges"
              className="group flex h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-line-soft bg-surface px-2 text-left transition hover:border-accent-line hover:bg-accent-soft/60"
            >
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[7px] bg-amber-50 text-amber-600">
                <Sticker size={13} />
              </span>
              <span className="min-w-0 truncate text-[10.5px] font-semibold text-ink group-hover:text-accent-ink">
                Stickers
              </span>
            </button>

            <button
              type="button"
              onClick={() => (onOpenMyMedia ? onOpenMyMedia() : setIsAIImageModalOpen(true))}
              title="Open My Media uploads & saved assets"
              className="group flex h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-line-soft bg-surface px-2 text-left transition hover:border-accent-line hover:bg-accent-soft/60"
            >
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[7px] bg-emerald-50 text-emerald-600">
                <Images size={13} />
              </span>
              <span className="min-w-0 truncate text-[10.5px] font-semibold text-ink group-hover:text-accent-ink">
                My Media
              </span>
            </button>
          </div>
        )}

        {/* 1. Shapes — 4-col grid (no hidden horizontal scrollbars) */}
        {showSection('shapes') && filteredShapes.length > 0 && (
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-ink">Shapes</h3>
              {!normalizedQuery && category !== 'shapes' && filteredShapes.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllShapes((v) => !v)}
                  className="cursor-pointer text-[10px] font-semibold text-accent-ink hover:underline"
                >
                  {showAllShapes ? 'Show less' : `Show all (${filteredShapes.length})`}
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {visibleShapes.map((item) => {
                const colors = SHAPE_FILLS[item.type] || {
                  fill: '#a78bfa',
                  stroke: '#7c3aed',
                };
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => handleInsertShape(item.type)}
                    className="flex aspect-square cursor-pointer items-center justify-center rounded-[9px] border border-line-soft/70 bg-surface-sunken/70 transition hover:border-accent hover:bg-accent-soft"
                    title={item.label}
                  >
                    <ShapePreviewIcon
                      shapeType={item.type}
                      size={26}
                      fill={colors.fill}
                      stroke={colors.stroke}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 2. Insert — unified 3×2 grid for Lines, Tables, QR & Editorial blocks */}
        {showSection('insert') && insertItems.length > 0 && (
          <section className="space-y-1.5">
            <h3 className="text-[11px] font-semibold text-ink">Insert</h3>
            <div className="grid grid-cols-3 gap-1.5">
              {insertItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.onClick();
                    setToolMode('select');
                  }}
                  title={item.hint}
                  className="flex h-[50px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[9px] border border-line-soft/70 bg-surface-sunken/70 text-ink-secondary transition hover:border-accent hover:bg-accent-soft hover:text-accent-ink"
                >
                  {item.icon}
                  <span className="text-[10px] font-medium leading-none">{item.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 3. Photo frames (compact 1-row strip by default, expands to full 3×3) */}
        {!normalizedQuery && showSection('frames') && <PlaceholderPicker />}

        {/* 4. Illustrations & badges — 3-col grid */}
        {showSection('illustrations') && illustrationItems.length > 0 && (
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-ink">Illustrations &amp; badges</h3>
              {!normalizedQuery && category !== 'illustrations' && illustrationItems.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllGraphics((v) => !v)}
                  className="cursor-pointer text-[10px] font-semibold text-accent-ink hover:underline"
                >
                  {showAllGraphics ? 'Show less' : `Show all (${illustrationItems.length})`}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {visibleIllustrations.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    addImage(item.src, { width: 220, height: 220 });
                    setToolMode('select');
                  }}
                  className="flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-[9px] border border-line-soft/70 bg-surface-sunken/70 p-2 transition hover:border-accent hover:bg-accent-soft"
                  title={item.name}
                >
                  <img
                    src={item.thumbSrc ?? item.src}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    className="max-h-full max-w-full object-contain"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 5. Scenes & backdrops — 2-col widescreen grid */}
        {showSection('scenes') && sceneItems.length > 0 && (
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-ink">Scenes &amp; backdrops</h3>
              {onOpenMyMedia && (
                <button
                  type="button"
                  onClick={onOpenMyMedia}
                  className="cursor-pointer text-[10px] font-semibold text-accent-ink hover:underline"
                >
                  All media
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {visibleScenes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    addImage(item.src, { width: 280, height: 200 });
                    setToolMode('select');
                  }}
                  className="aspect-[16/10] cursor-pointer overflow-hidden rounded-[9px] border border-line-soft bg-surface-sunken transition hover:border-accent hover:ring-1 hover:ring-accent"
                  title={item.name}
                >
                  <img
                    src={item.thumbSrc ?? item.src}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Actionable search empty state */}
        {nothingMatched && (
          <div
            className="space-y-2 rounded-[10px] border border-dashed border-line bg-surface-sunken/50 px-3 py-5 text-center"
            role="status"
            aria-live="polite"
          >
            <Search size={16} className="mx-auto text-ink-faint" />
            <p className="text-[11px] font-semibold text-ink">
              No visuals match &ldquo;{query}&rdquo;
            </p>
            <div className="flex flex-col items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setQuery('')}
                className="cursor-pointer rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[10px] font-semibold text-ink-secondary hover:bg-surface-sunken"
              >
                Clear search
              </button>
              <button
                type="button"
                onClick={() => setIsAIImageModalOpen(true)}
                className="flex cursor-pointer items-center gap-1 rounded-[8px] bg-accent-soft px-2.5 py-1 text-[10px] font-semibold text-accent-ink hover:bg-accent-soft-hover"
              >
                <Wand2 size={11} />
                Generate with AI Image →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
