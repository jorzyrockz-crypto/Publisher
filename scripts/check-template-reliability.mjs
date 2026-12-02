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
  check(typeof quote?.title === 'string' && quote.title.length > 20, 'Modern Editorial Magazine: pull quote must use the renderer title field');

  const passport = find(CHAMPS_READING_TEMPLATES, 'champs-reading-passport');
  const passportPage = passport?.project.pages.find((page) => page.name?.includes('Sheet 2'));
  check(!!passportPage, 'Learner Reading Passport: Sheet 2 must exist');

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
