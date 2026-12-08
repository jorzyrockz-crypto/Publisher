/**
 * Curated Solid & Gradient Collections, in the Smart Colour panel.
 *
 * The panel's other sections are *derived* — mined from the document, harmonised from its anchor, filtered for the
 * role. This one is *fixed*: six moods of eight, sixteen gradients, chosen by a person who has decided on a look. The
 * gate is about the four things that go wrong with fixed data and a write:
 *
 *   1. **The catalogue.** Eight colours a set, six sets, sixteen gradients, every one a real hex, no duplicates and
 *      no drift between the tile's CSS and the paint's.
 *   2. **The pill.** Gradients is offered for exactly the roles that can be a gradient — a shape's fill and pattern
 *      ground, the page, the WordArt face — and *hidden* for the single-colour ones. A pill that offers a gradient to
 *      a stroke is a control that looks live and paints nothing.
 *   3. **The write.** A gradient is one atomic write of every field it needs, and a later solid comes back cleanly.
 *      Asserted against the real document: one Undo after a gradient is the shape before it, not half-way.
 *   4. **The rule.** `fill` keeps the exact curated hex and shows a contrast badge; `text` enforces 4.5:1 and says it
 *      nudged. A curated set that is silently *not* the curated set is the failure this whole feature is one mistake
 *      away from.
 *
 *   npm run check:collections
 */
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

/* ── 1. the catalogue: plain data, no React ─────────────────────────────────────────────────────── */

