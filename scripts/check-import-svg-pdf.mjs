/**
 * The SVG & PDF importer.
 *
 * An importer is the one feature where "mostly right" is worse than broken: a shape half a page off, a logo in black
 * instead of its brand colour, a PDF page that comes back mirrored. Nobody notices those in a diff, and everybody
 * notices them on a tarpapel. So this gate checks the three things that actually go wrong, in the order they go wrong:
 *
 *   1. **The mapping.** Every SVG node has to become a real element of the app's own types — a `<rect rx>` a rounded
 *      rectangle, a `<circle>` a circle, a `<path>` a merged path, a `<text>` a text box, an `<image>` a picture —
 *      with finite geometry, inside the page, and with `fill="none"` / `stroke="none"` mapped the way the renderers
 *      already understand them.
 *   2. **The geometry.** A `viewBox` origin that is not zero, a `<g transform>`, a path with relative commands: each
 *      has a right answer, and getting it wrong shifts the whole drawing. These are asserted as numbers, then the
 *      whole drawing is checked to fit inside the page with its padding.
 *   3. **The undo.** An import is one gesture. It is committed through the real provider, and one Undo has to take the
 *      whole file back — layers, pages and all.
 *
 * The PDF half cannot be rendered here (jsdom has no canvas and no worker), so it is checked for the parts that do not
 * need rendering: the error sentences for a broken and a password-protected file, the baseline→top conversion, the
 * page units, and the wiring that makes the pages land as pages.
 *
 *   npm run check:import-svg-pdf
 */
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.DOMParser = window.DOMParser;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.MouseEvent = window.MouseEvent;
globalThis.Event = window.Event;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
Object.defineProperty(window, 'localStorage', { value: globalThis.localStorage, configurable: true });
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 1;
    this.naturalHeight = 1;
  }
};

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const m = await server.ssrLoadModule('./src/utils/importSvgPdf.ts');

const PAGE_W = 800;
const PAGE_H = 600;

/* ── 1. the mapping ─────────────────────────────────────────────────────────────────────────────── */

// The file the brief describes: a rounded rect, a circle, a text run, a picture — plus the path, the nested group and
// the primitives that would each fail differently.
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 100">
  <rect x="10" y="10" width="60" height="40" rx="8" fill="#ff0000"/>
  <circle cx="120" cy="30" r="20" fill="none" stroke="#00ff00" stroke-width="2"/>
  <ellipse cx="170" cy="30" rx="15" ry="8" fill="#123456"/>
  <text x="10" y="90" font-size="14" fill="#334455">Hello world</text>
  <image x="100" y="60" width="40" height="20" href="data:image/png;base64,iVBORw0KGgo="/>
  <path d="M 0 0 L 20 0 L 10 20 Z" fill="#0000ff"/>
  <polygon points="150,60 180,60 165,90" fill="#00ff00"/>
  <g transform="translate(5,5)"><rect x="0" y="0" width="10" height="10" fill="#abc"/></g>
