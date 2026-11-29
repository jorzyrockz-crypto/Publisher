/**
 * Tarpaulin sizes, and the DPI arithmetic that makes them true.
 *
 * The banner presets are the easy half. The half that decides whether the feature is honest is *inches*: a
 * page is stored in design pixels, paper is 96 to the inch, and a banner preset is 48 so that a 4 × 8 ft page
 * is 2 304 × 4 608 px and not 36 864 wide. Anything that converts to inches and assumes 96 is wrong by half
 * on a banner; anything that assumes "one pixel is one inch" is wrong by 48.
 *
 * That second mistake was in the PDF exporter: `page.width * 72` points, i.e. 816 px = 816 in, so a letter
 * sheet left the app 68 feet wide on paper. It is checked here now, in both directions — letter must be
 * 612 × 792 pt and a 4 × 8 ft banner 3 456 × 6 912 pt.
 *
 *   npm run check:tarpaulin
 */
import { readFileSync } from 'node:fs';
import { PAGE_SIZES } from '../src/constants/pageSizes.ts';
import {
  BANNER_PX_PER_INCH,
  PAPER_PX_PER_INCH,
  dpiVerdict,
  exportDpi,
  formatFeet,
  formatPhysical,
  imagePrintDpi,
  isBannerPage,
  pageInches,
  MAX_EXPORT_PIXELS,
  PNG_TARGET_DPI,
  pdfPageBox,
  pdfRenderScale,
  pngExportDpi,
  pngRenderScale,
  printTargetDpi,
  pxPerInchFor,
  requiredPixels,
} from '../src/utils/printSize.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const banners = PAGE_SIZES.filter((size) => size.category === 'Tarpaulin');
const byName = (name) => banners.find((size) => size.name === name);

// ── The presets ─────────────────────────────────────────────────────────────────────────────────────
check('nine tarpaulin presets', banners.length === 9, String(banners.length));
check(
  'the cuts a shop actually sells',
  banners.map((s) => s.name.replace('tarpaulin-', '')).join(',') ===
    '2x3,2x4,3x4,4x6,2x8,3x8,4x8,4x10,6x8',
  banners.map((s) => s.name).join(',')
);
check('banner presets carry their own resolution', banners.every((s) => s.pxPerInch === BANNER_PX_PER_INCH));
check('every banner preset names a print resolution', banners.every((s) => (s.printDpi ?? 0) >= 96));
check('page-size names are unique across the app', new Set(PAGE_SIZES.map((s) => s.name)).size === PAGE_SIZES.length);

for (const preset of banners) {
  const { widthIn, heightIn } = pageInches(preset);
  const [ftW, ftH] = preset.displayName.replace('Tarpaulin ', '').replace(' ft', '').split(' × ').map(Number);
  check(
    `${preset.name} really is ${ftW} × ${ftH} ft`,
    Math.abs(widthIn - ftW * 12) < 0.01 && Math.abs(heightIn - ftH * 12) < 0.01,
    `${widthIn} × ${heightIn} in`
  );
}

const biggest = banners.reduce((max, s) => (s.width * s.height > max.width * max.height ? s : max), banners[0]);
check(
  'the largest preset is still paintable',
  biggest.width * biggest.height <= 20_000_000,
  `${biggest.name} is ${(biggest.width * biggest.height) / 1e6}M px`
);
check('banners are portrait by default', banners.every((s) => s.height > s.width));
check(
  'the small cuts ask for 150 and the long ones for 100',
  printTargetDpi(byName('tarpaulin-3x4')) === 150 && printTargetDpi(byName('tarpaulin-4x8')) === 100,
  `${printTargetDpi(byName('tarpaulin-3x4'))} / ${printTargetDpi(byName('tarpaulin-4x8'))}`
);

// ── Inches ──────────────────────────────────────────────────────────────────────────────────────────
const letter = { width: 816, height: 1056 };
const banner48 = { width: 2304, height: 4608, pxPerInch: BANNER_PX_PER_INCH };

check('paper defaults to 96 px/in', pxPerInchFor(letter) === PAPER_PX_PER_INCH);
check('a nonsense resolution falls back to paper', pxPerInchFor({ pxPerInch: 0 }) === PAPER_PX_PER_INCH);
check('a banner page is a banner page', isBannerPage(banner48) && !isBannerPage(letter));
const letterInches = pageInches(letter);
check(
  'letter is 8.5 × 11 in',
  Math.abs(letterInches.widthIn - 8.5) < 0.01 && Math.abs(letterInches.heightIn - 11) < 0.01,
  JSON.stringify(letterInches)
);
check('the physical readout speaks inches', formatPhysical(banner48) === '4 × 8 ft (48 × 96 in)', formatPhysical(banner48));
check('a 4 × 8 ft banner reads as 48 × 96 in', (() => {
  const { widthIn, heightIn } = pageInches(banner48);
  return Math.abs(widthIn - 48) < 0.001 && Math.abs(heightIn - 96) < 0.001;
})(), JSON.stringify(pageInches(banner48)));
check('feet read like feet', formatFeet(48, 96) === '4 × 8 ft' && formatFeet(24, 36) === '2 × 3 ft');

// ── The PDF page box ───────────────────────────────────────────────────────────────────────────────
const letterBox = pdfPageBox(letter);
check(
  'letter exports as a letter sheet (612 × 792 pt)',
  letterBox.trimWidthPt === 612 && letterBox.trimHeightPt === 792,
  `${letterBox.trimWidthPt} × ${letterBox.trimHeightPt}`
);
check(
  'a letter page is no longer 68 feet wide',
  letterBox.mediaWidthPt < 700,
  String(letterBox.mediaWidthPt)
);