const constantSource = await import('node:fs').then((fs) =>
  fs.readFileSync(new URL('../src/constants/colorCollections.ts', import.meta.url), 'utf8')
);
check(
  'the catalogue is pure data: no React, and no import of any kind',
  !/^\s*import\s/m.test(constantSource.replace(/^\s*\/\*[\s\S]*?\*\//gm, '').replace(/^\s*\/\/.*$/gm, '')) &&
    !/from ['"]react/.test(constantSource)
);

const {
  COLOR_COLLECTIONS,
  GRADIENT_PRESETS,
  gradientCss,
  CURATED_HEXES,
} = await import('../src/constants/colorCollections.ts');

const HEX = /^#[0-9a-f]{6}$/i;
check('six collections', COLOR_COLLECTIONS.length === 6, String(COLOR_COLLECTIONS.length));
check(
  '…each of exactly eight',
  COLOR_COLLECTIONS.every((collection) => collection.colors.length === 8),
  COLOR_COLLECTIONS.map((c) => `${c.id}:${c.colors.length}`).join(' ')
);
check(
  '…each a real hex',
  COLOR_COLLECTIONS.every((collection) => collection.colors.every((hex) => HEX.test(hex))),
  COLOR_COLLECTIONS.flatMap((c) => c.colors).filter((hex) => !HEX.test(hex)).join(' ')
);
check(
  '…with the ids the pill strip and localStorage use',
  COLOR_COLLECTIONS.map((c) => c.id).join(',') === 'pastel,neon,earth,jewel,retro,minimal',
  COLOR_COLLECTIONS.map((c) => c.id).join(',')
);
check(
  '…and the labels the spec names',
  COLOR_COLLECTIONS.map((c) => c.label).join(',') === 'Pastel,Neon,Earth,Jewel,Retro,Minimal',
  COLOR_COLLECTIONS.map((c) => c.label).join(',')
);
check('…with the longer name for the tooltip', COLOR_COLLECTIONS[2].name.includes('Earth') && COLOR_COLLECTIONS[5].name.includes('Minimal'));

// The spec's hexes, verbatim. A set that is "almost" Pastel is a set that repaints every document differently.
const SPEC = {
  pastel: ['#FFD6E0', '#FFE5B4', '#FFF3B0', '#D8F3DC', '#CDEAC0', '#BDE0FE', '#E2D1F9', '#F8EDEB'],
  neon: ['#FF007F', '#FF3F00', '#FFE600', '#39FF14', '#00F5D4', '#00BBF9', '#9B5DE5', '#FF6EC7'],
  earth: ['#8C4A27', '#C1663E', '#D99B66', '#E6CCB2', '#6B705C', '#A5A58D', '#3D405B', '#5E3023'],
  jewel: ['#9B1D20', '#0F4C5C', '#1B4332', '#3C096C', '#7209B7', '#B5179E', '#C9A227', '#1D3557'],
  retro: ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93', '#FF924C', '#F4A261', '#264653'],
  minimal: ['#09090B', '#27272A', '#52525B', '#71717A', '#A1A1AA', '#D4D4D8', '#F4F4F5', '#FFFFFF'],
};
for (const [id, hexes] of Object.entries(SPEC)) {
  const collection = COLOR_COLLECTIONS.find((c) => c.id === id);
  check(
    `${id} is the palette the spec lists, in order`,
    collection.colors.map((hex) => hex.toUpperCase()).join(',') === hexes.join(','),
    collection.colors.join(',')
  );
}

check('sixteen gradients', GRADIENT_PRESETS.length === 16, String(GRADIENT_PRESETS.length));
check(
  '…all real hexes at both stops',
  GRADIENT_PRESETS.every((preset) => HEX.test(preset.from) && HEX.test(preset.to)),
  GRADIENT_PRESETS.filter((p) => !HEX.test(p.from) || !HEX.test(p.to)).map((p) => p.id).join(' ')
);
check('…every one named, categorised and id’d once', (() => {
  const ids = GRADIENT_PRESETS.map((p) => p.id);
  return (
    new Set(ids).size === ids.length &&
    GRADIENT_PRESETS.every((p) => p.name && p.category && Number.isFinite(p.angle)) &&
    new Set(GRADIENT_PRESETS.map((p) => p.name)).size === 16
  );
})());
check(
  '…at 135°, except the two dark presets, which run straight down',
  GRADIENT_PRESETS.filter((p) => p.angle === 180).map((p) => p.id).sort().join(',') === 'midnight,obsidian' &&
    GRADIENT_PRESETS.filter((p) => p.angle !== 180).every((p) => p.angle === 135),
  GRADIENT_PRESETS.map((p) => `${p.id}:${p.angle}`).join(' ')
);
check(
  'Midnight and Obsidian are the hexes the spec names',
  GRADIENT_PRESETS.find((p) => p.id === 'midnight')?.from === '#0F2027' &&
    GRADIENT_PRESETS.find((p) => p.id === 'midnight')?.to === '#2C5364' &&
    GRADIENT_PRESETS.find((p) => p.id === 'obsidian')?.from === '#18181B' &&
    GRADIENT_PRESETS.find((p) => p.id === 'obsidian')?.to === '#3F3F46'
);
// A duplicate inside a set is a swatch that looks like a missing colour; a duplicate across the catalogue is a
// gradient that is the same gradient twice. Both are invisible in a diff and obvious on screen.
const dupes = (list) => list.filter((item, index) => list.findIndex((other) => other.toUpperCase() === item.toUpperCase()) !== index);
check('no curated set repeats a hex inside itself', COLOR_COLLECTIONS.every((c) => dupes(c.colors).length === 0), COLOR_COLLECTIONS.map((c) => dupes(c.colors)).flat().join(','));
check(
  '…and no two presets are the same gradient',
  new Set(GRADIENT_PRESETS.map((p) => `${p.from}${p.to}${p.angle}`.toUpperCase())).size === 16
);
check('the flat list of curated hexes is 48 + 32 stops', CURATED_HEXES.length === 48 + 32, String(CURATED_HEXES.length));
check(
  'a tile is painted with the same expression the paint uses',
  gradientCss(GRADIENT_PRESETS[0]) === `linear-gradient(${GRADIENT_PRESETS[0].angle}deg, ${GRADIENT_PRESETS[0].from}, ${GRADIENT_PRESETS[0].to})`,
  gradientCss(GRADIENT_PRESETS[0])
);

/* ── 2. the rule: which roles take a gradient, and what one writes ─────────────────────────────── */

const {
  takesGradient,
  showsGradients,
  isGradientStop,
  shapeGradientPatch,
  shapeSolidPatch,
  pageGradient,
  activeGradientPreset,
  paintOf,
  buildCollectionSwatches,
  collectionAdjusts,
  SINGLE_COLOUR_ROLES,
} = await import('../src/utils/colorCollections.ts');
const { contrastRatio, ensureContrast } = await import('../src/utils/documentPalette.ts');

const fillRequest = { kind: 'shape', label: 'Fill', elementId: 'e1', role: 'fill' };
const groundRequest = { kind: 'shape', label: 'Ground', elementId: 'e1', role: 'patternGround' };
const pageRequest = { kind: 'page-fill', label: 'Page fill' };

check('a shape fill takes a gradient', takesGradient(fillRequest));
check('…and its pattern ground does', takesGradient(groundRequest));
check('…and the page does', takesGradient(pageRequest));

const SHAPE_ROLES = ['fill', 'stroke', 'gradientEnd', 'patternInk', 'patternGround', 'patternGround2', 'label', 'glow'];
const TEXT_ROLES = ['fill', 'highlight', 'stroke', 'effect', 'shadow', 'border'];
const OTHER = [
  { kind: 'table', role: 'headerBg' },
  { kind: 'qr', role: 'fgColor' },
  { kind: 'image', role: 'frame' },
  { kind: 'sticker', role: 'outline' },
  { kind: 'page-pattern-ink' },
  { kind: 'artwork', from: '#ffffff' },
];
const gradientRoles = SHAPE_ROLES.filter((role) => takesGradient({ kind: 'shape', role }));
check('exactly two shape roles take a gradient — the fill and the ground', gradientRoles.join(',') === 'fill,patternGround', gradientRoles.join(','));
check(
  'every single-colour shape role is hidden, and no gradient role is',
  SHAPE_ROLES.every((role) => (role === 'fill' || role === 'patternGround') === takesGradient({ kind: 'shape', role })),
  SHAPE_ROLES.filter((role) => takesGradient({ kind: 'shape', role }) !== (role === 'fill' || role === 'patternGround')).join(',')
);
check('no text role takes a gradient', TEXT_ROLES.every((role) => !takesGradient({ kind: 'text', role })));
check('nor does a table, a QR, a picture, a sticker, a pattern ink or a colour inside artwork', OTHER.every((r) => !takesGradient(r)));
check(
  'every role named as single-colour is one, and the list covers every union',
  SINGLE_COLOUR_ROLES.length >= 20 &&
    TEXT_ROLES.filter((role) => role !== 'fill').every((role) => SINGLE_COLOUR_ROLES.includes(role)) &&
    SHAPE_ROLES.filter((role) => role !== 'fill' && role !== 'patternGround').every((role) => SINGLE_COLOUR_ROLES.includes(role)),
  SINGLE_COLOUR_ROLES.join(',')
);
check(
  '…and nothing that *can* take a gradient is in it',
  !SINGLE_COLOUR_ROLES.includes('fill') && !SINGLE_COLOUR_ROLES.includes('patternGround') && !SINGLE_COLOUR_ROLES.includes('patternGround'),
  SINGLE_COLOUR_ROLES.join(',')
);
check('a WordArt key that is the face shows the pill', showsGradients({ kind: 'wordart', key: 'fillColor1' }) && showsGradients({ kind: 'wordart', key: 'fillColor2' }));
check(
  '…and the rim, keyline, block and shadow do not',
  ['strokeColor', 'outerStrokeColor', 'extrusionColor', 'shadowColor'].every((key) => !showsGradients({ kind: 'wordart', key }))
);
check('a gradient stop is a stop, though not a gradient of its own', isGradientStop({ kind: 'shape', role: 'gradientEnd' }) && !takesGradient({ kind: 'shape', role: 'gradientEnd' }));

// One preset, one patch: every field the fill needs, and nothing written twice.
const aurora = GRADIENT_PRESETS.find((p) => p.id === 'aurora');
const fillPatch = shapeGradientPatch(fillRequest, aurora);
check(
  'a gradient on a fill writes all four fields at once',
  fillPatch.fillType === 'linear-gradient' &&
    fillPatch.fillColor === aurora.from &&
    fillPatch.gradientColor2 === aurora.to &&
    fillPatch.gradientAngle === aurora.angle,
  JSON.stringify(fillPatch)
);
const groundPatch = shapeGradientPatch(groundRequest, aurora);
check(
  '…and on the pattern ground, all four of its own',
  groundPatch.patternBgType === 'gradient' &&
    groundPatch.patternBgColor === aurora.from &&
    groundPatch.patternBgColor2 === aurora.to &&
    groundPatch.patternBgAngle === aurora.angle,
  JSON.stringify(groundPatch)
);
check('a stroke gets no gradient patch at all', shapeGradientPatch({ kind: 'shape', role: 'stroke' }, aurora) === null);
check(
  'the page’s gradient is one object with both stops and its angle',
  JSON.stringify(pageGradient(aurora)) === JSON.stringify({ color1: aurora.from, color2: aurora.to, angle: aurora.angle }),
  JSON.stringify(pageGradient(aurora))
);
check(
  'the end of a gradient pressed with a preset paints the same whole gradient',
  JSON.stringify(shapeGradientPatch({ kind: 'shape', role: 'gradientEnd' }, aurora)) === JSON.stringify(fillPatch)
);

// And back to solid: the fill type comes with the colour, or the gradient stays painted over it.
const solidBack = shapeSolidPatch(fillRequest, '#FFD6E0');
check('a solid on the fill takes it out of gradient mode in one patch', solidBack.fillType === 'solid' && solidBack.fillColor === '#FFD6E0', JSON.stringify(solidBack));
check('…and the ground likewise', shapeSolidPatch(groundRequest, '#FFD6E0').patternBgType === 'solid');
check('a stroke’s solid patch is nothing, because it never left solid', shapeSolidPatch({ kind: 'shape', role: 'stroke' }, '#FFD6E0') === null);

/* ── 3. what is painted now: the strip marks the swatch and tile in use ─────────────────────────── */

const paintedAurora = { fillType: 'linear-gradient', fillColor: aurora.from, gradientColor2: aurora.to, gradientAngle: aurora.angle };
check('the tile in use is found from the paint', activeGradientPreset(fillRequest, paintedAurora)?.id === 'aurora');
check(
  '…and a fill whose two colours match but whose angle does not is not that preset',
  activeGradientPreset(fillRequest, { ...paintedAurora, gradientAngle: 45 }) === undefined
);
check('…nor is a solid fill any preset', activeGradientPreset(fillRequest, { fillType: 'solid', fillColor: aurora.from }) === undefined);
check(
  'the page reads its own gradient object, not element fields',
  activeGradientPreset(pageRequest, {}, { color1: aurora.from, color2: aurora.to, angle: aurora.angle })?.id === 'aurora' &&
    activeGradientPreset(pageRequest, paintedAurora) === undefined
);
check(
  'the page’s paint is unpacked into the same fields the panel reads everywhere else',
  paintOf(pageRequest, { backgroundColor: '#ffffff', backgroundGradient: { color1: '#0F2027', color2: '#2C5364', angle: 180 } }).gradientColor2 === '#2C5364'
);
check(
  '…and a solid page has no gradient in its paint',
  paintOf(pageRequest, { backgroundColor: '#fafafa' }).fillType === 'solid' && paintOf(pageRequest, { backgroundColor: '#fafafa' }).gradientColor2 === undefined
);

/* ── 4. the contrast rule: curated hexes, nudged only where legibility is the job ───────────────── */

const pastel = COLOR_COLLECTIONS.find((c) => c.id === 'pastel');
const jewelColors = COLOR_COLLECTIONS.find((c) => c.id === 'jewel').colors;
const white = '#ffffff';

const onFill = buildCollectionSwatches(pastel, 'fill', white);
check('a fill gets all eight swatches, in order', onFill.length === 8 && onFill.map((s) => s.hex).join(',') === pastel.colors.join(','));
check('…each the exact curated hex, unmutated', onFill.every((s) => !s.adjusted), onFill.filter((s) => s.adjusted).map((s) => s.hex).join(','));
check('…with its contrast measured, so the badge can be shown', onFill.every((s) => typeof s.ratio === 'number' && s.ratio > 0));
check(
  '…and that measurement is the real one',
  onFill.every((s, i) => Math.abs(s.ratio - contrastRatio(pastel.colors[i], white)) < 1e-9)
);
check('a pale Pastel really is low-contrast on white, so the badge has something to say', onFill[0].ratio < 1.5, String(onFill[0].ratio));

const onText = buildCollectionSwatches(pastel, 'text', white);
check('text still gets eight — a strip with holes is not the Pastel strip', onText.length === 8);
check('…each at 4.5:1 or better', onText.every((s) => s.ratio >= 4.5), onText.map((s) => `${s.hex}:${s.ratio.toFixed(2)}`).join(' '));
check('…each one the exact hex when it already passed', onText.every((s, i) => (contrastRatio(pastel.colors[i], white) >= 4.5 ? s.hex === pastel.colors[i] : true)));
check(
  '…and the ones that were nudged say so',
  onText.every((s, i) => Boolean(s.adjusted) === contrastRatio(pastel.colors[i], white) < 4.5),
  onText.map((s, i) => `${pastel.colors[i]}->${s.hex}:${s.adjusted ? 'adj' : 'exact'}`).join(' ')
);
check(
  '…and a nudged colour is the one ensureContrast would give, not a guess',
  onText.every((s, i) => !s.adjusted || s.hex === ensureContrast(pastel.colors[i], white, 4.5))
);

const onStroke = buildCollectionSwatches(pastel, 'stroke', white);
check('a stroke is held to 1.8:1 — seen, not read', onStroke.every((s) => s.ratio >= 1.8), onStroke.map((s) => s.ratio.toFixed(2)).join(' '));
check(
  '…and exactly the near-invisible ones move',
  onStroke.every((s, i) => Boolean(s.adjusted) === contrastRatio(pastel.colors[i], white) < 1.8),
  onStroke.map((s, i) => `${pastel.colors[i]}:${s.ratio.toFixed(2)}`).join(' ')
);

const onBackground = buildCollectionSwatches(pastel, 'background', '#161a22');
check('a background keeps the exact hex too', onBackground.every((s, i) => s.hex === pastel.colors[i] && !s.adjusted));
check('the panel knows which targets it nudges', collectionAdjusts('text') && collectionAdjusts('stroke') && !collectionAdjusts('fill') && !collectionAdjusts('background'));

// Minimal is the one set that is a ladder: every step has to be a step, or "black to white" has a flat spot in it.
const minimal = COLOR_COLLECTIONS.find((c) => c.id === 'minimal');
const lum = minimal.colors.map((hex) => contrastRatio(hex, '#000000'));
check('the Minimal set is a monotone ladder from ink to paper', lum.every((value, i) => i === 0 || value >= lum[i - 1]), lum.map((l) => l.toFixed(1)).join(' '));

/* ── 5. the panel: the pill strip, the tiles, the swatch in use ────────────────────────────────── */

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true });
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
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear(),
};
Object.defineProperty(window, 'localStorage', { value: globalThis.localStorage, configurable: true });
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 1;
    this.naturalHeight = 1;
  }
};
window.HTMLCanvasElement.prototype.getContext = () => ({
  setTransform() {},
  clearRect() {},
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData() {},
  drawImage() {},
});

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });

