import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Folder,
  FolderMinus,
  FolderPlus,
  GripVertical,
  Image as ImageIcon,
  Lock,
  Minus,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Square,
  Table as TableIcon,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import type { PublisherElement } from '../../types/publisher';
import { POPOVER_ROW, POPOVER_ROW_ACTIVE, POPOVER_ROW_IDLE } from '../common/popoverTokens';
import { getLayerLabel, useCurrentLayers } from './layersModel';
import { requestRevealElement } from '../../utils/revealElement';
import { LayerRowMenu } from './LayerRowMenu';
import { GroupColorMenu } from './GroupColorMenu';
import { groupMetaFor } from '../../constants/elementGroups';

/**
 * The Layers body — the content of the pinned panel, and only the content.
 *
 * It owns no container: no border, no shadow, no width, no dismissal. `PinnedPanel` supplies all of
 * that, which is why the drawer could lose its copy without touching this file.
 *
 * The list is a *tree of one level*: loose layers, and folders. A group is a folder you can name and
 * colour, and you make one by dragging a layer onto another layer — the gesture people already use
 * to stack things. Dropping in the middle of a row files the layer into it; dropping on the top or
 * bottom edge still reorders, so both gestures live on the same drag without a modifier.
 *
 *   · click selects · Ctrl/Cmd-click toggles · Shift-click selects a range in *row* order
 *   · right-click, or press-and-hold on touch, opens the row menu
 *   · two or more selected shows the action bar — group, ungroup, front, back, duplicate, delete
 *   · `Ctrl+G` / `Ctrl+]` / `Ctrl+[` are the canvas's own handlers, not a second implementation
 */

function getLayerIcon(el: PublisherElement) {
  switch (el.type) {
    case 'text':
      return <Type size={12} className="text-[#5c4bb8]" />;
    case 'shape':
      return <Square size={12} className="text-blue-600" />;
    case 'image':
      return <ImageIcon size={12} className="text-purple-600" />;
    case 'table':
      return <TableIcon size={12} className="text-amber-600" />;
    case 'qr':
      return <QrCode size={12} className="text-slate-800" />;
    case 'line':
      return <Minus size={12} className="text-slate-500" />;
    default:
      return <Sparkles size={12} className="text-amber-500" />;
  }
}

const LONG_PRESS_MS = 450;

type DropIntent = 'above' | 'below' | 'into';
type DropState = { id: string; intent: DropIntent } | null;

type LayerRow =
  | { kind: 'group'; groupId: string; members: PublisherElement[] }
  | { kind: 'element'; el: PublisherElement };

