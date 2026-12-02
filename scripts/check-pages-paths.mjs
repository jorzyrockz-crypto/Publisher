/**
 * The build has one base, and every shipped asset has to agree with it.
 *
 * `vite.config.ts` sets `base: './'` because the app is deployed to a *project* path on GitHub Pages
 * (`https://<user>.github.io/Publisher/`), not to a domain root. That single setting is the difference between a
 * working site and one where the logo, the Home artwork and the What's New banners are 404s — because
 * `"/brand/icon.png"` resolves to the domain root while `"./brand/icon.png"` resolves to the project root.
 *
 * The failure mode is what makes this worth a gate: `npm run dev` serves from the root, so an absolute path works
 * perfectly for every developer on every machine, and only breaks after a deploy. Nothing else in the suite looked
 * at it.
 *
 * Three things are checked:
 *
 *   1. **No absolute asset literals in source.** A path that starts with `/` and names a shipped file or folder
 *      cannot survive the project-path deploy.
 *   2. **The manifest uses relative URLs.** A webmanifest is resolved against itself, and an absolute `start_url`
 *      or icon `src` sends an installed app to the wrong place.
 *   3. **The built `index.html` only references relative URLs.** This is the end-to-end version of check 1, and it
 *      also catches a plugin or an inline script that reintroduces an absolute path at build time.
 *
 *   npm run check:pages
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};
const read = (path) => readFileSync(path, 'utf8');

/* ── 1. source has no absolute asset literals ─────────────────────────────────────────── */

/** The folders `public/` ships. A leading-slash path into one of these is an asset, not an API route. */
const SHIPPED = [
  'brand',
  'home',
  'templates',
  'assets',
  'tool-art',
  'whats-new',
  'samples',
  'packs',
  'asset-packs',
  'tarpapel',
  'fonts',
  'icons.svg',
];

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(path) ? [path] : [];
  });

const assetLiteral = new RegExp(
  `(['"\`])/(${SHIPPED.join('|').replace(/\./g, '\\.')})(/[^'"\`]*)?\\1`,
  'g'
);

/**
 * Prose is not a URL. Doc comments in this repo quote paths constantly (`'./assets/x/foo.png' → …`), and a rule
 * that fails on a comment teaches people to delete the explanation. So: strip block comments, then per line skip
 * comments, and skip lines that are only *comparing* a path (startsWith / endsWith / includes / a test) — those
 * are decisions about data, not references to a file on disk.
 */
const stripComments = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => (line.trim().startsWith('//') ? '' : line))
    .join('\n');

const READ_ONLY = /(startsWith|endsWith|includes|indexOf|test)\(/;

const offenders = [];
for (const file of walk('src')) {
  const source = stripComments(read(file));
  for (const match of source.matchAll(assetLiteral)) {
    const lineStart = source.lastIndexOf('\n', match.index) + 1;
    const lineEnd = source.indexOf('\n', match.index);
    const line = source.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
    if (READ_ONLY.test(line)) continue;
    const lineNumber = source.slice(0, match.index).split('\n').length;
    offenders.push(`${file}:${lineNumber} → ${match[0]}`);
  }
}
check(
  'no source file points at a shipped asset with an absolute path',
  offenders.length === 0,
  offenders.join(', ')
);

// The two prefix literals that are supposed to carry a leading slash (paths are *stored* that way in saved
// projects, then normalised) are not asset URLs and must not be swept up by the rule above. If either disappears,
// the rule is too broad and this gate is lying about what it checks.
const prefixUsers = walk('src').filter((file) => /startsWith\(['"]\/(templates|assets)\//.test(read(file)));
check(
  'the gate still knows which leading-slash literals are legitimate',
  prefixUsers.length >= 2,
  prefixUsers.join(', ')
);

/* ── 2. the manifest is relative ──────────────────────────────────────────────────────── */

const manifestPath = 'public/manifest.webmanifest';
check('the webmanifest is shipped', existsSync(manifestPath));
const manifest = JSON.parse(read(manifestPath));

for (const field of ['start_url', 'scope']) {
  check(
    `the manifest's ${field} is relative`,
    typeof manifest[field] === 'string' && manifest[field].startsWith('.'),
    `manifest says ${JSON.stringify(manifest[field])}`
  );
}
const absoluteIcons = (manifest.icons || []).filter(
  (icon) => !String(icon.src).startsWith('.') && !String(icon.src).startsWith('http')
);
check(
  'every manifest icon is a relative path',
  absoluteIcons.length === 0,
  absoluteIcons.map((i) => i.src).join(', ')
);

/* ── 3. the built document only references relative URLs ───────────────────────────────── */

const distIndex = 'dist/index.html';
/**
 * The built document is the end-to-end half of this gate, but a build is not always on disk — CI runs
 * `npm run check` *before* `npm run build`, and `dist/` is gitignored. So: verify it when it is there, and say
 * plainly when it is not. The source check above is the one that must always run; failing for a missing artifact
 * would make this gate order-dependent instead of making it strict.
 */
const hasBuild = existsSync(distIndex);
const buildNote = hasBuild ? null : 'no dist/ on disk — run check:pages after npm run build to cover the built document';
if (hasBuild) {
  const html = read(distIndex);
  const urls = [...html.matchAll(/(?:src|href)="([^"]*)"/g)].map((m) => m[1]);
  const external = urls.filter((u) => /^(https?:)?\/\//.test(u) || u.startsWith('data:'));
  const rooted = urls.filter((u) => u.startsWith('/') && !external.includes(u));
  check(
    'the built document loads nothing from the domain root',
    rooted.length === 0,
    rooted.join(', ')
  );
  check(
    'the built document references its own bundle relatively',
    urls.some((u) => /^\.\/assets\/index-.*\.js$/.test(u)),
    urls.slice(0, 6).join(', ')
  );
}

/* ── report ───────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n${failures.length} pages check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(
  `GitHub Pages paths: ${passed} checks passed — every shipped asset is relative to the project path.${
    buildNote ? `\n  note: ${buildNote}` : ''
  }`
);
