import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { liveUiScale, toLayoutPx } from '../../utils/uiScale';
import { usePublisher } from '../../context/PublisherContext';
import { GROUP_COLORS } from '../../constants/elementGroups';
import { POPOVER_PANEL } from '../common/popoverTokens';

/**
 * The colour picker for one group folder.
 *
 * Eight swatches, no free-form picker: a folder colour is a *label*, not a design colour — it has to
 * survive being drawn as a 12 px glyph and a 2 px rule down the member rows, and it must stay
 * distinguishable from the seven other folders. A hue wheel would let two folders land on the same
 * olive.
 *
 * Portalled and fixed for the same reason every menu in this panel is: the list is a scroll
 * container, and a swatch grid anchored inside it would be clipped at the row.
 */

interface GroupColorMenuProps {
  groupId: string;
  /** Current colour, so the grid can mark it. */
  current: string;
  x: number;
  y: number;
  onClose: () => void;
}

const SIZE = 172;

export const GroupColorMenu: React.FC<GroupColorMenuProps> = ({ groupId, current, x, y, onClose }) => {
  const { setGroupMeta } = usePublisher();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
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

  // Pointer coordinates are visual; the menu is positioned in the shell's layout pixels.
  const scale = liveUiScale();
  const left = Math.max(8 * scale, Math.min(x, window.innerWidth - SIZE * scale - 8 * scale));
  const top = Math.max(8 * scale, Math.min(y, window.innerHeight - SIZE * scale - 8 * scale));

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label="Folder colour"
      style={{ left: toLayoutPx(left), top: toLayoutPx(top), width: SIZE }}
      className={`fixed z-50 p-2 ${POPOVER_PANEL}`}
    >
      <p className="pb-1.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#8a8fa3]">
        Folder colour
      </p>
      <div className="grid grid-cols-4 gap-1.5">
        {GROUP_COLORS.map((colour) => (
          <button
            key={colour.id}
            type="button"
            title={colour.label}
            aria-label={colour.label}
            aria-pressed={current === colour.hex}
            onClick={() => {
              setGroupMeta(groupId, { color: colour.hex });
              onClose();
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-[7px] transition cursor-pointer hover:scale-105 ${
              current === colour.hex ? 'ring-2 ring-offset-1 ring-[#161a22]' : ''
            }`}
          >
            <span
              className="block h-5 w-5 rounded-full border border-black/10"
              style={{ backgroundColor: colour.hex }}
            />
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
};
