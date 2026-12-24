import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  Circle,
  Flag,
  Layers,
  RotateCcw,
  Sparkles,
  Spline,
  SquareDashed,
  Sun,
  TrendingUp,
  Triangle,
  Waves,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import {
  WORD_ART_GALLERY_STYLES,
  WORD_ART_STYLES,
  resolveWordArtConfig,
  wordArtHasBackdrop,
  wordArtHasOverrides,
} from '../../utils/wordArt';
import { wordArtConfigPatch, wordArtPresetPatch } from '../../utils/wordArtConfigWrite';
import { WordArtPresetGrid } from '../common/WordArtPresetGrid';
import { SaveLookButton } from '../workspace/SaveLookButton';
import type { TextElement, WordArtCustomConfig, WordArtCurveType } from '../../types/publisher';
import type { WordArtColourKey } from '../../types/colourControl';

const SECTION_LABEL =
  'text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#6a7682]';

const rowClass =
  'flex items-center justify-between gap-2 min-h-[34px] px-2.5 rounded-[9px] border border-[#e5e9ee] bg-[#f8fafb]';

/**
 * A labelled slider with its value beside it.
 *
 * The value is *shown*, always, because a slider without a number is a guess. Dragging is one undo step:
 * `beginInteraction` snapshots the document on pointer-down and `endInteraction` closes the step on
 * release, so a 40-tick drag does not become 40 undos.
 */
const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onStart: () => void;
  onEnd: () => void;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, suffix = 'px', disabled, onStart, onEnd, onChange }) => (
  <div className={`${rowClass} flex-col !items-stretch gap-1 py-1.5`}>
    <div className="flex items-center justify-between">
      <span className="text-[11.5px] font-medium text-[#3f4a56]">{label}</span>
      <span className="text-[11px] font-semibold text-[#5c4bb8] tabular-nums">
        {Math.round(value * 100) / 100}
        {suffix}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onPointerDown={onStart}
      onPointerUp={onEnd}
      onPointerCancel={onEnd}
      onBlur={onEnd}
      onKeyDown={onStart}
      onKeyUp={onEnd}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      className={`w-full h-4 accent-[#6e56cf] cursor-pointer touch-manipulation ${
        disabled ? 'opacity-40 cursor-not-allowed' : ''
      }`}
    />
  </div>
);

/**
 * A colour row is a *door*, not a picker.
 *
 * It used to open a popover with the smart palette folded into 200 px. Now it names the setting and the
 * Smart Colour panel opens in the drawer with the whole palette in it — the same destination as the
 * shape fill and the page, so "suggestions" means one thing everywhere.
 */
const ColorRow: React.FC<{
  label: string;
  value: string;
  elementId: string;
  colourKey: WordArtColourKey;
  hint?: string;
}> = ({ label, value, elementId, colourKey, hint }) => {
  const { openColourControl, textControlSection } = usePublisher();
  return (
    <div className={rowClass} title={hint}>
      <span className="text-[11.5px] font-medium text-[#3f4a56]">{label}</span>
      <button
        type="button"
        onClick={() =>
          openColourControl({ kind: 'wordart', elementId, key: colourKey, label }, textControlSection)
        }
        title={`${label} — smart colours`}
        aria-label={`${label} colour`}
        className="w-7 h-7 rounded-[7px] border border-[#e5e9ee] flex-shrink-0 cursor-pointer"
        style={{ background: value }}
      />
    </div>
  );
};

/**
 * The WordArt customisation panel — the destination of every nested button on the WordArt bar.
 *
 * Four sections, one at a time, in the rail beside the page (`wordart-presets`, `wordart-fill`,
 * `wordart-effects`, `wordart-curve`). Every control reads the *resolved* config, so it always shows
 * what the canvas is actually painting, and writes only the key it owns — the rest of the preset is left
 * alone, which is what makes a 7-stop chrome gradient still look like chrome after you change its angle.
 *
 * Edits land in three ways, on purpose:
 *   · a colour writes one commit;
 *   · a slider drags live through `transient` writes and closes as **one** history step;
 *   · a preset pick replaces `wordArtStyle`, applies the face that style was drawn for, and clears the
 *     overrides — a new seed, not the old seed's paint on a new style.
 *
 * `docs/wordart-custom.md`.
 */
