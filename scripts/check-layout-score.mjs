/**
 * Regression checks for the layout rhythm score.
 *
 * A gap is meaningful only when two boxes share a row or column. Objects in separate columns
 * must not make a well-spaced stack appear inconsistent.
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

const { scoreElements, coveredArea } = await server.ssrLoadModule('/src/utils/layoutScore.ts');
const page = {
  width: 800,
  height: 1000,
  backgroundColor: '#ffffff',
  margins: { top: 40, right: 40, bottom: 40, left: 40 },
};
const box = (id, x, y, width = 160, height = 40) => ({
  id,
  type: 'shape',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: 1,
  visible: true,
  fillColor: '#e5e7eb',
});

try {
  const rotatedPastBleed = scoreElements([
    { ...box('rotated-edge', -20, 100, 200, 100), rotation: 45 },
  ], page);
  check(
    'rotated shapes are audited against their visual bounds beyond bleed tolerance',
    rotatedPastBleed.issues.some((issue) => issue.id === 'off-page'),
    JSON.stringify(rotatedPastBleed.issues),
  );

  const rotatedIntoMargin = scoreElements([
    { ...box('rotated-margin', 42, 100, 200, 100), rotation: 45 },
  ], page);
  check(
    'rotated shapes crossing a safe margin are flagged',
    rotatedIntoMargin.issues.some((issue) => issue.id === 'margins'),
    JSON.stringify(rotatedIntoMargin.issues),
  );

  const rotatedTextOverlap = scoreElements([
    { ...box('rotated-text-a', 120, 220, 180, 24), type: 'text', text: 'Rotated headline', fontSize: 24, color: '#111827', rotation: 45 },
    { ...box('rotated-text-b', 160, 220, 180, 24), type: 'text', text: 'Second headline', fontSize: 24, color: '#111827', rotation: -45 },
  ], page);
  check(
    'rotated text boxes that physically cross are flagged',
    rotatedTextOverlap.issues.some((issue) => issue.id === 'overlap'),
    JSON.stringify(rotatedTextOverlap.issues),
  );

  const diagonalNearMiss = scoreElements([
    { ...box('diagonal-a', 120, 220, 180, 24), type: 'text', text: 'First diagonal', fontSize: 24, color: '#111827', rotation: 45 },
    { ...box('diagonal-b', 99, 241, 180, 24), type: 'text', text: 'Second diagonal', fontSize: 24, color: '#111827', rotation: 45 },
  ], page);
  check(
    'diagonal text boxes with overlapping bounding corners are not false collision reports',
    !diagonalNearMiss.issues.some((issue) => issue.id === 'overlap'),
    JSON.stringify(diagonalNearMiss.issues),
  );

  const crossAxisOnly = scoreElements([
    box('cross-a', 80, 300, 120, 40),
    box('cross-b', 300, 80, 40, 120),
  ], page).metrics.alignment;
  check(
    'matching x coordinates to y coordinates do not count as alignment',
    crossAxisOnly === 0,
    String(crossAxisOnly),
  );

  const squareCoordinates = scoreElements([
    box('square-a', 100, 100, 40, 40),
    box('square-b', 500, 500, 80, 80),
  ], page).metrics.alignment;
  check(
    'one box cannot align with its own cross-axis coordinates',
    squareCoordinates === 0,
    String(squareCoordinates),
  );

  const sameAxis = scoreElements([
    box('same-axis-a', 80, 80, 160, 40),
    box('same-axis-b', 80, 160, 160, 40),
  ], page).metrics.alignment;
  check('matching left edges across boxes count as alignment', sameAxis === 1, String(sameAxis));

  // Almost aligned is the amateur tell: five boxes at five positions a pixel or two apart are
  // not a column, and the metric has to say so where any-pair matching within a tolerance said 1.0.
  const { alignmentReport, sharedEdgeLines } = await server.ssrLoadModule('/src/utils/layoutScore.ts');
  const drifted = [69, 71, 72, 73, 74].map((x, index) => box(`drift-${index}`, x, 80 + index * 60));
  const driftedReport = alignmentReport(drifted);
  check(
    'boxes a pixel or two apart do not chain into one column',
    driftedReport.score < 0.6,
    `score ${driftedReport.score}`,
  );
  check(
    'the near-miss is reported so the fix can be named',
    driftedReport.nearMissed.length === 5,
    JSON.stringify(driftedReport.nearMissed),
  );
  check(
    'two real columns far apart are alignment, not a near-miss',
    alignmentReport([
      box('col-a-1', 80, 80), box('col-a-2', 80, 160), box('col-b-1', 480, 80), box('col-b-2', 480, 160),
    ]).score === 1,
  );
  check(
    'a lone box on its own line is a position, not a shared line',
    sharedEdgeLines([box('a', 80, 80), box('b', 300, 80)], 'x').length === 0,
  );

  const cleanStack = [
    box('top', 80, 80),
    box('bottom', 80, 128),
  ];
  const unrelatedColumn = [
    ...cleanStack,
    box('side', 420, 260),
  ];
  const cleanRhythm = scoreElements(cleanStack, page).metrics.rhythm;
  const expandedRhythm = scoreElements(unrelatedColumn, page).metrics.rhythm;

  check(
    'unrelated columns do not distort vertical rhythm',
    Math.abs(cleanRhythm - expandedRhythm) < 0.000001,
    `clean ${cleanRhythm}, expanded ${expandedRhythm}`,
  );

  const aligned = scoreElements([box('a', 80, 80), box('b', 80, 128)], page).metrics.rhythm;
  const uneven = scoreElements([box('a', 80, 80), box('b', 80, 130)], page).metrics.rhythm;
  check('8px spacing scores better than 10px spacing', aligned > uneven, `${aligned} vs ${uneven}`);

  const threeItemStack = scoreElements([
    box('stack-a', 80, 80),
    box('stack-b', 80, 128),
    box('stack-c', 80, 176),
  ], page).metrics.rhythm;
  check(
    'three-item stacks score adjacent gaps without counting the long outer gap',
    threeItemStack === 1,
    String(threeItemStack),
  );

  const threeItemRow = scoreElements([
    box('row-a', 80, 80, 40, 40),
    box('row-b', 128, 80, 40, 40),
    box('row-c', 176, 80, 40, 40),
  ], page).metrics.rhythm;
  check(
    'three-item rows score adjacent gaps without counting the long outer gap',
    threeItemRow === 1,
    String(threeItemRow),
  );

  const separate = scoreElements([box('a', 80, 80), box('b', 420, 128)], page).metrics.rhythm;
  check('unrelated isolated objects do not invent a spacing gap', separate === 0.8, String(separate));
  const unionArea = coveredArea([
    box('base', 80, 80, 280, 300),
    box('overlay', 120, 120, 160, 180),
  ], page.width, page.height);
  check(
    'shared coverage utility ignores fully nested overlap',
    unionArea === 280 * 300,
    String(unionArea),
  );

  const clippedArea = coveredArea(
    [box('off-left', -100, 80, 300, 300)],
    page.width,
    page.height,
  );
  check('shared coverage utility clips to page bounds', clippedArea === 200 * 300, String(clippedArea));

  const centeredBalance = scoreElements([
    box('centered', 300, 400, 200, 200),
  ], page).metrics.balance;
  const layeredBalance = scoreElements([
    box('centered-base', 300, 400, 200, 200),
    box('nested-overlay', 320, 420, 100, 100),
  ], page).metrics.balance;
  check(
    'nested decorative layers do not shift page balance',
    Math.abs(centeredBalance - layeredBalance) < 0.000001,
    `single ${centeredBalance}, layered ${layeredBalance}`,
  );

  const clippedBalance = scoreElements([
    box('clipped', -100, 400, 300, 200),
  ], page).metrics.balance;
  const visibleBalance = scoreElements([
    box('visible-edge', 0, 400, 200, 200),
  ], page).metrics.balance;
  check(
    'off-page area does not distort page balance',
    Math.abs(clippedBalance - visibleBalance) < 0.000001,
    `clipped ${clippedBalance}, visible ${visibleBalance}`,
  );

  const single = scoreElements([box('single', 80, 80, 280, 300)], page).metrics.whitespace;
  const layered = scoreElements([
    box('base', 80, 80, 280, 300),
    box('overlay', 120, 120, 160, 180),
  ], page).metrics.whitespace;
  check(
    'overlapping layers count as one covered area',
    Math.abs(single - layered) < 0.000001,
    `single ${single}, layered ${layered}`,
  );

  const clipped = scoreElements([box('off-left', -100, 80, 300, 300)], page).metrics.whitespace;
  const visiblePart = scoreElements([box('visible-part', 0, 80, 200, 300)], page).metrics.whitespace;
  check(
    'off-page portions do not inflate page coverage',
    Math.abs(clipped - visiblePart) < 0.000001,
    `clipped ${clipped}, visible ${visiblePart}`,
  );

  const invisible = scoreElements([
    box('visible', 80, 80, 280, 300),
    { ...box('hidden', 400, 400, 300, 300), visible: false },
  ], page).metrics.whitespace;
  check(
    'hidden objects do not contribute to whitespace coverage',
    Math.abs(single - invisible) < 0.000001,
    `single ${single}, with hidden ${invisible}`,
  );

  if (failures.length) {
    console.error(`${failures.length} layout-score check(s) failed:\\n${failures.join('\\n')}`);
    process.exitCode = 1;
  } else {
    console.log(`${passed} layout-score checks passed`);
  }
} finally {
  await server.close();
}
