import type { TemplateDefinition } from './templates';
import type {
  ImageElement,
  LineElement,
  Page,
  PageMargins,
  ShapeElement,
  TableElement,
  TextElement,
} from '../types/publisher';

type Box = readonly [x: number, y: number, width: number, height: number];

const A4_PORTRAIT_MARGINS: PageMargins = { top: 48, right: 48, bottom: 48, left: 48 };
const A4_LANDSCAPE_MARGINS: PageMargins = { top: 36, right: 36, bottom: 36, left: 36 };
const SQUARE_MARGINS: PageMargins = { top: 48, right: 48, bottom: 48, left: 48 };

const txt = (
  id: string,
  [x, y, width, height]: Box,
  value: string,
  opts: {
    color: string;
    size: number;
    weight?: TextElement['fontWeight'];
    font?: string;
    align?: TextElement['textAlign'];
    valign?: TextElement['verticalAlign'];
    line?: number;
    spacing?: number;
    style?: TextElement['fontStyle'];
    z?: number;
  },
): TextElement => ({
  id,
  type: 'text',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z ?? 5,
  text: value,
  fontFamily: opts.font ?? 'Plus Jakarta Sans',
  fontSize: opts.size,
  fontWeight: opts.weight ?? 'normal',
  fontStyle: opts.style ?? 'normal',
  textDecoration: 'none',
  color: opts.color,
  textAlign: opts.align ?? 'left',
  verticalAlign: opts.valign ?? 'top',
  columns: 1,
  columnGap: 10,
  lineHeight: opts.line ?? 1.25,
  letterSpacing: opts.spacing,
  padding: 0,
});

const rect = (
  id: string,
  [x, y, width, height]: Box,
  fillColor: string,
  opts: {
    z?: number;
    radius?: number;
    strokeColor?: string;
    strokeWidth?: number;
    strokeDash?: ShapeElement['strokeDash'];
    opacity?: number;
  } = {},
): ShapeElement => ({
  id,
  type: 'shape',
  shapeType: opts.radius !== undefined ? 'rounded-rect' : 'rectangle',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z ?? 2,
  fillColor,
  strokeColor: opts.strokeColor ?? 'transparent',
  strokeWidth: opts.strokeWidth ?? 0,
  strokeDash: opts.strokeDash ?? 'solid',
  cornerRadius: opts.radius,
  opacity: opts.opacity,
});

const classroomArt = (
  id: string,
  assetId: string,
  alt: string,
  [x, y, width, height]: Box,
  opts: Partial<ImageElement> = {},
): ImageElement => ({
  id,
  name: alt,
  type: 'image',
  src: `./asset-packs/deped-classroom-v1/full/${assetId}.webp`,
  alt,
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: 4,
  objectFit: 'contain',
  aspectRatioLocked: true,
  locked: true,
  ...opts,
});

const hline = (
  id: string,
  x: number,
  y: number,
  width: number,
  color: string,
  strokeWidth = 1.5,
  z = 4,
): LineElement => ({
  id,
  type: 'line',
  x,
  y,
  width,
  height: Math.max(1, strokeWidth),
  rotation: 0,
  zIndex: z,
  strokeColor: color,
  strokeWidth,
  strokeDash: 'solid',
});

const logoSlot = (id: string, x: number, y: number, size: number, name: string, z = 6): ImageElement => ({
  id,
  name,
  type: 'image',
  x,
  y,
  width: size,
  height: size,
  rotation: 0,
  zIndex: z,
  src: '',
  objectFit: 'contain',
  maskShape: 'circle',
  slotKind: 'logo',
  isPlaceholder: true,
});

const makePage = (
  id: string,
  name: string,
  width: number,
  height: number,
  backgroundColor: string,
  margins: PageMargins,
  elements: Page['elements'],
): Page => ({
  id,
  name,
  width,
  height,
  orientation: width > height ? 'landscape' : 'portrait',
  backgroundColor,
  margins,
  guides: [],
  elements,
});

/** IDs of DepEd templates whose formal geometry must skip auto-enhance/polish passes. */
export const AUTHORED_DEPED_TEMPLATE_IDS = new Set<string>([
  'deped-school-memorandum',
  'deped-school-letterhead',
  'deped-matatag-class-schedule',
  'deped-birthday-chart',
  'deped-desk-nameplates-4up',
  'deped-classroom-rules',
  'deped-fb-class-suspension',
  'deped-fb-enrollment-drive',
  'deped-rpms-mov-pack-4p',
  'deped-corner-child-protection',
  'deped-corner-gulayan',
  'deped-corner-drrm-safety',
  'deped-corner-subject-stem',
]);

/* ── 1. Official School Memorandum ─────────────────────────────────────────────────────────── */

const memoTemplate: TemplateDefinition = {
  id: 'deped-school-memorandum',
  name: 'DepEd School Memorandum',
  description:
    'Formal school memorandum with tri-logo header slots, Memo No., To/From/Date/Subject block, and signature line.',
  category: 'Cover Document',
  thumbnailColor: '#1e3a8a',
  thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 70%, #f59e0b 100%)',
  project: {
    id: 'proj-deped-memo',
    name: 'DepEd School Memorandum',
    pageSizeName: 'a4',
    colorScheme: 'corporate',
    activePageIndex: 0,
    pages: [
      makePage('p-deped-memo-1', 'Memorandum', 794, 1123, '#ffffff', A4_PORTRAIT_MARGINS, [
        rect('dm-top-stripe', [0, 0, 794, 10], '#1e3a8a', { z: 2 }),
        rect('dm-gold-stripe', [0, 10, 794, 4], '#d97706', { z: 2 }),
        logoSlot('dm-logo-left', 64, 54, 78, 'DepEd Logo', 6),
        logoSlot('dm-logo-right', 652, 54, 78, 'Bagong Pilipinas / School Logo', 6),
        txt('dm-rep', [160, 56, 474, 20], 'Republic of the Philippines', {
          color: '#334155', size: 12, align: 'center', font: 'Playfair Display', style: 'italic',
        }),
        txt('dm-deped', [160, 74, 474, 24], 'DEPARTMENT OF EDUCATION', {
          color: '#0f172a', size: 16, weight: 'bold', align: 'center', font: 'Montserrat', spacing: 1,
        }),
        txt('dm-region', [160, 98, 474, 18], 'REGION [X] · SCHOOLS DIVISION OF [CITY / PROVINCE]', {
          color: '#475569', size: 10.5, weight: 'bold', align: 'center', spacing: 0.6,
        }),
        txt('dm-school', [160, 115, 474, 22], '[Name of Elementary / High School]', {
          color: '#1e3a8a', size: 13.5, weight: 'bold', align: 'center',
        }),
        hline('dm-rule-1', 56, 152, 682, '#1e3a8a', 2.5),
        hline('dm-rule-2', 56, 157, 682, '#d97706', 1),

        txt('dm-date', [520, 174, 218, 22], 'Date: [Month DD, YYYY]', {
          color: '#334155', size: 11.5, align: 'right',
        }),
        txt('dm-title', [56, 198, 682, 30], 'SCHOOL MEMORANDUM', {
          color: '#0f172a', size: 20, weight: 'bold', font: 'Montserrat', spacing: 1.2,
        }),
        txt('dm-no', [56, 226, 682, 22], 'No. 012, s. 2026', {
          color: '#1e3a8a', size: 13, weight: 'bold',
        }),

        rect('dm-meta-bg', [56, 260, 682, 114], '#f8fafc', { z: 2, radius: 8, strokeColor: '#e2e8f0', strokeWidth: 1 }),
        txt('dm-to-lbl', [74, 276, 108, 22], 'TO:', { color: '#0f172a', size: 11.5, weight: 'bold' }),
        txt('dm-to-val', [182, 276, 536, 22], 'All Teachers, Non-Teaching Personnel, and Concerned Stakeholders', {
          color: '#334155', size: 11.5,
        }),
        txt('dm-from-lbl', [74, 302, 108, 22], 'FROM:', { color: '#0f172a', size: 11.5, weight: 'bold' }),
        txt('dm-from-val', [182, 302, 536, 22], 'Office of the School Head', { color: '#334155', size: 11.5 }),
        txt('dm-subj-lbl', [74, 328, 108, 36], 'SUBJECT:', { color: '#0f172a', size: 11.5, weight: 'bold' }),
        txt('dm-subj-val', [182, 328, 536, 36], '[TITLE OF SCHOOL MEMORANDUM — E.G., SCHOOL LEARNING ACTION CELL (SLAC) SCHEDULE]', {
          color: '#1e3a8a', size: 11.5, weight: 'bold', line: 1.3,
        }),

        txt(
          'dm-body-1',
          [56, 404, 682, 92],
          '1. This Office informs all concerned personnel regarding the upcoming school activity and compliance schedule. Please ensure that all preparations and required documents are completed on or before the stated deadline.',
          { color: '#1e293b', size: 12, line: 1.65 },
        ),
        txt(
          'dm-body-2',
          [56, 496, 682, 96],
          '2. Key details are as follows:\n    • Date & Time: [Day, Month DD, YYYY · 8:00 AM – 4:00 PM]\n    • Venue: [School Covered Court / Audio-Visual Room]\n    • Participants: [All Grade-Level Advisers & Subject Coordinators]',
          { color: '#1e293b', size: 12, line: 1.65 },
        ),
        txt(
          'dm-body-3',
          [56, 608, 682, 84],
          '3. Immediate and wide dissemination of this Memorandum is desired. For questions or coordination, please contact the Office of the School Head.',
          { color: '#1e293b', size: 12, line: 1.65 },
        ),

        txt('dm-closing', [440, 748, 298, 22], 'For your guidance and compliance.', {
          color: '#475569', size: 11, style: 'italic', align: 'center',
        }),
        hline('dm-sig-line', 456, 822, 266, '#0f172a', 1.5),
        txt('dm-sig-name', [440, 828, 298, 22], '[NAME OF SCHOOL HEAD]', {
          color: '#0f172a', size: 12, weight: 'bold', align: 'center',
        }),
        txt('dm-sig-role', [440, 848, 298, 20], 'School Principal / Head Teacher', {
          color: '#475569', size: 10.5, align: 'center',
        }),

        hline('dm-foot-rule', 56, 1022, 682, '#cbd5e1', 1),
        txt(
          'dm-footer',
          [56, 1032, 682, 36],
          '[School Address, Barangay, Municipality/City, Province] · Tel. No.: [(0XX) XXX-XXXX]\nEmail: [school.id@deped.gov.ph] · School ID: [XXXXXX]',
          { color: '#64748b', size: 9.5, align: 'center', line: 1.45 },
        ),
      ]),
    ],
  },
};

