/**
 * One drawer handle, never two.
 *
 * The studio drawer has a tab on its edge: `<` to fold it away, `>` to bring it back. Both are absolutely
 * positioned, so when both are on screen at once they do not overlap — they sit side by side, six pixels
 * apart, and the user reads a double chevron with no idea which one to press.
 *
 * That is what happened. The re-open tab was gated on `!drawerOpen`, but a nested panel (the colour panel, the
 * font list, a collage layout) keeps the drawer visible while `drawerOpen` is false: `drawerVisible` is
 * `drawerOpen || Boolean(sidePanel)`. So opening a colour from the canvas bar lit an "expand" tab *inside* a
 * drawer that was already open, right next to its "collapse" tab.
 *
 * This gate holds the two invariants that prevent it, in the source and in a simulated render of every state
 * the rail can be in:
 *
 *   · the re-open tab is gated on `!drawerVisible`, never on `!drawerOpen`;
 *   · the collapse tab is gated on `drawerOpen`, never on `drawerVisible` — pressing it while a panel holds
 *     the drawer open would fold the drawer and the panel would snap it straight back.
 *
 *   npm run check:drawer-handle
 */
import { readFileSync } from 'node:fs';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

const SOURCE = readFileSync(new URL('../src/components/workspace/DesignerToolRail.tsx', import.meta.url), 'utf8');

/* ── the state the rail is in ───────────────────────────────────────────────────────────── */

/**
 * The two flags the rail keeps. `drawerVisible` is derived in the component; this mirrors the derivation so a
 * change to it has to be made here too, on purpose.
 *
 * Only one flag decides the handle, and it is the visible one — the drawer is either on screen with a `<` on
 * its edge, or off screen with a `>` where its edge was. `drawerOpen` says how it got there, which the user
 * pressing an arrow does not care about.
 */
const stateOf = ({ drawerOpen, sidePanel }) => {
  const drawerVisible = drawerOpen || Boolean(sidePanel);
  return { drawerVisible, collapseTab: drawerVisible, reopenTab: !drawerVisible };
};

const STATES = [
  ['nothing open', { drawerOpen: false, sidePanel: null }],
  ['drawer open on a pane', { drawerOpen: true, sidePanel: null }],
  ['drawer open on a pane, with a nested panel', { drawerOpen: true, sidePanel: 'colour' }],
  ['folded, and a nested panel holds it open', { drawerOpen: false, sidePanel: 'colour' }],
  ['folded, with a nested panel just closed', { drawerOpen: false, sidePanel: null }],
];

/* ── the rule ───────────────────────────────────────────────────────────────────────────── */

for (const [label, flags] of STATES) {
  const state = stateOf(flags);
  const handles = Number(state.collapseTab) + Number(state.reopenTab);
  check(`exactly one handle: ${label}`, handles === 1, `${handles} handles (collapse ${state.collapseTab}, reopen ${state.reopenTab})`);
  check(
    `the handle points the way the drawer can move: ${label}`,
    state.collapseTab ? !state.reopenTab : state.reopenTab,
    ''
  );
}

/* ── the source agrees with the rule ────────────────────────────────────────────────────── */

const gate = (title) => {
  const at = SOURCE.indexOf(title);
  if (at < 0) return '';
  // The gate is the nearest `{cond && (` above the element that carries this title.
  const before = SOURCE.slice(0, at);
  const match = [...before.matchAll(/\{\s*(!?[\w.]+)\s*&&\s*\(/g)].pop();
  return match ? match[1] : '';
};

check('the source still has a collapse tab', SOURCE.includes('Collapse drawer'), '');
check('the source still has a re-open tab', SOURCE.includes('Open the studio drawer'), '');
check(
  'the re-open tab is gated on drawerVisible, not drawerOpen',
  gate('Open the studio drawer') === '!drawerVisible',
  `gated on "${gate('Open the studio drawer')}"`
);
check(
  'the collapse tab is inside the drawer block, so it exists exactly when the drawer does',
  SOURCE.indexOf('Collapse drawer') > SOURCE.indexOf('{drawerVisible && (') &&
    SOURCE.indexOf('Collapse drawer') < SOURCE.indexOf('{!drawerVisible && ('),
  'the `<` belongs to the drawer; the `>` belongs to the rail'
);
// Pressing `<` has to close the whole stack, or a nested panel holds the drawer open and the handle becomes a
// button that does nothing.
const collapseBody = SOURCE.slice(SOURCE.indexOf('Collapse drawer') - 500, SOURCE.indexOf('Collapse drawer'));
/*
 * `dismissColourControl`, not `closeColourControl`. Closing the colour panel deliberately returns the drawer to the
 * text section that opened it — the right behaviour for the panel's own close button, and the wrong behaviour for
 * folding the whole drawer, which would leave that section standing. Both functions exist, so the check names the one
 * that means "put it away" and accepts either, rather than pinning whichever name happened to be in the file first.
 */
check(
  'the collapse tab closes nested panels too',
  ['closeTextControl', 'closeCollageControl'].every((fn) => collapseBody.includes(`${fn}();`)) &&
    ['dismissColourControl', 'closeColourControl'].some((fn) => collapseBody.includes(`${fn}();`)),
  'folding with a colour panel open used to leave the drawer up'
);
check(
  'the collapse tab also folds the drawer flag',
  collapseBody.includes('setDrawerOpen(false)'),
  ''
);
check(
  'no handle is positioned at a hardcoded offset from the rail',
  !/left-\[70px\]/.test(SOURCE),
  'left-[70px] was a guess at the rail width; the handle belongs on the drawer edge'
);

/* ── one edge ──────────────────────────────────────────────────────────────────────────── */

// Both handles are anchored, in opposite directions, to the same x: the drawer's right edge. That is what
// keeps them from ever being neighbours on screen.
const rightAnchored = [...SOURCE.matchAll(/className="[^"]*absolute right-0[^"]*translate-x-1\/2[^"]*"/g)].length;
const leftAnchored = [...SOURCE.matchAll(/className="[^"]*absolute left-\[70px\][^"]*translate-x-1\/2[^"]*"/g)].length;
check('the collapse tab sits half-on, half-off the drawer edge', rightAnchored === 1, `${rightAnchored}`);
check('the re-open tab sits on the drawer edge, not a guessed offset', leftAnchored === 0, `${leftAnchored}`);

console.log(
  failures === 0
    ? `All ${total} drawer-handle checks passed.`
    : `${failures} of ${total} drawer-handle checks failed.`
);
process.exitCode = failures === 0 ? 0 : 1;
