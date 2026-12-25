import React, { useEffect, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { WORD_ART_GALLERY_STYLES } from '../../utils/wordArt';
import { wordArtPresetPatch } from '../../utils/wordArtConfigWrite';
import { WordArtPresetGrid } from '../common/WordArtPresetGrid';
import { PageThumbnails } from '../sidebar/PageThumbnails';
import { StockArtPanel } from '../sidebar/StockArtPanel';
import { SidebarTools } from '../sidebar/SidebarTools';
import { CLOSE_DRAWER_EVENT } from '../../utils/uiEvents';
import { DesignerBrandPanel } from './DesignerBrandPanel';
import { DesignerEditPanel } from './DesignerEditPanel';
import { DesignerSettingsPanel } from './DesignerSettingsPanel';
const DesignerVisualsPanel = React.lazy(() =>
  import('./DesignerVisualsPanel').then((m) => ({ default: m.DesignerVisualsPanel }))
);
import { DesignerMediaPanel } from './DesignerMediaPanel';
import { TextControlsPanel } from '../canvas/TextControlsPanel';
import { ColourControlPanel } from './ColourControlPanel';
import { WordArtRailPanel } from '../canvas/WordArtRailPanel';
import { CollageControlsPanel } from '../canvas/CollageControlsPanel';
import { COLLAGE_CONTROL_TITLES, type CollageControlSection } from '../../constants/collageControls';
import { TEXT_CONTROL_TITLES, isWordArtSection } from '../../constants/textControls';
import {
  clearUploads,
  deleteUpload,
  listUploads,
  saveUpload,
  type MediaUpload,
} from '../../utils/mediaLibrary';
// The collage drawer carries the layout catalogue (~20 kB); load it on first open
// rather than in the editor shell.
const DesignerCollagePanel = React.lazy(() =>
  import('./DesignerCollagePanel').then((m) => ({ default: m.DesignerCollagePanel }))
);
// The Buwan ng Wika lockups carry six full-size previews, each drawn by the canvas renderer. They
// are wanted by the Text drawer's second tab and by nobody else, so they load with that tab.
const TitleLockupsPane = React.lazy(() =>
  import('../common/TitleLockupsPane').then((m) => ({ default: m.TitleLockupsPane }))
);
import {
  Wand2,
  Type,
  Upload,
  Shapes,
  Palette,
  Settings,
  ChevronLeft,
  ChevronRight,
  Images,
  Wrench,
  LayoutGrid,
  Files,
} from 'lucide-react';
import type { DesignerDrawerTab } from '../../constants/studioDrawers';
import type { TextElement } from '../../types/publisher';


export const DesignerToolRail: React.FC = () => {
  const {
    activePage,
    selectedElementIds,
    addTextBox,
    updateElement,
    addImage,
    setIsWordArtModalOpen,
    setIsAIImageModalOpen,
    setIsLeftPanelOpen,
    setToolMode,
    studioPanelRequest,
    clearStudioPanelRequest,
    textControlSection,
    closeTextControl,
    collageControlSection,
    colourControl,
    closeColourControl,
    dismissColourControl,
    closeCollageControl,
  } = usePublisher();

  // Someone outside the rail can ask for a drawer (Home's Story Kit card, for one). The serial in
  // the request makes a repeat ask re-open a drawer the user has since closed.
  useEffect(() => {
    if (!studioPanelRequest) return;
    setActiveDrawer(studioPanelRequest.drawer);
    setDrawerOpen(true);
    // When a sub-tab is requested (e.g. `stock` → `kits`), let the target panel consume and clear it.
    if (!studioPanelRequest.subTab) {
      clearStudioPanelRequest();
    }
  }, [studioPanelRequest, clearStudioPanelRequest]);

  // The canvas can ask the rail to fold its drawer, so an empty-canvas click clears the workspace in
  // one gesture (`closeWorkspacePanels`). Same setter the tab press uses, so the drawer cannot be
  // half-closed.
  useEffect(() => {
    const onCloseDrawer = () => {
      closeTextControl();
      closeCollageControl();
      dismissColourControl();
      setDrawerOpen(false);
    };
    window.addEventListener(CLOSE_DRAWER_EVENT, onCloseDrawer);
    return () => window.removeEventListener(CLOSE_DRAWER_EVENT, onCloseDrawer);
  }, [closeTextControl, closeCollageControl, dismissColourControl]);

  // First run opens on Edit — page size, margins, view mode and the studio panels — because that is
  // the drawer a newcomer needs before the Text one can do anything useful.
  const [activeDrawer, setActiveDrawer] = useState<DesignerDrawerTab>('edit');
  /**
   * Which half of the Text drawer's preset area is open: the WordArt styles, or the ready-made title
   * lockups. Not a drawer and not a tab of its own — the Text drawer is where a person is already
   * adding type, and both answers belong in it.
   */
  const [textPane, setTextPane] = useState<'wordart' | 'lockups'>('wordart');
  // Uploads live on the rail, which stays mounted, so switching drawers no longer throws
  // the library away — and they are stored on the device, so a reload does not either.
  const [uploads, setUploads] = useState<MediaUpload[]>([]);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  /**
   * Nested controls from the canvas bar open here, in the sidebar beside it — the font list,
   * the colour palette, a collage's layouts and backdrop. One destination for every bar.
   *
   * Derived, not synchronised: asking for a panel *is* a drawer that is open on the Edit
   * pane, so there is no state to set in an effect and nothing to get out of step. Closing
   * the panel returns the drawer to whatever it was showing before.
   */
  const sidePanel = textControlSection
    ? { title: TEXT_CONTROL_TITLES[textControlSection], close: closeTextControl }
    : collageControlSection
    ? {
        title: COLLAGE_CONTROL_TITLES[collageControlSection as CollageControlSection],
        close: closeCollageControl,
      }
    : colourControl
    ? { title: colourControl.label, close: closeColourControl }
    : null;
  const pane: DesignerDrawerTab = sidePanel ? 'edit' : activeDrawer;
  const drawerVisible = drawerOpen || Boolean(sidePanel);

  // Sync the Pages drawer with isLeftPanelOpen when toggling from elsewhere. Layers is not a drawer
  // any more — it is `LayersPopover` in the sheet bar — so nothing here may claim that flag for it.
  useEffect(() => {
    setIsLeftPanelOpen(drawerVisible && pane === 'pages');
  }, [drawerVisible, pane, setIsLeftPanelOpen]);

  const handleSelectRailTab = (tab: DesignerDrawerTab) => {
    closeTextControl();
    closeCollageControl();
    dismissColourControl();
    if (drawerOpen && activeDrawer === tab) {
      setDrawerOpen(false);
      return;
    }
    setActiveDrawer(tab);
    setDrawerOpen(true);
  };

  // Load the saved library once. Async, so nothing is set synchronously inside the effect.
  useEffect(() => {
    let alive = true;
    listUploads()
      .then((rows) => {
        if (alive) setUploads(rows);
      })
      .catch(() => {
        if (alive) setUploads([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const handlePlaceUpload = (src: string) => {
    addImage(src);
    setToolMode('select');
  };

  /** Saves every file to the device library and places the first one, so an upload still
   *  lands on the page immediately — the rest wait as thumbnails. */
  const handleUploadFiles = (files: FileList | null) => {
    const list = Array.from(files ?? []);
    if (list.length === 0) return;
    setUploadNotice(null);

    list.forEach((file, index) => {
      saveUpload(file)
        .then((upload) => {
          setUploads((current) => [upload, ...current.filter((item) => item.id !== upload.id)]);
          if (index === 0) handlePlaceUpload(upload.dataUrl);
        })
        .catch((error: unknown) => {
          setUploadNotice(
            error instanceof Error ? error.message : 'That file could not be saved.'
          );
        });
    });
  };

  const handleDeleteUpload = (id: string) => {
    setUploads((current) => current.filter((item) => item.id !== id));
    void deleteUpload(id);
  };

  const handleClearUploads = () => {
    setUploads([]);
    void clearUploads();
  };

  const selectedTextElement =
    selectedElementIds.length === 1
      ? (activePage.elements.find(
          (el) => el.id === selectedElementIds[0] && el.type === 'text'
        ) as TextElement | undefined)
      : undefined;

  /**
   * The WordArt sections belong to a WordArt box. When the selection stops being one — another element,
   * a collage, the page itself — the panel closes instead of sitting there describing nothing. The
   * section is *derived* state (see `sidePanel`), so this is the only place that has to say so.
   */
  const wordArtPanelOpen = isWordArtSection(textControlSection);
  const wordArtSelectionIsWordArt = Boolean(selectedTextElement?.isWordArt);
  useEffect(() => {
    if (wordArtPanelOpen && !wordArtSelectionIsWordArt) closeTextControl();
  }, [wordArtPanelOpen, wordArtSelectionIsWordArt, closeTextControl]);

  /**
   * A WordArt box has no default panel — the bar opens its five sections on demand — so selecting
   * one used to leave the drawer wherever it already was. The Edit drawer follows the selection, so
   * a selection that becomes a single WordArt box hands it the Edit pane (the box's numbers,
   * arrange, and the sections themselves), unless a nested panel is already standing in for it:
   * that panel lives in the Edit pane too, so the drawer is already where it needs to be. Only the
   * edge acts — re-selecting from another pane, or a panel closing later, leaves the drawer where
   * the user put it, and a box that merely *becomes* WordArt under an unchanged selection (a preset
   * applied from the gallery) does not rip the gallery out from under the next click.
   */
  const singleSelectionKey = selectedElementIds.length === 1 ? selectedElementIds[0] : null;
  const lastSelectionKeyRef = useRef<string | null>(singleSelectionKey);
  useEffect(() => {
    const previous = lastSelectionKeyRef.current;
    lastSelectionKeyRef.current = singleSelectionKey;
    if (!singleSelectionKey || singleSelectionKey === previous) return;
    if (!wordArtSelectionIsWordArt) return;
    if (textControlSection || collageControlSection || colourControl) return;
    setActiveDrawer('edit');
    setDrawerOpen(true);
  }, [
    singleSelectionKey,
    wordArtSelectionIsWordArt,
    textControlSection,
    collageControlSection,
    colourControl,
  ]);

  const mainRailItems: Array<{
    id: DesignerDrawerTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'edit', label: 'Edit', icon: <Wand2 size={18} /> },
    { id: 'text', label: 'Text', icon: <Type size={18} /> },
    { id: 'media', label: 'My media', icon: <Upload size={18} /> },
    { id: 'stock', label: 'Stock', icon: <Images size={18} /> },
    { id: 'visuals', label: 'Visuals', icon: <Shapes size={18} /> },
    { id: 'tools', label: 'Tools', icon: <Wrench size={18} /> },
    { id: 'collage', label: 'Collage', icon: <LayoutGrid size={18} /> },
    { id: 'brand', label: 'Brand', icon: <Palette size={18} /> },
    { id: 'pages', label: 'Pages', icon: <Files size={18} /> },
  ];

  // The rail's width, in one place: the re-open handle is anchored to it.
  const RAIL_WIDTH = 70;

  // A nested panel is a touch surface: 40px swatches and 48px rows need the extra width, and
  // the drawer sits beside the bar, so it can afford it without crowding the canvas.
  const drawerWidthClass = sidePanel
    ? 'w-[336px]'
    : activeDrawer === 'edit' ||
        activeDrawer === 'media' ||
        activeDrawer === 'brand' ||
        activeDrawer === 'visuals' ||
        activeDrawer === 'collage' ||
        activeDrawer === 'stock' ||
        activeDrawer === 'tools'
      ? 'w-[296px]'
      : 'w-[268px]';

  // The Edit drawer follows the selection, so its title does too: page setup, one element, or a group.
  const editMode =
    selectedElementIds.length === 0 ? 'Page' : selectedElementIds.length === 1 ? 'Selection' : 'Arrange';
  const drawerTitle =
    pane === 'edit'
      ? editMode
      : pane === 'text'
      ? 'Text editing'
      : pane === 'media'
      ? 'My media'
      : pane === 'visuals'
      ? 'Add visuals'
      : pane === 'collage'
      ? 'Collage'
      : pane === 'stock'
      ? 'Stock art'
      : pane === 'tools'
      ? 'Tools'
      : pane === 'brand'
      ? 'Brand Studio'
      : activeDrawer === 'pages'
        ? 'Pages'
        : 'Settings';

  return (
    <div className="flex h-full flex-shrink-0 z-30 relative select-none touch-manipulation">
      {/* 1. Labeled Vertical Icon Rail (70px touch-friendly — Microsoft Designer style) */}
      <aside
        className="w-[70px] h-full bg-surface border-r border-line flex flex-col items-center justify-between py-2.5 flex-shrink-0"
        aria-label="Designer Studio Rail"
      >
        <div className="flex w-full min-h-0 flex-1 flex-col items-center gap-1.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {mainRailItems.map((item) => {
            const isActive = drawerOpen && activeDrawer === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRailTab(item.id)}
                className={`w-[58px] min-h-[50px] py-2 rounded-tile flex flex-col items-center justify-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95 ${
                  isActive
                    ? 'bg-accent-soft text-accent-ink shadow-2xs'
                    : 'text-ink-secondary hover:text-ink hover:bg-accent-soft-hover'
                }`}
                title={item.label}
              >
                {item.icon}
                <span className="text-2xs font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom-pinned Settings */}
        <div className="pt-2 border-t border-line flex flex-col items-center flex-shrink-0">
          <button
            type="button"
            onClick={() => handleSelectRailTab('settings')}
            className={`w-[58px] min-h-[50px] py-2 rounded-[12px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95 ${
              drawerOpen && activeDrawer === 'settings'
                ? 'bg-[#efeafd] text-[#5c4bb8] shadow-2xs'
                : 'text-[#4a5661] hover:text-[#161a22] hover:bg-[#f4f2ff]'
            }`}
            title="Settings"
          >
            <Settings size={18} />
            <span className="text-[10.5px] font-medium leading-none">Settings</span>
          </button>
        </div>
      </aside>

      {/* 2. Single Expandable Left Studio Drawer */}
      {drawerVisible && (
        <div className="h-full flex items-stretch relative">
          {pane === 'pages' ? (
            <div className="h-full flex">
              {/* Pages: page list, spreads, booklet maths, reorder, rename, master page. Layers is
                  not in here — it is the pinned panel on the sheet bar. */}
              <PageThumbnails />
            </div>
          ) : (
            <div
              className={`${drawerWidthClass} h-full bg-white border-r border-[#e5e9ee] flex flex-col overflow-hidden`}
            >
              {pane !== 'stock' && (
                <div className="px-3.5 py-3 border-b border-[#e5e9ee] flex items-center justify-between flex-shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {sidePanel && (
                      <button
                        type="button"
                        onClick={() => {
                          // Closing the panel returns to the pane you were on rather than
                          // taking the drawer down with it.
                          setDrawerOpen(true);
                          sidePanel.close();
                        }}
                        aria-label="Back to the edit panel"
                        title="Back"
                        className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-full text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] transition cursor-pointer flex-shrink-0 touch-manipulation"
                      >
                        <ChevronLeft size={18} />
                      </button>
                    )}
                    <h2 className="text-xs font-semibold text-[#161a22] truncate">
                      {sidePanel ? sidePanel.title : drawerTitle}
                    </h2>
                  </div>
                </div>
              )}

              {pane === 'brand' ? (
                <DesignerBrandPanel />
              ) : pane === 'settings' ? (
                <DesignerSettingsPanel />
              ) : pane === 'visuals' ? (
                <React.Suspense
                  fallback={<div className="p-3 text-meta text-ink-muted">Loading visuals…</div>}
                >
                  <DesignerVisualsPanel onOpenMyMedia={() => setActiveDrawer('media')} />
                </React.Suspense>
              ) : pane === 'collage' ? (
                <React.Suspense
                  fallback={<div className="p-3 text-meta text-ink-muted">Loading collage…</div>}
                >
                  <DesignerCollagePanel />
                </React.Suspense>
              ) : pane === 'stock' ? (
                /* All sources, filters, key bar, paging and credits, untouched. The rail
                   hides its own drawer header here: the panel brings an inspector-style
                   one, and two stacked titles is noise. */
                <StockArtPanel embedded />
              ) : pane === 'tools' ? (
                /* Tools launches the jobs that begin with material — collage, tarpaulin, the
                   storybook kit — and the kit opens in place, inside this drawer. */
                <div className="flex-1 min-h-0 flex flex-col">
                  <SidebarTools showLabel={false} />
                </div>
              ) : pane === 'media' ? (
                <DesignerMediaPanel
                  uploads={uploads}
                  onFiles={handleUploadFiles}
                  onPlace={handlePlaceUpload}
                  onDelete={handleDeleteUpload}
                  onClear={handleClearUploads}
                  onOpenVisuals={() => setActiveDrawer('visuals')}
                  onOpenAI={() => setIsAIImageModalOpen(true)}
                  onOpenStock={() => setActiveDrawer('stock')}
                  notice={uploadNotice}
                />
              ) : sidePanel ? (
                <div key={`side-panel-${sidePanel.title}`} className="flex-1 overflow-y-auto p-3">
                  {isWordArtSection(textControlSection) ? (
                    <WordArtRailPanel variant="pane" />
                  ) : textControlSection ? (
                    <TextControlsPanel variant="pane" />
                  ) : colourControl ? (
                    <ColourControlPanel />
                  ) : (
                    <CollageControlsPanel variant="pane" />
                  )}
                </div>
              ) : (
                <div key={`pane-${pane}`} className="flex-1 overflow-y-auto p-3 space-y-4">
                  {pane === 'edit' && <DesignerEditPanel />}

                  {pane === 'text' && (
                    <>
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            addTextBox({
                              text: 'Add a heading',
                              fontSize: 36,
                              fontWeight: 'bold',
                              height: 64,
                            })
                          }
                          className="w-full text-left px-3 py-2.5 rounded-[10px] bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-sm font-bold transition cursor-pointer"
                        >
                          Add a heading
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            addTextBox({
                              text: 'Add a subheading',
                              fontSize: 22,
                              fontWeight: 'bold',
                              height: 48,
                            })
                          }
                          className="w-full text-left px-3 py-2 rounded-[10px] border border-[#e5e9ee] bg-[#f8fafb] hover:bg-[#f4f2ff] text-[#161a22] text-xs font-semibold transition cursor-pointer"
                        >
                          Add a subheading
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            addTextBox({
                              text: 'Add a little bit of body text',
                              fontSize: 14,
                              height: 44,
                            })
                          }
                          className="w-full text-left px-3 py-2 rounded-[10px] border border-[#e5e9ee] bg-white hover:bg-[#f4f2ff] text-[#4a5661] text-xs transition cursor-pointer"
                        >
                          Add body text
                        </button>
                      </div>

                      {/* The two ways to dress a title, in the place the styles already lived:
                          WordArt paints one line, a lockup inserts the whole block. Same purple as
                          `Add a heading` and the active filter pill, because it is the same kind of
                          choice. */}
                      <div
                        role="tablist"
                        aria-label="Text presets"
                        className="flex items-center gap-0.5 rounded-[10px] border border-[#e5e9ee] bg-[#f8fafb] p-0.5"
                        data-text-pane-toggle="true"
                      >
                        {(
                          [
                            { id: 'wordart', label: 'WordArt' },
                            { id: 'lockups', label: 'Title Lockups' },
                          ] as const
                        ).map((option) => {
                          const selected = textPane === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              role="tab"
                              aria-selected={selected}
                              onClick={() => setTextPane(option.id)}
                              className={`h-7 flex-1 rounded-[8px] text-[11px] font-semibold transition cursor-pointer ${
                                selected
                                  ? 'bg-[#6e56cf] text-white shadow-xs'
                                  : 'text-[#4a5661] hover:text-[#161a22]'
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>

                      {textPane === 'wordart' ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#4a5661]">
                              {selectedTextElement ? 'Apply Style Preset' : 'Text & WordArt Styles'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsWordArtModalOpen(true)}
                              className="text-[11px] font-semibold text-[#6e56cf] hover:underline cursor-pointer"
                            >
                              AI Ideas →
                            </button>
                          </div>
                          <WordArtPresetGrid
                            styles={WORD_ART_GALLERY_STYLES}
                            activeId={selectedTextElement?.wordArtStyle}
                            onPick={(styleId) => {
                              // Same write as the rail panel and the ideas modal — this one used to keep the
                              // old preset's overrides, so a 3D depth set on one style followed you to the
                              // next. See `wordArtPresetPatch`.
                              if (selectedTextElement) {
                                updateElement(selectedTextElement.id, wordArtPresetPatch(styleId));
                              } else {
                                addTextBox({
                                  text: 'HEADLINE',
                                  fontSize: 38,
                                  fontWeight: 'bold',
                                  ...wordArtPresetPatch(styleId),
                                  width: 360,
                                  height: 84,
                                });
                              }
                            }}
                          />
                        </div>
                      ) : (
                        /* The card stack carries its own header (`Title Lockups`) and its own
                           All / Buwan ng Wika chips; `AI Ideas →` stays with the WordArt half,
                           because it opens the WordArt idea picker. */
                        <React.Suspense fallback={null}>
                          <TitleLockupsPane />
                        </React.Suspense>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/*
           * The one handle, always on the drawer's right edge (`right-0` + `translate-x-1/2` puts half inside
           * the drawer, half over the canvas — the drawer's own width never has to be known, which matters
           * because `PageThumbnails` brings its own).
           *
           * It is not gated separately: it lives inside the `drawerVisible` block, so it exists exactly when
           * the drawer does. And it closes the whole stack — folding with a colour panel open used to leave
           * the panel holding the drawer up, with the re-open tab drawn beside its own collapse tab. One
           * press now means "put the drawer away".
           */}
          <button
            type="button"
            onClick={() => {
              closeTextControl();
              closeCollageControl();
              dismissColourControl();
              setDrawerOpen(false);
            }}
            className="absolute right-0 top-1/2 z-40 flex h-14 w-6 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border border-[#e5e9ee] bg-white text-[#6a7682] shadow-sm transition hover:border-[#d9d0f7] hover:text-[#5c4bb8] cursor-pointer touch-manipulation active:scale-95"
            title="Collapse drawer"
            aria-label="Collapse drawer"
          >
            <ChevronLeft size={15} />
          </button>
        </div>
      )}

      {/*
       * Re-open tab, when nothing is open at all. Not `!drawerOpen`: a nested panel (the colour panel, the
       * font list, a collage layout) keeps `drawerVisible` true while `drawerOpen` is false, and testing the
       * wrong flag put this tab *and* the collapse tab on screen at once, six pixels apart.
       */}
      {!drawerVisible && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          style={{ left: RAIL_WIDTH }}
          className="absolute top-1/2 z-40 flex h-14 w-6 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border border-[#e5e9ee] bg-white text-[#6a7682] shadow-sm transition hover:border-[#d9d0f7] hover:text-[#5c4bb8] cursor-pointer touch-manipulation active:scale-95"
          title="Open the studio drawer"
          aria-label="Open the studio drawer"
        >
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
};
