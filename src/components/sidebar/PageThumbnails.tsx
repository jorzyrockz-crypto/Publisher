import React, { useEffect, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import {
  Plus,
  Copy,
  Trash2,
  Layers,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Edit3,
} from 'lucide-react';
import { PublisherElement, Page } from '../../types/publisher';
import { ElementRenderer } from '../canvas/ElementRenderer';
import { buildPatternBackgroundStyle } from '../../utils/patternGenerator';
import { MASTER_PAGE_PRESETS } from '../../constants/masterPresets';
import { buildBookletSheets } from '../../utils/printUtils';
import { useResizablePanel, useWindowWidth } from '../../hooks/useResizablePanel';
import { PAPER_CANVAS } from '../../utils/paperCanvas';

const MemoThumbnailElements = React.memo(
  ({
    masterEls,
    pageElements,
    pageNumber,
    totalPages,
  }: {
    masterEls: PublisherElement[];
    pageElements: PublisherElement[];
    pageNumber: number;
    totalPages: number;
  }) => (
    <>
      {[...masterEls, ...pageElements]
        .filter((el) => el.visible !== false)
        .map((el) => (
          <div
            key={el.id}
            style={{
              position: 'absolute',
              left: `${el.x}px`,
              top: `${el.y}px`,
              width: `${el.width}px`,
              height: `${el.height}px`,
              transform: `rotate(${el.rotation}deg)`,
              transformOrigin: 'center center',
              zIndex: el.zIndex,
              opacity: el.opacity !== undefined ? el.opacity : 1,
            }}
          >
            <ElementRenderer
              element={el}
              isSelected={false}
              pageNumber={pageNumber}
              totalPages={totalPages}
            />
          </div>
        ))}
    </>
  )
);

export const PageThumbnails: React.FC = () => {
  const {
    project,
    isEditingMaster,
    setIsEditingMaster,
    toggleMasterPageVisibility,
    masterPages,
    activeMasterId,
    getMasterElementsForPage,
    addMasterPage,
    selectMasterPage,
    renameMasterPage,
    deleteMasterPage,
    assignMasterToPage,
    applyMasterPreset,
    setActivePageIndex,
    addPage,
    addBookletSpread,
    padToBookletMultiple,
    reorderPage,
    renamePage,
    duplicateActivePage,
    deleteActivePage,
  } = usePublisher();

  const [pagesViewMode, setPagesViewMode] = useState<'list' | 'spreads' | 'sheets'>('list');
  const [draggedPageIdx, setDraggedPageIdx] = useState<number | null>(null);
  const [dropTargetPageIdx, setDropTargetPageIdx] = useState<number | null>(null);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renamePageDraft, setRenamePageDraft] = useState('');
  const [renamingMasterId, setRenamingMasterId] = useState<string | null>(null);
  const [renameMasterDraft, setRenameMasterDraft] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(MASTER_PAGE_PRESETS[0]?.id || 'booklet-footer');
  const [pageCtxMenu, setPageCtxMenu] = useState<{
    pageId: string;
    index: number;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    const closeMenu = () => setPageCtxMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  const windowWidth = useWindowWidth();
  const isNarrowViewport = windowWidth < 1024;
  const {
    width: panelWidth,
    isDragging: isResizing,
    onMouseDown: handleResizeStart,
    resetWidth,
  } = useResizablePanel({
    storageKey: 'studiopress_left_panel_width',
    defaultWidth: 224,
    minWidth: 180,
    maxWidth: 360,
    edge: 'right',
  });

  return (
    <div
      style={{ width: panelWidth }}
      className={`bg-white border-r border-[#e5e9ee] flex flex-col h-full select-none flex-shrink-0 ${
        isNarrowViewport ? 'absolute left-0 top-0 bottom-0 z-30 shadow-[0_8px_28px_rgba(28,44,58,0.12)]' : 'relative z-20'
      } ${isResizing ? '' : 'transition-[width] duration-150'}`}
    >
      {/* Drag-to-resize handle on right edge */}
      <div
        onMouseDown={handleResizeStart}
        onDoubleClick={resetWidth}
        title="Drag to resize • Double-click to reset"
        className={`absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize z-30 transition-colors ${
          isResizing ? 'bg-[#6e56cf]' : 'hover:bg-[#6e56cf]/50'
        }`}
      />
      {/* Header: the drawer's name, and the one action you take from it.
          This was a two-tab segmented control. Layers moved out — it is a pinned panel opened from
          the sheet bar — so one job is left in this drawer and there is nothing to segment. The
          add-page target stays 40 px so a finger can hit it. */}
      <div className="flex items-center gap-1.5 px-2.5 pt-2.5 pb-1.5">
        <h2 className="flex-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#6a7682]">Pages</h2>
        <button
          onClick={addPage}
          className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-[9px] border border-[#e5e9ee] bg-white text-[#4a5661] transition hover:border-[#d3c9f9] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] active:scale-95 cursor-pointer"
          title="Add blank page"
          aria-label="Add blank page"
        >
          <Plus size={15} />
        </button>
      </div>
      {/* Pages: the list / spreads / booklet views, in one scroll. There is no second tab to sit
          beside this any more, so the block no longer needs a condition above it. */}
      {(() => {
        const renderThumbCard = (page: Page, idx: number, compact = false) => {
          const isActive = !isEditingMaster && idx === project.activePageIndex;
          const thumbW = compact ? 74 : 128;
          const thumbScale = thumbW / page.width;
          const thumbH = Math.min(compact ? 98 : 165, Math.round(page.height * thumbScale));
          const effectiveScale = Math.min(thumbScale, thumbH / page.height);
          const masterEls = getMasterElementsForPage(page);
          const total = project.pages.length;
          const roleLabel =
            idx === 0
              ? 'Cover'
              : total >= 4 && total % 2 === 0 && idx === total - 1
              ? 'Back'
              : `P${idx + 1}`;
          const assignedMaster = page.hideMaster
            ? null
            : masterPages.find((m) => m.id === (page.masterId || masterPages[0]?.id));
          const isDropTarget = dropTargetPageIdx === idx && draggedPageIdx !== idx;

          return (
            <div
              key={`${page.id}-${compact ? 'c' : 'f'}`}
              draggable
              onDragStart={(e) => {
                setDraggedPageIdx(idx);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (draggedPageIdx !== null && draggedPageIdx !== idx) {
                  setDropTargetPageIdx(idx);
                }
              }}
              onDragLeave={() => {
                if (dropTargetPageIdx === idx) setDropTargetPageIdx(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedPageIdx !== null && draggedPageIdx !== idx) {
                  reorderPage(draggedPageIdx, idx);
                }
                setDraggedPageIdx(null);
                setDropTargetPageIdx(null);
              }}
              onDragEnd={() => {
                setDraggedPageIdx(null);
                setDropTargetPageIdx(null);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setActivePageIndex(idx);
                setPageCtxMenu({
                  pageId: page.id,
                  index: idx,
                  x: Math.min(e.clientX, 180),
                  y: Math.min(e.clientY, window.innerHeight - 260),
                });
              }}
              onClick={() => {
                setIsEditingMaster(false);
                setActivePageIndex(idx);
              }}
              className={`group flex flex-col items-center cursor-pointer ${
                compact ? 'p-1 rounded-xl' : 'p-2 rounded-2xl'
              } transition-all ${
                isActive
                  ? 'bg-[#efeafd] ring-2 ring-indigo-600 shadow-xs'
                  : 'hover:bg-slate-100/70'
              } ${isDropTarget ? 'border-t-2 border-indigo-600' : ''}`}
            >
              <div
                {...PAPER_CANVAS}
                className="bg-white border border-slate-200/90 shadow-sm rounded-lg relative overflow-hidden transition-all group-hover:scale-[1.02]"
                style={{
                  width: `${Math.round(page.width * effectiveScale)}px`,
                  height: `${Math.round(page.height * effectiveScale)}px`,
                  backgroundColor: page.backgroundColor,
                  ...buildPatternBackgroundStyle(page.backgroundPattern, effectiveScale),
                }}
              >
                <div
                  className="pointer-events-none select-none"
                  style={{
                    width: `${page.width}px`,
                    height: `${page.height}px`,
                    transform: `scale(${effectiveScale})`,
                    transformOrigin: 'top left',
                    position: 'relative',
                  }}
                >
                  <MemoThumbnailElements
                    masterEls={masterEls}
                    pageElements={page.elements}
                    pageNumber={idx + 1}
                    totalPages={project.pages.length}
                  />
                </div>

                <div className="absolute top-1 left-1 flex items-center gap-0.5 pointer-events-none">
                  <span
                    className={`${compact ? 'text-[7px] px-1' : 'text-[8px] px-1.5'} py-0.2 font-bold rounded-full ${
                      roleLabel === 'Cover'
                        ? 'bg-[#6e56cf]/85 text-white'
                        : roleLabel === 'Back'
                        ? 'bg-[#6e56cf]/85 text-white'
                        : 'bg-slate-900/55 text-white'
                    }`}
                  >
                    {roleLabel}
                  </span>
                  {!compact && page.hideMaster && (
                    <span className="text-[7.5px] font-bold px-1 py-0.2 rounded-full bg-amber-500/85 text-white">
                      No Master
                    </span>
                  )}
                  {!compact && !page.hideMaster && assignedMaster && masterPages.length > 1 && (
                    <span className="text-[7.5px] font-bold px-1 py-0.2 rounded-full bg-slate-700/75 text-white">
                      {assignedMaster.name}
                    </span>
                  )}
                </div>

                <div className="absolute bottom-1 right-1 bg-slate-900/60 backdrop-blur-xs text-white text-[8.5px] font-mono font-bold px-1.5 py-0.2 rounded-full pointer-events-none">
                  {idx + 1}
                </div>
              </div>

              {!compact && (
                <div className="flex items-center justify-between w-full mt-2 px-1 text-xs text-slate-600">
                  {renamingPageId === page.id ? (
                    <input
                      autoFocus
                      value={renamePageDraft}
                      onChange={(e) => setRenamePageDraft(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onBlur={() => {
                        if (renamePageDraft.trim()) renamePage(page.id, renamePageDraft);
                        setRenamingPageId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (renamePageDraft.trim()) renamePage(page.id, renamePageDraft);
                          setRenamingPageId(null);
                        } else if (e.key === 'Escape') {
                          setRenamingPageId(null);
                        }
                      }}
                      className="flex-1 bg-white border border-[#d3c9f9] rounded px-1 py-0.5 text-[10.5px] outline-none"
                    />
                  ) : (
                    <span
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setRenamingPageId(page.id);
                        setRenamePageDraft(page.name || `Page ${idx + 1}`);
                      }}
                      className={`truncate font-medium text-[11px] ${
                        isActive ? 'text-[#5c4bb8] font-bold' : ''
                      }`}
                      title="Click to jump to page, double-click to rename, drag to reorder"
                    >
                      {page.name || `Page ${idx + 1}`}
                    </span>
                  )}

                  {/* Always visible: a control that only appears on hover cannot be used on
                      a touch screen, and this panel is the drawer a tablet gets. */}
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePageIndex(idx);
                        duplicateActivePage();
                      }}
                      className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-[8px] text-slate-500 transition hover:bg-[#efeafd] hover:text-[#5c4bb8]"
                      title="Duplicate page"
                      aria-label="Duplicate page"
                    >
                      <Copy size={13} />
                    </button>
                    {project.pages.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePageIndex(idx);
                          deleteActivePage();
                        }}
                        className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-[8px] text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                        title="Delete page"
                        aria-label="Delete page"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        };

        // Build Reading Spreads & Booklet Print Sheet Pairs
        const spreadPairs: { label: string; items: { page: Page; index: number }[] }[] = [];
        if (project.pages.length > 0) {
          spreadPairs.push({ label: 'Front Cover', items: [{ page: project.pages[0], index: 0 }] });
          for (let i = 1; i < project.pages.length; i += 2) {
            if (i === project.pages.length - 1) {
              spreadPairs.push({ label: 'Back Cover', items: [{ page: project.pages[i], index: i }] });
            } else {
              spreadPairs.push({
                label: `Spread P${i + 1}–${i + 2}`,
                items: [
                  { page: project.pages[i], index: i },
                  { page: project.pages[i + 1], index: i + 1 },
                ],
              });
            }
          }
        }
        const bookletPrintSheets = buildBookletSheets(project.pages, 'both');

        return (
          <div className="flex-1 overflow-y-auto px-2.5 pb-3 pt-1 space-y-2.5 relative">
            {/* View options and booklet maths. No card, no tint: the chips are the structure
                and the panel is one surface from the tabs down. */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-1 bg-[#f3f5f7] p-1 rounded-[10px]">
                {(
                  [
                    { id: 'list', label: 'List' },
                    { id: 'spreads', label: 'Spreads' },
                    { id: 'sheets', label: 'Print Pairs' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPagesViewMode(m.id)}
                    className={`min-h-[36px] touch-manipulation rounded-[7px] text-[10.5px] font-semibold transition cursor-pointer ${
                      pagesViewMode === m.id
                        ? 'bg-white text-[#5c4bb8] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 px-1">
                <span>{project.pages.length} {project.pages.length === 1 ? 'page' : 'pages'}</span>
                <span className="text-[#5c4bb8]">
                  {Math.ceil(project.pages.length / 4)} booklet {Math.ceil(project.pages.length / 4) === 1 ? 'sheet' : 'sheets'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={addBookletSpread}
                  className="min-h-[36px] touch-manipulation rounded-[9px] bg-[#f3f5f7] text-[10.5px] font-semibold text-slate-700 transition hover:bg-[#efeafd] hover:text-[#5c4bb8]"
                  title="Add two facing pages (one spread)"
                >
                  +2 Spread
                </button>
                <button
                  type="button"
                  onClick={padToBookletMultiple}
                  disabled={project.pages.length % 4 === 0}
                  className={`min-h-[36px] touch-manipulation rounded-[9px] text-[10.5px] font-semibold transition ${
                    project.pages.length % 4 === 0
                      ? 'bg-emerald-50 text-emerald-700 cursor-default'
                      : 'bg-[#f3f5f7] text-slate-700 hover:bg-[#efeafd] hover:text-[#5c4bb8]'
                  }`}
                  title="Pad pages to a multiple of 4 for saddle-stitch booklet printing"
                >
                  {project.pages.length % 4 === 0 ? '4× Ready ✓' : 'Pad 4×'}
                </button>
              </div>
            </div>

            {pagesViewMode === 'list' &&
              project.pages.map((page, idx) => renderThumbCard(page, idx, false))}

            {pagesViewMode === 'spreads' &&
              spreadPairs.map((sp, spIdx) => (
                <div
                  key={spIdx}
                  className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-1.5 space-y-1"
                >
                  <div className="text-[9.5px] font-bold text-slate-500 text-center">
                    {sp.label}
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    {sp.items.map((item) => renderThumbCard(item.page, item.index, true))}
                  </div>
                </div>
              ))}

            {pagesViewMode === 'sheets' &&
              bookletPrintSheets.map((bs, bsIdx) => (
                <div
                  key={bsIdx}
                  className="bg-[#efeafd] border border-[#d3c9f9]/70 rounded-xl p-1.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-[9px] font-bold text-[#5c4bb8] px-1">
                    <span>
                      Sheet {bs.sheetNumber} • {bs.side}
                    </span>
                    <span className="font-mono">
                      {bs.leftPageNum ? `P${bs.leftPageNum}` : 'Blank'} |{' '}
                      {bs.rightPageNum ? `P${bs.rightPageNum}` : 'Blank'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 place-items-center">
                    {bs.leftPage && bs.leftPageNum ? (
                      renderThumbCard(bs.leftPage, bs.leftPageNum - 1, true)
                    ) : (
                      <div className="w-[74px] h-[94px] border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-[9px] text-slate-400">
                        Blank
                      </div>
                    )}
                    {bs.rightPage && bs.rightPageNum ? (
                      renderThumbCard(bs.rightPage, bs.rightPageNum - 1, true)
                    ) : (
                      <div className="w-[74px] h-[94px] border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-[9px] text-slate-400">
                        Blank
                      </div>
                    )}
                  </div>
                </div>
              ))}

            {pageCtxMenu && (() => {
              const targetPg = project.pages[pageCtxMenu.index];
              if (!targetPg) return null;
              return (
                <div
                  style={{ top: `${pageCtxMenu.y}px`, left: `${pageCtxMenu.x}px` }}
                  onClick={(e) => e.stopPropagation()}
                  className="fixed z-50 w-44 bg-white border border-slate-200 rounded-xl shadow-xl py-1 px-1 text-[11px] text-slate-700"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingPageId(targetPg.id);
                      setRenamePageDraft(targetPg.name || `Page ${pageCtxMenu.index + 1}`);
                      setPageCtxMenu(null);
                    }}
                    className="w-full px-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-2 font-medium"
                  >
                    <Edit3 size={11} className="text-slate-500" />
                    <span>Rename Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePageIndex(pageCtxMenu.index);
                      duplicateActivePage();
                      setPageCtxMenu(null);
                    }}
                    className="w-full px-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-2 font-medium"
                  >
                    <Copy size={11} className="text-slate-500" />
                    <span>Duplicate</span>
                  </button>
                  {pageCtxMenu.index > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        reorderPage(pageCtxMenu.index, pageCtxMenu.index - 1);
                        setPageCtxMenu(null);
                      }}
                      className="w-full px-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-2 font-medium"
                    >
                      <ArrowUp size={11} className="text-slate-500" />
                      <span>Move Up</span>
                    </button>
                  )}
                  {pageCtxMenu.index < project.pages.length - 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        reorderPage(pageCtxMenu.index, pageCtxMenu.index + 1);
                        setPageCtxMenu(null);
                      }}
                      className="w-full px-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-2 font-medium"
                    >
                      <ArrowDown size={11} className="text-slate-500" />
                      <span>Move Down</span>
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100" />
                  <div className="px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                    Assign Master
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      assignMasterToPage(targetPg.id, null);
                      setPageCtxMenu(null);
                    }}
                    className={`w-full px-2 py-1 rounded-lg hover:bg-amber-50 flex items-center justify-between font-medium ${
                      targetPg.hideMaster ? 'text-amber-700 font-bold bg-amber-50/70' : ''
                    }`}
                  >
                    <span>None (Cover)</span>
                    {targetPg.hideMaster && <span>✓</span>}
                  </button>
                  {masterPages.map((mp) => {
                    const isAssigned = !targetPg.hideMaster && (targetPg.masterId || masterPages[0]?.id) === mp.id;
                    return (
                      <button
                        key={mp.id}
                        type="button"
                        onClick={() => {
                          assignMasterToPage(targetPg.id, mp.id);
                          setPageCtxMenu(null);
                        }}
                        className={`w-full px-2 py-1 rounded-lg hover:bg-[#efeafd] flex items-center justify-between font-medium ${
                          isAssigned ? 'text-[#5c4bb8] font-bold bg-[#efeafd]' : ''
                        }`}
                      >
                        <span className="truncate">{mp.name}</span>
                        {isAssigned && <span>✓</span>}
                      </button>
                    );
                  })}
                  {project.pages.length > 1 && (
                    <>
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={() => {
                          setActivePageIndex(pageCtxMenu.index);
                          deleteActivePage();
                          setPageCtxMenu(null);
                        }}
                        className="w-full px-2 py-1 rounded-lg hover:bg-rose-50 text-rose-600 flex items-center gap-2 font-semibold"
                      >
                        <Trash2 size={11} />
                        <span>Delete Page</span>
                      </button>
                    </>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* Master Pages Drawer (visible when editing Master) */}
      {isEditingMaster && (
        <div className="p-2.5 border-t border-amber-200 bg-amber-50/70 space-y-2 text-[10.5px]">
          <div className="flex items-center justify-between">
      <span className="font-bold text-amber-900 uppercase tracking-wider text-[9.5px]">
        Master Pages ({masterPages.length})
      </span>
      <button
        type="button"
        onClick={() => addMasterPage()}
        className="px-1.5 py-0.5 rounded-md bg-amber-500 hover:bg-amber-600 text-white font-bold text-[9.5px] flex items-center gap-0.5 transition"
        title="Add New Master Page"
      >
        <Plus size={10} />
        <span>New</span>
      </button>
          </div>

          <div className="space-y-1 max-h-28 overflow-y-auto">
      {masterPages.map((mp) => {
        const isSelectedMaster = mp.id === activeMasterId;
        return (
          <div
            key={mp.id}
            onClick={() => selectMasterPage(mp.id)}
            className={`flex items-center justify-between px-2 py-1 rounded-lg cursor-pointer transition ${
              isSelectedMaster
                ? 'bg-amber-500 text-white font-bold shadow-2xs'
                : 'bg-white/80 hover:bg-white text-slate-700 border border-amber-200/70'
            }`}
          >
            {renamingMasterId === mp.id ? (
              <input
                autoFocus
                value={renameMasterDraft}
                onChange={(e) => setRenameMasterDraft(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onBlur={() => {
                  if (renameMasterDraft.trim()) renameMasterPage(mp.id, renameMasterDraft);
                  setRenamingMasterId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (renameMasterDraft.trim()) renameMasterPage(mp.id, renameMasterDraft);
                    setRenamingMasterId(null);
                  } else if (e.key === 'Escape') {
                    setRenamingMasterId(null);
                  }
                }}
                className="flex-1 bg-white text-slate-800 rounded px-1 py-0 text-[10px] outline-none"
              />
            ) : (
              <span
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setRenamingMasterId(mp.id);
                  setRenameMasterDraft(mp.name);
                }}
                className="truncate flex-1"
                title="Double-click to rename master"
              >
                {mp.name} ({mp.elements.length})
              </span>
            )}
            {masterPages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteMasterPage(mp.id);
                }}
                className={`p-0.5 rounded transition ${
                  isSelectedMaster
                    ? 'hover:bg-amber-600 text-white/90'
                    : 'hover:bg-rose-50 text-slate-400 hover:text-rose-600'
                }`}
                title="Delete Master Page"
              >
                <Trash2 size={10} />
              </button>
            )}
          </div>
        );
      })}
          </div>

          <div className="flex items-center gap-1 pt-0.5">
      <select
        value={selectedPresetId}
        onChange={(e) => setSelectedPresetId(e.target.value)}
        className="flex-1 bg-white border border-amber-200 rounded-lg px-1.5 py-1 text-[9.5px] font-medium text-slate-700 outline-none"
      >
        {MASTER_PAGE_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => applyMasterPreset(selectedPresetId)}
        className="px-2 py-1 rounded-lg bg-[#6e56cf] hover:bg-[#5c4bb8] text-white font-bold text-[9.5px] transition whitespace-nowrap"
        title="Apply selected preset elements to this Master Page"
      >
        Apply
      </button>
          </div>
        </div>
      )}

      {/* Bottom Interactive Master Page Controls */}
      <div className="p-2.5 border-t border-slate-200/80 bg-slate-50/80 text-[11px] flex items-center justify-between gap-1.5">
        <button
          onClick={() => setIsEditingMaster(!isEditingMaster)}
          className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1.5 transition ${
            isEditingMaster
              ? 'bg-amber-500 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-[#efeafd] hover:text-[#5c4bb8]'
          }`}
          title="Edit Master Page (headers, footers, page numbers applied to all pages)"
        >
          <Layers size={11} />
          <span>{isEditingMaster ? 'Exit Master' : 'Master Page'}</span>
        </button>

        <button
          onClick={toggleMasterPageVisibility}
          className={`p-1.5 rounded-lg border transition ${
            project.masterPage?.showOnAllPages !== false
              ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
              : 'bg-white border-slate-200 text-slate-400'
          }`}
          title="Toggle Master Page Elements Visibility"
        >
          {project.masterPage?.showOnAllPages !== false ? (
            <Eye size={12} />
          ) : (
            <EyeOff size={12} />
          )}
        </button>
      </div>
    </div>
  );
};
