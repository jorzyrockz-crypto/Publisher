import React, { useMemo, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import {
  TITLE_LOCKUPS,
  TITLE_LOCKUP_FILTERS,
  TITLE_LOCKUP_SURFACE_STYLE,
  type TitleLockup,
} from '../../constants/titleLockups';
import { buildTitleLockupElements } from '../../utils/titleLockupBuild';
import { TitleLockupPreview } from './TitleLockupPreview';

/**
 * The `Title Lockups` half of the Text drawer's preset tab.
 *
 * It lives **inside** the existing Text drawer, below the segmented `WordArt | Title Lockups` control
 * and above where the WordArt grid would be — not in a drawer of its own. A teacher adding type is in
 * one place, and the two answers to "what should this title look like" belong side by side.
 *
 * One column, deliberately. A lockup is a *horizontal* composition: a kicker, a title, a ribbon and a
 * line of small caps. Halved to fit two per row in a narrow drawer, the kicker becomes unreadable and
 * the ribbon becomes a smear — a card that cannot show the thing it is selling. Full-width cards keep
 * every line legible at preview size, which is the only size that matters for a choice.
 *
 * Clicking a card inserts the lockup through `insertElementGroup`: already grouped, already selected,
 * already sized to the page, and one undo step.
 */
export const TitleLockupsPane: React.FC = () => {
  const { activePage, insertElementGroup, setToolMode } = usePublisher();
  const [filter, setFilter] = useState<'all' | TitleLockup['category']>('all');

  const visible = useMemo(
    () => (filter === 'all' ? TITLE_LOCKUPS : TITLE_LOCKUPS.filter((l) => l.category === filter)),
    [filter]
  );

  const insert = (lockup: TitleLockup) => {
    const built = buildTitleLockupElements(lockup, activePage);
    // One commit: the layers, the folder that holds them, and the selection that follows.
    insertElementGroup(built.elements, built.group);
    setToolMode('select');
  };

  return (
    <div className="space-y-2" data-title-lockups="true">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[#4a5661]">Title Lockups</span>
        <span className="text-[9.5px] tabular-nums text-[#89939e]">{visible.length}</span>
      </div>

      <div role="tablist" aria-label="Filter title lockups" className="flex flex-wrap items-center gap-1">
        {TITLE_LOCKUP_FILTERS.map((chip) => {
          const selected = chip.id === filter;
          return (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setFilter(chip.id)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition cursor-pointer ${
                selected
                  ? 'bg-[#6e56cf] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        {visible.map((lockup) => {
          const surface = TITLE_LOCKUP_SURFACE_STYLE[lockup.surface];
          return (
            <button
              key={lockup.id}
              type="button"
              onClick={() => insert(lockup)}
              title={lockup.hint}
              data-title-lockup={lockup.id}
              className="group block w-full overflow-hidden rounded-[10px] text-left transition hover:-translate-y-px hover:shadow-[0_2px_10px_rgba(22,26,34,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf]"
              style={{
                background: surface.background,
                // One soft hairline, not a frame: the card is the paper the lockup is printed on.
                boxShadow: `inset 0 0 0 1px ${surface.border}`,
              }}
            >
              <div className="px-2 pb-1 pt-2">
                <TitleLockupPreview lockup={lockup} />
              </div>
              <div className="flex items-baseline justify-between gap-2 px-2.5 pb-1.5">
                <span
                  className="truncate text-[10.5px] font-semibold"
                  style={{ color: surface.label }}
                >
                  {lockup.name}
                </span>
                <span
                  className="shrink-0 text-[8.5px] font-semibold uppercase tracking-[0.1em] opacity-70"
                  style={{ color: surface.label }}
                >
                  Insert
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {visible.length === 0 && (
        <p className="py-3 text-center text-[11px] text-slate-400">No lockups in this category.</p>
      )}
    </div>
  );
};
