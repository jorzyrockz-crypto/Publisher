/**
 * The release notes, held to their shape.
 *
 * A changelog is data, and data rots quietly: an item with an empty detail, two releases sharing an id, a
 * "current" release that is not at the head of history. None of that breaks the build, and all of it shows up
 * as a broken panel in front of the one person who just wanted to know what changed.
 *
 * The other half is the *unseen* logic — the dot on the chip. It has to be true on a machine that has never
 * stored a release, false the moment the panel is opened, and true again when a newer release lands. That is
 * three `localStorage` reads, so the check stubs a store and drives it.
 *
 *   npm run check:whatsnew
 */
import { CURRENT_RELEASE, RELEASE_HISTORY } from '../src/constants/whatsNew.ts';
import {
  hasUnseenRelease,
  markReleaseSeen,
  readSeenRelease,
  releaseIds,
  WHATS_NEW_KEY,
} from '../src/utils/whatsNew.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

/* ── the release ─────────────────────────────────────────────────────────────────────────── */

check('the release has an id', /^\d{4}\.\d{2}$/.test(CURRENT_RELEASE.id), CURRENT_RELEASE.id);
check('and a label somebody can read', CURRENT_RELEASE.label.trim().length > 3, CURRENT_RELEASE.label);
// Seven is the ceiling: a panel longer than a screen stops being a summary and becomes a changelog.
check(
  'it lists a handful of things',
  CURRENT_RELEASE.items.length >= 3 && CURRENT_RELEASE.items.length <= 7,
  `${CURRENT_RELEASE.items.length} items`
);
check(
  'every item has a title and a detail',
  CURRENT_RELEASE.items.every((item) => item.title.trim().length > 8 && item.detail.trim().length > 30),
  CURRENT_RELEASE.items.filter((item) => item.title.trim().length <= 8 || item.detail.trim().length <= 30).map((item) => item.title).join(', ')
);
check(
  'no item repeats a title',
  new Set(CURRENT_RELEASE.items.map((item) => item.title)).size === CURRENT_RELEASE.items.length
);
check(
  'titles do not end in a full stop',
  CURRENT_RELEASE.items.every((item) => !item.title.trim().endsWith('.')),
  CURRENT_RELEASE.items.map((item) => item.title).find((title) => title.trim().endsWith('.')) ?? ''
);

/* ── the history ────────────────────────────────────────────────────────────────────────── */

check('history starts with the current release', RELEASE_HISTORY[0].id === CURRENT_RELEASE.id, RELEASE_HISTORY[0].id);
check('history is at most three deep', RELEASE_HISTORY.length <= 3, `${RELEASE_HISTORY.length}`);
check('history ids are unique', new Set(releaseIds()).size === RELEASE_HISTORY.length, releaseIds().join(', '));
check(
  'history runs newest first',
  RELEASE_HISTORY.every((release, i) => i === 0 || release.id < RELEASE_HISTORY[i - 1].id),
  releaseIds().join(' > ')
);

/* ── the dot ────────────────────────────────────────────────────────────────────────────── */

let store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

check('a machine that has never read one shows the dot', hasUnseenRelease() === true);
check('nothing is stored before it is read', readSeenRelease() === null);

markReleaseSeen();
check('reading stores the release id', readSeenRelease() === CURRENT_RELEASE.id, String(readSeenRelease()));
check('and the dot goes', hasUnseenRelease() === false);
check('under one key', store.has(WHATS_NEW_KEY), WHATS_NEW_KEY);

markReleaseSeen();
check('reading twice is still just read', hasUnseenRelease() === false);

markReleaseSeen('2026.10');
check('a newer release brings the dot back', hasUnseenRelease() === true);

globalThis.localStorage = {
  getItem: () => {
    throw new Error('private mode');
  },
  setItem: () => {
    throw new Error('quota');
  },
};
check('a throwing store reads as unseen', hasUnseenRelease() === true);
check('and marking it seen does not throw', (() => {
  try {
    markReleaseSeen();
    return true;
  } catch {
    return false;
  }
})());

console.log(failures === 0 ? `All ${total} what's-new checks passed.` : `${failures} of ${total} what's-new checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;