</svg>`;

const elements = m.parseSvgToElements(SVG, PAGE_W, PAGE_H, 1);
const byType = (type) => elements.filter((element) => element.type === type);
const shapes = byType('shape');
const texts = byType('text');
const images = byType('image');

check('the SVG parses into elements at all', elements.length >= 8, `${elements.length}`);
check('…a <rect> becomes a shape', shapes.length >= 5, `${shapes.length} shapes`);
check('…a <text> becomes a text box', texts.length === 1, `${texts.length}`);
check('…an <image> becomes a picture', images.length === 1, `${images.length}`);
check('…and nothing invents a type the app does not have', elements.every((e) => ['shape', 'text', 'image'].includes(e.type)));

const rect = shapes.find((s) => s.cornerRadius);
check('the rounded rect keeps its radius', Boolean(rect) && rect.cornerRadius > 0, rect && String(rect.cornerRadius));
check('…and is a rounded-rect, not a rectangle with a stray number', rect?.shapeType === 'rounded-rect', rect?.shapeType);
check('…in its fill colour', rect?.fillColor === '#ff0000', rect?.fillColor);

const circle = shapes.find((s) => s.shapeType === 'circle');
check('a <circle> is a circle', Boolean(circle));
check('…with a square box around its centre', circle && Math.abs(circle.width - circle.height) < 0.5, circle && `${circle.width}x${circle.height}`);
check('fill="none" is our transparent, not black', circle?.fillColor === 'transparent', circle?.fillColor);
check('…and its stroke came through', circle?.strokeColor === '#00ff00' && circle.strokeWidth > 0, `${circle?.strokeColor} / ${circle?.strokeWidth}`);
check('a stroke="none" rect is strokeWidth 0', rect?.strokeWidth === 0, String(rect?.strokeWidth));
check('a stroke of none is not painted black', rect?.strokeColor === 'transparent', rect?.strokeColor);

check('the text kept its words', texts[0]?.text === 'Hello world', texts[0]?.text);
check('…in the source colour', texts[0]?.color === '#334455', texts[0]?.color);
check(
  '…and is a complete text box — every field the editor requires is there',
  ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'textDecoration', 'textAlign', 'verticalAlign', 'columns', 'columnGap', 'lineHeight', 'padding'].every(
    (field) => texts[0][field] !== undefined
  ),
  Object.keys(texts[0] ?? {}).join(',')
);
check('the picture kept its src', images[0]?.src.startsWith('data:image/png'), images[0]?.src?.slice(0, 20));

const path = shapes.find((s) => s.shapeType === 'merged');
check('a <path> becomes a merged shape with real geometry', Boolean(path) && Boolean(path.mergedPath), path?.mergedPath);
check(
  '…with the base size the renderer scales it by',
  path && path.mergedBaseWidth === 20 && path.mergedBaseHeight === 20,
  `${path?.mergedBaseWidth}x${path?.mergedBaseHeight}`
);
// A path authored away from the origin is rebased into its own box, or the shape would draw at (0,0) and be clipped
// by a frame that starts somewhere else. A path already at the origin needs no wrapper, and gets none.
check(
  'a path drawn away from the origin is rebased into its own box',
  m.rebasePath('M 100 50 L 120 50', { x: 100, y: 50 }) === 'translate(-100 -50) M 100 50 L 120 50',
  m.rebasePath('M 100 50 L 120 50', { x: 100, y: 50 })
);
check('…and one already at the origin is left exactly as written', m.rebasePath('M 0 0 L 20 0', { x: 0, y: 0 }) === 'M 0 0 L 20 0');
check(
  '…which is what happens in a real import of an off-origin path',
  (() => {
    const off = m.parseSvgToElements(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><path d="M 100 50 L 120 50" stroke="#000" fill="none"/></svg>',
      PAGE_W,
      PAGE_H,
      1
    )[0];
    return off.mergedPath.startsWith('translate(-100 -50)') && Math.round(off.mergedBaseWidth) === 20;
  })()
);
check('a <polygon> is geometry too, not a bounding rectangle', shapes.filter((s) => s.shapeType === 'merged').length >= 2);

/* ── 2. geometry: finite, on the page, and in the right place ──────────────────────────────────── */

check(
  'every element has finite geometry',
  elements.every(
    (e) => ['x', 'y', 'width', 'height', 'zIndex', 'rotation'].every((field) => Number.isFinite(e[field])) && e.width > 0 && e.height > 0
  ),
  elements.filter((e) => !(Number.isFinite(e.x) && Number.isFinite(e.width) && e.width > 0)).map((e) => e.type).join(',')
);
check(
  'nothing is imported off the canvas',
  elements.every((e) => e.x >= 0 && e.y >= 0 && e.x + e.width <= PAGE_W + 0.01 && e.y + e.height <= PAGE_H + 0.01),
  elements
    .filter((e) => e.x < 0 || e.y < 0 || e.x + e.width > PAGE_W + 0.01 || e.y + e.height > PAGE_H + 0.01)
    .map((e) => `${e.type} ${Math.round(e.x)},${Math.round(e.y)} ${Math.round(e.width)}x${Math.round(e.height)}`)
    .join(' | ')
);
check('z-order is assigned, not left at zero', new Set(elements.map((e) => e.zIndex)).size === elements.length);
check('startZIndex is honoured', m.parseSvgToElements(SVG, PAGE_W, PAGE_H, 10)[0].zIndex === 10);

// The fit itself: the drawing is 200 × 100, so on an 800 × 600 page with 6% padding it is 696 px wide and centred.
const frame = m.fitFrame(200, 100, PAGE_W, PAGE_H, 0.06);
// 6% padding on each side of 800 px leaves 88% = 704 px of usable width — the padding is part of the design, so the
// number is asserted as `pageWidth × (1 − 2 × padding)` rather than as a magic constant.
check('a wide drawing fits by width, inside the padding', Math.abs(frame.scale * 200 - PAGE_W * 0.88) < 0.5, String(frame.scale * 200));
check('…and the padding really is 6% a side', Math.abs(frame.scale * 200 - 704) < 0.5 && frame.offsetX >= 0, `${frame.scale * 200}`);
check('…and is centred horizontally', Math.abs(frame.offsetX - (PAGE_W - 200 * frame.scale) / 2) < 0.01);
check('…and vertically', Math.abs(frame.offsetY - (PAGE_H - 100 * frame.scale) / 2) < 0.01);
check('a tall drawing fits by height instead', (() => {
  const tall = m.fitFrame(100, 200, PAGE_W, PAGE_H, 0.06);
  return Math.abs(tall.scale * 200 - 528) < 0.5;
})());
check('a drawing that already fits is not blown up past the padding', m.fitFrame(200, 100, 200, 100, 0.06).scale < 1);

/*
 * The safety net, tested where it is actually needed. A drawing that fits needs no clamping — every fixture above
 * already fits, which is why removing `clampToPage` broke nothing until this case existed. A transform that throws a
 * child outside the artboard is the case that reaches it.
 */
const escaped = m.parseSvgToElements(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
     <g transform="translate(-400,-400)"><rect x="0" y="0" width="20" height="20" fill="#000"/></g>
     <g transform="translate(900,900)"><rect x="0" y="0" width="20" height="20" fill="#000"/></g>
   </svg>`,
  PAGE_W,
  PAGE_H,
  1
);
check(
  'a transform that throws a child outside the page is caught, not imported off-canvas',
  escaped.length === 2 &&
    escaped.every((e) => e.x >= 0 && e.y >= 0 && e.x + e.width <= PAGE_W + 0.01 && e.y + e.height <= PAGE_H + 0.01),
  escaped.map((e) => `${Math.round(e.x)},${Math.round(e.y)}`).join(' | ')
);
check('…and a box that was already inside is not moved at all', (() => {
  const inside = m.parseSvgToElements(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="40" y="40" width="20" height="20" fill="#000"/></svg>',
    PAGE_W,
    PAGE_H,
    1
  );
  const raw = inside[0];
  const clamped = m.clampToPage(raw, PAGE_W, PAGE_H);
  return clamped === raw;
})());

