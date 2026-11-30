/**
 * Backdrop Studio — the procedural renderer, at the page's own size.
 *
 * This is the tool that `Offline Art` should always have been. It used to be one of three engines behind the AI Image
 * Generator's prompt box: a `Create` button, four picture ratios, and a canvas that rendered a 768 px square which
 * was then covered into whatever the page happened to be. For a backdrop — the one job the renderer is genuinely good
 * at — that meant throwing away 46 % of the picture's height on an A4 portrait sheet, and asking a teacher to start
 * by writing a sentence the renderer would only mine for keywords.
 *
 * So: no prompt box. The renderer reads a motif, a palette, a seed and a grain count, and every control here is one of
 * those four. The preview is the page — same aspect, same pixel count — because a backdrop that looks right at 768²
 * and wrong at 794 × 1123 is a backdrop that was never tested at the size it ships at.
 *
 * Layout is two columns and a footer:
 *
 *   ┌ header ──────────────────────────────────────────────────────┐
 *   │  ⬒ Backdrop Studio           1476 × 1088 · HD 2×      ?   ✕  │
 *   ├───────────────┬──────────────────────────────────────────────┤
 *   │ page preview  │ motif chips, grouped                         │
 *   │ (live canvas) │ palette dots + four custom swatches          │
 *   │               │ safe zone, detail, grain                     │
 *   │ shuffle / HD  │                                              │
 *   ├───────────────┴──────────────────────────────────────────────┤
 *   │ This page │ All pages (5)      Lock ☑      Insert · Apply     │
 *   └──────────────────────────────────────────────────────────────┘
 *
 * Tokens only — no raw hex utilities — so `check:dark` stays clean and the studio follows the theme. The canvas is
 * the one place a literal colour is allowed, because it *is* the artwork rather than the chrome around it.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dices,
  Download,
  HelpCircle,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Palette as PaletteIcon,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ColorInput } from '../common/ColorInput';
import { notify } from '../common/NotifyProvider';
import { renderPageModelToCanvas } from '../../utils/canvasRenderer';
import { resolveMasterElementsForProject } from '../../utils/printUtils';
import { GuideGate } from '../common/ToolGuide';
import { isAGuideOpen } from '../../utils/toolGuides';
import { TOOL_GUIDES } from '../../constants/toolGuides';
import {
  BACKDROP_MOTIFS,
  BACKDROP_MOTIF_GROUPS,
  BACKDROP_PALETTES,
  defaultBackdropConfig,
  renderBackdropDataUrl,
  renderBackdropToCanvas,
  resolveBackdropSize,
  type BackdropConfig,
  type BackdropMotif,
  type BackdropPalette,
  type SafeZoneMode,
} from '../../utils/backdropEngine';

const SAFE_ZONES: { id: SafeZoneMode; label: string; hint: string }[] = [
  { id: 'none', label: 'None', hint: 'The motif, untouched' },
  { id: 'soft-light', label: 'Light centre', hint: 'Lifts the middle for dark ink' },
  { id: 'soft-dark', label: 'Dark centre', hint: 'Deepens the middle for white ink' },
];

/** Which swatch a custom edit is for. Named so the four inputs read as one row rather than four anonymous squares. */
const SWATCHES = [
  { key: 'bg1', label: 'Ground' },
  { key: 'bg2', label: 'Ground 2' },
  { key: 'accent1', label: 'Accent' },
  { key: 'accent2', label: 'Accent 2' },
] as const;

