/**
 * Universal font styles, held to their promises.
 *
 * Two of the promises are the whole feature. **Fixed stays fixed** — the Old English DepEd header, and
 * anything the person locked, must survive a document-wide scheme untouched unless they tick the box that
 * says otherwise; get that wrong once and nobody trusts the button again. **Nothing clips** — a wider face in
 * the same box overflows, so every restyled box is refitted, and the size may only come down.
 *
 * The rest is shape: eight schemes, four families each, every family a real catalog entry, roles inferred
 * from what the element already is. All pure functions, so all of it is checkable here without a browser.
 *
 *   npm run check:fonts
 */
import { FONT_SCHEMES, CUSTOM_FONT_SCHEME_ID } from '../src/constants/fontSchemes.ts';
import { GOOGLE_FONTS_CATALOG, SYSTEM_FONTS } from '../src/constants/fonts.ts';
import {
  FIXED_FACE,
  MAX_TYPE_SIZE,
  MIN_TYPE_SIZE,
  applyFontSchemeToProject,
  applyTextStyleUniversally,
  familyForRole,
  fittedSize,
  inferFontRole,
  schemeFamilies,
} from '../src/utils/fontCustomization.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

const text = (over = {}) => ({
  id: 't1',
  type: 'text',
  x: 40,
  y: 40,
  width: 420,
  height: 90,
  rotation: 0,
  zIndex: 1,
  text: 'Republic of the Philippines',
  fontFamily: 'Merriweather',
  fontSize: 24,
  fontWeight: 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#161a22',
  textAlign: 'center',
  verticalAlign: 'middle',
  columns: 1,
  columnGap: 12,
  lineHeight: 1.3,
  padding: 4,
  ...over,
});

const shape = () => ({
  id: 's1',
  type: 'shape',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  rotation: 0,
  zIndex: 0,
  fillColor: '#ffffff',
});

const project = (over = {}) => ({
  id: 'p',
  name: 'Certificate',
  activePageIndex: 0,
  pageSizeName: 'A4 Portrait',
  colorScheme: 'deped-blue',
  pages: [
    { id: 'pg1', name: 'Page 1', elements: [] },
    { id: 'pg2', name: 'Page 2', elements: [] },
  ],
  masterPage: { elements: [], showOnAllPages: true },
  masterPages: [{ id: 'm1', name: 'Master 1', elements: [] }],
  ...over,
});

const clone = (value) => JSON.parse(JSON.stringify(value));
const scheme = (id) => FONT_SCHEMES.find((s) => s.id === id);

// ── The eight schemes ────────────────────────────────────────────────────────────────────────────────
const ids = FONT_SCHEMES.map((s) => s.id);
check('eight schemes, no more no less', FONT_SCHEMES.length === 8, String(FONT_SCHEMES.length));
check(
  'the spec\'s eight ids, in order',
  ids.join(',') ===
    'deped-prestige,k3-classroom,modern-studio,editorial-serif,bold-impact,classic-academic,playful-comic,swiss-minimal',
  ids.join(',')
);
check('every scheme has a name and four families', FONT_SCHEMES.every((s) => s.name && s.display && s.script && s.body && s.meta));
check(
  'two schemes keep their display names',
  scheme('bold-impact').name === 'Bold Poster' && scheme('playful-comic').name === 'Playful Pop'
);
check(
  'deped-prestige is the DepEd pairing',
  scheme('deped-prestige').display === 'Playfair Display' &&
    scheme('deped-prestige').script === 'Kaushan Script' &&
    scheme('deped-prestige').body === 'Plus Jakarta Sans' &&
    scheme('deped-prestige').meta === 'Plus Jakarta Sans'
);
check(
  'swiss-minimal sets display and script in one face',
  scheme('swiss-minimal').display === 'Space Grotesk' && scheme('swiss-minimal').script === 'Space Grotesk'
);

const legal = new Set([...GOOGLE_FONTS_CATALOG, ...SYSTEM_FONTS].map((f) => f.family));
const strays = FONT_SCHEMES.flatMap((s) => schemeFamilies(s)).filter((f) => !legal.has(f));
check('every scheme family is a catalog face', strays.length === 0, strays.join(', '));
check(
  'schemeFamilies de-duplicates',
  schemeFamilies(scheme('swiss-minimal')).length === 2,
  String(schemeFamilies(scheme('swiss-minimal')).length)
);