/* ── 2. Official School Letterhead ─────────────────────────────────────────────────────────── */

const letterheadTemplate: TemplateDefinition = {
  id: 'deped-school-letterhead',
  name: 'DepEd School Letterhead',
  description:
    'Clean formal school correspondence sheet with tri-logo header slots, subtle side accent, and official footer.',
  category: 'Cover Document',
  thumbnailColor: '#0f172a',
  thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 65%, #d97706 100%)',
  project: {
    id: 'proj-deped-letterhead',
    name: 'DepEd School Letterhead',
    pageSizeName: 'a4',
    colorScheme: 'corporate',
    activePageIndex: 0,
    pages: [
      makePage('p-deped-lh-1', 'Letterhead', 794, 1123, '#ffffff', A4_PORTRAIT_MARGINS, [
        rect('dl-side-navy', [0, 0, 12, 1123], '#1e3a8a', { z: 2 }),
        rect('dl-side-gold', [12, 0, 4, 1123], '#d97706', { z: 2 }),
        logoSlot('dl-logo-left', 68, 52, 74, 'DepEd Logo', 6),
        logoSlot('dl-logo-right', 654, 52, 74, 'School / Bagong Pilipinas Logo', 6),
        txt('dl-rep', [160, 54, 474, 18], 'Republic of the Philippines', {
          color: '#475569', size: 11.5, align: 'center', font: 'Playfair Display', style: 'italic',
        }),
        txt('dl-deped', [160, 72, 474, 24], 'DEPARTMENT OF EDUCATION', {
          color: '#0f172a', size: 16, weight: 'bold', align: 'center', font: 'Montserrat', spacing: 1.1,
        }),
        txt('dl-div', [160, 96, 474, 18], 'REGION [X] · SCHOOLS DIVISION OF [CITY / PROVINCE]', {
          color: '#64748b', size: 10, weight: 'bold', align: 'center', spacing: 0.6,
        }),
        txt('dl-school', [160, 113, 474, 22], '[Name of School]', {
          color: '#1e3a8a', size: 13.5, weight: 'bold', align: 'center',
        }),
        hline('dl-rule', 64, 148, 668, '#1e3a8a', 2),

        txt('dl-date', [64, 194, 300, 22], '[Month DD, YYYY]', { color: '#334155', size: 11.5 }),
        txt(
          'dl-recipient',
          [64, 240, 460, 76],
          '[HON. / DR. / MR. / MS. FULL NAME]\n[Position / Title]\n[Office / Organization Name]\n[Address]',
          { color: '#0f172a', size: 11.5, line: 1.5, weight: 'bold' },
        ),
        txt('dl-salut', [64, 336, 400, 24], 'Dear [Sir / Ma’am / Title Last Name]:', {
          color: '#1e293b', size: 11.5,
        }),
        txt(
          'dl-body-1',
          [64, 378, 668, 120],
          'Greetings of peace and goodwill!\n\nOn behalf of [Name of School], I respectfully write to [state the purpose of your letter clearly — e.g., request support, invite as guest speaker, or submit official documentation].',
          { color: '#1e293b', size: 12, line: 1.65 },
        ),
        txt(
          'dl-body-2',
          [64, 512, 668, 110],
          'We sincerely appreciate your continued partnership and commitment to quality basic education for our learners. Should you need further information, please reach our office using the contact details below.',
          { color: '#1e293b', size: 12, line: 1.65 },
        ),
        txt('dl-signoff', [64, 664, 280, 24], 'Very truly yours,', { color: '#1e293b', size: 11.5 }),
        hline('dl-sig-line', 64, 742, 260, '#0f172a', 1.5),
        txt('dl-sig-name', [64, 748, 280, 22], '[SENDER FULL NAME]', {
          color: '#0f172a', size: 12, weight: 'bold',
        }),
        txt('dl-sig-role', [64, 768, 280, 20], '[Position / Designation]', {
          color: '#475569', size: 10.5,
        }),

        rect('dl-foot-bg', [48, 1018, 698, 52], '#f8fafc', { z: 2, radius: 8, strokeColor: '#e2e8f0', strokeWidth: 1 }),
        txt(
          'dl-footer',
          [64, 1028, 666, 36],
          '[School Address, Barangay, Municipality/City, Province] · Tel.: [(0XX) XXX-XXXX]\nEmail: [school.id@deped.gov.ph] · Website / FB Page: [fb.com/yourpage]',
          { color: '#475569', size: 9.5, align: 'center', line: 1.45 },
        ),
      ]),
    ],
  },
};

/* ── 3. MATATAG Weekly Class Schedule ─────────────────────────────────────────────────────── */

