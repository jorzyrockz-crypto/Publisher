import React from 'react';
import { Crop, Eraser, ImageIcon, Loader2, RotateCw, Upload, Unlink } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ModernSelect } from '../common/ModernSelect';
import { SaveLookButton } from './SaveLookButton';
import {
  BORDER_ART_OPTIONS,
  FILTER_EFFECT_PRESETS,
  STYLE_PREVIEW_BACKGROUND,
  buildImageCssFilter,
  computeAspectCropUpdates,
  effectStrengthOf,
  filterPresetPatch,
  isPixelEffectPreset,
  matchesFilterPreset,
  LINE_DETAIL_DEFAULT,
  LINE_STRENGTH_DEFAULT,
  EFFECT_STRENGTH_DEFAULT,
} from '../../utils/pictureEffects';
import { IMAGE_MASK_SHAPES, imageFit, panRoom } from '../../utils/imageFrame';
import { useImageAspect } from '../../hooks/useImageAspect';
import { removeImageBackground } from '../../utils/bgRemoval';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import { CornerPanel } from './CornerPanel';
import type { BorderArtStyle, ImageElement } from '../../types/publisher';

/**
 * A picture, in the drawer.
 *
 * The left side had nothing for a picture but X/Y/W/H — the largest single gap in `docs/inspector-map.md`,
 * and the reason the right-hand Inspector could not be ignored while one was selected. This is the first move
 * of that plan: the controls a teacher reaches for *while placing* a picture, on the side where the picture
 * is.
 *
 * Deliberately not everything. What stays in the Inspector, and why:
 *
 *   · **print resolution and the CMYK pre-flight** — they are about the sheet, not the picture;
 *   · **BorderArt** (frame style, two colours, mat, caption) — it is a collage-scale card, and it belongs
 *     beside the collage tools rather than in a quick crop-and-tone panel;
 *   · **fit / zoom / pan** — those are drag gestures on the canvas already, and a duplicate pair of sliders
 *     would disagree with the drag.
 *
 * The rest is here: crop to a ratio, mask to a shape, a filter preset, the seven tone sliders, rotate, remove
 * the background, and the drop shadow. Each writes through `updateElement`, the same writer the Inspector
 * uses, so a document edited from either side is the same document.
 *
 * `docs/inspector-map.md`, step 1.
 */


const PanControls: React.FC<{ image: ImageElement; onChange: (patch: Partial<ImageElement>) => void }> = ({ image, onChange }) => {
  const aspect = useImageAspect(image.src);
  const room = panRoom({ width: image.width, height: image.height }, aspect, { fit: imageFit(image), scale: image.imageScale || 1 });
  return (
    <div className="space-y-2">
      {([
        { key: 'panX', label: 'Horizontal', room: room.x },
        { key: 'panY', label: 'Vertical', room: room.y },
      ] as const).map((axis) => (
        <label key={axis.key} className="block space-y-0.5">
          <span className="flex justify-between text-[9.5px] text-[#7b8794]">
            <span>{axis.label} position</span><span>{image[axis.key] ?? 0}%</span>
          </span>
          <input type="range" min={-50} max={50} disabled={aspect !== null && axis.room === 0}
            value={image[axis.key] ?? 0} onChange={(event) => onChange({ [axis.key]: Number(event.target.value) })}
            className="w-full accent-[#6e56cf] disabled:opacity-40" />
        </label>
      ))}
      <p className="text-[9px] leading-snug text-[#9aa4af]">Pan is available only when the image extends beyond its frame.</p>
    </div>
  );
};

const TONES = [
  { label: 'Brightness', key: 'brightness', min: 30, max: 180, def: 100, unit: '%' },
  { label: 'Contrast', key: 'contrast', min: 30, max: 180, def: 100, unit: '%' },
  { label: 'Saturation', key: 'saturate', min: 0, max: 200, def: 100, unit: '%' },
  { label: 'Grayscale', key: 'grayscale', min: 0, max: 100, def: 0, unit: '%' },
  { label: 'Sepia', key: 'sepia', min: 0, max: 100, def: 0, unit: '%' },
  { label: 'Blur', key: 'blur', min: 0, max: 10, def: 0, unit: 'px' },
  { label: 'Hue', key: 'hueRotate', min: 0, max: 360, def: 0, unit: '°' },
  { label: 'Invert', key: 'invert', min: 0, max: 100, def: 0, unit: '%' },
] as const;

