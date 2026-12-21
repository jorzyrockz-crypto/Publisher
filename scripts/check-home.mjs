/**
 * The Home screen's logic, held to the rules it promises.
 *
 * Home is mostly chrome, and chrome is not worth a check. What *is* worth one is the small amount of
 * logic that decides which templates you see and what document a chip makes, because both are
 * invisible failures: a template filed under no group simply disappears from every filter, and a
 * "3 × 2 tarpapel" whose canvas has the wrong ratio prints as a poster with two blank sheets.
 *
 * The modules are loaded through Vite's own module graph rather than Node's type stripping, because
 * the template catalogue is TypeScript with cross-file type imports, and the bundler is the only
 * thing in this repo that resolves those the way the app does.
 *
 *   npm run check:home
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

const [catalog, blanks, recents, printing, catalogue, featuresModule, polish, projectFile] =
  await Promise.all([
    server.ssrLoadModule('/src/components/home/homeCatalog.ts'),
    server.ssrLoadModule('/src/utils/blankDesign.ts'),
    server.ssrLoadModule('/src/utils/recentDesigns.ts'),
    server.ssrLoadModule('/src/utils/printUtils.ts'),
    server.ssrLoadModule('/src/constants/templates.ts'),
    server.ssrLoadModule('/src/components/home/shortcutCatalog.ts'),
    server.ssrLoadModule('/src/utils/templatePolish.ts'),
    server.ssrLoadModule('/src/utils/projectFile.ts'),
  ]);
await server.close();

const { TEMPLATES } = catalogue;

const {
  TEMPLATE_GROUPS,
  GROUP_COUNTS,
  FORMAT_FILTERS,
  filterTemplates,
  matchesSearch,
  templateFormat,
  templateSizeLabel,
  templateSubtitle,
  templateGroupLabel,
  featuredTemplates,
  groupLabel,
} = catalog;

const {
  buildBlankProject,
  buildTarpapelProject,
  tarpapelPosterSize,
  clampCustomSize,
  TARPAPEL_3X2,
  A4_POSTER,
  LANDSCAPE_BANNER,
  SQUARE_POST,
} = blanks;

const { HOME_SHORTCUTS } = featuresModule;
const { formatEditedAgo } = recents;
const { computeTarpapelMetrics, DEFAULT_PRINT_SETTINGS } = printing;

let fail = 0;
let total = 0;
const ok = (cond, msg, extra = '') => {
  total += 1;
  if (!cond) {
    fail += 1;
    console.log('FAIL', msg, extra);
  }
};

/* 1. every template is reachable through exactly one filter chip */
{
  const seen = new Map();
  for (const tpl of TEMPLATES) {
    const owners = TEMPLATE_GROUPS.filter((group) => group.categories.includes(tpl.category));
    ok(owners.length === 1, `${tpl.id} (${tpl.category}) is in ${owners.length} groups`);
    if (owners.length === 1) seen.set(tpl.id, owners[0].label);
  }
  ok(seen.size === TEMPLATES.length, 'duplicate template ids across groups');

  const sum = TEMPLATE_GROUPS.reduce((total, group) => total + (GROUP_COUNTS[groupLabel(group)] ?? 0), 0);
  ok(sum === TEMPLATES.length, 'group counts do not add up to the catalogue', `${sum} vs ${TEMPLATES.length}`);
  ok(GROUP_COUNTS.All === TEMPLATES.length, 'the All chip count is wrong');
  console.log(`${TEMPLATES.length} templates, ${TEMPLATE_GROUPS.length} groups, none orphaned`);
}

