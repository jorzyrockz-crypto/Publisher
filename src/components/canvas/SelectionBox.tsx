import React, { useState, useEffect } from 'react';
import type { Page, PublisherElement, ShapeElement } from '../../types/publisher';
import { RotateCw } from 'lucide-react';
import { CANVAS_CHROME, chrome } from '../../constants/canvasChrome';
import { resizeImageFrame } from '../../utils/imageFrame';
import { cropFrame, croppedImage, cropsOnSide, type CropSide } from '../../utils/imageCrop';
import { snapResizeEdges, snapThresholdFor, type SnapEdge } from '../../utils/snapping';
import type { ImageElement } from '../../types/publisher';
import { layoutText } from '../../utils/textLayout';
import { textBoxContentHeight } from '../../utils/textBoxGrowth';

/** Selected = emerald. It is the one colour in the app that does not mean "brand". */
export const SELECTION_RING = '#059669';

/** Extra context the canvas needs to resize text boxes intelligently. */
export interface ResizeMeta {
  handle: string;
  startWidth: number;
  startHeight: number;
  startFontSize?: number;
  /**
   * A crop's full patch, when this drag is a crop.
   *
   * A crop is not expressible as four numbers: it also carries `imageScale` and `panX`/`panY`, and
   * dropping those is exactly what made side drags behave like resizes in the editor while the
   * maths was right. So the gesture hands the whole patch over and the canvas applies it as-is.
   */
  patch?: Partial<ImageElement>;
}

interface SelectionBoxProps {
  element: PublisherElement;
  zoom: number;
  /**
   * Snap the edges being dragged to the grid, in **design px**. Absent when the grid switch is off.
   *
   * Resizing ignored snapping entirely: a box could be dragged to a grid line and then resized a pixel off it.
   * Only the moving edges are quantised — the anchored side must not creep, or resizing from a corner would
   * slowly walk the whole box across the page.
   */
  gridStep?: number | null;
  /**
   * The page the box lives on, so a resize can snap its moving edges to the same lines a drag snaps to: page
   * edges, margins, guides, the grid, and every *other* visible element's edges and centres.
   *
   * Resizing used to snap to the grid and nothing else, which meant a box could be dragged onto another box's left
   * edge and then resized a few pixels off it with no indication that it had left the line.
   */
  snapPage?: Page | null;
  /** Elements this gesture must not snap to — the box being resized (and anything moving with it). */
  snapExcludeIds?: string[];
  /** Alt / Option, read per move: hold to resize freely. */
  snapEnabled?: { guides: boolean; objects: boolean };
  onResize: (
    newX: number,
    newY: number,
    newWidth: number,
    newHeight: number,
    meta?: ResizeMeta
  ) => void;
  onRotate: (newRotation: number) => void;
  onMoveMouseDown?: (e: React.MouseEvent) => void;
  /**
   * Right-click anywhere on the chrome. Without this, every handle and every edge band was a dead zone: the
   * resize and rotate handles call `preventDefault` on mousedown, and a default-prevented press is one of the
   * cases where the browser does not follow up with a `contextmenu` event. So a right-click on the corner of a
   * selected text box opened nothing at all — and the bands cover a fifth of the box.
   */
  onContextMenu?: (e: React.MouseEvent) => void;
  onAdjustShape?: (adjustValue: number) => void;
  /**
   * The lines a resize landed on, for the canvas to draw. Clearing is done by the same call with no arguments when
   * the gesture ends, so there is one owner of "is a guide showing".
   */
  onEdgeSnap?: (vertical?: SnapEdge, horizontal?: SnapEdge) => void;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
  /**
   * The picture's intrinsic size, for a side-crop drag.
   *
   * Only read when `cropsOnSide` says this handle crops. A crop keeps the picture still while the
   * frame's edge moves, which means the picture's own fitted size has to be known — `cover` fits it
   * to the frame, so moving the frame changes it, and the slide has to be recomputed from it.
   */
  imageNatural?: { width: number; height: number } | null;
}

