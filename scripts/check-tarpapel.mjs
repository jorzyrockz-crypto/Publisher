/**
 * Checks for the tarpapel template builder and any school specs that are registered.
 *
 * No built-in tarpapel posters are currently registered. Keep a tiny in-memory fixture here so the
 * shared A4-grid builder remains covered while replacements are pending; real specs added later are
 * checked for canvas dimensions, seams, page bounds and shipped assets below.
 *
 *   npm run check:tarpapel
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';
import {
  tarpapelCanvasElements,
  tarpapelGeometry,
  tarpapelToProject,
} from '../src/constants/tarpapelTemplateEngine.ts';
import { SCHOOL_TARPAPEL_TEMPLATES, seamBands as specSeamBands } from '../src/constants/schoolTarpapelTemplates.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PX_PER_MM = 794 / 210;
const RETIRED_IDS = [
  'tarpapel-letter-welcome',
  'tarpapel-a4-birthday',
  'tarpapel-legal-pep',
  'tarpapel-tabloid-stage',
  'tarpapel-buwan-ng-wika',
  'tarpapel-reading-corner',
  'tarpapel-graduation-backdrop',
  'tarpapel-nutrition-month',
  'tarpapel-pta-meeting',
  'tarpapel-pasko',
  'champs-tarpapel-3x2',
  'champs-tarpapel-tree',
  'champs-wordwall-2x2',
];

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
let TEMPLATE_DEFINITIONS;
try {
  ({ TEMPLATE_DEFINITIONS } = await server.ssrLoadModule('/src/constants/templates.ts'));
} finally {
  await server.close();
}

let fail = 0;
const ok = (condition, message) => {
  if (!condition) {
    fail += 1;
    console.log('FAIL', message);
  }
};

/* The old school and Champs posters must not silently return to the live catalogue. */
const retired = TEMPLATE_DEFINITIONS.filter((template) => RETIRED_IDS.includes(template.id));
ok(retired.length === 0, `retired tarpapel templates are still registered: ${retired.map((t) => t.id).join(', ')}`);
console.log(`retired tarpapel templates: ${RETIRED_IDS.length} IDs absent from the catalogue`);

/* Exercise the shared engine without keeping a design in the catalogue. */
const fixture = {
  id: 'tarpapel-engine-fixture',
  name: 'Tarpapel engine fixture',
  description: 'Internal geometry fixture; not registered in the catalogue.',
  category: 'Tarpapel',
  packId: 'check-only',
  thumbnailColor: '#ffffff',
  thumbnailGradient: 'linear-gradient(135deg, #ffffff, #eeeeee)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#ffffff',
  layers: [
    { id: 'background', type: 'shape', fill: '#ffffff', x: 0, y: 0, w: 1, h: 1 },
    {
      id: 'headline',
      type: 'text',
      text: 'CHECK',
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontSizePt: 24,
      color: '#111827',
      align: 'center',
      x: 0.38,
      y: 0.2,
      w: 0.24,
      h: 0.08,
    },
  ],
};
const fixtureGeometry = tarpapelGeometry(fixture);
const fixtureProject = tarpapelToProject(fixture);
const fixtureElements = tarpapelCanvasElements(fixture);
ok(
  fixtureGeometry.canvasWidth === 3293 && fixtureGeometry.canvasHeight === 1550,
  `3×2 A4 geometry is ${fixtureGeometry.canvasWidth}×${fixtureGeometry.canvasHeight}, expected 3293×1550 px`
);
ok(fixtureGeometry.sheets.length === 6, `3×2 geometry has ${fixtureGeometry.sheets.length} sheets, expected 6`);
ok(
  fixtureProject.pages.length === 1 &&
    fixtureProject.pages[0].width === fixtureGeometry.canvasWidth &&
    fixtureProject.pages[0].height === fixtureGeometry.canvasHeight,
  'the spec builder must make one page at the assembled poster size'
);
ok(fixtureProject.pages[0].elements.length === fixtureElements.length, 'the project page lost spec layers');
const fixtureMmW = fixtureGeometry.canvasWidth / PX_PER_MM;
const fixtureMmH = fixtureGeometry.canvasHeight / PX_PER_MM;
ok(
  Math.abs(fixtureMmW - fixture.canvas.widthMm) < 2 && Math.abs(fixtureMmH - fixture.canvas.heightMm) < 2,
  `fixture canvas ${fixture.canvas.widthMm}×${fixture.canvas.heightMm} mm does not match the A4 grid`
);

/* Three ways to say where the glue lands are covered by the seam envelope. */
const geometrySeamBands = (geo) => {
  const bands = new Map();
  for (const sheet of geo.sheets) {
    if (sheet.col > 0) {
      bands.set(`x${sheet.x}`, ['x', sheet.x / geo.canvasWidth, (sheet.x + geo.overlap) / geo.canvasWidth]);
    }
    if (sheet.row > 0) {
      bands.set(`y${sheet.y}`, ['y', sheet.y / geo.canvasHeight, (sheet.y + geo.overlap) / geo.canvasHeight]);
    }
  }
  return [...bands.values()];
};
const fixtureBands = geometrySeamBands(fixtureGeometry);
const fixtureTextHits = fixtureElements.filter((element) => {
  if (element.type !== 'text') return false;
  const x0 = element.x / fixtureGeometry.canvasWidth;
  const x1 = (element.x + element.width) / fixtureGeometry.canvasWidth;
  const y0 = element.y / fixtureGeometry.canvasHeight;
  const y1 = (element.y + element.height) / fixtureGeometry.canvasHeight;
  return fixtureBands.some(([axis, start, end]) => {
    const lo = axis === 'x' ? x0 : y0;
    const hi = axis === 'x' ? x1 : y1;
    return lo < end && hi > start;
  });
});
ok(fixtureTextHits.length === 0, 'the engine fixture headline unexpectedly crosses a glue seam');
console.log(`engine fixture: ${fixtureProject.pages[0].width}×${fixtureProject.pages[0].height}px from ${fixtureGeometry.sheets.length} sheets`);

