/**
 * CMYK for print: the conversion, and the file it ends up in.
 *
 * Two separate promises to keep. The **conversion** has to be printable: neutrals on the black plate alone, no
 * colour made of four plates when three will do, and never more ink than the software's configured ceiling — 280 % for a banner, 300 % for a sheet. The output is
 * untagged DeviceCMYK, so the receiving RIP may still apply its own colour-management behaviour.
 *
 * The **file** has to be a real PDF. It is written by hand — jsPDF cannot emit a DeviceCMYK image — so the check
 * parses what comes out: the xref offsets must land on their objects, the stream lengths must match the bytes,
 * the colourspace must be DeviceCMYK, and the page box must be the physical sheet. A PDF that opens is not the
 * same as a PDF that is correct, and a shop only finds out after the print.
 *
 *   npm run check:cmyk
 */
import {
  BANNER_TAC,
  CMYK_MAX_PIXELS,
  PAPER_TAC,
  blackComponent,
  cmykBytes,
  cmykLabel,
  canvasToCmyk,
  hexToCmyk,
  rgbToCmyk,
  tacLabel,
  tacLimitFor,
  totalInk,
} from '../src/utils/cmyk.ts';
import { buildCmykPdf, buildCmykPdfParts, cmykRenderScale } from '../src/utils/pdfCmyk.ts';
import { pdfPageBox } from '../src/utils/printSize.ts';
import { PAGE_SIZES } from '../src/constants/pageSizes.ts';
import { deflateSync, inflateSync } from 'node:zlib';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

const near = (a, b, tol = 0.005) => Math.abs(a - b) <= tol;
const ink = (hex, tac = PAPER_TAC) => hexToCmyk(hex, tac);

// ── The conversion ───────────────────────────────────────────────────────────────────────────────────
check('white is no ink', (() => {
  const v = ink('#FFFFFF');
  return v.c === 0 && v.m === 0 && v.y === 0 && v.k === 0;
})(), cmykLabel(ink('#FFFFFF')));
check('black is the black plate alone', (() => {
  const v = ink('#000000');
  return near(v.k, 1) && v.c === 0 && v.m === 0 && v.y === 0;
})(), cmykLabel(ink('#000000')));
check('mid grey builds on K only — no four-plate grey', (() => {
  const v = ink('#808080');
  return near(v.k, 0.498, 0.01) && v.c === 0 && v.m === 0 && v.y === 0;
})(), cmykLabel(ink('#808080')));
check('near-neutral colors retain their subtle tint', (() => {
  const v = ink('#808280');
  return v.c > 0 && v.m > 0 && v.y > 0 && v.k > 0;
})(), cmykLabel(ink('#808280')));
check('a dark neutral is still K only', (() => {
  const v = ink('#1A1A1A');
  return v.c === 0 && v.m === 0 && v.y === 0 && v.k > 0.85;
})(), cmykLabel(ink('#1A1A1A')));
check('a saturated red keeps its own plates', (() => {
  const v = ink('#E4002B');
  return v.m > 0.95 && v.y > 0.7 && v.k < 0.2;
})(), cmykLabel(ink('#E4002B')));
check('black generation starts late, so mid tones stay chromatic', blackComponent(0.2, 0.2, 0.2) === 0);
check('black generation reaches the full neutral at full density', near(blackComponent(1, 1, 1), 1));

// No colour may exceed the limit. Sweep the cube, both limits.
for (const [name, limit] of [
  ['banner', BANNER_TAC],
  ['paper', PAPER_TAC],
]) {
  let worst = 0;
  let worstHex = '';
  let worstByteTotal = 0;
  for (let r = 0; r <= 255; r += 15) {
    for (let g = 0; g <= 255; g += 15) {
      for (let b = 0; b <= 255; b += 15) {
        const value = rgbToCmyk(r / 255, g / 255, b / 255, limit);
        const sum = totalInk(value);
        if (sum > worst) {
          worst = sum;
          worstHex = `rgb(${r},${g},${b})`;
        }
        const plateBytes = cmykBytes(value, limit);
        worstByteTotal = Math.max(worstByteTotal, plateBytes.reduce((total, plate) => total + plate, 0));
      }
    }
  }
  check(`${name}: no colour exceeds ${Math.round(limit * 100)} % ink`, worst <= limit + 1e-6, `${worstHex} at ${(worst * 100).toFixed(1)} %`);
  check(
    `${name}: quantized PDF plates stay within the ${Math.round(limit * 100)} % ceiling`,
    worstByteTotal <= Math.floor(limit * 255 + 1e-9),
    `maximum stored plate sum: ${worstByteTotal}`
  );
}

