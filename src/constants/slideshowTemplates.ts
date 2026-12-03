import type { TemplateDefinition } from './templates';
import type { ImageElement, Page, PublisherElement, ShapeElement, TextElement } from '../types/publisher';
import { SCHOOL_CLIPART, schoolClipartInsertOptions, schoolClipartSrc } from './schoolClipart';

/**
 * Professional 16:9 school presentations. Every word, name, figure and action remains native and
 * editable. Bitmap art is restricted to the four text-free cover plates and the existing school kit.
 */
const W = 1280;
const H = 720;
const NAVY = '#14243d';
const INDIGO = '#20264b';
const TEAL = '#256b73';
const GOLD = '#c7a252';
const GOLD_INK = '#8a5b18';
const IVORY = '#f7f4ec';
const PAPER = '#fffdf8';
const INK = '#17243a';
const SLATE = '#526174';
const LINE = '#d9d8d1';
const HEADING = 'Montserrat';
const BODY = 'Inter';

type TextExtras = Partial<Omit<TextElement, 'id' | 'type' | 'x' | 'y' | 'width' | 'height' | 'text'>>;
type ShapeExtras = Partial<Omit<ShapeElement, 'id' | 'type' | 'x' | 'y' | 'width' | 'height'>>;
type ImageExtras = Partial<Omit<ImageElement, 'id' | 'type' | 'x' | 'y' | 'width' | 'height'>>;

const text = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  value: string,
  fontSize = 20,
  extras: TextExtras = {},
): TextElement => ({
  id,
  type: 'text',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: 5,
  text: value,
  fontFamily: BODY,
  fontSize,
  fontWeight: 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: INK,
  textAlign: 'left',
  verticalAlign: 'top',
  columns: 1,
  columnGap: 0,
  lineHeight: 1.3,
  padding: 0,
  autoFit: 'shrink',
  fontRole: fontSize >= 36 ? 'display' : fontSize <= 17 ? 'meta' : 'body',
  ...extras,
});

const shape = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor: string,
  extras: ShapeExtras = {},
): ShapeElement => ({
  id,
  type: 'shape',
  shapeType: 'rounded-rect',
  cornerRadius: 16,
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: 2,
  name: id.replace(/-/g, ' '),
  fillColor,
  strokeColor: LINE,
  strokeWidth: 1,
  locked: true,
  ...extras,
});

const image = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  extras: ImageExtras = {},
): ImageElement => ({
  id,
  type: 'image',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: 3,
  src: '',
  objectFit: 'cover',
  aspectRatioLocked: true,
  ...extras,
});

const placeholder = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
  extras: ImageExtras = {},
) =>
  image(id, x, y, width, height, {
    name,
    alt: name,
    isPlaceholder: true,
    borderColor: '#b8b7ae',
    borderWidth: 2,
    borderRadius: 16,
    ...extras,
  });

const logoPlaceholder = (id: string) =>
  placeholder(id, 72, 64, 72, 72, 'School Logo Placeholder', {
    slotKind: 'logo',
    maskShape: 'circle',
    borderRadius: 36,
    borderColor: GOLD,
  });

const backdrop = (id: string, file: string, name: string) =>
  image(id, 0, 0, W, H, {
    name,
    alt: '',
    src: `./assets/slideshow/${file}.jpg`,
    locked: true,
    zIndex: 0,
    isPageBackdrop: true,
    objectFit: 'cover',
  });

const sticker = (
  id: string,
  clipId: string,
  x: number,
  y: number,
  width: number,
  extras: ImageExtras = {},
) => {
  const clip = SCHOOL_CLIPART.find((item) => item.id === clipId);
  if (!clip) throw new Error(`Unknown school clipart: ${clipId}`);
  const insertOptions = schoolClipartInsertOptions(clip);
  // The slide geometry wins over the catalogue's suggested insertion dimensions.
  delete insertOptions.width;
  delete insertOptions.height;
  return image(id, x, y, width, Math.round((width * clip.height) / clip.width), {
    ...insertOptions,
    name: clip.name,
    alt: clip.name,
    src: schoolClipartSrc(clip),
    locked: true,
    isSticker: false,
    zIndex: 3,
    ...extras,
  });
};

const basePage = (id: string, name: string, backgroundColor: string, elements: PublisherElement[]): Page => ({
  id,
  name,
  width: W,
  height: H,
  orientation: 'landscape',
  backgroundColor,
  margins: { top: 64, right: 64, bottom: 64, left: 64 },
  guides: [],
  elements,
});

