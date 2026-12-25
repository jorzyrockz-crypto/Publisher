import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  Layers,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Spline,
  Square,
  SquareDashed,
  X,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import {
  resolveWordArtConfig,
  WORD_ART_STYLES,
  wordArtHasBackdrop,
  wordArtHasOverrides,
} from '../../utils/wordArt';
import type { TextControlSection } from '../../constants/textControls';
import type { TextElement } from '../../types/publisher';

const MIN_SIZE = 8;
/**
 * Display type is not body type.
 *
 * The text bar's ceiling of 200 px is right for a paragraph and wrong for a certificate title, which is
 * routinely 300–400 px because it is set once for a whole A4 sheet — the bar showing 356 and then refusing
 * to go past 200 was a control that could not describe the thing it was editing.
 */
const MAX_SIZE = 600;

/**
 * The pill, as every other chip on every other bar draws it: a 40 px box with a hairline border on a faint
 * ground, the accent when it is the thing you are looking at. Same radius, same height, same 12.5 px
 * semibold label as the text bar beside it — a second design language in the same toolbar would read as a
 * different app.
 */
const chip = (open = false) =>
  `h-10 px-2 rounded-[10px] flex items-center gap-1.5 border text-[11.5px] font-semibold whitespace-nowrap flex-shrink-0 transition cursor-pointer active:scale-95 touch-manipulation ${
    open
      ? 'border-[#6e56cf] bg-[#efeafd] text-[#5c4bb8]'
      : 'border-[#e5e9ee] bg-[#f8fafb] text-[#161a22] hover:bg-white hover:border-[#cfc4f5]'
  }`;

/** A bare icon button — the same shape as the move/flip/lock run at the end of the text bar. */
const iconBtn =
  'min-w-[36px] min-h-[40px] p-1 rounded-[10px] flex items-center justify-center text-[#4a5661] transition cursor-pointer active:scale-95 touch-manipulation flex-shrink-0';
const group =
  'flex items-center border border-[#e5e9ee] rounded-[10px] bg-[#f8fafb] h-10 px-0.5 gap-0.5 flex-shrink-0';

/**
 * The WordArt bar.
 *
 * One bar for a WordArt textbox, and it is deliberately split into two kinds of button, because
 * conflating them is how a bar becomes a maze:
 *
 *   · **nested** buttons (preset, font, fill & stroke, 3D & shadow, curve) *navigate* — they open the
 *     Designer Rail on that section, and close it again if it is already there. They change nothing
 *     themselves;
 *   · **direct** buttons (size, alignment, reset, remove WordArt) *act* — one click, one consequence on
 *     the canvas, and the rail is never opened.
 *
 * Selecting a WordArt box shows this bar and nothing else, and never auto-opens a panel: a panel that
 * follows the selection is a panel you have to close again before you can see the page.
 *
 * `docs/wordart-custom.md`.
 */
