import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

/**
 * The canvas right-click menu.
 *
 * Three things were wrong with the menu this replaces, and all three are why it lives in its own file now:
 *
 *   1. **It was cut off at the edges.** The old code clamped the corner with `Math.min(x, innerWidth - 200)`
 *      and a guessed height. Past the bottom-right of the window the menu simply stopped, and a menu that is
 *      half off-screen is a menu whose last three items cannot be clicked. This one measures itself after it
 *      renders and then picks the side of the pointer to open on: right and below, flipped to left and above
 *      when there is no room. It also clamps to the viewport as a backstop for a window too small for either.
 *   2. **It was one menu for eight kinds of element.** A QR code was offered "Lock" and "Send to Back" and
 *      nothing about its own content; a text box offered no "Edit text". The list is now built per type, so the
 *      first thing in the menu is always the thing that element is *for*.
 *   3. **Nested choices were flat.** "Edit collage" opened a builder for a group of twenty elements with no way
 *      to say which part. Items that have somewhere to go open a submenu instead of acting immediately.
 *
 * The position it opens from is the element's corner nearest the pointer, not the pointer itself: on a rotated
 * or zoomed page the pointer is not reliably on the element, but the corner always is.
 */

export type MenuItem =
  | {
      kind?: 'action';
      id: string;
      label: string;
      icon?: React.ReactNode;
      hint?: string;
      disabled?: boolean;
      danger?: boolean;
      /** Renders a divide above this item. */
      divided?: boolean;
      /** An item with children opens them instead of acting, so it has no handler of its own. */
      onSelect?: () => void;
      /** A submenu that opens beside the parent item. */
      children?: MenuItem[];
      /** Swatch shown instead of an icon, for the z-order and colour items that read better as colour. */
      swatch?: string;
    }
  | { kind: 'heading'; id: string; label: string };

export interface ContextMenuState {
  /** Pointer position, in client coordinates — where the menu should point. */
  x: number;
  y: number;
  /** The element that was clicked, if the press landed on one. */
  elementId?: string;
  /** The element's rectangle in client coordinates, so the menu can open against its corner. */
  anchor?: { left: number; top: number; right: number; bottom: number };
}

const WIDTH = 232;
const GAP = 6;

/**
 * Where to put a popup of `size` near `anchor`, preferring the given sides and flipping when there is no room.
 * Kept as a plain function so the rule can be read — and tested — without a browser.
 */
export function placePopover(
  anchor: { left: number; top: number; right: number; bottom: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  prefer: { x?: 'right' | 'left'; y?: 'below' | 'above' } = {}
): { left: number; top: number; side: 'right' | 'left'; flip: 'below' | 'above'; maxHeight: number } {
  const preferX = prefer.x ?? 'right';
  const preferY = prefer.y ?? 'below';

  const roomRight = viewport.width - anchor.right;
  const roomLeft = anchor.left;
  const side: 'right' | 'left' =
    preferX === 'right'
      ? roomRight >= size.width + GAP || roomRight >= roomLeft
        ? 'right'
        : 'left'
      : roomLeft >= size.width + GAP || roomLeft >= roomRight
        ? 'left'
        : 'right';

  const roomBelow = viewport.height - anchor.bottom;
  const roomAbove = anchor.top;
  const flip: 'below' | 'above' =
    preferY === 'below'
      ? roomBelow >= size.height + GAP || roomBelow >= roomAbove
        ? 'below'
        : 'above'
      : roomAbove >= size.height + GAP || roomAbove >= roomBelow
        ? 'above'
        : 'below';

  const wanted = side === 'right' ? anchor.right + GAP : anchor.left - GAP - size.width;
  const wantedTop = flip === 'below' ? anchor.bottom + GAP : anchor.top - GAP - size.height;

  // A window smaller than the menu cannot hold it — a 380 px menu in a 300 px window has nowhere to go. Cap the
  // height to the viewport and let it scroll; hanging off the bottom would hide items with no way to reach them.
  const maxHeight = Math.max(120, viewport.height - GAP * 2);
  const effectiveHeight = Math.min(size.height, maxHeight);

  const left = Math.max(GAP, Math.min(wanted, viewport.width - size.width - GAP));
  const top = Math.max(GAP, Math.min(wantedTop, viewport.height - effectiveHeight - GAP));

  return { left, top, side, flip, maxHeight };
}

const itemClass = (danger?: boolean, disabled?: boolean) =>
  `flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] transition ${
    disabled
      ? 'cursor-not-allowed text-[#b0b8c1]'
      : danger
        ? 'cursor-pointer text-[#b42318] hover:bg-[#fff1f2]'
        : 'cursor-pointer text-[#3d4854] hover:bg-[#f4f2ff] hover:text-[#4a3f9e]'
  }`;

const Submenu: React.FC<{ items: MenuItem[]; onClose: () => void }> = ({ items, onClose }) => {
  const [open, setOpen] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={panel}
      role="menu"
      className="min-w-[210px] rounded-xl border border-[#e5e9ee] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(21,35,45,0.28)]"
    >
      {items.map((item) => (
        <MenuRow key={item.id} item={item} onClose={onClose} openId={open} setOpenId={setOpen} />
      ))}
    </div>
  );
};

