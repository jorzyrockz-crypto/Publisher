import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import {
  COLOR_COLLECTIONS,
  GRADIENT_PRESETS,
  gradientCss,
  type GradientPreset,
} from '../../constants/colorCollections';
import { buildCollectionSwatches, collectionAdjusts, type PaintFields } from '../../utils/colorCollections';
import { formatRatio, type ColorTarget, type Swatch } from '../../utils/documentPalette';

/** The pill strip's last choice, remembered across panels. One document-wide answer, like the recent colours. */
const COLLECTION_KEY = 'ms_publisher_colour_collection_v1';
const GRADIENTS_PILL = 'gradients';

const readCollection = (): string => {
  try {
    return localStorage.getItem(COLLECTION_KEY) || COLOR_COLLECTIONS[0].id;
  } catch {
    return COLOR_COLLECTIONS[0].id;
  }
};

const writeCollection = (id: string) => {
  try {
    localStorage.setItem(COLLECTION_KEY, id);
  } catch {
    // storage is optional here
  }
};

/**
 * What a surface tells the strip about itself.
 *
 * The strip is a view: it knows the catalogue, the contrast rule and how to paint a tile, and nothing about documents.
 * A caller supplies the paint in use, whether it can take a gradient at all, and the two writes. Everything the panel
 * is *for* — which fields, which links, which commit — stays with the owner.
 */
export interface SmartColourCollections {
  /** True when this colour can be painted as a two-stop gradient. False hides the Gradients pill entirely. */
  gradient: boolean;
  /** The paint fields of the thing being coloured, so the swatch or tile in use is the one marked. */
  paint: PaintFields;
  /** The curated gradient painted right now, by id — both stops and the angle have to match. */
  activeGradientId?: string;
  /**
   * True when this request is one *stop* of a gradient rather than a fill — a shape's `End`, a WordArt's second
   * colour. The pill is still offered (the thing it belongs to can be a gradient) and the tiles behave identically.
   */
  stopOnly?: boolean;
  /** The surface the colour lands on, for the contrast badge. */
  surface?: string;
  /** The theme role a curated hex would collide with, named in its tooltip. */
  hintFor?: (hex: string) => string | undefined;
  /** A curated hex, written exactly as the strip hands it over. */
  onPick: (hex: string) => void;
  /** A gradient preset — every field of it, in one write. */
  onGradient: (preset: GradientPreset) => void;
}

export interface ColourCollectionsProps extends SmartColourCollections {
  /** The colour in use, so the swatch wearing it can be marked. */
  value: string;
  /** What the colour is for — decides the contrast rule the swatches obey. */
  target: ColorTarget;
}

const Sparkle: React.FC<{ ratio?: number; adjusted?: boolean; target: ColorTarget }> = ({ ratio, adjusted, target }) => {
  if (adjusted) {
    return (
      <span
        className="absolute -top-1 -right-1 px-1 h-[12px] rounded-full bg-white ring-1 ring-[#6e56cf] text-[7px] font-bold text-[#5c4bb8] flex items-center"
        aria-hidden="true"
      >
        AA
      </span>
    );
  }
  if (ratio === undefined) return null;
  return (
    <span
      className="absolute -top-1.5 -right-1.5 px-1 h-[13px] rounded-full bg-white ring-1 ring-black/10 text-[7.5px] font-bold text-[#4a5661] flex items-center tabular-nums"
      aria-hidden="true"
    >
      {formatRatio(ratio)}
    </span>
  );
};

/**
 * Curated colours: six moods, sixteen gradients.
 *
 * The panel's other sections answer "what fits this document". This one answers a different question — "I want the
 * neon look" — and the two must not be blended: a curated set is *fixed*, so its swatches are the catalogue's hexes
 * and not a re-derivation of them. The only thing that moves is contrast, and only where legibility is the job.
 *
 * The pill strip is horizontal on purpose. Six moods is one row you read left to right, and a row is the shape of a
 * choice between moods; a grid of six headers would read as six more groups of the same thing.
 */
