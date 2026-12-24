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
import { sameColour, settledHex, wholeHex } from '../src/utils/hexInput.ts';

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
// Both sides added kinds: the page's pattern ink from this branch, the sticker's and artwork's from master.
for (const kind of ['page-fill', 'page-pattern-ink', 'shape', 'text', 'wordart', 'sticker', 'artwork', 'image']) {
  check(`the request can name a ${kind}`, types.includes(`kind: '${kind}'`));
}
check('the nine WordArt colour keys are enumerated once', WORDART_COLOUR_KEYS.length === 9 && new Set(WORDART_COLOUR_KEYS).size === 9);
const rail = read('src/components/canvas/WordArtRailPanel.tsx');
for (const key of WORDART_COLOUR_KEYS) {
  check(`the WordArt panel points a row at ${key}`, rail.includes(`colourKey="${key}"`));
}
check('the WordArt rows open the panel, not a popover', rail.includes("openColourControl({ kind: 'wordart'"));
check('…and the panel comes back to the section it was opened from', rail.includes('textControlSection)') && read('src/context/PublisherContext.tsx').includes('if (back) setTextControlSection(back);'));
check(
  'picking a WordArt glow colour turns on a 12 px glow when none is set',
  (() => {
    const branch = read('src/components/workspace/ColourControlPanel.tsx');
    const wordartBranch = branch.slice(branch.indexOf("if (request.kind === 'wordart')"), branch.indexOf("if (request.kind === 'table')"));
    const writeBlock = wordartBranch.slice(wordartBranch.indexOf('const colourWrite'), wordartBranch.indexOf('return ('));
    return (
      /key === 'glowColor' && \(config\.glowBlur \?\? 0\) <= 0/.test(writeBlock) &&
      writeBlock.includes('{ glowBlur: 12 }') &&
      wordartBranch.includes('...colourWrite(hex)') &&
      wordartBranch.includes('solid: (hex) => colourWrite(hex)')
    );
  })(),
  'glowBlur: 12 on glowColor when glowBlur is 0'
);
check(
  'the WordArt glow row explains that a pick turns on a glow',
  rail.includes('Picking a glow colour turns on a glow at 12 px when no glow is set.'),
  'glow hint'
);

