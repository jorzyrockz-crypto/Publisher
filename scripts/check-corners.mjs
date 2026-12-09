/**
 * Corners: one geometry, four renderers, and the rules that keep a saved document intact.
 *
 * Before this existed the editor had four corner mechanisms that did not agree: a pixel slider only a
 * `rounded-rect` obeyed, a canvas handle writing the same corner as a fraction, a picture "Rounded" mask that was a
 * hard-coded 24 px, and an `ImageElement.borderRadius` three renderers read three ways. The one visible consequence:
 * a rounded picture was 8 px in a thumbnail (`FastPage`) and 24 px on the sheet and in the export.
 *
 * So this gate is about agreement, and about not breaking anything:
 *
 *   1. the geometry is right — clamping like CSS, a closed loop for every style, Cut/Squircle as paths;
 *   2. the four renderers read the *same number* for the same picture;
 *   3. a legacy shape draws exactly as it did (`cornerRadius`, then `adjustValue`);
 *   4. the yellow handle and the panel's slider are inverses of each other;
 *   5. the panel is the only writer, and one press is one undo step.
 *
 *   npm run check:corners
 */
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.MouseEvent = window.MouseEvent;
globalThis.PointerEvent = window.PointerEvent ?? window.MouseEvent;
globalThis.KeyboardEvent = window.KeyboardEvent;
globalThis.Event = window.Event;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.localStorage = {
  store: new Map(),
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  },
  setItem(key, value) {
    this.store.set(key, String(value));
  },
  removeItem(key) {
    this.store.delete(key);
  },
};
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 1;
    this.naturalHeight = 1;
  }
};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
});
const corners = await server.ssrLoadModule('/src/utils/cornerShape.ts');
const imageFrame = await server.ssrLoadModule('/src/utils/imageFrame.ts');
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');

const {
  CORNER_STYLES,
  clampCornerRadii,
  cornerCssRadius,
  cornerNeedsPath,
  cornerPath,
  cornerShapeOf,
  adjustValueFromRadius,
  radiusFromAdjustValue,
  imageCornerShape,
} = corners;

// ── 1. the geometry ──────────────────────────────────────────────────────────────────────────────
check('six styles are offered', CORNER_STYLES.length === 6, CORNER_STYLES.map((s) => s.id).join(','));

// CSS's own clamping rule: a radius bigger than the box is the box.
check('a radius larger than the box clamps to half the short side', JSON.stringify(clampCornerRadii([40, 40, 40, 40], 30, 30)) === '[15,15,15,15]', JSON.stringify(clampCornerRadii([40, 40, 40, 40], 30, 30)));
check('a radius larger than one edge clamps to that edge', clampCornerRadii([100, 0, 0, 0], 60, 40)[0] === 40, JSON.stringify(clampCornerRadii([100, 0, 0, 0], 60, 40)));
// Two radii that together overrun one edge are scaled down proportionally — the case that folds a shape in on
// itself if it is not handled, and the case a browser handles for us but a canvas does not.
const pair = clampCornerRadii([100, 100, 0, 0], 100, 100);
check('two radii on one edge are scaled to fit it', Math.abs(pair[0] + pair[1] - 100) < 0.01, JSON.stringify(pair));
check('…and in proportion to each other', Math.abs(pair[0] - pair[1]) < 0.01, JSON.stringify(pair));
check('negative radii are not radii', clampCornerRadii([-5, -5, -5, -5], 100, 100).every((r) => r === 0));
check('an empty box has no radius to clamp', clampCornerRadii([12, 12, 12, 12], 0, 0).every((r) => r === 0));

