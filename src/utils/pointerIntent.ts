import { CANVAS_CHROME } from '../constants/canvasChrome';

/**
 * A press that stays put is a click; a press that travels is a drag.
 *
 * The canvas needs this because a selected text box has two meanings under the same pointer: click it
 * and you are typing, drag it and you are moving. Deciding on mousedown, as this used to, meant the
 * second meaning was unreachable — a headline could only be moved by its border, which at fit-zoom is
 * a few pixels of hairline. Deciding on movement costs four screen pixels and gives the box back its
 * body.
 *
 * The threshold is in *screen* pixels: `clientX/Y` are already screen space, so a slow, precise drag
 * at 400 % behaves like a slow, precise drag at 30 %.
 */
export function dragOrClick(
  press: { clientX: number; clientY: number },
  handlers: { onDrag: () => void; onClick: () => void },
  threshold: number = CANVAS_CHROME.dragThreshold
): () => void {
  const startX = press.clientX;
  const startY = press.clientY;
  let settled = false;

  const stop = () => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
  };

  function move(event: MouseEvent) {
    if (settled) return;
    const travelled = Math.hypot(event.clientX - startX, event.clientY - startY);
    if (travelled < threshold) return;
    settled = true;
    stop();
    handlers.onDrag();
  }

  function up() {
    if (settled) return;
    settled = true;
    stop();
    handlers.onClick();
  }

  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);

  return () => {
    if (settled) return;
    settled = true;
    stop();
  };
}
