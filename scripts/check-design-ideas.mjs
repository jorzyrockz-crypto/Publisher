import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const { rankDesignCandidates, candidateVariants } = await server.ssrLoadModule('/src/utils/designCandidates.ts');
  const { generateDesignRecommendations } = await server.ssrLoadModule('/src/utils/designRecommendations.ts');
  const { classifyPagePurpose } = await server.ssrLoadModule('/src/utils/designIntent.ts');
  const makeText = (id, text, x, y, width, height, fontSize, extra = {}) => ({
    id, type: 'text', name: id, x, y, width, height, rotation: 0, zIndex: 5,
    text, fontFamily: 'Plus Jakarta Sans', fontSize, fontWeight: 'bold',
    fontStyle: 'normal', color: '#172033', textAlign: 'left', verticalAlign: 'top',
    columns: 1, columnGap: 0, lineHeight: 1.2, padding: 0, ...extra,
  });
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
  assert.equal(classifyPagePurpose(page), 'general', 'internal element IDs must not misclassify a neutral page as an event poster');
  assert.equal(classifyPagePurpose({ ...page, name: 'Community Festival Event Poster' }), 'event-poster', 'explicit event page titles should identify event intent');
  const variants = candidateVariants(page);
  assert.ok(variants.length > 0, 'composition engine should produce at least one structural variant');
  const recommendations = generateDesignRecommendations(page);
  assert.ok(recommendations.some((item) => item.id === 'swiss-grid'), 'Swiss Grid direction should always be available');
  assert.ok(!recommendations.some((item) => item.id === 'photo-collage'), 'photo collage should not appear without a photo');

  // The Swiss recipe currently reserves its lower band for editorial copy. A
  // table needs its own measured slot, so the recipe must be withheld rather than
  // offered in a state where the table can collide with the copy.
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
  assert.ok(!generateDesignRecommendations(tablePage).some((item) => item.id === 'swiss-grid'),
    'Swiss Grid should be withheld until it has a dedicated table layout');

  // Recommendations should still be generated on common print and social aspect ratios.
  for (const [width, height] of [[816, 1056], [1080, 1080], [1200, 628], [1920, 1080]]) {
    const sizedPage = { ...page, width, height, orientation: width > height ? 'landscape' : 'portrait' };
    const sized = generateDesignRecommendations(sizedPage);
    assert.ok(sized.length >= 6, `design directions should remain available at ${width}x${height}`);
    assert.ok(sized.every((item) => item.previewPage.width === width && item.previewPage.height === height),
      'each preview must preserve the target page dimensions');
  }

  const photoPage = {
    ...page,
    elements: [...page.elements, {
      id: 'event-photo', type: 'image', name: 'Event Photo', x: 420, y: 340, width: 260, height: 220,
      rotation: 0, zIndex: 2, src: 'data:image/png;base64,AA==', objectFit: 'cover',
    }],
  };
  const photoRecommendations = generateDesignRecommendations(photoPage);
  assert.ok(photoRecommendations.some((item) => item.id === 'photo-collage'), 'photo collage should appear when a photo is available');
  assert.ok(photoRecommendations.every((item) => item.previewPage.elements.some((el) => el.id === 'event-photo')), 'photo-led suggestions must preserve the supplied photo');

  const ranked = rankDesignCandidates(page, null, { limit: 12, feedback: {} });
  assert.ok(ranked.some((item) => item.id === 'composition-editorial'), 'editorial reframe should appear in ranked suggestions');
  assert.ok(ranked.some((item) => item.id === 'composition-centered'), 'centered showcase should appear in ranked suggestions');
  assert.ok(ranked.every((item) => item.page.elements.length >= page.elements.length), 'suggestions must retain all original page elements');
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
  const memoRanked = rankDesignCandidates(memoPage, null, { limit: 12, feedback: {} });
  assert.ok(memoRanked.every((item) => item.id === 'document-tidy'),
    'formal documents must not receive poster, collage, bento or editorial transformations');

  const posterPage = {
    ...page,
    id: 'festival-poster',
    name: 'Community Festival Event Poster',
  };
  const posterRanked = rankDesignCandidates(posterPage, null, { limit: 12, feedback: {} });
  const posterEligible = new Set([
    'wave-hero', 'playful', 'swiss-grid', 'photo-collage', 'hero-overlay', 'document-tidy',
  ]);
  assert.ok(posterRanked.every((item) => posterEligible.has(item.id)),
    'event posters must not receive product bento or generic editorial reframe suggestions');

  const certificatePage = {
    ...page,
    id: 'formal-certificate',
    name: 'Certificate of Excellence',
    elements: [
      makeText('certificate-title', 'CERTIFICATE OF EXCELLENCE', 100, 90, 616, 64, 38),
      makeText('certificate-intro', 'THIS CERTIFICATE IS PROUDLY CONFERRED UPON', 140, 180, 536, 24, 13),
      makeText('certificate-recipient', 'Alexander Mitchell', 120, 230, 576, 54, 30),
      makeText('certificate-citation', 'In recognition of outstanding dedication and exceptional leadership.', 120, 330, 576, 72, 15),
      makeText('certificate-signatory-one', 'Victoria Sterling\\nExecutive Director', 100, 800, 240, 52, 12),
      makeText('certificate-signatory-two', 'Jonathan Reynolds\\nChairman of the Board', 476, 800, 240, 52, 12),
      { id: 'signature-rule-one', type: 'line', name: 'Signature Line', x: 100, y: 790, width: 240, height: 2, rotation: 0, zIndex: 2, strokeColor: '#777777', strokeWidth: 1 },
      { id: 'signature-rule-two', type: 'line', name: 'Signature Line', x: 476, y: 790, width: 240, height: 2, rotation: 0, zIndex: 2, strokeColor: '#777777', strokeWidth: 1 },
      { id: 'official-seal', type: 'image', name: 'Official Seal', x: 370, y: 520, width: 76, height: 76, rotation: 0, zIndex: 3, src: 'data:image/png;base64,AA==', isSticker: true },
    ],
  };
  const certificateRecommendations = generateDesignRecommendations(certificatePage);
  assert.equal(certificateRecommendations.length, 3, 'certificates should receive a focused set of three formal treatments');
  assert.ok(certificateRecommendations.every((item) => item.id.startsWith('certificate-')),
    'certificate suggestions must exclude generic poster, playful, bento and collage recipes');
  const certificateRanked = rankDesignCandidates(certificatePage, null, { limit: 12, feedback: {} });
  assert.ok(certificateRanked.every((item) => item.id.startsWith('certificate-') || item.id === 'document-tidy'),
    'certificate ranking must not reintroduce generic recomposition candidates');
  assert.ok(certificateRanked.every((item) =>
    ['certificate-title', 'certificate-recipient', 'certificate-citation', 'certificate-signatory-one', 'certificate-signatory-two', 'official-seal']
      .every((id) => item.page.elements.some((element) => element.id === id))
  ), 'all certificate treatments must preserve the title, recipient, citation, signatories and seal');

  console.log('PASS structural composition variants are generated');
  console.log('PASS editorial and centered variants enter the ranked Design Ideas list');
  console.log('PASS ranked suggestions preserve original page content');
  console.log('PASS Swiss Grid is available and photo collage is conditional on an existing photo');
  console.log('PASS formal documents and event posters receive purpose-appropriate suggestions');
  console.log('PASS certificate suggestions stay formal and preserve required certificate content');
} finally {
  await server.close();
}
