import type { TemplateDefinition } from './templates';
import type {
  DocumentProject,
  ImageElement,
  Page,
  PageMargins,
  ShapeElement,
  TextElement,
} from '../types/publisher';

const SP = './asset-packs/school-programs-v1/full/';
const CL = './asset-packs/champs-cultural-v1/full/';

type Box = readonly [x: number, y: number, width: number, height: number];
type TextOptions = {
  color: string;
  size: number;
  weight?: TextElement['fontWeight'];
  font?: string;
  style?: TextElement['fontStyle'];
  align?: TextElement['textAlign'];
  valign?: TextElement['verticalAlign'];
  columns?: TextElement['columns'];
  gap?: number;
  line?: number;
  spacing?: number;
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
  fontFamily: opts.font ?? 'Plus Jakarta Sans',
  fontSize: opts.size,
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
  // These are authored pack elements; their artwork and proportions are part of the layout.
  locked: true,
});

const MARGINS: PageMargins = { top: 28, right: 44, bottom: 28, left: 44 };
const page = (id: string, name: string, elements: Page['elements']): Page => ({
  id,
  name,
  width: 794,
  height: 1123,
  orientation: 'portrait',
  backgroundColor: '#fcfbf9',
  margins: { ...MARGINS },
  guides: [],
  elements,
});

