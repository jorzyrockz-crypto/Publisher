import type { PublisherElement } from '../types/publisher';

export interface DragStartPosition {
  id: string;
  startX: number;
  startY: number;
  width: number;
  height: number;
}

/**
 * Snapshot only the elements a mouse drag is allowed to move. Selection may include locked items
 * so they can still be unlocked, but neither selection nor group membership may override a lock.
 */
export function collectDragStartPositions(
  pool: PublisherElement[],
  selectedElementIds: string[],
  pressedElement: PublisherElement
): DragStartPosition[] {
  if (pressedElement.locked) return [];
  const selected = new Set(selectedElementIds);
  return pool
    .filter(
      (element) =>
        !element.locked &&
        (selected.has(element.id) ||
          element.id === pressedElement.id ||
          (pressedElement.groupId && element.groupId === pressedElement.groupId))
    )
    .map((element) => ({
      id: element.id,
      startX: element.x,
      startY: element.y,
      width: element.width,
      height: element.height,
    }));
}