check('every plate is inside 0–1', (() => {
  for (let r = 0; r <= 255; r += 25) {
    for (let g = 0; g <= 255; g += 25) {
      for (let b = 0; b <= 255; b += 25) {
        const v = rgbToCmyk(r / 255, g / 255, b / 255, BANNER_TAC);
        if ([v.c, v.m, v.y, v.k].some((x) => x < -1e-9 || x > 1 + 1e-9)) return false;
      }
    }
  }
  return true;
})());

check('clamping keeps the hue it can keep', (() => {
  // A blue that is over the limit: after clamping, cyan must still dominate magenta and magenta yellow.
  const raw = rgbToCmyk(0.02, 0.1, 0.85, 10); // no limit: the true build
  const limited = rgbToCmyk(0.02, 0.1, 0.85, 1.5);
  return totalInk(limited) <= 1.5 + 1e-6 && limited.c > limited.m && limited.m >= limited.y && raw.c > raw.m;
})(), cmykLabel(rgbToCmyk(0.02, 0.1, 0.85, 1.5)));

check('the same input always gives the same ink', (() => {
  const a = ink('#0B4F9E', BANNER_TAC);
  const b = ink('#0B4F9E', BANNER_TAC);
  return a.c === b.c && a.m === b.m && a.y === b.y && a.k === b.k;
})());
check('labels read like a print ticket', cmykLabel(ink('#000000')) === 'C0 M0 Y0 K100', cmykLabel(ink('#000000')));
check('TAC reads like a shop says it', tacLabel({ c: 0.6, m: 0.4, y: 0, k: 0.9 }) === '190 %');
check('plates quantise to bytes', cmykBytes({ c: 1, m: 0.5, y: 0, k: 0.2 }).join(',') === '255,128,0,51');
check('banners get the tighter limit', tacLimitFor({ pxPerInch: 48 }) === BANNER_TAC);
check('paper gets the sheet limit', tacLimitFor({ pxPerInch: 96 }) === PAPER_TAC);
check(
  'invalid page resolution uses the paper TAC default',
  tacLimitFor({ pxPerInch: 0 }) === PAPER_TAC &&
    tacLimitFor({ pxPerInch: -48 }) === PAPER_TAC &&
    tacLimitFor({ pxPerInch: Number.NaN }) === PAPER_TAC
);
check('an invalid RGB colour becomes paper with no ink', (() => {
  const v = rgbToCmyk(Number.NaN, 0.5, 2, PAPER_TAC);
  return v.c === 0 && v.m === 0 && v.y === 0 && v.k === 0;
})(), cmykLabel(rgbToCmyk(Number.NaN, 0.5, 2, PAPER_TAC)));

