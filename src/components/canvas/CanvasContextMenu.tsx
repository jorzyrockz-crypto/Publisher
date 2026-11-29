import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
 * It opens at the pointer. The first version of this file opened it at the element's own rectangle instead, on
 * the theory that the corner of a rotated box is more predictable than the pixel under the cursor. It is — and
 * it is also nowhere near where you clicked, which is a worse failure: a menu you have to go looking for.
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
  /** Pointer position, in client coordinates — the menu opens at the cursor. */
  x: number;
  y: number;
  /** The element that was clicked, if the press landed on one. */
  elementId?: string;
}

const WIDTH = 232;
const GAP = 6;

/**
 * Where to put a popup of `size` for a press at `point`.
 *
 * A right-click menu belongs under the cursor — that is the only place you are looking, and the only place you
 * can flick to with one small movement. This used to be anchored to the element's rectangle instead: right-click
 * near the far corner of a full-width headline and the menu opened at the element's bottom-right, hundreds of
 * pixels from the pointer, which reads as a menu that opened somewhere else entirely.
 *
 * So the pointer decides, and the element rectangle is only a fallback for a press with no point. The menu opens
 * down-right of the cursor by default, and flips to the other side when that edge has no room, so it never runs
 * off screen. Kept as a plain function so the rule can be read — and tested — without a browser.
 */
export function placePopover(
  point: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  prefer: { x?: 'right' | 'left'; y?: 'below' | 'above' } = {}
): { left: number; top: number; side: 'right' | 'left'; flip: 'below' | 'above'; maxHeight: number } {
  const preferX = prefer.x ?? 'right';
  const preferY = prefer.y ?? 'below';

  const roomRight = viewport.width - point.x;
  const roomLeft = point.x;
  const side: 'right' | 'left' =
    preferX === 'right'
      ? roomRight >= size.width + GAP || roomRight >= roomLeft
        ? 'right'
        : 'left'
      : roomLeft >= size.width + GAP || roomLeft >= roomRight
        ? 'left'
        : 'right';

  const roomBelow = viewport.height - point.y;
  const roomAbove = point.y;
  const flip: 'below' | 'above' =
    preferY === 'below'
      ? roomBelow >= size.height + GAP || roomBelow >= roomAbove
        ? 'below'
        : 'above'
      : roomAbove >= size.height + GAP || roomAbove >= roomBelow
        ? 'above'
        : 'below';

  // A window smaller than the menu cannot hold it — a 380 px menu in a 300 px window has nowhere to go. Cap the
  // height to the viewport and let it scroll; hanging off the bottom would hide items with no way to reach them.
  const maxHeight = Math.max(120, viewport.height - GAP * 2);
  const effectiveHeight = Math.min(size.height, maxHeight);

  const wanted =
    side === 'right'
      ? point.x + GAP
      : point.x - GAP - Math.min(size.width, viewport.width - GAP * 2);
  const wantedTop = flip === 'below' ? point.y + GAP : point.y - GAP - effectiveHeight;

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

/**
 * A panel of rows that opens beside a row of its parent.
 *
 * Positioned by measurement against that row rather than by CSS, because the parent is a scroll container and
 * an absolutely-positioned child of it gets clipped at the parent's edge — which is exactly what made every
 * submenu invisible: the rows were in the DOM, the browser drew none of them.
 */
/**
 * Hover intent. Opening is immediate; closing waits a moment.
 *
 * The panel opens to the right of its row, so reaching it means travelling across the neighbouring rows — and
 * closing the instant another row is hovered pulled the panel out from under the pointer halfway there. A child
 * row switches immediately (you meant that); a plain row only asks to close, and 180 ms later the pointer is
 * either on the panel or it was never going there.
 */
const useHoverIntent = (setOpenId: (id: string | null) => void) => {
  const timer = useRef<number | null>(null);
  const cancel = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);
  const hover = useCallback(
    (id: string | null) => {
      cancel();
      if (id) setOpenId(id);
      else timer.current = window.setTimeout(() => setOpenId(null), 180);
    },
    [cancel, setOpenId]
  );
  useLayoutEffect(() => cancel, [cancel]);
  return hover;
};

