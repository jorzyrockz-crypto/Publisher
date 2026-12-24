/**
 * The Edit drawer: it follows the selection, and the right panel stays a deliberate destination.
 *
 * The old drawer was called "Page & Design" and held page geometry, a view switch and two buttons that
 * were really links to the Inspector — nothing in it was about editing. What makes the new one legible is
 * that its contents are *decided* by what is selected, so that is what this gate holds:
 *
 *   · three modes, derived from the selection count, never stored and never out of step;
 *   · Page when nothing is selected — geometry, master page, guides and grid, the view;
 *   · Selection for one element — numbers you can type, arrange, align to page, lock and hide, and the
 *     kind-specific panels (typography, WordArt) opening *here*;
 *   · Arrange for several — align, distribute (only from three), group, boolean ops for shapes only;
 *   · and the two surfaces it is not (the advanced Inspector, Design ideas) reachable only on purpose.
 *
 *   npm run check:edit-panel
 */
import { readFileSync } from 'node:fs';
import { resizeTextBox } from '../src/utils/textResize.ts';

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

const panel = read('src/components/workspace/DesignerEditPanel.tsx');
const rail = read('src/components/workspace/DesignerToolRail.tsx');

// ── Three modes, derived ────────────────────────────────────────────────────────────────────────
check(
  'the mode is derived from the selection count, not stored',
  panel.includes("selected.length === 0 ? 'page' : selected.length === 1 ? 'selection' : 'arrange'")
);
check('the panel reports which mode it is in', panel.includes('data-edit-panel={mode}'));
check('the intro line is contextual too', panel.includes("mode === 'page' ? 'Page setup'"));
check('the count is shown for a selection', panel.includes('`${selected.length} items`'));

// ── Page ────────────────────────────────────────────────────────────────────────────────────────
for (const [name, symbol] of [
  ['page size', 'setPageSize'],
  ['orientation', 'setPageOrientation'],
  ['margins', 'setPageMargins'],
  ['view mode', 'setViewMode'],
  ['rulers', 'setRulerVisible'],
  ['grid', 'setGridVisible'],
  ['snap', 'setSnapToGuides'],
  ['tool mode', 'setToolMode'],
]) {
  check(`page mode keeps the ${name} control`, panel.includes(symbol));
}
check(
  'the page fill is chosen in the Smart Colour panel, from here',
  panel.includes("{ kind: 'page-fill', label: 'Page fill' }")
);
check('every page size in the catalogue is offered', panel.includes('PAGE_SIZES.map'));
/*
 * The page's seamless pattern used to live only in the Inspector — the last page control the drawer did not own.
 * It is `PagePatternCard` now, mounted in Page mode under Page fill, and the Inspector block is deleted. This
 * holds the mount (a card that exists but is never rendered is the quiet version of the same bug) and the four
 * writes it has to keep reachable. The behaviour is `npm run check:page-patterns`.
 */
// Inside `pageSection`, directly under the Page group — a pattern is the page fill, textured, so it is not
// four groups further down past Master page and the view switches.
const pageSectionBody = panel.slice(panel.indexOf('const pageSection = ('), panel.indexOf('<Group title="Master page"'));
check(
  'page mode owns the background pattern card, under Page fill',
  pageSectionBody.includes('<PagePatternCard />')
);
const patternCard = read('src/components/workspace/PagePatternCard.tsx');
for (const [name, symbol] of [
  ['the ten-tile catalogue', 'PATTERN_CATALOG.map'],
  ['the pattern ink', "{ kind: 'page-pattern-ink', label: 'Pattern ink' }"],
  ['the tile size', "'Tile size',"],
  ['the strength', "'Strength',"],
  ['the weight', "'Weight',"],
  ['the angle', "'Angle',"],
  ['clearing it', 'onClick={() => set(undefined)}'],
  ['a drag as one undo step', 'beginInteraction()'],
]) {
  check(`the pattern card keeps ${name}`, patternCard.includes(symbol), symbol);
}
check(
  'margins are the four named presets',
  ['Norm', 'Narrow', 'Wide', 'None'].every((label) => panel.includes(`label: '${label}'`))
);
check('the four view modes are all offered', ['artboard', 'single', 'continuous', 'spread'].every((m) => panel.includes(`mode: '${m}'`)));

// Master pages used to live only on the canvas chrome; the drawer is where they belong.
check('page mode names the master page', panel.includes('masterPages.map') && panel.includes('selectMasterPage'));
check('page mode can edit the master', panel.includes('setIsEditingMaster(!isEditingMaster)'));
check('page mode can hide the master from the pages', panel.includes('toggleMasterPageVisibility'));

