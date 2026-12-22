import type { TextElement } from '../types/publisher';
import { growPatchToHold, textBoxContentHeight } from './textBoxGrowth';

/** Drag context handed over by the selection box (structurally typed). */
export interface TextResizeMeta {
  handle: string;
  startWidth: number;
  startHeight: number;
  startFontSize?: number;
}

/**
 * One resize rule for every handle:
 *
 * - corner handles scale the type proportionally with the frame;
 * - side handles change the measure and reflow the words;
 * - vertical handles change the requested frame height, but cannot cut off
 *   content at the chosen type size;
 * - the frame never silently enables shrink-to-fit. That remains an explicit
 *   user setting in the Text panel.
 *
 * autoSizeText === false opts an element back into plain frame resizing.
 */
export function resizeTextBox(
  el: TextElement,
  box: { x: number; y: number; width: number; height: number },
  meta?: TextResizeMeta
): Partial<TextElement> {
  const { x, y, width, height } = box;
  if (el.autoSizeText === false) return { x, y, width, height };

  const handle = meta?.handle ?? '';
  const isCorner = handle.length === 2;
  let next: TextElement = { ...el, x, y, width, height };

  if (isCorner && meta && meta.startWidth > 0 && meta.startHeight > 0) {
    const wScale = width / meta.startWidth;
    const hScale = height / meta.startHeight;
    const scale = Math.abs(wScale - 1) >= Math.abs(hScale - 1) ? wScale : hScale;
    const startSize = meta.startFontSize ?? el.fontSize;
    const fontSize = Math.min(400, Math.max(6, Math.round(startSize * scale * 10) / 10));
    next = { ...next, fontSize };
  }

  // Shrink-to-fit is an explicit user choice. Resizing must not turn it on
  // behind the user's back, but it should continue to work when already on.
  if (el.autoFit === 'shrink') return next;

  // Measure at the chosen type size. This applies to side, corner and vertical
  // handles alike: no manual resize may leave words clipped.
  const needed = textBoxContentHeight({ ...next, height: Math.max(height, 100000) });
  const finalHeight = Math.max(height, needed);
  const grown = growPatchToHold(next, finalHeight);
  return { ...grown, x, width, height: finalHeight, ...(isCorner ? { fontSize: next.fontSize } : {}) };
}
