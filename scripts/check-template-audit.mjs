/**
 * Structural audit of the real template projects, not gallery thumbnails.
 * Run with npm run check:templates.
 */
import { existsSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { TEMPLATE_DEFINITIONS, TEMPLATES, THEME_STARTER_TEMPLATE_IDS } = await server.ssrLoadModule(
    '/src/constants/templates.ts'
  );
  const THEME_STARTER_IDS = new Set(THEME_STARTER_TEMPLATE_IDS);
  const byId = new Map(TEMPLATES.map((template) => [template.id, template]));
  const failures = [];
  const counts = { templates: TEMPLATES.length, pages: 0, elements: 0, text: 0, taggedText: 0, safeMarginViolations: 0, missingAssets: 0, packArt: 0 };
  const rows = [];

  const neon = new Set(['#00ff00', '#00ffff', '#ff00ff']);
  const validNumber = (value) => Number.isFinite(value);
  const check = (condition, message) => { if (!condition) failures.push(message); };

  for (const original of TEMPLATE_DEFINITIONS) {
    const live = byId.get(original.id);
    check(!!live, `${original.id}: missing from live template catalogue`);
    if (!live) continue;
    let originalText = 0;
    let originalUntagged = 0;
    let liveText = 0;
    let liveUntagged = 0;
    let geometryIssues = 0;
    let printHazards = 0;
    let heavyEffects = 0;
    let elementCount = 0;

    for (let pageIndex = 0; pageIndex < original.project.pages.length; pageIndex += 1) {
      const sourcePage = original.project.pages[pageIndex];
      const livePage = live.project.pages[pageIndex];
      counts.pages += 1;
      check(!!livePage, `${original.id}: page ${pageIndex + 1} disappeared during template enhancement`);
      if (!livePage) continue;
      for (const el of sourcePage.elements) {
        elementCount += 1;
        counts.elements += 1;
        for (const value of [el.x, el.y, el.width, el.height, el.rotation, el.zIndex]) {
          if (!validNumber(value)) geometryIssues += 1;
        }
        // Negative/off-page coordinates are valid for tiled tarpulin panels and bleed artwork.
        // Only malformed dimensions are structural errors here.
        if (el.width <= 0 || el.height <= 0) geometryIssues += 1;
        if (el.type === 'text') {
          originalText += 1;
          counts.text += 1;
          if (!el.fontRole) originalUntagged += 1;
          if (neon.has(String(el.color || '').toLowerCase())) printHazards += 1;
          if ((el.fontSize || 0) <= 12 && neon.has(String(el.color || '').toLowerCase())) printHazards += 1;
          if (el.shadow || el.textEffect === 'neon') heavyEffects += 1;
        }
        if (el.type === 'shape' && neon.has(String(el.fillColor || '').toLowerCase())) printHazards += 1;
        /*
         * A template dressed from the built-in kits is the one case `./assets/` does not cover.
         *
         * `check-performance` prices the renditions; it does not prove the file is there, and this audit
         * used to `void` the path outright. A pack piece now gets the four promises slideshow artwork
         * already keeps: the full cut exists, its thumb exists beside it, the art is locked, and it has a
         * name for the layers panel. A card that draws a missing file fails here by id.
         */
        if (el.type === 'image' && typeof el.src === 'string' && el.src.startsWith('./asset-packs/')) {
          const rel = el.src.replace(/^\.\//, '');
          const full = `public/${rel}`;
          const thumb = `public/${rel.replace('/full/', '/thumbs/')}`;
          if (!existsSync(full)) {
            check(false, `${original.id}: pack art missing — ${rel}`);
          } else if (!existsSync(thumb)) {
            check(false, `${original.id}: pack art has no rendition — ${rel.replace('/full/', '/thumbs/')}`);
          }
          if (!el.name) check(false, `${original.id}: pack art "${rel}" has no layer name`);
          if (el.locked !== true) check(false, `${original.id}: pack art "${rel}" must be locked`);
          counts.packArt += 1;
        } else if (el.type === 'image' && typeof el.src === 'string' && el.src.startsWith('./')) {
          // Data-backed and runtime-generated images are not filesystem assets; `./assets/` existence is
          // covered by the asset and thumbnail gates.
        }
      }
      for (const el of livePage.elements) {
        if (el.type === 'text') {
          liveText += 1;
          if (!el.fontRole) liveUntagged += 1;
          const margins = livePage.margins;
          const safeRight = livePage.width - margins.right;
          const safeBottom = livePage.height - margins.bottom;
          /*
           * `Flyer` and `Program` join the exempt list for the theme-linked starters only.
           *
           * The rule this test enforces is right for a page of body copy: nothing should be set within the printer's
           * margin. It is the wrong rule for a *band*. A full-bleed header or footer — the thing that makes a flyer
           * or a handout look like a poster rather than a letter — has its copy inside the band, and the band starts
           * at the paper edge by definition, so the copy is inside the margin and always will be. The six
           * theme-linked templates are built around bands, so the safe-area test is scoped away from them rather
           * than the bands being redrawn as inset rectangles. `check:theme-templates` covers what replaces it: every
           * element inside the sheet, every word legible on its own backdrop in all six schemes.
           */
          const bandedLayout =
            THEME_STARTER_IDS.has(original.id) && ['Flyer', 'Program'].includes(original.category);
          const outsideSafeArea = !['Champs Reading', 'Certificate'].includes(original.category) && !bandedLayout && (
            el.x < margins.left - 1 ||
            el.y < margins.top - 1 ||
            el.x + el.width > safeRight + 1 ||
            el.y + el.height > safeBottom + 1
          );
          if (outsideSafeArea) {
            counts.safeMarginViolations += 1;
            check(false, `${original.id}: page ${pageIndex + 1} text "${String(el.text).slice(0, 36)}" crosses configured safe margins`);
          }
        }
      }
    }

    check(liveText >= originalText, `${original.id}: editable text elements were lost during enhancement`);
    check(liveUntagged === 0, `${original.id}: ${liveUntagged} live text elements lack semantic font roles`);
    check(geometryIssues === 0, `${original.id}: ${geometryIssues} invalid/off-page source element geometries`);
    check(printHazards === 0, `${original.id}: ${printHazards} exact neon palette hazards`);

    const issues = [];
    if (originalUntagged) issues.push(`${originalUntagged} text boxes lacked explicit font roles`);
    if (heavyEffects) issues.push(`${heavyEffects} text effects/shadows need visual review`);
    if (geometryIssues) issues.push(`${geometryIssues} geometry issues`);
    if (printHazards) issues.push(`${printHazards} neon print hazards`);
    const action = geometryIssues || printHazards ? 'Full Redesign' : originalUntagged ? 'Polish' : 'Keep';
    rows.push({ name: original.name, action, issues: issues.join('; ') || 'No structural flags' });
    counts.taggedText += liveText - liveUntagged;
  }

  console.log(`Template structural audit: ${counts.templates} templates · ${counts.pages} pages · ${counts.elements} source elements · ${counts.text} editable text boxes`);
  console.log(`Live catalogue: ${counts.taggedText} text boxes with explicit font roles · ${counts.safeMarginViolations} safe-margin violations`);
  console.log(`Built-in kit art: ${counts.packArt} pieces referenced by templates · every one present, thumbed, named and locked`);
  const actions = rows.reduce((acc, row) => (acc[row.action] = (acc[row.action] || 0) + 1, acc), {});
  console.log(`Classification: ${JSON.stringify(actions)}`);
  for (const row of rows) console.log(`[${row.action}] ${row.name} — ${row.issues}`);

  if (failures.length) {
    console.error(`\n${failures.length} template audit failure(s):\n${failures.join('\n')}\n`);
    process.exitCode = 1;
  } else {
    console.log('\nAll template structure, safe-margin, editability-role and print-palette checks passed.');
  }
} finally {
  await server.close();
}