// A viewBox whose origin is not zero: the drawing starts at (100, 40), and must land on the page, not above it.
const offsetSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="100 40 100 100"><rect x="100" y="40" width="100" height="100" fill="#000000"/></svg>`;
const offsetRect = m.parseSvgToElements(offsetSvg, PAGE_W, PAGE_H, 1)[0];
check(
  'a viewBox origin that is not zero does not push the drawing off the page',
  offsetRect.x >= 0 && offsetRect.y >= 0 && offsetRect.x + offsetRect.width <= PAGE_W && offsetRect.y + offsetRect.height <= PAGE_H,
  `${Math.round(offsetRect.x)},${Math.round(offsetRect.y)} ${Math.round(offsetRect.width)}x${Math.round(offsetRect.height)}`
);

// A group transform: the child moves by the group's translate, scaled into the page.
const grouped = m.parseSvgToElements(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="translate(50,50)"><rect x="0" y="0" width="10" height="10" fill="#000"/></g></svg>`,
  PAGE_W,
  PAGE_H,
  1
);
const plain = m.parseSvgToElements(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="0" y="0" width="10" height="10" fill="#000"/></svg>`,
  PAGE_W,
  PAGE_H,
  1
);
// A 100 × 100 viewBox on an 800 × 600 page fits by height (528 px), so 50 units is 50 × 5.28 = 264 px. Getting this
// wrong is how a grouped logo lands a few pixels from where it belongs — the bug this check was written for.
const groupedFrame = m.fitFrame(100, 100, PAGE_W, PAGE_H, 0.06);
check(
  'a <g transform="translate"> moves its child by the translate, in page units',
  Math.abs(grouped[0].x - plain[0].x - 50 * groupedFrame.scale) < 0.01 &&
    Math.abs(grouped[0].y - plain[0].y - 50 * groupedFrame.scale) < 0.01,
  `${(grouped[0].x - plain[0].x).toFixed(1)}, ${(grouped[0].y - plain[0].y).toFixed(1)} (expected ${(50 * groupedFrame.scale).toFixed(1)})`
);
check('…and does not resize it', Math.abs(grouped[0].width - plain[0].width) < 0.01);

// Path bounds: absolute and relative commands, curves, arcs.
check('path bounds read absolute commands', JSON.stringify(m.pathBounds('M 10 20 L 30 20 L 20 40 Z')) === JSON.stringify({ x: 10, y: 20, width: 20, height: 20 }));
check(
  'path bounds follow relative commands',
  JSON.stringify(m.pathBounds('M 10 10 l 10 0 l 0 10 z')) === JSON.stringify({ x: 10, y: 10, width: 10, height: 10 }),
  JSON.stringify(m.pathBounds('M 10 10 l 10 0 l 0 10 z'))
);
check('path bounds include curve control points, generously rather than tightly', (() => {
  const box = m.pathBounds('M 0 0 C 0 20 20 20 20 0');
  return box.y === 0 && box.height >= 20;
})());
check('path bounds survive an arc', m.pathBounds('M 0 0 A 10 10 0 0 1 20 0').width === 20);
check('a malformed path does not hang the parser', (() => {
  const started = Date.now();
  const box = m.pathBounds('M 0 0 L 10 G 30 30 nonsense');
  return Date.now() - started < 500 && Number.isFinite(box.width);
})());

check('rgb() paint becomes a hex', m.toHexColour('rgb(255, 0, 0)') === '#ff0000', m.toHexColour('rgb(255, 0, 0)'));
check('shorthand hex is expanded', m.toHexColour('#abc') === '#aabbcc');
check('an unknown paint is left alone rather than dropped', m.toHexColour('hsl(10, 20%, 30%)') === 'hsl(10, 20%, 30%)');
check('a gradient reference borrows its first stop', (() => {
  const withGradient = m.parseSvgToElements(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
       <defs><linearGradient id="g"><stop offset="0" stop-color="#ff8800"/><stop offset="1" stop-color="#0088ff"/></linearGradient></defs>
       <rect x="0" y="0" width="10" height="10" fill="url(#g)"/>
     </svg>`,
    PAGE_W,
    PAGE_H,
    1
  );
  return withGradient[0].fillColor === '#ff8800';
})());
check('style="fill:…" is read as well as the attribute', (() => {
  const styled = m.parseSvgToElements(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect x="0" y="0" width="10" height="10" style="fill:#abcdef;stroke-width:3"/></svg>`,
    PAGE_W,
    PAGE_H,
    1
  );
  return styled[0].fillColor === '#abcdef';
})());
check('a broken file says so in words', (() => {
  try {
    m.parseSvgToElements('<svg><rect', PAGE_W, PAGE_H, 1);
    return false;
  } catch (error) {
    return /valid SVG/.test(error.message);
  }
})());
check('a file with no <svg> says so too', (() => {
  try {
    m.parseSvgToElements('<html><body>nope</body></html>', PAGE_W, PAGE_H, 1);
    return false;
  } catch (error) {
    return /no <svg>/.test(error.message);
  }
})());

/* ── 3. the PDF half: units, sentences, and the baseline ───────────────────────────────────────── */

check(
  'a password-protected PDF says what to do about it',
  /password/i.test(m.pdfErrorMessage({ name: 'PasswordException' }, 'notes.pdf')) &&
    /save a copy/i.test(m.pdfErrorMessage({ name: 'PasswordException' }, 'notes.pdf')),
  m.pdfErrorMessage({ name: 'PasswordException' }, 'notes.pdf')
);
check(
  'a damaged PDF is named as damaged rather than "InvalidPDFException"',
  /not a readable PDF|damaged/i.test(m.pdfErrorMessage({ name: 'InvalidPDFException' }, 'notes.pdf')) &&
    !/InvalidPDFException/.test(m.pdfErrorMessage({ name: 'InvalidPDFException' }, 'notes.pdf'))
);
check('an unknown failure still names the file', m.pdfErrorMessage(new Error('boom'), 'notes.pdf').includes('notes.pdf'));

/*
 * The text maths, against a PDF that pdfjs itself parses.
 *
 * A hand-written four-object PDF with one line of real Helvetica, loaded through the real `getTextContent()`, so the
 * transform matrix under test is the one pdfjs produces rather than one this file made up. That distinction matters:
 * a fixture with a transform I invented checks my arithmetic against my own arithmetic.
 */
const pdfBytes = new TextEncoder().encode(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj
4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
5 0 obj<</Length 44>>stream
BT /F1 24 Tf 72 700 Td (Hello) Tj ET
endstream
endobj
trailer<</Root 1 0 R>>
%%EOF`);
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const pdfDoc = await pdfjs.getDocument({
  data: pdfBytes,
  isEvalSupported: false,
  disableFontFace: true,
  // The same font data the app ships, so this probe draws the same glyphs the app will.
  standardFontDataUrl: decodeURIComponent(new URL('../public/pdf-standard-fonts/', import.meta.url).pathname),
}).promise;
const pdfPageProxy = await pdfDoc.getPage(1);
const pdfPoints = pdfPageProxy.getViewport({ scale: 1 });
check('a real PDF reports the paper in points', pdfPoints.width === 612 && pdfPoints.height === 792, `${pdfPoints.width}x${pdfPoints.height}`);

const content = await pdfPageProxy.getTextContent();
const pdfText = m.pdfTextElements(content.items, pdfPoints.width, pdfPoints.height, 1);
check('the PDF\'s own text comes back as a text box', pdfText.length === 1 && pdfText[0].text === 'Hello', JSON.stringify(pdfText.map((t) => t.text)));
check(
  '…positioned at its baseline, flipped to measure down from the top',
  // 24 pt Helvetica at (72, 700) on a 792 pt page: the box top is 792 − 700 − 24 ≈ 68, not 700.
  Math.abs(pdfText[0].y - 68) <= 2,
  String(pdfText[0].y)
);
check('…at the right x', Math.abs(pdfText[0].x - 72) <= 1, String(pdfText[0].x));
check('…sized from the PDF\'s font matrix, not from a guess', pdfText[0].fontSize === 24, String(pdfText[0].fontSize));
check(
  '…wide enough for its own glyphs',
  pdfText[0].width >= 55 && pdfText[0].width <= 70,
  String(pdfText[0].width)
);
check('…inside its page', pdfText.every((t) => t.x >= 0 && t.y >= 0 && t.x + t.width <= 612 && t.y + t.height <= 792));
check(
  'text drawn in the margin is pulled onto the page, not dropped',
  (() => {
    const pulled = m.pdfTextElements([{ str: 'margin', transform: [12, 0, 0, 12, -40, 800], width: 40, height: 12 }], 612, 792, 1);
    return pulled.length === 1 && pulled[0].x === 0 && pulled[0].y === 0;
  })()
);
check(
  'styled, ligatured text from pdfjs\'s EOL markers is skipped, not turned into an empty box',
  m.pdfTextElements([{ str: '', transform: [12, 0, 0, 12, 10, 10] }, { str: '   ', transform: [12, 0, 0, 12, 10, 10] }], 612, 792, 1).length === 0
);
await pdfDoc.destroy();

const pdfPage = m.buildImportedPage(
  {
    width: 612,
    height: 792,
    units: 'points',
    elements: [
      { id: 'a', type: 'image', src: 'data:image/png;base64,x', x: 0, y: 0, width: 612, height: 792, rotation: 0, zIndex: 0 },
      { id: 'b', type: 'text', text: 'Hello', fontFamily: 'Segoe UI', fontSize: 12, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', color: '#111827', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 16, lineHeight: 1.2, padding: 0, x: 72, y: 100, width: 200, height: 16, rotation: 0, zIndex: 1 },
    ],
  },
  { margins: { top: 40, right: 40, bottom: 40, left: 40 } },
  'notes',
  0
);
check(
  'a Letter PDF becomes a Letter page, not a page three-quarters the size',
  Math.abs(pdfPage.width - 816) <= 2 && Math.abs(pdfPage.height - 1056) <= 2,
  `${pdfPage.width}x${pdfPage.height}`
);
check('…named by the paper it is', pdfPage.pageSizeName === 'letter', String(pdfPage.pageSizeName));
check(
  '…with its layers scaled into the same units, so the picture still covers the page',
  Math.abs(pdfPage.elements[0].width - pdfPage.width) <= 2 && Math.abs(pdfPage.elements[0].height - pdfPage.height) <= 2,
  `${pdfPage.elements[0].width}x${pdfPage.elements[0].height}`
);
check('…and the text box scaled with it', Math.abs(pdfPage.elements[1].x - 96) <= 2, String(pdfPage.elements[1].x));
check('…re-indexed from zero, so the picture is behind the words', pdfPage.elements[0].zIndex === 0 && pdfPage.elements[1].zIndex === 1);

const svgPage = m.buildImportedPage(
  { width: PAGE_W, height: PAGE_H, units: 'pixels', elements: [], name: 'drawing' },
  { margins: { top: 40, right: 40, bottom: 40, left: 40 } },
  'drawing',
  0
);
check('an SVG is NOT rescaled — it was already fitted to the page', svgPage.width === PAGE_W && svgPage.height === PAGE_H, `${svgPage.width}x${svgPage.height}`);
check('…and an unfamiliar size keeps its own dimensions rather than borrowing a name', svgPage.pageSizeName === undefined, String(svgPage.pageSizeName));

check('the importer accepts exactly the two formats, and says so to the picker', m.IMPORT_ACCEPT.includes('.svg') && m.IMPORT_ACCEPT.includes('.pdf') && m.IMPORT_ACCEPT.includes('image/svg+xml') && m.IMPORT_ACCEPT.includes('application/pdf'));
check('a file is routed by its extension as well as its type', m.importKindOf({ name: 'a.svg', type: '' }) === 'svg' && m.importKindOf({ name: 'a.pdf', type: '' }) === 'pdf');
check('…and anything else is refused, not guessed at', m.importKindOf({ name: 'a.docx', type: 'application/msword' }) === null);

/* ── 4. one import, one undo ───────────────────────────────────────────────────────────────────── */

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('./src/context/PublisherContext.tsx');

const root = createRoot(window.document.getElementById('root'));
const probe = { current: null };
const ProbeHost = () => {
  probe.current = usePublisher();
  return null;
};
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(ProbeHost, null)));
});
check('the provider exposes the one atomic import writer', typeof probe.current.importPages === 'function');

