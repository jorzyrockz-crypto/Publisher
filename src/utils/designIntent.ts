import type { Page, TextElement } from '../types/publisher';

export type PagePurpose =
  | 'certificate'
  | 'formal-document'
  | 'event-poster'
  | 'editorial'
  | 'product'
  | 'general';

/**
 * Infer the document's job before proposing a visual treatment.
 * Strong document-specific language wins over broad mood words such as "school" or "playful".
 */
export function classifyPagePurpose(page: Page): PagePurpose {
  const text = page.elements
    .filter((element): element is TextElement => element.type === 'text')
    .map((element) => element.text || '')
    .join(' ')
    .toLowerCase();
  const names = page.elements.map((element) => element.name || '').join(' ').toLowerCase();
  const content = `${page.name || ''} ${names} ${text}`;
  const hasSignatureLines = page.elements.filter((element) => element.type === 'line').length >= 2;
  const hasSeal = page.elements.some((element) =>
    element.type === 'image' && (element.isSticker || /seal|logo|emblem/i.test(element.name || ''))
  );
  const certificateLanguage =
    /\b(certificate|certification|diploma|award|recognition|honou?r roll|academic excellence|completion)\b/.test(content);
  const recipientLanguage = /\b(is hereby|is proudly|presented to|awarded to|conferred upon|in recognition of)\b/.test(text);

  if (certificateLanguage || (recipientLanguage && (hasSignatureLines || hasSeal))) return 'certificate';
  if (/\b(report|minutes|memorandum|memo|policy|notice|form|application|assessment|record|agenda)\b/.test(content)) return 'formal-document';
  if (/\b(event|festival|fiesta|concert|celebration|launch|program|invitation|poster)\b/.test(content)) return 'event-poster';
  if (/\b(article|editorial|magazine|newsletter|feature|interview|profile|story)\b/.test(content)) return 'editorial';
  if (/\b(product|catalog|catalogue|menu|pricing|portfolio|dashboard|app)\b/.test(content)) return 'product';
  return 'general';
}
