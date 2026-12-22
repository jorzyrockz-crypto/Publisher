import React, { useCallback, useMemo, useState, useRef, useEffect, useLayoutEffect } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { snapPaperPosition } from '../../utils/artboardSnapping';
import { ARTBOARD_GAP, MAX_ZOOM, MIN_ZOOM } from '../../constants/artboard';
import {
  dockInsets,
  edgeInsets,
  fitZoomFor,
  insetRect,
  overlaps,
  scrollToCentre,
  NO_INSETS,
  type Insets,
  type ViewportRect,
} from '../../utils/canvasInsets';
import { useCanvasOcclusions, useCanvasReserved } from '../../hooks/useCanvasOcclusions';
import { useUiScale } from '../../hooks/useUiScale';
import { liveUiScale } from '../../utils/uiScale';
import { pxPerInchFor } from '../../utils/printSize';
import { computeTarpapelSheetGeometry } from '../../utils/printUtils';
import type { SheetRuler } from './Ruler';
import { REVEAL_ELEMENT_EVENT, REVEAL_MAX_ZOOM, revealScrollOffset, revealTargetOf, revealZoom } from '../../utils/revealElement';

/** How long the canvas takes to settle the paper beside an open panel. Matches the panel's own fade. */
const PANEL_FIT_MS = 160;
/** …and how long after a page switch before it re-fits, so the switch scroll is not fought. */
const PANEL_FIT_SETTLE_MS = 260;
/** Breathing room kept around the paper when fitting beside a panel — the same pad `zoomFit` uses. */
const FIT_PAD_X = 72;
const FIT_PAD_Y = 96;
import { DesignerContextBar } from '../workspace/DesignerContextBar';
import { ArtboardCardChrome } from './ArtboardCardChrome';
import { CanvasLayoutMenu } from './CanvasLayoutMenu';
import { PagePreviewDock } from './PagePreviewDock';
import { PageCanvas } from './PageCanvas';
import { gridStepFor } from '../../utils/gridStep';
import { HorizontalRuler, VerticalRuler } from './Ruler';
import { useCanvasTouchGestures } from '../../hooks/useCanvasTouchGestures';
import { useLiveZoom } from '../../hooks/useLiveZoom';
import { useNonPassiveTouch, useNonPassiveWheel } from '../../hooks/useNonPassiveWheel';
import {
  Plus,
  Hand,
  MousePointer2,
  Sparkles,
} from 'lucide-react';

