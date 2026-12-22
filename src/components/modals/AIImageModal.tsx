/**
 * Create — the studio, rebuilt around one bar and one gallery.
 *
 * What it used to be: a three-column form (prompt + engine + style on the left, a preview in the middle, a prompt
 * library strip on the right) with a second tab for a workflow that could not work — every provider worth offering
 * refuses to be framed, so that tab's main control could only ever say why its column was empty.
 *
 * What it is now: the idea is typed into one bar, the three decisions that shape it live on that bar, and the body is
 * the artwork — 28 curated ideas with pictures, and everything made this session beside them. The things that only
 * one engine can honour (the palette, the motif, the seed, the grain) moved into Options, where they can be labelled
 * as such instead of sitting in the main flow pretending to be universal.
 *
 * Two rules survived the rewrite because they were right:
 *
 *   1. An imported picture is never described as generated. `source: 'imported'` drives its label everywhere.
 *   2. Everything the modal inserts goes through `addImage` with real geometry, so an inserted picture is an ordinary
 *      element the teacher can move, restyle and delete like any other.
 *
 * The card is a fixed height, and that is deliberate. Explore ideas and My images are two views of the same body, but
 * the two bodies were never the same height: the gallery fills four columns of masonry and My images — on a first
 * visit — is an empty state. Switching tabs resized the whole dialog, which is a jarring thing to do to a surface that
 * is supposed to feel like one place, and it moved the tab row and the bar under the pointer mid-click. A body that
 * always occupies the same box makes the switch a swap of contents rather than a resize of the window.
 */
