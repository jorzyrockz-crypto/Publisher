import React from 'react';
import { ChevronRight } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import {
  TEXT_CURVE_PRESETS,
  TEXT_EFFECTS,
  buildTextEffectPainter,
  textEffectSwatch,
  textEffectUsesAccent,
} from '../../utils/textEffects';
import { resolveTextCurve } from '../../utils/textLayout';
import { WORD_ART_STYLES } from '../../utils/wordArt';
import { TEXT_EFFECTS_CARD } from '../../utils/revealDrawerCard';
import { captureSavedStyle } from '../../utils/savedStyles';
import { DrawerCard as Card } from './DrawerCard';
import { DrawerSlider as Slider } from './DrawerSlider';
import { drawerChip as CHIP, drawerSwatch as swatchStyle } from '../../constants/drawerStyles';
import type { TextColourRole } from '../../types/colourControl';
import type { TextElement } from '../../types/publisher';

/**
 * A text box's effects, curve and frame, in the drawer.
 *
 * Step 8 of `docs/edit-panel.md` ("Text, part three" in `docs/inspector-map.md`); `TypographyPanel` was part two. The Inspector's text
 * card had three tabs — Character, Paragraph and Effects — and only Effects was left holding things nobody could
 * do from the left: a neon glow, an outline, an arc, a coloured box behind the words. This is the whole of that
 * tab, and now the only place those are set: the Inspector's Effects tab is deleted, and the canvas bar's Effects
 * button opens this panel on its first card (`TEXT_EFFECTS_CARD`, through `revealDrawerCard`).
 *
 *   · **Effects** — the ten declarative looks (`TEXT_EFFECTS`), the colour the chosen one is painted in, the
 *     Shadow's blur, and a stroke's colour and width. The same looks the canvas and the exporter paint, from
 *     the same `buildTextEffectPainter`, so a swatch here can be checked against what is on the page.
 *   · **Curve** — the arc slider and its six presets, for ordinary text. A WordArt headline has a Curve section
 *     of its own, and its controls read the *resolved* curve (`textCurve` folded in), so a second slider here
 *     would be a rival that writes a different field.
 *   · **WordArt** — one row, and it points. The Inspector had a fifty-style dropdown; the same styles are in the
 *     Text tab's "Apply Style Preset" for a text box and in the WordArt Presets section for a headline, and both
 *     write what the dropdown wrote (`isWordArt`, `wordArtStyle`, the style's face). A third copy was the thing
 *     the migration exists to remove.
 *   · **Frame** — inset, highlight (the box's fill), border and corner radius: the box the words sit in.
 *
 * Colour is *not* a `ColorInput`: `check:colour-panel` requires the Smart Colour panel in a drawer, so every
 * colour is a button that opens it on a role of its own (`effect`, `shadow`, `stroke`, `highlight`, `border`),
 * and the colour host maps each role to the one field it writes.
 *
 * Where it deliberately differs from the card it replaced — each one a place the card was wrong, not a feature:
 *
 *   · **A swatch shows what is painted.** The card's effect swatch was one fixed purple (`#6e56cf`) whatever the
 *     effect — the same `rgb(110, 86, 207)` over a slate Shadow and a cyan Neon — and its border swatch a pale
 *     grey for a border that paints black. These read the painter.
 *   · **Shadow has one home.** The card had a Shadow tile *and* a separate "Text Drop Shadow" switch, and the
 *     blur and colour were behind the switch — which the tile does not turn on, so picking Shadow gave a shadow
 *     you could not adjust. The tile is the switch now, and the blur and colour appear whenever Shadow is the
 *     effect (resolved the way the renderers resolve it, so a legacy `shadow: true` counts).
 *   · **No dead colour.** An effect colour is offered only for the effects that read it (`textEffectUsesAccent`):
 *     Shadow reads its own colour first, Outline and Hollow read the stroke's, and Glitch reads neither.
 *   · **A stroke width is only a width.** The card wrote `textEffect: textEl.textEffect || 'outline'` with it, so
 *     nudging a legacy shadow's stroke turned the shadow into an outline, and a stroke dragged to 0 on plain
 *     text switched Outline on — which paints 3 px, not 0. Both renderers paint a stroke whenever the width is
 *     above zero, so the width needs no effect to carry it.
 *   · **Inset is yours.** The card's slider read and wrote raw `padding`, which for a box fitted to an effect
 *     (`effectInset`) includes the room the paint needs; this shows and writes only the user's share.
 *
 * Every change goes through `updateElement`, as the card's did. A committed `updateElement` on an ordinary page
 * runs `projectTextGeometry`, so choosing Neon here grows the box to hold the glow and leaves the letters where
 * they were. It did not when this panel was written: that branch committed straight to the project, and the
 * glow was cut flat at the box's left and top edge, as it had been by the Inspector's card
 * (`docs/edit-panel.md`, *Fixed along the way*; held by `check:text-wiring`).
 */