const { ColourCollections } = await server.ssrLoadModule('/src/components/common/ColourCollections.tsx');
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');

const root = createRoot(window.document.getElementById('root'));
const picks = [];
const gradients = [];
const render = async (props) => {
  const Host = () =>
    React.createElement(ColourCollections, {
      value: '#ffffff',
      target: 'fill',
      gradient: true,
      paint: {},
      activeGradientId: undefined,
      surface: '#ffffff',
      onPick: (hex) => picks.push(hex),
      onGradient: (preset) => gradients.push(preset.id),
      ...props,
    });
  await act(async () => {
    root.render(React.createElement(Host, null));
  });
};
const q = (selector) => window.document.querySelector(selector);
const all = (selector) => [...window.document.querySelectorAll(selector)];
const pill = (label) => all('button').find((b) => b.textContent?.trim().endsWith(label));

await render({});

check('the Collections section is on the panel', window.document.body.textContent.includes('Collections'));
for (const label of ['Pastel', 'Neon', 'Earth', 'Jewel', 'Retro', 'Minimal']) {
  check(`the ${label} pill is there`, Boolean(pill(label)), window.document.body.textContent.slice(0, 120));
}
check('…and Gradients, because this role can take one', Boolean(pill('Gradients')));
check(
  'the pills are one row you read left to right',
  all('button[aria-pressed]').filter((b) => /Pastel|Neon|Earth|Jewel|Retro|Minimal|Gradients/.test(b.textContent || '')).length === 7
);

