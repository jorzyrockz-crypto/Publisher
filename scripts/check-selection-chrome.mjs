/**
 * Selection chrome: it must look the same size whatever the zoom.
 *
 * The bug this holds shut: the ring, the dots and the band you grab a box by were written in paper
 * pixels, and the paper is painted under `scale(--sp-zoom)`. On a poster at 30 % the 1.5 px ring was
 * half a pixel, and the twelve-pixel band that moves a selected box was four — which is the whole
 * reason a selected headline felt like it would not move.
 *
 * So: sizes in screen pixels, divided by the zoom at the last moment. This gate checks the arithmetic,
 * the wiring (`--sp-chrome`, the hover rule, the group frame), the click-versus-drag intent, and — by
 * rendering the real component — that a 2 px ring is actually written as 5 px at 0.4 zoom.
 *
 *   npm run check:selection-chrome
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CANVAS_CHROME, MIN_CHROME_ZOOM, chrome, chromeScale, paperPx } from '../src/constants/canvasChrome.ts';
import { unionBounds } from '../src/utils/selectionBounds.ts';
import { dragOrClick } from '../src/utils/pointerIntent.ts';
import { rememberCaretPoint, takeCaretPoint } from '../src/utils/textCaret.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => readFileSync(p, 'utf8');

// ── The arithmetic ────────────────────────────────────────────────────────────────────────────────
check('2 screen px at 40 % zoom is 5 paper px', paperPx(2, 0.4) === 5, String(paperPx(2, 0.4)));
check('2 screen px at 100 % is 2', paperPx(2, 1) === 2);
check('2 screen px at 400 % is half a paper px', paperPx(2, 4) === 0.5);
check('the chrome scale is the reciprocal of the zoom', chromeScale(0.4) === 2.5 && chromeScale(1) === 1);
check('absurd zooms clamp instead of exploding', chromeScale(0.001) === 1 / MIN_CHROME_ZOOM);
check('a 2 px ring is never written with fewer than two decimals', chrome(2, 0.33) === '6.06px', chrome(2, 0.33));
// The invariant that matters: chrome × zoom is constant, whatever the zoom.
for (const zoom of [0.15, 0.25, 0.4, 0.5, 0.75, 1, 1.5, 2, 4]) {
  const onScreen = paperPx(CANVAS_CHROME.selectionRing, zoom) * zoom;
  check(`the ring is 2 px on screen at ${Math.round(zoom * 100)} %`, Math.abs(onScreen - 2) < 0.02, String(onScreen));
}
check('the drag band is thicker than the old hairline at fit-zoom', paperPx(CANVAS_CHROME.dragBand, 0.4) * 0.4 === 10);

// ── The group frame ──────────────────────────────────────────────────────────────────────────────
const box = (id, x, y, width, height, extra = {}) => ({ id, type: 'shape', x, y, width, height, ...extra });
check('one element is its own bounds', JSON.stringify(unionBounds([box('a', 10, 20, 30, 40)])) === JSON.stringify({ x: 10, y: 20, width: 30, height: 40 }));
const union = unionBounds([box('a', 10, 20, 30, 40), box('b', 100, 5, 50, 10)]);
check('two elements are the union', JSON.stringify(union) === JSON.stringify({ x: 10, y: 5, width: 140, height: 55 }), JSON.stringify(union));
check('hidden elements are not framed', unionBounds([box('a', 0, 0, 10, 10), box('b', 100, 100, 10, 10, { visible: false })])?.width === 10);
check('nothing selected means no frame', unionBounds([]) === null);

// ── Click or drag ────────────────────────────────────────────────────────────────────────────────
const bus = new Map();
globalThis.window = {
  addEventListener: (type, fn) => (bus.get(type) || bus.set(type, new Set()).get(type)).add(fn),
  removeEventListener: (type, fn) => bus.get(type)?.delete(fn),
};
const emit = (type, event) => [...(bus.get(type) || [])].forEach((fn) => fn(event));
const reset = () => bus.clear();

let drags = 0;
let clicks = 0;
reset();
dragOrClick({ clientX: 100, clientY: 100 }, { onDrag: () => (drags += 1), onClick: () => (clicks += 1) });
emit('mousemove', { clientX: 101, clientY: 102 }); // inside the threshold
check('a wobble under the threshold is not a drag', drags === 0);
emit('mousemove', { clientX: 120, clientY: 100 });
emit('mousemove', { clientX: 200, clientY: 100 });
check('travel past the threshold is a drag, once', drags === 1, String(drags));
emit('mouseup', {});
check('a drag never also clicks', clicks === 0);
check('the drag gesture removes its listeners', (bus.get('mousemove') || new Set()).size === 0);

reset();
drags = 0;
clicks = 0;
dragOrClick({ clientX: 0, clientY: 0 }, { onDrag: () => (drags += 1), onClick: () => (clicks += 1) });
emit('mouseup', {});
check('a press that stays put is a click, once', clicks === 1 && drags === 0);
check('the click gesture removes its listeners', (bus.get('mouseup') || new Set()).size === 0);

// ── The caret the click asked for ───────────────────────────────────────────────────────────────
rememberCaretPoint('el-1', 12, 34);
check('a pending caret belongs to the element that asked', takeCaretPoint('el-2') === null);
const asked = takeCaretPoint('el-1');
check('the point survives the commit', asked?.x === 12 && asked?.y === 34);
check('the point is consumed once', takeCaretPoint('el-1') === null);

// ── The wiring ─────────────────────────────────────────────────────────────────────────────────
const selection = read('src/components/canvas/SelectionBox.tsx');
const canvas = read('src/components/canvas/PageCanvas.tsx');
const renderer = read('src/components/canvas/ElementRenderer.tsx');
const css = read('src/index.css');

check('the paper exposes the chrome scalar', canvas.includes("['--sp-chrome' as string]: String(chromeScale(zoom))"));
check('the ring is sized by the constants', selection.includes('CANVAS_CHROME.selectionRing'));
check('the old paper-pixel ring is gone', !selection.includes("border: '1.5px solid"));
check('every edge carries a grab band', ['top', 'bottom', 'left', 'right'].every((edge) => selection.includes(`id: '${edge}'`)));
check('the bands are capped so they never swallow a small box', selection.includes('CANVAS_CHROME.dragBandMax'));
check('eight dots, positioned by their centres', selection.includes('const handles:') && /id: 'nw'/.test(selection) && /id: 'w'/.test(selection));
check('dots follow the emerald ring', selection.includes('SELECTION_RING') && css.includes('border: calc(2px * var(--sp-chrome, 1)) solid #059669'));
check('readouts are chrome too', selection.includes('isRotating &&') && selection.includes('fontSize: px(11)'));
check('the morph handle is chrome', selection.includes('CANVAS_CHROME.adjustDot'));

check('the element says who it is', canvas.includes('data-page-element="true"'));
check('selected and locked are distinguishable', canvas.includes("data-selected={isSelected && isActivePage ? 'true' : undefined}") && canvas.includes("data-locked={element.locked ? 'true' : undefined}"));
check('hovering is a CSS rule, not a render', css.includes("[data-page-element]:hover:not([data-selected='true']):not([data-locked='true'])::after"));
check('the hover ring is screen-sized too', css.includes('border: calc(1.5px * var(--sp-chrome, 1)) solid rgba(110, 86, 207, 0.55)'));
check('the group frame exists and is inert', css.includes("[data-group-bounds='true']") && canvas.includes('data-group-bounds="true"'));
check('the group frame is only drawn for two or more', canvas.includes('selectedElementIds.length < 2) return null'));
check('a locked element still says so in amber, in screen pixels', canvas.includes('chrome(CANVAS_CHROME.lockRing, zoom)'));

check('a selected text box is dragged by its body', canvas.includes('dragOrClick(press,'));
check('…and a click opens it for typing', canvas.includes('rememberCaretPoint(element.id, press.clientX, press.clientY)'));
check('the editor takes the caret the click asked for', renderer.includes('caretRangeAt(asked.x, asked.y)'));
check('blur commits text and ends the edit session', renderer.includes('if (onTextChange && next !== element.text) onTextChange(next);') && renderer.includes('onTextEditEnd?.();'));
check('Escape exits edit mode by blurring the editor', renderer.includes('(e.currentTarget as HTMLDivElement).blur()') && renderer.includes('onTextEditEnd?.();'));
check('the canvas passes a stable edit-end callback', canvas.includes('const endTextEditing = React.useCallback(() => setEditingTextId(null), [])') && canvas.includes('onTextEditEnd={endTextEditing}'));
check('the renderer memo comparator tracks the edit-end callback', renderer.includes('prev.onTextEditEnd === next.onTextEditEnd'));

// ── Rendered: does a 2 px ring actually become 5 px at 40 %? ────────────────────────────────────
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { SelectionBox } = await server.ssrLoadModule('/src/components/canvas/SelectionBox.tsx');
  const element = { id: 'e1', type: 'text', x: 10, y: 10, width: 200, height: 60, rotation: 0, text: 'Hi' };
  const render = (zoom) =>
    renderToStaticMarkup(
      React.createElement(SelectionBox, {
        element,
        zoom,
        onResize: () => {},
        onRotate: () => {},
        onMoveMouseDown: () => {},
      })
    );
  const atFit = render(0.4);
  const atFull = render(1);
  check('at 40 % the ring is written as 5 paper px', atFit.includes('border:5px solid'), atFit.slice(0, 200));
  check('at 100 % the ring is written as 2 paper px', atFull.includes('border:2px solid'));
  check('the halo is screen-sized as well', atFit.includes('box-shadow:0 0 0 2.5px'));
  check('eight dots are rendered regardless of zoom', (atFit.match(/data-handle=/g) || []).length === 8);
  check('four grab bands are rendered', (atFit.match(/title="Drag to move"/g) || []).length === 4);
  // The edit layer is explicitly z-index 1. Without the higher selection layer its drag bands and
  // handles are visible but unclickable, which made a just-edited WordArt feel frozen.
  check('selection controls stay above the z-index 1 text editor', atFit.includes('z-index:2'));
} finally {
  await server.close();
}

console.log(`selection chrome: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} selection-chrome checks failed`);
  process.exit(1);
}
