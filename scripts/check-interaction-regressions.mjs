/**
 * Focused regression gate for two canvas interactions:
 *  - a WordArt backdrop is paint, not editable text, and must survive entering edit mode;
 *  - selection/group membership must never make a locked element draggable.
 *
 * The browser verification covers real pointer and keyboard input; this fast gate renders the real
 * component and exercises the same drag-snapshot helper used by PageCanvas.
 *
 *   npm run check:interactions
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { collectDragStartPositions } from '../src/utils/dragSelection.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

const shape = (id, x, y, extra = {}) => ({
  id,
  type: 'shape',
  shapeType: 'rectangle',
  x,
  y,
  width: 100,
  height: 60,
  rotation: 0,
  zIndex: 1,
  ...extra,
});

const locked = shape('locked', 10, 20, { locked: true });
const free = shape('free', 200, 30);
const groupFree = shape('group-free', 350, 40, { groupId: 'group-1' });
const groupLocked = shape('group-locked', 500, 50, { groupId: 'group-1', locked: true });
const pool = [locked, free, groupFree, groupLocked];

check(
  'a directly pressed locked element has no drag snapshot',
  collectDragStartPositions(pool, [locked.id], locked).length === 0
);
const mixed = collectDragStartPositions(pool, [locked.id, free.id], free);
check(
  'a mixed selection drags only its unlocked member',
  mixed.length === 1 && mixed[0].id === free.id,
  JSON.stringify(mixed)
);
check(
  'an unlocked mixed-selection member keeps its original drag origin',
  mixed[0]?.startX === 200 && mixed[0]?.startY === 30
);
const grouped = collectDragStartPositions(pool, [], groupFree);
check(
  'a group drag includes unlocked group members but never a locked member',
  grouped.map((item) => item.id).join(',') === 'group-free',
  JSON.stringify(grouped)
);
const unlocked = collectDragStartPositions(pool, [], free);
check(
  'an ordinary unlocked element remains draggable',
  unlocked.length === 1 && unlocked[0].startX === 200 && unlocked[0].startY === 30
);

const canvas = readFileSync('src/components/canvas/PageCanvas.tsx', 'utf8');
check(
  'PageCanvas snapshots the drag from the effective press selection, not the render-stale one',
  canvas.includes('collectDragStartPositions(pool, gestureSelection, element)') &&
    // A plain press on an unselected object must fall back to the pressed group only. Passing the stale
    // `selectedElementIds` here is exactly the bug `check:selection-press` reproduces against real React state.
    !canvas.includes('collectDragStartPositions(pool, selectedElementIds, element)') &&
    canvas.includes('const gestureSelection = selectedElementIds.includes(element.id)')
);
check('a direct locked press still cannot arm a drag', canvas.includes('if (element.locked) return;'));
check(
  'an open text-edit session blocks object deletion after focus falls back to the page',
  canvas.includes("if (editingTextId && (e.key === 'Delete' || e.key === 'Backspace'))")
);
check(
  'the text-edit deletion guard is in the keyboard effect dependencies',
  /useEffect\(\(\) => \{[\s\S]*?editingTextId,[\s\S]*?selectedElementIds,[\s\S]*?\],?\s*\);/.test(canvas)
);

const wordArt = {
  id: 'wa-interaction-check',
  type: 'text',
  x: 40,
  y: 40,
  width: 480,
  height: 120,
  rotation: 0,
  zIndex: 1,
  text: 'CHAMPION',
  fontFamily: 'Kaushan Script',
  fontSize: 64,
  fontWeight: '400',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#111827',
  textAlign: 'center',
  verticalAlign: 'middle',
  columns: 1,
  columnGap: 16,
  lineHeight: 1.2,
  padding: 0,
  isWordArt: true,
  wordArtStyle: 'brush-sunshine',
  wordArtConfig: { strokeWidth: 2, strokeColor: '#123456' },
};

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { ElementRenderer } = await server.ssrLoadModule('/src/components/canvas/ElementRenderer.tsx');
  const render = (isEditing, element = wordArt) =>
    renderToStaticMarkup(
      React.createElement(ElementRenderer, {
        element,
        isSelected: true,
        isEditing,
        onTextChange: () => {},
      })
    );
  const backdropMarkup = (markup) =>
    markup.match(/<svg[^>]*data-wordart-backdrop="wa-interaction-check"[^>]*>[\s\S]*?<\/svg>/g) ?? [];

  const view = render(false);
  const editing = render(true);
  const viewBackdrops = backdropMarkup(view);
  const editingBackdrops = backdropMarkup(editing);
  check('the formatted WordArt view paints its backdrop', viewBackdrops.length > 0);
  check('the editing branch is genuinely contentEditable', /contenteditable="true"/i.test(editing));
  check(
    'edit mode paints exactly the same backdrop SVG as view mode',
    editingBackdrops.length > 0 && JSON.stringify(editingBackdrops) === JSON.stringify(viewBackdrops),
    JSON.stringify({ view: viewBackdrops.length, editing: editingBackdrops.length })
  );
  const changed = render(true, { ...wordArt, text: 'CHAMPION EDITED' });
  check('typing does not remove the styled backdrop', backdropMarkup(changed).length > 0);
} finally {
  await server.close();
}

console.log(`interaction regressions: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} interaction-regression checks failed`);
  process.exit(1);
}