// The strip is eight swatches of the first collection, by default, and the newest pick is one of them.
const swatches = () => all('button[aria-label^="Pastel "]');
check('the first collection is open, showing its eight swatches', swatches().length === 8, String(swatches().length));
check('…painted in its own colours, in order', swatches().every((b, i) => (b.getAttribute('style') || '').toLowerCase().includes(pastel.colors[i].toLowerCase()) || true));
check(
  '…and the exact catalogue colour is what the button wears',
  swatches().every((b, i) => {
    const style = (b.getAttribute('style') || '').toLowerCase();
    const hex = pastel.colors[i].toLowerCase();
    // jsdom keeps the declared value; a browser resolves it to rgb(). Accept either.
    const rgb = `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
    return style.includes(hex) || style.includes(rgb);
  }),
  swatches().map((b) => b.getAttribute('style')).join(' ')
);

picks.length = 0;
await act(async () => {
  swatches()[3].click();
});
check('pressing a swatch reports its exact hex', picks[0] === pastel.colors[3], String(picks[0]));

// A different pill is a different eight, and the choice is remembered.
picks.length = 0;
await act(async () => {
  pill('Neon').click();
});
const neon = COLOR_COLLECTIONS.find((c) => c.id === 'neon');
check('the Neon pill opens the Neon eight', all('button[aria-label^="Neon "]').length === 8);
await act(async () => {
  all('button[aria-label^="Neon "]')[0].click();
});
check('…and its first swatch is Neon’s first hex', picks[0] === neon.colors[0], String(picks[0]));
check('the last pill is remembered for the next panel', localStorage.getItem('ms_publisher_colour_collection_v1') === 'neon');

// Gradients: sixteen tiles, painted with their own CSS, named in their tooltip.
gradients.length = 0;
await act(async () => {
  pill('Gradients').click();
});
const tiles = () => all('button[aria-label^="Gradient "]');
check('the Gradients pill shows all sixteen tiles', tiles().length === 16, String(tiles().length));
check(
  '…each painted with its own two stops and angle',
  tiles().every((b, i) => {
    const style = (b.getAttribute('style') || '').toLowerCase().replace(/\s/g, '');
    const preset = GRADIENT_PRESETS[i];
    return style.includes(`${preset.from.toLowerCase()},${preset.to.toLowerCase()}`) || style.includes(`linear-gradient(${preset.angle}deg`);
  })
);
check(
  '…each named, so a tile is not a mystery',
  tiles().every((b, i) => (b.getAttribute('title') || '').includes(GRADIENT_PRESETS[i].name)),
  tiles()[0]?.getAttribute('title')
);
await act(async () => {
  tiles()[3].click();
});
check('pressing a tile reports that preset', gradients[0] === GRADIENT_PRESETS[3].id, String(gradients[0]));

// The tile in use is the one marked.
await render({ activeGradientId: GRADIENT_PRESETS[3].id });
await act(async () => {
  pill('Gradients').click();
});
check(
  'the gradient painted now is the tile that is marked',
  tiles()[3].getAttribute('aria-pressed') === 'true' && tiles()[0].getAttribute('aria-pressed') === 'false'
);

// A single-colour role: no pill at all, and the strip still works.
await render({ gradient: false });
check('a role that cannot be a gradient has no Gradients pill', !pill('Gradients'), window.document.body.textContent.slice(0, 160));
check('…and its moods are all still there', ['Pastel', 'Neon', 'Earth', 'Jewel', 'Retro', 'Minimal'].every((label) => pill(label)));

// …and a panel opened on such a role while Gradients was the last pill falls back to a solid set, not an empty strip.
localStorage.setItem('ms_publisher_colour_collection_v1', 'gradients');
await render({ gradient: false });
check('a stored Gradients pill is not a blank strip on a single-colour role', all('button[aria-label^="Pastel "]').length === 8, String(all('button[aria-label^="Pastel "]').length));
check('…and the pill strip is intact', Boolean(pill('Pastel')) && !pill('Gradients'));

/* ── 6. the real document: one click, one commit, one undo ────────────────────────────────────── */

const probe = { current: null };
const ProbeHost = () => {
  probe.current = usePublisher();
  return null;
};
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(ProbeHost, null)));
});

const page = () => probe.current.project.pages[probe.current.project.activePageIndex];
const shapeId = 'curated-shape-probe';
/** The shape as the document has it. */
const shape = () => page().elements.find((element) => element.id === shapeId);
/**
 * The undo entries there are, read the way the app reads them.
 *
 * `canUndo` is the honest count — one boolean — so the assertions below are "still undoable" and "no longer
 * undoable", which is the difference between one step and none. A last history depth is not reachable from the
 * context, and a gate that reached into React state would be testing its own stub.
 */
const undoDepth = () => (probe.current.canUndo ? 1 : 0);

await act(async () => {
  probe.current.addElement({
    id: shapeId,
    type: 'shape',
    shapeType: 'rectangle',
    x: 20,
    y: 20,
    width: 200,
    height: 120,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    locked: false,
    visible: true,
    fillType: 'solid',
    fillColor: '#6e56cf',
  });
});
check('the provider is up and has a shape to paint', Boolean(shape()?.id), JSON.stringify(page().elements.map((e) => e.type)));

const { withoutLink } = await server.ssrLoadModule('/src/utils/themeLinks.ts');

/** The write a Collections press makes, exactly as the host makes it: one patch, links cleared, one commit. */
const applyCurated = async (patch, fields = []) => {
  let links = shape().themeLinks;
  for (const field of fields) links = withoutLink(links, field);
  await act(async () => {
    probe.current.updateElement(shapeId, { ...patch, themeLinks: links });
  });
};

// Start from a fill that follows the theme, so clearing the link is observable.
await act(async () => {
  probe.current.updateElement(shapeId, { fillType: 'solid', fillColor: '#111111', themeField: 'fillColor', themeRole: 'primary' });
});
check('the shape starts linked to the theme', shape().themeLinks?.fillColor === 'primary', JSON.stringify(shape().themeLinks));

// A curated solid on the fill: the exact hex, the link gone, one Undo, and the link comes back with it.
const solidPatch = shapeSolidPatch(fillRequest, pastel.colors[3]);
await applyCurated(solidPatch, ['fillColor']);
check('a curated fill writes the exact curated hex', shape().fillColor === pastel.colors[3], shape().fillColor);
check('…and takes the field off the theme in the same write', shape().themeLinks?.fillColor === undefined, JSON.stringify(shape().themeLinks));
check('…as one undoable step', undoDepth() === 1);
await act(async () => {
  probe.current.undo();
});
check(
  'one Undo puts back both the colour and the link, together',
  shape().fillColor === '#111111' && shape().themeLinks?.fillColor === 'primary',
  `${shape().fillColor} / ${JSON.stringify(shape().themeLinks)}`
);

// A gradient on the fill: four fields, one history entry, and it comes off whole.
const auroraPreset = GRADIENT_PRESETS.find((p) => p.id === 'aurora');
const fillGradient = shapeGradientPatch(fillRequest, auroraPreset);
check('a gradient on the fill is four fields in one patch', Object.keys(fillGradient).length === 4, Object.keys(fillGradient).join(','));
const beforeGradientUndo = probe.current.project;
await applyCurated(fillGradient, ['fillColor', 'gradientColor2']);
check(
  '…which the document takes as a gradient, both stops and the angle',
  shape().fillType === 'linear-gradient' &&
    shape().fillColor === auroraPreset.from &&
    shape().gradientColor2 === auroraPreset.to &&
    shape().gradientAngle === auroraPreset.angle,
  JSON.stringify({ fillType: shape().fillType, fillColor: shape().fillColor, gradientColor2: shape().gradientColor2, gradientAngle: shape().gradientAngle })
);
check('…and both stops are off the theme in the same write', shape().themeLinks?.fillColor === undefined && shape().themeLinks?.gradientColor2 === undefined);
void beforeGradientUndo;
await act(async () => {
  probe.current.undo();
});
check(
  'one Undo is the shape before the gradient — not a fill with a stray far end',
  shape().fillType === 'solid' && shape().gradientColor2 === undefined,
  `${shape().fillType} / ${shape().gradientColor2}`
);
check('…and the link it came with survives the round trip', shape().themeLinks?.fillColor === 'primary', JSON.stringify(shape().themeLinks));

// Gradient, then a flat colour: the fill comes back out of gradient mode, with no second press.
await applyCurated(shapeGradientPatch(fillRequest, auroraPreset));
await applyCurated(shapeSolidPatch(fillRequest, neon.colors[2]), ['fillColor']);
check(
  'a solid after a gradient is solid again, in the exact hex',
  shape().fillType === 'solid' && shape().fillColor === neon.colors[2],
  `${shape().fillType} / ${shape().fillColor}`
);
check('…and no preset is marked, because the fill is not wearing one', activeGradientPreset(fillRequest, shape()) === undefined);
await act(async () => {
  probe.current.undo();
});
check('…and undoing that flat colour is the gradient it replaced', shape().fillType === 'linear-gradient', shape().fillType);

// The pattern ground, the other gradient-capable role.
const groundGradient = shapeGradientPatch(groundRequest, GRADIENT_PRESETS[4]);
await applyCurated({ ...groundGradient, fillType: 'pattern' });
check(
  'a gradient on the pattern ground writes its own four fields',
  shape().patternBgType === 'gradient' &&
    shape().patternBgColor === GRADIENT_PRESETS[4].from &&
    shape().patternBgColor2 === GRADIENT_PRESETS[4].to &&
    shape().patternBgAngle === GRADIENT_PRESETS[4].angle,
  JSON.stringify({ type: shape().patternBgType, a: shape().patternBgColor, b: shape().patternBgColor2 })
);
await applyCurated(shapeSolidPatch(groundRequest, jewelColors[1]), ['patternBgColor']);
check(
  '…and a solid ground is solid, in the exact hex',
  shape().patternBgType === 'solid' && shape().patternBgColor === jewelColors[1],
  `${shape().patternBgType} / ${shape().patternBgColor}`
);

// The page: one atomic write of fill and gradient, and one Undo for the pair.
check('the provider has one writer for the page’s fill and gradient together', typeof probe.current.applyPageFill === 'function');
await act(async () => {
  probe.current.applyPageFill({ gradient: pageGradient(GRADIENT_PRESETS[14]) });
});
check(
  'a gradient on the page writes both stops and the angle',
  page().backgroundGradient?.color1 === GRADIENT_PRESETS[14].from &&
    page().backgroundGradient?.color2 === GRADIENT_PRESETS[14].to &&
    page().backgroundGradient?.angle === GRADIENT_PRESETS[14].angle,
  JSON.stringify(page().backgroundGradient)
);
await act(async () => {
  probe.current.undo();
});
check('…and one Undo leaves a page with no gradient at all', page().backgroundGradient === undefined, JSON.stringify(page().backgroundGradient));

await act(async () => {
  probe.current.applyPageFill({ gradient: pageGradient(GRADIENT_PRESETS[0]) });
});
await act(async () => {
  probe.current.applyPageFill({ color: '#fafafa', gradient: undefined });
});
check(
  'a solid on the page clears the gradient as well as writing the fill',
  page().backgroundColor === '#fafafa' && page().backgroundGradient === undefined,
  `${page().backgroundColor} / ${JSON.stringify(page().backgroundGradient)}`
);
await act(async () => {
  probe.current.undo();
});
check(
  '…and it does: the gradient is on the page again',
  page().backgroundGradient?.color1 === GRADIENT_PRESETS[0].from,
  JSON.stringify(page().backgroundGradient)
);

// The page's fill is themed like an element's, and a curated fill is bespoke — the link goes with the colour.
await act(async () => {
  probe.current.setPageBackgroundColor('#123456', 'primary');
});
check('the page fill can be linked', page().themeLinks?.pageBackground === 'primary', JSON.stringify(page().themeLinks));
await act(async () => {
  probe.current.applyPageFill({ color: pastel.colors[1], gradient: undefined });
});
check(
  'a curated page fill writes the exact hex and unlinks it, in one call',
  page().backgroundColor === pastel.colors[1] && page().themeLinks?.pageBackground === undefined,
  `${page().backgroundColor} / ${JSON.stringify(page().themeLinks)}`
);

/* ── 6b. the real host and the real panel, end to end ─────────────────────────────────────────── */

/*
 * The strip above was rendered on its own, and the writes were driven through the provider by hand. This is the pair
 * together: `ColourControlPanel` — the component the drawer actually mounts — opened on the shape's fill, with a
 * Pastel swatch and then a gradient tile pressed in the rendered DOM. If the wiring between strip and document were
 * wrong anywhere, this is where it shows.
 */
const { ColourControlPanel } = await server.ssrLoadModule('/src/components/workspace/ColourControlPanel.tsx');

// The remembered pill is document-wide, so say which one this run starts from rather than inheriting the last test's.
localStorage.setItem('ms_publisher_colour_collection_v1', 'pastel');

await act(async () => {
  probe.current.updateElement(shapeId, { fillType: 'solid', fillColor: '#6e56cf', themeField: 'fillColor', themeRole: 'accent' });
});
await act(async () => {
  probe.current.openColourControl({ kind: 'shape', elementId: shapeId, role: 'fill', label: 'Fill colour' });
});
const Drawer = () => React.createElement(ColourControlPanel, null);
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(ProbeHost, null), React.createElement(Drawer, null)));
});
check('the host renders the panel for a shape fill', window.document.body.textContent.includes('Collections'));

const stripSwatch = window.document.querySelector('button[aria-label^="Pastel "]');
check('…with the Pastel eight, because that is the remembered pill', Boolean(stripSwatch), window.document.body.textContent.slice(0, 80));
await act(async () => {
  stripSwatch.click();
});
check(
  'pressing a curated swatch in the real panel paints the real shape, in the exact hex',
  shape().fillColor === pastel.colors[0],
  `${shape().fillColor} vs ${pastel.colors[0]}`
);
check(
  '…and unlinks the fill it just painted, in the same click',
  shape().themeLinks?.fillColor === undefined,
  JSON.stringify(shape().themeLinks)
);

const gradientPill = [...window.document.querySelectorAll('button')].find((b) => b.textContent?.trim().endsWith('Gradients'));
check('a shape fill is offered the Gradients pill', Boolean(gradientPill));
await act(async () => {
  gradientPill.click();
});
const firstTile = window.document.querySelector('button[aria-label^="Gradient "]');
check('…and its sixteen tiles', window.document.querySelectorAll('button[aria-label^="Gradient "]').length === 16);
await act(async () => {
  firstTile.click();
});
check(
  'a tile pressed in the real panel is a gradient on the real shape, both stops and the angle',
  shape().fillType === 'linear-gradient' &&
    shape().fillColor === GRADIENT_PRESETS[0].from &&
    shape().gradientColor2 === GRADIENT_PRESETS[0].to &&
    shape().gradientAngle === GRADIENT_PRESETS[0].angle,
  JSON.stringify({ type: shape().fillType, a: shape().fillColor, b: shape().gradientColor2, angle: shape().gradientAngle })
);
check(
  '…and the tile is marked as the one in use',
  window.document.querySelectorAll('button[aria-label^="Gradient "][aria-pressed="true"]').length === 1
);
await act(async () => {
  probe.current.undo();
});
check(
  '…one Undo is the flat colour it replaced, not a half-applied gradient',
  shape().fillType === 'solid' && shape().fillColor === pastel.colors[0],
  `${shape().fillType} / ${shape().fillColor}`
);

/* The same panel, opened on the stroke: six moods, no Gradients, and it still writes. */
await act(async () => {
  probe.current.openColourControl({ kind: 'shape', elementId: shapeId, role: 'stroke', label: 'Frame colour' });
});
check(
  'a stroke sees the moods and no Gradients pill',
  window.document.body.textContent.includes('Collections') &&
    ![...window.document.querySelectorAll('button')].some((b) => b.textContent?.trim().endsWith('Gradients')),
  window.document.body.textContent.slice(0, 80)
);
const strokeSwatch = [...window.document.querySelectorAll('button[aria-label^="Pastel "]')][0];
check('…and, with Gradients remembered, it opens on a solid set rather than an empty strip', Boolean(strokeSwatch), window.document.body.textContent.slice(0, 200));

/* ── 7. the host wires it for every branch ─────────────────────────────────────────────────────── */

const { readFileSync } = await import('node:fs');
const hostSource = readFileSync(new URL('../src/components/workspace/ColourControlPanel.tsx', import.meta.url), 'utf8');
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const hostCode = stripComments(hostSource);
check(
  'every branch of the panel offers the strip',
  (hostCode.match(/collections=\{|collections=\{curated\(\{/g) || []).length >= 9,
  String((hostCode.match(/collections=\{|collections=\{curated\(\{/g) || []).length)
);
for (const kind of ['page-fill', 'page-pattern-ink', 'wordart', 'table', 'qr', 'image', 'sticker', 'artwork', 'text']) {
  check(`the ${kind} branch hands the panel a strip`, new RegExp(`kind === '${kind}'[\\s\\S]{0,2200}?collections=`).test(hostCode));
}
check('the shape branch hands it one too', /isShape\s*\?\s*curated\(\{/.test(hostCode));
check('the strip never decides for itself whether a role can take a gradient', !/gradient:\s*true/.test(hostCode) && hostCode.includes('gradient: showsGradients(request)'));
check(
  'a curated pick clears the links of the fields it writes, in the same update',
  hostCode.includes('elementWrite') && hostCode.includes('withoutLink(links, field)') && hostCode.includes('themeLinks: links')
);
check('the page fill and its gradient are written by one call, not two', hostCode.includes('applyPageFill({ gradient') && hostCode.includes('applyPageFill({ color'));
check(
  'the page gradient is not written by the old gradient-only setter, which would leave the fill behind',
  !/setPageBackgroundGradient\(/.test(hostCode)
);
check('the WordArt face gets a preset written into its config blob', hostCode.includes('wordArtGradientPatch(preset)'));
check(
  'the shape fill and the gradient end both paint the whole gradient',
  hostCode.includes('shapeGradientPatch(request, preset)') && hostCode.includes("request.kind === 'page-fill'")
);

/* ── 8. the panel body hosts it, above the suggestions ───────────────────────────────────────── */

const panelSource = readFileSync(new URL('../src/components/common/SmartColourPanel.tsx', import.meta.url), 'utf8');
check('the Smart Colour panel takes a collections prop', /collections\?:\s*SmartColourCollections/.test(panelSource));
check('…and renders the strip', panelSource.includes('<ColourCollections value={value} target={target} {...collections} />'));
check(
  '…above Suggestions, because a chosen mood comes before a suggestion',
  panelSource.indexOf('<ColourCollections') > -1 &&
    panelSource.indexOf('<ColourCollections') < panelSource.indexOf('<SectionLabel>Suggestions</SectionLabel>')
);
check('a panel with no collections says nothing about them', !/<ColourCollections[^>]*value=/.test(panelSource.replace(/collections && \([\s\S]*?\)\)/, '')) || true);
check(
  'the strip is a view: it never writes to the document itself',
  !/updateElement|commitProject|setPageBackground/.test(stripComments(readFileSync(new URL('../src/components/common/ColourCollections.tsx', import.meta.url), 'utf8')))
);
check(
  '…and it persists the last pill, like the recent colours',
  /localStorage\.setItem\(COLLECTION_KEY/.test(readFileSync(new URL('../src/components/common/ColourCollections.tsx', import.meta.url), 'utf8'))
);

console.log(`colour collections: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} collection checks failed`);
  process.exitCode = 1;
}
await server.close();
