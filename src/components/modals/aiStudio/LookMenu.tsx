/**
 * The Look picker — a gallery of outcomes, not a list of adjectives.
 *
 * It used to be inline in `PromptBar`, which is how the framing bug survived review: both the trigger thumbnail and the
 * tile asked for `object-cover` into a wide box while the samples behind them were portrait. `object-cover` obliges —
 * it fills the box and discards the rest — so `sticker-reading-owl` (147 × 160) lost the top of the owl's head and
 * `sticker-gold-laurel` (160 × 146) was sliced through the wreath at both edges.
 *
 * There are two ways to be wrong here and both are fixed by data, not by a class:
 *
 *   - **A sample that is not the tile's shape.** Every drawing in `assets/ai-looks/` is authored at `0 0 240 120` —
 *     exactly 2:1, like the tile — so `cover` has nothing to crop. That is why most Looks have custom previews now.
 *   - **A sample that must not be trimmed at all.** An isolated subject — a mascot, a seal, a wreath — is worse as a
 *     crop than as a small whole thing, so `sampleFit: 'contain'` fits it inside the tile with the surface showing
 *     around it. The tile's `bg-surface-sunken` is what makes that padding look deliberate rather than like a
 *     transparent hole, and in dark mode it is the token that follows the theme instead of a white rectangle.
 *
 * The grid scrolls rather than grows. Sixteen Looks at `--sp-ui-scale: 1.25` is roughly a full viewport, and a panel
 * that grows past the bar's own edge is the clipping bug from the previous pass in a new costume.
 */
import React from 'react';
import {
  AI_ART_STYLES,
  AI_ART_STYLE_SHELVES,
  artStylesOnShelf,
  type AIArtStyle,
  type AIArtStyleSpec,
} from '../../../utils/aiImageGenerator';
import { Popover } from './Popover';

export interface LookMenuProps {
  artStyle: AIArtStyle;
  onArtStyleChange: (style: AIArtStyle) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The tile's picture box. One string, used by the tile and asserted by the gate, because a preview that fits its
 * frame is a promise made in one place and it should be possible to see that place.
 */
export const LOOK_TILE_FRAME = 'h-[76px] w-full rounded-[var(--radius-tile)] bg-surface-sunken overflow-hidden';

/** Per-style framing, in one place: `cover` fills it, `contain` fits the whole subject inside it. */
const tileImageClass = (spec: AIArtStyleSpec): string =>
  spec.sampleFit === 'contain' ? 'h-full w-full object-contain p-1.5' : 'h-full w-full object-cover';

/** The trigger's 24 px thumbnail: the same framing rule at a quarter the size, so the two never disagree. */
export const LookThumb: React.FC<{ spec: AIArtStyleSpec; className?: string }> = ({
  spec,
  className = '',
}) => (
  <img
    src={`./${spec.sample}`}
    alt=""
    width={24}
    height={24}
    loading="lazy"
    decoding="async"
    className={`h-6 w-6 shrink-0 rounded-[var(--radius-chip)] border border-line-soft bg-surface-sunken ${
      spec.sampleFit === 'contain' ? 'object-contain p-0.5' : 'object-cover'
    } ${className}`}
  />
);

export const LookMenu: React.FC<LookMenuProps> = ({
  artStyle,
  onArtStyleChange,
  open,
  onOpenChange,
}) => {
  const current = AI_ART_STYLES.find((s) => s.id === artStyle) ?? AI_ART_STYLES[0];

  const pick = (id: AIArtStyle) => {
    onArtStyleChange(id);
    onOpenChange(false);
  };

  return (
    <Popover
      label="Art style"
      align="left"
      open={open}
      onOpenChange={onOpenChange}
      panelClassName="w-[340px]"
      trigger={
        <>
          <LookThumb spec={current} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-2xs font-medium text-ink-muted">Look</span>
            <span className="max-w-[88px] truncate text-meta font-semibold text-ink md:max-w-[112px]">
              {current.label}
            </span>
          </span>
        </>
      }
    >
      {/*
        The scroll box is here and not on the Popover panel, because the panel is the thing the clipping gate walks
        ancestors of. `max-h-[400px]` rather than a viewport unit: the panel is laid out inside the studio card, and a
        `vh` height there is measured against the window, not the card.
      */}
      <div className="-mx-0.5 max-h-[400px] overflow-y-auto px-0.5">
        {AI_ART_STYLE_SHELVES.map((shelf, index) => {
          const styles = artStylesOnShelf(shelf.id);
          if (styles.length === 0) return null;
          return (
            <section
              key={shelf.id}
              aria-label={shelf.label}
              className={index === 0 ? '' : 'mt-2 border-t border-line-soft pt-2'}
            >
              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <h4 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                  {shelf.label}
                </h4>
                <span className="shrink-0 text-[9px] tabular-nums text-ink-faint">{styles.length}</span>
              </div>
              <p className="px-0.5 pb-1.5 text-[9px] leading-snug text-ink-faint">{shelf.hint}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {styles.map((spec) => (
                  <LookTile
                    key={spec.id}
                    spec={spec}
                    selected={spec.id === artStyle}
                    onPick={() => pick(spec.id)}
                  />
                ))}
              </div>
            </section>
          );
        })}
        <p className="mt-2 border-t border-line-soft px-0.5 pt-1.5 text-[9px] leading-snug text-ink-faint">
          Adds a style clause to every prompt — cloud engines get the words, Offline Art keeps drawing with its own
          motifs and palette.
        </p>
      </div>
    </Popover>
  );
};

const LookTile: React.FC<{
  spec: AIArtStyleSpec;
  selected: boolean;
  onPick: () => void;
}> = ({ spec, selected, onPick }) => (
  <button
    type="button"
    onClick={onPick}
    aria-pressed={selected}
    title={`${spec.label} — ${spec.bestFor}`}
    className={`group rounded-[10px] border p-1 text-left transition-colors cursor-pointer ${
      selected ? 'border-accent-line bg-accent-soft' : 'border-line hover:border-accent-line'
    }`}
  >
    <span className={`block ${LOOK_TILE_FRAME}`}>
      <img
        src={`./${spec.sample}`}
        alt=""
        width={240}
        height={120}
        loading="lazy"
        decoding="async"
        className={tileImageClass(spec)}
      />
    </span>
    <span className="mt-1 flex items-center gap-1">
      <span className="min-w-0 flex-1 truncate text-2xs font-semibold text-ink">{spec.label}</span>
      {selected && (
        <span className="shrink-0 text-[9px] font-bold text-accent-ink" aria-hidden>
          ✓
        </span>
      )}
    </span>
    <span className="line-clamp-2 block text-[9px] leading-tight text-ink-muted">{spec.bestFor}</span>
    {spec.needsCloud && (
      <span className="mt-0.5 block text-[9px] font-semibold text-amber-700">Cloud AI only</span>
    )}
  </button>
);
