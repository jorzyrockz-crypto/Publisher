import React from 'react';
import { Scissors, Waves, Workflow } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { SHAPE_CATALOG } from '../../utils/shapePaths';
import { PATTERN_CATALOG, buildPatternBackgroundStyle } from '../../utils/patternGenerator';
import { SHAPE_PRESETS, presetSwatch, schemeFor, asShapePatch } from '../../utils/shapePresets';
import { GRADIENT_SWATCHES } from '../../constants/gradientSwatches';
import { SHAPE_EFFECTS_CARD } from '../../utils/revealDrawerCard';
import { ShapePreviewIcon } from '../common/ShapePreviewIcon';
import { DrawerCard as Card } from './DrawerCard';
import { CornerPanel } from './CornerPanel';
import { drawerChip as CHIP, drawerSwatch as swatchStyle } from '../../constants/drawerStyles';
import { DrawerSlider as Slider } from './DrawerSlider';
import type { GradientSwatch } from '../../constants/gradientSwatches';
import type { ShapeColourRole } from '../../types/colourControl';
import type { BackgroundPatternType, ShapeElement } from '../../types/publisher';

/**
 * A shape, in the drawer.
 *
 * Step 4 of `docs/inspector-map.md`. Until then a shape could change exactly one thing from the left: its
 * fill, through the Smart Colour card. Its geometry, its fill *kind*, its corner radius, its outline and its
 * centre label all lived in the Inspector — a panel that starts collapsed, so "make this a hexagon" meant
 * opening something.
 *
 * This is everything the Inspector's shape card did, and now the only place a shape is formatted:
 *
 *   · **Shape** — the eighteen catalogue glyphs, as glyphs. The Inspector draws them in a 3-column floating
 *     dropdown; in a drawer, width is the scarce thing and height is free, so a 6-column grid can show the
 *     whole catalogue at once and the pick costs one press instead of two.
 *   · **Paint** — solid (or none), gradient (both ends, angle and the shared swatches) or pattern (type,
 *     scale, strength, ink, and a ground that is a colour, a gradient or nothing). Colour is *not* a
 *     `ColorInput` here: `check:colour-panel` requires the Smart Colour panel, so every colour is a button that
 *     opens it on a role of its own.
 *   · **Outline** — width and dash. The six "quick shape styles" set paint and outline at once and are carried
 *     over because they are the fastest way to a finished-looking shape.
 *   · **Effects** — drop shadow and outer glow (its colour and size). The last things only the Inspector could
 *     do to a shape. The quick styles above already switch them on from this panel, so it has to be able to
 *     switch them off again without applying a different style. This is the card the canvas bar's Effects
 *     button lands on (`SHAPE_EFFECTS_CARD`, through `revealDrawerCard`).
 *   · **Edge and label** — the wavy side edge for rectangles, the corner radius for rounded rectangles, and
 *     the centre label.
 *   · **Diagram** — one press adds the next step, joined to this one by a connector that follows both.
 *
 * The Inspector's card is deleted, not hidden. Before it went, `check:inspector-map` held this panel to writing
 * every field that card wrote; now the same check holds the card *gone*, so a second live copy of "Drop
 * shadow" cannot grow back. What is left here is checked by symbol — see `SHAPE_COVERAGE` in that script.
 *
 * Where a field is unset, the panel shows what the renderers draw — see `UNSET`. A control that opens at a
 * value the canvas is not using is worse than a missing control.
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

/**
 * What the renderers draw when a field is unset (`ShapeRenderer` in ElementRenderer, `drawShapeElement` in
 * canvasRenderer). The panel has to show the same thing, or a swatch reads one colour while the canvas shows
 * another — and a Strength slider that opened at 100 % over a pattern drawn at 80 % was the same lie in a
 * different control.
 */
const UNSET = {
  ink: '#4f46e5',
  ground: '#ffffff',
  ground2: '#e0f2fe',
  patternScale: 24,
  patternOpacity: 0.8,
  gradientEnd: '#38bdf8',
  glow: '#38bdf8',
  glowSize: 12,
} as const;

/** The Inspector's six one-press looks, unchanged — they set paint and outline together, which is the point. */
/**
 * One colour, one button, one Smart Colour role. A colour in a drawer is never a popover — the panel is the
 * destination — and every role here is one the colour host maps to a field of its own (`check:colour-panel`).
 */
