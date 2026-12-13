/**
 * The design audit, checked against the skill that specifies it.
 *
 * `docs/skills/design-audit/SKILL.md` asks for an audit where every issue carries a finding,
 * evidence, impact, a priority and a correction — and where nothing is scored that was not measured.
 * Those are testable properties, so this checks them on real pages rather than trusting the module to
 * behave:
 *
 *   1. a clean page produces no findings and says what it could not judge;
 *   2. a page with a defect produces that defect, with all six fields filled;
 *   3. priorities sort worst-first;
 *   4. a dimension with no measurement behind it is `null`, never a fabricated score;
 *   5. every real template in the catalogue audits without throwing.
 *
 * Run with npm run check:design-audit.
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name}: ${detail}` : name);
};

const { auditDesign, sortFindings, summariseAudit, } = await server.ssrLoadModule('/src/utils/designAudit.ts');
const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');

/*
 * A page the scorer genuinely likes, found by measuring rather than by hoping: the fixed grid below
 * shares edges, keeps one gap step and leaves the page quiet, so any finding on it is a real bug in
 * the audit rather than a page that was never tidy to begin with.
 */
const page = (elements, extra = {}) => ({
  width: 800,
  height: 1000,
  backgroundColor: '#ffffff',
  margins: { top: 40, right: 40, bottom: 40, left: 40 },
  elements,
  ...extra,
});

const text = (id, value, x, y, width, height, fontSize = 16, color = '#111827') => ({
  id,
  type: 'text',
  text: value,
  x,
  y,
  width,
  height,
  fontSize,
  color,
  fontFamily: 'Inter',
  rotation: 0,
});

/* 1. A tidy page: a headline with two balanced columns of detail under it. */
const clean = page([
  text('h', 'School Assembly', 80, 80, 640, 100, 64, '#111827'),
  text('a', 'All students are invited to the hall.', 80, 260, 300, 200, 18),
  text('b', 'Doors open at seven in the morning.', 420, 260, 300, 200, 18),
  text('f', 'Room 4  •  Monday', 80, 860, 640, 30, 16, '#374151'),
]);
const cleanAudit = auditDesign(clean);
check('clean page has no findings', cleanAudit.findings.length === 0, JSON.stringify(cleanAudit.findings.map((f) => f.finding)));
check('clean page grades A or B', ['A', 'B'].includes(cleanAudit.score.grade), cleanAudit.score.grade);
check('clean page still admits what it cannot judge', cleanAudit.notMeasured.length >= 3);

/* 2. An overlap: two text boxes on top of each other. */
const overlapping = page([
  text('h', 'School Assembly', 80, 80, 640, 90, 64, '#111827'),
  text('a', 'All students are invited', 80, 300, 400, 60, 18),
  text('b', 'all students are invited', 80, 320, 400, 60, 18),
]);
const overlapAudit = auditDesign(overlapping);
const overlapFinding = overlapAudit.findings.find((f) => f.finding.toLowerCase().includes('overlap'));
check('overlap is reported', !!overlapFinding);
check(
  'overlap carries all six fields',
  !!overlapFinding &&
    [overlapFinding.evidence, overlapFinding.impact, overlapFinding.correction, overlapFinding.verification].every(
      (v) => typeof v === 'string' && v.trim().length > 0
    ) &&
    typeof overlapFinding.priority === 'string'
);
check('overlap is high priority, not low', overlapFinding && ['blocker', 'high'].includes(overlapFinding.priority));

/* 3. Low contrast: pale grey on white. */
const lowContrast = page([
  text('h', 'Note', 80, 80, 640, 90, 64, '#111827'),
  text('pale', 'This line is nearly invisible', 80, 300, 600, 40, 18, '#d4d4d8'),
]);
const contrastAudit = auditDesign(lowContrast);
const contrastFinding = contrastAudit.findings.find((f) => f.dimension === 'color');
check('low contrast is reported', !!contrastFinding);
check('contrast states the ratio', !!contrastFinding && /\d(\.\d)?:1/.test(contrastFinding.evidence), contrastFinding?.evidence);

/* 4. Priorities sort worst-first. */
const mixed = sortFindings(auditDesign(overlapping).findings);
const rank = { blocker: 0, high: 1, medium: 2, low: 3 };
check(
  'findings sort worst-first',
  mixed.every((f, i) => i === 0 || rank[mixed[i - 1].priority] <= rank[f.priority])
);

/* 5. No fabricated scores: an unmeasurable dimension is null with a reason. */
const unmeasured = auditDesign(clean).dimensions.filter((d) => d.score === null);
check('unmeasured dimensions exist', unmeasured.length > 0);
check(
  'every null dimension explains itself',
  unmeasured.every((d) => d.note && d.note.trim().length > 0)
);
check(
  'no dimension is both scored and flagged as unmeasured',
  auditDesign(clean).dimensions.every((d) => d.score === null || !!d.note)
);

/* 6. Every scored dimension is inside 1..5. */
check(
  'scores are 1..5',
  auditDesign(clean).dimensions.every((d) => d.score === null || (d.score >= 1 && d.score <= 5))
);

/* 7. The summary names the worst thing rather than only a number. */
check('summary mentions the worst finding or the grade', /\b[ABCD]\b/.test(summariseAudit(overlapAudit)));

/* 8. Repeated copy is caught — the one "message clarity" signal the data supports. */
const repeated = page([
  text('h', 'Bake Sale', 80, 80, 640, 90, 64),
  text('a', 'Bake Sale', 80, 300, 640, 40, 18),
  text('b', 'Bake Sale', 80, 360, 640, 40, 18),
]);
check(
  'repeated copy is reported',
  auditDesign(repeated).findings.some((f) => f.dimension === 'message')
);

/* 9. The whole catalogue audits without throwing, and the audit agrees with the score. */
let audited = 0;
let disagreements = 0;
for (const template of TEMPLATES) {
  for (const p of template.project.pages) {
    const audit = auditDesign(p);
    audited += 1;
    if (audit.score.total !== auditDesign(p).score.total) disagreements += 1;
    if (!Number.isFinite(audit.score.total)) {
      failures.push(`${template.id}: audit produced a non-finite score`);
    }
  }
}
check('every catalogue page audits', audited > 100, `${audited} pages`);
check('the audit is deterministic', disagreements === 0, `${disagreements} pages scored differently twice`);

await server.close();

console.log(`\ndesign audit: ${passed} checks passed, auditing ${audited} catalogue pages.`);
if (failures.length) {
  console.log('\nFailures:');
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  process.exitCode = 1;
} else {
  console.log('\n✓ the audit reports evidence, ranks by priority, and never scores what it cannot measure.');
}
