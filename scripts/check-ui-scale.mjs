/**
 * The interface scale — the number the whole shell is drawn at.
 *
 * Two halves worth checking without a browser: the *decision* (`resolveUiScale`: what a given window gets,
 * and the guards that keep a short ultrawide from scaling up), and the *preference* (stored, parsed,
 * forgiving of anything a previous version or a person's devtools might have left behind).
 *
 * The third half — the pixel-space conversions in `toLayoutPx` — cannot be checked here: it needs a layout
 * engine to have a rect and an `offsetWidth` that disagree. It is one function, used at four call sites,
 * and `docs/display-scale.md` says why each one needs it.
 *
 *   npm run check:scale
 */
import {
  readUiScalePreference,
  resolveUiScale,
  UI_SCALE_KEY,
  UI_SCALE_STEPS,
  writeUiScalePreference,
} from '../src/utils/uiScale.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

const auto = (width, height) => resolveUiScale('auto', { width, height });

/* ── the decision ───────────────────────────────────────────────────────────────────────── */

check('a laptop gets no scaling', auto(1440, 900) === 1);
check('a 1600-wide window gets 110 %', auto(1600, 1000) === 1.1, String(auto(1600, 1000)));
check('a 1920-wide window gets 125 %', auto(1920, 1080) === 1.25, String(auto(1920, 1080)));
check('a 2560-wide window is capped at 125 %', auto(2560, 1440) === 1.25);
check('a 4K window is capped too', auto(3840, 2160) === 1.25);

check('the scale never exceeds the cap at any size', [800, 1200, 1600, 1920, 2560, 3840, 5120].every((w) => auto(w, 1200) <= 1.25));
check('and never goes below 1', [320, 800, 1024, 1440].every((w) => auto(w, 900) >= 1));
check('resolution order holds', auto(1440, 900) <= auto(1600, 900) && auto(1600, 900) <= auto(1920, 1080));

check('a short 2560-wide strip is held to 110 %', auto(2560, 700) === 1.1, String(auto(2560, 700)));
check('a very short one is not scaled at all', auto(2560, 600) === 1, String(auto(2560, 600)));
check('the height guard never raises the scale', auto(1440, 600) === 1);

check('an explicit 100 % survives a huge window', resolveUiScale(1, { width: 3840, height: 2160 }) === 1);
check('an explicit 125 % survives a small one', resolveUiScale(1.25, { width: 1280, height: 720 }) === 1.25);
check('every offered step is inside the cap', UI_SCALE_STEPS.every((step) => step >= 1 && step <= 1.25), UI_SCALE_STEPS.join(','));
check('the steps are in ascending order', UI_SCALE_STEPS.every((step, i) => i === 0 || step > UI_SCALE_STEPS[i - 1]));

/* ── the preference ─────────────────────────────────────────────────────────────────────── */

let store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

check('no stored preference means Auto', readUiScalePreference() === 'auto');

writeUiScalePreference(1.25);
check('a written step reads back', readUiScalePreference() === 1.25, String(readUiScalePreference()));
check('and lands under one key', store.has(UI_SCALE_KEY), UI_SCALE_KEY);

writeUiScalePreference('auto');
check('Auto round-trips too', readUiScalePreference() === 'auto');

store.set(UI_SCALE_KEY, '1.37');
check('an unsupported step falls back to Auto', readUiScalePreference() === 'auto');
store.set(UI_SCALE_KEY, 'huge');
check('garbage falls back to Auto', readUiScalePreference() === 'auto');
store.set(UI_SCALE_KEY, '1.1');
check('a valid step between the offered ones still reads', readUiScalePreference() === 1.1);

globalThis.localStorage = {
  getItem: () => {
    throw new Error('private mode');
  },
  setItem: () => {
    throw new Error('quota');
  },
};
check('a throwing store does not crash the read', readUiScalePreference() === 'auto');
check('or the write', (() => {
  try {
    writeUiScalePreference(1.1);
    return true;
  } catch {
    return false;
  }
})());

console.log(failures === 0 ? `All ${total} interface-scale checks passed.` : `${failures} of ${total} interface-scale checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;