const footer = (prefix: string, index: number, section: string, dark = false) => [
  text(`${prefix}-footer`, 72, 632, 720, 18, section.toUpperCase(), 14, {
    color: dark ? '#d5dbe5' : '#6c7683',
    fontWeight: '600',
    letterSpacing: 1.2,
  }),
  text(`${prefix}-page-number`, 1112, 632, 104, 18, `${String(index).padStart(2, '0')} / 05`, 14, {
    color: dark ? '#d5dbe5' : '#6c7683',
    textAlign: 'right',
    fontWeight: '600',
  }),
];

const heading = (prefix: string, kicker: string, title: string, subtitle = '', accent = TEAL) => [
  text(`${prefix}-kicker`, 72, 64, 880, 24, kicker.toUpperCase(), 16, {
    color: accent,
    fontWeight: 'bold',
    letterSpacing: 1.8,
  }),
  text(`${prefix}-title`, 72, 100, 1000, 64, title, 40, {
    fontFamily: HEADING,
    fontWeight: '800',
    lineHeight: 1.12,
  }),
  ...(subtitle
    ? [text(`${prefix}-subtitle`, 72, 164, 1080, 32, subtitle, 19, { color: SLATE })]
    : []),
];

const contentPage = (
  id: string,
  name: string,
  kicker: string,
  title: string,
  subtitle: string,
  body: PublisherElement[],
  index: number,
  accent = TEAL,
) =>
  basePage(id, name, IVORY, [
    shape(`${id}-rail`, 0, 0, 16, H, accent, { shapeType: 'rectangle', cornerRadius: 0, strokeWidth: 0 }),
    ...heading(`${id}-heading`, kicker, title, subtitle, accent),
    ...body,
    ...footer(`${id}-foot`, index, name),
  ]);

const cover = (
  id: string,
  file: string,
  kicker: string,
  titleValue: string,
  subtitle: string,
  meta: string,
  accent: string,
  extras: PublisherElement[] = [],
) => {
  const names: Record<string, string> = {
    'ss-cover': 'Teaching, Learning & School Improvement',
    'aw-cover': 'Recognition Day Cover',
    'pta-cover': 'General PTA Meeting Cover',
    'lac-cover': 'LAC Session Cover',
  };
  return basePage(id, names[id], NAVY, [
    backdrop(`${id}-background`, file, `${titleValue} — Background`),
    logoPlaceholder(`${id}-school-logo`),
    text(`${id}-school`, 160, 72, 640, 30, 'YOUR SCHOOL NAME', 18, {
      color: '#ffffff',
      fontFamily: HEADING,
      fontWeight: 'bold',
      letterSpacing: 1.1,
    }),
    text(`${id}-year`, 160, 108, 520, 24, 'School Year 2026–2027', 16, { color: '#d4dce8' }),
    text(`${id}-kicker`, 72, 184, 720, 28, kicker.toUpperCase(), 16, {
      color: accent,
      fontWeight: 'bold',
      letterSpacing: 2,
    }),
    text(`${id}-title`, 72, 224, 760, 176, titleValue, 54, {
      color: '#ffffff',
      fontFamily: HEADING,
      fontWeight: '800',
      lineHeight: 1.06,
    }),
    text(`${id}-subtitle`, 72, 424, 680, 72, subtitle, 23, { color: '#e7ebef', lineHeight: 1.35 }),
    text(`${id}-meta`, 72, 544, 680, 56, meta, 17, { color: '#d4dce8', lineHeight: 1.45 }),
    ...extras,
    ...footer(`${id}-foot`, 1, kicker, true),
  ]);
};

const agendaRow = (id: string, y: number, number: string, titleValue: string, detail: string, accent = TEAL) => [
  shape(`${id}-card`, 72, y, 1104, 104, PAPER, { name: `${titleValue} — Panel` }),
  shape(`${id}-number-disc`, 96, y + 24, 56, 56, accent, {
    shapeType: 'circle',
    strokeWidth: 0,
    cornerRadius: 0,
  }),
  text(`${id}-number`, 96, y + 34, 56, 30, number, 22, {
    color: '#ffffff',
    fontFamily: HEADING,
    fontWeight: 'bold',
    textAlign: 'center',
  }),
  text(`${id}-title`, 176, y + 18, 760, 32, titleValue, 25, {
    fontFamily: HEADING,
    fontWeight: 'bold',
  }),
  text(`${id}-detail`, 176, y + 56, 900, 28, detail, 18, { color: SLATE }),
];

const metricCard = (id: string, x: number, value: string, label: string, note: string, accent = TEAL) => [
  shape(`${id}-card`, x, 216, 336, 176, PAPER),
  shape(`${id}-rule`, x + 24, 240, 56, 6, accent, { shapeType: 'rectangle', cornerRadius: 0, strokeWidth: 0 }),
  text(`${id}-value`, x + 24, 264, 288, 58, value, 46, { fontFamily: HEADING, fontWeight: '800', color: accent }),
  text(`${id}-label`, x + 24, 326, 288, 26, label, 19, { fontWeight: 'bold' }),
  text(`${id}-note`, x + 24, 356, 288, 22, note, 15, { color: SLATE }),
];

