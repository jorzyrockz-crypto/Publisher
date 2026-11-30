/**
 * The six documents Design Ideas is held to.
 *
 * These are the regression fixtures for the decision layer: each one stands for a situation the
 * panel has to get right as the design intelligence evolves, and each carries what we expect of
 * it — the purpose it is read as, the verdict it is given, and whatever is specific to that
 * document (what must survive, what the tidy-up must achieve, what the shelf may contain).
 *
 * Both check suites run the same documents: `check-design-ideas.mjs` against the engine and
 * `check-design-ideas-live.mjs` against the mounted panel. Define a document here once.
 *
 * The principle the café menu and the flyer exist to defend:
 *
 *     Purpose suitability does not automatically mean design improvement.
 *
 * A layout can be the right *kind* of layout for a café menu and still be worse than the menu
 * the user already has. Eligibility decides what may be offered; uplift decides whether it is
 * worth offering. A check below asserts both, by name, for every document.
 */

const text = (id, t, x, y, w, h, fs, extra = {}) => ({
  id, type: 'text', name: id, x, y, width: w, height: h, rotation: 0, zIndex: 5,
  text: t, fontFamily: 'Plus Jakarta Sans', fontSize: fs, fontWeight: 'bold', fontStyle: 'normal',
  color: '#172033', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 0, lineHeight: 1.2, padding: 0, ...extra,
});
const line = (id, x, y, w) => ({
  id, type: 'line', name: 'Signature Line', x, y, width: w, height: 2, rotation: 0, zIndex: 2,
  strokeColor: '#777777', strokeWidth: 1,
});
const image = (id, x, y, w, h, extra = {}) => ({
  id, type: 'image', name: id, x, y, width: w, height: h, rotation: 0, zIndex: 2,
  src: 'data:image/png;base64,AA==', ...extra,
});
const letter = { width: 816, height: 1056, backgroundColor: '#ffffff', margins: { top: 48, right: 48, bottom: 48, left: 48 } };

