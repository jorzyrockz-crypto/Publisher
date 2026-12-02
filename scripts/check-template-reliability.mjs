/**
 * Regression checks for the stabilization fixes that previously failed visual review.
 * Run with npm run check:template-reliability.
 */
import { createServer } from 'vite';
import { readFile } from 'node:fs/promises';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const [{ TEMPLATES }, { CHAMPS_READING_TEMPLATES }, publisherContext] = await Promise.all([
    server.ssrLoadModule('/src/constants/templates.ts'),
    server.ssrLoadModule('/src/constants/champsReadingTemplates.ts'),
    readFile(new URL('../src/context/PublisherContext.tsx', import.meta.url), 'utf8'),
  ]);
  const failures = [];
  const check = (condition, message) => { if (!condition) failures.push(message); };
  const placeholderFillStart = publisherContext.indexOf('const fillPlaceholderFromImageElement');
  const placeholderFillEnd = publisherContext.indexOf('const detachImageFromPlaceholder', placeholderFillStart);
  const placeholderFill = publisherContext.slice(placeholderFillStart, placeholderFillEnd);
  check(
    placeholderFillStart >= 0 && placeholderFillEnd > placeholderFillStart && placeholderFill.includes('isPlaceholder: false'),
    'Picture Placeholder: filling a slot with a real image must clear its placeholder flag',
  );
  const find = (items, id) => items.find((item) => item.id === id);
  const elements = (items, id) => items.flatMap((item) => item.project.pages.flatMap((page) => page.elements)).find((el) => el.id === id);

  const flyer = find(TEMPLATES, 'event-flyer');
  check(!!flyer, 'Tech Summit Flyer: template must exist');
  if (flyer) {
    const flyerPage = flyer.project.pages[0];
    const headline = elements([flyer], 'f-headline');
    const speaker = elements([flyer], 'f-speaker-art');
    check(!!headline && !!speaker, 'Tech Summit Flyer: headline and speaker artwork must both exist');
    if (headline && speaker) {
      check(headline.x + headline.width <= speaker.x, 'Tech Summit Flyer: headline and speaker artwork must not overlap horizontally');
      check(headline.y + headline.height > speaker.y, 'Tech Summit Flyer: headline and speaker artwork must share a vertical band for the lane check');
      check(typeof speaker.src === 'string' && speaker.src.length > 0, 'Tech Summit Flyer: speaker artwork must have a usable image source');
      check(speaker.name === 'Keynote Speaker', 'Tech Summit Flyer: authored speaker artwork must not be replaced by stock art');
      check(speaker.maskShape !== 'circle', 'Tech Summit Flyer: authored rounded-corner framing must not become a circular mask');
      check(speaker.x === 576 && speaker.y === 40 && speaker.width === 196 && speaker.height === 196, 'Tech Summit Flyer: authored speaker artwork geometry must be preserved');
      check(speaker.x >= 0 && speaker.y >= 0 && speaker.x + speaker.width <= flyerPage.width && speaker.y + speaker.height <= flyerPage.height, 'Tech Summit Flyer: speaker artwork must remain within page bounds');
    }
  }

  const card = find(TEMPLATES, 'business-card-exec');
  check(!!card, 'Executive Business Card: template must exist');
  if (card) {
    const cardPage = card.project.pages[0];
    const accent = elements([card], 'bc-accent-bar');
    const name = elements([card], 'bc-name');
    check(!!accent?.locked, 'Executive Business Card: decorative accent bar must be locked');
    check(!!accent && accent.x >= 0 && accent.y >= 0 && accent.x + accent.width <= cardPage.width && accent.y + accent.height <= cardPage.height, 'Executive Business Card: accent bar must remain within card bounds');
    check(!!name && !!accent && name.x >= accent.x + accent.width + 8, 'Executive Business Card: name must clear the accent bar with a readable gap');
    check(cardPage?.margins?.left >= 28, 'Executive Business Card: left safe margin must clear the accent bar');
  }

  const editorial = find(TEMPLATES, 'editorial-mag-spread');
  check(!!editorial, 'Modern Editorial Magazine: template must exist');
  if (editorial) {
    const quote = elements([editorial], 'em-quote');
    const editorialPhoto = elements([editorial], 'em-photo');
    const editorialLead = elements([editorial], 'em-lead');
    const editorialBody = elements([editorial], 'em-body');
    check(typeof quote?.title === 'string' && quote.title.length > 20, 'Modern Editorial Magazine: pull quote must use the renderer title field');
    check(!!editorialPhoto && typeof editorialPhoto.src === 'string' && editorialPhoto.src.length > 0, 'Modern Editorial Magazine: illustration must have a usable image source');
    check(editorialPhoto?.name === 'Daylit Architectural Interior', 'Modern Editorial Magazine: authored illustration must not be replaced by stock art');
    check(editorialPhoto?.x === 48 && editorialPhoto?.y === 230 && editorialPhoto?.width === 248 && editorialPhoto?.height === 410, 'Modern Editorial Magazine: authored illustration geometry must be preserved');
    check(!!editorialPhoto && !!editorialLead && editorialPhoto.x + editorialPhoto.width <= editorialLead.x, 'Modern Editorial Magazine: illustration must sit clear of headline');
    check(!!editorialLead && !!editorialBody && editorialLead.x === editorialBody.x && editorialLead.width === editorialBody.width, 'Modern Editorial Magazine: headline and article must share the right text column');
  }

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