const page = () => probe.current.project.pages[probe.current.project.activePageIndex];
const layersBefore = page().elements.length;
const pagesBefore = probe.current.project.pages.length;

const imported = m.buildImportedPage(
  { width: PAGE_W, height: PAGE_H, units: 'pixels', elements, name: 'artwork' },
  page(),
  'artwork',
  0
);
let written = 0;
await act(async () => {
  written = probe.current.importPages([imported], { intoCurrentPage: true });
});
check('an SVG import lands on the current page', written === 1 && page().elements.length === layersBefore + elements.length, `${written} pages, ${page().elements.length - layersBefore} layers`);
check('…and does not add a page', probe.current.project.pages.length === pagesBefore);

await act(async () => {
  probe.current.undo();
});
check(
  'ONE Undo takes the whole import back, every layer at once',
  page().elements.length === layersBefore,
  `${page().elements.length} vs ${layersBefore}`
);

// A multi-page PDF: pages, not layers, and one Undo for the lot.
const sheets = [0, 1, 2].map((index) =>
  m.buildImportedPage(
    {
      width: 595,
      height: 842,
      units: 'points',
      elements: [
        { id: `bg${index}`, type: 'image', src: 'data:image/png;base64,x', x: 0, y: 0, width: 595, height: 842, rotation: 0, zIndex: 0 },
      ],
      name: `sheet ${index + 1}`,
    },
    page(),
    `sheet ${index + 1}`,
    index
  )
);
await act(async () => {
  written = probe.current.importPages(sheets);
});
check('a three-page PDF arrives as three pages', written === 3 && probe.current.project.pages.length === pagesBefore + 3, `${written} / ${probe.current.project.pages.length}`);
check(
  '…each with the picture on it',
  probe.current.project.pages.slice(-3).every((sheet) => sheet.elements.length === 1 && sheet.elements[0].type === 'image')
);
check(
  '…laid beside each other, never stacked',
  (() => {
    const added = probe.current.project.pages.slice(-3);
    return added.every((sheet, index) => index === 0 || sheet.x > added[index - 1].x + added[index - 1].width - 1);
  })(),
  probe.current.project.pages.slice(-3).map((s) => Math.round(s.x)).join(', ')
);
await act(async () => {
  probe.current.undo();
});
check('…and ONE Undo takes all three pages back', probe.current.project.pages.length === pagesBefore, String(probe.current.project.pages.length));

