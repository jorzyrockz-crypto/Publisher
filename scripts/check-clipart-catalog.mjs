/**
 * The clipart catalogue is a *file*, so it can go stale.
 *
 * Moving the kit's words out of the bundle was the only honest way under the JS budget: 12 kB of gzip that Home should
 * not parse to draw a template. The price is that `public/assets/cliparts/school/catalog.json` is now data beside the
 * code rather than inside it, and data beside the code drifts. Nothing in TypeScript will notice a piece that gained a
 * hint in one place and not the other.
 *
 * This gate holds the file to two things:
 *
 *   1. **Completeness.** Every piece the sheet carries has an entry, and every entry has a piece. A fetch that returns
 *      a short file silently gives the drawer a kit with missing tooltips.
 *   2. **Reachability.** Each entry's paths are project-relative and name a file that exists — the deploy paths differ
 *      from the dev ones, so a path that works on a laptop can 404 on Pages.
 *   3. **Searchability.** A file-backed piece carries keywords, because the drawer's search reads them and a piece
 *      nobody can find is a piece that does not exist.
 *
 *   npm run check:clipart-catalog
 */
import { readFileSync, existsSync } from 'node:fs';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail ? `- ${detail}` : '');
};

const catalog = JSON.parse(readFileSync('public/assets/cliparts/school/catalog.json', 'utf8'));
const pieces = catalog.pieces ?? [];
const sheet = readFileSync('src/constants/schoolClipart.ts', 'utf8');
const known = [...sheet.matchAll(/^  "([^"]+)": \[/gm)].map((m) => m[1]);

check('the sheet knows the kit', known.length >= 218, `${known.length} ids`);
check('the catalogue ships', pieces.length >= 218, `${pieces.length} entries`);

const shipped = new Set(pieces.map((p) => p.id));
const missing = known.filter((id) => !shipped.has(id));
const extra = [...shipped].filter((id) => !known.includes(id));
check('every piece on the sheet has an entry', missing.length === 0, missing.slice(0, 5).join(', '));
check('every entry has a piece on the sheet', extra.length === 0, extra.slice(0, 5).join(', '));
check('ids are unique', shipped.size === pieces.length, `${pieces.length - shipped.size} duplicates`);

const noHint = pieces.filter((p) => !p.hint || p.hint.length < 8);
check('every entry explains itself', noHint.length === 0, noHint.map((p) => p.id).slice(0, 4).join(', '));

const noKeywords = pieces.filter((p) => p.src && !(p.keywords ?? []).length);
check('every file-backed piece is searchable', noKeywords.length === 0, noKeywords.map((p) => p.id).slice(0, 4).join(', '));

const brokenPaths = [];
for (const piece of pieces) {
  for (const key of ['src', 'thumb']) {
    const path = piece[key];
    if (!path) continue;
    if (!path.startsWith('./assets/')) brokenPaths.push(`${piece.id}: ${key} is not project-relative`);
    else if (!existsSync(`public/${path.replace(/^\.\//, '')}`)) brokenPaths.push(`${piece.id}: ${key} 404s`);
  }
}
check('every path names a file that exists', brokenPaths.length === 0, brokenPaths.slice(0, 4).join(' | '));

/* The kit's own shape, so a regeneration cannot quietly drop a field the panel reads. */
const geometric = pieces.filter((p) => p.src && !p.thumb);
check('a file-backed piece carries its thumbnail', geometric.length === 0, geometric.map((p) => p.id).slice(0, 4).join(', '));

console.log(
  failures === 0
    ? `All ${total} clipart-catalogue checks passed - ${pieces.length} pieces, ${new Set(pieces.flatMap((p) => p.keywords ?? [])).size} distinct search words.`
    : `${failures} of ${total} clipart-catalogue checks failed.`,
);
process.exitCode = failures === 0 ? 0 : 1;
