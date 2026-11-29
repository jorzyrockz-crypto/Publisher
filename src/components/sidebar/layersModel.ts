import { useMemo } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import type { PublisherElement } from '../../types/publisher';

/**
 * The layer list's data — kept apart from its rendering so both the list and its trigger can ask
 * "which layers is the panel about?" without either importing the other, and so the file that
 * renders stays a file that only exports a component.
 */

export function getLayerLabel(el: PublisherElement): string {
  if (el.name) return el.name;
  switch (el.type) {
    case 'text':
      return el.text.slice(0, 22) || 'Text box';
    case 'shape':
      return el.label || `Shape (${el.shapeType})`;
    case 'image':
      return 'Picture';
    case 'table':
      return `Table (${el.rows}×${el.cols})`;
    case 'accent':
      return el.title || `Block (${el.accentType})`;
    case 'line':
      return 'Divider line';
    case 'qr':
      return `QR: ${el.value.slice(0, 14)}`;
    default:
      return 'Connector';
  }
}

/** The elements the panel is about: the active page, or the master page while editing one. */
export function useCurrentLayers(): PublisherElement[] {
  const { activePage, isEditingMaster, masterPages, activeMasterId } = usePublisher();
  return useMemo(() => {
    const elements = isEditingMaster
      ? masterPages.find((m) => m.id === activeMasterId)?.elements || masterPages[0]?.elements || []
      : activePage.elements;
    return [...elements].sort((a, b) => b.zIndex - a.zIndex);
  }, [activePage.elements, isEditingMaster, masterPages, activeMasterId]);
}

