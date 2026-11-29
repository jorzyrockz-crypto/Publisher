import { useEffect, useRef, useState } from 'react';
import { loadRemotePack, releaseRemotePack, type RemotePack } from '../utils/remoteAssetCache';

export interface RemotePackState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  pack: RemotePack | null;
  error: string | null;
  progress: { done: number; total: number };
}

interface Loaded {
  url: string;
  pack: RemotePack | null;
  error: string | null;
}

const NO_PROGRESS = { done: 0, total: 0 };

/**
 * Load an external clipart pack at `manifestUrl`, once, and keep it for the life of the panel.
 *
 * The pack is cached in IndexedDB by `remoteAssetCache`, so a second visit resolves from disk with no
 * network. Object URLs are revoked when the URL changes and when the panel unmounts — each one pins
 * its blob in memory, and a 200-piece pack is a few megabytes of them.
 *
 * Status is *derived* from (url, result) rather than stored, so switching packs never renders last
 * pack's loading state for a frame.
 */
export function useRemoteClipartPack(manifestUrl: string | null | undefined): RemotePackState {
  const url = manifestUrl?.trim() || null;
  // Both of these are only ever written from async callbacks — never synchronously in the effect.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [progressState, setProgressState] = useState<{ url: string; done: number; total: number } | null>(
    null
  );
  const packRef = useRef<{ url: string; pack: RemotePack } | null>(null);

  useEffect(() => {
    if (!url) return;

    const controller = new AbortController();
    let alive = true;

    loadRemotePack(url, {
      signal: controller.signal,
      onProgress: (done, total) => {
        if (alive) setProgressState({ url, done, total });
      },
    })
      .then((pack) => {
        if (!alive) {
          releaseRemotePack(pack);
          return;
        }
        releaseRemotePack(packRef.current?.pack);
        packRef.current = { url, pack };
        setLoaded({ url, pack, error: null });
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setLoaded({ url, pack: null, error: error instanceof Error ? error.message : String(error) });
      });

    return () => {
      alive = false;
      controller.abort();
      if (packRef.current?.url === url) {
        releaseRemotePack(packRef.current.pack);
        packRef.current = null;
      }
    };
  }, [url]);

  const current = loaded && loaded.url === url ? loaded : null;
  const status: RemotePackState['status'] = !url
    ? 'idle'
    : !current
      ? 'loading'
      : current.error
        ? 'error'
        : 'ready';

  return {
    status,
    pack: current?.pack ?? null,
    error: current?.error ?? null,
    progress: progressState && progressState.url === url ? progressState : NO_PROGRESS,
  };
}

/** Where a pack URL comes from: the build's `VITE_CLIPART_PACK_URL`, or `?pack=` for a one-off look. */
export function remotePackUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromQuery = new URLSearchParams(window.location.search).get('pack');
    if (fromQuery) return fromQuery;
    const fromStorage = window.localStorage.getItem('studiopress.clipartPack');
    if (fromStorage) return fromStorage;
  } catch {
    // Blocked storage is not an error: fall through to the build-time value.
  }
  const fromEnv = import.meta.env?.VITE_CLIPART_PACK_URL;
  return typeof fromEnv === 'string' && fromEnv ? fromEnv : null;
}
