/**
 * The Designer's affordance map, held to the source — and the ribbon's grave held shut.
 *
 * `src/constants/designerAffordances.ts` claims, per affordance, the file and symbol that prove it
 * is still reachable. Claims rot, so this gate reads the source:
 *
 *   1. **A claimed home must exist.** The named file has to contain the named symbol. A refactor
 *      that deletes a control, renames a handler or drops a drawer section fails here, instead of
 *      being discovered by a user who expected a feature to be there.
 *
 *   2. **Every row must say where it is.** `surface` and `origin` are the two halves of the answer
 *      "where did this used to be, and where is it now?" — a row with neither is not documentation.
 *
 *   3. **The deletion is a one-way door.** The ribbon shell retired in phase 4. If `src/components/
 *      ribbon/` comes back, if `workspaceMode` returns, if `App.tsx` mounts a second shell, or if
 *      anything imports one of the deleted tabs, this gate fails. Re-introducing a second shell has
 *      to be a deliberate act with a new migration doc, not a stray import.
 *
 * The phase names are checked against `docs/designer-migration.md` too, so the plan cannot be
 * renamed out from under the data.
 *
 *   npm run check:affordances
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${name} — ${detail}` : name);
};

const DOC = 'docs/designer-migration.md';
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const { DESIGNER_AFFORDANCES, AFFORDANCE_COUNTS } = await server.ssrLoadModule(
  '/src/constants/designerAffordances.ts'
);
await server.close();

/* ── the manifest itself ─────────────────────────────────────────────────────────────── */

check('the map is not empty', DESIGNER_AFFORDANCES.length > 20, `${DESIGNER_AFFORDANCES.length} rows`);
check(
  'every row has a unique id',
  new Set(DESIGNER_AFFORDANCES.map((row) => row.id)).size === DESIGNER_AFFORDANCES.length,
);
check(
  'every row says where it lives and where it came from',
  DESIGNER_AFFORDANCES.every((row) => row.surface?.trim() && row.origin?.trim() && row.label?.trim()),
  DESIGNER_AFFORDANCES.filter((row) => !row.surface || !row.origin || !row.label)
    .map((row) => row.id)
    .join(', '),
);
check(
  'every row names a file and a symbol',
  DESIGNER_AFFORDANCES.every((row) => row.designer?.file && row.designer?.symbol),
);
check(
  'the counts agree with the rows',
  AFFORDANCE_COUNTS.total === DESIGNER_AFFORDANCES.length,
  JSON.stringify(AFFORDANCE_COUNTS),
);
check(
  'the shared-surface count is honest',
  AFFORDANCE_COUNTS.shared ===
    DESIGNER_AFFORDANCES.filter((row) =>
      ['Top bar', 'Canvas', 'Inspector'].includes(row.surface)
    ).length,
);

/* ── claims against the source ──────────────────────────────────────────────────────── */

const source = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null);

// A symbol that only appears inside a comment or a string is not a control.
const controlExists = (src, symbol) =>
  src
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      return trimmed && !trimmed.startsWith('//') && !trimmed.startsWith('*') && !trimmed.startsWith('/*');
    })
    .some((line) => line.includes(symbol));

for (const row of DESIGNER_AFFORDANCES) {
  const src = source(row.designer.file);
  check(
    `${row.id}: the control exists`,
    src !== null && controlExists(src, row.designer.symbol),
    `${row.designer.file} · ${row.designer.symbol}`,
  );
}

/* ── the one-way door ───────────────────────────────────────────────────────────────── */

const walk = (dir) => {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(path);
  }
  return out;
};
const srcFiles = walk('src');

check(
  'the ribbon folder is gone',
  !existsSync('src/components/ribbon'),
  existsSync('src/components/ribbon')
    ? readdirSync('src/components/ribbon').join(', ')
    : '',
);

const DELETED = [
  'Ribbon',
  'HomeTab',
  'InsertTab',
  'PageDesignTab',
  'MailingsTab',
  'ViewTab',
  'SettingsTab',
  'SelectionToolbar',
];
for (const name of DELETED) {
  const offenders = srcFiles.filter((file) =>
    new RegExp(`from\\s+['"][^'"]*\\b${name}['"]`).test(readFileSync(file, 'utf8'))
  );
  check(`nothing imports the deleted ${name}`, offenders.length === 0, offenders.join(', '));
}

const modeOffenders = srcFiles.filter((file) => {
  const src = readFileSync(file, 'utf8');
  return /workspaceMode|studiopress_workspace_mode/.test(src);
});
check(
  'the workspace mode is gone',
  modeOffenders.length === 0,
  modeOffenders.join(', '),
);

// One shell, mounted once: a top bar and a tool rail, in that order, in App.
const app = source('src/App.tsx') ?? '';
check('App mounts the top bar', /import\s*{[^}]*\bTopBar\b[^}]*}\s*from\s*'\.\/components\/workspace\/TopBar'/.test(app));
check('App mounts the tool rail', /<DesignerToolRail\s*\/>/.test(app));
check('App mounts no ribbon', !/\bRibbon\b/.test(app));
check(
  'App mounts exactly one tool rail',
  (app.match(/<DesignerToolRail\s*\/>/g) ?? []).length === 1,
);

/* ── the plan and the data agree ────────────────────────────────────────────────────── */

const PHASES = ['phase-1-close-gaps', 'phase-2-default', 'phase-3-freeze', 'phase-4-delete'];
const doc = source(DOC);
check(`${DOC} exists`, doc !== null);
if (doc) {
  for (const phase of PHASES) {
    check(`the plan describes ${phase}`, doc.includes(phase));
  }
  check(`the plan points at the map`, doc.includes('designerAffordances'));
  check(`the plan names this gate`, doc.includes('check:affordances'));
  check(`the plan records the deletion`, doc.includes('src/components/ribbon'));
  check(`the plan names the surviving top bar`, doc.includes('TopBar'));
  // No open gaps may be declared: the map has no gap status, so a stale marker is a lie.
  const markers = [...doc.matchAll(/<!--\s*gap:([a-z0-9-]+)\s*-->/g)].map((match) => match[1]);
  check('the plan declares no open gaps', markers.length === 0, markers.join(', '));
}

/* ── report ─────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n${failures.length} designer-affordance check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}

const surfaces = new Map();
for (const row of DESIGNER_AFFORDANCES) {
  surfaces.set(row.surface, (surfaces.get(row.surface) ?? 0) + 1);
}
const top = [...surfaces.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

console.log(`\nAll ${passed} designer-affordance checks passed.\n`);
console.log(
  `  ${DESIGNER_AFFORDANCES.length} affordances · ${AFFORDANCE_COUNTS.shared} on shared surfaces · ribbon retired`
);
console.log(`  busiest: ${top.map(([surface, count]) => `${surface} (${count})`).join(' · ')}\n`);
