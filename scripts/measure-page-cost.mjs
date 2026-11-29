/**
 * What a page costs to render — the numbers behind `src/constants/documentBudget.ts`.
 *
 * This is a measurement, not a gate (the gate is `npm run check:artboard`, which holds the caps to
 * these figures). It renders the app's real element renderer through `react-dom/server` and counts the
 * DOM nodes it produces, then reads the element density out of the shipped templates.
 *
 *   npm run measure:pages
 *
 * What it measures: **nodes**, which is what the browser pays for in layout, style and memory. What it
 * cannot measure here: paint, compositing and image decode — there is no browser in this environment,
 * so those are reasoned about in `docs/canvas-capacity.md`.
 */
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const { ElementRenderer } = await server.ssrLoadModule('/src/components/canvas/ElementRenderer.tsx');
const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');

const tagCount = (html) => (html.match(/<[a-zA-Z]/g) || []).length;
const base = { id: 'e', rotation: 0, zIndex: 1, opacity: 1, locked: false, visible: true };

const textEl = (i) => ({ ...base, id: `t${i}`, type: 'text', x: 40, y: 40 + i * 30, width: 300, height: 24,
  text: 'The quick brown fox jumps over the lazy dog', fontFamily: 'Inter', fontSize: 16, fontWeight: 'normal',
  fontStyle: 'normal', color: '#111111', textAlign: 'left', lineHeight: 1.3, letterSpacing: 0 });
const rectEl = (i) => ({ ...base, id: `r${i}`, type: 'shape', shape: 'rect', x: 40, y: 40 + i * 30, width: 120, height: 80,
  fill: '#5c4bb8', stroke: '#333333', strokeWidth: 2 });
const imgEl = (i) => ({ ...base, id: `i${i}`, type: 'image', x: 40, y: 40 + i * 30, width: 200, height: 150,
  src: '/assets/clipart/star.png', objectFit: 'cover' });

const render = (el) => renderToStaticMarkup(React.createElement(ElementRenderer, { element: el, isSelected: false }));

console.log('one element, by kind');
for (const [name, make] of [['text', textEl], ['shape', rectEl], ['image', imgEl]]) {
  const html = render(make(0));
  console.log(`  ${name.padEnd(6)} ${tagCount(html)} nodes  ${html.length} bytes of markup`);
}

const pageElements = (n) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = i % 10;
    out.push(k < 6 ? textEl(i) : k < 9 ? rectEl(i) : imgEl(i));
  }
  return out;
};
const pageNodes = (n) => pageElements(n).reduce((total, el) => total + tagCount(render(el)), 0);

console.log('\none page, by how busy it is (plus 26 nodes for the frame and chrome)');
for (const n of [7, 14, 25, 60, 157]) {
  const nodes = pageNodes(n) + 26;
  console.log(`  ${String(n).padStart(3)} elements  ${String(nodes).padStart(5)} nodes  ${(nodes / n).toFixed(1)} per element`);
}

const perPage = TEMPLATES.flatMap((t) => (t.project?.pages ?? []).map((p) => p.elements.length));
perPage.sort((a, b) => a - b);
const median = perPage[Math.floor(perPage.length / 2)];
const total = perPage.reduce((a, b) => a + b, 0);
console.log('\nthe shipped templates');
console.log(`  ${TEMPLATES.length} templates, ${perPage.length} pages, ${total} elements`);
console.log(`  elements per page: median ${median}, mean ${(total / perPage.length).toFixed(1)}, max ${perPage[perPage.length - 1]}`);

console.log('\na document at its caps');
for (const [name, pages, elements] of [['150 pages × median density', 150, 150 * median], ['150 pages × dense', 150, 150 * 60], ['the element cap', 150, 4000]]) {
  console.log(`  ${name.padEnd(28)} ${String(Math.round(pages * 26 + elements * 5.6)).padStart(6)} nodes`);
}

await server.close();