const paper = (args: {
  id: string;
  name: string;
  description: string;
  thumbnailColor: string;
  thumbnailGradient: string;
  projectId: string;
  projectName: string;
  colorScheme: DocumentProject['colorScheme'];
  pages: Page[];
}): TemplateDefinition => ({
  id: args.id,
  name: args.name,
  description: args.description,
  category: 'Newsletter',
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

const eng = {
  ink: '#0f172a',
  blue: '#1e3a8a',
  red: '#b91c1c',
  teal: '#0f766e',
  orange: '#ea580c',
  gold: '#d97706',
  body: '#1e293b',
  caption: '#475569',
  slate: '#64748b',
};
const fil = {
  ink: '#0f172a',
  blue: '#7f1d1d',
  red: '#991b1b',
  teal: '#0f766e',
  orange: '#ea580c',
  gold: '#b45309',
  body: '#1e293b',
  caption: '#475569',
  slate: '#64748b',
};

const PRESS_BADGE = `${SP}cp-sticker-press-badge.webp`;
const EDITORIAL_PEN = `${SP}cp-sticker-editorial-pen.webp`;
const EDITORIAL_CARTOON = `${SP}cp-editorial-cartoon-media-literacy.webp`;
const STUDENT_JOURNALISTS = `${SP}cp-photo-student-journalists.webp`;
const FLOOD_BUOY = `${SP}cp-photo-robotics-flood-buoy.webp`;
const BASKETBALL = `${SP}cp-photo-district-basketball.webp`;

const editorialArtHeight = 176;
const editorialArtWidth = editorialArtHeight * (1199 / 1312);
const editorialArtX = 294 + (456 - editorialArtWidth) / 2;

const englishPage1 = (): Page => page('cp-en-p1', 'Page 1 — Front Page News', [
  shape('cpe-p1-top-bar', [44, 28, 706, 24], eng.ink, { z: 1 }),
  text('cpe-p1-top-txt', 'OFFICIAL STUDENT PUBLICATION OF SAN ISIDRO NATIONAL HIGH SCHOOL  •  DEPED REGION III', [54, 32, 686, 16], {
    size: 10, weight: '800', color: '#f8fafc', align: 'center', valign: 'middle', line: 1.2, spacing: 1.3,
  }),
  picture('cpe-p1-press-pass', 'Campus Press Pass', PRESS_BADGE, [46, 56, 42, 63], { fit: 'contain' }),
  text('cpe-p1-masthead', 'THE TORCHBEARER', [96, 58, 602, 60], {
    size: 44, weight: 'bold', font: 'Lora', color: eng.ink, align: 'center', valign: 'middle', line: 1.05, spacing: 2,
  }),
  picture('cpe-p1-editorial-pen', 'Editorial Fountain Pen', EDITORIAL_PEN, [706, 65, 46, 46], { fit: 'contain' }),
  shape('cpe-p1-rule-top', [44, 126, 706, 3], eng.ink),
  text('cpe-p1-dateline', 'VOL. XXIV, NO. 1   |   FIRST QUARTER ISSUE • SY 2026–2027   |   SAN ISIDRO, BULACAN   |   STUDENT EDITION', [44, 132, 706, 20], {
    size: 10, weight: '800', color: '#334155', align: 'center', valign: 'middle', line: 1.2, spacing: 1.1,
  }),
  shape('cpe-p1-rule-bot', [44, 155, 706, 1.5], '#64748b'),
  shape('cpe-p1-kicker-bg', [44, 168, 246, 22], eng.red, { radius: 4 }),
  text('cpe-p1-kicker', 'BANNER NEWS  •  SUSTAINABILITY', [50, 171, 234, 16], {
    size: 10, weight: '800', color: '#ffffff', align: 'center', valign: 'middle', line: 1.1, spacing: 1,
  }),
  text('cpe-p1-headline', 'Student-Led Solar Hydroponics Farm Powers School Canteen Feeding Program', [44, 196, 706, 68], {
    size: 27, weight: 'bold', font: 'Lora', color: eng.ink, line: 1.15,
  }),
  picture('cpe-p1-lead-photo', 'Lead Story — School Garden', `${SP}sp-backdrop-nutrition-month-school-garden-v1.webp`, [44, 274, 462, 258]),
  text('cpe-p1-lead-cap', 'GREEN HARVEST. Student officers of the Youth for Environment in Schools Organization (YES-O) tend raised organic vegetable beds supplying fresh produce to the school kitchen. (Photo by Campus Lens)', [44, 536, 462, 40], {
    size: 10, weight: '600', style: 'italic', color: eng.caption, line: 1.32,
  }),
  text('cpe-p1-lead-byline', 'By CLARISSE JOY MENDOZA, News Editor', [44, 580, 462, 18], {
    size: 11, weight: '800', color: eng.blue, valign: 'middle',
  }),
  text('cpe-p1-lead-body', 'SAN ISIDRO — Over 60 student volunteers from the Youth for Environment in Schools Organization (YES-O) have turned an idle courtyard lot into a solar-irrigated vegetable garden now supplying 40 percent of the leafy greens used in the daily School-Based Feeding Program.\n\nEquipped with a 300-watt solar water pump assembled during their TLE electronics practicum, the 14 raised beds yield weekly harvests of pechay, malunggay, okra, and eggplant.\n\n“We wanted our science lessons to solve a real need right here on campus,” said Grade 10 YES-O President Marco Bautista. Principal Dr. Remedios Villanueva commended the initiative as a model for youth-led food security and environmental stewardship.', [44, 602, 462, 266], {
    size: 11.5, color: eng.body, columns: 2, gap: 18, line: 1.46,
  }),
  shape('cpe-p1-col-rule', [518, 274, 1.5, 590], '#cbd5e1'),
  picture('cpe-p1-pressroom-photo', 'Student Journalists on Assignment', STUDENT_JOURNALISTS, [530, 274, 220, 123.75]),
  text('cpe-p1-sec-head', 'Peer Reading Clinics Boost Grade 7 Literacy Scores', [530, 404, 220, 44], {
    size: 15.5, weight: 'bold', font: 'Lora', color: eng.ink, line: 1.16,
  }),
  text('cpe-p1-sec-byline', 'By Sofia Nicole Reyes', [530, 451, 220, 16], {
    size: 10, weight: '800', color: eng.red, valign: 'middle',
  }),
  text('cpe-p1-sec-body', 'Twice-weekly peer reading sessions led by Senior High honor students helped 48 Grade 7 learners move from frustration to instructional reading levels in the latest Phil-IRI assessment.\n\nHeld every Tuesday and Thursday afternoon at the Treehouse Reading Corner, the program pairs leveled Filipino and English storybooks with guided comprehension journals.', [530, 472, 220, 110], {
    size: 10, color: eng.body, line: 1.28,
  }),
  shape('cpe-p1-brief-bg', [530, 588, 220, 276], '#f1f5f9', { z: 1, radius: 8 }),
  text('cpe-p1-brief-hdr', 'CAMPUS NEWS IN BRIEF', [542, 600, 196, 20], {
    size: 11, weight: '800', color: eng.blue, valign: 'middle', spacing: 1,
  }),
  text('cpe-p1-brief-body', '• Brigada Eskwela Hits 98% Turnout\nMore than 420 parents and alumni helped repaint 24 classrooms ahead of opening week.\n\n• Math & Science Team Advances\nFour campus finalists qualified for the Regional Science Fair in Malolos.\n\n• Extended Library Hours\nThe main reading hall now stays open until 5:00 PM on weekdays for student research.', [542, 626, 196, 228], {
    size: 10.5, weight: '600', color: eng.body, line: 1.4,
  }),
  shape('cpe-p1-idx-rule', [44, 880, 706, 3], eng.ink),
  shape('cpe-p1-idx1-bg', [44, 894, 224, 164], '#eff6ff', { z: 1, radius: 8 }),
  text('cpe-p1-idx1-txt', 'PAGE 2  •  OPINION & EDITORIAL\n\nBeyond Screens: Teaching Students How to Question\nPlus: Editorial Board Staff Box & Campus Pulse Student Poll on Lunchtime Phone-Free Zones.', [56, 904, 200, 144], {
    size: 10.5, weight: '600', color: eng.blue, line: 1.42,
  }),
  shape('cpe-p1-idx2-bg', [285, 894, 224, 164], '#fef3c7', { z: 1, radius: 8 }),
  text('cpe-p1-idx2-txt', 'PAGE 3  •  FEATURE & LITERARY\n\nThreads of Memory: Young Weavers Keep Heritage Alive\nPlus: Student Literary Folio (Poetry & Flash Fiction) and Campus Reading Nook Makeover.', [297, 904, 200, 144], {
    size: 10.5, weight: '600', color: '#78350f', line: 1.42,
  }),
  shape('cpe-p1-idx3-bg', [526, 894, 224, 164], '#fef2f2', { z: 1, radius: 8 }),
  text('cpe-p1-idx3-txt', 'PAGE 4  •  SCI-TECH & SPORTS\n\nGrade 10 Inventors Build Flood Early-Warning Buoy\nPlus: Tigers Rally in Final Quarter to Clinch District Basketball Crown, 68–64.', [538, 904, 200, 144], {
    size: 10.5, weight: '600', color: '#7f1d1d', line: 1.42,
  }),
  text('cpe-p1-ftr', 'THE TORCHBEARER  •  SAN ISIDRO NATIONAL HIGH SCHOOL  •  FRONT PAGE                                              PAGE 1', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: eng.slate, valign: 'middle',
  }),
]);

const englishPage2 = (): Page => page('cp-en-p2', 'Page 2 — Opinion & Editorial', [
  text('cpe-p2-hdr', 'THE TORCHBEARER  •  OPINION & EDITORIAL                                                                              PAGE 2', [44, 30, 706, 26], {
    size: 11, weight: '800', color: eng.ink, valign: 'middle', spacing: 1,
  }),
  shape('cpe-p2-hdr-rule', [44, 62, 706, 3], eng.ink),
  shape('cpe-p2-staff-bg', [44, 80, 230, 556], '#f1f5f9', { z: 1, radius: 8 }),
  shape('cpe-p2-staff-hdr-bg', [44, 80, 230, 32], eng.blue),
  text('cpe-p2-staff-hdr', 'EDITORIAL BOARD  •  SY 2026–2027', [54, 86, 210, 20], {
    size: 10, weight: '800', color: '#ffffff', align: 'center', valign: 'middle', spacing: 0.8,
  }),
  text('cpe-p2-staff-body', 'Editor-in-Chief\nAlthea Mae D. Santos\n\nAssociate Editor\nSofia Nicole M. Reyes\n\nManaging Editor\nLiam Gabriel R. Cruz\n\nNews Editor\nClarisse Joy P. Mendoza\n\nFeature & Literary Editor\nKatrina Rose B. Navarro\n\nScience & Technology Editor\nEthan James M. Ramos\n\nSports Editor\nRafael Luis T. Villanueva\n\nChief Photojournalist\nMarco Antonio L. Bautista\n\nLayout & Graphics Artist\nHannah Grace S. Aquino\n\nSchool Paper Adviser\nMaria Theresa G. Dela Cruz\n\nPrincipal / Technical Consultant\nDr. Remedios C. Villanueva', [56, 122, 206, 500], {
    size: 10.5, weight: '600', color: eng.body, line: 1.38,
  }),
  shape('cpe-p2-poll-bg', [44, 652, 230, 406], '#fef2f2', { z: 1, radius: 8 }),
  shape('cpe-p2-poll-hdr-bg', [44, 652, 230, 32], eng.red),
  text('cpe-p2-poll-hdr', 'CAMPUS PULSE  •  STUDENT POLL', [54, 658, 210, 20], {
    size: 10, weight: '800', color: '#ffffff', align: 'center', valign: 'middle', spacing: 0.8,
  }),
  text('cpe-p2-poll-body', 'Question (n = 320 students):\n“Should classrooms keep a phone-free basket during instructional hours?”\n\n• YES — 68% (218 votes)\n• NO — 21% (67 votes)\n• UNDECIDED — 11% (35 votes)\n\nStudent Voices:\n“Without notifications buzzing every minute, group discussions finish twice as fast.” — Grade 9 Rizal\n\n“Phones help us look up terms quickly, so clear teacher rules work better than a total ban.” — Grade 11 STEM', [56, 694, 206, 352], {
    size: 10.5, weight: '600', color: '#450a0a', line: 1.42,
  }),
  text('cpe-p2-ed-kicker', 'EDITORIAL', [294, 80, 456, 18], {
    size: 11, weight: '800', color: eng.red, valign: 'middle', spacing: 1.4,
  }),
  text('cpe-p2-ed-title', 'Beyond Screens: Teaching Students How to Question, Not Just Scroll', [294, 102, 456, 60], {
    size: 24, weight: 'bold', font: 'Lora', color: eng.ink, line: 1.16,
  }),
  shape('cpe-p2-cart-bg', [294, 170, 456, 184], '#eff6ff', { z: 1, radius: 8 }),
  shape('cpe-p2-cart-left-accent', [314, 230, 4, 36], eng.blue, { z: 2 }),
  text('cpe-p2-cart-left-copy', 'PAUSE\nCheck the source', [326, 222, 104, 54], {
    size: 10.5, weight: '800', color: eng.blue, valign: 'middle', line: 1.3,
  }),
  picture('cpe-p2-media-literacy-cartoon', 'Media Literacy Editorial Cartoon', EDITORIAL_CARTOON, [editorialArtX, 174, editorialArtWidth, editorialArtHeight], { fit: 'contain' }),
  shape('cpe-p2-cart-right-accent', [608, 230, 4, 36], eng.red, { z: 2 }),
  text('cpe-p2-cart-right-copy', 'VERIFY\nBefore you share', [620, 222, 118, 54], {
    size: 10.5, weight: '800', color: eng.red, valign: 'middle', line: 1.3,
  }),
  text('cpe-p2-cart-cap', 'EDITORIAL ILLUSTRATION. Information literacy turns passive scrolling into informed student voice. (Art by Hannah Aquino)', [294, 358, 456, 28], {
    size: 10, weight: '600', style: 'italic', color: eng.caption, valign: 'middle',
  }),
  text('cpe-p2-ed-body', 'Every morning before the first bell rings, hundreds of students already know what is trending online—yet many struggle to tell a verified news report from an algorithm-driven rumor. Access to information has never been faster, but speed without discernment is a trap.\n\nCampus journalism exists precisely to bridge that gap. When student writers verify quotes, cross-check public school data, and listen to every sector of the campus, they practice habits every citizen needs.\n\nWe urge both teachers and student clubs to integrate fact-checking workshops into homeroom and library periods. Technology should amplify young voices, never replace independent thought.', [294, 386, 456, 318], {
    size: 11.5, color: eng.body, columns: 2, gap: 18, line: 1.46,
  }),
  shape('cpe-p2-mid-rule', [294, 716, 456, 2], eng.ink),
  text('cpe-p2-col-kicker', 'OPINION COLUMN  •  CAMPUS PERSPECTIVES', [294, 730, 456, 18], {
    size: 10.5, weight: '800', color: eng.blue, valign: 'middle', spacing: 1.1,
  }),
  text('cpe-p2-col-title', 'Why Every Barangay Needs a Youth Reading Hub', [294, 752, 456, 28], {
    size: 18, weight: 'bold', font: 'Lora', color: eng.ink, valign: 'middle',
  }),
  text('cpe-p2-col-byline', 'By SOFIA NICOLE M. REYES, Associate Editor', [294, 784, 456, 16], {
    size: 10.5, weight: '800', color: eng.caption, valign: 'middle',
  }),
  text('cpe-p2-col-body', 'Once the school gate closes at five in the afternoon, many students in outlying sitios lose their only quiet space to read, review, or borrow books. Not every household has high-speed internet or a dedicated study desk.\n\nImagine if each barangay hall converted one shaded corner into an evening reading hub stocked with donated textbooks, local periodicals, and solar lamps—staffed on rotation by Sangguniang Kabataan volunteers and student tutors. Literacy thrives when the whole community keeps the light on after class.', [294, 806, 456, 252], {
    size: 11.5, color: eng.body, columns: 2, gap: 18, line: 1.45,
  }),
  text('cpe-p2-ftr', 'THE TORCHBEARER  •  SAN ISIDRO NATIONAL HIGH SCHOOL  •  OPINION & EDITORIAL                                   PAGE 2', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: eng.slate, valign: 'middle',
  }),
]);