const scheduleTable: TableElement = {
  id: 'ds-table',
  type: 'table',
  x: 40,
  y: 172,
  width: 1043,
  height: 492,
  rotation: 0,
  zIndex: 4,
  rows: 9,
  cols: 6,
  showHeaderRow: true,
  bandedRows: true,
  borderColor: '#cbd5e1',
  borderWidth: 1,
  headerBg: '#0f766e',
  headerColor: '#ffffff',
  cellBg: '#ffffff',
  altRowBg: '#f0fdfa',
  cellColor: '#1e293b',
  fontSize: 12,
  data: [
    ['Time', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    ['7:15 – 7:45', 'Flag Ceremony', 'Homeroom Guidance', 'Homeroom Guidance', 'Homeroom Guidance', 'Flag Retreat / Prep'],
    ['7:45 – 8:30', 'GMRC / Values Ed', 'GMRC / Values Ed', 'GMRC / Values Ed', 'GMRC / Values Ed', 'Catch-Up Friday'],
    ['8:30 – 9:15', 'English', 'English', 'English', 'English', 'Reading & Literacy'],
    ['9:15 – 9:35', 'RECESS', 'RECESS', 'RECESS', 'RECESS', 'RECESS'],
    ['9:35 – 10:20', 'Mathematics', 'Mathematics', 'Mathematics', 'Mathematics', 'Math Enhancement'],
    ['10:20 – 11:05', 'Filipino', 'Filipino', 'Filipino', 'Filipino', 'Values & Peace Ed'],
    ['11:05 – 11:50', 'Science / Makabansa', 'Science / Makabansa', 'Science / Makabansa', 'Science / Makabansa', 'Health & Guidance'],
    ['1:00 – 1:45', 'MAPEH / EPP-TLE', 'MAPEH / EPP-TLE', 'MAPEH / EPP-TLE', 'MAPEH / EPP-TLE', 'Remediation / Club'],
  ],
};

const matatagScheduleTemplate: TemplateDefinition = {
  id: 'deped-matatag-class-schedule',
  name: 'MATATAG Weekly Class Schedule',
  description:
    'A4 landscape classroom timetable with Flag Ceremony, Values Ed, core MATATAG subjects, and Catch-Up Friday blocks.',
  category: 'Calendar',
  thumbnailColor: '#0f766e',
  thumbnailGradient: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 70%, #f59e0b 100%)',
  project: {
    id: 'proj-deped-schedule',
    name: 'MATATAG Weekly Class Schedule',
    pageSizeName: 'a4-landscape',
    colorScheme: 'nature',
    activePageIndex: 0,
    pages: [
      makePage('p-deped-sched-1', 'Class Program', 1123, 794, '#f8fafc', A4_LANDSCAPE_MARGINS, [
        rect('ds-band', [0, 0, 1123, 118], '#0f766e', { z: 2 }),
        rect('ds-gold', [0, 118, 1123, 6], '#f59e0b', { z: 2 }),
        logoSlot('ds-logo', 40, 36, 66, 'School Logo', 6),
        txt('ds-kicker', [124, 38, 720, 20], 'MATATAG CURRICULUM · SCHOOL YEAR 2026–2027', {
          color: '#ccfbf1', size: 11, weight: 'bold', spacing: 1.2,
        }),
        txt('ds-title', [124, 58, 720, 40], 'Weekly Class Schedule', {
          color: '#ffffff', size: 30, weight: 'bold', font: 'Montserrat',
        }),
        txt('ds-grade', [860, 42, 223, 46], 'Grade [__] – [Section]\nRoom [___]', {
          color: '#fef3c7', size: 13.5, weight: 'bold', align: 'right', line: 1.35,
        }),

        rect('ds-meta', [40, 134, 1043, 28], '#ffffff', { z: 2, radius: 6, strokeColor: '#e2e8f0', strokeWidth: 1 }),
        txt(
          'ds-meta-txt',
          [56, 139, 1011, 20],
          'Class Adviser: [Teacher Name]    ·    Total Minutes / Day: [___]    ·    Shift: [Morning / Afternoon]',
          { color: '#334155', size: 11, weight: 'bold', align: 'center' },
        ),

        scheduleTable,

        hline('ds-sig-l', 120, 718, 260, '#334155', 1.2),
        txt('ds-sig-l-lbl', [120, 724, 260, 20], 'Prepared by: Class Adviser', {
          color: '#475569', size: 10.5, align: 'center',
        }),
        hline('ds-sig-r', 743, 718, 260, '#334155', 1.2),
        txt('ds-sig-r-lbl', [743, 724, 260, 20], 'Approved by: School Head', {
          color: '#475569', size: 10.5, align: 'center',
        }),
      ]),
    ],
  },
};

/* ── 4. Classroom Birthday Chart (12-Month Grid) ──────────────────────────────────────────── */

const MONTHS = [
  ['JANUARY', '#3b82f6', '#eff6ff'],
  ['FEBRUARY', '#ec4899', '#fdf2f8'],
  ['MARCH', '#10b981', '#ecfdf5'],
  ['APRIL', '#f59e0b', '#fffbeb'],
  ['MAY', '#8b5cf6', '#f5f3ff'],
  ['JUNE', '#06b6d4', '#ecfeff'],
  ['JULY', '#ef4444', '#fef2f2'],
  ['AUGUST', '#14b8a6', '#f0fdfa'],
  ['SEPTEMBER', '#f97316', '#fff7ed'],
  ['OCTOBER', '#6366f1', '#eef2ff'],
  ['NOVEMBER', '#d97706', '#fffbeb'],
  ['DECEMBER', '#0284c7', '#f0f9ff'],
] as const;

const birthdayElements: Page['elements'] = [
  classroomArt('db-birthday-cake-art', 'sticker-birthday-cake', 'Pastel birthday cake with candles', [18, 10, 146, 112]),
  classroomArt('db-birthday-balloons-art', 'sticker-party-balloons', 'Pastel party balloons', [959, 10, 146, 112]),
  rect('db-header-pill', [262, 34, 600, 74], '#ffffff', { z: 2, radius: 37, strokeColor: '#fde68a', strokeWidth: 3 }),
  txt('db-kicker', [280, 44, 564, 18], 'CELEBRATING OUR LEARNERS · SY 2026–2027', {
    color: '#b45309', size: 10.5, weight: 'bold', align: 'center', spacing: 1.4,
  }),
  txt('db-title', [280, 62, 564, 38], 'Classroom Birthdays', {
    color: '#1e293b', size: 28, weight: 'bold', align: 'center', font: 'Fredoka',
  }),
];

MONTHS.forEach(([label, bar, tint], idx) => {
  const col = idx % 4;
  const row = Math.floor(idx / 4);
  const x = 40 + col * 265;
  const y = 128 + row * 212;
  birthdayElements.push(
    rect(`db-card-${idx}`, [x, y, 248, 194], tint, { z: 2, radius: 14, strokeColor: bar, strokeWidth: 1.5 }),
    rect(`db-bar-${idx}`, [x, y, 248, 36], bar, { z: 3, radius: 12 }),
    txt(`db-m-${idx}`, [x + 12, y + 8, 224, 22], label, {
      color: '#ffffff', size: 12.5, weight: 'bold', align: 'center', font: 'Montserrat', spacing: 1, z: 5,
    }),
    txt(`db-lines-${idx}`, [x + 16, y + 48, 216, 134], '• [Day] – [Learner Name]\n• [Day] – [Learner Name]\n• [Day] – [Learner Name]\n• [Day] – [Learner Name]', {
      color: '#475569', size: 11, line: 2.05, z: 5,
    }),
  );
});

const birthdayChartTemplate: TemplateDefinition = {
  id: 'deped-birthday-chart',
  name: 'Classroom Birthday Chart',
  description:
    'Cheerful 12-month pastel grid in A4 landscape for posting student birthdays on the classroom bulletin board.',
  category: 'Poster',
  thumbnailColor: '#f59e0b',
  thumbnailGradient: 'linear-gradient(135deg, #fde68a 0%, #fbcfe8 50%, #bfdbfe 100%)',
  project: {
    id: 'proj-deped-birthday',
    name: 'Classroom Birthday Chart',
    pageSizeName: 'a4-landscape',
    colorScheme: 'vibrant',
    activePageIndex: 0,
    pages: [makePage('p-deped-bday-1', 'Birthday Chart', 1123, 794, '#fffbeb', A4_LANDSCAPE_MARGINS, birthdayElements)],
  },
};

/* ── 5. Student Desk Nameplates (4-up A4 Landscape) ───────────────────────────────────────── */

const PLATE_PALETTES = [
  ['#2563eb', '#eff6ff', 'Explorer'],
  ['#059669', '#ecfdf5', 'Reader'],
  ['#e11d48', '#fff1f2', 'Creator'],
  ['#d97706', '#fffbeb', 'Leader'],
] as const;

const nameplateElements: Page['elements'] = [
  txt('dn-guide', [36, 36, 1051, 20], 'CUT ALONG DASHED LINES · 4 STUDENT DESK NAMEPLATES PER A4 SHEET', {
    color: '#64748b', size: 10, weight: 'bold', align: 'center', spacing: 1.2,
  }),
];

PLATE_PALETTES.forEach(([accent, tint, badge], idx) => {
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const x = 44 + col * 526;
  const y = 74 + row * 344;
  nameplateElements.push(
    rect(`dn-card-${idx}`, [x, y, 508, 316], '#ffffff', {
      z: 2, radius: 14, strokeColor: '#94a3b8', strokeWidth: 1.5, strokeDash: 'dashed',
    }),
    classroomArt(`dn-frame-art-${idx}`, 'frame-desk-nameplate', 'Colored pencil and star desk nameplate frame', [x + 6, y + 6, 496, 304], { zIndex: 4 }),
    rect(`dn-top-${idx}`, [x + 12, y + 12, 484, 48], accent, { z: 3, radius: 10 }),
    txt(`dn-badge-${idx}`, [x + 28, y + 24, 452, 24], `GRADE [__] · ${badge.toUpperCase()}`, {
      color: '#ffffff', size: 13, weight: 'bold', align: 'center', font: 'Montserrat', spacing: 1.2, z: 5,
    }),
    txt(`dn-name-${idx}`, [x + 32, y + 104, 444, 78], '[STUDENT NAME]', {
      color: '#0f172a', size: 38, weight: 'bold', align: 'center', valign: 'middle', font: 'Fredoka', z: 5,
    }),
    hline(`dn-line-${idx}`, x + 56, y + 190, 396, accent, 2.5, 4),
    txt(`dn-sec-${idx}`, [x + 32, y + 198, 444, 24], 'Section: [Name] · Adviser: [Teacher]', {
      color: '#475569', size: 12, align: 'center', z: 5,
    }),
    rect(`dn-strip-${idx}`, [x + 16, y + 248, 476, 48], tint, { z: 3, radius: 8, strokeColor: accent, strokeWidth: 1 }),
    txt(`dn-abc-${idx}`, [x + 24, y + 260, 460, 24], '0  1  2  3  4  5  6  7  8  9  10   ·   A  B  C  D  E  F  G  H  I  J  K  L', {
      color: accent, size: 11.5, weight: 'bold', align: 'center', z: 5,
    }),
  );
});

const deskNameplatesTemplate: TemplateDefinition = {
  id: 'deped-desk-nameplates-4up',
  name: 'Student Desk Nameplates (4-up)',
  description:
    'Cut-ready 4-up A4 landscape student nameplates with dashed trim lines, bold editable names, and quick number/alphabet strip.',
  category: 'Poster',
  thumbnailColor: '#2563eb',
  thumbnailGradient: 'linear-gradient(135deg, #2563eb 0%, #059669 50%, #d97706 100%)',
  project: {
    id: 'proj-deped-nameplates',
    name: 'Student Desk Nameplates (4-up)',
    pageSizeName: 'a4-landscape',
    colorScheme: 'vibrant',
    activePageIndex: 0,
    pages: [makePage('p-deped-np-1', 'Nameplates', 1123, 794, '#f1f5f9', A4_LANDSCAPE_MARGINS, nameplateElements)],
  },
};

/* ── 6. General Classroom Rules Poster ────────────────────────────────────────────────────── */

const RULES = [
  ['1', 'Be Respectful', 'Speak kindly to teachers, classmates, and guests at all times.', '#2563eb', '#eff6ff'],
  ['2', 'Listen Carefully', 'Eyes on the speaker and ears open during lessons and directions.', '#059669', '#ecfdf5'],
  ['3', 'Raise Your Hand', 'Wait for your turn before speaking or leaving your seat.', '#d97706', '#fffbeb'],
  ['4', 'Do Your Best', 'Come prepared, try every activity, and never be afraid to ask.', '#7c3aed', '#f5f3ff'],
  ['5', 'Keep It Clean', 'Throw trash in the proper bin and take care of classroom materials.', '#0f766e', '#f0fdfa'],
  ['6', 'Be Kind & Safe', 'Help one another, walk inside the room, and share smiles daily.', '#e11d48', '#fff1f2'],
] as const;

const ruleElements: Page['elements'] = [
  classroomArt('dr-classroom-backdrop', 'backdrop-classroom-board', 'Cream classroom board with sage corner leaves', [0, 0, 794, 1123], {
    zIndex: 0, objectFit: 'cover', isPageBackdrop: true,
  }),
  rect('dr-bg-top', [0, 0, 794, 210], '#1e3a8a', { z: 2 }),
  rect('dr-gold-band', [0, 210, 794, 8], '#f59e0b', { z: 2 }),
  classroomArt('dr-merit-seal', 'badge-merit-seal', 'Navy and gold laurel merit seal', [18, 18, 92, 92]),
  classroomArt('dr-classroom-values-icons', 'sticker-classroom-values', 'Respect, kindness, care and learning icons', [684, 24, 92, 92]),
  txt('dr-kicker', [124, 58, 546, 22], 'OUR LEARNING COMMUNITY · SY 2026–2027', {
    color: '#fde68a', size: 12, weight: 'bold', align: 'center', spacing: 1.6,
  }),
  txt('dr-title', [124, 86, 546, 64], 'Classroom Rules', {
    color: '#ffffff', size: 48, weight: 'bold', align: 'center', font: 'Fredoka',
  }),
  txt('dr-sub', [124, 152, 546, 28], 'Six simple promises that help everyone learn and feel welcome.', {
    color: '#dbeafe', size: 14, align: 'center',
  }),
];

RULES.forEach(([num, title, desc, color, tint], idx) => {
  const y = 248 + idx * 124;
  ruleElements.push(
    rect(`dr-card-${idx}`, [56, y, 682, 104], tint, { z: 2, radius: 16, strokeColor: color, strokeWidth: 1.5 }),
    rect(`dr-num-bg-${idx}`, [76, y + 20, 64, 64], color, { z: 3, radius: 16 }),
    txt(`dr-num-${idx}`, [76, y + 31, 64, 42], num, {
      color: '#ffffff', size: 28, weight: 'bold', align: 'center', font: 'Montserrat', z: 5,
    }),
    txt(`dr-rt-${idx}`, [162, y + 22, 550, 28], title, {
      color: '#0f172a', size: 20, weight: 'bold', font: 'Montserrat', z: 5,
    }),
    txt(`dr-rd-${idx}`, [162, y + 54, 550, 36], desc, {
      color: '#334155', size: 13.5, line: 1.35, z: 5,
    }),
  );
});

ruleElements.push(
  txt('dr-footer', [56, 1018, 682, 30], 'Grade [__] – [Section]  ·  [School Name]  ·  Adviser: [Teacher Name]', {
    color: '#475569', size: 12, weight: 'bold', align: 'center',
  }),
);

const classroomRulesTemplate: TemplateDefinition = {
  id: 'deped-classroom-rules',
  name: 'Classroom Rules Poster',
  description:
    'Print-ready A4 portrait poster featuring six clear, colorful classroom norms for any grade level.',
  category: 'Poster',
  thumbnailColor: '#1e3a8a',
  thumbnailGradient: 'linear-gradient(180deg, #1e3a8a 0%, #3b82f6 55%, #f59e0b 100%)',
  project: {
    id: 'proj-deped-rules',
    name: 'Classroom Rules Poster',
    pageSizeName: 'a4',
    colorScheme: 'corporate',
    activePageIndex: 0,
    pages: [makePage('p-deped-rules-1', 'Classroom Rules', 794, 1123, '#ffffff', A4_PORTRAIT_MARGINS, ruleElements)],
  },
};

/* ── 7. School Facebook Advisory — Class Suspension (1080×1080) ──────────────────────────── */

const fbSuspensionTemplate: TemplateDefinition = {
  id: 'deped-fb-class-suspension',
  name: 'FB Advisory: Class Suspension',
  description:
    'High-contrast 1080×1080 square advisory graphic for DepEd school Facebook pages announcing class suspensions.',
  category: 'Social Media',
  thumbnailColor: '#991b1b',
  thumbnailGradient: 'linear-gradient(135deg, #991b1b 0%, #dc2626 60%, #facc15 100%)',
  project: {
    id: 'proj-deped-fb-susp',
    name: 'FB Advisory — Class Suspension',
    pageSizeName: 'ig-post',
    colorScheme: 'corporate',
    activePageIndex: 0,
    pages: [
      makePage('p-deped-susp-1', 'Advisory Post', 1080, 1080, '#0f172a', SQUARE_MARGINS, [
        rect('df-s-top', [0, 0, 1080, 210], '#991b1b', { z: 2 }),
        rect('df-s-yellow', [0, 210, 1080, 12], '#facc15', { z: 2 }),
        logoSlot('df-s-logo1', 72, 62, 92, 'DepEd Logo', 6),
        logoSlot('df-s-logo2', 916, 62, 92, 'School Logo', 6),
        txt('df-s-school', [190, 74, 700, 32], '[NAME OF SCHOOL] · OFFICIAL ADVISORY', {
          color: '#fef08a', size: 22, weight: 'bold', align: 'center', spacing: 1.5,
        }),
        txt('df-s-sub', [190, 112, 700, 30], 'Department of Education · Division of [City / Province]', {
          color: '#fee2e2', size: 18, align: 'center',
        }),

        rect('df-s-pill', [340, 286, 400, 48], '#facc15', { z: 3, radius: 24 }),
        txt('df-s-pill-txt', [340, 297, 400, 28], 'PUBLIC ADVISORY', {
          color: '#7f1d1d', size: 18, weight: 'bold', align: 'center', font: 'Montserrat', spacing: 2,
        }),

        txt('df-s-h1', [72, 366, 936, 170], 'CLASSES\nSUSPENDED', {
          color: '#ffffff', size: 78, weight: 'bold', align: 'center', font: 'Montserrat', line: 1.05,
        }),

        rect('df-s-card', [96, 580, 888, 250], '#1e293b', { z: 2, radius: 24, strokeColor: '#475569', strokeWidth: 2 }),
        txt('df-s-date', [132, 616, 816, 46], '[DAY, MONTH DD, YYYY]', {
          color: '#facc15', size: 32, weight: 'bold', align: 'center', font: 'Montserrat',
        }),
        txt('df-s-levels', [132, 678, 816, 52], 'Affected Levels: [All Levels / Kindergarten to Grade 12]', {
          color: '#f8fafc', size: 24, weight: 'bold', align: 'center',
        }),
        txt('df-s-ref', [132, 742, 816, 58], 'Pursuant to [LGU Executive Order No. __ / Weather Bulletin].\nAsync / modular activities may be posted by advisers.', {
          color: '#cbd5e1', size: 18, align: 'center', line: 1.45,
        }),

        txt('df-s-safe', [72, 896, 936, 44], 'Stay safe, stay dry, and monitor official school channels.', {
          color: '#fef08a', size: 24, weight: 'bold', align: 'center',
        }),
        txt('df-s-foot', [72, 956, 936, 30], 'Information Office · [School Name] · [fb.com/yourpage]', {
          color: '#94a3b8', size: 17, align: 'center',
        }),
      ]),
    ],
  },
};

/* ── 8. School Facebook Post — Enrollment Drive (1080×1080) ──────────────────────────────── */

const fbEnrollmentTemplate: TemplateDefinition = {
  id: 'deped-fb-enrollment-drive',
  name: 'FB Post: Enrollment Now Open',
  description:
    'Vibrant 1080×1080 square social post for school Early Registration and Enrollment campaigns with requirements checklist.',
  category: 'Social Media',
  thumbnailColor: '#1d4ed8',
  thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 55%, #f59e0b 100%)',
  project: {
    id: 'proj-deped-fb-enroll',
    name: 'FB Post — Enrollment Now Open',
    pageSizeName: 'ig-post',
    colorScheme: 'corporate',
    activePageIndex: 0,
    pages: [
      makePage('p-deped-enroll-1', 'Enrollment Post', 1080, 1080, '#1e3a8a', SQUARE_MARGINS, [
        rect('df-e-gold-bar', [0, 0, 1080, 16], '#facc15', { z: 2 }),
        logoSlot('df-e-logo', 72, 60, 88, 'School Logo', 6),
        txt('df-e-school', [180, 74, 820, 32], '[NAME OF SCHOOL] · DEPED', {
          color: '#fde68a', size: 22, weight: 'bold', spacing: 1.4,
        }),
        txt('df-e-loc', [180, 108, 820, 28], 'Division of [City / Province] · School ID: [XXXXXX]', {
          color: '#dbeafe', size: 17,
        }),

        rect('df-e-pill', [72, 188, 360, 44], '#facc15', { z: 3, radius: 22 }),
        txt('df-e-pill-t', [72, 198, 360, 26], 'SCHOOL YEAR 2026–2027', {
          color: '#1e3a8a', size: 17, weight: 'bold', align: 'center', font: 'Montserrat', spacing: 1.2,
        }),
        txt('df-e-h1', [72, 252, 936, 174], 'ENROLLMENT\nIS NOW OPEN!', {
          color: '#ffffff', size: 74, weight: 'bold', font: 'Montserrat', line: 1.06,
        }),
        txt('df-e-sub', [72, 434, 936, 36], 'Accepting Kindergarten, Grades 1–6 / Junior & Senior High School learners.', {
          color: '#bfdbfe', size: 22, weight: 'bold',
        }),

        rect('df-e-card', [72, 498, 936, 360], '#ffffff', { z: 2, radius: 24 }),
        txt('df-e-req-h', [112, 534, 856, 34], 'REQUIREMENTS TO BRING:', {
          color: '#1e3a8a', size: 22, weight: 'bold', font: 'Montserrat',
        }),
        txt(
          'df-e-req-list',
          [112, 582, 856, 200],
          '✓  Accomplished Learner Enrollment Form (available at school)\n✓  Photocopy of PSA Birth Certificate\n✓  Latest Report Card (SF9) for transferees & incoming Grade 7 / 11\n✓  Barangay Clearance / Certificate of Residency (if applicable)',
          { color: '#1e293b', size: 21, line: 1.9 },
        ),
        rect('df-e-date-bar', [112, 774, 856, 52], '#eff6ff', { z: 3, radius: 12, strokeColor: '#bfdbfe', strokeWidth: 1.5 }),
        txt('df-e-date-txt', [132, 787, 816, 28], 'Monday – Friday · 8:00 AM – 4:00 PM · School Enrollment Desk', {
          color: '#1e3a8a', size: 19, weight: 'bold', align: 'center',
        }),

        txt('df-e-cta', [72, 902, 936, 40], 'NO COLLECTION POLICY · FREE PUBLIC BASIC EDUCATION', {
          color: '#facc15', size: 22, weight: 'bold', align: 'center', spacing: 1,
        }),
        txt('df-e-contact', [72, 954, 936, 30], 'Questions? Call [(0XX) XXX-XXXX] or message [fb.com/yourpage]', {
          color: '#dbeafe', size: 18, align: 'center',
        }),
      ]),
    ],
  },
};

const photoSlot = (id: string, [x, y, width, height]: Box, name: string, z = 4): ImageElement => ({
  id,
  name,
  type: 'image',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: z,
  src: '',
  objectFit: 'cover',
  isPlaceholder: true,
});

/* ── 9. RPMS-PPST / IPCRF Interior MOV Pack (4 pages, A4 Portrait) ────────────────────────── */

const rpmsTable: TableElement = {
  id: 'rp-sum-table',
  type: 'table',
  x: 56,
  y: 230,
  width: 682,
  height: 410,
  rotation: 0,
  zIndex: 4,
  rows: 6,
  cols: 4,
  showHeaderRow: true,
  bandedRows: true,
  borderColor: '#cbd5e1',
  borderWidth: 1,
  headerBg: '#1e3a8a',
  headerColor: '#ffffff',
  cellBg: '#ffffff',
  altRowBg: '#f8fafc',
  cellColor: '#1e293b',
  fontSize: 11.5,
  data: [
    ['KRA', 'Objective Focus', 'MOV Submitted', 'Status'],
    ['KRA 1', 'Content Knowledge & Pedagogy', 'COT Rating, DLP, Lesson Video', '☐ Complete'],
    ['KRA 2', 'Learning Environment & Diversity', 'Classroom Rules, Seating, Photos', '☐ Complete'],
    ['KRA 3', 'Curriculum & Planning', 'DLL, Assessment Tools, TOS', '☐ Complete'],
    ['KRA 4', 'Assessment & Reporting', 'Item Analysis, SF9, PTA Logs', '☐ Complete'],
    ['Plus', 'Professional Growth & Collaboration', 'SLAC Certificates, Research', '☐ Complete'],
  ],
};

const rpmsMovPackTemplate: TemplateDefinition = {
  id: 'deped-rpms-mov-pack-4p',
  name: 'RPMS-PPST MOV Interior Pack (4p)',
  description:
    '4-page A4 portrait interior divider kit for Teacher RPMS/IPCRF portfolios: overview, 2 MOV evidence sheets, and rater sign-off checklist.',
  category: 'Cover Document',
  thumbnailColor: '#1e3a8a',
  thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #3730a3 60%, #f59e0b 100%)',
  project: {
    id: 'proj-deped-rpms-mov',
    name: 'RPMS-PPST MOV Interior Pack',
    pageSizeName: 'a4',
    colorScheme: 'corporate',
    activePageIndex: 0,
    pages: [
      makePage('p-rpms-1', '1 · Overview', 794, 1123, '#f8fafc', A4_PORTRAIT_MARGINS, [
        rect('rp1-band', [0, 0, 794, 240], '#1e3a8a', { z: 2 }),
        rect('rp1-gold', [0, 240, 794, 8], '#f59e0b', { z: 2 }),
        logoSlot('rp1-logo', 56, 56, 72, 'School Logo', 6),
        txt('rp1-kicker', [144, 62, 594, 20], 'DEPARTMENT OF EDUCATION · RPMS-PPST CYCLE 2026–2027', {
          color: '#fde68a', size: 11, weight: 'bold', spacing: 1.4,
        }),
        txt('rp1-title', [144, 88, 594, 76], 'PORTFOLIO MOV\nDIVIDER PACK', {
          color: '#ffffff', size: 32, weight: 'bold', font: 'Montserrat', line: 1.12,
        }),
        txt('rp1-sub', [144, 174, 594, 28], 'Means of Verification (MOV) · Annotations · Rater Sign-Off', {
          color: '#dbeafe', size: 13.5,
        }),

        rect('rp1-info', [56, 290, 682, 168], '#ffffff', { z: 2, radius: 14, strokeColor: '#cbd5e1', strokeWidth: 1.2 }),
        txt('rp1-ih', [80, 314, 634, 24], 'TEACHER & SCHOOL PROFILE', {
          color: '#1e3a8a', size: 12.5, weight: 'bold', font: 'Montserrat', spacing: 1,
        }),
        txt(
          'rp1-ib',
          [80, 348, 634, 96],
          'Ratee Name: [Full Name, Teacher I–III / MT]\nPosition & Grade Level: [Position] · [Grade / Subject]\nSchool & Division: [School Name] · Division of [City / Province]\nRater / School Head: [Principal / Head Teacher Name]',
          { color: '#1e293b', size: 12.5, line: 1.8 },
        ),

        rect('rp1-tip', [56, 496, 682, 112], '#eff6ff', { z: 2, radius: 12, strokeColor: '#93c5fd', strokeWidth: 1.2 }),
        txt('rp1-tip-h', [80, 518, 634, 22], 'HOW TO USE THIS 4-PAGE INTERIOR PACK', {
          color: '#1e3a8a', size: 11.5, weight: 'bold',
        }),
        txt(
          'rp1-tip-b',
          [80, 544, 634, 52],
          'Duplicate pages 2 and 3 for each Key Result Area (KRA) Objective. Drop screenshots of lesson plans, COT sheets, or classroom photos into the dashed frames and add concise annotations below.',
          { color: '#334155', size: 11.5, line: 1.55 },
        ),

        txt('rp1-foot', [56, 1026, 682, 22], 'RPMS-PPST Portfolio Interior Pack · Page 1 of 4', {
          color: '#64748b', size: 10, align: 'center',
        }),
      ]),

      makePage('p-rpms-2', '2 · KRA 1 MOV', 794, 1123, '#ffffff', A4_PORTRAIT_MARGINS, [
        rect('rp2-bar', [0, 0, 794, 14], '#1e3a8a', { z: 2 }),
        rect('rp2-pill', [56, 54, 160, 32], '#1e3a8a', { z: 3, radius: 16 }),
        txt('rp2-pill-t', [56, 61, 160, 20], 'KRA 1 · OBJECTIVE 1', {
          color: '#ffffff', size: 11, weight: 'bold', align: 'center', font: 'Montserrat',
        }),
        txt('rp2-h', [56, 98, 682, 34], 'Content Knowledge & Pedagogy', {
          color: '#0f172a', size: 22, weight: 'bold', font: 'Montserrat',
        }),
        txt('rp2-obj', [56, 134, 682, 28], 'Applied knowledge of content within and across curriculum teaching areas.', {
          color: '#475569', size: 12, style: 'italic',
        }),
        hline('rp2-r', 56, 174, 682, '#e2e8f0', 1.5),

        rect('rp2-f1-bg', [56, 202, 682, 290], '#f8fafc', { z: 2, radius: 10, strokeColor: '#94a3b8', strokeWidth: 1.5, strokeDash: 'dashed' }),
        photoSlot('rp2-f1', [68, 214, 658, 266], 'MOV Evidence 1 (COT / DLP)', 4),
        txt('rp2-f1-cap', [56, 498, 682, 20], 'MOV 1: [e.g., Classroom Observation Tool (COT) Rating Sheet / Annotated Lesson Plan]', {
          color: '#475569', size: 10.5, weight: 'bold',
        }),

        rect('rp2-f2-bg', [56, 534, 682, 260], '#f8fafc', { z: 2, radius: 10, strokeColor: '#94a3b8', strokeWidth: 1.5, strokeDash: 'dashed' }),
        photoSlot('rp2-f2', [68, 546, 658, 236], 'MOV Evidence 2 (Instructional Material)', 4),
        txt('rp2-f2-cap', [56, 800, 682, 20], 'MOV 2: [e.g., Localized Visual Aid / Learner Worksheet / Activity Photo]', {
          color: '#475569', size: 10.5, weight: 'bold',
        }),

        rect('rp2-note', [56, 840, 682, 148], '#fffbeb', { z: 2, radius: 10, strokeColor: '#fde68a', strokeWidth: 1.5 }),
        txt('rp2-note-h', [74, 856, 646, 22], 'ANNOTATION / REFLECTION', {
          color: '#92400e', size: 11, weight: 'bold', font: 'Montserrat',
        }),
        txt('rp2-note-b', [74, 882, 646, 92], '[Briefly explain how this evidence demonstrates the objective, what worked well for learners, and your next step for improvement.]', {
          color: '#451a03', size: 11.5, line: 1.6,
        }),

        txt('rp2-foot', [56, 1026, 682, 22], 'RPMS-PPST Portfolio Interior Pack · Page 2 of 4', {
          color: '#64748b', size: 10, align: 'center',
        }),
      ]),

      makePage('p-rpms-3', '3 · KRA 2 MOV', 794, 1123, '#ffffff', A4_PORTRAIT_MARGINS, [
        rect('rp3-bar', [0, 0, 794, 14], '#0f766e', { z: 2 }),
        rect('rp3-pill', [56, 54, 160, 32], '#0f766e', { z: 3, radius: 16 }),
        txt('rp3-pill-t', [56, 61, 160, 20], 'KRA 2 · OBJECTIVE 4', {
          color: '#ffffff', size: 11, weight: 'bold', align: 'center', font: 'Montserrat',
        }),
        txt('rp3-h', [56, 98, 682, 34], 'Learning Environment & Diversity', {
          color: '#0f172a', size: 22, weight: 'bold', font: 'Montserrat',
        }),
        txt('rp3-obj', [56, 134, 682, 28], 'Established safe, inclusive, and learner-centered classroom practices.', {
          color: '#475569', size: 12, style: 'italic',
        }),
        hline('rp3-r', 56, 174, 682, '#e2e8f0', 1.5),

        rect('rp3-f1-bg', [56, 206, 330, 320], '#f0fdfa', { z: 2, radius: 10, strokeColor: '#5eead4', strokeWidth: 1.5, strokeDash: 'dashed' }),
        photoSlot('rp3-f1', [68, 218, 306, 296], 'Classroom Setup Photo', 4),
        txt('rp3-f1-cap', [56, 534, 330, 22], 'Photo A: Classroom Setup / Reading Nook', { color: '#334155', size: 10.5, weight: 'bold' }),

        rect('rp3-f2-bg', [408, 206, 330, 320], '#f0fdfa', { z: 2, radius: 10, strokeColor: '#5eead4', strokeWidth: 1.5, strokeDash: 'dashed' }),
        photoSlot('rp3-f2', [420, 218, 306, 296], 'Inclusive Activity Photo', 4),
        txt('rp3-f2-cap', [408, 534, 330, 22], 'Photo B: Differentiated Group Activity', { color: '#334155', size: 10.5, weight: 'bold' }),

        rect('rp3-list', [56, 586, 682, 166], '#f8fafc', { z: 2, radius: 10, strokeColor: '#cbd5e1', strokeWidth: 1.2 }),
        txt('rp3-list-h', [76, 608, 642, 22], 'SUPPORTING ARTIFACTS ATTACHED', { color: '#0f766e', size: 11.5, weight: 'bold', font: 'Montserrat' }),
        txt('rp3-list-b', [76, 638, 642, 98], '☐  Posted Classroom Rules & Routines\n☐  Positive Discipline / Child Protection Integration\n☐  Differentiated Activity Sheets for Diverse Learners\n☐  Peer Observation Feedback Notes', {
          color: '#1e293b', size: 12, line: 1.75,
        }),

        rect('rp3-note', [56, 782, 682, 198], '#f0fdfa', { z: 2, radius: 10, strokeColor: '#99f6e4', strokeWidth: 1.5 }),
        txt('rp3-note-h', [74, 800, 646, 22], 'TEACHER REFLECTION', { color: '#0f766e', size: 11, weight: 'bold', font: 'Montserrat' }),
        txt('rp3-note-b', [74, 828, 646, 130], '[Describe how the classroom environment supported respectful interaction, inclusion, and active learner participation during this rating period.]', {
          color: '#134e4a', size: 11.5, line: 1.65,
        }),

        txt('rp3-foot', [56, 1026, 682, 22], 'RPMS-PPST Portfolio Interior Pack · Page 3 of 4', {
          color: '#64748b', size: 10, align: 'center',
        }),
      ]),

      makePage('p-rpms-4', '4 · Summary', 794, 1123, '#f8fafc', A4_PORTRAIT_MARGINS, [
        rect('rp4-bar', [0, 0, 794, 14], '#f59e0b', { z: 2 }),
        txt('rp4-kicker', [56, 60, 682, 20], 'RPMS-PPST PORTFOLIO · END-OF-CYCLE REVIEW', {
          color: '#b45309', size: 11, weight: 'bold', spacing: 1.2,
        }),
        txt('rp4-h', [56, 86, 682, 36], 'MOV Summary & Sign-Off Sheet', {
          color: '#0f172a', size: 24, weight: 'bold', font: 'Montserrat',
        }),
        txt('rp4-sub', [56, 128, 682, 42], 'Verify that every required Key Result Area (KRA) includes annotated evidence prior to submission for rating and validation.', {
          color: '#475569', size: 12, line: 1.45,
        }),

        rpmsTable,

        txt('rp4-cert', [56, 690, 682, 44], 'I hereby certify that all attached Means of Verification (MOVs) are authentic, accurate, and aligned with the PPST objectives for SY 2026–2027.', {
          color: '#334155', size: 11.5, style: 'italic', align: 'center', line: 1.5,
        }),
        hline('rp4-s1', 76, 816, 280, '#0f172a', 1.4),
        txt('rp4-s1-n', [56, 822, 320, 22], '[RATEE FULL NAME]', { color: '#0f172a', size: 11.5, weight: 'bold', align: 'center' }),
        txt('rp4-s1-r', [56, 842, 320, 18], 'Ratee · Date Signed: [MM/DD/YYYY]', { color: '#64748b', size: 10, align: 'center' }),

        hline('rp4-s2', 438, 816, 280, '#0f172a', 1.4),
        txt('rp4-s2-n', [418, 822, 320, 22], '[RATER / SCHOOL HEAD NAME]', { color: '#0f172a', size: 11.5, weight: 'bold', align: 'center' }),
        txt('rp4-s2-r', [418, 842, 320, 18], 'Rater · Date Reviewed: [MM/DD/YYYY]', { color: '#64748b', size: 10, align: 'center' }),

        txt('rp4-foot', [56, 1026, 682, 22], 'RPMS-PPST Portfolio Interior Pack · Page 4 of 4', {
          color: '#64748b', size: 10, align: 'center',
        }),
      ]),
    ],
  },
};

/* ── 10–13. Mandatory DepEd Bulletin Board Corner Headers (A4 Landscape) ────────────────── */

function cornerHeaderTemplate(opts: {
  id: string;
  name: string;
  description: string;
  kicker: string;
  headline: string;
  subline: string;
  primary: string;
  accent: string;
  tint: string;
  calloutTitle: string;
  calloutBody: string;
  cards: readonly [string, string][];
  artAssetId: string;
  artAlt: string;
}): TemplateDefinition {
  const els: Page['elements'] = [
    rect(`${opts.id}-top`, [0, 0, 1123, 250], opts.primary, { z: 2 }),
    rect(`${opts.id}-acc`, [0, 250, 1123, 12], opts.accent, { z: 2 }),
    classroomArt(`${opts.id}-corner-art`, opts.artAssetId, opts.artAlt, [956, 82, 142, 142], { zIndex: 4 }),
    rect(`${opts.id}-pill`, [332, 46, 460, 36], opts.accent, { z: 3, radius: 18 }),
    txt(`${opts.id}-kicker`, [340, 54, 444, 22], opts.kicker, {
      color: '#0f172a', size: 11.5, weight: 'bold', align: 'center', font: 'Montserrat', spacing: 1.4, z: 5,
    }),
    txt(`${opts.id}-h1`, [70, 98, 835, 78], opts.headline, {
      color: '#ffffff', size: 54, weight: 'bold', align: 'center', font: 'Fredoka', z: 5,
    }),
    txt(`${opts.id}-sub`, [70, 184, 835, 36], opts.subline, {
      color: '#f8fafc', size: 17, align: 'center', z: 5,
    }),

    rect(`${opts.id}-callout`, [48, 294, 1027, 116], opts.tint, { z: 2, radius: 16, strokeColor: opts.primary, strokeWidth: 1.5 }),
    txt(`${opts.id}-ch`, [76, 316, 971, 24], opts.calloutTitle, {
      color: opts.primary, size: 14, weight: 'bold', font: 'Montserrat', spacing: 0.8, z: 5,
    }),
    txt(`${opts.id}-cb`, [76, 344, 971, 48], opts.calloutBody, {
      color: '#1e293b', size: 14, line: 1.45, z: 5,
    }),
  ];

  opts.cards.forEach(([title, body], idx) => {
    const x = 48 + idx * 350;
    els.push(
      rect(`${opts.id}-c-${idx}`, [x, 440, 326, 260], '#ffffff', {
        z: 2, radius: 16, strokeColor: opts.primary, strokeWidth: 1.5, strokeDash: 'dashed',
      }),
      rect(`${opts.id}-ct-bar-${idx}`, [x + 14, yBar(440), 298, 42], opts.primary, { z: 3, radius: 10 }),
      txt(`${opts.id}-ct-${idx}`, [x + 22, 464, 282, 24], title, {
        color: '#ffffff', size: 13.5, weight: 'bold', align: 'center', font: 'Montserrat', z: 5,
      }),
      txt(`${opts.id}-cbody-${idx}`, [x + 24, 514, 278, 160], body, {
        color: '#334155', size: 12.5, line: 1.6, z: 5,
      }),
    );
  });

  els.push(
    txt(`${opts.id}-foot`, [48, 728, 1027, 22], '[Name of School] · Grade [__] – [Section] · Cut & Pin to Bulletin Board', {
      color: '#64748b', size: 11, weight: 'bold', align: 'center',
    }),
  );

  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    category: 'Poster',
    thumbnailColor: opts.primary,
    thumbnailGradient: `linear-gradient(135deg, ${opts.primary} 0%, ${opts.accent} 100%)`,
    project: {
      id: `proj-${opts.id}`,
      name: opts.name,
      pageSizeName: 'a4-landscape',
      colorScheme: 'corporate',
      activePageIndex: 0,
      pages: [makePage(`p-${opts.id}`, opts.name, 1123, 794, '#f8fafc', A4_LANDSCAPE_MARGINS, els)],
    },
  };
}