// ── Selection ──────────────────────────────────────────────────────────────────────────────────
check('one element gets numbers: X, Y, W, H', ['label="X"', 'label="Y"', 'label="W"', 'label="H"'].every((t) => panel.includes(t)));
check('rotation is a number field', panel.includes('title="Rotation"') && panel.includes('patchPrimary({ rotation })'));
check('opacity is adjustable', panel.includes('opacity: Number(e.target.value) / 100'));
check('lock and hide are one click', panel.includes('toggleElementLock(primary.id)') && panel.includes('toggleElementVisibility(primary.id)'));
for (const action of ['bringToFront', 'bringForward', 'sendBackward', 'sendToBack']) {
  check(`arrange offers ${action}`, panel.includes(action));
}
for (const alignment of ['left', 'center', 'right', 'top', 'middle', 'bottom']) {
  check(`align to page offers ${alignment}`, panel.includes(`alignSelected('${alignment}')`));
}
// The drawer leads with what the selection is *for*: its name, then its own tools — the type navigation
// and the kind's panel — then colour, then the placement blocks every element shares. Customization
// first; X/Y/W/H, arrange and align are the second thought, not the headline.
check(
  'customization leads: identity, nav, the kind panel, then placement',
  /mode === 'selection' && selectionIdentity[\s\S]{0,400}mode === 'selection' && selectionNav[\s\S]{0,3000}mode === 'selection' && selectionSection/.test(
    panel
  )
);
check(
  'colour sits with the customization, above the numbers',
  panel.indexOf('title="Colour"') < panel.indexOf('title="Position & size"')
);

/**
 * A move is not a resize. Setting X must not run the text-measure path — that path hands the width to the
 * layout, may grow the box, and switches `autoFit`; doing that on a nudge would resize the box you are
 * only trying to move.
 */
const moveBody = panel.slice(panel.indexOf('const move ='), panel.indexOf('const setWidth'));
check('a move is a plain patch', moveBody.includes('patchPrimary(patch)') && !moveBody.includes('resizeTextBox'));
const widthBody = panel.slice(panel.indexOf('const setWidth'), panel.indexOf('const setHeight'));
check('a text width goes through the measure, not the frame', widthBody.includes('resizeTextBox('));
check('the height field sets the frame', panel.slice(panel.indexOf('const setHeight')).includes('patchPrimary({ height'));
// …and the helper it calls really does treat a fixed frame as fixed.
const fixedFrame = resizeTextBox({ id: 't', type: 'text', autoSizeText: false }, { x: 0, y: 0, width: 120, height: 40 });
check('a fixed text frame is resized literally', fixedFrame.width === 120 && fixedFrame.height === 40);

check(
  'the selection knows what kind of thing it is',
  panel.includes("const isText = primary?.type === 'text'") && panel.includes('const isWordArt = isText')
);
for (const section of ['type', 'colour', 'wordart-fill', 'wordart-effects', 'wordart-curve', 'wordart-presets']) {
  check(`the selection can open the ${section} panel`, panel.includes(`openTextControl('${section}')`));
}
check('the nested panels open in this drawer', rail.includes("const pane: DesignerDrawerTab = sidePanel ? 'edit' : activeDrawer;"));

// ── Arrange ───────────────────────────────────────────────────────────────────────────────────
check('distributing needs three or more', panel.includes('disabled={selected.length < 3}'));
check('boolean ops appear only for shapes', panel.includes('const allShapes = selected.length >= 2 && selected.every((el) => el.type === \'shape\')'));
check('boolean ops are all four', ['union', 'combine', 'subtract', 'intersect'].every((op) => panel.includes(`op: '${op}'`)));
check('group and ungroup are here', panel.includes('groupSelected') && panel.includes('ungroupSelected'));
check('a multi-selection can be locked and unlocked at once', panel.includes('{ locked: true }') && panel.includes('{ locked: false }'));

// ── The rail hosts it, and nothing of the old pane survives there ─────────────────────────────
check('the rail renders the Edit panel', rail.includes("{pane === 'edit' && <DesignerEditPanel />}"));
check(
  'the old inline page controls are gone from the rail',
  !rail.includes('setPageBackgroundColor') && !rail.includes('PAGE_SIZES') && !rail.includes('setPageMargins')
);
check('the old page card is gone', !rail.includes('Studio Panels') && !rail.includes('Page &amp; Canvas'));
check(
  'the drawer title follows the selection',
  rail.includes('selectedElementIds.length === 0 ? \'Page\'') && rail.includes("? 'Selection'") && rail.includes(": 'Arrange'")
);
check('the Edit drawer is the wide one — it holds numbers', /activeDrawer === 'edit' \|\|/.test(rail));
check(
  'a WordArt selection — the one with no default panel — opens this drawer',
  /if \(!singleSelectionKey \|\| singleSelectionKey === previous\) return;[\s\S]{0,240}setActiveDrawer\('edit'\)/.test(rail)
);

// ── The two surfaces it is not ─────────────────────────────────────────────────────────────────
check('the advanced Inspector is a deliberate link', panel.includes("setRightPanelTab('inspector')") && panel.includes('Advanced'));
check('Design ideas is a deliberate link', panel.includes("setRightPanelTab('design-ideas')"));
check('nothing opens the right panel by itself', !/useEffect\(/.test(panel));
check('the panel does not reach into the legacy inspector', !panel.includes('PropertiesPanel'));

console.log(`edit panel: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} edit-panel checks failed`);
  process.exit(1);
}
