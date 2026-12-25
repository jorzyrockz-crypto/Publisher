import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  Check,
  ChevronDown,
  Italic,
  Minus,
  Plus,
  Underline,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { useTextSelection } from '../../hooks/useTextSelection';
import { useTextPanelState } from '../../hooks/useTextPanelState';
import type { TextElement } from '../../types/publisher';
import { isBoldWeight, toggleBoldWeight } from '../../utils/textWeight';

const iconBtn = (active: boolean, mixed = false) =>
  `min-w-[40px] min-h-[40px] p-1.5 rounded-[10px] flex items-center justify-center transition cursor-pointer active:scale-95 ${
    active
      ? 'bg-[#efeafd] text-[#5c4bb8]'
      : mixed
        ? 'text-[#5c4bb8] ring-1 ring-inset ring-[#cfc4f5]'
        : 'text-[#4a5661] hover:text-[#161a22] hover:bg-[#f4f2ff]'
  }`;

const MIXED = '\u2014';

const ALIGNMENTS = [
  { value: 'left', label: 'Align text left', Icon: AlignLeft },
  { value: 'center', label: 'Centre text', Icon: AlignCenter },
  { value: 'right', label: 'Align text right', Icon: AlignRight },
  { value: 'justify', label: 'Justify text to both edges', Icon: AlignJustify },
] satisfies Array<{ value: TextElement['textAlign']; label: string; Icon: typeof AlignLeft }>;

const VERTICAL_ALIGNMENTS = [
  { value: 'top', label: 'Top', Icon: AlignVerticalJustifyStart },
  { value: 'middle', label: 'Middle', Icon: AlignVerticalJustifyCenter },
  { value: 'bottom', label: 'Bottom', Icon: AlignVerticalJustifyEnd },
] satisfies Array<{ value: NonNullable<TextElement['verticalAlign']>; label: string; Icon: typeof AlignVerticalJustifyStart }>;

const MIN_SIZE = 8;
/**
 * 600, not 200.
 *
 * A certificate title or a tarpaulin headline is set at 300–400 px, and the bar showing "356" while its own
 * `+` refused to pass 200 was a control that could not describe the thing it was editing. The WordArt bar
 * uses the same ceiling, so the two bars never disagree about how big type can get.
 */
const MAX_SIZE = 600;

/**
 * The text bar, shared by both workspaces.
 *
 * The colour and the font are choices, so their chips open the edit panel where a list and a
 * palette can actually live; the rest of the bar is one click and one outcome and stays here.
 * Every change applies to the whole text selection in a single commit.
 *
 * Each control says what it is about to do and what it has already done:
 *
 *  - the size reads as a number you can type into, not a label — `81` was a value you could nudge
 *    but never set;
 *  - B shows itself pressed for *any* heavy weight, not only the literal `'bold'` value, so a 900
 *    title no longer looks unbolded and, worse, gets lighter when you press B;
 *  - alignment is four buttons that set an alignment, instead of one icon that looks like "left"
 *    and advances to centre when clicked.
 */
