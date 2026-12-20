import React, { useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { useNotify } from '../common/NotifyProvider';
import { Plus } from 'lucide-react';
import { maskOutlinePath } from '../../utils/imageFrame';
import {
  PLACEHOLDER_PRESETS,
  MIN_PLACEHOLDER_SIDE,
  placeholderInk,
  placeholderPatch,
  placeholderFrame,
  type PlaceholderPreset,
} from '../../utils/placeholderCatalog';

/**
 * Empty picture slots, where the shapes are.
 *
 * This is the drawer a teacher opens when they are still *designing* the sheet — the photos are on a
 * phone, the logos are at the division office, the pictures do not exist yet. They need the hole, shaped
 * and sized, so the page can be laid out around it and filled in later, by them or by whoever prints it.
 *
 * It used to be one button in My media: a small image icon, under the upload control, next to AI image —
 * a 240 × 180 rounded rectangle with no choice in the matter. The parts of that which were wrong:
 *
 *   · **the wrong drawer** — My media is the things you own; a slot is a thing you are asking for;
 *   · **the wrong shape** — one rectangle, for a logo circle and a portrait alike;
 *   · **the wrong size** — 240 × 180 is a third of an A4 leaf and half of a long banner;
 *   · **the wrong outline** — a star slot drew a dashed rectangle, so what you saw was not the hole you
 *     were going to get.
 *
 * Every tile here is drawn from the catalog's own arithmetic: the outline on the tile is the outline the
 * element will have, and the proportions on the label are the proportions it will be placed at.
 */

/** The tile's drawing — a 64 px mini of the slot, in the same path the canvas uses. */
const SlotTile: React.FC<{ preset: PlaceholderPreset; width: number; height: number }> = ({
  preset,
  width,
  height,
}) => {
  /*
   * Drawn to the slot's own proportions inside a fixed 64 x 56 cell.
   *
   * The cell is fixed so the grid does not jump between rows; the drawing inside it is *not*, because a
   * catalogue where a 16:9 banner and a 1:1 seal occupy the same rectangle is a catalogue that shows
   * nine of the same tile. Fit by the longer side, so a tall portrait and a wide banner both read as
   * what they are.
   */
  const CELL_W = 64;
  const CELL_H = 56;
  const PAD = 4;
  const fit = Math.min((CELL_W - PAD * 2) / width, (CELL_H - PAD * 2) / height);
  const boxW = Math.max(6, width * fit);
  const boxH = Math.max(6, height * fit);
  return (
    <svg width={CELL_W} height={CELL_H} viewBox={`0 0 ${CELL_W} ${CELL_H}`} aria-hidden="true">
      <g transform={`translate(${(CELL_W - boxW) / 2} ${(CELL_H - boxH) / 2})`}>
        <path
          d={maskOutlinePath(preset.shape, boxW, boxH, 0.75)}
          fill={placeholderInk.plate}
          stroke={placeholderInk.line}
          strokeWidth={1}
          strokeDasharray="3 2.5"
        />
      </g>
    </svg>
  );
};

export const PlaceholderPicker: React.FC = () => {
  const { activePage, addPicturePlaceholder } = usePublisher();
  const { toast } = useNotify();
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold text-ink">Photo frames</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              addPicturePlaceholder(placeholderPatch(PLACEHOLDER_PRESETS[0], activePage));
              toast('Slot added — resize or reshape it in the Inspector', {
                message: `Any slot, ${MIN_PLACEHOLDER_SIDE}px and up. Crop to a shape in Edit ▸ Picture.`,
              });
            }}
            className="flex cursor-pointer items-center gap-0.5 text-[10px] font-semibold text-ink-muted hover:text-accent-ink"
            title="Add a plain custom-size photo slot"
          >
            <Plus size={10} />
            Custom
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="cursor-pointer text-[10px] font-semibold text-accent-ink hover:underline"
          >
            {expanded ? 'Show less' : `Show all (${PLACEHOLDER_PRESETS.length})`}
          </button>
        </div>
      </div>

      <div className={`grid gap-1.5 ${expanded ? 'grid-cols-3' : 'grid-cols-4'}`}>
        {PLACEHOLDER_PRESETS.map((preset, idx) => {
          if (!expanded && idx >= 4) return null;
          const box = placeholderFrame(preset, activePage);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                // The one shared insert path: the element the tile drew is the element that lands.
                addPicturePlaceholder(placeholderPatch(preset, activePage));
                toast(`${preset.label} slot added`, {
                  message: 'Choose Photo on it, or drag a picture onto it. It prints empty until you do.',
                });
              }}
              title={`${preset.hint} — ${Math.round(box.width)}×${Math.round(box.height)} on this page`}
              className="group flex flex-col items-center gap-0.5 rounded-[9px] border border-line-soft bg-surface px-1 pb-1 pt-0.5 transition hover:border-accent hover:bg-accent-soft/50 cursor-pointer"
            >
              <div className={expanded ? '' : 'scale-[0.82] -my-1.5'}>
                <SlotTile preset={preset} width={box.width} height={box.height} />
              </div>
              <span className="max-w-full truncate text-[9.5px] font-medium leading-tight text-ink-secondary group-hover:text-accent-ink">
                {preset.label}
              </span>
            </button>
          );
        })}
      </div>

      {expanded && (
        <p className="text-[10px] leading-snug text-ink-muted">
          A slot prints as a dashed outline until filled. Right-click one to fill it from a photo already on the page.
        </p>
      )}
    </section>
  );
};
