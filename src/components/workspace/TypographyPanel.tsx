import React from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, List, ListOrdered } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { resizeTextBox } from '../../utils/textResize';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import type { TextElement } from '../../types/publisher';

/**
 * Typography, in the drawer.
 *
 * Step 3 of `docs/inspector-map.md`, and the one that matters most: text is the element people use, and the
 * Inspector was holding *all* of its typography — weight, size, leading, tracking, word space, baseline, indent,
 * columns, lists, hyphenation. Only the font family and the colour had moved (to this drawer's Text pane and the
 * Smart Colour panel). Now the whole block is here, one press from the selection.
 *
 * Two deliberate splits:
 *
 *   · **What the contextual bar already does stays out.** Bold / italic / underline, the alignments and the size
 *     stepper are on the bar, which is visible at the same time as this panel — duplicating them would be two
 *     controls a user has to reconcile. The drawer is for what the bar has no room for.
 *   · **What changes the *measure* goes through `resizeTextBox`.** Going from one column to three, or adding an
 *     indent, changes how the words wrap — so the box has to be re-fitted with the same arithmetic the side
 *     handles use, not grown by a guess. `docs/edit-panel.md` calls this the difference between moving and
 *     sizing; a re-measure is the third verb.
 *
 * Which element is edited is the caller's business: the Text pane knows about the text selection, the Edit
 * drawer's Selection mode knows about the selected element. This component only needs one text box.
 */

const WEIGHTS: { value: NonNullable<TextElement['fontWeight']>; label: string }[] = [
  { value: '300', label: 'Light' },
  { value: 'normal', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'SemiBold' },
  { value: 'bold', label: 'Bold' },
  { value: '800', label: 'ExtraBold' },
  { value: '900', label: 'Black' },
];

const ALIGNMENTS = [
  { value: 'left', label: 'Align text left', Icon: AlignLeft },
  { value: 'center', label: 'Centre text', Icon: AlignCenter },
  { value: 'right', label: 'Align text right', Icon: AlignRight },
  { value: 'justify', label: 'Justify text', Icon: AlignJustify },
] as const satisfies ReadonlyArray<{ value: TextElement['textAlign']; label: string; Icon: typeof AlignLeft }>;

