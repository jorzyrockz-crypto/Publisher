/**
 * Explore ideas — the studio's first screen.
 *
 * A curated prompt library was the right idea in the wrong shape: 28 cards of prose in a 3-column strip said "read
 * me" when the thing a teacher wants to do is look. Every entry already describes a picture, so every entry here is
 * a picture, taken from artwork the app already ships (see `promptLibraryArt.ts`). One card is deliberately text — the
 * reference design has one, and it is where the studio explains itself without a modal-on-top-of-a-modal.
 *
 * Masonry is CSS multi-column with `break-inside: avoid`. No measuring, no layout shift, and it behaves under the
 * shell's `zoom` because the browser does the arithmetic.
 *
 * The pictures are left at their own aspect ratio rather than cropped to a grid: a backdrop is wide, a sticker is
 * square, and forcing them all to 3:4 would turn half the shelf into a letterbox of somebody else's composition. That
 * is also what makes the columns worth having.
 *
 * ── sharpness ───────────────────────────────────────────────────────────────────────────────────────────────────
 *
 * Two things were making these look worse than the artwork behind them, and both were arithmetic rather than taste:
 *
 *   1. **The source was too small.** The kit thumbs were 160 px on the long edge, cut for the sidebar's ~96 px tiles.
 *      A four-column card in the studio's 1152 px card is ~267 px, and a three-column one at `md` is ~324 px — so
 *      every idea was drawn at 1.7× at best, and 3.4× on a retina screen. No amount of CSS sharpens an upscale. The
 *      thumbs are now 400 px (`npm run packs:thumbs`), which is 1.2× the largest card.
 *   2. **Then they were cropped and stretched.** `max-h-[280px] w-full object-cover` asked each picture to fill a
 *      267–324 px wide box from a 160 px-tall source, so the browser stretched it horizontally, and `cover` then threw
 *      away everything outside a 280 px band. The picture is now drawn at its own width, `h-auto`, with `w-full` and
 *      nothing to crop: a wide backdrop stays wide, a sticker stays whole, and the only scaling left is downwards.
 *
 * There is deliberately no height cap. A `max-h` here was tried and removed: at a two-column layout the reading-nook
 * backdrop is ~735 px tall, and any cap small enough to fit the scroll area cropped away exactly the cushions and rug
 * the card is named after. Masonry columns are *supposed* to contain pictures of different heights — the scroll area
 * scrolls, and the dock's clearance is already reserved as bottom padding — so the honest thing is to draw the whole
 * picture and let the column be as tall as it is.
 *
 * `decoding="async"` is on every card because a masonry column paints in document order, and a synchronous decode of
 * the fourth-column image blocks the first three from appearing.
 */
import React, { useMemo, useState } from 'react';
import { Search, Copy, Check } from 'lucide-react';
import {
  PROMPT_CATEGORIES,
  PROMPT_LIBRARY,
  matchesPromptQuery,
  type PromptCategory,
  type PromptLibraryEntry,
} from '../../../constants/promptLibrary';
import { IDEA_ART } from '../../../constants/promptLibraryArt';
import { ideaThumbUrl } from '../../../utils/ideaArt';

export interface IdeaGalleryProps {
  /** The studio's own pitch, rendered as the pinned notebook card. */
  onUsePrompt: (entry: PromptLibraryEntry) => void;
  /** Ids that have been loaded before, so a card can say "in the box". */
  activePrompt: string;
  feedback: { id: string; text: string } | null;
}