import React, { useEffect, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import {
  AI_ART_STYLES,
  ASPECT_RATIOS,
  type AICloudModel,
  type AICreationType,
  type AIEngineMode,
  type AIAspectRatio,
  type AIArtStyle,
  type AIArtStyleSpec,
  type GeneratedImageResult,
  ensurePuterReady,
  fileToGeneratedImage,
  generateHybridAIImage,
  imageFileFromClipboard,
  normaliseCloudModel,
  prepareImageForInsert,
} from '../../utils/aiImageGenerator';
import { composePrompt, type AIStrength } from '../../utils/aiPromptBuilder';
import { COLOR_SCHEMES } from '../../constants/colorSchemes';
import { PROMPT_LIBRARY, type PromptLibraryEntry } from '../../constants/promptLibrary';
import {
  LOOK_IMPLIES_KIND,
  clampVariation,
  variationSeedOffsets,
} from '../../constants/studioBarOptions';
import { layoutStickerRow } from '../../utils/studioInsertLayout';
import { removeImageBackground } from '../../utils/bgRemoval';
import { X, Info, SlidersHorizontal, HelpCircle, Wand2 } from 'lucide-react';
import { PromptBar } from './aiStudio/PromptBar';
import { IdeaGallery } from './aiStudio/IdeaGallery';
import { MyImages } from './aiStudio/MyImages';
import { ResultTray } from './aiStudio/ResultTray';
import { OptionsSheet } from './aiStudio/OptionsSheet';
import { GuideGate } from '../common/ToolGuide';
import { TOOL_GUIDES } from '../../constants/toolGuides';
import { isAGuideOpen } from '../../utils/toolGuides';

const HISTORY_LIMIT = 24;

export const AIImageModal: React.FC = () => {
  const {
    isAIImageModalOpen,
    setIsAIImageModalOpen,
    setIsBackdropStudioOpen,
    addImage,
    activePage,
    applyImageBackdrop,
    project,
    aiRestyleRequest,
    clearAIRestyleRequest,
  } = usePublisher();

  /**
   * The door between the two tools. Closing this dialog first is deliberate: Backdrop Studio is a modal too, and two
   * `z-50` overlays with independent Escape listeners is how a reader ends up pressing Escape three times to get back
   * to their page.
   */
  const openBackdropStudio = () => {
    setIsAIImageModalOpen(false);
    setIsBackdropStudioOpen(true);
  };

  /* ── what to draw ─────────────────────────────────────────────────────────────────────── */
  const [prompt, setPrompt] = useState(
    'A cheerful reading corner for a primary school library, warm afternoon light'
  );
  const [creationType, setCreationType] = useState<AICreationType>('photo');
  const [ratioId, setRatioId] = useState<AIAspectRatio>('1:1');
  const [artStyle, setArtStyle] = useState<AIArtStyle>('bold-vector');
  /** 1, 3 or 5. Clamped by the engine, never by trust. */
  const [variation, setVariation] = useState<number>(1);

  /* ── which engine answers ─────────────────────────────────────────────────────────────── */
  const [engineMode, setEngineMode] = useState<AIEngineMode>('hybrid');
  const [cloudModel, setCloudModel] = useState<AICloudModel>(() => {
    try {
      return normaliseCloudModel(localStorage.getItem('studiopress_cloud_model'));
    } catch {
      return 'puter';
    }
  });
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem('studiopress_gemini_api_key') || '';
    } catch {
      return '';
    }
  });

  /* ── how one take differs from the next ───────────────────────────────────────────────── */
  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 999999));
  const [negativePrompt, setNegativePrompt] = useState('blurry, watermark, distorted text, cropped');
  const [styleStrength, setStyleStrength] = useState<AIStrength>('medium');
  const [useDocumentColours, setUseDocumentColours] = useState(false);
  const [referenceSrc, setReferenceSrc] = useState<string | null>(null);

  // "Restyle this picture" hands a picture here from its panel. It becomes the style reference
  // and seeds the prompt, then the request is cleared so closing and reopening starts fresh.
  useEffect(() => {
    if (!isAIImageModalOpen || !aiRestyleRequest) return;
    setReferenceSrc(aiRestyleRequest.src);
    setPrompt(
      `Restyle this picture: ${aiRestyleRequest.prompt?.trim() || 'same subject, fresh style'}`
    );
    clearAIRestyleRequest();
  }, [isAIImageModalOpen, aiRestyleRequest, clearAIRestyleRequest]);

  const docScheme = COLOR_SCHEMES.find((s) => s.id === project.colorScheme) ?? COLOR_SCHEMES[0];
  const colourHints = [docScheme.primary, docScheme.secondary, docScheme.accent];

  const handleReferenceFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setReferenceSrc(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  // Gemini is the only engine here that receives the picture itself. Other engines get text only, so the
  // reference clause is added only when the picture actually travels with the request.
  const referenceActive = Boolean(referenceSrc) && cloudModel === 'gemini';

  /* ── the surface ──────────────────────────────────────────────────────────────────────── */
  const [activeTab, setActiveTab] = useState<'explore' | 'mine'>('explore');
  /**
   * Bumped by the header's "?", which reopens the guide even after "don't show this again" — without it that
   * checkbox is a one-way door. Same pattern as `TarpapelModal`.
   */
  const [guideRequest, setGuideRequest] = useState(0);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  /* ── results ──────────────────────────────────────────────────────────────────────────── */
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [batchShortfall, setBatchShortfall] = useState<string | null>(null);
  const [currentBatch, setCurrentBatch] = useState<GeneratedImageResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [currentResult, setCurrentResult] = useState<GeneratedImageResult | null>(null);
  const [history, setHistory] = useState<GeneratedImageResult[]>([]);
  const [insertAllBusy, setInsertAllBusy] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  /* ── imports ──────────────────────────────────────────────────────────────────────────── */
  const [isImporting, setIsImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  /* ── the library's clipboard badge ────────────────────────────────────────────────────── */
  const [libraryFeedback, setLibraryFeedback] = useState<{ id: string; text: string } | null>(null);

  const selectedRatio = ASPECT_RATIOS.find((r) => r.id === ratioId) || ASPECT_RATIOS[0];

  /* ── the shell's height ───────────────────────────────────────────────────────────────── */

  /**
   * How much room the dock is taking.
   *
   * The dock is pinned to the bottom of the body and floats over the gallery, so the gallery needs a matching bottom
   * pad or its last row can never be scrolled into view. Measured rather than guessed, because the batch size changes
   * the dock's text and a wide one wraps.
   *
   * `offsetHeight` is a *layout* measurement, which is exactly the space the pad has to occupy — both `padding-bottom`
   * and `offsetHeight` are scaled by `html { zoom }` and by nothing else, so the two cancel and the pad is right at
   * 100 %, 110 % and 125 %. A `getBoundingClientRect()` here would have been in visual pixels and over-padded by the
   * scale factor.
   */
  const [dockHeight, setDockHeight] = useState(0);
  const dockRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = dockRef.current;
    if (!el || !currentResult) {
      setDockHeight(0);
      return undefined;
    }
    const measure = () => setDockHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [currentResult, currentBatch.length, batchShortfall]);

  /**
   * The exact string the selected engine will receive.
   *
   * One composer, used by both the generators and the "What gets sent" receipt — so the receipt cannot drift from the
   * thing it claims to describe. The negative prompt is always included now; it used to hide behind a toggle, which
   * meant two people looking at the same studio could be sending different prompts.
   */
  const composed = composePrompt({
    prompt,
    creationType,
    style: artStyle,
    ratio: selectedRatio,
    negativePrompt,
    styleStrength,
    useDocumentColours,
    colourHints,
    referenceStyle: referenceActive,
  });

  /* ── engine, look and variation handlers (the clamps live here, not in effects) ───────── */

  const handleEngineChange = (mode: AIEngineMode) => {
    setEngineMode(mode);
    // Same render, so there is no frame in which a cloud engine is paired with a five-image batch.
    setVariation((v) => clampVariation(v, mode));
  };

  const handleArtStyleChange = (style: AIArtStyle) => {
    setArtStyle(style);
    const implied = LOOK_IMPLIES_KIND[style];
    if (implied) setCreationType(implied);
  };

  const handleCloudModelChange = (model: AICloudModel) => {
    setCloudModel(model);
    try {
      localStorage.setItem('studiopress_cloud_model', model);
    } catch {
      // Private mode: the choice works for this session only.
    }
  };

  const handleGeminiKeyChange = (key: string) => {
    setGeminiApiKey(key);
    try {
      if (key.trim()) localStorage.setItem('studiopress_gemini_api_key', key.trim());
      else localStorage.removeItem('studiopress_gemini_api_key');
    } catch {
      // ignore
    }
  };

  /* ── imports ──────────────────────────────────────────────────────────────────────────── */

  const importImageFile = async (file: File) => {
    setIsImporting(true);
    setImportError(null);
    try {
      const { dataUrl, width, height } = await fileToGeneratedImage(file);
      const imported: GeneratedImageResult = {
        dataUrl,
        source: 'imported',
        modelLabel: 'Imported',
        width,
        height,
        seed: Math.floor(Math.random() * 999999),
        prompt: prompt.trim() || 'Imported picture',
      };
      setCurrentResult(imported);
      setCurrentBatch([imported]);
      setSelectedIndex(0);
      setBatchShortfall(null);
      setActiveTab('mine');
      setHistory((prev) => [imported, ...prev].slice(0, HISTORY_LIMIT));
      setImportNotice(
        file.type === 'image/png'
          ? 'Picture ready — insert it below, or paste another to replace it.'
          : 'Picture ready — insert it below.'
      );
      window.setTimeout(() => setImportNotice(null), 4000);
    } catch {
      setImportError(
        'That file could not be read as an image. Try copying the picture itself rather than a link to it.'
      );
    } finally {
      setIsImporting(false);
    }
  };

  /** The newest import handler, so the once-attached paste listener never closes over stale state. */
  const importRef = useRef<(file: File) => void>(() => undefined);
  useEffect(() => {
    importRef.current = (file: File) => {
      void importImageFile(file);
    };
  });

  /**
   * Paste an image anywhere in the studio.
   *
   * A paste with no image is left alone so text still lands in the prompt box. This used to be scoped to the removed
   * own-AI tab; it now belongs to the studio as a whole, because "make it elsewhere, bring it here" is a thing that
   * still happens even without a prompt dock to shape it in.
   */
  useEffect(() => {
    if (!isAIImageModalOpen) return undefined;
    const onPaste = (event: ClipboardEvent) => {
      const file = imageFileFromClipboard(event.clipboardData);
      if (!file) return;
      event.preventDefault();
      void importRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isAIImageModalOpen]);

  /**
   * Escape closes the studio — and only the studio.
   *
   * With the backdrop click gone, a keyboard exit has to exist, because a dialog that can only be dismissed with a
   * mouse is worse than one that can be dismissed by accident. It is bound while a menu is not open, though: the bar's
   * popovers and the Options sheet stop the same key as it bubbles, so the first Escape closes the picker and the
   * second closes the studio.
   */
  useEffect(() => {
    if (!isAIImageModalOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      /*
       * Three conditions, and the third is the one worth explaining.
       *
       * `!isAGuideOpen()` is not defensive padding — it is the same guard Tarpapel carries, for the same reason: two
       * listeners on `window` can both answer one Escape, and "which one is first" is decided by phase and then by
       * registration order, neither of which is written down anywhere the next editor will look. The guide holds the
       * claim while it is up (`setGuideOpen`), so a tool that stands down on that claim cannot close behind a guide
       * the reader is still reading.
       *
       * What keeps it honest is that the check is *reachable*. In a capture-phase listener it would be the guard that
       * matters, because registration order can put this listener first; here, on bubble, the guide's
       * `stopImmediatePropagation()` means the key usually never arrives and the guard is a second line rather than
       * the first. Moving this listener into capture — the obvious tidy-up, since three of its siblings are there —
       * is exactly what would make the guard load-bearing, so the comment is here to stop that edit being made blind.
       */
      if (event.key === 'Escape' && !event.defaultPrevented && !isAGuideOpen()) {
        setIsAIImageModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAIImageModalOpen, setIsAIImageModalOpen]);

  /* ── generation ──────────────────────────────────────────────────────────────────────── */

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    setIsGenerating(false);
  };

  const handleGenerate = async (override?: { prompt?: string; seed?: number }) => {
    const cleanPrompt = (override?.prompt ?? prompt).trim();
    if (!cleanPrompt || isGenerating) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setErrorMsg(null);
    setBatchShortfall(null);

    try {
      // One sign-in for the whole batch: a five-image fan-out must not open five popups.
      if (cloudModel !== 'gemini') {
        await ensurePuterReady();
      }

      const baseSeed = override?.seed ?? seed;
      const seeds = variationSeedOffsets(variation).map((offset) => baseSeed + offset);
      const settled = await Promise.allSettled(
        seeds.map((s) =>
          generateHybridAIImage(cleanPrompt, {
            mode: engineMode,
            cloudModel,
            creationType,
            negativePrompt,
            ratio: selectedRatio,
            style: artStyle,
            seed: s,
            geminiApiKey,
            signal: controller.signal,
            styleStrength,
            useDocumentColours,
            colourHints,
            referenceStyle: referenceActive,
            referenceImage: referenceActive ? referenceSrc ?? undefined : undefined,
          })
        )
      );

      const ok = settled
        .filter((r): r is PromiseFulfilledResult<GeneratedImageResult> => r.status === 'fulfilled')
        .map((r) => r.value);
      const failed = settled.length - ok.length;

      if (ok.length === 0) {
        const reason =
          settled.find((r): r is PromiseRejectedResult => r.status === 'rejected')?.reason ??
          new Error('Error');
        throw reason;
      }

      setCurrentBatch(ok);
      setSelectedIndex(0);
      setCurrentResult(ok[0]);
      setHistory((prev) => [...ok, ...prev].slice(0, HISTORY_LIMIT));
      if (failed > 0) {
        setBatchShortfall(
          `${failed} of ${settled.length} didn't come back — the ones that did are below. Try again for the rest.`
        );
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : 'Error';
      if (code === 'Generation cancelled') {
        setErrorMsg('Generation cancelled.');
      } else {
        setErrorMsg(
          /*
           * Every one of these used to end "switch to Offline Art" — advice for a switch that no longer exists here.
           * The local engine has a tool of its own now, so the way out is named: Backdrop Studio, in Tools. The
           * buttons under this message carry it, because a sentence is not a door.
           */
          code === 'OFFLINE'
            ? "You're offline. Backdrop Studio draws grounds and patterns in this browser, with no connection at all."
            : code === 'AUTH_CANCELLED'
              ? 'Puter sign-in was cancelled. Sign in once to use Cloud AI, or try Backdrop Studio for offline art.'
              : code === 'PUTER_TIMEOUT' || code === 'PUTER_UNAVAILABLE'
                ? 'Puter could not be reached — its script was blocked or is down. Backdrop Studio still works offline.'
                : code === 'PUTER_IMAGE_LOAD_FAILED' || code === 'PUTER_EMPTY_RESPONSE'
                  ? 'Puter answered without an image. Try again, or use Backdrop Studio for offline art.'
                  : code === 'Request timed out'
                    ? 'Cloud AI took too long. Try again, or use Backdrop Studio for offline art.'
                    : code === 'REFERENCE_UNREADABLE'
                      ? 'The style reference picture could not be read. Remove it or pick another picture, then try again.'
                      : code
        );
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  /* ── the selected take ──────────────────────────────────────────────────────────────── */

  const selectTake = (index: number) => {
    const next = currentBatch[index];
    if (!next) return;
    setSelectedIndex(index);
    setCurrentResult(next);
  };

  const handleTogglePreviewBgRemoval = async () => {
    if (!currentResult) return;
    if (currentResult.bgRemoved && currentResult.originalDataUrl) {
      const restored: GeneratedImageResult = {
        ...currentResult,
        dataUrl: currentResult.originalDataUrl,
        originalDataUrl: undefined,
        bgRemoved: false,
      };
      setCurrentResult(restored);
      setCurrentBatch((b) =>
        b.map((item, i) => (i === selectedIndex ? restored : item))
      );
      return;
    }

    setIsRemovingBg(true);
    try {
      const cleaned = await removeImageBackground(currentResult.dataUrl, {
        mode: 'flood',
        targetColor: 'auto',
        tolerance: 30,
        feather: 1,
      });
      const updated: GeneratedImageResult = {
        ...currentResult,
        originalDataUrl: currentResult.dataUrl,
        dataUrl: cleaned,
        bgRemoved: true,
      };
      setCurrentResult(updated);
      setCurrentBatch((b) => b.map((item, i) => (i === selectedIndex ? updated : item)));
    } finally {
      setIsRemovingBg(false);
    }
  };

  /* ── inserting ──────────────────────────────────────────────────────────────────────── */

  const computeInsertSize = () => {
    const maxW = Math.max(160, activePage.width - 80);
    const ratioScale = Math.min(1, maxW / selectedRatio.insertWidth);
    return {
      width: Math.round(selectedRatio.insertWidth * ratioScale),
      height: Math.round(selectedRatio.insertHeight * ratioScale),
    };
  };

  const handleInsert = async (asSticker = false) => {
    if (!currentResult?.dataUrl) return;
    const keepsAlpha = asSticker || Boolean(currentResult.bgRemoved);
    const src = await prepareImageForInsert(currentResult.dataUrl, keepsAlpha);
    const { width, height } = computeInsertSize();
    const w = asSticker ? Math.min(200, width) : width;
    const h = asSticker ? Math.min(200, height) : height;

    addImage(src, {
      name: `${asSticker ? 'Sticker' : 'AI Art'}: ${currentResult.prompt.slice(0, 22)}`,
      width: w,
      height: h,
      x: Math.round((activePage.width - w) / 2),
      y: Math.round((activePage.height - h) / 2),
      objectFit: asSticker || currentResult.bgRemoved ? 'contain' : 'cover',
      borderWidth: 0,
      ...(asSticker
        ? {
            effectPreset: 'sticker' as const,
            isSticker: true,
            stickerOutlineColor: '#ffffff',
            stickerOutlineWidth: 5,
            stickerFinish: 'matte' as const,
          }
        : {}),
    });
    setIsAIImageModalOpen(false);
  };

  /**
   * The batch, placed as a set.
   *
   * Geometry comes from `layoutStickerRow`, which fits the row to the page and wraps rather than shrinking past a
   * readable size. The images are prepared one at a time — five canvas re-encodes in parallel would spike memory for
   * no gain — and the button says which one it is on rather than spinning.
   */
  const layout = layoutStickerRow({
    pageWidth: activePage.width,
    pageHeight: activePage.height,
    marginLeft: activePage.margins.left,
    marginRight: activePage.margins.right,
    marginTop: activePage.margins.top,
    marginBottom: activePage.margins.bottom,
    count: currentBatch.length,
  });

  const handleInsertAll = async () => {
    if (currentBatch.length < 2 || !layout.fits) return;
    setInsertAllBusy(`Adding 1 of ${currentBatch.length}…`);
    try {
      for (let i = 0; i < currentBatch.length; i += 1) {
        setInsertAllBusy(`Adding ${i + 1} of ${currentBatch.length}…`);
        const item = currentBatch[i];
        const src = await prepareImageForInsert(item.dataUrl, true);
        const slot = layout.slots[i];
        addImage(src, {
          name: `Sticker ${i + 1}: ${item.prompt.slice(0, 18)}`,
          width: slot.size,
          height: slot.size,
          x: slot.x,
          y: slot.y,
          objectFit: 'contain',
          borderWidth: 0,
          effectPreset: 'sticker' as const,
          isSticker: true,
          stickerOutlineColor: '#ffffff',
          stickerOutlineWidth: 5,
          stickerFinish: 'matte' as const,
        });
      }
      setIsAIImageModalOpen(false);
    } finally {
      setInsertAllBusy(null);
    }
  };

  /**
   * `Set BG` — the same path Backdrop Studio's Apply uses, which is why it is one call and not eight fields.
   *
   * It used to write the element here by hand, and the hand-written version had three faults the helper fixes:
   * the backdrop arrived unlocked (one stray drag and the ground moves), a second press stacked a second full-page
   * bitmap behind the first instead of replacing it, and nothing tagged it as a backdrop so the replace path had no
   * way to find it later. Reaching for the shared helper means the two doors cannot drift.
   */
  const handleSetAsBackground = async () => {
    if (!currentResult?.dataUrl) return;
    const src = await prepareImageForInsert(currentResult.dataUrl, false);
    applyImageBackdrop({
      src,
      name: `Page Background — ${currentResult.prompt.slice(0, 24)}`,
      scope: 'active',
      locked: true,
    });
    setIsAIImageModalOpen(false);
  };

  const handleDownload = () => {
    if (!currentResult?.dataUrl) return;
    const link = document.createElement('a');
    link.href = currentResult.dataUrl;
    link.download = `publisher-ai-${currentResult.seed}.png`;
    link.click();
  };

  /* ── the library ────────────────────────────────────────────────────────────────────── */

  /**
   * Load a curated idea into the bar.
   *
   * The prompt goes into the same state the textarea reads, and `creationType`/`artStyle` are only touched when the
   * entry names them — a sticker prompt that quietly left the studio in Photo mode would produce a photograph of a
   * sticker, while a prompt with no opinion must not undo a look the teacher already chose.
   */
  const handleUsePrompt = (entry: PromptLibraryEntry) => {
    setPrompt(entry.prompt);
    if (entry.creationType) setCreationType(entry.creationType);
    if (entry.artStyle) setArtStyle(entry.artStyle);
    setErrorMsg(null);
    setActiveTab('explore');
    void navigator.clipboard?.writeText(entry.prompt).then(
      () => {
        setLibraryFeedback({ id: entry.id, text: 'Copied' });
        window.setTimeout(
          () => setLibraryFeedback((c) => (c?.id === entry.id ? null : c)),
          1800
        );
      },
      () => setLibraryFeedback({ id: entry.id, text: 'Loaded' })
    );
  };

  if (!isAIImageModalOpen) return null;

  const styleSpec: AIArtStyleSpec =
    AI_ART_STYLES.find((s) => s.id === artStyle) ?? AI_ART_STYLES[0];

  return (
    <div
      data-studio-overlay
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#15232d]/35 p-4 backdrop-blur-[2px] select-none"
    >
      {/* No backdrop dismissal on purpose: this studio holds a live batch, an open Options sheet and up to twenty-four
          pictures made this session, and a click that overshoots the card is a near-miss rather than a decision to
          throw all of that away. Closing is the × in the header, or Escape. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI Image Generator"
        /*
         * `h-[min(680px,100%)]`, not `max-h-full`: a *cap* lets the content decide the height, which is exactly how
         * switching to an empty My images shrank the card. A floor of 680 px with `100%` as the ceiling means the
         * modal is as tall as its overlay allows and never a pixel taller — no viewport units, so the 125 % shell
         * still measures it against the box the overlay gives it rather than the window. 680 px is roughly the
         * gallery's own natural height, so the common case neither scrolls the page nor leaves a dead band.
         */
        className="relative flex h-[min(680px,100%)] w-full max-w-6xl flex-col overflow-hidden rounded-[16px] border border-line bg-surface shadow-[0_20px_70px_rgba(21,35,45,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/*
          Header — the same row the other three tools draw: a tinted emblem, a 13.5 px title with a 10.5 px subtitle
          stacked under it, then quiet actions and the only close.

          It used to be an 18 px heading with the subtitle trailing on the same line and no emblem, which is a page
          heading inside tool chrome. Three cards in the Tools drawer open modals; this is the fourth, and its header
          now reads as the same kind of thing. The `?` is here for the same reason Tarpapel has one: a guide whose
          checkbox says "don't show this again" needs a way back.
        */}
        <header className="flex h-[58px] shrink-0 items-center gap-3 border-b border-[#eef1f5] px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#efeafd] text-[#5c4bb8]">
            <Wand2 size={17} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[13.5px] font-bold leading-tight text-[#161a22]">AI Image Generator</h2>
            {/*
              The subtitle is the bar's own summary — Look, shape, takes — because the bar is below it and the reader
              should be able to read what is about to be made without scanning four segments. It stays on one line
              and truncates: a subtitle that wraps would make the header taller than the tools' 58 px.
            */}
            <p className="truncate text-[10.5px] leading-tight text-[#7b8794]">
              {styleSpec.label} · {selectedRatio.label}
              {variation > 1 && ` · ${variation} takes`}
            </p>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-2xs font-semibold transition-colors cursor-pointer ${
                optionsOpen
                  ? 'bg-accent-soft text-accent-ink'
                  : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink'
              }`}
            >
              <SlidersHorizontal size={12} />
              Options
            </button>
            <button
              type="button"
              onClick={() => setShowAbout((v) => !v)}
              aria-expanded={showAbout}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-2xs font-semibold text-ink-secondary transition-colors hover:bg-surface-sunken hover:text-ink cursor-pointer"
            >
              <Info size={12} />
              About
            </button>
            <button
              type="button"
              onClick={() => setGuideRequest((n) => n + 1)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8a94a0] hover:bg-[#f4f6f9]"
              aria-label="Show the guide"
              title="How this tool works"
            >
              <HelpCircle size={15} />
            </button>
            <button
              type="button"
              onClick={() => setIsAIImageModalOpen(false)}
              title="Close"
              aria-label="Close"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8a94a0] hover:bg-[#f4f6f9]"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* The guide rides above the workspace; the tool is already loaded behind it. */}
        <GuideGate
          guide={TOOL_GUIDES['ai-studio']}
          open={isAIImageModalOpen}
          reopenSignal={guideRequest}
        />

        {showAbout && (
          <div className="mx-5 mt-1 shrink-0 rounded-[10px] border border-line bg-surface-sunken px-3 py-2 text-[10px] leading-relaxed text-ink-body">
            <b>Auto</b> tries Cloud AI (Puter, no key) and falls back to Offline Art if it cannot. <b>Offline Art</b>{' '}
            draws in this browser, works with no connection and no sign-in, and is the only engine the palette and motif
            apply to. <b>Gemini</b> needs your own key. Pictures you import are labelled as imported — this studio never
            claims someone else's work as its own.
          </div>
        )}

        {/* The bar. Everything Create needs, in one floating line. */}
        <div className="shrink-0 px-5 pt-1.5">
          <PromptBar
            prompt={prompt}
            onPromptChange={setPrompt}
            onCreate={handleGenerate}
            onCancel={handleCancel}
            isGenerating={isGenerating}
            error={errorMsg}
            creationType={creationType}
            onCreationTypeChange={setCreationType}
            ratioId={ratioId}
            onRatioChange={setRatioId}
            artStyle={artStyle}
            onArtStyleChange={handleArtStyleChange}
            variation={variation}
            onVariationChange={(count) => setVariation(clampVariation(count, engineMode))}
            engineMode={engineMode}
          />
        </div>

        {/* A reference picture that will not travel is said out loud, not dropped silently. */}
        {referenceSrc && !referenceActive && (
          <div
            role="status"
            className="mx-5 mt-1 flex shrink-0 items-center gap-2 rounded-[10px] border border-amber-300 bg-amber-50 px-3 py-1.5 text-[10px] leading-snug text-amber-900"
          >
            <span className="min-w-0 flex-1">
              Style reference picture is ignored: only the Gemini Cloud model uses it. Switch to Gemini, or
              clear the reference.
            </span>
            <button
              type="button"
              onClick={() => setOptionsOpen(true)}
              className="shrink-0 rounded-[7px] border border-amber-300 bg-white px-2 py-1 text-[10px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              Open Options
            </button>
          </div>
        )}

        {/* Tabs and the count. Underlined rather than boxed: the gallery below is the page, not a tab panel. */}
        <div className="flex shrink-0 items-center gap-4 border-b border-[#eef1f5] px-5 pt-2">
          {(
            [
              { id: 'explore' as const, label: 'Explore ideas' },
              { id: 'mine' as const, label: 'My images' },
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`relative flex items-center gap-1.5 pb-1.5 text-meta transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'font-medium text-ink'
                  : 'font-semibold text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
              {tab.id === 'mine' && history.length > 0 && (
                <span className="rounded-full bg-line-soft px-1.5 py-px text-[9px] font-bold text-ink-muted">
                  {history.length}
                </span>
              )}
              {activeTab === tab.id && (
                <span className="absolute inset-x-0 -bottom-px h-[2px] rounded bg-accent" />
              )}
            </button>
          ))}

          <span className="ml-auto pb-1 text-meta text-ink-muted">
            {activeTab === 'explore'
              ? `${PROMPT_LIBRARY.length} ideas`
              : `${history.length} ${history.length === 1 ? 'image' : 'images'}`}
          </span>
        </div>

        {/* Body: the gallery, with the result dock anchored to its bottom edge and the sheet over both. The bottom
            padding is the dock's height, so the last row of cards can always be scrolled clear of it. */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            className="min-h-0 flex-1 px-5 pt-3 pb-4"
            style={currentResult ? { paddingBottom: dockHeight + 16 } : undefined}
          >
            {activeTab === 'explore' ? (
              <IdeaGallery
                onUsePrompt={handleUsePrompt}
                activePrompt={prompt}
                feedback={libraryFeedback}
              />
            ) : (
              <MyImages
                images={history}
                activeImage={currentResult}
                onSelect={(image) => {
                  setCurrentResult(image);
                  setCurrentBatch([image]);
                  setSelectedIndex(0);
                  setPrompt(image.prompt);
                }}
                onImport={(file) => void importImageFile(file)}
                isImporting={isImporting}
                importNotice={importNotice}
                importError={importError}
              />
            )}
          </div>

          {/* The dock floats over the gallery's own bottom edge, so nothing scrolls out from under the actions. */}
          {currentResult && (
            <div ref={dockRef} className="absolute inset-x-0 bottom-0 z-[5]">
              <ResultTray
                batch={currentBatch}
                selectedIndex={selectedIndex}
                onSelectIndex={selectTake}
                onToggleBg={handleTogglePreviewBgRemoval}
                isRemovingBg={isRemovingBg}
                onDownload={handleDownload}
                onSetBackground={handleSetAsBackground}
                onInsertSticker={() => void handleInsert(true)}
                onInsert={() => void handleInsert(false)}
                onInsertAll={() => void handleInsertAll()}
                onMoreLikeThis={() => {
                  if (!currentResult) return;
                  const base = (prompt.trim() || currentResult.prompt).replace(
                    /, a new take with the same subject and mood$/,
                    ''
                  );
                  const nextPrompt = `${base}, a new take with the same subject and mood`;
                  const nextSeed = Math.floor(Math.random() * 999999);
                  setPrompt(nextPrompt);
                  setSeed(nextSeed);
                  void handleGenerate({ prompt: nextPrompt, seed: nextSeed });
                }}
                insertAllBusy={insertAllBusy}
                insertAllFits={layout.fits}
                shortfall={batchShortfall}
              />
            </div>
          )}

          <OptionsSheet
            open={optionsOpen}
            onClose={() => setOptionsOpen(false)}
            engineMode={engineMode}
            onEngineChange={handleEngineChange}
            cloudModel={cloudModel}
            onCloudModelChange={handleCloudModelChange}
            geminiApiKey={geminiApiKey}
            onGeminiApiKeyChange={handleGeminiKeyChange}
            negativePrompt={negativePrompt}
            onNegativePromptChange={setNegativePrompt}
            seed={seed}
            onSeedChange={setSeed}
            onReroll={() => setSeed(Math.floor(Math.random() * 999999))}
            onOpenBackdropStudio={openBackdropStudio}
            styleStrength={styleStrength}
            onStyleStrengthChange={setStyleStrength}
            useDocumentColours={useDocumentColours}
            onUseDocumentColoursChange={setUseDocumentColours}
            documentColours={colourHints}
            referenceSrc={referenceSrc}
            onReferenceFile={handleReferenceFile}
            onClearReference={() => setReferenceSrc(null)}
            referenceSupported={cloudModel === 'gemini'}
            composedPrompt={composed.full}
          />
        </div>

        {/* The file input lives at the modal root so both the empty drop zone and the footer can open it. */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importImageFile(file);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
};
