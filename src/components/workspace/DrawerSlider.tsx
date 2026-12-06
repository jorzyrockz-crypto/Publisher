import React from 'react';

/**
 * The drawer's one slider: a label, the value it is at, and a range input that goes back to its default on a
 * double-click.
 *
 * `ShapePanel` and `TypographyPanel` each carried a private copy of this, identical but for `title` and the
 * default `step`; a third panel needing it (`TextEffectsPanel`) is the moment `drawerStyles.ts` says to extract
 * rather than copy — a copy per panel is three places to change a label's size. `title` is the longer name a
 * hover and a screen reader get when the label is a short one ("Leading" → "Line height").
 *
 * (`WordArtRailPanel`'s `SliderRow` is a different control on purpose: it batches a drag into one undo step and
 * can be disabled, neither of which a drawer slider does.)
 */
export const DrawerSlider: React.FC<{
  label: string;
  title?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (value: number) => string;
  resetTo: number;
  onChange: (value: number) => void;
}> = ({ label, title, value, min, max, step = 1, format, resetTo, onChange }) => (
  <div>
    <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#4a5661]">
      <span title={title}>{label}</span>
      <span className="tabular-nums text-[#161a22]">{format(value)}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      onDoubleClick={() => onChange(resetTo)}
      aria-label={title ?? label}
      className="w-full cursor-pointer accent-[#6e56cf]"
    />
  </div>
);