const englishPage3 = (): Page => page('cp-en-p3', 'Page 3 — Feature & Literary', [
  text('cpe-p3-hdr', 'THE TORCHBEARER  •  FEATURE & LITERARY                                                                               PAGE 3', [44, 30, 706, 26], {
    size: 11, weight: '800', color: eng.ink, valign: 'middle', spacing: 1,
  }),
  shape('cpe-p3-hdr-rule', [44, 62, 706, 3], eng.ink),
  text('cpe-p3-fkicker', 'COVER FEATURE  •  CULTURE & HERITAGE', [44, 78, 706, 18], {
    size: 11, weight: '800', color: eng.gold, valign: 'middle', spacing: 1.3,
  }),
  text('cpe-p3-ftitle', 'Threads of Memory: How Young Weavers Are Keeping Local Heritage Alive', [44, 100, 706, 64], {
    size: 26, weight: 'bold', font: 'Lora', color: eng.ink, line: 1.15,
  }),
  text('cpe-p3-fdeck', 'Inside the Friday afternoon cultural workshop where teenagers trade mobile games for traditional looms, bamboo instruments, and local oral history.', [44, 168, 706, 36], {
    size: 13, font: 'Lora', style: 'italic', color: eng.caption, line: 1.35,
  }),
  picture('cpe-p3-fphoto', 'Capiz Veranda Feature Photo', `${CL}bg-capiz-veranda-wide.webp`, [44, 214, 330, 186]),
  text('cpe-p3-fcap', 'LIVING HERITAGE. The school’s capiz veranda gallery hosts weekly weaving, rondalla, and folk storytelling sessions.', [44, 404, 330, 30], {
    size: 10, weight: '600', style: 'italic', color: eng.caption, line: 1.3,
  }),
  shape('cpe-p3-pq-bg', [44, 444, 330, 112], '#fef3c7', { z: 1, radius: 8 }),
  shape('cpe-p3-pq-bar', [44, 444, 5, 112], eng.gold),
  text('cpe-p3-pq-txt', '“Every geometric pattern we weave carries the patience and memory of our grandparents’ hands.”\n— Katrina Navarro, Grade 10 Cultural Guild', [60, 454, 302, 92], {
    size: 13, weight: 'bold', font: 'Lora', style: 'italic', color: '#78350f', valign: 'middle', line: 1.38,
  }),
  text('cpe-p3-fbyline', 'By KATRINA ROSE B. NAVARRO, Feature Editor', [392, 214, 358, 18], {
    size: 11, weight: '800', color: eng.gold, valign: 'middle',
  }),
  text('cpe-p3-fbody', 'In the quiet breeze of the school’s capiz veranda, the rhythmic clack of wooden shuttles replaces the usual hum of smartphones. Every Friday after dismissal, twenty-five junior and senior high students gather with local artisan Lola Carmen Dimaculangan to learn traditional hablon and banig patterns.\n\nWhat began as a small Buwan ng Wika exhibit has grown into a year-round Student Cultural Guild. Members document local folk songs, restore vintage bamboo flutes, and weave bookmarks sold to fund library acquisitions.\n\nFor many teens, the workshop is a bridge between generations—proving that heritage is not a museum relic, but a living craft shaped by young hands.', [392, 238, 358, 320], {
    size: 11.5, color: eng.body, line: 1.48,
  }),
  shape('cpe-p3-div', [44, 574, 706, 3], eng.ink),
  shape('cpe-p3-lit-bg', [44, 590, 340, 468], '#f8fafc', { z: 1, radius: 8 }),
  shape('cpe-p3-lit-hdr-bg', [44, 590, 340, 30], eng.ink),
  text('cpe-p3-lit-hdr', 'LITERARY FOLIO  •  POETRY & FLASH FICTION', [56, 595, 316, 20], {
    size: 10, weight: '800', color: '#fde68a', align: 'center', valign: 'middle', spacing: 0.9,
  }),
  text('cpe-p3-poem', 'LANTERNS ALONG THE RIVERBANK\nBy Althea Mae D. Santos (Grade 10 – Rizal)\n\nWe fold the morning paper into boats,\nAnd set them drifting past the bamboo pier;\nEach crease a quiet promise as it floats,\nThat every distant harbor will draw near.\nWith ink-stained fingers and a steady gaze,\nWe chart the dawn beyond our quiet town.', [60, 632, 308, 196], {
    size: 11.5, font: 'Lora', style: 'italic', color: eng.body, line: 1.44,
  }),
  text('cpe-p3-flash', 'THE MARGIN NOTES (Flash Fiction)\nBy Liam Gabriel R. Cruz (Grade 9 – Bonifacio)\n\nInside the third-hand algebra book, penciled arrows guided Mara past every tricky proof. On the last page, a tiny note read: “Pass this on when you conquer Chapter 8.” Before returning the book in March, Mara smiled and added her own encouraging tip for the next reader.', [60, 838, 308, 206], {
    size: 11, color: '#334155', line: 1.44,
  }),
  shape('cpe-p3-spot-hdr-bg', [404, 590, 346, 30], eng.blue),
  text('cpe-p3-spot-hdr', 'CAMPUS SPOTLIGHT  •  CREATIVE SPACES', [416, 595, 322, 20], {
    size: 10, weight: '800', color: '#ffffff', align: 'center', valign: 'middle', spacing: 0.9,
  }),
  picture('cpe-p3-spot-img', 'Reading Corner Makeover', `${SP}sp-backdrop-buwan-ng-wika-reading-corner-v1.webp`, [404, 630, 346, 193]),
  text('cpe-p3-spot-title', 'Student Artists Transform Hallway Alcove Into Bamboo Reading Nook', [404, 832, 346, 44], {
    size: 16, weight: 'bold', font: 'Lora', color: eng.ink, line: 1.2,
  }),
  text('cpe-p3-spot-body', 'Using woven banig mats, recycled wooden crates, and hand-painted murals, members of the Visual Arts Club turned an empty wing into a cozy open-shelf reading lounge. Over 300 donated storybooks and graphic novels are now available for free recess borrowing.', [404, 882, 346, 174], {
    size: 11.5, color: eng.body, line: 1.46,
  }),
  text('cpe-p3-ftr', 'THE TORCHBEARER  •  SAN ISIDRO NATIONAL HIGH SCHOOL  •  FEATURE & LITERARY                                    PAGE 3', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: eng.slate, valign: 'middle',
  }),
]);

