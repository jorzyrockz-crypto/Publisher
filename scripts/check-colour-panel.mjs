/**
 * One Smart Colour, one place.
 *
 * The smart palette used to arrive folded into a popover: 200 px of floating card, a swatch grid and a
 * hex field, opened from a chip on a toolbar. It worked, but a popover cannot show contrast ratios, a
 * scrollbar, 48 px targets or a harmony — and the same palette rendered in the WordArt rows, the canvas
 * bar, the text panel and 34 places in the Inspector meant "suggestions" could quietly mean four things.
 *
 * The panel is the destination now. This gate holds the wiring: every *element* toolbar names a colour
 * and opens the drawer, the palette has exactly one implementation, and the Inspector's popovers can only
 * ever shrink as its cards migrate.
 *
 *   npm run check:colour-panel
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { WORDART_COLOUR_KEYS } from '../src/types/colourControl.ts';

/** The Inspector's popover count when the panel landed: a ratchet, not a target. */
const INSPECTOR_BASELINE = 34;

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n?/g, '\n');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const filePath = join(dir, name).replace(/\\/g, '/');
    return statSync(filePath).isDirectory() ? walk(filePath) : filePath.endsWith('.tsx') ? [filePath] : [];
  });

// ── The palette has one implementation ──────────────────────────────────────────────────────────
const paletteUsers = walk('src').filter(
  (file) => !file.endsWith('common/SmartPalette.tsx') && /<SmartPalette[\s/>]/.test(read(file))
);
const paletteNames = paletteUsers.map((f) => f.replace('src/components/', '')).sort();
check(
  'the palette is rendered by exactly two components: the panel and its popover',
  paletteNames.length === 2 && paletteNames.includes('common/SmartColourPanel.tsx') && paletteNames.includes('common/ColorInput.tsx'),
  paletteNames.join(', ')
);

// ── Element toolbars do not spawn popovers ──────────────────────────────────────────────────────
const toolbars = [...walk('src/components/canvas'), ...walk('src/components/workspace')];
const popoverSites = toolbars
  .map((file) => ({ file, count: (read(file).match(/<ColorInput/g) || []).length }))
  .filter((entry) => entry.count > 0);
const brandPanel = popoverSites.filter((e) => e.file.endsWith('DesignerBrandPanel.tsx'));
check(
  'no canvas toolbar opens a colour popover',
  popoverSites.filter((e) => e.file.startsWith('src/components/canvas')).length === 0,
  popoverSites.map((e) => `${e.file}×${e.count}`).join(', ')
);
check(
  'no drawer toolbar opens a colour popover',
  popoverSites.length === brandPanel.length && brandPanel.every((e) => e.count === 1),
  popoverSites.map((e) => `${e.file}×${e.count}`).join(', ')
);
// The brand swatches are the brand's own six colours — a popover with the OS wheel is the right control
// for defining a brand colour, and there is no "element" to point a panel at. Recorded, not forgotten.
check('the brand palette is the only allowed exception', brandPanel.length === 1);

// ── The Inspector may only lose popovers ───────────────────────────────────────────────────────
const inspectorCount = (read('src/components/sidebar/PropertiesPanel.tsx').match(/<ColorInput/g) || []).length;
check(`the Inspector still has at most the ${INSPECTOR_BASELINE} popovers it had when the panel landed`, inspectorCount <= INSPECTOR_BASELINE, String(inspectorCount));
console.log(`colour panel: Inspector popovers ${inspectorCount} / ${INSPECTOR_BASELINE} baseline (migration ratchet)`);

