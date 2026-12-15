import type { TemplateDefinition } from './templates';
import type { ImageElement, Page, PageMargins, ShapeElement, TextElement } from '../types/publisher';

const SP = './asset-packs/school-programs-v1/full/';
const SB = './asset-packs/storybook-reading-v1/full/';
const CL = './asset-packs/champs-cultural-v1/full/';
const SANS = 'Plus Jakarta Sans';
const SERIF = 'Lora';
type Box = readonly [x: number, y: number, width: number, height: number];
type TextStyle = {
  font?: string;
  size: number;
  weight?: TextElement['fontWeight'];
  style?: TextElement['fontStyle'];
  color: string;
  align?: TextElement['textAlign'];
  valign?: TextElement['verticalAlign'];
  columns?: TextElement['columns'];
  gap?: number;
  line?: number;
  spacing?: number;
  z?: number;
};

const text = (id: string, [x, y, width, height]: Box, value: string, opts: TextStyle): TextElement => ({
  id,
  type: 'text',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z ?? 3,
  text: value,
  fontFamily: opts.font ?? SANS,
  fontSize: opts.size,
  // `bold` is the document model's canonical spelling for CSS weight 700.
  fontWeight: opts.weight ?? 'normal',
  fontStyle: opts.style ?? 'normal',
  textDecoration: 'none',
  color: opts.color,
  textAlign: opts.align ?? 'left',
  verticalAlign: opts.valign ?? 'top',
  columns: opts.columns ?? 1,
  columnGap: opts.gap ?? 10,
  lineHeight: opts.line ?? 1.2,
  letterSpacing: opts.spacing,
  padding: 0,
});

const rule = (id: string, [x, y, width, height]: Box, fillColor: string, zIndex = 2): ShapeElement => ({
  id,
  type: 'shape',
  shapeType: 'rectangle',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex,
  fillColor,
  strokeColor: 'transparent',
  strokeWidth: 0,
});

const image = (id: string, name: string, src: string, [x, y, width, height]: Box): ImageElement => ({
  id,
  type: 'image',
  name,
  src,
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: 2,
  objectFit: 'cover',
  aspectRatioLocked: true,
  // These are built-in pack pieces: keep their proportions and source intact in the editor.
  locked: true,
});

// The running heads begin at y=28–30, so the print-safe metadata reflects their authored top edge.
const MARGINS: PageMargins = { top: 24, right: 44, bottom: 32, left: 44 };
const page = (id: string, name: string, elements: Page['elements']): Page => ({
  id,
  name,
  width: 794,
  height: 1123,
  orientation: 'portrait',
  backgroundColor: '#faf8f4',
  margins: { ...MARGINS },
  guides: [],
  elements,
});