export const CanvasArea: React.FC = () => {
  const {
    project,
    activePage,
    isEditingMaster,
    setIsEditingMaster,
    masterPages,
    activeMasterId,
    viewMode,
    toolMode,
    setToolMode,
    isRightPanelOpen,
    isLeftPanelOpen,
    printSettings,
    addPage,
    setIsBrandBoardModalOpen,
    setActivePageIndex,
    updatePagePosition,
    zoom,
    setZoom,
    zoomFit,
    rulerVisible,
    addGuide,
    snapToGuides,
    snapToGrid,
    clearSelection,
    closeWorkspacePanels,
    canAddPage,
    pageLimitReason,
    theme,
    isPagePreviewOpen,
    setIsPagePreviewOpen,
  } = usePublisher();

  const [isPanning, setIsPanning] = useState(false);
  const [isSpaceHeld, setIsSpaceHeld] = useState(false);
  const [spreadMode, setSpreadMode] = useState<'reading' | 'pairs'>('reading');
  /** Where a paper is snapping to while it is dragged, in artboard px — drawn as a hairline. */
  const [paperGuides, setPaperGuides] = useState<{ x?: number; y?: number } | null>(null);
  /** Which paper is being carried, so the pasteboard can grow under it without it sticking. */
  const [draggingPage, setDraggingPage] = useState<number | null>(null);
  const lastOriginRef = useRef<{ x: number; y: number } | null>(null);
  const measureFrame = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const didInitialFitRef = useRef(false);
  /** Key of the view/page that was last auto-fitted, so a hand-set zoom is never stomped. */
  const fittedKeyRef = useRef('');

  // Auto-fit the artboard on first mount so Page 1 is fully framed between the
  // rulers and the floating zoom toolbar (critical on 1280x800 laptops where a
  // fixed 80% zoom used to clip the page top/bottom).
  useEffect(() => {
    if (didInitialFitRef.current) return;
    let cancelled = false;
    let frames = 0;

    const tryInitialFit = () => {
      if (cancelled || didInitialFitRef.current) return;
      const el = containerRef.current;
      if (el && el.clientWidth > 160 && el.clientHeight > 160) {
        didInitialFitRef.current = true;
        zoomFit();
        return;
      }
      if (frames++ < 60) {
        requestAnimationFrame(tryInitialFit);
      }
    };

    const raf = requestAnimationFrame(tryInitialFit);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // Only ever run once for the initial load; user zoom is never overridden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fit whenever the view opens or the document/page changes in single view. Keyed on ids
  // rather than on `zoomFit` itself: that callback is re-created whenever the page object
  // changes, and re-firing for that reason would undo a zoom the user just set by hand.
  const zoomFitRef = useRef(zoomFit);
  useEffect(() => {
    zoomFitRef.current = zoomFit;
  }, [zoomFit]);
  useEffect(() => {
    if (viewMode !== 'single' || isEditingMaster) return;
    const key = `${viewMode}:${project.id}:${activePage.id}`;
    if (fittedKeyRef.current === key) return;
    fittedKeyRef.current = key;
    const raf = requestAnimationFrame(() => zoomFitRef.current());
    return () => cancelAnimationFrame(raf);
  }, [viewMode, project.id, activePage.id, isEditingMaster]);

  // Smoothly scroll canvas to active page whenever activePageIndex changes (e.g. clicking in Pages sidebar)
  useEffect(() => {
    if (isEditingMaster || viewMode === 'single') return;
    const container = containerRef.current;
    if (!container) return;
    const target = container.querySelector(
      `[data-canvas-page-id="${activePage.id}"]`
    ) as HTMLElement | null;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
  }, [project.activePageIndex, activePage.id, viewMode, isEditingMaster]);

  // Spacebar hold for temporary Hand/Pan tool, plus H (Hand) and V (Select) shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.isContentEditable ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      ) {
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setIsSpaceHeld(true);
      } else if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) {
        setToolMode('pan');
      } else if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey) {
        setToolMode('select');
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        setZoom(Math.min(4, +(currentZoom() + 0.1).toFixed(2)));
      } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setZoom(Math.max(0.2, +(currentZoom() - 0.1).toFixed(2)));
      } else if (((e.ctrlKey || e.metaKey) && e.key === '0') || (e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'Digit1')) {
        e.preventDefault();
        zoomFitRef.current();
      } else if (((e.ctrlKey || e.metaKey) && e.key === '1') || (e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'Digit0')) {
        e.preventDefault();
        setZoom(1);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpaceHeld(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [setToolMode]);

  const effectivePanMode = toolMode === 'pan' || isSpaceHeld;

  // Zoom is painted straight onto the DOM while a gesture is in flight (see the hook); the
  // scroll position is anchored on the pointer so the artwork does not slide away.
  const { zoomLive, flush: flushZoom, currentZoom } = useLiveZoom({
    containerRef,
    zoom,
    setZoom,
  });


  // Fingers are turned into the mouse events every drag handler here already understands;
  // two fingers pinch-zoom and a long press opens the canvas menu. See the hook for details.
  const { pinchMove: onNativePinchMove, ...touchGestures } = useCanvasTouchGestures({
    containerRef,
    zoom,
    setZoom,
    zoomLive: (value) => zoomLive(value),
    onGestureStart: flushZoom,
  });

  const handleWorkspaceMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    // Commit any zoom still in flight before anything measures the sheet.
    flushZoom();

    const target = e.target as HTMLElement;
    const clickedInsidePage = Boolean(target.closest('.print-page'));
    // The card chrome hangs above the paper, so it is *outside* `.print-page` and would otherwise
    // start a pasteboard pan on mousedown — which is exactly how a grab on the name would fail.
    const clickedArtboardChrome = Boolean(target.closest('.artboard-card-chrome'));
    const clickedButton = Boolean(target.closest('button'));

    if (clickedButton || clickedArtboardChrome) return;

    // Pan when: Hand tool active, Spacebar held, Middle-click (button === 1), or dragging on pasteboard outside pages
    const shouldPan = effectivePanMode || e.button === 1 || !clickedInsidePage;
    if (!shouldPan) return;

    e.preventDefault();
    setIsPanning(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const startScrollLeft = containerRef.current.scrollLeft;
    const startScrollTop = containerRef.current.scrollTop;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!containerRef.current) return;
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      containerRef.current.scrollLeft = startScrollLeft - dx;
      containerRef.current.scrollTop = startScrollTop - dy;
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      setIsPanning(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);

      // The pasteboard is not a place where an object can be. A click there -- a click, not
      // the pan that dragging starts -- is "nothing is selected", so the selection goes with
      // it, and so does the chrome: drawer, Inspector and the pinned Layers panel all fold away.
      // Empty canvas is the one surface that belongs to nobody, which makes it the right place for
      // "give me the page". Panels opened on purpose are still one click each to reopen.
      const dragged = Math.hypot(upEvent.clientX - startX, upEvent.clientY - startY) > 4;
      if (!dragged && !clickedInsidePage && !effectivePanMode && e.button === 0) {
        // Because `mousedown` called `preventDefault()` to allow pasteboard panning, an active
        // contentEditable never receives a native blur. Blur it explicitly so edits flush cleanly.
        const active = document.activeElement as HTMLElement | null;
        if (active?.isContentEditable) active.blur();
        clearSelection();
        closeWorkspacePanels();
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Helper to compute artboard default coordinates for pages without explicit x/y
  /**
   * Empty bands around the papers that the card chrome hangs in, in screen px: the name above the
   * topmost paper, the size below the bottom one, the action column right of the last one. Constant
   * rather than zoom-scaled, because the chrome never shrinks past 0.8 of its design size — the bands
   * only have to clear the largest it is ever drawn.
   */
  const CHROME_BAND_TOP = 40;
  const CHROME_BAND_BOTTOM = 26;
  /** Right of the last paper: the action column that hangs off its right edge. */
  const CHROME_BAND_RIGHT = 48;

  const getArtboardCoords = (idx: number) => {
    const pg = project.pages[idx];
    if (pg.x !== undefined && pg.y !== undefined) {
      return { x: pg.x, y: pg.y };
    }
    let autoX = 80;
    for (let i = 0; i < idx; i++) {
      const prev = project.pages[i];
      const prevX = prev.x ?? autoX;
      autoX = prevX + prev.width + ARTBOARD_GAP;
    }
    return { x: autoX, y: 80 };
  };

  // Dragging a paper / artboard anywhere (left, right, top, bottom), with the same treat as an
  // element drag: papers pull to each other's edges and centres, and the pull is measured in screen
  // pixels so it feels identical at 20% and at 200%.
  const handleArtboardDragStart = (pageIndex: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setActivePageIndex(pageIndex);

    setDraggingPage(pageIndex);
    const initial = getArtboardCoords(pageIndex);
    const dragged = project.pages[pageIndex];
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const others = project.pages
      .map((pg, idx) => ({ ...getArtboardCoords(idx), width: pg.width, height: pg.height }))
      .filter((_, idx) => idx !== pageIndex);

    const onMove = (me: MouseEvent) => {
      const dx = (me.clientX - startClientX) / zoom;
      const dy = (me.clientY - startClientY) / zoom;
      const snap = snapPaperPosition(
        {
          x: initial.x + dx,
          y: initial.y + dy,
          width: dragged.width,
          height: dragged.height,
        },
        others,
        8 / zoom,
        ARTBOARD_GAP
      );
      updatePagePosition(pageIndex, snap.x, snap.y);
      setPaperGuides({ x: snap.guideX, y: snap.guideY });
    };

    const onUp = () => {
      setPaperGuides(null);
      setDraggingPage(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };


  /**
   * The pasteboard has to extend into negative coordinates, because dragging a paper up or left
   * used to hit the edge of the world at x = 20, y = 36 — the canvas looked clamped and a paper
   * could not be parked above or left of its start. The paper's coordinates stay relative to the
   * artboard origin (0, 0); only the drawn container is shifted, by a fixed gutter, so the space
   * around zero is reachable.
   */
  const paperCoords = project.pages.map((_, idx) => getArtboardCoords(idx));
  const ARTBOARD_GUTTER = 360;
  const originX = Math.min(0, ...paperCoords.map((c) => c.x)) - ARTBOARD_GUTTER;
  const originY = Math.min(0, ...paperCoords.map((c) => c.y)) - ARTBOARD_GUTTER;
  let artboardMaxRight = originX + 2400;
  let artboardMaxBottom = originY + 1600;
  project.pages.forEach((pg, idx) => {
    const coords = paperCoords[idx];
    artboardMaxRight = Math.max(artboardMaxRight, coords.x + pg.width + 600);
    artboardMaxBottom = Math.max(artboardMaxBottom, coords.y + pg.height + 500);
  });
  /** Zoomed out, a paper is a postage stamp: the handle either crowds it or says too much. */

  // ── The paper fits beside an open panel ─────────────────────────────────────────────────────
  //
  // The Layers panel floats over the pasteboard's right edge rather than resizing it — it is a tool
  // you keep open, not a mode. So when it opens over the paper you are working on, the canvas moves
  // that paper into the part of the view still free, and puts the view back when the panel closes —
  // unless the view has changed since. Nothing happens at all if the panel is not covering the paper.
  //
  // `docs/layers-canvas-fit-plan.md` is the reasoning; `src/utils/canvasInsets.ts` is the arithmetic.
  const uiScale = useUiScale();
  /** Design units → layout pixels. The painted scale, which the shell's own zoom divides down. */
  const unitScale = zoom / uiScale;
  const occlusions = useCanvasOcclusions();
  /**
   * The edges a dock has taken — Backdrop Studio, and anything else that stops floating and starts reserving.
   *
   * Kept apart from `occlusions` rather than merged into it, because the two trigger differently: a floating panel
   * makes room only when it happens to cover the paper (`paperIsCovered`), a dock always does. Merging them would
   * make the dock's strip arrive only if the paper was under it — which at fit zoom it is not, and the page would
   * end up centred under the panel with half of it out of sight, which is the bug this replaces.
   */
  const reserved = useCanvasReserved();
  const occlusionKey = [
    ...occlusions,
    ...reserved.map((reservation) => reservation.rect),
  ]
    .map((rect) => `${Math.round(rect.left)}:${Math.round(rect.top)}:${Math.round(rect.right)}:${Math.round(rect.bottom)}`)
    .join('|');
  /** What the canvas has to keep clear, in the same shape the fit's geometry wants. */
  const allInsets = (viewport: ViewportRect): Insets => {
    const floating = edgeInsets(viewport, occlusions);
    const docked = dockInsets(viewport, reserved);
    return {
      left: Math.max(floating.left, docked.left),
      top: Math.max(floating.top, docked.top),
      right: Math.max(floating.right, docked.right),
      bottom: Math.max(floating.bottom, docked.bottom),
    };
  };

  /**
   * The room an open panel takes in **single** view.
   *
   * The pasteboard can be scrolled out from under a panel; a single centred page cannot — its position
   * is the layout's idea, and scrolling has no range to move it. So the page gets the room as padding
   * on its centring wrapper, which animates like the scroll does in artboard view.
   */
  const [panelRoom, setPanelRoom] = useState<Insets>(NO_INSETS);
  const fitRafRef = useRef<number | null>(null);
  /** True when a gesture cut the tween short — the view is the person's, so nothing is put back. */
  const fitInterruptedRef = useRef(false);
  const fitPanelKeyRef = useRef('');
  /** The view the room was given in, so switching views while the panel is open re-fits once. */
  const fitViewModeRef = useRef('');
  const fitLastAtRef = useRef(0);
  const fitSessionRef = useRef<{
    zoom: number;
    left: number;
    top: number;
    pageId: string;
    viewport: string;
    fittedZoom?: number;
    fittedLeft?: number;
    fittedTop?: number;
  } | null>(null);

  const viewportBox = (): ViewportRect | null => {
    const box = containerRef.current?.getBoundingClientRect();
    return box ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom } : null;
  };

  /** The part of the canvas the floating panels are not covering. */
  const usableRectNow = (): ViewportRect | null => {
    const viewport = viewportBox();
    return viewport ? insetRect(viewport, allInsets(viewport)) : null;
  };

  /**
   * Should the canvas move? Always while a dock is on screen, and otherwise only if a panel covers the paper.
   *
   * A dock is a decision, not an accident: the reader opened a surface that eats a third of the right edge, so the
   * paper is re-framed whether or not it happened to be underneath. A floating panel is the opposite — it is often
   * open for minutes while the paper sits well clear of it, and re-fitting on every open is the jerk that rule 1 of
   * `docs/layers-canvas-fit-plan.md` exists to prevent.
   */
  const wantsRoom = (): boolean => reserved.length > 0 || paperIsCovered();

  const paperIsCovered = (): boolean => {
    const container = containerRef.current;
    if (!container) return false;
    const el = container.querySelector(`[data-canvas-page-id="${activePage.id}"]`) as HTMLElement | null;
    const box = el?.getBoundingClientRect();
    if (!box) return false;
    // Measure where the paper *would* be with no room given to it. Once the padding is applied the
    // paper no longer overlaps, and a second look would take the room back — oscillation, not a fit.
    const dx = panelRoom.right - panelRoom.left;
    const dy = panelRoom.bottom - panelRoom.top;
    const paper: ViewportRect = {
      left: box.left + dx,
      top: box.top + dy,
      right: box.right + dx,
      bottom: box.bottom + dy,
    };
    return occlusions.some((rect) => overlaps(paper, rect));
  };

  const cancelFitAnimation = (interrupted = false) => {
    if (fitRafRef.current === null) return;
    cancelAnimationFrame(fitRafRef.current);
    fitRafRef.current = null;
    if (interrupted) fitInterruptedRef.current = true;
  };

  /**
   * Ctrl/⌘ + wheel zooms the *workspace*, never the page.
   *
   * This runs as a native, non-passive listener (see `useNonPassiveWheel`) because React 19 attaches
   * `wheel` to the root passively, which makes `preventDefault()` a no-op. The browser's page zoom was
   * therefore winning the gesture and scaling the whole shell — chrome and all. Cancelling first is what
   * makes the canvas the only thing that grows.
   */
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      // Grabbing the canvas mid-tween stops it — nothing fights a gesture in progress.
      cancelFitAnimation(true);
      if (!(e.ctrlKey || e.metaKey)) return;
      // The whole point: stop the browser's page zoom before it starts.
      e.preventDefault();
      if (e.deltaY === 0) return;
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      zoomLive(currentZoom() + delta, { clientX: e.clientX, clientY: e.clientY });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentZoom, zoomLive]
  );

  // The workspace wrapper, not the scroll viewport: the React touch handlers are bound there, so the
  // native twin has to be too or a pinch that starts on the ruler is only half handled.
  const workspaceRef = useRef<HTMLDivElement>(null);
  useNonPassiveWheel(workspaceRef, handleWheel);
  const topStripRef = useRef<HTMLDivElement>(null);
  const leftStripRef = useRef<HTMLDivElement>(null);

  /**
   * The guide being dragged, before it is committed.
   *
   * Local state on purpose: the alternative is writing the project on every mousemove, which re-renders
   * the ribbon, both drawers and every thumbnail to move one hairline — the cost `PageCanvas`'s move-drag
   * already goes out of its way to avoid. Nothing reaches the document until the release.
   */
  const [draftGuide, setDraftGuide] = useState<{
    orientation: 'horizontal' | 'vertical';
    position: number;
    outside: boolean;
  } | null>(null);

  /**
   * Where the active page sits inside each ruler strip, in layout px — the rulers' zero.
   *
   * Previously the strips carried a hardcoded `marginLeft/Top: 40px`, which is a guess at the pasteboard's
   * padding. Measured on a 75 % Letter page, ruler `0"` landed 184 px (2.56 in) left of the paper and the
   * error grew with zoom, because a fixed offset does not scale while the paper does.
   *
   * These are screen-space differences of the two real rectangles (`pageRect.left - hRulerRect.left`), so
   * they hold at any zoom, at any scroll position, at any window size, and with either side panel open —
   * the panels change the strips' rects and the page's rect by the same amount, and a difference of rects
   * cancels that out where an assumption about padding would not.
   *
   * `uiScale` divides because rects are *visual* px (the shell is `zoom`ed) while the contents of the strip
   * are laid out with `margin`/`left` in *layout* px.
   */
  const [rulerOrigin, setRulerOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rulerTrack, setRulerTrack] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  /**
   * The paper's own measured size, in layout px.
   *
   * This is the sheet as the browser actually painted it, so it is the truth the ruler's white band has to
   * end on. Deriving the far edge from `pageLength * zoom` instead accumulates whatever the zoom arithmetic
   * says and the paper does not, which shows up as the band ending a pixel or two short of the sheet.
   */
  const [rulerPaperSize, setRulerPaperSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  /** Pointer position over the paper, in the ruler's own coordinate space (layout px from the track). */
  const [rulerCursor, setRulerCursor] = useState<{ x?: number; y?: number }>({});

  /**
   * The active page's sheet grid, when it is a tarpapel.
   *
   * A tarpapel is N A4 sheets glued together, so the ruler reads in sheets — every seam a major tick, every
   * quarter sheet a minor one. `computeTarpapelMetrics` is the same function the exporter and the print modal
   * use, so the grid on the ruler is the grid the sheets are actually cut on. It is `null` for anything that
   * is not a tarpapel, and paper and banners keep their inch/foot ladders.
   */
  const sheetGrid = useMemo<{ x: SheetRuler; y: SheetRuler } | null>(() => {
    if (printSettings.printMode !== 'tarpapel') return null;
    const g = computeTarpapelSheetGeometry(activePage, printSettings);
    return {
      x: { sheetSize: g.tileWidthPx, count: g.cols, seams: g.seamXs },
      y: { sheetSize: g.tileHeightPx, count: g.rows, seams: g.seamYs },
    };
  }, [printSettings, activePage]);

  /** The paper the rulers measure: the active page in a multi-page view, the only page otherwise. */
  const activePaperEl = useCallback(
    (): HTMLElement | null =>
      containerRef.current?.querySelector<HTMLElement>('[data-paper-active="true"]') ??
      containerRef.current?.querySelector<HTMLElement>('[data-paper-canvas="true"]') ??
      null,
    []
  );

  /**
   * What a guide pulled from a ruler may snap to. Read fresh on every move, so a toggle flipped mid-drag
   * applies without restarting the gesture. Priority is the snap module's job — this only supplies facts.
   */
  const guideSnapForRuler = useCallback(
    (orientation: 'horizontal' | 'vertical') => {
      const vertical = orientation === 'vertical';
      const size = vertical ? activePage.width : activePage.height;
      return {
        otherGuides: snapToGuides
          ? (activePage.guides ?? [])
              .filter((g) => g.orientation === orientation)
              .map((g) => g.position)
          : [],
        margins: vertical
          ? [activePage.margins.left, size - activePage.margins.right]
          : [activePage.margins.top, size - activePage.margins.bottom],
        gridStep: snapToGrid ? gridStepFor(activePage) : null,
        pxPerInch: sheetGrid ? undefined : pxPerInchFor(activePage),
      };
    },
    [activePage, snapToGuides, snapToGrid, sheetGrid]
  );


  /**
   * Pointer → design px on the **active sheet**, measured now.
   *
   * The rulers' own `origin` state is a cached measurement and it goes stale: the paper moves when a panel
   * opens, when the window is resized, when the pasteboard is scrolled — and the origin kept reporting where
   * the paper *had* been (269 px against an actual 251), so every guide landed off by the difference.
   *
   * Rather than chase every way the layout can move, the ruler asks for the answer at the moment it needs it.
   * One `getBoundingClientRect` per pointer move on a sheet that is already painted, and the guide lands under
   * the pointer by construction — no cached origin, no second source of truth to drift from the paper.
   */
  const measureGuide = useCallback(
    (clientX: number, clientY: number, orientation: 'horizontal' | 'vertical'): number => {
      const paper = activePaperEl();
      if (!paper) return 0;
      const rect = paper.getBoundingClientRect();
      // `rect` is visual px and the page is authored in design px, so the scale is the rect over the page's
      // own extent — the browser's real rendering, not an assumed zoom.
      if (orientation === 'horizontal') {
        return (clientY - rect.top) / (rect.height > 0 ? rect.height / Math.max(1, activePage.height) : 1);
      }
      return (clientX - rect.left) / (rect.width > 0 ? rect.width / Math.max(1, activePage.width) : 1);
    },
    [activePaperEl, activePage.width, activePage.height]
  );

  const measureRulers = useCallback(() => {
    const top = topStripRef.current;
    const left = leftStripRef.current;
    const paper = activePaperEl();
    if (!top || !left || !paper) return;
    const scale = uiScale > 0 ? uiScale : 1;
    const paperRect = paper.getBoundingClientRect();
    const topRect = top.getBoundingClientRect();
    const leftRect = left.getBoundingClientRect();
    const next = {
      x: (paperRect.left - topRect.left) / scale,
      y: (paperRect.top - leftRect.top) / scale,
    };
    setRulerOrigin((old) =>
      Math.abs(old.x - next.x) < 0.5 && Math.abs(old.y - next.y) < 0.5 ? old : next
    );
    // The strip can change size without a window resize (a panel opening narrows the viewport), so the
    // track length is measured in the same pass rather than derived from anything.
    const track = { w: topRect.width / scale, h: leftRect.height / scale };
    setRulerTrack((old) =>
      Math.abs(old.w - track.w) < 0.5 && Math.abs(old.h - track.h) < 0.5 ? old : track
    );
    // The far edge of the white band, measured rather than derived: `paperRect` is the sheet itself.
    const size = { w: paperRect.width / scale, h: paperRect.height / scale };
    setRulerPaperSize((old) =>
      Math.abs(old.w - size.w) < 0.5 && Math.abs(old.h - size.h) < 0.5 ? old : size
    );
  }, [activePaperEl, uiScale]);

  // Measured rather than assumed: on every zoom, on scroll, when the page or view changes, and when the
  // shell's own scale moves. A ruler that only measures on mount is a ruler that is right once.
  useLayoutEffect(() => {
    measureRulers();
  }, [
    measureRulers,
    zoom,
    viewMode,
    project.activePageIndex,
    spreadMode,
    isEditingMaster,
    rulerVisible,
    activePage.width,
    activePage.height,
    isLeftPanelOpen,
    isRightPanelOpen,
  ]);

  useEffect(() => {
    const viewport = containerRef.current;
    if (!viewport) return;
    const pending = () => {
      if (measureFrame.current !== null) return;
      measureFrame.current = window.requestAnimationFrame(() => {
        measureFrame.current = null;
        measureRulers();
      });
    };
    viewport.addEventListener('scroll', pending, { passive: true });
    window.addEventListener('resize', pending);

    // ResizeObserver on the two things whose size decides the origin: the ruler container and the paper.
    // Toggling the left rail, opening the Inspector, a zoom change, a page-size/orientation change and a
    // browser resize all move at least one of them, and a rect can change without an event that says so.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(pending);
    for (const el of [viewport, topStripRef.current, leftStripRef.current, activePaperEl()]) {
      if (el) observer?.observe(el);
    }

    return () => {
      viewport.removeEventListener('scroll', pending);
      window.removeEventListener('resize', pending);
      observer?.disconnect();
      if (measureFrame.current !== null) cancelAnimationFrame(measureFrame.current);
    };
    // Everything that decides *which* element is "the paper": the observed node is looked up once, when this
    // effect runs. Switching from Artboard 1 to Artboard 2 does not re-render the two strips, but it does move
    // `[data-paper-active]` onto a different DOM node — so without these the observer stayed bound to the
    // artboard you had just left, and the new one could resize (a page-size change, the panel opening) with the
    // ruler never hearing about it.
  }, [
    measureRulers,
    activePaperEl,
    zoom,
    viewMode,
    isLeftPanelOpen,
    isRightPanelOpen,
    spreadMode,
    project.activePageIndex,
    activePage.id,
    isEditingMaster,
    rulerVisible,
    activePage.width,
    activePage.height,
  ]);

  /**
   * Re-measure while the view is *moving without an event*.
   *
   * Four things move the paper in Artboard view and only two of them are observed. A scroll or a resize raises
   * one; a **wheel/pinch zoom** paints `--sp-zoom` straight onto the DOM for the length of the gesture and
   * commits 180 ms later, and the **panel room** in single view animates `padding` for 160 ms — both move the
   * paper on every frame while raising nothing the ruler listens to. Measuring once on the frame the movement
   * started (which is what the pointer-move remap does) leaves `0"` behind the paper for the rest of it.
   *
   * So the workspace reports the motion itself: capture-phase `scroll` (a scroll event does not bubble, and the
   * element that scrolls is the viewport inside it), `wheel` and `pointerdown` all start a short settle loop.
   * The loop measures every frame until two consecutive frames agree — the true end of any transition — so it
   * costs one cheap rect read per frame for ~200 ms after a gesture and nothing at all while the view is still.
   * Idle `pointermove` deliberately does not start it: that is most of the frame budget and the paper is not
   * moving.
   */
  const settleFrameRef = useRef<number | null>(null);
  /** The last frame's geometry, so the loop knows when the movement has stopped. */
  const settleLastRef = useRef('');
  const settleRaf = useCallback(() => {
    const top = topStripRef.current;
    const left = leftStripRef.current;
    const paper = activePaperEl();
    if (!top || !left || !paper) {
      settleFrameRef.current = null;
      return;
    }
    const scale = uiScale > 0 ? uiScale : 1;
    const paperRect = paper.getBoundingClientRect();
    const topRect = top.getBoundingClientRect();
    const leftRect = left.getBoundingClientRect();
    const now = `${Math.round(paperRect.left)}:${Math.round(paperRect.top)}:${Math.round(paperRect.width)}:${Math.round(paperRect.height)}:${Math.round(topRect.left)}:${Math.round(leftRect.top)}`;
    const settled = now === settleLastRef.current;
    settleLastRef.current = now;

    measureRulers();
    // Re-map the hairline too: the paper moved, so the pointer's ruler coordinate did.
    const point = cursorPointRef.current;
    if (point) {
      const nextX = (point.clientX - topRect.left) / scale;
      const nextY = (point.clientY - leftRect.top) / scale;
      setRulerCursor((old) =>
        old.x !== undefined && Math.abs(old.x - nextX) < 0.5 && Math.abs(old.y! - nextY) < 0.5 ? old : { x: nextX, y: nextY }
      );
    }

    if (settled) {
      settleFrameRef.current = null;
      return;
    }
    settleFrameRef.current = window.requestAnimationFrame(settleRaf);
  }, [activePaperEl, measureRulers, uiScale]);
  const startSettle = useCallback(() => {
    settleLastRef.current = '';
    if (settleFrameRef.current !== null) return;
    settleFrameRef.current = window.requestAnimationFrame(settleRaf);
  }, [settleRaf]);

  useEffect(() => {
    const viewport = containerRef.current;
    if (!viewport) return;
    const onMotion = () => startSettle();
    // Capture, because the scroll happens on the viewport inside the workspace and `scroll` does not bubble.
    // `mousedown` as well as `pointerdown`: carrying an artboard, dragging an element and the container's own
    // scrollbars all move the paper from a press, and a drag delivers `mousemove` to nobody who measures.
    workspaceRef.current?.addEventListener('scroll', onMotion, { capture: true, passive: true });
    viewport.addEventListener('wheel', onMotion, { passive: true });
    window.addEventListener('pointerdown', onMotion, { passive: true });
    window.addEventListener('mousedown', onMotion, { passive: true });
    window.addEventListener('pointerup', onMotion, { passive: true });
    window.addEventListener('mouseup', onMotion, { passive: true });
    return () => {
      workspaceRef.current?.removeEventListener('scroll', onMotion, { capture: true });
      viewport.removeEventListener('wheel', onMotion);
      window.removeEventListener('pointerdown', onMotion);
      window.removeEventListener('mousedown', onMotion);
      window.removeEventListener('pointerup', onMotion);
      window.removeEventListener('mouseup', onMotion);
      if (settleFrameRef.current !== null) cancelAnimationFrame(settleFrameRef.current);
      settleFrameRef.current = null;
    };
  }, [startSettle]);

  /**
   * The pointer in the ruler's coordinate space, tracked on the **workspace**, not on a page.
   *
   * It used to be computed in a page callback, which `PageCanvas` called with the pointer in that page's own
   * design pixels. That is only ever correct for the page that raised the event, and it is raised by *no one* over an
   * inactive artboard or the pasteboard between artboards — so in Artboard view the hairline froze at the last
   * coordinate the active page happened to see and then sat there, stale, while the pointer wandered over its
   * neighbours.
   *
   * Now the listener sits on `workspaceRef` and reads the pointer against the two ruler strips directly, so the
   * hairline is wherever the pointer is: on the active artboard, on an inactive one, or in the gap between
   * them. Both rects are *visual* px and the strips are laid out in *layout* px, so the difference divides by
   * the interface scale exactly as `measureRulers` does.
   */
  const cursorFrameRef = useRef<number | null>(null);
  /** The pointer this frame will map, kept so a move and the frame that follows it never disagree. */
  const cursorPointRef = useRef<{ clientX: number; clientY: number } | null>(null);

  const paintCursor = useCallback(() => {
    cursorFrameRef.current = null;
    const point = cursorPointRef.current;
    const top = topStripRef.current;
    const left = leftStripRef.current;
    if (!point || !top || !left) return;
    const scale = uiScale > 0 ? uiScale : 1;
    const topRect = top.getBoundingClientRect();
    const leftRect = left.getBoundingClientRect();
    const nextX = (point.clientX - topRect.left) / scale;
    const nextY = (point.clientY - leftRect.top) / scale;
    setRulerCursor((old) => {
      if (old.x === undefined || old.y === undefined) return { x: nextX, y: nextY };
      // Sub-pixel movement is not worth a render; the hairline is 1.5 px wide.
      if (Math.abs(old.x - nextX) < 0.5 && Math.abs(old.y - nextY) < 0.5) return old;
      return { x: nextX, y: nextY };
    });
  }, [uiScale]);

  /** One frame in flight at most — a pointer at 1000 Hz must not queue 1000 renders. */
  const scheduleCursor = useCallback(
    (clientX: number, clientY: number) => {
      cursorPointRef.current = { clientX, clientY };
      if (cursorFrameRef.current !== null) return;
      cursorFrameRef.current = window.requestAnimationFrame(paintCursor);
    },
    [paintCursor]
  );

  const handleWorkspacePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      scheduleCursor(e.clientX, e.clientY);
    },
    [scheduleCursor]
  );

  const handleWorkspacePointerLeave = useCallback(() => {
    // Leaving the workspace retires the hairline. A pointer that left while a frame was queued must not get
    // one painted for it a millisecond later, so the queued point is dropped as well.
    cursorPointRef.current = null;
    if (cursorFrameRef.current !== null) {
      cancelAnimationFrame(cursorFrameRef.current);
      cursorFrameRef.current = null;
    }
    setRulerCursor((old) => (old.x === undefined && old.y === undefined ? old : {}));
  }, []);

  /**
   * A view that moves under a cursor that is not moving still moves the hairline.
   *
   * Scrolling is observed (the scroll listener below) and so is the paper's size, but two ways the view moves
   * raise no event the ruler hears: a scroll gesture can still be delivering a frame after the last pointer
   * move, and the panel room in single view animates `padding` for 160 ms — so one measure on the pointer's
   * last frame reported the *first* frame of that motion and the ruler lagged behind the paper for the
   * remainder. Re-mapping from the last known pointer while the view is settling keeps `0"` on the paper.
   */
  const remapCursor = useCallback(() => {
    const point = cursorPointRef.current;
    if (point) scheduleCursor(point.clientX, point.clientY);
  }, [scheduleCursor]);

  useLayoutEffect(() => {
    remapCursor();
  }, [remapCursor, rulerOrigin.x, rulerOrigin.y, uiScale]);

  useEffect(
    () => () => {
      if (cursorFrameRef.current !== null) cancelAnimationFrame(cursorFrameRef.current);
    },
    []
  );

  useNonPassiveTouch(workspaceRef, {
    onMove: (event) => {
      onNativePinchMove(event);
    },
  });

  /**
   * Move zoom and scroll together, and report where it actually settled. Zoom is painted through
   * `useLiveZoom`'s custom property — the same painter the wheel and pinch gestures use — because
   * committing zoom state per frame would re-render the toolbar, both sidebars and every page.
   */
  const animateViewTo = (
    targetZoom: number,
    scrollAt: (zoom: number, progress: number) => { left: number; top: number },
    options: { instant?: boolean; onDone?: (settled: { zoom: number; left: number; top: number }) => void } = {}
  ) => {
    const container = containerRef.current;
    if (!container) return;
    cancelFitAnimation();

    const startZoom = currentZoom();
    const end = scrollAt(targetZoom, 1);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const zoomDelta = Math.abs(targetZoom - startZoom) / Math.max(startZoom, 0.001);
    const travel = Math.hypot(end.left - container.scrollLeft, end.top - container.scrollTop);
    const settle = () => options.onDone?.({ zoom: targetZoom, left: container.scrollLeft, top: container.scrollTop });

    if (options.instant || reduced || (zoomDelta < 0.02 && travel < 24)) {
      zoomLive(targetZoom);
      flushZoom();
      container.scrollLeft = end.left;
      container.scrollTop = end.top;
      settle();
      return;
    }

    // A smooth `scrollIntoView` from a page switch would fight this; taking the axis cancels it.
    container.scrollTo({ left: container.scrollLeft, top: container.scrollTop, behavior: 'instant' as ScrollBehavior });

    const started = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - started) / PANEL_FIT_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      if (progress > 0) zoomLive(startZoom + (targetZoom - startZoom) * eased);
      const scroll = scrollAt(startZoom + (targetZoom - startZoom) * eased, eased);
      container.scrollLeft = scroll.left;
      container.scrollTop = scroll.top;
      if (progress < 1) {
        fitRafRef.current = requestAnimationFrame(step);
        return;
      }
      fitRafRef.current = null;
      zoomLive(targetZoom);
      flushZoom();
      settle();
    };
    fitRafRef.current = requestAnimationFrame(step);
  };

  /**
   * Bring an element into view, for the layer list.
   *
   * The panel's whole purpose is the objects you cannot click — behind a picture, off the paper, far down a busy page —
   * and selecting one used to leave the canvas exactly where it was, so the emerald ring appeared somewhere you were
   * not looking. A list that selects things you then cannot find is half a feature.
   *
   * Two steps, in this order and never merged: zoom if the object is too small to work on, then scroll it to the
   * middle of the free canvas. They cannot be one calculation, because zooming changes every client rect on the page
   * and the scroll offset is derived from those rects. `animateViewTo`'s `instant` path paints the zoom before it
   * calls back, which is the first moment the boxes are true again.
   *
   * The handler is held in a ref and the listener is registered once: this component re-renders on panel insets and
   * page changes, and a listener re-attached on each of those would sometimes miss the event it was meant for.
   */
  const revealRef = useRef<(event: Event) => void>(() => {});
  revealRef.current = (event: Event) => {
    const elementId = revealTargetOf(event);
    const container = containerRef.current;
    if (!elementId || !container) return;
    const host = container.querySelector(`#element-${elementId}`);
    const usable = usableRectNow();
    if (!host || !usable) return;

    if (!container.querySelector('[data-paper-canvas="true"]')) return;

    const scrollTo = () => {
      const box = host.getBoundingClientRect();
      const frame = container.getBoundingClientRect();
      // The object's middle, in the container's own scroll coordinates, so the offset needs no scale factor.
      const point = {
        x: box.left + box.width / 2 - frame.left + container.scrollLeft,
        y: box.top + box.height / 2 - frame.top + container.scrollTop,
      };
      const target = revealScrollOffset(point, usable, { left: frame.left, top: frame.top }, currentZoom());
      container.scrollTo({ left: target.left, top: target.top, behavior: 'smooth' });
      return { box, target };
    };

    const first = host.getBoundingClientRect();
    const targetZoom = revealZoom(
      { width: first.width, height: first.height },
      { width: usable.right - usable.left, height: usable.bottom - usable.top },
      currentZoom(),
      REVEAL_MAX_ZOOM
    );

    if (Math.abs(targetZoom - currentZoom()) < 0.001) {
      scrollTo();
      return;
    }
    // Zoom first, keeping the scroll where it is; the callback then centres the object at the new scale.
    animateViewTo(
      targetZoom,
      () => ({ left: container.scrollLeft, top: container.scrollTop }),
      { instant: true, onDone: () => scrollTo() }
    );
  };

  useEffect(() => {
    const onReveal = (event: Event) => revealRef.current(event);
    window.addEventListener(REVEAL_ELEMENT_EVENT, onReveal);
    return () => window.removeEventListener(REVEAL_ELEMENT_EVENT, onReveal);
  }, []);

  /** Scale the active paper down to fit the free part of the canvas, and centre it there. */
  const fitBesidePanel = (instant = false) => {
    const box = containerRef.current?.getBoundingClientRect();
    const usable = usableRectNow();
    if (!box || !usable) return;

    const index = project.activePageIndex;
    const page = project.pages[index] ?? activePage;
    const targetZoom = fitZoomFor(page, usable, { x: FIT_PAD_X, y: FIT_PAD_Y }, MIN_ZOOM, MAX_ZOOM, currentZoom());

    // Single view: one centred page. The room comes from the layout, and the zoom is the whole
    // animation — there is no scroll to travel across.
    if (viewMode !== 'artboard') {
      setPanelRoom(
        allInsets({ left: box.left, top: box.top, right: box.right, bottom: box.bottom })
      );
      const container = containerRef.current;
      fitLastAtRef.current = performance.now();
      animateViewTo(
        targetZoom,
        () => ({ left: container?.scrollLeft ?? 0, top: container?.scrollTop ?? 0 }),
        {
          instant,
          onDone: (settled) => {
            const session = fitSessionRef.current;
            if (!session) return;
            requestAnimationFrame(() => {
              if (!containerRef.current) return;
              session.fittedZoom = settled.zoom;
              session.fittedLeft = containerRef.current.scrollLeft;
              session.fittedTop = containerRef.current.scrollTop;
            });
          },
        }
      );
      return;
    }

    const coords = getArtboardCoords(index);
    // The paper's middle, in design units relative to the pasteboard origin…
    const point = { x: coords.x + page.width / 2 - originX, y: coords.y + page.height / 2 - originY };
    // …and where that middle has to appear: the centre of the free area. Rects are visual pixels and
    // `scrollLeft` is layout pixels, so the offset and the painted scale both divide by the UI scale.
    const scale = liveUiScale();
    const offset = {
      x: ((usable.left + usable.right) / 2 - box.left) / scale,
      y: ((usable.top + usable.bottom) / 2 - box.top) / scale,
    };

    fitLastAtRef.current = performance.now();
    animateViewTo(targetZoom, (zoomNow) => scrollToCentre(point, zoomNow / scale, offset), {
      instant,
      onDone: (settled) => {
        const session = fitSessionRef.current;
        if (!session) return;
        // A frame later, because zooming out shrinks the pasteboard and the browser then clamps the
        // scroll we just set — the post-clamp values are the ones "untouched" has to compare against.
        requestAnimationFrame(() => {
          if (!containerRef.current) return;
          session.fittedZoom = settled.zoom;
          session.fittedLeft = containerRef.current.scrollLeft;
          session.fittedTop = containerRef.current.scrollTop;
        });
      },
    });
  };

  // Open: remember the view, then make room — only if the panel actually covers the paper. Close:
  // put the view back, but only if it has not been changed since (a peek restores; work does not).
  useEffect(() => {
    if (isEditingMaster) return;
    // Artboard has a pasteboard to scroll; single view has one centred page and gets room instead.
    // The spread layouts frame two pages of their own, so they are left alone.
    if (viewMode !== 'artboard' && viewMode !== 'single') return;
    const container = containerRef.current;
    const open = occlusions.length > 0 || reserved.length > 0;
    const wasOpen = fitPanelKeyRef.current !== '';

    if (open && wasOpen && fitViewModeRef.current !== viewMode) {
      // Changing how the canvas frames pages while the panel is open: ask the new layout for room.
      if (wantsRoom()) fitBesidePanel(true);
    } else if (open && !wasOpen) {
      const box = viewportBox();
      fitInterruptedRef.current = false;
      fitSessionRef.current =
        container && box
          ? {
              zoom: currentZoom(),
              left: container.scrollLeft,
              top: container.scrollTop,
              pageId: activePage.id,
              viewport: `${Math.round(box.right - box.left)}x${Math.round(box.bottom - box.top)}`,
            }
          : null;
      if (wantsRoom()) fitBesidePanel();
    } else if (!open && wasOpen) {
      const session = fitSessionRef.current;
      fitSessionRef.current = null;
      const box = viewportBox();
      const stillHere =
        !!session &&
        !!container &&
        !!box &&
        activePage.id === session.pageId &&
        `${Math.round(box.right - box.left)}x${Math.round(box.bottom - box.top)}` === session.viewport;

      // The room belongs to the panel, not to the snapshot: it always goes back when the panel does.
      setPanelRoom(NO_INSETS);
      if (session && stillHere && container) {
        const untouched =
          !fitInterruptedRef.current &&
          (session.fittedZoom === undefined ||
          (Math.abs(currentZoom() - session.fittedZoom) < 0.003 &&
            Math.abs(container.scrollLeft - (session.fittedLeft ?? 0)) < 8 &&
            Math.abs(container.scrollTop - (session.fittedTop ?? 0)) < 8));
        if (untouched) {
          const from = { left: container.scrollLeft, top: container.scrollTop };
          animateViewTo(session.zoom, (_zoomNow, progress) => ({
            left: from.left + (session.left - from.left) * progress,
            top: from.top + (session.top - from.top) * progress,
          }));
        }
      }
    }

    fitPanelKeyRef.current = open ? occlusionKey : '';
    fitViewModeRef.current = open ? viewMode : '';
    // Reads `activePage`, the occlusions and the geometry helpers as they are at the moment the panel
    // opens or closes — the only two moments this effect acts on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occlusionKey, viewMode, isEditingMaster]);

  // While the panel is open, a new active page is fitted beside it too — instantly, because that is
  // navigation, not a peek. The short delay lets the page-switch scroll start, then takes it over.
  useEffect(() => {
    if (isEditingMaster) return;
    if (viewMode !== 'artboard' && viewMode !== 'single') return;
    if ((occlusions.length === 0 && reserved.length === 0) || !fitSessionRef.current) return;
    const timer = window.setTimeout(() => {
      if (performance.now() - fitLastAtRef.current < PANEL_FIT_SETTLE_MS) return;
      if (wantsRoom()) fitBesidePanel(true);
    }, PANEL_FIT_SETTLE_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage.id, occlusionKey, viewMode, isEditingMaster]);

  useEffect(() => cancelFitAnimation, []);

  /**
   * The pasteboard grows when a paper is carried towards (or past) its top-left corner. The origin
   * shifting moves every paper the other way on screen, so the scroll has to travel with it — else
   * the paper you are dragging stops under your cursor, which is exactly the "the canvas is
   * limited, I can't move around" feeling. Only while a drag is live; a zoom re-layout must not
   * yank the view.
   */
  useLayoutEffect(() => {
    const el = containerRef.current;
    const last = lastOriginRef.current;
    if (el && last && draggingPage !== null && (last.x !== originX || last.y !== originY)) {
      el.scrollLeft += (last.x - originX) * unitScale;
      el.scrollTop += (last.y - originY) * unitScale;
    }
    lastOriginRef.current = { x: originX, y: originY };
  }, [originX, originY, zoom, unitScale, draggingPage]);

  // Group pages into facing spreads ('reading': Cover, [2|3], [4|5], Back; or 'pairs': [1|2], [3|4])
  const spreadGroups: { label: string; pages: { page: typeof activePage; index: number; role: string }[] }[] = [];
  if (spreadMode === 'reading' && project.pages.length > 0) {
    spreadGroups.push({
      label: 'Front Cover',
      pages: [{ page: project.pages[0], index: 0, role: 'Cover' }],
    });
    for (let i = 1; i < project.pages.length; i += 2) {
      if (i === project.pages.length - 1) {
        spreadGroups.push({
          label: 'Back Cover',
          pages: [{ page: project.pages[i], index: i, role: 'Back Cover' }],
        });
      } else {
        spreadGroups.push({
          label: `Spread · Pages ${i + 1} – ${i + 2}`,
          pages: [
            { page: project.pages[i], index: i, role: `Page ${i + 1} (Left)` },
            { page: project.pages[i + 1], index: i + 1, role: `Page ${i + 2} (Right)` },
          ],
        });
      }
    }
  } else {
    for (let i = 0; i < project.pages.length; i += 2) {
      const pair = [{ page: project.pages[i], index: i, role: `Page ${i + 1}` }];
      if (i + 1 < project.pages.length) {
        pair.push({ page: project.pages[i + 1], index: i + 1, role: `Page ${i + 2}` });
      }
      spreadGroups.push({
        label: `Spread ${spreadGroups.length + 1} (Pages ${pair.map((p) => p.index + 1).join(' – ')})`,
        pages: pair,
      });
    }
  }

  const activeMasterName =
    masterPages.find((m) => m.id === activeMasterId)?.name || 'Master A';

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden pasteboard-bg relative select-none">
      {/* Top Header Strip: Corner + Top Ruler */}
      {rulerVisible && (
        <div className="flex h-5 w-full bg-white/90 border-b border-slate-200 z-20 flex-shrink-0 shadow-2xs">
          <div className="w-5 h-5 border-r border-slate-200 flex items-center justify-center bg-slate-50 text-[8px] font-mono font-medium text-slate-400 flex-shrink-0">
            {sheetGrid ? 'sheet' : pxPerInchFor(activePage) < 96 ? 'ft' : 'in'}
          </div>
          <div ref={topStripRef} data-ruler-strip="horizontal" className="flex-1 overflow-hidden relative">
            {/*
              No offset here on purpose. The ruler's zero is the page's own left edge, measured by
              `measureRulers` — a fixed strip offset is what put zero 2.56 inches left of the paper.
            */}
            <HorizontalRuler
              theme={theme}
              trackLength={rulerTrack.w}
              pageLength={activePage.width}
              pageCrossLength={activePage.height}
              zoom={zoom}
              inverseLayoutScale={1 / uiScale}
              pxPerInch={pxPerInchFor(activePage)}
              measuredPageLength={rulerPaperSize.w}
              sheet={sheetGrid?.x}
              origin={rulerOrigin.x}
              cursorX={rulerCursor.x}
              guideSnap={() => guideSnapForRuler('horizontal')}
              measureGuide={measureGuide}
              onGuideDraft={(pos, outside) =>
                setDraftGuide(
                  pos === null ? null : { orientation: 'horizontal', position: pos, outside }
                )
              }
              onAddGuide={(pos) => {
                setDraftGuide(null);
                addGuide('horizontal', pos);
              }}
            />
          </div>
        </div>
      )}

      {/* Main Workspace Area: Left Ruler + Scrollable Pasteboard Canvas */}
      <div
        ref={workspaceRef}
        className="flex flex-1 w-full h-full overflow-hidden relative"
        data-canvas-workspace="true"
        // The ruler's hairline follows the pointer wherever it is in the workspace — the active artboard, an
        // inactive one, the pasteboard between them — and retires when the pointer leaves.
        onPointerMove={handleWorkspacePointerMove}
        onPointerLeave={handleWorkspacePointerLeave}
        {...touchGestures}
      >
        {rulerVisible && (
          <div ref={leftStripRef} data-ruler-strip="vertical" className="w-5 bg-white/90 border-r border-slate-200 z-10 flex-shrink-0 overflow-hidden relative shadow-2xs">
            <VerticalRuler
              theme={theme}
              trackLength={rulerTrack.h}
              pageLength={activePage.height}
              pageCrossLength={activePage.width}
              zoom={zoom}
              inverseLayoutScale={1 / uiScale}
              pxPerInch={pxPerInchFor(activePage)}
              measuredPageLength={rulerPaperSize.h}
              sheet={sheetGrid?.y}
              origin={rulerOrigin.y}
              cursorY={rulerCursor.y}
              guideSnap={() => guideSnapForRuler('vertical')}
              measureGuide={measureGuide}
              onGuideDraft={(pos, outside) =>
                setDraftGuide(pos === null ? null : { orientation: 'vertical', position: pos, outside })
              }
              onAddGuide={(pos) => {
                setDraftGuide(null);
                addGuide('vertical', pos);
              }}
            />
          </div>
        )}

        {draftGuide && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-40"
            style={{
              backgroundColor: draftGuide.outside ? '#ef4444' : 'rgba(6, 182, 212, 0.65)',
              opacity: draftGuide.outside ? 0.45 : 0.8,
              ...(draftGuide.orientation === 'horizontal'
                ? { left: 0, right: 0, top: rulerOrigin.y + draftGuide.position * zoom, height: 0.8 }
                : {
                    top: 0,
                    bottom: 0,
                    left: (rulerVisible ? 20 : 0) + rulerOrigin.x + draftGuide.position * zoom,
                    width: 0.8,
                  }),
            }}
          />
        )}

        {/* Scrollable Pasteboard Workspace */}
        <div
          ref={containerRef}
          data-canvas-viewport="true"
          // Divided by the interface scale: the chrome grows on a big screen, the artwork does not.
          style={{ ['--sp-zoom' as string]: zoom / uiScale }}
          onMouseDown={handleWorkspaceMouseDown}
          className={`flex-1 h-full overflow-auto relative ${
            viewMode !== 'artboard' || isEditingMaster
              ? 'px-32 py-16 flex flex-col items-center'
              : ''
          } ${
            isPanning
              ? 'cursor-grabbing'
              : effectivePanMode
              ? 'cursor-grab'
              : ''
          }`}
        >
          {/* Master Page Mode or Single Page View */}
          {(isEditingMaster || viewMode === 'single') && (
            <div
              data-canvas-page-id={activePage.id}
              className="flex flex-col items-center pb-36 gap-3"
              style={{
                // Room for an open panel, animated on the same curve as the pasteboard's scroll. The insets
                // are visual pixels and padding is layout: divide, or the page is shoved further than the
                // panel is wide (docs/display-scale.md).
                paddingLeft: panelRoom.left ? panelRoom.left / uiScale : undefined,
                paddingRight: panelRoom.right ? panelRoom.right / uiScale : undefined,
                paddingTop: panelRoom.top ? panelRoom.top / uiScale : undefined,
                paddingBottom: panelRoom.bottom ? 144 + panelRoom.bottom / uiScale : undefined,
                transition: 'padding 160ms cubic-bezier(0.22, 0.61, 0.36, 1)',
              }}
            >
              {isEditingMaster && (
                <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-amber-500 text-white shadow-md text-xs font-bold">
                  <Sparkles size={13} />
                  <span>Editing Master: {activeMasterName}</span>
                  <button
                    onClick={() => setIsEditingMaster(false)}
                    className="ml-1 px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-[10px] font-bold transition"
                  >
                    Exit Master
                  </button>
                </div>
              )}
              <PageCanvas guideDraft={draftGuide} onGuideDraftChange={setDraftGuide} />
            </div>
          )}

          {/* Freeform Adobe-style Artboard Canvas (Move papers left/right/top/bottom + Mixed paper sizes!) */}
          {!isEditingMaster && viewMode === 'artboard' && (
            <div
              className="relative flex-shrink-0"
              style={{
                // The bands are what the chrome hangs in, so nothing is ever drawn over artwork and
                // nothing is clipped by the scroll viewport's edges.
                width: `calc(${artboardMaxRight - originX + 80}px * var(--sp-zoom) + ${CHROME_BAND_RIGHT}px)`,
                height: `calc(${artboardMaxBottom - originY + 24}px * var(--sp-zoom) + ${CHROME_BAND_TOP + CHROME_BAND_BOTTOM}px)`,
              }}
            >
              {project.pages.map((pg, idx) => {
                const isActive = idx === project.activePageIndex;
                const coords = getArtboardCoords(idx);
                const screenX = (coords.x - originX) * unitScale;
                const screenY = (coords.y - originY) * unitScale;

                return (
                  <div
                    key={pg.id}
                    data-canvas-page-id={pg.id}
                    style={{ position: 'absolute', left: screenX, top: screenY + CHROME_BAND_TOP }}
                    className="flex flex-col items-start"
                  >
                    {/* The card's chrome: the name above the paper, the three actions in a column
                        down its right edge, the size below it. All of it absolutely positioned, so
                        the paper never moves — `getArtboardCoords` is the coordinate system snapping
                        and dragging use, and anything in flow would shift the artwork down by its
                        own height. Percentages resolve against this wrapper, i.e. the paper's box. */}
                    <ArtboardCardChrome
                      page={pg}
                      index={idx}
                      isActive={isActive}
                      canDelete={project.pages.length > 1}
                      isDragging={draggingPage === idx}
                      onBeginDrag={(event) => handleArtboardDragStart(idx, event)}
                    />

                    <PageCanvas page={pg} pageIndex={idx} />
                  </div>
                );
              })}

              {/* Where the paper under the cursor is snapping to. */}
              {paperGuides?.x !== undefined && (
                <div
                  className="absolute top-0 bottom-0 w-px bg-[#6e56cf] opacity-80 pointer-events-none z-40"
                  style={{ left: (paperGuides.x - originX) * unitScale }}
                />
              )}
              {paperGuides?.y !== undefined && (
                <div
                  className="absolute left-0 right-0 h-px bg-[#6e56cf] opacity-80 pointer-events-none z-40"
                  style={{ top: (paperGuides.y - originY) * unitScale + CHROME_BAND_TOP }}
                />
              )}

              {/* Quick + Add Artboard & + Brand Board buttons positioned near last page */}
              {(() => {
                const lastIdx = project.pages.length - 1;
                const lastPg = project.pages[lastIdx];
                const lastCoords = getArtboardCoords(lastIdx);
                return (
                  <div
                    style={{
                      position: 'absolute',
                      // Measured from the last paper's right edge in screen px, not design px: the
                      // action column hanging off that edge is a fixed 40 px wide at every zoom, so a
                      // zoom-scaled gap would run the "Add Artboard" button into it at 50–70 %.
                      left: (lastCoords.x + lastPg.width - originX) * unitScale + 56,
                      top: (lastCoords.y + 36 - originY) * unitScale + CHROME_BAND_TOP,
                    }}
                    className="flex flex-col gap-2"
                  >
                    <button
                      onClick={() => canAddPage && addPage()}
                      disabled={!canAddPage}
                      title={canAddPage ? undefined : pageLimitReason}
                      className={`flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border-2 border-dashed border-slate-300 bg-white/80 hover:bg-white hover:border-[#d3c9f9] text-slate-600 hover:text-[#5c4bb8] font-semibold text-xs transition-all shadow-xs active:scale-95 ${
                        canAddPage ? '' : 'cursor-not-allowed opacity-50'
                      }`}
                    >
                      <Plus size={15} />
                      <span>Add Artboard</span>
                    </button>
                    <button
                      onClick={() => setIsBrandBoardModalOpen(true)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-[#d3c9f9] bg-[#efeafd] hover:bg-[#efeafd] text-[#5c4bb8] font-semibold text-xs transition-all shadow-xs active:scale-95"
                      title="Convert design to multiple sizes on Brand Board"
                    >
                      <Sparkles size={14} className="text-[#5c4bb8]" />
                      <span>Brand Multi-Size</span>
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Continuous Multi-Page View (All Pages Stacked Vertically) */}
          {!isEditingMaster && viewMode === 'continuous' && (
            <div className="flex flex-col items-center gap-10 pb-36">
              {project.pages.map((pg, idx) => {
                const isActive = idx === project.activePageIndex;
                return (
                  <div key={pg.id} data-canvas-page-id={pg.id} className="flex flex-col items-start gap-1.5">
                    <div
                      onClick={() => setActivePageIndex(idx)}
                      className={`flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                        isActive
                          ? 'bg-[#6e56cf] text-white shadow-xs'
                          : 'bg-white/80 text-slate-600 border border-slate-200 hover:bg-white'
                      }`}
                    >
                      <span>Page {idx + 1}</span>
                      {pg.name && <span className="opacity-75">• {pg.name}</span>}
                    </div>
                    <PageCanvas
                      page={pg}
                      pageIndex={idx}
                    />
                  </div>
                );
              })}

              <button
                onClick={addPage}
                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 hover:bg-white hover:border-[#d3c9f9] text-slate-600 hover:text-[#5c4bb8] font-semibold text-xs transition-all shadow-2xs active:scale-95"
              >
                <Plus size={15} />
                <span>Add New Page</span>
              </button>
            </div>
          )}

          {/* Two-Page Spread View (Side-by-Side) */}
          {!isEditingMaster && viewMode === 'spread' && (
            <div className="flex flex-col items-center gap-12 pb-36">
              <div className="flex items-center gap-1 bg-white/90 backdrop-blur-xs p-1 rounded-full border border-slate-200 shadow-xs text-[10.5px] font-bold">
                <button
                  onClick={() => setSpreadMode('reading')}
                  className={`px-3 py-1 rounded-full transition ${
                    spreadMode === 'reading'
                      ? 'bg-[#6e56cf] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Booklet Facing Spreads
                </button>
                <button
                  onClick={() => setSpreadMode('pairs')}
                  className={`px-3 py-1 rounded-full transition ${
                    spreadMode === 'pairs'
                      ? 'bg-[#6e56cf] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sequential Pairs
                </button>
              </div>

              {spreadGroups.map((group, gIdx) => (
                <div key={gIdx} className="flex flex-col items-center gap-2">
                  <div className="text-[11px] font-semibold text-slate-500 bg-white/80 px-3 py-0.5 rounded-full border border-slate-200 shadow-2xs">
                    {group.label}
                  </div>
                  <div className="flex items-stretch gap-0">
                    {group.pages.map(({ page: pg, index: idx, role }, itemIdx) => (
                      <React.Fragment key={pg.id}>
                        {itemIdx === 1 && (
                          <div
                            className="w-0 border-l-2 border-dashed border-[#d3c9f9] mx-1 self-stretch relative"
                            title="Booklet Center Spine / Fold"
                          />
                        )}
                        <div key={pg.id} data-canvas-page-id={pg.id} className="flex flex-col items-start gap-1">
                          <span
                            onClick={() => setActivePageIndex(idx)}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer ${
                              idx === project.activePageIndex
                                ? 'bg-[#6e56cf] text-white'
                                : 'bg-white/80 text-slate-500 border border-slate-200'
                            }`}
                          >
                            {role}
                          </span>
                          <PageCanvas
                            page={pg}
                            pageIndex={idx}
                          />
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}

              <button
                onClick={addPage}
                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 hover:bg-white hover:border-[#d3c9f9] text-slate-600 hover:text-[#5c4bb8] font-semibold text-xs transition-all shadow-2xs active:scale-95"
              >
                <Plus size={15} />
                <span>Add New Page</span>
              </button>
            </div>
          )}

        </div>

        {/* Floating canvas pill: pointer mode and how many pages you see at once.
            Zoom used to sit here too — a copy of the status bar's cluster, 34 px away, with
            fewer affordances (no typed value, no slider). One home for zoom: the status bar.
            A sibling of the scrolling viewport, not a child: `position: absolute` inside a
            scroll container anchors to the content, so it would scroll away with the page.

            `group` on this wrapper is what lets the page preview above the pill react to the pill
            being hovered — one hover target spanning the card and the pill it belongs to. */}
        {/* No `overflow-x-auto` on this container. It used to carry four view-mode buttons and
            needed to scroll on narrow screens; now it carries two controls and nothing to scroll.
            More importantly, `overflow` clips absolutely positioned children — and `overflow-x:
            auto` computes `overflow-y` to `auto` too — so the layout menu rendered inside it was
            invisible. The menu opens *above* the pill, which requires the pill to stay bleeding. */}
        {/* The page you are on, above the pill: a compact panel that folds away to the left.

            The control is its own handle (`PagePreviewDock`) — a small pill on the card's right
            edge, the same family as the studio drawer's `‹`/`›` tab — rather than a button in the
            pill. The pill is the canvas's toolbar; something that is not about the canvas does not
            belong in it. Keeping the handle OUT of the card also means it never moves: the card
            grows to the left of it, so nothing shifts under the pointer as it opens and closes.

            Shown by a remembered preference, not by hover — the pill's corner is where the pointer
            passes, not rests, so hover-reveal flashed in and out and could not be used deliberately.

            Hidden below `lg`: the pill already crowds a small canvas and the Pages drawer is a tap
            away on the rail there.

            It sits in the same absolutely-positioned cluster as the pill, which is a sibling of the
            scrolling viewport — a card anchored inside the scroll container would scroll away with
            the page. */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col items-end gap-2">
        <PagePreviewDock
          open={isPagePreviewOpen}
          onToggle={() => setIsPagePreviewOpen(!isPagePreviewOpen)}
        />

        <div
          className="max-w-[calc(100%-24px)] flex items-center gap-1 bg-white/95 backdrop-blur-sm px-2.5 py-1.5 rounded-full border border-[#e5e9ee] shadow-[0_8px_28px_rgba(28,44,58,0.12)] text-xs text-[#202833] transition-all"
        >
          {/* Select vs Hand/Pan Tool Switcher */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-full mr-0.5">
            <button
              onClick={() => setToolMode('select')}
              className={`p-1 rounded-full transition ${
                !effectivePanMode
                  ? 'bg-white text-[#5c4bb8] shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Select Tool (V)"
            >
              <MousePointer2 size={12} />
            </button>
            <button
              onClick={() => setToolMode('pan')}
              className={`p-1 rounded-full transition ${
                effectivePanMode
                  ? 'bg-[#6e56cf] text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Hand / Pan Canvas Tool (H or hold Space)"
            >
              <Hand size={12} />
            </button>
          </div>

          {/* One control for "how many pages am I looking at", not four buttons. */}
          <CanvasLayoutMenu />

        </div>
        </div>
      </div>

      {/* Floating centred contextual pill: formatting for the selection, in place */}
      <div
        className={`pointer-events-none absolute ${
          rulerVisible ? 'top-9' : 'top-3'
        } left-0 right-0 flex justify-center px-4 z-30`}
      >
        <DesignerContextBar />
      </div>
    </div>
  );
};