/* 2. every card can say what it is */
{
  for (const tpl of TEMPLATES) {
    const label = templateSizeLabel(tpl);
    ok(typeof label === 'string' && label.trim().length > 0, `${tpl.id} has no size label`);
    ok(!/NaN|undefined/.test(label), `${tpl.id} has a broken size label: ${label}`);
    const subtitle = templateSubtitle(tpl);
    ok(!/undefined|NaN/.test(subtitle), `${tpl.id} has a broken subtitle: ${subtitle}`);
    ok(templateGroupLabel(tpl) !== undefined, `${tpl.id} has no group`);
  }
  const tarpapels = TEMPLATES.filter((t) => t.category === 'Tarpapel');
  ok(
    tarpapels.every((t) => templateSizeLabel(t).includes('Tarpapel')),
    'a tarpapel card does not say Tarpapel'
  );

  // A certificate is a 1056 × 816 sheet, and 1056 × 816 is also letter landscape and also a
  // trifold. The badge has to say what the template calls its sheet, not what shares its
  // measurements — every certificate in the gallery once read "Trifold".
  const certificates = TEMPLATES.filter((t) => t.category === 'Certificate');
  ok(certificates.length > 0, 'the gallery has no certificates');
  const mislabelled = certificates.filter((t) => templateSizeLabel(t) === 'Trifold');
  ok(mislabelled.length === 0, `a certificate is labelled Trifold: ${mislabelled.map((t) => t.id).join(',')}`);
  const byName = TEMPLATES.filter((t) => t.project.pageSizeName === 'certificate');
  ok(
    byName.every((t) => templateSizeLabel(t) === 'Certificate'),
    'a template that names its sheet certificate does not say Certificate'
  );

  // No certificate wears a desktop-publisher extension any more: a project's name is a title, and
  // the save supplies `.spress`. (The rest of the library is a separate cleanup.)
  const extensions = TEMPLATES.filter(
    (t) => t.category === 'Certificate' && /\.(pub|indd|cdr|psd)$/i.test(t.project.name)
  );
  ok(extensions.length === 0, `a certificate name still carries an extension: ${extensions.map((t) => t.project.name).join(',')}`);
}

/* 3. the format filter partitions the library without losing anything */
{
  const counts = { portrait: 0, landscape: 0, tiled: 0 };
  for (const tpl of TEMPLATES) counts[templateFormat(tpl)] += 1;
  const total = counts.portrait + counts.landscape + counts.tiled;
  ok(total === TEMPLATES.length, 'format classification lost templates', JSON.stringify(counts));
  for (const option of FORMAT_FILTERS) {
    const n = filterTemplates({ group: 'All', format: option.id, query: '' }).length;
    const expected = option.id === 'all' ? TEMPLATES.length : counts[option.id];
    ok(n === expected, `format "${option.id}" filters ${n}, expected ${expected}`);
  }
  ok(counts.tiled === TEMPLATES.filter((t) => t.category === 'Tarpapel').length, 'Tiled is not the tarpapel set');
  console.log('formats:', JSON.stringify(counts));
}

/* 4. search finds what a person would type */
{
  const n = (query) => filterTemplates({ group: 'All', format: 'all', query }).length;
  ok(n('tarpapel') === TEMPLATES.filter((t) => /tarpapel/i.test(`${t.name} ${t.description} ${t.category}`)).length,
    '"tarpapel" does not return the tarpapel set');
  ok(n('reading corner') > 0, 'searching "reading corner" (a group name) finds nothing');
  ok(n('a4') > 0, 'searching "a4" finds nothing');
  ok(n('') === TEMPLATES.length, 'an empty query must return everything');
  ok(n('  ') === TEMPLATES.length, 'a whitespace query must return everything');
  ok(n('zzzzz') === 0, 'a nonsense query must return nothing');
  ok(
    TEMPLATES.every((tpl) => matchesSearch(tpl, tpl.name.split(' ')[0])),
    'a template cannot be found by the first word of its own name'
  );

  // Words in any order: "reading a4" is a phrase nobody types in the catalogue's order.
  const both = TEMPLATES.filter((t) => matchesSearch(t, 'reading a4'));
  ok(both.length > 0, 'multi-word search in any order fails');
}

/* 5. group + format compose */
{
  const reading = filterTemplates({ group: 'Reading Corner', format: 'all', query: '' });
  ok(reading.length > 0, 'the Reading Corner chip is empty');
  ok(reading.every((t) => t.category === 'Champs Reading'), 'Reading Corner leaked another category');
  const landscape = filterTemplates({ group: 'Reading Corner', format: 'landscape', query: '' });
  ok(landscape.length <= reading.length, 'adding a format widened the result');
  ok(landscape.every((t) => templateFormat(t) === 'landscape'), 'the format filter leaked');
}

