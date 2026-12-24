import React from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Download,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import { exportSelectionToPng } from '../../utils/imageExport';
import type { ConnectorElement, PublisherElement } from '../../types/publisher';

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
  const {
    updateElementsBatch,
    bringToFront,
    bringForward,
    sendBackward,
    sendToBack,
    clipToShape,
    autoConnectSelectedShapes,
    disconnectSelectedShapes,
    isEditingMaster,
    project,
    activePage,
  } = usePublisher();
  const elementsPool = isEditingMaster ? project.masterPage?.elements || [] : activePage.elements;

  // The Inspector's diagram card keyed off the same read: which connectors already tie this selection
  // together, so the style buttons can switch them instead of stacking duplicates.
  const idSet = new Set(selection.map((el) => el.id));
  const existingConnectors = elementsPool.filter(
    (el): el is ConnectorElement =>
      el.type === 'connector' && idSet.has(el.fromId) && idSet.has(el.toId)
  );
  const activeConnectorStyle = existingConnectors[0]?.connectorStyle;
  // Export lives in BatchPicturePanel for a run of pictures; this panel mounts beside it, so the button
  // is offered only where that one cannot be — a mixed or non-picture selection.
  const allPictures = selection.length > 0 && selection.every((el) => el.type === 'image');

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
      {/* A run of pictures exports from BatchPicturePanel, which mounts beside this panel; the button is
          offered only where that one cannot be — a mixed or non-picture selection. */}
      {!allPictures && (
        <Card title="Export" hint="The selection as one tight, high-res transparent PNG.">
          <button
            type="button"
            onClick={() =>
              exportSelectionToPng(activePage, selection, `${activePage.name || 'logo'}-selection`)
            }
            className={`${CHIP(false)} flex w-full items-center justify-center gap-1.5`}
            title="Export selected graphics as a tight high-res transparent PNG logo"
          >
            <Download size={11} /> Selection as PNG
          </button>
        </Card>
      )}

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

      {/* The Inspector's diagram card: connect the selected objects with smart arrows, or restyle the
          connectors that already tie them together — no duplicates, which is what the badge counts. */}
      <Card
        title="Diagram auto-connect"
        hint="Smart arrows between the selected objects; they follow when one moves."
      >
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[10px] font-semibold text-[#4a5661]">
            {existingConnectors.length > 0 ? 'Connector style' : 'Connect with'}
          </span>
          {existingConnectors.length > 0 && (
            <span className="rounded-full bg-[#efeafd] px-2 py-0.5 text-[10px] font-bold text-[#5c4bb8]">
              {existingConnectors.length} connected
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'straight', label: 'Straight' },
              { id: 'elbow', label: 'Elbow' },
              { id: 'curved', label: 'Curved' },
            ] as const
          ).map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => autoConnectSelectedShapes(style.id)}
              className={CHIP(activeConnectorStyle === style.id)}
              title={
                existingConnectors.length > 0
                  ? `Switch the connectors to ${style.label.toLowerCase()}`
                  : `Connect the selection with ${style.label.toLowerCase()} arrows`
              }
            >
              {style.label}
            </button>
          ))}
        </div>
        {existingConnectors.length > 0 && (
          <button
            type="button"
            onClick={disconnectSelectedShapes}
            className="mt-1.5 w-full rounded-[8px] border border-[#f3c1be] bg-[#fff5f4] py-1.5 text-[11px] font-semibold text-[#b42318] transition hover:bg-[#ffe4e7]"
          >
            Disconnect Arrow
          </button>
        )}
      </Card>
    </>
  );
};
