import React, { Suspense, useEffect, useRef } from 'react';
import { PublisherProvider, usePublisher } from './context/PublisherContext';
import { useWindowWidth } from './hooks/useResizablePanel';
import { useUiScaleRunner } from './hooks/useUiScale';
import { TopBar } from './components/workspace/TopBar';
import { DesignerToolRail } from './components/workspace/DesignerToolRail';
import { DocumentTabsBar } from './components/workspace/DocumentTabsBar';
import { CanvasArea } from './components/canvas/CanvasArea';
// The Inspector is the long tail of the editor: everything a beginner needs now lives in the left drawer,
// and the panel opens collapsed. It is 5.1k lines and the largest single module left in the entry chunk, so
// it loads when it is first shown rather than on the first paint.
const PropertiesPanel = React.lazy(() =>
  import('./components/sidebar/PropertiesPanel').then((m) => ({ default: m.PropertiesPanel }))
);
import { StatusBar } from './components/statusbar/StatusBar';
import { CinematicSplashScreen } from './components/common/CinematicSplashScreen';
import { NotifyProvider } from './components/common/NotifyProvider';
import { HomeScreen } from './components/home/HomeScreen';
// Heavy overlay dialogs are code-split so the initial bundle only ships the
// editor shell (top bar + tool rail + canvas + inspector). Each chunk loads on first open.
const BackstageModal = React.lazy(() =>
  import('./components/modals/BackstageModal').then((m) => ({ default: m.BackstageModal }))
);
const WordArtPickerModal = React.lazy(() =>
  import('./components/modals/WordArtPickerModal').then((m) => ({ default: m.WordArtPickerModal }))
);
const MailMergeModal = React.lazy(() =>
  import('./components/modals/MailMergeModal').then((m) => ({ default: m.MailMergeModal }))
);
const BulkCertificateModal = React.lazy(() =>
  import('./components/modals/BulkCertificateModal').then((m) => ({ default: m.BulkCertificateModal }))
);
const AIImageModal = React.lazy(() =>
  import('./components/modals/AIImageModal').then((m) => ({ default: m.AIImageModal }))
);
// The procedural renderer's own tool. Its own chunk because it shares nothing with the cloud studio but the tokens.
const BackdropStudioModal = React.lazy(() =>
  import('./components/modals/BackdropStudioModal').then((m) => ({ default: m.BackdropStudioModal }))
);
// The docked assistant is a whole editing surface; it loads when an assistant tab is first opened, which puts its
// bytes in their own chunk rather than in the entry the app paints Home from.
const AssistantTabPanel = React.lazy(() =>
  import('./components/workspace/AssistantTabPanel').then((m) => ({ default: m.AssistantTabPanel }))
);
const ImportedImageToast = React.lazy(() =>
  import('./components/workspace/ImportedImageToast').then((m) => ({ default: m.ImportedImageToast }))
);
const CollageModal = React.lazy(() =>
  import('./components/modals/CollageModal').then((m) => ({ default: m.CollageModal }))
);
const BrandBoardModal = React.lazy(() =>
  import('./components/modals/BrandBoardModal').then((m) => ({ default: m.BrandBoardModal }))
);
const BrandKitModal = React.lazy(() =>
  import('./components/modals/BrandKitModal').then((m) => ({ default: m.BrandKitModal }))
);
const TarpapelModal = React.lazy(() =>
  import('./components/modals/TarpapelModal').then((m) => ({ default: m.TarpapelModal }))
);
const ShortcutsModal = React.lazy(() =>
  import('./components/modals/ShortcutsModal').then((m) => ({ default: m.ShortcutsModal }))
);

