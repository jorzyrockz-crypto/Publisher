import {
  MAX_ELEMENTS,
  MAX_PAGES,
  NODES_PER_ELEMENT,
  NODES_PER_PAGE,
} from '../constants/documentBudget';
import type { DocumentProject } from '../types/publisher';

export interface PageBudget {
  pages: number;
  elements: number;
  /** False when another page would push the document past its caps. */
  canAddPage: boolean;
  /** Why it cannot, phrased for a tooltip. Undefined while the document has room. */
  blockedBy?: string;
}

const countElements = (project: DocumentProject): number =>
  project.pages.reduce((total, page) => total + (page.elements?.length ?? 0), 0);

/**
 * The document's weight against its caps, so the UI can say "no" *before* the pasteboard has to.
 * Duplicating a page adds its elements too, which is why this is a function of the project and not a
 * page count check at the call site.
 */
export function pageBudget(project: DocumentProject): PageBudget {
  const pages = project.pages.length;
  const elements = countElements(project);

  if (pages >= MAX_PAGES) {
    return { pages, elements, canAddPage: false, blockedBy: `A document holds up to ${MAX_PAGES} pages` };
  }
  if (elements >= MAX_ELEMENTS) {
    return {
      pages,
      elements,
      canAddPage: false,
      blockedBy: `This document is at its ${MAX_ELEMENTS.toLocaleString()} element budget`,
    };
  }
  return { pages, elements, canAddPage: true };
}

/** What the document would cost to paint, in DOM nodes, using the measured averages. */
export const estimateNodes = (pages: number, elements: number): number =>
  pages * NODES_PER_PAGE + elements * NODES_PER_ELEMENT;
