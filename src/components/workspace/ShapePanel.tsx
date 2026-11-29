import React from 'react';
import { Scissors, Waves } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { SHAPE_CATALOG } from '../../utils/shapePaths';
import { PATTERN_CATALOG } from '../../utils/patternGenerator';
import { GRADIENT_SWATCHES } from '../../constants/gradientSwatches';
import { ShapePreviewIcon } from '../common/ShapePreviewIcon';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import type { BackgroundPatternType, ShapeElement } from '../../types/publisher';

/**
 * A shape, in the drawer.
 *
 * Step 4 of `docs/inspector-map.md`. Until now a shape could change exactly one thing from the left: its
 * fill, through the Smart Colour card. Its geometry, its fill *kind*, its corner radius, its outline and its
 * centre label all lived in the Inspector — a panel that starts collapsed, so "make this a hexagon" meant
 * opening something.
 *
 * What is here is the part of the Inspector's shape card that a designer reaches for while arranging a page:
 *
 *   · **Shape** — the eighteen catalogue glyphs, as glyphs. The Inspector draws them in a 3-column floating
 *     dropdown; in a drawer, width is the scarce thing and height is free, so a 6-column grid can show the
 *     whole catalogue at once and the pick costs one press instead of two.
 *   · **Paint** — solid, gradient (angle + the shared gradient swatches) or pattern (type, scale, strength,
 *     pattern ink and ground). Colour is *not* a `ColorInput` here: `check:colour-panel` requires the Smart
 *     Colour panel, so the paint and the frame are buttons that open it on that role.
 *   · **Outline** — width and dash. The three "quick shape styles" set both paint and outline at once and are
 *     carried over because they are the fastest way to a finished-looking shape.
 *   · **Edge and label** — the wavy side edge for rectangles, the corner radius for rounded rectangles, and
 *     the centre label.
 *
 * Deliberately still in the Inspector: shadow, glow, and the drop-cap-adjacent graph tools (connected
 * diagram steps), plus anything that edits more than one element at a time. Those are either once-per-project
 * decisions or they belong to a multi-selection, and neither is what a drawer is for.
 */

const EDGES = ['none', 'top', 'bottom', 'left', 'right'] as const;
const DASHES = [
  { value: 'solid', label: 'Solid', preview: '────' },
  { value: 'dashed', label: 'Dash', preview: '– – –' },
  { value: 'dotted', label: 'Dot', preview: '· · ·' },
] as const;

const FILL_TYPES = [
  { value: 'solid', label: 'Solid' },
  { value: 'linear-gradient', label: 'Gradient' },
  { value: 'pattern', label: 'Pattern' },
] as const;

/** The Inspector's six one-press looks, unchanged — they set paint and outline together, which is the point. */
const QUICK_STYLES: { name: string; bg: string; border: string; apply: Partial<ShapeElement> }[] = [
  {
    name: 'Outline',
    bg: 'transparent',
    border: '#6e56cf',
    apply: { fillType: 'solid', fillColor: 'transparent', strokeColor: '#6e56cf', strokeWidth: 2.5, shadow: false, glow: false },
  },
  {
    name: 'Iris',
    bg: '#6e56cf',
    border: '#4c39a8',
    apply: { fillType: 'solid', fillColor: '#6e56cf', strokeColor: '#4c39a8', strokeWidth: 2, shadow: true, glow: false },
  },
  {
    name: 'Gradient',
    bg: 'linear-gradient(135deg, #0284c7, #38bdf8)',
    border: '#0369a1',
    apply: { fillType: 'linear-gradient', fillColor: '#0284c7', gradientColor2: '#38bdf8', gradientAngle: 135, strokeColor: '#0369a1', strokeWidth: 1.5, shadow: true, glow: false },
  },
  {
    name: 'Sunset',
    bg: 'linear-gradient(135deg, #ec4899, #f59e0b)',
    border: '#be185d',
    apply: { fillType: 'linear-gradient', fillColor: '#ec4899', gradientColor2: '#f59e0b', gradientAngle: 135, strokeColor: '#be185d', strokeWidth: 1.5, shadow: true, glow: false },
  },
  {
    name: 'Neon',
    bg: '#0f172a',
    border: '#38bdf8',
    apply: { fillType: 'solid', fillColor: '#0f172a', strokeColor: '#38bdf8', strokeWidth: 2, shadow: false, glow: true, glowColor: '#38bdf8', glowSize: 14 },
  },
  {
    name: 'Gold',
    bg: 'linear-gradient(135deg, #facc15, #b45309)',
    border: '#92400e',
    apply: { fillType: 'linear-gradient', fillColor: '#facc15', gradientColor2: '#b45309', gradientAngle: 135, strokeColor: '#92400e', strokeWidth: 2, shadow: true, glow: false },
  },
];

