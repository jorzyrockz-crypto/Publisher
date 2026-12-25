import React, { useState, useRef, useEffect, useMemo } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { ElementRenderer } from './ElementRenderer';
import { ContextMenu, type ContextMenuState, type MenuItem } from './CanvasContextMenu';
import { SelectionBox } from './SelectionBox';
import { SELECTION_Z } from '../../constants/canvasChrome';
import { calculateSnap, snapThresholdFor, type EqualGap, type SnapEdge } from '../../utils/snapping';
import { SmartGuides } from './SmartGuides';
import { beginGuideGesture } from '../../utils/guideGesture';
import { isOverRuler, type GuideSnapInput } from '../../utils/guideSnap';
import { buildPatternBackgroundStyle } from '../../utils/patternGenerator';
import { computeTarpapelMetrics, computeTarpapelSheetGeometry } from '../../utils/printUtils';
import { pxPerInchFor } from '../../utils/printSize';
import { gridStepFor } from '../../utils/gridStep';
import { resizeTextBox } from '../../utils/textResize';
import { unionBounds } from '../../utils/selectionBounds';
import { collectDragStartPositions } from '../../utils/dragSelection';
import { isPageBackdropElement } from '../../utils/pageBackdrop';
import { createHandlerCache } from '../../utils/handlerCache';
import { useInView } from '../../hooks/useInView';
import { FastPage } from './FastPage';
import { pageFidelity } from '../../utils/pageFidelity';
import { dragOrClick } from '../../utils/pointerIntent';
import { rememberCaretPoint } from '../../utils/textCaret';
import { CANVAS_CHROME, chrome, chromeScale, paperPx } from '../../constants/canvasChrome';
import { imageFit, imageHasFrame, imageMaskClip, panFromDrag, panRoom } from '../../utils/imageFrame';
import { radiusFromAdjustValue } from '../../utils/cornerShape';
import { useImageAspect } from '../../hooks/useImageAspect';
import { PublisherElement, Page, ConnectorElement, ImageElement, PageGuide } from '../../types/publisher';
import {
  AlignCenter,
  ArrowDownToLine,
  ArrowUpToLine,
  Clipboard,
  Copy,
  Crop,
  Group,
  ImageIcon,
  Layers,
  Lock,
  PaintBucket,
  PenLine,
  Pencil,
  QrCode,
  Replace,
  Scissors,
  SendToBack,
  Shapes,
  Table2,
  Trash2,
  Type,
  Ungroup,
  Unlock,
  Wand2,
} from 'lucide-react';
import { PAPER_CANVAS } from '../../utils/paperCanvas';
import { pickPressTarget } from '../../utils/hitTest';

interface PageCanvasProps {
  page?: Page;
  pageIndex?: number;
  cursorX?: number;
  cursorY?: number;
  /** The guide currently being pulled out of a ruler, painted but not yet in the document. */
  guideDraft?: { orientation: 'horizontal' | 'vertical'; position: number; outside: boolean } | null;
  /** Lets the canvas hand a dragged guide's position back, so the ruler can keep showing it. */
  onGuideDraftChange?: (
    guide: { orientation: 'horizontal' | 'vertical'; position: number; outside: boolean } | null
  ) => void;
}

/**
 * One guide: a hairline you can see, inside a band you can grab, and a thing you can select.
 *
 * Two bugs were fixed in this markup. It was a `1px` box inside the page's `transform: scale(...)`, so it
 * measured one *design* pixel — invisible at 25 % zoom, a 2 px slab at 200 %; the line is now `chrome(1, zoom)`.
 * And the element *was* the hairline, so the hit target was 1 px against 8–10 px selection handles; it is now
 * an 11 screen-px invisible band with the hairline drawn inside it.
 *
 * Deleting is deliberately *not* double-click. A double-click on a 1 px line is far too easy to trigger while
 * aiming at it, and it was the only way to remove one. Now a guide can be selected (click it, or `Tab` to it)
 * and removed with `Delete`/`Backspace`, dragged back onto a ruler, or cleared in bulk from Overlays.
 */
/** Exported so the guide checks can drive the real component, not a stand-in. */
export const GuideLine: React.FC<{
  guide: PageGuide;
  zoom: number;
  pageWidth: number;
  pageHeight: number;
  selected: boolean;
  /** Page px → screen px threshold needs the zoom; the position maths uses the surface rect. */
  surfaceRef: React.RefObject<HTMLDivElement | null>;
  snap: () => Omit<GuideSnapInput, 'raw' | 'pageSize' | 'zoom' | 'orientation' | 'shift' | 'alt'>;
  onMove: (id: string, position: number, options?: { transient?: boolean }) => void;
  onRemove: (id: string) => void;
  onSelect: (id: string | null) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragCancel: () => void;
}> = ({
  guide,
  zoom,
  pageWidth,
  pageHeight,
  selected,
  surfaceRef,
  snap,
  onMove,
  onRemove,
  onSelect,
  onDragStart,
  onDragEnd,
  onDragCancel,
}) => {
  const [dragging, setDragging] = React.useState(false);
  const [outside, setOutside] = React.useState(false);
  const horizontal = guide.orientation === 'horizontal';
  const GRAB = 11;

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    onSelect(guide.id);

    const surface = surfaceRef.current;
    if (!surface) return;
    const rect = surface.getBoundingClientRect();
    const axisSize = horizontal ? pageHeight : pageWidth;
    // `rect` is already scaled, so dividing by the page's own extent converts screen px to page px.
    const scale = (horizontal ? rect.height : rect.width) / Math.max(1, axisSize);
    const start = guide.position;

    // The move is *transient* from the first frame, so the drag never writes history; `endInteraction`
    // closes one undo step on release and `cancelInteraction` throws the whole thing away on Escape.
    onDragStart();
    setDragging(true);

    beginGuideGesture(event.nativeEvent, {
      orientation: guide.orientation,
      zoom,
      pageSize: axisSize,
      pagePositionAt: (e) => {
        // The rect is read once at press time; the paper does not move under a drag, and re-reading it per
        // move would cost a layout flush per frame.
        return (horizontal ? e.clientY - rect.top : e.clientX - rect.left) / (scale || 1);
      },
      // The cancel zone is the ruler, not the sheet's edge: dragging a guide back onto a ruler deletes it,
      // and a guide is otherwise free to sit on the pasteboard.
      isOutsidePage: (e) => isOverRuler(e.clientX, e.clientY, 0),
      snap,
      onDraft: (position, isOutside) => {
        setOutside(isOutside);
        if (position !== null) onMove(guide.id, position, { transient: true });
      },
      onCommit: (position) => {
        onMove(guide.id, position, { transient: true });
        setDragging(false);
        setOutside(false);
        onDragEnd();
      },
      onOutside: () => {
        // Released back on a ruler: the guide is deleted, and the whole thing is one undo step. The
        // snapshot taken by `beginInteraction` still holds the guide at `start`, so the delete's undo
        // restores it where it was picked up without any extra write here.
        setDragging(false);
        setOutside(false);
        onDragEnd();
        onRemove(guide.id);
      },
      onCancel: () => {
        // Escape: back to where it started, and no history entry — `cancelInteraction` restores the
        // snapshot without recording a step.
        setDragging(false);
        setOutside(false);
        onMove(guide.id, start, { transient: true });
        onDragCancel();
      },
    });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      event.stopPropagation();
      onRemove(guide.id);
    }
    if (event.key === 'Escape') onSelect(null);
  };

  const thickness = chrome(1, zoom);
  const band = chrome(GRAB, zoom);
  const offset = `calc(${band} / -2)`;
  const danger = outside;
  const color = danger ? '#ef4444' : selected ? '#6e56cf' : 'rgba(6, 182, 212, 0.55)';

  return (
    <div
      data-guide-id={guide.id}
      data-guide-orientation={guide.orientation}
      data-guide-selected={selected ? 'true' : undefined}
      data-guide-outside={danger ? 'true' : undefined}
      tabIndex={0}
      role="separator"
      aria-orientation={horizontal ? 'horizontal' : 'vertical'}
      aria-label={`${horizontal ? 'Horizontal' : 'Vertical'} guide at ${Math.round(guide.position)} px`}
      className={`absolute no-print group z-40 outline-none ${
        horizontal ? 'w-full' : 'h-full'
      } ${horizontal ? 'cursor-ns-resize' : 'cursor-ew-resize'}`}
      style={{
        top: horizontal ? guide.position : 0,
        left: horizontal ? 0 : guide.position,
        ...(horizontal
          ? { height: band, marginTop: offset, width: '100%' }
          : { width: band, marginLeft: offset, height: '100%' }),
        background: dragging || selected ? 'rgba(110, 86, 207, 0.08)' : 'transparent',
        opacity: danger ? 0.55 : 1,
        touchAction: 'none',
      }}
      title={`${Math.round(guide.position)} px · drag to move, drag onto a ruler or press Delete to remove`}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onFocus={() => onSelect(guide.id)}
    >
      <div
        data-guide-line="true"
        className="absolute"
        style={{
          backgroundColor: color,
          ...(horizontal
            ? { left: 0, right: 0, top: `calc(50% - ${thickness} / 2)`, height: thickness }
            : { top: 0, bottom: 0, left: `calc(50% - ${thickness} / 2)`, width: thickness }),
        }}
      />
      {/* The readout is shown on hover AND while dragging, which is when you need the number. */}
      <div
        data-guide-readout="true"
        className={`absolute text-white text-[9px] px-1 py-0.5 rounded shadow pointer-events-none whitespace-nowrap ${
          dragging || selected ? 'block' : 'hidden group-hover:block'
        }`}
        style={{
          backgroundColor: color,
          ...(horizontal ? { top: '100%', left: 4 } : { left: '100%', top: 4 }),
        }}
      >
        {Math.round(guide.position)}px
      </div>
    </div>
  );
};