const englishPage4 = (): Page => page('cp-en-p4', 'Page 4 — Sci-Tech & Sports', [
  text('cpe-p4-hdr', 'THE TORCHBEARER  •  SCIENCE, TECHNOLOGY & SPORTS                                                                 PAGE 4', [44, 30, 706, 26], {
    size: 11, weight: '800', color: eng.ink, valign: 'middle', spacing: 1,
  }),
  shape('cpe-p4-hdr-rule', [44, 62, 706, 3], eng.ink),
  shape('cpe-p4-sci-bar', [44, 78, 706, 28], eng.teal),
  text('cpe-p4-sci-bar-txt', 'SCIENCE, TECHNOLOGY & CAMPUS INNOVATION', [56, 83, 682, 18], {
    size: 11, weight: '800', color: '#ffffff', valign: 'middle', spacing: 1.2,
  }),
  text('cpe-p4-sci-title', 'Grade 10 Inventors Build Low-Cost Flood Early-Warning Buoy Using Recycled Materials', [44, 116, 706, 58], {
    size: 22, weight: 'bold', font: 'Lora', color: eng.ink, line: 1.18,
  }),
  text('cpe-p4-sci-byline', 'By ETHAN JAMES M. RAMOS, Science & Tech Editor', [44, 178, 446, 18], {
    size: 10.5, weight: '800', color: eng.teal, valign: 'middle',
  }),
  text('cpe-p4-sci-body', 'A three-student robotics team has developed “AGOS-1,” a solar-powered ultrasonic water-level sensor housed inside a sealed HDPE buoy, designed to alert low-lying school campuses and nearby barangays before flash floods reach classroom floors.\n\nBuilt for under PHP 1,850 using open-source microcontrollers and recycled PVC flotation chambers, the prototype transmits real-time depth readings via SMS and triggers a high-decibel beacon when creek levels rise above critical thresholds.\n\nTested during last month’s monsoon rains, the device earned 1st Place in the Division Science and Technology Fair Robotics Category.', [44, 202, 446, 332], {
    size: 11.5, color: eng.body, columns: 2, gap: 16, line: 1.45,
  }),
  picture('cpe-p4-sci-img', 'Student Inventors Testing Flood-Warning Buoy', FLOOD_BUOY, [506, 182, 244, 137.25]),
  text('cpe-p4-sci-cap', 'LAB BENCH. Students calibrate the solar flood sensor in the ICT lab.', [506, 322, 244, 30], {
    size: 10, weight: '600', style: 'italic', color: eng.caption, line: 1.3,
  }),
  shape('cpe-p4-sci-box', [506, 360, 244, 174], '#f0fdfa', { z: 1, radius: 8 }),
  text('cpe-p4-sci-box-txt', 'HOW AGOS-1 WORKS\n• Ultrasonic Sensor: Measures water rise within ±2 mm accuracy.\n• Solar Reserve: 6V panel runs 72 hours without direct sunlight.\n• Dual Alert: Local siren + automated SMS to DRRM coordinators.', [518, 370, 220, 154], {
    size: 10.5, weight: '600', color: '#134e4a', line: 1.42,
  }),
  shape('cpe-p4-mid-rule', [44, 552, 706, 4], eng.ink),
  shape('cpe-p4-spt-bar', [44, 570, 706, 28], eng.orange),
  text('cpe-p4-spt-bar-txt', 'CAMPUS SPORTS  •  DISTRICT ATHLETIC MEET CHAMPIONSHIP', [56, 575, 682, 18], {
    size: 11, weight: '800', color: '#ffffff', valign: 'middle', spacing: 1.2,
  }),
  text('cpe-p4-spt-title', 'Tigers Rally in Final Quarter to Capture District Basketball Crown, 68–64', [44, 608, 706, 58], {
    size: 23, weight: 'bold', font: 'Lora', color: eng.ink, line: 1.18,
  }),
  text('cpe-p4-spt-byline', 'By RAFAEL LUIS T. VILLANUEVA, Sports Editor', [44, 670, 446, 18], {
    size: 10.5, weight: '800', color: '#c2410c', valign: 'middle',
  }),
  text('cpe-p4-spt-body', 'Trailing by nine points entering the fourth period, the San Isidro Tigers unleashed a relentless full-court press and a 15–2 scoring run to stun the defending champion Sta. Cruz Falcons, 68–64, before a packed municipal gymnasium.\n\nTeam captain Rafael Villanueva scored 11 of his game-high 22 points in the final six minutes, including a clutch corner three-pointer with 38 seconds remaining that put San Isidro ahead for good.\n\n“Our defense never panicked even when shots weren’t falling early,” Coach Roberto Magbanua said. With the victory, the Tigers advance to the Provincial Meet next month alongside the school’s undefeated girls’ volleyball squad.', [44, 694, 446, 364], {
    size: 11.5, color: eng.body, columns: 2, gap: 16, line: 1.46,
  }),
  shape('cpe-p4-box-bg', [506, 674, 244, 384], eng.ink, { z: 1, radius: 10 }),
  picture('cpe-p4-basketball-photo', 'District Basketball Championship Action', BASKETBALL, [520, 686, 216, 162]),
  text('cpe-p4-box-score', 'CHAMPIONSHIP BOX SCORE\n\nSan Isidro Tigers: 68\n(14 • 16 • 15 • 23)\n\nSta. Cruz Falcons: 64\n(18 • 17 • 19 • 10)\n\nFINALS MVP\nRafael Villanueva (22 pts, 9 reb, 5 ast, 3 stl)', [520, 856, 216, 190], {
    size: 10.5, weight: '600', color: '#fef3c7', align: 'center', line: 1.34,
  }),
  text('cpe-p4-ftr', 'THE TORCHBEARER  •  SAN ISIDRO NATIONAL HIGH SCHOOL  •  SCI-TECH & SPORTS                                      PAGE 4', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: eng.slate, valign: 'middle',
  }),
]);