export const PicturePanel: React.FC<{ image: ImageElement }> = ({ image }) => {
  const {
    updateElement,
    activePage,
    detachImageFromPlaceholder,
    beginInteraction,
    endInteraction,
    requestAIRestyle,
    openColourControl,
  } = usePublisher();
  const [cleaning, setCleaning] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [bgOptionsOpen, setBgOptionsOpen] = React.useState(false);
  const [bgMode, setBgMode] = React.useState<'flood' | 'color-key'>('flood');
  const [bgTarget, setBgTarget] = React.useState<'auto' | 'white' | 'black'>('auto');
  const [bgTolerance, setBgTolerance] = React.useState(28);
  const [bgFeather, setBgFeather] = React.useState(1);
  const [customWidth, setCustomWidth] = React.useState('4');
  const [customHeight, setCustomHeight] = React.useState('5');
  const [customOpen, setCustomOpen] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const patch = (values: Partial<ImageElement>) => updateElement(image.id, values);

  /*
   * One gesture, one undo step — the contract every slider in this app already has (the WordArt
   * sliders' `SliderRow`, the canvas drag gestures): the gesture writes `transient` on every tick,
   * which previews the document without touching history, and `endInteraction` closes it by pushing
   * the snapshot `beginInteraction` took as a single entry. The tone sliders used to commit per tick,
   * so dragging Brightness from 100 to 140 was forty Undo presses.
   *
   * Both input devices ride the same three events: `pointerdown`/`keydown` opens the gesture,
   * `change` previews, `pointerup`/`keyup` closes it — and `blur` catches a gesture that ends by the
   * focus leaving instead (Tab away with the pointer still down). The guard flag keeps a stray second
   * `begin` from opening a second entry mid-drag, and makes `end` idempotent when pointer, key and
   * blur all report the same ending. A keyboard arrow therefore commits as cleanly as a drag: one
   * press is one entry, and a held key (repeated `keydown`s) is still one.
   */
  const toneGestureOpen = React.useRef(false);
  const startToneGesture = () => {
    if (toneGestureOpen.current) return;
    toneGestureOpen.current = true;
    beginInteraction();
  };
  const endToneGesture = () => {
    if (!toneGestureOpen.current) return;
    toneGestureOpen.current = false;
    endInteraction();
  };
  /**
   * A tone tick: the preview. A change that arrives with no gesture open around it (a browser that
   * writes the value without a pointer or key event behind it) commits on its own instead, so no
   * transient write can be left standing with nothing to close it into undo history.
   */
  const previewTone = (values: Partial<ImageElement>) => {
    if (!toneGestureOpen.current) {
      patch(values);
      return;
    }
    updateElement(image.id, values, { transient: true });
  };

  const cropTo = (ratio: number) =>
    patch(computeAspectCropUpdates(image, ratio, activePage.width, activePage.height));

  const applyCustomRatio = () => {
    const width = Number(customWidth);
    const height = Number(customHeight);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      setNotice('Enter a width and height greater than zero.');
      return;
    }
    setNotice(null);
    cropTo(width / height);
  };

  const unlockCropRatio = () => patch({ aspectRatioLocked: false });

  /**
   * Background removal re-reads the element on every render (`image` is the live one), so a second press
   * cleans the *current* picture rather than a snapshot from when the panel opened — the rule
   * `docs/smart-colour.md` set for the colour panel, applied to the one other asynchronous edit here.
   */
  const removeBackground = async () => {
    // Start from the original, so a second press re-cleans the source rather than eating into the cut-out.
    const source = image.originalSrc || image.src;
    if (!source || cleaning) return;
    setCleaning(true);
    setNotice(null);
    try {
      const cleaned = await removeImageBackground(source, {
        mode: bgMode,
        targetColor: bgTarget,
        tolerance: bgTolerance,
        feather: bgFeather,
      });
      // Same patch the Inspector writes: keep the original, mark it cleaned, and let the frame letterbox.
      updateElement(image.id, {
        originalSrc: image.originalSrc || image.src,
        src: cleaned,
        bgRemoved: true,
        objectFit: 'contain',
      });
    } catch {
      // The context bar's fallback is "open the Inspector"; the panel *is* the drawer now, so say so here.
      setNotice('That picture could not be cleaned automatically. Try a picture with a plainer background.');
    } finally {
      setCleaning(false);
    }
  };

  const shadowOn = Boolean(image.shadow);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() =>
          requestAIRestyle({
            src: image.originalSrc || image.src,
            prompt: image.name,
          })
        }
        className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-[8px] border border-[#d3c9f9] bg-[#f4f2ff] px-2 py-2 text-[11px] font-semibold text-[#5c4bb8] hover:bg-[#efeafd] cursor-pointer"
      >
        Restyle this picture with AI
      </button>
      {notice && (
        <p className="rounded-[8px] border border-[#f3c6c6] bg-[#fff5f5] px-2 py-1.5 text-[10.5px] leading-snug text-[#b42318]">
          {notice}
        </p>
      )}

      <Card title="Crop ratio" hint="Changes the frame proportions. The original image stays intact; reposition and zoom it afterward.">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold text-[#4a5661]">Common</span>
          <button type="button" onClick={unlockCropRatio} aria-pressed={image.aspectRatioLocked === false} className={CHIP(image.aspectRatioLocked === false)}>
            Freeform
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {[
            { id: '1:1', label: '1:1', ratio: 1 },
            { id: '4:5', label: '4:5', ratio: 4 / 5 },
            { id: '5:7', label: '5:7', ratio: 5 / 7 },
            { id: '3:2', label: '3:2', ratio: 3 / 2 },
            { id: '4:3', label: '4:3', ratio: 4 / 3 },
            { id: '2:3', label: '2:3', ratio: 2 / 3 },
            { id: '16:9', label: '16:9', ratio: 16 / 9 },
            { id: '9:16', label: '9:16', ratio: 9 / 16 },
            { id: '3:1', label: '3:1', ratio: 3 },
          ].map((preset) => (
            <button key={preset.id} type="button" onClick={() => cropTo(preset.ratio)}
              className={CHIP(image.aspectRatioLocked !== false && Math.abs(image.width / Math.max(1, image.height) - preset.ratio) < 0.015)}
              title={`Set frame ratio to ${preset.label}`}>{preset.label}</button>
          ))}
        </div>
        <div className="space-y-1.5 border-t border-[#e5e9ee] pt-2">
          <button type="button" onClick={() => setCustomOpen((open) => !open)}
            aria-expanded={customOpen} className="flex w-full items-center justify-between text-[10.5px] font-semibold text-[#4a5661]">
            <span>Custom ratio</span><span>{customOpen ? '−' : '+'}</span>
          </button>
          {customOpen && (
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                <label className="space-y-0.5 text-[9.5px] text-[#7b8794]">Width
                  <input type="number" min="0.1" step="any" value={customWidth} onChange={(event) => setCustomWidth(event.target.value)}
                    className="h-7 w-full rounded-[6px] border border-[#e5e9ee] bg-white px-2 text-[11px] text-[#161a22]" />
                </label>
                <span className="pt-4 text-[10px] text-[#9aa4af]">:</span>
                <label className="space-y-0.5 text-[9.5px] text-[#7b8794]">Height
                  <input type="number" min="0.1" step="any" value={customHeight} onChange={(event) => setCustomHeight(event.target.value)}
                    className="h-7 w-full rounded-[6px] border border-[#e5e9ee] bg-white px-2 text-[11px] text-[#161a22]" />
                </label>
              </div>
              <button type="button" onClick={applyCustomRatio} className={`${CHIP(true)} w-full`}>Apply custom ratio</button>
              <p className="text-[9.5px] leading-snug text-[#9aa4af]">Use any positive numbers, such as 210 × 297 for A-series portrait proportions.</p>
            </div>
          )}
        </div>
        <div className="space-y-1.5 border-t border-[#e5e9ee] pt-2">
          <div className="grid grid-cols-2 gap-1">
            <button type="button"
              onClick={() => patch({ imageRotation: (((image.imageRotation ?? 0) + 90) % 360) as 0 | 90 | 180 | 270 })}
              className={`${CHIP(false)} flex items-center justify-center gap-1`} title="Rotate the picture inside its frame">
              <RotateCw size={11} /> Rotate
            </button>
            <button type="button" onClick={removeBackground} disabled={cleaning || !image.src}
              className={`${CHIP(false)} flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed`}
              title="Remove the picture's background">
              {cleaning ? <Loader2 size={11} className="animate-spin" /> : <Eraser size={11} />}
              {cleaning ? 'Cleaning…' : 'Remove bg'}
            </button>
          </div>
          {image.src && (
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setBgOptionsOpen((prev) => !prev)}
                aria-expanded={bgOptionsOpen}
                className="text-[10px] font-medium text-[#5c4bb8] hover:underline cursor-pointer"
              >
                {bgOptionsOpen ? 'Hide BG options' : 'BG removal options'}
              </button>
              {image.originalSrc && (
                <button
                  type="button"
                  onClick={() => patch({ src: image.originalSrc, originalSrc: undefined, bgRemoved: false })}
                  className="text-[10px] font-semibold text-[#4a5661] hover:text-[#5c4bb8] cursor-pointer"
                >
                  Restore original
                </button>
              )}
            </div>
          )}
          {bgOptionsOpen && (
            <div className="space-y-1.5 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] p-2">
              <div className="grid grid-cols-2 gap-1">
                <ModernSelect
                  ariaLabel="Background removal mode"
                  value={bgMode}
                  onChange={(value) => setBgMode(value as 'flood' | 'color-key')}
                  options={[
                    { value: 'flood', label: 'Edge flood' },
                    { value: 'color-key', label: 'Color key' },
                  ]}
                />
                <ModernSelect
                  ariaLabel="Background target colour"
                  value={bgTarget}
                  onChange={(value) => setBgTarget(value as 'auto' | 'white' | 'black')}
                  options={[
                    { value: 'auto', label: 'Auto detect' },
                    { value: 'white', label: 'White' },
                    { value: 'black', label: 'Black' },
                  ]}
                />
              </div>
              <label className="block space-y-0.5 text-[9.5px] text-[#5b6673]">
                <span className="flex justify-between">
                  <span>Tolerance</span>
                  <span className="tabular-nums">{bgTolerance}</span>
                </span>
                <input
                  type="range"
                  min={5}
                  max={85}
                  value={bgTolerance}
                  onChange={(e) => setBgTolerance(Number(e.target.value))}
                  className="w-full"
                />
              </label>
              <label className="block space-y-0.5 text-[9.5px] text-[#5b6673]">
                <span className="flex justify-between">
                  <span>Edge feather</span>
                  <span className="tabular-nums">{bgFeather}px</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={bgFeather}
                  onChange={(e) => setBgFeather(Number(e.target.value))}
                  className="w-full"
                />
              </label>
            </div>
          )}
        </div>
      </Card>

      {/*
        Corners sit above Crop to shape, because a frame's corners are a property of the frame and a polygon crop
        replaces the frame's outline entirely. They are the same card the shape drawer shows — one control, two
        kinds of element — and the card itself explains the polygon case rather than this one hiding it.
      */}
      <CornerPanel element={image} />

      <Card title="Crop to shape">
        <div className="grid grid-cols-4 gap-1">
          {IMAGE_MASK_SHAPES.map((mask) => (
            <button
              key={mask}
              type="button"
              onClick={() =>
                patch({
                  maskShape: mask,
                  // A preset replaces any custom shape clip, exactly as the Inspector does it.
                  clipPathD: undefined,
                  clipBaseWidth: undefined,
                  clipBaseHeight: undefined,
                })
              }
              aria-pressed={(image.maskShape || 'none') === mask}
              className={`${CHIP((image.maskShape || 'none') === mask)} capitalize`}
              title={mask === 'none' ? 'No mask' : `Mask to ${mask}`}
            >
              {mask}
            </button>
          ))}
        </div>
      </Card>

      <Card title="Crop & frame fit" hint="Fit the picture inside its frame without changing the frame itself.">
        <div className="grid grid-cols-3 gap-1">
          {([
            { value: 'cover', label: 'Fill frame' },
            { value: 'contain', label: 'Fit image' },
            { value: 'fill', label: 'Stretch' },
          ] as const).map((fit) => (
            <button
              key={fit.value}
              type="button"
              onClick={() => patch({ objectFit: fit.value })}
              aria-pressed={imageFit(image) === fit.value}
              className={CHIP(imageFit(image) === fit.value)}
              title={fit.value === 'fill' ? 'Stretch may distort the picture' : fit.label}
            >
              {fit.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[10.5px] text-slate-600">
          <input
            type="checkbox"
            checked={image.aspectRatioLocked !== false}
            onChange={(event) => patch({ aspectRatioLocked: event.target.checked })}
            className="accent-[#6e56cf]"
          />
          Lock frame proportions
        </label>
        <div>
          <div className="mb-0.5 flex justify-between text-[10px] text-slate-500">
            <span>Image zoom</span>
            <span>{(image.imageScale ?? 1).toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={100}
            max={250}
            value={Math.round((image.imageScale ?? 1) * 100)}
            onChange={(event) => patch({ imageScale: Number(event.target.value) / 100 })}
            className="w-full accent-[#6e56cf]"
            aria-label="Image zoom"
          />
        </div>
        <PanControls image={image} onChange={patch} />
      </Card>

      {/*
        Style previews use the preset's own CSS chain on one shared test gradient, so the chip is the
        filter itself rather than a single rainbow repeat. Pixel presets draw their own hatch: stripes
        for Line Art, dots for Doodle.
      */}
      <Card title="Style" hint="Pick a look, then set its strength. The sliders below stay your own.">
        <div className="grid grid-cols-3 gap-1.5">
          {FILTER_EFFECT_PRESETS.map((preset) => {
            const active = matchesFilterPreset(image, preset);
            const isPixel = isPixelEffectPreset(preset.vals.effectPreset);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => patch(filterPresetPatch(preset.id, EFFECT_STRENGTH_DEFAULT))}
                aria-pressed={active}
                className={`${CHIP(active)} flex min-h-[52px] flex-col items-center gap-1 !py-1.5`}
                title={preset.name}
              >
                <span
                  aria-hidden
                  className="h-7 w-full rounded-[4px] border border-black/10"
                  style={{
                    background: isPixel
                      ? preset.id === 'doodle'
                        ? 'radial-gradient(#0f172a 1px, transparent 1.3px) 0 0 / 5px 5px, #ffffff'
                        : 'repeating-linear-gradient(45deg, #0f172a, #0f172a 1px, #ffffff 1px, #ffffff 4px)'
                      : STYLE_PREVIEW_BACKGROUND,
                    filter: isPixel ? undefined : buildImageCssFilter(preset.vals) || undefined,
                  }}
                />
                <span className="w-full truncate text-[10px]">{preset.name}</span>
              </button>
            );
          })}
        </div>
        {(() => {
          const active = FILTER_EFFECT_PRESETS.find((preset) => matchesFilterPreset(image, preset));
          if (!active || active.id === 'original') return null;
          const strength = effectStrengthOf(image);
          return (
            <div className="border-t border-[#e5e9ee] pt-2">
              <div className="mb-0.5 flex justify-between text-[10px] font-medium text-[#4a5661]">
                <span>Effect strength</span>
                <span className="tabular-nums">{strength}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={strength}
                onPointerDown={startToneGesture}
                onPointerUp={endToneGesture}
                onPointerCancel={endToneGesture}
                onBlur={endToneGesture}
                onKeyDown={startToneGesture}
                onKeyUp={endToneGesture}
                onChange={(event) =>
                  previewTone(filterPresetPatch(active.id, Number(event.target.value)))
                }
                aria-label="Effect strength"
                className="w-full cursor-pointer accent-[#6e56cf]"
              />
            </div>
          );
        })()}
        <SaveLookButton element={image} />
      </Card>

      <Card title="Colour & tone" hint="Reset a slider to its default by double-clicking it.">
        <div className="grid grid-cols-2 gap-1 pb-1">
          <button
            type="button"
            onClick={() => patch({ brightness: 106, contrast: 112, saturate: 110 })}
            className={CHIP(false)}
            title="Subtle brightness, contrast and saturation boost"
          >
            Auto-enhance
          </button>
          <button
            type="button"
            onClick={() =>
              patch({
                brightness: 100,
                contrast: 100,
                saturate: 100,
                grayscale: 0,
                sepia: 0,
                blur: 0,
                hueRotate: 0,
                invert: 0,
              })
            }
            className={CHIP(false)}
            title="Reset all tone sliders to defaults"
          >
            Reset tones
          </button>
        </div>
        {TONES.map((tone) => {
          const value = (image[tone.key as keyof ImageElement] as number | undefined) ?? tone.def;
          return (
            <div key={tone.key}>
              <div className="mb-0.5 flex justify-between text-[10px] font-medium text-[#4a5661]">
                <span>{tone.label}</span>
                <span className="tabular-nums">
                  {value}
                  {tone.unit}
                </span>
              </div>
              <input
                type="range"
                min={tone.min}
                max={tone.max}
                value={value}
                onPointerDown={startToneGesture}
                onPointerUp={endToneGesture}
                onPointerCancel={endToneGesture}
                onBlur={endToneGesture}
                onKeyDown={startToneGesture}
                onKeyUp={endToneGesture}
                onChange={(event) =>
                  previewTone({ [tone.key]: Number(event.target.value) } as Partial<ImageElement>)
                }
                // Reset stays one committed update: a click the user means to keep, not a drag.
                onDoubleClick={() => patch({ [tone.key]: tone.def } as Partial<ImageElement>)}
                aria-label={tone.label}
                className="w-full cursor-pointer accent-[#6e56cf]"
              />
            </div>
          );
        })}
      </Card>

      {/*
        Line art and doodle are the one card that is not a tone slider: they are parameters of the
        derived bitmap (`utils/lineArtFilter.ts`), so they only mean anything while the preset is a
        pixel one, and they drag through the same gesture as the sliders above — transient ticks,
        one undo step on release. The photograph underneath is never touched: `src` stays as it is
        and the drawing is re-derived from it on every render.
      */}
      {isPixelEffectPreset(image.effectPreset) && (
        <Card
          title="Line & ink"
          hint="Drawn from the picture on every render — the photograph itself is never changed. Double-click a slider to reset it."
        >
          {[
            {
              label: 'Line detail',
              key: 'lineDetail' as const,
              def: LINE_DETAIL_DEFAULT,
              hint: 'Higher keeps the fine lines; lower smooths them into a wash.',
            },
            {
              label: 'Ink strength',
              key: 'lineStrength' as const,
              def: LINE_STRENGTH_DEFAULT,
              hint: 'Higher darkens the ink and pushes the paper to white.',
            },
          ].map((control) => {
            const value = image[control.key] ?? control.def;
            return (
              <div key={control.key}>
                <div className="mb-0.5 flex justify-between text-[10px] font-medium text-[#4a5661]">
                  <span>{control.label}</span>
                  <span className="tabular-nums">{value}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={value}
                  onPointerDown={startToneGesture}
                  onPointerUp={endToneGesture}
                  onPointerCancel={endToneGesture}
                  onBlur={endToneGesture}
                  onKeyDown={startToneGesture}
                  onKeyUp={endToneGesture}
                  onChange={(event) =>
                    previewTone({ [control.key]: Number(event.target.value) } as Partial<ImageElement>)
                  }
                  onDoubleClick={() => patch({ [control.key]: control.def } as Partial<ImageElement>)}
                  aria-label={control.label}
                  className="w-full cursor-pointer accent-[#6e56cf]"
                />
                <p className="text-[9px] leading-snug text-[#9aa4af]">{control.hint}</p>
              </div>
            );
          })}
          <label className="flex cursor-pointer items-start justify-between gap-2 border-t border-[#e5e9ee] pt-2">
            <span className="space-y-0.5">
              <span className="text-[11px] font-semibold text-[#161a22]">Knock out white</span>
              <span className="block text-[9px] leading-snug text-[#9aa4af]">
                Turns the paper transparent so the drawing sits straight on a coloured frame.
              </span>
            </span>
            <input
              type="checkbox"
              checked={image.knockoutWhite ?? false}
              onChange={() => patch({ knockoutWhite: !image.knockoutWhite })}
              className="mt-0.5 h-3.5 w-3.5 accent-[#6e56cf]"
              aria-label="Knock out white"
            />
          </label>
        </Card>
      )}

      <Card
        title="Custom look"
        hint="Deepen the style with duotone, halftone, posterize and a vignette. Each is drawn offline and exports the same way. Double-click a slider to reset it."
      >
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#161a22]">Duotone colours</span>
          <input
            type="checkbox"
            checked={image.duotoneOn ?? false}
            onChange={() => patch({ duotoneOn: !image.duotoneOn })}
            className="h-4 w-4 accent-[#6e56cf]"
            aria-label="Duotone colours"
          />
        </label>
        {image.duotoneOn && (
          <div className="grid grid-cols-2 gap-2">
            {([
              { role: 'duotoneDark' as const, label: 'Duotone shadow colour', colour: image.duotoneDark || '#1e1b4b' },
              { role: 'duotoneLight' as const, label: 'Duotone light colour', colour: image.duotoneLight || '#fde68a' },
            ]).map((item) => (
              <div key={item.role} className="space-y-1">
                <span className="block text-[10px] text-[#7b8794]">
                  {item.role === 'duotoneDark' ? 'Shadow colour' : 'Light colour'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    openColourControl({ kind: 'image', elementId: image.id, role: item.role, label: item.label })
                  }
                  className="h-8 w-full rounded-[7px] border border-[#e5e9ee] cursor-pointer"
                  style={{ background: item.colour }}
                  title={`${item.label} — smart colours`}
                  aria-label={item.label}
                />
              </div>
            ))}
          </div>
        )}
        {([
          { label: 'Halftone dots', key: 'halftone', min: 0, max: 100, def: 0 },
          { label: 'Posterize levels', key: 'posterize', min: 0, max: 8, def: 0 },
          { label: 'Vignette', key: 'vignette', min: 0, max: 100, def: 0 },
        ] as const).map((control) => {
          const value = (image[control.key] as number | undefined) ?? control.def;
          const shown =
            control.key === 'posterize'
              ? value === 0
                ? 'Off'
                : `${value} level${value === 1 ? '' : 's'}`
              : String(value);
          return (
            <div key={control.key}>
              <div className="mb-0.5 flex justify-between text-[10px] font-medium text-[#4a5661]">
                <span>{control.label}</span>
                <span className="tabular-nums">{shown}</span>
              </div>
              <input
                type="range"
                min={control.min}
                max={control.max}
                value={value}
                onPointerDown={startToneGesture}
                onPointerUp={endToneGesture}
                onPointerCancel={endToneGesture}
                onBlur={endToneGesture}
                onKeyDown={startToneGesture}
                onKeyUp={endToneGesture}
                onChange={(event) =>
                  previewTone({ [control.key]: Number(event.target.value) } as Partial<ImageElement>)
                }
                onDoubleClick={() => patch({ [control.key]: control.def } as Partial<ImageElement>)}
                aria-label={control.label}
                className="w-full cursor-pointer accent-[#6e56cf]"
              />
            </div>
          );
        })}
      </Card>

      <Card title="Image source">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (loadEvent) => patch({
                src: loadEvent.target?.result as string,
                originalSrc: undefined,
                bgRemoved: false,
                name: file.name.replace(/\\.[^.]+$/, '') || image.name,
              });
              reader.readAsDataURL(file);
            }
            event.target.value = '';
          }}
        />
        <button type="button" onClick={() => fileInputRef.current?.click()} className={`${CHIP(true)} w-full flex items-center justify-center gap-1.5`}>
          <Upload size={11} /> {image.src ? 'Replace picture' : 'Load photo'}
        </button>
        {image.isPlaceholder && image.src && (
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={() => detachImageFromPlaceholder(image.id)} className={CHIP(false)}>
              <Unlink size={11} /> Detach
            </button>
            <button type="button" onClick={() => patch({ src: '', originalSrc: undefined, bgRemoved: false, name: 'Picture Placeholder', isPlaceholder: true })} className={CHIP(false)}>
              Clear
            </button>
          </div>
        )}
        {image.src && (
          <label className="block space-y-0.5">
            <span className="text-[10px] font-medium text-[#4a5661]">Alt text</span>
            <input
              type="text"
              value={image.alt ?? ''}
              onChange={(event) => patch({ alt: event.target.value })}
              placeholder="Describe this image for accessibility"
              aria-label="Image alt text"
              className="h-7 w-full rounded-[7px] border border-[#e5e9ee] bg-white px-2 text-[11px] text-[#161a22] outline-none focus:border-[#6e56cf]"
            />
          </label>
        )}
        {image.src && (
          <button
            type="button"
            onClick={() =>
              patch({
                ...(image.originalSrc ? { src: image.originalSrc, originalSrc: undefined, bgRemoved: false } : {}),
                brightness: 100,
                contrast: 100,
                saturate: 100,
                grayscale: 0,
                sepia: 0,
                blur: 0,
                hueRotate: 0,
                invert: 0,
                effectPreset: 'none',
                duotoneOn: false,
                halftone: 0,
                posterize: 0,
                vignette: 0,
                imageScale: 1,
                panX: 0,
                panY: 0,
                imageRotation: 0,
                flipH: false,
                flipV: false,
              })
            }
            className={`${CHIP(false)} w-full`}
          >
            Reset all edits
          </button>
        )}
        {image.src && <button type="button" onClick={() => patch({ isSticker: true, effectPreset: 'sticker', stickerOutlineColor: '#ffffff', stickerOutlineWidth: 5, stickerFinish: 'matte', borderWidth: 0, borderArt: 'none', objectFit: 'contain' })} className={`${CHIP(false)} w-full`}>Make sticker</button>}
      </Card>

      <Card title="Outline" hint="Add a simple border around the picture.">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              openColourControl({ kind: 'image', elementId: image.id, role: 'border', label: 'Picture outline colour' })
            }
            className="h-8 w-8 shrink-0 rounded-[7px] border border-[#e5e9ee] cursor-pointer"
            style={{ background: image.borderColor || '#cbd5e1' }}
            title="Outline colour — smart colours"
            aria-label="Outline colour"
          />
          <input type="range" min={0} max={12} step={1} value={image.borderWidth ?? 0} onChange={(event) => patch({ borderWidth: Number(event.target.value) })} className="min-w-0 flex-1 accent-[#6e56cf]" aria-label="Outline width" />
          <span className="w-8 text-right text-[10px] tabular-nums">{image.borderWidth ?? 0}px</span>
        </div>
      </Card>

      <Card title="BorderArt" hint="Decorative frames with adjustable colours, thickness and mat spacing.">
        <ModernSelect
          ariaLabel="BorderArt style"
          value={image.borderArt || 'none'}
          onChange={(value) => {
            const style = value as BorderArtStyle;
            const preset = BORDER_ART_OPTIONS.find((item) => item.id === style);
            patch({ borderArt: style, borderArtColor: preset?.defaultColor || image.borderArtColor, borderArtColor2: preset?.defaultColor2 || image.borderArtColor2, borderArtPadding: preset?.defaultPadding ?? 6 });
          }}
          options={BORDER_ART_OPTIONS.map((item) => ({ value: item.id, label: item.label }))}
        />
        {image.borderArt && image.borderArt !== 'none' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {([
                { role: 'frame' as const, label: 'Frame colour', colour: image.borderArtColor || '#ffffff' },
                { role: 'accent' as const, label: 'Accent colour', colour: image.borderArtColor2 || '#4f46e5' },
              ]).map((item) => (
                <div key={item.role} className="space-y-1">
                  <span className="block text-[10px] text-[#7b8794]">{item.label}</span>
                  <button
                    type="button"
                    onClick={() =>
                      openColourControl({ kind: 'image', elementId: image.id, role: item.role, label: item.label })
                    }
                    className="h-8 w-full rounded-[7px] border border-[#e5e9ee] cursor-pointer"
                    style={{ background: item.colour }}
                    title={`${item.label} — smart colours`}
                    aria-label={item.label}
                  />
                </div>
              ))}
            </div>
            <label className="block text-[9.5px] text-[#7b8794]">Thickness · {image.borderArtWidth ?? 4}px<input type="range" min={1} max={16} value={image.borderArtWidth ?? 4} onChange={(event) => patch({ borderArtWidth: Number(event.target.value) })} className="w-full accent-[#6e56cf]" /></label>
            <label className="block text-[9.5px] text-[#7b8794]">Mat padding · {image.borderArtPadding ?? 6}px<input type="range" min={0} max={28} value={image.borderArtPadding ?? 6} onChange={(event) => patch({ borderArtPadding: Number(event.target.value) })} className="w-full accent-[#6e56cf]" /></label>
            {image.borderArt === 'polaroid' && <input type="text" value={image.borderArtCaption || ''} onChange={(event) => patch({ borderArtCaption: event.target.value })} placeholder="Polaroid caption" className="h-8 w-full rounded border border-[#e5e9ee] bg-white px-2 text-[11px]" />}
          </div>
        )}
      </Card>

      <Card title="Finish">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#161a22]">
            <ImageIcon size={11} className="text-[#6e56cf]" />
            Drop shadow
          </span>
          <input
            type="checkbox"
            checked={shadowOn}
            onChange={() => patch({ shadow: !shadowOn })}
            className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
            aria-label="Drop shadow"
          />
        </label>
        {shadowOn && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-0.5 text-[9.5px] text-[#7b8794]">Offset X
                <input type="number" value={image.shadowOffsetX ?? 0} onChange={(event) => patch({ shadowOffsetX: Number(event.target.value) })}
                  className="h-7 w-full rounded-[6px] border border-[#e5e9ee] bg-white px-2 text-[11px] text-[#161a22]" />
              </label>
              <label className="space-y-0.5 text-[9.5px] text-[#7b8794]">Offset Y
                <input type="number" value={image.shadowOffsetY ?? 8} onChange={(event) => patch({ shadowOffsetY: Number(event.target.value) })}
                  className="h-7 w-full rounded-[6px] border border-[#e5e9ee] bg-white px-2 text-[11px] text-[#161a22]" />
              </label>
            </div>
            <label className="block space-y-0.5 text-[9.5px] text-[#7b8794]">Blur · {image.shadowBlur ?? 14}px
              <input type="range" min={0} max={40} value={image.shadowBlur ?? 14} onChange={(event) => patch({ shadowBlur: Number(event.target.value) })}
                className="w-full accent-[#6e56cf]" />
            </label>
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#7b8794]">
              <span>Shadow colour</span>
              <button
                type="button"
                onClick={() =>
                  openColourControl({ kind: 'image', elementId: image.id, role: 'shadow', label: 'Picture shadow colour' })
                }
                className="h-8 w-12 rounded-[7px] border border-[#e5e9ee] cursor-pointer"
                style={{ background: image.shadowColor || '#0f172a' }}
                title="Shadow colour — smart colours"
                aria-label="Shadow colour"
              />
            </div>
          </div>
        )}
        <p className="flex items-center gap-1 text-[10px] leading-snug text-[#9aa4af]">
          <Crop size={10} /> Print resolution stays in the Inspector.
        </p>
      </Card>
    </div>
  );
};
