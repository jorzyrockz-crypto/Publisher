import React, { useRef } from 'react';
import { FolderOpen, LayoutTemplate, Search, X } from 'lucide-react';
import { TEMPLATES } from '../../constants/templates';
import { HomeShortcuts } from './HomeShortcuts';
import { HomeWhatsNewBanner } from './HomeWhatsNewBanner';

export type HomeViewMode = 'designs' | 'templates';

/**
 * The top of Home: release news, the question, the Canva-style "Your designs | Templates"
 * toggle, the unified search scoped to that toggle, and the six formats people start from.
 *
 * The search stays mounted across tab switches so focus is never lost and the hero does not
 * jump vertically. `<HomeWhatsNewBanner />` stays above the `<h1>` (enforced by check:home).
 */
export const HomeHero: React.FC<{
  mode: HomeViewMode;
  onModeChange: (mode: HomeViewMode) => void;
  query: string;
  onQueryChange: (query: string) => void;
  resultCount: number;
}> = ({ mode, onModeChange, query, onQueryChange, resultCount }) => {
  const designsTabRef = useRef<HTMLButtonElement>(null);
  const templatesTabRef = useRef<HTMLButtonElement>(null);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next: HomeViewMode = mode === 'designs' ? 'templates' : 'designs';
      onModeChange(next);
      (next === 'designs' ? designsTabRef : templatesTabRef).current?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      onModeChange('designs');
      designsTabRef.current?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      onModeChange('templates');
      templatesTabRef.current?.focus();
    }
  };

  const searchPlaceholder =
    mode === 'designs'
      ? 'Search your designs and open tabs...'
      : `Search ${TEMPLATES.length} templates, tarpapel, reading corner, collages...`;

  const searchLabel = mode === 'designs' ? 'Search your designs' : 'Search templates';

  const statusText = query
    ? mode === 'designs'
      ? `${resultCount} design${resultCount === 1 ? '' : 's'} match “${query}”`
      : `${resultCount} template${resultCount === 1 ? '' : 's'} match “${query}”`
    : '';

  return (
    <section className="pt-1 text-center">
      <div className="mb-6 text-left">
        <HomeWhatsNewBanner />
      </div>

      <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink sm:text-3xl">
        What will you design today?
      </h1>

      {/* Accessible segmented pill toggle: Your designs | Templates */}
      <div
        role="tablist"
        aria-label="Home view"
        aria-orientation="horizontal"
        className="home-glass mx-auto mt-4 inline-flex items-center gap-1 rounded-full border p-1"
      >
        <button
          ref={designsTabRef}
          id="home-tab-designs"
          type="button"
          role="tab"
          aria-selected={mode === 'designs'}
          aria-controls="home-content-panel"
          tabIndex={mode === 'designs' ? 0 : -1}
          onClick={() => onModeChange('designs')}
          onKeyDown={handleTabKeyDown}
          className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-meta font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-focus/50 ${
            mode === 'designs'
              ? 'bg-surface text-ink shadow-sm'
              : 'text-ink-body hover:text-ink'
          }`}
        >
          <FolderOpen size={14} className={mode === 'designs' ? 'text-accent-ink' : ''} />
          Your designs
        </button>
        <button
          ref={templatesTabRef}
          id="home-tab-templates"
          type="button"
          role="tab"
          aria-selected={mode === 'templates'}
          aria-controls="home-content-panel"
          tabIndex={mode === 'templates' ? 0 : -1}
          onClick={() => onModeChange('templates')}
          onKeyDown={handleTabKeyDown}
          className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-meta font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-focus/50 ${
            mode === 'templates'
              ? 'bg-surface text-ink shadow-sm'
              : 'text-ink-body hover:text-ink'
          }`}
        >
          <LayoutTemplate size={14} className={mode === 'templates' ? 'text-accent-ink' : ''} />
          Templates
        </button>
      </div>

      <div className="mx-auto mt-3.5 w-full max-w-2xl">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchLabel}
            className="home-glass home-glass-strong w-full rounded-full border py-2.5 pl-11 pr-10 text-body text-ink outline-none transition-shadow placeholder:text-ink-muted focus:border-accent-focus focus:ring-2 focus:ring-accent-focus/25 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {statusText}
        </p>
      </div>

      <HomeShortcuts />
    </section>
  );
};
