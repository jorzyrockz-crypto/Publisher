import React from 'react';
import { Eye } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ToolbarPopover } from '../common/ToolbarPopover';

/**
 * Display overlays — rulers, guides, grid and the tarpaulin tile grid — in a popover, not a drawer.
 *
 * The View drawer held five things. Four were already somewhere else: zoom was in this same status
 * bar, the four canvas layouts were on the canvas pill, and "edit master page" was in the Layers
 * panel *and* the command search. Only the overlay switches were unique to it — so they got a
 * popover that hangs off the status bar, which is where view state belongs, and the drawer retired.
 *
 * Why not the floating canvas pill: that pill is scoped to the canvas you are looking at (pointer
 * mode, how many pages), and it floats over the artwork. These switches persist across pages and
 * across files, which is status-bar state — and one popover pattern (the artboard chip opens the
 * same way) is cheaper than two.
 */
export const DisplayPopover: React.FC = () => {
  const {
    rulerVisible,
    setRulerVisible,
    guidesVisible,
    setGuidesVisible,
    gridVisible,
    setGridVisible,
    tarpapelOverlayVisible,
    setTarpapelOverlayVisible,
    printSettings,
    activePage,
    clearGuides,
  } = usePublisher();

  const guideCount = activePage?.guides?.length ?? 0;

  const overlays = [
    {
      key: 'rulers',
      label: 'Rulers',
      active: rulerVisible,
      onSelect: () => setRulerVisible(!rulerVisible),
    },
    {
      key: 'guides',
      label: 'Guides',
      active: guidesVisible,
      onSelect: () => setGuidesVisible(!guidesVisible),
    },
    {
      key: 'grid',
      label: 'Grid',
      active: gridVisible,
      onSelect: () => setGridVisible(!gridVisible),
    },
    {
      key: 'tarpapel',
      label: tarpapelOverlayVisible
        ? `Tarpapel (${printSettings.tarpapelCols}×${printSettings.tarpapelRows})`
        : 'Tarpapel tiles',
      active: tarpapelOverlayVisible,
      onSelect: () => setTarpapelOverlayVisible(!tarpapelOverlayVisible),
    },
  ];

  return (
    <ToolbarPopover
      label="Display overlays"
      heading="Overlays"
      triggerIcon={<Eye size={12} />}
      badge={overlays.filter((overlay) => overlay.active).length}
      items={overlays.map((overlay) => ({ ...overlay, kind: 'switch' as const }))}
      /*
       * Clearing guides was impossible in bulk — the only route was double-clicking each one. It sits
       * beside the visibility switch and only appears when there is something to clear, so the panel
       * does not offer an action that would do nothing.
       */
      footer={
        guideCount > 0
          ? [
              {
                key: 'clear-guides',
                label: `Clear ${guideCount} guide${guideCount === 1 ? '' : 's'}`,
                onSelect: clearGuides,
              },
            ]
          : undefined
      }
    />
  );
};
