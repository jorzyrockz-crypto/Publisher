/**
 * The variation tray's keyboard, and the rule that makes it safe.
 *
 * A row of thumbnails that answers Left and Right is a good thing to have. A row of thumbnails that steals Left and
 * Right from the prompt box is a bug that makes the studio feel broken — moving the caret in a sentence and watching
 * the preview change underneath you.
 *
 * So the handler is scoped twice:
 *
 *   1. it is attached to the tray, and only steps when focus is the tray or inside it;
 *   2. it refuses outright when the focused element is an input, a textarea, a select or contenteditable —
 *      including the six the studio owns (prompt, negative prompt, seed, Gemini key, library search, and the four
 *      palette swatches' colour inputs).
 */
import { useCallback, useRef, type KeyboardEvent } from 'react';

const NON_TEXT_INPUT_TYPES = new Set(['range', 'checkbox', 'radio', 'button', 'color', 'file']);

/**
 * True when the element takes text, and therefore owns its caret keys.
 *
 * A `<input type="range">` is an input but has no caret; Left and Right are *its* keys — the slider moves. Refusing
 * to step the tray for a slider is correct: whoever is dragging grain is not thinking about variations.
 */
export function ownsArrowKeys(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  if (tag === 'INPUT') {
    const type = (el as HTMLInputElement).type.toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(type);
  }
  return false;
}

export interface VariationTray {
  /** Attach to the tray container (give it `data-variation-tray` too, for the scoping test). */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  /** Ref for the tray root, so focus can be returned to it after a click. */
  trayRef: React.RefObject<HTMLDivElement | null>;
}

export function useVariationTray(
  count: number,
  selectedIndex: number,
  onSelect: (index: number) => void
): VariationTray {
  const trayRef = useRef<HTMLDivElement | null>(null);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (count <= 1) return;
      const active = typeof document !== 'undefined' ? document.activeElement : null;

      // Rule 2 first: anything that owns text owns its keys, wherever it sits.
      if (ownsArrowKeys(active)) return;

      // Rule 1: the event must have come from the tray or something inside it.
      const tray = trayRef.current;
      if (tray && active && !tray.contains(active)) return;

      let next = selectedIndex;
      if (event.key === 'ArrowLeft') next = Math.max(0, selectedIndex - 1);
      else if (event.key === 'ArrowRight') next = Math.min(count - 1, selectedIndex + 1);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = count - 1;
      else return;

      if (next === selectedIndex) return;
      event.preventDefault();
      onSelect(next);
      // Keep focus inside the tray so the next press steps again rather than falling back to the page.
      const buttons = tray?.querySelectorAll<HTMLButtonElement>('[data-variation-thumb]');
      buttons?.[next]?.focus({ preventScroll: true });
    },
    [count, selectedIndex, onSelect]
  );

  return { onKeyDown, trayRef };
}