// ── Pixels ──────────────────────────────────────────────────────────────────────────────────────────
const pixelBuffer = {
  width: 2,
  height: 1,
  data: new Uint8ClampedArray([
    255, 255, 255, 255, // white
    255, 0, 0, 255, // red
  ]),
};
const converted = canvasToCmyk(pixelBuffer, BANNER_TAC);
check('a pixel becomes four plates in order', converted.data.length === 8, String(converted.data.length));
check('white pixels carry no ink', [1, 2, 3].every((i) => converted.data[i] === 0) && converted.data[0] === 0);
check('red pixels carry magenta and yellow', converted.data[5] > 250 && converted.data[6] > 150, [...converted.data.slice(4)].join(','));
check('the converter reports the worst ink it saw', converted.maxInk <= BANNER_TAC + 1e-6, String(converted.maxInk));
const translucent = canvasToCmyk(
  { width: 1, height: 1, data: new Uint8ClampedArray([0, 0, 0, 0]) },
  PAPER_TAC
);
check('a transparent pixel is paper, not black', translucent.data[3] === 0, [...translucent.data].join(','));
const halfTransparent = canvasToCmyk(
  { width: 1, height: 1, data: new Uint8ClampedArray([0, 0, 0, 128]) },
  PAPER_TAC
);
check(
  'partial alpha is composited onto white before CMYK conversion',
  halfTransparent.data[0] === 0 &&
    halfTransparent.data[1] === 0 &&
    halfTransparent.data[2] === 0 &&
    near(halfTransparent.data[3] / 255, 128 / 255)
);
const multiRowPixels = new Uint8ClampedArray([
  255, 255, 255, 255, 0, 0, 0, 255,
  255, 0, 0, 255, 0, 255, 0, 128,
]);
const wholeRows = canvasToCmyk({ width: 2, height: 2, data: multiRowPixels }, BANNER_TAC);
const firstRow = canvasToCmyk({ width: 2, height: 1, data: multiRowPixels.slice(0, 8) }, BANNER_TAC);
const secondRow = canvasToCmyk({ width: 2, height: 1, data: multiRowPixels.slice(8) }, BANNER_TAC);
check(
  'row-batched conversion matches whole-image conversion byte-for-byte',
  [...firstRow.data, ...secondRow.data].every((value, index) => value === wholeRows.data[index])
);
check(
  'row-batched conversion preserves the page maximum ink report',
  near(Math.max(firstRow.maxInk, secondRow.maxInk), wholeRows.maxInk, 1e-9)
);

// ── The file ───────────────────────────────────────────────────────────────────────────────────────
const page = PAGE_SIZES.find((s) => s.name === 'a4');
const banner = PAGE_SIZES.find((s) => s.name === 'tarpaulin-4x8');
const smallBanner = PAGE_SIZES.find((s) => s.name === 'tarpaulin-2x3');
const a4Box = pdfPageBox({ width: page.width, height: page.height, pxPerInch: page.pxPerInch });
const bannerBox = pdfPageBox({ width: banner.width, height: banner.height, pxPerInch: banner.pxPerInch });

const sheet = (box, extra = {}) => ({
  widthPt: box.mediaWidthPt,
  heightPt: box.mediaHeightPt,
  width: 2,
  height: 1,
  drawX: box.trimXPt,
  drawY: box.trimYPt,
  drawWidth: box.trimWidthPt,
  drawHeight: box.trimHeightPt,
  data: converted.data,
  deflated: false,
  ...extra,
});

check('PDF writer rejects uncompressed image data with mismatched dimensions', (() => {
  try {
    buildCmykPdf([sheet(a4Box, { width: 3 })]);
    return false;
  } catch (error) {
    return error instanceof Error && error.message.includes('does not match its dimensions');
  }
})());
check('PDF writer rejects invalid page geometry', (() => {
  try {
    buildCmykPdf([sheet(a4Box, { drawWidth: Number.NaN })]);
    return false;
  } catch (error) {
    return error instanceof Error && error.message.includes('invalid dimensions');
  }
})());
check('PDF writer rejects non-finite crop-mark coordinates', (() => {
  try {
    buildCmykPdf([sheet(a4Box, { marks: [[0, 0, Number.NaN, 10]] })]);
    return false;
  } catch (error) {
    return error instanceof Error && error.message.includes('invalid crop-mark coordinates');
  }
})());
check('PDF writer rejects crop marks outside the media box', (() => {
  try {
    buildCmykPdf([sheet(a4Box, { marks: [[0, 0, a4Box.mediaWidthPt + 1, 10]] })]);
    return false;
  } catch (error) {
    return error instanceof Error && error.message.includes('invalid crop-mark coordinates');
  }
})());
check('PDF writer rejects malformed crop-mark arrays', (() => {
  try {
    buildCmykPdf([sheet(a4Box, { marks: [null] })]);
    return false;
  } catch (error) {
    return error instanceof Error && error.message.includes('invalid crop-mark coordinates');
  }
})());

const bytes = buildCmykPdf([sheet(a4Box)], { title: 'A4', creator: 'StudioPress (CMYK)' });
const text = Buffer.from(bytes).toString('latin1');

