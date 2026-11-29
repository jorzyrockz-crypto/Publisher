import React, { useEffect } from 'react';
import { Layers as LayersIcon } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { PinnedPanel } from '../common/PinnedPanel';
import { POPOVER_BADGE } from '../common/popoverTokens';
import { LayersPanel } from '../sidebar/LayersPanel';
import { useCurrentLayers } from '../sidebar/layersModel';

/**
 * The Layers trigger and its pinned panel.
 *
 * The button lives in the sheet bar, immediately before `Templates`, because that bar is already the
 * row you look at when you change documents or pages — and the panel is anchored to the canvas
 * workspace's bottom-right corner, above the canvas pill, so it never covers the Inspector, the
 * drawer, the top bar or the sheet bar itself.
 *
 * Everything about *staying open* is the point: opening a drawer, selecting something, switching
 * page, switching view mode or switching sheet must not close it. Only four things do:
 * the `✕`, this button again, `Escape`, or a full-screen modal (which would otherwise be layered
 * under or over it depending on z-index luck).
 */
export const LayersPopover: React.FC = () => {
  const {
    isLayersPanelOpen,
    setIsLayersPanelOpen,
    isLayersPanelCollapsed,
    setIsLayersPanelCollapsed,
    isBackstageOpen,
    isMailMergeOpen,
    isWordArtModalOpen,
    isAIImageModalOpen,
    isCollageModalOpen,
    isTarpapelModalOpen,
    isBrandBoardModalOpen,
    isBrandKitModalOpen,
  } = usePublisher();
  const layers = useCurrentLayers();

  const anyFullScreenModal =
    isBackstageOpen ||
    isMailMergeOpen ||
    isWordArtModalOpen ||
    isAIImageModalOpen ||
    isCollageModalOpen ||
    isTarpapelModalOpen ||
    isBrandBoardModalOpen ||
    isBrandKitModalOpen;

  // The panel is not modal, so it cannot sit above a full-screen surface and must not float behind
  // one. Closing on modal open is also the honest reading of "kept open until the user closes it":
  // a modal is the user going somewhere else.
  useEffect(() => {
    if (anyFullScreenModal && isLayersPanelOpen) setIsLayersPanelOpen(false);
  }, [anyFullScreenModal, isLayersPanelOpen, setIsLayersPanelOpen]);

  const close = () => setIsLayersPanelOpen(false);
  const toggle = () => {
    if (!isLayersPanelOpen) setIsLayersPanelCollapsed(false);
    setIsLayersPanelOpen(!isLayersPanelOpen);
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isLayersPanelOpen}
        aria-haspopup="dialog"
        aria-label="Layers"
        title={isLayersPanelOpen ? 'Layers — close the panel' : 'Layers — open the panel and keep it open'}
        className={`flex h-5 flex-shrink-0 touch-manipulation items-center gap-1 rounded border px-2 text-[10px] font-semibold transition cursor-pointer ${
          isLayersPanelOpen
            ? 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8]'
            : 'border-slate-300/80 bg-white/80 text-slate-700 hover:bg-white hover:text-[#5c4bb8]'
        }`}
      >
        <LayersIcon size={11} />
        <span>Layers</span>
        {layers.length > 0 && <span className={POPOVER_BADGE}>{layers.length}</span>}
      </button>

      <PinnedPanel
        open={isLayersPanelOpen}
        onClose={close}
        title="Layers"
        count={layers.length}
        collapsed={isLayersPanelCollapsed}
        onToggleCollapsed={() => setIsLayersPanelCollapsed(!isLayersPanelCollapsed)}
      >
        <LayersPanel />
      </PinnedPanel>
    </>
  );
};
