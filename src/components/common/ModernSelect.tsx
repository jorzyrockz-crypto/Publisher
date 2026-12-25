import React, { useCallback, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { FloatingDropdown } from './FloatingDropdown';

export interface SelectOption {
  value: string;
  label: string;
  count?: number;
}

/**
 * Modern custom dropdown built on the app's FloatingDropdown portal:
 * rounded trigger, animated chevron, soft popover shadow, active check,
 * and right-aligned count badges.
 */
export const ModernSelect: React.FC<{
  ariaLabel: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placement?: 'down' | 'up';
  triggerClassName?: string;
  menuClassName?: string;
}> = ({
  ariaLabel,
  value,
  options,
  onChange,
  placement = 'down',
  triggerClassName = '',
  menuClassName = 'w-[236px]',
}) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const active = options.find((opt) => opt.value === value) ?? options[0];
  const close = useCallback(() => setOpen(false), []);

  return (
    <div className="min-w-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-7 w-full min-w-0 cursor-pointer items-center justify-between gap-1 rounded-[9px] border px-2 text-[10.5px] font-medium transition ${
          open
            ? 'border-accent bg-surface text-ink ring-2 ring-accent/15'
            : 'border-line-soft bg-surface-sunken/70 text-ink hover:border-accent-line hover:bg-surface'
        } ${triggerClassName}`}
      >
        <span className="truncate">{active?.label ?? ''}</span>
        <ChevronDown
          size={12}
          className={`flex-shrink-0 text-ink-muted transition-transform duration-150 ${
            open ? 'rotate-180 text-accent-ink' : ''
          }`}
        />
      </button>
      <FloatingDropdown
        isOpen={open}
        onClose={close}
        anchorRef={triggerRef}
        placement={placement}
        className={`${menuClassName} max-h-[300px] overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin] [scrollbar-color:var(--sp-accent-line)_transparent]`}
      >
        <div role="listbox" aria-label={ariaLabel} className="space-y-0.5">
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-left text-[11px] transition ${
                  selected
                    ? 'bg-accent-soft font-semibold text-accent-ink'
                    : 'text-ink-body hover:bg-surface-sunken hover:text-ink'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Check
                    size={12}
                    className={`flex-shrink-0 ${selected ? 'text-accent-ink opacity-100' : 'opacity-0'}`}
                  />
                  <span className="truncate">{opt.label}</span>
                </span>
                {opt.count !== undefined && (
                  <span
                    className={`flex-shrink-0 rounded-full px-1.5 py-0.25 text-[9.5px] tabular-nums ${
                      selected ? 'bg-surface/80 text-accent-ink' : 'bg-surface-sunken text-ink-muted'
                    }`}
                  >
                    {opt.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </FloatingDropdown>
    </div>
  );
};
