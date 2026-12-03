/** Structural and realistic-content checks for the four professional school presentation suites. */
import { createServer } from 'vite';
import { existsSync, readFileSync } from 'node:fs';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const [{ TEMPLATES }, catalog, { PAGE_SIZES }, { SCHOOL_CLIPART }] = await Promise.all([
    server.ssrLoadModule('/src/constants/templates.ts'),
    server.ssrLoadModule('/src/components/home/homeCatalog.ts'),
    server.ssrLoadModule('/src/constants/pageSizes.ts'),
    server.ssrLoadModule('/src/constants/schoolClipart.ts'),
  ]);
  const { filterTemplates, matchesSearch, templateGroupLabel, templateSizeLabel } = catalog;
  const expected = {
    slideshow: [
      'Teaching, Learning & School Improvement',
      "Today's Priorities",
      'Evidence to Practice',
      'Progress at a Glance',
      'Moving Forward Together',
    ],
    'classroom-awards-recognition-day': [
      'Recognition Day Cover',
      'Welcome and Purpose',
      'Academic Excellence',
      'Leadership, Character & Participation',
      'Congratulations',
    ],
    'general-pta-meeting': [
      'General PTA Meeting Cover',
      'Meeting Agenda',
      'School and Learner Report',
      'PTA Reports and Projects',
      'Agreements and Next Steps',
    ],
    'lac-session': [
      'LAC Session Cover',
      'Objectives, Norms and Agenda',
      'Evidence and Reflection',
      'Collaborative Action Planning',
      'Commitments and Evaluation',
    ],
  };
  const failures = [];
  const check = (condition, message) => { if (!condition) failures.push(message); };
  const allIds = new Set();
  const thumbs = JSON.parse(readFileSync('public/assets/thumbs.json', 'utf8')).assets;
  const knownClips = new Set(SCHOOL_CLIPART.map((item) => `./assets/cliparts/school/${item.id}.png`));
  const presentationSize = PAGE_SIZES.find((size) => size.name === 'slideshow');
  check(presentationSize?.width === 1280 && presentationSize?.height === 720, 'The slideshow preset must be exactly 1280 × 720');

  for (const [id, pageNames] of Object.entries(expected)) {
    const template = TEMPLATES.find((item) => item.id === id);
    check(!!template, `${id}: missing from the live catalogue`);
    if (!template) continue;
    check(template.category === 'Presentation', `${id}: category must be Presentation`);
    check(templateGroupLabel(template) === 'Presentations', `${id}: must belong to the single Presentations gallery group`);
    check(templateSizeLabel(template) === '16:9 slideshow', `${id}: semantic gallery size label is incorrect`);
    check(template.project.pageSizeName === 'slideshow', `${id}: project must use the slideshow preset`);
    check(template.project.pages.length === 5, `${id}: must contain exactly five pages`);
    check(template.project.pages.map((page) => page.name).join('|') === pageNames.join('|'), `${id}: five named pages changed during processing`);

    for (const page of template.project.pages) {
      check(page.width === 1280 && page.height === 720 && page.orientation === 'landscape', `${id}/${page.name}: must remain 1280 × 720 landscape`);
      check(page.margins.top >= 64 && page.margins.right >= 64 && page.margins.bottom >= 64 && page.margins.left >= 64, `${id}/${page.name}: safe margins are below 64px`);
      check(!allIds.has(page.id), `${id}/${page.name}: duplicate page id`);
      allIds.add(page.id);
      const textElements = page.elements.filter((element) => element.type === 'text');
      check(textElements.length > 0, `${id}/${page.name}: must retain native editable text`);
      for (const element of page.elements) {
        check(!allIds.has(element.id), `${id}/${page.name}: duplicate element id ${element.id}`);
        allIds.add(element.id);
        for (const value of [element.x, element.y, element.width, element.height, element.rotation, element.zIndex]) {
          check(Number.isFinite(value), `${id}/${element.id}: non-finite geometry`);
        }
        if (element.type === 'text') {
          check(['Montserrat', 'Inter'].includes(element.fontFamily), `${id}/${element.id}: unexpected font ${element.fontFamily}`);
          check(element.fontSize >= 36 ? element.fontFamily === 'Montserrat' : true, `${id}/${element.id}: display type must use Montserrat`);
          check(element.fontSize < 36 ? element.fontFamily === 'Inter' || (element.fontFamily === 'Montserrat' && ['bold', '800'].includes(element.fontWeight)) : true, `${id}/${element.id}: body type must use Inter`);
          check(!element.locked, `${id}/${element.id}: editable text must not be locked`);
          check(element.x >= 64 && element.y >= 64 && element.x + element.width <= 1216 && element.y + element.height <= 656, `${id}/${element.id}: text crosses the safe area`);
        }
        if (element.type === 'shape') {
          check(!!element.name, `${id}/${element.id}: decoration must be named`);
          check(element.locked === true, `${id}/${element.id}: decoration must be locked`);
        }
        if (element.type === 'image') {
          check(!!element.name, `${id}/${element.id}: image must be named`);
          if (element.isPlaceholder) {
            check(element.locked !== true, `${id}/${element.id}: image placeholders must remain editable`);
          } else {
            check(element.locked === true, `${id}/${element.id}: authored artwork must be locked`);
            check(element.x >= 0 && element.y >= 0 && element.x + element.width <= 1280 && element.y + element.height <= 720, `${id}/${element.id}: artwork crosses the slide edge`);
          }
          if (element.src.startsWith('./assets/')) {
            const assetPath = element.src.slice(2);
            check(existsSync(`public/${assetPath}`), `${id}/${element.id}: missing asset ${assetPath}`);
            check(!!thumbs[assetPath]?.thumb && existsSync(`public/${thumbs[assetPath].thumb}`), `${id}/${element.id}: missing current thumbnail for ${assetPath}`);
            if (element.src.includes('/cliparts/school/')) {
              check(knownClips.has(element.src), `${id}/${element.id}: school art must reuse the existing school kit`);
              check(element.isSticker === false, `${id}/${element.id}: school kit art must retain isSticker false`);
            }
          }
        }
      }
    }
  }

  const awards = TEMPLATES.find((template) => template.id === 'classroom-awards-recognition-day');
  const recipientElements = awards?.project.pages.flatMap((page) => page.elements).filter((element) => element.id.endsWith('-names'));
  const recipients = recipientElements?.flatMap((element) => element.text.split('\n').map((name) => name.trim()).filter(Boolean)) ?? [];
  check(recipients.length === 20, `Recognition: expected 20 sample recipients across categories, got ${recipients.length}`);
  check(new Set(recipients).size === 20, 'Recognition: sample recipient names must be unique');
  check(recipientElements?.every((element) => element.fontSize >= 19 && element.height >= 200), 'Recognition: recipient lanes must have readable type and breathing room');

  const pta = TEMPLATES.find((template) => template.id === 'general-pta-meeting');
  const ptaAmounts = pta?.project.pages.flatMap((page) => page.elements).find((element) => element.id === 'pta-finance-amounts');
  check(ptaAmounts?.textAlign === 'right' && ptaAmounts?.text.split('\n').length === 4, 'PTA: four financial amounts must remain editable and right-aligned');
  const ptaText = pta?.project.pages.flatMap((page) => page.elements).filter((element) => element.type === 'text').map((element) => element.text).join('\n') ?? '';
  check((ptaText.match(/Sample figures — replace with approved PTA records\./g) ?? []).length === 2, 'PTA: the approved-records disclaimer must be visible in both heading and financial summary');
  for (const term of ['Call to Order', 'Unfinished and New Business', '₱24,500.00', '−₱8,750.00', 'Available balance', 'PTA Treasurer and Auditor']) {
    check(ptaText.includes(term), `PTA: missing realistic agenda, report or financial content: ${term}`);
  }
  check(pta?.project.pages[1].elements.filter((element) => /^pta-agenda-\d+-title$/.test(element.id)).length === 6, 'PTA: agenda must contain six editable agenda items');

  const lacText = TEMPLATES.find((template) => template.id === 'lac-session')?.project.pages.flatMap((page) => page.elements).filter((element) => element.type === 'text').map((element) => element.text).join('\n') ?? '';
  for (const term of ['Guided reflection prompts', 'A. Reyes • M. Santos • L. Cruz', '11–22 January 2027', 'Individual commitment', 'Session evaluation']) {
    check(lacText.includes(term), `LAC: missing collaboration, ownership or evaluation content: ${term}`);
  }

  const group = filterTemplates({ group: 'Presentations', format: 'landscape', query: '' });
  check(group.length === 4, `Presentations + landscape filter should return four templates, got ${group.length}`);
  for (const [term, id] of [['awards', 'classroom-awards-recognition-day'], ['recognition', 'classroom-awards-recognition-day'], ['PTA', 'general-pta-meeting'], ['parents', 'general-pta-meeting'], ['LAC', 'lac-session'], ['teachers', 'lac-session']]) {
    const template = TEMPLATES.find((item) => item.id === id);
    check(!!template && matchesSearch(template, term), `Search "${term}" must find ${id}`);
  }

  const fontsCss = readFileSync('public/fonts/fonts.css', 'utf8');
  check(/font-family:\s*['"]?Montserrat/i.test(fontsCss) && /font-family:\s*['"]?Inter/i.test(fontsCss), 'Montserrat and Inter must be locally declared');

  console.log(`Presentation suite: ${Object.keys(expected).length} templates · ${allIds.size ? 20 : 0} pages · ${recipients.length} award recipients`);
  if (failures.length) {
    console.error(`Presentation suite: FAIL (${failures.length})`);
    failures.forEach((failure) => console.error(` - ${failure}`));
    process.exitCode = 1;
  } else {
    console.log('Presentation suite: PASS (geometry, names, content, editability, fonts, assets, search and locking)');
  }
} finally {
  await server.close();
}
