import { createContext, type Context } from 'react';
import type { PublisherContextType } from './PublisherContext';

/**
 * Dedicated context-instance module for PublisherContext.
 *
 * Keeping `createContext(...)` in its own zero-runtime-dependency module (and caching the
 * instance on `globalThis` across dev HMR reloads) guarantees that Vite HMR updates to
 * `templates.ts` or `PublisherContext.tsx` never allocate a second Context identity and
 * break mounted `PublisherProvider` / `usePublisher` consumers.
 */
const GLOBAL_KEY = '__studiopress_publisher_context__';
const globalStore = globalThis as unknown as Record<
  string,
  Context<PublisherContextType | null> | undefined
>;

export const PublisherContext: Context<PublisherContextType | null> =
  globalStore[GLOBAL_KEY] ??
  (globalStore[GLOBAL_KEY] = createContext<PublisherContextType | null>(null));
