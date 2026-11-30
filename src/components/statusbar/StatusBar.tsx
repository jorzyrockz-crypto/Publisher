import React, { useSyncExternalStore } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { useWindowWidth } from '../../hooks/useResizablePanel';
import {
  formatBytes,
  getLastSaveInfo,
  subscribeSaveInfo,
} from '../../utils/workspaceStorage';
import { openShortcutsModal } from '../../utils/uiEvents';
import { ArtboardChip } from './ArtboardChip';
import { DisplayPopover } from './DisplayPopover';
import { ZoomMenu } from './ZoomMenu';
import { convertDocumentColorMode, countConvertibleDocumentColors } from '../../utils/documentColorMode';
import type { DocumentColorMode } from '../../types/publisher';
import { WhatsNewChip } from './WhatsNewChip';
import { notify } from '../common/NotifyProvider';
import {
  dismissInstallOffer,
  getInstallOffer,
  getInstallOfferServer,
  promptInstall,
  subscribeInstallOffer,
} from '../../utils/installPrompt';
import {
  ZoomIn,
  ZoomOut,
  FileText,
  CheckCircle2,
  Layers,
  Keyboard,
  Download,
  X,
} from 'lucide-react';

const MIN_ZOOM = 20;
const MAX_ZOOM = 300;