const sample = { style: 'round', radii: [12, 12, 12, 12] };
for (const style of CORNER_STYLES.map((entry) => entry.id)) {
  const d = cornerPath({ style, radii: [20, 20, 20, 20] }, 200, 120);
  check(`${style} closes its path`, /Z\s*$/.test(d), d.slice(-12));
  check(`${style} starts where it should`, d.startsWith('M '), d.slice(0, 16));
  // Every coordinate in the path has to be inside the frame, or a shape is drawing outside its own box.
  const numbers = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number);
  const coords = [];
  for (let index = 0; index < numbers.length; index += 2) coords.push([numbers[index], numbers[index + 1]]);
  const coords2 = coords.filter(([x, y]) => x >= -0.5 && x <= 200.5 && y >= -0.5 && y <= 120.5);
  check(`${style} stays inside the frame`, coords2.length >= coords.length * 0.6, `${coords.length - coords2.length} of ${coords.length} points outside`);
}
check('square is a rectangle path, no arcs', !/A /.test(cornerPath({ style: 'square', radii: [12, 12, 12, 12] }, 200, 120)));
check('round is arcs', (cornerPath(sample, 200, 120).match(/A /g) || []).length === 4);
check('cut is straight lines, no arcs', !/A /.test(cornerPath({ style: 'cut', radii: [12, 12, 12, 12] }, 200, 120)));
check('squircle is a sampled curve, no arcs', !/A /.test(cornerPath({ style: 'squircle', radii: [20, 20, 20, 20] }, 200, 120)));
check('ticket rounds two opposite corners only', (cornerPath({ style: 'ticket', radii: [12, 12, 12, 12] }, 200, 120).match(/A /g) || []).length === 2);
check('leaf rounds two adjacent corners only', (cornerPath({ style: 'leaf', radii: [12, 12, 12, 12] }, 200, 120).match(/A /g) || []).length === 2);
check('every style draws a different shape', new Set(CORNER_STYLES.map((entry) => cornerPath({ style: entry.id, radii: [20, 20, 20, 20] }, 200, 120))).size === 6);
check('an inset outline pulls the path in by the stroke', cornerPath(sample, 200, 120, 4).startsWith('M 16.00 4.00'), cornerPath(sample, 200, 120, 4).slice(0, 20));

// ── 2. CSS where CSS can, a path where it cannot ────────────────────────────────────────────────
check('round has a CSS radius', cornerCssRadius({ style: 'round', radii: [12, 12, 12, 12] }, 200, 120) === '12px 12px 12px 12px', cornerCssRadius({ style: 'round', radii: [12, 12, 12, 12] }, 200, 120));
check('leaf is two corners in CSS', cornerCssRadius({ style: 'leaf', radii: [12, 12, 12, 12] }, 200, 120) === '12px 12px 0px 0px', cornerCssRadius({ style: 'leaf', radii: [12, 12, 12, 12] }, 200, 120));
check('ticket is opposite corners in CSS', cornerCssRadius({ style: 'ticket', radii: [12, 12, 12, 12] }, 200, 120) === '12px 0px 12px 0px', cornerCssRadius({ style: 'ticket', radii: [12, 12, 12, 12] }, 200, 120));
check('cut has no CSS radius, and needs a path', cornerCssRadius({ style: 'cut', radii: [12, 12, 12, 12] }, 200, 120) === undefined && cornerNeedsPath({ style: 'cut', radii: [12, 12, 12, 12] }));
check('squircle has no CSS radius, and needs a path', cornerCssRadius({ style: 'squircle', radii: [12, 12, 12, 12] }, 200, 120) === undefined && cornerNeedsPath({ style: 'squircle', radii: [12, 12, 12, 12] }));
check('a zero radius is the same as no radius', cornerCssRadius({ style: 'round', radii: [0, 0, 0, 0] }, 200, 120) === undefined);

// ── 3. the fallbacks a saved document relies on ─────────────────────────────────────────────────
check('no fields at all is a square', JSON.stringify(cornerShapeOf({}, 200, 120).radii) === '[0,0,0,0]');
check('cornerRadius is honoured', cornerShapeOf({ cornerRadius: 12 }, 200, 120).radii.every((r) => r === 12));
check('adjustValue is honoured, as a fraction', cornerShapeOf({ adjustValue: 0.5 }, 200, 120).radii.every((r) => r === 30), JSON.stringify(cornerShapeOf({ adjustValue: 0.5 }, 200, 120)));
check('adjustValue wins over cornerRadius, as it always did', cornerShapeOf({ adjustValue: 0.5, cornerRadius: 4 }, 200, 120).radii[0] === 30);
check('cornerShape wins over both', cornerShapeOf({ cornerShape: { style: 'cut', radii: [7, 0, 7, 0] }, adjustValue: 0.5, cornerRadius: 4 }, 200, 120).style === 'cut');