// ── The panel reads the document, not a snapshot ───────────────────────────────────────────────
const host = read('src/components/workspace/ColourControlPanel.tsx');
check('the host looks the element up on every render', host.includes('pool.find((el) => el.id === request.elementId)'));
check('a deleted element says so instead of writing nowhere', host.includes('is no longer on the page'));
check('the page fill is resolved through the same panel', host.includes("request.kind === 'page-fill'"));
// The page's pattern ink is a field of its own (`backgroundPattern.color`), so it is a role of its own. A host
// that showed the page fill under the name "Pattern ink" would have looked live and painted nothing — the same
// bug the shape's pattern roles were given a table to prevent.
check('the page pattern ink is a role of its own', host.includes("request.kind === 'page-pattern-ink'"));
check(
  '…and it writes the ink, never the page fill',
  /request\.kind === 'page-pattern-ink'[\s\S]{0,900}setPageBackgroundPattern\(\{ \.\.\.pattern, color: hex \}/.test(host)
);
// The ink carries the pick's role, so a Theme swatch links the pattern while any other swatch unlinks it. A host
// that wrote the hex and dropped the role would look identical on screen and would never follow a scheme switch.
check(
  '…and the pick\'s theme role goes with it',
  /request\.kind === 'page-pattern-ink'[\s\S]{0,900}setPageBackgroundPattern\([^;]*,\s*role\b/.test(host)
);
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
check('text has seven colour roles', textRoleIds.length === 7, textRoleIds.join(', '));
check('every text colour role has a tab', sameSet(textTabIds, textRoleIds), `${textTabIds.join(',')} vs ${textRoleIds.join(',')}`);
check('every text colour role is in the field table', sameSet(textMapped.map((m) => m.role), textRoleIds), textMapped.map((m) => m.role).join(','));
check('…each one writing a field of its own', new Set(textMapped.map((m) => m.field)).size === textMapped.length, textMapped.map((m) => `${m.role}→${m.field}`).join(', '));
check(
  '…and every one of those fields exists on TextElement',
  textMapped.length > 0 && textMapped.every((entry) => new RegExp(`\\b${entry.field}\\??:`).test(textFields)),
  textMapped.map((m) => `${m.role}→${m.field}`).join(', ')
);
check('the text field is chosen from the table, not guessed from the role name', host.includes('TEXT_COLOUR_FIELD[role]'));
// A tab per role would be seven 57 px tabs on a plain heading — and an Effect tab on plain text, or a Shadow tab
// under Neon, a swatch that changes nothing. The panel offers the roles a box is wearing (the ramp's far end only
// while the fill is a ramp).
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

// ── Picture colour roles ────────────────────────────────────────────────────────────────────────
// A picture used to colour only its BorderArt frame. Now its outline, shadow and duotone pair are roles
// too, and each must write the field that paints it. Same promise as the sticker table: one role per
// entry, a field per role, every field one that exists on ImageElement, and the tabs that need a look
// switched on appear only when that look is on.
const imageRoleType = (types.match(/export type ImageColourRole\s*=\s*([^;]+);/) || [])[1] || '';
const imageRoleIds = [...imageRoleType.matchAll(/'(\w+)'/g)].map((m) => m[1]);
const imageRoleBlock = types.slice(types.indexOf('export const IMAGE_COLOUR_ROLES'), types.indexOf('];', types.indexOf('export const IMAGE_COLOUR_ROLES')));
const imageTabIds = [...imageRoleBlock.matchAll(/\{ id: '(\w+)', label: '/g)].map((m) => m[1]);
const imageTable = host.slice(host.indexOf('const IMAGE_COLOUR_FIELD'), host.indexOf('};', host.indexOf('const IMAGE_COLOUR_FIELD')));
const imageMapped = [...imageTable.matchAll(/^\s{2}(\w+): '(\w+)',/gm)].map((m) => ({ role: m[1], field: m[2] }));
check('a picture has six colour roles', imageRoleIds.length === 6, imageRoleIds.join(', '));
check('every picture colour role has a tab', sameSet(imageTabIds, imageRoleIds), `${imageTabIds.join(',')} vs ${imageRoleIds.join(',')}`);
check('every picture colour role is in the field table', sameSet(imageMapped.map((m) => m.role), imageRoleIds), imageMapped.map((m) => m.role).join(','));
check('…each one writing a field of its own', new Set(imageMapped.map((m) => m.field)).size === imageMapped.length, imageMapped.map((m) => `${m.role}→${m.field}`).join(', '));
check(
  '…and every one of those fields exists on ImageElement',
  imageMapped.length > 0 && imageMapped.every((entry) => new RegExp(`\\b${entry.field}\\??:`).test(imageFields)),
  imageMapped.map((m) => `${m.role}→${m.field}`).join(', ')
);
check('the picture field is chosen from the table, not guessed from the role name', host.includes('IMAGE_COLOUR_FIELD[role]'));
{
  const imageRolesFn = host.slice(host.indexOf('const imageRolesFor'), host.indexOf('const STICKER_ROLES'));
  check(
    'the picture shadow and duotone tabs appear only when that look is on',
    imageRolesFn.includes("id === 'shadow'") &&
      imageRolesFn.includes('Boolean(image.shadow)') &&
      imageRolesFn.includes("id === 'duotoneDark' || id === 'duotoneLight'") &&
      imageRolesFn.includes('Boolean(image.duotoneOn)'),
    'imageRolesFor'
  );
}
{
  const hostSource = read('src/components/workspace/ColourControlPanel.tsx');
  const imageBranch = hostSource.slice(hostSource.indexOf("if (request.kind === 'image')"), hostSource.indexOf("if (request.kind === 'sticker')"));
  check(
    'a picture colour pick turns on the outline, shadow or duotone it colours',
    /role === 'border'[\s\S]{0,180}borderWidth: 1/.test(imageBranch) &&
      /role === 'shadow'[\s\S]{0,180}shadow: true/.test(imageBranch) &&
      /'duotoneDark' \|\| role === 'duotoneLight'[\s\S]{0,180}duotoneOn: true/.test(imageBranch),
    'picture patchFor'
  );
}
{
  const picturePanel = read('src/components/workspace/PicturePanel.tsx');
  const pictureRoleIds = [...new Set([...picturePanel.matchAll(/role: '(\w+)'/g)].map((m) => m[1]))];
  check(
    'every picture colour role has a button in the drawer',
    imageRoleIds.length > 0 && sameSet(pictureRoleIds, imageRoleIds),
    `${pictureRoleIds.join(',')} vs ${imageRoleIds.join(',')}`
  );
  check(
    'the picture colour buttons open the panel, not a colour input',
    picturePanel.includes("openColourControl({ kind: 'image'") && !code(picturePanel).includes('type="color"'),
    'picture colour buttons'
  );
}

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
// The Typography panel's Fill card buttons the ramp's two stops (step 12 of docs/edit-panel.md), so it counts as
// a home for a role as surely as the Effects and Frame cards do.
const typography = read('src/components/workspace/TypographyPanel.tsx');
const hasDrawerButton = (role) =>
  textEffects.includes(`role="${role}"`) || edit.includes(`'${role}'`) || typography.includes(`'${role}'`);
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

// ── The hex field: typed into the way people type ────────────────────────────────────────────────────────────
// It used to apply a whole `#rrggbb` and nothing else, so the first key typed was put back and a colour could be pasted
// but never typed — in every pane that shares this panel. The browser suite types into it with a real keyboard; this holds
// the rule and the wiring under that, and the rule as a table, because a rule that is wrong by one digit is invisible in a diff.
{
  /** Run a rule over a table of [input, wanted] rows and name every row it gets wrong. */
  const table = (name, rule, rows) => {
    const wrong = rows.filter(([input, want]) => rule(input) !== want).map(([input, want]) => `${JSON.stringify(input)} gave ${JSON.stringify(rule(input))}, wanted ${JSON.stringify(want)}`);
    check(name, wrong.length === 0, wrong.join(' | '));
  };
  table('a hex is a colour while it is typed at six digits — # or not, either case — and not before', wholeHex, [
    ['#ec4899', '#ec4899'], ['ec4899', '#ec4899'], ['#EC4899', '#ec4899'], ['  #ec4899 ', '#ec4899'],
    // not yet: shorthand may be the start of six, and applying it would rewrite the field under the person's fingers
    ['#ec4', null], ['ec4', null], ['#ec489', null], ['#ec48999', null], ['#abcd', null], ['#aabbccdd', null],
    ['#12', null], ['#', null], ['', null], ['##ec4899', null], ['# ec4899', null], ['transparent', null], ['rgb(1, 2, 3)', null],
    // never: six characters that are not hex digits
    ['#gg0000', null], ['#zzzzzz', null], ['nonsen', null],
  ]);
  table('a finished edit is a whole colour or three-digit shorthand, and nothing else — never text that only has the right length', settledHex, [
    ['ec4', '#eecc44'], ['#ec4', '#eecc44'], ['#EC4', '#eecc44'], ['  #0f0 ', '#00ff00'], ['10b981', '#10b981'], ['#AABBCC', '#aabbcc'],
    // not colours: wrong length (an alpha pair is not set by this field), or not hex digits at all
    ['#abcd', null], ['#aabbccdd', null], ['#12', null], ['#', null], ['', null], ['transparent', null], ['rgb(255, 0, 0)', null],
    ['zzz', null], ['#zzz', null], ['#ggg', null], ['nonsense', null], ['#nonsense', null], ['#zzzzzz', null],
  ]);
  {
    const same = [
      ['#FFF', '#ffffff', true], ['#ffffff', '#FFFFFF', true], ['ffffff', '#ffffff', true], ['#ffffff', '#fffffe', false],
      ['transparent', 'transparent', true], ['transparent', '#000000', false], ['#12', '#12', true], ['#12', '#13', false],
      ['rgb(255, 0, 0)', '#ff0000', false],
    ];
    const wrong = same.filter(([a, b, want]) => sameColour(a, b) !== want).map(([a, b, want]) => `${a} / ${b} gave ${sameColour(a, b)}, wanted ${want}`);
    check('two texts are one colour when they are the same hex however it is written, and otherwise only when they are the same text', wrong.length === 0, wrong.join(' | '));
  }
  // A value import would drag in whatever that module imports, and this gate runs on plain Node (a type-only import is erased, so it is fine).
  check(
    'the rule loads on its own, with no value imports, and does not lean on normalizeHex, which checks a length and never the digits',
    !/^\s*import\s+(?!type\b)/m.test(code(read('src/utils/hexInput.ts'))) && !/normalizeHex/.test(code(read('src/utils/hexInput.ts')))
  );

  const panelCode = code(read('src/components/common/SmartColourPanel.tsx'));
  const field = (panelCode.match(/const HexField[\s\S]*?\n};\n/) || [''])[0];
  check(
    'the panel has one hex field, and it is HexField, handed the panel\'s own pick (so a typed colour is a recent colour like any other)',
    field !== '' && (panelCode.match(/aria-label="Hex colour value"/g) || []).length === 1 && field.includes('aria-label="Hex colour value"') &&
      (panelCode.match(/<HexField value=\{value\} onPick=\{pick\} \/>/g) || []).length === 1
  );
  check(
    'the field is not the colour alone any more: it shows the edit while there is one, and applies no strict #rrggbb of its own',
    /value=\{edit \? edit\.text : value === 'transparent' \? '' : value\}/.test(field) && !/\[0-9a-fA-F\]\{6\}/.test(panelCode)
  );
  check(
    'a whole colour is applied as it is typed, and only when it is a different colour (typing what is there adds no undo step)',
    /const whole = wholeHex\(text\);/.test(field) && /if \(whole && !sameColour\(whole, value\)\) onPick\(whole\);/.test(field) &&
      /setEdit\(\{ text, applied: whole \?\? edit\?\.applied \?\? null \}\);/.test(field)
  );
  check(
    'anything else waits for the end of the edit, which is Enter or leaving the field, and applies only what is unapplied',
    /const wanted = edit \? settledHex\(edit\.text\) : null;/.test(field) &&
      /const pending = edit !== null && \(wanted === null \|\| !sameColour\(wanted, value\)\);/.test(field) &&
      /const settle = \(\) => \{\s*setEdit\(null\);\s*if \(pending && wanted\) onPick\(wanted\);\s*\};/.test(field) &&
      /onBlur=\{settle\}/.test(field) && /if \(e\.key === 'Enter'\) \{\s*e\.preventDefault\(\);\s*settle\(\);/.test(field)
  );
  check(
    'an edit is over when a colour arrives that it did not apply — a swatch, the other tab, undo — so the field never shows text for a colour the element no longer has',
    /if \(value !== seen\) \{[\s\S]*?setSeen\(value\);\s*if \(edit && !\(edit\.applied && sameColour\(edit\.applied, value\)\)\) setEdit\(null\);\s*\}/.test(field)
  );
  check(
    'Escape drops what is unapplied and stops there; with nothing unapplied it is left for whatever else listens',
    /e\.key === 'Escape' && pending/.test(field) && /e\.stopPropagation\(\);\s*setEdit\(null\);/.test(field)
  );
  check(
    'clicking in selects the colour, and the keyboard\'s helpers are off (spelling, correction, capitals)',
    /onFocus=\{\(e\) => e\.currentTarget\.select\(\)\}/.test(field) && /spellCheck=\{false\}/.test(field) && /autoCapitalize="off"/.test(field) && /autoCorrect="off"/.test(field)
  );
  check(
    'the panel reads what is typed through the rule above and never through normalizeHex (#nonsense is #nonsen to it)',
    /import \{ sameColour, settledHex, wholeHex \} from '\.\.\/\.\.\/utils\/hexInput';/.test(panelCode) && !/normalizeHex/.test(panelCode)
  );
}

console.log(`colour panel: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} colour-panel checks failed`);
  process.exit(1);
}