export const TextActionBar: React.FC = () => {
  const { updateElementsBatch } = usePublisher();
  const selection = useTextSelection();
  const font = useTextPanelState('type');
  const colour = useTextPanelState('colour');

  /** While typing in the size field this holds the raw text; `null` means "show the selection". */
  const [sizeDraft, setSizeDraft] = useState<string | null>(null);
  const [vAlignOpen, setVAlignOpen] = useState(false);
  const [vAlignPos, setVAlignPos] = useState<{ top: number; left: number } | null>(null);
  const vAlignBtnRef = useRef<HTMLButtonElement>(null);
  const vAlignMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!vAlignOpen) return;
    const close = () => setVAlignOpen(false);
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (vAlignBtnRef.current?.contains(target) || vAlignMenuRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
    };
  }, [vAlignOpen]);

  if (!selection) return null;
  const { elements, primary, mixed } = selection;

  const batch = (updates: Record<string, Partial<TextElement>>) =>
    updateElementsBatch(updates as never);

  /** A patch computed per element, so a mixed selection toggles each box from its own state. */
  const applyEach = (fn: (el: TextElement) => Partial<TextElement>) =>
    batch(Object.fromEntries(elements.map((el) => [el.id, fn(el)])));

  const size = Math.round(primary.fontSize || 16);
  const showMixedSize = mixed.fontSize && sizeDraft === null;
  const isBold = mixed.fontWeight ? false : isBoldWeight(primary.fontWeight);
  const isItalic = primary.fontStyle === 'italic';
  const isUnderline = primary.textDecoration === 'underline';
  const alignMixed = elements.some((el) => el.textAlign !== primary.textAlign);
  const vAlignValue = primary.verticalAlign || 'top';
  const vAlignMixed = elements.some((el) => (el.verticalAlign || 'top') !== vAlignValue);
  const activeVAlign =
    VERTICAL_ALIGNMENTS.find((opt) => opt.value === vAlignValue) ?? VERTICAL_ALIGNMENTS[0];
  const ActiveVIcon = activeVAlign.Icon;

  const toggleVAlignMenu = () => {
    if (vAlignOpen) {
      setVAlignOpen(false);
      return;
    }
    const rect = vAlignBtnRef.current?.getBoundingClientRect();
    if (rect) {
      setVAlignPos({
        top: rect.bottom + 6,
        left: Math.min(rect.left, window.innerWidth - 168),
      });
    }
    setVAlignOpen(true);
  };

  const setSize = (next: number) => {
    const clamped = Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(next)));
    applyEach(() => ({ fontSize: clamped }));
    setSizeDraft(null);
  };

  const commitSize = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) setSize(parsed);
    else setSizeDraft(null);
  };

  // Back to the weight it had before it was switched off — a 900 title returns to 900.
  const toggleBold = () => applyEach((el) => ({ fontWeight: toggleBoldWeight(el.id, el.fontWeight) }));

  return (
    <>
      <button
        type="button"
        onClick={colour.toggle}
        aria-label="Text color"
        title="Text color"
        className={`h-10 px-2.5 rounded-[10px] flex items-center gap-1 border transition cursor-pointer active:scale-95 touch-manipulation ${
          colour.open ? 'border-[#6e56cf] bg-[#efeafd]' : 'border-[#e5e9ee] bg-[#f8fafb] hover:bg-white'
        }`}
      >
        <span className="flex flex-col items-center leading-none">
          <span className="text-[13px] font-bold text-[#161a22] dark:text-slate-100">A</span>
          <span
            className="mt-0.5 h-[3px] w-4 rounded-full"
            style={{ background: mixed.color ? '#9aa4af' : primary.color || '#161a22' }}
          />
        </span>
      </button>

      <button
        type="button"
        onClick={font.toggle}
        aria-label="Font"
        title="Font"
        className={`h-10 max-w-[176px] px-3 rounded-[10px] flex items-center gap-1.5 border transition cursor-pointer active:scale-95 touch-manipulation ${
          font.open ? 'border-[#6e56cf] bg-[#efeafd]' : 'border-[#e5e9ee] bg-[#f8fafb] hover:bg-white'
        }`}
      >
        <span className="text-[13px] font-bold text-[#6e56cf]">A</span>
        <span className="text-xs font-medium text-[#161a22] truncate">
          {mixed.fontFamily ? 'Mixed' : primary.fontFamily || 'Inter'}
        </span>
        <span className="w-3 h-3 rounded-full border border-[#161a22] flex-shrink-0" />
      </button>

      <div className="flex items-center border border-[#e5e9ee] rounded-[10px] bg-[#f8fafb] h-10 px-1 gap-0.5">
        <button
          type="button"
          onClick={() => applyEach((el) => ({ fontSize: Math.max(MIN_SIZE, (el.fontSize || 16) - 2) }))}
          className="w-9 h-9 flex items-center justify-center rounded-[8px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white cursor-pointer active:scale-95 touch-manipulation"
          title="Decrease font size"
          aria-label="Decrease font size"
        >
          <Minus size={13} />
        </button>
        <input
          type="text"
          inputMode="numeric"
          value={sizeDraft ?? (showMixedSize ? MIXED : String(size))}
          onChange={(e) => setSizeDraft(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => commitSize(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitSize(e.currentTarget.value);
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setSizeDraft(null);
              e.currentTarget.blur();
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              setSize(size + (e.key === 'ArrowUp' ? 2 : -2));
            }
          }}
          aria-label="Font size"
          title="Font size — type a value, or use the arrows"
          className="w-[34px] h-9 bg-transparent text-center text-xs font-semibold text-[#161a22] outline-none rounded-[8px] focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/25 tabular-nums"
        />
        <button
          type="button"
          onClick={() => applyEach((el) => ({ fontSize: Math.min(MAX_SIZE, (el.fontSize || 16) + 2) }))}
          className="w-9 h-9 flex items-center justify-center rounded-[8px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white cursor-pointer active:scale-95 touch-manipulation"
          title="Increase font size"
          aria-label="Increase font size"
        >
          <Plus size={13} />
        </button>
      </div>

      <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />

      <button
        type="button"
        onClick={toggleBold}
        aria-pressed={isBold}
        aria-label="Bold"
        title={isBold ? 'Remove bold' : 'Bold'}
        className={iconBtn(isBold, mixed.fontWeight)}
      >
        <Bold size={15} />
      </button>
      <button
        type="button"
        onClick={() => applyEach((el) => ({ fontStyle: el.fontStyle === 'italic' ? 'normal' : 'italic' }))}
        aria-pressed={isItalic}
        aria-label="Italic"
        title={isItalic ? 'Remove italic' : 'Italic'}
        className={iconBtn(isItalic)}
      >
        <Italic size={15} />
      </button>
      <button
        type="button"
        onClick={() =>
          applyEach((el) => ({
            textDecoration: el.textDecoration === 'underline' ? 'none' : 'underline',
          }))
        }
        aria-pressed={isUnderline}
        aria-label="Underline"
        title={isUnderline ? 'Remove underline' : 'Underline'}
        className={iconBtn(isUnderline)}
      >
        <Underline size={15} />
      </button>

      {/*
        Four buttons, not one cycling icon. The old control showed "align left" and then centred
        the text when you clicked it, which is the wrong mapping however you read it.
      */}
      <div
        role="group"
        aria-label="Text alignment"
        className="flex items-center border border-[#e5e9ee] rounded-[10px] bg-[#f8fafb] h-10 px-1 gap-0.5"
      >
        {ALIGNMENTS.map(({ value, label, Icon }) => {
          const active = !alignMixed && (primary.textAlign || 'left') === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => applyEach(() => ({ textAlign: value }))}
              aria-pressed={active}
              aria-label={label}
              title={label}
              className={`w-[34px] h-8 flex items-center justify-center rounded-[7px] transition cursor-pointer active:scale-95 touch-manipulation ${
                active
                  ? 'bg-[#efeafd] text-[#5c4bb8]'
                  : 'text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white'
              }`}
            >
              <Icon size={14} />
            </button>
          );
        })}
      </div>

      {/* Vertical alignment dropdown (portaled so overflow-x-auto on the toolbar never clips it) */}
      <button
        ref={vAlignBtnRef}
        type="button"
        onClick={toggleVAlignMenu}
        aria-haspopup="menu"
        aria-expanded={vAlignOpen}
        aria-label={`Vertical alignment: ${vAlignMixed ? 'mixed' : activeVAlign.label}`}
        title={`Vertical alignment (${vAlignMixed ? 'Mixed' : activeVAlign.label})`}
        className={`h-10 px-2 rounded-[10px] flex items-center gap-1 border transition cursor-pointer active:scale-95 touch-manipulation flex-shrink-0 ${
          vAlignOpen
            ? 'border-[#6e56cf] bg-[#efeafd] text-[#5c4bb8]'
            : 'border-[#e5e9ee] bg-[#f8fafb] text-[#4a5661] hover:bg-white hover:text-[#5c4bb8]'
        }`}
      >
        <ActiveVIcon size={14} />
        <ChevronDown size={12} className="opacity-70" />
      </button>
      {vAlignOpen &&
        vAlignPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={vAlignMenuRef}
            role="menu"
            aria-label="Vertical alignment"
            style={{ top: vAlignPos.top, left: vAlignPos.left }}
            className="fixed z-[1200] w-[156px] rounded-[12px] border border-[#e5e9ee] bg-white p-1 shadow-[0_10px_30px_rgba(22,26,34,0.14)] select-none"
          >
            <div className="px-2 py-1 text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#6a7682]">
              Vertical align
            </div>
            {VERTICAL_ALIGNMENTS.map(({ value, label, Icon }) => {
              const active = !vAlignMixed && vAlignValue === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    applyEach(() => ({ verticalAlign: value }));
                    setVAlignOpen(false);
                  }}
                  className={`w-full h-9 px-2 rounded-[8px] flex items-center gap-2 text-[12px] font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#efeafd] text-[#5c4bb8]'
                      : 'text-[#161a22] hover:bg-[#f4f2ff]'
                  }`}
                >
                  <Icon size={14} />
                  <span className="flex-1 text-left">{label}</span>
                  {active && <Check size={13} />}
                </button>
              );
            })}
            <div className="my-1 h-[1px] bg-[#e5e9ee]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                applyEach(() => ({ textAlign: 'center', verticalAlign: 'middle' }));
                setVAlignOpen(false);
              }}
              className="w-full h-9 px-2 rounded-[8px] flex items-center gap-2 text-[12px] font-semibold text-[#5c4bb8] hover:bg-[#efeafd] transition cursor-pointer"
            >
              <AlignVerticalJustifyCenter size={14} />
              <span className="flex-1 text-left">Center both</span>
            </button>
          </div>,
          document.body
        )}

      <div className="w-[1px] h-5 bg-[#e5e9ee] mx-0.5" />
    </>
  );
};
