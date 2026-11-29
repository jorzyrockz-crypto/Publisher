/**
 * Rendered preview validation for text, images, page furniture and real page sizes.
 *
 * Uses the production canvas renderer and its shared text/image layout utilities. The test
 * deliberately samples pixels from the rendered output; page geometry alone is not sufficient.
 *
 *   npm run check:visual-preview
 */
import { createRequire } from 'node:module';
import { PAGE_SIZES } from '../src/constants/pageSizes.ts';
import { fittedSize, imageContentRect } from '../src/utils/imageFrame.ts';
import { layoutText } from '../src/utils/textLayout.ts';
import { renderPageModelToCanvas } from '../src/utils/canvasRenderer.ts';

const require = createRequire(import.meta.url);
const napi = require('@napi-rs/canvas');
const failures = [];
let passed = 0;
let formatCount = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

// Supply a real Canvas implementation to the same production renderer used by PDF export.
const created = [];
class TestImage {
  constructor() {
    this.crossOrigin = undefined;
    this.onload = null;
    this.onerror = null;
    this.naturalWidth = 0;
    this.naturalHeight = 0;
    this.width = 0;
    this.height = 0;
  }
  set src(value) {
    try {
      const data = String(value).split(',')[1] || '';
      const bytes = Buffer.from(data, 'base64');
      this._image = napi.loadImage(bytes).then((image) => {
        this.naturalWidth = image.width;
        this.naturalHeight = image.height;
        this.width = image.width;
        this.height = image.height;
        this.onload?.();
      }).catch(() => this.onerror?.());
    } catch {
      this.onerror?.();
    }
  }
}

const previous = {
  document: globalThis.document,
  Image: globalThis.Image,
  Path2D: globalThis.Path2D,
  DOMMatrix: globalThis.DOMMatrix,
  ImageData: globalThis.ImageData,
};

globalThis.document = {
  createElement(tag) {
    if (tag !== 'canvas') throw new Error(`Unexpected DOM element: ${tag}`);
    const canvas = napi.createCanvas(1, 1);
    created.push(canvas);
    return canvas;
  },
};
globalThis.Image = TestImage;
globalThis.Path2D = napi.Path2D;
globalThis.DOMMatrix = napi.DOMMatrix;
globalThis.ImageData = napi.ImageData;

const pixel = (ctx, x, y) => [...ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data];
const nearColor = (rgba, target, tolerance = 35) => target.every((n, i) => Math.abs(rgba[i] - n) <= tolerance);
const inkCount = (ctx, x, y, width, height) => {
  const data = ctx.getImageData(x, y, width, height).data;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0 && (data[i] < 225 || data[i + 1] < 225 || data[i + 2] < 225)) count += 1;
  }
  return count;
};

const baseText = (id, text, x, y, width, height, extra = {}) => ({
  id, type: 'text', name: id, text, x, y, width, height, rotation: 0, zIndex: 10,
  fontFamily: 'Arial', fontSize: 34, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
  textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 16, lineHeight: 1.25, padding: 8,
  color: '#16233b', ...extra,
});

const baseImage = (id, src, x, y, width, height, objectFit) => ({
  id, type: 'image', name: id, src, x, y, width, height, rotation: 0, zIndex: 5,
  objectFit, imageScale: 1, panX: 0, panY: 0, brightness: 100, contrast: 100,
});

const makePage = (name, width, height, elements = []) => ({
  id: name, name, width, height, orientation: width > height ? 'landscape' : 'portrait',
  backgroundColor: '#ffffff', margins: { top: 54, right: 48, bottom: 54, left: 48 }, guides: [], elements,
});