const yBar = (y: number) => y + 14;

const childProtectionCorner = cornerHeaderTemplate({
  id: 'deped-corner-child-protection',
  name: 'Child Protection Policy Corner',
  description: 'A4 landscape bulletin board header and 3-column posting layout for DepEd Child Protection Policy displays.',
  kicker: 'DEPED MANDATED CORNER · DO 40, S. 2012',
  headline: 'Child Protection Corner',
  subline: 'Every learner deserves a safe, caring, and bully-free school environment.',
  primary: '#0f766e',
  accent: '#fde047',
  tint: '#f0fdfa',
  calloutTitle: 'ZERO-TOLERANCE COMMITMENT',
  calloutBody: 'All forms of bullying, abuse, discrimination, and violence are strictly prohibited. Report concerns immediately to your Adviser, Guidance Designate, or the Child Protection Committee.',
  artAssetId: 'sticker-child-protection',
  artAlt: 'Helping hands around a protective shield with olive leaves',
  cards: [
    ['WHO TO APPROACH', '• Class Adviser\n• Guidance Counselor / Designate\n• School Principal / CPC Chair\n• Trusted Parent or Guardian'],
    ['HOTLINES & CONTACTS', '• School Office: [(0XX) XXX-XXXX]\n• Barangay Council: [Number]\n• DepEd Hotline: [Number]\n• Emergency: 911'],
    ['LEARNER RIGHTS', '• Right to feel safe\n• Right to be heard & respected\n• Right to learn peacefully\n• Right to ask for help anytime'],
  ],
});

