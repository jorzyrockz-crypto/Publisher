import React, { useEffect, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { ColorInput } from '../common/ColorInput';
import {
  AIArtStyle,
  AICloudModel,
  AICreationType,
  AIEngineMode,
  AIAspectRatio,
  AI_ART_STYLES,
  AI_CLOUD_MODELS,
  AI_CREATION_TYPES,
  ASPECT_RATIOS,
  CATEGORIZED_PROMPT_PRESETS,
  GeneratedImageResult,
  PROCEDURAL_MOTIFS,
  ProceduralMotif,
  enhancePromptText,
  ensurePuterReady,
  fileToGeneratedImage,
  generateHybridAIImage,
  imageFileFromClipboard,
  normaliseCloudModel,
  prepareImageForInsert,
} from '../../utils/aiImageGenerator';
import { composePrompt } from '../../utils/aiPromptBuilder';
import {
  companionProviders,
  copyTextToClipboard,
  normaliseCompanionUrl,
  openCompanionWindow,
} from '../../utils/aiCompanion';
import {
  PROMPT_CATEGORIES,
  PROMPT_LIBRARY,
  PromptCategory,
  PromptLibraryEntry,
  matchesPromptQuery,
} from '../../constants/promptLibrary';
import { removeImageBackground } from '../../utils/bgRemoval';
import {
  Wand2,
  X,
  Sparkles,
  Download,
  RefreshCw,
  ImagePlus,
  Cpu,
  Cloud,
  Zap,
  AlertCircle,
  Eraser,
  SlidersHorizontal,
  Clipboard,
  BookOpen,
  Search,
  ExternalLink,
  Check,
  Upload,
  MousePointerClick,
  PanelRight,
} from 'lucide-react';

export const AIImageModal: React.FC = () => {
  const {
    isAIImageModalOpen,
    setIsAIImageModalOpen,
    addImage,
    activePage,
  } = usePublisher();

  const [creationType, setCreationType] = useState<AICreationType>('photo');
  const [prompt, setPrompt] = useState(
    'Smiling college graduate holding diploma, warm sunlight, studio portrait'
  );
  const [negativePrompt, setNegativePrompt] = useState('blurry, watermark, distorted text, cropped');
  const [showNegative, setShowNegative] = useState(false);

  const [engineMode, setEngineMode] = useState<AIEngineMode>('hybrid');
  // Anything saved by an older build (`flux`, `turbo`, …) pointed at a provider that now refuses anonymous
  // calls; those ids map onto Puter rather than leaving the select on an option that no longer exists.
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
  const [showKeyBar, setShowKeyBar] = useState(false);

  const [artStyle, setArtStyle] = useState<AIArtStyle>('photorealistic');
  const [motif, setMotif] = useState<ProceduralMotif>('aurora-mesh');
  const [ratioId, setRatioId] = useState<AIAspectRatio>('1:1');
  const [batchCount, setBatchCount] = useState<1 | 2>(1);
  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 999999));

  const [showProceduralOpts, setShowProceduralOpts] = useState(false);
  const [complexity, setComplexity] = useState<number>(5);
  const [grain, setGrain] = useState<number>(18);
  const [hdPrint, setHdPrint] = useState<boolean>(false);
  const [useCustomPalette, setUseCustomPalette] = useState<boolean>(false);
  const [customPalette, setCustomPalette] = useState({
    bg1: '#0f172a',
    bg2: '#5a44c9',
    accent1: '#10b981',
    accent2: '#f59e0b',
  });

  /**
   * Which half of the studio is showing.
   *
   * The prompt, style, creation type, ratio and negative prompt all live above this and are shared: switching tabs
   * is a change of *tool*, never a reset of what the teacher has already typed.
   */
  const [studioTab, setStudioTab] = useState<'built-in' | 'own'>('built-in');

  /** The teacher's own AI: which one, and the address if they chose Custom. */
  const [aiProvider, setAiProvider] = useState<string>(() => {
    try {
      return localStorage.getItem('studiopress:preferred-ai-provider') || 'gemini';
    } catch {
      return 'gemini';
    }
  });
  const [customAiUrl, setCustomAiUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('studiopress:custom-ai-url') || '';
    } catch {
      return '';
    }
  });
  const [customUrlSaved, setCustomUrlSaved] = useState(false);
  const [blockedProvider, setBlockedProvider] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  /**
   * The prompt library's own state.
   *
   * `libraryFeedback` is the "Loaded!" badge. It is a single string rather than a boolean so the badge can
   * name what happened: a prompt that loaded *and* was copied says so, and a prompt that loaded while the
   * clipboard refused says so too, instead of both looking like success.
   */
  const [libraryCategory, setLibraryCategory] = useState<PromptCategory | 'all'>('all');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryFeedback, setLibraryFeedback] = useState<{ id: string; text: string } | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentBatch, setCurrentBatch] = useState<GeneratedImageResult[]>([]);
  const [currentResult, setCurrentResult] = useState<GeneratedImageResult | null>(null);
  /**
   * Whether the current picture came back from the teacher's own AI in this session.
   *
   * Tracked separately from `currentResult.source` because a result can outlive the tab that produced it: a
   * photograph generated with Built-in AI, then a switch to Your Own AI, would otherwise leave the preview card
   * showing underneath a column that has imported nothing.
   */
  const [importedThisSession, setImportedThisSession] = useState(false);
  const [history, setHistory] = useState<GeneratedImageResult[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  /**
   * Take an image the teacher made elsewhere and make it the current result.
   *
   * `currentResult` is the one piece of state the preview and all three insert buttons already read, so setting it
   * here means Insert, Insert as Sticker and Set as Background work with zero duplicated logic — including Remove
   * BG, which needs `originalDataUrl` to restore from.
   */
  const importImageFile = async (file: File) => {
    setIsImporting(true);
    setImportError(null);
    try {
      const { dataUrl, width, height } = await fileToGeneratedImage(file);
      const imported: GeneratedImageResult = {
        dataUrl,
        source: 'imported',
        modelLabel: `Your AI · ${
          companionProviders(customAiUrl).find((p) => p.id === aiProvider)?.label ?? 'companion'
        }`,
        width,
        height,
        // The seed doubles as the React key for history and for the batch switcher, so it must not collide.
        seed: Math.floor(Math.random() * 999999),
        prompt: prompt.trim() || 'Image from your own AI',
      };
      setCurrentResult(imported);
      setImportedThisSession(true);
      setCurrentBatch([imported]);
      setHistory((prev) => [imported, ...prev].slice(0, 8));
      setImportNotice(
        file.type === 'image/png'
          ? 'Image ready — insert it below, or paste another to replace it.'
          : 'Image ready — insert it below.'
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

  /**
   * The newest import handler, for the paste listener to call.
   *
   * The listener is attached once per tab rather than once per keystroke, so it must not close over the current
   * prompt or provider label — it reads this ref instead. The ref itself is updated *after* a render, never during
   * one: a ref written in the render body is a side effect React may run twice.
   */
  const importRef = useRef<(file: File) => void>(() => undefined);
  useEffect(() => {
    importRef.current = (file: File) => {
      void importImageFile(file);
    };
  });

  /**
   * Ctrl+V anywhere in the studio.
   *
   * A paste that carries no image is left for the browser: text pasted into the prompt box (or any input, or a
   * contenteditable) must keep behaving exactly as it did before this tab existed. Only an image on the clipboard
   * is claimed, wherever the focus happens to be — after copying a picture the natural move is to click back into
   * the app and press Ctrl+V without aiming at a drop zone.
   */
  useEffect(() => {
    if (!isAIImageModalOpen || studioTab !== 'own') return undefined;
    const onPaste = (event: ClipboardEvent) => {
      const file = imageFileFromClipboard(event.clipboardData);
      if (!file) return;
      event.preventDefault();
      void importRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isAIImageModalOpen, studioTab]);

  if (!isAIImageModalOpen) return null;

  const selectedRatio = ASPECT_RATIOS.find((r) => r.id === ratioId) || ASPECT_RATIOS[0];
  const activePresets = CATEGORIZED_PROMPT_PRESETS[creationType] || [];
  // The exact string a generator would receive, plus the ratio clause a general assistant needs spelled out.
  const composedPrompt = composePrompt({
    prompt,
    creationType,
    style: artStyle,
    ratio: selectedRatio,
    negativePrompt: showNegative ? negativePrompt : undefined,
  });
  /**
   * The paste shortcut, named the way the teacher's keyboard labels it.
   *
   * The listener itself is platform-neutral (`paste` fires for both), but telling a Mac user to press Ctrl+V is
   * telling them to press the wrong key.
   */
  const pasteKey = /Mac|iPhone|iPad/i.test(
    typeof navigator !== 'undefined' ? navigator.platform || navigator.userAgent || '' : ''
  )
    ? '⌘V'
    : 'Ctrl+V';
  const providers = companionProviders(customAiUrl);
  const activeProvider =
    providers.find((p) => p.id === aiProvider) || providers[0];

  /**
   * What the library is showing: category filter, then search, applied in that order.
   *
   * Both are pure functions of state and the static list, so the panel filters instantly and works with no
   * network at all — which matters, because this column sits beside a generator that is often offline.
   */
  const visiblePrompts = PROMPT_LIBRARY.filter(
    (entry) =>
      (libraryCategory === 'all' || entry.category === libraryCategory) &&
      matchesPromptQuery(entry, libraryQuery)
  );

  /**
   * Load a curated prompt into the studio.
   *
   * The prompt goes into the same `prompt` state the textarea and the `PROMPT FOR YOUR AI` box both read, so
   * one click arms every path at once: Generate for Puter, or Copy Prompt & Open for the teacher's own
   * assistant. There is no second copy of the text to drift.
   *
   * `creationType` and `artStyle` are only touched when the entry names them. A sticker prompt that quietly
   * left the studio in Photo mode would produce a photograph of a sticker, and a teacher should not have to
   * notice that; but a prompt with no opinion must not undo a style the teacher already chose.
   */
  const handleUsePrompt = (entry: PromptLibraryEntry) => {
    setPrompt(entry.prompt);
    if (entry.creationType) setCreationType(entry.creationType);
    if (entry.artStyle) setArtStyle(entry.artStyle);
    // Anything still showing from the last attempt belongs to a prompt that is no longer in the box.
    setErrorMsg(null);

    void copyTextToClipboard(entry.prompt).then((ok) => {
      setLibraryFeedback({ id: entry.id, text: ok ? 'Loaded & copied!' : 'Loaded!' });
      window.setTimeout(() => {
        // Only clear the badge if it is still this card's — a fast second click must not blank the newer one.
        setLibraryFeedback((current) => (current?.id === entry.id ? null : current));
      }, 1800);
    });
  };

  const handleSelectCreationType = (nextType: AICreationType) => {
    setCreationType(nextType);
    const firstPreset = CATEGORIZED_PROMPT_PRESETS[nextType]?.[0];
    const allDefaults = Object.values(CATEGORIZED_PROMPT_PRESETS).flat();
    if (firstPreset && (!prompt.trim() || allDefaults.includes(prompt.trim()))) {
      setPrompt(firstPreset);
    }
    if (nextType === 'clipart' || nextType === 'logo') {
      setArtStyle('minimal-vector');
      setRatioId('1:1');
    } else if (nextType === 'backdrop') {
      setArtStyle('editorial');
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
  };

  const handleGenerate = async (customSeed?: number) => {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      setErrorMsg('Please enter a prompt or pick a quick preset.');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const baseSeed = customSeed ?? seed;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      /**
       * Authenticate once, before the batch fans out.
       *
       * A two-image batch runs both generations in parallel, and Puter's free tier needs a signed-in browser. If
       * each call negotiated that itself, the second would see "not signed in" while the first popup was still
       * open and open another one. `ensurePuterReady` shares one in-flight promise, so this is the single
       * popup — and doing it here, not inside the generator, is what keeps the sign-in in front of the spinner
       * rather than behind two spinners.
       */
      if (engineMode !== 'procedural' && cloudModel !== 'gemini') {
        await ensurePuterReady();
      }

      const seeds = batchCount === 2 ? [baseSeed, baseSeed + 137] : [baseSeed];
      const results = await Promise.all(
        seeds.map((s) =>
          generateHybridAIImage(cleanPrompt, {
            mode: engineMode,
            cloudModel,
            creationType,
            negativePrompt: showNegative ? negativePrompt : undefined,
            ratio: selectedRatio,
            style: artStyle,
            motif,
            seed: s,
            complexity,
            grain,
            hdPrint,
            customPalette: useCustomPalette ? customPalette : undefined,
            geminiApiKey,
            signal: controller.signal,
          })
        )
      );
      setCurrentBatch(results);
      setCurrentResult(results[0]);
      setHistory((prev) => [...results, ...prev].slice(0, 8));
    } catch (err) {
      const code = err instanceof Error ? err.message : 'Error';
      if (code === 'Generation cancelled') {
        setErrorMsg('Generation cancelled.');
      } else {
        setErrorMsg(
          code === 'OFFLINE'
            ? "You're offline. Reconnect to use Cloud AI, or switch to Offline Art."
            : code === 'AUTH_CANCELLED'
              ? 'Puter sign-in was cancelled. Sign in once to generate free Cloud AI images, or switch to Offline Art.'
              : code === 'PUTER_TIMEOUT' || code === 'PUTER_UNAVAILABLE'
                ? 'Puter could not be reached — its script was blocked or is down. Offline Art still works, or try again in a moment.'
                : code === 'PUTER_IMAGE_LOAD_FAILED' || code === 'PUTER_EMPTY_RESPONSE'
                  ? 'Puter answered without an image. Try again, or switch to Offline Art.'
                  : code === 'Request timed out'
                    ? 'Cloud AI took too long. Try again, or switch to Offline Art.'
                    : `${code} — Try another Cloud Model or switch to Offline Art.`
        );
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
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
      setCurrentBatch((b) => b.map((item) => (item.seed === currentResult.seed ? restored : item)));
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
      setCurrentBatch((b) => b.map((item) => (item.seed === currentResult.seed ? updated : item)));
    } finally {
      setIsRemovingBg(false);
    }
  };

  /* ── "Your Own AI": copy, dock, import ─────────────────────────────────────────── */

  /** Providers whose address is known; a Custom pill with nothing saved cannot be opened yet. */
  const providerUrl = (id: string): string => {
    if (id !== 'custom') return providers.find((p) => p.id === id)?.url || '';
    return normaliseCompanionUrl(customAiUrl) || '';
  };

  const flashCopied = () => {
    setPromptCopied(true);
    window.setTimeout(() => setPromptCopied(false), 1800);
  };

  /** Copy the assembled prompt on its own, for a teacher who already has their AI open. */
  const handleCopyPrompt = async () => {
    const ok = await copyTextToClipboard(composedPrompt.full);
    if (ok) flashCopied();
    else setImportError('Could not reach the clipboard. Select the prompt above and copy it with Ctrl+C.');
  };

  /**
   * The tab's one primary action: copy, then dock the assistant on the right.
   *
   * There is no embedded frame any more. Every provider worth offering here refuses to be framed — they send
   * `X-Frame-Options` or `frame-ancestors` — so the column that used to hold them could only ever say why it was
   * empty. The window is the mechanism, not the fallback.
   *
   * The clipboard write starts first, but the window opens *synchronously* — before anything is awaited.
   * `window.open` is only honoured while the click's user activation is still live, and awaiting anything
   * (including `navigator.clipboard.writeText`) can end that activation. Safari ends it across any await, and
   * Chrome can too depending on the permission prompt, so awaiting the copy first meant the companion window was
   * silently refused on some browsers — the button looked dead. Copying first is not a requirement anyway: both
   * happen inside the same gesture, and a blocked popup still leaves the prompt on the clipboard.
   */
  const handleCopyAndOpen = () => {
    setImportError(null);
    const url = providerUrl(aiProvider);
    if (!url) {
      setBlockedProvider(null);
      setImportError(
        aiProvider === 'custom'
          ? 'Save an https:// address for your custom AI first, then this button will dock it beside you.'
          : 'That provider has no address yet — pick another, or save a custom URL.'
      );
      return;
    }

    const copying = copyTextToClipboard(composedPrompt.full);
    const opened = openCompanionWindow(url);
    setBlockedProvider(opened ? null : activeProvider.label);

    void copying.then((ok) => {
      if (ok) flashCopied();
      else setImportError('Could not reach the clipboard. Select the prompt above and copy it with Ctrl+C.');
    });
  };

  const handleSaveCustomUrl = () => {
    const normalised = normaliseCompanionUrl(customAiUrl);
    if (!normalised) {
      setImportError('Enter a full address starting with https:// or http://');
      return;
    }
    setImportError(null);
    setCustomAiUrl(normalised);
    try {
      localStorage.setItem('studiopress:custom-ai-url', normalised);
    } catch {
      // Private mode: the address works for this session but will not persist.
    }
    setCustomUrlSaved(true);
    window.setTimeout(() => setCustomUrlSaved(false), 1800);
  };

  const handleSelectProvider = (id: string) => {
    setAiProvider(id);
    setBlockedProvider(null);
    setImportError(null);
    try {
      localStorage.setItem('studiopress:preferred-ai-provider', id);
    } catch {
      // Private mode: the choice simply does not persist.
    }
  };

  const computeInsertSize = () => {
    const maxW = Math.max(160, activePage.width - 80);
    const ratioScale = Math.min(1, maxW / selectedRatio.insertWidth);
    return {
      width: Math.round(selectedRatio.insertWidth * ratioScale),
      height: Math.round(selectedRatio.insertHeight * ratioScale),
    };
  };

  /**
   * Insert the current image onto the page.
   *
   * Async only because of compression: an opaque image is re-encoded to WebP here, which keeps the project save
   * small (images are stored as data URLs). A sticker, or anything whose background was removed, keeps PNG —
   * the alpha is the point of it. Everything else about the insert is unchanged.
   */
  const handleInsert = async (asSticker = false) => {
    if (!currentResult?.dataUrl) return;
    const keepsAlpha = asSticker || Boolean(currentResult.bgRemoved);
    const src = await prepareImageForInsert(currentResult.dataUrl, keepsAlpha);
    const { width, height } = computeInsertSize();

    addImage(src, {
      name: `${asSticker ? 'Sticker' : 'AI Art'}: ${currentResult.prompt.slice(0, 22)}`,
      width: asSticker ? Math.min(200, width) : width,
      height: asSticker ? Math.min(200, height) : height,
      x: Math.round((activePage.width - (asSticker ? Math.min(200, width) : width)) / 2),
      y: Math.round((activePage.height - (asSticker ? Math.min(200, height) : height)) / 2),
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

  const handleSetAsBackground = async () => {
    if (!currentResult?.dataUrl) return;
    // A backdrop is always opaque, so it always compresses.
    const src = await prepareImageForInsert(currentResult.dataUrl, false);
    addImage(src, {
      name: `Page Background: ${currentResult.prompt.slice(0, 20)}`,
      x: 0,
      y: 0,
      width: activePage.width,
      height: activePage.height,
      zIndex: 0,
      objectFit: 'cover',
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

  return (
    <div
      className="fixed inset-0 z-50 bg-[#15232d]/35 backdrop-blur-[2px] flex items-center justify-center p-4 select-none"
      onClick={() => setIsAIImageModalOpen(false)}
    >
      {/* Capped by the overlay's inset, not by `vh`: inside the 125 % shell `html` is zoomed and
          `#root` is `100vw / 1.25`, but `vh` still measures the window — so a `max-h-[90vh]` card
          overhung the bottom by the scale factor and took its footer buttons with it. */}
      <div
        className="bg-white rounded-[15px] shadow-[0_20px_70px_rgba(21,35,45,0.22)] border border-[#e5e9ee] max-w-5xl w-full max-h-full flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Creation Type Switcher */}
        <div className="px-6 py-3.5 border-b border-[#e5e9ee] flex items-center justify-between gap-3 bg-slate-50 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#8a6ff0] to-[#5a44c9] text-white flex items-center justify-center shadow-sm">
              <Wand2 size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <span>AI Image Studio</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#efeafd] text-[#5c4bb8]">
                  {studioTab === 'built-in' ? 'Puter + Gemini + Cutout' : 'Bring your own AI'}
                </span>
              </h2>
              <p className="text-[11px] text-slate-500">
                {studioTab === 'built-in'
                  ? 'Create photos, die-cut stickers, logos, and editorial backdrops'
                  : 'Use the AI you already have — copy the prompt, paste the picture back'}
              </p>
            </div>
          </div>

          {/* Tab switcher. Both tabs share one set of controls, so this only changes the tool, never the input. */}
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-2xl order-last sm:order-none">
            {(
              [
                { id: 'built-in' as const, label: 'Built-in AI', Icon: Wand2 },
                { id: 'own' as const, label: 'Your Own AI', Icon: PanelRight },
              ]
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setStudioTab(id)}
                aria-pressed={studioTab === id}
                className={`px-3 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  studioTab === id
                    ? 'bg-white text-[#5c4bb8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Creation Mode Chips */}
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-2xl">
            {AI_CREATION_TYPES.map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => handleSelectCreationType(ct.id)}
                className={`px-3 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                  creationType === ct.id
                    ? 'bg-white text-[#5c4bb8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ct.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsAIImageModalOpen(false)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
            title="Close Studio"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {/* Left Column: Prompt & Controls — shared by both tabs, because the prompt, style and ratio drive the
              companion tab too. Only the generation controls belong to Built-in AI alone. */}
          <div className="md:col-span-5 p-5 space-y-3.5 bg-white">
            {/* Engine Mode + Cloud Model — Built-in AI only. On the companion tab these would set a provider
                that is never called, which is worse than not showing them. */}
            {studioTab === 'built-in' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-600">
                  Generation Engine
                </label>
                <button
                  type="button"
                  onClick={() => setShowKeyBar(!showKeyBar)}
                  className="text-[10px] font-bold text-[#5c4bb8] hover:underline"
                >
                  {geminiApiKey ? 'Gemini key set ✓' : '+ Gemini key (optional)'}
                </button>
              </div>

              {/* Puter needs no key, so this bar exists for one provider only now. It is opened from here or by
                  choosing Gemini as the cloud model. */}
              {showKeyBar && (
                <div className="p-2 rounded-xl bg-[#efeafd] border border-[#d3c9f9] flex flex-wrap items-center gap-1.5">
                  <p className="w-full text-[10px] leading-snug text-[#4a3f9e]">
                    <b>Puter Free AI</b> needs no key — just one browser sign-in. A Gemini key is only required for
                    the Gemini model.
                  </p>
                  <input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGeminiApiKey(val);
                      try {
                        if (val.trim()) localStorage.setItem('studiopress_gemini_api_key', val.trim());
                        else localStorage.removeItem('studiopress_gemini_api_key');
                      } catch {
                        // ignore
                      }
                    }}
                    placeholder="Paste Gemini API key..."
                    className="flex-1 min-w-[130px] bg-white border border-[#d3c9f9] rounded-lg px-2 py-1 text-[10.5px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyBar(false)}
                    className="px-2 py-1 rounded-lg bg-[#6e56cf] text-white text-[10px] font-bold"
                  >
                    Done
                  </button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-[#e5e9ee]/70">
                {(
                  [
                    { id: 'hybrid', label: 'Auto Hybrid', icon: Zap },
                    { id: 'cloud', label: 'Cloud AI', icon: Cloud },
                    { id: 'procedural', label: 'Offline Art', icon: Cpu },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEngineMode(item.id)}
                      className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition ${
                        engineMode === item.id
                          ? 'bg-white text-[#5c4bb8] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon size={12} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {engineMode !== 'procedural' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold text-slate-500">
                      Cloud Model
                    </label>
                    {cloudModel === 'gemini' && (
                      <button
                        type="button"
                        onClick={() => setShowKeyBar(true)}
                        className="text-[10px] font-bold text-[#5c4bb8] hover:underline"
                      >
                        {geminiApiKey ? 'Gemini key set ✓' : 'Paste Gemini key →'}
                      </button>
                    )}
                  </div>
                  <select
                    value={cloudModel}
                    onChange={(e) => {
                      const next = normaliseCloudModel(e.target.value);
                      setCloudModel(next);
                      try {
                        localStorage.setItem('studiopress_cloud_model', next);
                      } catch {
                        // Private mode: the choice simply does not persist.
                      }
                      // Choosing Gemini is a request for its key input, so the bar opens with it rather than
                      // leaving the user to find a separate toggle.
                      if (next === 'gemini') setShowKeyBar(true);
                    }}
                    className="w-full rounded-xl border border-[#e5e9ee] bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#b3a4f2]"
                  >
                    {AI_CLOUD_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  {/* The one line that answers "do I need a key?" before it is asked. */}
                  <p className="mt-1 text-[10px] leading-snug text-slate-500">
                    {AI_CLOUD_MODELS.find((m) => m.id === cloudModel)?.description}
                  </p>
                </div>
              )}
            </div>
            )}

            {/* Prompt Input + Magic Enhance */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-600">
                  Describe Your {AI_CREATION_TYPES.find((t) => t.id === creationType)?.label}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNegative(!showNegative)}
                    className="text-[10px] font-semibold text-slate-500 hover:text-slate-800"
                  >
                    {showNegative ? 'Hide Negative' : '+ Negative'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrompt(enhancePromptText(prompt, creationType, artStyle))}
                    className="text-[10px] font-bold text-[#5c4bb8] hover:text-[#5c4bb8] bg-[#efeafd] px-2 py-0.5 rounded-full border border-[#d3c9f9] flex items-center gap-1 transition"
                    title="Expand short prompt with studio details"
                  >
                    <Sparkles size={10} /> Magic Enhance
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleGenerate();
                  }
                }}
                placeholder="Describe subject, lighting, mood, or sticker object..."
                className="w-full rounded-xl border border-[#e5e9ee] bg-slate-50 focus:bg-white p-2.5 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] resize-none transition"
              />

              {showNegative && (
                <input
                  type="text"
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="Avoid (e.g. blurry, text, watermark, background)..."
                  className="w-full rounded-xl border border-[#e5e9ee] bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 outline-none focus:border-[#d3c9f9]"
                />
              )}

              <div className="flex flex-wrap gap-1">
                {activePresets.map((preset, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPrompt(preset)}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-slate-600 border border-[#e5e9ee]/70 transition truncate max-w-[185px]"
                    title={preset}
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Style, Aspect Ratio & Variations */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                  Art Style
                </label>
                <select
                  value={artStyle}
                  onChange={(e) => setArtStyle(e.target.value as AIArtStyle)}
                  className="w-full rounded-xl border border-[#e5e9ee] bg-slate-50 px-2 py-1.5 text-[11px] font-medium outline-none focus:border-[#b3a4f2]"
                >
                  {AI_ART_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                  Ratio
                </label>
                <select
                  value={ratioId}
                  onChange={(e) => setRatioId(e.target.value as AIAspectRatio)}
                  className="w-full rounded-xl border border-[#e5e9ee] bg-slate-50 px-2 py-1.5 text-[11px] font-medium outline-none focus:border-[#b3a4f2]"
                >
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                  Variations
                </label>
                <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-xl border border-[#e5e9ee]/70">
                  {([1, 2] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setBatchCount(cnt)}
                      className={`py-1 rounded-lg text-[11px] font-bold transition ${
                        batchCount === cnt
                          ? 'bg-white text-[#5c4bb8] shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {cnt}×
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Collapsible Procedural Fallback Controls */}
            {engineMode !== 'cloud' && (
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowProceduralOpts(!showProceduralOpts)}
                  className="w-full flex items-center justify-between text-[11px] font-bold text-slate-600 hover:text-[#5c4bb8] py-1"
                >
                  <span className="flex items-center gap-1.5">
                    <SlidersHorizontal size={12} />
                    <span>Offline Procedural Motif &amp; Palette</span>
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {engineMode === 'procedural' || showProceduralOpts ? 'Hide' : 'Show'}
                  </span>
                </button>

                {(engineMode === 'procedural' || showProceduralOpts) && (
                  <div className="space-y-2.5 pt-2">
                    <div className="grid grid-cols-3 gap-1 max-h-24 overflow-y-auto pr-0.5">
                      {PROCEDURAL_MOTIFS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMotif(m.id)}
                          className={`py-1 px-1.5 rounded-lg border text-[10px] font-semibold transition ${
                            motif === m.id
                              ? 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8]'
                              : 'border-[#e5e9ee] bg-slate-50 hover:bg-slate-100 text-slate-600'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                          <span>Detail</span>
                          <span>{complexity}/10</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={complexity}
                          onChange={(e) => setComplexity(Number(e.target.value))}
                          className="w-full accent-[#6e56cf] cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                          <span>Film Grain</span>
                          <span>{grain}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={grain}
                          onChange={(e) => setGrain(Number(e.target.value))}
                          className="w-full accent-[#6e56cf] cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useCustomPalette}
                          onChange={(e) => setUseCustomPalette(e.target.checked)}
                          className="accent-[#6e56cf] rounded"
                        />
                        <span>Custom Colors</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hdPrint}
                          onChange={(e) => setHdPrint(e.target.checked)}
                          className="accent-[#6e56cf] rounded"
                        />
                        <span>2× Print-HD</span>
                      </label>
                    </div>
                    {useCustomPalette && (
                      <div className="grid grid-cols-4 gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-[#e5e9ee]">
                        {(
                          [
                            { key: 'bg1', label: 'BG 1' },
                            { key: 'bg2', label: 'BG 2' },
                            { key: 'accent1', label: 'Art 1' },
                            { key: 'accent2', label: 'Art 2' },
                          ] as const
                        ).map((item) => (
                          <div key={item.key} className="flex flex-col items-center gap-0.5">
                            <ColorInput
                              value={customPalette[item.key]}
                              onChange={(e) =>
                                setCustomPalette((p) => ({ ...p, [item.key]: e.target.value }))
                              }
                              className="w-6 h-6 rounded-full border border-[#e5e9ee] cursor-pointer p-0"
                              target="fill"
                              />
                            <span className="text-[9px] text-slate-500 font-semibold">{item.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Generate / Cancel Row */}
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  const nextSeed = Math.floor(Math.random() * 999999);
                  setSeed(nextSeed);
                  handleGenerate(nextSeed);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#6e56cf] hover:bg-[#5c4bb8] disabled:bg-indigo-400 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Generating ({batchCount}×)...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>Generate {AI_CREATION_TYPES.find((t) => t.id === creationType)?.label}</span>
                  </>
                )}
              </button>

              {isGenerating ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="py-2.5 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 transition"
                  title="Cancel generation"
                >
                  <span>Cancel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const nextSeed = Math.floor(Math.random() * 999999);
                    setSeed(nextSeed);
                    handleGenerate(nextSeed);
                  }}
                  title="New Random Variation"
                  className="p-2.5 rounded-xl border border-[#e5e9ee] bg-slate-50 hover:bg-slate-100 text-slate-600 transition"
                >
                  <RefreshCw size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Live Output Canvas, Cutout Tool & Gallery. Two-thirds on the built-in tab; on the
              companion tab it gives a third of the width to the assistant column and keeps the rest. */}
          {/* The library column is always on screen now, so the middle column is the same width on both tabs. */}
          <div className="md:col-span-4 p-5 bg-slate-50 flex flex-col justify-between gap-3.5">
            {/* ── Your Own AI: prompt, dock, paste ─────────────────────────────────────────
                The teacher's own assistant does the generating; this column is only the bridge — the prompt it
                needs, the window to use it in, and a place for the picture to come back to. */}
            {studioTab === 'own' && (
              <div className="space-y-3">
                {/* What gets copied, and what is added to what was typed. */}
                <div className="rounded-2xl border border-[#e5e9ee] bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Prompt for your AI
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className="px-2.5 py-1 rounded-lg bg-[#efeafd] border border-[#d3c9f9] text-[#5c4bb8] text-[10px] font-bold flex items-center gap-1 hover:bg-[#e6e0fb] transition cursor-pointer"
                    >
                      {promptCopied ? <Check size={11} /> : <Clipboard size={11} />}
                      <span>{promptCopied ? 'Copied!' : 'Copy Prompt'}</span>
                    </button>
                  </div>

                  <p className="max-h-28 overflow-y-auto rounded-xl bg-slate-50 border border-[#e5e9ee] px-2.5 py-2 text-[11px] leading-relaxed text-slate-700 select-text">
                    {composedPrompt.full}
                  </p>

                  {/* The clauses, so it is obvious the style and ratio were included rather than guessed at. */}
                  <div className="flex flex-wrap gap-1">
                    {composedPrompt.parts.map((part) => (
                      <span
                        key={part.label}
                        title={part.value}
                        className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[9.5px] font-semibold text-slate-500"
                      >
                        {part.label}
                      </span>
                    ))}
                  </div>

                  {!prompt.trim() && (
                    <p className="text-[10.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                      Type an idea above first — only the aspect ratio is in the prompt so far.
                    </p>
                  )}
                </div>

                {/* Which assistant, and the one button that arms it. The picker used to live in a third column
                    that could only ever explain why it was empty; the choice and the action belong together. */}
                <div className="rounded-2xl border border-[#e5e9ee] bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Working with
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#efeafd] text-[#5c4bb8] text-[10px] font-bold">
                      {activeProvider.label}
                    </span>
                  </div>

                  {/* Provider pills. Gemini, ChatGPT, Bing Create and Ideogram all forbid framing, so none of
                      these can ever be shown in-place — the pill chooses which window opens. */}
                  <div className="flex flex-wrap gap-1">
                    {providers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectProvider(p.id)}
                        aria-pressed={aiProvider === p.id}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                          aiProvider === p.id
                            ? 'bg-[#6e56cf] text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {aiProvider === 'custom' && (
                    <div className="space-y-1">
                      <input
                        type="url"
                        value={customAiUrl}
                        onChange={(e) => setCustomAiUrl(e.target.value)}
                        onBlur={handleSaveCustomUrl}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveCustomUrl();
                          }
                        }}
                        placeholder="https://your-ai.example.com"
                        className="w-full rounded-lg border border-[#e5e9ee] bg-slate-50 px-2 py-1 text-[10.5px] outline-none focus:border-[#b3a4f2]"
                      />
                      <p className="text-[9.5px] text-slate-500">
                        {customUrlSaved ? 'Saved — remembered on this computer.' : 'Press Enter to save it.'}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleCopyAndOpen}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <ExternalLink size={14} />
                    <span>Copy Prompt &amp; Open {activeProvider.label} ↗</span>
                  </button>

                  {/* A blocked popup is a browser setting, so this is a link, not an error. */}
                  {blockedProvider && (
                    <a
                      href={providerUrl(aiProvider) || '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl border border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8] text-[11px] font-semibold hover:bg-[#e6e0fb] transition"
                    >
                      <ExternalLink size={12} />
                      <span>Open {blockedProvider} in new tab ↗</span>
                    </a>
                  )}

                  <p className="text-[10.5px] leading-snug text-slate-500">
                    Prompt copied! Paste it in <b>{activeProvider.shortName}</b>, then right-click the image →
                    Copy Image → press <b>{pasteKey}</b> below.
                  </p>
                </div>

                {/* Where the picture comes back to. */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(true);
                  }}
                  onDragLeave={() => setIsDraggingOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(false);
                    const file = Array.from(e.dataTransfer.files || []).find((f) =>
                      f.type.startsWith('image/')
                    );
                    if (file) void importImageFile(file);
                    else setImportError('That drop had no image file in it.');
                  }}
                  className={`rounded-2xl border-2 border-dashed p-4 text-center transition ${
                    isDraggingOver
                      ? 'border-[#6e56cf] bg-[#efeafd]'
                      : 'border-[#e5e9ee] bg-white hover:border-[#b3a4f2]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-2xl bg-[#efeafd] text-[#5c4bb8] flex items-center justify-center mx-auto mb-1.5">
                    <MousePointerClick size={18} />
                  </div>
                  <p className="text-[11.5px] font-bold text-slate-700">
                    Paste image here ({pasteKey}) or drag &amp; drop from your AI window
                  </p>
                  <p className="text-[10.5px] text-slate-500 mt-0.5">
                    Nothing is uploaded — the picture is read in this browser.
                  </p>
                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 px-2.5 py-1 rounded-lg border border-[#e5e9ee] bg-slate-50 hover:bg-slate-100 text-slate-600 text-[10.5px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <Upload size={11} />
                    <span>{isImporting ? 'Reading…' : 'Browse file'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void importImageFile(file);
                      // Reset so choosing the same file twice fires again.
                      e.target.value = '';
                    }}
                  />
                  {importNotice && (
                    <p className="mt-2 text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
                      {importNotice}
                    </p>
                  )}
                  {importError && (
                    <p className="mt-2 text-[10.5px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                      {importError}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* The result card. On the companion tab it only appears once a picture has actually come back from
                the teacher's own AI in this session — otherwise it is a large empty box labelled with a generator
                that is not being used. A result left over from Built-in AI is not evidence of anything here. */}
            {!(studioTab === 'own' && !importedThisSession) && (
            <div className="flex-1 flex flex-col items-center justify-center min-h-[290px] rounded-2xl border-2 border-dashed border-[#e5e9ee] bg-white p-4 relative overflow-hidden">
              {currentResult ? (
                <div className="flex flex-col items-center gap-2.5 w-full">
                  <div className="flex items-center justify-between w-full gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                        currentResult.source === 'cloud'
                          ? 'bg-sky-100 text-sky-800'
                          : currentResult.source === 'imported'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-[#efeafd] text-[#5c4bb8]'
                      }`}
                    >
                      {/* An imported picture is labelled as the teacher's own work, never as something this app
                          generated. */}
                      {currentResult.modelLabel ||
                        (currentResult.source === 'cloud'
                          ? 'Cloud AI'
                          : currentResult.source === 'imported'
                            ? 'Your Own AI'
                            : 'Procedural Art')}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isRemovingBg}
                        onClick={handleTogglePreviewBgRemoval}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                          currentResult.bgRemoved
                            ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                            : 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8] hover:bg-[#efeafd]'
                        }`}
                        title="Remove background cleanly to preview and insert as transparent cutout or die-cut sticker"
                      >
                        <Eraser size={11} />
                        <span>
                          {isRemovingBg
                            ? 'Removing...'
                            : currentResult.bgRemoved
                            ? 'Restore BG'
                            : 'Remove BG'}
                        </span>
                      </button>

                      <span className="text-[10px] font-mono text-slate-400">
                        {currentResult.width}×{currentResult.height}
                      </span>
                    </div>
                  </div>

                  {/* Preview Canvas (Checkerboard when BG removed) */}
                  <div
                    className="rounded-xl overflow-hidden border border-[#e5e9ee] shadow-md flex items-center justify-center"
                    style={
                      currentResult.bgRemoved
                        ? {
                            backgroundImage:
                              'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          }
                        : undefined
                    }
                  >
                    <img
                      src={currentResult.dataUrl}
                      alt={currentResult.prompt}
                      className="max-h-[250px] w-auto object-contain"
                    />
                  </div>

                  {/* 2-Variation Switcher when batchCount === 2 */}
                  {currentBatch.length > 1 && (
                    <div className="flex items-center gap-2">
                      {currentBatch.map((bItem, bIdx) => (
                        <button
                          key={bItem.seed}
                          type="button"
                          onClick={() => setCurrentResult(bItem)}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border text-[10px] font-bold transition cursor-pointer ${
                            currentResult.seed === bItem.seed
                              ? 'border-indigo-600 bg-[#efeafd] text-[#5c4bb8]'
                              : 'border-[#e5e9ee] bg-white text-slate-600'
                          }`}
                        >
                          <img
                            src={bItem.dataUrl}
                            alt=""
                            className="w-6 h-6 rounded object-cover"
                          />
                          <span>Var {bIdx + 1}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {currentResult.fallbackNotice && (
                    <div className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[10.5px] text-amber-800">
                      <AlertCircle size={13} className="flex-shrink-0" />
                      <span>{currentResult.fallbackNotice}</span>
                    </div>
                  )}
                </div>
              ) : studioTab === 'own' ? (
                <div className="text-center max-w-sm space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-[#efeafd] text-[#5c4bb8] flex items-center justify-center mx-auto">
                    <ImagePlus size={22} />
                  </div>
                  <p className="text-xs font-bold text-slate-700">Your picture lands here</p>
                  <p className="text-[11px] text-slate-500">
                    Copy the prompt, make the picture in your own AI, then paste it back — Insert, Insert as
                    Sticker and Set as Background all work exactly as they do for a generated image.
                  </p>
                </div>
              ) : (
                <div className="text-center max-w-sm space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-[#efeafd] text-[#5c4bb8] flex items-center justify-center mx-auto">
                    <Wand2 size={22} />
                  </div>
                  <p className="text-xs font-bold text-slate-700">
                    Ready to Create Artwork
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Pick <strong>Photo</strong>, <strong>Clipart / Sticker</strong>, <strong>Logo</strong>, or <strong>Poster Backdrop</strong> — generate freely with <strong>Puter</strong>, customize aspect ratios, or remove backgrounds for die-cut stickers.
                  </p>
                </div>
              )}

              {errorMsg && (
                <div className="mt-2.5 w-full flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                  <div className="flex items-start gap-2">
                    <AlertCircle size={15} className="flex-shrink-0 mt-0.5 text-rose-600" />
                    <span className="leading-relaxed">{errorMsg}</span>
                  </div>
                  {cloudModel === 'gemini' && (
                    <button
                      type="button"
                      onClick={() => {
                        setCloudModel('puter');
                        setErrorMsg(null);
                        handleGenerate();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#6e56cf] text-white font-bold text-[10px] whitespace-nowrap hover:bg-[#5c4bb8] transition cursor-pointer flex-shrink-0"
                    >
                      Switch to Puter Free AI
                    </button>
                  )}
                </div>
              )}
            </div>
            )}

            {/* Session History & Insert Controls */}
            <div className="space-y-3">
              {history.length > 1 && (
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Recent Creations ({history.length})
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {history.map((item, idx) => (
                      <button
                        key={`${item.seed}-${idx}`}
                        type="button"
                        onClick={() => {
                          setCurrentResult(item);
                          setPrompt(item.prompt);
                        }}
                        className={`w-12 h-12 rounded-lg overflow-hidden border-2 flex-shrink-0 transition cursor-pointer ${
                          currentResult === item
                            ? 'border-indigo-600 shadow-xs'
                            : 'border-[#e5e9ee] opacity-80 hover:opacity-100'
                        }`}
                        title={item.prompt}
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.prompt}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e5e9ee] flex-wrap">
                <button
                  type="button"
                  disabled={!currentResult}
                  onClick={handleDownload}
                  className="py-2 px-3 rounded-xl border border-[#e5e9ee] bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Download size={13} />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  disabled={!currentResult}
                  onClick={handleSetAsBackground}
                  className="py-2 px-3 rounded-xl border border-[#d3c9f9] bg-[#efeafd] hover:bg-[#efeafd] disabled:opacity-40 text-[#5c4bb8] text-xs font-semibold transition cursor-pointer"
                >
                  Set as BG
                </button>
                <button
                  type="button"
                  disabled={!currentResult}
                  onClick={() => handleInsert(true)}
                  className="py-2 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                  title="Insert as frameless die-cut Sticker with contour outline"
                >
                  <Sparkles size={13} />
                  <span>Insert as Sticker</span>
                </button>
                <button
                  type="button"
                  disabled={!currentResult}
                  onClick={() => handleInsert(false)}
                  className="py-2 px-4 rounded-xl bg-[#6e56cf] hover:bg-[#5c4bb8] disabled:bg-slate-300 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ImagePlus size={13} />
                  <span>Insert onto Page</span>
                </button>
              </div>
            </div>
          </div>
          {/* Third column: the Prompt Library — always present, on both tabs.

              What stood here was a frame for the teacher's own AI, and it could not work: Gemini, ChatGPT, Bing
              Create and Ideogram all send X-Frame-Options or frame-ancestors, so the column could only ever
              render an apology. Meanwhile the thing this tab actually lacks is an idea to start from. The library
              is static data, so it filters instantly and works offline. */}
          <div className="md:col-span-3 border-t md:border-t-0 md:border-l border-[#e5e9ee] bg-white flex flex-col min-h-0">
            <div className="px-3 py-2.5 border-b border-[#e5e9ee] space-y-2">
              <div className="flex items-center gap-1.5">
                <BookOpen size={13} className="text-[#5c4bb8]" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Prompt Ideas
                </span>
                <span className="ml-auto text-[9.5px] font-semibold text-slate-400">
                  {visiblePrompts.length}/{PROMPT_LIBRARY.length}
                </span>
              </div>
              <p className="text-[10px] leading-snug text-slate-500">
                Ready-to-use prompts for schools, teachers &amp; office
              </p>

              {/* Search. Category first, then the query — the count above makes the narrowing visible. */}
              <div className="relative">
                <Search
                  size={11}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="search"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder="Search ideas…"
                  aria-label="Search prompt ideas"
                  className="w-full rounded-lg border border-[#e5e9ee] bg-slate-50 pl-6 pr-2 py-1 text-[10.5px] text-slate-700 outline-none focus:bg-white focus:border-[#b3a4f2]"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {PROMPT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setLibraryCategory(cat.id)}
                    aria-pressed={libraryCategory === cat.id}
                    className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold transition cursor-pointer ${
                      libraryCategory === cat.id
                        ? 'bg-[#6e56cf] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 min-h-0">
              {visiblePrompts.length === 0 ? (
                <div className="text-center px-2 py-6">
                  <p className="text-[11px] font-bold text-slate-600">No ideas match that</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Try a category, or a shorter word like “star” or “award”.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLibraryQuery('');
                      setLibraryCategory('all');
                    }}
                    className="mt-2 px-2 py-1 rounded-lg border border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8] text-[10px] font-bold cursor-pointer"
                  >
                    Show all ideas
                  </button>
                </div>
              ) : (
                visiblePrompts.map((entry) => {
                  const loaded = libraryFeedback?.id === entry.id;
                  const active = prompt.trim() === entry.prompt.trim();
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-xl border p-2 transition ${
                        active ? 'border-[#b3a4f2] bg-[#faf8ff]' : 'border-[#e5e9ee] bg-white hover:border-[#d3c9f9]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleUsePrompt(entry)}
                        className="w-full text-left cursor-pointer group"
                        title={entry.prompt}
                      >
                        <div className="flex items-start gap-1.5">
                          <span className="text-[10.5px] font-bold leading-snug text-slate-700 group-hover:text-[#5c4bb8]">
                            {entry.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[9.5px] leading-snug text-slate-500 line-clamp-2">
                          {entry.prompt}
                        </p>
                      </button>

                      <div className="mt-1.5 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleUsePrompt(entry)}
                          className="px-1.5 py-0.5 rounded-md bg-[#efeafd] border border-[#d3c9f9] text-[#5c4bb8] text-[9.5px] font-bold hover:bg-[#e6e0fb] transition cursor-pointer"
                        >
                          Use Prompt
                        </button>
                        {loaded ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9.5px] font-bold flex items-center gap-0.5">
                            <Check size={9} />
                            {libraryFeedback.text}
                          </span>
                        ) : active ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 border border-[#e5e9ee] text-slate-500 text-[9.5px] font-bold">
                            In the box
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