check('it is a PDF', text.startsWith('%PDF-1.4'));
check('it ends properly', text.trimEnd().endsWith('%%EOF'));
const parts = buildCmykPdfParts([sheet(a4Box)], { title: 'A4', creator: 'StudioPress (CMYK)' });
const joinedParts = Buffer.concat(parts.map((part) => Buffer.from(part)));
check('chunked PDF parts reproduce the contiguous PDF byte-for-byte', joinedParts.equals(Buffer.from(bytes)));
check('it declares a DeviceCMYK image', text.includes('/ColorSpace /DeviceCMYK'));
check('it declares 8 bits per component', text.includes('/BitsPerComponent 8'));
check('it has one page', text.includes('/Count 1') && (text.match(/\/Type \/Page /g) || []).length === 1);
// A4 in the app is 794 × 1123 design pixels at 96/in, which is 595.5 × 842.25 pt — the app's own rounding of
// 210 × 297 mm, so the check compares against the geometry rather than a decimal literal.
check(
  'the page is the physical sheet',
  text.includes(`/MediaBox [0 0 ${a4Box.mediaWidthPt.toFixed(3)} ${a4Box.mediaHeightPt.toFixed(3)}]`),
  (text.match(/\/MediaBox[^\]]*\]/) || [''])[0]
);
check(
  'and that sheet is A4 to within a rounding',
  Math.abs(a4Box.mediaWidthPt - 595.28) < 0.5 && Math.abs(a4Box.mediaHeightPt - 841.89) < 0.5,
  `${a4Box.mediaWidthPt} × ${a4Box.mediaHeightPt}`
);
check('the image stream length matches its bytes', text.includes(`/Length ${converted.data.length} >>`));
check('no compression is claimed when there is none', !text.includes('/Filter /FlateDecode'));
check('the title reaches the info dictionary as UTF-16BE metadata', text.includes('/Title <feff00410034>'));
const unicodeMeta = Buffer.from(
  buildCmykPdf([sheet(a4Box)], { title: 'Oquendo (Aklan)\n校' })
).toString('latin1');
check(
  'Unicode and line breaks remain safely encoded in PDF metadata',
  unicodeMeta.includes('/Title <feff') && unicodeMeta.includes('000a6821') && !unicodeMeta.includes('/Title (')
);

// The xref must point at its objects — the classic way a hand-written PDF breaks.
const startxref = Number((text.match(/startxref\s+(\d+)/) || [])[1]);
check('startxref points at the xref table', text.slice(startxref, startxref + 4) === 'xref', text.slice(startxref, startxref + 8));
const xrefBody = text.slice(startxref).split('\n');
const size = Number((xrefBody[1] || '').split(' ')[1]);
let xrefOk = true;
for (let num = 1; num < size; num += 1) {
  const entry = xrefBody[2 + num] ?? '';
  const offset = Number(entry.slice(0, 10));
  if (!text.startsWith(`${num} 0 obj`, offset)) {
    xrefOk = false;
    console.log('  xref entry', num, 'points at', JSON.stringify(text.slice(offset, offset + 20)));
  }
}
check('every xref entry lands on its object', xrefOk);
check('the xref counts every object', size === 7, String(size));