const gulayanCorner = cornerHeaderTemplate({
  id: 'deped-corner-gulayan',
  name: 'Gulayan sa Paaralan Corner',
  description: 'A4 landscape bulletin board header for school garden schedules, crop lists, and nutrition tracking.',
  kicker: 'SCHOOL GARDEN & NUTRITION PROGRAM',
  headline: 'Gulayan sa Paaralan',
  subline: 'Growing healthy food, responsibility, and love for nature together.',
  primary: '#15803d',
  accent: '#facc15',
  tint: '#f0fdf4',
  calloutTitle: 'SEASONAL GARDEN GOAL',
  calloutBody: 'Keep our classroom garden plots watered, weeded, and thriving to support healthy habits, science learning, and the School-Based Feeding Program (SBFP).',
  artAssetId: 'sticker-vegetable-crate',
  artAlt: 'Harvest crate of tropical vegetables and watering can',
  cards: [
    ['WATERING SCHEDULE', '• Monday: Group 1\n• Tuesday: Group 2\n• Wednesday: Group 3\n• Thursday: Group 4\n• Friday: All Helpers'],
    ['PLANTED CROPS', '• Pechay & Kangkong\n• Talong & Okra\n• Kamatis & Sitaw\n• Herbs: Tanglad & Malunggay'],
    ['HARVEST & LOGS', '• Pin weekly garden photos here\n• Record harvest dates & weight\n• Share healthy recipe ideas'],
  ],
});