export const WordArtActionBar: React.FC<{ element: TextElement }> = ({ element }) => {
  const { updateElement, textControlSection, openTextControl, closeTextControl } = usePublisher();
  /**
   * The half-typed size, tagged with the box it belongs to.
   *
   * Tagged rather than reset in an effect: selecting another WordArt box mid-edit must not carry the draft
   * over, and a state write during render's commit phase is exactly the cascading render the linter warns
   * about. A different id simply means the draft does not apply.
   */
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const sizeDraft = draft && draft.id === element.id ? draft.text : null;
  const setSizeDraft = (text: string | null) =>
    setDraft(text === null ? null : { id: element.id, text });

  const preset = WORD_ART_STYLES.find((style) => style.id === element.wordArtStyle);
  const config = resolveWordArtConfig(element);
  const customised = wordArtHasOverrides(element.wordArtConfig);
  const size = Math.round(element.fontSize || 16);
  const family = element.fontFamily || 'Inter';

  const open = (section: TextControlSection) =>
    textControlSection === section ? closeTextControl() : openTextControl(section);
  const isOpen = (section: TextControlSection) => textControlSection === section;

  const setSize = (next: number) => {
    const clamped = Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(next)));
    updateElement(element.id, { fontSize: clamped });
    setSizeDraft(null);
  };

  const commitSize = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) setSize(parsed);
    else setSizeDraft(null);
  };

  const gradientFill = config.fillMode === 'gradient';
  const align = element.textAlign || 'left';

  return (
    <div
      data-wordart-bar="true"
      className="pointer-events-auto max-w-[96%] bg-white/95 backdrop-blur-md border border-[#e5e9ee] rounded-2xl shadow-[0_8px_28px_rgba(22,26,34,0.10)] px-2 py-1 flex flex-nowrap items-center justify-start gap-1 overflow-x-auto select-none touch-manipulation"
    >
      {/* 1. The preset, named. The chevron is the promise that this opens a gallery. */}
      <button
        type="button"
        onClick={() => open('wordart-presets')}
        className={`${chip(isOpen('wordart-presets'))} max-w-[142px]`}
        title="Presets — open the WordArt gallery"
        aria-expanded={isOpen('wordart-presets')}
      >
        <Layers size={14} className="text-[#6e56cf] flex-shrink-0" />
        <span className="truncate min-w-0">{preset?.label ?? 'WordArt'}</span>
        <ChevronDown size={13} className="opacity-50 flex-shrink-0" />
      </button>

      {/* 2. Font — the family, spelled out, exactly like the text bar's font chip. */}
      <button
        type="button"
        onClick={() => open('type')}
        className={`${chip(isOpen('type'))} max-w-[124px]`}
        title="Font — open the font list"
        aria-expanded={isOpen('type')}
      >
        <span className="text-[13px] font-bold text-[#6e56cf] leading-none">A</span>
        <span className="truncate min-w-0">{family}</span>
        <span className="w-3 h-3 rounded-full border border-[#161a22] flex-shrink-0 opacity-70" />
      </button>

      {/* 3. Fill & Stroke, with the colours it would change. */}
      <button
        type="button"
        onClick={() => open('wordart-fill')}
        className={chip(isOpen('wordart-fill'))}
        title="Fill & Stroke — colour, gradient, rim and keyline"
        aria-expanded={isOpen('wordart-fill')}
      >
        <Palette size={13} className={isOpen('wordart-fill') ? '' : 'text-[#5c4bb8]'} />
        <span className="truncate min-w-0">Fill &amp; Stroke</span>
        <span
          aria-hidden="true"
          className="ml-0.5 h-3.5 w-3.5 rounded-full flex-shrink-0 ring-1 ring-black/10"
          style={{
            background: gradientFill
              ? `linear-gradient(${config.fillAngle}deg, ${config.fillColor1}, ${config.fillColor2})`
              : config.fillColor1,
          }}
        />
      </button>

      {/* 4. 3D & Shadow */}
      <button
        type="button"
        onClick={() => open('wordart-effects')}
        className={chip(isOpen('wordart-effects'))}
        title="3D & Shadow — extrusion depth, shadow and glow"
        aria-expanded={isOpen('wordart-effects')}
      >
        <SquareDashed size={13} />
        <span className="truncate min-w-0">3D &amp; Shadow</span>
      </button>

      {/* 5. Curve */}
      <button
        type="button"
        onClick={() => open('wordart-curve')}
        className={chip(isOpen('wordart-curve'))}
        title="Curve — arch up, arch down, wave"
        aria-expanded={isOpen('wordart-curve')}
      >
        <Spline size={13} />
        <span className="truncate min-w-0">Curve</span>
      </button>

      {/* 6. Backdrop — only on the presets that were drawn with a plate behind their letters. */}
      {wordArtHasBackdrop(element.wordArtStyle) && (
        <button
          type="button"
          onClick={() => open('wordart-backdrop')}
          className={chip(isOpen('wordart-backdrop'))}
          title="Backdrop — recolour, resize or hide the plate behind the letters"
          aria-expanded={isOpen('wordart-backdrop')}
        >
          <Square
            size={13}
            className={isOpen('wordart-backdrop') ? '' : 'text-[#5c4bb8]'}
            fill={config.backdropHidden ? 'none' : 'currentColor'}
            fillOpacity={0.18}
          />
          <span className="truncate min-w-0">Backdrop</span>
        </button>
      )}

      <div className="w-[1px] h-4 bg-[#e5e9ee] mx-0.5 flex-shrink-0" />

      {/* Direct: size. Applies to the canvas; the rail stays exactly as it is. */}
      <div className={group}>
        <button
          type="button"
          onClick={() => setSize(size - 2)}
          className="w-8 h-9 flex items-center justify-center rounded-[8px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white cursor-pointer active:scale-95 touch-manipulation flex-shrink-0"
          title="Decrease font size"
          aria-label="Decrease font size"
        >
          <Minus size={13} />
        </button>
        <input
          type="text"
          inputMode="numeric"
          value={sizeDraft ?? String(size)}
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
          title={`Font size — up to ${MAX_SIZE} px, as display type goes`}
          className="w-[36px] h-9 bg-transparent text-center text-xs font-semibold text-[#161a22] outline-none rounded-[8px] focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/25 tabular-nums"
        />
        <button
          type="button"
          onClick={() => setSize(size + 2)}
          className="w-8 h-9 flex items-center justify-center rounded-[8px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white cursor-pointer active:scale-95 touch-manipulation flex-shrink-0"
          title="Increase font size"
          aria-label="Increase font size"
        >
          <Plus size={13} />
        </button>
      </div>

      {/* Direct: alignment — three buttons, because the box is one line of display type. */}
      <div role="group" aria-label="WordArt alignment" className={group}>
        {(
          [
            { value: 'left', label: 'Align left', Icon: AlignLeft },
            { value: 'center', label: 'Centre', Icon: AlignCenter },
            { value: 'right', label: 'Align right', Icon: AlignRight },
          ] as const
        ).map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => updateElement(element.id, { textAlign: value })}
            aria-pressed={align === value}
            aria-label={label}
            title={label}
            className={`w-[31px] h-8 flex items-center justify-center rounded-[7px] transition cursor-pointer active:scale-95 touch-manipulation ${
              align === value
                ? 'bg-[#efeafd] text-[#5c4bb8]'
                : 'text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white'
            }`}
          >
            <Icon size={14} />
          </button>
        ))}
      </div>

      <div className="w-[1px] h-4 bg-[#e5e9ee] mx-0.5 flex-shrink-0" />

      {/* Direct: reset. Only when there is something to reset — a dead button teaches nothing. */}
      {customised && (
        <button
          type="button"
          onClick={() => updateElement(element.id, { wordArtConfig: undefined })}
          className={iconBtn}
          title={`Reset to ${preset?.label ?? 'the preset'} — drop every override`}
          aria-label="Reset WordArt to its preset"
        >
          <RotateCcw size={15} />
        </button>
      )}

      {/* Direct: remove the treatment, keep the words. */}
      <button
        type="button"
        onClick={() => updateElement(element.id, { isWordArt: false })}
        className="min-w-[36px] min-h-[40px] p-1 rounded-[10px] flex items-center justify-center text-[#b42318] hover:bg-[#ffe4e7] transition cursor-pointer active:scale-95 touch-manipulation flex-shrink-0"
        title="Remove WordArt — keep the words, drop the effect"
        aria-label="Remove WordArt"
      >
        <X size={15} />
      </button>
    </div>
  );
};