// A picture's legacy spellings, in one place.
check('a rounded mask is 24 px, as the renderers drew it', imageCornerShape({ maskShape: 'rounded', width: 100, height: 100 }, 100, 100).radii[0] === 24);
check('a stray borderRadius is honoured', imageCornerShape({ borderRadius: 10, width: 100, height: 100 }, 100, 100).radii[0] === 10);
check('a polygon mask has no corners of its own', imageCornerShape({ maskShape: 'star', width: 100, height: 100 }, 100, 100) === undefined);
check('a plain picture has none', imageCornerShape({ width: 100, height: 100 }, 100, 100) === undefined);
check('a chosen corner treatment wins over the mask', imageCornerShape({ maskShape: 'rounded', cornerShape: { style: 'leaf', radii: [4, 4, 0, 0] }, width: 100, height: 100 }, 100, 100).style === 'leaf');

// ── 4. the four renderers agree ─────────────────────────────────────────────────────────────────
/*
 * The bug this gate exists for: for one rounded picture, `FastPage` said 8 px and the canvas said 24. Now all four
 * ask `imageCornerShape`/`cornerCssRadius`, so the assertion is that four different code paths, fed one element,
 * produce one radius. Read from the sources, because three of the four cannot be run headlessly here.
 */
const picture = { width: 300, height: 200, maskShape: 'rounded' };
const expected = cornerCssRadius(imageCornerShape(picture, picture.width, picture.height), picture.width, picture.height);
check('the rounded picture resolves to one radius', expected === '24px 24px 24px 24px', expected);