const bleedBox = pdfPageBox(letter, { bleedIn: 0.25, cropMarks: true, cropMarkMarginIn: 0.25 });
check(
  'bleed and marks extend the sheet by inches',
  Math.round(bleedBox.mediaWidthPt) === Math.round(612 + 0.5 * 72 * 2),
  `${bleedBox.mediaWidthPt}`
);
check('the trim box moves in by the margin', Math.round(bleedBox.trimXPt) === 36, String(bleedBox.trimXPt));

const bannerBox = pdfPageBox(banner48);
check(
  'a 4 × 8 ft banner exports as 48 × 96 in',
  bannerBox.trimWidthPt === 3456 && bannerBox.trimHeightPt === 6912,
  `${bannerBox.trimWidthPt} × ${bannerBox.trimHeightPt} pt`
);
check(
  'the banner PDF is not 48 times too big',
  bannerBox.trimWidthPt / 72 === 48,
  String(bannerBox.trimWidthPt / 72)
);

// ── Placed pictures ────────────────────────────────────────────────────────────────────────────────
const cover = imagePrintDpi({
  naturalWidth: 2000,
  naturalHeight: 1500,
  boxWidth: 2304,
  boxHeight: 4608,
  pxPerInch: BANNER_PX_PER_INCH,
  objectFit: 'cover',
});
const contain = imagePrintDpi({
  naturalWidth: 2000,
  naturalHeight: 1500,
  boxWidth: 2304,
  boxHeight: 4608,
  pxPerInch: BANNER_PX_PER_INCH,
  objectFit: 'contain',
});
check('a phone photo is far too small for a banner', cover < 20, cover.toFixed(1));
check('cover loses resolution that contain keeps', contain > cover, `${contain.toFixed(1)} > ${cover.toFixed(1)}`);
const zoomed = imagePrintDpi({
  naturalWidth: 2000,
  naturalHeight: 1500,
  boxWidth: 2304,
  boxHeight: 4608,
  pxPerInch: BANNER_PX_PER_INCH,
  objectFit: 'cover',
  imageScale: 2,
});
check('zooming the picture inside its frame halves the DPI', Math.abs(zoomed - cover / 2) < 0.001, `${zoomed}`);

const sharp = imagePrintDpi({
  naturalWidth: 4000,
  naturalHeight: 3000,
  boxWidth: 384,
  boxHeight: 288,
  pxPerInch: PAPER_PX_PER_INCH,
  objectFit: 'cover',
});
check('a 4 000 px photo in a 4 in frame is 1 000 dpi', Math.round(sharp) === 1000, String(Math.round(sharp)));
check('verdicts step from sharp to soft to hopeless', [
  dpiVerdict(150, 150),
  dpiVerdict(100, 150),
  dpiVerdict(60, 150),
].join(',') === 'ok,soft,low');
check('requiredPixels answers in source pixels', requiredPixels(48, 100) === 4800, String(requiredPixels(48, 100)));
check('paper exports at 192 dpi', exportDpi(letter) === 192, String(exportDpi(letter)));
check('a small banner exports at 96 dpi', exportDpi(byName('tarpaulin-2x3')) === 96, String(exportDpi(byName('tarpaulin-2x3'))));
check(
  'no export allocates more canvas than the cap',
  banners.every((preset) => {
    const scale = pdfRenderScale(preset);
    return preset.width * scale * preset.height * scale <= MAX_EXPORT_PIXELS * 1.01;
  })
);
check(
  'the biggest cut still exports at a usable resolution',
  banners.every((preset) => exportDpi(preset) >= 60),
  banners.map((preset) => `${preset.name}:${exportDpi(preset)}`).join(' ')
);

// PNG export aims at 300 DPI of the printed size — per page, and capped like the PDF.
check('a paper PNG is a real 300 DPI', pngExportDpi(letter) === PNG_TARGET_DPI, String(pngExportDpi(letter)));
check(
  'a banner PNG reports what it can actually do',
  pngExportDpi(byName('tarpaulin-2x3')) > 96 && pngExportDpi(byName('tarpaulin-4x8')) < PNG_TARGET_DPI,
  `${pngExportDpi(byName('tarpaulin-2x3'))} / ${pngExportDpi(byName('tarpaulin-4x8'))}`
);
check(
  'no PNG allocates more canvas than the cap',
  [...banners, letter].every((preset) => {
    const scale = pngRenderScale(preset);
    return preset.width * scale * preset.height * scale <= MAX_EXPORT_PIXELS * 1.01;
  })
);
check('degenerate inputs never divide by zero', imagePrintDpi({
  naturalWidth: 0,
  naturalHeight: 0,
  boxWidth: 10,
  boxHeight: 10,
  pxPerInch: 96,
}) === 0);

// ── The wiring ─────────────────────────────────────────────────────────────────────────────────────
const exporter = read('src/utils/pdfExport.ts');
const context = read('src/context/PublisherContext.tsx');
check('the PDF exporter asks printSize for the page box', exporter.includes('pdfPageBox('));
check(
  'the PDF exporter no longer treats a design pixel as an inch',
  !/page\.width \* ptPerIn/.test(exporter),
  'page.width * ptPerIn is the 96× bug'
);
check(
  'a page keeps the resolution it was created at',
  /pxPerInch: def\.pxPerInch \?\? PAPER_PX_PER_INCH/.test(context)
);
const chip = read('src/components/statusbar/ArtboardChip.tsx');
check('the size chip reads banners in feet', chip.includes('formatFeet(') && chip.includes('isBannerPage('));
const panel = read('src/components/sidebar/PropertiesPanel.tsx');
check('the inspector warns about the placed picture resolution', panel.includes('PrintResolution'));
check('the page card counts pictures below the target', panel.includes('PagePrintCheck'));

console.log(`tarpaulin: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} tarpaulin checks failed`);
  process.exit(1);
}
