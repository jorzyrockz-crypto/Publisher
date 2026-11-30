import { renderPageModelToCanvas } from './canvasRenderer';
import { resolveMasterElementsForPdf } from './pdfExport';
import { projectBaseName } from './projectFile';
import { expandCanvasWithBleed } from './imageExport';
import { pdfPageBox, pxPerInchFor } from './printSize';
import { canvasToCmyk, tacLimitFor } from './cmyk';
import { createIccCmykConverter } from './iccCmykTransform';
import type { IccCmykConverter } from './iccCmykTransform';
import { buildCmykPdfParts, cmykRenderScale } from './pdfCmyk';
import type { CmykPdfPage } from './pdfCmyk';
import type { DocumentProject } from '../types/publisher';

/**
 * The browser half of the CMYK export: render each page, convert its pixels, write the file, hand it over.
 *
 * Kept apart from `pdfCmyk` so the writer — the part that can be wrong silently, in a way only a print shop
 * discovers — stays importable by a test with no canvas, no DOM and no renderer behind it.
 */

/**
 * Convert and Flate-compress a canvas in row batches. Keeping only a small RGBA/CMYK
 * window in memory avoids allocating a second full-page RGBA ImageData and a full-page
 * uncompressed CMYK buffer at the same time as the canvas.
 */
async function deflateCanvasToCmyk(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  tacLimit: number,
  iccConverter?: IccCmykConverter
): Promise<{ data: Uint8Array; maxInk: number }> {
  const Stream = (globalThis as { CompressionStream?: typeof CompressionStream }).CompressionStream;
  if (!Stream) {
    throw new Error(
      'CMYK PDF export requires browser compression support. Update your browser to a current version and try again.'
    );
  }

  const rowsPerChunk = 128;
  let maxInk = 0;
  const stream = new Stream('deflate');
  const writer = stream.writable.getWriter();
  const done = new Response(stream.readable).arrayBuffer();
  try {
    for (let y = 0; y < height; y += rowsPerChunk) {
      const rows = Math.min(rowsPerChunk, height - y);
      const image = context.getImageData(0, y, width, rows);
      const converted = iccConverter
        ? iccConverter.convert(image.data, width * rows, tacLimit)
        : canvasToCmyk(image, tacLimit);
      maxInk = Math.max(maxInk, converted.maxInk);
      await writer.write(converted.data as unknown as BufferSource);
    }
    await writer.close();
    return { data: new Uint8Array(await done), maxInk };
  } catch {
    try {
      await writer.abort();
    } catch {
      // The stream may already have failed or closed.
    }
    await done.catch(() => new ArrayBuffer(0));
    throw new Error('The browser could not convert or compress the CMYK artwork. Try exporting fewer pages at a time.');
  }
}

/** Crop-mark segments around the trim box, in points. */
function cropMarkSegments(
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  gap = 4,
  len = 12
): number[][] {
  const left = trimX;
  const right = trimX + trimW;
  const bottom = trimY;
  const top = trimY + trimH;
  return [
    [left, top + gap, left, top + gap + len],
    [right, top + gap, right, top + gap + len],
    [left, bottom - gap, left, bottom - gap - len],
    [right, bottom - gap, right, bottom - gap - len],
    [left - gap, top, left - gap - len, top],
    [left - gap, bottom, left - gap - len, bottom],
    [right + gap, top, right + gap + len, top],
    [right + gap, bottom, right + gap + len, bottom],
  ];
}

