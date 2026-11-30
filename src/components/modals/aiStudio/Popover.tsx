/**
 * A small anchored popover — the one primitive the Create bar's three menus share.
 *
 * Written rather than pulled in because the studio needs exactly three behaviours and nothing else: open on click,
 * close on outside click or Escape, and stay inside the modal's own stacking context (the modal already renders
 * above the editor, so a portal would only add a second overlay to keep in sync).
 *
 * The trigger owns the button; this owns the panel. `aria-expanded` and `aria-haspopup` are set by the caller on the
 * trigger so a disabled segment can be described as disabled instead of as a menu that will not open.
 */
import React, { useEffect, useRef } from 'react';

export interface PopoverProps {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The trigger's visible content. */
  trigger: React.ReactNode;
  children: React.ReactNode;
  /** Panel width; the Look menu is wider than the Size menu. */
  panelClassName?: string;
  disabled?: boolean;
}

export const Popover: React.FC<PopoverProps> = ({
  label,
  open,
  onOpenChange,
  trigger,
  children,
  panelClassName = 'w-64',
  disabled = false,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onOpenChange(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        onClick={() => onOpenChange(!open)}
        className={`flex h-11 items-center gap-2 px-2.5 md:px-3 text-left transition-colors cursor-pointer disabled:cursor-default ${
          open ? 'bg-accent-soft text-accent-ink' : 'text-ink-body hover:bg-line-soft'
        }`}
      >
        {trigger}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          /*
           * `left-0` is a fallback, not a preference: the panel is right-aligned to its segment, but a menu opened on
           * Kind at the far left of the bar would otherwise hang off the pill. `max-w-[calc(100vw-32px)]` keeps it on
           * screen on a narrow window, where the 340 px Look menu is wider than half the bar.
           */
          className={`absolute right-0 left-0 top-[calc(100%+8px)] z-20 max-w-[calc(100vw-32px)] rounded-[var(--radius-feature)] border border-line bg-surface p-2 shadow-elevated ${panelClassName}`}
        >
          {children}
        </div>
      )}
    </div>
  );
};

/**
 * Shared menu option row. Selected state is a tinted surface plus a tick, never colour alone.
 */
export const MenuOption: React.FC<{
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  title?: string;
}> = ({ selected, onClick, children, disabled, title }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    aria-pressed={selected}
    className={`w-full flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-meta transition-colors ${
      selected ? 'bg-accent-soft text-accent-ink font-semibold' : 'text-ink-body hover:bg-line-soft'
    } ${disabled ? 'opacity-45 cursor-default' : 'cursor-pointer'}`}
  >
    {children}
  </button>
);
