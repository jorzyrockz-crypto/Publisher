/**
 * Braces balance, and nothing is silently re-scoped by a missing one.
 *
 * `src/index.css` is hand-written and 2,800 lines long, and a missing `}` in it does not fail the build — it silently
 * moves every rule that follows into whatever block was left open. That is how `.sp-notify-toast` ended up declared
 * *inside* `@media (prefers-reduced-motion: reduce)`: its animation was only ever set for readers who had asked for
 * no animation, and the matching opt-out then overrode it to `none` for exactly that group. The class worked, the
 * build passed, and the toast never animated for anybody.
 *
 *   npm run check:css
 */
import { readFileSync } from 'node:fs';

const source = readFileSync('src/index.css', 'utf8');

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

/* Strip comments first: a brace inside a comment is prose, not structure. */
const code = source.replace(/\/\*[\s\S]*?\*\//g, '');

/* ── 1. balance ─────────────────────────────────────────────────────────────────────── */

let depth = 0;
let lowest = 0;
let line = 1;
let unbalancedAt = 0;
for (const char of code) {
  if (char === '\n') line += 1;
  if (char === '{') depth += 1;
  if (char === '}') depth -= 1;
  if (depth < lowest) {
    lowest = depth;
    unbalancedAt = line;
  }
}
check('every block in index.css is closed', depth === 0, `depth ends at ${depth}`);
check('and no rule closes a block it did not open', lowest >= 0, `stray } near line ${unbalancedAt}`);

/* ── 2. nothing is declared inside a block it does not belong to ────────────────────── */

/**
 * A rule declared inside a media query is only wrong when it is wrong, so this checks the specific shape of the bug:
 * a keyframe animation declared under `prefers-reduced-motion`, which can never do anything — the whole point of that
 * block is to take animation away.
 */
const reducedMotionBody = (() => {
  const bodies = [];
  const re = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{/g;
  let match = re.exec(code);
  while (match) {
    let i = match.index + match[0].length;
    let d = 1;
    const start = i;
    while (i < code.length && d > 0) {
      if (code[i] === '{') d += 1;
      if (code[i] === '}') d -= 1;
      i += 1;
    }
    bodies.push(code.slice(start, i - 1));
    match = re.exec(code);
  }
  return bodies.join('\n');
})();

check(
  'no animation is declared inside a reduced-motion block',
  !/animation\s*:\s*(?!none)[a-zA-Z]/.test(reducedMotionBody),
  (reducedMotionBody.match(/animation\s*:\s*(?!none)[a-zA-Z][^;]*/g) || []).join(' | ')
);
check(
  'the reduced-motion blocks only ever switch animations off',
  (reducedMotionBody.match(/animation\s*:/g) || []).length === (reducedMotionBody.match(/animation\s*:\s*none/g) || []).length,
  'a reduced-motion block sets an animation to something other than none'
);

/* ── 3. the toast specifically ─────────────────────────────────────────────────────── */

check('the toast has its own animation class', /\.sp-notify-toast\s*\{[^}]*animation:\s*spNotifyToast/.test(code), 'missing');
check('the keyframes it names exist', /@keyframes\s+spNotifyToast\s*\{/.test(code), 'missing');
check(
  'and the animation is declared outside any media query, so it applies to everyone',
  /(^|\n)\.sp-notify-toast\s*\{/.test(code),
  'declared at nested depth'
);
check(
  'reduced motion still turns it off',
  /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]{0,200}?\.sp-notify-toast\s*\{\s*animation:\s*none/.test(code),
  'no opt-out'
);

/* ── report ─────────────────────────────────────────────────────────────────────────── */

if (failures.length > 0) {
  console.log(`\n${failures.length} of ${passed + failures.length} css block checks failed:\n`);
  for (const failure of failures) console.log(' FAIL', failure);
  process.exit(1);
}
console.log(`CSS blocks: ${passed} checks passed — every block closed, nothing re-scoped.`);