const SubmenuPanel: React.FC<{
  items: MenuItem[];
  onClose: () => void;
  depth: number;
  /** The row this panel belongs to. Its client rect is what the panel is placed against. */
  ownerRef: React.RefObject<HTMLDivElement | null>;
}> = ({ items, onClose, depth, ownerRef }) => {
  const [open, setOpen] = useState<string | null>(null);
  const hover = useHoverIntent(setOpen);
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const node = panel.current;
      const owner = ownerRef.current;
      if (!node || !owner) return;
      const row = owner.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      // Prefer the right of the row; flip left when a 210 px panel would fall off the window. The top is the
      // row's own top, nudged up by the panel's padding so the first row lines up with the row it came from.
      const width = Math.max(box.width, 210);
      const height = Math.max(box.height, 40);
      const right = row.right + GAP + 2;
      const left = right + width <= window.innerWidth - GAP ? right : row.left - GAP - 2 - width;
      const top = Math.max(GAP, Math.min(row.top - 6, window.innerHeight - Math.min(height, window.innerHeight - GAP * 2) - GAP));
      setPos({ left: Math.max(GAP, left), top });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [ownerRef, items]);

  return createPortal(
    <div
      ref={panel}
      role="menu"
      data-submenu-depth={depth}
      onMouseEnter={() => hover(ownerRef.current?.dataset.rowId ?? null)}
      className="fixed z-[150] min-w-[210px] rounded-xl border border-[#e5e9ee] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(21,35,45,0.28)]"
      style={{
        left: pos?.left ?? -9999,
        top: pos?.top ?? -9999,
        maxHeight: Math.max(120, window.innerHeight - GAP * 2),
        overflowY: 'auto',
        visibility: pos ? 'visible' : 'hidden',
      }}
    >
      {items.map((item) => (
        <MenuRow
          key={item.id}
          item={item}
          onClose={onClose}
          openId={open}
          hover={hover}
          depth={depth}
        />
      ))}
    </div>,
    // Out of the menu, and out of the page. Two things in the root block a nested panel: `overflow-y: auto`
    // clips it at 232 px, and `backdrop-filter` makes the root the containing block for `fixed` children — so
    // a submenu drawn inside it could not escape either way. The rows were in the DOM and painted nowhere,
    // which is why a DOM-only check was happy with them.
    document.body
  );
};

const MenuRow: React.FC<{
  item: MenuItem;
  onClose: () => void;
  openId: string | null;
  hover: (id: string | null) => void;
  /** 0 in the menu itself; one deeper per nested panel, so a submenu can open its own submenu. */
  depth: number;
}> = ({ item, onClose, openId, hover, depth }) => {
  const row = useRef<HTMLDivElement>(null);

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
    // `relative` is the row's own containing block; the submenu itself is fixed and measured against this
    // row's rect, so it does not matter what any ancestor does with overflow.
    <div
      ref={row}
      data-row-id={item.id}
      className="relative"
      onMouseEnter={() => hover(hasChildren ? item.id : null)}
      onFocus={() => hover(hasChildren ? item.id : null)}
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
            hover(item.id);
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
        <SubmenuPanel items={item.children!} onClose={onClose} depth={depth + 1} ownerRef={row} />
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
  const hover = useHoverIntent(setOpenId);

  /**
   * Escape, or a press anywhere that is not this menu, dismisses it. A right-click menu with no way to leave
   * without choosing something is a menu you escape by clicking the thing it is covering.
   */
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      // The menu and any portalled submenu live in two places, so ask each whether it owns the press.
      const inMenu = ref.current?.contains(target);
      const inSubmenu = Array.from(document.querySelectorAll('[data-submenu-depth]')).some((panel) =>
        panel.contains(target)
      );
      if (!inMenu && !inSubmenu) onClose();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onDown, true);
    };
  }, [onClose]);

  /** Measure, then decide. Before the measurement the menu is invisible, not misplaced. */
  const place = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    const next = placePopover(
      { x: state.x, y: state.y },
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
        <MenuRow
          key={item.id}
          item={item}
          onClose={onClose}
          openId={openId}
          hover={hover}
          depth={0}
        />
      ))}
    </div>
  );
};
