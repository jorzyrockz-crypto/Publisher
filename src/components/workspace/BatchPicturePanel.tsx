import React from 'react';
import { Columns2, Frame, Layers, Sparkles } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ModernSelect } from '../common/ModernSelect';
import { exportSelectionToPng } from '../../utils/imageExport';
import {
  BORDER_ART_OPTIONS,
  CROP_RATIO_PRESETS,
  FILTER_EFFECT_PRESETS,
  computeAspectCropUpdates,
} from '../../utils/pictureEffects';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import type { ImageElement } from '../../types/publisher';

/**
 * Batch tools for several pictures at once.
 *
 * Step 5 of `docs/inspector-map.md`, and the one that argues for a drawer that knows about more than one
 * object. The Inspector could already crop a whole selection to one ratio, frame them all with the same
 * BorderArt and give them the same filter — but the Inspector starts collapsed, so the tools for "make these
 * twelve photos match" sat behind the panel a beginner is told not to need.
 *
 * The order is the order these get reached for:
 *
 *   1. **Crop to ratio** — one press. A wall of photos at different proportions is what actually looks wrong.
 *   2. **Filter** — one press for a shared look. This sets the preset, not the seven tone sliders; those stay
 *      in the Inspector, where one picture's tone is tuned.
 *   3. **Frame them all** — the heaviest, so it is last, and its colours only appear once a frame is chosen.
 *
 * Every press writes one map through `updateElementsBatch`, so a batch is one undo step. "Apply to all" that
 * takes eight undos to reverse is not apply-to-all.
 *
 * Frame colours go through the Smart Colour panel on the *first* picture — a drawer never opens a colour
 * popover (`check:colour-panel`). That is a real limitation and it is stated in the card: the panel edits one
 * picture, and pressing the same colour again on another makes them match.
 */

export const BatchPicturePanel: React.FC<{ images: ImageElement[] }> = ({ images }) => {
  const { updateElementsBatch, activePage, openColourControl } = usePublisher();

  const applyAll = (updates: Partial<ImageElement>) => {
    const map: Record<string, Partial<ImageElement>> = {};
    for (const image of images) map[image.id] = updates;
    updateElementsBatch(map);
  };

  /** The first picture is a sample, not a claim that they all agree. */
  const sample = images[0];
  const borderArt = sample.borderArt && sample.borderArt !== 'none' ? sample.borderArt : 'none';
  const borderDef = BORDER_ART_OPTIONS.find((option) => option.id === borderArt);

  return (
    <>
      <Card
        title={`${images.length} pictures`}
        hint="Every press applies to all of them, and undoes in one step."
      >
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() =>
              exportSelectionToPng(activePage, images, `${activePage.name || 'logo'}-selection`)
            }
            className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
            title="Export them together as one tight transparent PNG"
          >
            <Layers size={11} /> Export
          </button>
          <button
            type="button"
            onClick={() => {
              const map: Record<string, Partial<ImageElement>> = {};
              for (const image of images) {
                map[image.id] = { width: sample.width, height: sample.height };
              }
              updateElementsBatch(map);
            }}
            className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
            title={`Make all ${images.length} the size of the first (${Math.round(sample.width)} × ${Math.round(sample.height)})`}
          >
            <Columns2 size={11} /> Same size
          </button>
        </div>
      </Card>

      <Card title="Crop to a ratio" hint="Each picture is cropped in place; nothing moves on the page.">
        <div className="grid grid-cols-4 gap-1">
          {CROP_RATIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                const map: Record<string, Partial<ImageElement>> = {};
                for (const image of images) {
                  map[image.id] = computeAspectCropUpdates(
                    image,
                    preset.ratio,
                    activePage.width,
                    activePage.height
                  );
                }
                updateElementsBatch(map);
              }}
              className={CHIP(false)}
              title={preset.label}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </Card>

      <Card title="Filter" hint="One look for all of them. The tone sliders stay in the Inspector.">
        <div className="grid grid-cols-3 gap-1">
          {FILTER_EFFECT_PRESETS.map((preset) => {
            const id = preset.vals.effectPreset;
            const active = Boolean(id) && id !== 'none' && sample.effectPreset === id;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => applyAll(preset.vals)}
                className={CHIP(active)}
                aria-pressed={active}
                title={preset.name}
              >
                <span className="flex items-center justify-center gap-1">
                  <Sparkles size={9} />
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Frame them all" hint="One BorderArt around every selected picture.">
        <ModernSelect
          ariaLabel="BorderArt style for every picture"
          value={borderArt}
          onChange={(value) => {
            const style = value as ImageElement['borderArt'];
            const def = BORDER_ART_OPTIONS.find((option) => option.id === style);
            // Only an option the catalogue knows can be chosen; anything else would blank the frames.
            if (!def) return;
            applyAll({
              borderArt: style,
              borderArtColor: def?.defaultColor || sample.borderArtColor,
              borderArtColor2: def?.defaultColor2 || sample.borderArtColor2,
              borderArtPadding: def?.defaultPadding ?? 6,
            });
          }}
          options={BORDER_ART_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
        />

        {borderArt !== 'none' && (
          <>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { role: 'frame', label: 'Frame', swatch: sample.borderArtColor || '#ffffff' },
                  { role: 'accent', label: 'Accent', swatch: sample.borderArtColor2 || '#4f46e5' },
                ] as const
              ).map((option) => (
                <button
                  key={option.role}
                  type="button"
                  onClick={() =>
                    openColourControl({
                      kind: 'image',
                      elementId: sample.id,
                      role: option.role,
                      label: `Frame ${option.role}`,
                    })
                  }
                  className={`${CHIP(false)} flex items-center justify-center gap-1.5`}
                  title="Smart colours — opens on the first picture"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: option.swatch }}
                  />
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                applyAll({
                  borderArtColor: sample.borderArtColor || '#ffffff',
                  borderArtColor2: sample.borderArtColor2 || '#4f46e5',
                })
              }
              className={`${CHIP(false)} w-full text-[10px]`}
              title="Copy the first picture's frame & accent colours to every selected picture"
            >
              Sync frame colours to all
            </button>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#4a5661]">
                  <span>Frame width</span>
                  <span className="tabular-nums text-[#161a22]">{sample.borderArtWidth ?? 4}px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={16}
                  value={sample.borderArtWidth ?? 4}
                  onChange={(event) => applyAll({ borderArtWidth: Number(event.target.value) })}
                  aria-label="Frame width"
                  className="w-full cursor-pointer accent-[#6e56cf]"
                />
              </div>
              <div>
                <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#4a5661]">
                  <span>Mat pad</span>
                  <span className="tabular-nums text-[#161a22]">
                    {sample.borderArtPadding ?? borderDef?.defaultPadding ?? 6}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={sample.borderArtPadding ?? borderDef?.defaultPadding ?? 6}
                  onChange={(event) => applyAll({ borderArtPadding: Number(event.target.value) })}
                  aria-label="Mat padding"
                  className="w-full cursor-pointer accent-[#6e56cf]"
                />
              </div>
            </div>
            <p className="flex items-start gap-1 text-[10px] leading-snug text-[#9aa4af]">
              <Frame size={10} className="mt-0.5 flex-shrink-0" />
              <span>
                Frame colours open the Smart Colour panel on the first picture. To match a batch, pick the
                colour once on each picture you want it on.
              </span>
            </p>
          </>
        )}
      </Card>
    </>
  );
};
