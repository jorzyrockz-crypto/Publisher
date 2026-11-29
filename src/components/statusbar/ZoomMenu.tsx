import React, { useMemo } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { useCanvasOcclusions } from '../../hooks/useCanvasOcclusions';
import { ToolbarPopover, type PopoverItem } from '../common/ToolbarPopover';
import { ZOOM_PRESETS } from '../../constants/artboard';
import { fillScaleFor, fitScaleFor, measureUsableViewport } from '../../utils/canvasFit';

/** How close a zoom has to be to a level before that level is ticked — the slider rounds to whole %. */
const TICK_TOLERANCE = 0.005;

/**
 * The zoom percentage, as the trigger of a menu of levels.
 *
 * It used to be a text field: click the number, type a value, press Enter. That is the slowest way to
 * reach the five values anybody actually wants — 50 %, 100 %, fit — and it showed nothing, so you
 * could not tell from the menu-less readout whether you were at fit. Canva's answer is a small list of
 * levels with the current one ticked, which is what this is, in the app's one popover shell.
 *
 * `Fit` and `Fill` are the same list's meanings, below a hairline: Fit is the contain scale with the
 * padding a fit has always kept, Fill is the cover scale (the overflowing edge is the crop). Both tick
 * themselves by comparing the live zoom against the scale they would apply — using `canvasFit`, which
 * is also what the fit button, the first fit and the Layers-open fit use, so a ticked Fit with Layers
 * open means "fitted beside the panel", not "fitted under it".
 *
 * The list is values, not switches: choosing one closes the menu, like every other check row.
 */
export const ZoomMenu: React.FC = () => {
  const { zoom, setZoom, zoom100, zoomFit, zoomFill, activePage } = usePublisher();
  const occlusions = useCanvasOcclusions();

  // Measured once per (page, panel) rather than per render: this is a layout read, and the zoom moves
  // on every slider step. The occlusions snapshot is stable between changes, which is what makes this
  // a real memo rather than a cache with no key.
  const scales = useMemo(() => {
    const usable = measureUsableViewport(occlusions).usable;
    if (!usable) return null;
    return { fit: fitScaleFor(activePage, usable), fill: fillScaleFor(activePage, usable) };
  }, [activePage, occlusions]);

  const fitScale = scales?.fit ?? null;
  const fillScale = scales?.fill ?? null;
  const atFit = fitScale !== null && Math.abs(zoom - fitScale) < TICK_TOLERANCE;
  const atFill = fillScale !== null && Math.abs(zoom - fillScale) < TICK_TOLERANCE;

  const items: PopoverItem[] = [
    ...ZOOM_PRESETS.map((preset) => ({
      key: `zoom-${Math.round(preset * 100)}`,
      label: `${Math.round(preset * 100)}%`,
      active: !atFit && !atFill && Math.abs(zoom - preset) < TICK_TOLERANCE,
      onSelect: () => (preset === 1 ? zoom100() : setZoom(preset)),
    })),
    { key: 'fit', label: 'Fit', active: atFit, onSelect: zoomFit, separator: true },
    { key: 'fill', label: 'Fill', active: atFill, onSelect: zoomFill },
  ];

  return (
    <ToolbarPopover
      label={`Zoom level — ${Math.round(zoom * 100)}%. Presets, fit and fill.`}
      triggerLabel={`${Math.round(zoom * 100)}%`}
      triggerClassName="justify-end font-mono font-semibold text-[#161a22] min-w-11"
      minPanelWidth="min-w-0"
      items={items}
    />
  );
};