export const SelectionBox: React.FC<SelectionBoxProps> = React.memo(({
  element,
  zoom,
  gridStep = null,
  snapPage = null,
  snapExcludeIds,
  snapEnabled,
  onEdgeSnap,
  onResize,
  onRotate,
  onMoveMouseDown,
  onContextMenu,
  onAdjustShape,
  onInteractionStart,
  onInteractionEnd,
  imageNatural = null,
}) => {
  const [isRotating, setIsRotating] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [rotationAngle, setRotationAngle] = useState(element.rotation);

  useEffect(() => {
    setRotationAngle(element.rotation);
  }, [element.rotation]);

  const handleResizeMouseDown = (handle: string, e: React.MouseEvent) => {
    // A right-press is the menu's, not a gesture's. Swallowing it here cost you the context menu entirely,
    // because a preventDefault on mousedown suppresses the contextmenu that would have followed.
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    onInteractionStart?.();

    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const startX = element.x;
    const startY = element.y;
    const startW = element.width;
    const startH = element.height;
    const startFontSize = element.type === 'text' ? element.fontSize : undefined;

    // A picture's four sides crop; its corners resize (see `utils/imageCrop`). Decided once, at
    // press time, so a screenshot taken mid-drag cannot show the two behaviours half-applied.
    const cropping = cropsOnSide(element, handle);

    // Declared before the crop branch reads any of them: the crop path falls back to these when a
    // patch omits a field, and a `let` referenced above its declaration is a temporal-dead-zone
    // crash rather than a wrong number.
    let nextX = startX;
    let nextY = startY;
    let nextW = startW;
    let nextH = startH;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = (moveEvent.clientX - startMouseX) / zoom;
      const deltaY = (moveEvent.clientY - startMouseY) / zoom;

      if (cropping) {
        // Crop: the frame's near edge follows the pointer, the far edge does not move, and the
        // picture keeps its own scale and its distance from the far edge. Snapping is deliberately
        // not applied — a crop edge is a composition, not a layout line, and quantising it would
        // move the picture against the frame on every step.
        const frame = cropFrame(
          { x: startX, y: startY, width: startW, height: startH },
          handle as CropSide,
          handle === 'e' || handle === 'w' ? deltaX : deltaY
        );
        const patch = croppedImage(element as ImageElement, frame, handle as CropSide, imageNatural);
        onResize(
          Math.round(patch.x ?? startX),
          Math.round(patch.y ?? startY),
          Math.round(patch.width ?? startW),
          Math.round(patch.height ?? startH),
          { handle, startWidth: startW, startHeight: startH, startFontSize, patch }
        );
        return;
      }

      if (handle.includes('e')) {
        nextW = Math.max(20, startW + deltaX);
      }
      if (handle.includes('s')) {
        nextH = Math.max(10, startH + deltaY);
      }
      if (handle.includes('w')) {
        const potentialW = startW - deltaX;
        if (potentialW > 20) {
          nextW = potentialW;
          nextX = startX + deltaX;
        }
      }
      if (handle.includes('n')) {
        const potentialH = startH - deltaY;
        if (potentialH > 10) {
          nextH = potentialH;
          nextY = startY + deltaY;
        }
      }

      const lockTextCorner = element.type === 'text' && element.autoSizeText !== false && !moveEvent.shiftKey;
      const lockGroupCorner = element.id === '__group__' && !moveEvent.shiftKey;
      if (element.type !== 'image' && (lockTextCorner || lockGroupCorner || moveEvent.shiftKey) && handle.length === 2) {
        // Keep the existing Shift-to-constrain behavior for non-image elements.
        const ratio = startW / Math.max(1, startH);
        if (Math.abs(nextW - startW) > Math.abs(nextH - startH) * ratio) {
          const lockedH = Math.max(20, nextW / ratio);
          if (handle.includes('n')) nextY = startY + (startH - lockedH);
          nextH = lockedH;
        } else {
          const lockedW = Math.max(20, nextH * ratio);
          if (handle.includes('w')) nextX = startX + (startW - lockedW);
          nextW = lockedW;
        }
      }

      // Quantise the edges the handle actually moves. `w`/`n` handles move the left/top edge and keep the far
      // side still; `e`/`s` handles do the reverse. Nothing else is touched, so the anchored edge never drifts.
      if (gridStep && gridStep > 0) {
        const snap = (v: number) => Math.round(v / gridStep) * gridStep;
        if (handle.includes('e')) nextW = Math.max(20, snap(nextX + nextW) - nextX);
        if (handle.includes('w')) {
          const right = nextX + nextW;
          const left = Math.min(snap(nextX), right - 20);
          nextW = right - left;
          nextX = left;
        }
        if (handle.includes('s')) nextH = Math.max(10, snap(nextY + nextH) - nextY);
        if (handle.includes('n')) {
          const bottom = nextY + nextH;
          const top = Math.min(snap(nextY), bottom - 10);
          nextH = bottom - top;
          nextY = top;
        }
      }

      /*
       * Object snap, on the same terms as a drag.
       *
       * After the grid (so a grid line the person asked for is where the box lands) and before the image ratio (so
       * a picture's proportions are preserved after the edge has been decided, not against it). Only the edges this
       * handle moves are touched — the anchored side must not creep.
       *
       * Alt / Option bypasses everything for as long as it is held, the same key that frees a drag.
       */
      if (snapPage) {
        const snapped = snapResizeEdges({
          handle,
          nextX,
          nextY,
          nextW,
          nextH,
          page: snapPage,
          excludeIds: [...(snapExcludeIds ?? []), element.id],
          threshold: snapThresholdFor(zoom),
          snapToGuides: snapEnabled?.guides ?? true,
          snapToObjects: snapEnabled?.objects ?? true,
          grid: gridStep ? { step: gridStep } : null,
          alt: moveEvent.altKey,
        });
        nextX = snapped.x;
        nextY = snapped.y;
        nextW = snapped.width;
        nextH = snapped.height;
        onEdgeSnap?.(snapped.verticalEdge, snapped.horizontalEdge);
      }

      // Apply the image ratio after grid snapping so quantised edges cannot
      // leave the frame subtly stretched. The opposite corner/edge remains anchored.
      if (element.type === 'image') {
        const fitted = resizeImageFrame(
          { x: nextX, y: nextY, width: nextW, height: nextH },
          { x: startX, y: startY, width: startW, height: startH },
          handle,
          element.aspectRatioLocked !== false && !moveEvent.shiftKey
        );
        nextX = fitted.x;
        nextY = fitted.y;
        nextW = fitted.width;
        nextH = fitted.height;
      }

      onResize(Math.round(nextX), Math.round(nextY), Math.round(nextW), Math.round(nextH), {
        handle,
        startWidth: startW,
        startHeight: startH,
        startFontSize,
      });
    };

    const handleMouseUp = () => {
      onInteractionEnd?.();
      // One owner of "a guide is showing": the gesture that raised it also drops it.
      onEdgeSnap?.();
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleRotateMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    onInteractionStart?.();
    setIsRotating(true);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const elDom = document.getElementById(`element-${element.id}`);
      if (!elDom) return;
      const rect = elDom.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const rad = Math.atan2(moveEvent.clientY - centerY, moveEvent.clientX - centerX);
      let deg = Math.round(rad * (180 / Math.PI)) + 90;
      if (deg < 0) deg += 360;

      // Snap to 15° increments when Shift is held, or 45° when close
      if (moveEvent.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      } else if (Math.abs(deg % 45) < 3 || Math.abs((deg % 45) - 45) < 3) {
        deg = Math.round(deg / 45) * 45;
      }

      setRotationAngle(deg);
      onRotate(deg);
    };

    const handleMouseUp = () => {
      setIsRotating(false);
      onInteractionEnd?.();
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Chrome is measured in screen pixels and divided by the zoom — see constants/canvasChrome.ts.
  // A 2 px ring is 2 px on a 30 % poster and 2 px at 400 %, which is the whole point.
  const px = (screenPx: number) => chrome(screenPx, zoom);

  /** The eight dots. Positioning is left/top + a translate of half the dot, so nothing to offset. */
  const handles: Array<{ id: string; left: string; top: string; cursor: string }> = [
    { id: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
    { id: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
    { id: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
    { id: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
    { id: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
    { id: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
    { id: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
    { id: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
  ];

  /*
   * Every edge carries a band you can grab — but the bands sit *outside* the ring, not inside it.
   *
   * That is the whole difference between chrome that helps and chrome that is in the way. Inside, the bands covered
   * the outer ten screen pixels of the selected object, and because the chrome is now its own layer above every element
   * (so that a layer at the back can be resized at all), those ten pixels of a selected *back* object were taken away
   * from whatever was drawn on top of it: you pressed the near edge of the object in front, and dragged the one behind.
   *
   * Outside the ring, the box's interior is transparent to the pointer and only its rim is the handle. So the rule is
   * the one a person expects: press the object in front and you get it, press the rim of the selected one and you move
   * that. `check-selection-layer` holds the interior empty.
   */
  const bandSize = `min(${px(CANVAS_CHROME.dragBand)}, ${CANVAS_CHROME.dragBandMax * 100}%)`;
  // A negative offset has to be a `calc`: `-min(10px, 20%)` is not a value a browser keeps, and the band silently
  // lands back inside the ring — which is the bug this is here to prevent, arriving through a typo.
  const outside = (size: string) => `calc(-1 * ${size})`;
  const bands: Array<{ id: string; style: React.CSSProperties }> = [
    { id: 'top', style: { top: outside(bandSize), left: '12%', right: '12%', height: bandSize } },
    { id: 'bottom', style: { bottom: outside(bandSize), left: '12%', right: '12%', height: bandSize } },
    { id: 'left', style: { left: outside(bandSize), top: '12%', bottom: '12%', width: bandSize } },
    { id: 'right', style: { right: outside(bandSize), top: '12%', bottom: '12%', width: bandSize } },
  ];

  const handleResizeDoubleClick = (handle: string, e: React.MouseEvent) => {
    if (element.type !== 'text') return;
    e.stopPropagation();
    const fitWidth = handle.includes('e') || handle.includes('w');
    let nextWidth = element.width;
    if (fitWidth) {
      const laid = layoutText({ ...element, autoFit: 'none' });
      const maxLineWidth = laid.lines.reduce(
        (max, line) => Math.max(max, line.runs.reduce((sum, run) => sum + run.width, 0)),
        0
      );
      if (maxLineWidth > 0) {
        nextWidth = Math.max(48, Math.ceil(maxLineWidth + laid.padding * 2 + 4));
      }
    }
    const nextHeight = textBoxContentHeight({ ...element, width: nextWidth });
    onResize(element.x, element.y, nextWidth, nextHeight);
  };

  return (
    <div
      data-selection-box="true"
      className="absolute pointer-events-none"
      onContextMenu={
        onContextMenu &&
        ((event) => {
          event.preventDefault();
          event.stopPropagation();
          onContextMenu(event);
        })
      }
      style={{
        left: 0,
        top: 0,
        // The contentEditable text layer is z-index 1 so WordArt backdrops stay behind the caret.
        // Selection chrome must sit above that layer: otherwise a post-edit rim drag hits the editor,
        // never starts a move, and leaves the box in edit mode until a later outside click.
        zIndex: 2,
        width: '100%',
        height: '100%',
        border: `${px(CANVAS_CHROME.selectionRing)} solid ${SELECTION_RING}`,
        borderRadius: px(2),
        boxShadow: `0 0 0 ${px(CANVAS_CHROME.selectionHalo)} rgba(255,255,255,0.9)`,
      }}
    >
      {/* Four edge bands: you can always drag a selected box, even mid-edit. */}
      {onMoveMouseDown &&
        bands.map((band) => (
          <div
            key={band.id}
            className="absolute cursor-move pointer-events-auto"
            style={band.style}
            onMouseDown={onMoveMouseDown}
            title="Drag to move"
          />
        ))}

      {/*
        Eight dots, emerald like the ring they belong to — each inside a hit target you can actually press.
        The dot is nine screen pixels across; that is the right size to *see* and the wrong size to hit with a
        trackpad, let alone a finger. So the dot stays a dot and the press lands on a `handleGrab` box around it.
        `handleGrab` was declared for exactly this and never wired up: the pointer target was the dot itself.
      */}
      {handles.map((handle) => (
        <div
          key={handle.id}
          data-handle={handle.id}
          className="pointer-events-auto absolute flex items-center justify-center"
          style={{
            left: handle.left,
            top: handle.top,
            width: px(CANVAS_CHROME.handleGrab),
            height: px(CANVAS_CHROME.handleGrab),
            marginLeft: `-${px(CANVAS_CHROME.handleGrab / 2)}`,
            marginTop: `-${px(CANVAS_CHROME.handleGrab / 2)}`,
            cursor: handle.cursor,
          }}
          onMouseDown={(e) => handleResizeMouseDown(handle.id, e)}
          onDoubleClick={(e) => handleResizeDoubleClick(handle.id, e)}
        >
          <div className="resize-handle-modern" />
        </div>
      ))}

      {/* Rotation: a stem so the dot reads as attached, and a readout that stays legible. */}
      {element.id !== '__group__' && (
      <div
        className="absolute pointer-events-none flex flex-col items-center"
        style={{ left: '50%', top: `-${px(CANVAS_CHROME.rotateStem + CANVAS_CHROME.rotateGap + CANVAS_CHROME.rotateDot / 2)}` }}
      >
        <div
          className="pointer-events-auto flex items-center justify-center transition-colors"
          style={{
            width: px(CANVAS_CHROME.rotateDot),
            height: px(CANVAS_CHROME.rotateDot),
            borderRadius: '9999px',
            background: '#ffffff',
            border: `${px(CANVAS_CHROME.selectionRing)} solid ${SELECTION_RING}`,
            boxShadow: '0 1px 3px rgba(28,44,58,0.2)',
            cursor: 'grab',
          }}
          onMouseDown={handleRotateMouseDown}
          title="Drag to rotate"
        >
          <RotateCw style={{ width: px(10), height: px(10), color: SELECTION_RING }} />
        </div>
        <div
          style={{
            width: px(CANVAS_CHROME.selectionRing),
            height: px(CANVAS_CHROME.rotateStem),
            background: SELECTION_RING,
          }}
        />
      </div>
      )}

      {/* Readouts are chrome too: at 40 % an 11 px label would be four pixels tall. */}
      {isRotating && (
        <div
          className="absolute backdrop-blur-md font-mono font-medium text-white pointer-events-none"
          style={{
            left: '50%',
            top: `-${px(CANVAS_CHROME.rotateStem + CANVAS_CHROME.rotateGap + CANVAS_CHROME.rotateDot + 18)}`,
            transform: 'translateX(-50%)',
            background: 'rgba(15,23,42,0.92)',
            fontSize: px(11),
            lineHeight: 1.5,
            padding: `${px(2)} ${px(8)}`,
            borderRadius: px(999),
          }}
        >
          {rotationAngle}°
        </div>
      )}

      {/* PowerPoint-style Yellow Diamond Adjustment Handle for Morphable Shapes */}
      {element.type === 'shape' &&
        onAdjustShape &&
        [
          'rounded-rect',
          'star',
          'badge-burst',
          'arrow-right',
          'arrow-double',
          'banner',
          'triangle',
          'parallelogram',
          'trapezoid',
          'cross',
        ].includes((element as ShapeElement).shapeType) && (() => {
          const shp = element as ShapeElement;
          const defaults: Record<string, { def: number; min: number; max: number }> = {
            'rounded-rect': { def: 0.25, min: 0, max: 1 },
            star: { def: 0.45, min: 0.15, max: 0.85 },
            'badge-burst': { def: 0.78, min: 0.4, max: 0.92 },
            'arrow-right': { def: 0.32, min: 0.1, max: 0.75 },
            'arrow-double': { def: 0.25, min: 0.1, max: 0.45 },
            banner: { def: 0.12, min: 0.02, max: 0.4 },
            triangle: { def: 0.5, min: 0.05, max: 0.95 },
            parallelogram: { def: 0.2, min: 0.02, max: 0.45 },
            trapezoid: { def: 0.18, min: 0.02, max: 0.45 },
            cross: { def: 0.35, min: 0.12, max: 0.75 },
          };
          const cfg = defaults[shp.shapeType];
          const val = shp.adjustValue ?? cfg.def;

          let handleLeft = '50%';
          let handleTop = '0px';

          if (shp.shapeType === 'rounded-rect') {
            const maxR = Math.min(shp.width, shp.height) / 2;
            handleLeft = `${Math.max(8, val * maxR)}px`;
            handleTop = '4px';
          } else if (shp.shapeType === 'star' || shp.shapeType === 'badge-burst') {
            handleLeft = `${50 + val * 30}%`;
            handleTop = '16%';
          } else if (shp.shapeType === 'arrow-right') {
            handleLeft = `${(1 - val) * 100}%`;
            handleTop = '22%';
          } else if (shp.shapeType === 'arrow-double') {
            handleLeft = `${val * 100}%`;
            handleTop = '22%';
          } else if (shp.shapeType === 'banner') {
            handleLeft = `${val * 100}%`;
            handleTop = '50%';
          } else if (shp.shapeType === 'triangle') {
            handleLeft = `${val * 100}%`;
            handleTop = '2px';
          } else if (shp.shapeType === 'parallelogram' || shp.shapeType === 'trapezoid') {
            handleLeft = `${val * 100}%`;
            handleTop = '2px';
          } else if (shp.shapeType === 'cross') {
            handleLeft = `${50 - (val * 50)}%`;
            handleTop = '6px';
          }

          const handleAdjustMouseDown = (e: React.MouseEvent) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.preventDefault();
            setIsAdjusting(true);
            const startX = e.clientX;
            const startVal = val;

            const onMove = (me: MouseEvent) => {
              const dx = (me.clientX - startX) / (zoom * Math.max(40, shp.width));
              const direction =
                shp.shapeType === 'arrow-right' || shp.shapeType === 'cross' ? -1 : 1;
              const nextVal = Math.min(
                cfg.max,
                Math.max(cfg.min, Number((startVal + dx * direction * 1.5).toFixed(3)))
              );
              onAdjustShape(nextVal);
            };
            const onUp = () => {
              setIsAdjusting(false);
              window.removeEventListener('mousemove', onMove);
              window.removeEventListener('mouseup', onUp);
            };
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
          };

          return (
            <div
              onMouseDown={handleAdjustMouseDown}
              style={{
                left: handleLeft,
                top: handleTop,
                width: chrome(CANVAS_CHROME.adjustDot, zoom),
                height: chrome(CANVAS_CHROME.adjustDot, zoom),
                transform: 'translate(-50%, -50%) rotate(45deg)',
                background: '#facc15',
                border: `${chrome(1, zoom)} solid #b45309`,
                boxShadow: '0 1px 2px rgba(28,44,58,0.25)',
              }}
              className="absolute cursor-ew-resize pointer-events-auto transition-transform hover:scale-125 z-50"
              title="Drag yellow handle to morph shape geometry"
            >
              {isAdjusting && (
                <div
                  className="absolute font-mono text-white shadow pointer-events-none"
                  style={{
                    top: `-${chrome(26, zoom)}`,
                    left: '50%',
                    transform: 'translateX(-50%) rotate(-45deg)',
                    background: 'rgba(15,23,42,0.92)',
                    fontSize: chrome(10, zoom),
                    padding: `${chrome(1, zoom)} ${chrome(5, zoom)}`,
                    borderRadius: chrome(4, zoom),
                  }}
                >
                  {Math.round(val * 100)}%
                </div>
              )}
            </div>
          );
        })()}
    </div>
  );
});
