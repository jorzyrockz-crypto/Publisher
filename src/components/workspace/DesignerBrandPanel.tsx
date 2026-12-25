import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { BrandKit, BrandKitCategory } from '../../types/publisher';
import { BRAND_KIT_CATEGORY_LABELS, extractBrandColorsFromImage } from '../../utils/brandRebrand';
import { ColorInput } from '../common/ColorInput';
import { FontSelector } from '../common/FontSelector';
import { ModernSelect, type SelectOption } from '../common/ModernSelect';
import { COLOR_SCHEMES } from '../../constants/colorSchemes';
import { FONT_SCHEMES, CUSTOM_FONT_SCHEME_ID } from '../../constants/fontSchemes';
import { PAGE_SIZES } from '../../constants/pageSizes';
import { CompositionStyle } from '../../utils/designBlueprints';
import {
  DESIGN_STYLES,
  DESIGN_SURFACE_LABELS,
  designStyleFont,
  designStylePalette,
} from '../../constants/designStyles';
import { SAVED_STYLE_KIND_LABELS, savedStyleSummary, savedStyleSwatch } from '../../utils/savedStyles';
import type { FontScheme } from '../../types/publisher';
import {
  Plus,
  Upload,
  Trash2,
  Sparkles,
  Wand2,
  ImagePlus,
  Check,
  Pencil,
  ChevronUp,
  Shuffle,
  Bookmark,
} from 'lucide-react';