// ── Roles ────────────────────────────────────────────────────────────────────────────────────────────
check('an explicit role wins over everything', inferFontRole(text({ fontRole: 'meta', fontSize: 48 })) === 'meta');
check('the fixed face is fixed', inferFontRole(text({ fontFamily: FIXED_FACE })) === 'fixed');
check('locked text is fixed', inferFontRole(text({ locked: true })) === 'fixed');
check('title tag is display', inferFontRole(text({ textStyleId: 'title' })) === 'display');
check('h2 tag is display', inferFontRole(text({ textStyleId: 'h2' })) === 'display');
check('caption tag is meta', inferFontRole(text({ textStyleId: 'caption' })) === 'meta');
check('quote tag is body', inferFontRole(text({ textStyleId: 'quote' })) === 'body');
check(
  'a script face at headline size is script',
  inferFontRole(text({ fontFamily: 'Kaushan Script', fontSize: 34 })) === 'script'
);
check(
  'a script face at small size falls through to body',
  inferFontRole(text({ fontFamily: 'Kaushan Script', fontSize: 20 })) === 'body'
);
check('word art is display', inferFontRole(text({ isWordArt: true, fontSize: 14 })) === 'display');
check('large text is display', inferFontRole(text({ fontSize: 30 })) === 'display');
check(
  'small tracked text is meta',
  inferFontRole(text({ fontSize: 10, letterSpacing: 1.5 })) === 'meta'
);
check('small untracked text is body', inferFontRole(text({ fontSize: 10, letterSpacing: 0 })) === 'body');
check('everything else is body', inferFontRole(text()) === 'body');

// ── Applying a scheme ────────────────────────────────────────────────────────────────────────────────
const fixedHeader = text({ id: 'deped', fontFamily: FIXED_FACE, fontSize: 44, text: 'Republic of the Philippines' });
const recipient = text({ id: 'name', fontFamily: 'Kaushan Script', fontSize: 40, text: 'JUAN DELA CRUZ' });
const title = text({ id: 'title', textStyleId: 'title', fontSize: 30, text: 'Certificate of Recognition' });
const caption = text({ id: 'cap', fontSize: 10, letterSpacing: 1.4, text: 'Given this 5th day of November' });
const locked = text({ id: 'lock', locked: true, fontSize: 18, text: 'School seal line' });
const body = text({ id: 'body', fontSize: 13, text: 'For outstanding academic performance.' });

const base = project({
  pages: [
    { id: 'pg1', name: 'Page 1', elements: [fixedHeader, recipient, title, caption, locked, body, shape()] },
    { id: 'pg2', name: 'Page 2', elements: [text({ id: 'p2', fontSize: 14, text: 'Page two body' })] },
  ],
  masterPage: { elements: [text({ id: 'master', fontSize: 12, text: 'Footer line' })], showOnAllPages: true },
  masterPages: [{ id: 'm1', name: 'Master 1', elements: [text({ id: 'master2', fontSize: 12, text: 'Header' })] }],
});

const before = clone(base);
const after = applyFontSchemeToProject(base, scheme('modern-studio'));
const el = (proj, pageIdx, id) =>
  [...proj.pages[pageIdx].elements, ...proj.masterPage.elements, ...proj.masterPages[0].elements].find((e) => e.id === id);

check('the input project is not mutated', JSON.stringify(base) === JSON.stringify(before));
check('the fixed face survives a scheme', el(after, 0, 'deped').fontFamily === FIXED_FACE);
check('locked text survives a scheme', el(after, 0, 'lock').fontFamily === 'Merriweather');
check('script names take the script family', el(after, 0, 'name').fontFamily === 'Pacifico');
check('titles take the display family', el(after, 0, 'title').fontFamily === 'Montserrat');
check('captions take the meta family', el(after, 0, 'cap').fontFamily === 'Inter');
check('body takes the body family', el(after, 0, 'body').fontFamily === 'Plus Jakarta Sans');
check('every page is in scope by default', el(after, 1, 'p2').fontFamily === 'Plus Jakarta Sans');
check('the master page is in scope', el(after, 0, 'master').fontFamily === 'Plus Jakarta Sans');
check('every master page is in scope', el(after, 0, 'master2').fontFamily === 'Plus Jakarta Sans');
check('shapes are left alone', JSON.stringify(el(after, 0, 's1')) === JSON.stringify(shape()));
check('the project records the scheme', after.fontScheme === 'modern-studio');
check('a preset leaves no custom scheme behind', after.customFontScheme === undefined);
check('colour scheme and page index are preserved', after.colorScheme === 'deped-blue' && after.activePageIndex === 0);

