import { useEffect, useRef } from 'react';
import type React from 'react';

/**
 * A wheel listener that is allowed to say `preventDefault()`.
 *
 * React 19 attaches `wheel`, `touchstart` and `touchmove` at the root **passively** — look for
 * `passiveBrowserEventsSupported` in react-dom, where those three names are special-cased to
 * `{ passive: true }`. A passive listener cannot cancel its event, so `e.preventDefault()` inside an
 * `onWheel` prop is a no-op: React swallows it and the browser does what it was going to do anyway.
 *
 * For a canvas that is exactly wrong. Ctrl/⌘ + wheel is the gesture a designer reaches for, and the
 * browser's answer to it is **page zoom** — which scales the entire shell: ribbon, rails, drawers, the
 * status bar, the artwork, all of it. The app's own zoom never got a look in, because the cancel that
 * was supposed to stop the browser did nothing.
 *
 * Adding the listener natively with `{ passive: false }` is the only way to own the gesture. React's
 * handler stays where it is (the two both run, and the native one runs first since it is on the node
 * itself rather than the root), so this only ever needs to cancel.
 */
export function useNonPassiveWheel(
  ref: React.RefObject<HTMLElement | null>,
  handler: (event: WheelEvent) => void
): void {
  // The handler closes over current zoom and refs; hand it through a ref so the listener is added once
  // rather than torn down and rebuilt on every render.
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  }, [handler]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const listener = (event: WheelEvent) => latest.current(event);
    node.addEventListener('wheel', listener, { passive: false });
    return () => node.removeEventListener('wheel', listener);
  }, [ref]);
}

/**
 * The same for touch, and for the same reason: React's `onTouchMove` is passive, so a pinch inside the
 * canvas cannot cancel the browser's own page zoom, and the two scale at once.
 */
export function useNonPassiveTouch(
  ref: React.RefObject<HTMLElement | null>,
  handlers: { onMove: (event: TouchEvent) => void }
): void {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const move = (event: TouchEvent) => latest.current.onMove(event);
    node.addEventListener('touchmove', move, { passive: false });
    return () => node.removeEventListener('touchmove', move);
  }, [ref]);
}
