import React, { useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { CollageActionBar } from '../canvas/CollageActionBar';
import { TextActionBar } from '../canvas/TextActionBar';
import { WordArtActionBar } from '../canvas/WordArtActionBar';
import { useCollageSelection } from '../../hooks/useCollageSelection';
import { removeImageBackground } from '../../utils/bgRemoval';
import type { ImageElement, ShapeElement, TableElement, QRElement } from '../../types/publisher';
import { canSwapPictures, pictureContents } from '../../utils/swapPictureContents';
import { TABLE_THEMES } from '../../constants/tableThemes';
import {
  revealDrawerCard,
  CORNERS_CARD,
  SHAPE_EFFECTS_CARD,
  STICKER_BACKGROUND_CARD,
  STICKER_CARD,
  TEXT_EFFECTS_CARD,
} from '../../utils/revealDrawerCard';
import { isStickerImage } from '../../utils/stickerStyle';
import {
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  BringToFront,
  SendToBack,
  Copy,
  Trash2,
  Lock,
  Unlock,
  CaretsToAxisDashedHorizontal,
  CaretsToAxisDashedVertical,
  Sparkles,
  Group,
  Ungroup,
  Combine,
  Crop,
  RotateCw,
  RotateCcw,
  Sticker,
  Eraser,
  ImagePlus,
  Images,
  Loader2,
  Plus,
  Minus,
  Rows3,
  Columns3,
  QrCode,
  ArrowLeftRight,
  PaintRoller,
} from 'lucide-react';


export const DesignerContextBar: React.FC = () => {
  const {
    activePage,
    selectedElementIds,
    isRightPanelOpen,
    setIsRightPanelOpen,
    openColourControl,
    closeColourControl,
    closeTextControl,
    closeCollageControl,
    setRightPanelTab,
    requestStudioPanel,
    updateElement,
    updateSelectedElements,
    alignSelected,
    distributeSelected,
    bringToFront,
    sendToBack,
    bringForward,
    sendBackward,
    groupSelected,
    ungroupSelected,
    mergeSelectedShapes,
    duplicateSelectedElements,
    deleteSelectedElements,
    toggleElementLock,
    swapPictureContents,
    formatPainterStyle,
    startFormatPainter,
    clearFormatPainter,
  } = usePublisher();

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [removingBg, setRemovingBg] = useState(false);
  const [showQrEditor, setShowQrEditor] = useState(false);

  const selectedElements = activePage.elements.filter((el) =>
    selectedElementIds.includes(el.id)
  );
  const collageSelection = useCollageSelection();

  if (selectedElements.length === 0) return null;

  // One collage, one bar — the same component Publisher mode uses.
  if (collageSelection) return <CollageActionBar />;

  const primary = selectedElements[0];

  /**
   * One WordArt box, one bar.
   *
   * It replaces the generic text bar rather than sitting beside it: a headline wearing a 3D gold
   * extrusion does not need Bold and Underline, and the two rows of pills would say the same thing in
   * two vocabularies. The bar it swaps in owns the direct actions and hands the rest to the rail — the
   * bar itself never opens the rail; *selection* does, in `DesignerToolRail` (`docs/wordart-custom.md`).
   */
  if (selectedElements.length === 1 && primary?.type === 'text' && primary.isWordArt) {
    return <WordArtActionBar element={primary} />;
  }

  const isSingleShape = selectedElements.length === 1 && primary?.type === 'shape';
  const isSingleText = selectedElements.length === 1 && primary?.type === 'text';
  const isSingleImage = selectedElements.length === 1 && primary?.type === 'image';
  const isSingleTable = selectedElements.length === 1 && primary?.type === 'table';
  const isSingleQr = selectedElements.length === 1 && primary?.type === 'qr';
  // A sticker is an image too, but its tools are a panel of their own. `isStickerImage` is the renderers' test, so
  // the bar, the drawer and the canvas agree on what is one: a picture given the Sticker look is painted as a
  // sticker, and used to be handed the Picture panel by a bar that only knew the `isSticker` flag.
  const isSingleSticker = isSingleImage && isStickerImage(primary as ImageElement);
  const isPicturePanelImage = isSingleImage && !isSingleSticker;
  const isImageBatch = selectedElements.length >= 2 && selectedElements.every((el) => el.type === 'image');
  /**
   * Exactly two pictures, both swappable — the only shape "swap" means anything for.
   *
   * Three is not offered rather than offered-and-partial: a button that silently ignores the third picture is
   * worse than no button. Two pictures *and nothing else*: a picture and a sticker have different models (a
   * sticker carries a finish, a glow and outlines) and swapping a photograph into that frame would paint it with
   * a puffy border, so the pair is pictures only.
   */
  const swapPair =
    selectedElements.length === 2 && canSwapPictures(selectedElements as ImageElement[])
      ? (selectedElements as ImageElement[])
      : null;
  const openPicturePanel = () => requestStudioPanel('edit');
  const hasMulti = selectedElements.length >= 2;
  const allShapes = hasMulti && selectedElements.every((el) => el.type === 'shape');
  const hasGroup = selectedElements.some((el) => Boolean(el.groupId));
  const anyLocked = selectedElements.some((el) => Boolean(el.locked));

  const iconBtn = (active = false) =>
    `min-w-[36px] min-h-[36px] p-2 rounded-[10px] flex items-center justify-center transition cursor-pointer active:scale-95 touch-manipulation ${
      active
        ? 'bg-[#efeafd] text-[#5c4bb8]'
        : 'text-[#4a5661] hover:text-[#161a22] hover:bg-[#f4f2ff]'
    }`;

  const labeledBtn = (active = false) =>
    `min-h-[36px] px-3 py-1.5 rounded-[10px] flex items-center gap-1.5 text-xs font-medium transition cursor-pointer active:scale-95 whitespace-nowrap touch-manipulation ${
      active
        ? 'bg-[#efeafd] text-[#5c4bb8]'
        : 'text-[#161a22] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
    }`;

  const openInspector = () => {
    setRightPanelTab('inspector');
    setIsRightPanelOpen(true);
  };

  const toggleEffectsInspector = () => {
    setRightPanelTab('inspector');
    setIsRightPanelOpen(!isRightPanelOpen);
  };

  /**
   * A shape's or a text box's effects are in the Edit drawer — the Inspector's shape card is deleted, and so is
   * the text card's Effects tab, so opening the Inspector for either would land on nothing it came for. The way
   * pictures are handed to the Picture panel, a shape and a text box are handed to their own panels, and the
   * drawer is scrolled to the Effects card because a button with that name that stops at the top of a long
   * panel has not done what it said.
   *
   * A nested pane (Smart Colour, text, collage) stands in for the Edit pane while it is open, so it is closed
   * first: otherwise the click would ask for a panel that is hidden behind the one that is showing.
   */
  const openDrawerEffects = (card: string) => {
    closeColourControl();
    closeTextControl();
    closeCollageControl();
    requestStudioPanel('edit');
    revealDrawerCard(card);
  };
  const openShapeEffects = () => openDrawerEffects(SHAPE_EFFECTS_CARD);
  const openCorners = () => openDrawerEffects(CORNERS_CARD);
  const openTextEffects = () => openDrawerEffects(TEXT_EFFECTS_CARD);
  /** A sticker's controls are one panel, so its button lands on the panel's first card rather than on an "Effects" one. */
  const openStickerPanel = () => openDrawerEffects(STICKER_CARD);
  /** Where the Effects button goes. A multi-selection, a table and a QR code still use the Inspector's common block. */
  const effectsInDrawer = isSingleShape || isSingleText;

  const handleReplaceImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isSingleImage) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateElement(primary.id, { src: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveBg = async () => {
    if (!isSingleImage || removingBg) return;
    const imgEl = primary as ImageElement;
    if (!imgEl.src) return;
    setRemovingBg(true);
    try {
      const cleaned = await removeImageBackground(imgEl.src);
      updateElement(primary.id, {
        originalSrc: imgEl.originalSrc || imgEl.src,
        src: cleaned,
        bgRemoved: true,
        objectFit: 'contain',
      });
    } catch {
      // The fallback is "where the fuller tools are": Sticker panel for stickers, Picture panel for photos.
      if (isStickerImage(imgEl)) openDrawerEffects(STICKER_BACKGROUND_CARD);
      else openPicturePanel();
    } finally {
      setRemovingBg(false);
    }
  };

  /**
   * Show the swap without doing it.
   *
   * The page paints each picture from `element.src`, so the preview is exactly the two `src` attributes the
   * commit would write — swapped in the DOM, then written back. The truth lives in the saved values rather than
   * in the document, so an interrupted hover (a re-render, a pointer lost off the bar) cannot leave a half-swap
   * behind: the next render puts the real values back regardless.
   */
  const previewSwap = (pair: ImageElement[], on: boolean) => {
    const [a, b] = pair;
    const nodes: Array<[ImageElement, string | undefined]> = [
      [a, on ? b.src : a.src],
      [b, on ? a.src : b.src],
    ];
    for (const [element, src] of nodes) {
      const img = document
        .getElementById(`element-${element.id}`)
        ?.querySelector('img');
      if (img && src) img.src = src;
      // `alt` travels with the picture, so the preview describes the right picture too.
      const contents = on ? pictureContents(element === a ? b : a) : pictureContents(element);
      if (img && contents.alt !== undefined) img.alt = contents.alt;
    }
  };

  return (
    <div className="pointer-events-auto max-w-[96%] min-h-[46px] bg-white/95 backdrop-blur-md border border-[#e5e9ee] rounded-2xl shadow-[0_8px_28px_rgba(22,26,34,0.10)] px-2.5 py-1 flex items-center gap-1 overflow-x-auto select-none touch-manipulation">
      {/* Text formatting: one shared bar, in both workspaces. It shows itself only when
          every selected element is text, so this needs no condition of its own. */}
      <TextActionBar />

      {/* Single Image Controls (Microsoft Designer Image Pill Style) */}
      {isSingleImage && (
        <>
          {/* Framing & transform (icon-only with hover tooltips) */}
          <button
            type="button"
            onClick={openPicturePanel}
            className={iconBtn()}
            aria-label="Crop & framing"
            title="Crop & framing (Edit panel)"
          >
            <Crop size={15} />
          </button>
          <button
            type="button"
            onClick={() => updateElement(primary.id, { rotation: ((primary.rotation || 0) + 90) % 360 })}
            className={iconBtn()}
            aria-label="Rotate 90°"
            title="Rotate 90° clockwise"
          >
            <RotateCw size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              const imgEl = primary as ImageElement;
              updateElement(primary.id, {
                ...(imgEl.originalSrc
                  ? { src: imgEl.originalSrc, originalSrc: undefined, bgRemoved: false }
                  : {}),
                brightness: 100,
                contrast: 100,
                saturate: 100,
                grayscale: 0,
                sepia: 0,
                blur: 0,
                hueRotate: 0,
                invert: 0,
                effectPreset: 'none',
                duotoneOn: false,
                halftone: 0,
                posterize: 0,
                vignette: 0,
                imageScale: 1,
                panX: 0,
                panY: 0,
                imageRotation: 0,
                rotation: 0,
                flipH: false,
                flipV: false,
              });
            }}
            className={iconBtn()}
            aria-label="Reset image"
            title="Reset image (tones, crop, rotation & background)"
          >
            <RotateCcw size={15} />
          </button>
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5 flex-shrink-0" />
          {/* Edit, cutout & replace */}
          <button
            type="button"
            onClick={isPicturePanelImage ? openPicturePanel : openStickerPanel}
            className={iconBtn(false)}
            aria-label={isPicturePanelImage ? 'Picture adjustments' : 'Sticker options'}
            title={
              isPicturePanelImage
                ? 'Picture adjustments (Edit panel)'
                : 'Sticker — outline, finish, colours and background'
            }
          >
            {isPicturePanelImage ? <Images size={15} /> : <Sticker size={15} />}
          </button>
          <button
            type="button"
            onClick={handleRemoveBg}
            disabled={removingBg}
            className={iconBtn(false)}
            aria-label={removingBg ? 'Removing background' : 'Remove background'}
            title={removingBg ? 'Removing background…' : 'Remove background'}
          >
            {removingBg ? <Loader2 size={15} className="animate-spin" /> : <Eraser size={15} />}
          </button>
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/*"
            onChange={handleReplaceImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => replaceInputRef.current?.click()}
            className={iconBtn()}
            aria-label="Replace image"
            title="Replace image"
          >
            <ImagePlus size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              const modes: NonNullable<ImageElement['objectFit']>[] = ['cover', 'contain', 'fill'];
              const current = (primary as ImageElement).objectFit || 'cover';
              updateElement(primary.id, { objectFit: modes[(modes.indexOf(current) + 1) % modes.length] });
            }}
            className={labeledBtn()}
            title={`Image fit: ${(primary as ImageElement).objectFit || 'cover'} — click to cycle`}
          >
            <span>Fit: {(primary as ImageElement).objectFit || 'cover'}</span>
          </button>
          <label className="flex items-center gap-1.5 px-2 text-[10px] text-[#9aa4af] whitespace-nowrap" title="Image opacity">
            <span>Opacity</span>
            <input
              type="range"
              min="20"
              max="100"
              step="5"
              value={Math.round((primary.opacity ?? 1) * 100)}
              onChange={(event) => updateElement(primary.id, { opacity: Number(event.target.value) / 100 })}
              className="w-16 accent-[#6e56cf]"
              aria-label="Image opacity"
            />
            <span className="w-7 tabular-nums">{Math.round((primary.opacity ?? 1) * 100)}%</span>
          </label>
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />
        </>
      )}

      {/* Single Shape Quick Fill */}
      {isSingleShape && (
        <>
          {/* Swatches that open the Smart Colour panel rather than a popover: the same palette with
              room to see the swatches and their contrast ratios. */}
          <button
            type="button"
            onClick={() =>
              openColourControl({ kind: 'shape', elementId: primary.id, role: 'fill', label: 'Fill colour' })
            }
            className="w-8 h-8 rounded-full border border-[#e5e9ee] flex-shrink-0 touch-manipulation cursor-pointer"
            style={{ backgroundColor: (primary as ShapeElement).fillColor || '#6e56cf' }}
            title="Shape fill — smart colours"
            aria-label="Shape fill colour"
          />
          <button
            type="button"
            onClick={() =>
              openColourControl({
                kind: 'shape',
                elementId: primary.id,
                role: 'stroke',
                label: 'Frame colour',
              })
            }
            className="w-8 h-8 rounded-full flex-shrink-0 touch-manipulation cursor-pointer border border-[#e5e9ee]"
            style={{
              backgroundColor: '#ffffff',
              boxShadow: `inset 0 0 0 5px ${(primary as ShapeElement).strokeColor || '#5c4bb8'}`,
            }}
            title="Shape frame — smart colours"
            aria-label="Shape frame colour"
          />
          <button
            type="button"
            onClick={() => updateElement(primary.id, { strokeWidth: Math.min(12, (primary as ShapeElement).strokeWidth + 1) })}
            className={labeledBtn()}
            title={`Increase outline width (current: ${(primary as ShapeElement).strokeWidth}px)`}
          >
            Outline +
          </button>
          {/*
            Corners used to be `Round +`: +4 px on a `cornerRadius` nobody could see, and nothing at all on a shape
            whose `adjustValue` the yellow handle had already taken over. It opens the drawer's Corners card now —
            the same card the drawer shows, with the styles, the per-corner mode and a slider whose number is the
            handle's number.
          */}
          <button
            type="button"
            onClick={openCorners}
            className={labeledBtn()}
            title="Corners — styles, radius and per-corner control"
          >
            Corners
          </button>
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />
        </>
      )}

      {/* Table essentials: row/column structure and visual theme are frequent edits, so keep them on-canvas. */}
      {isSingleTable && (() => {
        const table = primary as TableElement;
        const patchTable = (values: Partial<TableElement>) => updateElement(table.id, values);
        const addRow = () => patchTable({ rows: table.rows + 1, data: [...table.data, Array.from({ length: table.cols }, () => '')], height: table.height + 36 });
        const removeRow = () => { if (table.rows > 1) patchTable({ rows: table.rows - 1, data: table.data.slice(0, -1), height: Math.max(36, table.height - 36) }); };
        const addColumn = () => patchTable({ cols: table.cols + 1, data: table.data.map((row) => [...row, '']) });
        const removeColumn = () => { if (table.cols > 1) patchTable({ cols: table.cols - 1, data: table.data.map((row) => row.slice(0, -1)) }); };
        const currentTheme = TABLE_THEMES.findIndex((theme) => theme.id === table.themeId);
        const nextTheme = TABLE_THEMES[(currentTheme + 1) % TABLE_THEMES.length];
        return <>
          <span className="px-1 text-[10px] font-semibold text-[#9aa4af] whitespace-nowrap">{table.rows}×{table.cols}</span>
          <button type="button" onClick={addRow} className={iconBtn()} title="Add row"><Rows3 size={15}/><Plus size={10}/></button>
          <button type="button" onClick={removeRow} disabled={table.rows <= 1} className={iconBtn()} title="Remove last row"><Rows3 size={15}/><Minus size={10}/></button>
          <button type="button" onClick={addColumn} className={iconBtn()} title="Add column"><Columns3 size={15}/><Plus size={10}/></button>
          <button type="button" onClick={removeColumn} disabled={table.cols <= 1} className={iconBtn()} title="Remove last column"><Columns3 size={15}/><Minus size={10}/></button>
          <button type="button" onClick={() => patchTable({ themeLinks: {}, themeId: nextTheme.id, headerBg: nextTheme.headerBg, headerColor: nextTheme.headerColor, cellBg: nextTheme.cellBg, altRowBg: nextTheme.altRowBg, cellColor: nextTheme.cellColor, borderColor: nextTheme.borderColor, borderWidth: nextTheme.borderWidth, bandedRows: true, showHeaderRow: true })} className={labeledBtn()} title="Cycle table theme">Theme: {nextTheme.name}</button>
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />
        </>;
      })()}

      {/* QR essentials: edit content in a compact inline field and route colour choices through Smart Colour. */}
      {isSingleQr && (() => {
        const qr = primary as QRElement;
        return <>
          <button type="button" onClick={() => setShowQrEditor((value) => !value)} className={labeledBtn(showQrEditor)} title="Edit QR content"><QrCode size={14}/><span>{showQrEditor ? 'Close content' : 'Edit content'}</span></button>
          <button type="button" onClick={() => openColourControl({ kind: 'qr', elementId: qr.id, role: 'fgColor', label: 'QR ink colour' })} className="w-7 h-7 rounded-full border border-[#e5e9ee] flex-shrink-0" style={{ backgroundColor: qr.fgColor }} title="QR ink colour" aria-label="QR ink colour"/>
          <button type="button" onClick={() => openColourControl({ kind: 'qr', elementId: qr.id, role: 'bgColor', label: 'QR paper colour' })} className="w-7 h-7 rounded-full border border-[#e5e9ee] flex-shrink-0" style={{ backgroundColor: qr.bgColor }} title="QR paper colour" aria-label="QR paper colour"/>
          <button type="button" onClick={() => updateElement(qr.id, { width: Math.max(48, qr.width - 16), height: Math.max(48, qr.height - 16) })} className={iconBtn()} title="Smaller QR"><Minus size={15}/></button>
          <button type="button" onClick={() => updateElement(qr.id, { width: qr.width + 16, height: qr.height + 16 })} className={iconBtn()} title="Larger QR"><Plus size={15}/></button>
          {showQrEditor && <input autoFocus value={qr.value ?? ''} onChange={(event) => updateElement(qr.id, { value: event.target.value })} placeholder="Enter URL or QR content" aria-label="QR content" className="w-44 h-8 px-2 rounded-lg border border-[#d3c9f9] bg-white text-xs text-[#161a22] outline-none"/>}
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />
        </>;
      })()}

      {/*
        Swap two pictures' contents.
        Placed with the other multi-select actions, and only for a pair — see `swapPair`.
        Hovering previews the exchange on the page itself (two `src` attributes written straight to the DOM and
        put back on leave), because the only real question this button raises is "which one is A and which is
        B?", and the answer is easier to see than to read. Nothing touches the project until the press.
      */}
      {swapPair && (
        <button
          type="button"
          onClick={() => swapPictureContents(swapPair[0].id, swapPair[1].id)}
          onPointerEnter={() => previewSwap(swapPair, true)}
          onPointerLeave={() => previewSwap(swapPair, false)}
          onBlur={() => previewSwap(swapPair, false)}
          className={labeledBtn(false)}
          title="Swap the two pictures — each keeps its own frame, crop and effects"
        >
          <ArrowLeftRight size={14} />
          <span>Swap pictures</span>
        </button>
      )}

      {/* Multi-select Align / Group / Boolean */}
      {hasMulti && (
        <>
          <button type="button" onClick={() => alignSelected('left')} className={iconBtn()} title="Align Left">
            <AlignLeft size={15} />
          </button>
          <button type="button" onClick={() => alignSelected('center')} className={iconBtn()} title="Align Center">
            <AlignCenter size={15} />
          </button>
          <button type="button" onClick={() => alignSelected('right')} className={iconBtn()} title="Align Right">
            <AlignRight size={15} />
          </button>
          <button type="button" onClick={() => distributeSelected('horizontal')} disabled={selectedElements.length < 3} className={iconBtn()} title="Distribute horizontally (3 or more)">
            <AlignHorizontalDistributeCenter size={15} />
          </button>
          <button type="button" onClick={() => distributeSelected('vertical')} disabled={selectedElements.length < 3} className={iconBtn()} title="Distribute vertically (3 or more)">
            <AlignVerticalDistributeCenter size={15} />
          </button>
          <button type="button" onClick={bringToFront} className={iconBtn()} title="Bring to front">
            <BringToFront size={15} />
          </button>
          <button type="button" onClick={sendToBack} className={iconBtn()} title="Send to back">
            <SendToBack size={15} />
          </button>
          <button type="button" onClick={groupSelected} className={iconBtn()} title="Group">
            <Group size={15} />
          </button>
          {hasGroup && (
            <button type="button" onClick={ungroupSelected} className={iconBtn()} title="Ungroup">
              <Ungroup size={15} />
            </button>
          )}
          {allShapes && (
            <button
              type="button"
              onClick={() => mergeSelectedShapes('union')}
              className={iconBtn()}
              title="Union Shapes"
            >
              <Combine size={15} />
            </button>
          )}
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />
        </>
      )}

      {/* The Effects entry for non-picture selections. For an image batch, this same toolbar position opens the
          batch Picture Panel instead of sending users to the old Inspector, and for a single shape or a single
          text box it opens the Edit drawer on its Effects card for the same reason: that is where their controls
          are now. A single picture or sticker has no Effects button — the Picture or Sticker button beside Crop
          is its whole panel. Tables, QR codes and a selection of several things still go to the Inspector. */}
      {isImageBatch ? (
        <button
          type="button"
          onClick={openPicturePanel}
          className={labeledBtn(false)}
          title="Open batch Picture Panel"
        >
          <Images size={14} />
          <span>Pictures</span>
        </button>
      ) : !isSingleImage && (
        <button
          type="button"
          onClick={isSingleShape ? openShapeEffects : isSingleText ? openTextEffects : toggleEffectsInspector}
          className={`flex items-center gap-1.5 px-3 min-h-[36px] rounded-[10px] border text-xs font-semibold transition cursor-pointer whitespace-nowrap touch-manipulation ${
            isRightPanelOpen && !effectsInDrawer
              ? 'border-[#6e56cf] bg-[#efeafd] text-[#5c4bb8]'
              : 'border-[#6e56cf]/70 bg-white hover:bg-[#f4f2ff] text-[#5c4bb8]'
          }`}
          title={
            isSingleShape
              ? 'Effects — shadow and glow, in the Edit panel'
              : isSingleText
                ? 'Effects — glow, outline, curve and frame, in the Edit panel'
                : 'Toggle Effects & Full Inspector'
          }
        >
          <Sparkles size={14} />
          <span>Effects</span>
        </button>
      )}

      <button type="button" onClick={bringForward} className={iconBtn()} title="Bring Forward">
        <ArrowUp size={15} />
      </button>
      <button type="button" onClick={sendBackward} className={iconBtn()} title="Send Backward">
        <ArrowDown size={15} />
      </button>

      <button
        type="button"
        onClick={() => updateSelectedElements({ flipH: !primary?.flipH })}
        className={iconBtn()}
        title="Flip Horizontal"
      >
        <CaretsToAxisDashedVertical size={15} />
      </button>
      <button
        type="button"
        onClick={() => updateSelectedElements({ flipV: !primary?.flipV })}
        className={iconBtn()}
        title="Flip Vertical"
      >
        <CaretsToAxisDashedHorizontal size={15} />
      </button>

      <button
        type="button"
        onClick={() => selectedElements.forEach((el) => toggleElementLock(el.id))}
        className={iconBtn(anyLocked)}
        title={anyLocked ? 'Unlock' : 'Lock'}
      >
        {anyLocked ? <Lock size={15} /> : <Unlock size={15} />}
      </button>
      <button type="button" onClick={duplicateSelectedElements} className={iconBtn()} title="Duplicate">
        <Copy size={15} />
      </button>
      {primary && (primary.type === 'text' || primary.type === 'image') && (
        <button
          type="button"
          onClick={() => {
            if (formatPainterStyle) clearFormatPainter();
            else startFormatPainter(primary);
          }}
          aria-pressed={Boolean(formatPainterStyle)}
          className={iconBtn(Boolean(formatPainterStyle))}
          title={
            formatPainterStyle
              ? 'Format Painter active — click another element to apply (Esc to cancel)'
              : 'Copy style (Format Painter) — click another element to apply'
          }
        >
          <PaintRoller size={15} />
        </button>
      )}
      <button
        type="button"
        onClick={deleteSelectedElements}
        className="min-w-[36px] min-h-[36px] p-2 rounded-[10px] flex items-center justify-center text-[#b42318] hover:bg-[#ffe4e7] active:scale-95 transition cursor-pointer touch-manipulation"
        title="Delete"
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
};