const ColourButton: React.FC<{
  shape: ShapeElement;
  role: ShapeColourRole;
  /** What the button says. */
  text: string;
  /** What the Smart Colour panel is titled when it opens. */
  panel: string;
  colour: string;
  className?: string;
}> = ({ shape, role, text, panel, colour, className = '' }) => {
  const { openColourControl } = usePublisher();
  return (
    <button
      type="button"
      onClick={() => openColourControl({ kind: 'shape', elementId: shape.id, role, label: panel })}
      className={`${CHIP(false)} flex items-center justify-center gap-1.5 ${className}`}
      title={`${panel} — smart colours`}
    >
      <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={swatchStyle(colour)} />
      {text}
    </button>
  );
};

/** The shared gradient presets, as a strip. A fill gradient and a pattern's gradient ground draw from one list. */
const GradientSwatches: React.FC<{
  /** What the swatch's aria-label ends with, so two strips in one card still read differently. */
  suffix: string;
  active: (swatch: GradientSwatch) => boolean;
  onPick: (swatch: GradientSwatch) => void;
}> = ({ suffix, active, onPick }) => (
  <div className="grid grid-cols-6 gap-1">
    {GRADIENT_SWATCHES.map((swatch) => {
      const on = active(swatch);
      return (
        <button
          key={swatch.id}
          type="button"
          onClick={() => onPick(swatch)}
          className={`h-5 rounded-[5px] border transition cursor-pointer ${
            on ? 'border-[#6e56cf] ring-1 ring-[#6e56cf]/40' : 'border-[#e5e9ee]'
          }`}
          style={{
            backgroundImage: `linear-gradient(${swatch.angle + 90}deg, ${swatch.color1}, ${swatch.color2})`,
          }}
          title={swatch.name}
          aria-label={`${swatch.name} ${suffix}`}
          aria-pressed={on}
        />
      );
    })}
  </div>
);