const MenuRow: React.FC<{
  item: MenuItem;
  onClose: () => void;
  openId: string | null;
  setOpenId: (id: string | null) => void;
}> = ({ item, onClose, openId, setOpenId }) => {
  if (item.kind === 'heading') {
    return (
      <p className="px-2 pb-0.5 pt-1.5 text-[9px] font-bold uppercase tracking-[0.07em] text-[#9aa4b0]">
        {item.label}
      </p>
    );
  }

  const hasChildren = Boolean(item.children?.length);
  const isOpen = openId === item.id;

  return (
    // `relative` is the submenu's containing block. Without it the nested panel escapes to the nearest
    // positioned ancestor and lands wherever that happens to be.
    <div
      className="relative"
      onMouseEnter={() => setOpenId(hasChildren ? item.id : null)}
      onFocus={() => setOpenId(hasChildren ? item.id : null)}
    >
      {item.divided && <div className="my-1 h-px bg-[#eef1f5]" />}
      <button
        type="button"
        role="menuitem"
        aria-haspopup={hasChildren ? 'menu' : undefined}
        aria-expanded={hasChildren ? isOpen : undefined}
        disabled={item.disabled}
        onClick={() => {
          if (hasChildren) {
            // Opening only. A second click used to toggle the submenu shut, which made the item feel broken:
            // you hover to open, click to commit, and the thing you were aiming at vanished under the pointer.
            setOpenId(item.id);
            return;
          }
          item.onSelect?.();
          onClose();
        }}
        className={itemClass(item.danger, item.disabled)}
      >
        {item.swatch ? (
          <span
            className="h-3 w-3 shrink-0 rounded-[3px] ring-1 ring-inset ring-black/10"
            style={{ backgroundColor: item.swatch }}
          />
        ) : (
          <span className={`shrink-0 ${item.danger ? 'text-[#b42318]' : 'text-[#7b8794]'}`}>{item.icon}</span>
        )}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.hint && <span className="shrink-0 text-[9.5px] text-[#a8b2bd]">{item.hint}</span>}
        {hasChildren && <ChevronRight size={12} className="shrink-0 text-[#a8b2bd]" />}
      </button>

      {hasChildren && isOpen && (
        <div className="absolute left-full top-[-6px] z-10 ml-1">
          <Submenu items={item.children!} onClose={onClose} />
        </div>
      )}
    </div>
  );
};

export const ContextMenu: React.FC<{
  state: ContextMenuState;
  items: MenuItem[];
  onClose: () => void;
}> = ({ state, items, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<{ left: number; top: number; maxHeight: number } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  /** Measure, then decide. Before the measurement the menu is invisible, not misplaced. */
  const place = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    const anchor = state.anchor ?? { left: state.x, top: state.y, right: state.x, bottom: state.y };
    const next = placePopover(
      anchor,
      { width: Math.max(box.width, WIDTH), height: box.height },
      { width: window.innerWidth, height: window.innerHeight }
    );
    setPlaced({ left: next.left, top: next.top, maxHeight: next.maxHeight });
  }, [state]);

  useLayoutEffect(() => {
    place();
  }, [place, items]);

  // A resize or scroll moves the canvas under the menu; re-place rather than leave it pointing at nothing.
  useLayoutEffect(() => {
    const update = () => place();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [place]);

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Canvas menu"
      data-context-menu="true"
      data-menu-for={state.elementId ?? 'canvas'}
      onMouseDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
      className="fixed z-[140] w-[232px] rounded-xl border border-[#e5e9ee] bg-white/97 p-1.5 text-[#3d4854] shadow-[0_12px_32px_-8px_rgba(21,35,45,0.28)] backdrop-blur-md"
      style={{
        left: placed?.left ?? -9999,
        top: placed?.top ?? -9999,
        maxHeight: placed?.maxHeight,
        overflowY: 'auto',
        visibility: placed ? 'visible' : 'hidden',
      }}
    >
      {items.map((item) => (
        <MenuRow key={item.id} item={item} onClose={onClose} openId={openId} setOpenId={setOpenId} />
      ))}
    </div>
  );
};