const filipinoPage1 = (): Page => page('cp-fil-p1', 'Pahina 1 — Balita', [
  shape('cpf-p1-top-bar', [44, 28, 706, 24], fil.blue, { z: 1 }),
  text('cpf-p1-top-txt', 'OPISYAL NA PAHAYAGANG PANGKAMPUS NG MATAAS NA PAARALAN NG SAN ISIDRO  •  REHIYON III', [54, 32, 686, 16], {
    size: 10, weight: '800', color: '#fef3c7', align: 'center', valign: 'middle', line: 1.2, spacing: 1.2,
  }),
  picture('cpf-p1-press-pass', 'Campus Press Pass', PRESS_BADGE, [46, 56, 42, 63], { fit: 'contain' }),
  text('cpf-p1-masthead', 'ANG TANGLAW', [96, 58, 602, 60], {
    size: 46, weight: 'bold', font: 'Lora', color: fil.blue, align: 'center', valign: 'middle', line: 1.05, spacing: 2.5,
  }),
  picture('cpf-p1-editorial-pen', 'Editorial Fountain Pen', EDITORIAL_PEN, [706, 65, 46, 46], { fit: 'contain' }),
  shape('cpf-p1-rule-top', [44, 126, 706, 3], fil.blue),
  text('cpf-p1-dateline', 'TOMO XXIV, BLG. 1   |   UNANG MARKAHAN • TP 2026–2027   |   SAN ISIDRO, BULACAN   |   EDISYONG PANG-MAG-AARAL', [44, 132, 706, 20], {
    size: 10, weight: '800', color: '#450a0a', align: 'center', valign: 'middle', line: 1.2, spacing: 1,
  }),
  shape('cpf-p1-rule-bot', [44, 155, 706, 1.5], fil.gold),
  shape('cpf-p1-kicker-bg', [44, 168, 240, 22], fil.red, { radius: 4 }),
  text('cpf-p1-kicker', 'PANGUNAHING BALITA  •  KULTURA', [50, 171, 228, 16], {
    size: 10, weight: '800', color: '#fef3c7', align: 'center', valign: 'middle', line: 1.1, spacing: 1,
  }),
  text('cpf-p1-headline', '“Sulok ng Wika” at Katutubong Sining, Pinangunahan ang Pagdiriwang ng Buwan ng Wika', [44, 196, 706, 68], {
    size: 27, weight: 'bold', font: 'Lora', color: fil.ink, line: 1.15,
  }),
  picture('cpf-p1-lead-photo', 'Larawan ng Unang Balita', `${SP}sp-backdrop-buwan-ng-wika-school-entrance-v1.webp`, [44, 274, 462, 258]),
  text('cpf-p1-lead-cap', 'PAGTANGGAP SA WIKA. Nagtulungan ang mga mag-aaral at opisyal ng PTA sa pagtatayo ng arkong kawayan at makukulay na banderitas sa pasukan ng paaralan. (Kuha ni Marco Bautista)', [44, 536, 462, 40], {
    size: 10, weight: '600', style: 'italic', color: fil.caption, line: 1.32,
  }),
  text('cpf-p1-lead-byline', 'Ulat ni CLARISSE JOY P. MENDOZA, Patnugot sa Balita', [44, 576, 462, 18], {
    size: 11, weight: '800', color: fil.red, valign: 'middle',
  }),
  text('cpf-p1-lead-body', 'SAN ISIDRO — Mahigit 640 mag-aaral ang nakiisa sa paglulunsad ng Buwan ng Wikang Pambansa na may temang “Filipino at mga Katutubong Wika: Kasangkapan sa Pagtuklas at Paglikha.”\n\nNaglagay ang bawat pangkat ng sariling “Sulok ng Wika” na tampok ang mga bugtong, salawikain, at kuwentong-bayan mula sa iba’t ibang rehiyon.\n\n“Ang ating wika ang tulay ng kaalaman at pagkakaisa ng kabataang Pilipino,” pahayag ni Punong-guro Dr. Remedios Villanueva sa pagbubukas ng palatuntunan.', [44, 598, 462, 266], {
    size: 11.5, color: fil.body, columns: 2, gap: 18, line: 1.46,
  }),
  shape('cpf-p1-col-rule', [518, 274, 1.5, 594], '#cbd5e1'),
  picture('cpf-p1-pressroom-photo', 'Mga Mamamahayag na Mag-aaral', STUDENT_JOURNALISTS, [530, 274, 220, 123.75]),
  text('cpf-p1-sec-head', 'Proyektong “Basa na!” Pinabilis ang Pagkatuto ng Baitang 7', [530, 404, 220, 58], {
    size: 15.5, weight: 'bold', font: 'Lora', color: fil.ink, line: 1.16,
  }),
  text('cpf-p1-sec-byline', 'Ni Sofia Nicole M. Reyes', [530, 459, 220, 16], {
    size: 10, weight: '800', color: fil.gold, valign: 'middle',
  }),
  text('cpf-p1-sec-body', 'Umangat nang 32 porsiyento ang antas ng pag-unawa sa pagbasa ng 48 mag-aaral sa Baitang 7 matapos ang dalawang buwang peer-tutoring ng samahang Kabataang Mambabasa.\n\nIsinasagawa tuwing Martes at Huwebes ng hapon ang malayang pagbabasa ng mga kuwentong Filipino at talakayan.', [530, 480, 220, 110], {
    size: 10, color: fil.body, line: 1.28,
  }),
  shape('cpf-p1-brief-bg', [530, 592, 220, 276], '#fef2f2', { z: 1, radius: 8 }),
  text('cpf-p1-brief-hdr', 'MAIKLING BALITA SA KAMPUS', [542, 604, 196, 20], {
    size: 10.5, weight: '800', color: fil.blue, valign: 'middle', spacing: 0.8,
  }),
  text('cpf-p1-brief-body', '• Gulayan sa Paaralan, Inani Na\nMahigit 35 kilo ng pechay at talong ang naiambag sa School-Based Feeding Program.\n\n• Brigada Eskwela Nagtagumpay\nUmabot sa 98% ang pakikiisa ng mga magulang sa paglilinis ng 24 silid-aralan.\n\n• Bukas na Silid-Aklatan\nBukas hanggang 5:00 n.h. ang aklatan para sa pananaliksik ng mga mag-aaral.', [542, 630, 196, 228], {
    size: 10.5, weight: '600', color: fil.body, line: 1.4,
  }),
  shape('cpf-p1-idx-rule', [44, 880, 706, 3], fil.blue),
  shape('cpf-p1-idx1-bg', [44, 894, 224, 164], '#fef2f2', { z: 1, radius: 8 }),
  text('cpf-p1-idx1-txt', 'PAHINA 2  •  EDITORYAL AT OPINYON\n\nMatalinong Pagsusuri sa Panahon ng Social Media\nKasama ang Patnugutan at Pulso ng Mag-aaral.', [56, 904, 200, 144], {
    size: 10.5, weight: '600', color: fil.blue, line: 1.42,
  }),
  shape('cpf-p1-idx2-bg', [285, 894, 224, 164], '#fef3c7', { z: 1, radius: 8 }),
  text('cpf-p1-idx2-txt', 'PAHINA 3  •  LATHALAIN AT PANITIKAN\n\nHibla ng Alaala: Kabataang Nagpapatuloy ng Paghahabi\nKasama ang Tula, Dagli, at Tambayan ng Pagbasa.', [297, 904, 200, 144], {
    size: 10.5, weight: '600', color: '#78350f', line: 1.42,
  }),
  shape('cpf-p1-idx3-bg', [526, 894, 224, 164], '#f0fdf4', { z: 1, radius: 8 }),
  text('cpf-p1-idx3-txt', 'PAHINA 4  •  AGHAM AT ISPORTS\n\nSensoryang Pang-Baha Gawa sa Niresiklong Materyales\nAt: Tigers Nagkampeon sa District Basketball, 68–64.', [538, 904, 200, 144], {
    size: 10.5, weight: '600', color: '#14532d', line: 1.42,
  }),
  text('cpf-p1-ftr', 'ANG TANGLAW  •  MATAAS NA PAARALAN NG SAN ISIDRO  •  UNANG PAHINA                                                 PAHINA 1', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: fil.slate, valign: 'middle',
  }),
]);

