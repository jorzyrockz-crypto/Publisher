import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { POPOVER_BADGE, POPOVER_PANEL } from './popoverTokens';
import { computePinnedRect, type PinnedRect } from './pinnedRect';
import { setCanvasOcclusion } from '../../utils/canvasOcclusion';
import { liveUiScale, toLayoutRect } from '../../utils/uiScale';

/**
 * A floating surface that stays open until you close it.
 *
 * `ToolbarPopover` is a menu: one choice, then it is gone, and clicking anywhere else dismisses it.
 * That behaviour is right for "which page layout", and wrong for anything you work *in* — a panel
 * that vanishes the moment you touch the canvas is a panel you keep re-opening.
 *
 * So this is the same card with the opposite dismissal rules:
 *
 *   · outside clicks, clicks on artwork, selection changes, page switches, drawer toggles: **ignored**
 *   · `Escape`, the `✕`, and the trigger that owns it: close
 *   · **one** deliberate exception in the canvas: clicking *empty* canvas (pasteboard, or the blank
 *     part of the paper) folds every panel at once — `closeWorkspacePanels()` in the context. That
 *     is not an accidental dismissal, it is the "give me the page" gesture, and it is the same click
 *     that already clears the selection.
 *   · it can collapse to a one-line strip without closing
 *
 * It is `position: fixed` in a portal for two reasons: no `overflow` ancestor can clip it (the pill
 * lesson — docs/design-taste.md), and its rect can be clamped against the **canvas workspace**
 * element (`[data-canvas-workspace]`) so that opening the Inspector or resizing a drawer re-lays it
 * out instead of covering them.
 *
 * The clamp is a pure function (`computePinnedRect`) in viewport coordinates, so it can be unit
 * tested without a DOM.
 */

interface PinnedPanelProps {
  open: boolean;
  onClose: () => void;
  /** Header title. Also the dialog's accessible name. */
  title: string;
  /** Quiet count beside the title. */
  count?: number;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /** Selector for the element whose box the panel is clamped inside. */
  boundsSelector?: string;
  children: React.ReactNode;
}

export const PinnedPanel: React.FC<PinnedPanelProps> = ({
  open,
  onClose,
  title,
  count,
  collapsed = false,
  onToggleCollapsed,
  boundsSelector = '[data-canvas-workspace]',
  children,
}) => {
  const [rect, setRect] = useState<PinnedRect | null>(null);
  /** The window in *layout* pixels: a scaled shell's `innerWidth` is visual, its CSS offsets are not. */
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const occlusionId = `pinned:${title}`;
  const panelRef = useRef<HTMLDivElement>(null);

  // Measure the workspace on open, on window resize, and whenever the workspace itself changes size
  // — which is exactly what opening the Inspector or dragging a drawer does.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = document.querySelector(boundsSelector);
      const box = el?.getBoundingClientRect();
      if (!box) {
        setRect(null);
        return;
      }
      // The clamp is arithmetic in layout pixels: convert the measured (visual) workspace box first, so
      // the panel's `right`/`bottom` are in the same space as its own 264 px width.
      const scale = liveUiScale();
      setRect(computePinnedRect(toLayoutRect(box)));
      setViewportSize({
        width: Math.round(window.innerWidth / scale),
        height: Math.round(window.innerHeight / scale),
      });
    };
    measure();

    const observer = new ResizeObserver(measure);
    const target = document.querySelector(boundsSelector);
    if (target) observer.observe(target);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [open, boundsSelector]);

  // Escape closes — in the capture phase, and consumed, so the canvas's own Escape (which clears the
  // selection) does not fire behind the panel.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  // Tell the canvas what this panel actually covers, so it can fit the paper beside it instead of
  // underneath it. Measured rather than computed: the panel's height is its content's, and the
  // collapsed strip covers a different amount than the open panel. `docs/layers-canvas-fit-plan.md`.
  useLayoutEffect(() => {
    const node = panelRef.current;
    if (!open || !node) {
      setCanvasOcclusion(occlusionId, null);
      return;
    }
    const publish = () => {
      const box = node.getBoundingClientRect();
      setCanvasOcclusion(occlusionId, {
        left: box.left,
        top: box.top,
        right: box.right,
        bottom: box.bottom,
      });
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => observer.disconnect();
  }, [occlusionId, open, collapsed, rect]);

  if (!open || !rect) return null;

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      data-pinned-panel={title}
      data-pinned-collapsed={collapsed ? 'true' : 'false'}
      style={{
        right: Math.max(0, viewportSize.width - rect.right),
        bottom: Math.max(0, viewportSize.height - rect.bottom),
        width: rect.width,
        maxHeight: collapsed ? undefined : rect.maxHeight,
      }}
      className={`fixed z-40 flex flex-col overflow-hidden ${POPOVER_PANEL}`}
    >
      {/* One header, no rule, no tint: the panel is a surface, not a card with a card inside it. */}
      <div className="flex h-9 flex-shrink-0 items-center gap-1.5 pl-2.5 pr-1">
        <span className="truncate text-[11px] font-semibold text-[#161a22]">{title}</span>
        {typeof count === 'number' && count > 0 && <span className={POPOVER_BADGE}>{count}</span>}
        <span className="flex-1" />
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={collapsed ? `Expand ${title}` : `Collapse ${title}`}
            aria-expanded={!collapsed}
            className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-[7px] text-[#6a7682] transition hover:bg-[#f4f2ff] hover:text-[#5c4bb8] cursor-pointer"
          >
            {collapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          title={`Close ${title}`}
          className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-[7px] text-[#6a7682] transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
        >
          <X size={12} />
        </button>
      </div>

      {!collapsed && <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>}
    </div>,
    document.body,
  );
};
