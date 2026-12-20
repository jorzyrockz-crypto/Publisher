import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { ColorInput } from '../common/ColorInput';
import { ModernSelect, type SelectOption } from '../common/ModernSelect';
import {
  COLLAGE_LAYOUTS,
  DYNAMIC_MODE_LABELS,
  computeCollageSlots,
  generateDynamicLayout,
  resolveCollageLayout,
  suggestBestLayout,
} from '../../utils/collageLayouts';
import {
  COLLAGE_BORDER_ART_OPTIONS,
  COLLAGE_VIBE_PACKS,
  BorderArtId,
  CollageBackdropConfig,
  CollageBackdropType,
  CollageMeta,
  CollageSlotState,
  CollageStyleConfig,
  DynamicLayoutMode,
  SlotMaskShape,
  StyleEffectId,
  getBackdropPreviewStyle,
  getEffectCssFilter,
  getMaskClipPath,
} from '../../utils/borderArtStyles';
import { GRADIENT_SWATCHES, buildLinearGradientCss } from '../../constants/gradientSwatches';
import { applyVibePack } from '../../utils/collageVibes';
import {
  buildCollageElements,
  createEmptySlot,
  defaultCollageOrigin,
  getAspectDimensions,
} from '../../utils/collageBuild';
import {
  STICKER_CATALOG,
  STICKER_CATEGORY_LABELS,
  getStickerById,
  type StickerCategory,
} from '../../constants/stickerLibrary';
import {
  BackgroundPatternType,
} from '../../types/publisher';
import { PATTERN_CATALOG } from '../../utils/patternGenerator';
import { GuideGate } from '../common/ToolGuide';
import { TOOL_GUIDES } from '../../constants/toolGuides';
import {
  LayoutGrid,
  X,
  HelpCircle,
  Upload,
  ImagePlus,
  Trash2,
  Wand2,
  Shuffle,
  ArrowLeftRight,
  Undo2,
  Redo2,
  RotateCw,
  CaretsToAxisDashedVertical,
  ArrowUpToLine,
  Sparkles,
  RefreshCw,
  Plus,
  ZoomIn,
  ZoomOut,
  Images,
  Palette,
  SlidersHorizontal,
  Copy,
  Search,
} from 'lucide-react';

export type { CollageSlotState, CollageMeta };

interface CollageModalProps {
  initialMeta?: CollageMeta;
}

const MAX_LONG_EDGE = 1600;

function cloneCollageMeta(meta: CollageMeta): CollageMeta {
  if (typeof structuredClone === 'function') {
    return structuredClone(meta);
  }
  return JSON.parse(JSON.stringify(meta)) as CollageMeta;
}