const twoPages = buildCmykPdf([sheet(a4Box), sheet(bannerBox)]);
const twoText = Buffer.from(twoPages).toString('latin1');
check('two sheets make two pages', twoText.includes('/Count 2') && (twoText.match(/\/Type \/Page /g) || []).length === 2);
const twoStartxref = Number((twoText.match(/startxref\s+(\d+)/) || [])[1]);
const twoXrefBody = twoText.slice(twoStartxref).split('\n');
const twoSize = Number((twoXrefBody[1] || '').split(' ')[1]);
const twoXrefOk = twoStartxref > 0 && Array.from({ length: twoSize - 1 }, (_, index) => {
  const num = index + 1;
  const offset = Number((twoXrefBody[2 + num] || '').slice(0, 10));
  return twoText.startsWith(`${num} 0 obj`, offset);
}).every(Boolean);
check('every two-page xref entry lands on its object', twoXrefOk, `xref size ${twoSize}`);
check(
  'the banner sheet is 48 × 96 in',
  twoText.includes('/MediaBox [0 0 3456.000 6912.000]'),
  (twoText.match(/\/MediaBox \[0 0 [^\]]*\]/g) || []).join(' · ')
);
check('a compressed stream is labelled', (() => {
  const deflated = buildCmykPdf([sheet(a4Box, { data: new Uint8Array([120, 156, 3, 0, 0, 0, 0, 1]), deflated: true })]);
  return Buffer.from(deflated).toString('latin1').includes('/Filter /FlateDecode');
})());
const compressedRoundTrip = (() => {
  const compressed = new Uint8Array(deflateSync(Buffer.from(converted.data)));
  const pdf = Buffer.from(buildCmykPdf([sheet(a4Box, { data: compressed, deflated: true })]));
  const pdfText = pdf.toString('latin1');
  const imageAt = pdfText.indexOf('/ColorSpace /DeviceCMYK');
  const dictStart = pdfText.lastIndexOf('<<', imageAt);
  const streamAt = pdfText.indexOf('stream\n', imageAt);
  const dict = pdfText.slice(dictStart, streamAt);
  const length = Number((dict.match(/\/Length (\d+)/) || [])[1]);
  const streamStart = streamAt + 7;
  if (!Number.isFinite(length) || imageAt < 0 || streamAt < 0) {
    return { ok: false, imageAt, streamAt, length, dict };
  }
  const inflated = inflateSync(pdf.subarray(streamStart, streamStart + length));
  return {
    ok: inflated.equals(Buffer.from(converted.data)),
    compressedLength: length,
    inflatedLength: inflated.length,
    expectedLength: converted.data.length,
  };
})();
check(
  'FlateDecode image stream inflates to the original CMYK plate bytes',
  compressedRoundTrip.ok,
  JSON.stringify(compressedRoundTrip)
);
// An assigned CMYK profile is embedded as both the image ICCBased colour space and PDF output intent.
const fixtureProfile = new Uint8Array(132);
fixtureProfile[3] = 132;
fixtureProfile.set([67, 77, 89, 75], 16); // CMYK
fixtureProfile.set([97, 99, 115, 112], 36); // acsp
const taggedPdf = Buffer.from(buildCmykPdf([sheet(a4Box)], {
  title: 'Tagged CMYK',
  outputIccProfile: fixtureProfile,
})).toString('latin1');
check('assigned CMYK profile is referenced by an ICCBased image colour space', taggedPdf.includes('/ColorSpace [/ICCBased 6 0 R]'));
check('assigned CMYK profile is embedded with four channels', taggedPdf.includes('/N 4 /Alternate /DeviceCMYK'));
check('assigned CMYK profile is attached as the PDF output intent', taggedPdf.includes('/OutputIntents [7 0 R]') && taggedPdf.includes('/DestOutputProfile 6 0 R'));
check('embedded ICC profile stream retains its exact bytes', (() => {
  const at = taggedPdf.indexOf('/N 4 /Alternate');
  const stream = taggedPdf.indexOf('stream\n', at) + 7;
  return taggedPdf.slice(stream, stream + 4) === String.fromCharCode(0, 0, 0, 132);
})());
check('tagged PDF xref includes every ICC and output-intent object', (() => {
  const start = Number((taggedPdf.match(/startxref\s+(\d+)/) || [])[1]);
  const rows = taggedPdf.slice(start).split('\n');
  const count = Number(rows[1].split(' ')[1]);
  return Array.from({ length: count - 1 }, (_, index) => {
    const n = index + 1;
    return taggedPdf.startsWith(`${n} 0 obj`, Number(rows[2 + n].slice(0, 10)));
  }).every(Boolean);
})());

check('crop marks are vector, in the black plate', (() => {
  const marked = buildCmykPdf([sheet(a4Box, { marks: [[10, 10, 10, 20]] })]);
  const markedText = Buffer.from(marked).toString('latin1');
  const imageAt = markedText.indexOf('/Im0 Do');
  const marksAt = markedText.indexOf('0 0 0 1 K');
  return imageAt >= 0 && marksAt > imageAt && markedText.includes('10.00 10.00 m 10.00 20.00 l S');
})());