const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (value: number) => string;
  resetTo: number;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, format, resetTo, onChange }) => (
  <div>
    <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#4a5661]">
      <span>{label}</span>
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
      aria-label={label}
      className="w-full cursor-pointer accent-[#6e56cf]"
    />
  </div>
);

export const ShapePanel: React.FC<{ shape: ShapeElement }> = ({ shape }) => {
  const { updateElement, openColourControl } = usePublisher();

  const patch = (values: Partial<ShapeElement>) => updateElement(shape.id, values);

  const fillType = shape.fillType || 'solid';
  const clipped = Boolean(shape.clipPathD);

  return (
    <>
      <Card title="Shape" hint="Every shape keeps its text, colours and size when it is changed.">
        <div className="grid grid-cols-6 gap-1">
          {SHAPE_CATALOG.map((item) => {
            const active = shape.shapeType === item.type;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => patch({ shapeType: item.type })}
                className={`flex h-8 items-center justify-center rounded-[7px] border transition cursor-pointer ${
                  active
                    ? 'border-[#d3c9f9] bg-[#efeafd]'
                    : 'border-[#e5e9ee] bg-white hover:bg-[#f4f2ff]'
                }`}
                title={item.label}
                aria-label={item.label}
                aria-pressed={active}
              >
                <ShapePreviewIcon
                  shapeType={item.type}
                  size={19}
                  fill={active ? '#c7b9f7' : '#e8eaf1'}
                  stroke={active ? '#5c4bb8' : '#7f8a99'}
                />
              </button>
            );
          })}
        </div>
        {shape.shapeType === 'merged' && (
          <p className="text-[10px] leading-snug text-[#9aa4af]">
            A merged shape is drawn from its own outline. Changing the geometry above replaces it.
          </p>
        )}
      </Card>

      {clipped && (
        <Card title="Cropped to a shape">
          <div className="flex items-center justify-between gap-1.5">
            <span className="flex items-center gap-1 text-[11px] font-semibold text-[#5c4bb8]">
              <Scissors size={11} /> Its picture is clipped to this outline
            </span>
            <button
              type="button"
              onClick={() => patch({ clipPathD: undefined, clipBaseWidth: undefined, clipBaseHeight: undefined })}
              className={CHIP(false)}
            >
              Remove
            </button>
          </div>
        </Card>
      )}

      <Card
        title="Quick styles"
        hint="Paint and outline together, the way PowerPoint's shape styles work. Three of them also switch on a shadow or a glow; those two are set in the Inspector."
      >
        <div className="grid grid-cols-6 gap-1">
          {QUICK_STYLES.map((style) => (
            <button
              key={style.name}
              type="button"
              onClick={() => patch(style.apply)}
              className="flex flex-col items-center gap-1 rounded-[7px] border border-[#e5e9ee] bg-white p-1 transition cursor-pointer hover:border-[#d3c9f9]"
              title={style.name}
              aria-label={`${style.name} style`}
            >
              <span
                className="h-4 w-full rounded-[4px]"
                style={{ background: style.bg, border: `2px solid ${style.border}` }}
              />
              <span className="text-[8.5px] font-semibold text-[#4a5661]">{style.name}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Paint">
        <div className="grid grid-cols-3 gap-1">
          {FILL_TYPES.map((type) => (
            <button
              key={type.value}
              type="button"
              onClick={() =>
                patch(
                  type.value === 'linear-gradient'
                    ? { fillType: 'linear-gradient', gradientColor2: shape.gradientColor2 || '#38bdf8' }
                    : type.value === 'pattern'
                      ? {
                          fillType: 'pattern',
                          patternType: shape.patternType || 'dots',
                          patternColor: shape.patternColor || '#6e56cf',
                          patternBgColor: shape.patternBgColor || '#ffffff',
                        }
                      : { fillType: 'solid' }
                )
              }
              className={CHIP(fillType === type.value)}
              aria-pressed={fillType === type.value}
            >
              {type.label}
            </button>
          ))}
        </div>

        {/* Colour is never a popover in a drawer: the Smart Colour panel is the destination. */}
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() =>
              openColourControl({ kind: 'shape', elementId: shape.id, role: 'fill', label: 'Fill colour' })
            }
            className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
            title="Fill colour — smart colours"
          >
            <span
              className="h-3 w-3 rounded-full border border-black/15"
              style={{ backgroundColor: shape.fillColor || '#6e56cf' }}
            />
            Fill
          </button>
          <button
            type="button"
            onClick={() =>
              openColourControl({ kind: 'shape', elementId: shape.id, role: 'stroke', label: 'Frame colour' })
            }
            className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
            title="Frame colour — smart colours"
          >
            <span
              className="h-3 w-3 rounded-full border border-black/15"
              style={{ backgroundColor: shape.strokeColor || '#5c4bb8' }}
            />
            Frame
          </button>
        </div>

        {fillType === 'linear-gradient' && (
          <>
            <div className="grid grid-cols-6 gap-1">
              {GRADIENT_SWATCHES.map((swatch) => {
                const active = shape.fillColor === swatch.color1 && shape.gradientColor2 === swatch.color2;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() =>
                      patch({
                        fillType: 'linear-gradient',
                        fillColor: swatch.color1,
                        gradientColor2: swatch.color2,
                        gradientAngle: swatch.angle,
                      })
                    }
                    className={`h-5 rounded-[5px] border transition cursor-pointer ${
                      active ? 'border-[#6e56cf] ring-1 ring-[#6e56cf]/40' : 'border-[#e5e9ee]'
                    }`}
                    style={{
                      backgroundImage: `linear-gradient(${swatch.angle + 90}deg, ${swatch.color1}, ${swatch.color2})`,
                    }}
                    title={swatch.name}
                    aria-label={`${swatch.name} gradient`}
                    aria-pressed={active}
                  />
                );
              })}
            </div>
            <Slider
              label="Angle"
              value={shape.gradientAngle ?? 90}
              min={0}
              max={360}
              format={(v) => `${v}°`}
              resetTo={90}
              onChange={(gradientAngle) => patch({ gradientAngle })}
            />
          </>
        )}

        {fillType === 'pattern' && (
          <>
            <div className="grid grid-cols-5 gap-1">
              {PATTERN_CATALOG.map((pattern) => (
                <button
                  key={pattern.id}
                  type="button"
                  onClick={() => patch({ patternType: pattern.id as BackgroundPatternType })}
                  className={CHIP((shape.patternType || 'dots') === pattern.id)}
                  aria-pressed={(shape.patternType || 'dots') === pattern.id}
                  title={pattern.label}
                >
                  {pattern.label.split(' ')[0]}
                </button>
              ))}
            </div>
            <Slider
              label="Tile size"
              value={shape.patternScale ?? 24}
              min={10}
              max={80}
              format={(v) => `${v}px`}
              resetTo={24}
              onChange={(patternScale) => patch({ patternScale })}
            />
            <Slider
              label="Strength"
              value={Math.round((shape.patternOpacity ?? 1) * 100)}
              min={5}
              max={100}
              format={(v) => `${v}%`}
              resetTo={100}
              onChange={(v) => patch({ patternOpacity: v / 100 })}
            />
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() =>
                  openColourControl({ kind: 'shape', elementId: shape.id, role: 'patternInk', label: 'Pattern ink' })
                }
                className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
                title="Pattern ink — smart colours"
              >
                <span
                  className="h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: shape.patternColor || '#6e56cf' }}
                />
                Ink
              </button>
              <button
                type="button"
                onClick={() =>
                  openColourControl({ kind: 'shape', elementId: shape.id, role: 'patternGround', label: 'Pattern ground' })
                }
                className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
                title="Ground colour — smart colours"
              >
                <span
                  className="h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: shape.patternBgColor || '#ffffff' }}
                />
                Ground
              </button>
            </div>
            <Slider
              label="Angle"
              value={shape.patternBgAngle ?? 135}
              min={0}
              max={360}
              format={(v) => `${v}°`}
              resetTo={135}
              onChange={(patternBgAngle) => patch({ patternBgAngle })}
            />
            <div className="grid grid-cols-2 gap-1">
              {(['solid', 'gradient'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    patch(
                      type === 'gradient'
                        ? { patternBgType: 'gradient', patternBgColor2: shape.patternBgColor2 || '#efeafd' }
                        : { patternBgType: 'solid' }
                    )
                  }
                  className={`${CHIP((shape.patternBgType || 'solid') === type)} capitalize`}
                  aria-pressed={(shape.patternBgType || 'solid') === type}
                  title={type === 'gradient' ? 'Ground fades between two colours' : 'Ground is one colour'}
                >
                  {type}
                </button>
              ))}
            </div>
            {shape.patternBgType === 'gradient' && (
              <button
                type="button"
                onClick={() =>
                  openColourControl({
                    kind: 'shape',
                    elementId: shape.id,
                    role: 'patternGround2',
                    label: 'Ground colour 2',
                  })
                }
                className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
                title="Second ground colour — smart colours"
              >
                <span
                  className="h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: shape.patternBgColor2 || '#efeafd' }}
                />
                Ground 2
              </button>
            )}
            <p className="text-[10px] leading-snug text-[#9aa4af]">
              Ink is the pattern's marks; ground is what shows between them.
            </p>
          </>
        )}
      </Card>

      <Card title="Outline">
        <Slider
          label="Width"
          value={shape.strokeWidth ?? 0}
          min={0}
          max={24}
          step={0.5}
          format={(v) => `${v}px`}
          resetTo={1.5}
          onChange={(strokeWidth) => patch({ strokeWidth })}
        />
        <div className="grid grid-cols-3 gap-1">
          {DASHES.map((dash) => (
            <button
              key={dash.value}
              type="button"
              onClick={() => patch({ strokeDash: dash.value })}
              className={CHIP((shape.strokeDash || 'solid') === dash.value)}
              aria-pressed={(shape.strokeDash || 'solid') === dash.value}
              title={dash.label}
            >
              {dash.label}
            </button>
          ))}
        </div>
      </Card>

      {shape.shapeType === 'rounded-rect' && (
        <Card title="Corners">
          <Slider
            label="Corner radius"
            value={shape.cornerRadius ?? 12}
            min={0}
            max={80}
            format={(v) => `${v}px`}
            resetTo={12}
            onChange={(cornerRadius) => patch({ cornerRadius })}
          />
        </Card>
      )}

      {shape.shapeType === 'rectangle' && (
        <Card title="Wavy edge" hint="A rectangle with one side drawn as a wave — the tarpapel look without a picture.">
          <div className="grid grid-cols-5 gap-1">
            {EDGES.map((edge) => (
              <button
                key={edge}
                type="button"
                onClick={() => patch({ waveEdge: edge })}
                className={`${CHIP((shape.waveEdge || 'none') === edge)} capitalize`}
                aria-pressed={(shape.waveEdge || 'none') === edge}
              >
                {edge}
              </button>
            ))}
          </div>
          {shape.waveEdge && shape.waveEdge !== 'none' && (
            <div className="grid grid-cols-2 gap-2">
              <Slider
                label="Height"
                value={shape.waveAmplitude ?? 18}
                min={4}
                max={60}
                format={(v) => `${v}px`}
                resetTo={18}
                onChange={(waveAmplitude) => patch({ waveAmplitude })}
              />
              <Slider
                label="Waves"
                value={shape.waveFrequency ?? 2}
                min={1}
                max={8}
                format={(v) => String(v)}
                resetTo={2}
                onChange={(waveFrequency) => patch({ waveFrequency })}
              />
            </div>
          )}
          <p className="flex items-center gap-1 text-[10px] leading-snug text-[#9aa4af]">
            <Waves size={10} /> Waves only apply to a plain rectangle, not to a rounded one.
          </p>
        </Card>
      )}

      <Card title="Label">
        <input
          type="text"
          value={shape.label || ''}
          onChange={(event) => patch({ label: event.target.value })}
          placeholder="Optional text in the shape…"
          aria-label="Centre label"
          className="h-7 w-full rounded-[7px] border border-[#e5e9ee] bg-white px-2 text-[11px] font-semibold text-[#161a22] outline-none focus:border-[#b3a4f2]"
        />
        <div className="grid grid-cols-2 gap-2">
          <Slider
            label="Label size"
            value={shape.labelFontSize ?? 16}
            min={8}
            max={72}
            format={(v) => `${v}px`}
            resetTo={16}
            onChange={(labelFontSize) => patch({ labelFontSize })}
          />
          <button
            type="button"
            onClick={() =>
              openColourControl({ kind: 'shape', elementId: shape.id, role: 'label', label: 'Label colour' })
            }
            className={`${CHIP(false)} flex items-center justify-center gap-1.5 self-end`}
            title="Label colour — smart colours"
          >
            <span
              className="h-3 w-3 rounded-full border border-black/15"
              style={{ backgroundColor: shape.labelColor || '#ffffff' }}
            />
            Label
          </button>
        </div>
      </Card>
    </>
  );
};
