import React from 'react';
import { BookOpen, File, Files, LayoutDashboard } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ToolbarPopover } from '../common/ToolbarPopover';
import { PagePreviewCard } from './PagePreviewCard';

type ViewMode = 'artboard' | 'single' | 'continuous' | 'spread';

const LAYOUTS: { id: ViewMode; label: string; hint: string; icon: React.ReactNode }[] = [
  {
    id: 'artboard',
    label: 'Artboard',
    hint: 'Every page on one pasteboard — move them anywhere',
    icon: <LayoutDashboard size={14} />,
  },
  {
    id: 'single',
    label: 'Single page',
    hint: 'One page at a time, centred',
    icon: <File size={14} />,
  },
  {
    id: 'continuous',
    label: 'Scroll',
    hint: 'All pages stacked vertically',
    icon: <Files size={14} />,
  },
  {
    id: 'spread',
    label: '2-page spread',
    hint: 'Facing pages side by side',
    icon: <BookOpen size={14} />,
  },
];

/**
 * How many pages you are looking at, as one control instead of four.
 *
 * The pill used to carry a four-way segmented switcher. Four buttons for one mutually exclusive
 * fact is a lot of a floating surface to spend — and a segmented control that small cannot say what
 * its icons mean. One button that shows the layout you are in, opening a labelled menu, is shorter,
 * legible and thumb-sized.
 *
 * The Edit drawer still has the same four choices with labels; that is a different door (settings
 * vs the fast switch next to the canvas), not a duplicate control.
 */
export const CanvasLayoutMenu: React.FC = () => {
  const { viewMode, setViewMode } = usePublisher();
  const current = LAYOUTS.find((layout) => layout.id === viewMode) ?? LAYOUTS[0];

  return (
    <ToolbarPopover
      label={`Page layout — ${current.label}`}
      triggerIcon={current.icon}
      // Same height, type, chevron and panel as the status-bar menus; only the radius follows the
      // pill it sits in.
      triggerClassName="rounded-full px-2"
      // The page you are on, above the four ways to look at it. Pressing it opens the Pages drawer —
      // see `PagePreviewCard` for why it is a door and not just a picture. A single-page document
      // draws nothing here, so the menu still opens straight onto its rows.
      header={(close) => <PagePreviewCard onOpenPages={close} />}
      items={LAYOUTS.map((layout) => ({
        key: layout.id,
        label: layout.label,
        hint: layout.hint,
        icon: layout.icon,
        active: layout.id === viewMode,
        onSelect: () => setViewMode(layout.id),
      }))}
    />
  );
};