const banner4x8 = PAGE_SIZES.find((preset) => preset.name === 'tarpaulin-4x8');
const banner4x8Box = pdfPageBox(banner4x8);
check(
  '4 × 8 ft tarpulin exports at exactly 48 × 96 inches',
  banner4x8Box.mediaWidthPt === 3456 && banner4x8Box.mediaHeightPt === 6912,
  `${banner4x8Box.mediaWidthPt} × ${banner4x8Box.mediaHeightPt} pt`
);
check(
  '4 × 8 ft CMYK export reaches its 100 DPI target within the canvas budget',
  Math.round(48 * cmykRenderScale(banner4x8)) === 100,
  `${Math.round(48 * cmykRenderScale(banner4x8))} DPI`
);
check(
  '4 × 8 ft raster dimensions meet the 100 DPI output target',
  Math.round(banner4x8.width * cmykRenderScale(banner4x8)) >= 4799 &&
    Math.round(banner4x8.height * cmykRenderScale(banner4x8)) >= 9599
);
\n// ── Resolution and budget ──────────────────────────────────────────────────────────────────────────
check('paper is over-sampled toward 300 dpi', cmykRenderScale({ ...page }) > 3, String(cmykRenderScale({ ...page })));
check(
  'small banner resolution is accurately capped by the CMYK canvas budget',
  Math.round(48 * cmykRenderScale({ ...smallBanner })) === Math.round(48 * Math.sqrt(CMYK_MAX_PIXELS / (smallBanner.width * smallBanner.height))),
  String(Math.round(48 * cmykRenderScale({ ...smallBanner })))
);
check(
  'large banner resolution is accurately capped by the CMYK canvas budget',
  Math.round(48 * cmykRenderScale({ ...banner })) === Math.round(48 * Math.sqrt(CMYK_MAX_PIXELS / (banner.width * banner.height))),
  String(Math.round(48 * cmykRenderScale({ ...banner })))
);
check(
  'no CMYK export allocates more than the budget',
  [...PAGE_SIZES].every((preset) => {
    const scale = cmykRenderScale(preset);
    return preset.width * scale * preset.height * scale <= 48_000_000 * 1.01;
  })
);


check(
  'bleed is included in the CMYK pixel budget',
  [...PAGE_SIZES].every((preset) => {
    const bleed = 0.25;
    const scale = cmykRenderScale(preset, bleed);
    const ppi = preset.pxPerInch ?? 96;
    const bleedPixels = Math.round(bleed * ppi * scale);
    const width = Math.round(preset.width * scale) + bleedPixels * 2;
    const height = Math.round(preset.height * scale) + bleedPixels * 2;
    return width * height <= CMYK_MAX_PIXELS;
  })
);
check(
  'rounded canvas dimensions stay within the exact CMYK pixel budget',
  [...PAGE_SIZES, { width: 1237, height: 1943, pxPerInch: 96 }].every((preset) => {
    for (const bleed of [0, 0.125, 0.25]) {
      const scale = cmykRenderScale(preset, bleed);
      const ppi = preset.pxPerInch ?? 96;
      const bleedPixels = Math.round(bleed * ppi * scale);
      const width = Math.round(preset.width * scale) + bleedPixels * 2;
      const height = Math.round(preset.height * scale) + bleedPixels * 2;
      if (width * height > CMYK_MAX_PIXELS) return false;
    }
    return true;
  })
);
check(
  'non-finite bleed does not corrupt the CMYK render scale',
  cmykRenderScale({ ...banner }, Number.NaN) === cmykRenderScale({ ...banner })
);
check(
  'bleed does not overstate the quoted output DPI',
  cmykRenderScale({ ...banner }, 0.25) <= cmykRenderScale({ ...banner })
);
check(
  'oversized custom pages still obey the pixel budget',
  (() => {
    const custom = { width: 100_000, height: 100_000, pxPerInch: 96 };
    const scale = cmykRenderScale(custom);
    return scale < 0.5 && custom.width * scale * custom.height * scale <= CMYK_MAX_PIXELS * 1.001;
  })()
);

console.log(`cmyk print: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} cmyk checks failed`);
  process.exit(1);
}