const px = (value: number) => `${value}px`;

/** The looks that *are* a stroke — the painter gives each its own minimum width when none is stored. */
const STROKE_LOOKS: ReadonlySet<string> = new Set(['outline', 'hollow', 'neon']);

/**
 * One colour, one button, one Smart Colour role. A colour in a drawer is never a popover — the panel is the
 * destination — and every role here is one the colour host maps to a field of its own (`check:colour-panel`).
 */
const ColourButton: React.FC<{
  text: TextElement;
  role: TextColourRole;
  /** What the button says. */
  label: string;
  /** What the Smart Colour panel is titled when it opens. */
  panel: string;
  colour: string;
  className?: string;
}> = ({ text, role, label, panel, colour, className = '' }) => {
  const { openColourControl } = usePublisher();
  return (
    <button
      type="button"
      onClick={() => openColourControl({ kind: 'text', elementId: text.id, role, label: panel })}
      className={`${CHIP(false)} flex items-center justify-center gap-1.5 ${className}`}
      title={`${panel} — smart colours`}
    >
      <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={swatchStyle(colour)} />
      {label}
    </button>
  );
};

export const TextEffectsPanel: React.FC<{ text: TextElement }> = ({ text }) => {
  const { updateElement, openTextControl, requestStudioPanel, saveSavedStyle } = usePublisher();

  const patch = (values: Partial<TextElement>) => updateElement(text.id, values);

  // One resolution per render, through the function the canvas and the exporter use: what the controls show is
  // what is painted, including for a legacy `shadow: true` with no `textEffect`.
  const paint = buildTextEffectPainter(text);
  const effect = paint.id;
  const curve = resolveTextCurve(text);

  /** The padding that belongs to an effect (`fitTextBoxToEffects`), not to the user. */
  const room = text.effectInset ?? 0;
  const hasFill = Boolean(text.backgroundColor) && text.backgroundColor !== 'transparent';
  const wordArtStyle = text.isWordArt ? WORD_ART_STYLES.find((style) => style.id === text.wordArtStyle) : undefined;

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          const saved = captureSavedStyle(text);
          if (saved) saveSavedStyle(saved);
        }}
        className="w-full rounded-[8px] border border-[#d3c9f9] bg-[#f4f2ff] px-2 py-1.5 text-[10.5px] font-semibold text-[#5c4bb8] hover:bg-[#e9e2fd] cursor-pointer"
      >
        Save this text look
      </button>
      <Card id={TEXT_EFFECTS_CARD} title="Effects">
        <div className="grid grid-cols-4 gap-1">
          {TEXT_EFFECTS.map((fx) => {
            const active = effect === fx.id;
            return (
              <button
                key={fx.id}
                type="button"
                title={fx.description}
                aria-pressed={active}
                onClick={() =>
                  patch({
                    textEffect: fx.id,
                    // The legacy flag would otherwise put a shadow back under any other effect.
                    shadow: fx.id === 'shadow' ? Boolean(text.shadow) : false,
                  })
                }
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-[7px] border py-1.5 transition ${
                  active
                    ? 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8]'
                    : 'border-[#e5e9ee] bg-white text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
                }`}
              >
                <span className="flex items-center -space-x-1">
                  <span className="block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: fx.swatch[0] }} />
                  <span
                    className="block h-2.5 w-2.5 rounded-full border border-white"
                    style={{ backgroundColor: fx.swatch[1] }}
                  />
                </span>
                <span className="text-[9px] font-bold">{fx.label}</span>
              </button>
            );
          })}
        </div>

        {textEffectUsesAccent(effect) && (
          <ColourButton
            text={text}
            role="effect"
            label="Effect colour"
            panel="Effect colour"
            colour={textEffectSwatch(text)}
            className="w-full"
          />
        )}

        {effect === 'shadow' && (
          <div className="grid grid-cols-2 gap-2">
            <Slider
              label="Shadow blur"
              value={text.shadowBlur ?? 6}
              min={0}
              max={24}
              format={px}
              resetTo={6}
              onChange={(shadowBlur) => patch({ shadowBlur })}
            />
            <ColourButton
              text={text}
              role="shadow"
              label="Shadow"
              panel="Shadow colour"
              colour={text.shadowColor || textEffectSwatch(text)}
              className="self-end"
            />
          </div>
        )}

        {(paint.strokeWidth > 0 || effect !== 'none') && (
          <div className="grid grid-cols-2 gap-2">
            <Slider
              label="Stroke width"
              // The painted width, not the stored one: Outline paints 3 px with no `textStrokeWidth` at all, and
              // a stored 0 on it still paints 3, so reading the field would show 0 over a 3 px line.
              value={paint.strokeWidth}
              // Outline, Hollow and Neon are a stroke: below 0.5 the painter reads "unset" and puts back its own
              // 3, 2 or 1 px, so a thumb that could reach 0 would jump back the moment it got there.
              min={STROKE_LOOKS.has(effect) ? 0.5 : 0}
              max={12}
              step={0.5}
              format={px}
              resetTo={0}
              // Only the width. Both renderers paint a stroke whenever the width is above zero, whatever the
              // effect, so there is nothing to switch on — the card promoted plain text to Outline here, which
              // turned a bar-set 2 px stroke dragged to 0 into a 3 px Outline.
              onChange={(textStrokeWidth) => patch({ textStrokeWidth })}
            />
            <ColourButton
              text={text}
              role="stroke"
              label="Stroke"
              panel="Stroke colour"
              // Resolved, like the width: on Outline, Hollow and Neon an unset stroke is painted in the effect's
              // colour, and the painter treats a stored #000000 as unset — `text.textStrokeColor` alone can name
              // a colour that is not the one on the page.
              colour={paint.strokeColor}
              className="self-end"
            />
          </div>
        )}
      </Card>

      {!text.isWordArt && (
        <Card
          title="Curve"
          hint="Positive arches up, negative bows down, ±100 closes the text into a ring. Each line gets its own arc, so a wrapped headline stays wrapped."
        >
          <Slider
            label="Curve"
            value={curve}
            min={-100}
            max={100}
            step={5}
            format={(v) => String(v)}
            resetTo={0}
            onChange={(textCurve) => patch({ textCurve })}
          />
          <div className="grid grid-cols-3 gap-1">
            {TEXT_CURVE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => patch({ textCurve: preset.value })}
                aria-pressed={curve === preset.value}
                className={CHIP(curve === preset.value)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </Card>
      )}

      <Card
        title="WordArt"
        hint={
          text.isWordArt
            ? 'Fill & stroke, 3D and Curve are the WordArt buttons above.'
            : 'A style gives this text its own letterform and paint.'
        }
      >
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[11px] font-semibold text-[#161a22]">
            {text.isWordArt ? (wordArtStyle?.label ?? 'WordArt') : 'Standard text'}
          </span>
          <button
            type="button"
            onClick={() => (text.isWordArt ? openTextControl('wordart-presets') : requestStudioPanel('text'))}
            className={`${CHIP(false)} flex shrink-0 items-center gap-1`}
            title={text.isWordArt ? 'Choose another WordArt preset' : 'Browse WordArt styles in the Text tab'}
          >
            {text.isWordArt ? 'Change style' : 'Browse styles'}
            <ChevronRight size={11} className="opacity-50" />
          </button>
        </div>
      </Card>

      <Card title="Frame" hint="The box the words sit in.">
        <Slider
          label="Inset"
          title="Frame inset (padding)"
          // The user's share of the padding. A box that was fitted to an effect (a WordArt style's paint, or any
          // box edited on a master page) carries the room the effect needs *inside* `padding` and records it in
          // `effectInset`. The Inspector read and wrote raw `padding`, so there the slider showed that room as
          // if it were yours, pinned at its 48 px stop for a deep effect, and writing a smaller number moved the
          // letters into the paint's room and cut it off. This reads and writes only what is yours; for every box
          // that was never fitted `effectInset` is 0 and the two are the same number.
          value={Math.max(0, (text.padding ?? 8) - room)}
          min={0}
          max={48}
          format={px}
          resetTo={8}
          onChange={(inset) => patch({ padding: inset + room })}
        />
        <div className="grid grid-cols-2 gap-1.5">
          <div className="flex gap-1">
            {/* `backgroundColor` is what the Smart Colour panel calls Highlight, so that is its name here too — a
                button called "Fill" would open the panel on a tab with another name, next to a tab that really is
                called Fill (the letters). The Colour group above reaches the same field; this one sits beside
                None, Border and Radius, where the Inspector card kept it. */}
            <ColourButton
              text={text}
              role="highlight"
              label="Highlight"
              panel="Highlight colour"
              colour={hasFill ? (text.backgroundColor as string) : 'transparent'}
              className="min-w-0 flex-1"
            />
            <button
              type="button"
              onClick={() => patch({ backgroundColor: 'transparent' })}
              aria-pressed={!hasFill}
              aria-label="Clear highlight"
              title="No highlight"
              className={CHIP(!hasFill)}
            >
              None
            </button>
          </div>
          <ColourButton
            text={text}
            role="border"
            label="Border"
            panel="Border colour"
            // Unset, a text border paints black (ElementRenderer and the exporter agree), not the pale grey the
            // Inspector's swatch showed.
            colour={text.borderColor || '#000000'}
          />
        </div>
        <Slider
          label="Border width"
          value={text.borderWidth ?? 0}
          min={0}
          max={12}
          format={px}
          resetTo={0}
          onChange={(borderWidth) => patch({ borderWidth })}
        />
        <Slider
          label="Corner radius"
          value={text.borderRadius ?? 0}
          min={0}
          max={40}
          format={px}
          resetTo={0}
          onChange={(borderRadius) => patch({ borderRadius })}
        />
      </Card>
    </div>
  );
};
