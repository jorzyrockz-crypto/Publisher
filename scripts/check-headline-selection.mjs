/**
 * Regression checks for semantic headline selection.
 *
 * Run with: node scripts/check-headline-selection.mjs
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const { enhanceProject } = await server.ssrLoadModule('/src/utils/templateEnhance.ts');
  const { placeArtwork } = await server.ssrLoadModule('/src/utils/templatePolish.ts');
  const { composeEditorial } = await server.ssrLoadModule('/src/utils/editorialComposition.ts');
  const makeText = (id, text, fontSize, extra = {}) => ({
    id,
    type: 'text',
    x: 80,
    y: extra.y ?? 120,
    width: 880,
    height: 90,
    rotation: 0,
    zIndex: 5,
    text,
    fontFamily: 'Plus Jakarta Sans',
    fontSize,
    fontWeight: extra.fontWeight ?? 'bold',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#172033',
    textAlign: 'center',
    verticalAlign: 'middle',
    columns: 1,
    columnGap: 0,
    lineHeight: 1.2,
    padding: 0,
    ...extra,
  });
  const makeProject = (elements) => ({
    id: 'headline-regression',
    name: 'Headline regression',
    pages: [{
      id: 'headline-page',
      width: 1056,
      height: 816,
      orientation: 'landscape',
      backgroundColor: '#ffffff',
      elements,
    }],
  });
  const checks = [];
  const check = (name, condition, detail = '') => {
    checks.push({ name, condition, detail });
  };

  const explicit = enhanceProject(makeProject([
    makeText('recipient-name', 'Alexandria Maria Guadalupe', 58),
    makeText('quote-copy', 'A long inspirational quotation that should never become the headline.', 50),
    makeText('poster-title', 'READING MONTH 2026', 36, { y: 60 }),
    makeText('event-date', 'November 2026', 18, { y: 700 }),
  ]), 'Poster').project.pages[0].elements;
  const byId = new Map(explicit.map((el) => [el.id, el]));
  check('explicit title receives the headline treatment', byId.get('poster-title')?.isWordArt === true);
  check('large recipient name is not mistaken for the title', byId.get('recipient-name')?.isWordArt !== true);
  check('large quotation is not mistaken for the title', byId.get('quote-copy')?.isWordArt !== true);

  const inferred = enhanceProject(makeProject([
    makeText('long-description', 'This is a long explanatory paragraph that should remain ordinary body copy.', 48),
    makeText('short-display', 'WELCOME', 34, { y: 70 }),
    makeText('small-label', 'OFFICIAL SCHOOL EVENT', 12, { y: 30 }),
  ]), 'Poster').project.pages[0].elements;
  const inferredById = new Map(inferred.map((el) => [el.id, el]));
  check('concise display text wins over a large paragraph', inferredById.get('short-display')?.isWordArt === true);
  check('small meta label is not styled as the headline', inferredById.get('small-label')?.isWordArt !== true);

  const formal = enhanceProject(makeProject([
    makeText('report-title', 'SCHOOL ACCOMPLISHMENT REPORT', 44, { y: 60 }),
    makeText('report-subtitle', 'School Year 2026–2027', 18, { y: 150 }),
  ]), 'Narrative Report').project.pages[0].elements;
  const formalById = new Map(formal.map((el) => [el.id, el]));
  check('formal report titles keep clean typography by default', formalById.get('report-title')?.isWordArt !== true);

  const certificate = enhanceProject(makeProject([
    makeText('certificate-title', 'CERTIFICATE OF RECOGNITION', 48, { y: 60 }),
    makeText('certificate-name', 'Alexandra Mae Santos', 52, { y: 180 }),
  ]), 'Certificate').project.pages[0].elements;
  const certificateById = new Map(certificate.map((el) => [el.id, el]));
  check('certificate titles do not receive automatic WordArt', certificateById.get('certificate-title')?.isWordArt !== true);
  check('certificate recipient names do not receive automatic WordArt', certificateById.get('certificate-name')?.isWordArt !== true);

  const authored = enhanceProject(makeProject([
    makeText('authored-title', 'SCHOOL READING FESTIVAL', 42, {
      y: 60,
      isWordArt: true,
      wordArtStyle: 'trophy-gold',
    }),
  ]), 'Narrative Report').project.pages[0].elements;
  check('authored WordArt is preserved in formal categories', authored[0]?.isWordArt === true && authored[0]?.wordArtStyle === 'trophy-gold');

  const composed = composeEditorial({
    id: 'editorial-headline-page',
    name: 'Reading Festival Flyer',
    width: 816,
    height: 1056,
    backgroundColor: '#ffffff',
    elements: [
      makeText('recipient-name', 'Alexandria Maria Guadalupe', 62, { y: 260 }),
      makeText('quote-copy', 'A long inspirational quotation that should not become the composition title.', 54, { y: 420 }),
      makeText('poster-title', 'READING FESTIVAL', 36, { y: 80 }),
      makeText('event-date', 'November 2026', 18, { y: 900 }),
    ],
  }, 'Flyer', 'reading festival');
  const composedTitle = composed?.elements.find((el) => el.id === 'cmp-title-editorial-headline-page');
  check('editorial composition uses the semantic title instead of the largest name or quote', composedTitle?.type === 'text' && composedTitle.text === 'READING FESTIVAL');

  const longCopy = composeEditorial({
    id: 'long-copy-page',
    name: 'Long Copy Flyer',
    width: 816,
    height: 1056,
    backgroundColor: '#ffffff',
    elements: [
      makeText('flyer-title', 'COMMUNITY READING DAY', 44, { y: 60 }),
      makeText('flyer-description', 'A'.repeat(500), 20, { y: 300 }),
    ],
  }, 'Flyer', 'community reading');
  check('editorial composition declines rather than truncating long copy', longCopy === null);

  // A real flyer headline, long enough to overflow the three-line budget even after the fitter
  // walks down to its minimum size. The previous fixture was 'M'.repeat(80): at the 24 pt minimum
  // on an 816-wide page that wraps into exactly three lines, so it could never exceed the budget
  // and the assertion was unsatisfiable by any correct implementation.
  const overlongHeadline = composeEditorial({
    id: 'overlong-headline-page',
    name: 'Overlong Headline Flyer',
    width: 816,
    height: 1056,
    backgroundColor: '#ffffff',
    elements: [
      makeText('flyer-title', 'MIDWEEK MUSIC WORKSHOP, MASTERCLASSES AND COMMUNITY AWARDS EVENING FOR EVERY FAMILY IN THE REGION', 44, { y: 60 }),
      makeText('flyer-description', 'A short supporting description for the event.', 18, { y: 300 }),
    ],
  }, 'Flyer', 'community reading');
  check('editorial composition declines a headline that exceeds its line budget at minimum size', overlongHeadline === null);

  // Same length, two different glyph widths. The advance table treats wide glyphs (m, w, W, @)
  // as 0.88 em and narrow ones (i, l, 1) as 0.30 em; the pair below sits either side of the
  // three-line boundary, so a table that ignored glyph width would pass or fail both together.
  const wrapCount = (title, width) => composeEditorial({
    id: 'cap-probe-page',
    name: 'Cap Probe Flyer',
    width,
    height: 1056,
    backgroundColor: '#ffffff',
    elements: [
      makeText('flyer-title', title, 44, { y: 60 }),
      makeText('flyer-description', 'A short supporting description.', 18, { y: 300 }),
    ],
  }, 'Flyer', 'community reading');
  const wideTitle = 'W'.repeat(80);
  const narrowerTitle = 'W'.repeat(95);
  check(
    'wide-glyph advance cap keeps an 80-wide-glyph headline inside its line budget',
    wrapCount(wideTitle, 816) !== null,
  );
  check(
    'the same glyph run declines once it passes the line budget',
    wrapCount(narrowerTitle, 816) === null,
  );

  const crampedCopy = composeEditorial({
    id: 'cramped-copy-page',
    name: 'Cramped Copy Flyer',
    width: 320,
    height: 400,
    backgroundColor: '#ffffff',
    elements: [
      makeText('flyer-title', 'COMMUNITY READING DAY', 24, { y: 30 }),
      makeText('flyer-description', 'Community reading activities for every learner. '.repeat(8).trim(), 12, { y: 120 }),
      makeText('event-contact', 'Contact: reading@example.com', 10, { y: 350 }),
    ],
  }, 'Flyer', 'community reading');
  check('editorial composition declines when body copy cannot fit above its footer', crampedCopy === null);

  // Body copy that cannot fit above the footer without dropping below the legible minimum size
  // must decline. 400 wide glyphs at 10 pt needs 241 px of a 240 px panel, so the only way the old
  // code could compose this page was by shrinking the body to 9 pt.
  const makeBodyFlyer = (body) => composeEditorial({
    id: 'wide-glyph-body-page',
    name: 'Wide Glyph Body Flyer',
    width: 320,
    height: 600,
    backgroundColor: '#ffffff',
    elements: [
      makeText('flyer-title', 'READING DAY', 24, { y: 60 }),
      makeText('flyer-description', body, 12, { y: 180 }),
    ],
  }, 'Flyer', 'reading day');

  const wideGlyphBody = makeBodyFlyer('W'.repeat(400));
  check('editorial composition declines body copy that would need to shrink below the legible minimum', wideGlyphBody === null);

  // Enough copy to be classified as body rather than an eyebrow, and to need the fitter to walk
  // down to its floor - but not so much that it must break the floor.
  const shortBody = makeBodyFlyer('Community reading activities for every learner. '.repeat(3).trim());
  check('editorial composition still composes body copy that fits at a legible size', shortBody !== null);
  if (shortBody) {
    const bodyEl = shortBody.elements.find((el) => el.id === 'cmp-body-wide-glyph-body-page');
    check(
      'composed body copy is never smaller than the 10 pt minimum',
      bodyEl !== undefined && bodyEl.fontSize >= 10,
      bodyEl ? `body at ${bodyEl.fontSize} pt` : 'no body element',
    );
  }

  const longEyebrow = composeEditorial({
    id: 'long-eyebrow-page',
    name: 'Long Eyebrow Flyer',
    width: 320,
    height: 480,
    backgroundColor: '#ffffff',
    elements: [
      makeText('flyer-title', 'READING DAY', 24, { y: 100 }),
      makeText('eyebrow-label', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ ABCDEFGHIJKLMNOPQRSTUVWXYZ', 12, { y: 30 }),
      makeText('flyer-description', 'Join us for a day of stories and reading activities.', 12, { y: 180 }),
    ],
  }, 'Flyer', 'reading day');
  check('editorial composition declines an eyebrow that cannot fit on one readable line', longEyebrow === null);

  const longFooter = composeEditorial({
    id: 'long-footer-page',
    name: 'Long Footer Flyer',
    width: 320,
    height: 480,
    backgroundColor: '#ffffff',
    elements: [
      makeText('flyer-title', 'READING DAY', 24, { y: 100 }),
      makeText('flyer-description', 'Join us for a day of stories and reading activities.', 12, { y: 180 }),
      makeText('event-contact', 'Contact: verylongcontactaddress@example.com or visit www.communityreading.example', 10, { y: 420 }),
    ],
  }, 'Flyer', 'reading day');
  check('editorial composition declines a footer that cannot fit on one readable line', longFooter === null);

  const formalPage = {
    id: 'formal-artwork-page',
    name: 'Formal page',
    width: 1056,
    height: 816,
    backgroundColor: '#ffffff',
    elements: [
      makeText('formal-page-title', 'CERTIFICATE OF RECOGNITION', 48),
      makeText('formal-page-copy', 'Presented in recognition of outstanding achievement.', 20, { y: 260 }),
    ],
  };
  for (const category of ['Certificate', 'Narrative Report']) {
    const placed = placeArtwork(formalPage, category, {
      artwork: 0, heroes: 0, snappedToMargins: 0, snappedToGrid: 0,
      rhythm: 0, contrast: 0, lightened: 0, tidied: 0, composed: 0, keptOriginal: 0,
    });
    check(`${category} pages do not receive an automatic full-page hero`, !placed.some((el) => el.id.startsWith('tpl-art-')));
  }

  const failures = checks.filter((item) => !item.condition);
  for (const item of checks) {
    console.log(`${item.condition ? 'PASS' : 'FAIL'} ${item.name}${item.detail ? ` — ${item.detail}` : ''}`);
  }
  console.log(`\\n${checks.length - failures.length}/${checks.length} headline checks passed`);
  if (failures.length) process.exitCode = 1;
} finally {
  await server.close();
}
