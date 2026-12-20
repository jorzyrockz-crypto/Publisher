/**
 * Structural audit of the real template projects, not gallery thumbnails.
 * Run with npm run check:templates.
 */
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { TEMPLATE_DEFINITIONS, TEMPLATES, THEME_STARTER_TEMPLATE_IDS } = await server.ssrLoadModule(
    '/src/constants/templates.ts'
  );
  const { TEMPLATE_GROUPS } = await server.ssrLoadModule('/src/components/home/homeCatalog.ts');
  const { BUILTIN_PACKS, parseManifest } = await server.ssrLoadModule('/src/utils/assetStore.ts');
  const THEME_STARTER_IDS = new Set(THEME_STARTER_TEMPLATE_IDS);
  const byId = new Map(TEMPLATES.map((template) => [template.id, template]));
  const failures = [];
  const counts = { templates: TEMPLATES.length, pages: 0, elements: 0, text: 0, taggedText: 0, safeMarginViolations: 0, missingAssets: 0, packArt: 0 };
  const rows = [];

  const neon = new Set(['#00ff00', '#00ffff', '#ff00ff']);
  const validNumber = (value) => Number.isFinite(value);
  const check = (condition, message) => { if (!condition) failures.push(message); };
  const requiredCoverNarrative = new Map([
    ['cover-deped-portfolio', 'Cover Document'],
    ['cover-program-documentation', 'Cover Document'],
    ['cover-folder-teacher-rpms', 'Cover Document'],
    ['cover-folder-class-advisory', 'Cover Document'],
    ['cover-sip-aip-plan', 'Cover Document'],
    ['cover-action-research', 'Cover Document'],
    ['cover-lac-inset-training', 'Cover Document'],
    ['cover-brigada-eskwela', 'Cover Document'],
    ['cover-smea-quarterly', 'Cover Document'],
    ['cover-drrm-contingency', 'Cover Document'],
    ['cover-reading-phil-iri', 'Cover Document'],
    ['cover-gad-advocacy', 'Cover Document'],
    ['cover-child-protection-guidance', 'Cover Document'],
    ['cover-student-org-selg', 'Cover Document'],
    ['narrative-activity-report', 'Narrative Report'],
    ['narrative-reading-intervention', 'Narrative Report'],
    ['narrative-buwan-ng-wika-4p', 'Narrative Report'],
    ['narrative-nutrition-month-4p', 'Narrative Report'],
  ]);
  const programIds = [
    'prog-school-graduation', 'prog-office-conference', 'prog-recognition-honors',
    'prog-music-concert', 'prog-wedding-celebration', 'prog-cultural-fiesta', 'theme-workshop-handout',
  ];
  check(
    TEMPLATE_DEFINITIONS.filter((template) => template.category === 'Program').length === 7,
    `Programs category must contain exactly 7 templates, found ${TEMPLATE_DEFINITIONS.filter((template) => template.category === 'Program').length}`,
  );
  for (const id of programIds) {
    check(TEMPLATE_DEFINITIONS.filter((template) => template.id === id).length === 1, `${id}: expected exactly one Program catalogue definition`);
    const template = byId.get(id);
    check(!!template, `${id}: expected in the live template catalogue`);
    if (template) check(template.project.pages.length === (id === 'theme-workshop-handout' ? 1 : 4), `${id}: unexpected page count ${template.project.pages.length}`);
  }
  const graduationProgram = byId.get('prog-school-graduation');
  if (graduationProgram) {
    check(graduationProgram.project.pages[2]?.elements.some((element) => element.type === 'table'), 'prog-school-graduation: order of ceremony must be a structured table');
    check(graduationProgram.project.pages[1]?.elements.some((element) => element.type === 'image' && element.src.includes('grad-sticker-torch-of-wisdom.webp')), 'prog-school-graduation: welcome page includes the verified graduation torch artwork');
  }
  const conferenceProgram = byId.get('prog-office-conference');
  if (conferenceProgram) {
    check(conferenceProgram.project.pages[1]?.elements.some((element) => element.type === 'table'), 'prog-office-conference: morning agenda must be a structured table');
    check(conferenceProgram.project.pages[3]?.elements.some((element) => element.type === 'qr'), 'prog-office-conference: check-in page includes an editable QR element');
    check(!conferenceProgram.project.pages.flatMap((page) => page.elements).some((element) => element.type === 'image' && element.src.includes('stk-sparkle')), 'prog-office-conference: no fallback sparkle artwork');
  }
  const honorsProgram = byId.get('prog-recognition-honors');
  if (honorsProgram) {
    const roster = honorsProgram.project.pages[2]?.elements.find((element) => element.type === 'table');
    check(roster?.type === 'table' && roster.data.some((row) => row[0]?.includes('Highest Honors')) && roster.data.some((row) => row[0]?.includes('With Honors')), 'prog-recognition-honors: honors roster table includes award categories');
  }
  for (const [id, category] of requiredCoverNarrative) {
    const template = byId.get(id);
    check(!!template, `${id}: required school cover/report template is not registered`);
    if (template) check(template.category === category, `${id}: expected category "${category}", got "${template.category}"`);
  }
  for (const [id, expectedName] of [
    ['cover-folder-teacher-rpms', 'Teacher Portfolio Folder Cover'],
    ['cover-folder-class-advisory', 'Class Records Folder Cover'],
    ['cover-sip-aip-plan', 'School Improvement Plan (E-SIP & AIP) Cover'],
    ['cover-action-research', 'Action Research & Innovation Cover'],
    ['cover-lac-inset-training', 'SLAC & INSET Training Portfolio Cover'],
    ['cover-brigada-eskwela', 'Brigada Eskwela Report Cover'],
    ['cover-smea-quarterly', 'SMEA Quarterly Review Cover'],
    ['cover-drrm-contingency', 'School DRRM & Contingency Plan Cover'],
    ['cover-reading-phil-iri', 'Phil-IRI & Literacy Portfolio Cover'],
    ['cover-gad-advocacy', 'GAD Plan & Budget Binder Cover'],
    ['cover-child-protection-guidance', 'Child Protection & Guidance Cover'],
    ['cover-student-org-selg', 'SELG / SSLG Student Leadership Cover'],
  ]) {
    const template = byId.get(id);
    check(TEMPLATE_DEFINITIONS.filter((candidate) => candidate.id === id).length === 1, `${id}: expected exactly one catalogue definition`);
    if (!template) continue;
    check(template.name === expectedName, `${id}: expected gallery name "${expectedName}", got "${template.name}"`);
    check(template.project.pageSizeName === 'a4', `${id}: expected A4 page-size metadata`);
    check(template.project.pages.length === 1, `${id}: expected one folder-cover page, got ${template.project.pages.length}`);
  }
  for (const id of ['narrative-buwan-ng-wika-4p', 'narrative-nutrition-month-4p']) {
    const template = byId.get(id);
    if (template) check(template.project.pages.length === 4, `${id}: expected exactly 4 report pages, got ${template.project.pages.length}`);
  }

  const requiredCampusPapers = new Map([
    ['campus-paper-english-4p', 'Newsletter'],
    ['campus-paper-filipino-4p', 'Newsletter'],
    ['campus-paper-editorial-broadsheet-4p', 'Newsletter'],
  ]);
  for (const [id, category] of requiredCampusPapers) {
    const template = byId.get(id);
    const registrations = TEMPLATE_DEFINITIONS.filter((candidate) => candidate.id === id).length;
    check(registrations === 1, `${id}: expected exactly one catalogue definition, found ${registrations}`);
    check(!!template, `${id}: required campus-paper template is not registered`);
    if (!template) continue;
    check(template.category === category, `${id}: expected category "${category}", got "${template.category}"`);
    check(template.project.pages.length === 4, `${id}: expected exactly 4 pages, got ${template.project.pages.length}`);
    check(template.project.pageSizeName === 'a4', `${id}: expected A4 page-size metadata`);
    if (id === 'campus-paper-english-4p') {
      check(template.name.includes('The Torchbearer'), `${id}: gallery name must identify The Torchbearer`);
    } else if (id === 'campus-paper-filipino-4p') {
      check(template.name.includes('Ang Tanglaw'), `${id}: gallery name must identify Ang Tanglaw`);
    } else {
      check(template.name.includes('Editorial Broadsheet'), `${id}: gallery name must identify the Editorial Broadsheet`);
      check(template.project.name.includes('The Clarion'), `${id}: project name must identify The Clarion`);
    }
  }
  const clarion = byId.get('campus-paper-editorial-broadsheet-4p');
  if (clarion) {
    const elements = clarion.project.pages.flatMap((page) => page.elements);
    const shapes = elements.filter((element) => element.type === 'shape');
    const editorialImages = elements.filter((element) => element.type === 'image');
    const expectedEditorialImages = [
      './asset-packs/storybook-reading-v1/full/bg-treehouse-library-wide.webp',
      './asset-packs/champs-cultural-v1/full/bg-capiz-veranda-wide.webp',
      './asset-packs/school-programs-v1/full/sp-backdrop-nutrition-month-school-garden-v1.webp',
    ];
    check(
      shapes.length > 0 && shapes.every((element) => element.shapeType === 'rectangle' && Math.min(element.width, element.height) <= 2),
      'campus-paper-editorial-broadsheet-4p: its shapes must remain hairline rectangular rules, never rounded cards or banners',
    );
    check(
      !elements.some((element) => element.type === 'accent' || element.type === 'sticker'),
      'campus-paper-editorial-broadsheet-4p: no added accents or stickers',
    );
    check(
      JSON.stringify(editorialImages.map((element) => element.src).sort()) === JSON.stringify([...expectedEditorialImages].sort()),
      'campus-paper-editorial-broadsheet-4p: expected exactly the three verified built-in photo paths',
    );
    check(
      editorialImages.length === 3 && editorialImages.every((element) => element.aspectRatioLocked === true && element.locked === true),
      'campus-paper-editorial-broadsheet-4p: all three photos must stay locked to their source proportions',
    );
    check(
      elements.some((element) => element.type === 'text' && element.columns === 3) &&
        elements.some((element) => element.type === 'text' && element.columns === 2),
      'campus-paper-editorial-broadsheet-4p: broadsheet keeps its three- and two-column text flow',
    );
  }
  check(
    TEMPLATE_GROUPS.some((group) => group.categories.includes('Newsletter')),
    'Newsletter templates must remain exposed through a Home gallery filter',
  );
  check(
    TEMPLATE_GROUPS.some((group) => group.categories.includes('Champs Reading')),
    'Champs Reading templates must remain exposed through the Reading Corner Home filter',
  );

  const readingCornerTemplates = [
    ['champs-reading-rules-a4', 'a4'],
    ['champs-reading-100-books-tracker', 'a4'],
    ['champs-reading-station-guide', 'a4'],
    ['champs-reading-shelf-labels-6up', 'a4'],
    ['champs-reading-book-of-the-week', 'a4'],
    ['champs-reading-bookmarks-4up', 'a4'],
    ['champs-reading-champion-certificate', 'a4-landscape'],
  ];
  for (const [id, pageSize] of readingCornerTemplates) {
    const template = byId.get(id);
    const registrations = TEMPLATE_DEFINITIONS.filter((candidate) => candidate.id === id).length;
    check(registrations === 1, `${id}: expected exactly one Champs Reading definition, found ${registrations}`);
    check(!!template, `${id}: required Reading Corner printable is not registered`);
    if (!template) continue;
    check(template.category === 'Champs Reading', `${id}: expected category "Champs Reading", got "${template.category}"`);
    check(template.project.pageSizeName === pageSize, `${id}: expected ${pageSize} paper metadata`);
    check(template.project.pages.length === 1, `${id}: expected one printable page, got ${template.project.pages.length}`);
  }

  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'reading-corner-v2' && pack.baseUrl === './asset-packs/reading-corner-v2/'),
    'reading-corner-v2 must be registered as a built-in asset pack',
  );

  const campusAssets = [
    { id: 'cp-editorial-cartoon-media-literacy', label: 'Campus Paper Media Literacy Editorial Cartoon', layer: 'sticker', width: 1199, height: 1312, tags: ['journalism', 'school-paper', 'editorial'], alpha: true },
    { id: 'cp-photo-student-journalists', label: 'Campus Paper Student Journalists on Assignment', layer: 'backdrop', width: 1600, height: 900, tags: ['journalism', 'school-paper', 'editorial'] },
    { id: 'cp-photo-robotics-flood-buoy', label: 'Student Inventors Test a Flood-Warning Buoy', layer: 'backdrop', width: 1600, height: 900, tags: ['journalism', 'school-paper', 'science'] },
    { id: 'cp-photo-district-basketball', label: 'District High School Basketball Championship', layer: 'backdrop', width: 1200, height: 900, tags: ['journalism', 'school-paper', 'sports'] },
    { id: 'cp-sticker-press-badge', label: 'Campus Press Pass Badge', layer: 'badge', width: 1024, height: 1536, tags: ['journalism', 'school-paper', 'editorial'], alpha: true },
    { id: 'cp-sticker-editorial-pen', label: 'Editorial Fountain Pen and Newsprint Scroll', layer: 'sticker', width: 1254, height: 1254, tags: ['journalism', 'school-paper', 'editorial'], alpha: true },
  ];
  const schoolPack = JSON.parse(readFileSync('public/asset-packs/school-programs-v1/manifest.json', 'utf8'));
  const storybookPack = JSON.parse(readFileSync('public/asset-packs/storybook-reading-v1/manifest.json', 'utf8'));
  const readingCornerPack = JSON.parse(readFileSync('public/asset-packs/reading-corner-v2/manifest.json', 'utf8'));
  const underwaterPack = JSON.parse(readFileSync('public/asset-packs/champs-underwater-v1/manifest.json', 'utf8'));
  const culturalPack = JSON.parse(readFileSync('public/asset-packs/champs-cultural-v1/manifest.json', 'utf8'));
  const valentinesPack = JSON.parse(readFileSync('public/asset-packs/school-valentines-v1/manifest.json', 'utf8'));
  const depedClassroomPack = JSON.parse(readFileSync('public/asset-packs/deped-classroom-v1/manifest.json', 'utf8'));
  const schoolWelcomePack = JSON.parse(readFileSync('public/asset-packs/school-welcome-pta-v1/manifest.json', 'utf8'));
  const ecoEarthPack = JSON.parse(readFileSync('public/asset-packs/eco-earth-day-v1/manifest.json', 'utf8'));
  const filipinoHeritagePack = JSON.parse(readFileSync('public/asset-packs/school-filipino-heritage-v1/manifest.json', 'utf8'));
  const nutritionMonthPack = JSON.parse(readFileSync('public/asset-packs/school-nutrition-v1/manifest.json', 'utf8'));
  const earlyGradesPack = JSON.parse(readFileSync('public/asset-packs/school-early-grades-v1/manifest.json', 'utf8'));
  const schoolClubsDigitalPack = JSON.parse(readFileSync('public/asset-packs/school-clubs-digital-v1/manifest.json', 'utf8'));
  const classroomHumanActionsPack = JSON.parse(readFileSync('public/asset-packs/classroom-human-actions-v1/manifest.json', 'utf8'));
  const schoolSportsActionsPack = JSON.parse(readFileSync('public/asset-packs/school-sports-actions-v1/manifest.json', 'utf8'));
  const schoolArtsActionsPack = JSON.parse(readFileSync('public/asset-packs/school-arts-actions-v1/manifest.json', 'utf8'));
  const schoolCommunityActionsPack = JSON.parse(readFileSync('public/asset-packs/school-community-actions-v1/manifest.json', 'utf8'));
  const schoolCampusActionsPack = JSON.parse(readFileSync('public/asset-packs/school-campus-actions-v1/manifest.json', 'utf8'));
  const schoolTeacherLifeActionsPack = JSON.parse(readFileSync('public/asset-packs/school-teacher-life-actions-v1/manifest.json', 'utf8'));
  const schoolElementaryBoysPack = JSON.parse(readFileSync('public/asset-packs/school-elementary-boys-v1/manifest.json', 'utf8'));
  const schoolElementaryGirlsPack = JSON.parse(readFileSync('public/asset-packs/school-elementary-girls-v1/manifest.json', 'utf8'));
  const schoolTeacherCharactersPack = JSON.parse(readFileSync('public/asset-packs/school-teacher-characters-v1/manifest.json', 'utf8'));
  const schoolCommunityCharactersPack = JSON.parse(readFileSync('public/asset-packs/school-community-characters-v1/manifest.json', 'utf8'));
  const schoolStemPack = JSON.parse(readFileSync('public/asset-packs/school-stem-v1/manifest.json', 'utf8'));
  const drrmClinicPack = JSON.parse(readFileSync('public/asset-packs/drrm-clinic-v1/manifest.json', 'utf8'));
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'deped-classroom-v1' && pack.baseUrl === './asset-packs/deped-classroom-v1/'),
    'deped-classroom-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-welcome-pta-v1' && pack.baseUrl === './asset-packs/school-welcome-pta-v1/'),
    'school-welcome-pta-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'eco-earth-day-v1' && pack.baseUrl === './asset-packs/eco-earth-day-v1/'),
    'eco-earth-day-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-filipino-heritage-v1' && pack.baseUrl === './asset-packs/school-filipino-heritage-v1/'),
    'school-filipino-heritage-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-nutrition-v1' && pack.baseUrl === './asset-packs/school-nutrition-v1/'),
    'school-nutrition-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-early-grades-v1' && pack.baseUrl === './asset-packs/school-early-grades-v1/'),
    'school-early-grades-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-clubs-digital-v1' && pack.baseUrl === './asset-packs/school-clubs-digital-v1/'),
    'school-clubs-digital-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'classroom-human-actions-v1' && pack.baseUrl === './asset-packs/classroom-human-actions-v1/'),
    'classroom-human-actions-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-sports-actions-v1' && pack.baseUrl === './asset-packs/school-sports-actions-v1/'),
    'school-sports-actions-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-arts-actions-v1' && pack.baseUrl === './asset-packs/school-arts-actions-v1/'),
    'school-arts-actions-v1 must be registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'school-stem-v1' && pack.baseUrl === './asset-packs/school-stem-v1/'),
    'school-stem-v1 must remain registered as a built-in asset pack',
  );
  check(
    BUILTIN_PACKS.some((pack) => pack.packId === 'drrm-clinic-v1' && pack.baseUrl === './asset-packs/drrm-clinic-v1/'),
    'drrm-clinic-v1 must remain registered as a built-in asset pack',
  );
  const parsedDepedClassroomPack = parseManifest(depedClassroomPack);
  check(parsedDepedClassroomPack.packId === 'deped-classroom-v1', 'DepEd Classroom manifest passes runtime parsing');
  check(underwaterPack.assets.length === 27, `Underwater pack has ${underwaterPack.assets.length} assets, expected 27`);
  check(culturalPack.assets.length === 28, `Cultural pack has ${culturalPack.assets.length} assets, expected 28`);
  check(valentinesPack.assets.length === 52, `Valentines pack has ${valentinesPack.assets.length} assets, expected 52`);
  check(valentinesPack.title === "Valentine's Day & Love", 'Valentines manifest title metadata is preserved while merging additions');
  check(depedClassroomPack.assets.length === 10, `DepEd Classroom pack has ${depedClassroomPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(depedClassroomPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 1, frame: 1, sticker: 7, badge: 1 }),
    'DepEd Classroom pack contains one backdrop, one frame, seven stickers and one badge',
  );
  check(schoolWelcomePack.packId === 'school-welcome-pta-v1' && schoolWelcomePack.version === '1.0.0', 'Back-to-School pack identity and version are current');
  check(schoolWelcomePack.assets.length === 10, `Back-to-School pack has ${schoolWelcomePack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolWelcomePack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 2, frame: 1, sticker: 6, badge: 1 }),
    'Back-to-School pack contains two backdrops, one frame, six stickers and one badge',
  );
  check(parseManifest(schoolWelcomePack).packId === 'school-welcome-pta-v1', 'Back-to-School manifest passes runtime parsing');
  for (const id of ['welcome-bg-classroom-portrait', 'welcome-bg-pta-banner-landscape']) {
    const asset = schoolWelcomePack.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: required welcome backdrop is present`);
    if (!asset) continue;
    const full = `public/asset-packs/school-welcome-pta-v1/${asset.full}`;
    const thumb = `public/asset-packs/school-welcome-pta-v1/${asset.thumb}`;
    check(asset.layer === 'backdrop' && existsSync(full) && existsSync(thumb), `${id}: backdrop and thumbnail files exist`);
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      check((await alphaStats(image)).opaque === 1, `${id}: backdrop stays full-bleed and opaque`);
      check(Math.max(thumbImage.width, thumbImage.height) === 400, `${id}: thumbnail long edge is 400px`);
    }
  }
  check(ecoEarthPack.packId === 'eco-earth-day-v1' && ecoEarthPack.version === '1.0.0', 'Earth Day Eco pack identity and version are current');
  check(ecoEarthPack.assets.length === 10, `Earth Day Eco pack has ${ecoEarthPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(ecoEarthPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 2, frame: 1, sticker: 6, badge: 1 }),
    'Earth Day Eco pack contains two backdrops, one frame, six stickers and one badge',
  );
  check(parseManifest(ecoEarthPack).packId === 'eco-earth-day-v1', 'Earth Day Eco manifest passes runtime parsing');
  for (const id of ['eco-green-bg-sage-botanical-portrait', 'eco-green-bg-sunny-meadow-wide']) {
    const asset = ecoEarthPack.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: required Earth Day backdrop is present`);
    if (!asset) continue;
    const full = `public/asset-packs/eco-earth-day-v1/${asset.full}`;
    const thumb = `public/asset-packs/eco-earth-day-v1/${asset.thumb}`;
    check(asset.layer === 'backdrop' && existsSync(full) && existsSync(thumb), `${id}: backdrop and thumbnail files exist`);
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      check((await alphaStats(image)).opaque === 1, `${id}: backdrop stays full-bleed and opaque`);
      check(Math.max(thumbImage.width, thumbImage.height) === 400, `${id}: thumbnail long edge is 400px`);
    }
  }
  check(filipinoHeritagePack.packId === 'school-filipino-heritage-v1' && filipinoHeritagePack.version === '1.0.0', 'Filipino Heritage pack identity and version are current');
  check(filipinoHeritagePack.assets.length === 10, `Filipino Heritage pack has ${filipinoHeritagePack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(filipinoHeritagePack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 2, frame: 1, sticker: 6, badge: 1 }),
    'Filipino Heritage pack contains two backdrops, one frame, six stickers and one badge',
  );
  check(parseManifest(filipinoHeritagePack).packId === 'school-filipino-heritage-v1', 'Filipino Heritage manifest passes runtime parsing');
  for (const id of ['heritage-bg-ivory-weave-portrait', 'heritage-bg-navy-sunray-wide']) {
    const asset = filipinoHeritagePack.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: required Filipino Heritage backdrop is present`);
    if (!asset) continue;
    const full = `public/asset-packs/school-filipino-heritage-v1/${asset.full}`;
    const thumb = `public/asset-packs/school-filipino-heritage-v1/${asset.thumb}`;
    check(asset.layer === 'backdrop' && existsSync(full) && existsSync(thumb), `${id}: backdrop and thumbnail files exist`);
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      check((await alphaStats(image)).opaque === 1, `${id}: backdrop stays full-bleed and opaque`);
      check(Math.max(thumbImage.width, thumbImage.height) === 400, `${id}: thumbnail long edge is 400px`);
    }
  }
  check(nutritionMonthPack.packId === 'school-nutrition-v1' && nutritionMonthPack.version === '1.0.0', 'Nutrition Month pack identity and version are current');
  check(nutritionMonthPack.assets.length === 10, `Nutrition Month pack has ${nutritionMonthPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(nutritionMonthPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 2, frame: 1, sticker: 6, badge: 1 }),
    'Nutrition Month pack contains two backdrops, one frame, six stickers and one badge',
  );
  check(parseManifest(nutritionMonthPack).packId === 'school-nutrition-v1', 'Nutrition Month manifest passes runtime parsing');
  for (const id of ['nutrition-bg-harvest-garden-portrait', 'nutrition-bg-healthy-plate-wide']) {
    const asset = nutritionMonthPack.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: required Nutrition Month backdrop is present`);
    if (!asset) continue;
    const full = `public/asset-packs/school-nutrition-v1/${asset.full}`;
    const thumb = `public/asset-packs/school-nutrition-v1/${asset.thumb}`;
    check(asset.layer === 'backdrop' && existsSync(full) && existsSync(thumb), `${id}: backdrop and thumbnail files exist`);
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      check((await alphaStats(image)).opaque === 1, `${id}: backdrop stays full-bleed and opaque`);
      check(Math.max(thumbImage.width, thumbImage.height) === 400, `${id}: thumbnail long edge is 400px`);
    }
  }
  check(earlyGradesPack.packId === 'school-early-grades-v1' && earlyGradesPack.version === '1.0.0', 'Early Grades pack identity and version are current');
  check(earlyGradesPack.assets.length === 10, `Early Grades pack has ${earlyGradesPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(earlyGradesPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 2, frame: 1, sticker: 6, badge: 1 }),
    'Early Grades pack contains two backdrops, one frame, six stickers and one badge',
  );
  check(parseManifest(earlyGradesPack).packId === 'school-early-grades-v1', 'Early Grades manifest passes runtime parsing');
  for (const id of ['early-bg-sunny-sky-portrait', 'early-bg-moving-up-meadow-wide']) {
    const asset = earlyGradesPack.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: required Early Grades backdrop is present`);
    if (!asset) continue;
    const full = `public/asset-packs/school-early-grades-v1/${asset.full}`;
    const thumb = `public/asset-packs/school-early-grades-v1/${asset.thumb}`;
    check(asset.layer === 'backdrop' && existsSync(full) && existsSync(thumb), `${id}: backdrop and thumbnail files exist`);
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      check((await alphaStats(image)).opaque === 1, `${id}: backdrop stays full-bleed and opaque`);
      check(Math.max(thumbImage.width, thumbImage.height) === 400, `${id}: thumbnail long edge is 400px`);
    }
  }
  check(schoolClubsDigitalPack.packId === 'school-clubs-digital-v1' && schoolClubsDigitalPack.version === '1.0.0', 'School Clubs & Digital pack identity and version are current');
  check(schoolClubsDigitalPack.assets.length === 10, `School Clubs & Digital pack has ${schoolClubsDigitalPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolClubsDigitalPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 2, frame: 1, sticker: 6, badge: 1 }),
    'School Clubs & Digital pack contains two backdrops, one frame, six stickers and one badge',
  );
  check(parseManifest(schoolClubsDigitalPack).packId === 'school-clubs-digital-v1', 'School Clubs & Digital manifest passes runtime parsing');
  for (const id of ['clubs-bg-indigo-grid-portrait', 'clubs-bg-editorial-glass-wide']) {
    const asset = schoolClubsDigitalPack.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: required School Clubs & Digital backdrop is present`);
    if (!asset) continue;
    const full = `public/asset-packs/school-clubs-digital-v1/${asset.full}`;
    const thumb = `public/asset-packs/school-clubs-digital-v1/${asset.thumb}`;
    check(asset.layer === 'backdrop' && existsSync(full) && existsSync(thumb), `${id}: backdrop and thumbnail files exist`);
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      check((await alphaStats(image)).opaque === 1, `${id}: backdrop stays full-bleed and opaque`);
      check(Math.max(thumbImage.width, thumbImage.height) === 400, `${id}: thumbnail long edge is 400px`);
    }
  }
  check(classroomHumanActionsPack.packId === 'classroom-human-actions-v1' && classroomHumanActionsPack.version === '1.0.0', 'Classroom Human Actions pack identity and version are current');
  check(classroomHumanActionsPack.assets.length === 10, `Classroom Human Actions pack has ${classroomHumanActionsPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(classroomHumanActionsPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'Classroom Human Actions pack contains ten action stickers',
  );
  check(parseManifest(classroomHumanActionsPack).packId === 'classroom-human-actions-v1', 'Classroom Human Actions manifest passes runtime parsing');
  check(schoolSportsActionsPack.packId === 'school-sports-actions-v1' && schoolSportsActionsPack.version === '1.0.0', 'School Sports Actions pack identity and version are current');
  check(schoolSportsActionsPack.assets.length === 10, `School Sports Actions pack has ${schoolSportsActionsPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolSportsActionsPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'School Sports Actions pack contains ten sport-action stickers',
  );
  check(parseManifest(schoolSportsActionsPack).packId === 'school-sports-actions-v1', 'School Sports Actions manifest passes runtime parsing');
  check(schoolArtsActionsPack.packId === 'school-arts-actions-v1' && schoolArtsActionsPack.version === '1.0.0', 'School Arts Actions pack identity and version are current');
  check(schoolArtsActionsPack.assets.length === 10, `School Arts Actions pack has ${schoolArtsActionsPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolArtsActionsPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'School Arts Actions pack contains ten creative-action stickers',
  );
  check(parseManifest(schoolArtsActionsPack).packId === 'school-arts-actions-v1', 'School Arts Actions manifest passes runtime parsing');
  check(schoolCommunityActionsPack.packId === 'school-community-actions-v1' && schoolCommunityActionsPack.version === '1.0.0', 'School Community Actions pack identity and version are current');
  check(schoolCommunityActionsPack.assets.length === 10, `School Community Actions pack has ${schoolCommunityActionsPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolCommunityActionsPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'School Community Actions pack contains ten community-action stickers',
  );
  check(parseManifest(schoolCommunityActionsPack).packId === 'school-community-actions-v1', 'School Community Actions manifest passes runtime parsing');
  check(schoolCampusActionsPack.packId === 'school-campus-actions-v1' && schoolCampusActionsPack.version === '1.0.0', 'School Campus Actions pack identity and version are current');
  check(schoolCampusActionsPack.assets.length === 10, `School Campus Actions pack has ${schoolCampusActionsPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolCampusActionsPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'School Campus Actions pack contains ten campus-action stickers',
  );
  check(parseManifest(schoolCampusActionsPack).packId === 'school-campus-actions-v1', 'School Campus Actions manifest passes runtime parsing');
  check(schoolTeacherLifeActionsPack.packId === 'school-teacher-life-actions-v1' && schoolTeacherLifeActionsPack.version === '1.0.0', 'Teacher Life Actions pack identity and version are current');
  check(schoolTeacherLifeActionsPack.assets.length === 10, `Teacher Life Actions pack has ${schoolTeacherLifeActionsPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolTeacherLifeActionsPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'Teacher Life Actions pack contains ten educator and school-event stickers',
  );
  check(parseManifest(schoolTeacherLifeActionsPack).packId === 'school-teacher-life-actions-v1', 'Teacher Life Actions manifest passes runtime parsing');
  check(schoolElementaryBoysPack.packId === 'school-elementary-boys-v1' && schoolElementaryBoysPack.version === '1.0.0', 'Elementary Boys pack identity and version are current');
  check(schoolElementaryBoysPack.assets.length === 10, `Elementary Boys pack has ${schoolElementaryBoysPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolElementaryBoysPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'Elementary Boys pack contains ten text-free elementary pupil stickers',
  );
  check(parseManifest(schoolElementaryBoysPack).packId === 'school-elementary-boys-v1', 'Elementary Boys manifest passes runtime parsing');
  check(schoolElementaryGirlsPack.packId === 'school-elementary-girls-v1' && schoolElementaryGirlsPack.version === '1.0.0', 'Elementary Girls pack identity and version are current');
  check(schoolElementaryGirlsPack.assets.length === 10, `Elementary Girls pack has ${schoolElementaryGirlsPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolElementaryGirlsPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'Elementary Girls pack contains ten text-free elementary pupil stickers',
  );
  check(parseManifest(schoolElementaryGirlsPack).packId === 'school-elementary-girls-v1', 'Elementary Girls manifest passes runtime parsing');
  check(schoolTeacherCharactersPack.packId === 'school-teacher-characters-v1' && schoolTeacherCharactersPack.version === '1.0.0', 'Teacher Characters pack identity and version are current');
  check(schoolTeacherCharactersPack.assets.length === 10, `Teacher Characters pack has ${schoolTeacherCharactersPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolTeacherCharactersPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'Teacher Characters pack contains ten text-free educator stickers',
  );
  check(parseManifest(schoolTeacherCharactersPack).packId === 'school-teacher-characters-v1', 'Teacher Characters manifest passes runtime parsing');
  check(schoolCommunityCharactersPack.packId === 'school-community-characters-v1' && schoolCommunityCharactersPack.version === '1.0.0', 'Community Characters pack identity and version are current');
  check(schoolCommunityCharactersPack.assets.length === 10, `Community Characters pack has ${schoolCommunityCharactersPack.assets.length} assets, expected 10`);
  check(
    JSON.stringify(schoolCommunityCharactersPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ sticker: 10 }),
    'Community Characters pack contains ten text-free parent and community stickers',
  );
  check(parseManifest(schoolCommunityCharactersPack).packId === 'school-community-characters-v1', 'Community Characters manifest passes runtime parsing');
  check(schoolStemPack.packId === 'school-stem-v1' && schoolStemPack.version === '1.1.0', 'School STEM pack identity and version are current');
  check(schoolStemPack.assets.length === 20, `School STEM pack has ${schoolStemPack.assets.length} assets, expected 20`);
  check(
    JSON.stringify(schoolStemPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 3, frame: 3, sticker: 11, badge: 3 }),
    'School STEM pack contains three backdrops, three frames, eleven stickers and three badges',
  );
  const parsedSchoolStemPack = parseManifest(schoolStemPack);
  check(parsedSchoolStemPack.packId === 'school-stem-v1', 'School STEM manifest passes runtime parsing');
  const stemBackdrop = schoolStemPack.assets.find((asset) => asset.id === 'stem-bg-discovery-classroom-portrait');
  check(!!stemBackdrop, 'School STEM discovery-classroom backdrop is present');
  if (stemBackdrop) {
    const full = `public/asset-packs/school-stem-v1/${stemBackdrop.full}`;
    const thumb = `public/asset-packs/school-stem-v1/${stemBackdrop.thumb}`;
    check(stemBackdrop.layer === 'backdrop', 'School STEM discovery-classroom art uses the backdrop layer');
    check(existsSync(full) && existsSync(thumb), 'School STEM discovery-classroom full image and thumbnail exist');
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      const alpha = await alphaStats(image);
      check(alpha.opaque === 1, 'School STEM discovery-classroom backdrop remains opaque and full bleed');
      check(Math.max(thumbImage.width, thumbImage.height) === 400, 'School STEM discovery-classroom thumbnail long edge is 400px');
    }
  }
  check(drrmClinicPack.packId === 'drrm-clinic-v1' && drrmClinicPack.version === '1.1.0', 'DRRM & School Health pack identity and version are current');
  check(drrmClinicPack.assets.length === 20, `DRRM & School Health pack has ${drrmClinicPack.assets.length} assets, expected 20`);
  check(
    JSON.stringify(drrmClinicPack.assets.reduce((counts, asset) => (counts[asset.layer] = (counts[asset.layer] || 0) + 1, counts), {})) === JSON.stringify({ backdrop: 3, frame: 3, sticker: 11, badge: 3 }),
    'DRRM & School Health pack contains three backdrops, three frames, eleven stickers and three badges',
  );
  check(parseManifest(drrmClinicPack).packId === 'drrm-clinic-v1', 'DRRM & School Health manifest passes runtime parsing');
  const drrmBackdrop = drrmClinicPack.assets.find((asset) => asset.id === 'drrm-bg-wellness-response-portrait');
  check(!!drrmBackdrop, 'DRRM wellness-and-response backdrop is present');
  if (drrmBackdrop) {
    const full = `public/asset-packs/drrm-clinic-v1/${drrmBackdrop.full}`;
    const thumb = `public/asset-packs/drrm-clinic-v1/${drrmBackdrop.thumb}`;
    check(drrmBackdrop.layer === 'backdrop', 'DRRM wellness-and-response art uses the backdrop layer');
    check(existsSync(full) && existsSync(thumb), 'DRRM wellness-and-response full image and thumbnail exist');
    if (existsSync(full) && existsSync(thumb)) {
      const image = await loadImage(full);
      const thumbImage = await loadImage(thumb);
      const alpha = await alphaStats(image);
      check(alpha.opaque === 1, 'DRRM wellness-and-response backdrop remains opaque and full bleed');
      check(Math.max(thumbImage.width, thumbImage.height) === 400, 'DRRM wellness-and-response thumbnail long edge is 400px');
    }
  }
  const parsedReadingCornerPack = parseManifest(readingCornerPack);
  check(parsedReadingCornerPack.packId === 'reading-corner-v2', 'Reading Corner v2 manifest passes runtime parsing');
  check(readingCornerPack.packId === 'reading-corner-v2', 'Reading Corner v2 manifest has the expected pack id');
  check(readingCornerPack.assets.length === 15, `Reading Corner v2 manifest has ${readingCornerPack.assets.length} assets, expected 15`);
  const readingCornerAssets = [
    { id: 'rc-sticker-filipino-storybook-stack', label: 'Filipino Storybook Stack', layer: 'sticker', width: 1024, height: 768, alpha: true },
    { id: 'rc-sticker-lantern-reading-arch', label: 'Lantern Reading Arch', layer: 'sticker', width: 1024, height: 768, alpha: true },
    { id: 'rc-bg-cosmic-library-wide', label: 'Cosmic Library Panorama', layer: 'backdrop', width: 1400, height: 788, alpha: false },
    { id: 'rc-sticker-astronaut-kid-reader', label: 'Astronaut Kid Reader', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-sticker-rocket-bookshelf', label: 'Rocket Bookshelf', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-icon-clean-hands-book', label: 'Clean Hands Protect Books', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-icon-quiet-reading', label: 'Quiet Reading', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-icon-bookmark-care', label: 'Bookmark & Page Care', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-icon-return-shelf', label: 'Return Books to the Shelf', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-sticker-reading-trail-milestone', label: 'Reading Trail Milestone', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-sticker-clock-open-book', label: 'Reading Time Clock & Open Book', layer: 'sticker', width: 1024, height: 1024, alpha: true },
    { id: 'rc-badge-batang-mambabasa-seal', label: 'Batang Mambabasa Reading Champion Seal', layer: 'badge', width: 1024, height: 1024, alpha: true },
    { id: 'rc-frame-wooden-nook-portrait', label: 'Storybooks & Pothos Reading Border', layer: 'frame', width: 767, height: 1024, alpha: true },
    { id: 'rc-frame-storybook-moon-banner', label: 'Moonlit Storybook Banner Frame', layer: 'frame', width: 1024, height: 756, alpha: true },
    { id: 'rc-sticker-open-storybook-cushion', label: 'Open Storybook on a Knitted Cushion', layer: 'sticker', width: 1024, height: 698, alpha: true },
  ];
  const readingCornerById = new Map(readingCornerPack.assets.map((asset) => [asset.id, asset]));
  const readingCornerSharedTags = ['reading-corner', 'champs-reading', 'literacy', 'nrp'];
  async function alphaStats(image) {
    const canvas = createCanvas(image.width, image.height);
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let transparent = 0;
    let opaque = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] === 0) transparent += 1;
      if (pixels[i] === 255) opaque += 1;
    }
    const total = image.width * image.height;
    return { transparent: transparent / total, opaque: opaque / total, corners: [[0, 0], [image.width - 1, 0], [0, image.height - 1], [image.width - 1, image.height - 1]].map(([x, y]) => pixels[(y * image.width + x) * 4 + 3]) };
  }
  for (const expected of readingCornerAssets) {
    const asset = readingCornerById.get(expected.id);
    check(!!asset, `${expected.id}: missing from the Reading Corner v2 manifest`);
    if (!asset) continue;
    check(asset.label === expected.label, `${expected.id}: expected label "${expected.label}", got "${asset.label}"`);
    check(asset.layer === expected.layer, `${expected.id}: expected layer "${expected.layer}", got "${asset.layer}"`);
    check(asset.width === expected.width && asset.height === expected.height, `${expected.id}: manifest dimensions are ${asset.width}×${asset.height}, expected ${expected.width}×${expected.height}`);
    check(asset.full === `full/${expected.id}.webp`, `${expected.id}: full path does not match its id`);
    check(asset.thumb === `thumbs/${expected.id}.webp`, `${expected.id}: thumb path does not match its id`);
    check(readingCornerSharedTags.every((tag) => asset.tags.includes(tag)), `${expected.id}: missing shared pack tags`);
    const full = `public/asset-packs/reading-corner-v2/${asset.full}`;
    const thumb = `public/asset-packs/reading-corner-v2/${asset.thumb}`;
    check(existsSync(full), `${expected.id}: full image is missing`);
    check(existsSync(thumb), `${expected.id}: thumbnail is missing`);
    if (!existsSync(full) || !existsSync(thumb)) continue;
    const fullImage = await loadImage(full);
    const thumbImage = await loadImage(thumb);
    check(fullImage.width === expected.width && fullImage.height === expected.height, `${expected.id}: full image is ${fullImage.width}×${fullImage.height}, expected ${expected.width}×${expected.height}`);
    check(Math.max(thumbImage.width, thumbImage.height) === 400, `${expected.id}: thumbnail long edge is ${Math.max(thumbImage.width, thumbImage.height)}px, expected exactly 400px`);
    check(Math.abs(thumbImage.width / thumbImage.height - expected.width / expected.height) < 0.002, `${expected.id}: thumbnail aspect ratio differs from its full image`);
    const fullAlpha = await alphaStats(fullImage);
    const thumbAlpha = await alphaStats(thumbImage);
    if (expected.alpha) {
      check(fullAlpha.corners.every((alpha) => alpha === 0), `${expected.id}: full image must have transparent corners`);
      check(thumbAlpha.corners.every((alpha) => alpha === 0), `${expected.id}: thumbnail must have transparent corners`);
      check(fullAlpha.transparent > 0.05, `${expected.id}: full cut-out has only ${(fullAlpha.transparent * 100).toFixed(1)}% transparent pixels`);
      check(thumbAlpha.transparent > 0.05, `${expected.id}: thumbnail cut-out has only ${(thumbAlpha.transparent * 100).toFixed(1)}% transparent pixels`);
    } else {
      check(fullAlpha.opaque === 1 && thumbAlpha.opaque === 1, `${expected.id}: backdrop should remain full-bleed and opaque`);
    }
  }
  const newPackAssets = [
    ...schoolCommunityCharactersPack.assets.map((asset) => ({ packId: 'school-community-characters-v1', pack: schoolCommunityCharactersPack, id: asset.id, layer: 'sticker', tags: asset.tags })),
    ...schoolTeacherCharactersPack.assets.map((asset) => ({ packId: 'school-teacher-characters-v1', pack: schoolTeacherCharactersPack, id: asset.id, layer: 'sticker', tags: asset.tags })),
    ...schoolElementaryGirlsPack.assets.map((asset) => ({ packId: 'school-elementary-girls-v1', pack: schoolElementaryGirlsPack, id: asset.id, layer: 'sticker', tags: asset.tags })),
    ...schoolElementaryBoysPack.assets.map((asset) => ({ packId: 'school-elementary-boys-v1', pack: schoolElementaryBoysPack, id: asset.id, layer: 'sticker', tags: asset.tags })),
    ...schoolTeacherLifeActionsPack.assets.map((asset) => ({ packId: 'school-teacher-life-actions-v1', pack: schoolTeacherLifeActionsPack, id: asset.id, layer: 'sticker', tags: asset.tags })),
    ...schoolCampusActionsPack.assets.map((asset) => ({ packId: 'school-campus-actions-v1', pack: schoolCampusActionsPack, id: asset.id, layer: 'sticker', tags: asset.tags })),
    ...schoolCommunityActionsPack.assets.map((asset) => ({ packId: 'school-community-actions-v1', pack: schoolCommunityActionsPack, id: asset.id, layer: 'sticker', tags: asset.tags })),
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-painting-canvas', layer: 'sticker', tags: ['school-arts-actions-v1', 'painting', 'visual-arts'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-clay-sculpture', layer: 'sticker', tags: ['school-arts-actions-v1', 'sculpture', 'clay'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-guitar-performance', layer: 'sticker', tags: ['school-arts-actions-v1', 'music', 'guitar'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-hand-drum', layer: 'sticker', tags: ['school-arts-actions-v1', 'music', 'hand-drum'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-student-choir', layer: 'sticker', tags: ['school-arts-actions-v1', 'music', 'choir'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-theater-curtain-call', layer: 'sticker', tags: ['school-arts-actions-v1', 'theater', 'drama'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-folk-dance-pair', layer: 'sticker', tags: ['school-arts-actions-v1', 'folk-dance', 'filipino-culture'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-student-photography', layer: 'sticker', tags: ['school-arts-actions-v1', 'photography', 'creative'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-paper-craft', layer: 'sticker', tags: ['school-arts-actions-v1', 'crafts', 'origami'] },
    { packId: 'school-arts-actions-v1', pack: schoolArtsActionsPack, id: 'arts-action-dance-movement', layer: 'sticker', tags: ['school-arts-actions-v1', 'dance', 'performance'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-relay-baton', layer: 'sticker', tags: ['school-sports-actions-v1', 'track-and-field', 'relay'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-volleyball-spike', layer: 'sticker', tags: ['school-sports-actions-v1', 'intramurals', 'volleyball'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-basketball-dribble', layer: 'sticker', tags: ['school-sports-actions-v1', 'intramurals', 'basketball'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-soccer-kick', layer: 'sticker', tags: ['school-sports-actions-v1', 'intramurals', 'soccer'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-badminton-smash', layer: 'sticker', tags: ['school-sports-actions-v1', 'intramurals', 'badminton'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-sepak-takraw', layer: 'sticker', tags: ['school-sports-actions-v1', 'sepak-takraw', 'filipino-sports'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-table-tennis-serve', layer: 'sticker', tags: ['school-sports-actions-v1', 'intramurals', 'table-tennis'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-arnis-practice', layer: 'sticker', tags: ['school-sports-actions-v1', 'arnis', 'filipino-sports'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-hurdle-jump', layer: 'sticker', tags: ['school-sports-actions-v1', 'track-and-field', 'hurdles'] },
    { packId: 'school-sports-actions-v1', pack: schoolSportsActionsPack, id: 'sport-action-swim-finish', layer: 'sticker', tags: ['school-sports-actions-v1', 'intramurals', 'swimming'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-students-reading-together', layer: 'sticker', tags: ['classroom-human-actions-v1', 'students', 'reading'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-student-presenting', layer: 'sticker', tags: ['classroom-human-actions-v1', 'presentation', 'leadership'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-teacher-mentoring', layer: 'sticker', tags: ['classroom-human-actions-v1', 'teacher', 'mentoring'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-student-science-experiment', layer: 'sticker', tags: ['classroom-human-actions-v1', 'science', 'experiment'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-students-project-team', layer: 'sticker', tags: ['classroom-human-actions-v1', 'collaboration', 'teamwork'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-student-painting', layer: 'sticker', tags: ['classroom-human-actions-v1', 'painting', 'creative'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-graduate-celebrating', layer: 'sticker', tags: ['classroom-human-actions-v1', 'graduation', 'moving-up'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-student-raising-hand', layer: 'sticker', tags: ['classroom-human-actions-v1', 'participation', 'classroom'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-inclusive-friends', layer: 'sticker', tags: ['classroom-human-actions-v1', 'inclusive-education', 'wheelchair'] },
    { packId: 'classroom-human-actions-v1', pack: classroomHumanActionsPack, id: 'human-classroom-teacher-high-five', layer: 'sticker', tags: ['classroom-human-actions-v1', 'teacher', 'encouragement'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-frame-tech-editorial', layer: 'frame', tags: ['school-clubs-digital-v1', 'technology', 'telemetry'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-sticker-press-camera', layer: 'sticker', tags: ['school-clubs-digital-v1', 'journalism', 'camera'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-sticker-microphone', layer: 'sticker', tags: ['school-clubs-digital-v1', 'broadcasting', 'microphone'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-sticker-robot-mascot', layer: 'sticker', tags: ['school-clubs-digital-v1', 'robotics', 'robot'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-sticker-laptop-creation', layer: 'sticker', tags: ['school-clubs-digital-v1', 'digital-creation', 'laptop'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-sticker-press-pen-broadsheet', layer: 'sticker', tags: ['school-clubs-digital-v1', 'journalism', 'broadsheet'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-sticker-esports-controller', layer: 'sticker', tags: ['school-clubs-digital-v1', 'esports', 'controller'] },
    { packId: 'school-clubs-digital-v1', pack: schoolClubsDigitalPack, id: 'clubs-badge-tech-crest', layer: 'badge', tags: ['school-clubs-digital-v1', 'club-crest', 'blank'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-frame-toy-block-scallop', layer: 'frame', tags: ['school-early-grades-v1', 'kindergarten', 'toy-blocks'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-sticker-toy-blocks', layer: 'sticker', tags: ['school-early-grades-v1', 'toy-blocks', 'blank'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-sticker-teddy-graduate', layer: 'sticker', tags: ['school-early-grades-v1', 'moving-up', 'graduation'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-sticker-toy-train', layer: 'sticker', tags: ['school-early-grades-v1', 'toy-train', 'early-learning'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-sticker-wax-crayons', layer: 'sticker', tags: ['school-early-grades-v1', 'crayons', 'art'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-sticker-owl-books', layer: 'sticker', tags: ['school-early-grades-v1', 'owl', 'reading'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-sticker-puzzle-pinwheel', layer: 'sticker', tags: ['school-early-grades-v1', 'puzzle', 'curiosity'] },
    { packId: 'school-early-grades-v1', pack: earlyGradesPack, id: 'early-badge-kindergarten-rosette', layer: 'badge', tags: ['school-early-grades-v1', 'kindergarten', 'award'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-frame-leaf-vine-landscape', layer: 'frame', tags: ['school-nutrition-v1', 'nutrition-month', 'leafy-vine'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-sticker-fruit-basket', layer: 'sticker', tags: ['school-nutrition-v1', 'nutrition-month', 'fruit'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-sticker-vegetable-bunch', layer: 'sticker', tags: ['school-nutrition-v1', 'vegetables', 'pechay'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-sticker-healthy-plate', layer: 'sticker', tags: ['school-nutrition-v1', 'balanced-meal', 'fish'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-sticker-water-glass', layer: 'sticker', tags: ['school-nutrition-v1', 'hydration', 'calamansi'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-sticker-school-garden', layer: 'sticker', tags: ['school-nutrition-v1', 'school-garden', 'vegetables'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-sticker-family-cooking', layer: 'sticker', tags: ['school-nutrition-v1', 'home-cooking', 'healthy-food'] },
    { packId: 'school-nutrition-v1', pack: nutritionMonthPack, id: 'nutrition-badge-healthy-hero', layer: 'badge', tags: ['school-nutrition-v1', 'healthy-habits', 'champion'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-frame-gold-sampaguita-landscape', layer: 'frame', tags: ['school-filipino-heritage-v1', 'heritage', 'sampaguita'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-sticker-philippine-sun', layer: 'sticker', tags: ['school-filipino-heritage-v1', 'philippine-sun', 'eight-rays'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-sticker-flag-ribbon', layer: 'sticker', tags: ['school-filipino-heritage-v1', 'flag-colors', 'crimson'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-sticker-sampaguita-garland', layer: 'sticker', tags: ['school-filipino-heritage-v1', 'sampaguita', 'garland'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-sticker-bahay-kubo', layer: 'sticker', tags: ['school-filipino-heritage-v1', 'bahay-kubo', 'nipa'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-sticker-bamboo-abaca-fan', layer: 'sticker', tags: ['school-filipino-heritage-v1', 'bamboo', 'abaca'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-sticker-book-quill-scroll', layer: 'sticker', tags: ['school-filipino-heritage-v1', 'literature', 'quill'] },
    { packId: 'school-filipino-heritage-v1', pack: filipinoHeritagePack, id: 'heritage-badge-civic-medallion', layer: 'badge', tags: ['school-filipino-heritage-v1', 'independence-day', 'badge'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-frame-botanical-border', layer: 'frame', tags: ['eco-earth-day-v1', 'earth-day', 'botanical'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-sticker-earth-hands', layer: 'sticker', tags: ['eco-earth-day-v1', 'earth-day', 'globe'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-sticker-recycling-bins', layer: 'sticker', tags: ['eco-earth-day-v1', 'earth-day', 'recycling'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-sticker-seedling-garden-kit', layer: 'sticker', tags: ['eco-earth-day-v1', 'earth-day', 'seedling'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-sticker-zero-waste-tote', layer: 'sticker', tags: ['eco-earth-day-v1', 'earth-day', 'zero-waste'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-sticker-renewable-energy', layer: 'sticker', tags: ['eco-earth-day-v1', 'earth-day', 'renewable-energy'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-sticker-birdhouse', layer: 'sticker', tags: ['eco-earth-day-v1', 'earth-day', 'birdhouse'] },
    { packId: 'eco-earth-day-v1', pack: ecoEarthPack, id: 'eco-green-badge-champion-leaf-wreath', layer: 'badge', tags: ['eco-earth-day-v1', 'earth-day', 'eco-champion'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-frame-supplies-border', layer: 'frame', tags: ['school-welcome-pta-v1', 'school-supplies', 'notebook'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-sticker-backpack', layer: 'sticker', tags: ['school-welcome-pta-v1', 'back-to-school', 'backpack'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-sticker-books-apple', layer: 'sticker', tags: ['school-welcome-pta-v1', 'school-books', 'apple'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-sticker-study-notebook', layer: 'sticker', tags: ['school-welcome-pta-v1', 'notebook', 'study'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-sticker-school-bus', layer: 'sticker', tags: ['school-welcome-pta-v1', 'school-bus', 'transportation'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-sticker-schoolhouse-arch', layer: 'sticker', tags: ['school-welcome-pta-v1', 'schoolhouse', 'welcome'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-sticker-family-partnership', layer: 'sticker', tags: ['school-welcome-pta-v1', 'pta', 'family'] },
    { packId: 'school-welcome-pta-v1', pack: schoolWelcomePack, id: 'welcome-badge-enrollment-seal', layer: 'badge', tags: ['school-welcome-pta-v1', 'enrollment', 'laurel'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-frame-clinic-cross-border', layer: 'frame', tags: ['drrm-clinic-v1', 'drrm', 'medical-cross'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-frame-evacuation-header', layer: 'frame', tags: ['drrm-clinic-v1', 'drrm', 'evacuation'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-sticker-response-volunteers', layer: 'sticker', tags: ['drrm-clinic-v1', 'drrm', 'student-volunteers'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-sticker-flood-ready-kit', layer: 'sticker', tags: ['drrm-clinic-v1', 'drrm', 'flood'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-sticker-school-triage', layer: 'sticker', tags: ['drrm-clinic-v1', 'drrm', 'school-nurse'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-sticker-dental-health', layer: 'sticker', tags: ['drrm-clinic-v1', 'drrm', 'dental-health'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-sticker-calm-breathing', layer: 'sticker', tags: ['drrm-clinic-v1', 'drrm', 'mental-wellness'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-badge-preparedness-shield', layer: 'badge', tags: ['drrm-clinic-v1', 'drrm', 'preparedness'] },
    { packId: 'drrm-clinic-v1', pack: drrmClinicPack, id: 'drrm-badge-wellness-heart', layer: 'badge', tags: ['drrm-clinic-v1', 'drrm', 'wellness'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-frame-blueprint-portrait', layer: 'frame', tags: ['school-stem-v1', 'stem', 'blueprint'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-frame-circuit-header', layer: 'frame', tags: ['school-stem-v1', 'stem', 'circuit'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-sticker-engineering-bridge', layer: 'sticker', tags: ['school-stem-v1', 'stem', 'engineering'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-sticker-weather-station', layer: 'sticker', tags: ['school-stem-v1', 'stem', 'weather'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-sticker-water-filter', layer: 'sticker', tags: ['school-stem-v1', 'stem', 'water'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-sticker-pulley-lab', layer: 'sticker', tags: ['school-stem-v1', 'stem', 'physics'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-sticker-codebot', layer: 'sticker', tags: ['school-stem-v1', 'stem', 'robotics'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-badge-science-explorer', layer: 'badge', tags: ['school-stem-v1', 'stem', 'science'] },
    { packId: 'school-stem-v1', pack: schoolStemPack, id: 'stem-badge-math-innovator', layer: 'badge', tags: ['school-stem-v1', 'stem', 'math'] },
    { packId: 'champs-cultural-v1', pack: culturalPack, id: 'badge-hablon-sampaguita-medallion', layer: 'badge', tags: ['cultural', 'hablon', 'sampaguita'] },
    { packId: 'champs-cultural-v1', pack: culturalPack, id: 'badge-heritage-ribbon-rosette', layer: 'badge', tags: ['cultural', 'heritage', 'rosette'] },
    { packId: 'champs-cultural-v1', pack: culturalPack, id: 'sticker-parol-capiz-miniature', layer: 'sticker', tags: ['cultural', 'parol', 'capiz'] },
    { packId: 'champs-underwater-v1', pack: underwaterPack, id: 'badge-seashell-pearl-award', layer: 'badge', tags: ['underwater', 'seashell', 'pearls'] },
    { packId: 'champs-underwater-v1', pack: underwaterPack, id: 'badge-sailor-compass', layer: 'badge', tags: ['underwater', 'compass', 'starfish'] },
    { packId: 'school-valentines-v1', pack: valentinesPack, id: 'val-badge-wax-seal-heart', layer: 'badge', tags: ['valentines', 'heart', 'wax seal'] },
    { packId: 'school-valentines-v1', pack: valentinesPack, id: 'val-badge-satin-rosette', layer: 'badge', tags: ['valentines', 'heart', 'rosette'] },
  ];
  for (const { packId, pack, id, layer, tags } of newPackAssets) {
    const asset = pack.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: missing from the ${packId} manifest`);
    if (!asset) continue;
    check(asset.layer === layer, `${id}: expected ${layer} layer, got ${asset.layer}`);
    check(tags.every((tag) => asset.tags.includes(tag)), `${id}: missing required tags ${tags.filter((tag) => !asset.tags.includes(tag)).join(', ')}`);
    const full = `public/asset-packs/${packId}/${asset.full}`;
    const thumb = `public/asset-packs/${packId}/${asset.thumb}`;
    check(existsSync(full), `${id}: full image is missing`);
    check(existsSync(thumb), `${id}: thumbnail is missing`);
    if (!existsSync(full) || !existsSync(thumb)) continue;
    const fullImage = await loadImage(full);
    const thumbImage = await loadImage(thumb);
    check(fullImage.width === asset.width && fullImage.height === asset.height, `${id}: manifest dimensions disagree with its full image`);
    check(Math.max(thumbImage.width, thumbImage.height) === 400, `${id}: thumbnail long edge should be 400px`);
    const fullAlpha = await alphaStats(fullImage);
    check(fullAlpha.corners.every((alpha) => alpha === 0), `${id}: badge/sticker needs a real transparent cutout`);
    check(fullAlpha.transparent > 0.05, `${id}: cutout has too little transparent area`);
  }
  const schoolAssets = new Map(schoolPack.assets.map((asset) => [asset.id, asset]));
  const coverPackImages = [
    ['school-programs-v1', 'sp-sticker-faculty-meeting-books-apple-v1'],
    ['school-programs-v1', 'sp-sticker-faculty-meeting-color-folders-v1'],
    ['school-programs-v1', 'sp-backdrop-buwan-ng-wika-school-entrance-v1'],
    ['school-programs-v1', 'sp-backdrop-faculty-meeting-staff-room-v1'],
    ['school-programs-v1', 'sp-backdrop-gad-inclusive-classroom-v1'],
    ['school-programs-v1', 'sp-backdrop-gad-counseling-room-v1'],
    ['storybook-reading-v1', 'bg-treehouse-library-wide'],
  ];
  const packManifests = new Map([
    ['school-programs-v1', schoolPack],
    ['storybook-reading-v1', storybookPack],
  ]);
  for (const [packId, id] of coverPackImages) {
    const pack = packManifests.get(packId);
    const asset = pack?.assets.find((candidate) => candidate.id === id);
    check(!!asset, `${id}: missing from the ${packId} manifest`);
    if (!asset) continue;
    check(asset.full === `full/${id}.webp`, `${id}: incorrect full-size manifest path`);
    check(asset.thumb === `thumbs/${id}.webp`, `${id}: incorrect thumbnail manifest path`);
    check(existsSync(`public/asset-packs/${packId}/full/${id}.webp`), `${id}: full-size image is missing`);
    check(existsSync(`public/asset-packs/${packId}/thumbs/${id}.webp`), `${id}: thumbnail is missing`);
  }
  const campusAssetById = new Map(campusAssets.map((asset) => [asset.id, asset]));
  const campusAssetUses = new Map(campusAssets.map((asset) => [asset.id, 0]));
  const depedClassroomAssetById = new Map(depedClassroomPack.assets.map((asset) => [asset.id, asset]));
  const depedClassroomAssetUses = new Map(depedClassroomPack.assets.map((asset) => [asset.id, 0]));
  const depedArtTemplates = [
    ['deped-birthday-chart', 'sticker-birthday-cake'],
    ['deped-birthday-chart', 'sticker-party-balloons'],
    ['deped-desk-nameplates-4up', 'frame-desk-nameplate'],
    ['deped-classroom-rules', 'backdrop-classroom-board'],
    ['deped-classroom-rules', 'sticker-classroom-values'],
    ['deped-classroom-rules', 'badge-merit-seal'],
    ['deped-corner-child-protection', 'sticker-child-protection'],
    ['deped-corner-gulayan', 'sticker-vegetable-crate'],
    ['deped-corner-drrm-safety', 'sticker-emergency-go-bag'],
    ['deped-corner-subject-stem', 'sticker-stem-tools'],
  ];
  for (const [templateId, assetId] of depedArtTemplates) {
    const template = byId.get(templateId);
    check(
      template?.project.pages.some((page) => page.elements.some((element) => element.type === 'image' && element.src.endsWith(`/full/${assetId}.webp`))),
      `${templateId}: expected to use DepEd Classroom pack art ${assetId}`,
    );
  }
  for (const expected of campusAssets) {
    const asset = schoolAssets.get(expected.id);
    check(!!asset, `${expected.id}: missing from the built-in School Programs manifest`);
    if (!asset) continue;
    check(asset.label === expected.label, `${expected.id}: expected label "${expected.label}", got "${asset.label}"`);
    check(asset.layer === expected.layer, `${expected.id}: expected layer "${expected.layer}", got "${asset.layer}"`);
    check(asset.width === expected.width && asset.height === expected.height, `${expected.id}: manifest dimensions are ${asset.width}×${asset.height}, expected ${expected.width}×${expected.height}`);
    check(asset.full === `full/${expected.id}.webp`, `${expected.id}: full path does not match its manifest id`);
    check(asset.thumb === `thumbs/${expected.id}.webp`, `${expected.id}: thumb path does not match its manifest id`);
    check(expected.tags.every((tag) => asset.tags.includes(tag)), `${expected.id}: missing required tags ${expected.tags.filter((tag) => !asset.tags.includes(tag)).join(', ')}`);
    const full = `public/asset-packs/school-programs-v1/${asset.full}`;
    const thumb = `public/asset-packs/school-programs-v1/${asset.thumb}`;
    check(existsSync(full), `${expected.id}: full image is missing`);
    check(existsSync(thumb), `${expected.id}: thumbnail is missing`);
    if (!existsSync(full) || !existsSync(thumb)) continue;
    const fullImage = await loadImage(full);
    const thumbImage = await loadImage(thumb);
    const fullWidth = fullImage.width;
    const fullHeight = fullImage.height;
    const thumbWidth = thumbImage.width;
    const thumbHeight = thumbImage.height;
    check(fullWidth === expected.width && fullHeight === expected.height, `${expected.id}: full image is ${fullWidth}×${fullHeight}, expected ${expected.width}×${expected.height}`);
    check(Math.max(thumbWidth, thumbHeight) === 400, `${expected.id}: thumbnail long edge is ${Math.max(thumbWidth, thumbHeight)}px, expected exactly 400px`);
    check(Math.abs(thumbWidth / thumbHeight - fullWidth / fullHeight) < 0.002, `${expected.id}: thumbnail aspect ratio differs from its full image`);
    if (expected.alpha) {
      const transparentCorners = (image) => {
        const canvas = createCanvas(image.width, image.height);
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        return [[0, 0], [image.width - 1, 0], [0, image.height - 1], [image.width - 1, image.height - 1]]
          .map(([x, y]) => context.getImageData(x, y, 1, 1).data[3] === 0);
      };
      check(transparentCorners(fullImage).every(Boolean), `${expected.id}: full image lacks genuine transparent corners (possible fake checkerboard)`);
      check(transparentCorners(thumbImage).every(Boolean), `${expected.id}: thumbnail lacks genuine transparent corners (possible fake checkerboard)`);
    }
  }

  for (const original of TEMPLATE_DEFINITIONS) {
    const live = byId.get(original.id);
    check(!!live, `${original.id}: missing from live template catalogue`);
    if (!live) continue;
    let originalText = 0;
    let originalUntagged = 0;
    let liveText = 0;
    let liveUntagged = 0;
    let geometryIssues = 0;
    let printHazards = 0;
    let heavyEffects = 0;
    let elementCount = 0;

    for (let pageIndex = 0; pageIndex < original.project.pages.length; pageIndex += 1) {
      const sourcePage = original.project.pages[pageIndex];
      const livePage = live.project.pages[pageIndex];
      counts.pages += 1;
      check(!!livePage, `${original.id}: page ${pageIndex + 1} disappeared during template enhancement`);
      if (!livePage) continue;
      for (const el of sourcePage.elements) {
        elementCount += 1;
        counts.elements += 1;
        for (const value of [el.x, el.y, el.width, el.height, el.rotation, el.zIndex]) {
          if (!validNumber(value)) geometryIssues += 1;
        }
        // Negative/off-page coordinates are valid for tiled tarpulin panels and bleed artwork.
        // Only malformed dimensions are structural errors here.
        if (el.width <= 0 || el.height <= 0) geometryIssues += 1;
        if (el.type === 'text') {
          originalText += 1;
          counts.text += 1;
          if (!el.fontRole) originalUntagged += 1;
          if (neon.has(String(el.color || '').toLowerCase())) printHazards += 1;
          if ((el.fontSize || 0) <= 12 && neon.has(String(el.color || '').toLowerCase())) printHazards += 1;
          if (el.shadow || el.textEffect === 'neon') heavyEffects += 1;
        }
        if (el.type === 'shape' && neon.has(String(el.fillColor || '').toLowerCase())) printHazards += 1;
        /*
         * A template dressed from the built-in kits is the one case `./assets/` does not cover.
         *
         * `check-performance` prices the renditions; it does not prove the file is there, and this audit
         * used to `void` the path outright. A pack piece now gets the four promises slideshow artwork
         * already keeps: the full cut exists, its thumb exists beside it, the art is locked, and it has a
         * name for the layers panel. A card that draws a missing file fails here by id.
         */
        if (el.type === 'image' && typeof el.src === 'string' && el.src.startsWith('./asset-packs/')) {
          const rel = el.src.replace(/^\.\//, '');
          const full = `public/${rel}`;
          const thumb = `public/${rel.replace('/full/', '/thumbs/')}`;
          if (!existsSync(full)) {
            check(false, `${original.id}: pack art missing — ${rel}`);
          } else if (!existsSync(thumb)) {
            check(false, `${original.id}: pack art has no rendition — ${rel.replace('/full/', '/thumbs/')}`);
          }
          if (!el.name) check(false, `${original.id}: pack art "${rel}" has no layer name`);
          if (el.locked !== true) check(false, `${original.id}: pack art "${rel}" must be locked`);
          const assetId = rel.split('/').at(-1)?.replace(/\.webp$/i, '');
          const campusAsset = campusAssetById.get(assetId);
          if (campusAsset) {
            campusAssetUses.set(assetId, campusAssetUses.get(assetId) + 1);
            check(rel.includes('/full/'), `${original.id}/${el.id}: generated campus imagery must use its full-size path`);
            check(el.aspectRatioLocked === true, `${original.id}/${el.id}: generated campus art must be aspect-ratio locked`);
            check(Math.abs(el.width / el.height - campusAsset.width / campusAsset.height) < 0.0001, `${original.id}/${el.id}: frame ratio ${el.width / el.height} does not match ${campusAsset.width}×${campusAsset.height}`);
          }
          const depedClassroomAsset = depedClassroomAssetById.get(assetId);
          if (depedClassroomAsset) {
            depedClassroomAssetUses.set(assetId, depedClassroomAssetUses.get(assetId) + 1);
            check(rel.includes('/full/'), `${original.id}/${el.id}: DepEd Classroom art must use its full-size path`);
            check(el.aspectRatioLocked === true, `${original.id}/${el.id}: DepEd Classroom art must be aspect-ratio locked`);
          }
          counts.packArt += 1;
        } else if (el.type === 'image' && typeof el.src === 'string' && el.src.startsWith('./')) {
          // Data-backed and runtime-generated images are not filesystem assets; `./assets/` existence is
          // covered by the asset and thumbnail gates.
        }
      }
      for (const el of livePage.elements) {
        if (el.type === 'text') {
          liveText += 1;
          if (!el.fontRole) liveUntagged += 1;
          const margins = livePage.margins;
          const safeRight = livePage.width - margins.right;
          const safeBottom = livePage.height - margins.bottom;
          /*
           * `Flyer` and `Program` join the exempt list for the theme-linked starters only.
           *
           * The rule this test enforces is right for a page of body copy: nothing should be set within the printer's
           * margin. It is the wrong rule for a *band*. A full-bleed header or footer — the thing that makes a flyer
           * or a handout look like a poster rather than a letter — has its copy inside the band, and the band starts
           * at the paper edge by definition, so the copy is inside the margin and always will be. The six
           * theme-linked templates are built around bands, so the safe-area test is scoped away from them rather
           * than the bands being redrawn as inset rectangles. `check:theme-templates` covers what replaces it: every
           * element inside the sheet, every word legible on its own backdrop in all six schemes.
           */
          const bandedLayout =
            THEME_STARTER_IDS.has(original.id) && ['Flyer', 'Program'].includes(original.category);
          const outsideSafeArea = !['Champs Reading', 'Certificate'].includes(original.category) && !bandedLayout && (
            el.x < margins.left - 1 ||
            el.y < margins.top - 1 ||
            el.x + el.width > safeRight + 1 ||
            el.y + el.height > safeBottom + 1
          );
          if (outsideSafeArea) {
            counts.safeMarginViolations += 1;
            check(false, `${original.id}: page ${pageIndex + 1} text "${String(el.text).slice(0, 36)}" crosses configured safe margins`);
          }
        }
      }
    }

    check(liveText >= originalText, `${original.id}: editable text elements were lost during enhancement`);
    check(liveUntagged === 0, `${original.id}: ${liveUntagged} live text elements lack semantic font roles`);
    check(geometryIssues === 0, `${original.id}: ${geometryIssues} invalid/off-page source element geometries`);
    check(printHazards === 0, `${original.id}: ${printHazards} exact neon palette hazards`);

    const issues = [];
    if (originalUntagged) issues.push(`${originalUntagged} text boxes lacked explicit font roles`);
    if (heavyEffects) issues.push(`${heavyEffects} text effects/shadows need visual review`);
    if (geometryIssues) issues.push(`${geometryIssues} geometry issues`);
    if (printHazards) issues.push(`${printHazards} neon print hazards`);
    const action = geometryIssues || printHazards ? 'Full Redesign' : originalUntagged ? 'Polish' : 'Keep';
    rows.push({ name: original.name, action, issues: issues.join('; ') || 'No structural flags' });
    counts.taggedText += liveText - liveUntagged;
  }

  for (const asset of campusAssets) {
    check(campusAssetUses.get(asset.id) > 0, `${asset.id}: generated imagery is registered but unused by the Campus Paper templates`);
  }
  for (const asset of depedClassroomPack.assets) {
    check(depedClassroomAssetUses.get(asset.id) > 0, `${asset.id}: DepEd Classroom art is registered but unused by its target posters`);
    check(asset.full === `full/${asset.id}.webp` && asset.thumb === `thumbs/${asset.id}.webp`, `${asset.id}: full/thumb paths must match its id`);
    const fullPath = `public/asset-packs/deped-classroom-v1/${asset.full}`;
    const thumbPath = `public/asset-packs/deped-classroom-v1/${asset.thumb}`;
    check(existsSync(fullPath), `${asset.id}: DepEd Classroom full-size artwork is missing`);
    check(existsSync(thumbPath), `${asset.id}: DepEd Classroom thumbnail is missing`);
    if (!existsSync(fullPath) || !existsSync(thumbPath)) continue;
    const fullImage = await loadImage(fullPath);
    const thumbImage = await loadImage(thumbPath);
    check(fullImage.width === asset.width && fullImage.height === asset.height, `${asset.id}: manifest dimensions disagree with the full image`);
    check(Math.max(thumbImage.width, thumbImage.height) === 400, `${asset.id}: thumbnail long edge is ${Math.max(thumbImage.width, thumbImage.height)}, expected 400`);
    check(Math.abs(thumbImage.width / thumbImage.height - fullImage.width / fullImage.height) < 0.005, `${asset.id}: thumbnail aspect ratio differs from the full image`);
    const fullAlpha = await alphaStats(fullImage);
    if (asset.layer === 'backdrop') {
      check(fullAlpha.opaque === 1, `${asset.id}: classroom backdrop must stay fully opaque`);
    } else {
      check(fullAlpha.corners.every((alpha) => alpha === 0), `${asset.id}: cutout must have transparent corners`);
      check(fullAlpha.transparent > 0.05, `${asset.id}: cutout has too little transparent area`);
    }
    if (asset.id === 'frame-desk-nameplate') {
      const canvas = createCanvas(fullImage.width, fullImage.height);
      const context = canvas.getContext('2d');
      context.drawImage(fullImage, 0, 0);
      const centerAlpha = context.getImageData(Math.floor(fullImage.width / 2), Math.floor(fullImage.height / 2), 1, 1).data[3];
      check(centerAlpha === 0, 'frame-desk-nameplate: editable center must remain transparent');
    }
  }

  console.log(`Template structural audit: ${counts.templates} templates · ${counts.pages} pages · ${counts.elements} source elements · ${counts.text} editable text boxes`);
  console.log(`Live catalogue: ${counts.taggedText} text boxes with explicit font roles · ${counts.safeMarginViolations} safe-margin violations`);
  console.log(`Built-in kit art: ${counts.packArt} pieces referenced by templates · every one present, thumbed, named and locked`);
  const actions = rows.reduce((acc, row) => (acc[row.action] = (acc[row.action] || 0) + 1, acc), {});
  console.log(`Classification: ${JSON.stringify(actions)}`);
  for (const row of rows) console.log(`[${row.action}] ${row.name} — ${row.issues}`);

  if (failures.length) {
    console.error(`\n${failures.length} template audit failure(s):\n${failures.join('\n')}\n`);
    process.exitCode = 1;
  } else {
    console.log('\nAll template structure, safe-margin, editability-role and print-palette checks passed.');
  }
} finally {
  await server.close();
}