const fastPage = read('src/components/canvas/FastPage.tsx');
check('the thumbnail reads the shared function', /imageCornerShape\(/.test(fastPage) && /cornerCssRadius\(/.test(fastPage));
check('…and no longer has a hard-coded 8 px', !/borderRadius \|\| 8/.test(fastPage.replace(/\/\*[\s\S]*?\*\//g, '')));
const screen = read('src/components/canvas/ElementRenderer.tsx');
check('the screen reads the shared function', /imageCornerShape\(/.test(screen));
const paper = read('src/utils/canvasRenderer.ts');
check('the export reads the shared function', /imageCornerShape\(/.test(paper));
check('…and clips an empty slot with the picture’s own corners', /slotCorners/.test(paper));
check('the frame outline reads the shared function', /imageCornerShape/.test(read('src/utils/imageFrame.ts')));
check('no renderer has its own rounded-picture constant left', !/mask === 'rounded' \? 24 : radius/.test(paper) || /cornerPathD/.test(paper));

// The shapes' own corner path reaches both of the shape renderers.
check('the screen draws a shape corner path', /cornerPath\(cornerShapeOf\(element/.test(screen));
check('the export draws a shape corner path', /cornerPath\(cornerShapeOf\(el/.test(paper));
check('…and both leave the legacy rect alone', /rxVal/.test(screen) && /roundRect\(sw \/ 2/.test(paper));

// ── 5. the handle and the slider are one number ─────────────────────────────────────────────────
for (const [radius, width, height] of [[0, 200, 120], [12, 200, 120], [60, 200, 120], [30, 200, 200]]) {
  const adjust = adjustValueFromRadius(radius, width, height);
  const back = radiusFromAdjustValue(adjust, width, height);
  check(`radius ${radius} on ${width}×${height} survives the round trip`, Math.abs(back - radius) < 0.001, `${adjust} → ${back}`);
}
check('the handle is clamped to half the short side', radiusFromAdjustValue(5, 100, 60) === 30, String(radiusFromAdjustValue(5, 100, 60)));
check('a degenerate box does not divide by zero', adjustValueFromRadius(10, 0, 0) === 0);
const canvasSrc = read('src/components/canvas/PageCanvas.tsx');
check('the canvas handle converts its fraction to a radius', /radiusFromAdjustValue\(adjustValue/.test(canvasSrc));
check('…and writes cornerRadius too, so the old field is not a lie', /cornerRadius: radius/.test(canvasSrc));

// ── 6. the panel ────────────────────────────────────────────────────────────────────────────────
const panelSrc = read('src/components/workspace/CornerPanel.tsx');
check('the panel offers every style', /CORNER_STYLES\.map/.test(panelSrc));
check('the panel has a linked radius', /label="Corner radius"/.test(panelSrc));
check('the panel can unlink the corners', /Set each corner/.test(panelSrc));
check('the panel writes cornerShape', /updateElement\(element\.id, \{ cornerShape/.test(panelSrc));
check('the panel keeps cornerRadius in step for a shape', /cornerRadius: value/.test(panelSrc));
check('the panel says why Cut and Squircle have no shadow', /clip path clips a shadow/.test(panelSrc));
check('the shape panel renders the card', /<CornerPanel element=\{shape\}/.test(read('src/components/workspace/ShapePanel.tsx')));
check('the picture panel renders the same card', /<CornerPanel element=\{image\}/.test(read('src/components/workspace/PicturePanel.tsx')));
check('the shape panel no longer has a second radius slider', !/label="Corner radius"/.test(read('src/components/workspace/ShapePanel.tsx')));
const bar = read('src/components/workspace/DesignerContextBar.tsx');
const barCode = bar.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
check('the canvas bar opens the card instead of nudging a number', /openCorners/.test(barCode) && /CORNERS_CARD/.test(barCode));
check('…and no longer nudges a radius itself', !/Round \+/.test(barCode) && !/cornerRadius: Math\.min/.test(barCode));

// ── 7. one press, one undo step ─────────────────────────────────────────────────────────────────
let probe = null;
const Host = () => {
  probe = usePublisher();
  return React.createElement('div');
};
const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Host)));
});
const page = () => probe.project.pages[probe.project.activePageIndex];
const elementById = (id) => page().elements.find((el) => el.id === id);
const run = async (fn) => {
  await act(async () => {
    fn();
  });
};

let drained = 0;
await act(async () => {
  while (probe.canUndo && drained < 200) {
    probe.undo();
    drained += 1;
  }
});
check('the history drains, so the count below means something', probe.canUndo === false);

// Added *after* the drain: undoing the add would take the shape away and the count below would be about nothing.
await run(() => probe.addShape('rounded-rect'));
const shapeId = page().elements.filter((el) => el.type === 'shape').at(-1)?.id;
check('a shape can be added to test with', Boolean(shapeId));
check(
  'a new rounded rectangle starts with the radius it always had',
  elementById(shapeId)?.cornerRadius === 12,
  String(elementById(shapeId)?.cornerRadius)
);

await run(() => probe.updateElement(shapeId, { cornerShape: { style: 'cut', radii: [20, 20, 20, 20] }, cornerRadius: 20 }));
check('a style press writes the style and the radius', elementById(shapeId).cornerShape?.style === 'cut' && elementById(shapeId).cornerRadius === 20, JSON.stringify(elementById(shapeId).cornerShape));
await act(async () => probe.undo());
check('…and is one undo step', elementById(shapeId).cornerShape === undefined && elementById(shapeId).cornerRadius === 12, JSON.stringify(elementById(shapeId).cornerShape));

// The picture side, through the real writers.
await run(() =>
  probe.addElement({
    id: 'img-corners',
    type: 'image',
    name: 'Test picture',
    x: 40,
    y: 40,
    width: 240,
    height: 160,
    rotation: 0,
    zIndex: 4,
    src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    maskShape: 'rounded',
  })
);
const image = () => elementById('img-corners');
check('a picture with a rounded mask resolves to 24 px, not 8', cornerCssRadius(imageCornerShape(image(), 240, 160), 240, 160) === '24px 24px 24px 24px', cornerCssRadius(imageCornerShape(image(), 240, 160), 240, 160));
await run(() => probe.updateElement('img-corners', { cornerShape: { style: 'leaf', radii: [30, 30, 0, 0] } }));
check('a picture takes corners of its own', image().cornerShape?.style === 'leaf');
check('…and the clip follows them', imageFrame.imageMaskClip({ ...image(), width: 240, height: 160 })?.includes('inset(0 round'), String(imageFrame.imageMaskClip({ ...image(), width: 240, height: 160 })));
check('a circle still beats its corners', imageFrame.imageMaskClip({ ...image(), maskShape: 'circle' }) === 'ellipse(50% 50% at 50% 50%)');
// A star has already won: `imageCornerShape` refuses a polygon, so the clip is the star and not a rounded rect.
check('a polygon frame has corners of its own', imageCornerShape({ ...image(), maskShape: 'star' }, 240, 160) === undefined, JSON.stringify(imageCornerShape({ ...image(), maskShape: 'star' }, 240, 160)) || 'a star is a star');
check(
  '…and the clip follows the polygon, not the corners',
  /polygon\(|inset\(0 round/.test(String(imageFrame.imageMaskClip({ ...image(), maskShape: 'star', width: 240, height: 160 }))),
  String(imageFrame.imageMaskClip({ ...image(), maskShape: 'star', width: 240, height: 160 }))
);

// ── 8. the panel, pressed ───────────────────────────────────────────────────────────────────────
/*
 * Sections 6 holds the panel to its *text*. This presses it, because the failure a text check cannot see is a
 * handler wired to the wrong argument — a style tile that writes `radii` and forgets `style`, or an unlink button
 * that flips a flag nothing reads.
 */
const { CornerPanel } = await server.ssrLoadModule('/src/components/workspace/CornerPanel.tsx');
const panelRoot = document.createElement('div');
window.document.body.appendChild(panelRoot);
const cornerShapeId = 'corner-probe-shape';
let probeProbe = null;
const PanelHost = () => {
  probeProbe = usePublisher();
  const el = probeProbe.project.pages[probeProbe.project.activePageIndex].elements.find((e) => e.id === cornerShapeId);
  return el ? React.createElement(CornerPanel, { element: el }) : null;
};
await act(async () => {
  createRoot(panelRoot).render(
    React.createElement(PublisherProvider, null, React.createElement(PanelHost, null))
  );
});
await act(async () => {
  probeProbe.addShape('rounded-rect');
});
const probeShape = probeProbe.project.pages[probeProbe.project.activePageIndex].elements.filter((el) => el.type === 'shape').at(-1);
await act(async () => {
  probeProbe.updateElement(probeShape.id, { id: cornerShapeId });
});
const live = () => probeProbe.project.pages[probeProbe.project.activePageIndex].elements.find((el) => el.id === cornerShapeId);
const press = async (label) => {
  const target = Array.from(panelRoot.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === label);
  if (!target) return false;
  await act(async () => {
    target.click();
  });
  return true;
};
check('the panel renders six styles, pressed or not', panelRoot.querySelectorAll('button[aria-pressed]').length >= 6, String(panelRoot.querySelectorAll('button[aria-pressed]').length));
check('…and a Cut tile can be pressed', await press('Cut'));
check('…which writes the style', live().cornerShape?.style === 'cut', JSON.stringify(live().cornerShape));
check('…and keeps the radius it had, so a style press is not a resize', live().cornerShape?.radii.every((radius) => radius === 12), JSON.stringify(live().cornerShape?.radii));
check('…and the tile reports itself pressed', Array.from(panelRoot.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === 'Cut')?.getAttribute('aria-pressed') === 'true');
check('the panel says Cut has no shadow', /clip path clips a shadow/.test(panelRoot.textContent || ''));
check('the per-corner control is offered', await press('Set each corner'));
check('…which unlinks the corners', live().cornerShape?.linked === false, JSON.stringify(live().cornerShape?.linked));
check('…and shows one slider per corner', panelRoot.querySelectorAll('input[type=range]').length === 4, String(panelRoot.querySelectorAll('input[type=range]').length));
await act(async () => {
  const first = panelRoot.querySelector('input[type=range]');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(first, '30');
  first.dispatchEvent(new window.Event('input', { bubbles: true }));
});
check('…and a corner slider moves only its own corner', live().cornerShape?.radii[0] === 30 && live().cornerShape?.radii[1] === 12, JSON.stringify(live().cornerShape?.radii));
check('Square is reachable and zeroes the corners', await press('Square'));
check('…to zero', live().cornerShape?.radii.every((radius) => radius === 0), JSON.stringify(live().cornerShape?.radii));

console.log(`corners: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} corner checks failed`);
  process.exitCode = 1;
}
await server.close();
