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
/** Source without its comments — for "this must not appear" checks, which would otherwise trip on an explanation that quotes the old code. */
const code = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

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
for (const kind of ['page-fill', 'shape', 'text', 'wordart', 'sticker', 'artwork']) {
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

// The same promise for text, and six roles now: the bar's three (the letters, the box behind them, an outline)
// and the Effects and Frame cards' three (an effect's accent, the Shadow's own colour, the border). The same
// failure is waiting too — "Shadow" pointed at `textEffectColor` would write a field a Shadow with a colour of
// its own never reads, a swatch that looks live and changes nothing. So: one table, a role per entry, a field
// per role, and every field one that exists on TextElement.
const textRoleType = (types.match(/export type TextColourRole = ([^;]+);/) || [])[1] || '';
const textRoleIds = [...textRoleType.matchAll(/'(\w+)'/g)].map((m) => m[1]);
const textTable = host.slice(host.indexOf('const TEXT_COLOUR_FIELD'), host.indexOf('};', host.indexOf('const TEXT_COLOUR_FIELD')));
const textMapped = [...textTable.matchAll(/^\s{2}(\w+): '(\w+)',/gm)].map((m) => ({ role: m[1], field: m[2] }));
const textTabBlock = host.slice(host.indexOf('const TEXT_ROLES'), host.indexOf('] as const;', host.indexOf('const TEXT_ROLES')));
const textTabIds = [...textTabBlock.matchAll(/\{ id: '(\w+)', label: '/g)].map((m) => m[1]);
const publisherTypes = read('src/types/publisher.ts');
const textInterface = publisherTypes.slice(publisherTypes.indexOf('export interface TextElement'));
const textFields = textInterface.slice(0, textInterface.indexOf('\n}\n'));
const sameSet = (a, b) => a.length === b.length && a.every((item) => b.includes(item));
check('text has six colour roles', textRoleIds.length === 6, textRoleIds.join(', '));
check('every text colour role has a tab', sameSet(textTabIds, textRoleIds), `${textTabIds.join(',')} vs ${textRoleIds.join(',')}`);
check('every text colour role is in the field table', sameSet(textMapped.map((m) => m.role), textRoleIds), textMapped.map((m) => m.role).join(','));
check('…each one writing a field of its own', new Set(textMapped.map((m) => m.field)).size === textMapped.length, textMapped.map((m) => `${m.role}→${m.field}`).join(', '));
check(
  '…and every one of those fields exists on TextElement',
  textMapped.length > 0 && textMapped.every((entry) => new RegExp(`\\b${entry.field}\\??:`).test(textFields)),
  textMapped.map((m) => `${m.role}→${m.field}`).join(', ')
);
check('the text field is chosen from the table, not guessed from the role name', host.includes('TEXT_COLOUR_FIELD[role]'));
// A tab per role would be six 57 px tabs on a plain heading — and an Effect tab on plain text, or a Shadow tab
// under Neon, a swatch that changes nothing. The panel offers the roles a box is wearing.
check(
  'the Effect, Shadow and Border tabs appear only on a box that wears them',
  host.includes('textEffectUsesAccent(effect)') && host.includes("effect === 'shadow'") && host.includes('Boolean(text.borderWidth)')
);
// A stroke colour on text with no stroke changes nothing you can see, so it brings a width — but only when
// nothing is painting one. Outline paints 3 px with no `textStrokeWidth` at all, and `!textStrokeWidth` alone
// thinned it to 2 px on the first colour picked.
check(
  'a stroke colour brings a width only when no stroke is painted',
  host.includes('painted.strokeWidth <= 0') && host.includes('patch.textStrokeWidth = 2') && !code(host).includes('!text.textStrokeWidth')
);
check('a border colour brings a width when the box had none', host.includes('patch.borderWidth = text.borderWidth || 1'));
check('the role is part of the request, not local state', host.includes('openColourControl({') && !host.includes('useState'));

// The same promise for a sticker: three roles — the die-cut rim, the ring outside it and the neon glow — each a
// field of its own. They are not the picture's `frame` and `accent`: those colour a BorderArt frame a sticker never
// draws, so "Outline" pointed at `frame` would write a field the sticker painters do not read, a swatch that looks
// live and changes nothing. So: a role per entry, a field per role, and every field one that exists on ImageElement.
const stickerRoleType = (types.match(/export type StickerColourRole = ([^;]+);/) || [])[1] || '';
const stickerRoleIds = [...stickerRoleType.matchAll(/'(\w+)'/g)].map((m) => m[1]);
const stickerTable = host.slice(host.indexOf('const STICKER_COLOUR_FIELD'), host.indexOf('};', host.indexOf('const STICKER_COLOUR_FIELD')));
const stickerMapped = [...stickerTable.matchAll(/^\s{2}(\w+): '(\w+)',/gm)].map((m) => ({ role: m[1], field: m[2] }));
const stickerTabBlock = host.slice(host.indexOf('const STICKER_ROLES'), host.indexOf('] as const;', host.indexOf('const STICKER_ROLES')));
const stickerTabIds = [...stickerTabBlock.matchAll(/\{ id: '(\w+)', label: '/g)].map((m) => m[1]);
const imageInterface = publisherTypes.slice(publisherTypes.indexOf('export interface ImageElement'));
const imageFields = imageInterface.slice(0, imageInterface.indexOf('\n}\n'));
check('a sticker has three colour roles', stickerRoleIds.length === 3, stickerRoleIds.join(', '));
check('every sticker colour role has a tab', sameSet(stickerTabIds, stickerRoleIds), `${stickerTabIds.join(',')} vs ${stickerRoleIds.join(',')}`);
check('every sticker colour role is in the field table', sameSet(stickerMapped.map((m) => m.role), stickerRoleIds), stickerMapped.map((m) => m.role).join(','));
check('…each one writing a field of its own', new Set(stickerMapped.map((m) => m.field)).size === stickerMapped.length, stickerMapped.map((m) => `${m.role}→${m.field}`).join(', '));
check(
  '…and every one of those fields exists on ImageElement, and none is a BorderArt colour',
  stickerMapped.length > 0 &&
    stickerMapped.every((entry) => new RegExp(`\\b${entry.field}\\??:`).test(imageFields) && !/^borderArt/.test(entry.field)),
  stickerMapped.map((m) => `${m.role}→${m.field}`).join(', ')
);
check('the sticker field is chosen from the table, not guessed from the role name', host.includes('STICKER_COLOUR_FIELD[role]'));
// A tab per role would be a Ring tab on a sticker with no ring and a Glow tab on a matte one.
check(
  'the Ring and Glow tabs appear only on a sticker that wears them, and a lone tab is not a row of tabs',
  host.includes('paint.ringWidth > 0') && host.includes("paint.finish === 'neon'") && host.includes('tabs.length > 1 ? tabs : undefined')
);
check('the panel shows the painted sticker colour, not the stored one', host.includes('stickerPaint(sticker)') && host.includes('outline: paint.outlineColour'));
// One artwork colour is a *colour in the art*, not a field: the panel is pointed at a hex, and that hex stops
// existing the moment it is replaced, so the request has to follow the colour or the second pick replaces nothing.
check(
  'an artwork colour follows itself: after a pick the request is re-opened on the new colour',
  host.includes('openColourControl({ ...request, from: next })')
);
check(
  '…replaces it through the one recolour function, and keeps the first untouched art for Reset',
  host.includes('recolorSvgDataUri(art.src, { [request.from]: next })') && host.includes('originalSrc: art.originalSrc || art.src')
);
check('…and a pick of the colour it already is writes nothing', host.includes('next === request.from.toLowerCase()'));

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
check(
  '…and its stroke pick keeps the width an Outline already paints',
  text.includes('buildTextEffectPainter(primary).strokeWidth <= 0') && !code(text).includes('!primary.textStrokeWidth')
);
// Every role is a button somewhere a person can reach: the Colour group names the bar's three, the Effects card
// and the Frame card name the rest. A role with no button is a tab you can only land on by switching.
const textEffects = read('src/components/workspace/TextEffectsPanel.tsx');
const hasDrawerButton = (role) => textEffects.includes(`role="${role}"`) || edit.includes(`'${role}'`);
check(
  'every text colour role has a button in the drawer',
  textRoleIds.length > 0 && textRoleIds.every(hasDrawerButton),
  textRoleIds.filter((role) => !hasDrawerButton(role)).join(', ')
);
check('the text colour buttons open the panel, not a popover', textEffects.includes("openColourControl({ kind: 'text'") && !code(textEffects).includes('<ColorInput'));

// Every sticker role is a button somewhere a person can reach, and none of them is a popover.
const stickerPanel = read('src/components/workspace/StickerPanel.tsx');
check(
  'every sticker colour role has a button in the drawer',
  stickerRoleIds.length > 0 && stickerRoleIds.every((role) => stickerPanel.includes(`role="${role}"`)),
  stickerRoleIds.filter((role) => !stickerPanel.includes(`role="${role}"`)).join(', ')
);
check(
  'the sticker colour buttons open the panel, not a popover',
  stickerPanel.includes("openColourControl({ kind: 'sticker'") &&
    stickerPanel.includes("openColourControl({ kind: 'artwork'") &&
    !code(stickerPanel).includes('<ColorInput')
);

console.log(`colour panel: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} colour-panel checks failed`);
  process.exit(1);
}
