import React, { useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { ColorInput } from '../common/ColorInput';
import {
  TextElement,
  ShapeElement,
  ImageElement,
  TableElement,
  QRElement,
  ConnectorElement,
  PageBackgroundPattern,
  BackgroundPatternType,
  BorderArtStyle,
  ShapeType,
  Page,
  PublisherElement,
} from '../../types/publisher';
import { PAGE_SIZES } from '../../constants/pageSizes';
import { TABLE_THEMES } from '../../constants/tableThemes';
import { FontSelector } from '../common/FontSelector';
import { FloatingDropdown } from '../common/FloatingDropdown';
import { ShapePreviewIcon } from '../common/ShapePreviewIcon';
import { SHAPE_CATALOG } from '../../utils/shapePaths';
import { imageFit, panRoom } from '../../utils/imageFrame';
import { wordArtPaint, wordArtPickerOptions } from '../../utils/wordArt';
import { resolveTextCurve } from '../../utils/textLayout';
import { wordArtFacePatch } from '../../constants/wordArtFonts';
import { isBoldWeight, toggleBoldWeight } from '../../utils/textWeight';
import { useImageAspect, useImageSizes } from '../../hooks/useImageAspect';
import {
  DPI_VERDICT_LABEL,
  dpiVerdict,
  formatFeet,
  imagePrintDpi,
  isBannerPage,
  pageInches,
  printTargetDpi,
  pxPerInchFor,
  requiredPixels,
} from '../../utils/printSize';
import {
  PATTERN_CATALOG,
  DEFAULT_BACKGROUND_PATTERN,
  buildPatternBackgroundStyle,
  buildShapePatternDataUri,
} from '../../utils/patternGenerator';
import { COLOR_SCHEMES } from '../../constants/colorSchemes';
import { inferFontRole, ROLE_HINT, ROLE_LABEL } from '../../utils/fontCustomization';
import { GRADIENT_SWATCHES, buildLinearGradientCss } from '../../constants/gradientSwatches';
import {
  CROP_RATIO_PRESETS,
  computeAspectCropUpdates,
  FILTER_EFFECT_PRESETS,
  BORDER_ART_OPTIONS,
} from '../../utils/pictureEffects';
import { removeImageBackground } from '../../utils/bgRemoval';
import { exportSelectionToPng } from '../../utils/imageExport';
import {
  analyzeSvgColors,
  extractSvgPalette,
  getSmartRecolorTargets,
  isSvgDataUri,
  recolorSvgDataUri,
  smartRecolorSvg,
  type SmartRecolorMode,
} from '../../utils/svgRecolor';
import { getBackdropColorUnder } from '../../utils/brandRebrand';
import { countWords } from '../../utils/textLayout';
import { TEXT_CURVE_PRESETS, TEXT_EFFECTS, buildTextEffectPainter } from '../../utils/textEffects';
import { DesignIdeasPanel } from './DesignIdeasPanel';
import { InspectorCard } from './InspectorCard';
import { useResizablePanel, useWindowWidth } from '../../hooks/useResizablePanel';
import {
  Type,
  Square,
  Image as ImageIcon,
  Table as TableIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Bold,
  Italic,
  Underline,
  Sparkles,
  Sliders,
  Upload,
  Download,
  QrCode,
  Lock,
  Unlock,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  GitMerge,
  Scissors,
  Workflow,
  Waves,
  Group,
  Ungroup,
  Copy,
  Trash2,
  ArrowUpToLine,
  ArrowDownToLine,
  ArrowUp,
  ArrowDown,
  Layers,
  Eraser,
  Unlink,
} from 'lucide-react';
import { textBoxContentHeight } from '../../utils/textBoxGrowth';

/**
 * Pan X / Pan Y for a cropped picture. A picture can only slide on an axis
 * where it is larger than its frame, so an axis with no slack is shown as
 * unavailable instead of silently doing nothing.
 */

/**
 * The curve that is actually painted: the element's own, else the WordArt style's `arc` — and, as
 * `resolveTextCurve` decides, only while the type is a single line. Reading the raw element value
 * would claim `0` over visibly arched type; reading the style alone would claim an arch over a
 * headline that is correctly wrapped flat.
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
    updateElementsBatch,
    updateSelectedElements,
    deleteSelectedElements,
    duplicateSelectedElements,
    toggleElementLock,
    groupSelected,
    ungroupSelected,
    alignSelected,
    distributeSelected,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    mergeSelectedShapes,
    clipToShape,
    autoConnectSelectedShapes,
    disconnectSelectedShapes,
    addConnectedDiagramStep,
    setPageSize,
    setPageOrientation,
    setPageMargins,
    setPageBackgroundColor,
    setPageBackgroundGradient,
    setPageBackgroundPattern,
    setIsBrandBoardModalOpen,
    setIsBrandKitModalOpen,
    activeBrandKit,
    applyBrandKit,
    detachImageFromPlaceholder,
    applyTypographyUniversally,
  } = usePublisher();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const typeScopeBtnRef = useRef<HTMLButtonElement>(null);
  const [isTypeScopeOpen, setIsTypeScopeOpen] = useState(false);
  const [bgMode, setBgMode] = useState<'flood' | 'color-key'>('flood');
  const [bgTarget, setBgTarget] = useState<'auto' | 'white' | 'black'>('auto');
  const [bgTolerance, setBgTolerance] = useState<number>(28);
  const [bgFeather, setBgFeather] = useState<number>(1);
  const [isRemovingBg, setIsRemovingBg] = useState<boolean>(false);
  const shapePickerBtnRef = useRef<HTMLButtonElement>(null);
  const wordArtPickerBtnRef = useRef<HTMLButtonElement>(null);
  const [isShapePickerOpen, setIsShapePickerOpen] = useState(false);
  const [isWordArtPickerOpen, setIsWordArtPickerOpen] = useState(false);
  const [wordArtQuery, setWordArtQuery] = useState('');
  const [typoTab, setTypoTab] = useState<'character' | 'paragraph' | 'effects'>('character');

  const wordArtOptions = wordArtPickerOptions().map((opt) => ({
    id: opt.id,
    label: opt.label,
    cssClass: opt.className,
    dark: opt.dark,
    isNew: opt.isNew,
    // A backdrop style is the one thing a 36px tile cannot show — the highlight is geometry, not a
    // text effect. Label the kind and show its colour, rather than faking a shape the export would
    // not match.
    backdrop: wordArtPaint(opt.id)?.backdrop,
  }));

  const elementsPool = isEditingMaster
    ? project.masterPage?.elements || []
    : activePage.elements;

  const selectedElements = elementsPool.filter((el) => selectedElementIds.includes(el.id));
  const hasGroupedItem = selectedElements.some((el) => Boolean(el.groupId));
  const isUnifiedGroup =
    selectedElements.length >= 2 &&
    Boolean(selectedElements[0]?.groupId) &&
    selectedElements.every((el) => el.groupId === selectedElements[0]?.groupId);
  const allSelectedLocked =
    selectedElements.length > 0 && selectedElements.every((el) => Boolean(el.locked));
  const avgGroupOpacity =
    selectedElements.length > 0
      ? Math.round(
          (selectedElements.reduce((sum, el) => sum + (el.opacity ?? 1), 0) /
            selectedElements.length) *
            100
        )
      : 100;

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
        {/* Multi-Selection: Group, Align, Merge Shapes & Diagram Auto-Connect */}
        {selectedElementIds.length >= 2 && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() =>
                exportSelectionToPng(
                  activePage,
                  selectedElements,
                  `${activePage.name || 'logo'}-selection`
                )
              }
              className="w-full py-1.5 px-3 rounded-[8px] bg-[#087f83] hover:bg-[#06696c] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
              title="Export selected graphics as a tight high-res transparent PNG logo"
            >
              <Download size={12} />
              <span>Export Selection (Transparent PNG)</span>
            </button>
            {/* Group & Selection Actions */}
            {(() => {
              const selectedImages = selectedElements.filter(
                (el): el is ImageElement => el.type === 'image'
              );
              if (selectedImages.length < 2) return null;
              const sampleImg = selectedImages[0];

              const applyToAllSelectedImages = (updates: Partial<ImageElement>) => {
                const map: Record<string, Partial<ImageElement>> = {};
                selectedImages.forEach((im) => {
                  map[im.id] = updates;
                });
                updateElementsBatch(map);
              };

              return (
                <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3 shadow-2xs">
                  <div className="font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <ImageIcon size={14} className="text-[#5c4bb8]" />
                      <span>Multi-Picture Tools ({selectedImages.length})</span>
                    </div>
                  </div>

                  {/* Batch Aspect Crop */}
                  <div>
                    <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                      Crop All to Ratio
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {CROP_RATIO_PRESETS.map((cr) => (
                        <button
                          key={cr.id}
                          type="button"
                          onClick={() => {
                            const map: Record<string, Partial<ImageElement>> = {};
                            selectedImages.forEach((im) => {
                              map[im.id] = computeAspectCropUpdates(
                                im,
                                cr.ratio,
                                activePage.width,
                                activePage.height
                              );
                            });
                            updateElementsBatch(map);
                          }}
                          className="py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[10px] font-bold transition"
                        >
                          {cr.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Batch BorderArt */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <label className="block text-[10.5px] font-semibold text-slate-500">
                      Collage BorderArt (All Selected)
                    </label>
                    <select
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs font-medium outline-none cursor-pointer"
                      value={sampleImg.borderArt || 'none'}
                      onChange={(e) => {
                        const style = e.target.value as BorderArtStyle;
                        const def = BORDER_ART_OPTIONS.find((b) => b.id === style);
                        applyToAllSelectedImages({
                          borderArt: style,
                          borderArtColor: def?.defaultColor || sampleImg.borderArtColor,
                          borderArtColor2: def?.defaultColor2 || sampleImg.borderArtColor2,
                          borderArtPadding: def?.defaultPadding ?? 6,
                        });
                      }}
                    >
                      {BORDER_ART_OPTIONS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>

                    {sampleImg.borderArt && sampleImg.borderArt !== 'none' && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                            <ColorInput
                              value={sampleImg.borderArtColor || '#ffffff'}
                              onChange={(e) =>
                                applyToAllSelectedImages({ borderArtColor: e.target.value })
                              }
                              className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                              target="fill"
                              />
                            <span className="text-[10px] text-slate-600 font-semibold">Frame</span>
                          </div>
                          <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                            <ColorInput
                              value={sampleImg.borderArtColor2 || '#4f46e5'}
                              onChange={(e) =>
                                applyToAllSelectedImages({ borderArtColor2: e.target.value })
                              }
                              className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                              target="fill"
                              />
                            <span className="text-[10px] text-slate-600 font-semibold">Accent</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="flex justify-between text-[9.5px] text-slate-500">
                              <span>Border</span>
                              <span>{sampleImg.borderArtWidth ?? 4}px</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={16}
                              value={sampleImg.borderArtWidth ?? 4}
                              onChange={(e) =>
                                applyToAllSelectedImages({
                                  borderArtWidth: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#6e56cf] cursor-pointer"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[9.5px] text-slate-500">
                              <span>Mat Pad</span>
                              <span>{sampleImg.borderArtPadding ?? 6}px</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={28}
                              value={sampleImg.borderArtPadding ?? 6}
                              onChange={(e) =>
                                applyToAllSelectedImages({
                                  borderArtPadding: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#6e56cf] cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Batch Stylized Filters */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[10.5px] font-semibold text-slate-500">
                      Filter &amp; Effect Style (All Selected)
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {FILTER_EFFECT_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => applyToAllSelectedImages(preset.vals)}
                          className="py-1 px-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[9.5px] font-semibold transition truncate"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </InspectorCard>
              );
            })()}

            <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3 shadow-2xs">
              <div className="font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Group size={14} className="text-[#5c4bb8]" />
                  <span>Group ({selectedElementIds.length} items)</span>
                </div>
                {isUnifiedGroup && (
                  <span className="px-2 py-0.5 rounded-full bg-[#efeafd] text-[#5c4bb8] text-[10px] font-bold">
                    Grouped
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={groupSelected}
                  disabled={isUnifiedGroup}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl border text-xs font-semibold transition ${
                    isUnifiedGroup
                      ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8] hover:bg-[#efeafd] hover:border-[#d3c9f9]'
                  }`}
                >
                  <Group size={13} />
                  <span>Group</span>
                </button>
                <button
                  onClick={ungroupSelected}
                  disabled={!hasGroupedItem}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl border text-xs font-semibold transition ${
                    !hasGroupedItem
                      ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800'
                  }`}
                >
                  <Ungroup size={13} />
                  <span>Ungroup</span>
                </button>
              </div>

              {/* Quick Group Actions */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={duplicateSelectedElements}
                  className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[11px] font-semibold transition"
                  title="Duplicate Selection"
                >
                  <Copy size={12} />
                  <span>Duplicate</span>
                </button>
                <button
                  onClick={() => updateSelectedElements({ locked: !allSelectedLocked })}
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border text-[11px] font-semibold transition ${
                    allSelectedLocked
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                  }`}
                  title={allSelectedLocked ? 'Unlock Group' : 'Lock Group'}
                >
                  {allSelectedLocked ? <Unlock size={12} /> : <Lock size={12} />}
                  <span>{allSelectedLocked ? 'Unlock' : 'Lock'}</span>
                </button>
                <button
                  onClick={deleteSelectedElements}
                  className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 text-[11px] font-semibold transition"
                  title="Delete Selection"
                >
                  <Trash2 size={12} />
                  <span>Delete</span>
                </button>
              </div>

              {/* Align & Distribute */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Align & Distribute
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { key: 'left', label: 'Left' },
                      { key: 'center', label: 'Center' },
                      { key: 'right', label: 'Right' },
                      { key: 'top', label: 'Top' },
                      { key: 'middle', label: 'Middle' },
                      { key: 'bottom', label: 'Bottom' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      onClick={() => alignSelected(item.key)}
                      className="py-1 px-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[10.5px] font-semibold transition"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                {selectedElementIds.length >= 3 && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => distributeSelected('horizontal')}
                      className="py-1 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[10.5px] font-semibold transition"
                    >
                      Distribute Horiz.
                    </button>
                    <button
                      onClick={() => distributeSelected('vertical')}
                      className="py-1 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[10.5px] font-semibold transition"
                    >
                      Distribute Vert.
                    </button>
                  </div>
                )}
              </div>

              {/* Layer Order & Group Opacity */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span className="flex items-center gap-1">
                    <Layers size={11} /> Arrange Order
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  <button
                    onClick={bringToFront}
                    className="flex flex-col items-center py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-[9.5px] font-semibold transition"
                    title="Bring to Front"
                  >
                    <ArrowUpToLine size={12} />
                    <span>Front</span>
                  </button>
                  <button
                    onClick={bringForward}
                    className="flex flex-col items-center py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-[9.5px] font-semibold transition"
                    title="Bring Forward"
                  >
                    <ArrowUp size={12} />
                    <span>Fwd</span>
                  </button>
                  <button
                    onClick={sendBackward}
                    className="flex flex-col items-center py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-[9.5px] font-semibold transition"
                    title="Send Backward"
                  >
                    <ArrowDown size={12} />
                    <span>Back</span>
                  </button>
                  <button
                    onClick={sendToBack}
                    className="flex flex-col items-center py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-[9.5px] font-semibold transition"
                    title="Send to Back"
                  >
                    <ArrowDownToLine size={12} />
                    <span>Bottom</span>
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                    <span>Group Opacity</span>
                    <span>{avgGroupOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={avgGroupOpacity}
                    onChange={(e) =>
                      updateSelectedElements({ opacity: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-[#6e56cf] cursor-pointer"
                  />
                </div>
              </div>
            </InspectorCard>

            {selectedElements.some((el) => el.type === 'shape') &&
              selectedElements.filter((el) => el.type !== 'connector').length > 1 && (
                <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-2 shadow-2xs">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                    <Scissors size={14} className="text-[#5c4bb8]" />
                    <span>Clip to Shape</span>
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    Keep only what falls inside the shape — for an image or another shape, using
                    the bottom-most selected shape as the frame.
                  </p>
                  <button
                    onClick={clipToShape}
                    className="w-full py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-xs font-semibold transition"
                  >
                    Clip to shape
                  </button>
                  <p className="text-[9.5px] text-slate-400 leading-tight">
                    An image adopts the frame's box and angle; a shape keeps its own place and
                    just loses the part outside. Neither becomes a hole — that is Subtract.
                  </p>
                </InspectorCard>
              )}

            <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3 shadow-2xs">
              <div className="font-bold text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <GitMerge size={14} className="text-[#5c4bb8]" />
                <span>Merge Shapes ({selectedElementIds.length} selected)</span>
              </div>
              {(() => {
                const selectedShapes = selectedElements.filter((el) => el.type === 'shape');
                const canMerge = selectedShapes.length >= 2;
                return (
                  <>
                    <p className="text-[10.5px] text-slate-500">
                      {canMerge
                        ? 'Real boolean geometry — one path, so it exports and stays crisp:'
                        : 'Select two or more shapes. Text, images and connectors cannot be merged.'}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { op: 'union', label: 'Union' },
                          { op: 'combine', label: 'Combine' },
                          { op: 'subtract', label: 'Subtract' },
                          { op: 'intersect', label: 'Intersect' },
                        ] as const
                      ).map((item) => (
                        <button
                          key={item.op}
                          disabled={!canMerge}
                          onClick={() => mergeSelectedShapes(item.op)}
                          className={`py-1.5 px-2.5 rounded-xl border text-xs font-semibold transition ${
                            canMerge
                              ? 'border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8]'
                              : 'border-slate-100 bg-slate-50/60 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                    {canMerge && (
                      <p className="text-[9.5px] text-slate-400 leading-tight">
                        Subtract removes the other shapes from the bottom-most one; the result is a
                        single editable shape. To keep a shape's own fill and merely trim it to
                        another outline, use <strong className="font-semibold">Clip to Shape</strong>{' '}
                        above instead.
                      </p>
                    )}
                  </>
                );
              })()}
            </InspectorCard>

            {(() => {
              const idSet = new Set(selectedElementIds);
              const existingConnectors = elementsPool.filter(
                (el): el is ConnectorElement =>
                  el.type === 'connector' && idSet.has(el.fromId) && idSet.has(el.toId)
              );
              const activeConnectorStyle = existingConnectors[0]?.connectorStyle;

              return (
            <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3 shadow-2xs">
                  <div className="font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <Workflow size={14} className="text-[#5c4bb8]" />
                      <span>Diagram Auto-Connect</span>
                    </div>
                    {existingConnectors.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#efeafd] text-[#5c4bb8] text-[10px] font-bold">
                        Connected
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    {existingConnectors.length > 0
                      ? 'Switch connector style between selected objects (no duplicates):'
                      : 'Connect selected objects with smart arrows that auto-follow when moved:'}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'straight', label: 'Straight' },
                        { id: 'elbow', label: 'Elbow' },
                        { id: 'curved', label: 'Curved' },
                      ] as const
                    ).map((style) => (
                      <button
                        key={style.id}
                        onClick={() => autoConnectSelectedShapes(style.id)}
                        className={`py-1.5 px-2 rounded-xl border text-[11px] font-semibold transition ${
                          activeConnectorStyle === style.id
                            ? 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8] shadow-2xs'
                            : 'border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-slate-700'
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                  {existingConnectors.length > 0 && (
                    <button
                      onClick={disconnectSelectedShapes}
                      className="w-full py-1.5 px-2.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold transition"
                    >
                      Disconnect Arrow
                    </button>
                  )}
                </InspectorCard>
              );
            })()}
          </div>
        )}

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

              {/* Page Size */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  Page Size
                </label>
                <select
                  className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] font-medium transition cursor-pointer"
                  value={
                    // Name first: a 2 × 3 ft banner and a 12 × 18 in poster share 1152 × 1728 px.
                    PAGE_SIZES.find((s) => s.name === project.pageSizeName)?.name ||
                    PAGE_SIZES.find(
                      (s) => s.width === activePage.width && s.height === activePage.height
                    )?.name ||
                    'custom'
                  }
                  onChange={(e) => setPageSize(e.target.value)}
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size.name} value={size.name}>
                      {size.displayName}
                    </option>
                  ))}
                </select>
                <div className="mt-1.5">
                  <PagePrintCheck page={activePage} elements={activePage.elements} />
                </div>
                <button
                  type="button"
                  onClick={() => setIsBrandBoardModalOpen(true)}
                  className="mt-2 w-full py-1.5 px-2.5 rounded-xl border border-[#d3c9f9] bg-[#efeafd] hover:bg-[#efeafd] text-[#5c4bb8] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Sparkles size={12} className="text-[#5c4bb8]" />
                  <span>Convert to Multi-Size Brand Board</span>
                </button>
              </div>

              {/* Orientation */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  Orientation
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                  <button
                    onClick={() => setPageOrientation('portrait')}
                    className={`py-1 px-2 rounded-lg text-xs font-semibold transition-all ${
                      activePage.orientation === 'portrait'
                        ? 'bg-white text-[#5c4bb8] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Portrait
                  </button>
                  <button
                    onClick={() => setPageOrientation('landscape')}
                    className={`py-1 px-2 rounded-lg text-xs font-semibold transition-all ${
                      activePage.orientation === 'landscape'
                        ? 'bg-white text-[#5c4bb8] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Landscape
                  </button>
                </div>
              </div>

              {/* Margins */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  Margins
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() =>
                      setPageMargins({ top: 48, right: 48, bottom: 48, left: 48 })
                    }
                    className="py-1.5 px-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left font-medium text-[11px] transition shadow-2xs"
                  >
                    Normal (0.5")
                  </button>
                  <button
                    onClick={() =>
                      setPageMargins({ top: 24, right: 24, bottom: 24, left: 24 })
                    }
                    className="py-1.5 px-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left font-medium text-[11px] transition shadow-2xs"
                  >
                    Narrow (0.25")
                  </button>
                  <button
                    onClick={() =>
                      setPageMargins({ top: 96, right: 96, bottom: 96, left: 96 })
                    }
                    className="py-1.5 px-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left font-medium text-[11px] transition shadow-2xs"
                  >
                    Wide (1.0")
                  </button>
                  <button
                    onClick={() => setPageMargins({ top: 0, right: 0, bottom: 0, left: 0 })}
                    className="py-1.5 px-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left font-medium text-[11px] transition shadow-2xs"
                  >
                    None (0")
                  </button>
                </div>
              </div>

              {/* Active Brand Kit Card */}
              <div className="pt-2.5 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Active Brand Kit
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsBrandKitModalOpen(true)}
                    className="text-[10.5px] font-bold text-[#5c4bb8] hover:underline"
                  >
                    Edit / Switch
                  </button>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">
                        {activeBrandKit.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {activeBrandKit.headingFont} + {activeBrandKit.bodyFont}
                      </div>
                    </div>
                    {activeBrandKit.logoSrc && (
                      <img
                        src={activeBrandKit.logoSrc}
                        alt="Brand Logo"
                        className="w-7 h-7 object-contain rounded"
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {[
                      activeBrandKit.colors.primary,
                      activeBrandKit.colors.secondary,
                      activeBrandKit.colors.accent,
                      activeBrandKit.colors.dark,
                      activeBrandKit.colors.light,
                    ].map((hex, i) => (
                      <span
                        key={i}
                        className="w-4 h-4 rounded-full border border-slate-200/80 shadow-2xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => applyBrandKit(activeBrandKit, 'all')}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-[11px] font-bold transition cursor-pointer"
                  >
                    Rebrand All Artboards ({project.pages.length})
                  </button>
                </div>
              </div>

              {/* Background Color */}
              <div className="pt-2.5 border-t border-slate-100">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  Canvas Background
                </label>
                <div className="flex items-center gap-2">
                  <ColorInput
                    value={activePage.backgroundColor}
                    onChange={(e) => setPageBackgroundColor(e.target.value)}
                    className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                    target="background"
                    />
                  <span className="font-mono text-[11px] text-slate-600 font-semibold">
                    {activePage.backgroundColor.toUpperCase()}
                  </span>
                  <button
                    onClick={() => {
                      setPageBackgroundColor('#ffffff');
                      setPageBackgroundGradient(undefined);
                    }}
                    className="ml-auto text-[11px] font-medium text-[#5c4bb8] hover:underline"
                  >
                    White
                  </button>
                </div>

                {/* Unified Gradient Swatches for Page Background */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10.5px] font-semibold text-slate-500">
                      Gradient Swatches
                    </span>
                    {activePage.backgroundGradient && (
                      <button
                        type="button"
                        onClick={() => setPageBackgroundGradient(undefined)}
                        className="text-[10px] font-semibold text-rose-600 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {GRADIENT_SWATCHES.map((sw) => {
                      const isSel =
                        activePage.backgroundGradient?.color1 === sw.color1 &&
                        activePage.backgroundGradient?.color2 === sw.color2;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          title={sw.name}
                          onClick={() =>
                            setPageBackgroundGradient({
                              color1: sw.color1,
                              color2: sw.color2,
                              angle: sw.angle,
                            })
                          }
                          className={`h-6 rounded-lg border transition cursor-pointer ${
                            isSel
                              ? 'border-indigo-600 ring-2 ring-[#6e56cf]/30 scale-105'
                              : 'border-slate-200 hover:scale-105'
                          }`}
                          style={{
                            backgroundImage: buildLinearGradientCss(sw.color1, sw.color2, sw.angle),
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Seamless Background Pattern Generator */}
              <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Background Pattern
                  </label>
                  {activePage.backgroundPattern && activePage.backgroundPattern.type !== 'none' && (
                    <button
                      onClick={() => setPageBackgroundPattern(undefined)}
                      className="text-[10.5px] font-semibold text-rose-600 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Pattern Swatch Grid */}
                <div className="grid grid-cols-5 gap-1.5">
                  {PATTERN_CATALOG.map((pat) => {
                    const currentPat = activePage.backgroundPattern;
                    const isSelected = currentPat?.type === pat.id;
                    const swatchPat: PageBackgroundPattern = {
                      ...(currentPat || DEFAULT_BACKGROUND_PATTERN),
                      type: pat.id,
                      scale: 18,
                      opacity: 0.45,
                    };
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() =>
                          setPageBackgroundPattern({
                            ...(currentPat || DEFAULT_BACKGROUND_PATTERN),
                            type: pat.id,
                          })
                        }
                        title={pat.label}
                        className={`h-10 rounded-lg border transition-all relative overflow-hidden ${
                          isSelected
                            ? 'border-indigo-600 ring-2 ring-[#6e56cf]/30 shadow-xs'
                            : 'border-slate-200 hover:border-[#d3c9f9]'
                        }`}
                        style={{
                          backgroundColor: activePage.backgroundColor || '#ffffff',
                          ...buildPatternBackgroundStyle(swatchPat),
                        }}
                      >
                        <span className="sr-only">{pat.label}</span>
                      </button>
                    );
                  })}
                </div>

                {activePage.backgroundPattern && activePage.backgroundPattern.type !== 'none' && (() => {
                  const pat = activePage.backgroundPattern!;
                  const activeScheme =
                    COLOR_SCHEMES.find((s) => s.id === project.colorScheme) || COLOR_SCHEMES[0];

                  return (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2">
                        <ColorInput
                          value={pat.color}
                          onChange={(e) =>
                            setPageBackgroundPattern({ ...pat, color: e.target.value })
                          }
                          className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer p-0"
                          target="text"
                          />
                        <span className="font-mono text-[10px] text-slate-600 font-semibold">
                          {pat.color.toUpperCase()}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPageBackgroundPattern({ ...pat, color: activeScheme.primary })
                          }
                          className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#efeafd] text-[#5c4bb8] hover:bg-[#efeafd] transition"
                        >
                          Match Theme
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                            <span>Tile Size</span>
                            <span>{pat.scale}px</span>
                          </div>
                          <input
                            type="range"
                            min={12}
                            max={120}
                            value={pat.scale}
                            onChange={(e) =>
                              setPageBackgroundPattern({ ...pat, scale: Number(e.target.value) })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                            <span>Opacity</span>
                            <span>{Math.round(pat.opacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={100}
                            value={Math.round(pat.opacity * 100)}
                            onChange={(e) =>
                              setPageBackgroundPattern({
                                ...pat,
                                opacity: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                            <span>Weight</span>
                            <span>{pat.strokeWidth}px</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={8}
                            step={0.5}
                            value={pat.strokeWidth}
                            onChange={(e) =>
                              setPageBackgroundPattern({
                                ...pat,
                                strokeWidth: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                            <span>Angle</span>
                            <span>{pat.rotation}Â°</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={180}
                            step={5}
                            value={pat.rotation}
                            onChange={(e) =>
                              setPageBackgroundPattern({
                                ...pat,
                                rotation: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </InspectorCard>
          </div>
        )}

        {/* Case 2: Text Frame Properties (Adobe-style Character, Paragraph & Effects) */}
        {selectedElement && selectedElement.type === 'text' && (() => {
          const textEl = selectedElement as TextElement;
          // One resolution per render: it lays the text out to see whether it fits on one line.
          // A WordArt box that names its shape in `wordArtConfig` overrides that arc, and a wave has no
          // bend at all — so the control shows the bend only when the config leaves it alone, and its
          // bubble says which of the two it is describing.
          const wordArtShape = textEl.isWordArt ? textEl.wordArtConfig?.curveType : undefined;
          const paintedCurve =
            wordArtShape && wordArtShape !== 'wave'
              ? (textEl.wordArtConfig?.curveAmount ?? 0) * (wordArtShape === 'arch-down' ? -1 : 1)
              : resolveTextCurve(textEl);
          return (
            <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3.5 shadow-2xs">
              <div className="font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Type size={14} className="text-[#5c4bb8]" />
                  <span>Typography</span>
                </div>
                <span className="text-[10px] font-medium text-slate-400">Adobe Pro</span>
              </div>

              {/* Adobe-style Panel Switcher: Character | Paragraph | Frame */}
              <div className="grid grid-cols-3 gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/60">
                {(
                  [
                    { id: 'character', label: 'Character' },
                    { id: 'paragraph', label: 'Paragraph' },
                    { id: 'effects', label: 'Effects' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setTypoTab(tab.id)}
                    className={`py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      typoTab === tab.id
                        ? 'bg-white text-[#5c4bb8] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {typoTab === 'character' && (
                <div className="space-y-3">
                  {/* Quick Styles — headings/body bound to the brand kit */}
                  {(() => {
                    const kit = activeBrandKit;
                    const styles = [
                      { id: 'title', label: 'Title', font: kit.headingFont, size: 40, weight: '800' as const, color: kit.colors.dark, italic: false },
                      { id: 'h1', label: 'Heading 1', font: kit.headingFont, size: 28, weight: 'bold' as const, color: kit.colors.dark, italic: false },
                      { id: 'h2', label: 'Heading 2', font: kit.headingFont, size: 20, weight: '600' as const, color: kit.colors.primary, italic: false },
                      { id: 'h3', label: 'Heading 3', font: kit.headingFont, size: 15, weight: '600' as const, color: kit.colors.dark, italic: false },
                      { id: 'body', label: 'Body', font: kit.bodyFont, size: 12, weight: 'normal' as const, color: kit.colors.dark, italic: false },
                      { id: 'caption', label: 'Caption', font: kit.bodyFont, size: 9.5, weight: '500' as const, color: '#64748b', italic: false },
                      { id: 'quote', label: 'Quote', font: kit.bodyFont, size: 14, weight: 'normal' as const, color: kit.colors.primary, italic: true },
                    ];
                    const siblings = elementsPool.filter(
                      (el) => el.type === 'text' && el.textStyleId === (textEl.textStyleId || '')
                    );
                    return (
                      <div className="space-y-1.5 pb-1">
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Quick Styles · {kit.name}
                        </label>
                        <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                          {styles.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              title={`${st.label} · ${st.font} ${st.size}px`}
                              onClick={() =>
                                updateElement(textEl.id, {
                                  textStyleId: st.id,
                                  fontFamily: st.font,
                                  fontSize: st.size,
                                  fontWeight: st.weight,
                                  fontStyle: st.italic ? 'italic' : 'normal',
                                  color: st.color,
                                })
                              }
                              className={`py-1 rounded-lg text-[9.5px] font-bold transition ${
                                textEl.textStyleId === st.id
                                  ? 'bg-white shadow-xs text-[#5c4bb8]'
                                  : 'text-slate-600 hover:bg-white/60'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                          <button
                            type="button"
                            title="Clear formatting: back to plain body text"
                            onClick={() =>
                              updateElement(textEl.id, {
                                textStyleId: undefined,
                                fontWeight: 'normal',
                                fontStyle: 'normal',
                                textDecoration: 'none',
                                textTransform: 'none',
                                fontVariant: 'normal',
                                letterSpacing: 0,
                                wordSpacing: 0,
                                baselineShift: 0,
                                textStrokeWidth: 0,
                                shadow: false,
                                color: '#0f172a',
                              })
                            }
                            className="py-1 rounded-lg text-[9.5px] font-bold text-rose-600 hover:bg-white/70"
                          >
                            Clear
                          </button>
                        </div>
                        {siblings.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateElementsBatch(
                                Object.fromEntries(
                                  siblings.map((el) => [
                                    el.id,
                                    {
                                      fontFamily: textEl.fontFamily,
                                      fontSize: textEl.fontSize,
                                      fontWeight: textEl.fontWeight,
                                      fontStyle: textEl.fontStyle,
                                      color: textEl.color,
                                    },
                                  ])
                                )
                              )
                            }
                            className="text-[9.5px] font-semibold text-[#5c4bb8] hover:underline"
                          >
                            Apply this look to all {siblings.length} “{textEl.textStyleId}” blocks
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {/* Font Family */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Font Family
                    </label>
                    <FontSelector
                      value={textEl.fontFamily}
                      onChange={(fontFamily) =>
                        updateElement(textEl.id, { fontFamily })
                      }
                      className="w-full rounded-xl px-2.5 py-1.5"
                    />
                  </div>

                  {/* Universal type — "make every box doing this job look like this one" */}
                  {(() => {
                    const role = inferFontRole(textEl);
                    const roleWord = ROLE_LABEL[role].toLowerCase();
                    const canSpread = role !== 'fixed' && !textEl.locked;
                    return (
                      <div className="relative">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Universal
                          </span>
                          <span
                            className="text-[10px] font-medium text-slate-400"
                            title={ROLE_HINT[role]}
                            data-font-role={role}
                          >
                            Role: {ROLE_LABEL[role]}
                          </span>
                        </div>
                        <button
                          ref={typeScopeBtnRef}
                          type="button"
                          disabled={!canSpread}
                          aria-expanded={isTypeScopeOpen}
                          onClick={() => setIsTypeScopeOpen((open) => !open)}
                          className="mt-1 w-full flex items-center justify-between bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] font-medium transition cursor-pointer"
                        >
                          <span>Apply to All…</span>
                          <ChevronDown size={12} className="text-slate-400" />
                        </button>
                        <FloatingDropdown
                          isOpen={isTypeScopeOpen && canSpread}
                          onClose={() => setIsTypeScopeOpen(false)}
                          anchorRef={typeScopeBtnRef}
                          className="p-1.5 w-64"
                        >
                          {[
                            {
                              key: 'font-all',
                              label: `Use this font for all ${roleWord} text`,
                              hint: 'Keeps each box\u2019s weight, colour and spacing',
                              mode: 'font-only' as const,
                              scope: 'all' as const,
                            },
                            {
                              key: 'font-page',
                              label: `Use this font for ${roleWord} text on this page`,
                              hint: 'This page only — other pages stay as they are',
                              mode: 'font-only' as const,
                              scope: 'active' as const,
                            },
                            {
                              key: 'full-all',
                              label: `Copy this full style to all ${roleWord} text`,
                              hint: 'Font, weight, colour and spacing',
                              mode: 'full-style' as const,
                              scope: 'all' as const,
                            },
                          ].map((action) => (
                            <button
                              key={action.key}
                              type="button"
                              data-font-action={action.key}
                              onClick={() => {
                                applyTypographyUniversally(textEl.id, {
                                  mode: action.mode,
                                  scope: action.scope,
                                });
                                setIsTypeScopeOpen(false);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-[8px] hover:bg-[#f4f2ff] transition cursor-pointer"
                            >
                              <span className="block text-[11px] font-medium text-[#161a22]">
                                {action.label}
                              </span>
                              <span className="block text-[10px] text-slate-400">
                                {action.hint}
                              </span>
                            </button>
                          ))}
                        </FloatingDropdown>
                      </div>
                    );
                  })()}

                  {/* Font Weight & Size */}
                  <div className="grid grid-cols-5 gap-2">
                    <div className="col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Weight / Style
                      </label>
                      <select
                        className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] font-medium transition cursor-pointer"
                        value={textEl.fontWeight}
                        onChange={(e) =>
                          updateElement(textEl.id, {
                            fontWeight: e.target.value as TextElement['fontWeight'],
                          })
                        }
                      >
                        <option value="300">Light (300)</option>
                        <option value="normal">Regular (400)</option>
                        <option value="500">Medium (500)</option>
                        <option value="600">SemiBold (600)</option>
                        <option value="bold">Bold (700)</option>
                        <option value="800">ExtraBold (800)</option>
                        <option value="900">Black (900)</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Size (px)
                      </label>
                      <input
                        type="number"
                        min={6}
                        max={240}
                        className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] font-medium transition text-center"
                        value={textEl.fontSize}
                        onChange={(e) =>
                          updateElement(textEl.id, {
                            fontSize: Math.max(6, Number(e.target.value) || 12),
                          })
                        }
                      />
                    </div>
                  </div>

                  {/* Leading (Line Height) & Tracking (Letter Spacing) */}
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                    <div>
                      <div className="flex justify-between text-[10.5px] text-slate-500 font-semibold mb-1">
                        <span title="Leading (Line Height)">A/A Leading</span>
                        <span className="font-mono">{(textEl.lineHeight ?? 1.4).toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={3}
                        step={0.05}
                        value={textEl.lineHeight ?? 1.4}
                        onChange={(e) =>
                          updateElement(textEl.id, { lineHeight: Number(e.target.value) })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10.5px] text-slate-500 font-semibold mb-1">
                        <span title="Tracking (Letter Spacing)">VA Tracking</span>
                        <span className="font-mono">{textEl.letterSpacing ?? 0}px</span>
                      </div>
                      <input
                        type="range"
                        min={-4}
                        max={24}
                        step={0.5}
                        value={textEl.letterSpacing ?? 0}
                        onChange={(e) =>
                          updateElement(textEl.id, { letterSpacing: Number(e.target.value) })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Word Spacing & Baseline Shift */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10.5px] text-slate-500 font-semibold mb-1">
                        <span>Word Space</span>
                        <span className="font-mono">{textEl.wordSpacing ?? 0}px</span>
                      </div>
                      <input
                        type="range"
                        min={-4}
                        max={24}
                        step={1}
                        value={textEl.wordSpacing ?? 0}
                        onChange={(e) =>
                          updateElement(textEl.id, { wordSpacing: Number(e.target.value) })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10.5px] text-slate-500 font-semibold mb-1">
                        <span>Baseline</span>
                        <span className="font-mono">
                          {(textEl.baselineShift ?? 0) > 0 ? `+${textEl.baselineShift}` : textEl.baselineShift ?? 0}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-16}
                        max={16}
                        step={1}
                        value={textEl.baselineShift ?? 0}
                        onChange={(e) =>
                          updateElement(textEl.id, { baselineShift: Number(e.target.value) })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Style & OpenType Case Buttons */}
                  <div className="pt-1 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[10.5px] font-semibold text-slate-500">
                      Format & Case
                    </label>
                    <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            fontWeight: toggleBoldWeight(textEl.id, textEl.fontWeight),
                          })
                        }
                        title="Bold"
                        className={`py-1 rounded-lg flex items-center justify-center transition ${
                          isBoldWeight(textEl.fontWeight)
                            ? 'bg-white shadow-xs text-[#5c4bb8] font-bold'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        <Bold size={13} />
                      </button>
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            fontStyle: textEl.fontStyle === 'italic' ? 'normal' : 'italic',
                          })
                        }
                        title="Italic"
                        className={`py-1 rounded-lg flex items-center justify-center transition ${
                          textEl.fontStyle === 'italic'
                            ? 'bg-white shadow-xs text-[#5c4bb8]'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        <Italic size={13} />
                      </button>
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            textDecoration:
                              textEl.textDecoration === 'underline' ? 'none' : 'underline',
                          })
                        }
                        title="Underline"
                        className={`py-1 rounded-lg flex items-center justify-center transition ${
                          textEl.textDecoration === 'underline'
                            ? 'bg-white shadow-xs text-[#5c4bb8]'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        <Underline size={13} />
                      </button>
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            textDecoration:
                              textEl.textDecoration === 'line-through' ? 'none' : 'line-through',
                          })
                        }
                        title="Strikethrough"
                        className={`py-1 rounded-lg text-xs font-bold line-through transition ${
                          textEl.textDecoration === 'line-through'
                            ? 'bg-white shadow-xs text-[#5c4bb8]'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        S
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            textTransform:
                              textEl.textTransform === 'uppercase' ? 'none' : 'uppercase',
                            fontVariant: 'normal',
                          })
                        }
                        title="All Caps (TT)"
                        className={`py-1 rounded-lg text-[10.5px] font-bold transition ${
                          textEl.textTransform === 'uppercase'
                            ? 'bg-white shadow-xs text-[#5c4bb8]'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        TT
                      </button>
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            fontVariant:
                              textEl.fontVariant === 'small-caps' ? 'normal' : 'small-caps',
                            textTransform: 'none',
                          })
                        }
                        title="Small Caps"
                        className={`py-1 rounded-lg text-[10.5px] font-bold transition ${
                          textEl.fontVariant === 'small-caps'
                            ? 'bg-white shadow-xs text-[#5c4bb8]'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        Tt<span className="text-[8px]">CAP</span>
                      </button>
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            textTransform:
                              textEl.textTransform === 'capitalize' ? 'none' : 'capitalize',
                            fontVariant: 'normal',
                          })
                        }
                        title="Title Case"
                        className={`py-1 rounded-lg text-[10.5px] font-bold transition ${
                          textEl.textTransform === 'capitalize'
                            ? 'bg-white shadow-xs text-[#5c4bb8]'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        Aa
                      </button>
                      <button
                        onClick={() =>
                          updateElement(textEl.id, {
                            textTransform:
                              textEl.textTransform === 'lowercase' ? 'none' : 'lowercase',
                            fontVariant: 'normal',
                          })
                        }
                        title="Lowercase"
                        className={`py-1 rounded-lg text-[10.5px] font-bold transition ${
                          textEl.textTransform === 'lowercase'
                            ? 'bg-white shadow-xs text-[#5c4bb8]'
                            : 'text-slate-600 hover:bg-white/60'
                        }`}
                      >
                        tt
                      </button>
                    </div>
                  </div>

                  {/* Script Position, Highlight, Text Fill */}
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                    <div>
                      <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                        Position
                      </label>
                      <div className="grid grid-cols-3 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                        {([
                          { id: 'normal', label: 'Aa', title: 'Normal baseline' },
                          { id: 'super', label: 'x²', title: 'Superscript (raised, smaller)' },
                          { id: 'sub', label: 'x₂', title: 'Subscript (lowered, smaller)' },
                        ] as const).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            title={opt.title}
                            onClick={() =>
                              updateElement(textEl.id, {
                                script: opt.id === (textEl.script || 'normal') ? 'normal' : opt.id,
                              })
                            }
                            className={`py-1 rounded-lg text-[10.5px] font-bold transition ${
                              (textEl.script || 'normal') === opt.id
                                ? 'bg-white shadow-xs text-[#5c4bb8]'
                                : 'text-slate-600 hover:bg-white/60'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                        Highlight
                      </label>
                      <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                        <ColorInput
                          className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                          value={textEl.highlightColor || '#fde68a'}
                          onChange={(e) => updateElement(textEl.id, { highlightColor: e.target.value })}
                          target="background"
                        />
                        <span className="font-mono text-[10px] text-slate-600 truncate flex-1">
                          {textEl.highlightColor || 'none'}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateElement(textEl.id, { highlightColor: undefined })}
                          className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 px-1"
                        >
                          None
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Text fill: solid or two-stop gradient */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-[10.5px] font-semibold text-slate-500">
                        Text Fill
                      </label>
                      <div className="flex gap-1">
                        {(['solid', 'gradient'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              updateElement(textEl.id, {
                                textFillType: mode,
                                textGradientColor2:
                                  textEl.textGradientColor2 ||
                                  activeBrandKit.colors.secondary,
                              })
                            }
                            className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold capitalize transition ${
                              (textEl.textFillType || 'solid') === mode
                                ? 'bg-white shadow-xs text-[#5c4bb8] border border-[#d3c9f9]'
                                : 'text-slate-600 hover:bg-white/70'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>
                    {textEl.textFillType === 'gradient' && (
                      <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                        <ColorInput
                          className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                          value={textEl.textGradientColor2 || activeBrandKit.colors.secondary}
                          onChange={(e) =>
                            updateElement(textEl.id, { textGradientColor2: e.target.value })
                          }
                          target="fill"
                        />
                        <input
                          type="range"
                          min={0}
                          max={360}
                          step={5}
                          value={textEl.textGradientAngle ?? 90}
                          onChange={(e) =>
                            updateElement(textEl.id, { textGradientAngle: Number(e.target.value) })
                          }
                          className="flex-1 accent-[#6e56cf] cursor-pointer"
                          title="Gradient angle"
                        />
                        <span className="font-mono text-[10px] text-slate-500 w-8 text-right">
                          {textEl.textGradientAngle ?? 90}°
                        </span>
                      </div>
                    )}
                  </div>

                  {/* OpenType toggles + counter */}
                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={textEl.kerning !== false}
                          onChange={(e) => updateElement(textEl.id, { kerning: e.target.checked })}
                          className="accent-[#6e56cf]"
                        />
                        Kerning
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(textEl.ligatures)}
                          onChange={(e) => updateElement(textEl.id, { ligatures: e.target.checked })}
                          className="accent-[#6e56cf]"
                        />
                        Ligatures
                      </label>
                    </div>
                    <span className="font-mono">
                      {countWords(textEl.text)}w · {textEl.text.length}c
                    </span>
                  </div>

                  {/* Fill Color & Text Stroke */}
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                    <div>
                      <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                        Fill Color
                      </label>
                      <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                        <ColorInput
                          className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                          value={textEl.color}
                          onChange={(e) =>
                            updateElement(textEl.id, { color: e.target.value })
                          }
                          target="text"
                          />
                        <span className="font-mono text-[10px] text-slate-600 font-semibold truncate">
                          {textEl.color}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                        Outline ({textEl.textStrokeWidth ?? 0}px)
                      </label>
                      <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                        <ColorInput
                          className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                          value={textEl.textStrokeColor || '#000000'}
                          onChange={(e) =>
                            updateElement(textEl.id, {
                              textStrokeColor: e.target.value,
                              textStrokeWidth: textEl.textStrokeWidth || 1,
                            })
                          }
                          target="fill"
                          />
                        <input
                          type="number"
                          min={0}
                          max={8}
                          step={0.5}
                          value={textEl.textStrokeWidth ?? 0}
                          onChange={(e) =>
                            updateElement(textEl.id, {
                              textStrokeWidth: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full bg-transparent text-[11px] font-mono text-slate-700 outline-none text-center"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {typoTab === 'paragraph' && (
                <div className="space-y-3">
                  {/* Horizontal Alignment */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                      Horizontal Alignment
                    </label>
                    <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                      {(['left', 'center', 'right', 'justify'] as const).map((align) => (
                        <button
                          key={align}
                          onClick={() => updateElement(textEl.id, { textAlign: align })}
                          className={`py-1.5 rounded-lg flex items-center justify-center transition-all ${
                            textEl.textAlign === align
                              ? 'bg-white shadow-xs text-[#5c4bb8]'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                          }`}
                        >
                          {align === 'left' && <AlignLeft size={13} />}
                          {align === 'center' && <AlignCenter size={13} />}
                          {align === 'right' && <AlignRight size={13} />}
                          {align === 'justify' && <AlignJustify size={13} />}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Vertical Frame Alignment */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                      Vertical Frame Alignment
                    </label>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                      {(['top', 'middle', 'bottom'] as const).map((vAlign) => (
                        <button
                          key={vAlign}
                          onClick={() => updateElement(textEl.id, { verticalAlign: vAlign })}
                          className={`py-1 rounded-lg text-[11px] font-semibold capitalize transition-all ${
                            textEl.verticalAlign === vAlign
                              ? 'bg-white text-[#5c4bb8] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {vAlign}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* First-Line Indent */}
                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-500 font-semibold mb-1">
                      <span>First-Line Indent</span>
                      <span className="font-mono">{textEl.textIndent ?? 0}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={64}
                      step={2}
                      value={textEl.textIndent ?? 0}
                      onChange={(e) =>
                        updateElement(textEl.id, { textIndent: Number(e.target.value) })
                      }
                      className="w-full accent-[#6e56cf] cursor-pointer"
                    />
                  </div>

                  {/* Multi-Columns & Column Gap */}
                  <div className="pt-1 border-t border-slate-100 space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      Columns & Gutter
                    </label>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                      {([1, 2, 3] as const).map((col) => (
                        <button
                          key={col}
                          onClick={() => updateElement(textEl.id, { columns: col })}
                          className={`py-1 rounded-lg text-xs font-semibold transition-all ${
                            textEl.columns === col
                              ? 'bg-white text-[#5c4bb8] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {col} {col === 1 ? 'Col' : 'Cols'}
                        </button>
                      ))}
                    </div>
                    {textEl.columns > 1 && (
                      <div>
                        <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                          <span>Column Gutter</span>
                          <span>{textEl.columnGap ?? 16}px</span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={48}
                          value={textEl.columnGap ?? 16}
                          onChange={(e) =>
                            updateElement(textEl.id, { columnGap: Number(e.target.value) })
                          }
                          className="w-full accent-[#6e56cf] cursor-pointer"
                        />
                      </div>
                    )}
                  </div>

                  {/* Lists */}
                  <div className="pt-1 border-t border-slate-100 space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      Lists & Indents
                    </label>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                      {([
                        { id: 'none', label: 'None' },
                        { id: 'bullet', label: '• Bullets' },
                        { id: 'number', label: '1. Numbers' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateElement(textEl.id, {
                              listStyle: opt.id,
                              hangingIndent:
                                opt.id === 'none' ? 0 : textEl.hangingIndent ?? 22,
                            })
                          }
                          className={`py-1 rounded-lg text-[10px] font-semibold transition ${
                            (textEl.listStyle || 'none') === opt.id
                              ? 'bg-white text-[#5c4bb8] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {(textEl.listStyle || 'none') !== 'none' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                            <span>Marker gutter</span>
                            <span className="font-mono">{textEl.hangingIndent ?? 22}px</span>
                          </div>
                          <input
                            type="range"
                            min={12}
                            max={48}
                            value={textEl.hangingIndent ?? 22}
                            onChange={(e) =>
                              updateElement(textEl.id, { hangingIndent: Number(e.target.value) })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                            <span>List indent</span>
                            <span className="font-mono">{textEl.listIndent ?? 0}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={72}
                            step={2}
                            value={textEl.listIndent ?? 0}
                            onChange={(e) =>
                              updateElement(textEl.id, { listIndent: Number(e.target.value) })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tab stops with leaders */}
                  <div className="pt-1 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      Tab Leader
                    </label>
                    <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                      {([
                        { id: 'none', label: 'None' },
                        { id: 'dot', label: '···' },
                        { id: 'dash', label: '---' },
                        { id: 'line', label: '───' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateElement(textEl.id, { tabLeader: opt.id })}
                          className={`py-1 rounded-lg text-[10px] font-semibold transition ${
                            (textEl.tabLeader || 'none') === opt.id
                              ? 'bg-white text-[#5c4bb8] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-500 font-medium">Stop</span>
                      <input
                        type="number"
                        min={0}
                        max={1200}
                        value={textEl.tabStops?.[0] ?? 0}
                        onChange={(e) => {
                          const next = Math.max(0, Number(e.target.value) || 0);
                          updateElement(textEl.id, { tabStops: next > 0 ? [next] : [] });
                        }}
                        className="w-16 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-mono text-center outline-none focus:bg-white"
                      />
                      <span className="text-[9.5px] text-slate-400 leading-tight">
                        px from the left edge · 0 = right margin. Type a tab between label and value.
                      </span>
                    </div>
                  </div>

                  {/* Fitting: shrink to fit, fit box, hyphenation */}
                  <div className="pt-1 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      Fitting
                    </label>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateElement(textEl.id, {
                            autoFit: textEl.autoFit === 'shrink' ? 'none' : 'shrink',
                          })
                        }
                        className={`py-1 rounded-lg text-[10px] font-semibold border transition ${
                          textEl.autoFit === 'shrink'
                            ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        Shrink type
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateElement(textEl.id, {
                            height: textBoxContentHeight(textEl),
                            autoFit: 'none',
                          })
                        }
                        className="py-1 rounded-lg text-[10px] font-semibold bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                      >
                        Fit box to text
                      </button>
                    </div>
                    <label className="flex items-center justify-between pt-1 cursor-pointer">
                      <span className="text-[10.5px] text-slate-600 font-medium">
                        Scale text when resized
                      </span>
                      <input
                        type="checkbox"
                        checked={textEl.autoSizeText !== false}
                        onChange={(e) =>
                          updateElement(textEl.id, { autoSizeText: e.target.checked })
                        }
                        className="accent-[#6e56cf]"
                      />
                    </label>
                    <p className="text-[9.5px] text-slate-400 leading-tight -mt-0.5">
                      The box grows to hold whatever you type; “Shrink type” scales the letters
                      down to the frame instead. Corner handles scale the type, side handles
                      rewrap it and grow the box.
                    </p>
                    <label className="flex items-center justify-between pt-1 cursor-pointer">
                      <span className="text-[10.5px] text-slate-600 font-medium">
                        Hyphenate long words
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(textEl.hyphenate)}
                        onChange={(e) => updateElement(textEl.id, { hyphenate: e.target.checked })}
                        className="accent-[#6e56cf]"
                      />
                    </label>
                  </div>

                  {/* Drop Cap Toggle */}
                  <div
                    onClick={() =>
                      updateElement(textEl.id, { dropCap: !textEl.dropCap })
                    }
                    className="flex items-center justify-between pt-2 border-t border-slate-100 cursor-pointer hover:opacity-90"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">Drop Cap</span>
                      <p className="text-[10px] text-slate-400">Large decorative initial</p>
                    </div>
                    <div className={`fluent-switch ${textEl.dropCap ? 'active' : ''}`}>
                      <div className="fluent-switch-knob" />
                    </div>
                  </div>
                </div>
              )}

              {typoTab === 'effects' && (
                <div className="space-y-3">
                  {/* Canva-style text effects */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      Text Effects
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {TEXT_EFFECTS.map((fx) => {
                        const active = (textEl.textEffect || (textEl.shadow ? 'shadow' : 'none')) === fx.id;
                        return (
                          <button
                            key={fx.id}
                            type="button"
                            title={fx.description}
                            onClick={() =>
                              updateElement(textEl.id, {
                                textEffect: fx.id,
                                // the legacy flag would otherwise re-add a shadow
                                shadow: fx.id === 'shadow' ? Boolean(textEl.shadow) : false,
                              })
                            }
                            className={`py-1.5 rounded-lg border flex flex-col items-center gap-1 transition ${
                              active
                                ? 'bg-white border-[#b4a4f4] shadow-xs'
                                : 'bg-slate-50 border-slate-200 hover:border-[#c9bdf7]'
                            }`}
                          >
                            <span className="flex items-center -space-x-1">
                              <span
                                className="block w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: fx.swatch[0] }}
                              />
                              <span
                                className="block w-2.5 h-2.5 rounded-full border border-white"
                                style={{ backgroundColor: fx.swatch[1] }}
                              />
                            </span>
                            <span className="text-[9px] font-bold text-slate-700">{fx.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    {(() => {
                      const paint = buildTextEffectPainter(textEl);
                      if (paint.id === 'none') return null;
                      return (
                        <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-xl border border-slate-200">
                          <ColorInput
                            className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                            value={textEl.textEffectColor || '#6e56cf'}
                            onChange={(e) =>
                              updateElement(textEl.id, { textEffectColor: e.target.value })
                            }
                            target="fill"
                          />
                          <span className="text-[10px] text-slate-600 font-semibold flex-1">
                            Effect colour
                          </span>
                          <span className="text-[9.5px] text-slate-400 font-mono">
                            {paint.shadows.length > 0
                              ? `${paint.shadows.length} layer${paint.shadows.length > 1 ? 's' : ''}`
                              : paint.slices.length > 0
                              ? `${paint.slices.length} slices`
                              : 'stroke'}
                          </span>
                        </div>
                      );
                    })()}
                    {(() => {
                      const paint = buildTextEffectPainter(textEl);
                      if (paint.strokeWidth <= 0 && paint.id === 'none') return null;
                      return (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                            <ColorInput
                              className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                              value={textEl.textStrokeColor || paint.strokeColor || '#000000'}
                              onChange={(e) =>
                                updateElement(textEl.id, { textStrokeColor: e.target.value })
                              }
                              target="fill"
                            />
                            <span className="text-[10px] text-slate-600 font-semibold">Stroke</span>
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-slate-500">
                              <span>Width</span>
                              <span>{paint.strokeWidth || 0}px</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={12}
                              step={0.5}
                              value={textEl.textStrokeWidth ?? paint.strokeWidth}
                              onChange={(e) =>
                                updateElement(textEl.id, {
                                  textStrokeWidth: Number(e.target.value),
                                  textEffect: textEl.textEffect || 'outline',
                                })
                              }
                              className="w-full accent-[#6e56cf] cursor-pointer"
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Curved / circular text */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-semibold text-slate-500">
                        Curve
                      </label>
                      <span className="font-mono text-[10px] text-slate-500">
                        {paintedCurve}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={5}
                      // A WordArt style can carry its own arc. Reading the raw element value here
                      // would claim "0" over type that is visibly arched, so the control always
                      // shows the curve that is painted; touching it writes an explicit curve,
                      // which then wins over the style.
                      value={paintedCurve}
                      onChange={(e) =>
                        updateElement(textEl.id, {
                          textCurve: Number(e.target.value),
                          // This slider is the *arc*; a named WordArt shape (including a wave) would outrank
                          // it and make the control look broken, so touching it hands the curve back.
                          ...(wordArtShape ? { wordArtConfig: textEl.wordArtConfig && { ...textEl.wordArtConfig, curveType: undefined, curveAmount: undefined } } : {}),
                        })
                      }
                      className="w-full accent-[#6e56cf] cursor-pointer"
                    />
                    <div className="grid grid-cols-3 gap-1">
                      {TEXT_CURVE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateElement(textEl.id, {
                              textCurve: preset.value,
                              ...(wordArtShape
                                ? {
                                    wordArtConfig: textEl.wordArtConfig && {
                                      ...textEl.wordArtConfig,
                                      curveType: undefined,
                                      curveAmount: undefined,
                                    },
                                  }
                                : {}),
                            })
                          }
                          className={`py-1 rounded-lg text-[9.5px] font-bold border transition ${
                            paintedCurve === preset.value
                              ? 'bg-white border-[#b4a4f4] text-[#5c4bb8] shadow-xs'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-[#c9bdf7]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[9.5px] text-slate-400 leading-tight">
                      Positive arches up, negative bows down, ±100 closes the text into a ring.
                      Each line gets its own arc, so a wrapped headline stays wrapped.
                    </p>
                  </div>

                  {/* WordArt Style (Visual Preview Picker) */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
                      <Sparkles size={13} className="text-amber-500" />
                      <span>WordArt Styling</span>
                    </label>
                    {(() => {
                      const activeStyleId = textEl.wordArtStyle || 'none';
                      const activeOpt =
                        wordArtOptions.find((o) => o.id === activeStyleId) || wordArtOptions[0];

                      return (
                        <>
                          <button
                            ref={wordArtPickerBtnRef}
                            type="button"
                            onClick={() => setIsWordArtPickerOpen(!isWordArtPickerOpen)}
                            className="w-full flex items-center justify-between bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] font-medium transition cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-xs font-black leading-none flex-shrink-0 ${
                                  activeOpt.dark ? 'bg-slate-900' : 'bg-white border border-slate-200/80'
                                }`}
                              >
                                <span className={activeOpt.cssClass} data-text="Aa">
                                  Aa
                                </span>
                              </span>
                              <span className="truncate">{activeOpt.label}</span>
                            </div>
                            <ChevronDown size={13} className="text-slate-400 flex-shrink-0" />
                          </button>

                          {(() => {
                            const paint = wordArtPaint(activeStyleId);
                            if (!paint) return null;
                            const ownColours = Boolean(paint.fill || paint.gradient);
                            return (
                              <p className="text-[9.5px] text-slate-400 leading-tight mt-1 px-0.5">
                                {ownColours
                                  ? 'This style paints its own colours, so the text colour is ignored — switch to Standard Text to use it.'
                                  : 'The style keeps your text colour.'}
                                {' '}It exports to PNG/PDF exactly as it looks here.
                              </p>
                            );
                          })()}

                          <FloatingDropdown
                            isOpen={isWordArtPickerOpen}
                            onClose={() => setIsWordArtPickerOpen(false)}
                            anchorRef={wordArtPickerBtnRef}
                            className="p-2.5 w-72"
                          >
                            <div className="flex items-center justify-between px-1 mb-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                WordArt Styles ({wordArtOptions.length})
                              </span>
                              {wordArtQuery && (
                                <button
                                  type="button"
                                  onClick={() => setWordArtQuery('')}
                                  className="text-[10px] font-semibold text-[#6e56cf] hover:underline cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                            <input
                              type="search"
                              value={wordArtQuery}
                              onChange={(e) => setWordArtQuery(e.target.value)}
                              placeholder="Search styles — try bubble, gold, sticker…"
                              className="w-full mb-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2]"
                            />
                            <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-0.5">
                              {wordArtOptions
                                .filter((opt) =>
                                  wordArtQuery.trim()
                                    ? `${opt.label} ${opt.id}`
                                        .toLowerCase()
                                        .includes(wordArtQuery.trim().toLowerCase())
                                    : true
                                )
                                .map((opt) => {
                                const isCurrent = activeStyleId === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      updateElement(textEl.id, {
                                        isWordArt: opt.id !== 'none',
                                        wordArtStyle: opt.id,
                                        // A style is a letterform before it is a colour: picking
                                        // one brings its face with it. Styles with no face leave the
                                        // document's font alone.
                                        ...wordArtFacePatch(opt.id),
                                      });
                                      setIsWordArtPickerOpen(false);
                                    }}
                                    className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition text-center ${
                                      isCurrent
                                        ? 'border-[#d3c9f9] bg-[#efeafd] ring-1 ring-[#6e56cf]/30'
                                        : 'border-slate-200/80 bg-white hover:border-[#d3c9f9] hover:bg-slate-50'
                                    }`}
                                  >
                                    <div
                                      className={`relative w-full h-9 rounded-lg flex items-center justify-center font-black text-lg leading-none ${
                                        opt.dark ? 'bg-slate-900' : 'bg-slate-50 border border-slate-100'
                                      }`}
                                    >
                                      <span className={opt.cssClass} data-text="Aa">
                                        Aa
                                      </span>
                                      {opt.isNew && (
                                        <span className="absolute left-1 top-1 rounded-[3px] bg-[#6e56cf] px-1 text-[7px] font-bold uppercase tracking-wide text-white">
                                          New
                                        </span>
                                      )}
                                      {opt.backdrop && (
                                        <span
                                          className="absolute right-1 top-1 rounded-[3px] px-1 text-[7px] font-bold uppercase tracking-wide text-slate-900/80 border border-black/10"
                                          style={{ backgroundColor: opt.backdrop.color }}
                                        >
                                          {opt.backdrop.type === 'brush-swipe'
                                            ? 'swipe'
                                            : opt.backdrop.type === 'pastel-pill'
                                              ? 'pill'
                                              : opt.backdrop.type === 'wood-plank'
                                                ? 'plank'
                                                : 'ribbon'}
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[10px] font-semibold text-slate-700 leading-tight truncate w-full">
                                      {opt.label}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            {wordArtQuery.trim() &&
                              !wordArtOptions.some((opt) =>
                                `${opt.label} ${opt.id}`
                                  .toLowerCase()
                                  .includes(wordArtQuery.trim().toLowerCase())
                              ) && (
                                <p className="px-1 pt-2 text-[10px] text-slate-400">
                                  Nothing matches “{wordArtQuery}”.
                                </p>
                              )}
                          </FloatingDropdown>
                        </>
                      );
                    })()}
                  </div>

                  {/* Text Drop Shadow */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div
                      onClick={() =>
                        updateElement(textEl.id, {
                          shadow: !textEl.shadow,
                          // keep the effect picker in step with this legacy switch
                          textEffect: !textEl.shadow
                            ? 'shadow'
                            : textEl.textEffect === 'shadow'
                            ? 'none'
                            : textEl.textEffect,
                        })
                      }
                      className="flex items-center justify-between cursor-pointer hover:opacity-90"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">Text Drop Shadow</span>
                        <p className="text-[10px] text-slate-400">Soft depth behind characters</p>
                      </div>
                      <div className={`fluent-switch ${textEl.shadow ? 'active' : ''}`}>
                        <div className="fluent-switch-knob" />
                      </div>
                    </div>
                    {textEl.shadow && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                          <ColorInput
                            className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                            value={textEl.shadowColor || '#000000'}
                            onChange={(e) =>
                              updateElement(textEl.id, { shadowColor: e.target.value })
                            }
                            target="fill"
                            />
                          <span className="text-[10px] text-slate-600 font-semibold">Shadow</span>
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500">
                            <span>Blur</span>
                            <span>{textEl.shadowBlur ?? 6}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={24}
                            value={textEl.shadowBlur ?? 6}
                            onChange={(e) =>
                              updateElement(textEl.id, { shadowBlur: Number(e.target.value) })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Text Frame Inset, Fill & Border */}
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      Text Frame Box
                    </label>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                        <span>Frame Inset (Padding)</span>
                        <span>{textEl.padding ?? 8}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={48}
                        value={textEl.padding ?? 8}
                        onChange={(e) =>
                          updateElement(textEl.id, { padding: Number(e.target.value) })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Frame Fill
                        </label>
                        <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
                          <ColorInput
                            className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                            value={
                              textEl.backgroundColor && textEl.backgroundColor !== 'transparent'
                                ? textEl.backgroundColor
                                : '#ffffff'
                            }
                            onChange={(e) =>
                              updateElement(textEl.id, { backgroundColor: e.target.value })
                            }
                            target="background"
                            />
                          <button
                            onClick={() =>
                              updateElement(textEl.id, { backgroundColor: 'transparent' })
                            }
                            className="text-[10px] text-slate-500 hover:text-slate-800 px-1 font-medium"
                            title="Clear Fill"
                          >
                            None
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Border ({textEl.borderWidth ?? 0}px)
                        </label>
                        <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
                          <ColorInput
                            className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                            value={textEl.borderColor || '#cbd5e1'}
                            onChange={(e) =>
                              updateElement(textEl.id, {
                                borderColor: e.target.value,
                                borderWidth: textEl.borderWidth || 1,
                              })
                            }
                            target="stroke"
                            />
                          <input
                            type="number"
                            min={0}
                            max={12}
                            value={textEl.borderWidth ?? 0}
                            onChange={(e) =>
                              updateElement(textEl.id, {
                                borderWidth: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full bg-transparent text-[11px] font-mono text-slate-700 outline-none text-center"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                        <span>Frame Corner Radius</span>
                        <span>{textEl.borderRadius ?? 0}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={textEl.borderRadius ?? 0}
                        onChange={(e) =>
                          updateElement(textEl.id, { borderRadius: Number(e.target.value) })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}
            </InspectorCard>
          );
        })()}

        {/* Case 3: Shape Properties */}
        {selectedElement && selectedElement.type === 'shape' && (
          <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3.5 shadow-2xs">
            <div className="font-bold text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
              <Square size={14} className="text-[#5c4bb8]" />
              <span>Shape Formatting</span>
            </div>

            {Boolean((selectedElement as ShapeElement).clipPathD) && (
              <div className="flex items-center justify-between bg-[#efeafd] border border-[#d3c9f9] rounded-xl px-2 py-1.5">
                <span className="text-[10px] font-semibold text-[#5c4bb8] flex items-center gap-1">
                  <Scissors size={11} /> Clipped to a shape
                </span>
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, {
                      clipPathD: undefined,
                      clipBaseWidth: undefined,
                      clipBaseHeight: undefined,
                    })
                  }
                  className="text-[10px] font-bold text-[#5c4bb8] hover:text-rose-600"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Visual Shape Geometry Preview Picker */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Shape Geometry
              </label>
              <button
                ref={shapePickerBtnRef}
                type="button"
                onClick={() => setIsShapePickerOpen(!isShapePickerOpen)}
                className="w-full flex items-center justify-between bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] font-medium transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <ShapePreviewIcon
                    shapeType={
                      (selectedElement as ShapeElement).shapeType === 'merged'
                        ? 'star'
                        : (selectedElement as ShapeElement).shapeType
                    }
                    size={20}
                  />
                  <span>
                    {SHAPE_CATALOG.find(
                      (c) => c.type === (selectedElement as ShapeElement).shapeType
                    )?.label ||
                      ((selectedElement as ShapeElement).shapeType === 'merged'
                        ? 'Merged Shape'
                        : (selectedElement as ShapeElement).shapeType)}
                  </span>
                </div>
                <ChevronDown size={12} className="text-slate-400" />
              </button>

              <FloatingDropdown
                isOpen={isShapePickerOpen}
                onClose={() => setIsShapePickerOpen(false)}
                anchorRef={shapePickerBtnRef}
                className="p-2.5 w-64 grid grid-cols-3 gap-1.5 max-h-72 overflow-y-auto"
              >
                {SHAPE_CATALOG.map((item) => {
                  const isCurrent = (selectedElement as ShapeElement).shapeType === item.type;
                  return (
                    <button
                      key={item.type}
                      onClick={() => {
                        updateElement(selectedElement.id, { shapeType: item.type });
                        setIsShapePickerOpen(false);
                      }}
                      className={`p-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-semibold transition border ${
                        isCurrent
                          ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                          : 'border-transparent hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <ShapePreviewIcon shapeType={item.type} size={24} />
                      <span className="truncate w-full text-center">{item.label}</span>
                    </button>
                  );
                })}
              </FloatingDropdown>
            </div>

            {/* Wavy Side Edge (e.g. Make Rectangle Top Side a Wave) */}
            {(selectedElement as ShapeElement).shapeType === 'rectangle' && (
              <div className="bg-[#efeafd] border border-[#d3c9f9]/70 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-900">
                  <Waves size={13} className="text-[#5c4bb8]" />
                  <span>Wave Side Edge</span>
                </div>
                <div className="grid grid-cols-5 gap-1 bg-white p-0.5 rounded-lg border border-[#d3c9f9]/60">
                  {(['none', 'top', 'bottom', 'left', 'right'] as const).map((edge) => (
                    <button
                      key={edge}
                      onClick={() =>
                        updateElement(selectedElement.id, { waveEdge: edge })
                      }
                      className={`py-1 rounded text-[10px] font-semibold capitalize transition ${
                        ((selectedElement as ShapeElement).waveEdge || 'none') === edge
                          ? 'bg-[#6e56cf] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {edge}
                    </button>
                  ))}
                </div>

                {(selectedElement as ShapeElement).waveEdge &&
                  (selectedElement as ShapeElement).waveEdge !== 'none' && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <div className="flex justify-between text-[9.5px] text-slate-500 font-medium">
                          <span>Height</span>
                          <span>{(selectedElement as ShapeElement).waveAmplitude ?? 18}px</span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={60}
                          value={(selectedElement as ShapeElement).waveAmplitude ?? 18}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              waveAmplitude: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#6e56cf] cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[9.5px] text-slate-500 font-medium">
                          <span>Waves</span>
                          <span>{(selectedElement as ShapeElement).waveFrequency ?? 2}</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={8}
                          value={(selectedElement as ShapeElement).waveFrequency ?? 2}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              waveFrequency: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#6e56cf] cursor-pointer"
                        />
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* Quick Diagram Next Step */}
            <button
              onClick={() => addConnectedDiagramStep('elbow')}
              className="w-full py-1.5 px-3 rounded-xl border border-[#d3c9f9] bg-[#efeafd] hover:bg-[#efeafd] text-[#5c4bb8] text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
              title="Spawn a connected diagram node with an auto-following arrow"
            >
              <Workflow size={13} />
              <span>+ Add Connected Diagram Step</span>
            </button>

            {/* PowerPoint Quick Shape Styles */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Quick Shape Styles
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  {
                    name: 'Outline',
                    bg: 'transparent',
                    border: '#6e56cf',
                    apply: { fillType: 'solid' as const, fillColor: 'transparent', strokeColor: '#6e56cf', strokeWidth: 2.5, shadow: false, glow: false },
                  },
                  {
                    name: 'Iris',
                    bg: '#6e56cf',
                    border: '#4c39a8',
                    apply: { fillType: 'solid' as const, fillColor: '#6e56cf', strokeColor: '#4c39a8', strokeWidth: 2, shadow: true, glow: false },
                  },
                  {
                    name: 'Gradient',
                    bg: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                    border: '#0369a1',
                    apply: { fillType: 'linear-gradient' as const, fillColor: '#0284c7', gradientColor2: '#38bdf8', gradientAngle: 135, strokeColor: '#0369a1', strokeWidth: 1.5, shadow: true, glow: false },
                  },
                  {
                    name: 'Sunset',
                    bg: 'linear-gradient(135deg, #ec4899, #f59e0b)',
                    border: '#be185d',
                    apply: { fillType: 'linear-gradient' as const, fillColor: '#ec4899', gradientColor2: '#f59e0b', gradientAngle: 135, strokeColor: '#be185d', strokeWidth: 1.5, shadow: true, glow: false },
                  },
                  {
                    name: 'Neon Glow',
                    bg: '#0f172a',
                    border: '#38bdf8',
                    apply: { fillType: 'solid' as const, fillColor: '#0f172a', strokeColor: '#38bdf8', strokeWidth: 2, shadow: false, glow: true, glowColor: '#38bdf8', glowSize: 14 },
                  },
                  {
                    name: 'Gold Seal',
                    bg: 'linear-gradient(135deg, #facc15, #b45309)',
                    border: '#92400e',
                    apply: { fillType: 'linear-gradient' as const, fillColor: '#facc15', gradientColor2: '#b45309', gradientAngle: 135, strokeColor: '#92400e', strokeWidth: 2, shadow: true, glow: false },
                  },
                ].map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => updateElement(selectedElement.id, preset.apply)}
                    className="p-1.5 rounded-xl border border-slate-200 hover:border-[#d3c9f9] bg-slate-50/70 flex flex-col items-center gap-1 transition"
                  >
                    <div
                      className="w-full h-4 rounded-md"
                      style={{
                        background: preset.bg,
                        border: `2px solid ${preset.border}`,
                      }}
                    />
                    <span className="text-[9.5px] font-semibold text-slate-700">{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Fill Mode: Solid vs Linear Gradient vs Pattern */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Fill Type
              </label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, { fillType: 'solid' })
                  }
                  className={`py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    ((selectedElement as ShapeElement).fillType || 'solid') === 'solid'
                      ? 'bg-white text-[#5c4bb8] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Solid
                </button>
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, {
                      fillType: 'linear-gradient',
                      gradientColor2:
                        (selectedElement as ShapeElement).gradientColor2 || '#38bdf8',
                    })
                  }
                  className={`py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    (selectedElement as ShapeElement).fillType === 'linear-gradient'
                      ? 'bg-white text-[#5c4bb8] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Gradient
                </button>
                <button
                  onClick={() => {
                    const shape = selectedElement as ShapeElement;
                    updateElement(selectedElement.id, {
                      fillType: 'pattern',
                      patternType:
                        shape.patternType && shape.patternType !== 'none'
                          ? shape.patternType
                          : 'dots',
                      patternColor: shape.patternColor || '#4f46e5',
                      patternBgColor:
                        shape.patternBgColor ||
                        (shape.fillColor && shape.fillColor !== 'transparent'
                          ? shape.fillColor
                          : '#ffffff'),
                      patternScale: shape.patternScale ?? 24,
                      patternOpacity: shape.patternOpacity ?? 0.8,
                    });
                  }}
                  className={`py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    (selectedElement as ShapeElement).fillType === 'pattern'
                      ? 'bg-white text-[#5c4bb8] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pattern
                </button>
              </div>
            </div>

            {/* Fill Color(s) or Pattern Controls */}
            {(selectedElement as ShapeElement).fillType === 'pattern' ? (
              (() => {
                const shape = selectedElement as ShapeElement;
                const patType: BackgroundPatternType =
                  shape.patternType && shape.patternType !== 'none'
                    ? shape.patternType
                    : 'dots';
                const patColor = shape.patternColor ?? '#4f46e5';
                const patBgType = shape.patternBgType ?? 'solid';
                const patBg = shape.patternBgColor ?? '#ffffff';
                const patBg2 = shape.patternBgColor2 ?? '#e0f2fe';
                const patBgAngle = shape.patternBgAngle ?? 135;
                const patScale = shape.patternScale ?? 24;
                const patOpacity = shape.patternOpacity ?? 0.8;

                return (
                  <div className="space-y-2.5">
                    <div>
                      <span className="block text-[10px] font-semibold text-slate-500 mb-1.5">
                        Pattern Style
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {PATTERN_CATALOG.map((pat) => {
                          const isSelected = patType === pat.id;
                          const thumbUri = buildShapePatternDataUri(
                            pat.id,
                            patColor,
                            patBgType === 'gradient' ? 'transparent' : patBg,
                            16,
                            1.5,
                            patOpacity
                          );
                          const gradCss =
                            patBgType === 'gradient'
                              ? buildLinearGradientCss(patBg, patBg2, patBgAngle)
                              : undefined;
                          return (
                            <button
                              key={pat.id}
                              type="button"
                              title={pat.label}
                              onClick={() =>
                                updateElement(selectedElement.id, {
                                  patternType: pat.id,
                                })
                              }
                              className={`h-8 rounded-lg border transition-all overflow-hidden ${
                                isSelected
                                  ? 'border-indigo-600 ring-2 ring-[#6e56cf]/30 scale-[1.03]'
                                  : 'border-slate-200 hover:border-slate-300'
                              }`}
                              style={
                                gradCss && thumbUri
                                  ? {
                                      backgroundImage: `url("${thumbUri}"), ${gradCss}`,
                                      backgroundRepeat: 'repeat, no-repeat',
                                      backgroundSize: '16px 16px, 100% 100%',
                                    }
                                  : {
                                      backgroundImage: thumbUri ? `url("${thumbUri}")` : undefined,
                                      backgroundRepeat: 'repeat',
                                      backgroundSize: '16px 16px',
                                    }
                              }
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Pattern Background Mode: Solid vs Gradient */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-slate-500">
                          Pattern Background
                        </span>
                        <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(selectedElement.id, { patternBgType: 'solid' })
                            }
                            className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold transition ${
                              patBgType === 'solid'
                                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                                : 'text-slate-500'
                            }`}
                          >
                            Solid
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                patternBgType: 'gradient',
                                patternBgColor:
                                  patBg === 'transparent' ? '#fdf2f8' : patBg,
                                patternBgColor2: patBg2,
                              })
                            }
                            className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold transition ${
                              patBgType === 'gradient'
                                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                                : 'text-slate-500'
                            }`}
                          >
                            Gradient
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1.5 rounded-xl border border-slate-200/80">
                          <ColorInput
                            value={patColor}
                            onChange={(e) =>
                              updateElement(selectedElement.id, {
                                patternColor: e.target.value,
                              })
                            }
                            className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                            target="fill"
                            />
                          <span className="text-[10px] font-semibold text-slate-600">
                            Ink
                          </span>
                        </div>
                        {patBgType === 'gradient' ? (
                          <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1.5 rounded-xl border border-slate-200/80">
                            <ColorInput
                              value={patBg === 'transparent' ? '#fdf2f8' : patBg}
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  patternBgColor: e.target.value,
                                })
                              }
                              className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                              title="Gradient Start"
                              target="fill"
                              />
                            <ColorInput
                              value={patBg2}
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  patternBgColor2: e.target.value,
                                })
                              }
                              className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                              title="Gradient End"
                              target="fill"
                              />
                            <span className="text-[9.5px] font-semibold text-slate-600">
                              Grad
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1.5 rounded-xl border border-slate-200/80">
                            <ColorInput
                              value={patBg === 'transparent' ? '#ffffff' : patBg}
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  patternBgColor: e.target.value,
                                })
                              }
                              className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                              target="fill"
                              />
                            <span className="text-[10px] font-semibold text-slate-600">
                              Bg
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateElement(selectedElement.id, {
                                  patternBgColor:
                                    patBg === 'transparent' ? '#ffffff' : 'transparent',
                                })
                              }
                              className={`ml-auto text-[9px] font-semibold px-1.5 py-0.5 rounded ${
                                patBg === 'transparent'
                                  ? 'bg-[#efeafd] text-[#5c4bb8]'
                                  : 'text-slate-400 hover:text-slate-600'
                              }`}
                              title="Toggle transparent background"
                            >
                              {patBg === 'transparent' ? 'None' : 'Clear'}
                            </button>
                          </div>
                        )}
                      </div>

                      {patBgType === 'gradient' && (
                        <div className="grid grid-cols-6 gap-1 pt-0.5">
                          {GRADIENT_SWATCHES.map((sw) => {
                            const isSel = patBg === sw.color1 && patBg2 === sw.color2;
                            return (
                              <button
                                key={sw.id}
                                type="button"
                                title={sw.name}
                                onClick={() =>
                                  updateElement(selectedElement.id, {
                                    patternBgType: 'gradient',
                                    patternBgColor: sw.color1,
                                    patternBgColor2: sw.color2,
                                    patternBgAngle: sw.angle,
                                  })
                                }
                                className={`h-5 rounded-md border transition cursor-pointer ${
                                  isSel
                                    ? 'border-indigo-600 ring-1 ring-[#6e56cf]/40 scale-105'
                                    : 'border-slate-200 hover:scale-105'
                                }`}
                                style={{
                                  backgroundImage: buildLinearGradientCss(sw.color1, sw.color2, sw.angle),
                                }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-1">
                        <span>Pattern Scale</span>
                        <span>{patScale}px</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        value={patScale}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            patternScale: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-1">
                        <span>Pattern Opacity</span>
                        <span>{Math.round(patOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={patOpacity}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            patternOpacity: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                  </div>
                );
              })()
            ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <ColorInput
                  value={(selectedElement as ShapeElement).fillColor}
                  onChange={(e) =>
                    updateElement(selectedElement.id, { fillColor: e.target.value })
                  }
                  className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                  target="fill"
                  />
                <span className="font-mono text-[11px] text-slate-600 font-semibold">
                  {(selectedElement as ShapeElement).fillColor}
                </span>
                {(selectedElement as ShapeElement).fillType === 'linear-gradient' ? (
                  <div className="ml-auto flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">End:</span>
                    <ColorInput
                      value={(selectedElement as ShapeElement).gradientColor2 || '#38bdf8'}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { gradientColor2: e.target.value })
                      }
                      className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                      target="fill"
                      />
                  </div>
                ) : (
                  <button
                    onClick={() =>
                      updateElement(selectedElement.id, { fillColor: 'transparent' })
                    }
                    className="ml-auto text-[11px] font-medium text-[#5c4bb8] hover:underline"
                  >
                    No Fill
                  </button>
                )}
              </div>

              {(selectedElement as ShapeElement).fillType === 'linear-gradient' && (
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-1">
                      <span>Gradient Angle</span>
                      <span>{(selectedElement as ShapeElement).gradientAngle ?? 90}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={(selectedElement as ShapeElement).gradientAngle ?? 90}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          gradientAngle: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#6e56cf] cursor-pointer"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500 font-medium mb-1">
                      Gradient Swatches
                    </span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {GRADIENT_SWATCHES.map((sw) => {
                        const sh = selectedElement as ShapeElement;
                        const isSel =
                          sh.fillColor === sw.color1 && sh.gradientColor2 === sw.color2;
                        return (
                          <button
                            key={sw.id}
                            type="button"
                            title={sw.name}
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                fillType: 'linear-gradient',
                                fillColor: sw.color1,
                                gradientColor2: sw.color2,
                                gradientAngle: sw.angle,
                              })
                            }
                            className={`h-6 rounded-lg border transition cursor-pointer ${
                              isSel
                                ? 'border-indigo-600 ring-2 ring-[#6e56cf]/30 scale-105'
                                : 'border-slate-200 hover:scale-105'
                            }`}
                            style={{
                              backgroundImage: buildLinearGradientCss(sw.color1, sw.color2, sw.angle),
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Corner Radius for Rounded Rect */}
            {(selectedElement as ShapeElement).shapeType === 'rounded-rect' && (
              <div>
                <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-1">
                  <span>Corner Radius</span>
                  <span>{(selectedElement as ShapeElement).cornerRadius ?? 12}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={(selectedElement as ShapeElement).cornerRadius ?? 12}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      cornerRadius: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#6e56cf] cursor-pointer"
                />
              </div>
            )}

            {/* Stroke / Outline & Dash */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Outline
                </label>
                <ColorInput
                  value={(selectedElement as ShapeElement).strokeColor}
                  onChange={(e) =>
                    updateElement(selectedElement.id, { strokeColor: e.target.value })
                  }
                  className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                  target="stroke"
                  />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Width
                </label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  value={(selectedElement as ShapeElement).strokeWidth}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      strokeWidth: Number(e.target.value),
                    })
                  }
                  className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2 py-1 text-xs outline-none focus:bg-white text-center font-medium"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Style
                </label>
                <select
                  value={(selectedElement as ShapeElement).strokeDash || 'solid'}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      strokeDash: e.target.value as 'solid' | 'dashed' | 'dotted',
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-1.5 py-1 text-[11px] outline-none font-medium"
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dash</option>
                  <option value="dotted">Dot</option>
                </select>
              </div>
            </div>

            {/* Drop Shadow Switch */}
            <div
              onClick={() =>
                updateElement(selectedElement.id, {
                  shadow: !(selectedElement as ShapeElement).shadow,
                })
              }
              className="flex items-center justify-between pt-1 cursor-pointer hover:opacity-90"
            >
              <div>
                <span className="font-semibold text-slate-800">Drop Shadow</span>
                <p className="text-[10px] text-slate-400">Soft realistic depth</p>
              </div>
              <div
                className={`fluent-switch ${
                  (selectedElement as ShapeElement).shadow ? 'active' : ''
                }`}
              >
                <div className="fluent-switch-knob" />
              </div>
            </div>

            {/* Outer Glow Switch & Color */}
            <div className="space-y-2 pt-1">
              <div
                onClick={() =>
                  updateElement(selectedElement.id, {
                    glow: !(selectedElement as ShapeElement).glow,
                    glowColor: (selectedElement as ShapeElement).glowColor || '#38bdf8',
                  })
                }
                className="flex items-center justify-between cursor-pointer hover:opacity-90"
              >
                <div>
                  <span className="font-semibold text-slate-800">Outer Glow</span>
                  <p className="text-[10px] text-slate-400">PowerPoint aura effect</p>
                </div>
                <div
                  className={`fluent-switch ${
                    (selectedElement as ShapeElement).glow ? 'active' : ''
                  }`}
                >
                  <div className="fluent-switch-knob" />
                </div>
              </div>

              {(selectedElement as ShapeElement).glow && (
                <div className="flex items-center gap-2 pl-1">
                  <ColorInput
                    value={(selectedElement as ShapeElement).glowColor || '#38bdf8'}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { glowColor: e.target.value })
                    }
                    className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0"
                    target="fill"
                    />
                  <input
                    type="range"
                    min={4}
                    max={30}
                    value={(selectedElement as ShapeElement).glowSize || 12}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { glowSize: Number(e.target.value) })
                    }
                    className="flex-1 accent-[#6e56cf] cursor-pointer"
                  />
                </div>
              )}
            </div>

            {/* Shape Label */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Center Label
              </label>
              <input
                type="text"
                placeholder="Optional text in shape..."
                value={(selectedElement as ShapeElement).label || ''}
                onChange={(e) =>
                  updateElement(selectedElement.id, { label: e.target.value })
                }
                className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:bg-white font-medium"
              />
            </div>
          </InspectorCard>
        )}

        {/* Case 4A: Dedicated Sticker Studio Inspector (Frameless, Shape-Hugging Contour Borders) */}
        {selectedElement &&
          selectedElement.type === 'image' &&
          ((selectedElement as ImageElement).isSticker ||
            (selectedElement as ImageElement).effectPreset === 'sticker') && (() => {
            const stk = selectedElement as ImageElement;
            const outlineW = stk.stickerOutlineWidth ?? 5;
            const outlineC = stk.stickerOutlineColor || '#ffffff';
            const outlineW2 = stk.stickerOutlineWidth2 ?? 0;
            const outlineC2 = stk.stickerOutlineColor2 || '#4f46e5';
            const finish = stk.stickerFinish || 'matte';

            const handleStickerBgRemoval = async () => {
              const source = stk.originalSrc || stk.src;
              if (!source) return;
              setIsRemovingBg(true);
              try {
                const cleaned = await removeImageBackground(source, {
                  mode: bgMode,
                  targetColor: bgTarget,
                  tolerance: bgTolerance,
                  feather: bgFeather,
                });
                updateElement(stk.id, {
                  originalSrc: stk.originalSrc || stk.src,
                  src: cleaned,
                  bgRemoved: true,
                });
              } finally {
                setIsRemovingBg(false);
              }
            };

            return (
              <InspectorCard className="bg-white rounded-2xl border border-amber-200/90 p-3.5 space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between pb-2 border-b border-amber-100">
                  <div className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-500" />
                    <span>Sticker Studio</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(stk.id, {
                        isSticker: false,
                        effectPreset: 'none',
                      })
                    }
                    className="text-[10px] font-semibold text-slate-500 hover:text-[#5c4bb8] underline"
                    title="Switch to rectangular Picture Frame tools"
                  >
                    To Picture
                  </button>
                </div>

                {/* Die-Cut Contour Border (Hugs Shape, No Square Box) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700">
                      Die-Cut Contour Border
                    </label>
                    <span className="text-[10px] font-mono text-amber-700 font-bold">
                      {outlineW}px
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: 'None', w: 0 },
                      { label: 'Thin', w: 3 },
                      { label: 'Classic', w: 6 },
                      { label: 'Bold', w: 10 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => updateElement(stk.id, { stickerOutlineWidth: p.w })}
                        className={`py-1 rounded-lg text-[10px] font-bold border transition ${
                          outlineW === p.w
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    value={outlineW}
                    onChange={(e) =>
                      updateElement(stk.id, { stickerOutlineWidth: Number(e.target.value) })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />

                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <span className="text-[10px] font-semibold text-slate-500">Contour Color</span>
                    <div className="flex items-center gap-1">
                      {['#ffffff', '#fef3c7', '#0f172a', '#f59e0b', '#ec4899', '#38bdf8'].map(
                        (col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => updateElement(stk.id, { stickerOutlineColor: col })}
                            style={{ backgroundColor: col }}
                            className={`w-4 h-4 rounded-full border transition ${
                              outlineC.toLowerCase() === col
                                ? 'ring-2 ring-amber-500 border-slate-700 scale-110'
                                : 'border-slate-300'
                            }`}
                            title={col}
                          />
                        )
                      )}
                      <ColorInput
                        value={outlineC}
                        onChange={(e) =>
                          updateElement(stk.id, { stickerOutlineColor: e.target.value })
                        }
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                        title="Custom Contour Color"
                        target="fill"
                        />
                    </div>
                  </div>
                </div>

                {/* Double Contour Ring */}
                <div className="p-2 rounded-xl bg-amber-50/50 border border-amber-200/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-[10.5px] font-bold text-amber-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={outlineW2 > 0}
                        onChange={(e) =>
                          updateElement(stk.id, {
                            stickerOutlineWidth2: e.target.checked ? 4 : 0,
                          })
                        }
                        className="accent-amber-500 rounded"
                      />
                      <span>Double Contour Ring</span>
                    </label>
                    {outlineW2 > 0 && (
                      <ColorInput
                        value={outlineC2}
                        onChange={(e) =>
                          updateElement(stk.id, { stickerOutlineColor2: e.target.value })
                        }
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                        target="fill"
                        />
                    )}
                  </div>
                  {outlineW2 > 0 && (
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={outlineW2}
                      onChange={(e) =>
                        updateElement(stk.id, { stickerOutlineWidth2: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  )}
                </div>

                {/* Sticker Finish */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-700">
                    Sticker Finish
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'matte', label: 'Matte' },
                        { id: 'glossy', label: 'Glossy' },
                        { id: 'puffy', label: 'Puffy 3D' },
                        { id: 'neon', label: 'Neon' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateElement(stk.id, { stickerFinish: f.id })}
                        className={`py-1 rounded-lg text-[10px] font-bold border transition ${
                          finish === f.id
                            ? 'bg-[#6e56cf] text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-[#efeafd]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  {finish === 'neon' && (
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] font-semibold text-slate-500">Neon Glow</span>
                      <ColorInput
                        value={stk.stickerGlowColor || '#38bdf8'}
                        onChange={(e) =>
                          updateElement(stk.id, { stickerGlowColor: e.target.value })
                        }
                        className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent"
                        target="fill"
                        />
                    </div>
                  )}
                </div>

                {/* Peel / Tilt & Flip */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-700">
                    Peel Angle &amp; Flip
                  </label>
                  <div className="grid grid-cols-5 gap-1">
                    {[-12, -6, 0, 6, 12].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => updateElement(stk.id, { rotation: deg })}
                        className={`py-1 rounded-lg text-[10px] font-bold border transition ${
                          Math.round(stk.rotation || 0) === deg
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => updateElement(stk.id, { flipH: !stk.flipH })}
                      className={`py-1.5 rounded-lg border text-[10.5px] font-semibold flex items-center justify-center gap-1 transition ${
                        stk.flipH
                          ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <FlipHorizontal2 size={12} /> Flip H
                    </button>
                    <button
                      type="button"
                      onClick={() => updateElement(stk.id, { flipV: !stk.flipV })}
                      className={`py-1.5 rounded-lg border text-[10.5px] font-semibold flex items-center justify-center gap-1 transition ${
                        stk.flipV
                          ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <FlipVertical2 size={12} /> Flip V
                    </button>
                  </div>
                </div>

                {/* Recolor SVG Sticker Artwork */}
                {stk.src && isSvgDataUri(stk.src) && (() => {
                  const palette = extractSvgPalette(stk.src);
                  if (palette.length === 0) return null;
                  const stickerBase =
                    stk.originalSrc && isSvgDataUri(stk.originalSrc) ? stk.originalSrc : stk.src;
                  const stickerBackdrop = getBackdropColorUnder(
                    stk,
                    elementsPool,
                    activePage.backgroundColor || '#ffffff'
                  );
                  const stickerTargets = getSmartRecolorTargets(activeBrandKit, stickerBackdrop);
                  const stickerModes: { id: SmartRecolorMode; label: string; swatches: string[] }[] = [
                    {
                      id: 'brand',
                      label: 'Brand',
                      swatches: [stickerTargets.dominant, stickerTargets.secondary, stickerTargets.accent],
                    },
                    { id: 'mono', label: 'Mono', swatches: [stickerTargets.ink] },
                    { id: 'tint', label: 'Soft', swatches: [stickerTargets.dominant] },
                  ];
                  return (
                    <div className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-bold text-amber-950">
                          Recolor Sticker
                        </span>
                        {stk.originalSrc && isSvgDataUri(stk.originalSrc) && (
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(stk.id, {
                                src: stk.originalSrc,
                                originalSrc: undefined,
                              })
                            }
                            className="text-[9.5px] font-bold text-rose-600 hover:underline"
                          >
                            Reset Colors
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {palette.map((col) => (
                          <label
                            key={col}
                            className="relative cursor-pointer"
                            title={`Replace ${col}`}
                          >
                            <span
                              className="block w-5 h-5 rounded-full border border-slate-300 shadow-2xs"
                              style={{ backgroundColor: col }}
                            />
                            <ColorInput
                              value={col}
                              onChange={(e) => {
                                const nextSrc = recolorSvgDataUri(stk.src, { [col]: e.target.value });
                                updateElement(stk.id, {
                                  originalSrc: stk.originalSrc || stk.src,
                                  src: nextSrc,
                                });
                              }}
                              className="sr-only"
                              target="fill"
                              />
                          </label>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {stickerModes.map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => {
                              const next = smartRecolorSvg(
                                stickerBase,
                                activeBrandKit,
                                stickerBackdrop,
                                mode.id
                              );
                              if (!next || next === stk.src) return;
                              updateElement(stk.id, { originalSrc: stickerBase, src: next });
                            }}
                            className="px-1 py-1 rounded-lg bg-white border border-amber-200 hover:bg-amber-100/60 flex flex-col items-center gap-1"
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
                            <span className="text-[9px] font-bold text-slate-700">{mode.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Background Removal for Stickers / Cliparts */}
                {stk.src && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
                        <Eraser size={12} className="text-[#5c4bb8]" />
                        Background Removal
                      </span>
                      {stk.originalSrc && (
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(stk.id, {
                              src: stk.originalSrc,
                              originalSrc: undefined,
                              bgRemoved: false,
                            })
                          }
                          className="text-[9.5px] font-bold text-rose-600 hover:underline"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isRemovingBg}
                      onClick={handleStickerBgRemoval}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-[#6e56cf] hover:bg-[#5c4bb8] disabled:bg-indigo-400 text-white text-[10.5px] font-bold transition"
                    >
                      {isRemovingBg ? 'Removing...' : 'Auto-Remove Background'}
                    </button>
                  </div>
                )}
              </InspectorCard>
            );
          })()}

        {/* Case 4B: Image Properties */}
        {selectedElement &&
          selectedElement.type === 'image' &&
          !(selectedElement as ImageElement).isSticker &&
          (selectedElement as ImageElement).effectPreset !== 'sticker' && (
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

            {/* Replace, Detach, or Clear Picture Placeholder */}
            <div className="space-y-1.5">
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      updateElement(selectedElement.id, {
                        src: event.target?.result as string,
                        originalSrc: undefined,
                        bgRemoved: false,
                        name: file.name.replace(/\.[^.]+$/, '') || selectedElement.name,
                      });
                    };
                    reader.readAsDataURL(file);
                  }
                  e.target.value = '';
                }}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 bg-[#6e56cf] hover:bg-[#5c4bb8] text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 shadow-xs"
              >
                <Upload size={13} />
                <span>
                  {(selectedElement as ImageElement).src
                    ? 'Replace Picture...'
                    : 'Load Photo into Placeholder...'}
                </span>
              </button>
              {/* Only an element that started as a placeholder can be detached *from* one. Keying
                  this on "has a src" offered Detach on every inserted photo and sticker, which read
                  as though the art had been dropped into a plate it was never near. */}
              {selectedImageIsPlaceholder && (selectedElement as ImageElement).src && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => detachImageFromPlaceholder(selectedElement.id)}
                    className="py-1.5 px-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl font-semibold text-[10.5px] flex items-center justify-center gap-1 transition"
                    title="Extract placed image/clipart into an independent element and restore empty placeholder"
                  >
                    <Unlink size={11} />
                    <span>Detach</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, {
                        src: '',
                        originalSrc: undefined,
                        bgRemoved: false,
                        name: 'Picture Placeholder',
                        isPlaceholder: true,
                      })
                    }
                    className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-[10.5px] flex items-center justify-center gap-1 transition"
                  >
                    <span>Clear</span>
                  </button>
                </div>
              )}
            </div>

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

            {/* Background Removal for Cliparts & Photos */}
            {(selectedElement as ImageElement).src && (() => {
              const imgEl = selectedElement as ImageElement;
              const handleBgRemove = async () => {
                const source = imgEl.originalSrc || imgEl.src;
                if (!source) return;
                setIsRemovingBg(true);
                try {
                  const cleaned = await removeImageBackground(source, {
                    mode: bgMode,
                    targetColor: bgTarget,
                    tolerance: bgTolerance,
                    feather: bgFeather,
                  });
                  updateElement(imgEl.id, {
                    originalSrc: imgEl.originalSrc || imgEl.src,
                    src: cleaned,
                    bgRemoved: true,
                    objectFit: 'contain',
                  });
                } finally {
                  setIsRemovingBg(false);
                }
              };

              return (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                      <Eraser size={12} className="text-[#5c4bb8]" />
                      <span>Background Removal</span>
                    </span>
                    {imgEl.originalSrc && (
                      <button
                        type="button"
                        onClick={() =>
                          updateElement(imgEl.id, {
                            src: imgEl.originalSrc,
                            originalSrc: undefined,
                            bgRemoved: false,
                          })
                        }
                        className="text-[10px] font-bold text-rose-600 hover:underline"
                      >
                        Restore Original
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setBgMode('flood')}
                      className={`py-1 rounded-md text-[10px] font-bold transition ${
                        bgMode === 'flood'
                          ? 'bg-white text-[#5c4bb8] shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Auto Edge
                    </button>
                    <button
                      type="button"
                      onClick={() => setBgMode('color-key')}
                      className={`py-1 rounded-md text-[10px] font-bold transition ${
                        bgMode === 'color-key'
                          ? 'bg-white text-[#5c4bb8] shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Color Key (Holes)
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'white', label: 'White' },
                        { id: 'black', label: 'Black' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBgTarget(t.id)}
                        className={`py-1 rounded-lg text-[9.5px] font-bold border transition ${
                          bgTarget === t.id
                            ? 'bg-[#6e56cf] text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[9.5px] text-slate-500">
                        <span>Tolerance</span>
                        <span className="font-mono">{bgTolerance}</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={85}
                        value={bgTolerance}
                        onChange={(e) => setBgTolerance(Number(e.target.value))}
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[9.5px] text-slate-500">
                        <span>Feather</span>
                        <span className="font-mono">{bgFeather}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={3}
                        value={bgFeather}
                        onChange={(e) => setBgFeather(Number(e.target.value))}
                        className="w-full accent-[#6e56cf] cursor-pointer"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isRemovingBg}
                    onClick={handleBgRemove}
                    className="w-full py-1.5 px-3 rounded-lg bg-[#6e56cf] hover:bg-[#5c4bb8] disabled:bg-indigo-400 text-white text-[11px] font-bold transition"
                  >
                    {isRemovingBg ? 'Removing Background...' : 'Remove Background'}
                  </button>
                </div>
              );
            })()}

            {/* Plain outline: 0px means no frame (the default for inserted art) */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-500">
                Outline ({(selectedElement as ImageElement).borderWidth ?? 0}px)
              </label>
              <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                <ColorInput
                  className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer p-0"
                  value={(selectedElement as ImageElement).borderColor || '#cbd5e1'}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      borderColor: e.target.value,
                      borderWidth: (selectedElement as ImageElement).borderWidth || 1,
                    })
                  }
                  target="stroke"
                />
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={(selectedElement as ImageElement).borderWidth ?? 0}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      borderWidth: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="flex-1 accent-[#6e56cf] cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => updateElement(selectedElement.id, { borderWidth: 0 })}
                  className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 px-1.5 whitespace-nowrap"
                  title="Remove outline"
                >
                  None
                </button>
              </div>
            </div>

            {/* BorderArt (Customizable Collage Frames) */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-500">
                BorderArt Decorative Frame
              </label>
              <select
                className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:bg-white font-medium cursor-pointer"
                value={(selectedElement as ImageElement).borderArt || 'none'}
                onChange={(e) => {
                  const style = e.target.value as BorderArtStyle;
                  const def = BORDER_ART_OPTIONS.find((b) => b.id === style);
                  updateElement(selectedElement.id, {
                    borderArt: style,
                    borderArtColor: def?.defaultColor || (selectedElement as ImageElement).borderArtColor,
                    borderArtColor2: def?.defaultColor2 || (selectedElement as ImageElement).borderArtColor2,
                    borderArtPadding: def?.defaultPadding ?? 6,
                  });
                }}
              >
                {BORDER_ART_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>

              {(selectedElement as ImageElement).borderArt &&
                (selectedElement as ImageElement).borderArt !== 'none' && (() => {
                  const imgEl = selectedElement as ImageElement;
                  return (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-200">
                          <ColorInput
                            value={imgEl.borderArtColor || '#ffffff'}
                            onChange={(e) =>
                              updateElement(imgEl.id, { borderArtColor: e.target.value })
                            }
                            className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                            target="fill"
                            />
                          <span className="text-[10px] text-slate-600 font-semibold">Frame</span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-200">
                          <ColorInput
                            value={imgEl.borderArtColor2 || '#4f46e5'}
                            onChange={(e) =>
                              updateElement(imgEl.id, { borderArtColor2: e.target.value })
                            }
                            className="w-5 h-5 rounded-full border border-slate-200 cursor-pointer p-0"
                            target="fill"
                            />
                          <span className="text-[10px] text-slate-600 font-semibold">Accent</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[9.5px] text-slate-500">
                            <span>Thickness</span>
                            <span>{imgEl.borderArtWidth ?? 4}px</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={16}
                            value={imgEl.borderArtWidth ?? 4}
                            onChange={(e) =>
                              updateElement(imgEl.id, { borderArtWidth: Number(e.target.value) })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[9.5px] text-slate-500">
                            <span>Mat Pad</span>
                            <span>{imgEl.borderArtPadding ?? 6}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={28}
                            value={imgEl.borderArtPadding ?? 6}
                            onChange={(e) =>
                              updateElement(imgEl.id, { borderArtPadding: Number(e.target.value) })
                            }
                            className="w-full accent-[#6e56cf] cursor-pointer"
                          />
                        </div>
                      </div>
                      {imgEl.borderArt === 'polaroid' && (
                        <input
                          type="text"
                          value={imgEl.borderArtCaption || ''}
                          onChange={(e) =>
                            updateElement(imgEl.id, { borderArtCaption: e.target.value })
                          }
                          placeholder="Polaroid caption..."
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] outline-none focus:border-[#d3c9f9]"
                        />
                      )}
                    </div>
                  );
                })()}
            </div>

            {/* Aspect Ratio Size Crop */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-500">
                Crop to Aspect Ratio
              </label>
              <div className="grid grid-cols-3 gap-1">
                {CROP_RATIO_PRESETS.map((cr) => (
                  <button
                    key={cr.id}
                    type="button"
                    onClick={() =>
                      updateElement(
                        selectedElement.id,
                        computeAspectCropUpdates(
                          selectedElement as ImageElement,
                          cr.ratio,
                          activePage.width,
                          activePage.height
                        )
                      )
                    }
                    className="py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[10px] font-bold transition"
                  >
                    {cr.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mask Shape */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Crop to Shape
              </label>
              <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                {(
                  ['none', 'rounded', 'circle', 'star', 'diamond', 'hexagon', 'triangle', 'heart'] as const
                ).map((mask) => (
                  <button
                    key={mask}
                    onClick={() =>
                      updateElement(selectedElement.id, {
                        maskShape: mask,
                        // a preset replaces any custom shape clip
                        clipPathD: undefined,
                        clipBaseWidth: undefined,
                        clipBaseHeight: undefined,
                      })
                    }
                    className={`py-1 rounded-lg text-[10px] font-semibold capitalize transition-all ${
                      ((selectedElement as ImageElement).maskShape || 'none') === mask
                        ? 'bg-white text-[#5c4bb8] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mask}
                  </button>
                ))}
              </div>
              {((selectedElement as ImageElement).maskShape &&
                (selectedElement as ImageElement).maskShape !== 'none') ||
              (selectedElement as ImageElement).clipPathD ? (
                <p className="text-[9.5px] text-slate-400 leading-tight mt-1.5 px-1">
                  Double-click the image to slide the photo inside the frame; click outside to
                  crop it back.
                </p>
              ) : null}
              {Boolean((selectedElement as ImageElement).clipPathD) && (
                <div className="flex items-center justify-between mt-1.5 px-1">
                  <span className="text-[10px] font-semibold text-[#5c4bb8] flex items-center gap-1">
                    <Scissors size={11} /> Clipped to a custom shape
                  </span>
                  <button
                    onClick={() =>
                      updateElement(selectedElement.id, {
                        clipPathD: undefined,
                        clipBaseWidth: undefined,
                        clipBaseHeight: undefined,
                      })
                    }
                    className="text-[10px] font-bold text-slate-500 hover:text-rose-600"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* Frame Fit, Zoom & Pan */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 font-bold text-[11px]">Crop & Frame Fit</label>
                <button
                  onClick={() => {
                    const imgEl = selectedElement as ImageElement;
                    const baseReset = {
                      imageScale: 1,
                      panX: 0,
                      panY: 0,
                      objectFit: 'cover' as const,
                      imageRotation: 0 as const,
                      flipH: false,
                    };
                    if (!imgEl.src) {
                      updateElement(selectedElement.id, baseReset);
                      return;
                    }
                    const probe = new Image();
                    probe.onload = () => {
                      const nw = probe.naturalWidth || imgEl.width;
                      const nh = probe.naturalHeight || imgEl.height;
                      const maxW = Math.max(200, activePage.width - 48);
                      const maxH = Math.max(200, activePage.height - 48);
                      const fitScale = Math.min(1, maxW / nw, maxH / nh);
                      updateElement(selectedElement.id, {
                        ...baseReset,
                        width: Math.max(24, Math.round(nw * fitScale)),
                        height: Math.max(24, Math.round(nh * fitScale)),
                      });
                    };
                    probe.onerror = () => updateElement(selectedElement.id, baseReset);
                    probe.src = imgEl.src;
                  }}
                  className="text-[10px] text-[#5c4bb8] hover:underline flex items-center gap-0.5 cursor-pointer"
                  title="Reset crop, pan, rotation, and restore original image size/proportions"
                >
                  <RotateCcw size={10} /> Reset
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                {(['cover', 'contain', 'fill'] as const).map((fit) => (
                  <button
                    key={fit}
                    onClick={() => updateElement(selectedElement.id, { objectFit: fit })}
                    className={`py-1 rounded-lg text-[10px] font-semibold capitalize transition-all ${
                      imageFit(selectedElement as ImageElement) === fit
                        ? 'bg-white text-[#5c4bb8] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {fit}
                  </button>
                ))}
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                  <span>Image Zoom</span>
                  <span>{((selectedElement as ImageElement).imageScale ?? 1).toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={250}
                  value={Math.round(((selectedElement as ImageElement).imageScale ?? 1) * 100)}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      imageScale: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#6e56cf] cursor-pointer"
                />
              </div>
              <PanAxes
                element={selectedElement as ImageElement}
                onChange={(patch) => updateElement(selectedElement.id, patch)}
              />
            </div>

            {/* Filter & Stylized Effect Presets */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <label className="block text-slate-700 font-bold text-[11px]">
                Style &amp; Filter Presets
              </label>
              <div className="grid grid-cols-3 gap-1">
                {FILTER_EFFECT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => updateElement(selectedElement.id, preset.vals)}
                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-semibold transition truncate ${
                      preset.vals.effectPreset &&
                      preset.vals.effectPreset !== 'none' &&
                      (selectedElement as ImageElement).effectPreset === preset.vals.effectPreset
                        ? 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8] shadow-2xs'
                        : 'border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8]'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Image Adjustments */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="block text-slate-700 font-bold text-[11px]">
                Color & Tone Adjustments
              </label>
              {[
                { label: 'Brightness', key: 'brightness', min: 30, max: 180, def: 100, unit: '%' },
                { label: 'Contrast', key: 'contrast', min: 30, max: 180, def: 100, unit: '%' },
                { label: 'Saturation', key: 'saturate', min: 0, max: 200, def: 100, unit: '%' },
                { label: 'Grayscale', key: 'grayscale', min: 0, max: 100, def: 0, unit: '%' },
                { label: 'Sepia', key: 'sepia', min: 0, max: 100, def: 0, unit: '%' },
                { label: 'Blur', key: 'blur', min: 0, max: 10, def: 0, unit: 'px' },
                { label: 'Hue Shift', key: 'hueRotate', min: 0, max: 360, def: 0, unit: 'Â°' },
              ].map((slider) => {
                const val =
                  ((selectedElement as ImageElement)[slider.key as keyof ImageElement] as number | undefined) ??
                  slider.def;
                return (
                  <div key={slider.key}>
                    <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-0.5">
                      <span>{slider.label}</span>
                      <span>
                        {val}
                        {slider.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      value={val}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          [slider.key]: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#6e56cf] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>

            {/* Image Drop Shadow Switch */}
            <div
              onClick={() =>
                updateElement(selectedElement.id, {
                  shadow: !(selectedElement as ImageElement).shadow,
                })
              }
              className="flex items-center justify-between pt-1 cursor-pointer hover:opacity-90"
            >
              <div>
                <span className="font-semibold text-slate-800">Drop Shadow</span>
                <p className="text-[10px] text-slate-400">Elevate image off page</p>
              </div>
              <div
                className={`fluent-switch ${
                  (selectedElement as ImageElement).shadow ? 'active' : ''
                }`}
              >
                <div className="fluent-switch-knob" />
              </div>
            </div>
          </InspectorCard>
        )}

        {/* Case 5: Table Properties & Themes */}
        {selectedElement && selectedElement.type === 'table' && (
          <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3.5 shadow-2xs">
            <div className="font-bold text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
              <TableIcon size={14} className="text-[#5c4bb8]" />
              <span>Table Design & Themes</span>
            </div>

            {/* Table Theme Swatches */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Table Themes
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {TABLE_THEMES.map((theme) => {
                  const isActive = (selectedElement as TableElement).themeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      onClick={() =>
                        updateElement(selectedElement.id, {
                          themeId: theme.id,
                          headerBg: theme.headerBg,
                          headerColor: theme.headerColor,
                          cellBg: theme.cellBg,
                          altRowBg: theme.altRowBg,
                          cellColor: theme.cellColor,
                          borderColor: theme.borderColor,
                          borderWidth: theme.borderWidth,
                          bandedRows: true,
                          showHeaderRow: true,
                        })
                      }
                      className={`p-1.5 rounded-xl border text-left transition-all hover:scale-[1.02] ${
                        isActive
                          ? 'border-indigo-600 ring-2 ring-[#6e56cf]/30 bg-[#efeafd]'
                          : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
                      }`}
                    >
                      <div className="w-full h-5 rounded-md overflow-hidden border border-slate-200/70 flex flex-col mb-1">
                        <div className="h-2 w-full" style={{ backgroundColor: theme.headerBg }} />
                        <div className="h-1.5 w-full" style={{ backgroundColor: theme.cellBg }} />
                        <div className="h-1.5 w-full" style={{ backgroundColor: theme.altRowBg }} />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-700 truncate block">
                        {theme.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Header Row & Banded Rows Toggles */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div
                onClick={() =>
                  updateElement(selectedElement.id, {
                    showHeaderRow: (selectedElement as TableElement).showHeaderRow === false,
                  })
                }
                className="flex items-center justify-between cursor-pointer"
              >
                <span className="text-[11px] font-semibold text-slate-700">Header Row</span>
                <div
                  className={`fluent-switch ${
                    (selectedElement as TableElement).showHeaderRow !== false ? 'active' : ''
                  }`}
                >
                  <div className="fluent-switch-knob" />
                </div>
              </div>

              <div
                onClick={() =>
                  updateElement(selectedElement.id, {
                    bandedRows: (selectedElement as TableElement).bandedRows === false,
                  })
                }
                className="flex items-center justify-between cursor-pointer"
              >
                <span className="text-[11px] font-semibold text-slate-700">Banded Rows</span>
                <div
                  className={`fluent-switch ${
                    (selectedElement as TableElement).bandedRows !== false ? 'active' : ''
                  }`}
                >
                  <div className="fluent-switch-knob" />
                </div>
              </div>
            </div>

            {/* Add / Remove Rows & Columns */}
            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  const tbl = selectedElement as TableElement;
                  const newRow = Array.from({ length: tbl.cols }, (_, c) => `Data ${tbl.rows},${c + 1}`);
                  updateElement(tbl.id, {
                    rows: tbl.rows + 1,
                    data: [...tbl.data, newRow],
                    height: tbl.height + 36,
                  });
                }}
                className="py-1 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-[10px] font-semibold transition"
              >
                + Add Row
              </button>
              <button
                onClick={() => {
                  const tbl = selectedElement as TableElement;
                  const newData = tbl.data.map((r, idx) => [
                    ...r,
                    idx === 0 ? `Header ${tbl.cols + 1}` : `Data ${idx},${tbl.cols + 1}`,
                  ]);
                  updateElement(tbl.id, {
                    cols: tbl.cols + 1,
                    data: newData,
                  });
                }}
                className="py-1 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:text-[#5c4bb8] text-[10px] font-semibold transition"
              >
                + Add Col
              </button>
            </div>

            {/* Custom Colors & Border */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Header Fill
                </label>
                <ColorInput
                  value={(selectedElement as TableElement).headerBg}
                  onChange={(e) =>
                    updateElement(selectedElement.id, { headerBg: e.target.value })
                  }
                  className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                  target="background"
                  />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Alt Row Fill
                </label>
                <ColorInput
                  value={(selectedElement as TableElement).altRowBg || '#f1f5f9'}
                  onChange={(e) =>
                    updateElement(selectedElement.id, { altRowBg: e.target.value })
                  }
                  className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                  target="background"
                  />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Table Border
              </label>
              <div className="flex items-center gap-2">
                <ColorInput
                  value={(selectedElement as TableElement).borderColor}
                  onChange={(e) =>
                    updateElement(selectedElement.id, { borderColor: e.target.value })
                  }
                  className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                  target="stroke"
                  />
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={(selectedElement as TableElement).borderWidth}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      borderWidth: Number(e.target.value),
                    })
                  }
                  className="w-14 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1 text-xs outline-none text-center font-medium"
                />
                <span className="text-slate-400 text-[11px]">px</span>
              </div>
            </div>
          </InspectorCard>
        )}

        {/* Case 6: QR Code Properties */}
        {selectedElement && selectedElement.type === 'qr' && (() => {
          const qrEl = selectedElement as QRElement;
          const isHttpLink = /^https?:\/\//i.test(qrEl.value.trim());

          return (
            <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-3.5 shadow-2xs">
              <div className="font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <QrCode size={14} className="text-[#5c4bb8]" />
                  <span>QR Code Generator</span>
                </div>
                {isHttpLink && (
                  <a
                    href={qrEl.value.trim()}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] font-bold text-[#5c4bb8] hover:underline"
                  >
                    Test Link â†—
                  </a>
                )}
              </div>

              {/* Quick Format Presets */}
              <div className="grid grid-cols-4 gap-1">
                {[
                  { label: 'URL', val: 'https://example.com' },
                  { label: 'Wi-Fi', val: 'WIFI:T:WPA;S:GuestWiFi;P:password;;' },
                  { label: 'Email', val: 'mailto:hello@example.com' },
                  { label: 'Phone', val: 'tel:+15551234567' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateElement(qrEl.id, { value: preset.val })}
                    className="py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#efeafd] hover:border-[#d3c9f9] hover:text-[#5c4bb8] text-[10px] font-semibold transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  URL or Text Content
                </label>
                <textarea
                  rows={3}
                  value={qrEl.value}
                  onChange={(e) =>
                    updateElement(qrEl.id, { value: e.target.value })
                  }
                  placeholder="https://example.com"
                  className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/20 focus:border-[#b3a4f2] font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                    Foreground
                  </label>
                  <ColorInput
                    value={qrEl.fgColor}
                    onChange={(e) =>
                      updateElement(qrEl.id, { fgColor: e.target.value })
                    }
                    className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                    target="fill"
                    />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                    Background
                  </label>
                  <ColorInput
                    value={qrEl.bgColor}
                    onChange={(e) =>
                      updateElement(qrEl.id, { bgColor: e.target.value })
                    }
                    className="w-7 h-7 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 shadow-2xs"
                    target="fill"
                    />
                </div>
              </div>
            </InspectorCard>
          );
        })()}

        {/* Selected Geometry, Opacity, Rotation & Lock */}
        {selectedElement && (
          <InspectorCard className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-slate-700 text-[11px]">Transform & Opacity</div>
              <button
                onClick={() => toggleElementLock(selectedElement.id)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition ${
                  selectedElement.locked
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {selectedElement.locked ? <Lock size={10} /> : <Unlock size={10} />}
                <span>{selectedElement.locked ? 'Locked' : 'Lock'}</span>
              </button>
            </div>

            {/* Any element can be clipped to a shape; shapes show this in their own card */}
            {selectedElement.type !== 'shape' && Boolean(selectedElement.clipPathD) && (
              <div className="flex items-center justify-between bg-[#efeafd] border border-[#d3c9f9] rounded-xl px-2 py-1.5">
                <span className="text-[10px] font-semibold text-[#5c4bb8] flex items-center gap-1">
                  <Scissors size={11} /> Clipped to a shape
                </span>
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, {
                      clipPathD: undefined,
                      clipBaseWidth: undefined,
                      clipBaseHeight: undefined,
                    })
                  }
                  className="text-[10px] font-bold text-[#5c4bb8] hover:text-rose-600"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Opacity Slider */}
            <div>
              <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-1">
                <span>Opacity</span>
                <span>{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round((selectedElement.opacity ?? 1) * 100)}
                onChange={(e) =>
                  updateElement(selectedElement.id, {
                    opacity: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[#6e56cf] cursor-pointer"
              />
            </div>

            {/* Rotation & Flip Controls */}
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-medium">Rotation & Flip</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, { flipH: !selectedElement.flipH })
                  }
                  className={`p-1 rounded-lg border transition ${
                    selectedElement.flipH
                      ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Flip Horizontal"
                >
                  <FlipHorizontal2 size={13} />
                </button>
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, { flipV: !selectedElement.flipV })
                  }
                  className={`p-1 rounded-lg border transition ${
                    selectedElement.flipV
                      ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Flip Vertical"
                >
                  <FlipVertical2 size={13} />
                </button>
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={Math.round(selectedElement.rotation)}
                  onChange={(e) =>
                    updateElement(selectedElement.id, {
                      rotation: Number(e.target.value) % 360,
                    })
                  }
                  className="w-14 bg-slate-50 border border-slate-200 rounded-xl px-1.5 py-1 text-xs outline-none text-center font-mono font-bold"
                />
              </div>
            </div>

            {/* Blend Mode */}
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-medium">Blend Mode</span>
              <select
                value={selectedElement.blendMode || 'normal'}
                onChange={(e) =>
                  updateElement(selectedElement.id, {
                    blendMode: e.target.value as
                      | 'normal'
                      | 'multiply'
                      | 'screen'
                      | 'overlay'
                      | 'darken',
                  })
                }
                className="bg-slate-50 border border-slate-200 rounded-xl px-2 py-1 text-[11px] outline-none font-medium capitalize"
              >
                <option value="normal">Normal</option>
                <option value="multiply">Multiply</option>
                <option value="screen">Screen</option>
                <option value="overlay">Overlay</option>
                <option value="darken">Darken</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-100">
              <div className="bg-slate-50 px-2 py-1 rounded-lg">
                <span className="text-slate-400">X:</span>{' '}
                <span className="font-mono font-bold text-slate-700">{Math.round(selectedElement.x)}px</span>
              </div>
              <div className="bg-slate-50 px-2 py-1 rounded-lg">
                <span className="text-slate-400">Y:</span>{' '}
                <span className="font-mono font-bold text-slate-700">{Math.round(selectedElement.y)}px</span>
              </div>
              <div className="bg-slate-50 px-2 py-1 rounded-lg">
                <span className="text-slate-400">W:</span>{' '}
                <span className="font-mono font-bold text-slate-700">{Math.round(selectedElement.width)}px</span>
              </div>
              <div className="bg-slate-50 px-2 py-1 rounded-lg">
                <span className="text-slate-400">H:</span>{' '}
                <span className="font-mono font-bold text-slate-700">{Math.round(selectedElement.height)}px</span>
              </div>
            </div>
          </InspectorCard>
        )}
      </div>
      )}
    </div>
  );
};