const pages: Page[] = [
  /* ================================================================ *
   * PAGE 1 — FRONT PAGE BROADSHEET (NEWS & INDEX)
   * ================================================================ */
  page('ed-cp-p1', 'Page 01 — Front Page', [
    text('ecp-p1-folio', [44, 28, 706, 16], 'SAN ISIDRO NATIONAL HIGH SCHOOL   •   STUDENT JOURNALISM & LITERARY REVIEW   •   EST. 1998', {
      size: 9.5, weight: '800', color: '#57534e', align: 'center', valign: 'middle', line: 1.2, spacing: 1.8,
    }),
    rule('ecp-p1-rule1', [44, 48, 706, 1], '#d6d3cd'),
    text('ecp-p1-masthead', [44, 56, 706, 64], 'THE CLARION', {
      font: SERIF, size: 52, weight: 'bold', color: '#141413', align: 'center', valign: 'middle', line: 1, spacing: 4,
    }),
    rule('ecp-p1-rule2', [44, 126, 706, 2], '#141413'),
    text('ecp-p1-dateline', [44, 132, 706, 18], 'VOL. XXVIII, NO. 1     |     FIRST SEMESTER • SY 2026–2027     |     BULACAN, PHILIPPINES     |     PRINT EDITION', {
      size: 9.5, weight: '800', color: '#141413', align: 'center', valign: 'middle', line: 1.2, spacing: 1.3,
    }),
    rule('ecp-p1-rule3', [44, 154, 706, 1], '#141413'),
    text('ecp-p1-kicker', [44, 170, 480, 16], 'ACADEMICS & LITERACY   •   LEAD REPORT', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', spacing: 1.6,
    }),
    text('ecp-p1-headline', [44, 190, 480, 76], 'Student-Led Reading Fellowship Lifts Grade 7 Comprehension Across 12 Sections', {
      font: SERIF, size: 23, weight: 'bold', color: '#141413', line: 1.14,
    }),
    text('ecp-p1-deck', [44, 272, 480, 36], 'Senior High mentors pair afternoon library circles with leveled Filipino and English texts, cutting frustration-level scores by a third.', {
      font: SERIF, size: 13, style: 'italic', color: '#44403c', line: 1.35,
    }),
    image('ecp-p1-photo', 'Library Fellowship Photo', `${SB}bg-treehouse-library-wide.webp`, [44, 316, 480, 270]),
    text('ecp-p1-caption', [44, 592, 480, 28], 'QUIET HOURS. Junior high readers gather in the sunlit library wing during Tuesday peer-mentoring sessions.  PHOTO / CAMPUS ARCHIVE', {
      size: 9.5, weight: '600', color: '#57534e', line: 1.32,
    }),
    text('ecp-p1-byline', [44, 626, 480, 16], 'By CLARISSE JOY P. MENDOZA, Senior News Editor', {
      size: 10, weight: '800', color: '#141413', valign: 'middle', line: 1.2, spacing: 0.4,
    }),
    text('ecp-p1-lead-body', [44, 648, 480, 244], 'SAN ISIDRO — Twice each week after final dismissal, forty Senior High honor students trade their own review notes for leveled storybooks, guiding incoming Grade 7 learners through structured 45-minute reading circles.\n\nLaunched in July by the Samahang Mambabasa and the English and Filipino departments, the fellowship has already helped 54 students advance out of frustration-level brackets in the mid-semester inventory.\n\n“Rather than treating remediation as a remedial chore, we turned the library into a welcoming salon where older students model curiosity,” said faculty adviser Maria Theresa Dela Cruz. Attendance across all twelve participating sections has held above 95 percent since opening week.', {
      size: 10.8, color: '#1c1917', columns: 3, gap: 16, line: 1.44,
    }),
    rule('ecp-p1-vrule', [536, 170, 1, 722], '#d6d3cd'),
    text('ecp-p1-r1-kicker', [548, 170, 202, 15], 'CAMPUS GOVERNANCE', {
      size: 9.5, weight: '800', color: '#881337', valign: 'middle', spacing: 1.4,
    }),
    text('ecp-p1-r1-head', [548, 189, 202, 64], 'Student Council Opens Transparent Budget Ledger for Club Grants', {
      font: SERIF, size: 17.5, weight: 'bold', color: '#141413', line: 1.18,
    }),
    text('ecp-p1-r1-byline', [548, 258, 202, 15], 'By Liam Gabriel R. Cruz', {
      size: 9.5, weight: 'bold', style: 'italic', color: '#57534e', valign: 'middle', line: 1.2,
    }),
    text('ecp-p1-r1-body', [548, 278, 202, 224], 'The Supreme Secondary Learner Government has published a monthly itemized ledger on the main quadrangle bulletin board, detailing allocations for sports equipment, publication printing, and peer-tutoring supplies.\n\nAccredited student clubs may now submit micro-grant proposals up to PHP 3,500 before the fifteenth of each month, with disbursement decisions posted within five school days.', {
      size: 10.6, color: '#1c1917', line: 1.44,
    }),
    rule('ecp-p1-r-rule', [548, 514, 202, 1.5], '#141413'),
    text('ecp-p1-r2-kicker', [548, 524, 202, 16], 'DISPATCHES  •  IN BRIEF', {
      size: 9.5, weight: '800', color: '#881337', valign: 'middle', spacing: 1.4,
    }),
    text('ecp-p1-r2-body', [548, 546, 202, 346], 'SOLAR PUMP ONLINE\nYES-O volunteers completed installation of a 300-watt solar drip system watering 14 raised vegetable plots behind Building B.\n\nDIVISION PRESS CLINIC\nTwenty-two campus writers attended Saturday’s copyediting and photojournalism workshop hosted at the library hall.\n\nARCHIVAL MAP DONATION\nLocal historians donated 1950s municipal survey maps to the Araling Panlipunan resource room.\n\nEXTENDED STUDY HOURS\nThe main reading room now remains open until 5:15 PM Mondays through Thursdays.', {
      size: 10.3, color: '#292524', line: 1.4,
    }),
    rule('ecp-p1-idx-top', [44, 906, 706, 2], '#141413'),
    text('ecp-p1-idx1', [44, 918, 222, 136], 'PAGE 02  •  OPINION & EDITORIAL\n\nThe Discipline of Verification\nWhy slow, evidence-based campus reporting matters more than viral speed — plus the Editorial Board Colophon and Student Poll.', {
      size: 10.2, weight: '600', color: '#1c1917', line: 1.4,
    }),
    rule('ecp-p1-idx-v1', [278, 918, 1, 132], '#d6d3cd'),
    text('ecp-p1-idx2', [291, 918, 214, 136], 'PAGE 03  •  FEATURE & LITERATURE\n\nHands at the Loom\nInside the Friday afternoon heritage guild preserving woven hablon craft — alongside student verse and short prose.', {
      size: 10.2, weight: '600', color: '#1c1917', line: 1.4,
    }),
    rule('ecp-p1-idx-v2', [517, 918, 1, 132], '#d6d3cd'),
    text('ecp-p1-idx3', [530, 918, 220, 136], 'PAGE 04  •  SCIENCE & ATHLETICS\n\nEarly-Warning Telemetry\nGrade 10 inventors test a low-cost creek flood buoy, while the Tigers erase a nine-point deficit in the District Finals.', {
      size: 10.2, weight: '600', color: '#1c1917', line: 1.4,
    }),
    rule('ecp-p1-idx-bot', [44, 1062, 706, 1], '#141413'),
    text('ecp-p1-ftr', [44, 1074, 706, 18], 'THE CLARION   •   VOL. XXVIII, NO. 1   •   FRONT PAGE                                                                          01', {
      size: 9.5, weight: 'bold', color: '#57534e', valign: 'middle', line: 1.2, spacing: 1.1,
    }),
  ]),

  /* ================================================================ *
   * PAGE 2 — OPINION, EDITORIAL & COLOPHON
   * ================================================================ */
  page('ed-cp-p2', 'Page 02 — Opinion & Editorial', [
    text('ecp-p2-hdr', [44, 30, 706, 20], '02   |   OPINION & EDITORIAL                                                                                       THE CLARION', {
      size: 10, weight: '800', color: '#141413', valign: 'middle', line: 1.2, spacing: 1.4,
    }),
    rule('ecp-p2-hdr-rule', [44, 56, 706, 2], '#141413'),
    text('ecp-p2-colophon-kicker', [44, 74, 200, 16], 'MASTHEAD & COLOPHON', {
      size: 9.5, weight: '800', color: '#881337', valign: 'middle', spacing: 1.4,
    }),
    rule('ecp-p2-colophon-rule1', [44, 94, 200, 1], '#141413'),
    text('ecp-p2-staff', [44, 104, 200, 530], 'EDITOR-IN-CHIEF\nAlthea Mae D. Santos\n\nASSOCIATE EDITOR\nSofia Nicole M. Reyes\n\nMANAGING EDITOR\nLiam Gabriel R. Cruz\n\nNEWS EDITOR\nClarisse Joy P. Mendoza\n\nFEATURE & LITERARY EDITOR\nKatrina Rose B. Navarro\n\nSCIENCE & INQUIRY EDITOR\nEthan James M. Ramos\n\nATHLETICS EDITOR\nRafael Luis T. Villanueva\n\nPHOTOGRAPHY & ARCHIVES\nMarco Antonio L. Bautista\n\nART & TYPOGRAPHY\nHannah Grace S. Aquino\n\nFACULTY ADVISER\nMaria Theresa G. Dela Cruz\n\nPRINCIPAL CONSULTANT\nDr. Remedios C. Villanueva', {
      size: 10, weight: '600', color: '#1c1917', line: 1.38,
    }),
    rule('ecp-p2-poll-rule', [44, 650, 200, 1.5], '#141413'),
    text('ecp-p2-poll-kicker', [44, 660, 200, 16], 'CAMPUS SURVEY  •  N = 320', {
      size: 9.5, weight: '800', color: '#881337', valign: 'middle', spacing: 1.3,
    }),
    text('ecp-p2-poll-body', [44, 682, 200, 368], '“Should homeroom sections adopt a phone-free study hour during afternoon review blocks?”\n\n68%  In Favor (218 students)\n21%  Opposed (67 students)\n11%  Undecided (35 students)\n\n—\n“Forty-five uninterrupted minutes lets our group finish lab write-ups before going home.”\n— Grade 10 Rizal Representative\n\n“Clear guidelines work best when devices are still allowed for dictionary and data lookups.”\n— Grade 11 STEM Delegate', {
      size: 10.2, color: '#292524', line: 1.42,
    }),
    rule('ecp-p2-vrule', [260, 74, 1, 976], '#d6d3cd'),
    text('ecp-p2-ed-kicker', [276, 74, 474, 16], 'THE EDITORIAL', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', spacing: 1.8,
    }),
    text('ecp-p2-ed-title', [276, 96, 474, 68], 'The Discipline of Verification in an Age of Instant Feeds', {
      font: SERIF, size: 28, weight: 'bold', color: '#141413', line: 1.14,
    }),
    text('ecp-p2-ed-deck', [276, 170, 474, 36], 'Before sharing a screenshot or repeating a hallway rumor, students owe their community the habit of asking a single question: How do we know?', {
      font: SERIF, size: 13, style: 'italic', color: '#44403c', line: 1.35,
    }),
    text('ecp-p2-ed-body', [276, 220, 474, 332], 'Every morning before the first bell rings, hundreds of students already know what is trending across social feeds—yet far fewer pause to check primary documents, verify dates, or ask whether an anonymous post leaves out vital context.\n\nSpeed without verification is the enemy of thoughtful campus life. When unverified claims circulate in group chats, they distract from real student achievements and erode trust between learners, teachers, and parents.\n\nStudent journalism exists to model a slower, sturdier standard. Every figure printed in these pages is checked against school records; every quotation is confirmed with its speaker. We invite every homeroom and club to make source-checking a daily habit, both online and in class.', {
      size: 11.2, color: '#1c1917', columns: 2, gap: 22, line: 1.48,
    }),
    rule('ecp-p2-pq-top', [276, 566, 474, 1.5], '#881337'),
    text('ecp-p2-pq-txt', [288, 576, 450, 54], '“Information literacy is not a special elective for campus journalists—it is a civic responsibility for every student.”', {
      font: SERIF, size: 15.5, weight: 'bold', style: 'italic', color: '#881337', align: 'center', valign: 'middle', line: 1.32,
    }),
    rule('ecp-p2-pq-bot', [276, 638, 474, 1.5], '#881337'),
    text('ecp-p2-col-kicker', [276, 660, 474, 16], 'COMMENTARY   •   CIVIC LIFE', {
      size: 9.5, weight: '800', color: '#57534e', valign: 'middle', spacing: 1.5,
    }),
    text('ecp-p2-col-title', [276, 680, 474, 32], 'A Lamp in Every Barangay: Designing Evening Study Corners', {
      font: SERIF, size: 16, weight: 'bold', color: '#141413', valign: 'middle', line: 1.2,
    }),
    text('ecp-p2-col-byline', [276, 716, 474, 16], 'By SOFIA NICOLE M. REYES, Associate Editor', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', line: 1.2,
    }),
    text('ecp-p2-col-body', [276, 740, 474, 310], 'When the school gate closes at five in the afternoon, learners living in outlying sitios often lose their only quiet desk, reliable lighting, and reference shelf. Studying at a crowded dining table makes sustained reading difficult.\n\nIf each barangay hall dedicated one shaded alcove from six to eight in the evening—stocked with donated reference books, solar desk lamps, and rotating student tutors—younger pupils would gain a safe neighborhood study sanctuary. True educational equity continues well beyond the campus perimeter.', {
      size: 11.2, color: '#1c1917', columns: 2, gap: 22, line: 1.48,
    }),
    rule('ecp-p2-ftr-rule', [44, 1062, 706, 1], '#141413'),
    text('ecp-p2-ftr', [44, 1074, 706, 18], 'THE CLARION   •   VOL. XXVIII, NO. 1   •   OPINION & EDITORIAL                                                              02', {
      size: 9.5, weight: 'bold', color: '#57534e', valign: 'middle', line: 1.2, spacing: 1.1,
    }),
  ]),

  /* ================================================================ *
   * PAGE 3 — COVER FEATURE & LITERARY FOLIO
   * ================================================================ */
  page('ed-cp-p3', 'Page 03 — Feature & Literature', [
    text('ecp-p3-hdr', [44, 30, 706, 20], '03   |   FEATURE & LITERATURE                                                                                      THE CLARION', {
      size: 10, weight: '800', color: '#141413', valign: 'middle', line: 1.2, spacing: 1.4,
    }),
    rule('ecp-p3-hdr-rule', [44, 56, 706, 2], '#141413'),
    text('ecp-p3-fkicker', [44, 74, 706, 16], 'COVER FEATURE   •   CRAFT & CULTURAL MEMORY', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', spacing: 1.6,
    }),
    text('ecp-p3-ftitle', [44, 94, 706, 72], 'Hands at the Loom: Young Artisans Keeping Local Weaving Alive', {
      font: SERIF, size: 30, weight: 'bold', color: '#141413', line: 1.14,
    }),
    text('ecp-p3-fdeck', [44, 172, 706, 36], 'Every Friday afternoon along the capiz veranda, twenty-five teenagers set aside their phones to master wooden shuttles, banig geometry, and oral folk history.', {
      font: SERIF, size: 13.5, style: 'italic', color: '#44403c', line: 1.35,
    }),
    image('ecp-p3-photo', 'Capiz Veranda Workshop', `${CL}bg-capiz-veranda-wide.webp`, [44, 222, 340, 191]),
    text('ecp-p3-caption', [44, 418, 340, 28], 'VERANDA STUDIO. Afternoon sunlight filters through capiz panels during Friday weaving sessions.  PHOTO / MARCO BAUTISTA', {
      size: 9.5, weight: '600', color: '#57534e', line: 1.32,
    }),
    rule('ecp-p3-pq-top', [44, 460, 340, 1.5], '#141413'),
    text('ecp-p3-pq-txt', [44, 470, 340, 82], '“Each thread we pass across the frame teaches patience—and connects us to the hands that built our town.”\n— Katrina Navarro, Grade 10 Guild', {
      font: SERIF, size: 13.5, weight: 'bold', style: 'italic', color: '#881337', valign: 'middle', line: 1.36,
    }),
    rule('ecp-p3-pq-bot', [44, 558, 340, 1.5], '#141413'),
    text('ecp-p3-fbyline', [404, 222, 346, 16], 'By KATRINA ROSE B. NAVARRO, Feature Editor', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', line: 1.2,
    }),
    text('ecp-p3-fbody', [404, 244, 346, 318], 'In the cool shade of the campus capiz veranda, the crisp clack of wooden shuttles replaces the afternoon hum of commuter traffic. Guided by retired master weaver Lola Carmen Dimaculangan, twenty-five junior and senior high students spend Friday afternoons learning traditional hablon and pandan-mat patterns.\n\nWhat started as a temporary Buwan ng Wika exhibit has evolved into the Student Heritage Guild. Members document regional folk melodies, transcribe elders’ oral histories, and weave hand-loomed bookmarks whose proceeds fund new Filipiniana titles for the school library.\n\nFor the students, the workshop offers rare tactile focus—proving that living heritage thrives whenever young hands are invited to shape it.', {
      size: 10.8, color: '#1c1917', columns: 2, gap: 16, line: 1.46,
    }),
    rule('ecp-p3-lit-rule1', [44, 582, 706, 2], '#141413'),
    rule('ecp-p3-lit-rule2', [44, 587, 706, 1], '#141413'),
    text('ecp-p3-lit-kicker', [44, 598, 706, 18], 'THE LITERARY FOLIO   •   ORIGINAL STUDENT VERSE & SHORT PROSE', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', spacing: 1.6,
    }),
    text('ecp-p3-poem-title', [44, 626, 332, 24], 'Paper Boats at Low Tide', {
      font: SERIF, size: 18, weight: 'bold', color: '#141413', valign: 'middle', line: 1.2,
    }),
    text('ecp-p3-poem-author', [44, 652, 332, 16], 'By Althea Mae D. Santos  •  Grade 10 – Rizal', {
      size: 9.5, weight: 'bold', style: 'italic', color: '#57534e', valign: 'middle', line: 1.2,
    }),
    text('ecp-p3-poem-body', [44, 678, 332, 368], 'We fold the ruled margin of yesterday’s page\ninto narrow hulls with pointed prows,\nand launch them past the bamboo landing\nwhere morning mist still clings to the reeds.\n\nEach crease remembers the weight of a pencil,\nthe quiet arithmetic of early light,\nbefore the bell calls our names back inland\nto wooden desks and open chalkboards.\n\nYet somewhere downstream, past the stone bridge,\nour small white fleet keeps sailing toward the bay—\ncarrying every question we dared to write.', {
      font: SERIF, size: 12, style: 'italic', color: '#1c1917', line: 1.54,
    }),
    rule('ecp-p3-lit-vrule', [396, 626, 1, 420], '#d6d3cd'),
    text('ecp-p3-prose-title', [416, 626, 334, 24], 'Marginalia in Pencil', {
      font: SERIF, size: 18, weight: 'bold', color: '#141413', valign: 'middle', line: 1.2,
    }),
    text('ecp-p3-prose-author', [416, 652, 334, 16], 'By Liam Gabriel R. Cruz  •  Grade 9 – Bonifacio', {
      size: 9.5, weight: 'bold', style: 'italic', color: '#57534e', valign: 'middle', line: 1.2,
    }),
    text('ecp-p3-prose-body', [416, 678, 334, 368], 'Inside the third-hand geometry textbook issued to Mara in June, faint graphite arrows traced clean detours around every intimidating proof. Whoever had owned the book before her never erased the solutions—only circled the tricky theorems and jotted small reminders in the margin.\n\nOn the final endpaper, in neat block letters, a note read: “Pass this forward once you survive Chapter Nine.”\n\nOn the last afternoon of March, before returning the volume to the bookroom counter, Mara sharpened her pencil and added a clear diagram of her own for whoever would open it next.', {
      size: 11.2, color: '#1c1917', line: 1.52,
    }),
    rule('ecp-p3-ftr-rule', [44, 1062, 706, 1], '#141413'),
    text('ecp-p3-ftr', [44, 1074, 706, 18], 'THE CLARION   •   VOL. XXVIII, NO. 1   •   FEATURE & LITERATURE                                                               03', {
      size: 9.5, weight: 'bold', color: '#57534e', valign: 'middle', line: 1.2, spacing: 1.1,
    }),
  ]),

  /* ================================================================ *
   * PAGE 4 — SCIENCE, INQUIRY & ATHLETICS
   * ================================================================ */
  page('ed-cp-p4', 'Page 04 — Science & Athletics', [
    text('ecp-p4-hdr', [44, 30, 706, 20], '04   |   SCIENCE & ATHLETICS                                                                                       THE CLARION', {
      size: 10, weight: '800', color: '#141413', valign: 'middle', line: 1.2, spacing: 1.4,
    }),
    rule('ecp-p4-hdr-rule', [44, 56, 706, 2], '#141413'),
    text('ecp-p4-sci-kicker', [44, 74, 706, 16], 'SCIENCE & APPLIED INQUIRY   •   ENVIRONMENTAL ENGINEERING', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', spacing: 1.5,
    }),
    text('ecp-p4-sci-title', [44, 94, 706, 62], 'Grade 10 Robotics Trio Builds Low-Cost Ultrasonic Flood Buoy for Creekside Campuses', {
      font: SERIF, size: 24, weight: 'bold', color: '#141413', line: 1.16,
    }),
    text('ecp-p4-sci-byline', [44, 162, 456, 16], 'By ETHAN JAMES M. RAMOS, Science & Inquiry Editor', {
      size: 10, weight: '800', color: '#141413', valign: 'middle', line: 1.2,
    }),
    text('ecp-p4-sci-body', [44, 186, 456, 332], 'Using sealed HDPE piping, a 6-volt solar panel, and open-source microcontrollers, three Grade 10 researchers have built “AGOS-1,” a floating water-level telemetry unit designed to give low-lying schools an early alert during heavy monsoon downpours.\n\nAssembled for under PHP 1,850, the buoy measures creek rise within two millimeters and dispatches automated SMS warnings to school disaster coordinators whenever water crosses threshold markers.\n\nField-tested over four weeks of rainstorms, the prototype earned First Place in the Division Science and Technology Fair Robotics Category and will advance to the regional showcase next month.', {
      size: 11, color: '#1c1917', columns: 2, gap: 18, line: 1.46,
    }),
    image('ecp-p4-sci-photo', 'Field Testing Site', `${SP}sp-backdrop-nutrition-month-school-garden-v1.webp`, [522, 166, 228, 127]),
    text('ecp-p4-sci-cap', [522, 298, 228, 28], 'FIELD TRIALS. Sensors monitor runoff channels bordering the campus garden plots.', {
      size: 9.5, weight: '600', style: 'italic', color: '#57534e', line: 1.3,
    }),
    rule('ecp-p4-sci-rule1', [522, 336, 228, 1.5], '#141413'),
    text('ecp-p4-sci-spec', [522, 344, 228, 174], 'TECHNICAL SPECIFICATIONS\n\nSensor Range: 2 cm – 400 cm (±2 mm)\nPower Autonomy: 72 hrs overcast reserve\nAlert Channels: 95 dB beacon + GSM SMS\nUnit Bill of Materials: PHP 1,840', {
      size: 10, weight: '600', color: '#1c1917', line: 1.44,
    }),
    rule('ecp-p4-mid-rule1', [44, 536, 706, 2], '#141413'),
    rule('ecp-p4-mid-rule2', [44, 541, 706, 1], '#141413'),
    text('ecp-p4-spt-kicker', [44, 558, 706, 16], 'ATHLETICS   •   DISTRICT MEET CHAMPIONSHIP', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', spacing: 1.5,
    }),
    text('ecp-p4-spt-title', [44, 578, 706, 62], 'Fourth-Quarter Press Lifts San Isidro Past Sta. Cruz for District Crown, 68–64', {
      font: SERIF, size: 24, weight: 'bold', color: '#141413', line: 1.16,
    }),
    text('ecp-p4-spt-byline', [44, 646, 456, 16], 'By RAFAEL LUIS T. VILLANUEVA, Athletics Editor', {
      size: 10, weight: '800', color: '#141413', valign: 'middle', line: 1.2,
    }),
    text('ecp-p4-spt-body', [44, 670, 456, 374], 'Trailing by nine points entering the final period, San Isidro switched to a disciplined full-court trap and ignited a 15–2 run to overtake defending champion Sta. Cruz, 68–64, before a capacity gymnasium crowd.\n\nTeam captain Rafael Villanueva scored 11 of his game-high 22 points in the closing six minutes, burying a contested corner three-pointer with 38 seconds left to seal the comeback.\n\n“Our conditioning carried us when legs got heavy in the fourth,” Coach Roberto Magbanua noted after the final buzzer. San Isidro now advances to the Provincial Meet alongside the school’s undefeated girls’ volleyball squad.', {
      size: 11, color: '#1c1917', columns: 2, gap: 18, line: 1.48,
    }),
    rule('ecp-p4-box-top', [522, 650, 228, 2], '#141413'),
    text('ecp-p4-box-hdr', [522, 658, 228, 18], 'FINAL BOX SCORE', {
      size: 10, weight: '800', color: '#881337', valign: 'middle', line: 1.2, spacing: 1.5,
    }),
    rule('ecp-p4-box-r1', [522, 682, 228, 1], '#d6d3cd'),
    text('ecp-p4-box-table', [522, 690, 228, 120], 'TEAM              Q1  Q2  Q3  Q4   TOT\nSan Isidro        14  16  15  23    68\nSta. Cruz         18  17  19  10    64', {
      size: 10.5, weight: '800', color: '#141413', line: 1.75,
    }),
    rule('ecp-p4-box-r2', [522, 814, 228, 1], '#141413'),
    text('ecp-p4-box-mvp', [522, 824, 228, 220], 'PLAYER OF THE FINAL\nRafael Villanueva (San Isidro)\n22 PTS  •  9 REB  •  5 AST  •  3 STL\n\nALSO ADVANCING\n• Girls’ Volleyball (3–0 Sweep)\n• 4×100m Mixed Relay (Silver)\n• Table Tennis Singles (Gold)', {
      size: 10.2, weight: '600', color: '#292524', line: 1.46,
    }),
    rule('ecp-p4-ftr-rule', [44, 1062, 706, 1], '#141413'),
    text('ecp-p4-ftr', [44, 1074, 706, 18], 'THE CLARION   •   VOL. XXVIII, NO. 1   •   SCIENCE & ATHLETICS                                                             04', {
      size: 9.5, weight: 'bold', color: '#57534e', valign: 'middle', line: 1.2, spacing: 1.1,
    }),
  ]),
];

export const CAMPUS_PAPER_EDITORIAL_TEMPLATE: TemplateDefinition = {
  id: 'campus-paper-editorial-broadsheet-4p',
  name: 'Campus Paper — Editorial Broadsheet (4 Pages)',
  description:
    'Layout-artist-grade 4-page A4 student broadsheet and literary review (Front Page News, Editorial & Opinion Colophon, Long-Form Feature & Poetry Folio, and Science & Athletics) built with hairline rules, multi-column serif/sans typography, and clean whitespace.',
  category: 'Newsletter',
  thumbnailColor: '#141413',
  thumbnailGradient: 'linear-gradient(135deg, #141413 0%, #44403c 62%, #881337 100%)',
  project: {
    id: 'proj-campus-paper-editorial-4p',
    name: 'The Clarion — Editorial Campus Paper.pub',
    pageSizeName: 'a4',
    colorScheme: 'corporate',
    activePageIndex: 0,
    pages,
  },
};