const run = async () => {
  // A deliberately asymmetric source makes a wrong crop obvious: orange left, blue right,
  // with a central white marker. It is generated, so the gate has no external asset/network dependency.
  const source = napi.createCanvas(240, 120);
  const sourceCtx = source.getContext('2d');
  sourceCtx.fillStyle = '#e85d2a'; sourceCtx.fillRect(0, 0, 120, 120);
  sourceCtx.fillStyle = '#2463c7'; sourceCtx.fillRect(120, 0, 120, 120);
  sourceCtx.fillStyle = '#ffffff'; sourceCtx.fillRect(112, 48, 16, 24);
  const photoSrc = source.toDataURL('image/png');

  const getPreset = (name) => {
    const preset = PAGE_SIZES.find((item) => item.name === name);
    if (!preset) throw new Error(`Missing page preset: ${name}`);
    return preset;
  };
  const orientations = (preset) => [
    { name: `${preset.displayName} portrait`, width: Math.min(preset.width, preset.height), height: Math.max(preset.width, preset.height) },
    { name: `${preset.displayName} landscape`, width: Math.max(preset.width, preset.height), height: Math.min(preset.width, preset.height) },
  ];
  // Use only published presets here. Legal is intentionally represented as a custom
  // 8.5 × 14 in page until the product exposes it in the page-size picker.
  const sizes = [
    ...orientations(getPreset('a4')),
    ...orientations(getPreset('a3')),
    ...orientations(getPreset('letter')),
    { name: 'Legal (8.5 × 14 in) portrait', width: 816, height: 1344 },
    { name: 'Legal (8.5 × 14 in) landscape', width: 1344, height: 816 },
    { name: 'Explicit A4 Landscape preset', width: getPreset('a4-landscape').width, height: getPreset('a4-landscape').height },
    { name: 'Custom 1200 × 800', width: 1200, height: 800 },
  ];

  for (const size of sizes) {
    const pad = Math.round(Math.min(size.width, size.height) * 0.06);
    const footerH = Math.max(72, Math.round(size.height * 0.08));
    const headerY = pad;
    const photoW = Math.round(size.width * 0.29);
    const photoH = Math.round(size.height * 0.24);
    const photoX = size.width - pad - photoW;
    const photoY = Math.round(size.height * 0.23);
    const textW = size.width - pad * 3 - photoW;
    const textH = Math.round(size.height * 0.22);

    const page = makePage(size.name, size.width, size.height, [
      baseImage('cover-photo', photoSrc, photoX, photoY, photoW, photoH, 'cover'),
      baseText('headline', 'A carefully wrapped editorial headline for a printed page', pad, photoY, textW, textH, { fontSize: Math.max(24, Math.round(size.height * 0.035)), autoFit: 'shrink' }),
      baseText('body', 'Readable paragraphs need predictable wrapping across paper sizes. This sentence is intentionally long enough to wrap more than once when the text frame narrows.', pad, photoY + textH + pad * 0.35, textW, Math.round(size.height * 0.17), { fontSize: Math.max(15, Math.round(size.height * 0.015)), fontWeight: 'normal', color: '#334155' }),
      baseText('page-label', 'PAGE 01', pad, size.height - footerH, 180, 38, { fontSize: 18, color: '#64748b', fontRole: 'fixed' }),
    ]);

    const master = [
      { type: 'line', id: 'header-rule', x: pad, y: pad + 34, width: size.width - pad * 2, height: 2, rotation: 0, zIndex: 100, strokeColor: '#16233b', strokeWidth: 2 },
      baseText('running-header', 'PUBLISHER STUDIO • VISUAL PROOF', pad, Math.max(4, headerY - 8), size.width - pad * 2, 28, { fontSize: 14, color: '#16233b', fontWeight: 'bold', fontRole: 'fixed' }),
      baseText('running-footer', 'OQUENDO • EDITORIAL SERIES', pad, size.height - footerH + 36, size.width - pad * 2, 26, { fontSize: 13, color: '#64748b', fontWeight: 'bold', fontRole: 'fixed' }),
    ];

    const textElement = page.elements.find((el) => el.id === 'body');
    const layout = layoutText(textElement);
    check(`${size.name}: body text wraps to multiple lines`, layout.lines.length >= 2, `got ${layout.lines.length}`);
    check(`${size.name}: body text does not exceed its frame after layout`, !layout.overflows, `content ${layout.contentHeight.toFixed(1)}px / frame ${textElement.height}px`);

    const canvas = await renderPageModelToCanvas(page, 0.25, false, master);
    check(`${size.name}: renderer output matches page size and scale`, canvas.width === Math.round(size.width * 0.25) && canvas.height === Math.round(size.height * 0.25), `${canvas.width} × ${canvas.height}`);
    const ctx = canvas.getContext('2d');
    const s = 0.25;
    const headerPixel = pixel(ctx, Math.round(pad * s), Math.round((pad + 34) * s));
    const footerAreaInk = inkCount(ctx, Math.round(pad * s), Math.round((size.height - footerH + 20) * s), Math.max(1, Math.round((size.width - pad * 2) * s)), Math.max(1, Math.round(38 * s)));
    check(`${size.name}: master header rule is actually rendered`, headerPixel[3] > 0 && !nearColor(headerPixel, [255,255,255]), headerPixel.join(','));
    check(`${size.name}: master footer has visible ink`, footerAreaInk > 0, `ink pixels ${footerAreaInk}`);
    const photoSample = pixel(ctx, Math.round((photoX + photoW * 0.1) * s), Math.round((photoY + photoH * 0.5) * s));
    check(`${size.name}: photo cover crop paints the frame`, nearColor(photoSample, [232,93,42], 50) || nearColor(photoSample, [36,99,199], 50), photoSample.join(','));
  }

  // Cropping contract tests with the same helpers the canvas and DOM image renderers use.
  const cover = imageContentRect({ width: 160, height: 100 }, { width: 240, height: 120 }, 'cover');
  const contain = imageContentRect({ width: 160, height: 100 }, { width: 240, height: 120 }, 'contain');
  const coverFit = fittedSize({ width: 160, height: 100 }, { width: 240, height: 120 }, 'cover');
  const containFit = fittedSize({ width: 160, height: 100 }, { width: 240, height: 120 }, 'contain');
  check('cover fills the frame in both dimensions', cover.width >= 160 && cover.height >= 100, JSON.stringify(cover));
  check('contain preserves the complete image aspect ratio', Math.abs(contain.width / contain.height - 2) < 0.001, JSON.stringify(contain));
  check('cover uses a larger crop than contain on a mismatched aspect ratio', coverFit.width > containFit.width || coverFit.height > containFit.height);
  check('contain leaves the expected letterbox band', contain.left > 0 || contain.top > 0, JSON.stringify(contain));

  // Prove output has actual image content, not just a correctly sized blank canvas.
  const custom = sizes.at(-1);
  const smokePage = makePage('pixel-smoke', custom.width, custom.height, [
    baseText('pixel-ink', 'RENDERED', 80, 100, 500, 120, { fontSize: 72, color: '#16233b' }),
  ]);
  const smoke = await renderPageModelToCanvas(smokePage, 0.25);
  check('rendered page contains real text pixels', inkCount(smoke.getContext('2d'), 0, 0, smoke.width, smoke.height) > 100, 'no visible text pixels found');
};

try {
  await run();
} finally {
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
}

if (failures.length) {
  console.error(`\\n${failures.length} visual preview check(s) failed:\\n${failures.map((failure) => `  ✗ ${failure}`).join('\\n')}\\n`);
  process.exitCode = 1;
} else {
  console.log(`Visual preview QA: ${passed} rendered checks passed across ${formatCount} formats/orientations.`);
}
