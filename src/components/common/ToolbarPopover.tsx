import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronUp } from 'lucide-react';
import {
  POPOVER_BADGE,
  POPOVER_HEADING,
  POPOVER_PANEL,
  POPOVER_ROW,
  POPOVER_ROW_ACTIVE,
  POPOVER_ROW_IDLE,
  POPOVER_TRIGGER,
  POPOVER_TRIGGER_ACTIVE,
  POPOVER_TRIGGER_IDLE,
} from './popoverTokens';

/**
 * The app's one popover menu.
 *
 * Two menus grew up in the same week — the status bar's Display overlays and the canvas pill's page
 * layout — and they came out looking like different products: one with a section heading and
 * switches, one with icons, a tick and no heading, at different widths and densities. This is the
 * shared body, so "compact" and "thumb-sized" mean the same numbers everywhere:
 *
 *   · panel  as wide as its widest row (148–236 px), 4 px inset, one radius, one shadow
 *   · heading 9.5 px uppercase, 14 px tall — a label, not a title block
 *   · rows   40 px tall, full width, 12 px text, 14 px glyphs
 *
 * 40 px is the compromise between the 44 px touch guideline and a menu that does not cover a third
 * of the canvas; the row is full-bleed, which is what actually makes a target missable, and nothing
 * here is a primary action. Switches keep the menu open so several can be flipped in a row; choices
 * that *are* the setting close it.
 *
 * The panel always opens away from its bar (`bottom-full`): both call sites sit on the bottom edge
 * of the window. Anything using this must not sit inside an `overflow` container — see
 * docs/design-taste.md.
 *
 * The numbers themselves live in `popoverTokens.ts`, shared with the pinned Layers panel. This
 * component owns the *behaviour*: a trigger, outside-click and Escape dismissal, and a choice that
 * closes the menu. `PinnedPanel` is the same card that stays open until you say otherwise.
 */

export type PopoverItemKind = 'check' | 'switch';

/**
 * A row in the section below the list — an action about the list, not a member of it.
 *
 * Deliberately a different shape from `PopoverItem`: an action has no `active` state to report and no
 * `kind`, and typing it as a `PopoverItem` would force every caller to invent both.
 */
export interface PopoverAction {
  key: string;
  label: string;
  onSelect: () => void;
  hint?: string;
}

export interface PopoverItem {
  key: string;
  label: string;
  active: boolean;
  onSelect: () => void;
  icon?: React.ReactNode;
  /** A switch keeps the menu open; a check closes it. Defaults to 'check'. */
  kind?: PopoverItemKind;
  /** Tooltip — used where the label is shorter than the explanation. */
  hint?: string;
  /** A hairline above this row — how a list of values is separated from a list of meanings. */
  separator?: boolean;
}

interface ToolbarPopoverProps {
  /** What the trigger reads out. Also the menu's accessible name. */
  label: string;
  /** Glyph on the trigger. Omit when the trigger is a readout rather than an icon. */
  triggerIcon?: React.ReactNode;
  /** Text readout on the trigger — the zoom percentage is the one menu here that shows its value. */
  triggerLabel?: React.ReactNode;
  items: PopoverItem[];
  /** Small uppercase heading inside the panel. Omit for a bare list. */
  heading?: string;
  /**
   * A block above the rows — a picture of the thing the rows are about.
   *
   * The layout menu is the only tenant so far: it shows the page you are editing, and pressing that
   * preview opens the Pages drawer. It lives *inside* the panel rather than beside it so there is one
   * card, one width and one shadow; a second floating surface half a centimetre away is how two menus
   * start to look like two products. It gets a hairline underneath when it is present, so the rows
   * still read as a list of choices and not as the bottom of a table.
   *
   * A block that *does* something (rather than showing state) needs the second half of the deal:
   * call `close()` when it is pressed. A header that navigates while leaving its own menu open puts
   * the menu on top of the panel it just opened.
   */
  header?: React.ReactNode;
  /**
   * Rows below the list, after a hairline — actions that are *about* the list rather than members of it.
   *
   * "Clear 3 guides" is not a switch: it does not describe a state you can leave on, and putting it in
   * the list would make it look like one more overlay to toggle. Separated, it reads as the thing you do
   * to the list above it.
   */
  footer?: PopoverAction[];
  /** Quiet count on the trigger — how many of the items are on. */
  badge?: number;
  /** Extra classes on the trigger, for the two different bars. */
  triggerClassName?: string;
  /** `up` for anything anchored to the bottom edge of the window. */
  placement?: 'up' | 'down';
  /**
   * The panel's minimum width. 148 px is the floor for a menu of sentences; a menu of numbers wants to
   * be as narrow as its widest row, so it passes `min-w-0`.
   */
  minPanelWidth?: string;
}

