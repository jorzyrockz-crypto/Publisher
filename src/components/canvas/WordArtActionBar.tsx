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
  SquareDashed,
  Type,
  X,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { resolveWordArtConfig, WORD_ART_STYLES, wordArtHasOverrides } from '../../utils/wordArt';
import { isWordArtSection, type TextControlSection } from '../../constants/textControls';
import type { TextElement } from '../../types/publisher';

const MIN_SIZE = 8;
const MAX_SIZE = 200;

/** A pill that says what it opens. Used for the five buttons that hand off to the rail. */
const nestedBtn = (open: boolean) =>
  `h-9 px-2.5 rounded-[9px] flex items-center gap-1.5 text-[11.5px] font-semibold whitespace-nowrap transition cursor-pointer active:scale-95 touch-manipulation ${
    open
      ? 'bg-[#efeafd] text-[#5c4bb8] ring-1 ring-inset ring-[#d3c9f9]'
      : 'text-[#161a22] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
  }`;

/** A pill that does the thing. Same shape, no chevron — nothing to open. */
const directBtn =
  'min-w-[36px] h-9 px-2 rounded-[9px] flex items-center justify-center text-[#4a5661] hover:text-[#161a22] hover:bg-[#f4f2ff] transition cursor-pointer active:scale-95 touch-manipulation';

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

  const fillPreview = config.fillMode === 'gradient';
  const align = element.textAlign || 'left';

  return (
    <div
      data-wordart-bar="true"
      className="pointer-events-auto max-w-[96%] min-h-[46px] bg-white/95 backdrop-blur-md border border-[#e5e9ee] rounded-2xl shadow-[0_8px_28px_rgba(22,26,34,0.10)] px-2 py-1 flex items-center gap-1 overflow-x-auto select-none touch-manipulation"
    >
      <span className="pl-1.5 pr-0.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#6a7682] whitespace-nowrap">
        WordArt
      </span>

      {/* 1. The preset, named. The chevron is the promise that this opens a gallery. */}
      <button
        type="button"
        onClick={() => open('wordart-presets')}
        className={nestedBtn(isOpen('wordart-presets'))}
        title="Presets — open the WordArt gallery"
        aria-expanded={isOpen('wordart-presets')}
      >
        <Layers size={13} className="text-[#6e56cf]" />
        <span className="max-w-[132px] truncate">{preset?.label ?? 'WordArt'}</span>
        <ChevronDown size={12} className="opacity-60" />
      </button>

      {/* 2. Font — the same font list every text box uses, not a WordArt-only copy. */}
      <button
        type="button"
        onClick={() => open('type')}
        className={nestedBtn(isOpen('type'))}
        title="Font — open the font list"
        aria-expanded={isOpen('type')}
      >
        <Type size={13} />
        <span>Font</span>
      </button>

      {/* 3. Fill & Stroke, with the colours it would change. */}
      <button
        type="button"
        onClick={() => open('wordart-fill')}
        className={nestedBtn(isOpen('wordart-fill'))}
        title="Fill & Stroke — colour, gradient, rim and keyline"
        aria-expanded={isOpen('wordart-fill')}
      >
        <Palette size={13} />
        <span>Fill &amp; Stroke</span>
        <span
          aria-hidden="true"
          className="ml-0.5 h-3.5 w-3.5 rounded-full flex-shrink-0"
          style={{
            background: fillPreview
              ? `linear-gradient(${config.fillAngle}deg, ${config.fillColor1}, ${config.fillColor2})`
              : config.fillColor1,
            boxShadow: config.strokeWidth > 0 ? `0 0 0 1.5px ${config.strokeColor}` : 'none',
          }}
        />
      </button>

      {/* 4. 3D & Shadow */}
      <button
        type="button"
        onClick={() => open('wordart-effects')}
        className={nestedBtn(isOpen('wordart-effects'))}
        title="3D & Shadow — extrusion depth, shadow and glow"
        aria-expanded={isOpen('wordart-effects')}
      >
        <SquareDashed size={13} />
        <span>3D &amp; Shadow</span>
      </button>

      {/* 5. Curve */}
      <button
        type="button"
        onClick={() => open('wordart-curve')}
        className={nestedBtn(isOpen('wordart-curve'))}
        title="Curve — arch up, arch down, wave"
        aria-expanded={isOpen('wordart-curve')}
      >
        <Spline size={13} />
        <span>Curve</span>
      </button>

      <div className="w-[1px] h-5 bg-[#e5e9ee] mx-1 flex-shrink-0" />

      {/* Direct: size. Applies to the canvas; the rail stays exactly as it is. */}
      <div className="flex items-center rounded-[9px] bg-[#f8fafb] border border-[#e5e9ee] h-9 px-0.5 flex-shrink-0">
        <button
          type="button"
          onClick={() => setSize(size - 2)}
          className="w-8 h-8 flex items-center justify-center rounded-[7px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white cursor-pointer active:scale-95 touch-manipulation"
          title="Decrease font size"
          aria-label="Decrease font size"
        >
          <Minus size={12} />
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
          title="Font size — type a value, or use the arrows"
          className="w-[32px] h-8 bg-transparent text-center text-[11.5px] font-semibold text-[#161a22] outline-none rounded-[7px] focus:bg-white focus:ring-2 focus:ring-[#6e56cf]/25 tabular-nums"
        />
        <button
          type="button"
          onClick={() => setSize(size + 2)}
          className="w-8 h-8 flex items-center justify-center rounded-[7px] text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white cursor-pointer active:scale-95 touch-manipulation"
          title="Increase font size"
          aria-label="Increase font size"
        >
          <Plus size={12} />
        </button>
      </div>

      {/* Direct: alignment — three buttons, because the box is one line of display type. */}
      <div
        role="group"
        aria-label="WordArt alignment"
        className="flex items-center rounded-[9px] bg-[#f8fafb] border border-[#e5e9ee] h-9 px-0.5 flex-shrink-0"
      >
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
            className={`w-8 h-8 flex items-center justify-center rounded-[7px] transition cursor-pointer active:scale-95 touch-manipulation ${
              align === value
                ? 'bg-[#efeafd] text-[#5c4bb8]'
                : 'text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white'
            }`}
          >
            <Icon size={13} />
          </button>
        ))}
      </div>

      {/* Direct: reset. Only when there is something to reset — a dead button teaches nothing. */}
      {customised && (
        <>
          <div className="w-[1px] h-5 bg-[#e5e9ee] mx-1 flex-shrink-0" />
          <button
            type="button"
            onClick={() => updateElement(element.id, { wordArtConfig: undefined })}
            className={directBtn}
            title={`Reset to ${preset?.label ?? 'the preset'} — drop every override`}
            aria-label="Reset WordArt to its preset"
          >
            <RotateCcw size={14} />
          </button>
        </>
      )}

      {/* Direct: remove the treatment, keep the words. */}
      <button
        type="button"
        onClick={() => updateElement(element.id, { isWordArt: false })}
        className="min-w-[36px] h-9 px-2 rounded-[9px] flex items-center justify-center text-[#b42318] hover:bg-[#ffe4e7] transition cursor-pointer active:scale-95 touch-manipulation flex-shrink-0"
        title="Remove WordArt — keep the words, drop the effect"
        aria-label="Remove WordArt"
      >
        <X size={14} />
      </button>

      {/* A quiet hint for the one thing the bar cannot do: it says where the rest lives. */}
      {!isWordArtSection(textControlSection) && (
        <span className="hidden xl:inline pl-1 pr-1.5 text-[10px] text-[#9aa4af] whitespace-nowrap">
          Fill, depth and curve open on the left
        </span>
      )}
    </div>
  );
};