export const ColourCollections: React.FC<ColourCollectionsProps> = ({
  value,
  target,
  surface = '#ffffff',
  gradient: canGradient,
  paint,
  activeGradientId,
  hintFor,
  onPick,
  onGradient,
}) => {
  const [activeId, setActiveId] = useState(readCollection);
  const stripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  /*
   * A panel can be open on something that cannot take a gradient — a stroke, a table cell — while the last pill
   * pressed was Gradients. The pill is then not shown at all, because a mood that can only write a single colour has
   * nothing to offer a role that is a single colour; the strip falls back to Pastel, which always applies.
   *
   * It falls *back* rather than resetting storage: the next shape you colour is very likely to want the gradient
   * strip you were just using, and losing that on every text box would be a small betrayal of the word "remember".
   */
  const collection =
    COLOR_COLLECTIONS.find((c) => c.id === activeId) ?? COLOR_COLLECTIONS[0];
  const showingGradients = canGradient && activeId === GRADIENTS_PILL;

  const choose = (id: string) => {
    setActiveId(id);
    writeCollection(id);
  };

  const updateScrollState = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 2);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = stripRef.current;
    if (!el) return;
    const onScroll = () => updateScrollState();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onScroll) : null;
    ro?.observe(el);
    // Re-measure after pills render (e.g. when Gradients pill appears/disappears).
    const raf = requestAnimationFrame(onScroll);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      ro?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [updateScrollState, canGradient, activeId]);

  const scrollStrip = (dir: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(140, el.clientWidth * 0.6), behavior: 'smooth' });
  };

  const swatches: Swatch[] = buildCollectionSwatches(collection, target, surface);
  const adjustNote = collectionAdjusts(target);


  return (
    <div>
      <div className="flex items-end justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-[#6a7682]">
          <Layers size={11} className="text-[#6e56cf]" />
          Collections
        </div>
        <span className="text-[8.5px] text-[#8d99a5] truncate max-w-[52%] text-right">
          {showingGradients ? 'Gradients' : collection.hint}
        </span>
      </div>

      {/* One row, scrolled sideways: six moods is a row, not a grid. */}
      <div className="relative group/collections">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollStrip(-1)}
            aria-label="Scroll collections left"
            className="absolute left-0 top-1/2 z-10 flex h-7 w-5 -translate-y-1/2 items-center justify-center rounded-r-[7px] border border-l-0 border-[#d3c9f9] bg-white/95 text-accent-ink shadow-[2px_0_6px_rgba(28,44,58,0.10)] transition hover:bg-[#f4f2ff] cursor-pointer"
          >
            <ChevronLeft size={13} />
          </button>
        )}
        <div
          ref={stripRef}
          className="flex gap-1.5 overflow-x-auto pb-1 -mx-0.5 px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-smooth"
        >
          {COLOR_COLLECTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => choose(option.id)}
              aria-pressed={!showingGradients && option.id === collection.id}
              title={option.hint}
              className={`flex-shrink-0 min-h-[34px] px-2.5 rounded-full border text-[11px] font-semibold transition cursor-pointer active:scale-95 touch-manipulation ${
                !showingGradients && option.id === collection.id
                  ? 'bg-white border-[#6e56cf] text-[#5c4bb8] shadow-xs'
                  : 'bg-[#f1eff9] border-[#e2dcf7] text-[#4a5661]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <span className="flex -space-x-1" aria-hidden="true">
                  {option.colors.slice(0, 3).map((hex) => (
                    <span key={hex} className="w-2.5 h-2.5 rounded-full border border-white" style={{ background: hex }} />
                  ))}
                </span>
                {option.label}
              </span>
            </button>
          ))}
          {canGradient && (
            <button
              type="button"
              onClick={() => choose(GRADIENTS_PILL)}
              aria-pressed={showingGradients}
              title="Two-stop gradients, at the angle each was drawn at"
              className={`flex-shrink-0 min-h-[34px] px-2.5 rounded-full border text-[11px] font-semibold transition cursor-pointer active:scale-95 touch-manipulation ${
                showingGradients
                  ? 'bg-white border-[#6e56cf] text-[#5c4bb8] shadow-xs'
                  : 'bg-[#f1eff9] border-[#e2dcf7] text-[#4a5661]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #ec4899)' }}
                  aria-hidden="true"
                />
                Gradients
              </span>
            </button>
          )}
        </div>
        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollStrip(1)}
            aria-label="Scroll collections right"
            className="absolute right-0 top-1/2 z-10 flex h-7 w-5 -translate-y-1/2 items-center justify-center rounded-l-[7px] border border-r-0 border-[#d3c9f9] bg-white/95 text-accent-ink shadow-[-2px_0_6px_rgba(28,44,58,0.10)] transition hover:bg-[#f4f2ff] cursor-pointer"
          >
            <ChevronRight size={13} />
          </button>
        )}
      </div>

      {showingGradients ? (
        <div className="grid grid-cols-4 gap-2 mt-2">
          {GRADIENT_PRESETS.map((preset) => {
            const active = activeGradientId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onGradient(preset)}
                title={`${preset.name} — ${preset.category} · ${preset.angle}°`}
                aria-label={`Gradient ${preset.name}`}
                aria-pressed={active}
                className={`relative h-11 rounded-[12px] border transition cursor-pointer active:scale-95 touch-manipulation ${
                  active ? 'border-[#5c4bb8] ring-2 ring-[#d3c9f9]' : 'border-black/10'
                }`}
                style={{ background: gradientCss(preset) }}
              >
                {active && (
                  <Check
                    size={15}
                    strokeWidth={3}
                    className="absolute inset-0 m-auto text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
                  />
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mt-2">
            {swatches.map((swatch) => {
              const active = (value || '').toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={`${collection.id}-${swatch.hex}`}
                  type="button"
                  onClick={() => onPick(swatch.hex)}
                  title={[
                    swatch.hex.toUpperCase(),
                    `${collection.name} · ${collection.colors.find((c) => c.toLowerCase() === swatch.hex.toLowerCase())?.toUpperCase() ?? ''}`.trim(),
                    swatch.ratio ? `${formatRatio(swatch.ratio)} contrast` : null,
                    hintFor?.(swatch.hex),
                    swatch.adjusted ? (target === 'text' ? 'adjusted for AA' : 'adjusted to be seen') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  aria-label={`${collection.name} ${swatch.hex}`}
                  aria-pressed={active}
                  className={`relative w-10 h-10 rounded-[12px] border transition-transform cursor-pointer active:scale-90 touch-manipulation ${
                    active ? 'border-[#5c4bb8] ring-2 ring-[#d3c9f9]' : 'border-black/10'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                >
                  {active && (
                    <Check
                      size={16}
                      strokeWidth={3}
                      className="absolute inset-0 m-auto text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
                    />
                  )}
                  {!active && <Sparkle ratio={swatch.ratio} adjusted={swatch.adjusted} target={target} />}
                </button>
              );
            })}
          </div>
          {adjustNote && (
            <p className="text-[8.5px] text-[#8d99a5] mt-1.5 leading-snug">
              {target === 'text'
                ? `Nudged to 4.5:1 on ${surface.toUpperCase()} where a Pastel would be unreadable — the badge marks it.`
                : `Kept exactly as curated; the badge is its contrast on ${surface.toUpperCase()}.`}
            </p>
          )}
        </>
      )}
    </div>
  );
};