export const WordArtRailPanel: React.FC<{ variant?: 'pane' | 'card' }> = ({ variant = 'pane' }) => {
  const {
    activePage,
    selectedElementIds,
    updateElement,
    beginInteraction,
    endInteraction,
    textControlSection,
  } = usePublisher();

  // One drag, one undo step: the flag keeps a keyboard nudge and a pointer drag from opening two.
  const dragging = useRef(false);
  const [presetQuery, setPresetQuery] = useState('');
  const startDrag = () => {
    if (dragging.current) return;
    dragging.current = true;
    beginInteraction();
  };
  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    endInteraction();
  };

  const selected =
    selectedElementIds.length === 1
      ? (activePage.elements.find(
          (el) => el.id === selectedElementIds[0] && el.type === 'text' && el.isWordArt
        ) as TextElement | undefined)
      : undefined;

  if (!selected) {
    return (
      <div className="p-4 text-[12px] text-[#6a7682]">
        Select a WordArt headline to change its fill, depth or curve.
      </div>
    );
  }

  const config = resolveWordArtConfig(selected);
  const preset = WORD_ART_STYLES.find((style) => style.id === selected.wordArtStyle);
  const customised = wordArtHasOverrides(selected.wordArtConfig);
  const visiblePresets = WORD_ART_GALLERY_STYLES.filter((style) =>
    style.label.toLowerCase().includes(presetQuery.trim().toLowerCase())
  );
  const section = textControlSection;

  /**
   * Write the keys this control owns, and keep the box the right size while doing it.
   *
   * `fitTextBoxToEffects` is computed here rather than waited for: a transient write skips the document's
   * geometry pass (it is a preview of a gesture, not an edit), so without this a 16 px extrusion would be
   * clipped by its own box until the pointer was released. The arithmetic is the same function the
   * non-transient path uses, so the preview and the result agree.
   */
  // One writer, shared with the Smart Colour panel (utils/wordArtConfigWrite.ts): merge the override,
  // refit the box, one history step.
  const apply = (patch: WordArtCustomConfig, options?: { live?: boolean }) => {
    updateElement(selected.id, wordArtConfigPatch(selected, patch), {
      transient: Boolean(options?.live),
    });
  };

  const liveValue = (key: keyof WordArtCustomConfig) => (value: number) =>
    apply({ [key]: value } as WordArtCustomConfig, { live: true });

  // Picking a preset is picking its paint — one write, shared with the other two pickers.
  const choosePreset = (styleId: TextElement['wordArtStyle']) => {
    if (!styleId) return;
    updateElement(selected.id, wordArtPresetPatch(styleId));
  };

  const curveTypes: { value: WordArtCurveType; label: string; Icon: typeof Spline; hint: string }[] = [
    { value: 'none', label: 'None', Icon: AlignCenter, hint: 'Flat text' },
    { value: 'arch-up', label: 'Arch Up', Icon: Spline, hint: 'Bends the line upward' },
    { value: 'arch-down', label: 'Arch Down', Icon: RotateCcw, hint: 'Bends the line downward' },
    { value: 'wave', label: 'Wave', Icon: Waves, hint: 'Ripples the line once' },
    { value: 'circle', label: 'Circle', Icon: Circle, hint: 'Wraps the words into a full ring' },
    { value: 'angle', label: 'Angle', Icon: Triangle, hint: 'Tightens the bend at the ends' },
    { value: 'rise', label: 'Rise', Icon: TrendingUp, hint: 'Climbs in a straight line' },
    { value: 'flag', label: 'Flag', Icon: Flag, hint: 'Ripples the line twice' },
  ];

  return (
    <div
      className={
        variant === 'card'
          ? 'rounded-[12px] border border-[#d3c9f9] bg-[#faf8ff] p-3 space-y-4'
          : 'space-y-4 pb-6'
      }
      data-wordart-panel={section ?? 'wordart'}
    >
      {section === 'wordart-presets' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className={SECTION_LABEL}>Presets · {WORD_ART_GALLERY_STYLES.length}</span>
            {customised && (
              <span className="text-[10px] font-semibold text-[#6e56cf]">customised</span>
            )}
          </div>
          <p className="text-[11px] leading-snug text-[#6a7682]">
            A preset is a starting point. Picking one applies its typeface and clears your overrides.
          </p>
          <input
            type="search"
            value={presetQuery}
            onChange={(event) => setPresetQuery(event.target.value)}
            placeholder="Find a style…"
            aria-label="Search WordArt styles"
            className="h-8 w-full rounded-[8px] border border-[#e5e9ee] bg-white px-2.5 text-[11px] outline-none focus:border-[#b3a4f2] focus:ring-2 focus:ring-[#6e56cf]/10"
          />
          <WordArtPresetGrid
            styles={visiblePresets}
            activeId={selected.wordArtStyle}
            onPick={choosePreset}
          />
          {visiblePresets.length === 0 && (
            <p className="py-3 text-center text-[11px] text-[#89939e]">No styles match “{presetQuery}”.</p>
          )}
        </div>
      )}

      {section === 'wordart-fill' && (
        <div className="space-y-2.5">
          <span className={SECTION_LABEL}>Fill</span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] border border-[#e5e9ee] bg-[#f8fafb]">
            {(['solid', 'gradient'] as const).map((mode) => {
              const active = config.fillMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    apply({
                      fillMode: mode,
                      // Switching to a gradient needs a second stop to interpolate to; seed it from the
                      // resolved value so the switch is a gradient, not a flat colour with an angle.
                      ...(mode === 'gradient'
                        ? { fillColor1: config.fillColor1, fillColor2: config.fillColor2 }
                        : {}),
                    })
                  }
                  aria-pressed={active}
                  className={`h-8 rounded-[7px] text-[11.5px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white text-[#5c4bb8] shadow-2xs ring-1 ring-[#d3c9f9]'
                      : 'text-[#4a5661] hover:text-[#161a22]'
                  }`}
                >
                  {mode === 'solid' ? 'Solid' : 'Gradient'}
                </button>
              );
            })}
          </div>

          <ColorRow
            label={config.fillMode === 'gradient' ? 'Colour 1' : 'Face colour'}
            value={config.fillColor1}
            elementId={selected.id}
            colourKey="fillColor1"
          />
          {config.fillMode === 'gradient' && (
            <>
              <ColorRow
                label="Colour 2"
                value={config.fillColor2}
                elementId={selected.id}
                colourKey="fillColor2"
              />
              <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] border border-[#e5e9ee] bg-[#f8fafb]">
                {(['linear', 'radial'] as const).map((kind) => {
                  const active = (config.fillGradientType ?? 'linear') === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => apply({ fillGradientType: kind })}
                      aria-pressed={active}
                      className={`h-8 rounded-[7px] text-[11.5px] font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-white text-[#5c4bb8] shadow-2xs ring-1 ring-[#d3c9f9]'
                          : 'text-[#4a5661] hover:text-[#161a22]'
                      }`}
                    >
                      {kind === 'linear' ? 'Linear' : 'Radial'}
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    apply({
                      fillColor1: config.fillColor2,
                      fillColor2: config.fillColor1,
                    })
                  }
                  className="min-h-[28px] px-1 text-[10.5px] font-semibold text-[#5c4bb8] hover:underline cursor-pointer"
                  title="Swap Colour 1 and Colour 2"
                >
                  ⇄ Swap colours
                </button>
              </div>
              <ColorRow
                label="Mid stop"
                value={
                  config.fillColor3 ??
                  'repeating-linear-gradient(45deg,#e5e9ee,#e5e9ee 2px,#ffffff 2px,#ffffff 4px)'
                }
                elementId={selected.id}
                colourKey="fillColor3"
                hint="Optional middle colour. A hatched swatch means no middle stop is set."
              />
              {(config.fillGradientType ?? 'linear') === 'linear' && (
                <SliderRow
                  label="Angle"
                  value={config.fillAngle}
                  min={0}
                  max={360}
                  suffix="°"
                  onStart={startDrag}
                  onEnd={endDrag}
                  onChange={liveValue('fillAngle')}
                />
              )}
            </>
          )}

          <span className={`${SECTION_LABEL} block pt-1`}>Stroke</span>
          <ColorRow
            label="Rim colour"
            value={config.strokeColor}
            elementId={selected.id}
            colourKey="strokeColor"
            hint="The border that sits on the letters"
          />
          <SliderRow
            label="Rim width"
            value={config.strokeWidth}
            min={0}
            max={12}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('strokeWidth')}
          />
          <ColorRow
            label="Outer rim colour"
            value={config.outerStrokeColor}
            elementId={selected.id}
            colourKey="outerStrokeColor"
            hint="The keyline outside the rim — a sticker's dark edge"
          />
          <SliderRow
            label="Outer rim width"
            value={config.outerStrokeWidth}
            min={0}
            max={8}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('outerStrokeWidth')}
          />
          <SaveLookButton element={selected} />
        </div>
      )}

      {section === 'wordart-effects' && (
        <div className="space-y-2.5">
          <span className={SECTION_LABEL}>3D extrusion</span>
          <SliderRow
            label="Depth"
            value={config.extrusionDepth}
            min={0}
            max={16}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('extrusionDepth')}
          />
          <SliderRow
            label="Direction"
            value={config.extrusionAngle}
            min={0}
            max={360}
            suffix="°"
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('extrusionAngle')}
          />
          <ColorRow
            label="Block colour"
            value={config.extrusionColor}
            elementId={selected.id}
            colourKey="extrusionColor"
            hint="The far end of the block; the near end is this colour in shadow"
          />
          <p className="text-[10.5px] leading-snug text-[#9aa4af]">
            <SquareDashed size={10} className="inline -mt-0.5 mr-1" />
            Depth 0 removes the block. The block marches in the direction the preset authored.
          </p>

          <span className={`${SECTION_LABEL} block pt-1`}>Shadow / glow</span>
          <ColorRow
            label="Shadow colour"
            value={config.shadowColor}
            elementId={selected.id}
            colourKey="shadowColor"
          />
          <SliderRow
            label="Blur"
            value={config.shadowBlur}
            min={0}
            max={24}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('shadowBlur')}
          />
          <SliderRow
            label="Offset X"
            value={config.shadowOffsetX}
            min={-20}
            max={20}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('shadowOffsetX')}
          />
          <SliderRow
            label="Offset Y"
            value={config.shadowOffsetY}
            min={-10}
            max={20}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('shadowOffsetY')}
          />
          <ColorRow
            label="Glow colour"
            value={config.glowColor ?? '#facc15'}
            elementId={selected.id}
            colourKey="glowColor"
            hint="Picking a glow colour turns on a glow at 12 px when no glow is set."
          />
          <SliderRow
            label="Glow blur"
            value={config.glowBlur ?? 0}
            min={0}
            max={40}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('glowBlur')}
          />
          <p className="text-[10.5px] leading-snug text-[#9aa4af]">
            <Sun size={10} className="inline -mt-0.5 mr-1" />
            The shadow is added to the preset&apos;s own light; styles built from a stack of glows keep
            their stack, and Glow blur adds a second glow layer of its own.
          </p>
        </div>
      )}

      {section === 'wordart-curve' && (
        <div className="space-y-2.5">
          <span className={SECTION_LABEL}>Shape</span>
          <div className="grid grid-cols-2 gap-1.5">
            {curveTypes.map(({ value, label, Icon, hint }) => {
              const active = config.curveType === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() =>
                    apply({
                      curveType: value,
                      // A circle is a full ring, so it always takes the full amount. Any other shape keeps
                      // the amount already set, and gets a visible bend when none is set yet.
                      ...(value === 'circle'
                        ? { curveAmount: 100 }
                        : value !== 'none' && config.curveAmount === 0
                          ? { curveAmount: 35 }
                          : {}),
                    })
                  }
                  aria-pressed={active}
                  title={hint}
                  className={`h-9 rounded-[9px] flex items-center justify-center gap-1.5 text-[11.5px] font-semibold border transition cursor-pointer ${
                    active
                      ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                      : 'bg-[#f8fafb] border-[#e5e9ee] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
                  }`}
                >
                  <Icon size={13} />
                  {label}
                </button>
              );
            })}
          </div>
          <SliderRow
            label="Amount"
            value={config.curveAmount}
            min={0}
            max={100}
            suffix=""
            disabled={config.curveType === 'none'}
            onStart={startDrag}
            onEnd={endDrag}
            onChange={liveValue('curveAmount')}
          />
          <p className="text-[10.5px] leading-snug text-[#9aa4af]">
            <Sparkles size={10} className="inline -mt-0.5 mr-1" />
            Arch bends the line up or down. Wave ripples it once. Circle wraps the words into a full ring.
            Angle tightens the bend, Rise climbs in a straight line, and Flag ripples twice. A wrapped
            headline curves line by line, so the words keep their breaks.
          </p>
        </div>
      )}

      {section === 'wordart-backdrop' && (
        <div className="space-y-2.5">
          <span className={SECTION_LABEL}>Plate behind the letters</span>
          {wordArtHasBackdrop(selected.wordArtStyle) ? (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { hidden: false, label: 'Plate on', hint: 'Paint the plate the preset was drawn with' },
                  { hidden: true, label: 'No plate', hint: 'Letters only — the preset’s artwork stays, its plate goes' },
                ].map(({ hidden, label, hint }) => {
                  const active = Boolean(config.backdropHidden) === hidden;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => apply({ backdropHidden: hidden })}
                      aria-pressed={active}
                      title={hint}
                      className={`h-9 rounded-[9px] flex items-center justify-center gap-1.5 text-[11.5px] font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                          : 'bg-[#f8fafb] border-[#e5e9ee] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <ColorRow
                label="Plate colour"
                value={config.backdropColor}
                elementId={selected.id}
                colourKey="backdropColor"
                hint="The ground the letters sit on — the preset's own colour unless you change it"
              />
              <SliderRow
                label="Plate size"
                value={config.backdropSpread}
                min={0.5}
                max={2}
                step={0.05}
                suffix="×"
                disabled={config.backdropHidden}
                onStart={startDrag}
                onEnd={endDrag}
                onChange={liveValue('backdropSpread')}
              />
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { scope: 'line' as const, label: 'Each line', hint: 'One plate per line — how the presets are drawn' },
                  { scope: 'block' as const, label: 'Whole block', hint: 'One banner behind every line of the headline' },
                ].map(({ scope, label, hint }) => {
                  const active = (config.backdropScope ?? 'line') === scope;
                  return (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => apply({ backdropScope: scope })}
                      aria-pressed={active}
                      title={hint}
                      disabled={config.backdropHidden}
                      className={`h-9 rounded-[9px] flex items-center justify-center gap-1.5 text-[11.5px] font-semibold border transition ${
                        active
                          ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8] cursor-pointer'
                          : 'bg-[#f8fafb] border-[#e5e9ee] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] cursor-pointer'
                      } ${config.backdropHidden ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] leading-snug text-[#9aa4af]">
                <Layers size={10} className="inline -mt-0.5 mr-1" />
                A plate is part of a preset&apos;s artwork, so it is only offered on the styles drawn with one.
                The size follows the headline&apos;s type size, and both painters use the same numbers — the
                editor, the PNG and the PDF.
              </p>
            </>
          ) : (
            <p className="text-[11px] leading-snug text-[#6a7682]">
              {preset?.label ?? 'This preset'} paints no plate behind its letters, so there is nothing here to
              recolour. Rims, keylines and shadows in Fill &amp; Stroke and 3D &amp; Shadow still separate the
              words from the page.
            </p>
          )}
        </div>
      )}

      {/* The one button that always exists: back to the preset, whatever the section. */}
      <div className="pt-1 border-t border-[#eceff3]">
        <button
          type="button"
          onClick={() => updateElement(selected.id, { wordArtConfig: undefined })}
          disabled={!customised}
          className={`w-full h-9 rounded-[9px] flex items-center justify-center gap-1.5 text-[11.5px] font-semibold transition ${
            customised
              ? 'border border-[#e5e9ee] bg-[#f8fafb] text-[#3f4a56] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] cursor-pointer'
              : 'border border-[#eceff3] bg-[#fafbfc] text-[#b3bac2] cursor-not-allowed'
          }`}
          title={
            customised
              ? `Drop every override and paint ${preset?.label ?? 'the preset'} again`
              : 'This box already paints its preset exactly'
          }
        >
          <RotateCcw size={12} />
          Reset to preset
        </button>
      </div>
    </div>
  );
};