export const DOCUMENTS = [
  {
    id: 'poster-nearly-aligned',
    label: 'Event poster — five boxes a few pixels off one column',
    note: 'Almost aligned is the amateur tell. The page does not need a new layout; it needs its boxes on one line, and the tidy-up is the suggestion that does exactly that.',
    purpose: 'general',
    verdict: 'refine',
    expect: {
      /** The near-miss is what the scorer names. */
      issue: 'alignment',
      /** "Your page, tightened" must be offered, must be a real improvement, and must leave one column. */
      tidy: { present: true, upliftAtLeast: 10, oneColumn: true },
    },
    page: {
      ...letter, id: 'poster-nearly-aligned', name: 'Fun Run 2026',
      elements: [
        text('k', 'FUN RUN 2026', 73, 61, 600, 28, 14),
        text('h', 'RUN FOR A CAUSE', 71, 128, 620, 100, 48),
        text('d', 'Join us for a morning of running, community and charity. All proceeds go to the local school library fund.', 74, 253, 580, 120, 18, { fontWeight: '400' }),
        text('dt', 'MARCH 14, 2026 · 6:00 AM', 69, 871, 420, 30, 15),
        text('loc', 'Rizal Memorial Park', 72, 903, 300, 26, 13),
      ],
    },
  },
  {
    id: 'flyer-on-grid',
    label: 'Event flyer with a photo — on the grid',
    note: 'A strong existing design. The panel must say so, and may only show alternatives that are labelled as alternatives.',
    purpose: 'general',
    verdict: 'leave-alone',
    expect: { purposeSuitableButInferior: true },
    page: {
      ...letter, id: 'flyer-on-grid', name: 'Grand Opening',
      elements: [
        text('k', 'GRAND OPENING', 48, 48, 720, 24, 14),
        text('h', 'CAFE LUNA', 48, 96, 720, 96, 54),
        image('photo', 48, 240, 720, 480),
        text('d', 'Free coffee for the first 50 guests. Live music all day.', 48, 760, 720, 60, 18, { fontWeight: '400' }),
        text('dt', 'DEC 1 · 8AM · DOWNTOWN', 48, 960, 720, 24, 16),
      ],
    },
  },
  {
    id: 'poster-overlapping',
    label: 'Sale poster — text overlapping and something off the trim',
    note: 'Damage is a redesign whatever the total says; the headline is the damage itself.',
    purpose: 'general',
    verdict: 'redesign',
    headline: 'Text is overlapping',
    expect: { everythingBeatsThePage: true },
    page: {
      ...letter, id: 'poster-overlapping', name: 'Sample Page',
      elements: [
        text('h', 'MEGA SALE', 48, 96, 720, 112, 56),
        text('d', 'Everything must go this weekend only', 48, 120, 720, 60, 24),
        text('dt', 'SATURDAY 9AM', 48, 1200, 200, 24, 16),
      ],
    },
  },
  {
    id: 'certificate',
    label: 'Certificate — well set',
    note: 'A formal artifact with its own information architecture. Only formal treatments; the recipient, citation, signatures and seal survive every one of them.',
    purpose: 'certificate',
    verdict: 'leave-alone',
    expect: {
      onlyIds: ['certificate-classic', 'certificate-modern', 'certificate-heritage'],
      requiredContent: ['title', 'name', 'cite', 'sig1', 'sig2', 'l1', 'l2', 'seal'],
    },
    page: {
      ...letter, id: 'certificate', name: 'Certificate of Recognition',
      elements: [
        text('title', 'CERTIFICATE OF RECOGNITION', 100, 120, 616, 64, 38, { textAlign: 'center', fontFamily: 'Playfair Display' }),
        text('intro', 'is proudly presented to', 100, 220, 616, 28, 16, { textAlign: 'center', fontStyle: 'italic', fontWeight: '400' }),
        text('name', 'Maria Santos', 100, 270, 616, 60, 36, { textAlign: 'center' }),
        text('cite', 'For outstanding leadership and service to the school community.', 140, 360, 536, 80, 16, { textAlign: 'center', fontWeight: '400' }),
        text('sig1', 'Mrs. Ana Reyes\nPrincipal', 100, 880, 240, 52, 13, { textAlign: 'center' }),
        text('sig2', 'Mr. Jose Cruz\nPTA President', 476, 880, 240, 52, 13, { textAlign: 'center' }),
        line('l1', 100, 870, 240),
        line('l2', 476, 870, 240),
        image('seal', 370, 560, 80, 80, { isSticker: true, zIndex: 3 }),
      ],
    },
  },
  {
    id: 'memo',
    label: 'Office memorandum — formal document',
    note: 'A memo keeps its own structure. Nothing but the user’s page, tightened, may be offered — and when there is nothing to tighten, the shelf is honestly empty.',
    purpose: 'formal-document',
    verdict: 'refine',
    expect: { onlyTidy: true, shelfEmpty: true },
    page: {
      ...letter, id: 'memo', name: 'Office Memorandum',
      elements: [
        text('mt', 'OFFICE MEMORANDUM', 48, 48, 720, 40, 28),
        text('ms', 'SUBJECT: Submission of Reports', 48, 112, 720, 28, 17),
        text('mb', 'All concerned personnel are requested to submit the required reports on or before the stated deadline.', 48, 160, 720, 100, 14, { fontWeight: '400' }),
      ],
    },
  },
  {
    id: 'cafe-menu',
    label: 'Café menu — product page',
    note: 'The principle in one document: product-suitable layouts exist, and every one of them is worse than the menu the user has. Suitability is not improvement.',
    purpose: 'product',
    verdict: 'refine',
    expect: { shelfEmpty: true, purposeSuitableButInferior: true },
    page: {
      ...letter, id: 'cafe-menu', name: 'Coffee Menu',
      elements: [
        text('h', 'THE LUNA MENU', 48, 48, 720, 72, 44),
        text('s', 'Espresso · Latte · Cold Brew', 48, 140, 720, 28, 16),
        text('p1', 'Espresso — 120', 70, 240, 300, 28, 16),
        text('p2', 'Latte — 150', 70, 290, 300, 28, 16),
        text('p3', 'Cold Brew — 170', 70, 340, 300, 28, 16),
        text('note', 'All prices in pesos. Oat milk +30.', 70, 900, 500, 24, 13, { fontWeight: '400' }),
      ],
    },
  },
];

/** Not one of the six, but the panel has to handle it: a page with nothing on it is a start. */
export const EMPTY_PAGE = { ...letter, id: 'empty', name: 'Untitled', elements: [] };

export const documentById = (id) => DOCUMENTS.find((doc) => doc.id === id);
