/**
 * Regression checks for the stabilization fixes that previously failed visual review.
 * Run with npm run check:template-reliability.
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const [{ TEMPLATES }, { CHAMPS_READING_TEMPLATES }] = await Promise.all([
    server.ssrLoadModule('/src/constants/templates.ts'),
    server.ssrLoadModule('/src/constants/champsReadingTemplates.ts'),
  ]);
  const failures = [];
  const check = (condition, message) => { if (!condition) failures.push(message); };
  const find = (items, id) => items.find((item) => item.id === id);
  const elements = (items, id) => items.flatMap((item) => item.project.pages.flatMap((page) => page.elements)).find((el) => el.id === id);

  const flyer = find(TEMPLATES, 'event-flyer');
  const headline = elements([flyer], 'f-headline');
  const speaker = elements([flyer], 'f-speaker-art');
  check(!!headline && headline.width <= 488, 'Tech Summit Flyer: headline must leave a clear right-side speaker-art lane');
  check(!!speaker && speaker.x >= 576 && speaker.y <= 40, 'Tech Summit Flyer: speaker art must be moved clear of the headline');

  const card = find(TEMPLATES, 'business-card-exec');
  const cardPage = card?.project.pages[0];
  const accent = elements([card], 'bc-accent-bar');
  check(!!accent?.locked, 'Executive Business Card: decorative accent bar must be locked');
  check(cardPage?.margins?.left >= 28, 'Executive Business Card: left safe margin must clear the accent bar');

  const editorial = find(TEMPLATES, 'editorial-mag-spread');
  const quote = elements([editorial], 'em-quote');
  const editorialPhoto = elements([editorial], 'em-photo');
  const editorialLead = elements([editorial], 'em-lead');
  const editorialBody = elements([editorial], 'em-body');
  check(typeof quote?.title === 'string' && quote.title.length > 20, 'Modern Editorial Magazine: pull quote must use the renderer title field');
  check(!!editorialPhoto && !!editorialLead && editorialPhoto.x + editorialPhoto.width <= editorialLead.x, 'Modern Editorial Magazine: illustration must sit clear of headline');
  check(!!editorialLead && !!editorialBody && editorialLead.x === editorialBody.x && editorialLead.width === editorialBody.width, 'Modern Editorial Magazine: headline and article must share the right text column');

  const passport = find(CHAMPS_READING_TEMPLATES, 'champs-passport-a4');
  const passportPage = passport?.project.pages.find((page) => page.name?.includes('Sheet 2'));
  check(!!passportPage, 'Learner Reading Passport: Sheet 2 must exist');
  if (passportPage) {
    const labels = passportPage.elements.filter((el) => el.type === 'text');
    const levelHeaders = labels.filter((el) => el.text === 'LEVEL');
    const levelLetters = labels.filter((el) => ['G', 'B', 'O'].includes(el.text));
    const splitTitles = labels.filter((el) => el.text === 'MY READING CHALLENGE LOG');
    check(levelHeaders.length === 2 && levelLetters.length === 6, 'Learner Reading Passport: both LEVEL headers and all six G/B/O labels must exist');
    check(levelHeaders.every((header) => levelLetters.filter((letter) => Math.abs(letter.x - header.x) < 80).every((letter) => letter.y >= header.y + header.height)), 'Learner Reading Passport: G/B/O labels must sit below LEVEL');
    check(splitTitles.length === 2, 'Learner Reading Passport: title must be repeated on both sides of the fold');
    check(splitTitles.every((title) => title.x + title.width <= 560 || title.x >= 560), 'Learner Reading Passport: title blocks must not cross the fold gutter');
  }

  if (failures.length) {
    console.error(`Template reliability: FAIL (${failures.length})`);
    failures.forEach((failure) => console.error(` - ${failure}`));
    process.exitCode = 1;
  } else {
    console.log('Template reliability: PASS (flyer, business card, editorial quote, passport sheet)');
  }
} finally {
  await server.close();
}
