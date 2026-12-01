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
import { reserveCanvasEdge } from '../../utils/canvasOcclusion';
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


/**
 * The heading of one control group.
 *
 * Six sections used to carry their own copy of this string — same size, same tracking, same colour, written out each
 * time. That is how a panel drifts: one heading ends up 0.25 px off and the column stops looking like a column. One
 * component means the rhythm is a decision rather than six coincidences.
 */
const SectionTitle: React.FC<{ children: React.ReactNode; icon?: React.ReactNode }> = ({ children, icon }) => (
  <h3 className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-faint">
    {icon}
    {children}
  </h3>
);

/**
 * A labelled slider with its value on the right.
 *
 * The value is *always* shown, in tabular figures, because the question a reader asks of a slider they cannot read is
 * "where is it?" — and a bare thumb on a 300 px track cannot answer that. The input keeps its `aria-label`, which is
 * what a screen reader announces; the visible label is a separate span so the two can differ in wording.
 */
const SliderRow: React.FC<{
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
}> = ({ label, value, display, min, max, onChange }) => (
  <label className="block">
    <span className="flex items-baseline justify-between text-[10px] font-semibold text-ink-muted">
      <span>{label}</span>
      <span className="tabular-nums text-ink-body">{display}</span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-0.5 w-full cursor-pointer accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-focus"
      aria-label={label}
    />
  </label>
);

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
    closeWorkspacePanels,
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
   * Take the canvas's right edge, so the page moves left instead of sitting under the panel.
   *
   * The workspace already has the machinery (`utils/canvasOcclusion`): a surface publishes a rectangle and the canvas
   * frames the paper in what is left, animating the room on the same curve the side drawers use.
   *
   * The studio publishes to the *reserved* store rather than the covered one, and that is the whole reason this tool
   * needed a new verb. A pinned panel floats over the pasteboard and makes room only when it happens to cover the
   * paper — a rule that stops a panel opening from jerking a view that was already fine. A dock is not that: the reader
   * opened a work surface that deliberately eats the right edge, and the page is what it was opened to look at. Asking
   * "do I overlap?" would usually answer *no* at fit zoom, nothing would move, and the page would stay centred with
   * half of it behind the dock. So a reserved edge is unconditional, and the paper re-centres in the left-hand part.
   *
   * The rect is measured rather than computed: the panel's height is its content's, and the strip's width is whatever
   * the layout resolved at this window size and display scale. `getBoundingClientRect` is the only honest source for
   * both.
   */
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!isBackdropStudioOpen) {
      reserveCanvasEdge('backdrop-studio', null);
      return undefined;
    }
    const node = panelRef.current;
    if (!node) return undefined;
    const publish = () => {
      const box = node.getBoundingClientRect();
      /* A zero-width box is a panel that has not been laid out yet (or one measured while hidden). Publishing it
         would reserve nothing and then not publish again until a resize — so it is skipped rather than stored. */
      if (box.width < 1 || box.height < 1) return;
      reserveCanvasEdge('backdrop-studio', {
        /* Declared, not inferred: this dock is on the right, whatever its height does to nearest-edge arithmetic. */
        edge: 'right',
        rect: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
      });
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    /* Removed on close *and* on unmount: a stale rect in the store would keep the page padded beside a panel that is
       no longer there. */
    return () => {
      observer.disconnect();
      reserveCanvasEdge('backdrop-studio', null);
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

  /**
   * Opening the studio clears the workspace first.
   *
   * Three full-height columns on a 1280 px window leave the page a sliver, and two of them would be *under* the dock:
   * it is `fixed` to the window's right edge, so an open Inspector would be covered by it and an open drawer would
   * squeeze the page from the other side. The point of the dock is that the page stays large beside it, so opening
   * the studio runs the same gesture as clicking empty canvas — `closeWorkspacePanels`, which folds the drawer, the
   * Inspector and the pinned Layers panel through one existing path rather than three new ones here.
   *
   * It fires on the transition to open, not on mount: a studio already open when this effect first runs (a hot reload,
   * a remount) must not fold panels the reader opened afterwards.
   */
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (isBackdropStudioOpen && !wasOpenRef.current) closeWorkspacePanels();
    wasOpenRef.current = isBackdropStudioOpen;
  }, [isBackdropStudioOpen, closeWorkspacePanels]);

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
     * ask "how does this look on my page?" answers nothing, and the old scrim (`bg-ink/35 backdrop-blur`) dimmed
     * exactly the thing being judged.
     *
     * So the panel docks to the right edge, the document stays fully visible and undimmed to its left, and the canvas
     * is told the strip is taken (see the publish effect above) so the page re-centres in what is left rather than
     * sitting half under the dock.
     *
     * `inset-y-0` + `right-0` + `p-3` rather than `inset-0` with an inner height: at `--sp-ui-scale: 1.25` the root is
     * zoomed, so a `vh` figure would overhang the viewport. Insets follow the zoomed box, and the bottom inset *is*
     * the height — which is why there is no `max-h` either.
     *
     * The wrapper is `pointer-events-none` and the card inside is `pointer-events-auto`, so the 12 px gutter is
     * genuinely empty: a click there reaches the page rather than a full-height invisible sheet swallowing the whole
     * right edge of the workspace.
     *
     * No backdrop dismissal. A click that overshoots the card is a near-miss, not a decision to discard the draft;
     * the × and Escape are the two ways out, and both put the page back.
     */
    <div className="pointer-events-none fixed inset-y-0 right-0 z-50 flex p-3">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-label="Backdrop Studio"
        data-backdrop-studio
        /* 340 px: a column of chips, swatches and sliders, and a footer that has to hold two action pills. Clamped
           off the edge on the narrowest window so the card is never wider than the screen it sits in. */
        className="pointer-events-auto relative flex h-full w-[340px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-[14px] border border-line bg-surface shadow-elevated"
      >
        <header className="flex h-[54px] shrink-0 items-center gap-2.5 border-b border-line-soft pl-3.5 pr-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
            <Wand2 size={14} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[12.5px] font-bold leading-tight text-ink">Backdrop Studio</h2>
            {/*
              One line, and it is the promise rather than a label: with the panel beside the page, "what am I looking
              at?" is the question the header has to answer, and the answer changes with the live switch and the scope.
            */}
            <p className="truncate text-[10px] leading-tight text-ink-muted">
              {liveOnPage
                ? scope === 'all'
                  ? `Draft on all ${project.pages.length} pages · Apply to keep`
                  : 'Draft on this page · Apply to keep'
                : 'Draft hidden · Apply still works'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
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
              onClick={() => setGuideRequest((n) => n + 1)}
              title="How this tool works"
              aria-label="Show the guide"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface-sunken hover:text-ink-body focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus"
            >
              <HelpCircle size={15} />
            </button>
            <button
              type="button"
              onClick={closeStudio}
              title="Close (Esc)"
              aria-label="Close"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface-sunken hover:text-ink-body focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus"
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

        <div className="flex min-h-0 flex-1 flex-col">
          {/* ── what is on the page, and the controls that need no picture ─────────────────── */}
          {/*
            There is no thumbnail here, and this strip is what replaced it.

            A copy of the page could show the *result*; it could not show which motif and which palette produced it. So
            the strip answers the one question the page cannot — naming the motif, showing the live palette's four
            colours together (including a hand-edited one) — and carries the actions that are about the ground itself
            rather than about how it sits: Shuffle, HD, and the PNG download. The live switch belongs beside them,
            because it is the switch for *this* strip's subject.
          */}
          <div className="shrink-0 border-b border-line-soft bg-surface-sunken px-3.5 py-2.5">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-bold leading-tight text-ink" data-chosen-motif>
                  {activeMotif.label}
                  <span className="ml-1.5 font-medium text-ink-muted">{activeMotif.useFor}</span>
                </p>
                <p className="mt-0.5 truncate text-[10px] leading-tight text-ink-faint">
                  {activePaletteLabel} · {pageWidth} × {pageHeight} px
                  {config.hdPrint ? ` · HD ${exportSize.width} × ${exportSize.height}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLiveOnPage((v) => !v)}
                aria-pressed={liveOnPage}
                data-live-preview-toggle
                title={liveOnPage ? 'Stop showing the draft on the page' : 'Show the draft behind your page content'}
                className={`flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus ${
                  liveOnPage
                    ? 'border-accent-line bg-accent-soft text-accent-ink'
                    : 'border-line bg-surface text-ink-muted hover:bg-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${liveOnPage ? 'bg-accent-ink' : 'bg-ink-faint'}`}
                />
                {liveOnPage ? 'Live' : 'Off'}
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              {/* The live palette, in order: ground, second ground, accent, second accent. */}
              <div className="flex items-center gap-1" aria-hidden="true">
                {SWATCHES.map(({ key, label }) => (
                  <span
                    key={key}
                    title={`${label}: ${config.palette[key]}`}
                    className="h-4 w-4 rounded-[5px] border border-line"
                    style={{ backgroundColor: config.palette[key] }}
                  />
                ))}
              </div>
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={shuffle}
                  title="Try another variation of this motif"
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2 text-[10px] font-bold text-ink transition-colors hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus"
                >
                  <Dices size={12} />
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={() => patch({ hdPrint: !config.hdPrint })}
                  aria-pressed={config.hdPrint}
                  title="Render the applied backdrop at twice the resolution, for print"
                  className={`flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[10px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus ${
                    config.hdPrint
                      ? 'border-accent-line bg-accent-soft text-accent-ink'
                      : 'border-line bg-surface text-ink hover:bg-surface-sunken'
                  }`}
                >
                  <Maximize2 size={11} />
                  HD
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  title="Save the ground on its own, as a PNG"
                  aria-label="Download the ground"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus"
                >
                  <Download size={12} />
                </button>
              </div>
            </div>
          </div>

          {/* ── the controls ──────────────────────────────────────────────────────── */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
              <section className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <SectionTitle>Motif</SectionTitle>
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
                <SectionTitle icon={<PaletteIcon size={10} />}>Palette</SectionTitle>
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
                <SectionTitle icon={<ShieldCheck size={10} />}>Text safe zone</SectionTitle>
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
                  <SliderRow
                    label="Strength"
                    value={config.safeZoneStrength ?? 55}
                    display={`${config.safeZoneStrength ?? 55}%`}
                    min={10}
                    max={100}
                    onChange={(value) => patch({ safeZoneStrength: value })}
                  />
                )}
              </section>

              <section className="space-y-2">
                <SectionTitle>Fine-tune</SectionTitle>
                <SliderRow
                  label="Detail"
                  value={config.complexity ?? 5}
                  display={`${config.complexity ?? 5}/10`}
                  min={1}
                  max={10}
                  onChange={(value) => patch({ complexity: value })}
                />
                <SliderRow
                  label="Paper grain"
                  value={config.grain ?? 18}
                  display={`${config.grain ?? 18}%`}
                  min={0}
                  max={100}
                  onChange={(value) => patch({ grain: value })}
                />
              </section>

              {/*
                The hand-off, kept but demoted.

                Cloud AI was a third button in the header, competing with the guide and the × for a 340 px strip — a door
                to another tool outranking the controls of this one. It is not a control of this tool: it is what you
                reach for when the ground needs a *subject* (a puppy, a rice field, a lantern), which no procedural
                motif can draw. So it sits at the end of the list, where a reader arrives after deciding that motifs are
                not it, and it reads as a sentence rather than as an action competing with Apply.
              */}
              <button
                type="button"
                onClick={() => setIsAIImageModalOpen(true)}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] border border-line-soft bg-surface px-2.5 py-2 text-left transition-colors hover:border-accent-line hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
                  <Sparkles size={12} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10.5px] font-bold leading-tight text-ink">Need a subject?</span>
                  <span className="block truncate text-[9.5px] leading-tight text-ink-faint">
                    Cloud AI draws pictures a motif cannot
                  </span>
                </span>
              </button>
            </div>
          </div>

        {/* ── footer: scope, lock, and the two ways to place it ──────────────────── */}
        <footer className="shrink-0 border-t border-line-soft bg-surface px-5 py-2.5">
          {notice && (
            <p role="status" className="mb-2 text-[10px] leading-snug text-ink-muted">
              {notice}
            </p>
          )}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-[9px] bg-line-soft p-0.5" role="group" aria-label="Scope">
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
                  className={`cursor-pointer rounded-[7px] px-2 py-1 text-[10px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus ${
                    scope === option.id ? 'bg-surface text-accent-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <label
              title="A locked backdrop cannot be moved by accident while you lay things over it"
              className="flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold text-ink-body"
            >
              <input
                type="checkbox"
                checked={locked}
                onChange={(e) => setLocked(e.target.checked)}
                className="h-3 w-3 accent-accent"
              />
              <Lock size={10} className="shrink-0 text-ink-faint" />
              <span className="truncate">Lock</span>
            </label>

            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleInsertAsImage()}
                disabled={busy !== null}
                title="Drop the ground on the page as a picture you can move, instead of using it as the page's own ground"
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[10px] font-bold text-ink transition-colors hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-focus disabled:opacity-50"
              >
                {busy === 'Adding…' ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
                <span aria-hidden="true">As image</span>
                <span className="sr-only">Insert as image</span>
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
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3.5 text-[10px] font-bold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-focus disabled:opacity-60"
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
