import type { TemplateDefinition } from './templates';
import type { DocumentProject, ImageElement, PageMargins, ShapeElement, TextElement } from '../types/publisher';

const SP = './asset-packs/school-programs-v1/full/';

type Box = readonly [x: number, y: number, width: number, height: number];
type CopyOptions = {
  color: string;
  size: number;
  weight?: TextElement['fontWeight'];
  font?: string;
  style?: TextElement['fontStyle'];
  align?: TextElement['textAlign'];
  valign?: TextElement['verticalAlign'];
  line?: number;
  spacing?: number;
  z?: number;
};

const copy = (id: string, value: string, [x, y, width, height]: Box, opts: CopyOptions): TextElement => ({
  id,
  type: 'text',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z ?? 3,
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
  lineHeight: opts.line ?? 1.2,
  letterSpacing: opts.spacing,
  padding: 0,
});

const shape = (
  id: string,
  [x, y, width, height]: Box,
  fillColor: string,
  opts: { z?: number; radius?: number; opacity?: number } = {},
): ShapeElement => ({
  id,
  type: 'shape',
  shapeType: opts.radius === undefined ? 'rectangle' : 'rounded-rect',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z ?? 2,
  fillColor,
  strokeColor: 'transparent',
  strokeWidth: 0,
  cornerRadius: opts.radius,
  opacity: opts.opacity,
});

const picture = (
  id: string,
  name: string,
  file: string,
  [x, y, width, height]: Box,
  opts: { z: number; fit: ImageElement['objectFit']; aspect: boolean },
): ImageElement => ({
  id,
  type: 'image',
  name,
  src: `${SP}${file}`,
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z,
  objectFit: opts.fit,
  aspectRatioLocked: opts.aspect,
  // Pack artwork is part of the authored composition, not an unlocked placeholder.
  locked: true,
});

const a4Template = (args: {
  id: string;
  name: string;
  description: string;
  category: 'Cover Document' | 'Narrative Report';
  thumbnailColor: string;
  thumbnailGradient: string;
  projectId: string;
  projectName: string;
  pageName: string;
  colorScheme: DocumentProject['colorScheme'];
  backgroundColor: string;
  margins: PageMargins;
  elements: (TextElement | ShapeElement | ImageElement)[];
}): TemplateDefinition => ({
  id: args.id,
  name: args.name,
  description: args.description,
  category: args.category,
  thumbnailColor: args.thumbnailColor,
  thumbnailGradient: args.thumbnailGradient,
  project: {
    id: args.projectId,
    name: args.projectName,
    pageSizeName: 'a4',
    colorScheme: args.colorScheme,
    activePageIndex: 0,
    pages: [
      {
        id: 'p1',
        name: args.pageName,
        width: 794,
        height: 1123,
        orientation: 'portrait',
        backgroundColor: args.backgroundColor,
        margins: args.margins,
        guides: [],
        elements: args.elements,
      },
    ],
  },
});

