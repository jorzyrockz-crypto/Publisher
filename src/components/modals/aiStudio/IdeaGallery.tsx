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
 */
import React, { useMemo, useState } from 'react';
import { Search, BookOpen } from 'lucide-react';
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
            className="w-44 rounded-full border border-line bg-surface pl-7 pr-3 py-1 text-meta text-ink outline-none focus:border-accent-focus"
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
            className="columns-2 gap-3 md:columns-3 xl:columns-4 [column-fill:balance]"
          >
            {visible.map((entry) => {
              const art = IDEA_ART[entry.id];
              const src = art ? ideaThumbUrl(art) : null;
              const showNotebook = !src || broken[entry.id];
              const loaded = feedback?.id === entry.id;
              const active = activePrompt.trim() === entry.prompt.trim();

              return (
                <div key={entry.id} className="mb-3 break-inside-avoid">
                  <IdeaCard
                    entry={entry}
                    src={showNotebook ? null : src}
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
    className={`group overflow-hidden rounded-[12px] border bg-surface transition-shadow hover:shadow-[0_8px_28px_rgba(28,44,58,0.10)] ${
      active ? 'border-accent-focus' : 'border-line'
    }`}
  >
    <button type="button" onClick={onUse} className="block w-full text-left cursor-pointer">
      {src ? (
        <span className="relative block bg-surface-sunken">
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            width={240}
            height={320}
            className="block w-full object-cover"
            onError={onImageError}
          />
          {/* The label rides on the picture; it is the hover affordance, so it is not always-on chrome. */}
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-[#0b1a2a]/70 to-transparent px-2.5 pb-1.5 pt-6 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <span className="text-2xs font-semibold text-white">Use prompt</span>
            {loaded && (
              <span className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                {loaded}
              </span>
            )}
          </span>
        </span>
      ) : (
        /* The notebook card: the reference's one text tile, and the fallback when artwork is missing. */
        <span className="block bg-surface-sunken px-3 py-2.5">
          <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-ink-faint">
            Idea
          </span>
          <span className="mt-1 block text-body leading-snug text-ink-body">{entry.title}</span>
          <span className="mt-2 block border-t border-line pt-1.5 text-2xs font-semibold text-accent-ink">
            Edit prompt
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
          <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
            {loaded}
          </span>
        ) : (
          <BookOpen size={10} className="shrink-0 text-ink-faint" aria-hidden />
        )}
      </div>
    )}
  </div>
);