/* 6. blank documents are blank, and the right size */
{
  for (const spec of [A4_POSTER, LANDSCAPE_BANNER, SQUARE_POST]) {
    const project = buildBlankProject(spec);
    ok(project.pages.length === 1, `${spec.name} is not one page`);
    const page = project.pages[0];
    ok(page.elements.length === 0, `${spec.name} starts with elements on it`);
    ok(page.width === spec.width && page.height === spec.height, `${spec.name} is the wrong size`);
    ok(page.orientation === (spec.width > spec.height ? 'landscape' : 'portrait'), `${spec.name} is the wrong way up`);
    ok(page.margins.top > 0 && page.margins.left > 0, `${spec.name} has no margins`);
    ok(project.colorScheme === 'office', `${spec.name} has no colour scheme`);
    ok(!/undefined/.test(project.name), `${spec.name} has a broken name`);
  }
  const big = buildBlankProject({ name: 'x', width: 3000, height: 2000, pageSizeName: 'custom' });
  ok(big.pages[0].margins.top >= 40, 'a large sheet must not keep a letter-sized margin');
}

/* 7. a tarpapel canvas is the assembled poster, not one sheet */
{
  const stub = buildBlankProject(A4_POSTER).pages[0];
  const metrics = computeTarpapelMetrics(stub, {
    ...DEFAULT_PRINT_SETTINGS,
    printMode: 'tarpapel',
    paperSize: 'a4',
    sheetOrientation: 'landscape',
    tarpapelCols: TARPAPEL_3X2.cols,
    tarpapelRows: TARPAPEL_3X2.rows,
  });
  const expectedRatio = metrics.totalPosterWIn / metrics.totalPosterHIn;
  const size = tarpapelPosterSize(DEFAULT_PRINT_SETTINGS, TARPAPEL_3X2.cols, TARPAPEL_3X2.rows);
  const actualRatio = size.width / size.height;
  ok(Math.abs(actualRatio - expectedRatio) < 0.01, 'the tarpapel canvas is not the poster ratio', `${actualRatio.toFixed(3)} vs ${expectedRatio.toFixed(3)}`);
  ok(size.width <= 3600, 'the tarpapel canvas is wider than the cap', String(size.width));
  ok(expectedRatio > 2 && expectedRatio < 2.4, 'three A4-landscape sheets across two down is not ~2.2:1', expectedRatio.toFixed(3));

  const spec = buildTarpapelProject(DEFAULT_PRINT_SETTINGS);
  ok(spec.pageSizeName === 'tarpapel-3x2', 'the tarpapel document does not name its grid');
  const project = buildBlankProject(spec);
  ok(project.pages[0].width === size.width && project.pages[0].height === size.height, 'the tarpapel page is not the poster');
  const marginShare = project.pages[0].margins.top / Math.min(size.width, size.height);
  ok(marginShare > 0.05, 'the tarpapel margin does not clear a glue strip', marginShare.toFixed(3));
  ok(TARPAPEL_3X2.settings.tarpapelCols === 3 && TARPAPEL_3X2.settings.tarpapelRows === 2, 'the 3×2 print setup is not 3×2');
}

/* 8. custom sizes are clamped to something the canvas can draw */
{
  ok(clampCustomSize(10, 10).width === 200, 'a tiny custom size was not raised');
  ok(clampCustomSize(99999, 99999).width === 4000, 'a huge custom size was not capped');
  ok(clampCustomSize(1200.6, 400.4).width === 1201, 'a custom size was not rounded');
  ok(clampCustomSize(NaN, 500).width === 200, 'a NaN width was not handled');
}

/* 9. "last edited" reads like a person wrote it */
{
  const now = Date.UTC(2026, 10, 26, 12, 0, 0);
  ok(formatEditedAgo(now - 10_000, now) === 'just now', 'seconds did not read as just now');
  ok(formatEditedAgo(now - 60_000, now) === '1 min ago', 'one minute is not "1 min ago"');
  ok(formatEditedAgo(now - 3 * 3_600_000, now) === '3 hr ago', 'hours are wrong');
  ok(!/NaN|Invalid/.test(formatEditedAgo(0, now)), 'an old timestamp produced Invalid Date');
}