export const DesignerBrandPanel: React.FC = () => {
  const {
    brandKits,
    activeBrandKit,
    saveBrandKit,
    deleteBrandKit,
    applyBrandKit,
    addImage,
    activePage,
    project,
    setColorScheme,
    setFontScheme,
    applyDesignStyle,
    applySavedStyle,
    deleteSavedStyle,
    selectedElementIds,
    generateBrandBoardSizes,
    setViewMode,
    setZoom,
  } = usePublisher();

  const [subTab, setSubTab] = useState<'kit' | 'board' | 'schemes'>('kit');
  const [applyScope, setApplyScope] = useState<'page' | 'all'>('page');
  const [stampLogo, setStampLogo] = useState(true);
  const [editingKitId, setEditingKitId] = useState<string | null>(null);
  const [kitCategory, setKitCategory] = useState<'all' | BrandKitCategory>('all');
  const [draft, setDraft] = useState<BrandKit>(activeBrandKit);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const categoryOptions = useMemo<SelectOption[]>(() => {
    const counts = new Map<BrandKitCategory, number>();
    for (const k of brandKits) {
      const cat: BrandKitCategory = k.isCustom ? 'custom' : k.category ?? 'modern';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    const order: BrandKitCategory[] = ['school', 'editorial', 'modern', 'events', 'custom'];
    return [
      { value: 'all', label: BRAND_KIT_CATEGORY_LABELS.all, count: brandKits.length },
      ...order
        .filter((cat) => (counts.get(cat) ?? 0) > 0)
        .map((cat) => ({
          value: cat,
          label: BRAND_KIT_CATEGORY_LABELS[cat],
          count: counts.get(cat) ?? 0,
        })),
    ];
  }, [brandKits]);

  const visibleBrandKits = useMemo(() => {
    if (kitCategory === 'all') return brandKits;
    return brandKits.filter((k) => {
      const cat: BrandKitCategory = k.isCustom ? 'custom' : k.category ?? 'modern';
      return cat === kitCategory;
    });
  }, [brandKits, kitCategory]);

  // The custom voice: four families, one scope, one optional checkbox. Starts on the DepEd pairing so the
  // first click is never a no-op, and seeds itself from the document once a custom scheme exists.
  const [customFonts, setCustomFonts] = useState<Omit<FontScheme, 'id' | 'name'>>(() => {
    const existing = project.customFontScheme;
    return {
      display: existing?.display ?? 'Playfair Display',
      script: existing?.script ?? 'Kaushan Script',
      body: existing?.body ?? 'Plus Jakarta Sans',
      meta: existing?.meta ?? 'Plus Jakarta Sans',
    };
  });
  const [fontScope, setFontScope] = useState<'page' | 'all'>('all');
  const [styleScope, setStyleScope] = useState<'page' | 'all'>('all');
  const [includeFixedFonts, setIncludeFixedFonts] = useState(false);

  const [layoutStyle, setLayoutStyle] = useState<CompositionStyle>('auto');
  const [selectedSizes, setSelectedSizes] = useState<string[]>([
    'ig-post',
    'ig-story',
    'yt-thumb',
    'fb-cover',
    'linkedin-banner',
  ]);

  useEffect(() => {
    setDraft(activeBrandKit);
  }, [activeBrandKit]);

  const handleTapKitCard = (kit: BrandKit) => {
    setDraft(kit);
    saveBrandKit(kit);
    applyBrandKit(kit, applyScope, { stampLogo });
  };

  const handleCreateNew = () => {
    const fresh: BrandKit = {
      id: `kit-custom-${Date.now()}`,
      name: `Custom Kit ${brandKits.filter((k) => k.isCustom).length + 1}`,
      category: 'custom',
      headingFont: draft.headingFont || 'Montserrat',
      bodyFont: draft.bodyFont || 'Inter',
      isCustom: true,
      colors: { ...draft.colors },
      logoSrc: draft.logoSrc,
    };
    saveBrandKit(fresh);
    setDraft(fresh);
    setEditingKitId(fresh.id);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev.target?.result || '');
      const next: BrandKit = { ...draft, logoSrc: dataUrl };
      setDraft(next);
      saveBrandKit(next);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAutoPickFromLogo = async () => {
    if (!draft.logoSrc) return;
    const extracted = await extractBrandColorsFromImage(draft.logoSrc);
    const updated: BrandKit = {
      ...draft,
      colors: { ...draft.colors, ...extracted },
    };
    setDraft(updated);
    saveBrandKit(updated);
  };

  const updateColor = (key: keyof BrandKit['colors'], value: string) => {
    const updated: BrandKit = {
      ...draft,
      colors: { ...draft.colors, [key]: value },
    };
    setDraft(updated);
    saveBrandKit(updated);
  };

  const updateField = (updates: Partial<BrandKit>) => {
    const updated = { ...draft, ...updates };
    setDraft(updated);
    saveBrandKit(updated);
  };

  const toggleSize = (name: string) => {
    setSelectedSizes((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
            {/* Sub-Tabs */}
      <div className="px-3 pt-2.5 pb-2 border-b border-[#e5e9ee] touch-manipulation">
        <div className="grid grid-cols-3 gap-1 bg-[#f3f5f7] p-1 rounded-[10px] border border-[#e5e9ee]">
          <button
            type="button"
            onClick={() => setSubTab('kit')}
            className={`min-h-[34px] py-1.5 rounded-[8px] text-[11px] font-semibold transition cursor-pointer touch-manipulation ${
              subTab === 'kit'
                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                : 'text-[#4a5661] hover:text-[#161a22]'
            }`}
          >
            Brand Kit
          </button>
          <button
            type="button"
            onClick={() => setSubTab('board')}
            className={`min-h-[34px] py-1.5 rounded-[8px] text-[11px] font-semibold transition cursor-pointer touch-manipulation ${
              subTab === 'board'
                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                : 'text-[#4a5661] hover:text-[#161a22]'
            }`}
          >
            Multi-Size
          </button>
          <button
            type="button"
            onClick={() => setSubTab('schemes')}
            className={`min-h-[34px] py-1.5 rounded-[8px] text-[11px] font-semibold transition cursor-pointer touch-manipulation ${
              subTab === 'schemes'
                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                : 'text-[#4a5661] hover:text-[#161a22]'
            }`}
          >
            Schemes
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {subTab === 'kit' && (
          <>
            {/* Top Bar: Tap-to-Apply Scope + New Kit */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center bg-[#f3f5f7] p-0.5 rounded-[7px] border border-[#e5e9ee] text-[10.5px]">
                <button
                  type="button"
                  onClick={() => setApplyScope('page')}
                  className={`px-2 py-0.5 rounded-[5px] font-semibold transition cursor-pointer ${
                    applyScope === 'page'
                      ? 'bg-white text-[#5c4bb8] shadow-2xs'
                      : 'text-[#4a5661]'
                  }`}
                >
                  This Page
                </button>
                <button
                  type="button"
                  onClick={() => setApplyScope('all')}
                  className={`px-2 py-0.5 rounded-[5px] font-semibold transition cursor-pointer ${
                    applyScope === 'all'
                      ? 'bg-white text-[#5c4bb8] shadow-2xs'
                      : 'text-[#4a5661]'
                  }`}
                >
                  All ({project.pages.length})
                </button>
              </div>

              <button
                type="button"
                onClick={handleCreateNew}
                className="flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#efeafd] hover:bg-[#e4dbfc] text-[#5c4bb8] text-[10.5px] font-semibold transition cursor-pointer"
                title="Create New Brand Kit"
              >
                <Plus size={11} />
                <span>New Kit</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex-1 min-w-0">
                <ModernSelect
                  ariaLabel="Filter brand kits by category"
                  value={kitCategory}
                  options={categoryOptions}
                  onChange={(val) => setKitCategory(val as 'all' | BrandKitCategory)}
                />
              </div>
              <span className="flex-shrink-0 text-[9.5px] tabular-nums text-[#6a7682]">
                {visibleBrandKits.length} / {brandKits.length}
              </span>
            </div>

            <p className="text-[10.5px] text-[#6a7682]">
              Tap any card to apply its colors &amp; fonts immediately.
            </p>

            {/* Single-Tap Brand Kit Cards */}
            <div className="space-y-2">
              {visibleBrandKits.map((kit) => {
                const isActive = activeBrandKit.id === kit.id;
                const isEditing = editingKitId === kit.id;
                return (
                  <div
                    key={kit.id}
                    className={`rounded-[12px] border transition-all overflow-hidden ${
                      isActive
                        ? 'border-[#6e56cf] bg-[#faf8ff] ring-1 ring-[#d3c9f9]'
                        : 'border-[#e5e9ee] bg-white hover:border-[#b9acef] hover:bg-[#fcfbff]'
                    }`}
                  >
                    {/* Single-Tap Card Surface */}
                    <div
                      onClick={() => handleTapKitCard(kit)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleTapKitCard(kit);
                        }
                      }}
                      className="p-2.5 cursor-pointer space-y-2"
                      title={`Tap to apply "${kit.name}"`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#161a22] truncate">
                              {kit.name}
                            </span>
                            {isActive && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#efeafd] text-[#5c4bb8] text-[9px] font-bold flex-shrink-0">
                                <Check size={9} />
                                Active
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-1.5 mt-0.5 truncate">
                            <span
                              style={{ fontFamily: kit.headingFont }}
                              className="text-sm font-bold text-[#161a22]"
                            >
                              Aa
                            </span>
                            <span
                              style={{ fontFamily: kit.bodyFont }}
                              className="text-[10.5px] text-[#6a7682] truncate"
                            >
                              {kit.headingFont} · {kit.bodyFont}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          {kit.logoSrc && (
                            <img
                              src={kit.logoSrc}
                              alt=""
                              className="w-7 h-7 rounded-[6px] object-contain border border-[#e5e9ee] bg-white p-0.5"
                            />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDraft(kit);
                              saveBrandKit(kit);
                              setEditingKitId(isEditing ? null : kit.id);
                            }}
                            className={`p-1.5 rounded-[7px] transition cursor-pointer ${
                              isEditing
                                ? 'bg-[#efeafd] text-[#5c4bb8]'
                                : 'text-[#6a7682] hover:text-[#5c4bb8] hover:bg-[#f4f2ff]'
                            }`}
                            title={isEditing ? 'Close Editor' : 'Customize Kit'}
                            aria-label={isEditing ? 'Close Editor' : 'Customize Kit'}
                          >
                            {isEditing ? <ChevronUp size={13} /> : <Pencil size={12} />}
                          </button>
                        </div>
                      </div>

                      {/* 5-Swatch Color Bar */}
                      <div className="grid grid-cols-5 gap-1 h-4 rounded-[6px] overflow-hidden border border-black/5">
                        {[
                          kit.colors.primary,
                          kit.colors.secondary,
                          kit.colors.accent,
                          kit.colors.dark,
                          kit.colors.light,
                        ].map((hex, i) => (
                          <div
                            key={i}
                            style={{ backgroundColor: hex }}
                            title={hex}
                            className="h-full w-full"
                          />
                        ))}
                      </div>
                    </div>

                    {/* Inline Expandable Customize Drawer for this Card */}
                    {isEditing && (
                      <div
                        className="px-2.5 pb-2.5 pt-2 border-t border-[#e5e9ee] bg-[#f8fafb] space-y-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) => updateField({ name: e.target.value })}
                            placeholder="Brand Kit Name"
                            className="flex-1 min-w-0 h-7 px-2 rounded-[7px] border border-[#e5e9ee] bg-white text-[11px] text-[#161a22] outline-none focus:border-[#6e56cf]"
                          />
                          {draft.isCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                deleteBrandKit(draft.id);
                                setEditingKitId(null);
                              }}
                              className="p-1.5 rounded-[7px] text-[#b42318] hover:bg-[#ffe4e7] cursor-pointer"
                              title="Delete Kit"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>

                        {/* Swatches */}
                        <div className="grid grid-cols-5 gap-1">
                          {(
                            [
                              ['primary', 'Pri'],
                              ['secondary', 'Sec'],
                              ['accent', 'Acc'],
                              ['dark', 'Drk'],
                              ['light', 'Lgt'],
                            ] as const
                          ).map(([key, label]) => (
                            <div key={key} className="flex flex-col items-center gap-0.5">
                              <ColorInput
                                value={draft.colors[key]}
                                onChange={(e) => updateColor(key, e.target.value)}
                                className="w-8 h-6 rounded-[5px] border border-[#e5e9ee]"
                                title={label}
                              />
                              <span className="text-[9px] text-[#6a7682]">{label}</span>
                            </div>
                          ))}
                        </div>

                        {/* Fonts */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <div>
                            <span className="text-[9.5px] text-[#6a7682] block mb-0.5">
                              Heading
                            </span>
                            <FontSelector
                              value={draft.headingFont}
                              onChange={(font) => updateField({ headingFont: font })}
                            />
                          </div>
                          <div>
                            <span className="text-[9.5px] text-[#6a7682] block mb-0.5">
                              Body
                            </span>
                            <FontSelector
                              value={draft.bodyFont}
                              onChange={(font) => updateField({ bodyFont: font })}
                            />
                          </div>
                        </div>

                        {/* Logo */}
                        <div className="flex items-center justify-between gap-1.5 pt-0.5">
                          <input
                            ref={logoInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => logoInputRef.current?.click()}
                            className="flex-1 flex items-center justify-center gap-1 py-1 px-2 rounded-[7px] border border-[#e5e9ee] bg-white hover:bg-[#f4f2ff] text-[10.5px] font-medium text-[#4a5661] hover:text-[#5c4bb8] cursor-pointer"
                          >
                            <Upload size={11} />
                            <span>{draft.logoSrc ? 'Replace Logo' : 'Upload Logo'}</span>
                          </button>
                          {draft.logoSrc && (
                            <>
                              <button
                                type="button"
                                onClick={handleAutoPickFromLogo}
                                className="p-1.5 rounded-[7px] bg-[#efeafd] text-[#5c4bb8] hover:bg-[#e4dbfc] cursor-pointer"
                                title="Extract Colors from Logo"
                              >
                                <Wand2 size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => addImage(draft.logoSrc!, { width: 120, height: 120 })}
                                className="p-1.5 rounded-[7px] border border-[#e5e9ee] bg-white text-[#4a5661] hover:text-[#5c4bb8] cursor-pointer"
                                title="Stamp Logo on Page"
                              >
                                <ImagePlus size={12} />
                              </button>
                            </>
                          )}
                        </div>

                        {draft.logoSrc && (
                          <label className="flex items-center gap-1.5 text-[10.5px] text-[#4a5661] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={stampLogo}
                              onChange={(e) => setStampLogo(e.target.checked)}
                              className="rounded border-[#d8dee6] text-[#6e56cf]"
                            />
                            <span>Stamp logo when tapping card</span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {subTab === 'board' && (
          <>
            <p className="text-[11px] text-[#6a7682]">
              Reflow &ldquo;{activePage.name}&rdquo; into multiple social, print, or web sizes on your artboard.
            </p>

            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() =>
                  setSelectedSizes(['ig-post', 'ig-story', 'yt-thumb', 'fb-cover', 'linkedin-banner'])
                }
                className="py-1.5 px-2 rounded-[7px] border border-[#e5e9ee] bg-[#f8fafb] hover:bg-[#f4f2ff] text-[10.5px] font-semibold text-[#4a5661] cursor-pointer"
              >
                Social
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedSizes(['flyer', 'poster', 'postcard', 'business-card', 'trifold'])
                }
                className="py-1.5 px-2 rounded-[7px] border border-[#e5e9ee] bg-[#f8fafb] hover:bg-[#f4f2ff] text-[10.5px] font-semibold text-[#4a5661] cursor-pointer"
              >
                Print
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedSizes(['hero-banner', 'brand-logo', 'ig-post', 'fb-cover', 'linkedin-banner'])
                }
                className="py-1.5 px-2 rounded-[7px] border border-[#e5e9ee] bg-[#f8fafb] hover:bg-[#f4f2ff] text-[10.5px] font-semibold text-[#4a5661] cursor-pointer"
              >
                Web
              </button>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-[#4a5661]">Layout Style</span>
              <select
                value={layoutStyle}
                onChange={(e) => setLayoutStyle(e.target.value as CompositionStyle)}
                className="w-full h-7 px-2 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] text-[11px] font-medium text-[#161a22] outline-none cursor-pointer"
              >
                <option value="auto">Auto Smart Reflow</option>
                <option value="editorial">Editorial</option>
                <option value="minimal">Minimalist</option>
                <option value="bold">Bold / Dynamic</option>
              </select>
            </div>

            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {PAGE_SIZES.map((sz) => {
                const checked = selectedSizes.includes(sz.name);
                return (
                  <button
                    key={sz.name}
                    type="button"
                    onClick={() => toggleSize(sz.name)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] border text-left text-[11px] transition cursor-pointer ${
                      checked
                        ? 'border-[#d3c9f9] bg-[#f4f2ff] text-[#5c4bb8] font-semibold'
                        : 'border-[#e5e9ee] bg-white hover:bg-[#f8fafb] text-[#4a5661]'
                    }`}
                  >
                    <span className="truncate">{sz.displayName}</span>
                    {checked && <Check size={12} className="flex-shrink-0" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={selectedSizes.length === 0}
              onClick={() => {
                generateBrandBoardSizes(selectedSizes, layoutStyle);
                setViewMode('artboard');
                setZoom(0.4);
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-[9px] bg-[#6e56cf] hover:bg-[#5c4bb8] disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Sparkles size={13} />
              <span>Generate ({selectedSizes.length} Sizes)</span>
            </button>
          </>
        )}

        {subTab === 'schemes' && (
          <div className="space-y-3">
            {/* ── Design Styles: palette + voice + surface in one tap ───────────────────── */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#4a5661]">Design Styles</span>
                <button
                  type="button"
                  onClick={() => {
                    const others = DESIGN_STYLES.filter(
                      (s) => !(project.colorScheme === s.schemeId && project.fontScheme === s.fontId)
                    );
                    const pick = others[Math.floor(Math.random() * Math.max(1, others.length))];
                    if (pick) applyDesignStyle(pick.id, styleScope);
                  }}
                  className="flex min-h-[32px] items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#efeafd] hover:bg-[#e4dbfc] text-[#5c4bb8] text-[10.5px] font-semibold cursor-pointer"
                  title="Shuffle to another design style"
                >
                  <Shuffle size={11} /> Shuffle
                </button>
              </div>
              <p className="text-[10px] text-[#8a95a1]">Apply a Design Style to:</p>
              <div className="flex items-center bg-[#f3f5f7] p-0.5 rounded-[7px] border border-[#e5e9ee] text-[10.5px] w-fit">
                <button
                  type="button"
                  aria-pressed={styleScope === 'page'}
                  onClick={() => setStyleScope('page')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-[5px] font-semibold transition cursor-pointer ${
                    styleScope === 'page' ? 'bg-white text-[#5c4bb8] shadow-2xs' : 'text-[#4a5661]'
                  }`}
                >
                  This page
                </button>
                <button
                  type="button"
                  aria-pressed={styleScope === 'all'}
                  onClick={() => setStyleScope('all')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-[5px] font-semibold transition cursor-pointer ${
                    styleScope === 'all' ? 'bg-white text-[#5c4bb8] shadow-2xs' : 'text-[#4a5661]'
                  }`}
                >
                  All pages ({project.pages.length})
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DESIGN_STYLES.map((style) => {
                  const palette = designStylePalette(style);
                  const font = designStyleFont(style);
                  const active =
                    project.colorScheme === style.schemeId && project.fontScheme === style.fontId;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      aria-pressed={active}
                      title={`${style.name} — ${style.description}`}
                      onClick={() => applyDesignStyle(style.id, styleScope)}
                      className={`min-h-[44px] p-2 rounded-[9px] border text-left transition cursor-pointer ${
                        active
                          ? 'border-[#6e56cf] bg-[#f4f2ff] ring-1 ring-[#d3c9f9]'
                          : 'border-[#e5e9ee] bg-white hover:border-[#6e56cf] hover:bg-[#f8f7ff]'
                      }`}
                    >
                      <span
                        className="block text-[18px] leading-none text-[#161a22] truncate"
                        style={{ fontFamily: `'${font.display}', sans-serif` }}
                      >
                        Aa
                      </span>
                      <span className="mt-1 block text-[10px] font-semibold text-[#4a5661] truncate">
                        {style.name}
                      </span>
                      <span className="mt-1 flex items-center gap-0.5">
                        {[palette.primary, palette.secondary, palette.accent].map((c, i) => (
                          <span
                            key={i}
                            className="w-3 h-3 rounded-full border border-black/10"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </span>
                      <span className="mt-0.5 block text-[9.5px] text-[#7b8794] truncate">
                        {DESIGN_SURFACE_LABELS[style.surface]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Saved Styles ─────────────────────────────────────────────────────────────── */}
            <div className="space-y-1.5 pt-2.5 border-t border-[#eef1f5]">
              <span className="flex items-center gap-1 text-[11px] font-semibold text-[#4a5661]">
                <Bookmark size={11} /> Saved Styles
              </span>
              {(activeBrandKit.styles ?? []).length === 0 ? (
                <p className="text-[10px] text-[#8a95a1]">
                  Save a picture, WordArt or text look from its panel to reuse it here.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(activeBrandKit.styles ?? []).map((saved) => (
                    <div
                      key={saved.id}
                      className="rounded-[9px] border border-[#e5e9ee] bg-white p-2 space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className="h-8 w-8 shrink-0 rounded-[6px] border border-black/10"
                          style={{ background: savedStyleSwatch(saved) }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-semibold text-[#161a22]">
                            {saved.name}
                          </span>
                          <span className="block truncate text-[10px] text-[#7b8794]">
                            {SAVED_STYLE_KIND_LABELS[saved.kind]} · {savedStyleSummary(saved)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteSavedStyle(saved.id)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#b42318] hover:bg-[#ffe4e7] cursor-pointer"
                          title="Delete saved style"
                          aria-label={`Delete ${saved.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ['selection', 'Selection'],
                            ['role', 'Role'],
                            ['all', 'All pages'],
                          ] as const
                        ).map(([scope, label]) => (
                          <button
                            key={scope}
                            type="button"
                            disabled={scope === 'selection' && selectedElementIds.length === 0}
                            onClick={() => applySavedStyle(saved.id, scope)}
                            className="flex-1 min-h-[32px] px-1.5 py-1 rounded-[6px] bg-[#f4f2ff] hover:bg-[#e4dbfc] disabled:opacity-40 text-[10px] font-semibold text-[#5c4bb8] cursor-pointer"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-2.5 border-t border-[#eef1f5]">
              <span className="text-[11px] font-semibold text-[#4a5661]">Tap a Scheme to Apply</span>
              {COLOR_SCHEMES.map((scheme) => {
                const active = project.colorScheme === scheme.id;
                return (
                  <button
                    key={scheme.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setColorScheme(scheme.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[10px] border transition cursor-pointer ${
                      active
                        ? 'border-[#9b8be8] bg-[#f4f2ff] ring-1 ring-[#d3c9f9]'
                        : 'border-[#e5e9ee] bg-white hover:border-[#6e56cf] hover:bg-[#f4f2ff]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#161a22] truncate">
                        {scheme.name}
                      </span>
                      {active && (
                        <span className="flex-shrink-0 text-[9px] font-bold text-[#5c4bb8]">
                          Active
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1">
                      {[scheme.primary, scheme.secondary, scheme.accent].map((c, idx) => (
                        <span
                          key={idx}
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ── Font Styles ──────────────────────────────────────────────────────────────── */}
            <div className="space-y-1.5 pt-2.5 border-t border-[#eef1f5]">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-semibold text-[#4a5661]">Font Styles</span>
                <span className="text-[10px] text-[#8a95a1]">Titles · Names · Body · Meta</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {FONT_SCHEMES.map((scheme) => {
                  const active = project.fontScheme === scheme.id;
                  return (
                    <button
                      key={scheme.id}
                      type="button"
                      onClick={() => setFontScheme(scheme.id)}
                      aria-pressed={active}
                      title={`${scheme.display} · ${scheme.script} · ${scheme.body} · ${scheme.meta}`}
                      data-font-scheme={scheme.id}
                      className={`px-2 py-1.5 rounded-[9px] border text-left transition cursor-pointer ${
                        active
                          ? 'border-[#6e56cf] bg-[#f4f2ff] ring-1 ring-[#d3c9f9]'
                          : 'border-[#e5e9ee] bg-white hover:border-[#6e56cf] hover:bg-[#f8f7ff]'
                      }`}
                    >
                      <span
                        className="block text-[19px] leading-none text-[#161a22] truncate"
                        style={{ fontFamily: `'${scheme.display}', sans-serif` }}
                      >
                        Aa
                      </span>
                      <span className="mt-1 block text-[10px] font-semibold text-[#4a5661] truncate">
                        {scheme.name}
                      </span>
                      <span
                        className="block text-[9px] text-[#8a95a1] truncate"
                        style={{ fontFamily: `'${scheme.body}', sans-serif` }}
                      >
                        {scheme.body}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Custom Universal Fonts ───────────────────────────────────────────────────── */}
            <div className="space-y-1.5 pt-2.5 border-t border-[#eef1f5]">
              <span className="text-[11px] font-semibold text-[#4a5661]">Custom Universal Fonts</span>
              <p className="text-[10px] text-[#8a95a1]">Apply custom fonts to:</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['display', 'Display'],
                    ['script', 'Script / Names'],
                    ['body', 'Body'],
                    ['meta', 'Meta'],
                  ] as const
                ).map(([role, label]) => (
                  <div key={role}>
                    <label className="block text-[10px] font-medium text-[#8a95a1] mb-0.5">{label}</label>
                    <FontSelector
                      value={customFonts[role]}
                      onChange={(family) =>
                        setCustomFonts((prev) => ({ ...prev, [role]: family }))
                      }
                      className="w-full rounded-[8px] px-1.5 py-1"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-[8px] bg-[#f4f6f8] border border-[#e5e9ee]">
                {(
                  [
                    ['page', 'This Page'],
                    ['all', 'All Pages'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFontScope(value)}
                    aria-pressed={fontScope === value}
                    className={`flex-1 min-h-[32px] py-1 rounded-[6px] text-[10.5px] font-semibold transition cursor-pointer ${
                      fontScope === value
                        ? 'bg-white text-[#5c4bb8] shadow-sm'
                        : 'text-[#7b8794] hover:text-[#4a5661]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="flex items-start gap-1.5 px-0.5 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={includeFixedFonts}
                  onChange={(e) => setIncludeFixedFonts(e.target.checked)}
                  data-font-include-fixed
                  className="mt-0.5 w-3 h-3 accent-[#6e56cf] cursor-pointer"
                />
                <span className="text-[10px] leading-snug text-[#8a95a1] group-hover:text-[#4a5661]">
                  Include DepEd / Fixed Headers
                </span>
              </label>

              <button
                type="button"
                onClick={() =>
                  setFontScheme(
                    { id: CUSTOM_FONT_SCHEME_ID, name: 'Custom', ...customFonts },
                    { scope: fontScope === 'all' ? 'all' : 'active', includeFixed: includeFixedFonts }
                  )
                }
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-[9px] bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-[11px] font-semibold transition cursor-pointer"
              >
                <Wand2 size={12} />
                <span>Apply Custom Fonts</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
