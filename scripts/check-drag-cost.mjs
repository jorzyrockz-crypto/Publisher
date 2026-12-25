/**
 * Dragging must cost the drag, and nothing else.
 *
 * A drag is already built the right way: rAF-throttled, a transform preview, one document write on
 * release. What it also did was re-render the page sixty times a second for every element, because the
 * three handler props handed to the memoised renderer were fresh arrows each time — `React.memo` never
 * hit. And the first frame of the drag paid to rasterise a WordArt's filter chain, because the layer
 * was only promoted once movement began.
 *
 * This gate holds the three things that fix that (a handler cache keyed on the element object, a layer
 * promoted on press, a paint memoised per element), and puts a budget on the number of drop-shadow
 * passes a single element may chain: each one is a paint of the element's whole box.
 *
 *   npm run check:drag-cost
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createHandlerCache } from '../src/utils/handlerCache.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

// ── The cache ────────────────────────────────────────────────────────────────────────────────────
const cache = createHandlerCache();
const elA = { id: 'a', text: 'one' };
let built = 0;
const build = () => {
  built += 1;
  return { onTextChange: () => {} };
};
const first = cache.get(elA, build);
const again = cache.get(elA, build);
check('the same element gets the same handlers', first === again && built === 1);
const elA2 = { ...elA };
const third = cache.get(elA2, build);
check('a new object for the same id rebuilds', third !== first && built === 2);
check('the cache keeps one entry per id', cache.size() === 1);
check(
  'a different element is a different entry',
  cache.get({ id: 'b' }, build) !== third && cache.size() === 2
);

// ── The wiring ───────────────────────────────────────────────────────────────────────────────────
const canvas = read('src/components/canvas/PageCanvas.tsx');
const renderer = read('src/components/canvas/ElementRenderer.tsx');

/*
 * The cache is a `useState` initialiser, not a `useRef`, and the assertion follows the code: a mutable ref whose value
 * is only ever read inside JSX is the ref React cannot prove is stable, which is why this moved. What must not change
 * is the point of it — one handler object per element, built once, spread into the renderer unchanged.
 */
check(
  'handlers come from the cache',
  canvas.includes('const [handlerCache] = useState(() => createHandlerCache<') &&
    canvas.includes('handlerCache.get(element, () =>')
);
check('the renderer is not handed fresh arrows', canvas.includes('{...handlers}') && !canvas.includes('onTextChange={(newText) => updateElement'));
check('the pressed element is named before the drag', canvas.includes('setPressedElementId(element.id)'));
check('pressing promotes the layer', canvas.includes("pressedElementId === element.id"));
check('releasing demotes it', canvas.includes("window.addEventListener(\n      'mouseup',"));
check('the drag still throttles to a frame', canvas.includes('rafId = window.requestAnimationFrame(applyDragMove)'));
const dragStart = canvas.indexOf('const applyDragMove = () =>');
const dragBody = canvas.slice(dragStart, canvas.indexOf('beginInteraction();', dragStart));
check(
  'a drag frame writes no document state at all',
  dragBody.length > 0 && !/updateElement\(|updateElementsBatch\(|commitProject\(/.test(dragBody)
);
check('the release is one write for the whole gesture', canvas.includes('updateElementsBatch(finalPositions, { transient: true })'));
check('the WordArt paint is memoised per element', renderer.includes('useMemo(() => resolveWordArtPaint(element), [element])'));
check('the WordArt CSS is memoised per element', renderer.includes('useMemo(\n    () => wordArtCss('));

// ── The paint budget ────────────────────────────────────────────────────────────────────────────
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { ElementRenderer } = await server.ssrLoadModule('/src/components/canvas/ElementRenderer.tsx');
  const { WORD_ART_STYLES } = await server.ssrLoadModule('/src/utils/wordArt.ts');
  const base = {
    id: 'w', type: 'text', x: 40, y: 40, width: 900, height: 300, rotation: 0, zIndex: 1, opacity: 1,
    text: 'GRAND CHAMPION', fontSize: 320, fontFamily: 'Baloo 2', color: '#111', lineHeight: 1.1, padding: 0,
  };
  const render = (element) => renderToStaticMarkup(React.createElement(ElementRenderer, { element }));
  const nodes = (html) => (html.match(/<[a-zA-Z]/g) || []).length;
  const passes = (html) => (html.match(/drop-shadow/g) || []).length;

  let worstNodes = { style: '—', count: 0 };
  let worstPasses = { style: '—', count: 0 };
  for (const style of WORD_ART_STYLES) {
    const html = render({ ...base, isWordArt: true, wordArtStyle: style.id });
    const n = nodes(html);
    const p = passes(html);
    if (n > worstNodes.count) worstNodes = { style: style.id, count: n };
    if (p > worstPasses.count) worstPasses = { style: style.id, count: p };
  }
  const plain = render({ ...base, isWordArt: false });
  check('an ordinary text box stays tiny', nodes(plain) <= 12, String(nodes(plain)));
  // Fifty is a decorated headline with a backdrop per line — still tiny. The ceiling is here to catch
  // a style that starts emitting a node per glyph, not to squeeze the ones that are fine.
  check(`a WordArt is a handful of nodes, not a document (worst: ${worstNodes.style}, ${worstNodes.count})`, worstNodes.count <= 64);
  check(
    `a WordArt chains at most eight paint passes (worst: ${worstPasses.style}, ${worstPasses.count})`,
    worstPasses.count <= 8
  );
  console.log(`drag cost: ${WORD_ART_STYLES.length} styles · worst ${worstNodes.count} nodes (${worstNodes.style}) · worst ${worstPasses.count} drop-shadow passes (${worstPasses.style})`);
} finally {
  await server.close();
}

console.log(`drag cost: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} drag-cost checks failed`);
  process.exit(1);
}