export const PageCanvas: React.FC<PageCanvasProps> = React.memo(({
  page,
  pageIndex,
  guideDraft,
  onGuideDraftChange,
}) => {
  const {
    project,
    activePage,
    setActivePageIndex,
    selectedElementIds,
    isEditingMaster,
    setIsEditingMaster,
    masterPages,
    activeMasterId,
    getMasterElementsForPage,
    toolMode,
    hasClipboard,
    zoom,
    guidesVisible,
    gridVisible,
    tarpapelOverlayVisible,
    printSettings,
    snapToGuides,
    snapToGrid,
    selectElement,
    selectElements,
    clearSelection,
    closeWorkspacePanels,
    updateElement,
    updateElementsBatch,
    beginInteraction,
    endInteraction,
    cancelInteraction,
    deleteSelectedElements,
    duplicateSelectedElements,
    copySelectedElements,
    pasteElements,
    toggleElementLock,
    bringToFront,
    sendToBack,
    bringForward,
    sendBackward,
    addTextBox,
    addQRCode,
    selectAll,
    undo,
    redo,
    removeGuide,
    moveGuide,
    fillPlaceholderFromImageElement,
    openCollageEditor,
    openCollageControl,
    groupSelected,
    ungroupSelected,
    liveBackdropPreview,
    formatPainterStyle,
    clearFormatPainter,
    applyFormatPainter,
  } = usePublisher();

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  /*
   * The guides are now edges, not bare numbers: which of the box's three edges found the line, and which box the
   * line belongs to. That is what lets the line span just the two boxes instead of the whole sheet, and the badge
   * say "centre" rather than leaving the person to guess why the box stopped moving.
   */
  const [activeAlignEdgeH, setActiveAlignEdgeH] = useState<SnapEdge | undefined>();
  const [activeAlignEdgeV, setActiveAlignEdgeV] = useState<SnapEdge | undefined>();
  /** The matched neighbouring gap, when the move is holding a rhythm rather than landing on a line. */
  const [activeEqualGap, setActiveEqualGap] = useState<EqualGap | null>(null);
  /**
   * The stretch of each guide the two boxes share — the range of the elements the line belongs to, unioned with
   * the moving box. Without it the guide is a line across the whole sheet that says "something lined up
   * somewhere"; with it, the line visibly joins the two boxes it is about.
   */
  const [activeGuideBox, setActiveGuideBox] = useState<{
    moved: { x: number; y: number; width: number; height: number };
    owner: { x: number; y: number; width: number; height: number } | null;
  } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  // A blur (including Escape) must close the contentEditable session, not merely remove focus.
  const endTextEditing = React.useCallback(() => setEditingTextId(null), []);
  // If selection is cleared or changed externally (e.g. clicking the grey pasteboard where
  // preventDefault() suppresses blur), never leave editingTextId latched on an unselected box.
  useEffect(() => {
    if (editingTextId && !selectedElementIds.includes(editingTextId)) {
      setEditingTextId(null);
    }
  }, [editingTextId, selectedElementIds]);
  // Image whose frame is lifted so the photo can be moved inside it.
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [dragOverPlaceholderId, setDragOverPlaceholderId] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);

  const targetPage = page || activePage;

  /**
   * The stretch of a guide the two boxes share.
   *
   * A line across the whole sheet says "something lined up"; a line that runs from one box to the other says
   * *what* lined up. When the snapped line belongs to another element, the span is the union of that element and
   * the moving box along the line's perpendicular; a page line or a user guide belongs to nothing, so there is no
   * span and the line stays full length.
   */
  const guideSpan = (axis: 'vertical' | 'horizontal'): { from: number; to: number } | undefined => {
    const box = activeGuideBox;
    if (!box?.owner) return undefined;
    const start = axis === 'vertical' ? 'y' : 'x';
    const size = axis === 'vertical' ? 'height' : 'width';
    return {
      from: Math.min(box.moved[start], box.owner[start]),
      to: Math.max(box.moved[start] + box.moved[size], box.owner[start] + box.owner[size]),
    };
  };

  /**
   * The grid step, in design px — the same number the overlay draws and the snap pulls to.
   *
   * A constant 24 px was the whole of the old grid: not an inch subdivision, not tied to the page, and it could
   * not be snapped to because `snapToGrid` was never read. Now the step follows the publication the way the
   * ruler does — half an inch on paper, six on a banner (where an inch is a smudge across a room) — so the
   * lines on screen are the lines a drag lands on.
   */
  const gridStep = gridStepFor(targetPage);
  const targetPageIndex = pageIndex !== undefined ? pageIndex : project.activePageIndex;
  const isActivePage = targetPageIndex === project.activePageIndex;

  /*
   * How much of this page to paint.
   *
   * The active page is always full. A page that is on screen is always full. Everything else — the other
   * five to nineteen pages of a booklet in the artboard or continuous view — is drawn light until it is
   * either scrolled into view or zoomed up to reading size. `utils/pageFidelity.ts` is the rule and the
   * reasoning; this is where the decision is made, once, and handed to the two branches below.
   *
   * The observer is the one Home uses for its cards: it fires once, cheap, and disconnects.
   */
  const [frameRef, frameInView] = useInView<HTMLDivElement>({ rootMargin: '240px' });
  const fidelity = pageFidelity({ isActive: isActivePage, inView: frameInView || zoom >= 0.999, zoom });
  const isFast = fidelity === 'fast';

  const canvasRef = useRef<HTMLDivElement>(null);

  /**
   * Which guide is selected, if any — the thing `Delete` acts on.
   *
   * Local, not document state: selection is a view concern, and putting it in the project would make
   * selecting a hairline an undoable document change. It is cleared whenever the page changes, because a
   * guide id from the previous page means nothing here.
   */
  const [selectedGuideId, setSelectedGuideId] = React.useState<string | null>(null);

  /**
   * What a guide may snap to, in priority order — read fresh on every move so a toggle flipped mid-drag
   * takes effect without restarting the gesture.
   *
   * Centre and margins always apply (margins only while they are being shown, because a guide snapping to a
   * line the user cannot see is a mystery); other guides only while `snapToGuides` is on; the grid only while
   * `snapToGrid` is on, matching the element snap exactly.
   */
  const guideSnapFor = React.useCallback(
    (guide: PageGuide) => {
      const vertical = guide.orientation === 'vertical';
      const size = vertical ? targetPage.width : targetPage.height;
      const others = (targetPage.guides ?? [])
        .filter((g) => g.id !== guide.id && g.orientation === guide.orientation)
        .map((g) => g.position);
      // Margins are always painted on the page (the dashed boundary), so they are always a snap target.
      // A guide snapping to a line nobody can see would be a mystery, which is the only case that would
      // warrant a toggle — and there isn't one.
      const marginLines = vertical
        ? [targetPage.margins.left, size - targetPage.margins.right]
        : [targetPage.margins.top, size - targetPage.margins.bottom];
      // Shift's clean increments: a tenth of an inch on paper. A tarpapel counts sheets rather than
      // length, so there is no inch scale to snap to and the module falls back to whole 10 px.
      const isTarpapel = Boolean(printSettings?.tarpapelCols && printSettings.tarpapelCols > 1);
      return {
        otherGuides: snapToGuides ? others : [],
        margins: marginLines,
        gridStep: snapToGrid ? gridStep : null,
        pxPerInch: isTarpapel ? undefined : pxPerInchFor(targetPage),
      };
    },
    [targetPage, snapToGuides, snapToGrid, gridStep, printSettings]
  );

  /**
   * Where the dragged elements currently *look* like they are.
   *
   * Moving an object used to write new x/y into the document on every frame, which re-rendered
   * the ribbon, both sidebars, the thumbnails and every element on the page to move one box.
   * The drag now only updates this local offset — one translate on the boxes being moved — and
   * the document is written once, when the pointer is released.
   */
  // Handlers for a memoised renderer: rebuilt only when the element they act on changes, so a drag
  // frame does not re-render every element on the page. See utils/handlerCache.ts.
  /*
   * A stable value, not mutable state — hence `useState` with a lazy initialiser rather than `useRef`. It is a cache:
   * written on render, read on render, never replaced and never set. Declaring it as a ref made it a mutable box that
   * the compiler has to assume changes under it, and reading one during render is exactly what the `react(refs)` rule
   * objects to; as state it is simply a constant for the life of the component, which is what it always was.
   */
  const [handlerCache] = useState(() => createHandlerCache<{
    onTextChange: (text: string) => void;
    onImageReplace: (src: string, name?: string) => void;
    onTableCellChange: (row: number, col: number, value: string) => void;
  }>());
  /**
   * The element under the pointer, pressed but not yet moved. Naming it before the first frame lets
   * the compositor build the element's layer during the press — which is where a big WordArt's filter
   * chain costs its few milliseconds — instead of dropping that work into the first frame of the drag.
   */
  const [pressedElementId, setPressedElementId] = useState<string | null>(null);
  const [dragPreview, setDragPreview] = useState<{ ids: string[]; dx: number; dy: number } | null>(
    null
  );

  // Global keyboard shortcuts (Arrows to nudge, Delete to remove, Ctrl+D duplicate, etc.)
  useEffect(() => {
    if (!isActivePage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an active contentEditable or input
      const target = e.target as HTMLElement;
      if (
        target.isContentEditable ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      ) {
        return;
      }

      // Focus can fall back to the page while the contentEditable session is still open (Escape is
      // one example). Backspace must never become "delete the whole selection" in that state: a
      // multi-selection or group can include the photograph behind the WordArt being edited.
      if (editingTextId && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedGuideId) {
          e.preventDefault();
          removeGuide(selectedGuideId);
          setSelectedGuideId(null);
        } else if (selectedElementIds.length > 0) {
          e.preventDefault();
          deleteSelectedElements();
        }
      } else if (e.key === 'Escape') {
        clearSelection();
      } else if (mod && key === 'a') {
        e.preventDefault();
        selectAll();
      } else if (mod && key === 'c') {
        if (selectedElementIds.length > 0) {
          e.preventDefault();
          copySelectedElements();
        }
      } else if (mod && key === 'v') {
        e.preventDefault();
        pasteElements();
      } else if (mod && key === 'd') {
        e.preventDefault();
        duplicateSelectedElements();
      } else if (mod && key === 'g') {
        // Group / ungroup (Ctrl on Windows/Linux, Cmd on macOS).
        // Always preventDefault so the browser's Find Next shortcut doesn't steal Ctrl/Cmd+G.
        e.preventDefault();
        if (e.shiftKey) {
          if (selectedElementIds.length > 0) ungroupSelected();
        } else if (selectedElementIds.length >= 2) {
          groupSelected();
        }
      } else if (mod && (e.key === ']' || e.key === '}')) {
        // Z-order, the Illustrator convention: bracket steps one place, Shift+bracket jumps to the
        // end. The Layers panel prints these on its selection bar, so they live here — one handler.
        if (selectedElementIds.length === 0) return;
        e.preventDefault();
        if (e.shiftKey) bringToFront();
        else bringForward();
      } else if (mod && (e.key === '[' || e.key === '{')) {
        if (selectedElementIds.length === 0) return;
        e.preventDefault();
        if (e.shiftKey) sendToBack();
        else sendBackward();
      } else if (mod && e.shiftKey && key === 'z') {
        e.preventDefault();
        redo();
      } else if (mod && key === 'z') {
        e.preventDefault();
        undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === 'Tab' && !mod && !e.altKey) {
        if (targetPage.elements.length > 0) {
          e.preventDefault();
          const currentIdx = selectedElementIds.length === 1
            ? targetPage.elements.findIndex((el) => el.id === selectedElementIds[0])
            : -1;
          const nextIdx = e.shiftKey
            ? (currentIdx <= 0 ? targetPage.elements.length - 1 : currentIdx - 1)
            : (currentIdx + 1) % targetPage.elements.length;
          selectElement(targetPage.elements[nextIdx].id);
        }
      } else if ((e.key === 'Enter' || e.key === 'F2') && !mod && !e.altKey && !e.shiftKey) {
        if (selectedElementIds.length === 1) {
          const sel = targetPage.elements.find((el) => el.id === selectedElementIds[0]);
          if (sel?.type === 'text' && !sel.locked) {
            e.preventDefault();
            setEditingTextId(sel.id);
          }
        }
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (selectedElementIds.length > 0) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          selectedElementIds.forEach((id) => {
            const el = targetPage.elements.find((item) => item.id === id);
            if (!el) return;
            let nx = el.x;
            let ny = el.y;
            if (e.key === 'ArrowUp') ny -= step;
            if (e.key === 'ArrowDown') ny += step;
            if (e.key === 'ArrowLeft') nx -= step;
            if (e.key === 'ArrowRight') nx += step;
            updateElement(id, { x: nx, y: ny });
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isActivePage,
    editingTextId,
    selectedElementIds,
    targetPage,
    deleteSelectedElements,
    clearSelection,
    selectAll,
    duplicateSelectedElements,
    undo,
    redo,
    copySelectedElements,
    pasteElements,
    updateElement,
    groupSelected,
    ungroupSelected,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
  ]);

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    // The ruler's hairline is tracked on the workspace in `CanvasArea`, not per page: a page-local coordinate
    // freezes the hairline over every artboard this one does not own.
    const x = Math.round((e.clientX - rect.left) / zoom);
    const y = Math.round((e.clientY - rect.top) / zoom);

    if (marquee) {
      setMarquee((prev) => (prev ? { ...prev, currentX: x, currentY: y } : null));
    }
  };

  useEffect(() => {
    if (!editingPhotoId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingPhotoId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingPhotoId]);


  // Drag inside a lifted frame repositions the photo, not the element.
  const handlePhotoPanMouseDown = (element: ImageElement, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startPan = { panX: element.panX || 0, panY: element.panY || 0 };
    const holder = document.getElementById(`element-${element.id}`);
    const img = (holder?.querySelector('img') as HTMLImageElement | null) ?? null;
    const natural =
      img && img.naturalWidth > 0
        ? { width: img.naturalWidth, height: img.naturalHeight }
        : null;

    let raf: number | null = null;
    let latest: MouseEvent | null = null;

    beginInteraction();

    const apply = () => {
      raf = null;
      if (!latest) return;
      const next = panFromDrag(
        startPan,
        { x: (latest.clientX - startX) / zoom, y: (latest.clientY - startY) / zoom },
        { width: element.width, height: element.height },
        natural,
        {
          fit: imageFit(element),
          scale: element.imageScale || 1,
          rotation: element.imageRotation,
          flipH: element.flipH,
          flipV: element.flipV,
        }
      );
      updateElement(
        element.id,
        {
          panX: Math.round(next.panX * 10) / 10,
          panY: Math.round(next.panY * 10) / 10,
        },
        { transient: true }
      );
    };

    const onMove = (ev: MouseEvent) => {
      latest = ev;
      if (raf === null) raf = requestAnimationFrame(apply);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (raf !== null) cancelAnimationFrame(raf);
      apply();
      endInteraction();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only start marquee on left-click on background canvas
    if (e.button !== 0) return;
    if (e.target === canvasRef.current || (e.target as HTMLElement).classList.contains('canvas-bg')) {
      setEditingTextId(null);
      setEditingPhotoId(null);
      const isAdditive = e.shiftKey || e.ctrlKey || e.metaKey;
      if (!isAdditive) {
        clearSelection();
      }

      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const startX = Math.round((e.clientX - rect.left) / zoom);
      const startY = Math.round((e.clientY - rect.top) / zoom);
      setMarquee({ startX, startY, currentX: startX, currentY: startY });

      let dragged = false;
      const handleWindowMouseMove = (moveEvent: MouseEvent) => {
        if (!canvasRef.current) return;
        const moveRect = canvasRef.current.getBoundingClientRect();
        const currentX = Math.round((moveEvent.clientX - moveRect.left) / zoom);
        const currentY = Math.round((moveEvent.clientY - moveRect.top) / zoom);
        if (Math.abs(currentX - startX) > 4 || Math.abs(currentY - startY) > 4) dragged = true;
        setMarquee((prev) => (prev ? { ...prev, currentX, currentY } : null));
      };

      const handleWindowMouseUp = () => {
        // A *click* on the empty part of the paper says the same thing as a click on the pasteboard:
        // nothing is selected, so the chrome goes too. A marquee is not a click — dragging a
        // selection box across the page must not fold the panels you are working in.
        if (!dragged && !isAdditive) closeWorkspacePanels();

        setMarquee((current) => {
          if (current) {
            const minX = Math.min(current.startX, current.currentX);
            const maxX = Math.max(current.startX, current.currentX);
            const minY = Math.min(current.startY, current.currentY);
            const maxY = Math.max(current.startY, current.currentY);

            // Select all visible, unlocked elements intersecting marquee
            if (maxX - minX > 4 || maxY - minY > 4) {
              const pool = isEditingMaster
                ? project.masterPage?.elements || []
                : targetPage.elements;
              const intersectingIds = pool
                .filter(
                  (el) =>
                    el.visible !== false &&
                    !el.locked &&
                    el.x < maxX &&
                    el.x + el.width > minX &&
                    el.y < maxY &&
                    el.y + el.height > minY
                )
                .map((el) => el.id);
              selectElements(intersectingIds, isAdditive);
            }
          }
          return null;
        });
        window.removeEventListener('mousemove', handleWindowMouseMove);
        window.removeEventListener('mouseup', handleWindowMouseUp);
      };

      window.addEventListener('mousemove', handleWindowMouseMove);
      window.addEventListener('mouseup', handleWindowMouseUp);
    }
  };

  /** Open the element's menu at the pointer — the one place you are already looking. */
  const openElementMenu = (element: PublisherElement, clientX: number, clientY: number) => {
    if (!selectedElementIds.includes(element.id)) selectElement(element.id, false);
    setContextMenu({ x: clientX, y: clientY, elementId: element.id });
  };

  /**
   * A press inside an *already-selected* object belongs to that object, even when something covers it.
   *
   * The browser decides the target of a press purely front-to-back, so with a label sitting over a picture the
   * picture can only be selected from the Layers panel — and once it is selected there, the very next press on it
   * would be handed to the label again, which means the thing you just selected cannot be nudged or scaled without
   * moving what covers it.
   *
   * So the page box owns the press decision. `pickPressTarget` computes the object the press should act on in paper
   * space (see `utils/hitTest`): the frontmost *selected* object under the pointer, or the frontmost object when
   * nothing selected is under it. A capture listener runs before the target's own `onMouseDown`, so when the answer
   * is not the box the browser picked, this one is dispatched instead and the original press is cancelled — the two
   * handlers never both run, and `handleElementMouseDown` keeps a single entry point.
   *
   * Kept as a native capture listener on purpose: it must be able to stop the *browser's* own target handler, which
   * a synthetic pass over `selectedElementIds` rendered as React handlers could not do without the press also
   * reaching the covering box.
   */
  const forwardPressToSelectedLayer = (native: MouseEvent) => {
    if (!canvasRef.current || native.button !== 0) return;
    if (!isActivePage && !isEditingMaster) return;
    if (toolMode !== 'select' || targetPage.clipContent) return;
    /* A press that landed on a resize handle, a chrome band or the page's own furniture is not about an object. */
    const target = native.target as HTMLElement | null;
    if (!target || target.closest('[data-element-chrome-for]')) return;
    if (!target.closest('[data-page-element]')) return;

    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const point = {
      x: (native.clientX - rect.left) / zoom,
      y: (native.clientY - rect.top) / zoom,
    };
    const extending = native.shiftKey || native.ctrlKey || native.metaKey;
    const chosen = pickPressTarget(paintedElements, point, {
      selectedIds: selectedElementIds,
      extending,
    });
    /*
     * The browser is the authority on everything except this one rule. Its hit test is exact — clips, borders,
     * overflow, whatever the element actually paints — while ours is a rectangle, so re-deciding a press that has
     * nothing to do with the selection would only trade a correct answer for an approximate one.
     *
     * So the only press this router takes off the browser is one that should belong to a *selected* object.
     */
    if (extending || !chosen || !selectedElementIds.includes(chosen.id)) return;
    /* The box the browser picked, if it picked one: `<div id="element-…" data-page-element="true">`. */
    const answeredBox = target.closest('[data-page-element]')?.id ?? '';
    if (answeredBox === `element-${chosen.id}`) return;

    native.preventDefault();
    native.stopPropagation();
    /* Re-enter through the element's own handler so selection, grouping and dragging behave exactly as a normal
     * press, and so the press reads as landing on the layer that will actually move. */
    handleElementMouseDown(chosen, native as unknown as React.MouseEvent);
  };

  /* `.current` points at `forwardPressToSelectedLayer`, refreshed on every render just below its definition. */
  const pressRouterRef = useRef<(native: MouseEvent) => void>(() => {});
  /* The page box's press adjudication is native and bound once; see `forwardPressToSelectedLayer`. */
  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return undefined;
    const listener = (native: MouseEvent) => pressRouterRef.current(native);
    node.addEventListener('mousedown', listener, true);
    return () => node.removeEventListener('mousedown', listener, true);
  }, []);
  pressRouterRef.current = forwardPressToSelectedLayer;

  const handleElementMouseDown = (element: PublisherElement, e: React.MouseEvent) => {
    // Only a left press starts a drag or a text edit. A right press is there to open the menu; letting it
    // through here armed a drag that followed the pointer around after the menu was dismissed.
    if (e.button !== 0) return;
    e.stopPropagation();
    setContextMenu(null);
    setPressedElementId(element.id);
    window.addEventListener(
      'mouseup',
      () => setPressedElementId(null),
      { once: true }
    );

    if (!isActivePage && !isEditingMaster) {
      setActivePageIndex(targetPageIndex);
    }

    if (formatPainterStyle && !element.locked) {
      applyFormatPainter(element.id);
      selectElement(element.id, false);
      return;
    }

    const isMulti = e.shiftKey || e.ctrlKey || e.metaKey;
    if (!selectedElementIds.includes(element.id)) {
      selectElement(element.id, isMulti);
    }

    if (element.locked) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const pool = isEditingMaster ? project.masterPage?.elements || [] : targetPage.elements;
    /*
     * Which boxes this gesture moves, worked out from what the press *means* — not from the selection this render
     * happens to hold.
     *
     * `selectElement` above only queues a state update; the value in `selectedElementIds` is still the one from this
     * render until React comes back round. `collectDragStartPositions` then takes the union of "is in the selection"
     * and "is the element pressed", so a plain press on an unselected object collected *both*: the object under the
     * pointer and whatever had been selected a moment earlier. Pressing anything that overlapped the current selection
     * dragged the two together — and because the previous selection is often a layer the reader just picked out of the
     * Layers panel (the whole point of that panel is the objects other things sit on top of), it read as "dragging a
     * selected bottom layer also moves an unselected top layer".
     *
     * The three cases are the three the canvas already promises:
     *
     *   · the pressed element was already selected — the gesture moves the selection, as it always did;
     *   · Shift/Ctrl — the selection is being extended, so the gesture moves the old set plus the pressed group;
     *   · otherwise the press *replaces* the selection, so the gesture moves only the pressed group. This is the bug.
     *
     * Group members come along in every case; that is `groupId`, a deliberate grouping, and it was never the cause
     * here.
     */
    const pressedGroupId = element.groupId;
    const pressedGroupIds = pressedGroupId
      ? pool.filter((el) => el.groupId === pressedGroupId).map((el) => el.id)
      : [element.id];
    const gestureSelection = selectedElementIds.includes(element.id)
      ? selectedElementIds
      : isMulti
      ? [...selectedElementIds, ...pressedGroupIds]
      : pressedGroupIds;
    const initialElementsPos = collectDragStartPositions(pool, gestureSelection, element);

    let rafId: number | null = null;
    let latestMoveEvent: MouseEvent | null = null;
    let activeDropTargetId: string | null = null;
    let lastDelta = { dx: 0, dy: 0 };
    const canDropIntoPlaceholder =
      element.type === 'image' && Boolean(element.src) && initialElementsPos.length === 1;

    const findHoveredPlaceholder = (clientX: number, clientY: number): string | null => {
      if (!canDropIntoPlaceholder || !canvasRef.current) return null;
      const rect = canvasRef.current.getBoundingClientRect();
      const px = (clientX - rect.left) / zoom;
      const py = (clientY - rect.top) / zoom;
      const hit = [...pool]
        .reverse()
        .find(
          (el) =>
            el.id !== element.id &&
            el.type === 'image' &&
            !el.src &&
            el.visible !== false &&
            !el.locked &&
            px >= el.x &&
            px <= el.x + el.width &&
            py >= el.y &&
            py <= el.y + el.height
        );
      return hit ? hit.id : null;
    };

    const applyDragMove = () => {
      rafId = null;
      const moveEvent = latestMoveEvent;
      if (!moveEvent) return;

      const nextTargetId = findHoveredPlaceholder(moveEvent.clientX, moveEvent.clientY);
      if (nextTargetId !== activeDropTargetId) {
        activeDropTargetId = nextTargetId;
        setDragOverPlaceholderId(nextTargetId);
      }

      const deltaX = (moveEvent.clientX - startClientX) / zoom;
      const deltaY = (moveEvent.clientY - startClientY) / zoom;

      // Primary element snap calculation
      const primary = initialElementsPos.find((p) => p.id === element.id);
      if (!primary) return;

      const rawNextX = primary.startX + deltaX;
      const rawNextY = primary.startY + deltaY;

      /*
       * Every box this gesture is moving is excluded from its own candidate set. A three-box drag used to snap
       * the group to the members of the group — the guides chased the box next to the one under the pointer, and
       * the group could never be placed against anything else.
       *
       * Alt / Option suspends the pull for as long as it is held, read per move so pressing it mid-drag takes
       * effect immediately and releasing it restores snapping without a re-press.
       */
      const snap = calculateSnap(
        element.id,
        rawNextX,
        rawNextY,
        primary.width,
        primary.height,
        targetPage,
        snapToGuides,
        true,
        // Six screen pixels, so the pull feels the same zoomed out as zoomed in.
        snapThresholdFor(zoom),
        {
          excludeIds: initialElementsPos.map((item) => item.id),
          alt: moveEvent.altKey,
          // `snapToGrid` finally reaches the snap. The step follows the publication: a half inch on paper, six
          // inches on a banner, one sheet slot on a tarpapel — the same ladder the ruler ticks.
          grid: snapToGrid ? { step: gridStep } : null,
        }
      );

      setActiveAlignEdgeV(snap.verticalEdge);
      setActiveAlignEdgeH(snap.horizontalEdge);
      setActiveEqualGap(snap.equalGap ?? null);
      /*
       * The moving box's own bounds as it will land, which is what the guide span needs — plus the owner box when
       * the line belongs to one. Computed from the snapped position so the line and the box agree; using the raw
       * pointer position would leave the line a pixel short of the box it is meant to touch.
       */
      setActiveGuideBox({
        moved: { x: snap.x, y: snap.y, width: primary.width, height: primary.height },
        owner:
          targetPage.elements.find(
            (el) =>
              (snap.verticalEdge?.elementId !== undefined && el.id === snap.verticalEdge.elementId) ||
              (snap.horizontalEdge?.elementId !== undefined && el.id === snap.horizontalEdge.elementId)
          ) ?? null,
      });

      const effectiveDeltaX = snap.x - primary.startX;
      const effectiveDeltaY = snap.y - primary.startY;
      lastDelta = { dx: effectiveDeltaX, dy: effectiveDeltaY };

      // Paint the move; the document waits for the drop.
      const ids = initialElementsPos.map((item) => item.id);
      setDragPreview((prev) =>
        prev && prev.dx === effectiveDeltaX && prev.dy === effectiveDeltaY
          ? prev
          : { ids, dx: effectiveDeltaX, dy: effectiveDeltaY }
      );
    };

    beginInteraction();

    const handleWindowMouseMove = (moveEvent: MouseEvent) => {
      latestMoveEvent = moveEvent;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyDragMove);
      }
    };

    const handleWindowMouseUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      // One write for the whole gesture: the boxes land where the preview left them.
      if (lastDelta.dx !== 0 || lastDelta.dy !== 0) {
        const finalPositions: Record<string, { x: number; y: number }> = {};
        initialElementsPos.forEach((item) => {
          finalPositions[item.id] = {
            x: Math.round(item.startX + lastDelta.dx),
            y: Math.round(item.startY + lastDelta.dy),
          };
        });
        updateElementsBatch(finalPositions, { transient: true });
      }
      setDragPreview(null);

      setActiveAlignEdgeH(undefined);
      setActiveAlignEdgeV(undefined);
      setActiveEqualGap(null);
      // The span belonged to the boxes in that gesture; leaving it behind would draw the next guide across the
      // last one's edges.
      setActiveGuideBox(null);
      setDragOverPlaceholderId(null);
      if (activeDropTargetId) {
        fillPlaceholderFromImageElement(element.id, activeDropTargetId);
        activeDropTargetId = null;
      }
      endInteraction();
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
  };

  const activeMasterEls =
    masterPages.find((m) => m.id === activeMasterId)?.elements ||
    project.masterPage?.elements ||
    [];

  const displayedElements = isEditingMaster ? activeMasterEls : targetPage.elements;

  /**
   * The backdrop being tried in Backdrop Studio, on this page.
   *
   * Two rules, and both are about *not* showing something wrong:
   *
   *   · `scope: 'active'` draws only on the page the studio would write to — the project's active page, not whichever
   *     page happens to be first in a spread. Showing the draft on a neighbouring sheet would promise an apply that
   *     will not happen there.
   *   · Nothing is drawn while a master page is being edited. The master is shared by every page, so a draft ground
   *     underneath it would read as "this backdrop is on all my pages" — a claim `Apply` has not made yet.
   */
  const livePreviewOnThisPage =
    !isEditingMaster &&
    liveBackdropPreview !== null &&
    (liveBackdropPreview.scope === 'all' || targetPageIndex === project.activePageIndex)
      ? liveBackdropPreview
      : null;

  /**
   * The real backdrops this page already has, hidden while a draft is over them.
   *
   * Hidden rather than removed: the elements are still in the document, still listed in Layers, and still exactly
   * where they were the moment the studio closes. Hiding the *published* ground is what lets one image stand in for
   * it — otherwise the draft would sit under the old backdrop's pixels and the reader would be judging a stack rather
   * than the thing they are about to apply.
   */
  const hiddenBackdropIds = livePreviewOnThisPage
    ? new Set(displayedElements.filter((el) => isPageBackdropElement(el, targetPage)).map((el) => el.id))
    : new Set<string>();

  /**
   * The layers the page actually paints: hidden ones are not there, connectors live on their own SVG with their own
   * press handling, and a replaced backdrop steps aside for the draft that replaces it.
   *
   * Both the render and the press adjudication read this one list, which is the point — a press must be able to land
   * on a box that exists and on nothing else.
   */
  const paintedElements = displayedElements.filter(
    (el) => el.visible !== false && el.type !== 'connector' && !hiddenBackdropIds.has(el.id)
  );

  /**
   * What the right-click menu can offer for the current selection. Group needs two or more
   * loose elements -- grouping what is already one group is a no-op, so it is hidden rather
   * than shown disabled (right-clicking a grouped object selects the whole group, so that
   * case is common). Ungroup only makes sense if something in the selection carries a group.
   */
  const groupMenuActions = useMemo(() => {
    const selected = new Set(selectedElementIds);
    const picked = displayedElements.filter((el) => selected.has(el.id));
    const groupIds = new Set(
      picked.map((el) => el.groupId).filter((id): id is string => Boolean(id))
    );
    const isOneGroup = groupIds.size === 1 && picked.every((el) => el.groupId);
    return {
      canGroup: picked.length >= 2 && !isOneGroup,
      canUngroup: groupIds.size > 0,
      count: selectedElementIds.length,
    };
  }, [displayedElements, selectedElementIds]);

  /**
   * Which element gets the transform chrome, and where it is drawn.
   *
   * Three rules, and each one is a thing that went wrong before:
   *
   *   · **Locked objects get none.** The amber badge says why; resize handles that refuse to move are worse than no
   *     handles.
   *   · **Nothing while it is being typed into.** A text box in edit mode is a `contentEditable`, and the browser gives
   *     it the caret, the selection and the double-click behaviour. A transparent overlay over that area — which is
   *     what a layer above every element is — takes all three. While typing, the box draws its own chrome as before:
   *     there is nothing to obstruct, because the box you are editing is the thing in front.
   *   · **It follows the drag.** A move paints a `translate3d` preview on the element and leaves the document alone
   *     until the drop, so the chrome has to read the same preview or it would sit still while the box slid out from
   *     under it. That preview shifts by a delta rather than a position, so the box it describes is the element's own
   *     geometry plus that delta — and never the snapped value, which belongs to the document write on release.
   */
  /**
   * Above every element on the page, whatever depth the document has reached.
   *
   * `SELECTION_Z` is a floor, not the answer: element `zIndex` is document data with no ceiling — `Bring to front` adds
   * one to the maximum each time it is pressed, and a page that has been worked on all afternoon has values well past
   * sixty. A fixed number here would be correct on a fresh page and wrong on the one that matters, so the layer reads
   * the tallest stack it is covering. Hidden elements are included: they paint nothing today, but toggling one visible
   * must not put it in front of the chrome.
   */
  const chromeZ = displayedElements.reduce((top, el) => Math.max(top, el.zIndex + 1), SELECTION_Z);

  const chromeBox = (() => {
    if (!isActivePage) return null;
    if (selectedElementIds.length !== 1) return null;
    if (editingTextId || editingPhotoId) return null;
    const picked = displayedElements.find((el) => el.id === selectedElementIds[0]);
    if (!picked || picked.locked || picked.visible === false) return null;
    if (hiddenBackdropIds.has(picked.id)) return null;
    /*
     * The element's own geometry, and nothing added to it.
     *
     * A move paints a `translate3d` preview and leaves the document alone until the drop — and this used to add the
     * preview's delta to the box as well, on the reasoning that the chrome had to follow the drag. It does have to
     * follow, but `picked` is `targetPage.elements`: *that* is what the preview sits on top of, and the delta is
     * already in the transform, not in this state. Adding it here moved the chrome by the drag and then moved it by
     * the drag again when the numbers landed, so a selected layer slid out from under its own handles — which is what
     * "it drags the whole element above it" looked like from the other side.
     */
    return { ...picked };
  })();

  /**
   * The lines a resize landed on, drawn where the box is — not where the drag started.
   *
   * Shared by the two places the chrome is drawn, and it has to read the element handed to it: during a move the
   * preview has already shifted the box, and guides measured from the gesture's first frame would trail it.
   */
  const showEdgeGuides = (target: PublisherElement, vertical?: SnapEdge, horizontal?: SnapEdge) => {
    setActiveAlignEdgeV(vertical);
    setActiveAlignEdgeH(horizontal);
    setActiveEqualGap(null);
    setActiveGuideBox(
      vertical || horizontal
        ? { moved: { x: target.x, y: target.y, width: target.width, height: target.height }, owner: null }
        : null
    );
  };

  /**
   * The transform chrome for one object.
   *
   * Called in two places and never both at once. Normally it is drawn in the overlay layer above the stack — that is
   * the fix. While a text box is *being typed into* it goes back inside the element's own box, because a
   * `contentEditable` gets its caret, its selection and its double-click behaviour from the browser, and a transparent
   * overlay across the whole box takes all three. That is also the one case where the old arrangement was not
   * obstructed: the box you are editing is the one in front.
   *
   * One function, so the two cannot drift. Handles that resized differently depending on which layer drew them would
   * be a worse bug than the one they replace.
   */
  const renderSelectionChrome = (target: PublisherElement) => (
    <SelectionBox
      element={target}
      zoom={zoom}
      gridStep={snapToGrid ? gridStep : null}
      snapPage={targetPage}
      snapExcludeIds={selectedElementIds}
      snapEnabled={{ guides: snapToGuides, objects: true }}
      /*
       * A resize has no equal-gap story to tell: only the edge being pulled is on a line. The box is the *target*, not
       * the element the drag started on — the two differ while a drag is in flight.
       */
      onEdgeSnap={(vertical, horizontal) => showEdgeGuides(target, vertical, horizontal)}
      onInteractionStart={beginInteraction}
      onInteractionEnd={endInteraction}
      onContextMenu={(e) => openElementMenu(target, e.clientX, e.clientY)}
      onMoveMouseDown={(e) => {
        if (e.button !== 0) return;
        setEditingTextId(null);
        handleElementMouseDown(target, e);
      }}
      imageNatural={selectedPictureNatural}
      onResize={(nx, ny, nw, nh, meta) => {
        if (target.type === 'text') {
          updateElement(
            target.id,
            resizeTextBox(target, { x: nx, y: ny, width: nw, height: nh }, meta),
            { transient: true }
          );
          return;
        }
        // A crop carries more than a frame: `imageScale` and `panX`/`panY` are what hold
        // the picture still while the frame moves. Rebuilding this as `{ x, y, width,
        // height }` — which is how it was written — threw all three away, so every side
        // drag landed in the editor as a plain resize. The gesture owns the patch; the
        // canvas applies it whole.
        if (meta?.patch) {
          updateElement(target.id, meta.patch, { transient: true });
          return;
        }
        updateElement(
          target.id,
          { x: nx, y: ny, width: nw, height: nh },
          { transient: true }
        );
      }}
      onRotate={(nrot) =>
        updateElement(target.id, { rotation: nrot }, { transient: true })
      }
      onAdjustShape={(adjustValue) => {
        /*
         * For a rounded rectangle the yellow handle *is* the corner radius: the handle writes a fraction
         * of half the short side and the Corners panel writes pixels, so the two have to be one number.
         * Without this the handle moved the picture and the slider did not notice, which made two
         * sources of truth for one corner. `cornerShape` follows too, so a shape that has been given a
         * style keeps the style it was given.
         */
        if (target.type !== 'shape' || target.shapeType !== 'rounded-rect') {
          updateElement(target.id, { adjustValue });
          return;
        }
        const radius = radiusFromAdjustValue(adjustValue, target.width, target.height);
        updateElement(target.id, {
          adjustValue,
          cornerRadius: radius,
          ...(target.cornerShape
            ? {
                cornerShape: {
                  ...target.cornerShape,
                  radii: [radius, radius, radius, radius] as [number, number, number, number],
                },
              }
            : {}),
        });
      }}
    />
  );

  const groupResizeStartRef = useRef<{
    bounds: { x: number; y: number; width: number; height: number };
    elements: Array<{ id: string; type: PublisherElement['type']; x: number; y: number; width: number; height: number; fontSize?: number }>;
  } | null>(null);

  /** Two or more selected: the frame around the lot, so a group reads as a group. */
  const selectionBounds = useMemo(() => {
    if (selectedElementIds.length < 2) return null;
    const picked = displayedElements.filter((el) => selectedElementIds.includes(el.id));
    return unionBounds(picked);
  }, [displayedElements, selectedElementIds]);

  /**
   * A side drag on a picture crops it, and a crop needs the picture's own size — `cover` fits the
   * picture to the frame, so the frame changing is the picture changing, and the slide has to be
   * recomputed from the picture's real dimensions.
   *
   * Measured here rather than inside the element map because this is a hook: the map is not a
   * component, so a `useImageAspect` in there would be a variable hook count. It is a cache read for
   * any picture the renderer has already drawn.
   */
  const selectedPicture = useMemo(() => {
    if (selectedElementIds.length !== 1) return undefined;
    const only = displayedElements.find((el) => el.id === selectedElementIds[0]);
    return only?.type === 'image' ? (only as ImageElement) : undefined;
  }, [displayedElements, selectedElementIds]);
  const selectedPictureNatural = useImageAspect(selectedPicture?.src);

  const photoEditingElement = editingPhotoId
    ? (displayedElements.find((el) => el.id === editingPhotoId) as ImageElement | undefined)
    : undefined;
  const photoEditingScale = photoEditingElement?.imageScale || 1;
  const photoEditingAspect = useImageAspect(photoEditingElement?.src);
  const photoEditingRoom = photoEditingElement
    ? panRoom(
        { width: photoEditingElement.width, height: photoEditingElement.height },
        photoEditingAspect,
        { fit: imageFit(photoEditingElement), scale: photoEditingElement.imageScale || 1 }
      )
    : null;

  // A wheel over the lifted frame resizes the picture inside it. The listener
  // is native so the page does not scroll instead.
  useEffect(() => {
    if (!editingPhotoId) return;
    const holder = document.getElementById(`element-${editingPhotoId}`);
    if (!holder) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 1.08 : 1 / 1.08;
      const next = Math.min(2.5, Math.max(1, photoEditingScale * step));
      updateElement(editingPhotoId, { imageScale: Math.round(next * 100) / 100 });
    };
    holder.addEventListener('wheel', onWheel, { passive: false });
    return () => holder.removeEventListener('wheel', onWheel);
  }, [editingPhotoId, photoEditingScale, updateElement]);

  /** Open the collage builder on the group this element belongs to. */
  const openCollageForElement = (element: PublisherElement) => {
    const meta = element.collageMeta;
    if (!meta) return;
    const groupMembers = element.groupId
      ? displayedElements.filter((el) => el.groupId === element.groupId)
      : [element];
    openCollageEditor({
      meta,
      groupId: element.groupId,
      elementId: element.id,
      originX: Math.min(...groupMembers.map((el) => el.x)),
      originY: Math.min(...groupMembers.map((el) => el.y)),
    });
  };

  /** Selected collage member, for the right-click menu's builder entry. */
  const contextMenuElement = contextMenu?.elementId
    ? displayedElements.find((el) => el.id === contextMenu.elementId)
    : undefined;

  /* ── the right-click menu ─────────────────────────────────────────────────────────────── */

  /**
   * What the menu offers depends on what was clicked.
   *
   * The rule is that the first group is what the element is *for*: a text box opens for typing, a picture
   * offers its replacement, a table offers a row. Everything after that is the shared editing ladder —
   * arrange, lock, delete — which is why it is assembled once at the bottom rather than repeated per type.
   * Canvas items (nothing under the pointer) stay about creating things.
   */
  const contextMenuItems: MenuItem[] = useMemo(() => {
    if (!contextMenu) return [];

    const element = contextMenuElement;
    if (!element) {
      return [
        {
          id: 'paste',
          label: 'Paste',
          icon: <Clipboard size={13} />,
          hint: 'Ctrl+V',
          disabled: !hasClipboard,
          onSelect: pasteElements,
        },
        { kind: 'heading', id: 'insert', label: 'Insert' },
        { id: 'text', label: 'Text box', icon: <Type size={13} />, divided: true, onSelect: addTextBox },
        { id: 'qr', label: 'QR code', icon: <QrCode size={13} />, onSelect: addQRCode },
        {
          id: 'master',
          label: isEditingMaster ? 'Exit master page' : 'Edit master page',
          icon: <Layers size={13} />,
          divided: true,
          onSelect: () => setIsEditingMaster(!isEditingMaster),
        },
        { id: 'select-all', label: 'Select all on this page', icon: <Shapes size={13} />, hint: 'Ctrl+A', onSelect: selectAll },
      ];
    }

    const items: MenuItem[] = [];
    const multiple = selectedElementIds.length > 1;

    /* what this kind of element is for */
    if (element.type === 'text') {
      items.push({
        id: 'edit-text',
        label: element.isWordArt ? 'Edit WordArt text' : 'Edit text',
        icon: <PenLine size={13} />,
        hint: 'Enter',
        disabled: Boolean(element.locked),
        onSelect: () => {
          setEditingPhotoId(null);
          setEditingTextId(element.id);
        },
      });
    }

    if (element.type === 'image') {
      items.push({
        id: 'replace-image',
        label: element.src ? 'Replace picture…' : 'Choose a picture…',
        icon: <Replace size={13} />,
        disabled: Boolean(element.locked),
        onSelect: () => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'image/*';
          input.onchange = (event) => {
            const file = (event.target as HTMLInputElement).files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (loaded) => {
              updateElement(element.id, {
                src: String(loaded.target?.result || ''),
                name: file.name.replace(/\.[^.]+$/, '') || element.name,
              });
            };
            reader.readAsDataURL(file);
          };
          input.click();
        },
      });
      if (imageHasFrame(element)) {
        items.push({
          id: 'frame-photo',
          label: editingPhotoId === element.id ? 'Stop framing' : 'Adjust framing',
          icon: <Crop size={13} />,
          disabled: Boolean(element.locked),
          onSelect: () => {
            setEditingTextId(null);
            setEditingPhotoId(editingPhotoId === element.id ? null : element.id);
          },
        });
      }
      // A picture can be dropped into an empty placeholder. `fillPlaceholderFromImageElement` deliberately
      // refuses to move a picture onto itself, so the entry is only offered when there is somewhere to go.
      const emptyPlaceholders = displayedElements.filter(
        (candidate) =>
          candidate.type === 'image' &&
          !candidate.src &&
          !candidate.locked &&
          candidate.id !== element.id
      );
      if (element.src && emptyPlaceholders.length) {
        items.push({
          id: 'photo-for',
          label: 'Photo for…',
          icon: <ImageIcon size={13} />,
          disabled: Boolean(element.locked),
          children: emptyPlaceholders.slice(0, 8).map((slot, index) => ({
            id: `photo-for-${slot.id}`,
            label: slot.name && slot.name !== 'Picture Placeholder' ? slot.name : `Empty frame ${index + 1}`,
            icon: <ImageIcon size={13} />,
            onSelect: () => fillPlaceholderFromImageElement(element.id, slot.id),
          })),
        });
      }
    }

    if (element.type === 'table') {
      items.push(
        {
          id: 'table-row',
          label: 'Add row',
          icon: <Table2 size={13} />,
          disabled: Boolean(element.locked),
          onSelect: () => {
            if (element.type !== 'table') return;
            const width = Math.max(1, element.data[0]?.length ?? 2);
            updateElement(element.id, { data: [...element.data, Array.from({ length: width }, () => '')] });
          },
        },
        {
          id: 'table-column',
          label: 'Add column',
          icon: <Table2 size={13} />,
          disabled: Boolean(element.locked),
          onSelect: () => {
            if (element.type !== 'table') return;
            updateElement(element.id, { data: element.data.map((row) => [...row, '']) });
          },
        },
        {
          id: 'table-clear',
          label: 'Clear the cells',
          icon: <Scissors size={13} />,
          disabled: Boolean(element.locked),
          onSelect: () => {
            if (element.type !== 'table') return;
            updateElement(element.id, { data: element.data.map((row) => row.map(() => '')) });
          },
        }
      );
    }

    if (element.type === 'qr') {
      items.push({
        id: 'qr-content',
        label: 'Edit QR content',
        icon: <QrCode size={13} />,
        hint: 'Inspector',
        disabled: Boolean(element.locked),
        onSelect: () => {
          selectElement(element.id, false);
          closeWorkspacePanels();
        },
      });
    }

    if (element.type === 'shape') {
      const fill = (element as { fillColor?: string }).fillColor;
      if (fill) {
        items.push({
          id: 'copy-fill',
          label: 'Copy fill colour',
          icon: <PaintBucket size={13} />,
          swatch: fill,
          onSelect: () => {
            void navigator.clipboard?.writeText(fill);
          },
        });
      }
      items.push({
        id: 'shape-panel',
        label: 'Shape settings',
        icon: <Shapes size={13} />,
        hint: 'Inspector',
        onSelect: () => {
          selectElement(element.id, false);
          closeWorkspacePanels();
        },
      });
    }

    if (element.type === 'accent') {
      items.push({
        id: 'accent-panel',
        label: 'Doodle settings',
        icon: <Wand2 size={13} />,
        hint: 'Inspector',
        onSelect: () => {
          selectElement(element.id, false);
          closeWorkspacePanels();
        },
      });
    }

    if (element.type === 'line') {
      items.push({
        id: 'line-panel',
        label: 'Line settings',
        icon: <PenLine size={13} />,
        hint: 'Inspector',
        onSelect: () => {
          selectElement(element.id, false);
          closeWorkspacePanels();
        },
      });
    }

    if (element.type === 'connector') {
      items.push({
        id: 'connector-panel',
        label: 'Connector settings',
        icon: <AlignCenter size={13} />,
        hint: 'Inspector',
        onSelect: () => {
          selectElement(element.id, false);
          closeWorkspacePanels();
        },
      });
    }

    // A collage part has a builder behind it, and the builder has sections. Offering "Edit collage" as a
    // single click threw you into the whole thing; the submenu names the part you were pointing at.
    if (element.collageMeta) {
      const meta = element.collageMeta;
      const origin = {
        originX: element.x,
        originY: element.y,
      };
      const openBuilder = () =>
        openCollageEditor({
          meta,
          groupId: element.groupId,
          elementId: element.id,
          originX: origin.originX,
          originY: origin.originY,
        });
      items.push({
        id: 'collage',
        label: 'Collage',
        icon: <Layers size={13} />,
        divided: true,
        children: [
          { id: 'collage-open', label: 'Edit collage', icon: <Layers size={13} />, onSelect: openBuilder },
          {
            id: 'collage-layout',
            label: 'Change layout',
            icon: <Shapes size={13} />,
            onSelect: () => {
              selectElement(element.id, false);
              openCollageControl('layouts');
            },
          },
          {
            id: 'collage-photos',
            label: 'Swap photos',
            icon: <ImageIcon size={13} />,
            onSelect: () => {
              selectElement(element.id, false);
              openCollageControl('photos');
            },
          },
          {
            id: 'collage-frame',
            label: 'Frame',
            icon: <Crop size={13} />,
            onSelect: () => {
              selectElement(element.id, false);
              openCollageControl('frame');
            },
          },
        ],
      });
    }

    /* group and ungroup */
    if (groupMenuActions.canGroup || groupMenuActions.canUngroup) {
      items.push({
        id: 'group',
        label: groupMenuActions.canGroup ? `Group ${groupMenuActions.count} objects` : 'Ungroup',
        icon: groupMenuActions.canGroup ? <Group size={13} /> : <Ungroup size={13} />,
        divided: true,
        onSelect: groupMenuActions.canGroup ? groupSelected : ungroupSelected,
      });
    }

    /* arrange — with a submenu so the menu stays four rows shorter */
    items.push({
      id: 'arrange',
      label: 'Arrange',
      icon: <ArrowUpToLine size={13} />,
      divided: !items.length ? false : true,
      children: [
        { id: 'front', label: 'Bring to front', icon: <ArrowUpToLine size={13} />, hint: 'Ctrl+⇧+]', onSelect: bringToFront },
        { id: 'forward', label: 'Bring forward', icon: <ArrowUpToLine size={13} />, hint: 'Ctrl+]', onSelect: bringForward },
        { id: 'backward', label: 'Send backward', icon: <ArrowDownToLine size={13} />, hint: 'Ctrl+[', onSelect: sendBackward },
        { id: 'back', label: 'Send to back', icon: <SendToBack size={13} />, hint: 'Ctrl+⇧+[', onSelect: sendToBack },
      ],
    });

    /* the shared ladder */
    items.push({
      id: 'lock',
      label: element.locked ? 'Unlock object' : 'Lock object',
      icon: element.locked ? <Unlock size={13} /> : <Lock size={13} />,
      divided: true,
      onSelect: () => toggleElementLock(element.id),
    });
    items.push({
      id: 'copy',
      label: 'Copy',
      icon: <Copy size={13} />,
      hint: 'Ctrl+C',
      onSelect: copySelectedElements,
    });
    items.push({
      id: 'duplicate',
      label: 'Duplicate',
      icon: <Copy size={13} />,
      hint: 'Ctrl+D',
      onSelect: duplicateSelectedElements,
    });
    items.push({
      id: 'rename',
      label: 'Rename in layers',
      icon: <Pencil size={13} />,
      onSelect: () => {
        // The layers panel owns naming; this just brings it into view with the row selected.
        selectElement(element.id, false);
        closeWorkspacePanels();
      },
    });
    items.push({
      id: 'delete',
      label: multiple ? `Delete ${selectedElementIds.length} objects` : 'Delete',
      icon: <Trash2 size={13} />,
      hint: 'Del',
      danger: true,
      divided: true,
      disabled: Boolean(element.locked) && !multiple,
      onSelect: deleteSelectedElements,
    });

    return items;
    // Menu constructor: rebuilt only when the target or the selection it acts on changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextMenu, contextMenuElement, selectedElementIds, hasClipboard, isEditingMaster, editingPhotoId, groupMenuActions]);

  const masterElements = !isEditingMaster ? getMasterElementsForPage(targetPage) : [];

  return (
    <div
      ref={frameRef}
      data-page-frame="true"
      /*
       * A light page is also skipped by the compositor until it scrolls close. `content-visibility` is
       * the browser's own version of this decision, made per box: the page keeps its size (the
       * intrinsic line reserves it, so nothing jumps) and stops being painted, styled or laid out while
       * it is off screen. The two together are what make a twenty-page artboard cost one page.
       *
       * Only for the fast branch — a full page is on screen by definition, so the hint would do nothing
       * there but add a rendering-containment boundary around interactive chrome.
       */
      data-fast={isFast ? 'true' : undefined}
      style={{
        width: `calc(${targetPage.width}px * var(--sp-zoom, 1))`,
        height: `calc(${targetPage.height}px * var(--sp-zoom, 1))`,
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <div
        id={`print-page-${targetPage.id}`}
        ref={canvasRef}
        {...PAPER_CANVAS}
        className={`relative select-none print-page bg-white transition-shadow duration-150 ${
          toolMode === 'pan' ? 'pointer-events-none' : ''
        } ${
          isEditingMaster
            ? 'ring-4 ring-amber-400/70'
            : isActivePage
            ? 'ring-2 ring-[#6e56cf]/70'
            : 'hover:ring-2 hover:ring-slate-300'
        }`}
        style={{
          width: `${targetPage.width}px`,
          height: `${targetPage.height}px`,
          backgroundColor: targetPage.backgroundColor,
          // Keep every rendered object (including SVG and image artwork) in the document's selected mode.
          // The filter is visual-only; editable source colours remain intact for RGB restoration.
          filter: project.colorMode === 'grayscale' ? 'grayscale(1)' : undefined,
          // Tarpapel sheets carry the whole poster, shifted: trim to the paper or every sheet paints
          // its neighbours' artwork over itself and the workarea shows four copies of one design.
          ...(targetPage.clipContent ? { overflow: 'hidden' } : {}),
          ...(() => {
            const patStyle = buildPatternBackgroundStyle(targetPage.backgroundPattern);
            const gradCss = targetPage.backgroundGradient
              ? `linear-gradient(${targetPage.backgroundGradient.angle}deg, ${targetPage.backgroundGradient.color1}, ${targetPage.backgroundGradient.color2})`
              : undefined;
            if (patStyle.backgroundImage && gradCss) {
              return {
                ...patStyle,
                backgroundImage: `${patStyle.backgroundImage}, ${gradCss}`,
                backgroundRepeat: `${patStyle.backgroundRepeat || 'repeat'}, no-repeat`,
                backgroundSize: `${patStyle.backgroundSize || 'auto'}, 100% 100%`,
              };
            }
            if (gradCss) {
              return { backgroundImage: gradCss };
            }
            return patStyle;
          })(),
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          transform: `scale(var(--sp-zoom, ${zoom}))`,
          transformOrigin: 'top left',
          // Selection chrome is sized in screen pixels, not paper pixels, so a 2 px ring stays 2 px on
          // a 30 % poster. This scalar is 1 / zoom; index.css multiplies every chrome figure by it.
          ['--sp-chrome' as string]: String(chromeScale(zoom)),
          // No `will-change` here, on purpose. A promoted layer is a texture, and the compositor stretches
          // that texture as the scale changes instead of re-painting the page at the new size — which is
          // cheap during a gesture and *blurred* the moment you stop at 240 %. The raster was captured at
          // the zoom you left, and nothing invalidated it. So the hint is granted for the length of a
          // gesture only, by `useLiveZoom` (which sets `data-sp-zooming` on the viewport) and the rule in
          // src/index.css; the instant the gesture settles the hint is withdrawn, the layer is dropped and
          // the page is painted again at the zoom you are actually looking at. A promoted layer also costs
          // a GPU surface the size of the page — ~14 MB for a letter sheet at 2× — so this was never a
          // thing to hold on to per sheet anyway.
        }}
        data-paper-active={isActivePage ? 'true' : undefined}
        onMouseMove={handleCanvasMouseMove}
        onMouseDown={(e) => {
          setContextMenu(null);
          if (formatPainterStyle && (e.target === canvasRef.current || (e.target as HTMLElement).classList.contains('canvas-bg'))) {
            clearFormatPainter();
            return;
          }
          if (!isActivePage && !isEditingMaster) {
            setActivePageIndex(targetPageIndex);
          }
          handleCanvasMouseDown(e);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!isActivePage && !isEditingMaster) {
            setActivePageIndex(targetPageIndex);
          }
          setContextMenu({ x: e.clientX, y: e.clientY });
        }}
      >
        {/* Master Page Mode Banner */}
        {isEditingMaster && (
          <div className="no-print absolute -top-7 left-0 bg-amber-500 text-white text-[11px] font-bold px-3 py-0.5 rounded-t-lg shadow flex items-center gap-2 z-50">
            <Layers size={12} />
            <span>EDITING MASTER PAGE (Applies to all pages)</span>
            <button
              onClick={() => setIsEditingMaster(false)}
              className="ml-2 underline text-amber-100 hover:text-white"
            >
              Exit Master
            </button>
          </div>
        )}
      {/*
        The draft ground, under everything.

        This is the one place in the app where the page's composition is *temporarily false*: the paint below is not
        in the document. It sits at the bottom of the page's stacking order so the reader's real text, frames and
        stickers are drawn over it exactly as they will be after Apply — which is the whole point of a live preview.
        `pointer-events-none` and `aria-hidden` because it is a picture of a proposal: it must not take a click meant
        for the page, and a screen reader already has the real backdrop in the layers list.

        `no-print` for the same reason it is not in the document: an export renders the document.
      */}
      {livePreviewOnThisPage && (
        <div
          data-live-backdrop="true"
          aria-hidden="true"
          className="no-print pointer-events-none absolute inset-0"
          style={{ zIndex: 0 }}
        >
          <LiveBackdropCanvas canvas={livePreviewOnThisPage.canvas} width={targetPage.width} height={targetPage.height} />
        </div>
      )}

      {/* Optional Grid Overlay */}
      {gridVisible && (
        <div
          data-canvas-grid="true"
          data-grid-step={gridStep}
          className="absolute inset-0 pointer-events-none opacity-20"
          style={{
            // A major line every fourth cell, so the grid reads as a grid rather than as texture.
            backgroundImage:
              'linear-gradient(to right, #0078d4 1px, transparent 1px), linear-gradient(to bottom, #0078d4 1px, transparent 1px)',
            backgroundSize: `${gridStep}px ${gridStep}px`,
            backgroundPosition: '0 0',
          }}
        />
      )}

      {/* Margins Boundary Line (MS Publisher Classic Cyan/Blue Guides) */}
      <div
        className="absolute pointer-events-none no-print border border-dashed border-[#0078d4]/40"
        style={{
          top: `${targetPage.margins.top}px`,
          left: `${targetPage.margins.left}px`,
          right: `${targetPage.margins.right}px`,
          bottom: `${targetPage.margins.bottom}px`,
        }}
      />

      {/* User Guides */}
      {guidesVisible &&
        targetPage.guides?.map((guide) => (
          <GuideLine
            key={guide.id}
            guide={guide}
            zoom={zoom}
            pageWidth={targetPage.width}
            pageHeight={targetPage.height}
            selected={selectedGuideId === guide.id}
            surfaceRef={canvasRef}
            snap={() => guideSnapFor(guide)}
            onMove={moveGuide}
            onRemove={removeGuide}
            onSelect={setSelectedGuideId}
            onDragStart={beginInteraction}
            onDragEnd={endInteraction}
            onDragCancel={cancelInteraction}
          />
        ))}

      {/* The guide being pulled out of a ruler right now — painted, not yet in the document. */}
      {guidesVisible && guideDraft && (
        <div
          data-guide-draft={guideDraft.orientation}
          data-guide-outside={guideDraft.outside ? 'true' : undefined}
          className="absolute no-print pointer-events-none z-40"
          style={{
            backgroundColor: guideDraft.outside ? '#ef4444' : 'rgba(6, 182, 212, 0.65)',
            opacity: guideDraft.outside ? 0.4 : 0.75,
            ...(guideDraft.orientation === 'horizontal'
              ? { left: 0, width: '100%', top: guideDraft.position, height: chrome(1, zoom) }
              : { top: 0, height: '100%', left: guideDraft.position, width: chrome(1, zoom) }),
          }}
        />
      )}

      {/* Live Tarpapel Tile Grid Overlay on Canvas */}
      {tarpapelOverlayVisible && (() => {
        const tm = computeTarpapelMetrics(targetPage, printSettings);
        // The same geometry the rulers tick: the seams below are the major ticks above, by construction.
        const geo = computeTarpapelSheetGeometry(targetPage, printSettings);
        const stepWIn = Math.max(0.1, tm.printableWIn - tm.overlapIn);
        const stepHIn = Math.max(0.1, tm.printableHIn - tm.overlapIn);
        const fitScale = geo.fitScale;
        const artOffXIn = geo.artOffsetX * fitScale;
        const artOffYIn = geo.artOffsetY * fitScale;

        return (
          <div className="absolute inset-0 pointer-events-none no-print z-40 overflow-hidden">
            {Array.from({ length: tm.cols * tm.rows }).map((_, idx) => {
              const r = Math.floor(idx / tm.cols);
              const c = idx % tm.cols;
              const tileLeftIn = Math.min(Math.max(0, tm.totalPosterWIn - tm.printableWIn), c * stepWIn);
              const tileTopIn = Math.min(Math.max(0, tm.totalPosterHIn - tm.printableHIn), r * stepHIn);

              const leftPx = (tileLeftIn - artOffXIn) / fitScale;
              const topPx = (tileTopIn - artOffYIn) / fitScale;
              const wPx = tm.printableWIn / fitScale;
              const hPx = tm.printableHIn / fitScale;

              return (
                <div
                  key={idx}
                  style={{
                    left: `${leftPx}px`,
                    top: `${topPx}px`,
                    width: `${wPx}px`,
                    height: `${hPx}px`,
                  }}
                  className="absolute border border-dashed border-amber-500/85"
                >
                  {/* Numbered the way the ruler labels the same sheet — row-major, 1-based — so "cut along
                      the S4 line" and "print tile S4" are the same sheet. `aria-hidden` because the ruler is
                      the accessible readout; this is a visual confirmation of the same fact. */}
                  <span
                    aria-hidden="true"
                    className="inline-block m-1 px-1.5 py-0.5 rounded bg-amber-600/85 text-white text-[9px] font-mono font-bold shadow-2xs"
                  >
                    S{r * tm.cols + c + 1}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })()}

      <SmartGuides
        vertical={activeAlignEdgeV}
        horizontal={activeAlignEdgeH}
        verticalSpan={guideSpan('vertical')}
        horizontalSpan={guideSpan('horizontal')}
        gap={activeEqualGap}
        pageWidth={targetPage.width}
        pageHeight={targetPage.height}
      />

      {/* Marquee Drag Selection Box */}
      {marquee && (
        <div
          className="selection-marquee absolute z-50 pointer-events-none border-[1.5px] border-indigo-500 bg-indigo-500/12 rounded-[2px]"
          style={{
            left: `${Math.min(marquee.startX, marquee.currentX)}px`,
            top: `${Math.min(marquee.startY, marquee.currentY)}px`,
            width: `${Math.abs(marquee.currentX - marquee.startX)}px`,
            height: `${Math.abs(marquee.currentY - marquee.startY)}px`,
          }}
        />
      )}

      {/* Render Master Page Elements behind regular page elements */}
      {masterElements
        .filter((el) => el.visible !== false)
        .map((element) => (
          <div
            key={`master-${element.id}`}
            className="absolute pointer-events-none"
            style={{
              left: `${element.x}px`,
              top: `${element.y}px`,
              width: `${element.width}px`,
              height: `${element.height}px`,
              transform: `rotate(${element.rotation}deg)`,
              transformOrigin: 'center center',
              zIndex: element.zIndex,
              opacity: element.opacity !== undefined ? element.opacity : 1,
            }}
          >
            <ElementRenderer
              element={element}
              isSelected={false}
              pageNumber={targetPageIndex + 1}
              totalPages={project.pages.length}
            />
          </div>
        ))}

      {/* Live Auto-Connect Diagram Connectors Overlay */}
      <svg
        className="absolute inset-0 pointer-events-none"
        width={targetPage.width}
        height={targetPage.height}
        style={{ zIndex: 45, overflow: 'visible' }}
      >
        <defs>
          {displayedElements
            .filter((el): el is ConnectorElement => el.type === 'connector' && el.visible !== false)
            .map((conn) => (
              <marker
                key={`mk-${conn.id}`}
                id={`arrow-${conn.id}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={conn.strokeColor} />
              </marker>
            ))}
        </defs>
        {displayedElements
          .filter((el): el is ConnectorElement => el.type === 'connector' && el.visible !== false)
          .map((conn) => {
            const fromEl = displayedElements.find((e) => e.id === conn.fromId);
            const toEl = displayedElements.find((e) => e.id === conn.toId);
            if (!fromEl || !toEl) return null;

            const fromCx = fromEl.x + fromEl.width / 2;
            const fromCy = fromEl.y + fromEl.height / 2;
            const toCx = toEl.x + toEl.width / 2;
            const toCy = toEl.y + toEl.height / 2;
            const dx = toCx - fromCx;
            const dy = toCy - fromCy;

            // Compute actual edge-to-edge gaps so overlapping axes never force awkward side ports
            const horizGap =
              dx >= 0
                ? toEl.x - (fromEl.x + fromEl.width)
                : fromEl.x - (toEl.x + toEl.width);
            const vertGap =
              dy >= 0
                ? toEl.y - (fromEl.y + fromEl.height)
                : fromEl.y - (toEl.y + toEl.height);

            const useHorizontal =
              horizGap > 12 && vertGap <= 12
                ? true
                : vertGap > 12 && horizGap <= 12
                ? false
                : Math.abs(dx) >= Math.abs(dy);

            let x1 = fromCx;
            let y1 = fromCy;
            let x2 = toCx;
            let y2 = toCy;
            let outDirX = 0;
            let outDirY = 0;
            let inDirX = 0;
            let inDirY = 0;

            if (useHorizontal) {
              if (dx >= 0) {
                x1 = fromEl.x + fromEl.width;
                x2 = toEl.x;
                outDirX = 1;
                inDirX = -1;
              } else {
                x1 = fromEl.x;
                x2 = toEl.x + toEl.width;
                outDirX = -1;
                inDirX = 1;
              }
            } else {
              if (dy >= 0) {
                y1 = fromEl.y + fromEl.height;
                y2 = toEl.y;
                outDirY = 1;
                inDirY = -1;
              } else {
                y1 = fromEl.y;
                y2 = toEl.y + toEl.height;
                outDirY = -1;
                inDirY = 1;
              }
            }

            let d = `M ${x1} ${y1} L ${x2} ${y2}`;
            if (conn.connectorStyle === 'elbow') {
              if (useHorizontal) {
                const midX = (x1 + x2) / 2;
                d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
              } else {
                const midY = (y1 + y2) / 2;
                d = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
              }
            } else if (conn.connectorStyle === 'curved') {
              const handle = useHorizontal
                ? Math.max(36, Math.abs(x2 - x1) * 0.5)
                : Math.max(36, Math.abs(y2 - y1) * 0.5);
              const c1x = x1 + outDirX * handle;
              const c1y = y1 + outDirY * handle;
              const c2x = x2 + inDirX * handle;
              const c2y = y2 + inDirY * handle;
              d = `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`;
            }

            const isConnSelected = selectedElementIds.includes(conn.id);
            const dash =
              conn.strokeDash === 'dashed'
                ? '7 4'
                : conn.strokeDash === 'dotted'
                ? '2 4'
                : undefined;

            return (
              <g
                key={conn.id}
                className="pointer-events-auto cursor-pointer"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  selectElement(conn.id, e.shiftKey || e.ctrlKey || e.metaKey);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!selectedElementIds.includes(conn.id)) selectElement(conn.id, false);
                  setContextMenu({ x: e.clientX, y: e.clientY, elementId: conn.id });
                }}
              >
                {/* Invisible wider hit target */}
                <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                <path
                  d={d}
                  fill="none"
                  stroke={isConnSelected ? '#059669' : conn.strokeColor}
                  strokeWidth={isConnSelected ? conn.strokeWidth + 1.5 : conn.strokeWidth}
                  strokeDasharray={dash}
                  markerEnd={conn.arrowEnd !== false ? `url(#arrow-${conn.id})` : undefined}
                />
              </g>
            );
          })}
      </svg>

      {/* Render Document Elements — or, off screen at a working zoom, the light version of them. */}
      {isFast ? (
        <FastPage page={{ ...targetPage, elements: displayedElements }} />
      ) : (
      paintedElements
        .map((element) => {
        const isSelected = selectedElementIds.includes(element.id);
        const handlers = handlerCache.get(element, () => ({
          onTextChange: (text: string) => updateElement(element.id, { text }),
          onImageReplace: (src: string, name?: string) =>
            updateElement(element.id, { src, ...(name ? { name } : {}) }),
          onTableCellChange: (row: number, col: number, value: string) => {
            if (element.type !== 'table') return;
            const data = element.data.map((r, rIdx) =>
              rIdx === row ? r.map((c, cIdx) => (cIdx === col ? value : c)) : r
            );
            updateElement(element.id, { data });
          },
        }));
        const isEditingThisText =
          element.type === 'text' && isSelected && isActivePage && !element.locked && editingTextId === element.id;
        const isEditingThisPhoto =
          element.type === 'image' &&
          isSelected &&
          isActivePage &&
          !element.locked &&
          editingPhotoId === element.id;

        return (
          <div
            key={element.id}
            id={`element-${element.id}`}
            data-page-element="true"
            data-selected={isSelected && isActivePage ? 'true' : undefined}
            data-locked={element.locked ? 'true' : undefined}
            className={`absolute ${
              element.locked
                ? 'cursor-not-allowed'
                : isEditingThisPhoto
                ? 'cursor-move'
                : isEditingThisText
                ? 'cursor-text'
                : element.type === 'text' && isSelected && isActivePage
                ? 'cursor-text'
                : 'cursor-move'
            }`}
            style={{
              left: `${element.x}px`,
              top: `${element.y}px`,
              width: `${element.width}px`,
              height: `${element.height}px`,
              transform:
                dragPreview && dragPreview.ids.includes(element.id)
                  ? `translate3d(${dragPreview.dx}px, ${dragPreview.dy}px, 0) rotate(${element.rotation}deg)`
                  : `rotate(${element.rotation}deg)`,
              transformOrigin: 'center center',
              willChange:
                (dragPreview && dragPreview.ids.includes(element.id)) || pressedElementId === element.id
                  ? 'transform'
                  : undefined,
              zIndex: element.zIndex,
              opacity: element.opacity !== undefined ? element.opacity : 1,
            }}
            onDoubleClick={(e) => {
              if (
                element.type === 'image' &&
                !element.collageMeta &&
                !element.locked &&
                isActivePage &&
                imageHasFrame(element)
              ) {
                e.stopPropagation();
                setEditingTextId(null);
                setEditingPhotoId(isEditingThisPhoto ? null : element.id);
                selectElement(element.id, false);
                return;
              }
              // A collage photo is a photo. Double-click lifts its frame and the same
              // pan/wheel-zoom gesture as any other picture applies -- the builder is no
              // longer the only place a slot's framing can be changed.
              if (
                element.type === 'image' &&
                element.collageMeta &&
                Boolean(element.src) &&
                !element.locked &&
                isActivePage
              ) {
                e.stopPropagation();
                setEditingTextId(null);
                setEditingPhotoId(isEditingThisPhoto ? null : element.id);
                selectElement(element.id, false);
                return;
              }
              // Empty slots, the backdrop card and stickers still belong to the builder.
              if (element.collageMeta && !element.locked) {
                e.stopPropagation();
                openCollageForElement(element);
                return;
              }
              if (element.type === 'text' && !element.locked) {
                e.stopPropagation();
                if (!isActivePage && !isEditingMaster) {
                  setActivePageIndex(targetPageIndex);
                }
                selectElement(element.id, false);
                setEditingTextId(element.id);
              } else if (element.type === 'image' && !element.src && !element.locked) {
                e.stopPropagation();
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/*';
                input.onchange = (ev) => {
                  const file = (ev.target as HTMLInputElement).files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (rev) => {
                      updateElement(element.id, {
                        src: String(rev.target?.result || ''),
                        name: file.name.replace(/\.[^.]+$/, '') || element.name,
                      });
                    };
                    reader.readAsDataURL(file);
                  }
                };
                input.click();
              }
            }}
            onDragOver={(e) => {
              if (element.type === 'image' && !element.locked && e.dataTransfer?.types.includes('Files')) {
                e.preventDefault();
                e.stopPropagation();
                if (dragOverPlaceholderId !== element.id) {
                  setDragOverPlaceholderId(element.id);
                }
              }
            }}
            onDragLeave={(e) => {
              if (dragOverPlaceholderId === element.id && !e.currentTarget.contains(e.relatedTarget as Node)) {
                setDragOverPlaceholderId(null);
              }
            }}
            onDrop={(e) => {
              if (element.type !== 'image' || element.locked) return;
              const file = Array.from(e.dataTransfer?.files || []).find((f) =>
                f.type.startsWith('image/')
              );
              if (!file) return;
              e.preventDefault();
              e.stopPropagation();
              setDragOverPlaceholderId(null);
              const reader = new FileReader();
              reader.onload = (rev) => {
                updateElement(element.id, {
                  src: String(rev.target?.result || ''),
                  name: file.name.replace(/\.[^.]+$/, '') || element.name,
                });
                selectElement(element.id, false);
              };
              reader.readAsDataURL(file);
            }}
            onMouseDown={(e) => {
              if (isEditingThisPhoto && e.button === 0) {
                handlePhotoPanMouseDown(element as ImageElement, e);
                return;
              }
              if (editingPhotoId) setEditingPhotoId(null);
              // If already selected text box or in text edit mode, allow native I-beam caret & text selection!
              // A finger is not a cursor: touching a selected box drags it, because a tablet
              // has no other way to move one. Double tap still opens it for editing.
              const fromTouch = Boolean(
                (e.nativeEvent as MouseEvent & { __spTouch?: boolean }).__spTouch
              );
              if (element.type === 'text' && !element.locked) {
                // Already open for typing: leave the press alone, so the caret and text selection
                // behave exactly as the browser wants. Guard on `isEditingThisText` rather than
                // raw `editingTextId` so a deselected box never swallows clicks or drags.
                if (isEditingThisText) {
                  e.stopPropagation();
                  return;
                }
                // A press that stays put opens the box for typing; one that travels moves it. The
                // old rule decided on mousedown, which left the border as the only place a selected
                // headline could be grabbed — and at fit-zoom that border is a few pixels wide.
                if (!fromTouch && isSelected && isActivePage && e.button === 0) {
                  const press = { clientX: e.clientX, clientY: e.clientY };
                  e.stopPropagation();
                  dragOrClick(press, {
                    onDrag: () => handleElementMouseDown(element, e),
                    onClick: () => {
                      rememberCaretPoint(element.id, press.clientX, press.clientY);
                      setEditingTextId(element.id);
                    },
                  });
                  return;
                }
              }
              setEditingTextId(null);
              handleElementMouseDown(element, e);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              // The element's corner opens the menu, so it lands against the artwork even when the pointer
              // is inside a rotated or zoomed box. `getBoundingClientRect` already folds in the canvas zoom.
              openElementMenu(element, e.clientX, e.clientY);
            }}
          >
            <ElementRenderer
              element={element}
              isSelected={isSelected && isActivePage && !element.locked}
              isEditing={isEditingThisText}
              isPhotoEditing={isEditingThisPhoto}
              isDropTarget={dragOverPlaceholderId === element.id}
              pageNumber={targetPageIndex + 1}
              totalPages={project.pages.length}
              onTextEditEnd={endTextEditing}
              {...handlers}
            />

            {/* Frame lifted: show where the crop will land */}
            {isEditingThisPhoto && element.type === 'image' && (
              <>
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ clipPath: imageMaskClip(element) }}
                >
                  <div className="absolute inset-0 border-2 border-dashed border-[#6e56cf]/80 rounded-[inherit]" />
                  {/* Rule-of-thirds guides while adjusting framing */}
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/70 shadow-[0_0_1px_rgba(0,0,0,0.45)]" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/70 shadow-[0_0_1px_rgba(0,0,0,0.45)]" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/70 shadow-[0_0_1px_rgba(0,0,0,0.45)]" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/70 shadow-[0_0_1px_rgba(0,0,0,0.45)]" />
                </div>
                <div className="absolute left-1/2 -translate-x-1/2 -top-7 whitespace-nowrap pointer-events-none bg-[#6e56cf] text-white text-[9.5px] font-semibold px-2 py-0.5 rounded-full shadow-sm">
                  Drag to move · scroll to resize · click outside to crop
                </div>
                {photoEditingRoom && (photoEditingRoom.x === 0 || photoEditingRoom.y === 0) && (
                  <div className="absolute left-1/2 -translate-x-1/2 -top-[42px] whitespace-nowrap pointer-events-none bg-amber-500 text-white text-[9px] font-semibold px-2 py-0.5 rounded-full shadow-sm">
                    Already fills the frame {photoEditingRoom.y === 0 && photoEditingRoom.x !== 0 ? 'vertically' : photoEditingRoom.x === 0 && photoEditingRoom.y !== 0 ? 'horizontally' : 'on both sides'} — scroll to zoom, then drag
                  </div>
                )}
              </>
            )}

            {/*
              The one case where the chrome belongs in here: a box that is open for typing. An overlay above every
              element would sit across the `contentEditable` and take the caret and the text selection with it. While
              editing, this box is the frontmost thing anyway, so nothing is in front of the handles.
            */}
            {isSelected && isActivePage && !element.locked && (isEditingThisText || isEditingThisPhoto) &&
              renderSelectionChrome(element)}
            {/* Locked Badge when Selected */}
            {isSelected && element.locked && (
              <div
                className="absolute inset-0 pointer-events-none flex items-start justify-end"
                style={{
                  border: `${chrome(CANVAS_CHROME.lockRing, zoom)} dashed #f59e0b`,
                  padding: chrome(4, zoom),
                }}
              >
                <span
                  className="text-white font-bold flex items-center shadow"
                  style={{
                    background: '#f59e0b',
                    fontSize: chrome(10, zoom),
                    gap: chrome(2, zoom),
                    padding: `${chrome(1, zoom)} ${chrome(6, zoom)}`,
                    borderRadius: chrome(999, zoom),
                  }}
                >
                  <Lock style={{ width: chrome(9, zoom), height: chrome(9, zoom) }} /> Locked
                </span>
              </div>
            )}
          </div>
        );
      })
      )}
  {/*
    The selected object's chrome, in its own layer above the whole stack.

    It used to be a child of the element's box, which is where it looked like it belonged and where it could not
    work. A child with a z-index is confined to its parent's stacking context, so the chrome's `z-index: 2` was
    only ever measured against *that box's* backdrop: every element further forward in the document was already
    above the whole thing. Resize a picture with a text box in front of it and the text box took the drag; the same
    was true of anything stacked over anything, which made the far-back layers — the ones you can only reach from
    the layer list in the first place — the ones that would not move once you got to them.

    Drawing it here instead puts it at `SELECTION_Z`, above every element, so a selected object can be resized and
    moved with nothing on top of it, whatever its depth. The one thing it must *not* cover is the element you are
    typing into: a contentEditable needs the caret and the text selection the browser gives it, and a transparent
    overlay over a box in edit mode would take both. So while a box is open for typing it keeps the old arrangement
    — its chrome inside itself — and there is nothing to obstruct anyway, because the thing being edited is in front.
  */}
  {isActivePage && chromeBox && (
    <div
      data-element-chrome-for={chromeBox.id}
      className="absolute no-print"
      style={{
        left: `${chromeBox.x}px`,
        top: `${chromeBox.y}px`,
        width: `${chromeBox.width}px`,
        height: `${chromeBox.height}px`,
        transform: `rotate(${chromeBox.rotation}deg)`,
        transformOrigin: 'center center',
        zIndex: chromeZ,
        /*
         * Only the chrome itself takes a press. The overlay box is the element's whole area, so leaving it
         * transparent-but-hittable would make an element selected from the list cover everything beneath it —
         * the opposite complaint. `SelectionBox` already marks its handles, bands and ring `pointer-events-auto`
         * and its labels `pointer-events-none`; this is the side of that contract the parent owns.
         */
        pointerEvents: 'none',
      }}
    >
      {chromeBox && renderSelectionChrome(chromeBox)}
    </div>
  )}

      {/* Several selected: one interactive SelectionBox around them all so grouped/multi-selected items
          can be resized and moved together. */}
      {isActivePage && selectionBounds && !editingTextId && !editingPhotoId && (
        <div
          data-group-bounds="true"
          className="absolute pointer-events-none"
          style={{
            left: selectionBounds.x,
            top: selectionBounds.y,
            width: selectionBounds.width,
            height: selectionBounds.height,
            zIndex: chromeZ,
          }}
        >
          <SelectionBox
            element={{
              id: '__group__',
              type: 'shape',
              shapeType: 'rectangle',
              x: selectionBounds.x,
              y: selectionBounds.y,
              width: selectionBounds.width,
              height: selectionBounds.height,
              rotation: 0,
              zIndex: chromeZ,
              fillColor: 'transparent',
              strokeColor: 'transparent',
              strokeWidth: 0,
            }}
            zoom={zoom}
            snapPage={targetPage}
            snapExcludeIds={selectedElementIds}
            snapEnabled={{ guides: guidesVisible, objects: true }}
            onInteractionStart={() => {
              beginInteraction();
              const picked = displayedElements.filter((el) => selectedElementIds.includes(el.id) && el.visible !== false);
              groupResizeStartRef.current = {
                bounds: { ...selectionBounds },
                elements: picked.map((el) => ({
                  id: el.id,
                  type: el.type,
                  x: el.x,
                  y: el.y,
                  width: el.width,
                  height: el.height,
                  ...(el.type === 'text' ? { fontSize: el.fontSize } : {}),
                })),
              };
            }}
            onInteractionEnd={() => {
              groupResizeStartRef.current = null;
              endInteraction();
            }}
            onMoveMouseDown={(e) => {
              if (e.button !== 0) return;
              const first = displayedElements.find((el) => selectedElementIds.includes(el.id) && !el.locked);
              if (first) handleElementMouseDown(first, e);
            }}
            onResize={(nx, ny, nw, nh) => {
              const start = groupResizeStartRef.current;
              if (!start || start.bounds.width <= 0 || start.bounds.height <= 0) return;
              const sx = nw / start.bounds.width;
              const sy = nh / start.bounds.height;
              const fontScale = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
              const updates = Object.fromEntries(
                start.elements.map((el) => [
                  el.id,
                  {
                    x: Math.round(nx + (el.x - start.bounds.x) * sx),
                    y: Math.round(ny + (el.y - start.bounds.y) * sy),
                    width: Math.max(8, Math.round(el.width * sx)),
                    height: Math.max(8, Math.round(el.height * sy)),
                    ...(el.type === 'text' && el.fontSize
                      ? { fontSize: Math.min(400, Math.max(6, Math.round(el.fontSize * fontScale * 10) / 10)) }
                      : {}),
                  } as Partial<PublisherElement>,
                ])
              );
              updateElementsBatch(updates, { transient: true });
            }}
            onRotate={() => {}}
          />
        </div>
      )}
    </div>
    {contextMenu && (
      <ContextMenu state={contextMenu} items={contextMenuItems} onClose={() => setContextMenu(null)} />
    )}
    </div>
  );
});/**
 * The live-preview layer: somebody else's canvas, mounted into this tree.
 *
 * A `<canvas>` is an element, not a React node, so it cannot be rendered as a child — React would have to adopt it,
 * and the studio owns it. Appending it to a host `div` is the standard way to put a canvas you did not create into a
 * DOM tree you do not own, and it keeps the two responsibilities apart: the studio decides the pixels, the page
 * decides where they sit.
 *
 * The *display* size is the page's, while the canvas's own buffer is 640 px on the long side. That asymmetry is the
 * point — a small bitmap scaled up behind text is invisible at preview size, and it is what makes a frame cost 7 ms
 * instead of 80. `pointer-events-none` on the layer above keeps it out of the page's own hit testing.
 */
const LiveBackdropCanvas: React.FC<{
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}> = ({ canvas, width, height }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    host.replaceChildren(canvas);
    /*
     * Released on unmount, but deliberately *not* cleared: `canvas.width = 0` on an element the next frame may
     * already be displaying is how a preview flashes white between frames. Dropping the reference is enough for the
     * browser to reclaim it once nothing paints it.
     */
    return () => {
      host.replaceChildren();
    };
  }, [canvas]);

  /*
   * The host *is* the page's size, and the canvas has to fill it.
   *
   * A canvas is a replaced element: its CSS box defaults to its intrinsic size, which here is the 640 px preview buffer,
   * not the page. Without `h-full w-full` the draft therefore covered a box in the corner of the page and left the rest
   * of it showing whatever was underneath — the draft was correct and looked cropped. The element is styled at the
   * point it is mounted rather than through a class on the host, because the canvas is not a React child and no utility
   * class on the host reaches it.
   */
  return (
    <div
      ref={hostRef}
      data-live-backdrop-canvas="true"
      className="block select-none [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full"
      style={{ width, height }}
    />
  );
};


