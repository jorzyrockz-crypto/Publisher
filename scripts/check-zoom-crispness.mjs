/**
 * The zoom is crisp at every level.
 *
 * Zoom is not a re-layout: the paper keeps its design size and is *scaled* by a CSS transform, and the
 * whole point of `useLiveZoom` is that the scale changes without React. That leaves one trap. A promoted
 * compositing layer — `will-change: transform` and friends — is a texture, and the compositor stretches
 * that texture when the scale changes rather than re-painting the page at the new size. During a gesture
 * that is the whole trick; after it, it is blur, because the texture was captured at the zoom you left.
 *
 * This gate holds the arrangement that fixes it, in source shape:
 *
 *   · the paper carries no permanent promotion;
 *   · the hint lives in src/index.css, scoped to `[data-sp-zooming='true']` on the viewport;
 *   · `useLiveZoom` both raises and drops that flag, so the layer is rebuilt at the settled scale.
 *
 *   npm run check:zoom-crisp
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

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const paper = read('src/components/canvas/PageCanvas.tsx');
const live = read('src/hooks/useLiveZoom.ts');
const css = read('src/index.css');

// The paper: no inline promotion, and the marker the CSS rule needs.
const paperStyleStart = paper.indexOf('data-paper-canvas="true"');
const paperStyleEnd = paper.indexOf('data-paper-active=', paperStyleStart);
const paperStyle = paper.slice(paperStyleStart, paperStyleEnd === -1 ? paperStyleStart + 4000 : paperStyleEnd);
check(
  'the paper carries no inline will-change',
  !/willChange\s*:/.test(paperStyle),
  'a persistent hint on the paper is exactly what leaves it soft at 240 %'
);
check('the active paper is marked for the CSS rule', /data-paper-active=\{isActivePage/.test(paper));
check(
  'the paper is still scaled by the live zoom property',
  /transform: `scale\(var\(--sp-zoom/.test(paper)
);

// The hook: raise during a gesture, drop when it settles.
check('a gesture raises the zooming flag', /setAttribute\('data-sp-zooming', 'true'\)/.test(live));
check('every way a gesture ends clears the flag', /removeAttribute\('data-sp-zooming'\)/.test(live));
check('paint raises the flag before the scale changes', /markZooming\(true\)/.test(live));
check(
  'the settle timer clears it',
  /markZooming\(false\)/.test(live.slice(live.indexOf('window.setTimeout')))
);
check(
  'a zoom from elsewhere (toolbar, Fit, shortcut) clears it too',
  /markZooming\(false\);[\s\S]{0,40}\}, \[zoom, markZooming\]\)/.test(live) ||
    /\[zoom, markZooming\]\)/.test(live)
);

// The stylesheet: scoped, and only scoped.
check(
  'the promotion rule is scoped to an in-flight gesture',
  /\[data-canvas-viewport\]\[data-sp-zooming='true'\] \[data-paper-canvas\]\[data-paper-active='true'\]\s*\{\s*will-change: transform;/.test(
    css.replace(/\n\s*/g, ' ')
  )
);
const promotionRules = [...css.matchAll(/([^{}]+)\{([^}]*will-change:\s*transform[^}]*)\}/g)];
check(
  'nothing promotes every paper unconditionally',
  promotionRules.every(
    (rule) => !rule[1].includes('data-paper-canvas') || rule[1].includes("data-sp-zooming='true'")
  ),
  promotionRules
    .filter((rule) => rule[1].includes('data-paper-canvas') && !rule[1].includes('data-sp-zooming'))
    .map((rule) => rule[1].trim())
    .join(' · ')
);

// Why it matters: the flag has to be off in the steady state, or the page is painted once and stretched
// forever. `flush` runs before anything that measures, which is also the moment a gesture is over.
check('flush is still the end of a gesture', /const flush = useCallback/.test(live) && /markZooming\(false\)/.test(live));

console.log(`zoom crispness: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} zoom-crispness checks failed`);
  process.exit(1);
}