const included = applyFontSchemeToProject(base, scheme('modern-studio'), { includeFixed: true });
check('includeFixed restyles the fixed header', el(included, 0, 'deped').fontFamily === 'Montserrat');
check('includeFixed still never unlocks locked text', el(included, 0, 'lock').fontFamily === 'Merriweather');

const activeOnly = applyFontSchemeToProject(base, scheme('modern-studio'), { scope: 'active' });
check('a page-scoped scheme stays on the page', el(activeOnly, 0, 'title').fontFamily === 'Montserrat');
check('a page-scoped scheme skips other pages', el(activeOnly, 1, 'p2').fontFamily === 'Merriweather');
check('a page-scoped scheme skips masters', el(activeOnly, 0, 'master').fontFamily === 'Merriweather');
check('a page-scoped scheme still records itself', activeOnly.fontScheme === 'modern-studio');

const custom = { id: CUSTOM_FONT_SCHEME_ID, name: 'House', display: 'Oswald', script: 'Chewy', body: 'Lato', meta: 'Lato' };
const customised = applyFontSchemeToProject(base, custom);
check('a custom scheme is carried on the project', customised.customFontScheme?.name === 'House');
check('a custom scheme announces itself', customised.fontScheme === 'custom');
check('a custom scheme applies its families', el(customised, 0, 'name').fontFamily === 'Chewy');

// ── Refitting ───────────────────────────────────────────────────────────────────────────────────────
const big = text({ id: 'big', fontSize: 120, width: 300, height: 200, text: 'A very long headline that will not fit' });
const shrunk = applyFontSchemeToProject(project({ pages: [{ id: 'pg1', name: 'p', elements: [big] }] }), scheme('bold-impact'));
const shrunkEl = shrunk.pages[0].elements[0];
check('an over-wide editorial face is refitted, not clipped', shrunkEl.fontSize < 120, String(shrunkEl.fontSize));
check('the box itself is untouched', shrunkEl.width === 300 && shrunkEl.height === 200 && shrunkEl.x === 40);
check('refit never goes below the floor', shrunkEl.fontSize >= MIN_TYPE_SIZE);

const small = text({ id: 'tiny', fontSize: 9, width: 400, height: 60, text: 'Small print' });
const grown = applyFontSchemeToProject(project({ pages: [{ id: 'pg1', name: 'p', elements: [small] }] }), scheme('swiss-minimal'));
check('refit never enlarges type', grown.pages[0].elements[0].fontSize <= 9);

const scaled = applyFontSchemeToProject(project({ pages: [{ id: 'pg1', name: 'p', elements: [text({ fontSize: 40 })] }] }), scheme('swiss-minimal'), { scaleFactor: 10 });
check('scaleFactor is clamped to the ceiling', scaled.pages[0].elements[0].fontSize <= MAX_TYPE_SIZE);
check('scaleFactor never dips under the floor', scaled.pages[0].elements[0].fontSize >= MIN_TYPE_SIZE);

check('fittedSize never returns a sub-floor size', fittedSize(text({ text: 'x'.repeat(600) }), 'Oswald', 30) >= MIN_TYPE_SIZE);
check(
  'familyForRole maps fixed onto the display face',
  familyForRole(scheme('k3-classroom'), 'fixed') === 'Fredoka'
);

