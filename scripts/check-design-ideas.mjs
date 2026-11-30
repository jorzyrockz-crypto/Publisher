/**
 * Regression checks for the Design Ideas engine: what it offers, what it withholds, and why.
 *
 * Three questions are held to account here:
 *   · purpose   — a page is read as what it is (memo, certificate, poster), from its own words,
 *                 and only layouts that suit it are eligible.
 *   · safety    — no suggestion may lose an element or a word, or add an overlap.
 *   · verdict   — a page is told whether it needs a redesign, a tidy-up, or nothing, and the
 *                 shelf is filtered by what would actually make it better.
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failures.push(detail ? `${name}: ${detail}` : name);
  }
};

try {
  const { rankDesignCandidates, candidateVariants, contentLoss, introducesHarm } = await server.ssrLoadModule('/src/utils/designCandidates.ts');
  const { generateDesignRecommendations } = await server.ssrLoadModule('/src/utils/designRecommendations.ts');
  const { scoreLayout, scoreElements, alignmentReport, sharedEdgeLines } = await server.ssrLoadModule('/src/utils/layoutScore.ts');
  const { classifyPagePurpose, diagnosePage } = await server.ssrLoadModule('/src/utils/designIntent.ts');

  const makeText = (id, text, x, y, width, height, fontSize, extra = {}) => ({
    id, type: 'text', name: id, x, y, width, height, rotation: 0, zIndex: 5,
    text, fontFamily: 'Plus Jakarta Sans', fontSize, fontWeight: 'bold',
    fontStyle: 'normal', color: '#172033', textAlign: 'left', verticalAlign: 'top',
    columns: 1, columnGap: 0, lineHeight: 1.2, padding: 0, ...extra,
  });
  const makeLine = (id, x, y, width) => ({
    id, type: 'line', name: 'Signature Line', x, y, width, height: 2, rotation: 0, zIndex: 2,
    strokeColor: '#777777', strokeWidth: 1,
  });

  // ── the regression page ───────────────────────────────────────────────────────────────────
  const page = {
    id: 'design-ideas-regression', name: 'Sample Page', width: 816, height: 1056,
    backgroundColor: '#ffffff',
    margins: { top: 48, right: 48, bottom: 48, left: 48 },
    elements: [
      makeText('event-kicker', 'OQUENDO ELEMENTARY SCHOOL', 70, 70, 650, 28, 14),
      makeText('event-title', 'COMMUNITY READING COLLECTION', 70, 130, 650, 110, 52),
      makeText('event-description', 'Stories, reading, and learning for families and learners in our community.', 70, 300, 650, 150, 20, { fontWeight: '400' }),
      makeText('event-date', 'NOVEMBER 2026', 70, 850, 400, 32, 16),
    ],
  };

  // Purpose is read from the page's own words, never from element ids ("event-title" is a label).
  check('internal element IDs do not classify a neutral page', classifyPagePurpose(page) === 'general', classifyPagePurpose(page));
  check('an explicit title identifies an event poster',
    classifyPagePurpose({ ...page, name: 'Community Festival Event Poster' }) === 'event-poster');
  check('one topic word does not turn a poster into a certificate',
    classifyPagePurpose({
      ...page, id: 'award-trap', name: 'Award-winning coffee',
      elements: [
        makeText('h', 'AWARD-WINNING COFFEE', 48, 96, 720, 100, 52),
        makeText('d', 'Voted best brew in town three years running. Come taste why.', 48, 240, 600, 60, 18, { fontWeight: '400' }),
      ],
    }) === 'general');
  check('a memo is a formal document from its title and subject line',
    classifyPagePurpose({
      ...page, id: 'memo-purpose', name: 'Office Memorandum',
      elements: [makeText('s', 'SUBJECT: Submission of Reports', 48, 112, 720, 32, 17)],
    }) === 'formal-document');

  const variants = candidateVariants(page);
  check('composition engine produces at least one structural variant', variants.length > 0);

  const recommendations = generateDesignRecommendations(page);
  check('Swiss Grid direction is always available', recommendations.some((item) => item.id === 'swiss-grid'));
  check('photo collage does not appear without a photo', !recommendations.some((item) => item.id === 'photo-collage'));

  // The Swiss recipe's lower text column and its footer furniture share the same vertical band.
  const tablePage = {
    ...page,
    elements: [...page.elements, {
      id: 'attendance-table', type: 'table', name: 'Attendance',
      x: 70, y: 600, width: 650, height: 180, rotation: 0, zIndex: 3,
      rows: 4, cols: 3, data: [['Name', 'Grade', 'Status'], ['A', '1', 'Present']],
      headerBg: '#172033', headerColor: '#ffffff', cellBg: '#ffffff',
      cellColor: '#172033', borderColor: '#cbd5e1', borderWidth: 1, fontSize: 13,
    }],
  };
  check('Swiss Grid is withheld until it has a dedicated table layout',
    !generateDesignRecommendations(tablePage).some((item) => item.id === 'swiss-grid'));

  for (const [width, height] of [[816, 1056], [1080, 1080], [1200, 628], [1920, 1080]]) {
    const sizedPage = { ...page, width, height, orientation: width > height ? 'landscape' : 'portrait' };
    const sized = generateDesignRecommendations(sizedPage);
    check(`design directions remain available at ${width}x${height}`, sized.length >= 6, String(sized.length));
    check(`each preview preserves the target page dimensions at ${width}x${height}`,
      sized.every((item) => item.previewPage.width === width && item.previewPage.height === height));
  }

  const photoPage = {
    ...page,
    elements: [...page.elements, {
      id: 'event-photo', type: 'image', name: 'Event Photo', x: 420, y: 340, width: 260, height: 220,
      rotation: 0, zIndex: 2, src: 'data:image/png;base64,AA==', objectFit: 'cover',
    }],
  };
  const photoRecommendations = generateDesignRecommendations(photoPage);
  check('photo collage appears when a photo is available', photoRecommendations.some((item) => item.id === 'photo-collage'));
  check('photo-led suggestions preserve the supplied photo',
    photoRecommendations.every((item) => item.previewPage.elements.some((el) => el.id === 'event-photo')));

  // Presence is asked with the uplift gate off (`showAll`), so the check is about the safety
  // gate — which never comes off — not about whether the variant happens to beat this page.
  const ranked = rankDesignCandidates(page, null, { limit: 12, feedback: {}, showAll: true });
  check('editorial reframe enters the ranked Design Ideas list', ranked.some((item) => item.id === 'composition-editorial'),
    ranked.map((item) => item.id).join(','));
  check('centered showcase enters the ranked Design Ideas list', ranked.some((item) => item.id === 'composition-centered'),
    ranked.map((item) => item.id).join(','));
  check('suggestions retain all original page elements',
    ranked.every((item) => item.page.elements.length >= page.elements.length && contentLoss(page, item.page).length === 0));

  // ── formal documents and event posters get what suits them ──────────────────────────────
  const memoPage = {
    ...page,
    id: 'formal-memo',
    name: 'Office Memorandum',
    elements: [
      makeText('memo-title', 'OFFICE MEMORANDUM', 70, 70, 650, 48, 28),
      makeText('memo-subject', 'SUBJECT: Submission of Reports', 70, 150, 650, 32, 17),
      makeText('memo-body', 'All concerned personnel are requested to submit the required reports on or before the stated deadline.', 70, 220, 650, 100, 15, { fontWeight: '400' }),
    ],
  };
  const memoRanked = rankDesignCandidates(memoPage, null, { limit: 12, feedback: {}, showAll: true });
  check('formal documents receive no poster, collage, bento or editorial transformations',
    memoRanked.every((item) => item.id === 'document-tidy'), memoRanked.map((item) => item.id).join(','));
  const memoScore = diagnosePage(memoPage).score;
  check('a sparse memo is not told to breathe more', !memoScore.issues.some((issue) => issue.id === 'whitespace'),
    JSON.stringify(memoScore.issues.map((issue) => issue.id)));

  const posterPage = { ...page, id: 'festival-poster', name: 'Community Festival Event Poster' };
  const posterRanked = rankDesignCandidates(posterPage, null, { limit: 12, feedback: {}, showAll: true });
  const posterEligible = new Set([
    'wave-hero', 'playful', 'swiss-grid', 'photo-collage', 'hero-overlay', 'document-tidy',
  ]);
  check('event posters receive no product bento or generic editorial reframe',
    posterRanked.every((item) => posterEligible.has(item.id)), posterRanked.map((item) => item.id).join(','));

  // ── certificates ─────────────────────────────────────────────────────────────────────────
  const certificatePage = {
    ...page,
    id: 'formal-certificate',
    name: 'Certificate of Excellence',
    elements: [
      makeText('certificate-title', 'CERTIFICATE OF EXCELLENCE', 100, 90, 616, 64, 38),
      makeText('certificate-intro', 'THIS CERTIFICATE IS PROUDLY CONFERRED UPON', 140, 180, 536, 24, 13),
      makeText('certificate-recipient', 'Alexander Mitchell', 120, 230, 576, 54, 30),
      makeText('certificate-citation', 'In recognition of outstanding dedication and exceptional leadership.', 120, 330, 576, 72, 15),
      makeText('certificate-signatory-one', 'Victoria Sterling\nExecutive Director', 100, 800, 240, 52, 12),
      makeText('certificate-signatory-two', 'Jonathan Reynolds\nChairman of the Board', 476, 800, 240, 52, 12),
      makeLine('signature-rule-one', 100, 790, 240),
      makeLine('signature-rule-two', 476, 790, 240),
      { id: 'official-seal', type: 'image', name: 'Official Seal', x: 370, y: 520, width: 76, height: 76, rotation: 0, zIndex: 3, src: 'data:image/png;base64,AA==', isSticker: true },
    ],
  };
  const requiredCertificateContent = [
    'certificate-title', 'certificate-recipient', 'certificate-citation',
    'certificate-signatory-one', 'certificate-signatory-two', 'official-seal',
  ];
  check('certificate purpose is read from title, phrasing and furniture',
    classifyPagePurpose(certificatePage) === 'certificate');
  const certificateRecommendations = generateDesignRecommendations(certificatePage);
  check('certificates receive a focused set of three formal treatments', certificateRecommendations.length === 3, String(certificateRecommendations.length));
  check('certificate suggestions exclude generic poster, playful, bento and collage recipes',
    certificateRecommendations.every((item) => item.id.startsWith('certificate-')),
    certificateRecommendations.map((item) => item.id).join(','));
  const certificateRanked = rankDesignCandidates(certificatePage, null, { limit: 12, feedback: {}, showAll: true });
  check('certificate ranking does not reintroduce generic recomposition candidates',
    certificateRanked.every((item) => item.id.startsWith('certificate-') || item.id === 'document-tidy'),
    certificateRanked.map((item) => item.id).join(','));
  check('the three formal treatments are the same three the generator built — no second list',
    certificateRanked.filter((item) => item.id.startsWith('certificate-')).length === 3);
  // The eligibility set in designIntent names the certificate ids by hand; this is what keeps
  // that list honest if a fourth treatment is ever added to the generator.
  const { ELIGIBLE_LAYOUTS } = await server.ssrLoadModule('/src/utils/designIntent.ts');
  const eligibleCertificateIds = ELIGIBLE_LAYOUTS.certificate;
  check('the certificate eligibility set is exactly what the generator builds for a certificate',
    eligibleCertificateIds instanceof Set &&
      eligibleCertificateIds.size === certificateRecommendations.length &&
      certificateRecommendations.every((item) => eligibleCertificateIds.has(item.id)),
    certificateRecommendations.map((item) => item.id).join(','));
  const preservesCertificate = (candidate) => {
    const elements = (candidate.page || candidate.previewPage).elements;
    return requiredCertificateContent.every((id) => elements.some((element) => element.id === id));
  };
  check('all certificate treatments preserve the title, recipient, citation, signatories and seal',
    [...certificateRecommendations, ...certificateRanked].every(preservesCertificate));
  const certificateScore = diagnosePage(certificatePage).score;
  check('a certificate is judged by its own rules: the title beside the recipient name is not called flat',
    certificateScore.metrics.hierarchy >= 0.9 && !certificateScore.issues.some((issue) => issue.id === 'hierarchy'),
    `hierarchy=${certificateScore.metrics.hierarchy}`);
  check('the same page judged as a poster would have been penalised — the profile is what changed',
    scoreLayout(certificatePage).metrics.hierarchy < 0.8, String(scoreLayout(certificatePage).metrics.hierarchy));

  // ── the scorer sees "almost aligned" ──────────────────────────────────────────────────────
  const messyPoster = {
    ...page, id: 'messy', name: 'Sample Page',
    elements: [
      makeText('k', 'COMMUNITY READING DAY', 73, 61, 600, 28, 14),
      makeText('h', 'READ WITH US', 71, 128, 620, 100, 48),
      makeText('d', 'Join us for stories, reading and learning. Families and learners are welcome.', 74, 253, 580, 120, 18, { fontWeight: '400' }),
      makeText('dt', 'NOVEMBER 2026', 69, 871, 420, 30, 15),
      makeText('loc', 'Oquendo Elementary School', 72, 903, 300, 26, 13),
    ],
  };
  const cleanPoster = {
    ...messyPoster, id: 'clean',
    elements: messyPoster.elements.map((el) => ({ ...el, x: 48 })),
  };
  const messyAlignment = alignmentReport(messyPoster.elements);
  check('five boxes at five different x positions are not a column', messyAlignment.score < 0.6, String(messyAlignment.score));
  check('the near-miss is named, so the fix is obvious', messyAlignment.nearMissed.length > 0 &&
    scoreLayout(messyPoster).issues.some((issue) => issue.id === 'alignment' && issue.label === 'Edges nearly line up'));
  check('boxes on one line score full alignment', alignmentReport(cleanPoster.elements).score === 1);
  check('a page that is almost aligned scores below the same page aligned',
    scoreLayout(messyPoster).total < scoreLayout(cleanPoster).total - 5,
    `${scoreLayout(messyPoster).total} vs ${scoreLayout(cleanPoster).total}`);
  check('matching x coordinates to y coordinates still do not count as alignment',
    sharedEdgeLines([
      { id: 'a', type: 'shape', x: 80, y: 300, width: 120, height: 40, rotation: 0, zIndex: 1 },
      { id: 'b', type: 'shape', x: 300, y: 80, width: 40, height: 120, rotation: 0, zIndex: 1 },
    ], 'x').length === 0);
  check('a two-column grid is alignment, not a near-miss',
    alignmentReport([
      { id: 'a', type: 'shape', x: 48, y: 48, width: 300, height: 40, rotation: 0, zIndex: 1 },
      { id: 'b', type: 'shape', x: 48, y: 120, width: 300, height: 40, rotation: 0, zIndex: 1 },
      { id: 'c', type: 'shape', x: 420, y: 48, width: 300, height: 40, rotation: 0, zIndex: 1 },
      { id: 'd', type: 'shape', x: 420, y: 120, width: 300, height: 40, rotation: 0, zIndex: 1 },
    ]).score === 1);

  // ── the verdict: redesign, refine, or leave it ────────────────────────────────────────────
  const emptyPage = { ...page, id: 'empty', name: 'Untitled', elements: [] };
  check('an empty page needs building', diagnosePage(emptyPage).verdict === 'redesign');
  const brokenPoster = {
    ...page, id: 'broken', name: 'Sample Page',
    elements: [
      makeText('h', 'MEGA SALE', 48, 96, 720, 112, 56),
      makeText('d', 'Everything must go this weekend only', 48, 120, 720, 60, 24),
      makeText('dt', 'SATURDAY 9AM', 48, 1200, 200, 24, 16),
    ],
  };
  const brokenDiagnosis = diagnosePage(brokenPoster);
  check('overlapping text is a redesign, whatever the total', brokenDiagnosis.verdict === 'redesign' && brokenDiagnosis.headline === 'Text is overlapping',
    `${brokenDiagnosis.verdict}: ${brokenDiagnosis.headline}`);
  check('an almost-aligned page needs refining, not rebuilding', diagnosePage(messyPoster).verdict === 'refine', diagnosePage(messyPoster).verdict);
  check('an aligned page with nothing flagged is left alone', diagnosePage(cleanPoster).verdict === 'leave-alone', diagnosePage(cleanPoster).verdict);

  const messyRanked = rankDesignCandidates(messyPoster, null, { limit: 8, feedback: {} });
  const messyTidy = messyRanked.find((item) => item.id === 'document-tidy');
  check('the tidy-up is offered for an almost-aligned page', Boolean(messyTidy), messyRanked.map((item) => item.id).join(','));
  check('the tidy-up puts every box on one column',
    messyTidy && new Set(messyTidy.page.elements.map((el) => el.x)).size === 1,
    messyTidy ? [...new Set(messyTidy.page.elements.map((el) => el.x))].join(',') : 'none');
  check('the tidy-up is a real improvement', messyTidy && messyTidy.uplift >= 10, String(messyTidy?.uplift));
  check('what the scorer calls a near-miss is exactly what the tidy-up fixes',
    messyTidy && alignmentReport(messyTidy.page.elements).nearMissed.length === 0 && alignmentReport(messyTidy.page.elements).score === 1,
    messyTidy ? `nearMissed=${alignmentReport(messyTidy.page.elements).nearMissed.length} score=${alignmentReport(messyTidy.page.elements).score}` : 'no tidy');
  check('on a page that needs refining, every recipe beats it by a visible margin',
    messyRanked.every((item) => item.id === 'document-tidy' || item.uplift >= 4),
    messyRanked.map((item) => `${item.id}:${item.uplift}`).join(','));

  const cleanRanked = rankDesignCandidates(cleanPoster, null, { limit: 8, feedback: {} });
  check('a page told to leave it shows at most a few alternatives, labelled as such',
    cleanRanked.length > 0 && cleanRanked.length <= 3 && cleanRanked.every((item) => item.alternative),
    cleanRanked.map((item) => `${item.id}:${item.alternative}`).join(','));
  check('the tidy-up is not offered as an alternative to itself', !cleanRanked.some((item) => item.id === 'document-tidy'));
  const cleanEverything = rankDesignCandidates(cleanPoster, null, { limit: 8, feedback: {}, showAll: true });
  check('"show alternatives anyway" reveals the rest, unlabelled as improvements',
    cleanEverything.length > cleanRanked.length && cleanEverything.every((item) => !item.alternative),
    `${cleanEverything.length} vs ${cleanRanked.length}`);

  const brokenRanked = rankDesignCandidates(brokenPoster, null, { limit: 8, feedback: {} });
  check('on a page that needs a redesign, nothing scoring at or below it is shown',
    brokenRanked.length > 0 && brokenRanked.every((item) => item.uplift > 0),
    brokenRanked.map((item) => `${item.id}:${item.uplift}`).join(','));

  // ── safety: nothing lost, nothing broken — on every archetype ────────────────────────────
  const crowdedPoster = {
    ...page, id: 'crowded', name: 'Sample Page',
    elements: [
      makeText('t1', 'Title', 70, 70, 650, 60, 40),
      makeText('t2', 'Subtitle', 70, 150, 650, 30, 20),
      makeText('t3', 'First paragraph of body copy that goes on for a while.', 70, 200, 650, 80, 14, { fontWeight: '400' }),
      makeText('t4', 'Second paragraph of body copy that also goes on.', 70, 300, 650, 80, 14, { fontWeight: '400' }),
      makeText('t5', 'Third paragraph, a date line.', 70, 400, 650, 30, 14),
      makeText('t6', 'Fourth, a place.', 70, 450, 650, 30, 14),
      makeLine('rule', 70, 520, 300),
    ],
  };
  const archetypes = [page, memoPage, posterPage, certificatePage, messyPoster, cleanPoster, brokenPoster, crowdedPoster, emptyPage, photoPage];
  const unsafe = [];
  const harmful = [];
  for (const archetype of archetypes) {
    const baseline = diagnosePage(archetype).score;
    for (const candidate of rankDesignCandidates(archetype, null, { limit: 40, feedback: {}, showAll: true })) {
      const lost = contentLoss(archetype, candidate.page);
      if (lost.length > 0) unsafe.push(`${archetype.id}/${candidate.id}: ${lost.join(',')}`);
      if (introducesHarm(baseline, candidate.score)) harmful.push(`${archetype.id}/${candidate.id}`);
    }
    for (const variant of candidateVariants(archetype)) {
      const lost = contentLoss(archetype, variant);
      if (lost.length > 0) unsafe.push(`${archetype.id}/composition: ${lost.join(',')}`);
    }
  }
  check('no shown suggestion loses an element or a word', unsafe.length === 0, unsafe.join(' | '));
  check('no shown suggestion adds an overlap or pushes something off the trim', harmful.length === 0, harmful.join(' | '));
  check('composition variants keep every element of a six-paragraph page',
    candidateVariants(crowdedPoster).every((variant) => contentLoss(crowdedPoster, variant).length === 0));
  check('composition variants keep every element of a certificate, signatures and seal included',
    candidateVariants(certificatePage).every((variant) => contentLoss(certificatePage, variant).length === 0));

  // ── collision counts are exposed for the do-no-harm rule ─────────────────────────────────
  check('collision counts are reported alongside the score',
    typeof scoreElements([], page).collisionCounts.overlaps === 'number' &&
    scoreLayout(brokenPoster).collisionCounts.overlaps >= 1);

  if (failures.length > 0) {
    console.error(`\n${failures.length} design-ideas check(s) failed:\n  - ${failures.join('\n  - ')}`);
    process.exitCode = 1;
  } else {
    console.log(`\n${passed} design-ideas checks passed`);
  }
} finally {
  await server.close();
}