const drrmCorner = cornerHeaderTemplate({
  id: 'deped-corner-drrm-safety',
  name: 'DRRM & Safety Corner',
  description: 'High-visibility A4 landscape bulletin board header for disaster preparedness, evacuation info, and emergency drills.',
  kicker: 'DISASTER RISK REDUCTION & MANAGEMENT',
  headline: 'DRRM & Safety Corner',
  subline: 'Be alert, stay calm, and always know our safe evacuation route.',
  primary: '#991b1b',
  accent: '#facc15',
  tint: '#fef2f2',
  calloutTitle: 'EARTHQUAKE DRILL REMINDER: DUCK, COVER & HOLD',
  calloutBody: 'During shaking: DROP under a sturdy desk, COVER your head and neck, and HOLD ON until the shaking stops. Proceed calmly to the designated Open Assembly Area.',
  artAssetId: 'sticker-emergency-go-bag',
  artAlt: 'Red emergency backpack with a flashlight, first aid kit, whistle and water',
  cards: [
    ['EMERGENCY KIT', '• First-Aid Supplies\n• Flashlight & Batteries\n• Whistle & Drinking Water\n• Class Contact Directory'],
    ['EVACUATION ROUTE', '• Pin updated Room Map here\n• Primary Exit: [Door / Stairs]\n• Assembly Area: [Open Field]\n• Buddy System Assigned'],
    ['EMERGENCY NUMBERS', '• Emergency Hotline: 911\n• MDRRMO / CDRRMO: [Number]\n• Fire Station: [Number]\n• School Clinic: [Number]'],
  ],
});

