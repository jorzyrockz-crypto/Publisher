/**
 * Do the templates in a family actually differ?
 *
 * `docs/skills/design-audit/SKILL.md` asks the auditor to *"identify repeated layout patterns across a
 * template collection"* and to recommend *"a family system with meaningful variation rather than
 * unrelated one-off styling"*. `layout-intelligence` puts the other half of it: *"Do not create 'new'
 * templates by changing only background color, font color, or sticker placement."*
 *
 * Both halves are measurable. Two pages are the same layout when their type boxes sit at the same
 * relative positions and sizes, whatever colour they are painted — so the signature below is
 * geometry only, and colour is deliberately excluded, because a recolor is exactly the thing that
 * must not count as a variation.
 *
 * What this reports, and what it does not:
 *
 *  - It measures **type geometry**, because that is what a reader's eye follows and what the data
 *    holds cleanly. Two pages with identical type blocks are the same composition to anyone looking
 *    at thumbnails, even if the art differs.
 *  - It does **not** judge whether two similar layouts are justified, and it does not fail on them.
 *    A series that shares a skeleton on purpose is a design decision — the three DepEd K3 certificates
 *    differ only in award name and citation, the four presentation starters differ only in topic.
 *    That is what a *series* is. What the skill forbids is a **recolour passed off as a new design**,
 *    and the honest test for that is whether the copy is also the same — which this compares.
 *
 * Run with npm run check:template-families — prints the report and fails only on a page that is both
 * geometrically identical *and* carrying the same wording, because that is a duplicate, not a series.
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');
await server.close();

/**
 * A page's composition, as type geometry only.
 *
 * Every text box becomes its centre and its height, both as fractions of the page, rounded to 2 %.
 * Rounding is what makes "the same layout, nudged" read as the same layout; leaving it exact would
 * report zero duplicates in any real catalogue and say nothing.
 */
function typeSignature(page) {
  const boxes = (page.elements || [])
    .filter((el) => el.visible !== false && el.type === 'text' && String(el.text ?? '').trim().length > 0)
    .map((el) => {
      const cx = Math.round(((el.x + el.width / 2) / page.width) * 50);
      const cy = Math.round(((el.y + el.height / 2) / page.height) * 50);
      const h = Math.round((el.height / page.height) * 50);
      return `${cx},${cy},${h}`;
    })
    .sort();
  return boxes.join('|');
}

/** How much of one page's type blocks appear in another's, 0..1. */
function overlap(a, b) {
  const setA = new Set(a.split('|').filter(Boolean));
  const setB = new Set(b.split('|').filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const box of setA) if (setB.has(box)) shared += 1;
  return shared / Math.min(setA.size, setB.size);
}

/**
 * The wording, normalised.
 *
 * Used only to tell a *series* from a *duplicate*: two certificates that differ in their award name
 * are a series; two pages with one set of words between them are one design shipped twice.
 */
function copySignature(page) {
  return (page.elements || [])
    .filter((el) => el.visible !== false && el.type === 'text' && String(el.text ?? '').trim().length > 0)
    .map((el) => String(el.text).toLowerCase().replace(/\s+/g, ' ').trim())
    .sort()
    .join('|');
}

const pages = [];
for (const template of TEMPLATES) {
  template.project.pages.forEach((page, index) => {
    pages.push({
      id: template.id,
      name: template.name,
      category: template.category,
      index,
      signature: typeSignature(page),
      copy: copySignature(page),
      boxes: page.elements.filter((el) => el.type === 'text').length,
    });
  });
}

/* Only pages with a real composition can be compared; a blank page has no signature to share. */
const comparable = pages.filter((p) => p.boxes >= 3);

const duplicates = [];
const series = [];
const near = [];
for (let i = 0; i < comparable.length; i += 1) {
  for (let j = i + 1; j < comparable.length; j += 1) {
    const a = comparable[i];
    const b = comparable[j];
    const score = overlap(a.signature, b.signature);
    if (score === 1 && a.signature === b.signature) {
      if (a.copy === b.copy) duplicates.push([a, b]);
      else series.push([a, b]);
    } else if (score >= 0.8) near.push([a, b, score]);
  }
}

const label = (p) => `${p.id}${p.index > 0 ? `#${p.index + 1}` : ''}`;
const byCategory = new Map();
for (const p of comparable) {
  const list = byCategory.get(p.category) || [];
  list.push(p);
  byCategory.set(p.category, list);
}

console.log(`template families: ${TEMPLATES.length} templates, ${pages.length} pages, ${comparable.length} with a comparable composition\n`);
for (const [category, list] of [...byCategory.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.log(`  ${category}: ${list.length} page${list.length === 1 ? '' : 's'}`);
}

if (series.length) {
  console.log(`\n${series.length} pair(s) share a skeleton but not their words — a series, which is a decision:`);
  for (const [a, b] of series) console.log(`  ${label(a)}  ~  ${label(b)}`);
}

if (near.length) {
  console.log(`\n${near.length} pair(s) share ≥ 80 % of their type geometry — worth a look:`);
  for (const [a, b, score] of near.sort((x, y) => y[2] - x[2]).slice(0, 10)) {
    console.log(`  ${(score * 100).toFixed(0)}%  ${label(a)}  ↔  ${label(b)}`);
  }
  console.log('  A series may share a skeleton; a new design should not become a recolour of one.');
}

if (duplicates.length) {
  console.log(`\n✗ ${duplicates.length} pair(s) are the same page twice — same geometry and same wording:`);
  for (const [a, b] of duplicates) console.log(`  ${label(a)}  =  ${label(b)}`);
  console.log('\nA duplicate is not a series. Give one of them its own composition or its own copy.');
  process.exitCode = 1;
} else {
  const compositions = new Set(comparable.map((p) => p.signature)).size;
  console.log(
    `\n✓ no duplicated page: ${compositions} distinct compositions across ${comparable.length} comparable pages.`
  );
}