/* 10. the six hero cards promise a destination that exists */
{
  ok(HOME_SHORTCUTS.length === 6, 'the hero does not show six shortcuts', String(HOME_SHORTCUTS.length));
  ok(new Set(HOME_SHORTCUTS.map((s) => s.id)).size === HOME_SHORTCUTS.length, 'two shortcuts share an id');
  ok(
    new Set(HOME_SHORTCUTS.map((s) => s.tone)).size === HOME_SHORTCUTS.length,
    'two shortcuts share a pastel, so the row repeats a colour'
  );

  const tones = ['violet', 'amber', 'teal', 'rose', 'sky', 'slate'];
  for (const shortcut of HOME_SHORTCUTS) {
    const where = shortcut.id;

    ok(tones.includes(shortcut.tone), `${where}: wears a tone the stylesheet does not define`, shortcut.tone);
    ok(shortcut.title.trim().length > 0, `${where}: the card has no title`);
    ok(!/[.,;:]$/.test(shortcut.title), `${where}: the title ends in punctuation`, shortcut.title);

    // Two lines of 11px and 10px in a 200px card, beside a 48px object: past
    // ~22 characters the subtitle truncates and the row stops reading as a set.
    ok(shortcut.subtitle.length <= 22, `${where}: the subtitle will truncate`, shortcut.subtitle);

    // Relative to the project path, not the domain root: the site is served from /<repo>/ on GitHub Pages and a
    // leading slash 404s there. `check:pages` holds the general rule; this one holds the naming convention.
    ok(/^\.\/home\/mini-[a-z-]+\.webp$/.test(shortcut.art), `${where}: the artwork is not a ./home webp`, shortcut.art);
    const file = `public${shortcut.art.replace(/^\./, '')}`;
    ok(existsSync(file), `${where}: the artwork is missing from public/`, file);
    if (existsSync(file)) {
      const kb = statSync(file).size / 1024;
      ok(kb > 2, `${where}: the artwork looks empty`, `${kb.toFixed(1)} kB`);
      ok(kb < 40, `${where}: the artwork is too heavy for a 44px icon`, `${kb.toFixed(1)} kB`);
    }
    ok(shortcut.width > 0 && shortcut.height > 0, `${where}: the artwork has no intrinsic size`);

    const { action } = shortcut;
    if (action.kind === 'template') {
      const found = filterTemplates({
        group: action.group,
        format: action.format ?? 'all',
        query: action.query ?? '',
      });
      ok(found.length > 0, `${where}: opens a search that finds nothing`, `${action.group} / ${action.query ?? ''}`);
    } else if (action.kind === 'tarpapel') {
      const doc = buildBlankProject(buildTarpapelProject(DEFAULT_PRINT_SETTINGS));
      ok(doc.pages[0].width > doc.pages[0].height, `${where}: does not open a tarpapel`);
    } else if (action.kind === 'blank') {
      ok(['a4', 'square'].includes(action.spec), `${where}: unknown blank size`, action.spec);
    } else {
      ok(false, `${where}: the card has no action`);
    }
  }
}

/* 11. the hero veil is a fill, not a keyline, and it tints instead of hiding */
{
  const { polishProject } = polish;
  let veils = 0;
  let keyed = null;
  let opaque = null;
  let sizeless = null;
  let belowHero = 0;

  for (const template of TEMPLATES) {
    const polished = polishProject(JSON.parse(JSON.stringify(template.project)), template.category);
    for (const page of polished.pages) {
      const heroZ = Math.min(
        ...page.elements.filter((el) => String(el.id).startsWith('tpl-art-')).map((el) => el.zIndex)
      );
      for (const element of page.elements) {
        if (element.name !== 'Hero veil') continue;
        veils += 1;
        // A keyline on a full-page shape draws a border around the sheet, and a shape that has to
        // subtract an absent stroke width renders as a NaN rect — the veil is a fill, so it says so.
        if (element.strokeWidth !== 0) keyed = keyed ?? `${template.id}: strokeWidth ${element.strokeWidth}`;
        // The veil exists to lift type off a photograph. Much past a third of the page colour and it
        // stops being a tint: the ~30 hero templates read as a solid panel with art ghosting behind.
        if (!(element.opacity > 0.15 && element.opacity <= 0.3)) opaque = opaque ?? `${template.id}: ${element.opacity}`;
        if (!(element.width > 0) || !(element.height > 0)) sizeless = sizeless ?? template.id;
        if (Number.isFinite(heroZ) && element.zIndex > heroZ) belowHero += 1;
      }
    }
  }

  ok(veils > 0, 'no template gains a hero veil, so nothing keeps type off the artwork');
  ok(keyed === null, 'a hero veil carries a keyline instead of being a pure fill', keyed ?? '');
  ok(opaque === null, 'a hero veil is heavy enough to hide the photograph it sits on', opaque ?? '');
  ok(sizeless === null, 'a hero veil has no positive width and height', sizeless ?? '');
  ok(belowHero === veils, 'a hero veil does not sit over the photograph it exists to tint', `${belowHero}/${veils}`);
}

