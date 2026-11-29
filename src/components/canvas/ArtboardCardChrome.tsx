import React, { useEffect, useRef, useState } from 'react';
import { CopyPlus, GripVertical, Plus, Trash2 } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { CHROME_CLEARANCE } from '../../constants/artboard';
import type { Page } from '../../types/publisher';

/**
 * Everything you can do to one artboard, arranged around the paper rather than in a strip on top of it.
 *
 *   ⣿ Page 3                     above the paper, left-aligned · grab it to drag, double-click or F2 renames
 *   8.5" × 11"                   below the paper, left-aligned · the size
 *
 *   ┌──────────┐ ＋               right of the paper, one column · add page after this one
 *   │          │ ⧉⁺              duplicate this page
 *   │  paper   │ 🗑               delete this page
 *   └──────────┘
 *
 * **One design, no per-zoom CSS.** The chrome is drawn once, at one size, and never scales or hides.
 * What makes that safe is the gutter: `ARTBOARD_GAP` is sized so the 8 px clearance plus the 32 px
 * column still fit at the canvas's smallest zoom (20 %), i.e. 40 px inside 42 px. The buttons cannot
 * invade the next paper because the pasteboard already left room for them, at every zoom the ladder
 * offers. The name, the size and the three buttons are all on screen at 20 % exactly as at 100 %.
 *
 * Drag and rename share the name row, separated by distance rather than a modifier: `mousedown` does
 * not become a drag until the pointer has travelled `DRAG_THRESHOLD` px, so a double-click can never
 * drag a paper and a drag can never open the editor. It is the same 4 px the canvas and the pasteboard
 * already use for "a click, not a drag".
 */

const DRAG_THRESHOLD = 4;

/** Gap between the paper and each piece of chrome, in screen px. */
const NAME_GAP = 6;
const SIZE_GAP = 5;

interface ArtboardCardChromeProps {
  page: Page;
  index: number;
  isActive: boolean;
  canDelete: boolean;
  isDragging: boolean;
  /** Hand the gesture to the canvas once the pointer has actually travelled. */
  onBeginDrag: (event: React.MouseEvent) => void;
}

export const ArtboardCardChrome: React.FC<ArtboardCardChromeProps> = ({
  page,
  index,
  isActive,
  canDelete,
  isDragging,
  onBeginDrag,
}) => {
  const {
    renamePage,
    insertPageAfter,
    duplicatePageById,
    deletePageById,
    setActivePageIndex,
    canAddPage,
    pageLimitReason,
  } = usePublisher();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(page.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commitRename = () => {
    const next = draft.trim();
    if (next && next !== page.name) renamePage(page.id, next);
    else setDraft(page.name);
    setEditing(false);
  };

  const startRename = () => {
    setDraft(page.name);
    setEditing(true);
  };

  /**
   * A press becomes a drag only after 4 px of travel, and the canvas takes over from there — so the
   * same row can be a drag handle and a text field without a modifier or a "click to edit" step.
   */
  const handlePress = (event: React.MouseEvent) => {
    if (editing || event.button !== 0) return;
    // Touching a card's name is also how you make it the card you are working on.
    setActivePageIndex(index);
    const startX = event.clientX;
    const startY = event.clientY;

    const onMove = (moveEvent: MouseEvent) => {
      if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) <= DRAG_THRESHOLD) return;
      cleanup();
      onBeginDrag(event);
    };
    const onUp = () => cleanup();
    const cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const actionButton =
    'flex items-center justify-center rounded-full border border-[#e5e9ee] bg-white/90 text-[#4a5661] ' +
    'shadow-sm transition h-8 w-8 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 ' +
    'hover:border-[#d3c9f9] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] active:scale-95 cursor-pointer';

  // Each fragment dims on its own: the three hang in different places, so they cannot share a wrapper
  // that carries the opacity.
  const dim = isDragging ? 'opacity-30' : '';

  return (
    // `contents`: the fragments below are positioned against the card wrapper — i.e. the paper's box —
    // not against a strip above it. The element still exists in the DOM, so the `mousedown` guard
    // and `.artboard-card-chrome` (the pan guard in CanvasArea) still see every press.
    <div className="artboard-card-chrome contents" onMouseDown={(event) => event.stopPropagation()}>
      {/* Name — above the paper, left-aligned. */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`Page ${index + 1}: ${page.name}. Drag to move, F2 to rename.`}
        title="Drag to move · double-click to rename"
        onMouseDown={handlePress}
        onDoubleClick={startRename}
        onKeyDown={(event) => {
          if (event.key === 'F2' || event.key === 'Enter') {
            event.preventDefault();
            startRename();
          }
        }}
        className={`absolute left-0 z-30 flex h-5 max-w-[240px] cursor-grab items-center gap-1 rounded-[5px] px-0.5 text-[11px] font-semibold active:cursor-grabbing ${dim}`}
        style={{ bottom: `calc(100% + ${NAME_GAP}px)` }}
      >
        <GripVertical size={11} className="flex-shrink-0 text-[#8a8fa3]" aria-hidden="true" />
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitRename}
            onMouseDown={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commitRename();
              if (event.key === 'Escape') {
                setDraft(page.name);
                setEditing(false);
              }
            }}
            className="h-5 w-[150px] rounded-[5px] border border-[#c9bcf6] bg-white px-1 text-[11px] font-medium text-[#161a22] outline-none"
          />
        ) : (
          <span className={`max-w-[220px] truncate ${isActive ? 'text-[#5c4bb8]' : 'text-[#3d4854]'}`}>
            {page.name}
          </span>
        )}
      </div>

      {/* Actions — one column down the paper's right edge, always outside it. The gutter between
          papers is sized to hold this column at the canvas's smallest zoom. */}
      <div
        className={`absolute z-30 flex flex-col items-center gap-1 ${dim}`}
        style={{ left: `calc(100% + ${CHROME_CLEARANCE}px)`, top: 0 }}
      >
        <button
          type="button"
          onClick={() => canAddPage && insertPageAfter(page.id)}
          disabled={!canAddPage}
          title={canAddPage ? 'Add a page after this one' : pageLimitReason}
          aria-label={`Add a page after ${page.name}`}
          className={`${actionButton} ${!canAddPage ? 'cursor-not-allowed opacity-40' : ''}`}
        >
          <Plus size={12} />
        </button>
        <button
          type="button"
          onClick={() => canAddPage && duplicatePageById(page.id)}
          disabled={!canAddPage}
          title={canAddPage ? 'Duplicate this page' : pageLimitReason}
          aria-label={`Duplicate ${page.name}`}
          className={`${actionButton} ${!canAddPage ? 'cursor-not-allowed opacity-40' : ''}`}
        >
          <CopyPlus size={12} />
        </button>
        <button
          type="button"
          onClick={() => canDelete && deletePageById(page.id)}
          disabled={!canDelete}
          title={canDelete ? 'Delete this page (Ctrl+Z restores it)' : 'A document keeps at least one page'}
          aria-label={`Delete ${page.name}`}
          className={`${actionButton} ${
            canDelete
              ? 'hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600'
              : 'cursor-not-allowed opacity-40 hover:border-[#e5e9ee] hover:bg-white/90 hover:text-[#4a5661]'
          }`}
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* Size — below the paper, left-aligned, so it sits under the name rather than between two controls. */}
      <span
        className={`absolute left-0 z-30 font-mono text-[9.5px] text-[#8a8fa3] ${dim}`}
        style={{ top: `calc(100% + ${SIZE_GAP}px)` }}
      >
        {(page.width / 96).toFixed(1)}"×{(page.height / 96).toFixed(1)}"
      </span>
    </div>
  );
};
