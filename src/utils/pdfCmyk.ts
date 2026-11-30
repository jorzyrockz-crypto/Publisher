import { printTargetDpi, pxPerInchFor } from './printSize';
import { CMYK_MAX_PIXELS, tacLimitFor } from './cmyk';
import type { Page } from '../types/publisher';

/**
 * A CMYK PDF, written here rather than drawn by jsPDF.
 *
 * jsPDF composes PDFs out of RGB images and RGB operators, and "convert to CMYK" is not one of its options. But
 * PDF itself has carried CMYK since 1.0 — an image XObject with `/ColorSpace /DeviceCMYK` is four 8-bit plates
 * per pixel — so the honest way to produce one is to convert the pixels and write the file, which is what this
 * module does. The result is a flattened PDF containing untagged DeviceCMYK image data. It is not ICC-managed, does not carry
 * an output intent, and requires the receiving shop to confirm its RIP's DeviceCMYK interpretation.
 *
 * The file is deliberately small in structure (catalogue, pages, one image per page, one content stream) and
 * every byte offset is computed, never guessed — `npm run check:cmyk` re-parses the xref and fails if an offset
 * does not land on its object.
 */

export interface CmykPdfPage {
  /** Media box, in points. */
  widthPt: number;
  heightPt: number;
  /** Pixels in the image, and where it sits on the sheet. */
  width: number;
  height: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  /** Row-major CMYK plate bytes; raw only when `deflated` is false, otherwise zlib-compressed. */
  data: Uint8Array;
  /** False for raw plate bytes; true or omitted for zlib-compressed data (PDF FlateDecode). */
  deflated?: boolean;
  /** Vector crop marks, in points: `[x1, y1, x2, y2]` pairs. */
  marks?: number[][];
}

const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

/** PDF Info strings use UTF-16BE hex form so user titles remain valid with Unicode and control characters. */
function pdfInfoString(value: string): string {
  const normalized = value.normalize('NFC');
  const bytes = new Uint8Array(2 + normalized.length * 2);
  bytes[0] = 0xfe;
  bytes[1] = 0xff;
  for (let index = 0; index < normalized.length; index += 1) {
    const code = normalized.charCodeAt(index);
    bytes[2 + index * 2] = code >> 8;
    bytes[3 + index * 2] = code & 0xff;
  }
  return `<${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}>`;
}

