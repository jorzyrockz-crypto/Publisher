import React from 'react';
import { Crop, Eraser, ImageIcon, Loader2, RotateCw } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { CROP_RATIO_PRESETS, FILTER_EFFECT_PRESETS, computeAspectCropUpdates } from '../../utils/pictureEffects';
import { IMAGE_MASK_SHAPES, imageFit } from '../../utils/imageFrame';
import { removeImageBackground } from '../../utils/bgRemoval';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import type { ImageElement } from '../../types/publisher';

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

const TONES = [
  { label: 'Brightness', key: 'brightness', min: 30, max: 180, def: 100, unit: '%' },
  { label: 'Contrast', key: 'contrast', min: 30, max: 180, def: 100, unit: '%' },
  { label: 'Saturation', key: 'saturate', min: 0, max: 200, def: 100, unit: '%' },
  { label: 'Grayscale', key: 'grayscale', min: 0, max: 100, def: 0, unit: '%' },
  { label: 'Sepia', key: 'sepia', min: 0, max: 100, def: 0, unit: '%' },
  { label: 'Blur', key: 'blur', min: 0, max: 10, def: 0, unit: 'px' },
  { label: 'Hue', key: 'hueRotate', min: 0, max: 360, def: 0, unit: '°' },
] as const;

export const PicturePanel: React.FC<{ image: ImageElement }> = ({ image }) => {
  const { updateElement, activePage } = usePublisher();
  const [cleaning, setCleaning] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  const patch = (values: Partial<ImageElement>) => updateElement(image.id, values);

  const cropTo = (ratio: number) =>
    patch(computeAspectCropUpdates(image, ratio, activePage.width, activePage.height));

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
      const cleaned = await removeImageBackground(source, { mode: 'flood', targetColor: 'auto' });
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
      {notice && (
        <p className="rounded-[8px] border border-[#f3c6c6] bg-[#fff5f5] px-2 py-1.5 text-[10.5px] leading-snug text-[#b42318]">
          {notice}
        </p>
      )}

      <Card title="Crop" hint="Crops the frame to the ratio; the picture fills it.">
        <div className="grid grid-cols-3 gap-1">
          {CROP_RATIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => cropTo(preset.ratio)}
              className={CHIP(false)}
              title={`Crop to ${preset.label}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => patch({ imageRotation: (((image.imageRotation ?? 0) + 90) % 360) as 0 | 90 | 180 | 270 })}
            className={`${CHIP(false)} flex items-center justify-center gap-1`}
            title="Rotate the picture inside its frame"
          >
            <RotateCw size={11} /> Rotate
          </button>
          <button
            type="button"
            onClick={removeBackground}
            disabled={cleaning || !image.src}
            className={`${CHIP(false)} flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed`}
            title="Remove the picture's background"
          >
            {cleaning ? <Loader2 size={11} className="animate-spin" /> : <Eraser size={11} />}
            {cleaning ? 'Cleaning…' : 'Remove bg'}
          </button>
        </div>
      </Card>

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
      </Card>

      <Card title="Style">
        <div className="grid grid-cols-3 gap-1">
          {FILTER_EFFECT_PRESETS.map((preset) => {
            const active =
              Boolean(preset.vals.effectPreset) &&
              preset.vals.effectPreset !== 'none' &&
              image.effectPreset === preset.vals.effectPreset;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => patch(preset.vals)}
                aria-pressed={active}
                className={`${CHIP(active)} truncate`}
                title={preset.name}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Colour & tone" hint="Reset a slider to its default by double-clicking it.">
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
                onChange={(event) => patch({ [tone.key]: Number(event.target.value) } as Partial<ImageElement>)}
                onDoubleClick={() => patch({ [tone.key]: tone.def } as Partial<ImageElement>)}
                aria-label={tone.label}
                className="w-full cursor-pointer accent-[#6e56cf]"
              />
            </div>
          );
        })}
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
        <p className="flex items-center gap-1 text-[10px] leading-snug text-[#9aa4af]">
          <Crop size={10} /> Frames, BorderArt and print resolution stay in the Inspector.
        </p>
      </Card>
    </div>
  );
};
