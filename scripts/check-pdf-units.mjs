import { inchesToPixels, inchesToPoints, pixelsToPoints } from '../src/utils/printUnits.ts';

let failures = 0;
const close = (actual, expected, label, epsilon = 1e-9) => {
  const pass = Math.abs(actual - expected) <= epsilon;
  console.log(pass ? 'PASS' : 'FAIL', label, pass ? '' : `expected ${expected}, got ${actual}`);
  if (!pass) failures += 1;
};

close(pixelsToPoints(816), 612, 'Letter width is 612 PDF points (8.5 in)');
close(pixelsToPoints(1056), 792, 'Letter height is 792 PDF points (11 in)');
close(pixelsToPoints(794), 595.5, 'A4 width uses the 96 px/in conversion');
close(pixelsToPoints(1123), 842.25, 'A4 height uses the 96 px/in conversion');
close(inchesToPoints(0.125), 9, '0.125-inch bleed is 9 PDF points');
close(inchesToPixels(0.125, 2), 24, '0.125-inch bleed is 24 canvas pixels at 2x');
close(inchesToPixels(0.25, 2), 48, '0.25-inch bleed is 48 canvas pixels at 2x');
close(inchesToPoints(0.25), 18, '0.25-inch crop margin is 18 PDF points');

if (failures) {
  console.error(`\n${failures} PDF unit check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log('\nAll PDF unit checks passed.');
}