/* ── 5. the wiring a person can reach ─────────────────────────────────────────────────────────── */

const button = readFileSync(new URL('../src/components/workspace/ImportFileButton.tsx', import.meta.url), 'utf8');
const backstage = readFileSync(new URL('../src/components/modals/BackstageModal.tsx', import.meta.url), 'utf8');
const topbar = readFileSync(new URL('../src/components/workspace/TopBar.tsx', import.meta.url), 'utf8');

check('the button accepts both formats', button.includes('accept={IMPORT_ACCEPT}'));
check('…goes through the one atomic writer', button.includes('importPages(prepared'));
check('…offers the editable-text toggle the brief asks for', /Editable text/.test(button) && button.includes('extractText'));
check('…and shows a non-blocking busy state rather than a modal', button.includes("kind: 'busy'") && button.includes('Loader2'));
check('…with an error line that is read out', button.includes("role={status.kind === 'error' ? 'alert' : 'status'}"));
check('it is in File ▸ Open', backstage.includes('<ImportFileButton />') && backstage.includes("activeSection === 'open'"));
/*
 * The label names every format the picker takes, and the formats change as importers are added — `.pub` arrived this
 * release. Asserting the words "SVG / PDF" froze the old label in place, so this reads the row and holds it to the
 * formats `IMPORT_ACCEPT` actually offers.
 */
