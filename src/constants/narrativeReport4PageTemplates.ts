import type { TemplateDefinition } from './templates';
import type { ImageElement, Page, PageMargins, ShapeElement, TextElement } from '../types/publisher';

const SP = './asset-packs/school-programs-v1/full/';
const CL = './asset-packs/champs-cultural-v1/full/';
type Box = readonly [x: number, y: number, width: number, height: number];
type TextOptions = {
  color: string;
  size: number;
  weight?: TextElement['fontWeight'];
  align?: TextElement['textAlign'];
  valign?: TextElement['verticalAlign'];
  line?: number;
  spacing?: number;
  style?: TextElement['fontStyle'];
  z?: number;
};

const text = (id: string, value: string, [x, y, width, height]: Box, opts: TextOptions): TextElement => ({
  id,
  type: 'text',
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z ?? 3,
  text: value,
  fontFamily: 'Plus Jakarta Sans',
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
  opts: { z?: number; radius?: number } = {},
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
});

const image = (
  id: string,
  name: string,
  src: string,
  [x, y, width, height]: Box,
  opts: { z?: number; fit?: ImageElement['objectFit']; aspect?: boolean } = {},
): ImageElement => ({
  id,
  type: 'image',
  name,
  src,
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: opts.z ?? 2,
  objectFit: opts.fit ?? 'cover',
  aspectRatioLocked: opts.aspect ?? true,
  // Pack illustrations are authored parts of the report layouts, not empty photo placeholders.
  locked: true,
});

const PAGE_MARGINS: PageMargins = { top: 12, right: 56, bottom: 12, left: 56 };
const page = (id: string, name: string, elements: Page['elements']): Page => ({
  id,
  name,
  width: 794,
  height: 1123,
  orientation: 'portrait',
  backgroundColor: '#ffffff',
  margins: { ...PAGE_MARGINS },
  guides: [],
  elements,
});

const report = (args: {
  id: string;
  name: string;
  description: string;
  thumbnailColor: string;
  thumbnailGradient: string;
  projectId: string;
  projectName: string;
  colorScheme: string;
  pages: Page[];
}): TemplateDefinition => ({
  id: args.id,
  name: args.name,
  description: args.description,
  category: 'Narrative Report',
  thumbnailColor: args.thumbnailColor,
  thumbnailGradient: args.thumbnailGradient,
  project: {
    id: args.projectId,
    name: args.projectName,
    pageSizeName: 'a4',
    colorScheme: args.colorScheme,
    activePageIndex: 0,
    pages: args.pages,
  },
});