const filipinoPage2 = (): Page => page('cp-fil-p2', 'Pahina 2 — Editoryal at Opinyon', [
  text('cpf-p2-hdr', 'ANG TANGLAW  •  EDITORYAL AT OPINYON                                                                                  PAHINA 2', [44, 30, 706, 26], {
    size: 11, weight: '800', color: fil.blue, valign: 'middle', spacing: 1,
  }),
  shape('cpf-p2-hdr-rule', [44, 62, 706, 3], fil.blue),
  shape('cpf-p2-staff-bg', [44, 80, 230, 556], '#fef2f2', { z: 1, radius: 8 }),
  shape('cpf-p2-staff-hdr-bg', [44, 80, 230, 32], fil.blue),
  text('cpf-p2-staff-hdr', 'PATNUGUTAN  •  TP 2026–2027', [54, 86, 210, 20], {
    size: 10, weight: '800', color: '#fef3c7', align: 'center', valign: 'middle', spacing: 0.8,
  }),
  text('cpf-p2-staff-body', 'Punong Patnugot\nAlthea Mae D. Santos\n\nKatuwang na Patnugot\nSofia Nicole M. Reyes\n\nTagapamahalang Patnugot\nLiam Gabriel R. Cruz\n\nPatnugot sa Balita\nClarisse Joy P. Mendoza\n\nPatnugot sa Lathalain at Panitikan\nKatrina Rose B. Navarro\n\nPatnugot sa Agham at Teknolohiya\nEthan James M. Ramos\n\nPatnugot sa Isports\nRafael Luis T. Villanueva\n\nPunong Litratista\nMarco Antonio L. Bautista\n\nTagaguhit at Tagapag-anyo\nHannah Grace S. Aquino\n\nTagapayo ng Pahayagan\nMaria Theresa G. Dela Cruz\n\nPunong-Guro / Konsultant\nDr. Remedios C. Villanueva', [56, 122, 206, 500], {
    size: 10.5, weight: '600', color: fil.body, line: 1.38,
  }),
  shape('cpf-p2-poll-bg', [44, 652, 230, 406], '#fffbeb', { z: 1, radius: 8 }),
  shape('cpf-p2-poll-hdr-bg', [44, 652, 230, 32], fil.gold),
  text('cpf-p2-poll-hdr', 'PULSO NG KAMPUS  •  SARBEY', [54, 658, 210, 20], {
    size: 10, weight: '800', color: '#ffffff', align: 'center', valign: 'middle', spacing: 0.8,
  }),
  text('cpf-p2-poll-body', 'Tanong (n = 320 mag-aaral):\n“Sang-ayon ka ba sa paggamit ng sariling wikang Filipino sa mga asignaturang Agham at Matematika?”\n\n• OO — 72% (230 boto)\n• HINDI — 18% (58 boto)\n• WALANG TIYAK — 10% (32 boto)\n\nTinig ng Mag-aaral:\n“Mas mabilis naming nauunawaan ang malalalim na konsepto kapag ipinaliliwanag sa wikang ginagamit namin araw-araw.” — Baitang 9 Rizal', [56, 694, 206, 352], {
    size: 10.5, weight: '600', color: '#451a03', line: 1.44,
  }),
  text('cpf-p2-ed-kicker', 'PANGULONG TUDLING  •  EDITORYAL', [294, 80, 456, 18], {
    size: 11, weight: '800', color: fil.red, valign: 'middle', spacing: 1.3,
  }),
  text('cpf-p2-ed-title', 'Higit sa Pag-scroll: Matalinong Pagsusuri sa Panahon ng Social Media', [294, 102, 456, 60], {
    size: 24, weight: 'bold', font: 'Lora', color: fil.ink, line: 1.16,
  }),
  shape('cpf-p2-cart-bg', [294, 170, 456, 184], '#fef2f2', { z: 1, radius: 8 }),
  shape('cpf-p2-cart-left-accent', [314, 230, 4, 36], fil.blue, { z: 2 }),
  text('cpf-p2-cart-left-copy', 'HUMINTO\nSuriin ang pinagmulan', [326, 222, 104, 54], {
    size: 10, weight: '800', color: fil.blue, valign: 'middle', line: 1.3,
  }),
  picture('cpf-p2-media-literacy-cartoon', 'Karikatura sa Mapamuring Pagbabasa', EDITORIAL_CARTOON, [editorialArtX, 174, editorialArtWidth, editorialArtHeight], { fit: 'contain' }),
  shape('cpf-p2-cart-right-accent', [608, 230, 4, 36], fil.gold, { z: 2 }),
  text('cpf-p2-cart-right-copy', 'PATUNAYAN\nBago ito ibahagi', [620, 222, 118, 54], {
    size: 10, weight: '800', color: fil.red, valign: 'middle', line: 1.3,
  }),
  text('cpf-p2-cart-cap', 'KARIKATURA. Ang mapanuring pagbabasa ang pananggalang ng kabataan laban sa maling impormasyon. (Guhit ni Hannah Aquino)', [294, 358, 456, 28], {
    size: 10, weight: '600', style: 'italic', color: fil.caption, valign: 'middle',
  }),
  text('cpf-p2-ed-body', 'Sa bawat paggising ng kabataan ngayon, isang pindot lamang ay bumubuhos na ang samu’t saring balita sa screen. Ngunit sa bilis ng pagkalat ng impormasyon, madalas ding nakalulusot ang mga haka-haka at maling datos.\n\nDito pumapasok ang halaga ng pamamahayag pangkampus. Sa bawat pagpapatunay ng sanggunian at pakikinig sa panig ng mga mag-aaral at guro, hinuhubog ng pahayagan ang disiplinang magtanong bago maniwala.\n\nHinihikayat namin ang bawat silid-aralan na gawing bahagi ng talakayan ang media literacy upang ang tinig ng kabataan ay laging nakabatay sa katotohanan.', [294, 386, 456, 318], {
    size: 11.5, color: fil.body, columns: 2, gap: 18, line: 1.46,
  }),
  shape('cpf-p2-mid-rule', [294, 716, 456, 2], fil.blue),
  text('cpf-p2-col-kicker', 'KOLUM  •  TINIG NG KABATAAN', [294, 730, 456, 18], {
    size: 10.5, weight: '800', color: fil.gold, valign: 'middle', spacing: 1.1,
  }),
  text('cpf-p2-col-title', 'Bakit Kailangan ng Bawat Barangay ang Silid-Basahan ng Kabataan', [294, 752, 456, 48], {
    size: 18, weight: 'bold', font: 'Lora', color: fil.ink, valign: 'middle',
  }),
  text('cpf-p2-col-byline', 'Ni SOFIA NICOLE M. REYES, Katuwang na Patnugot', [294, 804, 456, 16], {
    size: 10.5, weight: '800', color: fil.caption, valign: 'middle',
  }),
  text('cpf-p2-col-body', 'Pagkatapos ng klase sa hapon, maraming mag-aaral sa malalayong sitio ang nawawalan ng tahimik na lugar upang magbasa at mag-aral. Hindi lahat ng tahanan ay may sariling mesa o mabilis na koneksiyon sa internet.\n\nKung maglalaan ang bawat barangay ng maliit na sulok-basahan na may mga donasyong aklat, ilaw-solar, at gabay mula sa mga boluntaryong mag-aaral, mas maraming bata ang mahihikayat magbasa araw-araw.', [294, 826, 456, 232], {
    size: 11.5, color: fil.body, columns: 2, gap: 18, line: 1.45,
  }),
  text('cpf-p2-ftr', 'ANG TANGLAW  •  MATAAS NA PAARALAN NG SAN ISIDRO  •  EDITORYAL AT OPINYON                                         PAHINA 2', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: fil.slate, valign: 'middle',
  }),
]);