const importRow = topbar.split('\n').find((line) => /^\s*\['import-file',/.test(line)) ?? '';
/*
 * The row now names whatever the build can actually import. Holding it to a literal was the same mistake as holding the
 * button to one: the label is derived from the capability, so a build with no `.pub` converter says "Import SVG or PDF"
 * and that is correct. What must stay true is that the row exists, is an Insert, carries the search words, and gets its
 * wording from the shared capability rather than from a copy typed in beside it.
 */
check(
  '…and searchable as an Insert command',
  /\['import-file', IMPORT_LABEL,/.test(importRow) && /'Insert'/.test(importRow) && /pub/i.test(importRow),
  importRow.trim() || 'no palette row for import-file'
);
check(
  '…with its wording taken from the shared capability, not retyped',
  /import \{[^}]*IMPORT_LABEL[^}]*\} from '\.\.\/\.\.\/utils\/pubConverter'/.test(topbar),
  'a palette that retypes the label will disagree with the picker the first time either changes'
);
check('…which opens the one importer rather than a second file picker', topbar.includes("'import-file': () => openBackstage('open')"));

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
/*
 * Not "some font files are present" — *every name pdfjs can ask for* is present. The renderer builds the request as
 * `${standardFontDataUrl}${filename}` from a fixed table in the worker, so the table is the specification, and a
 * partial copy of it is a 404 on a page that happens to use an italic. Read the names out of the worker we bundle.
 */