export const StatusBar: React.FC = () => {
  const {
    project,
    activePage,
    selectedElementIds,
    zoom,
    setZoom,
    zoomIn,
    zoomOut,
    setProject,
  } = usePublisher();

  const windowWidth = useWindowWidth();
  const isCompact = windowWidth < 1180;
  const isVeryCompact = windowWidth < 900;

  // Which store the last save landed in — IndexedDB for photo-heavy documents,
  // localStorage only when IndexedDB is unavailable (or the write failed).
  const saveInfo = useSyncExternalStore(subscribeSaveInfo, getLastSaveInfo, () => null);
  const installOffer = useSyncExternalStore(
    subscribeInstallOffer,
    getInstallOffer,
    getInstallOfferServer
  );
  const showInstall = Boolean(installOffer.event) && !installOffer.dismissed;
  const isIndexedDb = saveInfo?.mode === 'indexeddb';
  const saveLabel = isIndexedDb ? 'Saved to browser storage' : 'Saved locally';
  const saveTitle = saveInfo
    ? `${isIndexedDb ? 'IndexedDB' : 'localStorage'} · ${formatBytes(saveInfo.bytes)} · ${
        saveInfo.persisted === true ? 'storage is persistent' : 'storage may be cleared by the browser'
      }`
    : 'Documents save automatically in this browser';

  const colorMode = project.colorMode ?? 'rgb';
  const handleColorModeChange = async (nextMode: DocumentColorMode) => {
    if (nextMode === colorMode) return;
    const count = countConvertibleDocumentColors(project);
    const warning = nextMode === 'cmyk'
      ? project.iccProfile
        ? 'CMYK PDF export uses the assigned ICC profile for pixel conversion. Printed colours can still vary by supplier and material.'
        : 'Without an assigned output profile, CMYK PDF export uses generic conversion; it is not ICC-managed and printed colours may shift.'
      : nextMode === 'grayscale'
        ? 'Switching to Grayscale converts editable colours to neutral values for preview and editing. Your original RGB values will be retained and can be restored or recovered with Undo.'
        : 'Return this document to its original RGB colour values?';
    const accepted = await notify.confirm({
      tone: 'question',
      title: `Switch document colour mode to ${nextMode.toUpperCase()}?`,
      message: `${warning} (${count} colour values can be converted.)`,
      confirmLabel: 'Switch Mode',
    });
    if (!accepted) return;
    setProject(convertDocumentColorMode(project, nextMode));
  };

  const selectionCount = selectedElementIds.length;
  const selectedElement =
    selectionCount === 1
      ? activePage.elements.find((el) => el.id === selectedElementIds[0])
      : null;

  return (
    <div className="h-[34px] bg-white text-[#5b6673] flex items-center justify-between px-3 text-[11px] select-none z-30 flex-shrink-0 border-t border-[#e5e9ee] gap-3">
      {/* Left: page info, geometry, save state */}
      <div className="flex items-center gap-3 tabular-nums min-w-0">
        <span className="flex items-center gap-1.5 font-medium text-[#161a22] whitespace-nowrap">
          <FileText size={12} className="text-[#6e56cf]" />
          Page {project.activePageIndex + 1} of {project.pages.length}
        </span>

        {/* The artboard's own identity: size, orientation, and the menu to change either. It
            stays at every width — it is the only size control on a phone, where the Edit drawer
            is a drawer away. */}
        <span className="text-[#e5e9ee]">|</span>
        <ArtboardChip />

        {selectedElement && !isVeryCompact && (
          <>
            <span className="text-[#e5e9ee]">|</span>
            <span className="font-mono text-[#5c4bb8] bg-[#efeafd] px-2 py-0.5 rounded-[6px] text-[10px] whitespace-nowrap">
              Pos: {Math.round(selectedElement.x)}, {Math.round(selectedElement.y)} • Size:{' '}
              {Math.round(selectedElement.width)}×{Math.round(selectedElement.height)}
            </span>
          </>
        )}

        {selectionCount > 1 && (
          <>
            <span className="text-[#e5e9ee]">|</span>
            <span className="flex items-center gap-1 font-medium text-[#5c4bb8] bg-[#efeafd] px-2 py-0.5 rounded-[6px] text-[10px] whitespace-nowrap">
              <Layers size={10} />
              {selectionCount} objects selected
            </span>
          </>
        )}

        {!isCompact && (
          <>
            <span className="text-[#e5e9ee]">|</span>
            <span
              className="flex items-center gap-1 text-[#5b6673] whitespace-nowrap"
              title={saveTitle}
            >
              <CheckCircle2 size={11} className="text-[#6e56cf]" />
              {saveLabel}
              {saveInfo && (
                <span className="text-[#8a8fa3] tabular-nums">· {formatBytes(saveInfo.bytes)}</span>
              )}
            </span>
          </>
        )}
      </div>

      {/* Right: zoom controls (consistent 20–300% range everywhere). Step and drag keep the mouse
          rail; the named levels — 50 %, 100 %, Fit, Fill — live in the menu behind the percentage,
          one copy of each, which is why the fit icon that used to sit here is gone. */}
      <div className="flex items-center gap-1.5 tabular-nums flex-shrink-0">
        <label className="flex items-center gap-1.5 whitespace-nowrap" title="Document working colour mode">
          <span className="hidden sm:inline text-[10px] text-[#8a8fa3]">Color</span>
          <select
            aria-label="Document color mode"
            value={colorMode}
            onChange={(event) => handleColorModeChange(event.target.value as DocumentColorMode)}
            className="h-6 rounded-[6px] border border-[#e5e9ee] bg-white px-1.5 text-[10px] font-semibold text-[#4a5661] outline-none focus-visible:ring-2 focus-visible:ring-[#b3a4f2]"
          >
            <option value="rgb">RGB</option>
            <option value="cmyk">CMYK</option>
            <option value="grayscale">Grayscale</option>
          </select>
        </label>
        <button
          onClick={zoomOut}
          className="hover:text-[#5c4bb8] hover:bg-[#f4f2ff] p-1 rounded-[6px] transition text-[#4a5661] cursor-pointer"
          title="Zoom Out"
        >
          <ZoomOut size={12} />
        </button>

        {!isCompact && (
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={5}
            value={Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom * 100)))}
            onChange={(e) => setZoom(Number(e.target.value) / 100)}
            aria-label="Zoom level"
            className="w-24 h-1 accent-[#6e56cf] cursor-pointer"
          />
        )}

        <button
          onClick={zoomIn}
          className="hover:text-[#5c4bb8] hover:bg-[#f4f2ff] p-1 rounded-[6px] transition text-[#4a5661] cursor-pointer"
          title="Zoom In"
        >
          <ZoomIn size={12} />
        </button>

        <ZoomMenu />

        {/* Utility tail: the two affordances that had no business in the permanent chrome —
            a reference sheet and a one-time install offer. Both are informational-or-once, which
            is exactly what a status bar is for; neither is worth a 46px bar slot. */}
        <div className="ml-1 flex items-center gap-0.5 border-l border-[#e5e9ee] pl-1.5">
          <DisplayPopover />
          {!isVeryCompact && <WhatsNewChip />}
          <button
            onClick={openShortcutsModal}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="p-1 rounded-[6px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-[#f4f2ff] transition cursor-pointer"
          >
            <Keyboard size={12} />
          </button>

          {showInstall && !isVeryCompact && (
            <span className="flex items-center gap-0.5">
              <button
                onClick={() => void promptInstall()}
                title="Install StudioPress as a desktop/mobile app"
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] border border-[#d3c9f9] bg-[#f4f2ff] text-[#5c4bb8] font-semibold hover:bg-[#efeafd] transition cursor-pointer"
              >
                <Download size={11} />
                <span>Install app</span>
              </button>
              <button
                onClick={dismissInstallOffer}
                title="Not now — stop offering to install"
                aria-label="Dismiss install offer"
                className="p-0.5 rounded-[5px] text-[#6a7682] hover:text-[#161a22] hover:bg-[#f3f5f7] transition cursor-pointer"
              >
                <X size={11} />
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