const filipinoPage3 = (): Page => page('cp-fil-p3', 'Pahina 3 — Lathalain at Panitikan', [
  text('cpf-p3-hdr', 'ANG TANGLAW  •  LATHALAIN AT PANITIKAN                                                                             PAHINA 3', [44, 30, 706, 26], {
    size: 11, weight: '800', color: fil.blue, valign: 'middle', spacing: 1,
  }),
  shape('cpf-p3-hdr-rule', [44, 62, 706, 3], fil.blue),
  text('cpf-p3-fkicker', 'TAMPOK NA LATHALAIN  •  PAMANA AT SINING', [44, 78, 706, 18], {
    size: 11, weight: '800', color: fil.gold, valign: 'middle', spacing: 1.3,
  }),
  text('cpf-p3-ftitle', 'Hibla ng Alaala: Kabataang Nagpapatuloy sa Tradisyon ng Paghahabi', [44, 100, 706, 64], {
    size: 26, weight: 'bold', font: 'Lora', color: fil.ink, line: 1.15,
  }),
  text('cpf-p3-fdeck', 'Sa isang tahimik na beranda tuwing Biyernes ng hapon, ipinagpapalit ng mga mag-aaral ang selpon para sa habihan, plawtang kawayan, at kuwento ng nakaraan.', [44, 168, 706, 36], {
    size: 13, font: 'Lora', style: 'italic', color: fil.caption, line: 1.35,
  }),
  picture('cpf-p3-fphoto', 'Beranda ng Sining', `${CL}bg-capiz-veranda-wide.webp`, [44, 214, 330, 186]),
  text('cpf-p3-fcap', 'BUHAY NA PAMANA. Dito nagtitipon ang Samahang Pangkultura para sa lingguhang paghahabi at pagtugtog ng rondalla.', [44, 404, 330, 30], {
    size: 10, weight: '600', style: 'italic', color: fil.caption, line: 1.3,
  }),
  shape('cpf-p3-pq-bg', [44, 444, 330, 112], '#fef3c7', { z: 1, radius: 8 }),
  shape('cpf-p3-pq-bar', [44, 444, 5, 112], fil.gold),
  text('cpf-p3-pq-txt', '“Bawat disenyo sa banig at hablon ay kuwento ng tiyaga at pagmamahal ng ating mga ninuno.”\n— Katrina Navarro, Baitang 10', [60, 454, 302, 92], {
    size: 13, weight: 'bold', font: 'Lora', style: 'italic', color: '#78350f', valign: 'middle', line: 1.38,
  }),
  text('cpf-p3-fbyline', 'Sinulat ni KATRINA ROSE B. NAVARRO, Patnugot sa Lathalain', [392, 214, 358, 18], {
    size: 11, weight: '800', color: fil.gold, valign: 'middle',
  }),
  text('cpf-p3-fbody', 'Sa malamig na simoy ng hangin sa berandang kapis, maririnig ang masiglang tunog ng kahoy na habihan. Tuwing Biyernes pagkatapos ng klase, dalawampu’t limang mag-aaral ang matiyagang nag-aaral maghabi sa gabay ni Lola Carmen Dimaculangan.\n\nAng dating proyekto lamang para sa Buwan ng Wika ay naging isang ganap na samahang pangkultura na gumagawa ng mga hinabing pananda ng aklat upang makalikom ng pondo para sa silid-aklatan.\n\nPinatutunayan ng mga kabataang ito na ang tradisyon ay hindi nakakulong sa museo kundi patuloy na nabubuhay sa kanilang mga kamay.', [392, 238, 358, 320], {
    size: 11.5, color: fil.body, line: 1.48,
  }),
  shape('cpf-p3-div', [44, 574, 706, 3], fil.blue),
  shape('cpf-p3-lit-bg', [44, 590, 340, 468], '#fef2f2', { z: 1, radius: 8 }),
  shape('cpf-p3-lit-hdr-bg', [44, 590, 340, 30], fil.blue),
  text('cpf-p3-lit-hdr', 'DAHON NG PANITIKAN  •  TULA AT DAGLI', [56, 595, 316, 20], {
    size: 10, weight: '800', color: '#fef3c7', align: 'center', valign: 'middle', spacing: 0.9,
  }),
  text('cpf-p3-poem', 'BANGKANG PAPEL SA ILOG\nNi Althea Mae D. Santos (Baitang 10 – Rizal)\n\nSa lumang pahina ng aking kuwaderno,\nTinupi ang pangarap na bangkang papel;\nSa agos ng ilog, payapang naglakbay,\nTungo sa umagang puno ng pag-asa.\nMay tinta sa daliri at tapang sa dibdib,\nNakasulat sa langit ang bukas namin.', [60, 632, 308, 196], {
    size: 11.5, font: 'Lora', style: 'italic', color: fil.body, line: 1.44,
  }),
  text('cpf-p3-flash', 'TALA SA GILID NG PAHINA (Dagli)\nNi Liam Gabriel R. Cruz (Baitang 9 – Bonifacio)\n\nSa hiniram na aklat sa Matematika, may maliliit na gabay na isinulat sa lapis. Sa huling pahina, may nakasulat: “Ipasa mo ito kapag naipasa mo na ang Kabanata 8.” Bago ibalik ang libro, ngumiti si Mara at nagdagdag ng sariling paalala para sa susunod na gagamit.', [60, 838, 308, 206], {
    size: 11, color: '#334155', line: 1.44,
  }),
  shape('cpf-p3-spot-hdr-bg', [404, 590, 346, 30], fil.gold),
  text('cpf-p3-spot-hdr', 'TAMPOK SA KAMPUS  •  SULOK NG PAGBASA', [416, 595, 322, 20], {
    size: 10, weight: '800', color: '#ffffff', align: 'center', valign: 'middle', spacing: 0.9,
  }),
  picture('cpf-p3-spot-img', 'Sulok ng Pagbasa', `${SP}sp-backdrop-buwan-ng-wika-reading-corner-v1.webp`, [404, 630, 346, 193]),
  text('cpf-p3-spot-title', 'Bakanteng Pasilyo, Ginawang Maaliwalas na Sulok-Basahan', [404, 832, 346, 44], {
    size: 16, weight: 'bold', font: 'Lora', color: fil.ink, line: 1.2,
  }),
  text('cpf-p3-spot-body', 'Gamit ang banig, niresiklong kahon, at likhang mural ng Samahan sa Sining Biswal, binuksan ang isang bukas na sulok-basahan sa pasilyo. Mahigit 300 kuwentong-pambata at nobelang Filipino ang malayang nahihiram tuwing rises.', [404, 882, 346, 174], {
    size: 11.5, color: fil.body, line: 1.46,
  }),
  text('cpf-p3-ftr', 'ANG TANGLAW  •  MATAAS NA PAARALAN NG SAN ISIDRO  •  LATHALAIN AT PANITIKAN                                    PAHINA 3', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: fil.slate, valign: 'middle',
  }),
]);