export interface CmykExportOptions {
  bleedIn?: number;
  cropMarks?: boolean;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Render, convert and download a CMYK PDF.
 *
 * Each page is flattened at the print target (capped by the canvas budget), converted plate by plate with the
 * material's ink ceiling, then written as a DeviceCMYK image. Crop marks and bleed are real objects in the file,
 * drawn in the black plate, not pixels in the artwork.
 */
export async function exportToCmykPdf(
  project: DocumentProject,
  options: CmykExportOptions = {}
): Promise<{ pages: number; maxInk: number; dpi: number[] }> {
  if (project.pages.length === 0) throw new Error('Nothing to export');
  const sheets: CmykPdfPage[] = [];
  const bleedIn = Number.isFinite(options.bleedIn) ? Math.max(0, options.bleedIn ?? 0) : 0;
  let maxInk = 0;
  const dpi: number[] = [];
  let outputIccProfile: Uint8Array | undefined;
  let iccConverter: IccCmykConverter | undefined;
  if (project.iccProfile) {
    if (project.iccProfile.colorSpace !== 'CMYK') {
      throw new Error('CMYK PDF export requires an assigned CMYK output profile. Import a CMYK ICC profile in Settings.');
    }
    const binary = atob(project.iccProfile.dataBase64);
    outputIccProfile = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    if (outputIccProfile.length !== project.iccProfile.byteLength) {
      throw new Error('The assigned ICC profile data is incomplete. Re-import the profile before exporting.');
    }
    iccConverter = await createIccCmykConverter(outputIccProfile);
  }

  try {
  for (let index = 0; index < project.pages.length; index += 1) {
    const page = project.pages[index];
    if (!Number.isFinite(page.width) || page.width <= 0 || !Number.isFinite(page.height) || page.height <= 0) {
      throw new Error(`Page ${index + 1} has invalid dimensions and cannot be exported`);
    }
    const masters = resolveMasterElementsForPdf(project, page);
    const scale = cmykRenderScale(page, bleedIn);
    dpi.push(Math.round(pxPerInchFor(page) * scale));

    let canvas = await renderPageModelToCanvas(page, scale, false, masters);
    const box = pdfPageBox(page, { bleedIn, cropMarks: options.cropMarks });

    if (bleedIn > 0) {
      const px = Math.round(bleedIn * pxPerInchFor(page) * scale);
      const bg =
        page.backgroundColor || (page.backgroundGradient ? page.backgroundGradient.color1 : '#ffffff');
      const unbledCanvas = canvas;
      canvas = expandCanvasWithBleed(unbledCanvas, px, bg);
      // The expanded canvas owns the copied artwork; release the original backing store now.
      if (canvas !== unbledCanvas) {
        unbledCanvas.width = 0;
        unbledCanvas.height = 0;
      }
    }

    // Preserve the raster dimensions before releasing the canvas backing store below.
    const pixelWidth = canvas.width;
    const pixelHeight = canvas.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Could not read the rendered page');
    const converted = await deflateCanvasToCmyk(context, pixelWidth, pixelHeight, tacLimitFor(page), iccConverter);
    maxInk = Math.max(maxInk, converted.maxInk);

    // Release the browser-side canvas backing store before moving to the next page.
    canvas.width = 0;
    canvas.height = 0;
    sheets.push({
      widthPt: box.mediaWidthPt,
      heightPt: box.mediaHeightPt,
      width: pixelWidth,
      height: pixelHeight,
      drawX: box.trimXPt - box.bleedPt,
      drawY: box.trimYPt - box.bleedPt,
      drawWidth: box.trimWidthPt + box.bleedPt * 2,
      drawHeight: box.trimHeightPt + box.bleedPt * 2,
      data: converted.data,
      deflated: true,
      marks: options.cropMarks
        ? cropMarkSegments(box.trimXPt, box.trimYPt, box.trimWidthPt, box.trimHeightPt)
        : undefined,
    });
    options.onProgress?.(index + 1, project.pages.length);
  }
  } finally {
    iccConverter?.dispose();
  }

  // Keep the PDF as chunks: flattening all compressed pages into one Uint8Array would duplicate
  // the entire document immediately before Blob creation, raising peak memory on large projects.
  const parts = buildCmykPdfParts(sheets, {
    title: projectBaseName(project.name || 'studiopress'),
    creator: 'StudioPress (CMYK)',
    outputIccProfile,
  });
  const blob = new Blob(parts as unknown as BlobPart[], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${projectBaseName(project.name || 'studiopress')}-cmyk.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);

  return { pages: sheets.length, maxInk, dpi };
}