export const COVER_AND_NARRATIVE_TEMPLATES: TemplateDefinition[] = [
  a4Template({
    id: 'cover-deped-portfolio',
    name: 'DepEd School Portfolio Cover',
    description:
      'A4 executive cover page for School Accomplishment Reports, SMEA/AIP binders, and division portfolio submissions with a navy-and-gold spine and structured metadata.',
    category: 'Cover Document',
    thumbnailColor: '#1e3a8a',
    thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #d97706 100%)',
    projectId: 'proj-cover-deped-portfolio',
    projectName: 'DepEd School Portfolio Cover.pub',
    pageName: 'Cover Page',
    colorScheme: 'corporate',
    backgroundColor: '#ffffff',
    // The cover uses a full-bleed institutional footer, so its print-safe area is intentionally taller above than below.
    margins: { top: 48, right: 56, bottom: 24, left: 72 },
    elements: [
      shape('cdp-spine-navy', [0, 0, 38, 1123], '#0f172a'),
      shape('cdp-spine-gold', [38, 0, 8, 1123], '#d97706'),
      picture(
        'cdp-header-bg',
        'School Campus Banner',
        'sp-backdrop-buwan-ng-wika-school-entrance-v1.webp',
        [46, 0, 748, 270],
        { z: 1, fit: 'cover', aspect: false },
      ),
      shape('cdp-header-scrim', [46, 0, 748, 270], '#0f172a', { z: 2, opacity: 0.78 }),
      picture(
        'cdp-emblem',
        'Laurel Star Emblem',
        'sp-badge-faculty-meeting-laurel-star-v1.webp',
        [96, 56, 68, 137],
        { z: 3, fit: 'contain', aspect: true },
      ),
      copy(
        'cdp-agency',
        'REPUBLIC OF THE PHILIPPINES\nDEPARTMENT OF EDUCATION\nRegion [Region]  •  Schools Division of [Division]',
        [184, 72, 546, 110],
        { size: 15, weight: 'bold', color: '#f8fafc', valign: 'middle', line: 1.5 },
      ),
      shape('cdp-gold-bar', [96, 332, 110, 6], '#d97706'),
      copy(
        'cdp-kicker',
        'ANNUAL INSTITUTIONAL SUBMISSION  •  SY 2026–2027',
        [96, 356, 630, 30],
        { size: 13, weight: '800', color: '#b45309', valign: 'middle', line: 1.2, spacing: 2 },
      ),
      copy(
        'cdp-title',
        'SCHOOL\nACCOMPLISHMENT\nPORTFOLIO',
        [96, 400, 630, 190],
        { size: 48, weight: 'bold', font: 'Lora', color: '#0f172a', line: 1.15 },
      ),
      copy(
        'cdp-subtitle',
        'Key Performance Indicators, Program Implementation Highlights,\nand Means of Verification (MOVs)',
        [96, 604, 610, 68],
        { size: 17, weight: '600', color: '#475569', line: 1.45 },
      ),
      shape('cdp-rule-mid', [96, 704, 630, 2], '#cbd5e1'),
      copy(
        'cdp-meta-labels',
        'SCHOOL NAME\nSCHOOL ID\nDISTRICT\nSUBMITTED BY\nDATE SUBMITTED',
        [96, 736, 210, 230],
        { size: 13, weight: '800', color: '#64748b', line: 2.35, spacing: 1.2 },
      ),
      copy(
        'cdp-meta-values',
        '[Name of Elementary / Secondary School]\n[6-Digit School ID]\n[District Name]\n[Principal / School Head Name], School Head\n[Month Day, 2026]',
        [316, 736, 410, 230],
        { size: 15, weight: 'bold', color: '#0f172a', line: 2.04 },
      ),
      shape('cdp-footer-bg', [46, 1038, 748, 85], '#f1f5f9', { z: 1 }),
      copy(
        'cdp-footer-text',
        '[School Name]  •  [Barangay, Municipality/City, Province]  •  [School Email]',
        [96, 1062, 630, 36],
        { size: 12, weight: '600', color: '#475569', valign: 'middle', line: 1.3 },
      ),
    ],
  }),

  a4Template({
    id: 'cover-program-documentation',
    name: 'Program & Activity Documentation Cover',
    description:
      'A4 warm editorial cover sheet for school programs, LAC/INSET sessions, club folders, and culminating activity compilations.',
    category: 'Cover Document',
    thumbnailColor: '#15803d',
    thumbnailGradient: 'linear-gradient(135deg, #14532d 0%, #15803d 60%, #f59e0b 100%)',
    projectId: 'proj-cover-program-doc',
    projectName: 'Program Documentation Cover.pub',
    pageName: 'Cover Page',
    colorScheme: 'nature',
    backgroundColor: '#fdfbf7',
    margins: { top: 48, right: 64, bottom: 24, left: 64 },
    elements: [
      shape('cpd-top-emerald', [0, 0, 794, 18], '#14532d'),
      shape('cpd-top-gold', [0, 18, 794, 6], '#f59e0b'),
      shape('cpd-pill', [72, 74, 280, 34], '#dcfce7', { radius: 17 }),
      copy('cpd-kicker', 'SCHOOL PROGRAM BINDER', [84, 80, 256, 22], {
        size: 12,
        weight: '800',
        color: '#14532d',
        align: 'center',
        valign: 'middle',
        line: 1.2,
        spacing: 1.8,
      }),
      copy('cpd-title', 'PROGRAM &\nACTIVITY\nDOCUMENTATION', [72, 132, 650, 182], {
        size: 46,
        weight: '800',
        color: '#14532d',
        line: 1.15,
      }),
      copy(
        'cpd-subtitle',
        '[Program / Observance Name — e.g., National Reading Month & Culminating Activity]',
        [72, 332, 640, 64],
        { size: 18, weight: 'bold', font: 'Lora', style: 'italic', color: '#92400e', line: 1.4 },
      ),
      shape('cpd-rule', [72, 416, 650, 4], '#15803d'),
      copy('cpd-contents-heading', 'PORTFOLIO CONTENTS', [72, 454, 390, 28], {
        size: 13,
        weight: '800',
        color: '#15803d',
        valign: 'middle',
        line: 1.2,
        spacing: 1.6,
      }),
      copy(
        'cpd-contents-list',
        '01  •  Approved Activity Proposal & Matrix\n02  •  Narrative Accomplishment Report\n03  •  Participant Attendance & Registration\n04  •  Resource & Liquidation Summary\n05  •  Annotated Photo Documentation',
        [72, 494, 390, 230],
        { size: 15, weight: '600', color: '#1e293b', line: 2 },
      ),
      picture(
        'cpd-illustration',
        'Teacher Planner Illustration',
        'sp-sticker-faculty-meeting-teacher-planner-v1.webp',
        [494, 446, 220, 295],
        { z: 3, fit: 'contain', aspect: true },
      ),
      shape('cpd-rule-bottom', [72, 768, 650, 2], '#d1fae5'),
      copy(
        'cpd-meta-left',
        'IMPLEMENTATION DATE\n[Month Day–Day, 2026]\n\nVENUE / MODALITY\n[School Covered Court / Campus]',
        [72, 794, 310, 190],
        { size: 14, weight: 'bold', color: '#1e293b', line: 1.5 },
      ),
      copy(
        'cpd-meta-right',
        'PROGRAM COORDINATOR\n[Coordinator Name], [Position]\n\nNOTED BY\n[School Head Name], Principal',
        [412, 794, 310, 190],
        { size: 14, weight: 'bold', color: '#1e293b', line: 1.5 },
      ),
      shape('cpd-footer-bar', [0, 1038, 794, 85], '#14532d'),
      copy(
        'cpd-footer-text',
        '[School Name]  •  Schools Division of [Division]  •  School Year 2026–2027',
        [72, 1062, 650, 36],
        { size: 13, weight: 'bold', color: '#dcfce7', align: 'center', valign: 'middle', line: 1.3 },
      ),
    ],
  }),

  a4Template({
    id: 'narrative-activity-report',
    name: 'School Activity Narrative Report',
    description:
      'A4 post-activity narrative report with an institutional header, activity metadata strip, four left-accented narrative sections, a two-photo strip, and signatory lines.',
    category: 'Narrative Report',
    thumbnailColor: '#1e40af',
    thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 65%, #93c5fd 100%)',
    projectId: 'proj-narrative-activity',
    projectName: 'School Activity Narrative Report.pub',
    pageName: 'Narrative Report',
    colorScheme: 'corporate',
    backgroundColor: '#ffffff',
    margins: { top: 32, right: 56, bottom: 24, left: 56 },
    elements: [
      shape('nar-top-bar', [0, 0, 794, 14], '#1e3a8a'),
      copy(
        'nar-school-header',
        'DEPARTMENT OF EDUCATION  •  DIVISION OF [DIVISION]\n[NAME OF SCHOOL]\n[School Address / District]',
        [56, 34, 465, 74],
        { size: 13, weight: 'bold', color: '#1e293b', valign: 'middle', line: 1.45 },
      ),
      shape('nar-badge-bg', [544, 42, 194, 44], '#1e3a8a', { radius: 8 }),
      copy('nar-badge-text', 'NARRATIVE REPORT', [552, 50, 178, 28], {
        size: 13,
        weight: '800',
        color: '#ffffff',
        align: 'center',
        valign: 'middle',
        line: 1.2,
        spacing: 1.2,
      }),
      shape('nar-divider', [56, 118, 682, 2], '#cbd5e1'),
      shape('nar-meta-bg', [56, 132, 682, 92], '#f1f5f9', { z: 1, radius: 10 }),
      copy(
        'nar-meta-left',
        'Activity: [Title of School Activity]\nDate & Time: [Month Day, 2026 • 8:00 AM]\nVenue: [School Covered Court]',
        [72, 142, 330, 72],
        { size: 13, weight: 'bold', color: '#0f172a', valign: 'middle', line: 1.55 },
      ),
      copy(
        'nar-meta-right',
        'Participants: [No. of Learners & Teachers]\nLead Unit: [Committee / Grade Level]\nSchool Year: 2026–2027',
        [414, 142, 310, 72],
        { size: 13, weight: 'bold', color: '#0f172a', valign: 'middle', line: 1.55 },
      ),
      shape('nar-s1-bar', [56, 244, 4, 22], '#1e3a8a'),
      copy('nar-s1-title', 'I. RATIONALE & OBJECTIVES', [70, 242, 668, 26], {
        size: 14,
        weight: '800',
        color: '#1e3a8a',
        valign: 'middle',
        line: 1.2,
        spacing: 0.8,
      }),
      copy(
        'nar-s1-body',
        'In alignment with DepEd Memorandum No. [Number], s. 2026, [School Name] conducted [Activity Name] to foster learner engagement, strengthen school-community collaboration, and reinforce key competencies across grade levels. Specifically, the activity aimed to: (1) [Objective 1]; (2) [Objective 2]; and (3) [Objective 3].',
        [70, 272, 668, 96],
        { size: 13, color: '#334155', line: 1.55 },
      ),
      shape('nar-s2-bar', [56, 384, 4, 22], '#1e3a8a'),
      copy('nar-s2-title', 'II. HIGHLIGHTS OF THE ACTIVITY', [70, 382, 668, 26], {
        size: 14,
        weight: '800',
        color: '#1e3a8a',
        valign: 'middle',
        line: 1.2,
        spacing: 0.8,
      }),
      copy(
        'nar-s2-body',
        'The program commenced at [Time] with an opening liturgy and nationalistic preliminaries, followed by welcome remarks from [School Head Name]. Learners actively participated in [list main contests, booths, workshops, or demonstrations]. Teachers, PTA officers, and parents assisted in facilitating sessions and evaluating outputs throughout the morning and afternoon blocks.',
        [70, 412, 668, 116],
        { size: 13, color: '#334155', line: 1.55 },
      ),
      shape('nar-s3-bar', [56, 544, 4, 22], '#1e3a8a'),
      copy('nar-s3-title', 'III. KEY OUTCOMES & ATTENDANCE SUMMARY', [70, 542, 668, 26], {
        size: 14,
        weight: '800',
        color: '#1e3a8a',
        valign: 'middle',
        line: 1.2,
        spacing: 0.8,
      }),
      copy(
        'nar-s3-body',
        'A total of [Number] learners ([Male] male, [Female] female), [Number] teaching personnel, and [Number] parent volunteers attended and completed the scheduled activities—achieving [Percentage]% participation. Outstanding outputs and class recognitions were awarded during the closing ceremony.',
        [70, 572, 668, 96],
        { size: 13, color: '#334155', line: 1.55 },
      ),
      shape('nar-s4-bar', [56, 684, 4, 22], '#1e3a8a'),
      copy('nar-s4-title', 'IV. CHALLENGES & RECOMMENDATIONS', [70, 682, 668, 26], {
        size: 14,
        weight: '800',
        color: '#1e3a8a',
        valign: 'middle',
        line: 1.2,
        spacing: 0.8,
      }),
      copy(
        'nar-s4-body',
        'Minor schedule adjustments were needed due to [note brief constraint, e.g., sound-system setup / weather]. For succeeding school-wide events, early dry-run rehearsals and staggered grade-level rotations are recommended to maximize session time.',
        [70, 712, 668, 82],
        { size: 13, color: '#334155', line: 1.55 },
      ),
      copy('nar-photo-heading', 'PHOTO DOCUMENTATION', [56, 808, 682, 24], {
        size: 12,
        weight: '800',
        color: '#64748b',
        valign: 'middle',
        line: 1.2,
        spacing: 1.4,
      }),
      picture(
        'nar-photo-1',
        'Event Photo 1',
        'sp-backdrop-buwan-ng-wika-cultural-stage-v1.webp',
        [56, 838, 280, 156],
        { z: 2, fit: 'cover', aspect: true },
      ),
      copy('nar-caption-1', 'Figure 1. Opening program & learner showcase', [56, 998, 280, 22], {
        size: 11,
        weight: '600',
        font: 'Plus Jakarta Sans',
        style: 'italic',
        color: '#475569',
        valign: 'middle',
        line: 1.2,
      }),
      picture(
        'nar-photo-2',
        'Event Photo 2',
        'sp-backdrop-pta-meeting-school-hall-v1.webp',
        [458, 838, 280, 156],
        { z: 2, fit: 'cover', aspect: true },
      ),
      copy('nar-caption-2', 'Figure 2. Plenary session & stakeholder participation', [458, 998, 280, 22], {
        size: 11,
        weight: '600',
        font: 'Plus Jakarta Sans',
        style: 'italic',
        color: '#475569',
        valign: 'middle',
        line: 1.2,
      }),
      copy(
        'nar-sig-left',
        'Prepared by:\n[COORDINATOR NAME]\nActivity Coordinator / Teacher',
        [56, 1034, 300, 64],
        { size: 12, weight: 'bold', color: '#0f172a', line: 1.45 },
      ),
      copy(
        'nar-sig-right',
        'Noted by:\n[PRINCIPAL NAME]\nSchool Head / Principal',
        [438, 1034, 300, 64],
        { size: 12, weight: 'bold', color: '#0f172a', line: 1.45 },
      ),
    ],
  }),

  a4Template({
    id: 'narrative-reading-intervention',
    name: 'Reading Intervention Narrative Report',
    description:
      'A4 classroom reading and literacy progress narrative report with a teal header banner, 3 KPI callout tiles, structured narrative sections, and a reading-corner snapshot.',
    category: 'Narrative Report',
    thumbnailColor: '#0f766e',
    thumbnailGradient: 'linear-gradient(135deg, #0f766e 0%, #0284c7 60%, #fbbf24 100%)',
    projectId: 'proj-narrative-reading',
    projectName: 'Reading Intervention Narrative Report.pub',
    pageName: 'Reading Report',
    colorScheme: 'nature',
    backgroundColor: '#ffffff',
    margins: { top: 24, right: 56, bottom: 36, left: 56 },
    elements: [
      shape('nri-header-bg', [0, 0, 794, 132], '#0f766e', { z: 1 }),
      picture(
        'nri-header-icon',
        'Lesson Books Bookmark',
        'sp-sticker-faculty-meeting-lesson-books-bookmark-v1.webp',
        [56, 22, 66, 88],
        { z: 2, fit: 'contain', aspect: true },
      ),
      copy(
        'nri-header-kicker',
        '[SCHOOL NAME]  •  LITERACY & READING INTERVENTION PROGRAM',
        [138, 26, 600, 22],
        { size: 12, weight: 'bold', color: '#ccfbf1', valign: 'middle', line: 1.2, spacing: 1.2 },
      ),
      copy(
        'nri-header-title',
        'READING INTERVENTION NARRATIVE REPORT',
        [138, 52, 600, 58],
        { size: 25, weight: '800', color: '#ffffff', valign: 'middle', line: 1.2 },
      ),
      shape('nri-meta-bg', [56, 148, 682, 68], '#f0fdfa', { z: 1, radius: 10 }),
      copy(
        'nri-meta-text',
        'Reporting Period: [Quarter / Month 2026]   •   Grade & Section: [Grade Level – Section]\nReading Teacher / Adviser: [Teacher Name]   •   Assessment Tool: [Phil-IRI / CRLA]',
        [72, 158, 650, 48],
        { size: 13, weight: 'bold', color: '#134e4a', valign: 'middle', line: 1.55 },
      ),
      shape('nri-kpi1-bg', [56, 232, 214, 92], '#f8fafc', { z: 1, radius: 10 }),
      shape('nri-kpi1-top', [56, 232, 214, 5], '#0f766e'),
      copy('nri-kpi1-num', '[42]', [68, 246, 190, 38], {
        size: 28,
        weight: '800',
        color: '#0f766e',
        align: 'center',
        valign: 'middle',
        line: 1.1,
      }),
      copy('nri-kpi1-lbl', 'LEARNERS ASSESSED', [68, 288, 190, 24], {
        size: 11,
        weight: '800',
        color: '#475569',
        align: 'center',
        valign: 'middle',
        line: 1.2,
        spacing: 1,
      }),
      shape('nri-kpi2-bg', [290, 232, 214, 92], '#f8fafc', { z: 1, radius: 10 }),
      shape('nri-kpi2-top', [290, 232, 214, 5], '#d97706'),
      copy('nri-kpi2-num', '[+14]', [302, 246, 190, 38], {
        size: 28,
        weight: '800',
        color: '#b45309',
        align: 'center',
        valign: 'middle',
        line: 1.1,
      }),
      copy('nri-kpi2-lbl', 'MOVED TO INDEPENDENT', [302, 288, 190, 24], {
        size: 11,
        weight: '800',
        color: '#475569',
        align: 'center',
        valign: 'middle',
        line: 1.2,
        spacing: 1,
      }),
      shape('nri-kpi3-bg', [524, 232, 214, 92], '#f8fafc', { z: 1, radius: 10 }),
      shape('nri-kpi3-top', [524, 232, 214, 5], '#0284c7'),
      copy('nri-kpi3-num', '[24]', [536, 246, 190, 38], {
        size: 28,
        weight: '800',
        color: '#0369a1',
        align: 'center',
        valign: 'middle',
        line: 1.1,
      }),
      copy('nri-kpi3-lbl', 'REMEDIAL SESSIONS HELD', [536, 288, 190, 24], {
        size: 11,
        weight: '800',
        color: '#475569',
        align: 'center',
        valign: 'middle',
        line: 1.2,
        spacing: 1,
      }),
      copy('nri-s1-title', '1. BASELINE CONTEXT & TARGET LEARNERS', [56, 344, 682, 26], {
        size: 14,
        weight: '800',
        color: '#0f766e',
        valign: 'middle',
        line: 1.2,
        spacing: 0.8,
      }),
      copy(
        'nri-s1-body',
        'Following the initial reading inventory conducted at the start of [Quarter], [Number] learners in [Grade & Section] were identified under the frustration and instructional reading levels, particularly in word decoding, oral reading fluency, and literal-to-inferential comprehension. Individual reading profiles were established to tailor small-group remediation.',
        [56, 374, 682, 110],
        { size: 13, color: '#334155', line: 1.55 },
      ),
      copy('nri-s2-title', '2. INTERVENTION STRATEGIES & CLASSROOM IMPLEMENTATION', [56, 498, 682, 26], {
        size: 14,
        weight: '800',
        color: '#0f766e',
        valign: 'middle',
        line: 1.2,
        spacing: 0.8,
      }),
      copy(
        'nri-s2-body',
        'Daily 30-minute pull-out and peer-assisted reading sessions were facilitated in the classroom Reading Corner using leveled storybooks, Marungko/phonics flash decks, and guided comprehension prompts. Parents also received weekly take-home reading logs to reinforce 15 minutes of shared reading at home.',
        [56, 528, 682, 134],
        { size: 13, color: '#334155', line: 1.55 },
      ),
      copy('nri-s3-title', '3. MEASURED GAINS & NEXT QUARTER ACTION PLAN', [56, 676, 682, 26], {
        size: 14,
        weight: '800',
        color: '#0f766e',
        valign: 'middle',
        line: 1.2,
        spacing: 0.8,
      }),
      copy(
        'nri-s3-body',
        'Post-intervention checks show a [Percentage]% reduction in non-readers and noticeable gains in reading speed and self-correction. For the next quarter, intensive one-on-one coaching will continue for the remaining [Number] learners alongside expanded leveled Filipino and English story collections.',
        [56, 706, 682, 118],
        { size: 13, color: '#334155', line: 1.55 },
      ),
      picture(
        'nri-photo',
        'Reading Corner Snapshot',
        'sp-backdrop-buwan-ng-wika-reading-corner-v1.webp',
        [56, 846, 310, 173],
        { z: 2, fit: 'cover', aspect: true },
      ),
      copy('nri-photo-caption', 'Classroom Reading Corner remediation setup', [56, 1024, 310, 24], {
        size: 11,
        weight: '600',
        font: 'Plus Jakarta Sans',
        style: 'italic',
        color: '#475569',
        valign: 'middle',
        line: 1.2,
      }),
      copy(
        'nri-signatories',
        'Prepared by:\n\n[TEACHER / ADVISER NAME]\nClass Adviser & Reading Coordinator\n\n\nApproved by:\n\n[SCHOOL HEAD NAME]\nPrincipal / School Head',
        [404, 852, 334, 210],
        { size: 12, weight: 'bold', color: '#0f172a', line: 1.4 },
      ),
    ],
  }),
];