// ── Universal restyle ───────────────────────────────────────────────────────────────────────────────
const source = text({ id: 'src', fontFamily: 'Cinzel', fontSize: 26, fontWeight: '900', color: '#b3121b', letterSpacing: 2 });
const twin = text({ id: 'twin', fontFamily: 'Merriweather', fontSize: 26, fontWeight: 'normal', color: '#161a22' });
const otherRole = text({ id: 'other', fontSize: 12, text: 'Small print' });
const wordArt = text({ id: 'wa', isWordArt: true, color: '#ffcc00', text: 'WOW', fontSize: 40 });
const restyleProject = project({
  pages: [
    { id: 'pg1', name: 'p', elements: [source, twin, otherRole, wordArt] },
    { id: 'pg2', name: 'p2', elements: [text({ id: 'twin2', fontSize: 26, text: 'Another title' })] },
  ],
  masterPage: { elements: [text({ id: 'mtwin', fontSize: 30, text: 'Master title' })], showOnAllPages: true },
});
const restyleBefore = clone(restyleProject);

const fontOnly = applyTextStyleUniversally(restyleProject, source, { mode: 'font-only', scope: 'all' });
const fo = (id) => [...fontOnly.pages.flatMap((p) => p.elements), ...fontOnly.masterPage.elements].find((e) => e.id === id);
check('font-only copies the family', fo('twin').fontFamily === 'Cinzel');
check('font-only keeps the target weight', fo('twin').fontWeight === 'normal');
check('font-only keeps the target colour', fo('twin').color === '#161a22');
check('other roles are untouched', fo('other').fontFamily === 'Merriweather');
check('word art of the same role is included', fo('wa').fontFamily === 'Cinzel');
check('document scope reaches page two', fo('twin2').fontFamily === 'Cinzel');
check('document scope reaches the master', fo('mtwin').fontFamily === 'Cinzel');
check('the input project is not mutated here either', JSON.stringify(restyleProject) === JSON.stringify(restyleBefore));

const full = applyTextStyleUniversally(restyleProject, source, { mode: 'full-style', scope: 'all' });
const fu = (id) => [...full.pages.flatMap((p) => p.elements), ...full.masterPage.elements].find((e) => e.id === id);
check('full-style copies the weight', fu('twin').fontWeight === '900');
check('full-style copies the colour', fu('twin').color === '#b3121b');
check('full-style copies the tracking', fu('twin').letterSpacing === 2);
check('full-style never repaints word art', fu('wa').color === '#ffcc00');
check('full-style keeps word art out of the colour copy only', fu('wa').fontWeight === '900');

const pageOnly = applyTextStyleUniversally(restyleProject, source, { mode: 'font-only', scope: 'active' });
check('a page-scoped restyle skips page two', pageOnly.pages[1].elements[0].fontFamily === 'Merriweather');
check('a page-scoped restyle skips the master', pageOnly.masterPage.elements[0].fontFamily === 'Merriweather');

const lockedTarget = applyTextStyleUniversally(
  project({ pages: [{ id: 'pg1', name: 'p', elements: [source, text({ id: 'l', locked: true, fontSize: 26 })] }] }),
  source,
  { mode: 'font-only', scope: 'all' }
);
check('locked targets are never restyled', lockedTarget.pages[0].elements[1].fontFamily === 'Merriweather');

const explicit = applyTextStyleUniversally(
  project({
    pages: [
      {
        id: 'pg1',
        name: 'p',
        elements: [text({ id: 'a', fontRole: 'meta', fontSize: 40, fontFamily: 'Anton' }), text({ id: 'b', fontRole: 'meta', fontSize: 40 })],
      },
    ],
  }),
  text({ id: 'a', fontRole: 'meta', fontFamily: 'Anton' }),
  { mode: 'font-only', scope: 'all' }
);
check('an explicit role drives the match, not the size', explicit.pages[0].elements[1].fontFamily === 'Anton');

const restyleFit = applyTextStyleUniversally(
  project({ pages: [{ id: 'pg1', name: 'p', elements: [source, text({ id: 'narrow', width: 200, height: 60, fontSize: 30, text: 'A headline that needs the room' })] }] }),
  source,
  { mode: 'full-style', scope: 'all' }
);
check('a universal restyle refits as well', restyleFit.pages[0].elements[1].fontSize < 30);

// ── Report ──────────────────────────────────────────────────────────────────────────────────────────
console.log(`font schemes: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} font-scheme checks failed`);
  process.exit(1);
}