// ── The document-wide scheme switcher stays visible and identifies the applied scheme ─────────
const brand = read('src/components/workspace/DesignerBrandPanel.tsx');
check('the workspace exposes document colour schemes in the Brand panel', /subTab === 'schemes'/.test(brand) && /COLOR_SCHEMES\.map/.test(brand));
check('the active document scheme is exposed accessibly', /aria-pressed=\{active\}/.test(brand) && /project\.colorScheme === scheme\.id/.test(brand));
check('the applied scheme is visibly identified', /active && \(/.test(brand) && />\s*Active\s*</.test(brand));

// ── The request covers every kind of colour ────────────────────────────────────────────────────
const types = read('src/types/colourControl.ts');
for (const kind of ['page-fill', 'shape', 'text', 'wordart']) {
  check(`the request can name a ${kind}`, types.includes(`kind: '${kind}'`));
}
check('the six WordArt colour keys are enumerated once', WORDART_COLOUR_KEYS.length === 6);
const rail = read('src/components/canvas/WordArtRailPanel.tsx');
for (const key of WORDART_COLOUR_KEYS) {
  check(`the WordArt panel points a row at ${key}`, rail.includes(`colourKey="${key}"`));
}
check('the WordArt rows open the panel, not a popover', rail.includes("openColourControl({ kind: 'wordart'"));
check('…and the panel comes back to the section it was opened from', rail.includes('textControlSection)') && read('src/context/PublisherContext.tsx').includes('if (back) setTextControlSection(back);'));

// ── The panel reads the document, not a snapshot ───────────────────────────────────────────────
const host = read('src/components/workspace/ColourControlPanel.tsx');
check('the host looks the element up on every render', host.includes('pool.find((el) => el.id === request.elementId)'));
check('a deleted element says so instead of writing nowhere', host.includes('is no longer on the page'));
check('the page fill is resolved through the same panel', host.includes("request.kind === 'page-fill'"));
check('shape fill and frame are two roles of one panel', host.includes('SHAPE_ROLES') && host.includes("role === 'stroke'"));
// A role is a promise to write one field. Pointing "pattern ink" at `fill` would have written fillColor and
// done nothing visible — the kind of failure that looks like the panel being broken. So: every shape role is
// in the table, and every entry names a field that exists on ShapeElement.
const fieldTable = host.slice(
  host.indexOf('const SHAPE_COLOUR_FIELD'),
  host.indexOf('};', host.indexOf('const SHAPE_COLOUR_FIELD'))
);
const shapeFields = read('src/types/publisher.ts')
  .slice(read('src/types/publisher.ts').indexOf('export interface ShapeElement'))
  .slice(0, 2000);
const mappedRoles = [...fieldTable.matchAll(/^\s{2}(\w+): '([\w]+)',/gm)].map((m) => ({ role: m[1], field: m[2] }));
// Only the shape block: TEXT_ROLES also has a `fill` and a `stroke`, and counting those would let a missing
// shape role hide behind them.
const shapeRoleBlock = host.slice(host.indexOf('const SHAPE_ROLES'), host.indexOf('] as const;', host.indexOf('const SHAPE_ROLES')));
const shapeRoleIds = [...shapeRoleBlock.matchAll(/\{ id: '(\w+)', label: '/g)].map((m) => m[1]);
check(
  'every shape colour role maps to a field of its own',
  shapeRoleIds.length === mappedRoles.length && new Set(mappedRoles.map((m) => m.field)).size === mappedRoles.length
);
check(
  '…and every one of those fields exists on ShapeElement',
  mappedRoles.every((entry) => new RegExp(`\\b${entry.field}\\??:`).test(shapeFields)),
  mappedRoles.map((m) => `${m.role}→${m.field}`).join(', ')
);
check(
  'the field is chosen from the table, not guessed from the role name',
  host.includes('SHAPE_COLOUR_FIELD[request.role]')
);
check('text keeps three roles', host.includes('TEXT_ROLES') && host.includes("'highlight'"));
check('a stroke gets a width when it had none', host.includes('textStrokeWidth = 2'));
check('the role is part of the request, not local state', host.includes('openColourControl({') && !host.includes('useState'));

// ── One writer for WordArt ─────────────────────────────────────────────────────────────────────
check('the shared writer exists', read('src/utils/wordArtConfigWrite.ts').includes('export function wordArtConfigPatch'));
check('the WordArt panel uses it', rail.includes('wordArtConfigPatch(selected, patch)'));
check('the colour panel uses it', host.includes('wordArtConfigPatch(text,'));

// ── The drawer hosts it ────────────────────────────────────────────────────────────────────────
const railHost = read('src/components/workspace/DesignerToolRail.tsx');
check('the rail derives the panel from the request', railHost.includes('colourControl') && railHost.includes(': colourControl\n    ? { title: colourControl.label'));
check('the rail renders the panel as a nested pane', railHost.includes('<ColourControlPanel />'));
check('opening a colour closes the other nested sections', read('src/context/PublisherContext.tsx').includes("setColourControl(null)"));

// ── The toolbars that were converted ──────────────────────────────────────────────────────────
const bar = read('src/components/workspace/DesignerContextBar.tsx');
check('the canvas bar opens Fill', bar.includes("kind: 'shape', elementId: primary.id, role: 'fill'"));
check('the canvas bar opens the frame', bar.includes("role: 'stroke'"));
const edit = read('src/components/workspace/DesignerEditPanel.tsx');
check('the Edit drawer colours the selection', edit.includes("{ kind: 'text', elementId: primary.id") && edit.includes("{ kind: 'shape', elementId: primary.id"));
check('the Edit drawer opens the page fill in the panel', edit.includes("{ kind: 'page-fill', label: 'Page fill' }"));
const text = read('src/components/canvas/TextControlsPanel.tsx');
check('the text panel reuses the same panel body', text.includes('<SmartColourPanel') && !text.includes('<SmartPalette'));

console.log(`colour panel: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} colour-panel checks failed`);
  process.exit(1);
}
