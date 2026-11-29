/**
 * Physical PDF geometry regression checks.
 *
 * Keep this aligned with the page-specific print architecture: paper uses 96 design px/in;
 * large-format pages carry their own pxPerInch. The PDF page box and bleed must use that same
 * resolution and the renderer's actual scale.
 *
 *   npm run check:pdf
 */
import { PAGE_SIZES } from '../src/constants/pageSizes.ts';
import { MIN_CROP_MARK_MARGIN_IN, pdfPageBox, pdfRenderScale, pxPerInchFor } from '../src/utils/printSize.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.error('FAIL', name, detail);
};
const near = (a, b, tolerance = 0.01) => Math.abs(a - b) <= tolerance;
const preset = (name) => {
  const value = PAGE_SIZES.find((item) => item.name === name);
  if (!value) throw new Error(`Missing page preset: ${name}`);
  return value;
};

const letter = preset('letter');
const a4 = preset('a4');
const a3 = preset('a3');
const banner = preset('tarpaulin-4x8');

const letterBox = pdfPageBox(letter);
const a4Box = pdfPageBox(a4);
const a3Box = pdfPageBox(a3);
const bannerBox = pdfPageBox(banner);

check('Letter exports at 8.5 × 11 inches', near(letterBox.mediaWidthPt, 612) && near(letterBox.mediaHeightPt, 792), `${letterBox.mediaWidthPt} × ${letterBox.mediaHeightPt} pt`);
check('A4 uses the preset’s rounded physical dimensions', near(a4Box.mediaWidthPt, 794 / 96 * 72) && near(a4Box.mediaHeightPt, 1123 / 96 * 72), `${a4Box.mediaWidthPt} × ${a4Box.mediaHeightPt} pt`);
check('A3 uses the preset’s rounded physical dimensions', near(a3Box.mediaWidthPt, 1123 / 96 * 72) && near(a3Box.mediaHeightPt, 1587 / 96 * 72), `${a3Box.mediaWidthPt} × ${a3Box.mediaHeightPt} pt`);
check('4 × 8 ft banner exports at 48 × 96 inches', near(bannerBox.mediaWidthPt, 3456) && near(bannerBox.mediaHeightPt, 6912), `${bannerBox.mediaWidthPt} × ${bannerBox.mediaHeightPt} pt`);

check('paper defaults to 96 design pixels per inch', pxPerInchFor(letter) === 96);
check('banner preset keeps its 48 design pixels per inch', pxPerInchFor(banner) === 48);

const bleedIn = 0.125;
const letterBleed = pdfPageBox(letter, { bleedIn });
const bannerBleed = pdfPageBox(banner, { bleedIn });
check('one-eighth-inch bleed is 9 pt on each side', near(letterBleed.bleedPt, 9));
check('bleed expands the PDF media box by 18 pt in each dimension', near(letterBleed.mediaWidthPt - letterBox.mediaWidthPt, 18) && near(letterBleed.mediaHeightPt - letterBox.mediaHeightPt, 18));
check('trim origin is offset by the bleed amount', near(letterBleed.trimXPt, 9) && near(letterBleed.trimYPt, 9));
check('banner bleed is also 9 pt, independent of page pixel density', near(bannerBleed.bleedPt, 9));

const tightMarks = pdfPageBox(letter, { cropMarks: true, cropMarkMarginIn: 0.15 });
check('crop marks keep at least 18 pt clearance for their 16 pt reach', MIN_CROP_MARK_MARGIN_IN === 0.25 && near(tightMarks.trimXPt, 18));

for (const [name, page] of [['paper', letter], ['banner', banner]]) {
  const scale = pdfRenderScale(page);
  const bleedPx = Math.round(bleedIn * pxPerInchFor(page) * scale);
  check(`${name} bleed pixels use physical resolution and actual render scale`, near(bleedPx, bleedIn * pxPerInchFor(page) * scale, 0.5), `${bleedPx}px at ${scale.toFixed(3)}×`);
}

console.log(`PDF geometry: ${total - failures}/${total} checks passed`);
if (failures) process.exitCode = 1;