export const LayersPanel: React.FC = () => {
  const {
    project,
    activePage,
    selectedElementIds,
    isEditingMaster,
    setActivePageIndex,
    addPage,
    selectElement,
    selectElements,
    toggleElementLock,
    toggleElementVisibility,
    renameElement,
    reorderElementLayer,
    groupSelected,
    ungroupSelected,
    elementGroups,
    addElementsToGroup,
    setGroupMeta,
    bringToFront,
    sendToBack,
    duplicateSelectedElements,
    deleteSelectedElements,
  } = usePublisher();

  const layers = useCurrentLayers();
  const [search, setSearch] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [renamingGroupId, setRenamingGroupId] = useState<string | null>(null);
  const [groupDraft, setGroupDraft] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  /** Touch-friendly multi-select toggle: tapping rows or folders adds/toggles without Ctrl/Shift. */
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  /** Where a Shift-click starts counting from. */
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ el: PublisherElement; x: number; y: number } | null>(null);
  const [colorMenu, setColorMenu] = useState<{ groupId: string; color: string; x: number; y: number } | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [drop, setDrop] = useState<DropState>(null);
  const longPressTimer = useRef<number | null>(null);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return layers;
    return layers.filter((el) => getLayerLabel(el).toLowerCase().includes(needle));
  }, [layers, search]);

  /** Folders sit where their topmost member sits; members lose their own top-level row. */
  const rows = useMemo(() => {
    const out: LayerRow[] = [];
    const seenGroups = new Set<string>();
    visible.forEach((el) => {
      if (el.groupId) {
        if (seenGroups.has(el.groupId)) return;
        seenGroups.add(el.groupId);
        out.push({
          kind: 'group',
          groupId: el.groupId,
          members: visible.filter((member) => member.groupId === el.groupId),
        });
      } else {
        out.push({ kind: 'element', el });
      }
    });
    return out;
  }, [visible]);

  /** Selection ranges follow what is on screen, folders included. */
  const flatIds = useMemo(
    () => rows.flatMap((row) => (row.kind === 'group' ? row.members.map((m) => m.id) : [row.el.id])),
    [rows],
  );

  const commitRename = (id: string) => {
    const next = draft.trim();
    if (next) renameElement(id, next);
    setRenamingId(null);
  };

  const startRename = (el: PublisherElement) => {
    setRenamingId(el.id);
    setDraft(getLayerLabel(el));
  };

  const commitGroupRename = (groupId: string) => {
    const next = groupDraft.trim();
    if (next) setGroupMeta(groupId, { name: next });
    setRenamingGroupId(null);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const openMenu = (el: PublisherElement, x: number, y: number) => {
    if (!selectedElementIds.includes(el.id)) selectElement(el.id, false);
    setMenu({ el, x, y });
  };

  const handleElementClick = (event: React.MouseEvent, el: PublisherElement) => {
    if (renamingId || renamingGroupId) return;
    if (event.shiftKey && anchorId) {
      const from = flatIds.indexOf(anchorId);
      const to = flatIds.indexOf(el.id);
      if (from !== -1 && to !== -1) {
        const [start, end] = from <= to ? [from, to] : [to, from];
        selectElements(flatIds.slice(start, end + 1));
        return;
      }
    }
    const additive = multiSelectMode || event.ctrlKey || event.metaKey;
    selectElement(el.id, additive);
    if (!additive) setAnchorId(el.id);
    /*
     * And go and look at it. The panel exists for the objects you cannot click — behind a picture, off the paper, far
     * down a busy page — so a plain click has to put the thing where you can see it, or the list has only half done
     * its job: the ring appears somewhere off screen and you learn nothing about which layer you picked.
     *
     * Ctrl/Cmd is building a set and Shift is extending a range, so both leave the view alone; Alt is the explicit "just
     * select it": useful when the object is under your cursor already and a scroll would move the page out from under
     * the pointer you are about to drag with.
     */
    if (!additive && !event.altKey) requestRevealElement(el.id);
  };

  const handleDragOver = (
    event: React.DragEvent,
    id: string,
    kind: 'group' | 'element',
  ) => {
    event.preventDefault();
    if (!draggedId || draggedId === id) return;
    let intent: DropIntent;
    if (kind === 'group') {
      intent = 'into';
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      const ratio = (event.clientY - rect.top) / Math.max(1, rect.height);
      intent = ratio <= 0.3 ? 'above' : ratio >= 0.7 ? 'below' : 'into';
    }
    if (drop?.id !== id || drop?.intent !== intent) setDrop({ id, intent });
  };

  const resetDrag = () => {
    setDraggedId(null);
    setDrop(null);
  };

  const dropOnElement = (event: React.DragEvent, el: PublisherElement) => {
    event.preventDefault();
    const intent = drop?.id === el.id ? drop.intent : 'above';
    const dragged = draggedId;
    resetDrag();
    if (!dragged || dragged === el.id) return;
    if (intent === 'into') {
      // Onto a layer that is already in a folder: file it there. Onto a loose layer: make a folder.
      if (el.groupId) addElementsToGroup([dragged], el.groupId);
      else addElementsToGroup([dragged, el.id]);
    } else {
      reorderElementLayer(dragged, el.id);
    }
  };

  const dropOnGroup = (event: React.DragEvent, groupId: string) => {
    event.preventDefault();
    const dragged = draggedId;
    const intent = drop?.id === groupId ? drop.intent : 'into';
    resetDrag();
    if (!dragged || intent !== 'into') return;
    addElementsToGroup([dragged], groupId);
  };

  const dropHighlight = (id: string) => {
    if (drop?.id !== id) return '';
    if (drop.intent === 'into') return 'ring-1 ring-[#5c4bb8] bg-[#f4f2ff]';
    if (drop.intent === 'above') return 'shadow-[inset_0_2px_0_#5c4bb8]';
    return 'shadow-[inset_0_-2px_0_#5c4bb8]';
  };

  const renderElementRow = (el: PublisherElement, nestedColor?: string) => {
    const isSelected = selectedElementIds.includes(el.id);
    const isHidden = el.visible === false;
    const isRenaming = renamingId === el.id;
    return (
      <div
        key={el.id}
        role="button"
        tabIndex={isRenaming ? -1 : 0}
        aria-pressed={isSelected}
        aria-label={getLayerLabel(el)}
        draggable={!isRenaming}
        onClick={(event) => handleElementClick(event, el)}
        onKeyDown={(event) => {
          if (isRenaming) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            selectElement(el.id, event.ctrlKey || event.metaKey);
          }
          if (event.key === 'F2') {
            event.preventDefault();
            startRename(el);
          }
        }}
        onDoubleClick={() => startRename(el)}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          openMenu(el, event.clientX, event.clientY);
        }}
        onPointerDown={(event) => {
          // Touch has no right-click: press and hold is the row menu. Mouse keeps the click.
          if (event.pointerType === 'mouse') return;
          const { clientX, clientY } = event;
          longPressTimer.current = window.setTimeout(() => {
            longPressTimer.current = null;
            openMenu(el, clientX, clientY);
          }, LONG_PRESS_MS);
        }}
        onPointerUp={cancelLongPress}
        onPointerMove={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onDragStart={() => setDraggedId(el.id)}
        onDragOver={(event) => handleDragOver(event, el.id, 'element')}
        onDragLeave={() => {
          if (drop?.id === el.id) setDrop(null);
        }}
        onDrop={(event) => dropOnElement(event, el)}
        onDragEnd={resetDrag}
        className={`${POPOVER_ROW} group ${isSelected ? POPOVER_ROW_ACTIVE : POPOVER_ROW_IDLE} ${
          isHidden ? 'opacity-60' : ''
        } ${draggedId === el.id ? 'opacity-40' : ''} ${
          nestedColor ? 'border-l-2 pl-1.5' : ''
        } ${dropHighlight(el.id)}`}
        style={nestedColor ? { borderLeftColor: nestedColor } : undefined}
      >
        <GripVertical
          size={10}
          className="-mr-1 flex-shrink-0 cursor-grab text-[#c3c9d2] opacity-0 transition group-hover:opacity-100"
          aria-hidden="true"
        />
        <span className="flex-shrink-0">{getLayerIcon(el)}</span>

        {isRenaming ? (
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => commitRename(el.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commitRename(el.id);
              if (event.key === 'Escape') setRenamingId(null);
            }}
            onClick={(event) => event.stopPropagation()}
            className="min-w-0 flex-1 rounded border border-[#c9bcf6] bg-white px-1 py-0 text-[11px] text-[#161a22] outline-none"
          />
        ) : (
          <span className={`min-w-0 flex-1 truncate ${isHidden ? 'line-through' : ''}`}>
            {getLayerLabel(el)}
          </span>
        )}

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            toggleElementVisibility(el.id);
          }}
          title={isHidden ? 'Show layer' : 'Hide layer'}
          aria-label={isHidden ? 'Show layer' : 'Hide layer'}
          aria-pressed={!isHidden}
          className="flex h-7 w-7 flex-shrink-0 touch-manipulation items-center justify-center rounded-[6px] text-[#6a7682] transition hover:bg-white hover:text-[#3d4854] cursor-pointer"
        >
          {isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            toggleElementLock(el.id);
          }}
          title={el.locked ? 'Unlock layer' : 'Lock layer'}
          aria-label={el.locked ? 'Unlock layer' : 'Lock layer'}
          aria-pressed={Boolean(el.locked)}
          className={`flex h-7 w-7 flex-shrink-0 touch-manipulation items-center justify-center rounded-[6px] transition cursor-pointer ${
            el.locked
              ? 'text-amber-600 hover:bg-white'
              : 'text-[#6a7682] hover:bg-white hover:text-[#3d4854]'
          }`}
        >
          {el.locked ? <Lock size={11} /> : <Unlock size={11} />}
        </button>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Filmstrip: a glance at the pages, capped at one 44 px row however many pages exist. */}
      <div className="flex flex-shrink-0 items-center gap-1 overflow-x-auto border-b border-[#f0f3f6] px-1.5 py-1.5">
        {project.pages.map((page, index) => {
          const isActive = !isEditingMaster && index === project.activePageIndex;
          return (
            <button
              key={page.id}
              type="button"
              onClick={() => setActivePageIndex(index)}
              aria-pressed={isActive}
              aria-label={`Page ${index + 1}`}
              title={page.name || `Page ${index + 1}`}
              className={`flex h-11 w-8 flex-shrink-0 touch-manipulation items-center justify-center rounded-[6px] border text-[10px] font-semibold tabular-nums transition cursor-pointer ${
                isActive
                  ? 'border-[#c9bcf6] bg-[#efeafd] text-[#5c4bb8]'
                  : 'border-[#e5e9ee] bg-white text-[#6a7682] hover:border-[#d3c9f9] hover:text-[#5c4bb8]'
              }`}
            >
              {index + 1}
            </button>
          );
        })}
        <button
          type="button"
          onClick={addPage}
          title="Add page"
          aria-label="Add page"
          className="flex h-11 w-8 flex-shrink-0 touch-manipulation items-center justify-center rounded-[6px] border border-dashed border-[#d6dbe2] text-[#6a7682] transition hover:border-[#d3c9f9] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] cursor-pointer"
        >
          <Plus size={12} />
        </button>
      </div>

      {/* Search + touch multi-select toggle: compact row above the list. */}
      <div className="flex flex-shrink-0 items-center gap-1.5 px-2 pt-1.5">
        <div className="flex h-7 flex-1 items-center gap-1.5 rounded-[7px] border border-[#e5e9ee] bg-[#fafbfc] px-1.5">
          <Search size={11} className="flex-shrink-0 text-[#8a8fa3]" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={isEditingMaster ? 'Search master…' : 'Search layers…'}
            className="min-w-0 flex-1 bg-transparent text-[11px] text-[#161a22] outline-none placeholder:text-[#9aa1ad]"
          />
        </div>
        <button
          type="button"
          onClick={() => setMultiSelectMode((prev) => !prev)}
          aria-pressed={multiSelectMode}
          aria-label="Multi-select mode"
          title={multiSelectMode ? 'Exit multi-select mode' : 'Multi-select layers (tap multiple)'}
          className={`flex h-7 flex-shrink-0 touch-manipulation items-center gap-1 rounded-[7px] border px-1.5 text-[10px] font-semibold transition cursor-pointer ${
            multiSelectMode
              ? 'border-[#6e56cf] bg-[#f4f2ff] text-[#5c4bb8]'
              : 'border-[#e5e9ee] bg-white text-[#4a5661] hover:border-[#d3c9f9] hover:text-[#5c4bb8]'
          }`}
        >
          <CheckSquare size={12} />
          <span className="hidden sm:inline">Select</span>
        </button>
      </div>

      {/* Teaches the gesture exactly until it is no longer needed: once a folder exists, the hint
          has done its job and deletes itself. */}
      {elementGroups.length === 0 && layers.length >= 2 && (
        <p className="px-2 pt-1 text-[10px] leading-snug text-[#9aa1ad]">
          Drag a layer onto another to make a folder.
        </p>
      )}

      {/* Action bar: appears only when it has something to act on. Same 40 px rhythm as the rows so
          it does not look like a second toolbar — six 32 px targets, one line. */}
      {selectedElementIds.length >= 2 && (
        <div className="mt-1.5 flex flex-shrink-0 items-center gap-0.5 border-y border-[#f0f3f6] bg-[#fafbfc] px-1.5 py-1">
          <span className="mr-0.5 flex-shrink-0 text-[10px] font-bold tabular-nums text-[#5c4bb8]">
            {selectedElementIds.length}
          </span>
          <button
            type="button"
            onClick={groupSelected}
            title="Group into a folder (Ctrl+G)"
            aria-label="Group selected"
            className="flex h-7 w-7 touch-manipulation items-center justify-center rounded-[6px] text-[#4a5661] transition hover:bg-white hover:text-[#5c4bb8] cursor-pointer"
          >
            <FolderPlus size={13} />
          </button>
          <button
            type="button"
            onClick={ungroupSelected}
            title="Ungroup (Ctrl+Shift+G)"
            aria-label="Ungroup selected"
            className="flex h-7 w-7 touch-manipulation items-center justify-center rounded-[6px] text-[#4a5661] transition hover:bg-white hover:text-[#5c4bb8] cursor-pointer"
          >
            <FolderMinus size={13} />
          </button>
          <span className="mx-0.5 h-4 w-px flex-shrink-0 bg-[#e5e9ee]" />
          <button
            type="button"
            onClick={bringToFront}
            title="Bring to front (Ctrl+])"
            aria-label="Bring to front"
            className="flex h-7 w-7 touch-manipulation items-center justify-center rounded-[6px] text-[#4a5661] transition hover:bg-white hover:text-[#5c4bb8] cursor-pointer"
          >
            <ArrowUpToLine size={13} />
          </button>
          <button
            type="button"
            onClick={sendToBack}
            title="Send to back (Ctrl+[)"
            aria-label="Send to back"
            className="flex h-7 w-7 touch-manipulation items-center justify-center rounded-[6px] text-[#4a5661] transition hover:bg-white hover:text-[#5c4bb8] cursor-pointer"
          >
            <ArrowDownToLine size={13} />
          </button>
          <span className="flex-1" />
          <button
            type="button"
            onClick={duplicateSelectedElements}
            title="Duplicate (Ctrl+D)"
            aria-label="Duplicate selected"
            className="flex h-7 w-7 touch-manipulation items-center justify-center rounded-[6px] text-[#4a5661] transition hover:bg-white hover:text-[#5c4bb8] cursor-pointer"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            onClick={deleteSelectedElements}
            title="Delete"
            aria-label="Delete selected"
            className="flex h-7 w-7 touch-manipulation items-center justify-center rounded-[6px] text-rose-600 transition hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}

      {/* The list. Rows are 40 px and the whole row is the target, not the label. */}
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-1">
        {rows.length === 0 && (
          <p className="px-1.5 py-3 text-[11px] leading-relaxed text-[#8a8fa3]">
            {search.trim()
              ? 'No layers match that search.'
              : 'Nothing on this page yet. Add text, a picture or a shape and it will appear here.'}
          </p>
        )}

        {rows.map((row) => {
          if (row.kind === 'element') return renderElementRow(row.el);

          const meta = groupMetaFor(elementGroups, row.groupId);
          const isCollapsed = Boolean(collapsedGroups[row.groupId]);
          const allSelected = row.members.every((member) => selectedElementIds.includes(member.id));
          const isRenamingGroup = renamingGroupId === row.groupId;
          return (
            <div key={row.groupId}>
              <div
                role="button"
                tabIndex={isRenamingGroup ? -1 : 0}
                aria-pressed={allSelected}
                aria-label={`Folder ${meta.name}`}
                aria-expanded={!isCollapsed}
                onClick={(event) => {
                  const ids = row.members.map((member) => member.id);
                  const additive = multiSelectMode || event.ctrlKey || event.metaKey || event.shiftKey;
                  selectElements(ids, additive);
                }}
                onKeyDown={(event) => {
                  if (isRenamingGroup) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    const ids = row.members.map((member) => member.id);
                    const additive = event.ctrlKey || event.metaKey || event.shiftKey;
                    selectElements(ids, additive);
                  } else if (event.key === 'ArrowRight' && isCollapsed) {
                    event.preventDefault();
                    setCollapsedGroups((prev) => ({ ...prev, [row.groupId]: false }));
                  } else if (event.key === 'ArrowLeft' && !isCollapsed) {
                    event.preventDefault();
                    setCollapsedGroups((prev) => ({ ...prev, [row.groupId]: true }));
                  } else if (event.key === 'F2') {
                    event.preventDefault();
                    setRenamingGroupId(row.groupId);
                    setGroupDraft(meta.name);
                  } else if (
                    (event.ctrlKey || event.metaKey) &&
                    event.shiftKey &&
                    event.key.toLowerCase() === 'g' &&
                    allSelected
                  ) {
                    event.preventDefault();
                    event.stopPropagation();
                    ungroupSelected();
                  }
                }}
                onDoubleClick={() => {
                  setRenamingGroupId(row.groupId);
                  setGroupDraft(meta.name);
                }}
                onDragOver={(event) => handleDragOver(event, row.groupId, 'group')}
                onDragLeave={() => {
                  if (drop?.id === row.groupId) setDrop(null);
                }}
                onDrop={(event) => dropOnGroup(event, row.groupId)}
                className={`${POPOVER_ROW} ${allSelected ? POPOVER_ROW_ACTIVE : POPOVER_ROW_IDLE} ${dropHighlight(
                  row.groupId,
                )}`}
              >
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setCollapsedGroups((prev) => ({
                      ...prev,
                      [row.groupId]: !prev[row.groupId],
                    }));
                  }}
                  title={isCollapsed ? 'Expand folder' : 'Collapse folder'}
                  aria-label={isCollapsed ? 'Expand folder' : 'Collapse folder'}
                  className="-ml-1 flex h-6 w-5 flex-shrink-0 items-center justify-center rounded-[5px] text-[#6a7682] transition hover:bg-white cursor-pointer"
                >
                  {isCollapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
                </button>
                <Folder size={12} className="flex-shrink-0" style={{ color: meta.color }} />

                {isRenamingGroup ? (
                  <input
                    autoFocus
                    value={groupDraft}
                    onChange={(event) => setGroupDraft(event.target.value)}
                    onBlur={() => commitGroupRename(row.groupId)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') commitGroupRename(row.groupId);
                      if (event.key === 'Escape') setRenamingGroupId(null);
                    }}
                    onClick={(event) => event.stopPropagation()}
                    className="min-w-0 flex-1 rounded border border-[#c9bcf6] bg-white px-1 py-0 text-[11px] text-[#161a22] outline-none"
                  />
                ) : (
                  <span className="min-w-0 flex-1 truncate font-semibold">{meta.name}</span>
                )}

                <span className="flex-shrink-0 text-[10px] tabular-nums text-[#8a8fa3]">
                  {row.members.length}
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setColorMenu({
                      groupId: row.groupId,
                      color: meta.color,
                      x: event.clientX,
                      y: event.clientY,
                    });
                  }}
                  title="Folder colour"
                  aria-label={`Folder colour for ${meta.name}`}
                  className="flex h-7 w-6 flex-shrink-0 items-center justify-center rounded-[6px] transition hover:bg-white cursor-pointer"
                >
                  <span
                    className="block h-3.5 w-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: meta.color }}
                  />
                </button>
              </div>

              {!isCollapsed && row.members.map((member) => renderElementRow(member, meta.color))}
            </div>
          );
        })}
      </div>

      {/* One footer line and no master switch: `Pages` owns the master page (a document job, not a
          layer job), and a second copy of that toggle in a second panel is exactly the duplication
          this move exists to remove. Left says what the list is about, right says how much. */}
      <div className="flex flex-shrink-0 items-center justify-between gap-2 border-t border-[#f0f3f6] px-2 py-1.5">
        <span className="min-w-0 truncate text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8a8fa3]">
          {isEditingMaster ? 'Master page' : activePage.name || `Page ${project.activePageIndex + 1}`}
        </span>
        <span className="flex-shrink-0 text-[10px] tabular-nums text-[#8a8fa3]">
          {visible.length === layers.length
            ? `${layers.length} layer${layers.length === 1 ? '' : 's'}`
            : `${visible.length} of ${layers.length}`}
        </span>
      </div>

      {menu && (
        <LayerRowMenu
          el={menu.el}
          siblings={layers}
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          onRename={() => startRename(menu.el)}
        />
      )}

      {colorMenu && (
        <GroupColorMenu
          groupId={colorMenu.groupId}
          current={colorMenu.color}
          x={colorMenu.x}
          y={colorMenu.y}
          onClose={() => setColorMenu(null)}
        />
      )}
    </div>
  );
};