export const NARRATIVE_REPORT_4PAGE_TEMPLATES: TemplateDefinition[] = [
  report({
    id: 'narrative-buwan-ng-wika-4p',
    name: 'Buwan ng Wika Narrative Report (4 Pages)',
    description:
      'Complete 4-page A4 Buwan ng Wika Narrative Accomplishment Report with DepEd letterhead, rationale, month-long program matrix, chronological highlights, learner attendance breakdown, contest winners, recommendations, and a 4-photo documentation sheet.',
    thumbnailColor: '#7f1d1d',
    thumbnailGradient: 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 60%, #f59e0b 100%)',
    projectId: 'proj-narrative-buwan-ng-wika-4p',
    projectName: 'Buwan ng Wika 2026 Narrative Report.pub',
    colorScheme: 'warm',
    pages: [
      page('bw-p1', 'Page 1 — Overview & Matrix', [
        shape('bw-p1-hdr-bg', [0, 0, 794, 138], '#7f1d1d', { z: 1 }),
        shape('bw-p1-hdr-gold', [0, 138, 794, 6], '#f59e0b'),
        image('bw-p1-rosette', 'Sampaguita Rosette', `${SP}sp-badge-buwan-ng-wika-sampaguita-rosette-v1.webp`, [56, 22, 70, 94], { z: 3, fit: 'contain' }),
        text('bw-p1-agency', 'REPUBLIC OF THE PHILIPPINES  •  DEPARTMENT OF EDUCATION\nRegion III  •  Schools Division of Bulacan  •  San Isidro Central Elementary School', [142, 22, 596, 44], {
          size: 11, weight: 'bold', color: '#fde68a', valign: 'middle', line: 1.4,
        }),
        text('bw-p1-title', 'BUWAN NG WIKA 2026 NARRATIVE REPORT', [142, 68, 596, 54], {
          size: 23, weight: '800', color: '#ffffff', valign: 'middle', line: 1.2,
        }),
        shape('bw-p1-meta-bg', [56, 160, 682, 108], '#fef2f2', { z: 1, radius: 10 }),
        text('bw-p1-meta-left', 'Theme: “Filipino at mga Katutubong Wika: Kasangkapan sa Pagtuklas at Paglikha”\nInclusive Dates: August 3–28, 2026\nVenue: School Covered Court & Classrooms', [72, 170, 335, 88], {
          size: 12, weight: 'bold', color: '#450a0a', valign: 'middle', line: 1.5,
        }),
        text('bw-p1-meta-right', 'Lead Unit: Filipino Department & SELG\nParticipants: 642 Learners, 28 Teachers, 115 Parents\nSchool Year: 2026–2027', [418, 170, 306, 88], {
          size: 12, weight: 'bold', color: '#450a0a', valign: 'middle', line: 1.5,
        }),
        shape('bw-p1-s1-bar', [56, 288, 4, 22], '#991b1b'),
        text('bw-p1-s1-hdr', 'I. RATIONALE & LEGAL BASIS', [70, 286, 668, 26], {
          size: 14, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('bw-p1-s1-body', 'Pursuant to Proclamation No. 1041, s. 1997 declaring the month of August as Buwan ng Wikang Pambansa and in accordance with the Komisyon sa Wikang Filipino (KWF) and DepEd Memorandum guidelines for SY 2026–2027, San Isidro Central Elementary School spearheaded a month-long series of linguistic, literary, and cultural activities. The observance underscores the vital role of Filipino and Philippine indigenous languages in fostering critical inquiry, creative expression, and national solidarity among young learners.', [70, 316, 668, 132], {
          size: 12.5, color: '#1e293b', line: 1.55,
        }),
        shape('bw-p1-s2-bar', [56, 462, 4, 22], '#991b1b'),
        text('bw-p1-s2-hdr', 'II. SPECIFIC OBJECTIVES', [70, 460, 668, 26], {
          size: 14, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('bw-p1-s2-body', '1. Strengthen learners’ communicative competence, oral fluency, and appreciation for the Filipino language and regional heritage.\n2. Provide inclusive grade-level platforms—from Kindergarten to Grade 6—for creative writing, storytelling, choral recitation, and visual arts.\n3. Deepen awareness of traditional Filipino attire, folk music, and indigenous games (Laro ng Lahi) through experiential classroom and stage showcases.\n4. Mobilize active collaboration among teachers, parents, and barangay stakeholders in sustaining a print-rich Filipino learning environment.', [70, 490, 668, 164], {
          size: 13, color: '#1e293b', line: 1.55,
        }),
        shape('bw-p1-s3-bar', [56, 662, 4, 22], '#991b1b'),
        text('bw-p1-s3-hdr', 'III. MONTH-LONG IMPLEMENTATION MATRIX (AUGUST 2026)', [70, 660, 668, 26], {
          size: 14, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        shape('bw-p1-matrix-hdr-bg', [56, 696, 682, 32], '#7f1d1d'),
        text('bw-p1-matrix-hdr-txt', 'WEEK / DATE                 KEY ACTIVITIES & COMPETITIONS                                   TARGET PARTICIPANTS', [70, 701, 654, 22], {
          size: 11, weight: '800', color: '#fef3c7', valign: 'middle', line: 1.2, spacing: 0.6,
        }),
        shape('bw-p1-matrix-bg', [56, 728, 682, 294], '#fffbeb', { z: 1 }),
        text('bw-p1-matrix-body', 'Week 1 (Aug 3–7)\nPagbubukas ng Buwan ng Wika, Flag Ceremony Launch, Banderitas & Sulok ng Wika Classroom Setup, and Daily Salita ng Araw Broadcast  —  All Learners (Kinder–Grade 6) & Faculty\n\nWeek 2 (Aug 10–14)\nTagisan ng Talino (Quiz Bee), Ispeling at Talasalitaan, Bugtungan, and Balagtasan Preliminaries  —  Grades 1–6 Class Representatives\n\nWeek 3 (Aug 17–21)\nPagsulat ng Sanaysay (Essay), Pagguhit ng Poster, Masining na Pagkukuwento, and Traditional Folk Song Auditions  —  Grades 3–6 & Primary Readers\n\nWeek 4 (Aug 24–28)\nCulminating Palatuntunan, Sabayang Pagbigkas Finals, Parada ng Katutubong Kasuotan, Laro ng Lahi, and Awarding Ceremony  —  Whole School Community & PTA', [70, 738, 654, 274], {
          size: 12, weight: '600', color: '#1e293b', line: 1.48,
        }),
        shape('bw-p1-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('bw-p1-ftr-txt', 'San Isidro Central Elementary School  •  Buwan ng Wikang Pambansa 2026 Accomplishment Report          Page 1 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),

      page('bw-p2', 'Page 2 — Chronological Narrative', [
        shape('bw-p2-run-bar', [0, 0, 794, 54], '#7f1d1d', { z: 1 }),
        text('bw-p2-run-txt', 'BUWAN NG WIKA 2026  •  CHRONOLOGICAL NARRATIVE OF IMPLEMENTATION', [56, 14, 682, 26], {
          size: 12, weight: '800', color: '#fef3c7', valign: 'middle', line: 1.2, spacing: 1.1,
        }),
        text('bw-p2-sec-hdr', 'IV. NARRATIVE OF ACTIVITIES & IMPLEMENTATION HIGHLIGHTS', [56, 78, 682, 30], {
          size: 15, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        shape('bw-p2-a-bar', [56, 124, 4, 186], '#b91c1c'),
        text('bw-p2-a-title', 'A. Opening Program & Sulok ng Wika Launch (August 3–7, 2026)', [72, 122, 666, 24], {
          size: 14, weight: '800', color: '#991b1b', valign: 'middle', line: 1.2,
        }),
        text('bw-p2-a-body', 'The celebration officially commenced during the Monday flag-raising ceremony on August 3, 2026, with teachers and officers donning Filipiniana accents and unveiling the main school gate banner. School Principal Dr. Remedios C. Villanueva delivered an inspiring message emphasizing that fluency in Filipino and local dialects anchors both academic confidence and civic pride. Throughout the first week, all 18 sections curated their respective “Sulok ng Wika” reading corners featuring Filipino fables, bugtong cards, salawikain posters, and student-illustrated vocabulary walls.', [72, 150, 666, 164], {
          size: 12.5, color: '#1e293b', line: 1.56,
        }),
        shape('bw-p2-b-bar', [56, 334, 4, 204], '#d97706'),
        text('bw-p2-b-title', 'B. Literary, Academic & Visual Arts Competitions (August 10–21, 2026)', [72, 332, 666, 24], {
          size: 14, weight: '800', color: '#92400e', valign: 'middle', line: 1.2,
        }),
        text('bw-p2-b-body', 'Weeks two and three focused on building core literacy skills through friendly grade-level competitions. Primary learners (Grades 1–3) enthusiastically joined Ispeling, Bugtungan, and Masining na Pagkukuwento, demonstrating expressive voice projection and comprehension. Meanwhile, intermediate learners (Grades 4–6) competed in Pagsulat ng Sanaysay, Pagguhit ng Poster, and Tagisan ng Talino sa Kasaysayan at Wika. Winning essays and artworks were mounted along the main veranda gallery so peers and parents could view learners’ creative interpretations of the annual theme.', [72, 360, 666, 184], {
          size: 13, color: '#1e293b', line: 1.56,
        }),
        shape('bw-p2-c-bar', [56, 564, 4, 218], '#b91c1c'),
        text('bw-p2-c-title', 'C. Culminating Palatuntunan & Sabayang Pagbigkas (August 28, 2026)', [72, 562, 666, 24], {
          size: 14, weight: '800', color: '#991b1b', valign: 'middle', line: 1.2,
        }),
        text('bw-p2-c-body', 'The culminating ceremony held on August 28 at the San Isidro Covered Court opened with a festive Parada ng Katutubong Kasuotan, where learners wore Barong Tagalog, Baro’t Saya, Kimona, and regional woven textiles. Each grade level presented a synchronized Sabayang Pagbigkas and traditional folk dance, including Tinikling, Carinosa, and Maglalatik, accompanied by rondalla recordings. The program concluded with the awarding of certificates and medals to competition winners, followed by a classroom Salu-Salo featuring native kakanin such as bibingka, puto, suman, and palitaw.', [72, 590, 666, 196], {
          size: 13, color: '#1e293b', line: 1.56,
        }),
        shape('bw-p2-d-bar', [56, 808, 4, 196], '#d97706'),
        text('bw-p2-d-title', 'D. Parent & Community Stakeholder Participation', [72, 806, 666, 24], {
          size: 14, weight: '800', color: '#92400e', valign: 'middle', line: 1.2,
        }),
        text('bw-p2-d-body', 'Homeroom PTA officers and parent volunteers played a vital role in stage decoration using woven banig, bamboo arches, and recycled banderitas. Several parents also served as guest judges for the Katutubong Kasuotan and Laro ng Lahi segments, while local barangay tanods assisted in ensuring orderly crowd flow and learner safety throughout the culminating day.', [72, 834, 666, 174], {
          size: 13, color: '#1e293b', line: 1.56,
        }),
        shape('bw-p2-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('bw-p2-ftr-txt', 'San Isidro Central Elementary School  •  Buwan ng Wikang Pambansa 2026 Accomplishment Report          Page 2 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),

      page('bw-p3', 'Page 3 — Outcomes & Recommendations', [
        shape('bw-p3-run-bar', [0, 0, 794, 54], '#7f1d1d', { z: 1 }),
        text('bw-p3-run-txt', 'BUWAN NG WIKA 2026  •  PARTICIPATION DATA, WINNERS & RECOMMENDATIONS', [56, 14, 682, 26], {
          size: 12, weight: '800', color: '#fef3c7', valign: 'middle', line: 1.2, spacing: 1.1,
        }),
        shape('bw-p3-s5-bar', [56, 80, 4, 22], '#991b1b'),
        text('bw-p3-s5-hdr', 'V. ATTENDANCE & STAKEHOLDER PARTICIPATION SUMMARY', [70, 78, 668, 26], {
          size: 14, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        shape('bw-p3-att-bg', [56, 114, 682, 232], '#fef2f2', { z: 1, radius: 10 }),
        text('bw-p3-att-body', '• Kindergarten (2 Sections):  38 Male  |  40 Female  —  78 Learners (97.5% attendance)\n• Grade 1 (3 Sections):  46 Male  |  48 Female  —  94 Learners (98.9% attendance)\n• Grade 2 (3 Sections):  44 Male  |  45 Female  —  89 Learners (96.7% attendance)\n• Grade 3 (3 Sections):  48 Male  |  47 Female  —  95 Learners (97.9% attendance)\n• Grade 4 (3 Sections):  47 Male  |  50 Female  —  97 Learners (98.0% attendance)\n• Grade 5 (2 Sections):  46 Male  |  46 Female  —  92 Learners (98.9% attendance)\n• Grade 6 (2 Sections):  49 Male  |  48 Female  —  97 Learners (100.0% attendance)\n• Teaching & Non-Teaching Personnel:  28 Attendees  |  PTA & Parent Guests:  115 Attendees\n• TOTAL CULMINATING ATTENDANCE:  785 Participants (318 Male Learners, 324 Female Learners, 143 Adults)', [74, 126, 646, 208], {
          size: 12, weight: 'bold', color: '#450a0a', valign: 'middle', line: 1.62,
        }),
        shape('bw-p3-s6-bar', [56, 368, 4, 22], '#d97706'),
        text('bw-p3-s6-hdr', 'VI. OFFICIAL COMPETITION WINNERS & RECOGNITIONS', [70, 366, 668, 26], {
          size: 14, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('bw-p3-win-left', 'SABAYANG PAGBIGKAS (INTERMEDIATE)\n1st Place: Grade 6 – Rizal\n2nd Place: Grade 5 – Bonifacio\n3rd Place: Grade 4 – Mabini\n\nMASINING NA PAGKUKUWENTO (PRIMARY)\n1st Place: Althea Mae D. Santos (Grade 3 – Sampaguita)\n2nd Place: Liam Gabriel R. Cruz (Grade 2 – Gumamela)\n3rd Place: Sofia Nicole M. Reyes (Grade 3 – Rosal)\n\nTAGISAN NG TALINO SA WIKA\nChampion: Grade 6 – Jacinto Team', [70, 402, 325, 270], {
          size: 12, weight: '600', color: '#1e293b', line: 1.52,
        }),
        text('bw-p3-win-right', 'PAGSULAT NG SANAYSAY (GRADES 5–6)\n1st Place: Clarisse Joy P. Mendoza (Grade 6 – Rizal)\n2nd Place: Marco Antonio L. Bautista (Grade 5 – Aguinaldo)\n3rd Place: Katrina Rose B. Navarro (Grade 6 – Jacinto)\n\nPAGGUHIT NG POSTER\n1st Place: Rafael Luis T. Villanueva (Grade 5 – Bonifacio)\n2nd Place: Hannah Grace S. Aquino (Grade 4 – Mabini)\n\nPINAKAMAGANDANG SULOK NG WIKA\nPrimary Winner: Grade 2 – Ilang-Ilang\nIntermediate Winner: Grade 6 – Rizal', [412, 402, 326, 270], {
          size: 12, weight: '600', color: '#1e293b', line: 1.52,
        }),
        shape('bw-p3-s7-bar', [56, 694, 4, 22], '#991b1b'),
        text('bw-p3-s7-hdr', 'VII. CHALLENGES ENCOUNTERED & STRATEGIC RECOMMENDATIONS', [70, 692, 668, 26], {
          size: 14, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('bw-p3-rec-body', '1. Acoustic Echo in the Covered Court During Choral Recitation\n• Challenge: High ambient noise and echo slightly affected clarity during Sabayang Pagbigkas.\n• Recommendation: Rent two directional lapel/condenser microphones and schedule a technical sound-check one day prior to the culminating program.\n\n2. Tight Transition Between Morning Literary Finals and Afternoon Cultural Presentations\n• Challenge: Judging sheets and certificate printing required a 25-minute midday buffer.\n• Recommendation: Pre-print blank award templates with pre-filled event headers and designate a dedicated tabulation sub-committee.\n\n3. Sustaining Filipino Reading Habits Beyond August\n• Recommendation: Retain each classroom’s Sulok ng Wika as a permanent bi-weekly Filipino & Mother Tongue reading station integrated into Catch-Up Fridays.', [70, 726, 668, 300], {
          size: 12, weight: '600', color: '#1e293b', line: 1.54,
        }),
        shape('bw-p3-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('bw-p3-ftr-txt', 'San Isidro Central Elementary School  •  Buwan ng Wikang Pambansa 2026 Accomplishment Report          Page 3 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),

      page('bw-p4', 'Page 4 — Photo Documentation & Signatories', [
        shape('bw-p4-run-bar', [0, 0, 794, 54], '#7f1d1d', { z: 1 }),
        text('bw-p4-run-txt', 'BUWAN NG WIKA 2026  •  ANNOTATED PHOTO DOCUMENTATION & CERTIFICATION', [56, 14, 682, 26], {
          size: 12, weight: '800', color: '#fef3c7', valign: 'middle', line: 1.2, spacing: 1.1,
        }),
        shape('bw-p4-s8-bar', [56, 80, 4, 22], '#991b1b'),
        text('bw-p4-s8-hdr', 'VIII. ANNOTATED PHOTO DOCUMENTATION', [70, 78, 668, 26], {
          size: 14, weight: '800', color: '#7f1d1d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        image('bw-p4-img1', 'School Entrance Display', `${SP}sp-backdrop-buwan-ng-wika-school-entrance-v1.webp`, [56, 120, 324, 181]),
        text('bw-p4-cap1', 'Figure 1. Bamboo entrance arch and festive banderitas welcoming learners on Opening Day (Aug. 3, 2026).', [56, 306, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        image('bw-p4-img2', 'Cultural Stage Showcase', `${SP}sp-backdrop-buwan-ng-wika-cultural-stage-v1.webp`, [414, 120, 324, 181]),
        text('bw-p4-cap2', 'Figure 2. Main cultural stage dressed in woven sawali and native foliage for Sabayang Pagbigkas finals.', [414, 306, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        image('bw-p4-img3', 'Classroom Celebration', `${SP}sp-backdrop-buwan-ng-wika-classroom-celebration-v1.webp`, [56, 374, 324, 181]),
        text('bw-p4-cap3', 'Figure 3. Classroom literary contests and peer storytelling sessions conducted during Weeks 2 and 3.', [56, 560, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        image('bw-p4-img4', 'Capiz Veranda Exhibit', `${CL}bg-capiz-veranda-wide.webp`, [414, 374, 324, 182]),
        text('bw-p4-cap4', 'Figure 4. Heritage veranda exhibit gallery displaying winning essays, posters, and indigenous crafts.', [414, 560, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        shape('bw-p4-cert-rule', [56, 634, 682, 2], '#cbd5e1'),
        text('bw-p4-cert-txt', 'I hereby certify that the information, attendance statistics, and photographic records contained in this Narrative Accomplishment Report are true, accurate, and duly documented.', [56, 652, 682, 54], {
          size: 12, weight: '600', color: '#334155', style: 'italic', line: 1.45,
        }),
        text('bw-p4-sig-left', 'Prepared by:\n\nMARIA THERESA G. DELA CRUZ\nTeacher III / School Filipino Coordinator', [56, 732, 320, 110], {
          size: 12, weight: 'bold', color: '#0f172a', line: 1.45,
        }),
        text('bw-p4-sig-right', 'Reviewed by:\n\nROBERTO S. MAGBANUA\nMaster Teacher I / Curriculum Chairman', [418, 732, 320, 110], {
          size: 12, weight: 'bold', color: '#0f172a', line: 1.45,
        }),
        text('bw-p4-sig-center', 'Approved by:\n\nDR. REMEDIOS C. VILLANUEVA\nSchool Principal IV', [217, 874, 360, 110], {
          size: 12, weight: '800', color: '#7f1d1d', align: 'center', line: 1.45,
        }),
        shape('bw-p4-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('bw-p4-ftr-txt', 'San Isidro Central Elementary School  •  Buwan ng Wikang Pambansa 2026 Accomplishment Report          Page 4 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),
    ],
  }),

  report({
    id: 'narrative-nutrition-month-4p',
    name: 'Nutrition Month Narrative Report (4 Pages)',
    description:
      'Complete 4-page A4 National Nutrition Month Narrative Accomplishment Report with DepEd letterhead, rationale, weekly implementation matrix, chronological highlights, BMI & feeding program KPIs, contest winners, sustainability plan, and 4-photo documentation.',
    thumbnailColor: '#15803d',
    thumbnailGradient: 'linear-gradient(135deg, #14532d 0%, #16a34a 60%, #fde047 100%)',
    projectId: 'proj-narrative-nutrition-month-4p',
    projectName: 'Nutrition Month 2026 Narrative Report.pub',
    colorScheme: 'nature',
    pages: [
      page('nm-p1', 'Page 1 — Overview & Matrix', [
        shape('nm-p1-hdr-bg', [0, 0, 794, 138], '#14532d', { z: 1 }),
        shape('nm-p1-hdr-gold', [0, 138, 794, 6], '#facc15'),
        image('nm-p1-badge', 'Healthy Habit Badge', `${SP}sp-badge-nutrition-month-healthy-habit-v1.webp`, [56, 16, 54, 109], { z: 3, fit: 'contain' }),
        text('nm-p1-agency', 'REPUBLIC OF THE PHILIPPINES  •  DEPARTMENT OF EDUCATION\nRegion IV-A CALABARZON  •  Schools Division of Laguna  •  Mabuhay Elementary School', [128, 22, 610, 44], {
          size: 11, weight: 'bold', color: '#bbf7d0', valign: 'middle', line: 1.4,
        }),
        text('nm-p1-title', 'NUTRITION MONTH 2026 NARRATIVE REPORT', [128, 68, 610, 54], {
          size: 23, weight: '800', color: '#ffffff', valign: 'middle', line: 1.2,
        }),
        shape('nm-p1-meta-bg', [56, 160, 682, 104], '#f0fdf4', { z: 1, radius: 10 }),
        text('nm-p1-meta-left', 'Theme: “Healthy Diet, Gawing Habit — for Life!”\nInclusive Dates: July 1–31, 2026 (52nd Observance)\nVenue: School Canteen, Gulayan & Covered Court', [72, 170, 335, 84], {
          size: 12, weight: 'bold', color: '#14532d', valign: 'middle', line: 1.5,
        }),
        text('nm-p1-meta-right', 'Lead Unit: School Health & Nutrition / YES-O\nBeneficiaries: 518 Learners & 46 SBFP Recipients\nSchool Year: 2026–2027', [418, 170, 306, 84], {
          size: 12, weight: 'bold', color: '#14532d', valign: 'middle', line: 1.5,
        }),
        shape('nm-p1-s1-bar', [56, 284, 4, 22], '#15803d'),
        text('nm-p1-s1-hdr', 'I. RATIONALE & LEGAL BASIS', [70, 282, 668, 26], {
          size: 14, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('nm-p1-s1-body', 'In compliance with Presidential Decree No. 491 (Nutrition Act of the Philippines) and the National Nutrition Council (NNC) guidelines for the 52nd National Nutrition Month, Mabuhay Elementary School implemented a comprehensive month-long health, gardening, and nutrition education campaign. With the theme “Healthy Diet, Gawing Habit — for Life!”, the program sought to curb ultra-processed snack consumption, address wasting among school-aged children, and build lifelong Go, Grow, and Glow eating habits.', [70, 312, 668, 132], {
          size: 13, color: '#1e293b', line: 1.55,
        }),
        shape('nm-p1-s2-bar', [56, 458, 4, 22], '#15803d'),
        text('nm-p1-s2-hdr', 'II. PROGRAM OBJECTIVES', [70, 456, 668, 26], {
          size: 14, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('nm-p1-s2-body', '1. Complete baseline Body Mass Index (BMI) and nutritional status profiling for all 518 Kindergarten to Grade 6 learners to identify School-Based Feeding Program (SBFP) beneficiaries.\n2. Educate learners and parents on balanced Filipino meal portions using the FNRI Pinggang Pinoy framework.\n3. Revitalize 14 raised vegetable beds under Gulayan sa Paaralan to supply fresh malunggay, pechay, eggplant, and squash to the school canteen.\n4. Enforce DepEd Order No. 13, s. 2017 healthy food and beverage standards inside the school canteen.', [70, 486, 668, 156], {
          size: 13, color: '#1e293b', line: 1.55,
        }),
        shape('nm-p1-s3-bar', [56, 658, 4, 22], '#15803d'),
        text('nm-p1-s3-hdr', 'III. JULY 2026 WEEKLY IMPLEMENTATION MATRIX', [70, 656, 668, 26], {
          size: 14, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        shape('nm-p1-matrix-hdr-bg', [56, 692, 682, 32], '#14532d'),
        text('nm-p1-matrix-hdr-txt', 'WEEK / DATE                 KEY ACTIVITIES & INTERVENTIONS                                  TARGET GROUP', [70, 697, 654, 22], {
          size: 11, weight: '800', color: '#fef08a', valign: 'middle', line: 1.2, spacing: 0.6,
        }),
        shape('nm-p1-matrix-bg', [56, 724, 682, 298], '#f7fee7', { z: 1 }),
        text('nm-p1-matrix-body', 'Week 1 (Jul 1–3)\nNutrition Month Kick-Off Assembly, Baseline Height & Weight Profiling, and Pinggang Pinoy Classroom Orientation  —  All 518 Learners & Class Advisers\n\nWeek 2 (Jul 6–10)\nGulayan sa Paaralan Plot Turn-Over, Seedling Planting, Composting Demo, and Daily “Healthy Baon” Inspection  —  Grades 3–6 YES-O & Homeroom Sections\n\nWeek 3 (Jul 13–17)\nParent Cooking Demonstration (Budget-Friendly Malunggay & Munggo Dishes), Nutri-Quiz Bee, and Poster/Slogan Contest  —  PTA Parents & Grades 1–6\n\nWeek 4 (Jul 20–31)\nSBFP Canteen Feeding Kick-Off, Fruit & Vegetable Costume Parade, Nutri-Jingle Finals, and Culminating Awarding  —  Whole School, Barangay Health Workers & PTA', [70, 734, 654, 278], {
          size: 12, weight: '600', color: '#1e293b', line: 1.48,
        }),
        shape('nm-p1-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('nm-p1-ftr-txt', 'Mabuhay Elementary School  •  National Nutrition Month 2026 Accomplishment Report                    Page 1 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),

      page('nm-p2', 'Page 2 — Chronological Narrative', [
        shape('nm-p2-run-bar', [0, 0, 794, 54], '#14532d', { z: 1 }),
        text('nm-p2-run-txt', 'NATIONAL NUTRITION MONTH 2026  •  NARRATIVE OF IMPLEMENTATION', [56, 14, 682, 26], {
          size: 12, weight: '800', color: '#fef08a', valign: 'middle', line: 1.2, spacing: 1.1,
        }),
        text('nm-p2-sec-hdr', 'IV. IMPLEMENTATION HIGHLIGHTS & PROGRAM NARRATIVE', [56, 78, 682, 30], {
          size: 15, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        shape('nm-p2-a-bar', [56, 124, 4, 188], '#16a34a'),
        text('nm-p2-a-title', 'A. Baseline Nutritional Assessment & Kick-Off Assembly (July 1–3, 2026)', [72, 122, 666, 24], {
          size: 14, weight: '800', color: '#15803d', valign: 'middle', line: 1.2,
        }),
        text('nm-p2-a-body', 'Mabuhay Elementary School launched Nutrition Month on July 1 with a morning wellness warm-up led by MAPEH teachers and the YES-O student officers. During the first three days, class advisers and the School Health Coordinator conducted calibrated height and weight measurements for all 518 enrolled learners. Results were immediately encoded into the DepEd Nutritional Status Report, identifying 46 wasted and severely wasted learners for priority inclusion in the School-Based Feeding Program.', [72, 150, 666, 164], {
          size: 12.5, color: '#1e293b', line: 1.56,
        }),
        shape('nm-p2-b-bar', [56, 336, 4, 204], '#ca8a04'),
        text('nm-p2-b-title', 'B. Gulayan sa Paaralan Revitalization & Healthy Baon Check (July 6–10, 2026)', [72, 334, 666, 24], {
          size: 14, weight: '800', color: '#92400e', valign: 'middle', line: 1.2,
        }),
        text('nm-p2-b-body', 'Each grade level adopted two plots in the school garden, planting fast-growing indigenous vegetables including pechay, mustasa, okra, talong, sitaw, and malunggay cuttings donated by the Municipal Agriculture Office. Concurrently, homeroom teachers instituted a fun “Star Baon” stamp card rewarding learners who brought refillable water tumblers, fresh bananas or mangoes, and home-cooked viands instead of sugary drinks and packaged chips.', [72, 362, 666, 184], {
          size: 13, color: '#1e293b', line: 1.56,
        }),
        shape('nm-p2-c-bar', [56, 566, 4, 208], '#16a34a'),
        text('nm-p2-c-title', 'C. Parent Cooking Demonstration & Pinggang Pinoy Workshop (July 15, 2026)', [72, 564, 666, 24], {
          size: 14, weight: '800', color: '#15803d', valign: 'middle', line: 1.2,
        }),
        text('nm-p2-c-body', 'In partnership with the Barangay Nutrition Scholar (BNS) and Rural Health Unit midwife, the school hosted an interactive cooking demonstration attended by 94 parents and canteen staff. Facilitators showcased three low-cost, nutrient-dense recipes—Ginisang Munggo with Malunggay, Lumpiang Gulay, and Kalabasa Pancakes—demonstrating how families can build balanced Pinggang Pinoy plates under PHP 45 per serving.', [72, 592, 666, 188], {
          size: 13, color: '#1e293b', line: 1.56,
        }),
        shape('nm-p2-d-bar', [56, 800, 4, 204], '#b91c1c'),
        text('nm-p2-d-title', 'D. Culminating Parade, Nutri-Jingle & Canteen Feeding Launch (July 30, 2026)', [72, 798, 666, 24], {
          size: 14, weight: '800', color: '#991b1b', valign: 'middle', line: 1.2,
        }),
        text('nm-p2-d-body', 'The month-long celebration culminated on July 30 with a colorful Fruit and Vegetable Headdress Parade around the campus, followed by lively Nutri-Jingle performances by intermediate sections. Immediately after the program, the School Canteen served its inaugural fortified hot lunch—brown-and-white rice, sautéed garden greens, carrots, and ripe mango—to all 46 SBFP recipients.', [72, 826, 666, 182], {
          size: 13, color: '#1e293b', line: 1.56,
        }),
        shape('nm-p2-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('nm-p2-ftr-txt', 'Mabuhay Elementary School  •  National Nutrition Month 2026 Accomplishment Report                    Page 2 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),

      page('nm-p3', 'Page 3 — Outcomes & Sustainability', [
        shape('nm-p3-run-bar', [0, 0, 794, 54], '#14532d', { z: 1 }),
        text('nm-p3-run-txt', 'NATIONAL NUTRITION MONTH 2026  •  NUTRITIONAL BASELINE & PROGRAM OUTCOMES', [56, 14, 682, 26], {
          size: 12, weight: '800', color: '#fef08a', valign: 'middle', line: 1.2, spacing: 1.1,
        }),
        shape('nm-p3-s5-bar', [56, 78, 4, 22], '#15803d'),
        text('nm-p3-s5-hdr', 'V. NUTRITIONAL STATUS BASELINE & FEEDING COVERAGE', [70, 76, 668, 26], {
          size: 14, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        shape('nm-p3-k1-bg', [56, 112, 214, 84], '#f0fdf4', { z: 1, radius: 10 }),
        text('nm-p3-k1-num', '518 (100%)', [66, 122, 194, 36], {
          size: 24, weight: '800', color: '#15803d', align: 'center', valign: 'middle', line: 1.1,
        }),
        text('nm-p3-k1-lbl', 'LEARNERS WEIGHED', [66, 162, 194, 22], {
          size: 11, weight: '800', color: '#166534', align: 'center', valign: 'middle', line: 1.2, spacing: 0.9,
        }),
        shape('nm-p3-k2-bg', [290, 112, 214, 84], '#fef2f2', { z: 1, radius: 10 }),
        text('nm-p3-k2-num', '46 Learners', [300, 122, 194, 36], {
          size: 24, weight: '800', color: '#b91c1c', align: 'center', valign: 'middle', line: 1.1,
        }),
        text('nm-p3-k2-lbl', 'ENROLLED IN SBFP', [300, 162, 194, 22], {
          size: 11, weight: '800', color: '#991b1b', align: 'center', valign: 'middle', line: 1.2, spacing: 0.9,
        }),
        shape('nm-p3-k3-bg', [524, 112, 214, 84], '#fefce8', { z: 1, radius: 10 }),
        text('nm-p3-k3-num', '14 Plots', [534, 122, 194, 36], {
          size: 24, weight: '800', color: '#a16207', align: 'center', valign: 'middle', line: 1.1,
        }),
        text('nm-p3-k3-lbl', 'GULAYAN BEDS PLANTED', [534, 162, 194, 22], {
          size: 11, weight: '800', color: '#854d0e', align: 'center', valign: 'middle', line: 1.2, spacing: 0.9,
        }),
        text('nm-p3-bmi-body', '• Normal Nutritional Status:  448 Learners (86.5% of total enrollment)\n• Wasted (Moderately Underweight):  34 Learners (6.6%) — Enrolled in 120-day Canteen Feeding\n• Severely Wasted:  12 Learners (2.3%) — Enrolled in 120-day Canteen Feeding + RHU Vitamin Supplementation\n• Overweight / Obese:  24 Learners (4.6%) — Referred for active recess sports & sugar-free hydration counseling\n• Healthy Baon Compliance Rate:  Increased from 54% in Week 1 to 88% by Week 4 across all sections', [70, 210, 668, 142], {
          size: 12, weight: 'bold', color: '#1e293b', line: 1.56,
        }),
        shape('nm-p3-s6-bar', [56, 372, 4, 22], '#ca8a04'),
        text('nm-p3-s6-hdr', 'VI. CULMINATING CONTESTS & SPECIAL RECOGNITIONS', [70, 370, 668, 26], {
          size: 14, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('nm-p3-win-left', 'NUTRI-JINGLE COMPETITION (GRADES 4–6)\n1st Place: Grade 6 – Molave\n2nd Place: Grade 5 – Narra\n3rd Place: Grade 4 – Acacia\n\nNUTRI-QUIZ BEE\n1st Place: Ethan James M. Ramos (Grade 6 – Molave)\n2nd Place: Camille Joy A. Mercado (Grade 5 – Yakal)\n3rd Place: Nathan Kyle P. Soriano (Grade 6 – Kamagong)\n\nPOSTER & SLOGAN MAKING\nChampion: Bianca Nicole V. Castro (Grade 5 – Narra)', [70, 406, 325, 256], {
          size: 12, weight: '600', color: '#1e293b', line: 1.5,
        }),
        text('nm-p3-win-right', 'BEST GULAYAN SA PAARALAN CLASS PLOT\n1st Place: Grade 6 – Kamagong (Highest Leafy Yield)\n2nd Place: Grade 4 – Mahogany\n3rd Place: Grade 3 – Sampaguita\n\nMOST CONSISTENT “STAR BAON” SECTION\nPrimary Award: Grade 1 – Rosal (94% Compliance)\nIntermediate Award: Grade 5 – Yakal (92% Compliance)\n\nBEST FRUIT & VEGGIE HEADDRESS\nPrimary: Mia Angela R. Diaz (Grade 2 – Gumamela)\nIntermediate: Gabriel Lucas T. Ocampo (Grade 4 – Acacia)', [412, 406, 326, 256], {
          size: 12, weight: '600', color: '#1e293b', line: 1.5,
        }),
        shape('nm-p3-s7-bar', [56, 682, 4, 22], '#15803d'),
        text('nm-p3-s7-hdr', 'VII. CHALLENGES ENCOUNTERED & SUSTAINABILITY PLAN', [70, 680, 668, 26], {
          size: 14, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        text('nm-p3-rec-body', '1. Heavy Afternoon Rains Affecting Newly Transplanted Garden Seedlings\n• Challenge: Monsoon downpours during Week 2 washed away topsoil in two low-lying plots.\n• Action Taken & Plan: Installed bamboo border edging, organic rice-hull mulch, and simple rain-shelter netting for nursery trays.\n\n2. Off-Campus Street Vendors Selling Sweetened Drinks Outside the Gate\n• Challenge: Learners occasionally purchased sugary beverages before entering campus.\n• Action Taken & Plan: Coordinated with Barangay Officials to enforce a 100-meter healthy school zone and added two chilled drinking water refill stations near the covered court.\n\n3. Monthly Weight Monitoring for SBFP Beneficiaries\n• Sustainability Plan: Conduct monthly weight checks every last Friday of the month and harvest Gulayan produce every Tuesday and Thursday directly for the school feeding kitchen.', [70, 714, 668, 312], {
          size: 12, weight: '600', color: '#1e293b', line: 1.54,
        }),
        shape('nm-p3-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('nm-p3-ftr-txt', 'Mabuhay Elementary School  •  National Nutrition Month 2026 Accomplishment Report                    Page 3 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),

      page('nm-p4', 'Page 4 — Photo Documentation & Signatories', [
        shape('nm-p4-run-bar', [0, 0, 794, 54], '#14532d', { z: 1 }),
        text('nm-p4-run-txt', 'NATIONAL NUTRITION MONTH 2026  •  PHOTO DOCUMENTATION & CERTIFICATION', [56, 14, 682, 26], {
          size: 12, weight: '800', color: '#fef08a', valign: 'middle', line: 1.2, spacing: 1.1,
        }),
        shape('nm-p4-s8-bar', [56, 80, 4, 22], '#15803d'),
        text('nm-p4-s8-hdr', 'VIII. ANNOTATED PHOTO DOCUMENTATION', [70, 78, 668, 26], {
          size: 14, weight: '800', color: '#14532d', valign: 'middle', line: 1.2, spacing: 0.8,
        }),
        image('nm-p4-img1', 'Gulayan sa Paaralan Garden', `${SP}sp-backdrop-nutrition-month-school-garden-v1.webp`, [56, 120, 324, 181]),
        text('nm-p4-cap1', 'Figure 1. Revitalized Gulayan sa Paaralan raised vegetable beds tended by YES-O and grade-level sections.', [56, 306, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        image('nm-p4-img2', 'Healthy Canteen Setup', `${SP}sp-backdrop-nutrition-month-healthy-canteen-v1.webp`, [414, 120, 324, 181]),
        text('nm-p4-cap2', 'Figure 2. School Canteen serving balanced Go, Grow, and Glow meals during the SBFP feeding launch.', [414, 306, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        image('nm-p4-img3', 'Fruit & Vegetable Market Booth', `${SP}sp-backdrop-nutrition-month-fruit-market-v1.webp`, [56, 374, 324, 181]),
        text('nm-p4-cap3', 'Figure 3. Fresh harvest and Pinggang Pinoy nutrition exhibit mounted for learners and parent visitors.', [56, 560, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        image('nm-p4-img4', 'Parent Cooking Demonstration', `${SP}sp-backdrop-nutrition-month-cooking-demo-v1.webp`, [414, 374, 324, 181]),
        text('nm-p4-cap4', 'Figure 4. Parent cooking demonstration showcasing affordable malunggay and munggo recipes (July 15, 2026).', [414, 560, 324, 44], {
          size: 11, weight: '600', color: '#475569', style: 'italic', line: 1.35,
        }),
        shape('nm-p4-cert-rule', [56, 634, 682, 2], '#cbd5e1'),
        text('nm-p4-cert-txt', 'I hereby certify that the nutritional baseline figures, activity narratives, and photographic documentation presented in this report accurately reflect the school’s July 2026 Nutrition Month implementation.', [56, 652, 682, 54], {
          size: 12, weight: '600', color: '#334155', style: 'italic', line: 1.45,
        }),
        text('nm-p4-sig-left', 'Prepared by:\n\nJENNIFER L. MACAPAGAL, RN\nSchool Health & Nutrition Coordinator', [56, 732, 320, 110], {
          size: 12, weight: 'bold', color: '#0f172a', line: 1.45,
        }),
        text('nm-p4-sig-right', 'Concurred by:\n\nEDUARDO M. EVANGELISTA\nSBFP Focal Person / GPTA President', [418, 732, 320, 110], {
          size: 12, weight: 'bold', color: '#0f172a', line: 1.45,
        }),
        text('nm-p4-sig-center', 'Approved by:\n\nARNEL B. TOLENTINO, EdD\nSchool Principal III', [217, 874, 360, 110], {
          size: 12, weight: '800', color: '#14532d', align: 'center', line: 1.45,
        }),
        shape('nm-p4-ftr-bg', [0, 1072, 794, 51], '#f8fafc', { z: 1 }),
        text('nm-p4-ftr-txt', 'Mabuhay Elementary School  •  National Nutrition Month 2026 Accomplishment Report                    Page 4 of 4', [56, 1084, 682, 26], {
          size: 11, weight: 'bold', color: '#64748b', valign: 'middle', line: 1.2,
        }),
      ]),
    ],
  }),
];