const Slider: React.FC<{
  label: string;
  title?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  resetTo: number;
  onChange: (value: number) => void;
}> = ({ label, title, value, min, max, step, format, resetTo, onChange }) => (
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

export const TypographyPanel: React.FC<{ text: TextElement; mode?: 'full' | 'styles' }> = ({
  text,
  mode = 'full',
}) => {
  const { updateElement } = usePublisher();

  const patch = (values: Partial<TextElement>) => updateElement(text.id, values);

  /**
   * Re-measure, don't guess. Changing the columns, the gap, the indent or the size changes what fits on a line,
   * so the box is re-fitted with `resizeTextBox` — the same arithmetic the side handles use — and the patch the
   * change asked for is folded in first so the measurement sees the new typography rather than the old one.
   */
  const remeasure = (values: Partial<TextElement>, width = text.width) => {
    const next = { ...text, ...values };
    updateElement(text.id, {
      ...values,
      ...(resizeTextBox(next, { x: text.x, y: text.y, width, height: text.height }) as Partial<TextElement>),
    });
  };

  const weight = (text.fontWeight ?? 'normal') as NonNullable<TextElement['fontWeight']>;
  const lineHeight = text.lineHeight ?? 1.4;
  const letterSpacing = text.letterSpacing ?? 0;
  const wordSpacing = text.wordSpacing ?? 0;
  const baselineShift = text.baselineShift ?? 0;
  const textIndent = text.textIndent ?? 0;
  const columns = (text.columns ?? 1) as 1 | 2 | 3;
  const columnGap = text.columnGap ?? 24;
  const listStyle = text.listStyle ?? 'none';

  return (
    <div className="space-y-3">
      {/* `styles` is the Text pane's share: what the contextual bar cannot do, and nothing it already does. */}
      <Card title="Weight & size" hint="Size also has a stepper on the text bar, above the canvas.">
        <div className="grid grid-cols-2 gap-1.5">
          <label className="min-w-0">
            <span className="mb-0.5 block text-[10px] font-semibold text-[#4a5661]">Weight</span>
            <select
              value={weight}
              onChange={(event) => patch({ fontWeight: event.target.value as TextElement['fontWeight'] })}
              aria-label="Font weight"
              className="h-7 w-full cursor-pointer rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 text-[11px] font-semibold text-[#161a22] outline-none"
            >
              {WEIGHTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="mb-0.5 block text-[10px] font-semibold text-[#4a5661]">Size</span>
            <span className="flex items-center gap-1">
              <input
                type="number"
                min={6}
                max={600}
                value={Math.round(text.fontSize)}
                onChange={(event) =>
                  remeasure({ fontSize: Math.max(6, Math.min(600, Number(event.target.value) || 12)) })
                }
                aria-label="Font size"
                className="h-7 w-full rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 text-center text-[11px] font-semibold tabular-nums text-[#161a22] outline-none"
              />
              <span className="text-[10px] text-[#9aa4af]">px</span>
            </span>
          </label>
        </div>
      </Card>

      <Card title="Spacing" hint="Double-click a slider to put it back.">
        <Slider
          label="Leading"
          title="Line height"
          value={lineHeight}
          min={0.75}
          max={3}
          step={0.05}
          resetTo={1.4}
          format={(v) => v.toFixed(2)}
          onChange={(lineHeight) => patch({ lineHeight })}
        />
        <Slider
          label="Tracking"
          title="Letter spacing"
          value={letterSpacing}
          min={-4}
          max={24}
          step={0.5}
          resetTo={0}
          format={(v) => `${v}px`}
          onChange={(letterSpacing) => patch({ letterSpacing })}
        />
        <Slider
          label="Word space"
          value={wordSpacing}
          min={-4}
          max={24}
          step={1}
          resetTo={0}
          format={(v) => `${v}px`}
          onChange={(wordSpacing) => patch({ wordSpacing })}
        />
        <Slider
          label="Baseline"
          value={baselineShift}
          min={-16}
          max={16}
          step={1}
          resetTo={0}
          format={(v) => `${v > 0 ? '+' : ''}${v}px`}
          onChange={(baselineShift) => patch({ baselineShift })}
        />
      </Card>

      {mode === 'full' && (
        <>
          <Card title="Paragraph">
            <div className="grid grid-cols-4 gap-1">
              {ALIGNMENTS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => patch({ textAlign: value })}
                  aria-pressed={(text.textAlign || 'left') === value}
                  aria-label={label}
                  title={label}
                  className={`${CHIP((text.textAlign || 'left') === value)} flex items-center justify-center`}
                >
                  <Icon size={12} />
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { value: 'none' as const, label: 'No list', Icon: null },
                  { value: 'bullet' as const, label: 'Bulleted list', Icon: List },
                  { value: 'number' as const, label: 'Numbered list', Icon: ListOrdered },
                ] as const
              ).map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => patch({ listStyle: value })}
                  aria-pressed={listStyle === value}
                  aria-label={label}
                  title={label}
                  className={`${CHIP(listStyle === value)} flex items-center justify-center gap-1`}
                >
                  {Icon ? <Icon size={12} /> : <span className="text-[10px]">None</span>}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="min-w-0">
                <span className="mb-0.5 block text-[10px] font-semibold text-[#4a5661]">Indent</span>
                <span className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={Math.round(textIndent)}
                    onChange={(event) =>
                      remeasure({ textIndent: Math.max(0, Math.min(200, Number(event.target.value) || 0)) })
                    }
                    aria-label="First-line indent"
                    className="h-7 w-full rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 text-center text-[11px] font-semibold tabular-nums text-[#161a22] outline-none"
                  />
                  <span className="text-[10px] text-[#9aa4af]">px</span>
                </span>
              </label>
              <label className="flex items-center justify-between gap-2 self-end pb-1">
                <span className="text-[11px] font-semibold text-[#161a22]">Hyphenate</span>
                <input
                  type="checkbox"
                  checked={Boolean(text.hyphenate)}
                  onChange={(event) => patch({ hyphenate: event.target.checked })}
                  aria-label="Hyphenate"
                  className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
                />
              </label>
            </div>
          </Card>

          <Card
            title="Columns"
            hint={
              columns > 1
                ? 'Narrower columns wrap differently, so the box was re-measured.'
                : 'Two or three columns re-measure the box to fit.'
            }
          >
            <div className="grid grid-cols-3 gap-1">
              {([1, 2, 3] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => remeasure({ columns: count })}
                  aria-pressed={columns === count}
                  className={CHIP(columns === count)}
                  title={count === 1 ? 'One column' : `${count} columns`}
                >
                  {count} col{count === 1 ? '' : 's'}
                </button>
              ))}
            </div>
            {columns > 1 && (
              <Slider
                label="Gap"
                value={columnGap}
                min={8}
                max={96}
                step={2}
                resetTo={24}
                format={(v) => `${v}px`}
                onChange={(columnGap) => remeasure({ columnGap })}
              />
            )}
          </Card>

          <Card
            title="Fitting"
            hint="Shrink-to-fit keeps the words inside the frame; the alternative is a box that grows."
          >
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#161a22]">Shrink to fit</span>
              <input
                type="checkbox"
                checked={text.autoFit === 'shrink'}
                onChange={(event) => patch({ autoFit: event.target.checked ? 'shrink' : 'none' })}
                aria-label="Shrink to fit"
                className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
              />
            </label>
          </Card>
        </>
      )}
    </div>
  );
};