export const IdeaGallery: React.FC<IdeaGalleryProps> = ({ onUsePrompt, activePrompt, feedback }) => {
  const [category, setCategory] = useState<PromptCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  /** Thumbnails that failed to load, so their card falls back to the notebook style instead of a broken box. */
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  const visible = useMemo(
    () =>
      PROMPT_LIBRARY.filter(
        (entry) =>
          (category === 'all' || entry.category === category) && matchesPromptQuery(entry, query)
      ),
    [category, query]
  );

  /**
   * Broken-image state is keyed by entry id and persists across filters on purpose: a 404 is a property of the file,
   * not of the current search, so re-showing a card must not re-fetch a URL that already failed.
   */

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Filters: one quiet row. The category chips are the only chrome; search is a field, not a panel. */}
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <div className="relative">
          <Search
            size={12}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ideas…"
            aria-label="Search prompt ideas"
            className="w-44 rounded-full border border-line bg-surface py-1 pl-7 pr-3 text-meta text-ink outline-none placeholder:text-ink-placeholder focus:border-accent-focus"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {PROMPT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              aria-pressed={category === cat.id}
              className={`rounded-full px-2.5 py-1 text-2xs font-semibold transition-colors cursor-pointer ${
                category === cat.id
                  ? 'bg-accent text-white'
                  : 'bg-line-soft text-ink-muted hover:text-ink'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-2xs font-semibold text-ink-faint">
          {visible.length} of {PROMPT_LIBRARY.length}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {visible.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <p className="text-meta font-semibold text-ink-body">No ideas match that</p>
            <p className="mt-0.5 text-2xs text-ink-muted">
              Try a category, or a shorter word like “star” or “award”.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
              className="mt-2 rounded-full border border-accent-line bg-accent-soft px-2.5 py-1 text-2xs font-semibold text-accent-ink cursor-pointer"
            >
              Show all ideas
            </button>
          </div>
        ) : (
          <div
            data-idea-gallery
            className="columns-2 gap-3.5 md:columns-3 lg:columns-4 [column-fill:balance]"
          >
            {visible.map((entry) => {
              const art = IDEA_ART[entry.id];
              const src = art ? ideaThumbUrl(art) : null;
              const showNotebook = !src || broken[entry.id];
              const loaded = feedback?.id === entry.id;
              const active = activePrompt.trim() === entry.prompt.trim();
              /**
               * The notebook card is a fallback, not a habit: a picture takes the tile whenever the file is there, and
               * the prose version appears only for an idea whose thumbnail is missing. `promptLibraryArt` is checked
               * against the disk by `check:ai-studio`, so in a shipped build this branch is the 404 path alone.
               */
              const asNote = showNotebook;

              return (
                <div key={entry.id} className="mb-3.5 break-inside-avoid">
                  <IdeaCard
                    entry={entry}
                    src={asNote ? null : src}
                    alt={art?.alt ?? entry.title}
                    active={active}
                    loaded={loaded ? feedback?.text ?? null : null}
                    onUse={() => onUsePrompt(entry)}
                    onImageError={() => setBroken((b) => ({ ...b, [entry.id]: true }))}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ── the card ───────────────────────────────────────────────────────────────────────────── */

const IdeaCard: React.FC<{
  entry: PromptLibraryEntry;
  src: string | null;
  alt: string;
  active: boolean;
  loaded: string | null;
  onUse: () => void;
  onImageError: () => void;
}> = ({ entry, src, alt, active, loaded, onUse, onImageError }) => (
  <div
    className={`group overflow-hidden rounded-[var(--radius-feature)] border transition-all hover:-translate-y-0.5 hover:border-accent-line hover:shadow-elevated ${
      src ? 'bg-surface-sunken' : 'bg-surface-sunken/70'
    } ${active ? 'border-accent-line' : 'border-line-soft'}`}
  >
    <button type="button" onClick={onUse} className="block w-full text-left cursor-pointer">
      {src ? (
        <span className="relative block bg-surface-sunken">
          {/*
            `w-full h-auto`, and no `object-fit` at all — there is nothing to fit, because the box takes the picture's
            own ratio. The intrinsic `width`/`height` are the *reserve* box the browser lays out before the bytes land,
            so the column does not jump when they arrive; they are not the drawn size, and `h-auto` lets the real
            ratio win. `w-full` with a 400 px source in a 268–549 px card means the only scaling left is downwards,
            which is the direction that stays sharp.
          */}
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            width={400}
            height={400}
            className="block h-auto w-full"
            onError={onImageError}
          />
          {/* The label rides on the picture; it is the hover affordance, so it is not always-on chrome. */}
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-[#0b1a2a]/70 to-transparent px-2.5 pb-1.5 pt-6 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <span className="text-2xs font-semibold text-white">Use prompt</span>
            {loaded && (
              <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[9px] font-bold text-accent-ink">
                {loaded}
              </span>
            )}
          </span>
        </span>
      ) : (
        /* The notebook card: the reference's one text tile, and the fallback when artwork is missing. */
        <span className="block px-3.5 py-3.5">
          <span className="block text-2xs font-semibold uppercase tracking-wider text-ink-muted">
            {entry.category === 'stickers' ? 'Sticker' : 'Idea'}
          </span>
          <span className="mt-1 block text-body leading-snug text-ink-body">
            {firstSentences(entry.prompt, 3)}
          </span>
          <span className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2">
            <span className="text-meta font-medium text-accent-ink">Edit prompt</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-line-soft bg-surface text-ink-muted">
              {loaded ? <Check size={10} /> : <Copy size={10} />}
            </span>
          </span>
        </span>
      )}
    </button>
    {src && (
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
        <span className="truncate text-2xs font-medium text-ink-body" title={entry.title}>
          {entry.title}
        </span>
        {active ? (
          <span className="shrink-0 rounded-full bg-line-soft px-1.5 py-0.5 text-[9px] font-bold text-ink-muted">
            In the box
          </span>
        ) : loaded ? (
          <span className="shrink-0 rounded-full border border-accent-line bg-accent-soft px-1.5 py-0.5 text-[9px] font-bold text-accent-ink">
            {loaded}
          </span>
        ) : (
          <Copy size={10} className="shrink-0 text-ink-faint" aria-hidden />
        )}
      </div>
    )}
  </div>
);

/**
 * The first few sentences of a prompt, so the text card is a readable snippet rather than three lines of comma-separated
 * clause. Cutting on the comma would read as clipped; cutting on the stop reads as a thought.
 */
function firstSentences(prompt: string, count: number): string {
  const sentences = prompt.split(/(?<=\.)\s+/);
  if (sentences.length === 0) return prompt;
  const head = sentences.slice(0, count).join(' ');
  return head.length < prompt.length ? `${head.replace(/[.\s]+$/, '')}…` : head;
}
