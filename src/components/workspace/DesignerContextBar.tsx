import React, { useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { CollageActionBar } from '../canvas/CollageActionBar';
import { TextActionBar } from '../canvas/TextActionBar';
import { WordArtActionBar } from '../canvas/WordArtActionBar';
import { useCollageSelection } from '../../hooks/useCollageSelection';
import { removeImageBackground } from '../../utils/bgRemoval';
import type { ImageElement, ShapeElement } from '../../types/publisher';
import {
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Copy,
  Trash2,
  Lock,
  Unlock,
  FlipHorizontal2,
  FlipVertical2,
  Sparkles,
  Group,
  Ungroup,
  Combine,
  Crop,
  SlidersHorizontal,
  Eraser,
  ImagePlus,
  Images,
  Loader2,
} from 'lucide-react';


export const DesignerContextBar: React.FC = () => {
  const {
    activePage,
    selectedElementIds,
    isRightPanelOpen,
    setIsRightPanelOpen,
    openColourControl,
    setRightPanelTab,
    requestStudioPanel,
    updateElement,
    updateSelectedElements,
    alignSelected,
    bringForward,
    sendBackward,
    groupSelected,
    ungroupSelected,
    mergeSelectedShapes,
    duplicateSelectedElements,
    deleteSelectedElements,
    toggleElementLock,
  } = usePublisher();

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [removingBg, setRemovingBg] = useState(false);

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
   * two vocabularies. The bar it swaps in owns the direct actions and hands the rest to the rail — and
   * it never opens the rail by itself (`docs/wordart-custom.md`).
   */
  if (selectedElements.length === 1 && primary?.type === 'text' && primary.isWordArt) {
    return <WordArtActionBar element={primary} />;
  }

  const isSingleShape = selectedElements.length === 1 && primary?.type === 'shape';
  const isSingleImage = selectedElements.length === 1 && primary?.type === 'image';
  const isPicturePanelImage = isSingleImage && !(primary as ImageElement).isSticker;
  const isImageBatch = selectedElements.length >= 2 && selectedElements.every((el) => el.type === 'image');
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
      updateElement(primary.id, { src: cleaned });
    } catch {
      // fallback to inspector if removal fails
      openInspector();
    } finally {
      setRemovingBg(false);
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
          <button
            type="button"
            onClick={() => updateElement(primary.id, { rotation: ((primary.rotation || 0) + 90) % 360 })}
            className={labeledBtn()}
            title="Rotate 90° (or open Inspector for Crop)"
          >
            <Crop size={14} />
            <span>Crop &amp; rotate</span>
          </button>
          <button
            type="button"
            onClick={isPicturePanelImage ? openPicturePanel : openInspector}
            className={labeledBtn(isPicturePanelImage ? false : isRightPanelOpen)}
            title={isPicturePanelImage ? 'Open Picture Panel' : 'Image Adjustments & Filters'}
          >
            {isPicturePanelImage ? <Images size={14} /> : <SlidersHorizontal size={14} />}
            <span>{isPicturePanelImage ? 'Picture' : 'Adjustments'}</span>
          </button>
          <button
            type="button"
            onClick={handleRemoveBg}
            disabled={removingBg}
            className={labeledBtn(false)}
            title="Remove Image Background"
          >
            {removingBg ? <Loader2 size={14} className="animate-spin" /> : <Eraser size={14} />}
            <span>{removingBg ? 'Removing…' : 'Remove BG'}</span>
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
            title="Replace Image"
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
          <label className="flex items-center gap-1.5 px-2 text-[10px] text-[#667085] whitespace-nowrap" title="Image opacity">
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
          <button
            type="button"
            onClick={() => updateElement(primary.id, { cornerRadius: Math.min(40, ((primary as ShapeElement).cornerRadius || 0) + 4) })}
            className={labeledBtn()}
            title={`Round corners (current: ${(primary as ShapeElement).cornerRadius || 0})`}
          >
            Round +
          </button>
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />
        </>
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

      {/* Keep the existing Effects entry for non-picture selections. For an image batch, this same
          toolbar position opens the batch Picture Panel instead of sending users to the old Inspector. */}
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
      ) : !isPicturePanelImage && (
        <button
          type="button"
          onClick={toggleEffectsInspector}
          className={`flex items-center gap-1.5 px-3 min-h-[36px] rounded-[10px] border text-xs font-semibold transition cursor-pointer whitespace-nowrap touch-manipulation ${
            isRightPanelOpen
              ? 'border-[#6e56cf] bg-[#efeafd] text-[#5c4bb8]'
              : 'border-[#6e56cf]/70 bg-white hover:bg-[#f4f2ff] text-[#5c4bb8]'
          }`}
          title="Toggle Effects & Full Inspector"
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
        <FlipHorizontal2 size={15} />
      </button>
      <button
        type="button"
        onClick={() => updateSelectedElements({ flipV: !primary?.flipV })}
        className={iconBtn()}
        title="Flip Vertical"
      >
        <FlipVertical2 size={15} />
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