/* Validate every school tarpapel spec added to the catalogue in the future. */
for (const spec of SCHOOL_TARPAPEL_TEMPLATES) {
  const geo = tarpapelGeometry(spec);
  const project = tarpapelToProject(spec);
  const page = project.pages[0];
  const mmW = geo.canvasWidth / PX_PER_MM;
  const mmH = geo.canvasHeight / PX_PER_MM;

  ok(project.pages.length === 1, `${spec.id}: opens with ${project.pages.length} pages, expected 1`);
  ok(
    page.width === geo.canvasWidth && page.height === geo.canvasHeight,
    `${spec.id}: page ${page.width}×${page.height} is not the assembled canvas ${geo.canvasWidth}×${geo.canvasHeight}`
  );
  ok(
    Math.abs(mmW - spec.canvas.widthMm) < 2 && Math.abs(mmH - spec.canvas.heightMm) < 2,
    `${spec.id}: canvas says ${spec.canvas.widthMm}×${spec.canvas.heightMm} mm, grid adds up to ${mmW.toFixed(0)}×${mmH.toFixed(0)} mm`
  );

  const nominal = specSeamBands(spec.tiling.orientation, spec.tiling.cols, spec.tiling.rows);
  const envelope = (...lists) => {
    const all = lists.flat().map(([start, end]) => [start, end]).sort((left, right) => left[0] - right[0]);
    const merged = [];
    for (const run of all) {
      const last = merged.at(-1);
      if (last && run[0] <= last[1]) last[1] = Math.max(last[1], run[1]);
      else merged.push(run);
    }
    return merged;
  };
  const SLACK = 0.007;
  const bands = [
    ...envelope(
      nominal.columns,
      geometrySeamBands(geo).filter(([axis]) => axis === 'x').map(([, start, end]) => [start, end])
    ).map(([start, end]) => ['x', Math.max(0, start - SLACK), Math.min(1, end + SLACK)]),
    ...envelope(
      nominal.rows,
      geometrySeamBands(geo).filter(([axis]) => axis === 'y').map(([, start, end]) => [start, end])
    ).map(([start, end]) => ['y', Math.max(0, start - SLACK), Math.min(1, end + SLACK)]),
  ];
  const elements = tarpapelCanvasElements(spec);
  const cards = elements.filter((element) => element.type === 'shape' && element.fillColor && element.width > 0);
  const backed = (element) =>
    cards.some(
      (card) =>
        element.x >= card.x + 8 &&
        element.y >= card.y + 8 &&
        element.x + element.width <= card.x + card.width - 8 &&
        element.y + element.height <= card.y + card.height - 8
    );

  let offPage = 0;
  let empty = 0;
  let missing = 0;
  const textHits = [];
  for (const element of elements) {
    const x0 = element.x / geo.canvasWidth;
    const x1 = (element.x + element.width) / geo.canvasWidth;
    const y0 = element.y / geo.canvasHeight;
    const y1 = (element.y + element.height) / geo.canvasHeight;
    if (x0 < -0.001 || y0 < -0.001 || x1 > 1.001 || y1 > 1.001) offPage += 1;

    if (element.type === 'image') {
      if (!element.src) empty += 1;
      else if (!element.src.startsWith('data:') && !existsSync(`${ROOT}public/${element.src.replace(/^\.\//, '')}`)) missing += 1;
    }
    if (element.type !== 'text' || backed(element)) continue;
    for (const [axis, start, end] of bands) {
      const lo = axis === 'x' ? x0 : y0;
      const hi = axis === 'x' ? x1 : y1;
      if (lo < end - 0.002 && hi > start + 0.002) textHits.push(`${element.name}[${axis}]`);
    }
  }

  ok(offPage === 0, `${spec.id}: ${offPage} layers fall off the page`);
  ok(empty === 0, `${spec.id}: ${empty} empty image slots`);
  ok(missing === 0, `${spec.id}: ${missing} image paths are missing from public/`);
  ok(textHits.length === 0, `${spec.id}: type on the glue strip — ${textHits.join(', ')}`);

  const footerText = spec.layers.filter((layer) => layer.type === 'text' && layer.id.startsWith('footer-'));
  ok(footerText.length > 0, `${spec.id}: has editable footer copy`);
  for (const layer of footerText) {
    ok(layer.x >= 0.1 && layer.x + layer.w <= 0.9, `${spec.id}/${layer.id}: footer needs 10% horizontal margins`);
  }

  console.log(
    `${spec.id}: 1 page ${page.width}×${page.height}px = ${mmW.toFixed(0)}×${mmH.toFixed(0)} mm, ` +
      `${elements.length} layers, ${bands.length} seams, ${textHits.length} text hits`
  );
}

if (SCHOOL_TARPAPEL_TEMPLATES.length === 0) {
  console.log('school tarpapels: 0 templates registered (ready for replacement)');
}

console.log(fail === 0 ? 'ALL CHECKS PASSED' : `${fail} FAILURES`);
process.exitCode = fail === 0 ? 0 : 1;
