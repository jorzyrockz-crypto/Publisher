/**
 * A small anchored popover — the one primitive the Create bar's three menus share.
 *
 * Written rather than pulled in because the studio needs exactly three behaviours and nothing else: open on click,
 * close on outside click or Escape, and stay inside the modal's own stacking context (the modal already renders
 * above the editor, so a portal would only add a second overlay to keep in sync).
 *
 * The trigger owns the button; this owns the panel. `aria-expanded` and `aria-haspopup` are set by the caller on the
 * trigger so a disabled segment can be described as disabled instead of as a menu that will not open.
 *
 * ── why the panel hangs from a named edge ────────────────────────────────────────────────────────────────────────
 *
 * It used to carry `left-0 right-0` and hope. Those two properties and a fixed `w-64` are contradictory: width wins,
 * and the panel opens rightward from its segment's *left* edge. For Kind at the far left that is fine; for Variation,
 * three segments along, a 256 px panel started 270-odd px in and ran off the end of the card — which clips it,
 * because the card is `overflow-hidden`. The screenshot that prompted the fix is that panel, cut vertically through
 * its own first row, with "up to three at a time" chopped mid-sentence.
 *
 * So the edge is a decision the caller makes, and the panel is clamped to the window as a last resort:
 *
 *   · `left`  — the panel starts where the segment does and grows rightward. Right for Kind, Size and Options-sheet.
 *   · `right` — the panel ends where the segment does and grows leftward. Right for anything in the second half of
 *               the bar, which is where Variation lives next to Create.
 *
 * `max-w-[calc(100vw-32px)]` remains as the backstop for a window narrower than the menu itself.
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
  /**
   * Which edge of the trigger the panel is anchored to.
   *
   * `left` grows rightward from the segment's left edge; `right` grows leftward from its right edge. There is no
   * auto-detection: this is a five-segment bar whose contents are known, so guessing at runtime would buy nothing
   * and lose the one property that matters — that the same bar lays out the same way every time it opens.
   */
  align?: 'left' | 'right';
  disabled?: boolean;
}

export const Popover: React.FC<PopoverProps> = ({
  label,
  open,
  onOpenChange,
  trigger,
  children,
  panelClassName = 'w-64',
  align = 'left',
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
          data-align={align}
          /* One edge only, chosen by the caller. Setting both was the bug: they do not constrain the width, they
             just leave the box over-constrained, and the browser resolves that by dropping `right`. */
          className={`absolute top-[calc(100%+8px)] z-20 max-w-[calc(100vw-32px)] rounded-[var(--radius-feature)] border border-line bg-surface p-2 shadow-elevated ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${panelClassName}`}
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