export const ToolbarPopover: React.FC<ToolbarPopoverProps> = ({
  label,
  triggerIcon,
  triggerLabel,
  items,
  heading,
  header,
  footer,
  badge,
  triggerClassName = '',
  placement = 'up',
  minPanelWidth = 'min-w-[148px]',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={label}
        className={`${POPOVER_TRIGGER} h-[26px] ${
          open ? POPOVER_TRIGGER_ACTIVE : POPOVER_TRIGGER_IDLE
        } ${triggerClassName}`}
      >
        {triggerIcon}
        {triggerLabel !== undefined && (
          <span className="tabular-nums whitespace-nowrap">{triggerLabel}</span>
        )}
        {typeof badge === 'number' && badge > 0 && (
          <span className={POPOVER_BADGE}>{badge}</span>
        )}
        <ChevronUp
          size={10}
          className={`text-[#8a8fa3] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={label}
          className={`absolute z-50 w-max ${minPanelWidth} max-w-[min(236px,calc(100vw-16px))] p-1 ${POPOVER_PANEL} ${
            placement === 'up' ? 'bottom-full right-0 mb-1.5' : 'top-full right-0 mt-1.5'
          }`}
        >
          {header && (
            <>
              {header}
              <div className="mx-0.5 my-1 h-px bg-[#e5e9ee]" />
            </>
          )}

          {heading && (
            <p className={POPOVER_HEADING}>{heading}</p>
          )}

          {items.map((item) => {
            const isSwitch = item.kind === 'switch';
            return (
              <React.Fragment key={item.key}>
                {item.separator && <div className="my-1 h-px bg-[#e5e9ee]" />}
                <button
                  type="button"
                  role={isSwitch ? undefined : 'menuitemradio'}
                  aria-checked={isSwitch ? undefined : item.active}
                  aria-pressed={isSwitch ? item.active : undefined}
                  title={item.hint ?? item.label}
                  onClick={() => {
                    item.onSelect();
                    if (!isSwitch) setOpen(false);
                  }}
                  className={`${POPOVER_ROW} ${item.active ? POPOVER_ROW_ACTIVE : POPOVER_ROW_IDLE}`}
                >
                  {item.icon && (
                    <span className={item.active ? 'text-[#5c4bb8]' : 'text-slate-500'}>
                      {item.icon}
                    </span>
                  )}
                  {/* `grow` (basis auto), not `flex-1`: the label has to feed the panel's
                      max-content width, or `w-max` collapses to the floor and clips it. */}
                  <span className="min-w-0 grow whitespace-nowrap">{item.label}</span>

                  {isSwitch ? (
                    <span className={`fluent-switch ${item.active ? 'active' : ''}`}>
                      <span className="fluent-switch-knob" />
                    </span>
                  ) : item.active ? (
                    <Check size={13} className="flex-shrink-0 text-[#5c4bb8]" />
                  ) : (
                    // The tick's column is reserved whether or not it is drawn, so ticking a row does
                    // not widen the panel by a glyph and make the whole menu shift under the pointer.
                    <span aria-hidden="true" className="w-[13px] flex-shrink-0" />
                  )}
                </button>
              </React.Fragment>
            );
          })}

          {footer && footer.length > 0 && (
            <>
              <div className="mx-0.5 my-1 h-px bg-[#e5e9ee]" />
              {footer.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  title={item.hint ?? item.label}
                  onClick={() => {
                    item.onSelect();
                    setOpen(false);
                  }}
                  className={`${POPOVER_ROW} ${POPOVER_ROW_IDLE}`}
                >
                  <span className="min-w-0 grow whitespace-nowrap">{item.label}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};
