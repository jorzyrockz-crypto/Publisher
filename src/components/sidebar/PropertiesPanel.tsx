import React, { useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { ColorInput } from '../common/ColorInput';
import { ImageElement, Page, PublisherElement } from '../../types/publisher';
import { FontSelector } from '../common/FontSelector';
import { FloatingDropdown } from '../common/FloatingDropdown';
import { imageFit, panRoom } from '../../utils/imageFrame';

import { useImageAspect, useImageSizes } from '../../hooks/useImageAspect';
import { DPI_VERDICT_LABEL, dpiVerdict, formatFeet, imagePrintDpi, isBannerPage, pageInches, printTargetDpi, pxPerInchFor, requiredPixels } from '../../utils/printSize';

import { isStickerImage } from '../../utils/stickerStyle';

import { analyzeSvgColors, getSmartRecolorTargets, isSvgDataUri, recolorSvgDataUri, smartRecolorSvg, type SmartRecolorMode } from '../../utils/svgRecolor';
import { getBackdropColorUnder } from '../../utils/brandRebrand';

import { DesignIdeasPanel } from './DesignIdeasPanel';
import { InspectorCard } from './InspectorCard';
import { useResizablePanel, useWindowWidth } from '../../hooks/useResizablePanel';
import { Square, Image as ImageIcon, Underline, Sparkles, Sliders, PanelRightClose, PanelRightOpen } from 'lucide-react';

/**
 * Pan X / Pan Y for a cropped picture. A picture can only slide on an axis
 * where it is larger than its frame, so an axis with no slack is shown as
 * unavailable instead of silently doing nothing.
 */

/**
 * "Will this picture survive the print size?"
 *
 * The number people need is not megapixels, it is DPI *at the size it is printed*, which depends on the page's
 * pixels-per-inch, the frame, the fit and any zoom inside the frame. Six megabytes of phone photo is 400 DPI on
 * a certificate and 12 DPI across a banner; the inspector says which, and how many pixels wide it would need to
 * be at the target. `docs/tarpaulin.md`.
 */
const PrintResolution: React.FC<{ element: ImageElement; page: Page }> = ({ element, page }) => {
  const natural = useImageAspect(element.src);
  if (!natural) return null;

  const pxPerIn = pxPerInchFor(page);
  const target = printTargetDpi(page);
  const dpi = imagePrintDpi({
    naturalWidth: natural.width,
    naturalHeight: natural.height,
    boxWidth: element.width,
    boxHeight: element.height,
    pxPerInch: pxPerIn,
    imageScale: element.imageScale,
    objectFit: element.objectFit,
  });
  const verdict = dpiVerdict(dpi, target);
  const tone =
    verdict === 'ok'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200/70'
      : verdict === 'soft'
        ? 'text-amber-700 bg-amber-50 border-amber-200/70'
        : 'text-rose-700 bg-rose-50 border-rose-200/70';

  return (
    <div
      data-print-dpi={Math.round(dpi)}
      data-print-target={target}
      className={`rounded-xl border px-2.5 py-1.5 text-[10.5px] leading-snug ${tone}`}
    >
      <span className="font-semibold tabular-nums">
        {natural.width.toLocaleString()} × {natural.height.toLocaleString()} px · {Math.round(dpi)} dpi at this size
      </span>
      <span className="block">
        {DPI_VERDICT_LABEL[verdict]}
        {verdict !== 'ok' && (
          <>
            {' — '}
            {target} dpi needs about {requiredPixels(element.width / pxPerIn, target).toLocaleString()} px wide
          </>
        )}
      </span>
    </div>
  );
};

/** The size, what it prints at, and how many pictures on the page fall short of it. */
const PagePrintCheck: React.FC<{ page: Page; elements: PublisherElement[] }> = ({ page, elements }) => {
  const images = elements.filter(
    (el): el is ImageElement => el.type === 'image' && !el.collageMeta && Boolean(el.src)
  );
  const sizes = useImageSizes(images.map((el) => el.src));
  const target = printTargetDpi(page);
  const pxPerIn = pxPerInchFor(page);
  const { widthIn, heightIn } = pageInches(page);

  const short = images.filter((el) => {
    const natural = sizes.get(el.src);
    if (!natural) return false;
    const dpi = imagePrintDpi({
      naturalWidth: natural.width,
      naturalHeight: natural.height,
      boxWidth: el.width,
      boxHeight: el.height,
      pxPerInch: pxPerIn,
      imageScale: el.imageScale,
      objectFit: el.objectFit,
    });
    return dpiVerdict(dpi, target) !== 'ok';
  });

  return (
    <div
      data-page-print-check={short.length}
      className="rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-[10.5px] leading-snug text-slate-500"
    >
      <span className="font-semibold text-slate-600">
        {isBannerPage(page) ? formatFeet(widthIn, heightIn) : `${Math.round(widthIn)} × ${Math.round(heightIn)} in`}
        {' · prints at '}
        {target} dpi
      </span>
      {images.length > 0 && (
        <span className="block">
          {short.length === 0
            ? `${images.length === 1 ? 'The picture' : `All ${images.length} pictures`} clear${images.length === 1 ? 's' : ''} ${target} dpi.`
            : `${short.length} of ${images.length} picture${images.length === 1 ? '' : 's'} below ${target} dpi — soft in print.`}
        </span>
      )}
    </div>
  );
};

const PanAxes: React.FC<{
  element: ImageElement;
  onChange: (patch: Partial<ImageElement>) => void;
}> = ({ element, onChange }) => {
  const aspect = useImageAspect(element.src);
  const room = panRoom(
    { width: element.width, height: element.height },
    aspect,
    { fit: imageFit(element), scale: element.imageScale || 1 }
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            { key: 'panX', label: 'Pan X', room: room.x, where: 'horizontally' },
            { key: 'panY', label: 'Pan Y', room: room.y, where: 'vertically' },
          ] as const
        ).map((axis) => {
          const stuck = axis.room === 0 && aspect !== null;
          return (
            <div key={axis.key}>
              <div
                className={`flex justify-between text-[10px] mb-0.5 ${
                  stuck ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                <span>{axis.label}</span>
                <span>{element[axis.key] ?? 0}%</span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                disabled={stuck}
                value={element[axis.key] ?? 0}
                onChange={(e) => onChange({ [axis.key]: Number(e.target.value) })}
                title={
                  stuck
                    ? `The picture already fills the frame ${axis.where} — raise Image Zoom to slide it`
                    : undefined
                }
                className={`w-full accent-[#6e56cf] ${
                  stuck ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'
                }`}
              />
            </div>
          );
        })}
      </div>
      {aspect !== null && (room.x === 0 || room.y === 0) && (
        <p className="text-[9.5px] text-slate-400 leading-tight">
          A picture can only slide where it is bigger than its frame.
          {room.x === 0 && room.y === 0
            ? ' This one fits exactly — raise Image Zoom to move it.'
            : room.y === 0
              ? ' This one fills the frame vertically, so raise Image Zoom to slide it up or down.'
              : ' This one fills the frame horizontally, so raise Image Zoom to slide it sideways.'}
        </p>
      )}
    </>
  );
};

export const PropertiesPanel: React.FC = () => {
  const {
    project,
    activePage,
    isEditingMaster,
    isRightPanelOpen,
    setIsRightPanelOpen,
    rightPanelTab,
    setRightPanelTab,
    selectedElementIds,
    updateElement,
    setIsBrandBoardModalOpen,
    activeBrandKit,
    requestStudioPanel,
  } = usePublisher();
  const elementsPool = isEditingMaster
    ? project.masterPage?.elements || []
    : activePage.elements;

  const selectedElements = elementsPool.filter((el) => selectedElementIds.includes(el.id));
  const selectedElement =
    selectedElementIds.length === 1
      ? elementsPool.find((el) => el.id === selectedElementIds[0])
      : null;

  /**
   * Whether the picture in hand arrived as an empty plate and was filled later. The flag is new, so
   * documents saved before it fall back to the name the placeholder gives itself — either way this
   * is the question the inspector should have been asking instead of "does it have a src?".
   */
  const selectedImageIsPlaceholder =
    selectedElement?.type === 'image' &&
    ((selectedElement as ImageElement).isPlaceholder === true ||
      (selectedElement as ImageElement).name === 'Picture Placeholder');

  const selectionLabel =
    selectedElements.length === 0
      ? 'Page'
      : selectedElements.length > 1
        ? `${selectedElements.length} objects`
        : ({
            text: 'Text',
            shape: 'Shape',
            image: 'Picture',
            table: 'Table',
            qr: 'QR Code',
            connector: 'Connector',
            line: 'Line',
            accent: 'Accent',
          } as Record<string, string>)[selectedElements[0].type] || 'Object';

  const windowWidth = useWindowWidth();
  const isNarrowViewport = windowWidth < 1024;
  const {
    width: panelWidth,
    isDragging: isResizing,
    onMouseDown: handleResizeStart,
    resetWidth,
  } = useResizablePanel({
    storageKey: 'studiopress_right_panel_width',
    defaultWidth: 288,
    minWidth: 256,
    maxWidth: 440,
    edge: 'left',
  });

  if (!isRightPanelOpen) {
    return (
      <div className="w-9 bg-white border-l border-[#e5e9ee] flex flex-col items-center py-2.5 gap-3 h-full select-none flex-shrink-0 z-20">
        <button
          onClick={() => setIsRightPanelOpen(true)}
          className="p-1.5 rounded-[8px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-[#f4f2ff] transition cursor-pointer"
          title="Expand Inspector Panel"
        >
          <PanelRightOpen size={15} />
        </button>
        <div
          onClick={() => setIsRightPanelOpen(true)}
          className="text-[10px] font-bold tracking-[0.09em] text-[#6a7682] uppercase cursor-pointer hover:text-[#5c4bb8] transition"
          style={{ writingMode: 'vertical-rl' }}
        >
          Inspector
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ width: panelWidth }}
      className={`bg-white border-l border-[#e5e9ee] flex flex-col h-full select-none flex-shrink-0 text-xs text-[#161a22] overflow-y-auto ${
        isNarrowViewport ? 'absolute right-0 top-0 bottom-0 z-30 shadow-[0_8px_28px_rgba(28,44,58,0.12)]' : 'relative z-20'
      } ${isResizing ? '' : 'transition-[width] duration-150'}`}
    >
      {/* Drag-to-resize handle on left edge */}
      <div
        onMouseDown={handleResizeStart}
        onDoubleClick={resetWidth}
        title="Drag to resize • Double-click to reset"
        className={`absolute top-0 left-0 bottom-0 w-1.5 cursor-col-resize z-30 transition-colors ${
          isResizing ? 'bg-[#6e56cf]' : 'hover:bg-[#6e56cf]/50'
        }`}
      />
      {/* Header with Inspector | Design Ideas Underline Tabs */}
      <div className="px-3 pt-2 flex items-center justify-between gap-2 text-xs text-[#161a22] border-b border-[#e5e9ee] bg-white sticky top-0 z-10">
        <div className="flex-1 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setRightPanelTab('inspector')}
            className={`flex items-center gap-1.5 pb-2 border-b-2 text-[11.5px] transition-all cursor-pointer ${
              rightPanelTab === 'inspector'
                ? 'border-[#6e56cf] text-[#6e56cf] font-semibold'
                : 'border-transparent text-[#5b6673] hover:text-[#161a22] font-medium'
            }`}
          >
            <Sliders size={12} />
            <span>Inspector</span>
          </button>
          <button
            type="button"
            onClick={() => setRightPanelTab('design-ideas')}
            className={`flex items-center gap-1.5 pb-2 border-b-2 text-[11.5px] transition-all cursor-pointer ${
              rightPanelTab === 'design-ideas'
                ? 'border-[#6e56cf] text-[#6e56cf] font-semibold'
                : 'border-transparent text-[#5b6673] hover:text-[#161a22] font-medium'
            }`}
          >
            <Sparkles size={12} />
            <span>Design Ideas</span>
          </button>
        </div>
        {rightPanelTab === 'inspector' && (
          <span
            className="mb-1 px-1.5 py-0.5 rounded-[5px] bg-[#f4f2ff] border border-[#d3c9f9] text-[#5c4bb8] text-[9.5px] font-bold uppercase tracking-[0.06em] whitespace-nowrap"
            title="Current selection"
          >
            {selectionLabel}
          </span>
        )}
        <button
          onClick={() => setIsRightPanelOpen(false)}
          className="p-1 mb-1 hover:bg-[#f4f2ff] text-[#5b6673] hover:text-[#5c4bb8] rounded-[6px] transition cursor-pointer"
          title="Collapse Right Panel"
        >
          <PanelRightClose size={14} />
        </button>
      </div>

      {rightPanelTab === 'design-ideas' ? (
        <DesignIdeasPanel />
      ) : (
      <div className="p-3.5 space-y-4">

        {/* Case 1: Page Properties (No Element Selected) */}
        {selectedElementIds.length === 0 && (
          <div className="space-y-4">
            <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3.5 shadow-2xs">
              <div className="font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Square size={14} className="text-[#5c4bb8]" />
                  <span>Page {project.activePageIndex + 1} Setup</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {(activePage.width / 96).toFixed(1)}"×{(activePage.height / 96).toFixed(1)}"
                </span>
              </div>

              {/* Page size, orientation, margins and canvas fill live in the Edit drawer. This card keeps
                  what is genuinely its own — the print check, the brand kit, gradients and patterns — and says
                  where the rest went, rather than growing a second copy. Two live copies of "Margins" was the
                  exact problem this migration exists to fix. */}
              <div className="pt-2.5 border-t border-slate-100">
                <PagePrintCheck page={activePage} elements={activePage.elements} />
                <p className="mt-2 text-[10.5px] leading-snug text-slate-400">
                  Page size, orientation, margins and the canvas fill are in the
                  <span className="font-semibold text-slate-500"> Page </span>
                  panel on the left.
                </p>
                <button
                  type="button"
                  onClick={() => setIsBrandBoardModalOpen(true)}
                  className="mt-2 w-full py-1.5 px-2.5 rounded-xl border border-[#d3c9f9] bg-[#efeafd] hover:bg-[#efeafd] text-[#5c4bb8] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Sparkles size={12} className="text-[#5c4bb8]" />
                  <span>Convert to Multi-Size Brand Board</span>
                </button>
              </div>

            </InspectorCard>
          </div>
        )}

        {/* Shapes had a card here too, about 800 lines of it. Step 4 of docs/inspector-map.md moved every control in
            it to `ShapePanel` in the Edit drawer, and the inspector-map gate checked that the drawer wrote every
            field the card wrote before this one was deleted. It is gone rather than hidden, for the reason the table
            and QR cards are: two live copies of "Drop shadow" was the exact problem the migration exists to fix. A
            selected shape gets the Edit drawer outright — this panel holds nothing of its own for it — and the
            canvas bar's Effects button opens that drawer instead of here. */}

        {/* Stickers had a card here too, about 400 lines of it. Step 10 of docs/edit-panel.md moved every control
            in it to `StickerPanel` in the Edit drawer, and the inspector-map gate checked that the drawer wrote
            every field the card wrote before this one was deleted. It is gone rather than hidden, for the reason
            the shape card is: two live copies of "Outline width" was the exact problem the migration exists to
            fix. A selected sticker gets the Edit drawer outright — this panel holds nothing of its own for it —
            and the canvas bar's Sticker button opens that drawer instead of here. */}

        {/* Case 4B: Image Properties */}
        {selectedElement &&
          selectedElement.type === 'image' &&
          !isStickerImage(selectedElement as ImageElement) && (
          <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <ImageIcon size={14} className="text-[#5c4bb8]" />
                <span>Picture Tools</span>
              </div>
              {(selectedElement as ImageElement).src && (
                <button
                  type="button"
                  onClick={() =>
                    updateElement(selectedElement.id, {
                      isSticker: true,
                      effectPreset: 'sticker',
                      stickerOutlineColor: '#ffffff',
                      stickerOutlineWidth: 5,
                      stickerFinish: 'matte',
                      borderWidth: 0,
                      borderArt: 'none',
                      objectFit: 'contain',
                    })
                  }
                  className="text-[10px] font-bold text-amber-700 hover:text-amber-900 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 transition"
                  title="Convert to frameless Die-Cut Sticker"
                >
                  Make Sticker
                </button>
              )}
            </div>

            {/* Will it survive this print size? Resolution at *this* size, not in the abstract. */}
            <PrintResolution element={selectedElement as ImageElement} page={activePage} />

            {/* Smart Recolor: follows the brand kit and the surface underneath */}
            {(selectedElement as ImageElement).src &&
              isSvgDataUri((selectedElement as ImageElement).src) && (() => {
                const imgEl = selectedElement as ImageElement;
                const roles = analyzeSvgColors(imgEl.src);
                if (roles.length === 0) return null;

                const baseSrc =
                  imgEl.originalSrc && isSvgDataUri(imgEl.originalSrc) ? imgEl.originalSrc : imgEl.src;
                const backdrop = getBackdropColorUnder(
                  imgEl,
                  elementsPool,
                  activePage.backgroundColor || '#ffffff'
                );
                const targets = getSmartRecolorTargets(activeBrandKit, backdrop);
                const manualColors = roles
                  .filter((r) => r.role !== 'highlight')
                  .map((r) => r.color);

                const applySmart = (mode: SmartRecolorMode) => {
                  const next = smartRecolorSvg(baseSrc, activeBrandKit, backdrop, mode);
                  if (!next || next === imgEl.src) return;
                  updateElement(imgEl.id, { originalSrc: baseSrc, src: next });
                };

                const modes: { id: SmartRecolorMode; label: string; hint: string; swatches: string[] }[] = [
                  {
                    id: 'brand',
                    label: 'Brand',
                    hint: `Map the art onto ${activeBrandKit.name}`,
                    swatches: [targets.dominant, targets.secondary, targets.accent, targets.ink],
                  },
                  {
                    id: 'mono',
                    label: 'Mono',
                    hint: 'One ink colour, guaranteed readable on this surface',
                    swatches: [targets.ink],
                  },
                  {
                    id: 'tint',
                    label: 'Soft',
                    hint: 'Quiet watermark tint blended into the backdrop',
                    swatches: [targets.dominant],
                  },
                ];

                return (
                  <div className="p-2.5 rounded-xl bg-[#efeafd]/45 border border-[#d3c9f9]/70 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-indigo-950">Smart Recolor</div>
                        <div className="text-[9.5px] text-slate-500 leading-tight">
                          {activeBrandKit.name} · backdrop{' '}
                          <span className="font-mono">{backdrop}</span>
                          {targets.onDark ? ' (dark)' : ' (light)'}
                        </div>
                      </div>
                      {imgEl.originalSrc && isSvgDataUri(imgEl.originalSrc) && (
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(imgEl.id, {
                              src: imgEl.originalSrc,
                              originalSrc: undefined,
                            })
                          }
                          className="text-[10px] font-bold text-rose-600 hover:underline shrink-0"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {modes.map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          title={mode.hint}
                          onClick={() => applySmart(mode.id)}
                          className="px-1.5 py-1 rounded-lg bg-white border border-[#d3c9f9]/80 hover:bg-[#efeafd]/70 hover:border-[#b4a4f4] transition flex flex-col items-center gap-1"
                        >
                          <span className="flex items-center -space-x-1">
                            {mode.swatches.map((swatch, i) => (
                              <span
                                key={`${mode.id}-${i}`}
                                className="block w-2.5 h-2.5 rounded-full border border-white shadow-2xs"
                                style={{ backgroundColor: swatch }}
                              />
                            ))}
                          </span>
                          <span className="text-[9.5px] font-bold text-slate-700">{mode.label}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] font-semibold text-slate-500">
                        Manual · {manualColors.length} colours
                      </span>
                      <span className="text-[9px] text-slate-400">recolours one at a time</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {manualColors.map((col) => (
                        <label
                          key={col}
                          className="relative cursor-pointer"
                          title={`Click to recolor ${col}`}
                        >
                          <span
                            className="block w-5 h-5 rounded-full border border-slate-300 shadow-2xs"
                            style={{ backgroundColor: col }}
                          />
                          <ColorInput
                            value={col}
                            onChange={(e) => {
                              const nextSrc = recolorSvgDataUri(imgEl.src, { [col]: e.target.value });
                              updateElement(imgEl.id, {
                                originalSrc: imgEl.originalSrc || imgEl.src,
                                src: nextSrc,
                              });
                            }}
                            className="sr-only"
                            target="fill"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })()}

          </InspectorCard>
        )}

        {/* Table and QR used to have a card here each. Steps 2 and 4 of docs/inspector-map.md moved both to the
            Edit drawer — a table's themes, rows, banding, colours and border, and a QR's content, four presets
            and its ink/paper pair — and the inspector-map gate checks the drawer covers every control those
            cards had. They are gone rather than hidden: two live copies of "Banded Rows" was the exact problem
            the migration exists to fix. The common geometry block that followed — opacity, rotation, blend —
            went the same way in step 9 of docs/edit-panel.md; what this panel still owns is print and brand
            diagnostics, beside the sheet where they belong. */}

        {/* Text, Shape, Sticker, Table, QR and Multi-Select controls moved to the Edit drawer. Show a
            direct pointer instead of leaving the Inspector body blank when one of those is selected. */}
        {selectedElementIds.length > 0 &&
          !(
            selectedElement &&
            selectedElement.type === 'image' &&
            !isStickerImage(selectedElement as ImageElement)
          ) && (
          <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5 shadow-2xs">
            <div className="font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-100">
              <span>{selectionLabel} Controls</span>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                Moved
              </span>
            </div>
            <p className="text-[11px] leading-snug text-slate-500">
              Formatting, color, effects, and geometry controls for this selection live in the{' '}
              <span className="font-semibold text-slate-700">Edit</span> drawer on the left.
            </p>
            <button
              type="button"
              onClick={() => requestStudioPanel('edit')}
              className="w-full py-1.5 px-2.5 rounded-xl border border-[#d3c9f9] bg-[#efeafd] hover:bg-[#efeafd] text-[#5c4bb8] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>Open Edit Drawer</span>
            </button>
          </InspectorCard>
        )}

      </div>
      )}
    </div>
  );
};
