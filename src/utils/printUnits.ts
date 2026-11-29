/**
 * Physical-unit conversions shared by PDF export and print preflight.
 *
 * Publisher pages are authored in CSS pixels at 96 px per inch. jsPDF uses points
 * (72 points per inch), while canvas bleed must be measured at the render scale.
 */
export const CSS_PIXELS_PER_INCH = 96;
export const PDF_POINTS_PER_INCH = 72;

export function pixelsToPoints(pixels: number): number {
  return (pixels / CSS_PIXELS_PER_INCH) * PDF_POINTS_PER_INCH;
}

export function inchesToPoints(inches: number): number {
  return inches * PDF_POINTS_PER_INCH;
}

/** Convert physical inches to canvas pixels at the requested render scale. */
export function inchesToPixels(inches: number, renderScale = 1): number {
  return inches * CSS_PIXELS_PER_INCH * renderScale;
}