const categoryCard = (
  id: string,
  x: number,
  width: number,
  titleValue: string,
  subtitle: string,
  names: string[],
  accent = GOLD,
) => [
  shape(`${id}-card`, x, 208, width, 384, PAPER),
  shape(`${id}-rule`, x + 24, 232, 64, 6, accent, { shapeType: 'rectangle', cornerRadius: 0, strokeWidth: 0 }),
  text(`${id}-title`, x + 24, 254, width - 48, 34, titleValue, 23, {
    fontFamily: HEADING,
    fontWeight: 'bold',
  }),
  text(`${id}-subtitle`, x + 24, 294, width - 48, 44, subtitle, 16, { color: SLATE }),
  text(`${id}-names`, x + 24, 350, width - 48, 208, names.join('\n'), width < 400 ? 19 : 21, {
    lineHeight: 1.62,
    fontWeight: '500',
  }),
];

const project = (id: string, name: string, pages: Page[]) => ({
  id: `proj-${id}`,
  name,
  pageSizeName: 'slideshow',
  colorScheme: 'modern',
  activePageIndex: 0,
  pages,
});

// ── 1. General school presentation ────────────────────────────────────────────────────────────
const generalPages: Page[] = [
  cover(
    'ss-cover',
    'teaching-learning',
    'Faculty Presentation',
    'Teaching, Learning &\nSchool Improvement',
    'Evidence. Practice. Learner progress.\nA shared direction for every classroom.',
    'Prepared by: School Improvement Team\nPresenter: Name, Role',
    '#e0bd68',
    [sticker('ss-cover-shield', 'clip-prop-academic-shield', 1080, 64, 104)],
  ),
  contentPage(
    'ss-agenda',
    "Today's Priorities",
    'Shared direction',
    "Today's Priorities",
    'Three connected priorities for the next school-improvement cycle.',
    [
      ...agendaRow('ss-agenda-1', 216, '01', 'Learner progress', 'Use classroom evidence to identify progress, gaps and the learners who need timely support.'),
      ...agendaRow('ss-agenda-2', 344, '02', 'Instructional practice', 'Strengthen questioning, feedback and inclusive routines through collaborative teacher development.'),
      ...agendaRow('ss-agenda-3', 472, '03', 'School and community support', 'Align families, teachers and school leaders around attendance, wellbeing and learning continuity.'),
      sticker('ss-agenda-books', 'clip-prop-books-apple', 1096, 72, 88),
    ],
    2,
  ),
  contentPage(
    'ss-evidence',
    'Evidence to Practice',
    'Instructional review • Sample findings for editing',
    'Evidence to Practice',
    'Turn school-improvement findings into specific, observable next steps for teachers and learners.',
    [
      shape('ss-evidence-findings-card', 72, 216, 520, 160, PAPER),
      text('ss-evidence-findings-title', 96, 236, 472, 28, 'What the evidence tells us', 22, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('ss-evidence-findings-body', 96, 278, 472, 76, 'Learners explain procedures confidently, but fewer independently justify their reasoning in unfamiliar tasks.', 19, { color: SLATE, lineHeight: 1.4 }),
      shape('ss-evidence-actions-card', 72, 400, 520, 184, '#e8efed', { strokeColor: '#d4e1dc' }),
      text('ss-evidence-actions-title', 96, 420, 472, 28, 'Our next classroom steps', 22, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('ss-evidence-actions-body', 96, 462, 472, 96, '• Use one reasoning prompt in every lesson\n• Conference with priority learners weekly\n• Review two learner-work samples per month', 18, { lineHeight: 1.5 }),
      placeholder('ss-evidence-classroom-photo', 640, 216, 576, 368, 'Classroom or Teacher Photograph Placeholder'),
      sticker('ss-evidence-pen', 'clip-prop-fountain-pen', 1096, 80, 88),
    ],
    3,
  ),
  contentPage(
    'ss-metrics',
    'Progress at a Glance',
    'Illustrative school data • Replace with approved school records',
    'Progress at a Glance',
    'A concise view of school improvement, with space to explain what the numbers mean.',
    [
      ...metricCard('ss-metric-attendance', 72, '92%', 'Average attendance', 'First grading period'),
      ...metricCard('ss-metric-reading', 456, '+12 pp', 'Reading proficiency', 'Growth from baseline', GOLD_INK),
      ...metricCard('ss-metric-sessions', 840, '48', 'Learning sessions', 'Across all grade levels', INDIGO),
      shape('ss-metrics-interpretation-card', 72, 432, 1104, 152, '#e8efed'),
      text('ss-metrics-interpretation-title', 96, 452, 1040, 28, 'What requires our attention next?', 22, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('ss-metrics-interpretation-body', 96, 494, 1040, 64, 'Attendance is improving, but progress remains uneven across sections. Target the two year levels with the widest gap and review the effect of current intervention sessions every four weeks.', 19, { color: SLATE, lineHeight: 1.4 }),
    ],
    4,
  ),
  basePage('ss-closing', 'Moving Forward Together', NAVY, [
    backdrop('ss-closing-background', 'teaching-learning', 'Moving Forward Together — Background'),
    text('ss-closing-kicker', 72, 88, 680, 24, 'OUR SHARED COMMITMENT', 16, { color: '#e0bd68', fontWeight: 'bold', letterSpacing: 2 }),
    text('ss-closing-title', 72, 136, 720, 112, 'Moving forward,\ntogether.', 50, { color: '#ffffff', fontFamily: HEADING, fontWeight: '800', lineHeight: 1.08 }),
    text('ss-closing-commitments', 72, 288, 650, 144, '• Review learner evidence every four weeks\n• Protect time for collaborative planning\n• Communicate next steps with every family', 21, { color: '#e7ebef', lineHeight: 1.55 }),
    text('ss-closing-contact', 72, 520, 620, 64, 'School Improvement Team\nEmail: school@example.edu.ph  •  Telephone: (032) 000 0000', 17, { color: '#d4dce8', lineHeight: 1.45 }),
    sticker('ss-closing-schoolhouse', 'clip-prop-schoolhouse-ph', 1000, 392, 152),
    ...footer('ss-closing-foot', 5, 'Moving Forward Together', true),
  ]),
];

// ── 2. Classroom Awards and Recognition Day ───────────────────────────────────────────────────
const awardsPages: Page[] = [
  cover(
    'aw-cover',
    'recognition-day',
    'Classroom Awards & Recognition Day',
    'Celebrating\nEvery Achievement',
    'Honoring academic excellence, character, leadership and meaningful participation.',
    'Grade / Class: __________\nClass Adviser: __________',
    '#e4bd62',
    [
      sticker('aw-cover-corner', 'clip-corner-navy-gold', 1072, 0, 208, { flipH: true }),
      sticker('aw-cover-shield', 'clip-prop-academic-shield', 1088, 72, 88),
    ],
  ),
  contentPage(
    'aw-welcome',
    'Welcome and Purpose',
    'A community of encouragement',
    'Welcome and Purpose',
    'Recognizing consistent effort, positive character and each learner’s contribution to the class.',
    [
      shape('aw-welcome-message-card', 72, 216, 728, 176, PAPER),
      text('aw-welcome-message', 104, 248, 664, 112, 'Today we celebrate learners who have shown diligence, integrity and generosity throughout the school year. Every recognition affirms progress and encourages continued growth.', 23, { lineHeight: 1.45 }),
      shape('aw-welcome-values-card', 72, 424, 728, 136, '#eee8d9'),
      text('aw-welcome-values', 104, 450, 664, 84, 'EXCELLENCE  •  CHARACTER  •  SERVICE\n\nWe honor achievement while valuing the effort and collaboration behind it.', 18, { fontWeight: '600', lineHeight: 1.5 }),
      sticker('aw-welcome-wreath', 'clip-seal-blank-wreath', 936, 248, 192),
      sticker('aw-welcome-divider', 'clip-div-gold-diamond', 872, 472, 240),
    ],
    2,
    GOLD_INK,
  ),
  contentPage(
    'aw-academic',
    'Academic Excellence',
    'Sample awardee list — replace with approved school records',
    'Academic Excellence',
    'Twelve sample recipients across three recognition categories, with room for approved class records.',
    [
      ...categoryCard('aw-highest', 72, 336, 'With Highest Honors', 'Sustained exceptional achievement', ['Aira Mae Delgado', 'Gabriel Santos', 'Jasmine Villanueva', 'Miguel Ramirez']),
      ...categoryCard('aw-high', 456, 336, 'With High Honors', 'Consistent high academic performance', ['Sofia Navarro', 'Ethan Reyes', 'Leah Mendoza', 'Rafael Cruz']),
      ...categoryCard('aw-honors', 840, 336, 'With Honors', 'Commendable academic achievement', ['Chloe Fernandez', 'Nathan Aquino', 'Isabella Torres', 'Daniel Mercado']),
    ],
    3,
    GOLD_INK,
  ),
  contentPage(
    'aw-character',
    'Leadership, Character & Participation',
    'Sample awardee list — replace with approved school records',
    'Leadership, Character & Participation',
    'Eight additional recipients complete a realistic twenty-name recognition list.',
    [
      ...categoryCard('aw-leadership', 72, 552, 'Leadership & Service', 'Initiative, responsibility and care for others', ['Andrea Lim', 'Joshua Bautista', 'Samantha Ocampo', 'Lucas Domingo'], GOLD),
      ...categoryCard('aw-character-card', 656, 552, 'Character & Participation', 'Integrity, diligence and active class involvement', ['Mikaela Perez', 'Adrian Flores', 'Nicole Salazar', 'Jerome Castillo'], TEAL),
      sticker('aw-character-trophy', 'clip-prop-trophy', 1112, 72, 72),
    ],
    4,
    GOLD_INK,
  ),
  basePage('aw-closing', 'Congratulations', NAVY, [
    backdrop('aw-closing-background', 'recognition-day', 'Congratulations — Background'),
    text('aw-closing-kicker', 72, 88, 600, 24, 'WITH PRIDE AND APPRECIATION', 16, { color: '#e4bd62', fontWeight: 'bold', letterSpacing: 2 }),
    text('aw-closing-title', 72, 136, 600, 104, 'Congratulations,\nlearners!', 48, { color: '#ffffff', fontFamily: HEADING, fontWeight: '800', lineHeight: 1.08 }),
    text('aw-closing-message', 72, 280, 584, 112, 'May this recognition inspire you to keep learning, lead with kindness and share your gifts with others.', 22, { color: '#e7ebef', lineHeight: 1.45 }),
    text('aw-closing-adviser', 72, 472, 560, 72, 'Class Adviser: ____________________\nGrade / Class: ____________________', 18, { color: '#d4dce8', lineHeight: 1.5 }),
    placeholder('aw-closing-class-photo', 728, 168, 448, 328, 'Class Photograph Placeholder', { borderColor: GOLD }),
    sticker('aw-closing-books', 'clip-prop-grad-books', 1080, 520, 104),
    ...footer('aw-closing-foot', 5, 'Classroom Awards & Recognition Day', true),
  ]),
];

// ── 3. General PTA Meeting ────────────────────────────────────────────────────────────────────
const ptaAgenda = [
  ['Call to Order', 'Opening, attendance and declaration of quorum'],
  ['Approval of Minutes', 'Review of the previous general assembly'],
  ['School and Learner Report', 'Academic updates, attendance and programs'],
  ['PTA Reports and Projects', 'Membership, milestones and financial summary'],
  ['Unfinished and New Business', 'Pending agreements and new proposals'],
  ['Agreements and Adjournment', 'Responsibilities, deadlines and next meeting'],
];
const ptaPages: Page[] = [
  cover(
    'pta-cover',
    'pta-meeting',
    'Parent–Teacher Association',
    'General PTA\nMeeting',
    'Working together for learner success, transparent reporting and a stronger school community.',
    'Date: __________  •  Venue: __________\nGeneral Assembly • School Year 2026–2027',
    '#dfc178',
    [sticker('pta-cover-books', 'clip-prop-books-apple', 1080, 72, 96)],
  ),
  contentPage(
    'pta-agenda',
    'Meeting Agenda',
    'Orderly and participatory',
    'Meeting Agenda',
    'Six agenda items with clear outcomes and sufficient time for discussion.',
    ptaAgenda.flatMap(([titleValue, detail], index) => {
      const column = index < 3 ? 0 : 1;
      const row = index % 3;
      const x = column === 0 ? 72 : 656;
      const y = 208 + row * 120;
      return [
        shape(`pta-agenda-${index}-card`, x, y, 552, 104, PAPER),
        text(`pta-agenda-${index}-number`, x + 20, y + 18, 48, 32, String(index + 1).padStart(2, '0'), 22, { color: TEAL, fontFamily: HEADING, fontWeight: '800' }),
        text(`pta-agenda-${index}-title`, x + 80, y + 16, 440, 30, titleValue, 21, { fontFamily: HEADING, fontWeight: 'bold' }),
        text(`pta-agenda-${index}-detail`, x + 80, y + 52, 440, 36, detail, 16, { color: SLATE, lineHeight: 1.35 }),
      ];
    }),
    2,
  ),
  contentPage(
    'pta-school-report',
    'School and Learner Report',
    'Progress families can understand',
    'School and Learner Report',
    'A concise briefing on learning, attendance and the programs families can support.',
    [
      shape('pta-report-learning-card', 72, 208, 520, 112, PAPER),
      text('pta-report-learning-title', 96, 226, 472, 26, 'Academic updates', 21, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('pta-report-learning-body', 96, 262, 472, 42, 'Reading intervention expanded to six sections; learners receive structured support twice weekly.', 17, { color: SLATE }),
      shape('pta-report-attendance-card', 72, 336, 520, 112, PAPER),
      text('pta-report-attendance-title', 96, 354, 472, 26, 'Attendance and wellbeing', 21, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('pta-report-attendance-body', 96, 390, 472, 42, 'Average attendance reached 92%; follow-up continues with families of frequently absent learners.', 17, { color: SLATE }),
      shape('pta-report-programs-card', 72, 464, 520, 112, '#e5efed'),
      text('pta-report-programs-title', 96, 482, 472, 26, 'Upcoming programs', 21, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('pta-report-programs-body', 96, 518, 472, 42, 'Family Reading Day • Science exhibits • Career guidance • Brigada Eskwela preparation', 17, { color: SLATE }),
      placeholder('pta-report-community-photo', 640, 208, 576, 368, 'Parent and School Community Photograph Placeholder'),
    ],
    3,
  ),
  contentPage(
    'pta-reports',
    'PTA Reports and Projects',
    'Accountable and transparent',
    'PTA Reports and Projects',
    'Sample figures — replace with approved PTA records.',
    [
      ...[
        ['Community library shelves', 'Completed 14 October', 'Volunteer labor and donated materials'],
        ['Learner wellbeing kits', 'Distribution underway', '120 of 180 kits prepared'],
        ['Family Reading Day', 'Planning and sponsorship', 'Target: 28 November 2026'],
      ].flatMap(([titleValue, status, detail], index) => {
        const y = 208 + index * 120;
        return [
          shape(`pta-project-${index}-card`, 72, y, 528, 104, PAPER),
          text(`pta-project-${index}-title`, 96, y + 16, 480, 26, titleValue, 20, { fontFamily: HEADING, fontWeight: 'bold' }),
          text(`pta-project-${index}-status`, 96, y + 48, 480, 20, status, 16, { color: TEAL, fontWeight: 'bold' }),
          text(`pta-project-${index}-detail`, 96, y + 74, 480, 18, detail, 15, { color: SLATE }),
        ];
      }),
      shape('pta-finance-card', 640, 208, 576, 368, PAPER),
      text('pta-finance-title', 664, 228, 520, 30, 'Financial summary', 22, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('pta-finance-headers', 664, 272, 320, 24, 'ITEM', 15, { color: SLATE, fontWeight: 'bold' }),
      text('pta-finance-head-amount', 984, 272, 184, 24, 'AMOUNT', 15, { color: SLATE, fontWeight: 'bold', textAlign: 'right' }),
      text('pta-finance-rows', 664, 308, 320, 160, 'Membership contributions\nLibrary project expenses\nWellbeing kit expenses\nAvailable balance', 17, { lineHeight: 1.75 }),
      text('pta-finance-amounts', 984, 308, 184, 160, '₱24,500.00\n−₱8,750.00\n−₱6,200.00\n₱9,550.00', 17, { lineHeight: 1.75, textAlign: 'right', fontWeight: '600' }),
      text('pta-finance-reminder', 664, 500, 520, 48, 'Sample figures — replace with approved PTA records.', 16, { color: '#8a5b18', fontStyle: 'italic', fontWeight: '600' }),
      sticker('pta-reports-books', 'clip-prop-books-apple', 1104, 72, 72),
    ],
    4,
  ),
  contentPage(
    'pta-actions',
    'Agreements and Next Steps',
    'From discussion to action',
    'Agreements and Next Steps',
    'Record decisions clearly, with a responsible person and an implementation date for each agreement.',
    [
      shape('pta-actions-header-bg', 72, 208, 1104, 40, NAVY),
      text('pta-actions-head-decision', 96, 216, 520, 24, 'DECISION / AGREEMENT', 15, { color: '#ffffff', fontWeight: 'bold' }),
      text('pta-actions-head-owner', 640, 216, 224, 24, 'RESPONSIBLE', 15, { color: '#ffffff', fontWeight: 'bold' }),
      text('pta-actions-head-date', 912, 216, 240, 24, 'TARGET DATE', 15, { color: '#ffffff', fontWeight: 'bold' }),
      ...[
        ['Confirm library volunteer schedule', 'PTA Projects Committee', '14 November 2026'],
        ['Finalize Family Reading Day logistics', 'Parent and Teacher Volunteers', '21 November 2026'],
        ['Present updated financial report', 'PTA Treasurer and Auditor', 'Next general assembly'],
      ].flatMap(([decision, owner, date], index) => {
        const y = 256 + index * 88;
        return [
          shape(`pta-action-${index}-row`, 72, y, 1104, 72, index % 2 === 0 ? PAPER : '#ecefeb'),
          text(`pta-action-${index}-decision`, 96, y + 18, 520, 36, decision, 18, { fontWeight: '600' }),
          text(`pta-action-${index}-owner`, 640, y + 18, 240, 36, owner, 17),
          text(`pta-action-${index}-date`, 912, y + 18, 240, 36, date, 17),
        ];
      }),
      text('pta-actions-next', 96, 552, 1056, 40, 'Next general assembly: ____________________   •   Venue: ____________________   •   Time: __________', 18, { color: SLATE, fontWeight: '600' }),
    ],
    5,
  ),
];

// ── 4. Learning Action Cell Session ───────────────────────────────────────────────────────────
const lacPages: Page[] = [
  cover(
    'lac-cover',
    'lac-session',
    'Learning Action Cell',
    'LAC Session:\nEvidence to Action',
    'Collaborative teacher development through reflection, dialogue and practical classroom inquiry.',
    'Topic: ______________________________\nFacilitator: __________  •  Date: __________',
    '#d5b875',
    [sticker('lac-cover-pen', 'clip-prop-fountain-pen', 1096, 72, 88)],
  ),
  contentPage(
    'lac-objectives',
    'Objectives, Norms and Agenda',
    'Purposeful collaboration',
    'Objectives, Norms and Agenda',
    'A shared structure for professional learning, open dialogue and classroom application.',
    [
      shape('lac-outcomes-card', 72, 208, 520, 288, PAPER),
      text('lac-outcomes-title', 96, 232, 472, 30, 'Learning outcomes', 23, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('lac-outcomes-body', 96, 284, 472, 176, '1. Examine learner evidence objectively\n2. Identify one instructional adjustment\n3. Agree on classroom implementation steps\n4. Define evidence for the next review', 19, { lineHeight: 1.65 }),
      shape('lac-norms-card', 640, 208, 576, 288, '#e7ecef'),
      text('lac-norms-title', 664, 232, 528, 30, 'Participation agreements', 23, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('lac-norms-body', 664, 284, 528, 176, '• Listen to understand, not to evaluate\n• Ground suggestions in learner evidence\n• Share airtime and welcome every voice\n• Keep learner information confidential', 19, { lineHeight: 1.65 }),
      text('lac-objectives-agenda', 96, 544, 1056, 40, 'AGENDA  •  Opening and objectives  •  Evidence review  •  Collaborative planning  •  Commitments and evaluation', 17, { color: SLATE, fontWeight: '600' }),
      sticker('lac-objectives-shield', 'clip-prop-academic-shield', 1112, 72, 72),
    ],
    2,
    INDIGO,
  ),
  contentPage(
    'lac-evidence',
    'Evidence and Reflection',
    'Look closely before deciding',
    'Evidence and Reflection',
    'Use lesson evidence and learner work to guide discussion before proposing solutions.',
    [
      shape('lac-prompts-card', 72, 208, 480, 328, PAPER),
      text('lac-prompts-title', 96, 232, 432, 30, 'Guided reflection prompts', 22, { fontFamily: HEADING, fontWeight: 'bold' }),
      text('lac-prompts-body', 96, 286, 432, 208, '1. What did learners actually do or say?\n2. Where did understanding break down?\n3. Which instructional choices influenced the result?\n4. What should we try next, and why?', 18, { lineHeight: 1.65 }),
      placeholder('lac-evidence-learner-work', 600, 208, 616, 328, 'Learner Work or Lesson Evidence Placeholder'),
      text('lac-evidence-note', 96, 568, 1056, 28, 'Evidence focus: ______________________________   •   Grade / Section: ____________________   •   Date observed: __________', 17, { color: SLATE }),
      sticker('lac-evidence-pen', 'clip-prop-fountain-pen', 1112, 72, 72),
    ],
    3,
    INDIGO,
  ),
  contentPage(
    'lac-action-plan',
    'Collaborative Action Planning',
    'Agree on practical next steps',
    'Collaborative Action Planning',
    'Multiple strategies, named teachers and implementation dates make the plan actionable.',
    [
      shape('lac-plan-header', 72, 208, 1104, 40, INDIGO),
      text('lac-plan-head-strategy', 96, 216, 424, 24, 'INSTRUCTIONAL STRATEGY', 15, { color: '#ffffff', fontWeight: 'bold' }),
      text('lac-plan-head-owner', 560, 216, 248, 24, 'ASSIGNED TEACHERS', 15, { color: '#ffffff', fontWeight: 'bold' }),
      text('lac-plan-head-date', 872, 216, 280, 24, 'IMPLEMENTATION', 15, { color: '#ffffff', fontWeight: 'bold' }),
      ...[
        ['Use reasoning prompts in problem-solving lessons', 'A. Reyes • M. Santos • L. Cruz', '11–22 January 2027'],
        ['Conference with two priority learners each week', 'J. Mendoza • R. Aquino • S. Torres', 'Weekly from 18 January'],
        ['Review two learner-work samples per section', 'All LAC members • Team lead: N. Flores', 'Next LAC • 5 February 2027'],
      ].flatMap(([strategy, owners, date], index) => {
        const y = 256 + index * 96;
        return [
          shape(`lac-plan-${index}-row`, 72, y, 1104, 80, index % 2 === 0 ? PAPER : '#ececf2'),
          text(`lac-plan-${index}-strategy`, 96, y + 16, 424, 48, strategy, 17, { fontWeight: '600', lineHeight: 1.35 }),
          text(`lac-plan-${index}-owners`, 560, y + 16, 264, 48, owners, 16, { lineHeight: 1.35 }),
          text(`lac-plan-${index}-date`, 872, y + 16, 280, 48, date, 16, { lineHeight: 1.35 }),
        ];
      }),
      text('lac-plan-review-note', 96, 568, 1056, 28, 'Evidence to bring to the next review: learner-work samples, observation notes and brief implementation reflections.', 17, { color: SLATE }),
    ],
    4,
    INDIGO,
  ),
  basePage('lac-closing', 'Commitments and Evaluation', INDIGO, [
    backdrop('lac-closing-background', 'lac-session', 'Commitments and Evaluation — Background'),
    text('lac-closing-kicker', 72, 88, 600, 24, 'REFLECT • COMMIT • CONTINUE', 16, { color: '#d5b875', fontWeight: 'bold', letterSpacing: 2 }),
    text('lac-closing-title', 72, 136, 680, 64, 'Our next step starts here.', 42, { color: '#ffffff', fontFamily: HEADING, fontWeight: '800' }),
    shape('lac-commitment-card', 72, 240, 560, 280, PAPER),
    text('lac-commitment-title', 96, 264, 512, 28, 'Individual commitment', 22, { fontFamily: HEADING, fontWeight: 'bold' }),
    text('lac-commitment-body', 96, 316, 512, 160, 'One practice I will apply:\n________________________________\n\nEvidence I will bring:\n________________________________', 18, { lineHeight: 1.5 }),
    shape('lac-evaluation-card', 680, 240, 536, 280, '#e7ecef'),
    text('lac-evaluation-title', 704, 264, 488, 28, 'Session evaluation and next LAC', 22, { fontFamily: HEADING, fontWeight: 'bold' }),
    text('lac-evaluation-body', 704, 316, 488, 160, 'Most useful insight: __________________\nSupport still needed: _________________\nNext session: ________________________\nFacilitator: __________________________', 18, { lineHeight: 1.55 }),
    text('lac-closing-thanks', 72, 568, 700, 28, 'Thank you for learning together and carrying the work into every classroom.', 18, { color: '#e7ebef' }),
    sticker('lac-closing-books', 'clip-prop-books-apple', 1096, 536, 80),
    ...footer('lac-closing-foot', 5, 'Learning Action Cell', true),
  ]),
];

export const SLIDESHOW_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'slideshow',
    name: 'Slideshow',
    description: 'Professional five-slide school presentation for teachers, faculty updates, school improvement and learner progress.',
    category: 'Presentation',
    thumbnailColor: TEAL,
    thumbnailGradient: 'linear-gradient(135deg, #14243d 0%, #256b73 65%, #c7a252 100%)',
    project: project('slideshow', 'Slideshow', generalPages),
  },
  {
    id: 'classroom-awards-recognition-day',
    name: 'Classroom Awards and Recognition Day',
    description: 'Formal five-slide classroom awards and recognition ceremony with twenty editable sample recipients, honors, leadership and participation.',
    category: 'Presentation',
    thumbnailColor: GOLD,
    thumbnailGradient: 'linear-gradient(135deg, #101a31 0%, #14243d 58%, #c7a252 100%)',
    project: project('classroom-awards', 'Classroom Awards and Recognition Day', awardsPages),
  },
  {
    id: 'general-pta-meeting',
    name: 'General PTA Meeting',
    description: 'Professional five-slide PTA meeting for parents and teachers, with agenda, school reports, projects, financial summary and agreements.',
    category: 'Presentation',
    thumbnailColor: TEAL,
    thumbnailGradient: 'linear-gradient(135deg, #14243d 0%, #256b73 72%, #dfc178 100%)',
    project: project('general-pta-meeting', 'General PTA Meeting', ptaPages),
  },
  {
    id: 'lac-session',
    name: 'LAC Session',
    description: 'Five-slide Learning Action Cell session for teachers, collaborative reflection, learner evidence, action planning, commitments and evaluation.',
    category: 'Presentation',
    thumbnailColor: INDIGO,
    thumbnailGradient: 'linear-gradient(135deg, #20264b 0%, #256b73 68%, #d5b875 100%)',
    project: project('lac-session', 'LAC Session', lacPages),
  },
];