export const AppContent: React.FC = () => {
  // The interface scale: one number for the whole shell (docs/display-scale.md). It has to be resolved
  // before the first useful paint, so it runs at the top of the tree rather than in a settings panel.
  useUiScaleRunner();

  const {
    view,
    isLeftPanelOpen,
    isRightPanelOpen,
    setIsLeftPanelOpen,
    setIsRightPanelOpen,
    selectedElementIds,
    closeCollageControl,
    closeTextControl,
    workspaceTabs,
    activeTabId,
  } = usePublisher();
  const windowWidth = useWindowWidth();
  const prevWidthRef = useRef(windowWidth);
  const didMountCollapseRef = useRef(false);
  const hadSelectionRef = useRef(selectedElementIds.length > 0);
  const inspectorClosedForDeselectRef = useRef(false);

  /**
   * The Inspector edits what is selected, so it closes with the selection. Deselecting used
   * to leave it standing there on the page settings while the object it was opened for was
   * gone; now an empty selection closes it, and selecting something again brings it back.
   *
   * Only a change of selection does this. An Inspector someone opened by hand while nothing
   * is selected stays open, and so does one that was already open on an empty canvas at boot.
   */
  useEffect(() => {
    const hasSelection = selectedElementIds.length > 0;
    if (hasSelection === hadSelectionRef.current) return;
    hadSelectionRef.current = hasSelection;

    if (hasSelection) {
      if (inspectorClosedForDeselectRef.current) {
        inspectorClosedForDeselectRef.current = false;
        setIsRightPanelOpen(true);
      }
      return;
    }

    closeCollageControl();
    closeTextControl();
    if (isRightPanelOpen) {
      inspectorClosedForDeselectRef.current = true;
      setIsRightPanelOpen(false);
    }
  }, [
    selectedElementIds.length,
    isRightPanelOpen,
    setIsRightPanelOpen,
    closeCollageControl,
    closeTextControl,
  ]);

  // On tablet/narrow initial mount (< 1024px), start with sidebars collapsed so the canvas is immediately visible
  useEffect(() => {
    if (didMountCollapseRef.current) return;
    didMountCollapseRef.current = true;
    if (window.innerWidth < 1024) {
      setIsLeftPanelOpen(false);
      setIsRightPanelOpen(false);
    }
  }, [setIsLeftPanelOpen, setIsRightPanelOpen]);

  // Auto-collapse sidebars when resizing into a narrow/tablet viewport; restore on large screens
  useEffect(() => {
    const prev = prevWidthRef.current;
    prevWidthRef.current = windowWidth;
    if (windowWidth < 1024 && prev >= 1024) {
      setIsLeftPanelOpen(false);
      setIsRightPanelOpen(false);
    } else if (windowWidth >= 1280 && prev < 1024) {
      setIsLeftPanelOpen(true);
      setIsRightPanelOpen(true);
    }
  }, [windowWidth, setIsLeftPanelOpen, setIsRightPanelOpen]);

  // Start with the right Inspector collapsed for an airy canvas (it opens via the context bar's
  // Effects button, or by selecting something and asking for it).
  useEffect(() => {
    setIsRightPanelOpen(false);
  }, [setIsRightPanelOpen]);

  /** True when the active tab is a docked assistant rather than a document. */
  const activeTabIsAssistant = Boolean(
    workspaceTabs.find((t) => t.id === activeTabId)?.assistantProvider ||
      workspaceTabs.find((t) => t.id === activeTabId)?.kind === 'assistant'
  );
  const isNarrow = windowWidth < 1024;
  const hasNarrowDrawerOpen = isNarrow && (isLeftPanelOpen || isRightPanelOpen);

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-[#edf0f3] text-[#161a22] font-sans">
      <CinematicSplashScreen />

      {/*
        Home is the landing view; the editor is only mounted once you are in it.

        It is mounted rather than hidden on purpose. The canvas listens for keys on `window`, so a
        display:none editor would still be deleting elements while you typed in the Home search,
        and its first-mount auto-fit gives up after 60 frames of being 0×0. Nothing is lost by
        leaving it out: the document, the tabs, the zoom, the selection and the open panels all live
        in the context, which is what "keep the current document in state" actually needs.
      */}
      {view === 'editor' && (
        <div className="flex flex-col flex-1 w-full min-h-0">
          {/* 1. Clean Top Bar */}
          <TopBar />

          {/*
            2. Main Work Area: Tool Rail + Drawer, Canvas, Inspector.

            An assistant tab replaces the canvas, not the chrome: the rail, the tab strip and the status bar stay,
            because that is what makes the assistant "1/3 of the app" rather than a window floating over it.
          */}
          <div className="flex flex-1 w-full min-h-0 overflow-hidden relative">
            {activeTabIsAssistant ? (
              <Suspense fallback={<div className="flex-1 bg-[#f6f8fa]" />}>
                <AssistantTabPanel />
              </Suspense>
            ) : (
              <>
            <DesignerToolRail />
            <CanvasArea />
            {hasNarrowDrawerOpen && (
              <div
                onClick={() => {
                  setIsLeftPanelOpen(false);
                  setIsRightPanelOpen(false);
                }}
                className="absolute inset-0 bg-[#15232d]/25 backdrop-blur-[1px] z-25 transition-opacity"
                aria-hidden="true"
              />
            )}
            <Suspense fallback={null}>
              <PropertiesPanel />
            </Suspense>
              </>
            )}
            {/* Lives on the workspace, not inside a tab: the picture arrives while the assistant tab is open, and
                it has to be waiting where the document is. */}
            {!activeTabIsAssistant && (
              <Suspense fallback={null}>
                <ImportedImageToast />
              </Suspense>
            )}
          </div>

          {/* 3. Excel-Style Bottom Sheet Tabs & Status Bar */}
          <DocumentTabsBar />
          <StatusBar />
        </div>
      )}

      {view === 'home' && (
        <div className="flex flex-1 w-full min-h-0">
          <HomeScreen />
        </div>
      )}

      {/* 4. Full-screen & Overlay Modals (lazy — loaded on first open) */}
      <Suspense fallback={null}>
        <BackstageModal />
        <WordArtPickerModal />
        <MailMergeModal />
        <BulkCertificateModal initialStep={1} />
        <AIImageModal />
        <BackdropStudioModal />
        <CollageModal />
        <BrandBoardModal />
        <BrandKitModal />
        <TarpapelModal />
        <ShortcutsModal />
      </Suspense>
    </div>
  );
};

export default function App() {
  return (
    <PublisherProvider>
      {/* The app's own dialogs. Everything that used to be `window.alert` / `window.confirm` — closing a
          dialog with pasted data, a failed export, a pop-up blocker — is answered by one card here, in the
          app's type, colours and focus rules, instead of a system sheet headed with the site's domain. */}
      <NotifyProvider>
        <AppContent />
      </NotifyProvider>
    </PublisherProvider>
  );
}
