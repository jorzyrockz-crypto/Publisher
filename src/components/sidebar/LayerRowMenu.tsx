import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { liveUiScale, toLayoutPx } from '../../utils/uiScale';
import {
  Copy,
  Eye,
  EyeOff,
  FolderPlus,
  FolderMinus,
  Layers as LayersIcon,
  Lock,
  Pencil,
  Trash2,
  Unlock,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import type { PublisherElement } from '../../types/publisher';
import { POPOVER_PANEL } from '../common/popoverTokens';

/**
 * The row menu for one layer.
 *
 * Deliberately short. Z-order lives on the selection bar (where it is one tap for two or more
 * layers) and on the keyboard (`Ctrl+]` / `Ctrl+[`), so this menu carries the verbs that *only*
 * make sense for a single row: rename, duplicate, select-same-type, group, lock, hide, delete.
 * A twelve-item context menu would be taller than the panel it belongs to.
 *
 * Portalled and `position: fixed` for the same reason `PinnedPanel` is: a menu inside the list's
 * `overflow-y-auto` would be cut off at the row it belongs to. Every verb here resolves to a
 * context command — the menu does not implement anything the canvas cannot already do.
 */

interface LayerRowMenuProps {
  el: PublisherElement;
  /** The rows on screen, for "select same type" — passed in so the menu owns no data source. */
  siblings: PublisherElement[];
  x: number;
  y: number;
  onClose: () => void;
  onRename: () => void;
}

const MENU_WIDTH = 196;
const MENU_HEIGHT_GUESS = 300;

export const LayerRowMenu: React.FC<LayerRowMenuProps> = ({ el, siblings, x, y, onClose, onRename }) => {
  const {
    selectedElementIds,
    selectElements,
    duplicateSelectedElements,
    deleteSelectedElements,
    groupSelected,
    ungroupSelected,
    toggleElementLock,
    toggleElementVisibility,
  } = usePublisher();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const run = (action: () => void) => () => {
    action();
    onClose();
  };

  // A verb that cannot apply to the current selection is shown disabled, not silently inert: a menu
  // item that does nothing when pressed is the thing this codebase keeps deleting.
  const canGroup = selectedElementIds.length >= 2;
  const canUngroup = siblings.some(
    (item) => selectedElementIds.includes(item.id) && Boolean(item.groupId),
  );

  const items: Array<
    | { key: string; label: string; icon: React.ReactNode; onSelect: () => void; disabled?: boolean }
    | 'divider'
  > = [
    { key: 'rename', label: 'Rename', icon: <Pencil size={12} />, onSelect: run(onRename) },
    {
      key: 'duplicate',
      label: 'Duplicate',
      icon: <Copy size={12} />,
      onSelect: run(duplicateSelectedElements),
    },
    {
      key: 'same-type',
      label: 'Select same type',
      icon: <LayersIcon size={12} />,
      onSelect: run(() =>
        selectElements(siblings.filter((item) => item.type === el.type).map((item) => item.id)),
      ),
    },
    'divider',
    {
      key: 'group',
      label: 'Group into folder',
      icon: <FolderPlus size={12} />,
      onSelect: run(groupSelected),
      disabled: !canGroup,
    },
    {
      key: 'ungroup',
      label: 'Ungroup',
      icon: <FolderMinus size={12} />,
      onSelect: run(ungroupSelected),
      disabled: !canUngroup,
    },
    'divider',
    {
      key: 'lock',
      label: el.locked ? 'Unlock' : 'Lock',
      icon: el.locked ? <Unlock size={12} /> : <Lock size={12} />,
      onSelect: run(() => toggleElementLock(el.id)),
    },
    {
      key: 'hide',
      label: el.visible === false ? 'Show' : 'Hide',
      icon: el.visible === false ? <Eye size={12} /> : <EyeOff size={12} />,
      onSelect: run(() => toggleElementVisibility(el.id)),
    },
    'divider',
    {
      key: 'delete',
      label: 'Delete',
      icon: <Trash2 size={12} />,
      onSelect: run(deleteSelectedElements),
    },
  ];

  // `x`/`y` are pointer coordinates (visual). The menu is positioned in layout pixels.
  const scale = liveUiScale();
  const left = Math.max(8 * scale, Math.min(x, window.innerWidth - MENU_WIDTH * scale - 8 * scale));
  const top = Math.max(8 * scale, Math.min(y, window.innerHeight - MENU_HEIGHT_GUESS * scale));

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Layer actions for ${el.name || el.type}`}
      style={{ left: toLayoutPx(left), top: toLayoutPx(top), width: MENU_WIDTH }}
      className={`fixed z-50 p-1 ${POPOVER_PANEL}`}
    >
      {items.map((item, index) =>
        item === 'divider' ? (
          <div key={`div-${index}`} className="my-1 border-t border-[#f0f3f6]" />
        ) : (
          <button
            key={item.key}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={item.onSelect}
            className={`flex h-9 w-full touch-manipulation items-center gap-2 rounded-[7px] px-1.5 text-left text-[11.5px] font-medium transition ${
              item.disabled
                ? 'cursor-not-allowed text-[#b3b9c4]'
                : item.key === 'delete'
                ? 'text-rose-600 hover:bg-rose-50 cursor-pointer'
                : 'text-[#3d4854] hover:bg-[#f5f6f8] cursor-pointer'
            }`}
          >
            <span
              className={
                item.disabled
                  ? 'text-[#c9ced8]'
                  : item.key === 'delete'
                  ? 'text-rose-500'
                  : 'text-slate-500'
              }
            >
              {item.icon}
            </span>
            <span className="min-w-0 grow truncate">{item.label}</span>
          </button>
        ),
      )}
      {selectedElementIds.length === 0 && (
        <p className="px-1.5 pb-1 pt-0.5 text-[10px] text-[#8a8fa3]">Nothing selected</p>
      )}
    </div>,
    document.body,
  );
};