export const ShapePanel: React.FC<{ shape: ShapeElement }> = ({ shape }) => {
  const { updateElement, addConnectedDiagramStep, project } = usePublisher();

  const patch = (values: Partial<ShapeElement>) => updateElement(shape.id, values);

  // Theme-derived presets read the scheme on every render, so a document recoloured in the Brand panel gets
  // the gallery in its new colours without the panel remounting.
  const scheme = schemeFor(project.colorScheme);
  const presets = SHAPE_PRESETS.map((preset) => ({ preset, values: preset.patch(scheme) }));
  /** Which preset the shape is currently wearing, if any — so the gallery marks it like everything else does. */
  const worn = presets.find(({ values }) =>
    (['fillColor', 'strokeColor', 'strokeWidth', 'strokeDash', 'shadow', 'glow'] as const).every(
      (field) => shape[field] === values[field]
    )
  );

  const fillType = shape.fillType || 'solid';
  const clipped = Boolean(shape.clipPathD);
  const noFill = shape.fillColor === 'transparent';
  const ground = shape.patternBgColor ?? UNSET.ground;
  const ground2 = shape.patternBgColor2 ?? UNSET.ground2;
  const groundIsGradient = shape.patternBgType === 'gradient';
  const noGround = ground === 'transparent';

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
        hint={
          worn
            ? `${worn.preset.name} — ${worn.preset.useFor}`
            : 'Twelve looks that change how a shape is painted, never its corners, size or colour of its text. One press, one undo.'
        }
      >
        <div className="grid grid-cols-4 gap-1.5">
          {presets.map(({ preset, values }) => {
            const active = worn?.preset.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => patch(asShapePatch(values))}
                className={`flex flex-col items-center gap-1 rounded-[7px] border p-1 pt-1.5 transition cursor-pointer ${
                  active
                    ? 'border-[#6e56cf] ring-2 ring-[#6e56cf]/25 bg-[#faf9ff]'
                    : 'border-[#e5e9ee] bg-white hover:border-[#d3c9f9]'
                }`}
                title={`${preset.name} — ${preset.useFor}`}
                aria-label={`${preset.name} style`}
                aria-pressed={active}
              >
                {/* The swatch is the preset's own patch, drawn by `presetSwatch`, so it cannot promise a
                    shadow the press does not set (or a dash it forgets). */}
                <span className="flex h-5 w-full items-center px-1">
                  <span
                    className="h-3.5 w-full rounded-[3px]"
                    style={presetSwatch(values)}
                    aria-hidden="true"
                  />
                </span>
                <span className="w-full text-center text-[8.5px] font-semibold leading-tight text-[#4a5661]">
                  {preset.name}
                </span>
              </button>
            );
          })}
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
                    ? { fillType: 'linear-gradient', gradientColor2: shape.gradientColor2 || UNSET.gradientEnd }
                    : type.value === 'pattern'
                      ? {
                          // The Inspector's entry into a pattern, field for field: an unset (or 'none') type
                          // becomes dots, the ground starts as the colour the shape already had, and scale and
                          // strength are written down so the sliders open on what is drawn.
                          fillType: 'pattern',
                          patternType:
                            shape.patternType && shape.patternType !== 'none' ? shape.patternType : 'dots',
                          patternColor: shape.patternColor || UNSET.ink,
                          patternBgColor:
                            shape.patternBgColor ||
                            (shape.fillColor && shape.fillColor !== 'transparent' ? shape.fillColor : UNSET.ground),
                          patternScale: shape.patternScale ?? UNSET.patternScale,
                          patternOpacity: shape.patternOpacity ?? UNSET.patternOpacity,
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

        {/* Colour is never a popover in a drawer: the Smart Colour panel is the destination. Three buttons in
            every mode — what the shape is painted with, then its frame — and only the colours that show: a
            pattern has no fill underneath it, and a solid has no far end. */}
        <div className="grid grid-cols-3 gap-1">
          {fillType === 'solid' && (
            <>
              <ColourButton
                shape={shape}
                role="fill"
                text="Fill"
                panel="Fill colour"
                colour={shape.fillColor || '#6e56cf'}
              />
              <button
                type="button"
                onClick={() => patch({ fillColor: 'transparent' })}
                className={CHIP(noFill)}
                aria-label="No fill"
                aria-pressed={noFill}
                title="No fill — only the frame shows"
              >
                No fill
              </button>
            </>
          )}
          {fillType === 'linear-gradient' && (
            <>
              <ColourButton
                shape={shape}
                role="fill"
                text="Start"
                panel="Start colour"
                colour={shape.fillColor || '#6e56cf'}
              />
              <ColourButton
                shape={shape}
                role="gradientEnd"
                text="End"
                panel="End colour"
                colour={shape.gradientColor2 || UNSET.gradientEnd}
              />
            </>
          )}
          {fillType === 'pattern' && (
            <>
              <ColourButton
                shape={shape}
                role="patternInk"
                text="Ink"
                panel="Pattern ink"
                colour={shape.patternColor ?? UNSET.ink}
              />
              <ColourButton shape={shape} role="patternGround" text="Ground" panel="Pattern ground" colour={ground} />
            </>
          )}
          <ColourButton
            shape={shape}
            role="stroke"
            text="Frame"
            panel="Frame colour"
            colour={shape.strokeColor || '#5c4bb8'}
          />
        </div>

        {fillType === 'linear-gradient' && (
          <>
            <GradientSwatches
              suffix="gradient"
              active={(swatch) => shape.fillColor === swatch.color1 && shape.gradientColor2 === swatch.color2}
              onPick={(swatch) =>
                patch({
                  fillType: 'linear-gradient',
                  fillColor: swatch.color1,
                  gradientColor2: swatch.color2,
                  gradientAngle: swatch.angle,
                })
              }
            />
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
              {PATTERN_CATALOG.map((pattern) => {
                const active = (shape.patternType || 'dots') === pattern.id;
                const previewScale = Math.max(8, Math.round((shape.patternScale ?? UNSET.patternScale) * 0.45));
                const patternStyle = buildPatternBackgroundStyle({
                  type: pattern.id as BackgroundPatternType,
                  color: shape.patternColor ?? UNSET.ink,
                  opacity: shape.patternOpacity ?? UNSET.patternOpacity,
                  scale: previewScale,
                  strokeWidth: 1.5,
                  rotation: 0,
                });
                const groundStyle = groundIsGradient
                  ? { backgroundImage: `linear-gradient(${shape.patternBgAngle ?? 90}deg, ${ground}, ${ground2})` }
                  : { backgroundColor: noGround ? '#ffffff' : ground };
                return (
                  <button
                    key={pattern.id}
                    type="button"
                    onClick={() => patch({ patternType: pattern.id as BackgroundPatternType })}
                    className={`flex flex-col items-center gap-0.5 rounded-[7px] border p-1 transition cursor-pointer ${
                      active
                        ? 'border-[#6e56cf] bg-[#f8f6ff] ring-1 ring-[#6e56cf]/25'
                        : 'border-[#e5e9ee] bg-white hover:border-[#d3c9f9] hover:bg-[#f4f2ff]'
                    }`}
                    aria-pressed={active}
                    title={pattern.label}
                  >
                    <span
                      className="relative h-6 w-full overflow-hidden rounded-[4px] border border-black/[0.06]"
                      style={groundStyle}
                      aria-hidden="true"
                    >
                      <span className="absolute inset-0" style={patternStyle} />
                    </span>
                    <span className={`w-full truncate text-center text-[8px] font-semibold leading-tight ${active ? 'text-[#5c4bb8]' : 'text-[#5b6673]'}`}>
                      {pattern.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
            <Slider
              label="Tile size"
              value={shape.patternScale ?? UNSET.patternScale}
              min={10}
              max={80}
              format={(v) => `${v}px`}
              resetTo={UNSET.patternScale}
              onChange={(patternScale) => patch({ patternScale })}
            />
            <Slider
              label="Strength"
              value={Math.round((shape.patternOpacity ?? UNSET.patternOpacity) * 100)}
              min={5}
              max={100}
              format={(v) => `${v}%`}
              resetTo={Math.round(UNSET.patternOpacity * 100)}
              onChange={(v) => patch({ patternOpacity: v / 100 })}
            />
            <div className="grid grid-cols-2 gap-1">
              {(['solid', 'gradient'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    patch(
                      type === 'gradient'
                        ? {
                            patternBgType: 'gradient',
                            // A gradient cannot start from nothing: a cleared ground becomes a pale wash.
                            patternBgColor: noGround ? '#fdf2f8' : ground,
                            patternBgColor2: ground2,
                          }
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
            {groundIsGradient ? (
              <>
                <GradientSwatches
                  suffix="ground"
                  active={(swatch) => ground === swatch.color1 && ground2 === swatch.color2}
                  onPick={(swatch) =>
                    patch({
                      patternBgType: 'gradient',
                      patternBgColor: swatch.color1,
                      patternBgColor2: swatch.color2,
                      patternBgAngle: swatch.angle,
                    })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <Slider
                    label="Angle"
                    value={shape.patternBgAngle ?? 135}
                    min={0}
                    max={360}
                    format={(v) => `${v}°`}
                    resetTo={135}
                    onChange={(patternBgAngle) => patch({ patternBgAngle })}
                  />
                  <ColourButton
                    shape={shape}
                    role="patternGround2"
                    text="Ground 2"
                    panel="Ground colour 2"
                    colour={ground2}
                    className="self-end"
                  />
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => patch({ patternBgColor: noGround ? UNSET.ground : 'transparent' })}
                className={CHIP(noGround)}
                aria-label="Clear pattern ground"
                aria-pressed={noGround}
                title="Clear ground — whatever is behind the shape shows between the pattern's marks"
              >
                Clear ground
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

      <Card
        id={SHAPE_EFFECTS_CARD}
        title="Effects"
        hint="Both follow the shape's outline, so they suit a star as well as a box."
      >
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#161a22]">Drop shadow</span>
          <input
            type="checkbox"
            checked={Boolean(shape.shadow)}
            onChange={() => patch({ shadow: !shape.shadow })}
            className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
            aria-label="Drop shadow"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#161a22]">Outer glow</span>
          <input
            type="checkbox"
            checked={Boolean(shape.glow)}
            // The Inspector's switch also writes the colour down, so a glow turned on is a glow with a colour.
            onChange={() => patch({ glow: !shape.glow, glowColor: shape.glowColor || UNSET.glow })}
            className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
            aria-label="Outer glow"
          />
        </label>
        {shape.glow && (
          <div className="grid grid-cols-2 gap-2">
            <Slider
              label="Glow size"
              value={shape.glowSize || UNSET.glowSize}
              min={4}
              max={30}
              format={(v) => `${v}px`}
              resetTo={UNSET.glowSize}
              onChange={(glowSize) => patch({ glowSize })}
            />
            <ColourButton
              shape={shape}
              role="glow"
              text="Glow"
              panel="Glow colour"
              colour={shape.glowColor || UNSET.glow}
              className="self-end"
            />
          </div>
        )}
      </Card>

      {/*
        Corners, for the two shapes that have them. The radius slider that used to live here is inside `CornerPanel`
        now, beside five other corner treatments and a per-corner mode, and it is the only writer of `cornerRadius`
        in the drawer — the Inspector's copy is deleted, so the two cannot drift.
      */}
      {(shape.shapeType === 'rectangle' || shape.shapeType === 'rounded-rect') && <CornerPanel element={shape} />}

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
          <ColourButton
            shape={shape}
            role="label"
            text="Label"
            panel="Label colour"
            colour={shape.labelColor || '#ffffff'}
            className="self-end"
          />
        </div>
      </Card>

      <Card
        title="Diagram"
        hint="Adds a step to the right of this one — same shape, size, fill and frame — joined by an arrow that follows both when you move them."
      >
        <button
          type="button"
          onClick={() => addConnectedDiagramStep('elbow')}
          className={`${CHIP(false)} flex h-8 w-full items-center justify-center gap-1.5`}
          title="Add a connected diagram step with an auto-following arrow"
        >
          <Workflow size={12} /> Add connected step
        </button>
      </Card>
    </>
  );
};