export const BackdropStudioModal: React.FC = () => {
  const {
    isBackdropStudioOpen,
    setIsBackdropStudioOpen,
    setIsAIImageModalOpen,
    activePage,
    project,
    applyImageBackdrop,
    insertBackdropAsImage,
  } = usePublisher();

  /*
   * The page's size is not state, and must not be.
   *
   * It used to be synced into `config` by an effect, which meant one rendered frame where the studio still held the
   * previous page's dimensions — long enough for an Apply pressed quickly after a page-size change to render at the
   * old size, which is precisely the cropping bug this tool exists to end, moved one step later. The page's pixels
   * are derived from the page on every render instead, and `config` carries only what the reader chose.
   */
  const pageWidth = activePage.width;
  const pageHeight = activePage.height;

  const [config, setConfig] = useState<BackdropConfig>(() =>
    defaultBackdropConfig(activePage.width, activePage.height)
  );
  /** `config` never carries the page size; this is the one shape the renderer is ever handed. */
  const sized = useMemo<BackdropConfig>(
    () => ({ ...config, width: pageWidth, height: pageHeight }),
    [config, pageWidth, pageHeight]
  );
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [locked, setLocked] = useState(true);
  const [showMargins, setShowMargins] = useState(false);
  /**
   * Show the reader's own page content over the draft backdrop.
   *
   * This is the question the whole tool exists to answer — *does my heading read on this ground?* — and until now the
   * preview answered only half of it: the page's shape and the motif, but never the words that will sit on it. A
   * certificate's title is 40 pt gold on cream, or navy on navy; no amount of motif picking tells you which without
   * looking.
   *
   * Defaults on, because a preview that has to be switched on is a preview most readers never see. It is overlaid,
   * never merged: the export path is untouched, and turning it off leaves the bare ground for judging the motif's
   * own edges.
   */
  const [showContent, setShowContent] = useState(() => activePage.elements.length > 0);
  /** A PNG of the page's own elements, drawn without its background so the draft shows through. */
  const [contentOverlay, setContentOverlay] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [presetId, setPresetId] = useState(BACKDROP_PALETTES[0].id);
  const [customPalette, setCustomPalette] = useState<BackdropPalette>(BACKDROP_PALETTES[0].palette);
  /** Bumped by the header's "?", which reopens the guide past its "don't show this again". Same as its siblings. */
  const [guideRequest, setGuideRequest] = useState(0);


  /* The preview. Runs on every config change, which is cheap: the canvas is displayed at ~420 px, not at page size. */
  const previewSize = useMemo(() => {
    const box = 420;
    const ratio = pageHeight / Math.max(1, pageWidth);
    return { width: Math.round(box), height: Math.round(box * ratio) };
  }, [pageWidth, pageHeight]);

  /**
   * The preview config, whole.
   *
   * The preview renders at the page's *ratio* and at a fixed long edge, never at the page's pixel count: a tabloid
   * page is 1056 × 1632, and repainting that on every slider tick would make the sliders feel broken. The export
   * path renders at the real size, and the two share `paintBackdrop`, so what is on screen is the shape of what will
   * be applied.
   */
  const previewConfig = useMemo<BackdropConfig>(
    () => ({ ...sized, width: previewSize.width, height: previewSize.height, hdPrint: false }),
    [sized, previewSize]
  );

  /**
   * Paint in the ref callback, so a control and its pixels land in the same frame.
   *
   * The old paint was a `useEffect`, which runs *after* React's commit — late enough that the browser may already
   * have painted the frame the click produced. The order was: click → React commits the chosen chip → browser paints
   * → effect repaints the canvas → browser paints again. Measured on the real pipeline (jsdom over a real rasteriser),
   * a motif switch cost 11.4 ms median; the 5.6 ms of painting was never the problem, the frame it was deferred by
   * was. The chip looked chosen and the canvas looked one step behind it.
   *
   * A ref callback is the honest place for this. React invokes it during the commit, before the browser paints, and
   * invokes it again on every commit where it changed identity — so a new `previewConfig` gets a new callback, the
   * element is repainted *in* that commit, and both reach the screen together. Nothing is measured about the DOM, no
   * ref is read during render, and the element is one this component owns: mutating its bitmap changes no output
   * React renders, so the render stays pure in the sense that matters.
   *
   * The detach call (`null`) does nothing: the canvas is not going anywhere, and clearing it would blink the preview.
   */
  const paintPreview = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (!node) return;
      renderBackdropToCanvas(node, previewConfig);
    },
    [previewConfig]
  );

  /*
   * Escape closes the studio, unless a guide is up — the guide claims the key in capture and stops propagation, but
   * two `window` listeners on one Escape is a coin toss decided by registration order, so both stand down explicitly.
   *
   * The guard is not decoration here: this dialog has a rival that the generator does not. The header offers "Cloud
   * AI", and its hand-off closes this studio and opens the other one in the same tick. Without the guard both dialogs
   * are briefly mounted, both hold a `keydown` listener, and one press of Escape closes a card the reader cannot see —
   * which then swallows the next press. `probe-backdrop-studio` caught exactly that.
   */
  useEffect(() => {
    if (!isBackdropStudioOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isAGuideOpen()) {
        setIsBackdropStudioOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBackdropStudioOpen, setIsBackdropStudioOpen]);

  /**
   * The page's content, painted once per element change rather than on every slider tick.
   *
   * `renderPageModelToCanvas(..., transparent)` is the same renderer the PNG and PDF exporters use, so what the
   * preview draws is what will print — not a second, approximate layout that could disagree with the page. It runs
   * at a modest scale because it is a preview: the backdrop path renders at page size, this only has to be crisp at
   * ~420 px.
   */
  useEffect(() => {
    if (!isBackdropStudioOpen) return undefined;
    let cancelled = false;
    if (activePage.elements.length === 0) {
      /*
       * Deferred rather than set synchronously: a synchronous write here is another render in the same commit cycle
       * for a value the first render already implies. The render reads `elements.length === 0` directly and skips
       * the layer, so there is nothing to clear — and if a page is emptied while the studio is open, the next paint
       * clears it.
       */
      const clear = window.setTimeout(() => setContentOverlay(null), 0);
      return () => window.clearTimeout(clear);
    }
    const scale = Math.min(1.5, Math.max(0.5, 640 / Math.max(1, pageWidth)));
    void (async () => {
      try {
        const canvas = await renderPageModelToCanvas(
          activePage,
          scale,
          true,
          resolveMasterElementsForProject(project, activePage)
        );
        if (!cancelled) setContentOverlay(canvas.toDataURL('image/png'));
      } catch {
        /* A preview that cannot draw is not a reason to block the tool; the ground still shows. */
        if (!cancelled) setContentOverlay(null);
      }
    })();
    return () => {
      cancelled = true;
    };
    // The page object is replaced by every edit, so its identity is the dependency that matters.
  }, [isBackdropStudioOpen, activePage, project, pageWidth]);

  const patch = useCallback((next: Partial<BackdropConfig>) => {
    setConfig((prev) => ({ ...prev, ...next }));
    setNotice(null);
  }, []);

  const chooseMotif = (motif: BackdropMotif) => patch({ motif });
  const choosePreset = (id: string) => {
    const preset = BACKDROP_PALETTES.find((p) => p.id === id);
    if (!preset) return;
    setPresetId(id);
    setCustomPalette(preset.palette);
    patch({ palette: preset.palette });
  };
  const editSwatch = (key: keyof BackdropPalette, value: string) => {
    const next = { ...customPalette, [key]: value };
    setCustomPalette(next);
    /* A hand-edited colour is no longer the preset — the dot row should say so rather than lie. */
    setPresetId('');
    patch({ palette: next });
  };

  const shuffle = () => {
    patch({ seed: Math.floor(Math.random() * 999999) });
  };

  const exportSize = useMemo(() => resolveBackdropSize(sized), [sized]);

  const renderForPlacement = (): string => renderBackdropDataUrl(sized);

  const handleApply = async () => {
    setBusy('Applying…');
    setNotice(null);
    try {
      /* One yield so the button can paint its busy state before the raster work blocks the thread. */
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const src = renderForPlacement();
      if (!src) throw new Error('Could not render the backdrop.');
      applyImageBackdrop({
        src,
        name: `Backdrop — ${BACKDROP_MOTIFS.find((m) => m.id === config.motif)?.label ?? config.motif}`,
        scope,
        locked,
        motif: config.motif,
        seed: config.seed,
      });
      /*
       * A toast, not the inline notice this used to set.
       *
       * The studio is a full-screen overlay, so a line printed at the bottom of its own footer is inside the card —
       * and the thing it is confirming is *behind* the card. The receipt belongs where the reader can see both it
       * and the page, which is the app's toast layer: transient, no answer needed, no focus taken, and the studio
       * stays open because the live preview is the reason to stay.
       */
      notify.toast(
        scope === 'all' ? `Applied to all ${project.pages.length} pages` : 'Applied to this page',
        {
          message: scope === 'all' ? 'One Undo brings them all back.' : 'One Undo brings it back.',
          durationMs: 3600,
        }
      );
      setNotice(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not render the backdrop.';
      /* A failure does want the inline line as well: it is the only thing that explains why nothing changed. */
      setNotice(message);
      notify.toast('Could not apply the backdrop', { tone: 'error', message });
    } finally {
      setBusy(null);
    }
  };

  const handleInsertAsImage = async () => {
    setBusy('Adding…');
    setNotice(null);
    try {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const src = renderForPlacement();
      if (!src) throw new Error('Could not render the backdrop.');
      const { width, height } = resolveBackdropSize({ ...sized, hdPrint: false });
      insertBackdropAsImage({
        src,
        name: `Backdrop card — ${BACKDROP_MOTIFS.find((m) => m.id === config.motif)?.label ?? config.motif}`,
        /* Three-quarters of the page, so it lands *on* the page as a card rather than as a second full-page ground. */
        width: Math.round(width * 0.72),
        height: Math.round(height * 0.72),
      });
      notify.toast('Added as a picture', { message: 'It is on the page — move and resize it there.' });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not add the picture.');
    } finally {
      setBusy(null);
    }
  };

  const handleDownload = () => {
    const src = renderBackdropDataUrl(sized);
    if (!src) {
      setNotice('Could not render the backdrop.');
      return;
    }
    const link = document.createElement('a');
    link.href = src;
    link.download = `backdrop-${config.motif}-${pageWidth}x${pageHeight}.webp`;
    link.click();
    setNotice(`Saved at ${exportSize.width} × ${exportSize.height}.`);
  };

  if (!isBackdropStudioOpen) return null;

  const pageCount = project.pages.length;
  const activeMotif = BACKDROP_MOTIFS.find((m) => m.id === config.motif) ?? BACKDROP_MOTIFS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]">
      {/*
        No backdrop dismissal, for the same reason the generator has none: this sheet holds a chosen motif, a palette,
        a seed and a scope, and a click that overshoots the card is a near-miss rather than a decision to discard it.
        The × and Escape are the two ways out.
      */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Backdrop Studio"
        data-backdrop-studio
        /* `h-[min(680px,100%)]` — the shell's own floor, never `vh`, so the 125 % zoom scales the overlay's box. */
        className="relative flex h-[min(680px,100%)] w-full max-w-5xl flex-col overflow-hidden rounded-[16px] border border-line bg-surface shadow-elevated"
      >
        <header className="flex h-[58px] shrink-0 items-center gap-3 border-b border-line-soft px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
            <Wand2 size={17} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[13.5px] font-bold leading-tight text-ink">Backdrop Studio</h2>
            <p className="truncate text-[10.5px] leading-tight text-ink-muted">
              {pageWidth} × {pageHeight} px · {activeMotif.label}
              {config.hdPrint ? ` · HD ${exportSize.width} × ${exportSize.height}` : ''}
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setShowMargins((v) => !v)}
              aria-pressed={showMargins}
              title="Show the page margins"
              className={`flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-[10.5px] font-bold transition-colors ${
                showMargins ? 'bg-accent-soft text-accent-ink' : 'text-ink-muted hover:bg-surface-sunken'
              }`}
            >
              <Maximize2 size={13} />
              Margins
            </button>
            {/*
              Content over the ground. Disabled rather than hidden on an empty page: a control that vanishes is a
              control the reader has to rediscover, and its absence is itself an explanation here.
            */}
            <button
              type="button"
              onClick={() => setShowContent((v) => !v)}
              disabled={activePage.elements.length === 0}
              aria-pressed={showContent}
              title={
                activePage.elements.length === 0
                  ? 'This page has no content yet'
                  : 'Show your page content over the backdrop'
              }
              className={`flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-[10.5px] font-bold transition-colors disabled:cursor-default disabled:opacity-40 ${
                showContent && activePage.elements.length > 0
                  ? 'bg-accent-soft text-accent-ink'
                  : 'text-ink-muted hover:bg-surface-sunken'
              }`}
            >
              <Layers size={13} />
              Content
            </button>
            <button
              type="button"
              onClick={() => setIsAIImageModalOpen(true)}
              className="flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-[10.5px] font-bold text-accent-ink transition-colors hover:bg-accent-soft"
            >
              <Sparkles size={13} />
              Cloud AI
            </button>
            <button
              type="button"
              onClick={() => setGuideRequest((n) => n + 1)}
              title="How this tool works"
              aria-label="Show the guide"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface-sunken"
            >
              <HelpCircle size={15} />
            </button>
            <button
              type="button"
              onClick={() => setIsBackdropStudioOpen(false)}
              title="Close"
              aria-label="Close"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface-sunken"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* The guide rides above the workspace; the tool is already loaded behind it. */}
        <GuideGate
          guide={TOOL_GUIDES['backdrop-studio']}
          open={isBackdropStudioOpen}
          reopenSignal={guideRequest}
        />

        <div className="flex min-h-0 flex-1">
          {/* ── left: the page itself ─────────────────────────────────────────────── */}
          <div className="flex w-[46%] min-w-[300px] shrink-0 flex-col border-r border-line-soft bg-surface-sunken px-5 py-4">
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <div
                className="relative max-h-full overflow-hidden rounded-[10px] border border-line bg-surface shadow-xs"
                style={{ width: previewSize.width, maxWidth: '100%' }}
              >
                <canvas
                  ref={paintPreview}
                  data-backdrop-canvas
                  aria-label={`Backdrop preview: ${activeMotif.label}`}
                  /* Declared here, not only by the painter: an attribute-backed size is correct on the very first
                     frame, so there is never a 300 × 150 flash before the first paint resizes it. */
                  width={previewSize.width}
                  height={previewSize.height}
                  className="block h-auto w-full"
                />
                {/*
                  The reader's own page, at the same scale as the canvas beneath it. It is an `<img>` of the real
                  renderer's output rather than a second DOM tree of the page: the whole point is that it is exactly
                  what will print, and a DOM approximation would be a different thing that merely looked similar.

                  `pointer-events-none` so it cannot intercept the margin-guide toggle's hit area, and it sits under
                  the guide on purpose — the guide is chrome about the page, the content is the page.
                */}
                {showContent && contentOverlay && (
                  <img
                    src={contentOverlay}
                    alt=""
                    data-backdrop-content
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full select-none"
                  />
                )}
                {showMargins && (
                  <div
                    aria-hidden
                    data-backdrop-margins
                    className="pointer-events-none absolute border border-dashed border-accent-line"
                    style={{
                      top: `${(activePage.margins.top / activePage.height) * 100}%`,
                      left: `${(activePage.margins.left / activePage.width) * 100}%`,
                      width: `${((activePage.width - activePage.margins.left - activePage.margins.right) / activePage.width) * 100}%`,
                      height: `${((activePage.height - activePage.margins.top - activePage.margins.bottom) / activePage.height) * 100}%`,
                    }}
                  />
                )}
              </div>
            </div>

            <p className="mt-2 shrink-0 text-center text-[10px] text-ink-faint">
              {pageWidth} × {pageHeight} px
              {activePage.elements.length === 0
                ? ' — an empty page, so only the ground shows'
                : showContent
                  ? ' — your content over the draft ground'
                  : ' — the ground alone'}
            </p>

            <div className="mt-3 flex shrink-0 items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={shuffle}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[10.5px] font-bold text-ink transition-colors hover:bg-surface-sunken"
              >
                <Dices size={13} />
                Shuffle
              </button>
              <button
                type="button"
                onClick={() => patch({ hdPrint: !config.hdPrint })}
                aria-pressed={config.hdPrint}
                className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[10.5px] font-bold transition-colors ${
                  config.hdPrint
                    ? 'border-accent-line bg-accent-soft text-accent-ink'
                    : 'border-line bg-surface text-ink hover:bg-surface-sunken'
                }`}
              >
                <Maximize2 size={13} />
                HD 2×
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[10.5px] font-bold text-ink transition-colors hover:bg-surface-sunken"
              >
                <Download size={13} />
                PNG
              </button>
            </div>
          </div>

          {/* ── right: the controls ───────────────────────────────────────────────── */}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <section className="space-y-2">
              <div className="flex items-baseline justify-between">
                <h3 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-faint">Motif</h3>
                <span className="text-[10px] text-ink-faint">{activeMotif.useFor}</span>
              </div>
              {BACKDROP_MOTIF_GROUPS.map((group) => (
                <div key={group} className="space-y-1">
                  <h4 className="text-[9.5px] font-semibold text-ink-muted">{group}</h4>
                  <div className="flex flex-wrap gap-1">
                    {BACKDROP_MOTIFS.filter((m) => m.group === group).map((motif) => (
                      <button
                        key={motif.id}
                        type="button"
                        onClick={() => chooseMotif(motif.id)}
                        aria-pressed={config.motif === motif.id}
                        title={motif.useFor}
                        className={`cursor-pointer rounded-[7px] border px-2 py-1 text-[10px] font-semibold transition-colors ${
                          config.motif === motif.id
                            ? 'border-accent-line bg-accent-soft text-accent-ink'
                            : 'border-line bg-surface text-ink-body hover:bg-surface-sunken'
                        }`}
                      >
                        {motif.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>

            <section className="space-y-2">
              <h3 className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-faint">
                <PaletteIcon size={10} />
                Palette
              </h3>
              <div className="grid grid-cols-2 gap-1">
                {BACKDROP_PALETTES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => choosePreset(preset.id)}
                    aria-pressed={presetId === preset.id}
                    title={preset.useFor}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-[7px] border px-1.5 py-1 text-left transition-colors ${
                      presetId === preset.id
                        ? 'border-accent-line bg-accent-soft'
                        : 'border-line bg-surface hover:bg-surface-sunken'
                    }`}
                  >
                    <span className="flex shrink-0 -space-x-1" aria-hidden>
                      {[preset.palette.bg1, preset.palette.bg2, preset.palette.accent1, preset.palette.accent2].map(
                        (colour, i) => (
                          <span
                            key={`${preset.id}-${i}`}
                            className="h-3 w-3 rounded-full border border-line"
                            style={{ backgroundColor: colour }}
                          />
                        )
                      )}
                    </span>
                    <span className="truncate text-[10px] font-semibold text-ink-body">{preset.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1.5 rounded-[10px] border border-line bg-surface-sunken p-1.5">
                {SWATCHES.map((swatch) => (
                  <div key={swatch.key} className="flex flex-col items-center gap-0.5">
                    <ColorInput
                      value={customPalette[swatch.key]}
                      onChange={(e) => editSwatch(swatch.key, e.target.value)}
                      className="h-6 w-6 rounded-full border border-line p-0 cursor-pointer"
                      target="fill"
                    />
                    <span className="text-[9px] font-semibold text-ink-muted">{swatch.label}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-faint">
                <ShieldCheck size={10} />
                Text safe zone
              </h3>
              <div className="grid grid-cols-3 gap-1 rounded-[10px] bg-line-soft p-1">
                {SAFE_ZONES.map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => patch({ safeZone: zone.id })}
                    aria-pressed={config.safeZone === zone.id}
                    title={zone.hint}
                    className={`cursor-pointer rounded-[7px] py-1.5 text-[10px] font-bold transition-colors ${
                      config.safeZone === zone.id
                        ? 'bg-surface text-accent-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {zone.label}
                  </button>
                ))}
              </div>
              {config.safeZone !== 'none' && (
                <label className="block">
                  <span className="flex justify-between text-[10px] font-semibold text-ink-muted">
                    <span>Strength</span>
                    <span>{config.safeZoneStrength ?? 55}%</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={config.safeZoneStrength ?? 55}
                    onChange={(e) => patch({ safeZoneStrength: Number(e.target.value) })}
                    className="w-full cursor-pointer accent-accent"
                    aria-label="Safe zone strength"
                  />
                </label>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-faint">Fine-tune</h3>
              <label className="block">
                <span className="flex justify-between text-[10px] font-semibold text-ink-muted">
                  <span>Detail</span>
                  <span>{config.complexity ?? 5}/10</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={config.complexity ?? 5}
                  onChange={(e) => patch({ complexity: Number(e.target.value) })}
                  className="w-full cursor-pointer accent-accent"
                  aria-label="Detail"
                />
              </label>
              <label className="block">
                <span className="flex justify-between text-[10px] font-semibold text-ink-muted">
                  <span>Paper grain</span>
                  <span>{config.grain ?? 18}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.grain ?? 18}
                  onChange={(e) => patch({ grain: Number(e.target.value) })}
                  className="w-full cursor-pointer accent-accent"
                  aria-label="Paper grain"
                />
              </label>
            </section>
          </div>
        </div>

        {/* ── footer: scope, lock, and the two ways to place it ──────────────────── */}
        <footer className="shrink-0 border-t border-line-soft bg-surface px-5 py-2.5">
          {notice && (
            <p role="status" className="mb-2 text-[10px] leading-snug text-ink-muted">
              {notice}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-[10px] bg-line-soft p-1" role="group" aria-label="Scope">
              {(
                [
                  { id: 'active' as const, label: 'This page' },
                  { id: 'all' as const, label: `All pages (${pageCount})` },
                ]
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setScope(option.id)}
                  aria-pressed={scope === option.id}
                  className={`cursor-pointer rounded-[7px] px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                    scope === option.id ? 'bg-surface text-accent-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 text-[10.5px] font-semibold text-ink-body">
              <input
                type="checkbox"
                checked={locked}
                onChange={(e) => setLocked(e.target.checked)}
                className="accent-accent"
              />
              <Lock size={11} className="text-ink-faint" />
              Lock background
            </label>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleInsertAsImage()}
                disabled={busy !== null}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[10.5px] font-bold text-ink transition-colors hover:bg-surface-sunken disabled:opacity-50"
              >
                <ImagePlus size={13} />
                Insert as image
              </button>
              <button
                type="button"
                onClick={() => void handleApply()}
                disabled={busy !== null}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3.5 text-[10.5px] font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {busy ?? 'Apply backdrop'}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