const filipinoPage4 = (): Page => page('cp-fil-p4', 'Pahina 4 — Agham at Isports', [
  text('cpf-p4-hdr', 'ANG TANGLAW  •  AGHAM, TEKNOLOHIYA AT ISPORTS                                                                      PAHINA 4', [44, 30, 706, 26], {
    size: 11, weight: '800', color: fil.blue, valign: 'middle', spacing: 1,
  }),
  shape('cpf-p4-hdr-rule', [44, 62, 706, 3], fil.blue),
  shape('cpf-p4-sci-bar', [44, 78, 706, 28], fil.teal),
  text('cpf-p4-sci-bar-txt', 'AGHAM, TEKNOLOHIYA AT INOBASYONG PANGKAMPUS', [56, 83, 682, 18], {
    size: 11, weight: '800', color: '#ffffff', valign: 'middle', spacing: 1.1,
  }),
  text('cpf-p4-sci-title', 'Mga Mag-aaral sa Baitang 10, Nakabuo ng Sensoryang Pang-Baha Mula sa Niresiklong Materyales', [44, 116, 706, 58], {
    size: 22, weight: 'bold', font: 'Lora', color: fil.ink, line: 1.18,
  }),
  text('cpf-p4-sci-byline', 'Ni ETHAN JAMES M. RAMOS, Patnugot sa Agham', [44, 178, 446, 18], {
    size: 10.5, weight: '800', color: fil.teal, valign: 'middle',
  }),
  text('cpf-p4-sci-body', 'Nakabuo ang tatlong mag-aaral mula sa pangkat STEM ng “AGOS-1,” isang boyang may solar ultrasonic sensor na nagbibigay ng maagang babala kapag tumataas ang tubig-baha malapit sa paaralan.\n\nNagawa ang aparato sa halagang hindi hihigit sa PHP 1,850 gamit ang open-source microcontroller at niresiklong PVC. Nagpapadala ito ng awtomatikong mensaheng SMS at tunog ng sirena.\n\nNakamit ng proyekto ang Unang Gantimpala sa Division Science and Technology Fair Robotics Category.', [44, 202, 446, 332], {
    size: 11.5, color: fil.body, columns: 2, gap: 16, line: 1.45,
  }),
  picture('cpf-p4-sci-img', 'Mga Mag-aaral na Sumusubok sa Flood-Warning Buoy', FLOOD_BUOY, [506, 182, 244, 137.25]),
  text('cpf-p4-sci-cap', 'PAGSUSURI. Sinubukan ng pangkat ang sensor at lakas-solar ng AGOS-1 sa ICT lab.', [506, 322, 244, 34], {
    size: 10, weight: '600', style: 'italic', color: fil.caption, line: 1.3,
  }),
  shape('cpf-p4-sci-box', [506, 360, 244, 174], '#f0fdfa', { z: 1, radius: 8 }),
  text('cpf-p4-sci-box-txt', 'PAANO GUMAGANA ANG AGOS-1\n• Ultrasonic Sensor: Sinusukat ang pagtaas ng tubig nang may ±2 mm katumpakan.\n• Lakas-Solar: Tumatakbo nang 72 oras kahit makulimlim.\n• Dalawahang Babala: Sirena + SMS sa DRRM.', [518, 370, 220, 154], {
    size: 10.5, weight: '600', color: '#134e4a', line: 1.42,
  }),
  shape('cpf-p4-mid-rule', [44, 552, 706, 4], fil.blue),
  shape('cpf-p4-spt-bar', [44, 570, 706, 28], fil.orange),
  text('cpf-p4-spt-bar-txt', 'PALAKASAN AT ISPORTS  •  KAMPEONATO SA DISTRICT MEET', [56, 575, 682, 18], {
    size: 11, weight: '800', color: '#ffffff', valign: 'middle', spacing: 1.1,
  }),
  text('cpf-p4-spt-title', 'San Isidro Tigers, Nag-alab sa Huling Yugto Upang Angkinin ang Korona sa Basketball, 68–64', [44, 608, 706, 58], {
    size: 23, weight: 'bold', font: 'Lora', color: fil.ink, line: 1.18,
  }),
  text('cpf-p4-spt-byline', 'Ni RAFAEL LUIS T. VILLANUEVA, Patnugot sa Isports', [44, 670, 446, 18], {
    size: 10.5, weight: '800', color: '#c2410c', valign: 'middle',
  }),
  text('cpf-p4-spt-body', 'Habang lamang nang siyam na puntos ang Sta. Cruz Falcons sa pagsisimula ng ikaapat na yugto, nagpakawala ng matinding depensa at 15–2 ratsada ang San Isidro Tigers upang agawin ang kampeonato, 68–64.\n\nKumamada ng 11 sa kanyang 22 puntos si team captain Rafael Villanueva sa huling anim na minuto, kabilang ang krusyal na tres sa huling 38 segundo.\n\n“Hindi nawalan ng loob ang koponan hanggang sa huling pito,” ani Coach Roberto Magbanua. Aabante ang Tigers sa Provincial Meet sa susunod na buwan.', [44, 694, 446, 364], {
    size: 11.5, color: fil.body, columns: 2, gap: 16, line: 1.46,
  }),
  shape('cpf-p4-box-bg', [506, 674, 244, 384], '#450a0a', { z: 1, radius: 10 }),
  picture('cpf-p4-basketball-photo', 'Aksyon sa Kampeonato ng Basketball', BASKETBALL, [520, 686, 216, 162]),
  text('cpf-p4-box-score', 'TALAAN NG ISKOR SA FINALS\n\nSan Isidro Tigers: 68\n(14 • 16 • 15 • 23)\n\nSta. Cruz Falcons: 64\n(18 • 17 • 19 • 10)\n\nPINAKAMAHUSAY NA MANLALARO\nRafael Villanueva (22 pts, 9 reb, 5 ast, 3 stl)', [520, 856, 216, 190], {
    size: 10.5, weight: '600', color: '#fef3c7', align: 'center', line: 1.34,
  }),
  text('cpf-p4-ftr', 'ANG TANGLAW  •  MATAAS NA PAARALAN NG SAN ISIDRO  •  AGHAM AT ISPORTS                                          PAHINA 4', [44, 1076, 706, 20], {
    size: 10, weight: '600', color: fil.slate, valign: 'middle',
  }),
]);

export const CAMPUS_PAPER_TEMPLATES: TemplateDefinition[] = [
  paper({
    id: 'campus-paper-english-4p',
    name: 'The Torchbearer — Campus Paper (English, 4 Pages)',
    description:
      'Complete four-page A4 student publication: front-page news, opinion and editorial with staff box, feature and literary folio, plus science, technology and sports. Built for an editable school newsroom.',
    thumbnailColor: '#1e3a8a',
    thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #b91c1c 100%)',
    projectId: 'proj-campus-paper-english-4p',
    projectName: 'The Torchbearer — Campus Paper (English).pub',
    colorScheme: 'corporate',
    pages: [englishPage1(), englishPage2(), englishPage3(), englishPage4()],
  }),
  paper({
    id: 'campus-paper-filipino-4p',
    name: 'Ang Tanglaw — Pahayagang Pangkampus (Filipino, 4 Pages)',
    description:
      'Kumpletong apat-na-pahinang A4 pahayagang pangkampus sa Filipino: balita, editoryal at opinyon, lathalain at panitikan, at agham at isports. Nananatiling mae-edit ang mga artikulo, byline, at kahon ng patnugutan.',
    thumbnailColor: '#7f1d1d',
    thumbnailGradient: 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 55%, #d97706 100%)',
    projectId: 'proj-campus-paper-filipino-4p',
    projectName: 'Ang Tanglaw — Pahayagang Pangkampus (Filipino).pub',
    colorScheme: 'warm',
    pages: [filipinoPage1(), filipinoPage2(), filipinoPage3(), filipinoPage4()],
  }),
];