function buildCombinedSlotFilter(effect: StyleEffectId, slot: CollageSlotState): string | undefined {
  const parts: string[] = [];
  const base = getEffectCssFilter(effect);
  if (base && base !== 'none') parts.push(base);
  const br = slot.brightness ?? 100;
  const co = slot.contrast ?? 100;
  const sa = slot.saturate ?? 100;
  const gr = slot.grayscale ?? 0;
  const se = slot.sepia ?? 0;
  if (br !== 100) parts.push(`brightness(${br}%)`);
  if (co !== 100) parts.push(`contrast(${co}%)`);
  if (sa !== 100) parts.push(`saturate(${sa}%)`);
  if (gr > 0) parts.push(`grayscale(${gr}%)`);
  if (se > 0) parts.push(`sepia(${se}%)`);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

const ASPECT_SELECT_OPTIONS: SelectOption[] = [
  { value: '1:1', label: '1:1 Square' },
  { value: '4:3', label: '4:3 Landscape' },
  { value: '3:4', label: '3:4 Portrait' },
  { value: '16:9', label: '16:9 Wide' },
  { value: '9:16', label: '9:16 Story' },
  { value: 'page-margin', label: 'Page Fit' },
  { value: 'full-paper', label: 'Full Paper' },
];

const BORDER_ART_SELECT_OPTIONS: SelectOption[] = COLLAGE_BORDER_ART_OPTIONS.map((b) => ({
  value: b.id,
  label: b.label,
}));

const BACKDROP_SELECT_OPTIONS: SelectOption[] = [
  { value: 'none', label: 'None' },
  { value: 'solid', label: 'Solid Color' },
  { value: 'pastel-gradient', label: 'Pastel Gradient' },
  { value: 'kraft-paper', label: 'Kraft Paper' },
  { value: 'dot-grid', label: 'Dot Grid' },
];

const PATTERN_SELECT_OPTIONS: SelectOption[] = [
  { value: 'none', label: 'Pattern: None' },
  ...PATTERN_CATALOG.map((p) => ({ value: p.id, label: `Pattern: ${p.label}` })),
];

const DEFAULT_STYLE: CollageStyleConfig = {
  borderArt: 'none',
  frameColor: '#ffffff',
  accentColor: '#ff8fab',
  frameThickness: 4,
  effect: 'none',
  mask: 'rounded',
  gap: 10,
  cornerRadius: 12,
  scatterTilt: false,
  slotScale: 1,
};

const DEFAULT_BACKDROP: CollageBackdropConfig = {
  type: 'none',
  color: '#fff1f2',
  padding: 16,
};

const createDefaultMeta = (): CollageMeta => ({
  layoutId: '4-grid',
  aspectRatio: '1:1',
  globalStyle: { ...DEFAULT_STYLE },
  backdrop: { ...DEFAULT_BACKDROP },
  slots: Array.from({ length: 9 }, createEmptySlot),
});

export const CollageModal: React.FC<CollageModalProps> = ({ initialMeta }) => {
  /** The first-run guide, and the "?" in the header that brings it back. */
  const [guideRequest, setGuideRequest] = useState(0);

  const {
    isCollageModalOpen,
    setIsCollageModalOpen,
    editingCollageState,
    project,
    activePage,
    activeBrandKit,
    addElementsBatch,
    replaceCollageGroup,
    applyPageBackdrop,
  } = usePublisher();

  const resolvedInitialMeta = initialMeta || editingCollageState?.meta;
  const isEditMode = Boolean(resolvedInitialMeta);

  const [meta, setMeta] = useState<CollageMeta>(() =>
    resolvedInitialMeta ? cloneCollageMeta(resolvedInitialMeta) : createDefaultMeta()
  );
  const metaRef = useRef<CollageMeta>(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);
  const pastRef = useRef<CollageMeta[]>([]);
  const futureRef = useRef<CollageMeta[]>([]);
  const [past, setPast] = useState<number>(0);
  const [future, setFuture] = useState<number>(0);
  const [leftPanelTab, setLeftPanelTab] = useState<'vibe' | 'layouts'>('vibe');
  const [layoutFilter, setLayoutFilter] = useState<'all' | '2-3' | '4-5' | '6+' | 'scrapbook'>('all');
  const [inspectorScope, setInspectorScope] = useState<'all' | 'slot'>('all');
  const [inspectorTab, setInspectorTab] = useState<'style' | 'photo' | 'decor'>('style');
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [stickerCategory, setStickerCategory] = useState<'all' | StickerCategory>('all');
  const [stickerQuery, setStickerQuery] = useState<string>('');
  const [tapSwapMode, setTapSwapMode] = useState<boolean>(false);
  const [swapSourceIdx, setSwapSourceIdx] = useState<number | null>(null);
  const [dragSwapIdx, setDragSwapIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [groupSlots, setGroupSlots] = useState<boolean>(true);
  const [includeVibeStickers, setIncludeVibeStickers] = useState<boolean>(true);
  const [autoAdaptLayout, setAutoAdaptLayout] = useState<boolean>(() => !resolvedInitialMeta);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [tiltSeed, setTiltSeed] = useState<number>(0);
  const [isDraggingCrop, setIsDraggingCrop] = useState<boolean>(false);

  const multiFileRef = useRef<HTMLInputElement>(null);
  const singleFileRef = useRef<HTMLInputElement>(null);
  const activeUploadSlotRef = useRef<number>(0);
  const blobUrlsRef = useRef<Set<string>>(new Set());

  // Sync state whenever modal opens or edit target changes
  useEffect(() => {
    if (!isCollageModalOpen) return;
    const seed = initialMeta || editingCollageState?.meta;
    const next = seed ? cloneCollageMeta(seed) : createDefaultMeta();
    while (next.slots.length < 9) {
      next.slots.push(createEmptySlot());
    }
    setMeta(next);
    metaRef.current = next;
    pastRef.current = [];
    futureRef.current = [];
    setPast(0);
    setFuture(0);
    setSelectedSlotIdx(0);
    setSelectedStickerId(null);
    setStickerCategory('all');
    setStickerQuery('');
    setInspectorScope('all');
    setInspectorTab('style');
    setSwapSourceIdx(null);
    setAutoAdaptLayout(!seed);
  }, [isCollageModalOpen, initialMeta, editingCollageState]);

  // Revoke any tracked temporary blob URLs on unmount
  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const syncHistoryCounts = useCallback(() => {
    setPast(pastRef.current.length);
    setFuture(futureRef.current.length);
  }, []);

  /** Records a single undo checkpoint (used on slider/crop drag start). */
  const checkpointHistory = useCallback(() => {
    const snap = metaRef.current;
    pastRef.current = [...pastRef.current.slice(-19), snap];
    futureRef.current = [];
    syncHistoryCounts();
  }, [syncHistoryCounts]);

  /** Live preview update without pushing an undo snapshot (for smooth drags/sliders). */
  const previewMeta = useCallback(
    (updater: CollageMeta | ((prev: CollageMeta) => CollageMeta)) => {
      setMeta((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        metaRef.current = next;
        return next;
      });
    },
    []
  );

  /** Committed update with side-effect-free ref history (safe under StrictMode). */
  const commitMeta = useCallback(
    (updater: CollageMeta | ((prev: CollageMeta) => CollageMeta)) => {
      const prev = metaRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (next === prev) return;
      pastRef.current = [...pastRef.current.slice(-19), prev];
      futureRef.current = [];
      metaRef.current = next;
      setMeta(next);
      syncHistoryCounts();
    },
    [syncHistoryCounts]
  );

  const handleUndo = useCallback(() => {
    if (pastRef.current.length === 0) return;
    const previous = pastRef.current[pastRef.current.length - 1];
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [metaRef.current, ...futureRef.current.slice(0, 19)];
    metaRef.current = previous;
    setMeta(previous);
    syncHistoryCounts();
  }, [syncHistoryCounts]);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const next = futureRef.current[0];
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current.slice(-19), metaRef.current];
    metaRef.current = next;
    setMeta(next);
    syncHistoryCounts();
  }, [syncHistoryCounts]);

  // Keyboard shortcuts inside modal: Undo/Redo, R=rotate 90°, Arrows=pan crop, Del=clear photo
  useEffect(() => {
    if (!isCollageModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const key = e.key.toLowerCase();
        // When a placed sticker is selected, keyboard actions target the sticker first.
        if (selectedStickerId) {
          if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            commitMeta((prev) => ({
              ...prev,
              stickers: (prev.stickers || []).filter((s) => s.id !== selectedStickerId),
            }));
            setSelectedStickerId(null);
            return;
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            setSelectedStickerId(null);
            return;
          }
          if (key === 'r') {
            e.preventDefault();
            const delta = e.shiftKey ? 45 : 15;
            commitMeta((prev) => ({
              ...prev,
              stickers: (prev.stickers || []).map((s) =>
                s.id === selectedStickerId
                  ? { ...s, rotation: ((((s.rotation + delta + 180) % 360) + 360) % 360) - 180 }
                  : s
              ),
            }));
            return;
          }
          if (
            e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight' ||
            e.key === 'ArrowUp' ||
            e.key === 'ArrowDown'
          ) {
            e.preventDefault();
            const step = e.shiftKey ? 0.04 : 0.015;
            const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
            const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
            commitMeta((prev) => ({
              ...prev,
              stickers: (prev.stickers || []).map((s) =>
                s.id === selectedStickerId
                  ? {
                      ...s,
                      x: Math.max(-0.08, Math.min(0.95, Number((s.x + dx).toFixed(4)))),
                      y: Math.max(-0.08, Math.min(0.95, Number((s.y + dy).toFixed(4)))),
                    }
                  : s
              ),
            }));
            return;
          }
        }
        if (key === 'r') {
          const cur = metaRef.current.slots[selectedSlotIdx];
          if (!cur?.imageUrl) return;
          e.preventDefault();
          commitMeta((prev) => {
            const nextSlots = [...prev.slots];
            const slot = nextSlots[selectedSlotIdx] || createEmptySlot();
            nextSlots[selectedSlotIdx] = {
              ...slot,
              imageRotation: (((slot.imageRotation + 90) % 360) as 0 | 90 | 180 | 270),
            };
            return { ...prev, slots: nextSlots };
          });
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          const cur = metaRef.current.slots[selectedSlotIdx];
          if (!cur?.imageUrl) return;
          e.preventDefault();
          commitMeta((prev) => {
            const nextSlots = [...prev.slots];
            nextSlots[selectedSlotIdx] = createEmptySlot();
            return { ...prev, slots: nextSlots };
          });
        } else if (
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown'
        ) {
          const cur = metaRef.current.slots[selectedSlotIdx];
          if (!cur?.imageUrl) return;
          e.preventDefault();
          const step = e.shiftKey ? 8 : 3;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          commitMeta((prev) => {
            const nextSlots = [...prev.slots];
            const slot = nextSlots[selectedSlotIdx] || createEmptySlot();
            nextSlots[selectedSlotIdx] = {
              ...slot,
              cropX: Math.max(-50, Math.min(50, slot.cropX + dx)),
              cropY: Math.max(-50, Math.min(50, slot.cropY + dy)),
            };
            return { ...prev, slots: nextSlots };
          });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCollageModalOpen, handleUndo, handleRedo, commitMeta, selectedSlotIdx, selectedStickerId]);

  // Optimize & downscale images > 1600px on longest edge (prefers compact WebP, falls back to JPEG)
  const optimizeImageFile = useCallback(
    (file: File): Promise<{ url: string; width: number; height: number }> => {
      return new Promise((resolve) => {
        const objUrl = URL.createObjectURL(file);
        blobUrlsRef.current.add(objUrl);

        const img = new Image();
        img.onload = () => {
          const origW = img.naturalWidth || 800;
          const origH = img.naturalHeight || 600;
          const longest = Math.max(origW, origH);
          const scale = longest > MAX_LONG_EDGE ? MAX_LONG_EDGE / longest : 1;
          const targetW = Math.max(1, Math.round(origW * scale));
          const targetH = Math.max(1, Math.round(origH * scale));

          const off = document.createElement('canvas');
          off.width = targetW;
          off.height = targetH;
          const ctx = off.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, targetW, targetH);
            let dataUrl = off.toDataURL('image/webp', 0.86);
            if (!dataUrl.startsWith('data:image/webp')) {
              dataUrl = off.toDataURL('image/jpeg', 0.86);
            }
            URL.revokeObjectURL(objUrl);
            blobUrlsRef.current.delete(objUrl);
            resolve({ url: dataUrl, width: targetW, height: targetH });
          } else {
            const reader = new FileReader();
            reader.onload = (ev) => {
              URL.revokeObjectURL(objUrl);
              blobUrlsRef.current.delete(objUrl);
              resolve({ url: String(ev.target?.result || ''), width: origW, height: origH });
            };
            reader.readAsDataURL(file);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          blobUrlsRef.current.delete(objUrl);
          resolve({ url: '', width: 0, height: 0 });
        };
        img.src = objUrl;
      });
    },
    []
  );

  const filledPhotosCount = useMemo(
    () => meta.slots.filter((s) => Boolean(s.imageUrl)).length,
    [meta.slots]
  );

  const slotPhotoDims = useMemo(
    () => meta.slots.map((s) => ({ width: s.naturalWidth, height: s.naturalHeight })),
    [meta.slots]
  );

  const availW = Math.max(220, activePage.width - activePage.margins.left - activePage.margins.right);
  const availH = Math.max(220, activePage.height - activePage.margins.top - activePage.margins.bottom);

  const previewStageBox = getAspectDimensions(
    meta.aspectRatio,
    availW,
    availH,
    activePage.width,
    activePage.height,
    Math.round(450 * previewZoom)
  );
  const containerAspect = previewStageBox.width / Math.max(1, previewStageBox.height);

  const activeLayout = useMemo(
    () => resolveCollageLayout(meta, slotPhotoDims, containerAspect),
    [meta, slotPhotoDims, containerAspect]
  );

  const filteredLayouts = useMemo(() => {
    return COLLAGE_LAYOUTS.filter((l) => {
      if (layoutFilter === '2-3') return l.slotCount >= 2 && l.slotCount <= 3;
      if (layoutFilter === '4-5') return l.slotCount >= 4 && l.slotCount <= 5;
      if (layoutFilter === '6+') return l.slotCount >= 6;
      if (layoutFilter === 'scrapbook') return l.category === 'scrapbook';
      return true;
    });
  }, [layoutFilter]);

  const pageImagesOutsideCollage = useMemo(
    () =>
      activePage.elements
        .filter((el) => el.type === 'image' && Boolean(el.src) && !el.collageMeta)
        .map((el) => ({
          src: el.type === 'image' ? el.src : '',
          width: el.width,
          height: el.height,
        }))
        .filter((img) => Boolean(img.src)),
    [activePage.elements]
  );

  const stickerCategoryOptions = useMemo<SelectOption[]>(() => {
    const counts = new Map<StickerCategory, number>();
    for (const s of STICKER_CATALOG) {
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    const order: StickerCategory[] = [
      'celebration',
      'school-office',
      'love',
      'kawaii',
      'doodles',
      'nature',
      'travel',
      'holiday',
      'animals',
      'plants',
      'people',
      'objects',
      'certificates',
    ];
    return [
      { value: 'all', label: STICKER_CATEGORY_LABELS.all, count: STICKER_CATALOG.length },
      ...order
        .filter((cat) => (counts.get(cat) ?? 0) > 0)
        .map((cat) => ({
          value: cat,
          label: STICKER_CATEGORY_LABELS[cat],
          count: counts.get(cat) ?? 0,
        })),
    ];
  }, []);

  const filteredStickers = useMemo(() => {
    const q = stickerQuery.trim().toLowerCase();
    return STICKER_CATALOG.filter((s) => {
      if (stickerCategory !== 'all' && s.category !== stickerCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        STICKER_CATEGORY_LABELS[s.category].toLowerCase().includes(q)
      );
    });
  }, [stickerCategory, stickerQuery]);

  if (!isCollageModalOpen) return null;

  const pad = meta.backdrop.type === 'none' ? 0 : Math.round(meta.backdrop.padding * previewZoom);
  const innerPreviewW = Math.max(80, previewStageBox.width - pad * 2);
  const innerPreviewH = Math.max(80, previewStageBox.height - pad * 2);

  const rawComputedSlots = computeCollageSlots(
    activeLayout,
    innerPreviewW,
    innerPreviewH,
    Math.round(meta.globalStyle.gap * previewZoom),
    meta.globalStyle.scatterTilt,
    meta.globalStyle.slotScale ?? 1,
    meta.sizeSeed ?? 0
  );

  const computedSlots = rawComputedSlots.map((slot, idx) => {
    const tiltOffset =
      tiltSeed > 0 && meta.globalStyle.scatterTilt
        ? ((idx + tiltSeed) % 2 === 0 ? 1 : -1) * (((idx * 3 + tiltSeed) % 5) + 1)
        : 0;
    const slotState = meta.slots[idx] || createEmptySlot();
    return {
      ...slot,
      rotation: meta.globalStyle.scatterTilt ? slot.rotation + tiltOffset : slot.rotation,
      zIndex: slotState.zIndexOverride ?? slot.zIndex,
    };
  });

  const buildAdaptedLayoutPatch = (
    prev: CollageMeta,
    nextSlots: CollageSlotState[],
    forceDynamicMode?: DynamicLayoutMode
  ): Partial<CollageMeta> => {
    const filledDims = nextSlots
      .filter((s) => Boolean(s.imageUrl))
      .map((s) => ({
        width: s.naturalWidth || 800,
        height: s.naturalHeight || 800,
      }));
    const count = Math.max(1, Math.min(24, filledDims.length));
    const useDynamic =
      Boolean(forceDynamicMode) ||
      Boolean(prev.customLayout) ||
      count === 1 ||
      count === 7 ||
      count > 9;

    if (useDynamic) {
      const mode = forceDynamicMode || prev.customLayout?.mode || 'smart-grid';
      const customLayout = {
        mode,
        slotCount: count,
        columns: mode === 'smart-grid' ? prev.customLayout?.columns : undefined,
      };
      const dyn = generateDynamicLayout(customLayout, filledDims);
      return { layoutId: dyn.id, customLayout };
    }

    const bestId = suggestBestLayout(filledDims);
    if (bestId.startsWith('dynamic-')) {
      const customLayout = { mode: 'smart-grid' as DynamicLayoutMode, slotCount: count };
      const dyn = generateDynamicLayout(customLayout, filledDims);
      return { layoutId: dyn.id, customLayout };
    }
    return { layoutId: bestId, customLayout: undefined };
  };

  const ingestMultiFiles = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) return;
    const optimized = (await Promise.all(imgs.map(optimizeImageFile))).filter((r) => Boolean(r.url));
    if (optimized.length === 0) return;

    commitMeta((prev) => {
      const nextSlots = [...prev.slots];
      const maxSlots = 24;
      let cursor = 0;

      // 1. Fill existing empty slots first
      for (let i = 0; i < nextSlots.length && cursor < optimized.length; i++) {
        if (!nextSlots[i]?.imageUrl) {
          nextSlots[i] = {
            ...nextSlots[i],
            imageUrl: optimized[cursor].url,
            naturalWidth: optimized[cursor].width,
            naturalHeight: optimized[cursor].height,
            cropX: 0,
            cropY: 0,
            zoom: 1,
          };
          cursor++;
        }
      }

      // 2. Append remaining imported photos up to maxSlots instead of dropping them
      while (cursor < optimized.length && nextSlots.length < maxSlots) {
        nextSlots.push({
          ...createEmptySlot(),
          imageUrl: optimized[cursor].url,
          naturalWidth: optimized[cursor].width,
          naturalHeight: optimized[cursor].height,
        });
        cursor++;
      }

      // 3. If all slots were already full and we didn't place anything, overwrite from index 0
      if (cursor === 0) {
        optimized.slice(0, maxSlots).forEach((item, idx) => {
          nextSlots[idx] = {
            ...(nextSlots[idx] || createEmptySlot()),
            imageUrl: item.url,
            naturalWidth: item.width,
            naturalHeight: item.height,
            cropX: 0,
            cropY: 0,
            zoom: 1,
          };
        });
      }

      while (nextSlots.length < 9) {
        nextSlots.push(createEmptySlot());
      }

      const filledTotal = nextSlots.filter((s) => Boolean(s.imageUrl)).length;
      const shouldAdapt = autoAdaptLayout || filledTotal > activeLayout.slotCount;
      const layoutPatch = shouldAdapt ? buildAdaptedLayoutPatch(prev, nextSlots) : {};

      return { ...prev, ...layoutPatch, slots: nextSlots };
    });
  };

  const ingestSingleFile = async (file: File, targetIdx: number) => {
    if (!file.type.startsWith('image/')) return;
    const res = await optimizeImageFile(file);
    if (!res.url) return;
    commitMeta((prev) => {
      const nextSlots = [...prev.slots];
      nextSlots[targetIdx] = {
        ...(nextSlots[targetIdx] || createEmptySlot()),
        imageUrl: res.url,
        naturalWidth: res.width,
        naturalHeight: res.height,
        cropX: 0,
        cropY: 0,
        zoom: 1,
      };
      return { ...prev, slots: nextSlots };
    });
  };

  const swapSlots = (idxA: number, idxB: number) => {
    if (idxA === idxB) return;
    commitMeta((prev) => {
      const next = [...prev.slots];
      const temp = next[idxA] || createEmptySlot();
      next[idxA] = next[idxB] || createEmptySlot();
      next[idxB] = temp;
      return { ...prev, slots: next };
    });
    setSelectedSlotIdx(idxB);
  };

  const handleAutoMatchLayout = () => {
    commitMeta((prev) => ({
      ...prev,
      ...buildAdaptedLayoutPatch(prev, prev.slots),
    }));
  };

  const applyDynamicMode = (mode: DynamicLayoutMode, forcedColumns?: number) => {
    commitMeta((prev) => {
      const targetCount = Math.max(
        1,
        Math.min(24, filledPhotosCount > 0 ? filledPhotosCount : activeLayout.slotCount)
      );
      const customLayout = {
        mode,
        slotCount: targetCount,
        columns: mode === 'smart-grid' ? forcedColumns : undefined,
      };
      const dyn = generateDynamicLayout(customLayout, slotPhotoDims);
      return {
        ...prev,
        layoutId: dyn.id,
        customLayout,
      };
    });
  };

  const handleAddSlot = () => {
    commitMeta((prev) => {
      const curCount = activeLayout.slotCount;
      if (curCount >= 24) return prev;
      const nextCount = curCount + 1;
      const nextSlots = [...prev.slots];
      while (nextSlots.length < nextCount) {
        nextSlots.push(createEmptySlot());
      }
      const mode: DynamicLayoutMode = prev.customLayout?.mode || 'smart-grid';
      const customLayout = {
        mode,
        slotCount: nextCount,
        columns: mode === 'smart-grid' ? prev.customLayout?.columns : undefined,
      };
      const dyn = generateDynamicLayout(customLayout, slotPhotoDims);
      setSelectedSlotIdx(nextCount - 1);
      return {
        ...prev,
        layoutId: dyn.id,
        customLayout,
        slots: nextSlots,
      };
    });
  };

  const handleRemoveSlot = (idx: number) => {
    if (activeLayout.slotCount <= 1) return;
    commitMeta((prev) => {
      const nextCount = Math.max(1, activeLayout.slotCount - 1);
      const nextSlots = prev.slots.filter((_, i) => i !== idx);
      while (nextSlots.length < 9) {
        nextSlots.push(createEmptySlot());
      }
      const mode: DynamicLayoutMode = prev.customLayout?.mode || 'smart-grid';
      const customLayout = {
        mode,
        slotCount: nextCount,
        columns: mode === 'smart-grid' ? prev.customLayout?.columns : undefined,
      };
      const dyn = generateDynamicLayout(customLayout, nextSlots.map((s) => ({ width: s.naturalWidth, height: s.naturalHeight })));
      setSelectedSlotIdx((cur) => Math.max(0, Math.min(cur, nextCount - 1)));
      return {
        ...prev,
        layoutId: dyn.id,
        customLayout,
        slots: nextSlots,
      };
    });
  };

  const handleDeleteSlotPhoto = (idx: number) => {
    commitMeta((prev) => {
      const shouldReflow =
        (autoAdaptLayout || Boolean(prev.customLayout)) && activeLayout.slotCount > 1;
      if (shouldReflow) {
        const nextSlots = prev.slots.filter((_, i) => i !== idx);
        while (nextSlots.length < 9) {
          nextSlots.push(createEmptySlot());
        }
        const remainingCount = Math.max(1, activeLayout.slotCount - 1);
        const dims = nextSlots
          .slice(0, remainingCount)
          .map((s) => ({ width: s.naturalWidth || 800, height: s.naturalHeight || 800 }));
        const mode: DynamicLayoutMode = prev.customLayout?.mode || 'smart-grid';
        const layoutPatch =
          prev.customLayout || remainingCount === 1 || remainingCount === 7 || remainingCount > 9
            ? (() => {
                const customLayout = {
                  mode,
                  slotCount: remainingCount,
                  columns: mode === 'smart-grid' ? prev.customLayout?.columns : undefined,
                };
                const dyn = generateDynamicLayout(customLayout, dims);
                return { layoutId: dyn.id, customLayout };
              })()
            : { layoutId: suggestBestLayout(dims), customLayout: undefined };

        setSelectedSlotIdx((cur) => Math.max(0, Math.min(cur, remainingCount - 1)));
        return { ...prev, ...layoutPatch, slots: nextSlots };
      }

      const next = [...prev.slots];
      next[idx] = createEmptySlot();
      return { ...prev, slots: next };
    });
  };

  const handleShufflePhotos = () => {
    commitMeta((prev) => {
      const count = activeLayout.slotCount;
      const head = prev.slots.slice(0, count);
      for (let i = head.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [head[i], head[j]] = [head[j], head[i]];
      }
      return { ...prev, slots: [...head, ...prev.slots.slice(count)] };
    });
  };

  const handleApplyVibePack = (packId: string) => {
    // Same transformation the canvas panel uses, so a pack means one thing everywhere.
    commitMeta((prev) => applyVibePack(prev, packId, { includeStickers: includeVibeStickers }));
  };

  const handleFillFromPage = () => {
    if (pageImagesOutsideCollage.length === 0) return;
    commitMeta((prev) => {
      const nextSlots = [...prev.slots];
      while (nextSlots.length < 9) nextSlots.push(createEmptySlot());
      let added = 0;
      for (const img of pageImagesOutsideCollage) {
        if (nextSlots.some((s) => s.imageUrl === img.src)) continue;
        const emptyIdx = nextSlots.findIndex((s) => !s.imageUrl);
        if (emptyIdx >= 0) {
          nextSlots[emptyIdx] = {
            ...createEmptySlot(),
            imageUrl: img.src,
            naturalWidth: img.width,
            naturalHeight: img.height,
          };
        } else if (nextSlots.length < 24) {
          nextSlots.push({
            ...createEmptySlot(),
            imageUrl: img.src,
            naturalWidth: img.width,
            naturalHeight: img.height,
          });
        }
        added++;
      }
      if (added === 0) return prev;
      const filledDims = nextSlots
        .filter((s) => Boolean(s.imageUrl))
        .map((s) => ({ width: s.naturalWidth || 4, height: s.naturalHeight || 3 }));
      const totalPhotos = filledDims.length;
      if (autoAdaptLayout && totalPhotos >= 2) {
        if (totalPhotos <= 12) {
          return {
            ...prev,
            slots: nextSlots,
            customLayout: undefined,
            layoutId: suggestBestLayout(filledDims),
          };
        }
        return {
          ...prev,
          slots: nextSlots,
          customLayout: { mode: 'smart-grid', slotCount: Math.min(24, totalPhotos) },
        };
      }
      return { ...prev, slots: nextSlots };
    });
  };

  const handleMatchBrandKit = () => {
    commitMeta((prev) => ({
      ...prev,
      vibePackId: undefined,
      globalStyle: {
        ...prev.globalStyle,
        frameColor: activeBrandKit.colors.light || '#ffffff',
        accentColor: activeBrandKit.colors.accent || activeBrandKit.colors.primary,
      },
      backdrop: {
        ...prev.backdrop,
        type: prev.backdrop.type === 'none' ? 'solid' : prev.backdrop.type,
        color: activeBrandKit.colors.light || '#f8fafc',
        gradientColor2: activeBrandKit.colors.primary,
      },
    }));
  };

  const selectedSlot = meta.slots[selectedSlotIdx] || createEmptySlot();
  const activeStyleForInspector: CollageStyleConfig =
    inspectorScope === 'slot' && selectedSlot.styleOverride
      ? { ...meta.globalStyle, ...selectedSlot.styleOverride }
      : meta.globalStyle;

  const updateInspectorStyle = (patch: Partial<CollageStyleConfig>) => {
    if (inspectorScope === 'slot') {
      commitMeta((prev) => {
        const nextSlots = [...prev.slots];
        const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
        nextSlots[selectedSlotIdx] = {
          ...cur,
          styleOverride: {
            ...cur.styleOverride,
            ...(patch.borderArt !== undefined ? { borderArt: patch.borderArt } : {}),
            ...(patch.frameColor !== undefined ? { frameColor: patch.frameColor } : {}),
            ...(patch.accentColor !== undefined ? { accentColor: patch.accentColor } : {}),
            ...(patch.frameThickness !== undefined ? { frameThickness: patch.frameThickness } : {}),
            ...(patch.effect !== undefined ? { effect: patch.effect } : {}),
            ...(patch.mask !== undefined ? { mask: patch.mask } : {}),
          },
        };
        return { ...prev, slots: nextSlots };
      });
    } else {
      commitMeta((prev) => ({
        ...prev,
        vibePackId: undefined,
        globalStyle: { ...prev.globalStyle, ...patch },
      }));
    }
  };

  const handleSaveCollage = () => {
    // Same builder the on-canvas controls use, so a collage cannot be written two ways.
    const origin = editingCollageState
      ? { x: editingCollageState.originX, y: editingCollageState.originY }
      : defaultCollageOrigin(meta, activePage.width, activePage.height, activePage.margins);

    const { elements, pageBackdrop } = buildCollageElements({
      meta,
      originX: origin.x,
      originY: origin.y,
      pageWidth: activePage.width,
      pageHeight: activePage.height,
      margins: activePage.margins,
      groupId: groupSlots
        ? editingCollageState?.groupId || `grp-collage-${Date.now()}`
        : undefined,
      tiltSeed,
      groupSlots,
    });

    if (pageBackdrop) applyPageBackdrop(pageBackdrop);

    if (editingCollageState) {
      replaceCollageGroup(elements, editingCollageState.groupId, editingCollageState.elementId);
    } else {
      addElementsBatch(elements);
    }
    setIsCollageModalOpen(false);
  };

  const activeBorderDef =
    COLLAGE_BORDER_ART_OPTIONS.find((b) => b.id === activeStyleForInspector.borderArt) ||
    COLLAGE_BORDER_ART_OPTIONS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#15232d]/35 backdrop-blur-[2px] backdrop-blur-[2px] flex items-center justify-center p-3 select-none"
      onClick={() => setIsCollageModalOpen(false)}
    >
      {/* Capped by the overlay's inset, not by `vh`: inside the 125 % shell `html` is zoomed and
          `#root` is `100vw / 1.25`, but `vh` still measures the window — so a `max-h-[90vh]` card
          overhung the bottom by the scale factor and took its footer buttons with it. */}
      <div
        className="relative bg-white rounded-[15px] shadow-[0_20px_70px_rgba(21,35,45,0.22)] border border-[#e5e9ee] max-w-full w-[1360px] max-h-full flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 border-b border-[#e5e9ee] flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#6e56cf] text-white flex items-center justify-center shadow-sm">
              <LayoutGrid size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <span>Photo Collage Studio</span>
                {isEditMode && (
                  <span className="px-2 py-0.5 rounded-full bg-[#efeafd] text-[#5c4bb8] text-[10px] font-bold">
                    Editing Group
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-500">
                18 layouts, Vibe Packs, cute BorderArt frames, in-slot crop &amp; re-editable groups
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={past === 0}
              onClick={handleUndo}
              className="p-1.5 rounded-xl border border-[#e5e9ee] bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 transition"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              disabled={future === 0}
              onClick={handleRedo}
              className="p-1.5 rounded-xl border border-[#e5e9ee] bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 transition"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => setGuideRequest((n) => n + 1)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
              aria-label="Show the guide"
              title="How this tool works"
            >
              <HelpCircle size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIsCollageModalOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <GuideGate
          guide={TOOL_GUIDES.collage}
          open={isCollageModalOpen}
          reopenSignal={guideRequest}
        />

        <input
          ref={multiFileRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            ingestMultiFiles(Array.from(e.target.files || []));
            e.target.value = '';
          }}
        />
        <input
          ref={singleFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) ingestSingleFile(file, activeUploadSlotRef.current);
            e.target.value = '';
          }}
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left Column: Vibe Packs / Preset Layouts Switch + Bottom-Pinned Custom/Auto Card (3 cols) */}
          <div className="lg:col-span-3 p-3.5 flex flex-col gap-3 min-h-0">
            {/* Segmented Switch: Vibe Packs vs Preset Layouts */}
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl border border-[#e5e9ee] flex-shrink-0">
              <button
                type="button"
                onClick={() => setLeftPanelTab('vibe')}
                className={`py-1.5 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                  leftPanelTab === 'vibe'
                    ? 'bg-white text-[#5c4bb8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles size={11} />
                <span>Vibe Packs ({COLLAGE_VIBE_PACKS.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setLeftPanelTab('layouts')}
                className={`py-1.5 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                  leftPanelTab === 'layouts'
                    ? 'bg-white text-[#5c4bb8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid size={11} />
                <span>Presets ({COLLAGE_LAYOUTS.length})</span>
              </button>
            </div>

            {/* Active Tab Scrollable Area */}
            <div className="flex-1 overflow-y-auto pr-1 min-h-0">
              {leftPanelTab === 'vibe' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      1-Click Occasions
                    </span>
                    <label className="flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeVibeStickers}
                        onChange={(e) => setIncludeVibeStickers(e.target.checked)}
                        className="accent-[#6e56cf] rounded"
                      />
                      <span>+ Stickers</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {COLLAGE_VIBE_PACKS.map((pack) => {
                      const isActive = meta.vibePackId === pack.id;
                      const bgStyle = getBackdropPreviewStyle(pack.backdrop);
                      const frameCol = pack.style.frameColor || '#ffffff';
                      const accentCol = pack.style.accentColor || '#cbd5e1';
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => handleApplyVibePack(pack.id)}
                          title={pack.description}
                          className={`p-1.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                            isActive
                              ? 'border-indigo-600 bg-[#efeafd] ring-1 ring-[#6e56cf]/30 shadow-xs'
                              : 'border-[#e5e9ee] bg-white hover:border-[#d3c9f9] hover:bg-slate-50'
                          }`}
                        >
                          {/* Mini 3-tile preview card */}
                          <div
                            className="w-full h-11 rounded-lg p-1.5 flex items-center justify-center gap-1 overflow-hidden border border-[#e5e9ee]/70"
                            style={bgStyle}
                          >
                            <div
                              className="w-6 h-7 rounded-[3px] flex-shrink-0"
                              style={{
                                backgroundColor: frameCol,
                                border: `2px solid ${accentCol}`,
                                transform: pack.style.scatterTilt ? 'rotate(-5deg)' : undefined,
                              }}
                            />
                            <div
                              className="w-7 h-8 rounded-[3px] flex-shrink-0 shadow-2xs"
                              style={{
                                backgroundColor: frameCol,
                                border: `2px solid ${accentCol}`,
                              }}
                            />
                            <div
                              className="w-6 h-7 rounded-[3px] flex-shrink-0"
                              style={{
                                backgroundColor: frameCol,
                                border: `2px solid ${accentCol}`,
                                transform: pack.style.scatterTilt ? 'rotate(5deg)' : undefined,
                              }}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-slate-800 truncate flex items-center gap-1">
                              {pack.badgeEmoji && <span>{pack.badgeEmoji}</span>}
                              <span className="truncate">{pack.label}</span>
                            </div>
                            <div className="text-[9px] text-slate-500 truncate">
                              {pack.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700">
                      Preset Layouts ({filteredLayouts.length})
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoMatchLayout}
                      className="px-2 py-0.5 rounded-lg bg-[#efeafd] hover:bg-[#efeafd] text-[#5c4bb8] text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                      title="Pick best layout based on your uploaded photos"
                    >
                      <Wand2 size={11} />
                      <span>Auto-Match</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', label: 'All (18)' },
                        { id: '2-3', label: '2–3' },
                        { id: '4-5', label: '4–5' },
                        { id: '6+', label: '6+' },
                        { id: 'scrapbook', label: 'Scrapbook' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setLayoutFilter(cat.id)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                          layoutFilter === cat.id
                            ? 'bg-slate-800 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {filteredLayouts.map((layout) => {
                      const isActive = layout.id === activeLayout.id;
                      const miniSlots = computeCollageSlots(
                        layout,
                        44,
                        44,
                        2,
                        layout.category === 'scrapbook'
                      );
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() =>
                            commitMeta((prev) => ({
                              ...prev,
                              layoutId: layout.id,
                              customLayout: undefined,
                            }))
                          }
                          className={`p-1.5 rounded-xl border flex items-center gap-2 text-left transition cursor-pointer ${
                            isActive
                              ? 'border-indigo-600 bg-[#efeafd]/75 ring-1 ring-[#6e56cf]/30'
                              : 'border-[#e5e9ee] bg-white hover:border-[#d3c9f9] hover:bg-slate-50'
                          }`}
                        >
                          <div className="relative w-11 h-11 flex-shrink-0 bg-slate-100 rounded-md overflow-hidden p-0.5">
                            {miniSlots.map((s) => (
                              <div
                                key={s.index}
                                style={{
                                  position: 'absolute',
                                  left: `${s.x}px`,
                                  top: `${s.y}px`,
                                  width: `${s.width}px`,
                                  height: `${s.height}px`,
                                  transform: s.rotation ? `rotate(${s.rotation}deg)` : undefined,
                                  zIndex: s.zIndex,
                                }}
                                className={`rounded-[2px] border border-white/70 ${
                                  isActive ? 'bg-[#6e56cf]/85' : 'bg-slate-400/75'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10.5px] font-bold text-slate-800 truncate">
                              {layout.name}
                            </div>
                            <div className="text-[9.5px] text-slate-400 capitalize">
                              {layout.slotCount} slots • {layout.category}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom-Pinned Dynamic Custom / Auto Layout Card */}
            <div className="p-2.5 rounded-2xl bg-[#efeafd] border border-[#d3c9f9]/80 space-y-2 flex-shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-indigo-950 flex items-center gap-1.5">
                    <span>Custom / Auto Layout</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-[#6e56cf] text-white text-[9.5px] font-bold">
                      {filledPhotosCount > 0 ? `${filledPhotosCount} photos` : `${activeLayout.slotCount} slots`}
                    </span>
                  </div>
                  <p className="text-[9.5px] text-[#5c4bb8]/80">
                    Size-aware for 1–24 photos &amp; paper ratio
                  </p>
                </div>
                <label
                  className="flex items-center gap-1 text-[10px] font-bold text-[#5c4bb8] cursor-pointer"
                  title="Automatically adjust layout when importing, deleting, or resizing"
                >
                  <input
                    type="checkbox"
                    checked={autoAdaptLayout}
                    onChange={(e) => setAutoAdaptLayout(e.target.checked)}
                    className="accent-[#6e56cf] rounded"
                  />
                  <span>Auto</span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(Object.keys(DYNAMIC_MODE_LABELS) as DynamicLayoutMode[]).map((mode) => {
                  const isDynamicActive = meta.customLayout?.mode === mode;
                  const shortLabel =
                    mode === 'smart-grid'
                      ? 'Smart Fit'
                      : mode === 'mosaic-featured'
                      ? 'Featured'
                      : mode === 'hero-plus'
                      ? 'Hero+'
                      : mode === 'aspect-masonry'
                      ? 'Masonry'
                      : 'Scatter';
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => applyDynamicMode(mode, meta.customLayout?.columns)}
                      title={DYNAMIC_MODE_LABELS[mode]}
                      className={`px-1.5 py-1 rounded-xl text-[9.5px] font-bold border transition cursor-pointer truncate ${
                        mode === 'scatter' ? 'col-span-2' : ''
                      } ${
                        isDynamicActive
                          ? 'bg-[#6e56cf] text-white border-indigo-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-[#d3c9f9]/70 hover:bg-[#efeafd]/60'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>

              {(!meta.customLayout || meta.customLayout.mode === 'smart-grid') && (
                <div className="flex items-center justify-between gap-1 pt-0.5">
                  <span className="text-[10px] font-semibold text-[#5c4bb8]">Columns:</span>
                  <div className="flex items-center gap-1">
                    {([undefined, 1, 2, 3, 4, 5, 6] as Array<number | undefined>).map((col) => {
                      const isColActive =
                        meta.customLayout?.mode === 'smart-grid' &&
                        meta.customLayout?.columns === col;
                      return (
                        <button
                          key={col ?? 'auto'}
                          type="button"
                          onClick={() => applyDynamicMode('smart-grid', col)}
                          className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold border transition cursor-pointer ${
                            isColActive
                              ? 'bg-[#6e56cf] text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-[#e5e9ee] hover:border-[#d3c9f9]'
                          }`}
                        >
                          {col ?? 'Auto'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Center Column: Interactive Stage & Top Quick Bar (6 cols) */}
          <div
            className="lg:col-span-6 p-4 bg-slate-50/90 flex flex-col justify-between gap-2.5 min-h-0"
            onDragOver={(e) => {
              if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
            }}
            onDrop={(e) => {
              const files = Array.from(e.dataTransfer?.files || []);
              if (files.length > 0) {
                e.preventDefault();
                ingestMultiFiles(files);
              }
            }}
          >
            {/* Compact Top Quick Bar: Aspect dropdown + Actions (reclaims vertical stage height) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-[126px] flex-shrink-0">
                    <ModernSelect
                      ariaLabel="Collage aspect ratio"
                      value={meta.aspectRatio}
                      options={ASPECT_SELECT_OPTIONS}
                      onChange={(val) =>
                        commitMeta((prev) => ({
                          ...prev,
                          aspectRatio: val as CollageMeta['aspectRatio'],
                        }))
                      }
                    />
                  </div>
                  <span className="hidden xl:inline-block truncate px-1.5 py-0.5 rounded-md bg-slate-200/70 text-[9.5px] font-semibold text-slate-600">
                    {project.pageSizeName} ({activePage.width}×{activePage.height})
                  </span>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  {pageImagesOutsideCollage.length > 0 && (
                    <button
                      type="button"
                      onClick={handleFillFromPage}
                      className="h-7 px-2 rounded-[9px] bg-white border border-[#e5e9ee] hover:bg-[#efeafd] hover:border-[#d3c9f9] text-slate-700 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                      title={`Pull ${pageImagesOutsideCollage.length} photo(s) from the active page`}
                    >
                      <Images size={11} />
                      <span>From Page ({pageImagesOutsideCollage.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddSlot}
                    disabled={activeLayout.slotCount >= 24}
                    className="h-7 px-2 rounded-[9px] bg-white border border-[#e5e9ee] hover:bg-[#efeafd] hover:border-[#d3c9f9] disabled:opacity-40 text-slate-700 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                    title="Add another photo slot and reflow layout"
                  >
                    <Plus size={11} />
                    <span>Slot</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => multiFileRef.current?.click()}
                    className="h-7 px-2.5 rounded-[9px] bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-[10px] font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer"
                  >
                    <Upload size={11} />
                    <span>Add Photos</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={handleShufflePhotos}
                  className="px-2 py-0.5 rounded-lg bg-white border border-[#e5e9ee] hover:bg-slate-100 text-[10px] font-semibold text-slate-700 flex items-center gap-1 transition cursor-pointer"
                  title="Shuffle photo positions"
                >
                  <Shuffle size={10} />
                  <span>Photos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitMeta((prev) => ({
                      ...prev,
                      globalStyle: { ...prev.globalStyle, scatterTilt: true },
                    }));
                    setTiltSeed((s) => s + 1);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-white border border-[#e5e9ee] hover:bg-slate-100 text-[10px] font-semibold text-slate-700 flex items-center gap-1 transition cursor-pointer"
                  title="Shuffle playful tilts"
                >
                  <RefreshCw size={10} />
                  <span>Tilts</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitMeta((prev) => ({
                      ...prev,
                      sizeSeed: ((prev.sizeSeed ?? 0) + 1) % 12,
                    }))
                  }
                  className="px-2 py-0.5 rounded-lg bg-white border border-[#e5e9ee] hover:bg-[#efeafd] hover:border-[#d3c9f9] text-[10px] font-semibold text-slate-700 flex items-center gap-1 transition cursor-pointer"
                  title="Vary photo sizes across the layout"
                >
                  <Sparkles size={10} className="text-[#5c4bb8]" />
                  <span>Sizes</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTapSwapMode((m) => !m);
                    setSwapSourceIdx(null);
                  }}
                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    tapSwapMode
                      ? 'bg-amber-100 border-amber-400 text-amber-900'
                      : 'bg-white border-[#e5e9ee] hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <ArrowLeftRight size={10} />
                  <span>{tapSwapMode ? 'Swap ON' : 'Swap'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleMatchBrandKit}
                  className="px-2 py-0.5 rounded-lg bg-white border border-[#e5e9ee] hover:bg-[#efeafd] hover:border-[#d3c9f9] text-[10px] font-semibold text-[#5c4bb8] flex items-center gap-1 transition cursor-pointer"
                  title={`Match active Brand Kit (${activeBrandKit.name})`}
                >
                  <Palette size={10} />
                  <span>Match Brand</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitMeta((prev) => ({
                      ...prev,
                      slots: prev.slots.map(() => createEmptySlot()),
                    }))
                  }
                  className="ml-auto px-2 py-0.5 rounded-lg bg-white border border-[#e5e9ee] hover:bg-rose-50 hover:text-rose-700 text-[10px] font-semibold text-slate-500 transition cursor-pointer"
                  title="Clear all photos from slots"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Live Collage Preview Stage (Scrollable when zoomed) with floating Zoom Pill */}
            <div
              onClick={() => setSelectedStickerId(null)}
              className="relative flex-1 overflow-auto flex items-center justify-center p-3 bg-slate-100/70 rounded-2xl border border-[#e5e9ee]/60 min-h-[380px]"
            >
              <div
                className="relative rounded-2xl shadow-md border border-[#e5e9ee] transition-all"
                style={{
                  width: `${previewStageBox.width}px`,
                  height: `${previewStageBox.height}px`,
                  padding: `${pad}px`,
                  ...getBackdropPreviewStyle(meta.backdrop),
                }}
              >
                <div
                  className="relative"
                  style={{ width: `${innerPreviewW}px`, height: `${innerPreviewH}px` }}
                >
                  {computedSlots.map((slot, idx) => {
                    const slotState = meta.slots[idx] || createEmptySlot();
                    const effBorderArt = slotState.styleOverride?.borderArt ?? meta.globalStyle.borderArt;
                    const effFrameColor = slotState.styleOverride?.frameColor ?? meta.globalStyle.frameColor;
                    const effAccentColor = slotState.styleOverride?.accentColor ?? meta.globalStyle.accentColor;
                    const effThickness = slotState.styleOverride?.frameThickness ?? meta.globalStyle.frameThickness;
                    const effEffect = slotState.styleOverride?.effect ?? meta.globalStyle.effect;
                    const effMask = slotState.styleOverride?.mask ?? meta.globalStyle.mask;

                    const artDef =
                      COLLAGE_BORDER_ART_OPTIONS.find((b) => b.id === effBorderArt) ||
                      COLLAGE_BORDER_ART_OPTIONS[0];
                    const densityScale =
                      Math.min(1, Math.min(slot.width, slot.height) / (110 * previewZoom)) *
                      previewZoom;
                    const containerStyle = artDef.getContainerStyle({
                      frameColor: effFrameColor,
                      accentColor: effAccentColor,
                      thickness: effThickness,
                      cornerRadius: meta.globalStyle.cornerRadius,
                      densityScale,
                    });
                    const innerStyle = artDef.getInnerStyle?.({
                      frameColor: effFrameColor,
                      accentColor: effAccentColor,
                      thickness: effThickness,
                      cornerRadius: meta.globalStyle.cornerRadius,
                      densityScale,
                    });
                    const clipPath = getMaskClipPath(effMask);
                    const isSelected = selectedSlotIdx === idx;
                    const isSwapSource = swapSourceIdx === idx;
                    const isDragTarget = dragOverIdx === idx;

                    return (
                      <div
                        key={idx}
                        draggable={!isDraggingCrop && Boolean(slotState.imageUrl)}
                        onDragStart={() => setDragSwapIdx(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverIdx !== idx) setDragOverIdx(idx);
                        }}
                        onDragLeave={() => {
                          if (dragOverIdx === idx) setDragOverIdx(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverIdx(null);
                          const droppedFiles = Array.from(e.dataTransfer?.files || []);
                          if (droppedFiles.length > 1) {
                            ingestMultiFiles(droppedFiles);
                            setDragSwapIdx(null);
                            return;
                          }
                          if (droppedFiles.length === 1) {
                            ingestSingleFile(droppedFiles[0], idx);
                            setDragSwapIdx(null);
                            return;
                          }
                          if (dragSwapIdx !== null && dragSwapIdx !== idx) {
                            swapSlots(dragSwapIdx, idx);
                          }
                          setDragSwapIdx(null);
                        }}
                        onClick={() => {
                          if (tapSwapMode) {
                            if (swapSourceIdx === null) {
                              setSwapSourceIdx(idx);
                            } else {
                              swapSlots(swapSourceIdx, idx);
                              setSwapSourceIdx(null);
                            }
                            return;
                          }
                          setSelectedSlotIdx(idx);
                          setSelectedStickerId(null);
                          if (!slotState.imageUrl) {
                            activeUploadSlotRef.current = idx;
                            singleFileRef.current?.click();
                          } else {
                            setInspectorTab('photo');
                          }
                        }}
                        style={{
                          position: 'absolute',
                          left: `${slot.x}px`,
                          top: `${slot.y}px`,
                          width: `${slot.width}px`,
                          height: `${slot.height}px`,
                          transform: slot.rotation ? `rotate(${slot.rotation}deg)` : undefined,
                          zIndex: isSelected ? slot.zIndex + 20 : slot.zIndex,
                          clipPath,
                          ...containerStyle,
                          outline: isDragTarget
                            ? '3px dashed #4f46e5'
                            : isSwapSource
                            ? '3px solid #f59e0b'
                            : isSelected
                            ? '2px solid #4f46e5'
                            : containerStyle.outline,
                        }}
                        className="group cursor-pointer transition-shadow flex flex-col"
                      >
                        {/* Washi tape top strip */}
                        {effBorderArt === 'washi-tape' && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '-7px',
                              left: '50%',
                              transform: 'translateX(-50%) rotate(-3deg)',
                              width: '44px',
                              height: '13px',
                              backgroundColor: effAccentColor,
                              opacity: 0.85,
                              zIndex: 15,
                              pointerEvents: 'none',
                            }}
                          />
                        )}

                        <div
                          className="w-full h-full flex-1 relative bg-slate-100"
                          style={innerStyle}
                          onMouseDown={(e) => {
                            if (!slotState.imageUrl || tapSwapMode || e.button !== 0 || selectedSlotIdx !== idx) {
                              return;
                            }
                            setIsDraggingCrop(true);
                            checkpointHistory();
                            const startX = e.clientX;
                            const startY = e.clientY;
                            const initCropX = slotState.cropX;
                            const initCropY = slotState.cropY;
                            let rafId = 0;
                            let latestEvent: MouseEvent | null = null;
                            const applyDrag = () => {
                              rafId = 0;
                              if (!latestEvent) return;
                              const dx = Math.round(((latestEvent.clientX - startX) / Math.max(40, slot.width)) * 100);
                              const dy = Math.round(((latestEvent.clientY - startY) / Math.max(40, slot.height)) * 100);
                              previewMeta((prev) => {
                                const nextSlots = [...prev.slots];
                                nextSlots[idx] = {
                                  ...(nextSlots[idx] || createEmptySlot()),
                                  cropX: Math.max(-50, Math.min(50, initCropX + dx)),
                                  cropY: Math.max(-50, Math.min(50, initCropY + dy)),
                                };
                                return { ...prev, slots: nextSlots };
                              });
                            };
                            const onMove = (me: MouseEvent) => {
                              latestEvent = me;
                              if (!rafId) rafId = window.requestAnimationFrame(applyDrag);
                            };
                            const onUp = () => {
                              if (rafId) window.cancelAnimationFrame(rafId);
                              setIsDraggingCrop(false);
                              window.removeEventListener('mousemove', onMove);
                              window.removeEventListener('mouseup', onUp);
                            };
                            window.addEventListener('mousemove', onMove);
                            window.addEventListener('mouseup', onUp);
                          }}
                        >
                          {slotState.imageUrl ? (
                            <>
                              <img
                                src={slotState.imageUrl}
                                alt={`Slot ${idx + 1}`}
                                draggable={false}
                                className="w-full h-full object-cover pointer-events-none"
                                style={{
                                  objectPosition: `${50 + slotState.cropX}% ${50 + slotState.cropY}%`,
                                  transform: [
                                    slotState.zoom !== 1 ? `scale(${slotState.zoom})` : '',
                                    slotState.imageRotation ? `rotate(${slotState.imageRotation}deg)` : '',
                                    slotState.flipH ? 'scaleX(-1)' : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' ') || undefined,
                                  filter: buildCombinedSlotFilter(effEffect, slotState),
                                }}
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteSlotPhoto(idx);
                                }}
                                className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/70 text-white opacity-0 group-hover:opacity-100 hover:bg-rose-600 transition"
                                title="Delete Photo & Reflow Layout"
                              >
                                <Trash2 size={10} />
                              </button>
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 text-slate-400 group-hover:text-[#5c4bb8]">
                              <Upload size={14} />
                              <span className="text-[9.5px] font-bold">Slot {idx + 1}</span>
                            </div>
                          )}
                        </div>

                        {artDef.supportsCaption && slotState.caption && (
                          <div className="text-[9.5px] font-semibold text-slate-600 text-center truncate pt-1 font-serif pointer-events-none">
                            {slotState.caption}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Placed Vibe / Collage Stickers Overlay (interactive: move, resize, rotate, delete) */}
                {(meta.stickers || []).map((placed, sIdx) => {
                  const def = getStickerById(placed.stickerId);
                  if (!def) return null;
                  const pxSize = Math.round(placed.size * previewZoom);
                  const isSel = selectedStickerId === placed.id;
                  const leftPx = Math.round(placed.x * previewStageBox.width);
                  const topPx = Math.round(placed.y * previewStageBox.height);

                  const startMove = (e: React.PointerEvent<HTMLDivElement>) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    setSelectedStickerId(placed.id);
                    setInspectorTab('decor');
                    checkpointHistory();
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const initX = placed.x;
                    const initY = placed.y;
                    let rafId = 0;
                    let latest: PointerEvent | null = null;
                    const apply = () => {
                      rafId = 0;
                      if (!latest) return;
                      const dx = (latest.clientX - startX) / Math.max(80, previewStageBox.width);
                      const dy = (latest.clientY - startY) / Math.max(80, previewStageBox.height);
                      previewMeta((prev) => ({
                        ...prev,
                        stickers: (prev.stickers || []).map((s) =>
                          s.id === placed.id
                            ? {
                                ...s,
                                x: Math.max(-0.08, Math.min(0.95, Number((initX + dx).toFixed(4)))),
                                y: Math.max(-0.08, Math.min(0.95, Number((initY + dy).toFixed(4)))),
                              }
                            : s
                        ),
                      }));
                    };
                    const onMove = (pe: PointerEvent) => {
                      latest = pe;
                      if (!rafId) rafId = window.requestAnimationFrame(apply);
                    };
                    const onUp = () => {
                      if (rafId) window.cancelAnimationFrame(rafId);
                      window.removeEventListener('pointermove', onMove);
                      window.removeEventListener('pointerup', onUp);
                    };
                    window.addEventListener('pointermove', onMove);
                    window.addEventListener('pointerup', onUp);
                  };

                  const startResize = (e: React.PointerEvent<HTMLButtonElement>) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setSelectedStickerId(placed.id);
                    setInspectorTab('decor');
                    checkpointHistory();
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const initSize = placed.size;
                    let rafId = 0;
                    let latest: PointerEvent | null = null;
                    const apply = () => {
                      rafId = 0;
                      if (!latest) return;
                      const delta = ((latest.clientX - startX) + (latest.clientY - startY)) / 2 / Math.max(0.25, previewZoom);
                      const nextSize = Math.max(24, Math.min(220, Math.round(initSize + delta)));
                      previewMeta((prev) => ({
                        ...prev,
                        stickers: (prev.stickers || []).map((s) =>
                          s.id === placed.id ? { ...s, size: nextSize } : s
                        ),
                      }));
                    };
                    const onMove = (pe: PointerEvent) => {
                      latest = pe;
                      if (!rafId) rafId = window.requestAnimationFrame(apply);
                    };
                    const onUp = () => {
                      if (rafId) window.cancelAnimationFrame(rafId);
                      window.removeEventListener('pointermove', onMove);
                      window.removeEventListener('pointerup', onUp);
                    };
                    window.addEventListener('pointermove', onMove);
                    window.addEventListener('pointerup', onUp);
                  };

                  const startRotate = (e: React.PointerEvent<HTMLButtonElement>) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setSelectedStickerId(placed.id);
                    setInspectorTab('decor');
                    checkpointHistory();
                    const parent = (e.currentTarget.parentElement as HTMLElement | null);
                    const rect = parent?.getBoundingClientRect();
                    if (!rect) return;
                    const cx = rect.left + rect.width / 2;
                    const cy = rect.top + rect.height / 2;
                    let rafId = 0;
                    let latest: PointerEvent | null = null;
                    const apply = () => {
                      rafId = 0;
                      if (!latest) return;
                      let deg = Math.round((Math.atan2(latest.clientY - cy, latest.clientX - cx) * 180) / Math.PI + 90);
                      if (deg > 180) deg -= 360;
                      if (deg < -180) deg += 360;
                      if (latest.shiftKey) deg = Math.round(deg / 15) * 15;
                      previewMeta((prev) => ({
                        ...prev,
                        stickers: (prev.stickers || []).map((s) =>
                          s.id === placed.id ? { ...s, rotation: deg } : s
                        ),
                      }));
                    };
                    const onMove = (pe: PointerEvent) => {
                      latest = pe;
                      if (!rafId) rafId = window.requestAnimationFrame(apply);
                    };
                    const onUp = () => {
                      if (rafId) window.cancelAnimationFrame(rafId);
                      window.removeEventListener('pointermove', onMove);
                      window.removeEventListener('pointerup', onUp);
                    };
                    window.addEventListener('pointermove', onMove);
                    window.addEventListener('pointerup', onUp);
                  };

                  return (
                    <div
                      key={placed.id}
                      onPointerDown={startMove}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStickerId(placed.id);
                        setInspectorTab('decor');
                      }}
                      className={`group/stk absolute select-none touch-none cursor-grab active:cursor-grabbing ${
                        isSel
                          ? 'ring-2 ring-[#6e56cf] ring-offset-1 rounded-md'
                          : 'hover:ring-1 hover:ring-[#6e56cf]/50 rounded-md'
                      }`}
                      style={{
                        left: `${leftPx}px`,
                        top: `${topPx}px`,
                        width: `${pxSize}px`,
                        height: `${pxSize}px`,
                        transform: `rotate(${placed.rotation}deg)`,
                        zIndex: isSel ? 90 : 60 + sIdx,
                      }}
                      title={`${def.name} — drag to move, corners to resize/rotate`}
                    >
                      <img
                        src={def.dataUri}
                        alt={def.name}
                        draggable={false}
                        className="w-full h-full object-contain drop-shadow-md pointer-events-none"
                      />
                      {/* Delete handle */}
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          commitMeta((prev) => ({
                            ...prev,
                            stickers: (prev.stickers || []).filter((s) => s.id !== placed.id),
                          }));
                          if (selectedStickerId === placed.id) setSelectedStickerId(null);
                        }}
                        className={`absolute -top-2 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white shadow-xs transition hover:bg-rose-600 cursor-pointer ${
                          isSel ? 'opacity-100' : 'opacity-0 group-hover/stk:opacity-100'
                        }`}
                        title="Delete sticker (Delete)"
                        aria-label={`Delete ${def.name}`}
                      >
                        <X size={9} />
                      </button>
                      {/* Rotate handle (top-center) */}
                      {isSel && (
                        <button
                          type="button"
                          onPointerDown={startRotate}
                          className="absolute -top-5 left-1/2 -translate-x-1/2 flex h-4 w-4 items-center justify-center rounded-full border border-[#6e56cf] bg-white text-[#5c4bb8] shadow-xs hover:bg-[#efeafd] cursor-grab active:cursor-grabbing"
                          title="Drag to rotate (hold Shift to snap 15°)"
                          aria-label={`Rotate ${def.name}`}
                        >
                          <RotateCw size={8} />
                        </button>
                      )}
                      {/* Resize handle (bottom-right) */}
                      <button
                        type="button"
                        onPointerDown={startResize}
                        className={`absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#6e56cf] shadow-xs transition cursor-nwse-resize ${
                          isSel ? 'opacity-100 scale-100' : 'opacity-0 group-hover/stk:opacity-100 scale-90'
                        }`}
                        title="Drag to resize"
                        aria-label={`Resize ${def.name}`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Floating Preview Zoom Pill */}
              <div className="absolute bottom-2.5 right-2.5 flex items-center gap-0.5 rounded-full border border-[#e5e9ee] bg-white/95 px-1.5 py-0.5 shadow-sm backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                  className="rounded-full p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut size={11} />
                </button>
                <span className="min-w-[34px] text-center text-[10px] font-bold tabular-nums text-slate-700">
                  {Math.round(previewZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                  className="rounded-full p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn size={11} />
                </button>
                {previewZoom !== 1 && (
                  <button
                    type="button"
                    onClick={() => setPreviewZoom(1)}
                    className="rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold text-[#5c4bb8] hover:bg-[#efeafd] cursor-pointer"
                    title="Reset zoom to 100%"
                  >
                    1:1
                  </button>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-[#e5e9ee] gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={groupSlots}
                  onChange={(e) => setGroupSlots(e.target.checked)}
                  className="accent-[#6e56cf] rounded"
                />
                <span>Group collage slots together</span>
              </label>

              <button
                type="button"
                onClick={handleSaveCollage}
                className="py-2 px-4 rounded-xl bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <ImagePlus size={14} />
                <span>{isEditMode ? 'Update Collage' : 'Insert Collage'}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Tabbed Inspector — Style | Photo | Decor (3 cols) */}
          <div className="lg:col-span-3 flex flex-col min-h-0 text-xs">
            {/* Compact 3-tab switch */}
            <div className="px-3 pt-2.5 pb-2 border-b border-[#e5e9ee] flex-shrink-0">
              <div
                role="tablist"
                aria-label="Collage inspector"
                className="grid grid-cols-3 gap-0.5 bg-slate-100 p-0.5 rounded-[10px] border border-[#e5e9ee]"
              >
                {(
                  [
                    { id: 'style', label: 'Style', icon: Sparkles },
                    { id: 'photo', label: `Photo #${selectedSlotIdx + 1}`, icon: SlidersHorizontal },
                    { id: 'decor', label: `Decor${(meta.stickers || []).length > 0 ? ` (${(meta.stickers || []).length})` : ''}`, icon: Palette },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = inspectorTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setInspectorTab(t.id)}
                      className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-[8px] text-[10px] font-bold transition cursor-pointer truncate ${
                        active
                          ? 'bg-white text-[#5c4bb8] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon size={11} className="flex-shrink-0" />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {inspectorTab === 'style' && (
                <>
                  {/* Scope Toggle */}
                  <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-[9px] border border-[#e5e9ee]">
                    <button
                      type="button"
                      onClick={() => setInspectorScope('all')}
                      className={`py-1 rounded-[7px] text-[10px] font-bold transition cursor-pointer ${
                        inspectorScope === 'all'
                          ? 'bg-white text-[#5c4bb8] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Apply to All
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorScope('slot')}
                      className={`py-1 rounded-[7px] text-[10px] font-bold transition cursor-pointer ${
                        inspectorScope === 'slot'
                          ? 'bg-white text-[#5c4bb8] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Slot #{selectedSlotIdx + 1}
                    </button>
                  </div>

                  {/* BorderArt Frame Selector */}
                  <div className="space-y-1.5">
                    <label className="block text-[10.5px] font-bold text-slate-500">
                      BorderArt Frame
                    </label>
                    <ModernSelect
                      ariaLabel="BorderArt frame"
                      value={activeStyleForInspector.borderArt}
                      options={BORDER_ART_SELECT_OPTIONS}
                      onChange={(val) => {
                        const id = val as BorderArtId;
                        const def = COLLAGE_BORDER_ART_OPTIONS.find((b) => b.id === id);
                        updateInspectorStyle({
                          borderArt: id,
                          frameColor: def?.defaultFrameColor || activeStyleForInspector.frameColor,
                          accentColor: def?.defaultAccentColor || activeStyleForInspector.accentColor,
                          frameThickness: def?.defaultThickness ?? 4,
                        });
                      }}
                    />

                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-[9px] border border-[#e5e9ee] cursor-pointer">
                        <ColorInput
                          value={activeStyleForInspector.frameColor}
                          onChange={(e) => updateInspectorStyle({ frameColor: e.target.value })}
                          className="w-4 h-4 rounded border-0 p-0 cursor-pointer"
                          target="fill"
                        />
                        <span className="text-[10px] font-semibold text-slate-600">Frame</span>
                      </label>
                      <label className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-[9px] border border-[#e5e9ee] cursor-pointer">
                        <ColorInput
                          value={activeStyleForInspector.accentColor}
                          onChange={(e) => updateInspectorStyle({ accentColor: e.target.value })}
                          className="w-4 h-4 rounded border-0 p-0 cursor-pointer"
                          target="fill"
                        />
                        <span className="text-[10px] font-semibold text-slate-600">Accent</span>
                      </label>
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                        <span>Border Size</span>
                        <span className="font-mono">{activeStyleForInspector.frameThickness}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={activeStyleForInspector.frameThickness}
                        onPointerDown={checkpointHistory}
                        onChange={(e) =>
                          previewMeta((prev) =>
                            inspectorScope === 'slot'
                              ? {
                                  ...prev,
                                  slots: prev.slots.map((s, i) =>
                                    i === selectedSlotIdx
                                      ? {
                                          ...s,
                                          styleOverride: {
                                            ...s.styleOverride,
                                            frameThickness: Number(e.target.value),
                                          },
                                        }
                                      : s
                                  ),
                                }
                              : {
                                  ...prev,
                                  globalStyle: {
                                    ...prev.globalStyle,
                                    frameThickness: Number(e.target.value),
                                  },
                                }
                          )
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Style Effects */}
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-bold text-slate-500">Style Effect</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'none', label: 'None' },
                          { id: 'sticker', label: 'Sticker' },
                          { id: 'clay', label: 'Clay' },
                          { id: 'cartoon', label: 'Cartoon' },
                          { id: 'retro-film', label: 'Retro' },
                          { id: 'duotone-pop', label: 'Pop' },
                        ] as const
                      ).map((ef) => (
                        <button
                          key={ef.id}
                          type="button"
                          onClick={() => updateInspectorStyle({ effect: ef.id as StyleEffectId })}
                          className={`py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                            activeStyleForInspector.effect === ef.id
                              ? 'bg-[#6e56cf] text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-600 border-[#e5e9ee] hover:bg-slate-100'
                          }`}
                        >
                          {ef.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Slot Mask Shape */}
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-bold text-slate-500">Slot Shape Mask</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(['rounded', 'circle', 'hexagon', 'diamond', 'heart', 'star'] as SlotMaskShape[]).map(
                        (mask) => (
                          <button
                            key={mask}
                            type="button"
                            onClick={() => updateInspectorStyle({ mask })}
                            className={`py-1 rounded-lg text-[10px] font-semibold capitalize border transition cursor-pointer ${
                              activeStyleForInspector.mask === mask
                                ? 'bg-[#efeafd] text-[#5c4bb8] border-[#d3c9f9]'
                                : 'bg-slate-50 text-slate-600 border-[#e5e9ee] hover:bg-slate-100'
                            }`}
                          >
                            {mask}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Global Grid, Size & Tilt Sliders (coalesced undo) */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                        <span>Photo Distance</span>
                        <span className="font-mono">{meta.globalStyle.gap}px</span>
                      </div>
                      <input
                        type="range"
                        min={-16}
                        max={40}
                        value={meta.globalStyle.gap}
                        onPointerDown={checkpointHistory}
                        onChange={(e) =>
                          previewMeta((prev) => ({
                            ...prev,
                            globalStyle: { ...prev.globalStyle, gap: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                        <span>Photo Size</span>
                        <span className="font-mono">{Math.round((meta.globalStyle.slotScale ?? 1) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={125}
                        value={Math.round((meta.globalStyle.slotScale ?? 1) * 100)}
                        onPointerDown={checkpointHistory}
                        onChange={(e) =>
                          previewMeta((prev) => ({
                            ...prev,
                            globalStyle: { ...prev.globalStyle, slotScale: Number(e.target.value) / 100 },
                          }))
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                        <span>Corner Radius</span>
                        <span className="font-mono">{meta.globalStyle.cornerRadius}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={meta.globalStyle.cornerRadius}
                        onPointerDown={checkpointHistory}
                        onChange={(e) =>
                          previewMeta((prev) => ({
                            ...prev,
                            globalStyle: { ...prev.globalStyle, cornerRadius: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>

                    <label className="flex items-center justify-between text-[10.5px] font-semibold text-slate-700 cursor-pointer">
                      <span>Playful Scatter Tilt</span>
                      <input
                        type="checkbox"
                        checked={meta.globalStyle.scatterTilt}
                        onChange={(e) =>
                          commitMeta((prev) => ({
                            ...prev,
                            globalStyle: { ...prev.globalStyle, scatterTilt: e.target.checked },
                          }))
                        }
                        className="accent-[#6e56cf] rounded"
                      />
                    </label>
                  </div>
                </>
              )}

              {inspectorTab === 'photo' && (
                <>
                  {/* Selected Slot Crop & Actions */}
                  <div className="space-y-2 bg-slate-50 p-2.5 rounded-xl border border-[#e5e9ee]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-bold text-slate-700">
                        Slot #{selectedSlotIdx + 1} Crop &amp; Actions
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          activeUploadSlotRef.current = selectedSlotIdx;
                          singleFileRef.current?.click();
                        }}
                        className="text-[10px] font-bold text-[#5c4bb8] hover:underline cursor-pointer"
                      >
                        {selectedSlot.imageUrl ? 'Replace' : 'Upload'}
                      </button>
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] text-slate-500">
                        <span>In-Slot Zoom</span>
                        <span className="font-mono">{Math.round(selectedSlot.zoom * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={250}
                        value={Math.round(selectedSlot.zoom * 100)}
                        onPointerDown={checkpointHistory}
                        onChange={(e) =>
                          previewMeta((prev) => {
                            const nextSlots = [...prev.slots];
                            nextSlots[selectedSlotIdx] = {
                              ...(nextSlots[selectedSlotIdx] || createEmptySlot()),
                              zoom: Number(e.target.value) / 100,
                            };
                            return { ...prev, slots: nextSlots };
                          })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          commitMeta((prev) => {
                            const nextSlots = [...prev.slots];
                            const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                            nextSlots[selectedSlotIdx] = {
                              ...cur,
                              imageRotation: (((cur.imageRotation + 90) % 360) as 0 | 90 | 180 | 270),
                            };
                            return { ...prev, slots: nextSlots };
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-white border border-[#e5e9ee] hover:bg-slate-100 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                        title="Rotate 90° (shortcut: R)"
                      >
                        <RotateCw size={10} /> 90°
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commitMeta((prev) => {
                            const nextSlots = [...prev.slots];
                            const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                            nextSlots[selectedSlotIdx] = { ...cur, flipH: !cur.flipH };
                            return { ...prev, slots: nextSlots };
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-white border border-[#e5e9ee] hover:bg-slate-100 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <CaretsToAxisDashedVertical size={10} /> Flip
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commitMeta((prev) => {
                            const nextSlots = [...prev.slots];
                            const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                            nextSlots[selectedSlotIdx] = { ...cur, zIndexOverride: 15 };
                            return { ...prev, slots: nextSlots };
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-white border border-[#e5e9ee] hover:bg-slate-100 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUpToLine size={10} /> Front
                      </button>
                      {activeLayout.slotCount > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(selectedSlotIdx)}
                          className="px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                          title="Remove this slot and reflow layout"
                        >
                          <Trash2 size={10} /> Remove Slot
                        </button>
                      )}
                      {selectedSlot.styleOverride && (
                        <button
                          type="button"
                          onClick={() =>
                            commitMeta((prev) => {
                              const nextSlots = [...prev.slots];
                              const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                              nextSlots[selectedSlotIdx] = {
                                ...cur,
                                styleOverride: undefined,
                                zIndexOverride: undefined,
                              };
                              return { ...prev, slots: nextSlots };
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold cursor-pointer"
                        >
                          Reset Style
                        </button>
                      )}
                    </div>

                    {activeBorderDef.supportsCaption && (
                      <input
                        type="text"
                        value={selectedSlot.caption || ''}
                        onChange={(e) =>
                          commitMeta((prev) => {
                            const nextSlots = [...prev.slots];
                            nextSlots[selectedSlotIdx] = {
                              ...(nextSlots[selectedSlotIdx] || createEmptySlot()),
                              caption: e.target.value,
                            };
                            return { ...prev, slots: nextSlots };
                          })
                        }
                        placeholder="Polaroid caption..."
                        className="w-full px-2 py-1 rounded-lg border border-[#e5e9ee] bg-white text-[10.5px] outline-none focus:border-[#d3c9f9]"
                      />
                    )}
                  </div>

                  {/* Per-Slot Photo Adjustments (WYSIWYG on canvas & export) */}
                  <div className="space-y-2.5 p-2.5 rounded-xl border border-[#e5e9ee] bg-white">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-bold text-slate-700">
                        Photo Adjustments
                      </span>
                      {((selectedSlot.brightness ?? 100) !== 100 ||
                        (selectedSlot.contrast ?? 100) !== 100 ||
                        (selectedSlot.saturate ?? 100) !== 100 ||
                        (selectedSlot.grayscale ?? 0) > 0 ||
                        (selectedSlot.sepia ?? 0) > 0) && (
                        <button
                          type="button"
                          onClick={() =>
                            commitMeta((prev) => {
                              const nextSlots = [...prev.slots];
                              const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                              nextSlots[selectedSlotIdx] = {
                                ...cur,
                                brightness: undefined,
                                contrast: undefined,
                                saturate: undefined,
                                grayscale: undefined,
                                sepia: undefined,
                              };
                              return { ...prev, slots: nextSlots };
                            })
                          }
                          className="text-[10px] font-semibold text-[#5c4bb8] hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {(
                      [
                        { key: 'brightness', label: 'Brightness', min: 50, max: 160, def: 100 },
                        { key: 'contrast', label: 'Contrast', min: 50, max: 160, def: 100 },
                        { key: 'saturate', label: 'Saturation', min: 0, max: 200, def: 100 },
                      ] as const
                    ).map((ctrl) => {
                      const val = selectedSlot[ctrl.key] ?? ctrl.def;
                      return (
                        <div key={ctrl.key}>
                          <div className="flex justify-between text-[10px] text-slate-600">
                            <span>{ctrl.label}</span>
                            <span className="font-mono">{val}%</span>
                          </div>
                          <input
                            type="range"
                            min={ctrl.min}
                            max={ctrl.max}
                            value={val}
                            onPointerDown={checkpointHistory}
                            onChange={(e) =>
                              previewMeta((prev) => {
                                const nextSlots = [...prev.slots];
                                const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                                nextSlots[selectedSlotIdx] = {
                                  ...cur,
                                  [ctrl.key]: Number(e.target.value),
                                };
                                return { ...prev, slots: nextSlots };
                              })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                      );
                    })}

                    <div className="grid grid-cols-2 gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          commitMeta((prev) => {
                            const nextSlots = [...prev.slots];
                            const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                            nextSlots[selectedSlotIdx] = {
                              ...cur,
                              grayscale: (cur.grayscale ?? 0) > 0 ? 0 : 100,
                            };
                            return { ...prev, slots: nextSlots };
                          })
                        }
                        className={`py-1 rounded-lg border text-[10px] font-bold transition cursor-pointer ${
                          (selectedSlot.grayscale ?? 0) > 0
                            ? 'bg-slate-800 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-[#e5e9ee] hover:bg-slate-100'
                        }`}
                      >
                        B&amp;W
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commitMeta((prev) => {
                            const nextSlots = [...prev.slots];
                            const cur = nextSlots[selectedSlotIdx] || createEmptySlot();
                            nextSlots[selectedSlotIdx] = {
                              ...cur,
                              sepia: (cur.sepia ?? 0) > 0 ? 0 : 75,
                            };
                            return { ...prev, slots: nextSlots };
                          })
                        }
                        className={`py-1 rounded-lg border text-[10px] font-bold transition cursor-pointer ${
                          (selectedSlot.sepia ?? 0) > 0
                            ? 'bg-amber-700 text-white border-amber-800'
                            : 'bg-slate-50 text-slate-600 border-[#e5e9ee] hover:bg-slate-100'
                        }`}
                      >
                        Sepia
                      </button>
                    </div>
                  </div>

                  <p className="text-[10px] leading-snug text-slate-400 px-0.5">
                    Tips: drag inside a photo to pan · <kbd className="rounded border border-slate-200 bg-slate-50 px-1">Arrows</kbd> nudge · <kbd className="rounded border border-slate-200 bg-slate-50 px-1">R</kbd> rotate · <kbd className="rounded border border-slate-200 bg-slate-50 px-1">Del</kbd> clear.
                  </p>
                </>
              )}

              {inspectorTab === 'decor' && (
                <>
                  {/* Collage Backdrop Matte */}
                  <div className="space-y-1.5">
                    <label className="block text-[10.5px] font-bold text-slate-500">
                      Backdrop Matte Card
                    </label>
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 min-w-0">
                        <ModernSelect
                          ariaLabel="Backdrop matte type"
                          value={meta.backdrop.type}
                          options={BACKDROP_SELECT_OPTIONS}
                          onChange={(val) =>
                            commitMeta((prev) => ({
                              ...prev,
                              backdrop: {
                                ...prev.backdrop,
                                type: val as CollageBackdropType,
                              },
                            }))
                          }
                        />
                      </div>
                      {meta.backdrop.type !== 'none' && (
                        <ColorInput
                          value={meta.backdrop.color}
                          onChange={(e) =>
                            commitMeta((prev) => ({
                              ...prev,
                              backdrop: { ...prev.backdrop, color: e.target.value },
                            }))
                          }
                          className="w-7 h-7 rounded-lg border border-[#e5e9ee] p-0 cursor-pointer flex-shrink-0"
                          target="text"
                        />
                      )}
                    </div>
                    {meta.backdrop.type === 'pastel-gradient' && (
                      <div>
                        <span className="block text-[9.5px] font-semibold text-slate-500 mb-1">
                          Gradient Swatches
                        </span>
                        <div className="grid grid-cols-6 gap-1">
                          {GRADIENT_SWATCHES.map((sw) => {
                            const isSel =
                              meta.backdrop.color === sw.color1 &&
                              meta.backdrop.gradientColor2 === sw.color2;
                            return (
                              <button
                                key={sw.id}
                                type="button"
                                title={sw.name}
                                onClick={() =>
                                  commitMeta((prev) => ({
                                    ...prev,
                                    backdrop: {
                                      ...prev.backdrop,
                                      color: sw.color1,
                                      gradientColor2: sw.color2,
                                      gradientAngle: sw.angle,
                                    },
                                  }))
                                }
                                className={`h-5 rounded-md border transition cursor-pointer ${
                                  isSel
                                    ? 'border-indigo-600 ring-1 ring-[#6e56cf]/40 scale-105'
                                    : 'border-[#e5e9ee] hover:scale-105'
                                }`}
                                style={{
                                  backgroundImage: buildLinearGradientCss(sw.color1, sw.color2, sw.angle),
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {meta.backdrop.type !== 'none' && (
                      <>
                        <div className="flex items-center gap-1.5">
                          <div className="flex-1 min-w-0">
                            <ModernSelect
                              ariaLabel="Backdrop pattern overlay"
                              value={meta.backdrop.patternType || 'none'}
                              options={PATTERN_SELECT_OPTIONS}
                              onChange={(val) =>
                                commitMeta((prev) => ({
                                  ...prev,
                                  backdrop: {
                                    ...prev.backdrop,
                                    patternType: val as BackgroundPatternType,
                                  },
                                }))
                              }
                            />
                          </div>
                          {meta.backdrop.patternType && meta.backdrop.patternType !== 'none' && (
                            <ColorInput
                              value={meta.backdrop.patternColor || '#4f46e5'}
                              onChange={(e) =>
                                commitMeta((prev) => ({
                                  ...prev,
                                  backdrop: { ...prev.backdrop, patternColor: e.target.value },
                                }))
                              }
                              className="w-7 h-7 rounded-lg border border-[#e5e9ee] p-0 cursor-pointer flex-shrink-0"
                              title="Pattern Ink Color"
                              target="fill"
                            />
                          )}
                        </div>
                        <div>
                          <div className="flex justify-between text-[9.5px] text-slate-500">
                            <span>Matte Padding</span>
                            <span className="font-mono">{meta.backdrop.padding}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={40}
                            value={meta.backdrop.padding}
                            onPointerDown={checkpointHistory}
                            onChange={(e) =>
                              previewMeta((prev) => ({
                                ...prev,
                                backdrop: { ...prev.backdrop, padding: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                        <label className="flex items-center justify-between text-[10px] font-semibold text-[#5c4bb8] bg-[#efeafd] px-2 py-1.5 rounded-xl border border-[#d3c9f9]/70 cursor-pointer">
                          <span>Cover document page background</span>
                          <input
                            type="checkbox"
                            checked={Boolean(meta.coverDocumentBackground)}
                            onChange={(e) =>
                              commitMeta((prev) => ({
                                ...prev,
                                coverDocumentBackground: e.target.checked,
                              }))
                            }
                            className="accent-[#6e56cf] rounded"
                          />
                        </label>
                      </>
                    )}
                  </div>

                  {/* Selected Sticker Controls (size, rotate, duplicate, order, delete) */}
                  {(() => {
                    const selSticker = selectedStickerId
                      ? (meta.stickers || []).find((s) => s.id === selectedStickerId)
                      : undefined;
                    const selDef = selSticker ? getStickerById(selSticker.stickerId) : undefined;
                    if (!selSticker || !selDef) return null;
                    return (
                      <div className="space-y-2 rounded-xl border border-[#d3c9f9] bg-[#faf8ff] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <img
                              src={selDef.thumbSrc ?? selDef.dataUri}
                              alt=""
                              className="h-6 w-6 flex-shrink-0 object-contain"
                            />
                            <span className="truncate text-[10.5px] font-bold text-slate-800">
                              {selDef.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedStickerId(null)}
                            className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
                            title="Deselect sticker"
                            aria-label="Deselect sticker"
                          >
                            <X size={11} />
                          </button>
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] text-slate-600">
                            <span>Size</span>
                            <span className="font-mono">{selSticker.size}px</span>
                          </div>
                          <input
                            type="range"
                            min={24}
                            max={220}
                            value={selSticker.size}
                            onPointerDown={checkpointHistory}
                            onChange={(e) =>
                              previewMeta((prev) => ({
                                ...prev,
                                stickers: (prev.stickers || []).map((s) =>
                                  s.id === selSticker.id ? { ...s, size: Number(e.target.value) } : s
                                ),
                              }))
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] text-slate-600">
                            <span>Rotation</span>
                            <span className="font-mono">{selSticker.rotation}°</span>
                          </div>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            value={selSticker.rotation}
                            onPointerDown={checkpointHistory}
                            onChange={(e) =>
                              previewMeta((prev) => ({
                                ...prev,
                                stickers: (prev.stickers || []).map((s) =>
                                  s.id === selSticker.id ? { ...s, rotation: Number(e.target.value) } : s
                                ),
                              }))
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>

                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const dupId = `col-stk-${Date.now()}-${(meta.stickers || []).length}`;
                              commitMeta((prev) => ({
                                ...prev,
                                stickers: [
                                  ...(prev.stickers || []),
                                  {
                                    ...selSticker,
                                    id: dupId,
                                    x: Math.min(0.9, selSticker.x + 0.05),
                                    y: Math.min(0.9, selSticker.y + 0.05),
                                  },
                                ],
                              }));
                              setSelectedStickerId(dupId);
                            }}
                            className="flex items-center gap-1 rounded-lg border border-[#e5e9ee] bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Copy size={10} /> Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              commitMeta((prev) => {
                                const list = prev.stickers || [];
                                const cur = list.find((s) => s.id === selSticker.id);
                                if (!cur) return prev;
                                return {
                                  ...prev,
                                  stickers: [...list.filter((s) => s.id !== selSticker.id), cur],
                                };
                              })
                            }
                            className="flex items-center gap-1 rounded-lg border border-[#e5e9ee] bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            title="Bring sticker to front"
                          >
                            <ArrowUpToLine size={10} /> Front
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              commitMeta((prev) => {
                                const list = prev.stickers || [];
                                const cur = list.find((s) => s.id === selSticker.id);
                                if (!cur) return prev;
                                return {
                                  ...prev,
                                  stickers: [cur, ...list.filter((s) => s.id !== selSticker.id)],
                                };
                              })
                            }
                            className="flex items-center gap-1 rounded-lg border border-[#e5e9ee] bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            title="Send sticker to back"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              commitMeta((prev) => ({
                                ...prev,
                                stickers: (prev.stickers || []).filter((s) => s.id !== selSticker.id),
                              }));
                              setSelectedStickerId(null);
                            }}
                            className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 size={10} /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Collage & Vibe Stickers */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <label className="text-[10.5px] font-bold text-slate-500">
                        Stickers ({(meta.stickers || []).length} placed)
                      </label>
                      {(meta.stickers || []).length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            commitMeta((prev) => ({ ...prev, stickers: [] }));
                            setSelectedStickerId(null);
                          }}
                          className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <ModernSelect
                        ariaLabel="Filter stickers by category"
                        value={stickerCategory}
                        options={stickerCategoryOptions}
                        onChange={(val) => setStickerCategory(val as 'all' | StickerCategory)}
                      />
                      <label className="relative block min-w-0">
                        <Search
                          size={11}
                          className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          value={stickerQuery}
                          onChange={(e) => setStickerQuery(e.target.value)}
                          placeholder="Search…"
                          className="h-7 w-full rounded-[9px] border border-line-soft bg-surface-sunken/70 pl-6 pr-6 text-[10.5px] text-ink placeholder:text-ink-placeholder transition focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
                        />
                        {stickerQuery && (
                          <button
                            type="button"
                            onClick={() => setStickerQuery('')}
                            aria-label="Clear sticker search"
                            className="absolute right-1.5 top-1/2 flex h-3.5 w-3.5 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                          >
                            <X size={9} />
                          </button>
                        )}
                      </label>
                    </div>

                    {filteredStickers.length === 0 ? (
                      <p className="py-4 text-center text-[10px] text-slate-400">
                        No stickers match &ldquo;{stickerQuery}&rdquo;.
                      </p>
                    ) : (
                      <div className="grid grid-cols-6 gap-1 max-h-[260px] overflow-y-auto pr-0.5">
                        {filteredStickers.map((stk) => (
                          <button
                            key={stk.id}
                            type="button"
                            title={`Add ${stk.name}`}
                            onClick={() => {
                              const newId = `col-stk-${Date.now()}-${(meta.stickers || []).length}`;
                              commitMeta((prev) => {
                                const existing = prev.stickers || [];
                                const anchors = [
                                  { x: 0.03, y: 0.03, rotation: -10 },
                                  { x: 0.82, y: 0.82, rotation: 8 },
                                  { x: 0.82, y: 0.04, rotation: 12 },
                                  { x: 0.04, y: 0.82, rotation: -8 },
                                  { x: 0.44, y: 0.02, rotation: 4 },
                                  { x: 0.44, y: 0.82, rotation: -5 },
                                ];
                                const pos = anchors[existing.length % anchors.length];
                                return {
                                  ...prev,
                                  stickers: [
                                    ...existing,
                                    {
                                      id: newId,
                                      stickerId: stk.id,
                                      x: pos.x,
                                      y: pos.y,
                                      size: 56,
                                      rotation: pos.rotation,
                                    },
                                  ],
                                };
                              });
                              setSelectedStickerId(newId);
                            }}
                            className="p-1 rounded-lg border border-[#e5e9ee] bg-white hover:border-amber-400 hover:bg-amber-50/40 transition cursor-pointer flex items-center justify-center"
                          >
                            <img
                              src={stk.thumbSrc ?? stk.dataUri}
                              alt={stk.name}
                              loading="lazy"
                              className="w-6 h-6 object-contain"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="text-[9.5px] text-slate-400">
                      Click a sticker to place it, then drag to move, resize, or rotate on the collage.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
