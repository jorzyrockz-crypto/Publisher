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
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { DOCUMENTS } from './fixtures/design-documents.mjs';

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
  const {
    ELIGIBLE_LAYOUTS,
    REFINEMENT_UPLIFT,
    classifyPagePurpose,
    diagnosePage,
    isEligible,
    onlyTidyIsEligible,
    withArticle,
    PURPOSE_LABEL,
  } = await server.ssrLoadModule('/src/utils/designIntent.ts');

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

  // ── the six documents ──────────────────────────────────────────────────────────────────────
  // The situations the decision layer is held to as it evolves (scripts/fixtures/design-documents.mjs).
  // Each is checked in both modes — the default shelf and "show alternatives anyway" — and the
  // principle the café menu and the flyer defend is asserted by name:
  //
  //     purpose suitability does not automatically mean design improvement.
  //
  // The empty-shelf reason is derived from the eligibility set, not from "purpose !== general".
  const purposes = Object.keys(ELIGIBLE_LAYOUTS);
  check('onlyTidyIsEligible: true exactly for the purposes that allow nothing but a tidy-up',
    purposes.every((p) => onlyTidyIsEligible(p) === (ELIGIBLE_LAYOUTS[p] instanceof Set && ELIGIBLE_LAYOUTS[p].size === 0)));
  check('onlyTidyIsEligible: at least one purpose allows nothing but a tidy-up, most still allow other layouts',
    purposes.some(onlyTidyIsEligible) && purposes.filter(onlyTidyIsEligible).length < purposes.length);
  check('withArticle: every purpose label reads correctly — "an event poster", "a certificate"',
    Object.values(PURPOSE_LABEL).every((label) => withArticle(label) === `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label}`) &&
      withArticle('event poster') === 'an event poster' && withArticle('certificate') === 'a certificate');

  for (const doc of DOCUMENTS) {
    const label = doc.label;
    const diagnosis = diagnosePage(doc.page);
    const ids = (list) => list.map((c) => `${c.id}:${c.uplift}`).join(',');
    const shelf = rankDesignCandidates(doc.page, null, { limit: 8, feedback: {} });
    const everything = rankDesignCandidates(doc.page, null, { limit: 8, feedback: {}, showAll: true });
    const expect = doc.expect || {};

    check(`${label}: read as ${doc.purpose}`, diagnosis.purpose === doc.purpose, diagnosis.purpose);
    check(`${label}: verdict is ${doc.verdict}`, diagnosis.verdict === doc.verdict, `${diagnosis.verdict} — ${diagnosis.headline}`);
    if (doc.headline) check(`${label}: the headline is the damage itself`, diagnosis.headline === doc.headline, diagnosis.headline);
    if (expect.issue) check(`${label}: the issue named is "${expect.issue}"`, diagnosis.score.issues.some((issue) => issue.id === expect.issue),
      JSON.stringify(diagnosis.score.issues.map((issue) => issue.id)));

    // Safe and eligible in both modes — the safety gate never comes off.
    check(`${label}: nothing offered loses an element or a word, even with the bar dropped`,
      everything.every((c) => contentLoss(doc.page, c.page).length === 0),
      everything.map((c) => `${c.id}:${contentLoss(doc.page, c.page).join('/')}`).join(','));
    check(`${label}: nothing offered adds an overlap or pushes something off the trim, even with the bar dropped`,
      everything.every((c) => !introducesHarm(diagnosis.score, c.score)));
    check(`${label}: everything offered suits a ${doc.purpose}, even with the bar dropped`,
      everything.every((c) => isEligible(doc.purpose, c.id)), ids(everything));

    // The verdict's bar.
    if (doc.verdict === 'refine') {
      check(`${label}: refine — every recipe beats the page by ${REFINEMENT_UPLIFT}+, the tidy-up by more than nothing`,
        shelf.every((c) => (c.id === 'document-tidy' ? c.uplift > 0 : c.uplift >= REFINEMENT_UPLIFT)), ids(shelf));
    }
    if (doc.verdict === 'leave-alone') {
      check(`${label}: leave-alone — one to three alternatives, each labelled, none claiming to beat the page, no tidy-up`,
        shelf.length >= 1 && shelf.length <= 3 && shelf.every((c) => c.alternative && c.uplift <= 0) && !shelf.some((c) => c.id === 'document-tidy'),
        shelf.map((c) => `${c.id}:${c.alternative}:${c.uplift}`).join(','));
      check(`${label}: leave-alone — "show alternatives anyway" reveals more, unlabelled`,
        everything.length > shelf.length && everything.every((c) => !c.alternative), `${everything.length} vs ${shelf.length}`);
    }
    if (doc.verdict === 'redesign') {
      check(`${label}: redesign — everything shown beats the page`, shelf.length > 0 && shelf.every((c) => c.uplift > 0), ids(shelf));
    }

    // What is specific to this document.
    if (expect.tidy) {
      const tidy = shelf.find((c) => c.id === 'document-tidy');
      check(`${label}: the tidy-up is offered`, expect.tidy.present === Boolean(tidy), ids(shelf));
      if (tidy && expect.tidy.present) {
        check(`${label}: the tidy-up gains at least ${expect.tidy.upliftAtLeast} points`, tidy.uplift >= expect.tidy.upliftAtLeast, String(tidy.uplift));
        if (expect.tidy.oneColumn) {
          const columns = new Set(tidy.page.elements.filter((el) => el.type === 'text').map((el) => el.x));
          check(`${label}: the tidy-up leaves one column`, columns.size === 1, [...columns].join(','));
        }
      }
    }
    if (expect.shelfEmpty) {
      check(`${label}: the default shelf is empty — nothing beats this page by enough`, shelf.length === 0, ids(shelf));
      // An empty shelf must say which of the two reasons applied, and the reason must be the true one.
      const reason = onlyTidyIsEligible(doc.purpose) ? 'nothing else suits it' : 'nothing here beats your page by enough';
      check(`${label}: an empty shelf says the true reason — "${reason}"`, shelf.length === 0 && (onlyTidyIsEligible(doc.purpose) === Boolean(expect.onlyTidy)), reason);
    }
    if (expect.onlyTidy) {
      check(`${label}: nothing but the user's own page, tightened, is ever offered, even with the bar dropped`,
        everything.every((c) => c.id === 'document-tidy'), ids(everything));
    }
    if (expect.onlyIds) {
      check(`${label}: only the formal treatments (and the user's own page, tightened) are ever offered`,
        everything.every((c) => c.id === 'document-tidy' || expect.onlyIds.includes(c.id)), ids(everything));
    }
    if (expect.requiredContent) {
      check(`${label}: recipient, citation, signatures, rules and seal survive every suggestion`,
        everything.every((c) => expect.requiredContent.every((id) => c.page.elements.some((el) => el.id === id))));
    }
    if (expect.purposeSuitableButInferior) {
      // The principle: layouts of the right kind exist, and every one of them is worse than the page.
      check(`${label}: PURPOSE SUITABILITY IS NOT IMPROVEMENT — suitable layouts exist and every one scores below the page`,
        everything.length > 0 && everything.every((c) => c.uplift <= 0), ids(everything));
    }
  }

  // ── the fixtures hold everywhere: no clock, no dice, no storage, no DOM ────────────────────
  // A fixture that read the time, a random id, localStorage or the viewport would pass on one
  // machine and fail on another. The engine is pure — a page and an explicit feedback map in,
  // the same list out — and these checks keep it so.
  const fixtureJson = JSON.stringify(DOCUMENTS);
  const ENGINE_SOURCES = [
    'scripts/fixtures/design-documents.mjs',
    'src/utils/designIntent.ts',
    'src/utils/layoutScore.ts',
    'src/utils/designCandidates.ts',
    'src/utils/designRecommendations.ts',
  ];
  for (const file of ENGINE_SOURCES) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    check(`${file}: no clock, dice, storage or DOM outside comments`,
      !/Math\.random\(|Date\.now\(|new Date\(|localStorage|sessionStorage|indexedDB|\bwindow\.|\bdocument\.|\bglobalThis\./.test(code));
  }
  const shelfOf = (page, feedback, showAll = false) =>
    rankDesignCandidates(JSON.parse(JSON.stringify(page)), null, { limit: 8, feedback, showAll }).map((c) => `${c.id}:${c.uplift}`).join(',');
  const fullGated = (page, feedback) =>
    rankDesignCandidates(JSON.parse(JSON.stringify(page)), null, { limit: Infinity, feedback }).map((c) => `${c.id}:${c.uplift}`).sort().join(',');
  const fullGatedIds = (page) =>
    rankDesignCandidates(JSON.parse(JSON.stringify(page)), null, { limit: Infinity, feedback: {} }).map((c) => c.learnKey);
  for (const doc of DOCUMENTS) {
    // Three signals is the engine's evidence threshold for exploring; it may reorder, never re-gate.
    const learned = Object.fromEntries(fullGatedIds(doc.page).slice(0, 3).map((key) => [key, { accepted: 2, dismissed: 1 }]));
    check(`${doc.label}: the same page yields the same shelf, run twice, in either mode`,
      shelfOf(doc.page, {}) === shelfOf(doc.page, {}) && shelfOf(doc.page, {}, true) === shelfOf(doc.page, {}, true));
    check(`${doc.label}: learned preferences reorder the shelf but never change what passes the gates, nor by how much`,
      fullGated(doc.page, {}) === fullGated(doc.page, learned));
  }
  // Order independence: a document ranked last sees no residue from the five ranked before it.
  const forward = DOCUMENTS.map((doc) => shelfOf(doc.page, {}));
  const backward = [...DOCUMENTS].reverse().map((doc) => shelfOf(doc.page, {})).reverse();
  check('ranking is order-independent — no state leaks between documents', forward.join('|') === backward.join('|'));
  check('the engine never mutates a fixture', JSON.stringify(DOCUMENTS) === fixtureJson);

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