/* 12. a save writes `.spress`, and an old `.pub` still opens */
{
  const { projectBaseName, projectFileName, PROJECT_FILE_ACCEPT } = projectFile;
  ok(projectFileName('Honor Roll.pub') === 'Honor Roll.spress', 'a template name saved as .pub');
  ok(projectFileName('Honor Roll') === 'Honor Roll.spress', 'a bare title did not gain .spress');
  ok(projectFileName('Honor Roll.spress') === 'Honor Roll.spress', 're-saving stacked a second extension');
  ok(projectBaseName('Honor Roll.spress') === 'Honor Roll', 'a saved name did not read back as a title');
  ok(PROJECT_FILE_ACCEPT.split(',').includes('.pub'), 'the picker dropped the old .pub files');
  ok(PROJECT_FILE_ACCEPT.split(',').includes('.spress'), 'the picker does not offer the current extension');
  ok(!PROJECT_FILE_ACCEPT.split(',').some((ext) => ext === '.doc' || ext === '.docx'), 'the picker takes office files it cannot read');
}

/* 13. the glass degrades instead of disappearing */
{
  const css = readFileSync('src/index.css', 'utf8');

  // Frost is decoration; readable chrome is not. Both escape hatches have to be
  // in the stylesheet, not remembered for later.
  ok(
    css.includes('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))'),
    'the glass has no opaque fallback for engines without backdrop-filter'
  );
  ok(
    css.includes('@media (prefers-reduced-transparency: reduce)'),
    'the glass ignores prefers-reduced-transparency'
  );
  ok(
    css.includes('-webkit-backdrop-filter: blur(var(--sp-glass-blur))'),
    'the glass is missing its -webkit- prefix (Safari)'
  );

  // The two alphas are the point at which labels clear 4.5:1 over the blooms.
  // Raising the transparency past them is a contrast bug, not a style choice.
  ok(/--sp-glass: color-mix\(in srgb, var\(--sp-surface\) (6[5-9]|7[0-5])%/.test(css),
    'the light glass alpha left its contrast budget');
  ok(/--sp-glass-strong: color-mix\(in srgb, var\(--sp-surface\) (7[6-9]|8[0-9])%/.test(css),
    'the strong light glass alpha left its contrast budget');
}


/* 8. the release banner: the news gets the hero, and reuses what already exists to do it */
{
  const hero = readFileSync('src/components/home/HomeHero.tsx', 'utf8');
  const banner = readFileSync('src/components/home/HomeWhatsNewBanner.tsx', 'utf8');
  const panel = readFileSync('src/components/statusbar/WhatsNewPanel.tsx', 'utf8');
  const css = readFileSync('src/index.css', 'utf8');

  ok(hero.includes('<HomeWhatsNewBanner />'), 'the release banner is not mounted in the hero');
  ok(
    hero.indexOf('<HomeWhatsNewBanner />') < hero.indexOf('What will you design today?'),
    'the banner has to sit above the question — news below the fold is not news'
  );

  const homeScreen = readFileSync('src/components/home/HomeScreen.tsx', 'utf8');
  ok(
    /useState<HomeViewMode>\('designs'\)/.test(homeScreen) &&
      /role="tablist"/.test(hero) &&
      /Your designs/.test(hero) &&
      /Templates/.test(hero) &&
      /<HomeDesignsPanel/.test(homeScreen),
    'Home must default to Your designs and provide an accessible Your designs / Templates toggle'
  );

  /*
   * The art is the release's own group banner. A second hand-made illustration is exactly the thing that goes stale
   * the first time the notes are rewritten, and it would be new bytes on the wire for no new meaning.
   *
   * The filename is read from the release rather than pinned here: it changes every release, and pinning it meant the
   * next release failed this check for the right reason with the wrong message — leaving whoever bumped the release
   * to work out that the gate wanted a *new* filename in it rather than the old one.
   */
  const currentArt = (() => {
    const source = readFileSync('src/constants/whatsNewRelease.ts', 'utf8');
    const listAt = source.indexOf('export const CURRENT_RELEASE');
    const groupStart = source.lastIndexOf('const GROUPS_', listAt);
    if (groupStart === -1) return null;
    const block = source.slice(groupStart, listAt);
    // Support inline `const GROUPS_...: WhatsNewGroup[] = [{ ... image: '...' }]`
    const inline = /image:\s*'\.\/whats-new\/([^']+)'/.exec(block);
    if (inline) return inline[1];
    // Support reference list `const GROUPS_... = [GROUP_FIRST, ...]`
    const list = /const (GROUPS_[A-Z0-9_]+) = \[([^\]]*)\]/.exec(block);
    if (!list) return null;
    const firstName = list[2].split(',')[0].trim();
    return (
      new RegExp(`const ${firstName}: WhatsNewGroup = \\{[\\s\\S]*?image: '\\./whats-new/([^']+)'`).exec(source)?.[1] ??
      null
    );
  })();
  const bannerSrc = /src="([^"]+)"/.exec(banner)?.[1] ?? '';
  ok(
    Boolean(currentArt) && bannerSrc === `./whats-new/${currentArt}`,
    `the banner must use the release art that already ships — ${bannerSrc || '(none)'} vs ./whats-new/${currentArt ?? '(none found)'}`
  );
  // Built with `RegExp` because the release's filename has to be *interpolated*: written inside a literal, `${…}` is
  // just those characters, and the lookahead then rejects every asset whose name is not the word `features-clay`.
  const otherAsset = new RegExp(`whats-new/(?!${(currentArt ?? 'features-clay').replace(/\./g, '\\.')})`);
  ok(
    !otherAsset.test(banner.replace(/src=\{[^}]*\}/g, '')),
    'the banner references a second image asset'
  );
  ok(
    /loading="lazy"/.test(banner) && /decoding="async"/.test(banner),
    'a hero image on the first screen still has to opt out of blocking the paint'
  );
  ok(
    /alt=""/.test(banner) && /aria-hidden="true"/.test(banner),
    'the art is decorative: the headline already says what the banner is'
  );

  // One gesture, one key. A banner with its own "seen" flag is how a dot ends up outliving the reading.
  ok(banner.includes('markReleaseSeen'), 'opening the notes from the banner must mark the release read');
  ok(
    !/localStorage\.setItem\(\s*['"]studiopress\.seenRelease/.test(banner),
    'the banner must not write the seen key itself — that is the shared helper’s job'
  );
  ok(
    /sessionStorage/.test(banner) && !/localStorage\.setItem\([^)]*ReleaseDismissed/.test(banner),
    'hiding the banner is a session decision, not a saved preference'
  );

  // The copy that would otherwise be permanent debt: the notes are a lazy chunk, and Home is the entry bundle.
  ok(
    /lazy\(\(\) =>\s*\n?\s*import\('\.\.\/statusbar\/WhatsNewPanel'\)/.test(banner),
    'the notes must stay a lazy chunk — Home is in the entry bundle (see check:perf)'
  );
  ok(
    !banner.includes('whatsNewRelease'),
    'the banner must not import the release copy into the entry bundle'
  );

  // One card, two anchors. The chip on the bottom edge opens upward; the banner opens downward.
  ok(/drop\?: 'up' \| 'down'/.test(panel), 'the notes card gained no way to be anchored from below');
  // The upward bug: `top` is the card's top edge in *both* directions, so an upward card must subtract its own
  // height. Putting `rect.top` there hung a 250 px card downward from above the trigger, mostly off screen —
  // which is exactly the "clipped at the bottom" report.
  ok(
    /rect\.top - 6 \* scale - height/.test(panel),
    'the upward card does not subtract its own height, so it hangs downward off screen'
  );
  ok(
    /drop === 'down' \|\| above < margin \? rect\.bottom/.test(panel),
    'the notes open in the wrong direction from the banner'
  );
  ok(
    /offsetHeight \?\? 0/.test(panel),
    'the card assumes a height instead of measuring one'
  );
  ok(/drop = 'up'/.test(panel), 'the status bar must keep opening upward by default');

  // The ground and the scrim, in both themes: the headline sits on a photograph.
  ok(css.includes('.home-release {'), 'the banner has no ground of its own');
  ok(css.includes('.home-release-scrim'), 'the banner has no scrim, so the headline sits on raw art');
  ok(/html\.dark \.home-release-scrim/.test(css), 'the scrim has no dark variant');
}


/* 9. the app asks its own questions: no browser dialog, and no popover inside a clip */

{
  // `window.alert` / `window.confirm` are the one part of this app that is not the app: a system sheet headed
  // with the site's domain, unstyleable, and announced without context. One card in `NotifyProvider` answers
  // everything. Holding src/ to zero is what stops one creeping back in for "just this one message".
  const walk = (dir) => {
    const out = [];
    for (const entry of readdirSync(dir)) {
      const full = `${dir}/${entry}`;
      if (statSync(full).isDirectory()) out.push(...walk(full));
      else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
    }
    return out;
  };
  const offenders = walk('src').filter((file) => {
    const source = readFileSync(file, 'utf8')
      // Comments explain the history, and explaining a browser dialog is not calling one.
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    return /\bwindow\.(alert|confirm|prompt)\s*\(/.test(source);
  });
  ok(offenders.length === 0, 'a browser dialog is still being used', offenders.join(', '));

  // The clipped update panel: a popover must not live inside an `overflow` container. This is a rule with a
  // comment in two places (`popoverTokens`, `index.css`), so it is worth a check rather than a third comment.
  const banner = readFileSync('src/components/home/HomeWhatsNewBanner.tsx', 'utf8');
  ok(
    !/className="[^"]*overflow-hidden[^"]*"/.test(banner.split('\n').slice(0, 120).join('\n')),
    'the release banner clips its own corners again, which also clipped the notes'
  );
  ok(
    /rounded-\[var\(--radius-feature\)\]/.test(banner),
    'the banner art lost its rounded corners along with the overflow clip'
  );

  // Paint order, which the clip fix exposed: nested inside the banner the card inherited the banner's stacking
  // context, and template cards later in the DOM painted straight over it. A popover has to leave the tree.
  const panel = readFileSync('src/components/statusbar/WhatsNewPanel.tsx', 'utf8');
  ok(/createPortal\(/.test(panel), 'the notes are rendered in place, so an ancestor can still paint over them');
  ok(/document\.body\s*\n?\s*\);/.test(panel), 'the notes portal somewhere other than the body');
  ok(/className=\{`fixed /.test(panel), 'the notes are not positioned out of the layout flow');
  ok(/anchorRef: React\.RefObject<HTMLElement \| null>/.test(panel), 'the portalled card cannot know its anchor');
  ok(
    // The same listener, now with options — the assertion is about the capture *phase*, not the argument form,
    // and it broke when the listener gained `{ capture: true, passive: true }` to stop re-placing on every event.
    /addEventListener\('scroll', place, (true|\{ capture: true[^}]*\})\)/.test(panel),
    'the card must follow an inner scroll container, not only the window'
  );
  ok(
    /<WhatsNewPanel onClose=\{\(\) => setOpen\(false\)\} anchorRef=\{rootRef\} \/>/.test(
      readFileSync('src/components/statusbar/WhatsNewChip.tsx', 'utf8')
    ),
    'the status-bar chip does not pass its anchor'
  );
  ok(
    /anchorRef=\{triggerRef\}/.test(banner),
    'the Home banner does not pass its anchor'
  );

  const provider = readFileSync('src/components/common/NotifyProvider.tsx', 'utf8');
  ok(provider.includes('role="alertdialog"'), 'the notification is not an alertdialog');
  ok(provider.includes('aria-modal="true"'), 'the notification does not trap the page behind it');
  ok(/aria-describedby/.test(provider), 'the notification title is not backed by a description');
  ok(/document\.addEventListener\('keydown'/.test(provider), 'the notification has no keyboard handling');
  ok(
    /destructive \|\| current\.tone === 'question' \? cancelRef\.current/.test(provider),
    'focus must land on Cancel for a question, not on the destructive button'
  );
  ok(/previous\?\.focus\?\.\(\)/.test(provider), 'focus is not given back when the card closes');
  ok(
    /prefers-reduced-motion: reduce[\s\S]{0,220}sp-notify-card/.test(readFileSync('src/index.css', 'utf8')),
    'the notification ignores reduced motion'
  );

  // The reported "I cannot close it": the question was drawn at z-[80] while the dialog asking it sits at
  // z-[120], so the card was behind the dialog and the ✕ looked dead. The notification is always topmost.
  const notifyZ = Number(/fixed inset-0 z-\[(\d+)\]/.exec(provider)?.[1] ?? 0);
  ok(notifyZ > 120, 'the notification stacks below the dialog that raises it', `z-[${notifyZ}]`);
  const modalZs = walk('src/components/modals')
    .map((file) => readFileSync(file, 'utf8').match(/fixed inset-0[^"]*z-\[(\d+)\]/))
    .filter(Boolean)
    .map((match) => Number(match[1]));
  ok(
    modalZs.every((z) => z < notifyZ),
    'a dialog sits above the notification it raises',
    `modal z: ${modalZs.join(', ')}`
  );

  const app = readFileSync('src/App.tsx', 'utf8');
  ok(/<NotifyProvider>[\s\S]*<AppContent \/>/.test(app), 'the provider does not wrap the app');
}

/* 9. the school-first arrangement
 *
 * This is the audit, written down as assertions. The order of the catalogue is Home's front page, and it is
 * the kind of thing that drifts: someone adds a template, someone re-shuffles a spread literal, and the first
 * screen quietly becomes commercial design work again. Each assertion below is one of the decisions the audit
 * made, and failing one means the decision was undone, not that the test is fussy.
 */
{
  const GROUP_ORDER = TEMPLATE_GROUPS.map(groupLabel);
  const SCHOOL_GROUPS = [
    'Certificates',
    'Programs',
    ...(TEMPLATES.some((tpl) => tpl.category === 'Tarpapel') ? ['Tarpapel Posters'] : []),
    'Reading Corner',
    'Posters & Flyers',
  ];
  ok(
    SCHOOL_GROUPS.every((label, i) => GROUP_ORDER[i] === label),
    'the school groups lead the filter bar, in order of how often they are needed',
    GROUP_ORDER.slice(0, 7).join(' · ')
  );
  ok(
    GROUP_ORDER[GROUP_ORDER.length - 1] === 'Blank',
    'blank stays at the end, as the exit',
    GROUP_ORDER[GROUP_ORDER.length - 1]
  );

  /* The catalogue's own head — the cards Home prints — is school work, not the commercial designs that
   * happened to be written first. */
  const head = TEMPLATES.slice(0, 13);
  const SCHOOL = new Set(['Certificate', 'Program', 'Tarpapel', 'Champs Reading', 'Poster', 'Flyer']);
  ok(
    head.every((tpl) => SCHOOL.has(tpl.category)),
    'the head of the catalogue is school work — brochures, business cards and menus are not on the first screen',
    head.filter((tpl) => !SCHOOL.has(tpl.category)).map((tpl) => `${tpl.name} (${tpl.category})`).join(', ')
  );
  ok(
    head[0].category === 'Certificate',
    'the catalogue opens on certificates — the sheet a school is asked for most',
    head[0]?.name
  );

  /* The spread: every kind of school work on the first screen, no category taking it over. */
  const featured = featuredTemplates(13);
  ok(featured.length === 13, 'Home prints thirteen cards', String(featured.length));
  const perCategory = featured.reduce((acc, tpl) => ({ ...acc, [tpl.category]: (acc[tpl.category] ?? 0) + 1 }), {});
  ok(
    Object.values(perCategory).every((n) => n <= 2),
    'no single category takes more than two of the thirteen',
    JSON.stringify(perCategory)
  );
  ok(
    new Set(featured.map((tpl) => tpl.category)).size >= 5,
    'the first screen spans at least five kinds of school work',
    `${new Set(featured.map((tpl) => tpl.category)).size} categories`
  );

  /* Nothing was dropped to achieve any of it. */
  ok(
    TEMPLATES.some((tpl) => tpl.category === 'Certificate') && TEMPLATES.some((tpl) => tpl.category === 'Menu'),
    'the commercial categories are still in the catalogue, just not in front'
  );
  ok(
    TEMPLATES.filter((tpl) => tpl.id.startsWith('theme-')).length > 0,
    'the theme-linked starters are still assembled into the catalogue'
  );
}

console.log(`${total} assertions`);
console.log(fail === 0 ? 'ALL CHECKS PASSED' : `${fail} FAILURES`);
process.exitCode = fail === 0 ? 0 : 1;
