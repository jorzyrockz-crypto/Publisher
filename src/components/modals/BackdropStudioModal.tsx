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
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Download,
  HelpCircle,
  ImagePlus,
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
import { setCanvasOcclusion } from '../../utils/canvasOcclusion';
import { GuideGate } from '../common/ToolGuide';
import { isAGuideOpen } from '../../utils/toolGuides';
import { TOOL_GUIDES } from '../../constants/toolGuides';
import {
  BACKDROP_MOTIFS,
  BACKDROP_MOTIF_GROUPS,
  BACKDROP_PALETTES,
  defaultBackdropConfig,
  renderBackdropDataUrl,
  renderBackdropPreviewCanvas,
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
    setLiveBackdropPreview,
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
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [presetId, setPresetId] = useState(BACKDROP_PALETTES[0].id);
  const [customPalette, setCustomPalette] = useState<BackdropPalette>(BACKDROP_PALETTES[0].palette);
  /** Bumped by the header's "?", which reopens the guide past its "don't show this again". Same as its siblings. */
  const [guideRequest, setGuideRequest] = useState(0);


  /**
   * There is no preview inside this panel.
   *
   * There was one — a canvas at the page's ratio, with the reader's own content rendered over it and a margin guide on
   * top. It was the right thing when the studio was a full-screen card and that canvas was the only view of the ground.
   * Since the panel docked beside the document, that canvas is a second, smaller, *less accurate* copy of something
   * already on screen: the draft is painted on the real page at the real zoom, with the reader's real text, frames and
   * stickers over it, and the margin guides live there too.
   *
   * Two previews of one decision is a UI that asks to be compared with itself, so the in-panel one is gone. What it
   * cost to keep: an offscreen page render per element edit (`renderPageModelToCanvas`), a data URL for it, a canvas
   * repaint per control change, and three controls that existed only to drive them.
   */

  /**
   * Should the page show the draft?
   *
   * Defaults on and survives a re-open mid-session, because the setting is about *this reader's* way of working, not
   * about this draft. It is a state of its own rather than a constant so the header can offer the off switch: with the
   * panel docked beside the page, "just look at the ground" is a real thing to want, and an overlay you cannot turn
   * off is a mode you are stuck in.
   */
  const [liveOnPage, setLiveOnPage] = useState(true);

  /**
   * Tell the canvas how much of it this panel covers — so the page moves aside instead of sitting under it.
   *
   * The workspace already has exactly this mechanism (`utils/canvasOcclusion`, published by `PinnedPanel`): the canvas
   * measures what floating surfaces cover and fits the paper into the rest. A dock that is `fixed` and silent means the
   * page keeps centring itself under a panel that is on top of it — so the reader opens a preview of their page and the
   * page slides half out of sight.
   *
   * Publishing here costs one entry in a module-level store and gives the canvas the room as padding, animated on the
   * same curve the side drawers use. The rect is measured rather than computed: the panel's height is its content's, and
   * a constant would be wrong the moment the header or footer changes.
   */
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!isBackdropStudioOpen) {
      setCanvasOcclusion('backdrop-studio', null);
      return undefined;
    }
    const node = panelRef.current;
    if (!node) return undefined;
    const publish = () => {
      const box = node.getBoundingClientRect();
      setCanvasOcclusion('backdrop-studio', {
        left: box.left,
        top: box.top,
        right: box.right,
        bottom: box.bottom,
      });
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    /* Removed on close *and* on unmount: a stale rect in the store would keep the page padded beside a panel that is
       no longer there. */
    return () => {
      observer.disconnect();
      setCanvasOcclusion('backdrop-studio', null);
    };
  }, [isBackdropStudioOpen]);

  /**
   * The live sync loop: one render per frame, at most, and never one per slider input.
   *
   * `requestAnimationFrame` is the throttle *and* the coalescer here. A drag emits pointer events faster than the
   * browser can paint — a 120 Hz trackpad over a 60 Hz screen is forty discarded inputs a second — so the frame is
   * the natural unit of "worth showing". The cancel-and-reschedule below means a drag in progress produces exactly
   * one render per painted frame rather than one per event, which is what keeps the sliders smooth: the work is
   * bounded by the refresh rate, not by how fast the pointer moves.
   *
   * The render itself is `renderBackdropPreviewDataUrl` — 640 px on the long side, WebP at 0.85 — because the draft
   * is displayed across a page that is usually zoomed to fit, and a full-resolution render per frame is 80 ms of
   * grain pass to produce pixels the screen cannot show.
   *
   * The cleanup cancels the pending frame, so closing the studio mid-drag cannot push one last preview into a page
   * the reader has already dismissed.
   */
  useEffect(() => {
    if (!isBackdropStudioOpen) return undefined;

    if (!liveOnPage) {
      setLiveBackdropPreview(null);
      return undefined;
    }

    let frame = 0;
    frame = requestAnimationFrame(() => {
      const canvas = renderBackdropPreviewCanvas(sized);
      setLiveBackdropPreview(canvas ? { canvas, scope } : null);
    });

    return () => cancelAnimationFrame(frame);
    /*
     * `sized` carries every control the painter reads — motif, palette, seed, complexity, grain, safe zone, and the
     * page's own pixels — so one dependency covers all of them. `scope` is separate because it changes *where* the
     * draft appears without changing a single pixel of it.
     */
  }, [isBackdropStudioOpen, liveOnPage, sized, scope, setLiveBackdropPreview]);

  /**
   * Revert on unmount — the belt to the close handler's braces.
   *
   * Every path out of the studio is meant to clear the draft: `×`, Escape, and the Cloud AI hand-off all call
   * `setIsBackdropStudioOpen(false)` and so run the `onClose` cleanup. This effect exists for the paths that bypass
   * all of them — a route change, a tab switch, an error boundary unmounting the tree — where the panel disappears
   * without anyone having pressed anything. Without it, a draft would outlive the tool that made it and the page
   * would be showing a backdrop no control owns.
   *
   * Empty deps on purpose: it must run on *unmount*, not whenever the draft changes.
   */
  useEffect(() => () => setLiveBackdropPreview(null), [setLiveBackdropPreview]);

  /**
   * One way out, so the revert cannot be forgotten.
   *
   * The three exits — `×`, Escape, Cloud AI — each used to call `setIsBackdropStudioOpen(false)` directly, which
   * meant three places that had to remember to clear the preview, and a fourth anybody adds later. Closing is now
   * this function, and clearing is inside it. `Apply` does not use it: Apply commits the backdrop first and *then*
   * closes, so the page falls back to a document that already contains what was being previewed.
   */
  const closeStudio = useCallback(() => {
    setLiveBackdropPreview(null);
    setIsBackdropStudioOpen(false);
  }, [setLiveBackdropPreview, setIsBackdropStudioOpen]);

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
        closeStudio();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBackdropStudioOpen, closeStudio]);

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
      /*
       * Clear first, close second — in that order, and in this same tick.
       *
       * The commit above has already put the real backdrop into the document, so the page is about to be correct on
       * its own. Clearing the draft before the panel goes means there is no frame in which both the draft and the
       * committed backdrop are on the page — which would be invisible, since they are the same picture, but would
       * leave the *element* hidden for that frame and, worse, would leave the two things disagreeing if the commit
       * ever became asynchronous. Closing is the observable part; clearing is the correctness.
       */
      setLiveBackdropPreview(null);
      setIsBackdropStudioOpen(false);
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
  /**
   * The palette's name, or the honest absence of one.
   *
   * Editing a swatch sets `presetId` to `''` — a hand-mixed colour is no longer the preset, and saying so is the
   * difference between a readout and a lie. `Custom palette` is what the palette section's own dot row says in that
   * case, so the two agree.
   */
  const activePaletteLabel =
    BACKDROP_PALETTES.find((preset) => preset.id === presetId)?.label ?? 'Custom palette';

  return (
    /*
     * A docked studio, not a dialog over the work.
     *
     * Every other tool here covers the document, because what it makes is a *new thing* — a picture, a collage, a
     * merged certificate — and the reader does not need the page to make it. This tool is the opposite: its output is
     * a change *to the page you are looking at*, and its whole purpose is judging that change. Covering the page to
     * ask "how does this look on my page?" answers nothing, and the old scrim (`bg-ink/35 backdrop-blur`) made it
     * worse by dimming exactly the thing being judged.
     *
     * So the panel docks to the right edge and the document stays fully visible and undimmed to its left. It is
     * `fixed`, not in flow, because docking it in flow would reflow the canvas and shift the page under the reader's
     * eye each time it opened.
     *
     * `top-3 right-3 bottom-3` rather than `inset-0` and an inner height: at `--sp-ui-scale: 1.25` the root is
     * zoomed, so a `vh` figure would overhang the viewport. Insets follow the zoomed box instead, which is why there
     * is no `max-h` either — the bottom inset *is* the height.
     *
     * No backdrop dismissal. A click that overshoots the card is a near-miss, not a decision to discard the draft;
     * the × and Escape are the two ways out, and both put the page back.
     */
    /*
     * `inset-y-*` and a `right` inset rather than `inset-0` plus an inner height: at `--sp-ui-scale: 1.25` the root is
     * zoomed, so a `vh` figure would overhang the viewport. Insets follow the zoomed box, and the bottom inset *is* the
     * height — which is also why there is no `max-h`.
     *
     * The dock is `pointer-events-none` and the card inside is `pointer-events-auto`, so the padding around the card is
     * genuinely empty: a click in that 12 px gutter reaches the page rather than a full-height invisible sheet. Without
     * it the panel would swallow clicks for the whole right edge of the workspace while looking like a floating card.
     */
    <div className="pointer-events-none fixed inset-y-0 right-0 z-50 flex p-3">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-label="Backdrop Studio"
        data-backdrop-studio
        /* 360 px, clamped off the edge on the narrowest window. Narrower than the first dock because the preview strip
           went with the thumbnail: what is left is a column of chips and sliders, and they do not need 380. */
        className="pointer-events-auto relative flex h-full w-[360px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-[14px] border border-line bg-surface shadow-elevated"
      >
        <header className="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-line-soft pl-4 pr-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
            <Wand2 size={14} />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[12.5px] font-bold leading-tight text-ink">Backdrop Studio</h2>
            {/* The promise, always present, never truncated away: it is the one line that explains the dock. */}
            <p className="truncate text-[10px] leading-tight text-ink-muted">
              {liveOnPage
                ? scope === 'all'
                  ? `Live on all ${project.pages.length} pages — Apply to keep`
                  : 'Live on this page — Apply to keep'
                : 'Preview off — Apply still works'}
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {/*
              Margins and Content used to live here, and both were controls *for the panel's own thumbnail* — a dashed
              guide over it, and an image of the page's elements over it. With the thumbnail gone they would have
              nothing to act on.

              Both of the things they showed are already on the page beside the panel and always were: the margin
              guides are the workspace's own (the canvas draws them for every page, toggleable from the status bar),
              and the reader's content is simply *the page*. So they are not re-implemented here — the panel points at
              the page rather than duplicating it.
            */}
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
              onClick={closeStudio}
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

        {/*
          One column, not two.

          The two-column layout belonged to a full-screen card where the preview was half the width. In a 380 px panel
          the preview is a *strip* — it is secondary now, because the real page beside the panel is the big preview —
          and the controls get the rest of the height. Stacking them is the only arrangement that fits, and it is also
          the right one: the reader's eye goes to the document, not to a thumbnail of it.
        */}
        <div className="flex min-h-0 flex-1 flex-col">
          {/*
          What the panel shows instead of a thumbnail: *what is currently chosen*, as chips, and the three actions
          that do not need a picture.

          This is the one thing a copy of the page could not give — the page shows the result, but not which motif and
          which palette produced it. Naming them here means the reader can read the sentence "Parchment on Certificate
          Cream & Gold" while looking at the page, and the next section's chips already carry their pressed state.

          The colour swatches are the live palette, so a hand-edited accent is visible without opening the palette
          section — and it is the *only* place the four colours of the current draft appear together.
        */}
        <div className="flex shrink-0 items-center gap-3 border-b border-line-soft bg-surface-sunken px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="truncate text-[11px] font-bold leading-tight text-ink">{activeMotif.label}</p>
            <div className="flex items-center gap-1" aria-hidden="true">
              {SWATCHES.map(({ key, label }) => (
                <span
                  key={key}
                  title={`${label}: ${config.palette[key]}`}
                  className="h-3.5 w-3.5 rounded-[4px] border border-line-soft"
                  style={{ backgroundColor: config.palette[key] }}
                />
              ))}
            </div>
            <p className="truncate text-[10px] leading-tight text-ink-faint">
              {activePaletteLabel} · {pageWidth} × {pageHeight} px
              {config.hdPrint ? ` · HD ${exportSize.width} × ${exportSize.height}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {/*
              The live switch lives here rather than in the header, and it is a control rather than a badge.

              Beside the chips it reads as part of "what is on the page right now", which is exactly what it toggles — in
              the header it was a fifth icon competing with Cloud AI and Close for a 360px strip, and its state is
              already said in words underneath the title. A badge you cannot press would be a mode you are stuck in:
              with the panel docked, "let me look at the bare ground" is a real request.
            */}
            <button
              type="button"
              onClick={() => setLiveOnPage((v) => !v)}
              aria-pressed={liveOnPage}
              data-live-preview-toggle
              title={liveOnPage ? 'Stop showing the draft on the page' : 'Show the draft behind your page content'}
              className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-[10px] font-bold transition-colors ${
                liveOnPage
                  ? 'border-accent-line bg-accent-soft text-accent-ink'
                  : 'border-line bg-surface text-ink-muted hover:bg-surface-sunken'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${liveOnPage ? 'bg-accent-ink' : 'bg-ink-faint'}`}
              />
              {liveOnPage ? 'Live' : 'Off'}
            </button>
            <button
              type="button"
              onClick={shuffle}
              title="Try another variation of this motif"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:bg-surface-sunken"
            >
              <Dices size={13} />
              <span className="sr-only">Shuffle the seed</span>
            </button>
            <button
              type="button"
              onClick={() => patch({ hdPrint: !config.hdPrint })}
              aria-pressed={config.hdPrint}
              title="Render the applied backdrop at twice the resolution, for print"
              className={`flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[10px] font-bold transition-colors ${
                config.hdPrint
                  ? 'border-accent-line bg-accent-soft text-accent-ink'
                  : 'border-line bg-surface text-ink hover:bg-surface-sunken'
              }`}
            >
              <Maximize2 size={12} />
              HD
            </button>
            <button
              type="button"
              onClick={handleDownload}
              title="Save the ground on its own, as a PNG"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:bg-surface-sunken"
            >
              <Download size={13} />
              <span className="sr-only">Download the ground</span>
            </button>
          </div>
        </div>

        {/* ── the controls ──────────────────────────────────────────────────────── */}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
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
                {busy === 'Adding…' ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
                Insert as image
              </button>
              {/*
                The label states the *promise*, because the panel is beside the page and the page is what the reader
                is looking at: what they see now is a draft, and Apply is what keeps it. `Apply backdrop` described
                the button; this describes the deal.

                No spinner swap here. Apply now closes the panel in the same tick as the commit, so the busy label
                would be committed and then never seen — a state written to satisfy the eye that has already gone.
                `Insert as image` stays open, so it keeps its spinner.
              */}
              <button
                type="button"
                onClick={() => void handleApply()}
                disabled={busy !== null}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3.5 text-[10.5px] font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                <Sparkles size={13} />
                {busy === 'Applying…' ? 'Applying…' : 'Apply backdrop'}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
