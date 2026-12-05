import type { TextElement } from '../types/publisher';

/**
 * Conservative template typography growth.
 *
 * Estimate wrapped lines from the current font size and available width, then
 * use the text box's vertical capacity as a hard ceiling. This only enlarges
 * explicitly auto-sized template text; it never changes geometry or shrinks
 * authored type. Display roles get more room than body copy, while captions
 * and dense utility text remain untouched.
 */
export function growTextToUseAvailableSpace(
  text: TextElement,
  isHeadline = false,
): number {
  const value = String(text.text ?? '').trim();
  const current = Number(text.fontSize) || 0;
  if (!value || current < 8 || text.width < 48 || text.height < 20) return current;

  const identity = `${text.id} ${text.name ?? ''} `.toLowerCase();
  if (/(caption|footer|eyebrow|kicker|date|contact|meta|label|signature)/.test(identity)) {
    return current;
  }

  const isDisplay = isHeadline || /(title|headline|heading|hero|display)/.test(identity) || current >= 26;
  const isBody = !isDisplay && current <= 18;
  if (!isDisplay && !isBody) return current;

  const lineHeight = Math.max(1, Number(text.lineHeight) || 1.2);
  const charsPerLine = Math.max(1, Math.floor(text.width / (current * 0.52)));
  const lines = value.split(/\n/).reduce(
    (sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)),
    0,
  );
  const verticalCeiling = text.height / (lines * lineHeight);
  const growthCap = isDisplay ? 1.24 : 1.2;
  const target = Math.min(current * growthCap, verticalCeiling);
  return target >= current + 1 ? Math.round(target * 10) / 10 : current;
}