const shippedFonts = readdirSync(new URL('../public/pdf-standard-fonts', import.meta.url));
const requestedFonts = [
  ...new Set(
    [...readFileSync(new URL('../node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), 'utf8').matchAll(
      /"(Foxit[A-Za-z]*\.pfb|LiberationSans[A-Za-z-]*\.ttf)"/g
    )].map((match) => match[1])
  ),
];
check('the worker asks for the 14 standard faces we expect', requestedFonts.length >= 14, String(requestedFonts.length));
check(
  'every face pdfjs can ask for is shipped — a missing one is a 404 on the one page that uses an italic',
  requestedFonts.every((name) => shippedFonts.includes(name)),
  requestedFonts.filter((name) => !shippedFonts.includes(name)).join(', ')
);
check(
  '…with their licences, because they are redistributed binaries',
  shippedFonts.includes('LICENSE_FOXIT') && shippedFonts.includes('LICENSE_LIBERATION')
);
check(
  '…and is pointed at, relative to the document, not a CDN',
  readFileSync(new URL('../src/utils/importSvgPdf.ts', import.meta.url), 'utf8').includes("pdf-standard-fonts/'")
);
check('pdfjs-dist is a real dependency, not a hopeful import', Boolean(pkg.dependencies['pdfjs-dist']), Object.keys(pkg.dependencies).join(', '));
check(
  'the worker is imported as a URL so Vite bundles it, not a path that only works in dev',
  readFileSync(new URL('../src/utils/importSvgPdf.ts', import.meta.url), 'utf8').includes('pdf.worker.min.mjs?url')
);
check('…and pdfjs is loaded lazily, so the entry bundle does not grow by 400 kB', /await import\('pdfjs-dist'\)/.test(readFileSync(new URL('../src/utils/importSvgPdf.ts', import.meta.url), 'utf8')));

console.log(`svg & pdf import: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} import checks failed`);
  process.exitCode = 1;
}
await server.close();
