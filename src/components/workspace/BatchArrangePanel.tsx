import React from 'react';
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Scissors, Sparkles } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import type { PublisherElement } from '../../types/publisher';

/**
 * What a mixed selection has in common, in the drawer.
 *
 * Step 5 of `docs/inspector-map.md`, second half. A drawer that only knows how to arrange things is half a
 * multi-selection: the Inspector could also set an opacity for the group, move the group through the layer
 * stack and clip the group to a shape, and all three were behind a collapsed panel because they are "several
 * selected" controls and several-selected had no drawer surface.
 *
 * What is here and what is not:
 *
 *   · **Opacity** — one slider for the whole selection. This is the control people look for first and it was
 *     the last one to have a home on the left.
 *   · **Layer order** — front, forward, backward, bottom. Closing a four-way gap is cheap and it is the other
 *     control people reach for with more than one thing selected.
 *   · **Clip to a shape** — kept for a selection of two or more, because a compound clip reads as one object.
 *
 * Colour is deliberately absent: "fill them all with this" is not one operation once the selection holds a
 * shape, a text box and a picture — each has a different colour model, and a single swatch that silently wrote
 * only the shapes would be worse than no button. Per-kind colour is the kind panels' job.
 */

export const BatchArrangePanel: React.FC<{ selection: PublisherElement[] }> = ({ selection }) => {
  const { updateElementsBatch, bringToFront, bringForward, sendBackward, sendToBack, clipToShape } =
    usePublisher();

  /** The selection almost never agrees, so the slider starts at whatever the first element has. */
  const opacityPercent = Math.round((selection[0]?.opacity ?? 1) * 100);

  const LAYERS = [
    { label: 'Front', Icon: ArrowUpToLine, run: bringToFront, title: 'Bring to front' },
    { label: 'Fwd', Icon: ArrowUp, run: bringForward, title: 'Bring forward one step' },
    { label: 'Back', Icon: ArrowDown, run: sendBackward, title: 'Send backward one step' },
    { label: 'Bottom', Icon: ArrowDownToLine, run: sendToBack, title: 'Send to back' },
  ] as const;

  return (
    <>
      <Card title="Opacity" hint="One value for everything selected, in one undo step.">
        <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#4a5661]">
          <span>Group opacity</span>
          <span className="tabular-nums text-[#161a22]">{opacityPercent}%</span>
        </div>
        <input
          type="range"
          min={5}
          max={100}
          value={opacityPercent}
          onChange={(event) => {
            const opacity = Number(event.target.value) / 100;
            const map: Record<string, Partial<PublisherElement>> = {};
            for (const element of selection) map[element.id] = { opacity };
            updateElementsBatch(map);
          }}
          aria-label="Group opacity"
          className="w-full cursor-pointer accent-[#6e56cf]"
        />
      </Card>

      <Card title="Layer order" hint="Where the selection sits among everything else on the page.">
        <div className="grid grid-cols-4 gap-1">
          {LAYERS.map(({ label, Icon, run, title }) => (
            <button
              key={label}
              type="button"
              onClick={run}
              className={`${CHIP(false)} flex items-center justify-center gap-1`}
              title={title}
            >
              <Icon size={10} /> {label}
            </button>
          ))}
        </div>
      </Card>

      <Card
        title="Clip to a shape"
        hint="Draw out one shape over the selection, then press this: everything is masked to it."
      >
        <button
          type="button"
          onClick={clipToShape}
          className={`${CHIP(false)} flex w-full items-center justify-center gap-1.5`}
          title="Clip the selection to a shape above it"
        >
          <Scissors size={11} /> Clip to shape
        </button>
        <p className="flex items-start gap-1 text-[10px] leading-snug text-[#9aa4af]">
          <Sparkles size={10} className="mt-0.5 flex-shrink-0" />
          <span>
            Per-kind colour stays with each kind — a shape, a text box and a picture do not share a colour
            model, so one swatch here would quietly colour only some of them.
          </span>
        </p>
      </Card>
    </>
  );
};