const subjectCorner = cornerHeaderTemplate({
  id: 'deped-corner-subject-stem',
  name: 'Math, Science & Reading Corner',
  description: 'Bright A4 landscape classroom learning-corner header for weekly focus concepts, word walls, and student work.',
  kicker: 'INTERACTIVE LEARNING CORNER · MATATAG',
  headline: 'Explore, Read & Discover',
  subline: 'Weekly focus goals, vocabulary highlights, and proud learner outputs.',
  primary: '#1d4ed8',
  accent: '#fbbf24',
  tint: '#eff6ff',
  calloutTitle: 'THIS WEEK’S BIG IDEA',
  calloutBody: 'Write the current quarter’s key question, featured story, or science discovery challenge here to spark daily curiosity and class discussion.',
  artAssetId: 'sticker-stem-tools',
  artAlt: 'Microscope, gear, atom, magnifier and triangle ruler STEM icons',
  cards: [
    ['MATH CHALLENGE', '• Problem of the Week\n• Key Formula / Strategy\n• Fast-Finisher Brain Teaser\n• Pin Best Solutions Here'],
    ['SCIENCE WONDER', '• Featured Experiment / Fact\n• Word of the Week\n• Observation Notes\n• Eco-Action Reminder'],
    ['READING SPOTLIGHT', '• Featured Book / Story\n• 3 New Vocabulary Words\n• Favorite Quote of the Week\n• Learner Book Reviews'],
  ],
});

export const DEPED_TEMPLATES: TemplateDefinition[] = [
  memoTemplate,
  letterheadTemplate,
  matatagScheduleTemplate,
  birthdayChartTemplate,
  deskNameplatesTemplate,
  classroomRulesTemplate,
  fbSuspensionTemplate,
  fbEnrollmentTemplate,
  rpmsMovPackTemplate,
  childProtectionCorner,
  gulayanCorner,
  drrmCorner,
  subjectCorner,
];
