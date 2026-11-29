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
  const makeText = (id, text, x, y, width, height, fontSize, extra = {}) => ({
    id, type: 'text', name: id, x, y, width, height, rotation: 0, zIndex: 5,
    text, fontFamily: 'Plus Jakarta Sans', fontSize, fontWeight: 'bold',
    fontStyle: 'normal', color: '#172033', textAlign: 'left', verticalAlign: 'top',
    columns: 1, columnGap: 0, lineHeight: 1.2, padding: 0, ...extra,
  });
  const page = {
    id: 'design-ideas-regression', name: 'Community Reading Day', width: 816, height: 1056,
    backgroundColor: '#ffffff',
    margins: { top: 48, right: 48, bottom: 48, left: 48 },
    elements: [
      makeText('event-kicker', 'OQUENDO ELEMENTARY SCHOOL', 70, 70, 650, 28, 14),
      makeText('event-title', 'COMMUNITY READING DAY', 70, 130, 650, 110, 52),
      makeText('event-description', 'Join us for a celebration of stories, reading, and learning. Families and learners are welcome to take part in our activities.', 70, 300, 650, 150, 20, { fontWeight: '400' }),
      makeText('event-date', 'NOVEMBER 2026', 70, 850, 400, 32, 16),
    ],
  };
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
  console.log('PASS structural composition variants are generated');
  console.log('PASS editorial and centered variants enter the ranked Design Ideas list');
  console.log('PASS ranked suggestions preserve original page content');
  console.log('PASS Swiss Grid is available and photo collage is conditional on an existing photo');
} finally {
  await server.close();
}