/** Assemble the PDF as reusable byte chunks. Pure: same input, same bytes, no browser APIs. */
export function buildCmykPdfParts(
  pages: CmykPdfPage[],
  meta: { title?: string; creator?: string; outputIccProfile?: Uint8Array } = {}
): Uint8Array[] {
  if (pages.length === 0) throw new Error('A PDF needs at least one page');

  pages.forEach((page, index) => {
    const dimensionsAreValid =
      Number.isInteger(page.width) &&
      page.width > 0 &&
      Number.isInteger(page.height) &&
      page.height > 0 &&
      Number.isFinite(page.widthPt) &&
      page.widthPt > 0 &&
      Number.isFinite(page.heightPt) &&
      page.heightPt > 0 &&
      Number.isFinite(page.drawX) &&
      Number.isFinite(page.drawY) &&
      Number.isFinite(page.drawWidth) &&
      page.drawWidth > 0 &&
      Number.isFinite(page.drawHeight) &&
      page.drawHeight > 0;
    if (!dimensionsAreValid) {
      throw new Error(`CMYK PDF page ${index + 1} has invalid dimensions`);
    }
    if (!(page.data instanceof Uint8Array) || page.data.length === 0) {
      throw new Error(`CMYK PDF page ${index + 1} has no image data`);
    }
    if (
      page.marks &&
      (!Array.isArray(page.marks) ||
        page.marks.some(
          (mark) =>
            !Array.isArray(mark) ||
            mark.length !== 4 ||
            mark.some(
              (coordinate, coordinateIndex) =>
                !Number.isFinite(coordinate) ||
                coordinate < 0 ||
                coordinate > (coordinateIndex % 2 === 0 ? page.widthPt : page.heightPt)
            )
        ))
    ) {
      throw new Error(`CMYK PDF page ${index + 1} has invalid crop-mark coordinates`);
    }
    if (page.deflated === false && page.data.length !== page.width * page.height * 4) {
      throw new Error(`CMYK PDF page ${index + 1} image data does not match its dimensions`);
    }
  });

  const chunks: Uint8Array[] = [];
  let length = 0;
  const offsets: number[] = [];
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === 'string' ? encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (num: number, body: string) => {
    offsets[num] = length;
    push(`${num} 0 obj\n${body}\nendobj\n`);
  };

  if (meta.outputIccProfile && meta.outputIccProfile.length < 132) {
    throw new Error('The assigned CMYK ICC output profile is incomplete. Re-import the profile and try again.');
  }
  // 1 catalogue, 2 page tree, then (page, contents, image) per sheet, then optional ICC/output intent and info.
  const profileNum = meta.outputIccProfile ? 3 + pages.length * 3 : 0;
  const intentNum = meta.outputIccProfile ? profileNum + 1 : 0;
  const infoNum = 3 + pages.length * 3 + (meta.outputIccProfile ? 2 : 0);
  const pageObjNum = (index: number) => 3 + index * 3;

  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  object(1, `<< /Type /Catalog /Pages 2 0 R${meta.outputIccProfile ? ` /OutputIntents [${intentNum} 0 R]` : ''} >>`);
  object(
    2,
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObjNum(i)} 0 R`).join(' ')}] /Count ${pages.length} >>`
  );

  pages.forEach((page, index) => {
    const pageNum = pageObjNum(index);
    const contentNum = pageNum + 1;
    const imageNum = pageNum + 2;

    // Artwork first, then crop marks: the image may include bleed beyond trim, so marks must sit on top.
    const markOps =
      page.marks && page.marks.length > 0
        ? `q 0 0 0 1 K 0.5 w ${page.marks
            .map(([x1, y1, x2, y2]) => `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`)
            .join(' ')} Q\n`
        : '';
    const imageOps = `q ${page.drawWidth.toFixed(3)} 0 0 ${page.drawHeight.toFixed(3)} ${page.drawX.toFixed(3)} ${page.drawY.toFixed(3)} cm /Im0 Do Q\n`;
    const content = `${imageOps}${markOps}`;
    const contentBytes = encode(content);

    object(
      pageNum,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.widthPt.toFixed(3)} ${page.heightPt.toFixed(3)}] /Resources << /XObject << /Im0 ${imageNum} 0 R >> >> /Contents ${contentNum} 0 R >>`
    );
    // The content stream carries bytes, not a string body, so it is written directly rather than via `object`.
    offsets[contentNum] = length;
    push(`${contentNum} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    push(contentBytes);
    push('\nendstream\nendobj\n');

    const filter = page.deflated === false ? '' : ' /Filter /FlateDecode';
    const colorSpace = meta.outputIccProfile ? `[/ICCBased ${profileNum} 0 R]` : '/DeviceCMYK';
    offsets[imageNum] = length;
    push(
      `${imageNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace ${colorSpace} /BitsPerComponent 8${filter} /Length ${page.data.length} >>\nstream\n`
    );
    push(page.data);
    push('\nendstream\nendobj\n');
  });

  if (meta.outputIccProfile) {
    offsets[profileNum] = length;
    push(`${profileNum} 0 obj\\n<< /N 4 /Alternate /DeviceCMYK /Length ${meta.outputIccProfile.length} >>\\nstream\\n`);
    push(meta.outputIccProfile);
    push('\\nendstream\\nendobj\\n');
    object(intentNum, `<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (Assigned CMYK ICC profile) /Info (StudioPress assigned CMYK output profile) /DestOutputProfile ${profileNum} 0 R >>`);
  }

  object(
    infoNum,
    `<< /Title ${pdfInfoString(meta.title ?? 'StudioPress document')} /Producer ${pdfInfoString(
      meta.creator ?? 'StudioPress'
    )} >>`
  );

  const size = infoNum + 1;
  const xrefOffset = length;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let num = 1; num < size; num += 1) {
    const offset = offsets[num] ?? 0;
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  push(xref);
  push(`trailer\n<< /Size ${size} /Root 1 0 R /Info ${infoNum} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return chunks;
}

/** Assemble a contiguous byte array for tests and callers that explicitly need one. */
export function buildCmykPdf(
  pages: CmykPdfPage[],
  meta: { title?: string; creator?: string; outputIccProfile?: Uint8Array } = {}
): Uint8Array {
  const chunks = buildCmykPdfParts(pages, meta);
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(length);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

/** How much the exporter may over-sample: the print target, inside a canvas budget. */
export function cmykRenderScale(page: Page, bleedIn = 0): number {
  const ppi = pxPerInchFor(page);
  const safeBleedIn = Number.isFinite(bleedIn) ? Math.max(0, bleedIn) : 0;
  const bleedDesignPx = safeBleedIn * ppi;
  // CMYK export targets 300 dpi on paper; banners use the size-based 150/100 dpi print target.
  const targetDpi = ppi < 96 ? printTargetDpi(page) : 300;
  const target = targetDpi / ppi;

  // The renderer rounds the page dimensions, then bleed adds separately rounded pixels on each edge.
  // Fit against those exact integer dimensions; a continuous-area estimate can exceed the cap by
  // a few pixels after rounding, especially on wide-format pages.
  const fits = (scale: number): boolean => {
    const width = Math.round(page.width * scale) + Math.round(bleedDesignPx * scale) * 2;
    const height = Math.round(page.height * scale) + Math.round(bleedDesignPx * scale) * 2;
    return Number.isFinite(width * height) && width * height <= CMYK_MAX_PIXELS;
  };

  if (fits(target)) return target;
  let low = 0;
  let high = target;
  for (let iteration = 0; iteration < 52; iteration += 1) {
    const mid = (low + high) / 2;
    if (fits(mid)) low = mid;
    else high = mid;
  }
  return Math.max(Number.EPSILON, low);
}

/** The DPI a CMYK export will actually land at, for the card to quote before the click. */
export function cmykExportDpi(page: Page, bleedIn = 0): number {
  return Math.round(pxPerInchFor(page) * cmykRenderScale(page, bleedIn));
}

/** What the export card promises, per page: the resolution and the ink ceiling. */
export function cmykSummary(page: Page, bleedIn = 0): string {
  const limit = Math.round(tacLimitFor(page) * 100);
  return `${cmykExportDpi(page, bleedIn)} dpi · ink ≤ ${limit} %`;
}
