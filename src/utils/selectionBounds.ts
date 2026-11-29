import type { PublisherElement } from '../types/publisher';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The box around several selected elements, in paper coordinates.
 *
 * Rotation is deliberately ignored: this is the *group* frame, and a tilted headline inside it
 * should still not make the frame lean. Per-element selection boxes keep their own rotation.
 */
export function unionBounds(elements: PublisherElement[]): Bounds | null {
  const visible = elements.filter((el) => el.visible !== false);
  if (visible.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of visible) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  }
  return { x: minX, y: minY, width: Math.max(0, maxX - minX), height: Math.max(0, maxY - minY) };
}
