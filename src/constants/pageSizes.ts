import type { PageSizeDefinition } from '../types/publisher';

export const PAGE_SIZES: PageSizeDefinition[] = [
  {
    name: 'letter',
    displayName: 'Letter (8.5 × 11 in)',
    width: 816,
    height: 1056,
    category: 'Standard',
  },
  {
    name: 'a4',
    displayName: 'A4 (210 × 297 mm)',
    width: 794,
    height: 1123,
    category: 'Standard',
  },
  {
    // The reading-corner forms are printed as a folded A4 spread: one landscape sheet, 297 × 210 mm.
    name: 'a4-landscape',
    displayName: 'A4 Landscape (297 × 210 mm)',
    width: 1123,
    height: 794,
    category: 'Standard',
  },
  {
    name: 'tabloid',
    displayName: 'Tabloid (11 × 17 in)',
    width: 1056,
    height: 1632,
    category: 'Standard',
  },
  {
    name: 'a3',
    displayName: 'A3 (297 × 420 mm)',
    width: 1123,
    height: 1587,
    category: 'Standard',
  },
  {
    name: 'trifold',
    displayName: 'Trifold Brochure (11 × 8.5 in)',
    width: 1056,
    height: 816,
    category: 'Marketing',
  },
  {
    name: 'flyer',
    displayName: 'Marketing Flyer (8.5 × 11 in)',
    width: 816,
    height: 1056,
    category: 'Marketing',
  },
  {
    name: 'poster',
    displayName: 'Event Poster (12 × 18 in)',
    width: 1152,
    height: 1728,
    category: 'Marketing',
  },
  {
    name: 'hero-banner',
    displayName: 'Website Hero Banner (1920 × 640 px)',
    width: 1920,
    height: 640,
    category: 'Marketing',
  },
  {
    name: 'brand-logo',
    displayName: 'Brand Logo Square (512 × 512 px)',
    width: 512,
    height: 512,
    category: 'Card & Social',
  },
  {
    name: 'certificate',
    displayName: 'Award Certificate (11 × 8.5 in)',
    width: 1056,
    height: 816,
    category: 'Card & Social',
  },
  {
    name: 'business-card',
    displayName: 'Business Card (3.5 × 2 in)',
    width: 336,
    height: 192,
    category: 'Card & Social',
  },
  {
    name: 'postcard',
    displayName: 'Postcard (6 × 4 in)',
    width: 576,
    height: 384,
    category: 'Card & Social',
  },
  {
    name: 'greeting-card',
    displayName: 'Greeting Card (5 × 7 in)',
    width: 480,
    height: 672,
    category: 'Card & Social',
  },
  {
    name: 'ig-post',
    displayName: 'Instagram Post (1080 × 1080 px)',
    width: 1080,
    height: 1080,
    category: 'Card & Social',
  },
  {
    name: 'ig-story',
    displayName: 'Instagram Story / Reel (1080 × 1920 px)',
    width: 1080,
    height: 1920,
    category: 'Card & Social',
  },
  {
    name: 'yt-thumb',
    displayName: 'YouTube Thumbnail (1280 × 720 px)',
    width: 1280,
    height: 720,
    category: 'Card & Social',
  },
  {
    name: 'slideshow',
    displayName: '16:9 Slideshow (1280 × 720 px)',
    width: 1280,
    height: 720,
    category: 'Card & Social',
  },
  {
    name: 'fb-cover',
    displayName: 'Facebook Cover (820 × 312 px)',
    width: 820,
    height: 312,
    category: 'Card & Social',
  },
  {
    name: 'linkedin-banner',
    displayName: 'LinkedIn Banner (1584 × 396 px)',
    width: 1584,
    height: 396,
    category: 'Card & Social',
  },
  /*
   * Tarpaulin — the sizes a Philippine print shop actually cuts, in feet, because that is how they are
   * priced (per square foot) and how they are ordered ("four by eight, two eyelets a foot").
   *
   * These are the only presets that do not use the paper resolution. A 4 × 8 ft banner is 384 × 768
   * design inches; at 96 px/in that is a 36 864 px wide page, which no browser will paint and no laptop
   * will scroll. At 48 px/in it is 2 304 × 4 608 — the same order of magnitude as a big tarpapel — and
   * the page still carries its own `pxPerInch`, so the physical size in the PDF, the size readout and the
   * placed-image DPI all stay truthful. `docs/tarpaulin.md`.
   *
   * `printDpi` follows the trade: 150 up to four feet (read from a few steps away), 100 beyond it (read
   * from across a room). Nothing is gained by printing a 4 × 8 ft banner at 300.
   */
  {
    name: 'tarpaulin-2x3',
    displayName: 'Tarpaulin 2 × 3 ft',
    width: 1152,
    height: 1728,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 150,
  },
  {
    name: 'tarpaulin-2x4',
    displayName: 'Tarpaulin 2 × 4 ft',
    width: 1152,
    height: 2304,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 150,
  },
  {
    name: 'tarpaulin-3x4',
    displayName: 'Tarpaulin 3 × 4 ft',
    width: 1728,
    height: 2304,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 150,
  },
  {
    name: 'tarpaulin-4x6',
    displayName: 'Tarpaulin 4 × 6 ft',
    width: 2304,
    height: 3456,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 100,
  },
  {
    name: 'tarpaulin-2x8',
    displayName: 'Tarpaulin 2 × 8 ft',
    width: 1152,
    height: 4608,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 100,
  },
  {
    name: 'tarpaulin-3x8',
    displayName: 'Tarpaulin 3 × 8 ft',
    width: 1728,
    height: 4608,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 100,
  },
  {
    name: 'tarpaulin-4x8',
    displayName: 'Tarpaulin 4 × 8 ft',
    width: 2304,
    height: 4608,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 100,
  },
  {
    name: 'tarpaulin-4x10',
    displayName: 'Tarpaulin 4 × 10 ft',
    width: 2304,
    height: 5760,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 100,
  },
  {
    name: 'tarpaulin-6x8',
    displayName: 'Tarpaulin 6 × 8 ft',
    width: 3456,
    height: 4608,
    category: 'Tarpaulin',
    pxPerInch: 48,
    printDpi: 100,
  },
];
