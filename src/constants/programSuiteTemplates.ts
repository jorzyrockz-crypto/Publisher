import type { ImageElement, Page, PublisherElement, QRElement, ShapeElement, TableElement, TextElement } from '../types/publisher';
import type { TemplateDefinition } from './templates';
import { SAMPLE_GRAPHICS } from './sampleGraphics';

const W = 816;
const H = 1056;
const M = { top: 48, right: 48, bottom: 48, left: 48 };
const GRAD = './asset-packs/school-graduation-v1/full/';
const MUSIC = './asset-packs/arts-music-mapeh-v1/full/';
const WEDDING = './asset-packs/school-valentines-v1/full/';
const CULTURE = './asset-packs/champs-cultural-v1/full/';
const CERT = './assets/certificates/';
const CLIP = './assets/cliparts/school/';

interface ProgramSpec {
  id: string;
  name: string;
  shortName: string;
  description: string;
  color: string;
  dark: string;
  accent: string;
  paper: string;
  display: string;
  body: string;
  coverArt: string;
  coverAlt: string;
  emblem: string;
  emblemAlt: string;
  secondaryArt?: string;
  secondaryAlt?: string;
  detailArt?: string;
  detailAlt?: string;
  coverKicker: string;
  title: string;
  subtitle: string;
  date: string;
  venue: string;
  page2Title: string;
  messageTitle: string;
  message: string;
  spotlight: string;
  spotlightText: string;
  scheduleTitle: string;
  schedule: string[][];
  morningAgenda?: string[][];
  page4Title: string;
  creditsTitle: string;
  credits: string;
  close: string;
  pageThemes?: [string, string, string, string];
  layout: 'formal' | 'conference' | 'concert' | 'wedding' | 'cultural' | 'recognition';
}

export const AUTHORED_PROGRAM_TEMPLATE_IDS = new Set([
  'prog-school-graduation', 'prog-office-conference', 'prog-recognition-honors',
  'prog-music-concert', 'prog-wedding-celebration', 'prog-cultural-fiesta',
]);

const image = (id: string, src: string, x: number, y: number, width: number, height: number, opts: Partial<ImageElement> = {}): ImageElement => ({
  id, type: 'image', name: id, src, x, y, width, height, rotation: 0, zIndex: 2,
  objectFit: 'contain', aspectRatioLocked: true,
  ...(src.startsWith('./asset-packs/') ? { locked: true } : {}),
  ...opts,
});

const shape = (id: string, x: number, y: number, width: number, height: number, fillColor: string, opts: Partial<ShapeElement> = {}): ShapeElement => ({
  id, type: 'shape', shapeType: 'rectangle', x, y, width, height, rotation: 0, zIndex: 1,
  fillColor, fillType: 'solid', strokeColor: 'transparent', strokeWidth: 0, ...opts,
});

const text = (id: string, copy: string, x: number, y: number, width: number, height: number, color: string, fontSize: number, opts: Partial<TextElement> = {}): TextElement => ({
  id, type: 'text', text: copy, x, y, width, height, rotation: 0, zIndex: 5,
  fontFamily: opts.fontFamily ?? 'Plus Jakarta Sans', fontSize, fontWeight: 'normal', fontStyle: 'normal',
  textDecoration: 'none', color, textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 0,
  lineHeight: 1.35, padding: 0, fontRole: opts.fontRole ?? (fontSize >= 24 ? 'display' : 'body'), ...opts,
});

const table = (id: string, data: string[][], x = 56, y = 230, width = 704, height = 600, colors = { dark: '#0f1e36', accent: '#d4af37', paper: '#f9f6f0' }): TableElement => ({
  id, type: 'table', x, y, width, height, rotation: 0, zIndex: 3,
  rows: data.length, cols: data[0]?.length ?? 0, data,
  headerBg: colors.dark, headerColor: '#ffffff', cellBg: '#ffffff', altRowBg: colors.paper,
  cellColor: '#243043', borderColor: colors.accent, borderWidth: 1, bandedRows: true,
  showHeaderRow: true, cellPadding: 10, fontSize: 13,
});

const makePage = (id: string, name: string, bg: string, elements: PublisherElement[], gradient?: [string, string]): Page => ({
  id, name, width: W, height: H, orientation: 'portrait', backgroundColor: bg,
  ...(gradient ? { backgroundGradient: { color1: gradient[0], color2: gradient[1], angle: 135 } } : {}),
  margins: M, guides: [], elements,
});

const makeProject = (spec: ProgramSpec): TemplateDefinition => {
  const { id, color, dark, accent, paper } = spec;
  const [coverBg, pageBg, listBg, backBg] = spec.pageThemes ?? [dark, paper, paper, dark];
  const coverElements: PublisherElement[] = [
    shape(`${id}-cover-wash`, 0, 0, W, H, coverBg, { zIndex: 0, locked: true, opacity: 0.93 }),
    image(`${id}-cover-art`, spec.coverArt, 0, 0, W, H, { objectFit: 'cover', opacity: 0.34, zIndex: 1, locked: true, isPageBackdrop: true }),
    shape(`${id}-cover-panel`, 42, 42, 732, 972, coverBg, { opacity: 0.82, strokeColor: accent, strokeWidth: 2, zIndex: 2 }),
    image(`${id}-cover-emblem`, spec.emblem, 302, 90, 212, 190, { alt: spec.emblemAlt, zIndex: 3 }),
    text(`${id}-cover-kicker`, spec.coverKicker, 86, 304, 644, 30, accent, 14, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 2.4, textAlign: 'center', textTransform: 'uppercase' }),
    text(`${id}-cover-title`, spec.title, 80, 354, 656, 150, '#ffffff', 42, { fontFamily: spec.display, fontWeight: 'bold', textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.12 }),
    shape(`${id}-cover-rule`, 220, 530, 376, 3, accent, { zIndex: 4 }),
    text(`${id}-cover-subtitle`, spec.subtitle, 104, 556, 608, 76, '#fffaf0', 19, { fontFamily: spec.body, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.45 }),
    shape(`${id}-cover-meta-card`, 108, 704, 600, 184, paper, { opacity: 0.95, cornerRadius: 14, zIndex: 3 }),
    text(`${id}-cover-date`, spec.date, 130, 738, 556, 42, dark, 18, { fontFamily: spec.body, fontWeight: 'bold', textAlign: 'center', verticalAlign: 'middle' }),
    text(`${id}-cover-venue`, spec.venue, 130, 790, 556, 70, dark, 14, { fontFamily: spec.body, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.5 }),
  ];
  const patchCover = (suffix: string, values: Record<string, unknown>) => {
    const element = coverElements.find((candidate) => candidate.id === `${id}-${suffix}`);
    if (element) Object.assign(element, values);
  };
  const removeCover = (...suffixes: string[]) => {
    const ids = new Set(suffixes.map((suffix) => `${id}-${suffix}`));
    for (let index = coverElements.length - 1; index >= 0; index -= 1) {
      if (ids.has(coverElements[index].id)) coverElements.splice(index, 1);
    }
  };
  if (spec.layout === 'conference') {
    // Editorial 60/40 split: the event photograph owns the right panel, the slate information rail the left.
    removeCover('cover-panel', 'cover-meta-card');
    patchCover('cover-art', { x: 350, y: 0, width: 466, height: H, opacity: 1, objectFit: 'cover' });
    coverElements.push(shape(`${id}-cover-left-rail`, 0, 0, 430, H, dark, { zIndex: 2, locked: true }));
    patchCover('cover-emblem', { x: 525, y: 730, width: 210, height: 210 });
    patchCover('cover-kicker', { x: 58, y: 104, width: 310, height: 40, textAlign: 'left', fontSize: 11 });
    patchCover('cover-title', { x: 58, y: 238, width: 310, height: 190, textAlign: 'left', fontSize: 42 });
    patchCover('cover-rule', { x: 58, y: 455, width: 280 });
    patchCover('cover-subtitle', { x: 58, y: 488, width: 306, height: 150, textAlign: 'left', verticalAlign: 'top', fontSize: 16 });
    patchCover('cover-date', { x: 58, y: 758, width: 310, height: 42, textAlign: 'left', color: '#ffffff', fontSize: 15 });
    patchCover('cover-venue', { x: 58, y: 808, width: 310, height: 82, textAlign: 'left', color: '#e2e8f0', fontSize: 13 });
  } else if (spec.layout === 'concert') {
    // Poster-like concert cover: artwork and ensemble lead, with a low dark title stage.
    removeCover('cover-panel', 'cover-meta-card', 'cover-rule');
    patchCover('cover-art', { opacity: 0.72, objectFit: 'cover' });
    coverElements.push(shape(`${id}-cover-title-stage`, 0, 548, W, 508, dark, { opacity: 0.9, zIndex: 2, locked: true }));
    patchCover('cover-emblem', { x: 318, y: 64, width: 180, height: 170 });
    patchCover('cover-kicker', { x: 88, y: 588, width: 640, height: 26, textAlign: 'center', fontSize: 12 });
    patchCover('cover-title', { x: 72, y: 628, width: 672, height: 118, textAlign: 'center', fontSize: 44 });
    patchCover('cover-subtitle', { x: 112, y: 752, width: 592, height: 76, textAlign: 'center', fontSize: 17 });
    patchCover('cover-date', { x: 120, y: 860, width: 576, height: 38, color: '#ffffff', fontSize: 15 });
    patchCover('cover-venue', { x: 120, y: 900, width: 576, height: 58, color: '#fffaf0', fontSize: 12 });
  } else if (spec.layout === 'wedding') {
    // Romantic invitation lockup: portrait courtyard photography behind a centered ivory arch-like card.
    removeCover('cover-meta-card');
    patchCover('cover-art', { opacity: 0.48, objectFit: 'cover' });
    patchCover('cover-panel', { x: 72, y: 210, width: 672, height: 690, fillColor: paper, opacity: 0.94, strokeColor: accent, strokeWidth: 2, cornerRadius: 190 });
    patchCover('cover-emblem', { x: 322, y: 258, width: 172, height: 140 });
    patchCover('cover-kicker', { x: 106, y: 420, width: 604, height: 30, color: color, fontSize: 11 });
    patchCover('cover-title', { x: 96, y: 462, width: 624, height: 128, color: dark, fontSize: 42 });
    patchCover('cover-rule', { x: 240, y: 604, width: 336 });
    patchCover('cover-subtitle', { x: 118, y: 626, width: 580, height: 74, color: dark, fontSize: 17 });
    patchCover('cover-date', { x: 132, y: 744, width: 552, height: 42, color: color, fontSize: 15 });
    patchCover('cover-venue', { x: 132, y: 790, width: 552, height: 72, color: dark, fontSize: 13 });
  } else if (spec.layout === 'cultural') {
    // Heritage cover: a warm reading nook under a woven textile frame and a bilingual title lockup.
    patchCover('cover-art', { opacity: 0.54, objectFit: 'cover' });
    patchCover('cover-panel', { x: 54, y: 58, width: 708, height: 940, fillColor: dark, opacity: 0.84, strokeColor: accent, strokeWidth: 2, cornerRadius: 6 });
    coverElements.push(image(`${id}-cover-hablon-frame`, `${CULTURE}frame-hablon-border.webp`, 14, 14, 788, 1028, { alt: 'Woven hablon textile border', objectFit: 'fill', zIndex: 7, locked: true }));
    patchCover('cover-emblem', { x: 326, y: 94, width: 164, height: 148 });
    patchCover('cover-kicker', { x: 94, y: 270, width: 628, height: 32, fontSize: 13 });
    patchCover('cover-title', { x: 86, y: 326, width: 644, height: 170, fontSize: 46 });
    patchCover('cover-rule', { x: 220, y: 516, width: 376 });
    patchCover('cover-subtitle', { x: 112, y: 542, width: 592, height: 82, fontSize: 18 });
    patchCover('cover-meta-card', { x: 126, y: 706, width: 564, height: 166, fillColor: paper, opacity: 0.96 });
    patchCover('cover-date', { x: 146, y: 730, width: 524, height: 40, fontSize: 17 });
    patchCover('cover-venue', { x: 146, y: 774, width: 524, height: 70, fontSize: 13 });
  } else if (spec.layout === 'recognition') {
    patchCover('cover-kicker', { x: 88, width: 610, textAlign: 'left' });
    patchCover('cover-title', { x: 56, width: 640, textAlign: 'left', fontSize: 40 });
    patchCover('cover-subtitle', { x: 88, width: 600, textAlign: 'left', fontSize: 17 });
    coverElements.push(
      image(`${id}-cover-corner-left`, `${CLIP}clip-corner-maroon-gold.png`, 48, 48, 145, 145, { alt: 'Maroon and gold corner ornament', zIndex: 6, locked: true }),
      image(`${id}-cover-corner-right`, `${CLIP}clip-corner-maroon-gold.png`, 623, 48, 145, 145, { alt: 'Mirrored maroon and gold corner ornament', zIndex: 6, locked: true, flipH: true }),
    );
  }
  if (spec.secondaryArt) coverElements.push(image(`${id}-cover-detail`, spec.secondaryArt, 642, 92, 90, 100, { alt: spec.secondaryAlt, zIndex: 4 }));

  const messageElements: PublisherElement[] = [
    shape(`${id}-p2-band`, 0, 0, W, 168, dark, { zIndex: 0, locked: true }),
    text(`${id}-p2-kicker`, 'A MOMENT TO REMEMBER', 56, 48, 704, 20, accent, 11, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 2 }),
    text(`${id}-p2-heading`, spec.page2Title, 56, 78, 704, 48, '#ffffff', 28, { fontFamily: spec.display, fontWeight: 'bold' }),
    text(`${id}-p2-message-title`, spec.messageTitle, 60, 168, 420, 38, dark, 21, { fontFamily: spec.display, fontWeight: 'bold' }),
    shape(`${id}-p2-message-card`, 56, 214, 444, 400, '#ffffff', { strokeColor: accent, strokeWidth: 1, cornerRadius: 10, zIndex: 2 }),
    text(`${id}-p2-message`, spec.message, 82, 242, 392, 342, '#273449', 15, { fontFamily: spec.body, lineHeight: 1.7 }),
    shape(`${id}-p2-spotlight`, 526, 214, 234, 400, `${color}18`, { strokeColor: accent, strokeWidth: 1, cornerRadius: 10, zIndex: 2 }),
    image(`${id}-p2-art`, spec.secondaryArt ?? spec.emblem, 566, 244, 154, 136, { alt: spec.secondaryAlt ?? spec.emblemAlt, zIndex: 3 }),
    text(`${id}-p2-spotlight-title`, spec.spotlight, 548, 397, 190, 46, dark, 17, { fontFamily: spec.display, fontWeight: 'bold', textAlign: 'center', verticalAlign: 'middle' }),
    text(`${id}-p2-spotlight-body`, spec.spotlightText, 550, 450, 186, 130, '#273449', 12, { fontFamily: spec.body, textAlign: 'center', lineHeight: 1.55 }),
    ...(spec.detailArt ? [image(`${id}-p2-detail`, spec.detailArt, 75, 678, 250, 210, { alt: spec.detailAlt, zIndex: 2 })] : []),
    shape(`${id}-p2-note`, 350, 680, 410, 206, dark, { cornerRadius: 8, zIndex: 2 }),
    text(`${id}-p2-note-copy`, 'May this gathering celebrate what we have accomplished and inspire all that comes next.', 380, 720, 350, 126, '#ffffff', 18, { fontFamily: spec.display, fontStyle: 'italic', lineHeight: 1.55, verticalAlign: 'middle' }),
    text(`${id}-p2-footer`, `${spec.shortName}  ·  02`, 56, 960, 704, 24, dark, 10, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 1.2 }),
  ];
  if (spec.morningAgenda) {
    for (let index = messageElements.length - 1; index >= 0; index -= 1) {
      if ([`${id}-p2-message-card`, `${id}-p2-message`].includes(messageElements[index].id)) messageElements.splice(index, 1);
    }
    messageElements.push(table(`${id}-p2-agenda-table`, spec.morningAgenda, 56, 214, 444, 400, { dark, accent, paper }));
  }
  const titleOffset = { formal: 0, conference: 8, recognition: 12, concert: 18, wedding: 24, cultural: 30 }[spec.layout];
  const titleGeometry = {
    formal: [56, 704], conference: [72, 696], recognition: [56, 640],
    concert: [80, 688], wedding: [64, 640], cultural: [88, 640],
  }[spec.layout];
  const p2Title = messageElements.find((element) => element.id === `${id}-p2-heading`);
  if (p2Title) Object.assign(p2Title, { x: titleGeometry[0], width: titleGeometry[1], y: p2Title.y + titleOffset });

  const scheduleElements: PublisherElement[] = [
    shape(`${id}-p3-band`, 0, 0, W, 168, dark, { zIndex: 0, locked: true }),
    text(`${id}-p3-kicker`, 'THE RUN OF SHOW', 56, 48, 704, 20, accent, 11, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 2 }),
    text(`${id}-p3-heading`, spec.scheduleTitle, 56, 78, 704, 48, '#ffffff', 28, { fontFamily: spec.display, fontWeight: 'bold' }),
    table(`${id}-p3-table`, spec.schedule, 56, 170, 704, 580, { dark, accent, paper }),
    image(`${id}-p3-detail`, spec.detailArt ?? spec.emblem, 82, 790, 112, 112, { alt: spec.detailAlt ?? spec.emblemAlt }),
    shape(`${id}-p3-callout`, 222, 780, 538, 132, `${color}18`, { strokeColor: accent, strokeWidth: 1, cornerRadius: 8, zIndex: 2 }),
    text(`${id}-p3-callout-title`, 'PLEASE NOTE', 246, 800, 480, 22, dark, 11, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 1.5 }),
    text(`${id}-p3-callout-copy`, 'Please be seated before each session begins. Thank you for being part of this occasion.', 246, 832, 480, 58, '#273449', 13, { fontFamily: spec.body, lineHeight: 1.45 }),
    text(`${id}-p3-footer`, `${spec.shortName}  ·  03`, 56, 960, 704, 24, dark, 10, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 1.2 }),
  ];
  const p3Title = scheduleElements.find((element) => element.id === `${id}-p3-heading`);
  if (p3Title) Object.assign(p3Title, { x: titleGeometry[0], width: titleGeometry[1], y: p3Title.y + titleOffset });
  if (spec.layout === 'conference') {
    const calloutTitle = scheduleElements.find((element) => element.id === `${id}-p3-callout-title`);
    const calloutCopy = scheduleElements.find((element) => element.id === `${id}-p3-callout-copy`);
    if (calloutTitle?.type === 'text') calloutTitle.text = 'NETWORKING BREAK';
    if (calloutCopy?.type === 'text') calloutCopy.text = 'Take a short reset in the Atrium between workshop tracks. Coffee and light refreshments are available.';
  }

  const backElements: PublisherElement[] = [
    shape(`${id}-p4-strip`, 0, 0, W, 16, accent, { zIndex: 1, locked: true }),
    image(`${id}-p4-emblem`, spec.emblem, 320, 70, 176, 160, { alt: spec.emblemAlt, zIndex: 2 }),
    text(`${id}-p4-heading`, spec.page4Title, 72, 254, 672, 62, '#ffffff', 30, { fontFamily: spec.display, fontWeight: 'bold', textAlign: 'center', verticalAlign: 'middle' }),
    text(`${id}-p4-credits-heading`, spec.creditsTitle, 88, 366, 640, 30, accent, 12, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 1.4 }),
    shape(`${id}-p4-credits-rule`, 88, 404, 640, 2, accent, { zIndex: 2 }),
    shape(`${id}-p4-credit-card`, 72, 424, 672, 252, '#ffffff', { cornerRadius: 12, zIndex: 2 }),
    text(`${id}-p4-credits`, spec.credits, 100, 450, 616, 200, '#273449', 15, { fontFamily: spec.body, lineHeight: 1.7 }),
    ...(spec.detailArt ? [image(`${id}-p4-detail`, spec.detailArt, 88, 718, 140, 142, { alt: spec.detailAlt, zIndex: 2 })] : []),
    text(`${id}-p4-close`, spec.close, 244, 724, 484, 120, '#ffffff', 19, { fontFamily: spec.display, fontStyle: 'italic', textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.5 }),
    shape(`${id}-p4-bottom-rule`, 120, 900, 576, 2, accent, { zIndex: 2 }),
    text(`${id}-p4-footer`, `${spec.shortName}  ·  WITH GRATITUDE`, 80, 932, 656, 28, '#fffaf0', 10, { fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 1.5, textAlign: 'center' }),
  ];
  const p4Heading = backElements.find((element) => element.id === `${id}-p4-heading`);
  if (p4Heading) Object.assign(p4Heading, { x: 72 + (titleGeometry[0] - 56), width: titleGeometry[1] - 32, y: p4Heading.y + titleOffset });
  if (spec.layout === 'conference') {
    const credits = backElements.find((element) => element.id === `${id}-p4-credits`);
    const closing = backElements.find((element) => element.id === `${id}-p4-close`);
    if (credits?.type === 'text') Object.assign(credits, { fontSize: 12, lineHeight: 1.42 });
    if (closing?.type === 'text') Object.assign(closing, { x: 244, width: 330, fontSize: 16 });
    const checkInQr: QRElement = {
      id: `${id}-p4-checkin-qr`, type: 'qr', x: 610, y: 716, width: 112, height: 112, rotation: 0, zIndex: 4,
      value: 'https://example.com/event-check-in', fgColor: dark, bgColor: '#ffffff',
    };
    backElements.push(checkInQr, text(`${id}-p4-qr-caption`, 'SCAN TO CHECK IN', 588, 836, 156, 28, '#ffffff', 9, {
      fontFamily: spec.body, fontWeight: 'bold', letterSpacing: 0.8, textAlign: 'center',
    }));
  }

  return {
    id: spec.id, name: spec.name, description: spec.description, category: 'Program',
    thumbnailColor: spec.color,
    thumbnailGradient: `linear-gradient(145deg, ${spec.dark} 0%, ${spec.color} 58%, ${spec.accent} 100%)`,
    project: {
      id: `project-${id}`, name: `${spec.name}.pub`, pageSizeName: 'letter', colorScheme: 'office', activePageIndex: 0,
      pages: [
        makePage(`${id}-cover`, 'Cover', coverBg, coverElements, [spec.dark, spec.color]),
        makePage(`${id}-messages`, 'Messages & Spotlight', pageBg, messageElements),
        makePage(`${id}-schedule`, 'Schedule', listBg, scheduleElements),
        makePage(`${id}-credits`, 'Credits & Back Cover', backBg, backElements, [spec.dark, spec.color]),
      ],
    },
  };
};

const graduation: ProgramSpec = {
  id: 'prog-school-graduation', name: 'School Recognition & Graduation Program', shortName: 'COMMENCEMENT 2026',
  description: 'Four-page print-ready commencement booklet: cover, messages, structured order of ceremony, and committee credits.',
  color: '#d4af37', dark: '#0f1e36', accent: '#d4af37', paper: '#f9f6f0', display: 'Playfair Display', body: 'Plus Jakarta Sans', layout: 'formal',
  coverArt: `${GRAD}grad-bg-stage-ceremony-wide.webp`, coverAlt: 'Graduation stage with ceremonial décor',
  emblem: `${GRAD}grad-frame-gold-laurel-border.webp`, emblemAlt: 'Gold laurel graduation emblem',
  secondaryArt: `${GRAD}grad-sticker-toga-cap-diploma.webp`, secondaryAlt: 'Graduation cap and diploma',
  detailArt: `${GRAD}grad-sticker-torch-of-wisdom.webp`, detailAlt: 'Torch of wisdom',
  coverKicker: 'ST. CLAIRE ACADEMY  ·  CLASS OF 2026', title: 'COMMENCEMENT\nEXERCISES', subtitle: 'A celebration of learning, courage, and every bright beginning.', date: 'MAY 28, 2026  ·  9:00 AM', venue: 'Main Auditorium\nSt. Claire Academy',
  page2Title: 'Welcome & Messages', messageTitle: 'A message from the Principal',
  message: 'Dear Graduates, Families, and Faculty,\n\nToday we celebrate years of curiosity, resilience, and shared achievement. Each student walking across this stage carries the spirit of inquiry and kindness that defines our school community.\n\nMay your next chapter be bold, purposeful, and bright. Congratulations, Class of 2026.',
  spotlight: 'Guest of Honor', spotlightText: 'Dr. Marco Santos\nKeynote Speaker\n\nA warm welcome to our graduates and families.',
  scheduleTitle: 'Order of Ceremony', schedule: [
    ['TIME', 'PROGRAMME ITEM', 'PRESENTER / PERFORMER'],
    ['8:30', 'Processional March', 'Faculty & candidates'], ['8:45', 'National Anthem & Invocation', 'School choir'],
    ['9:00', 'Welcome Remarks', 'Principal Elena Cruz'], ['9:15', 'Keynote Address', 'Dr. Marco Santos'],
    ['9:45', 'Presentation of Honors', 'Academic committee'], ['10:15', 'Conferral of Diplomas', 'School leadership'],
    ['10:45', 'Valedictory Address & Alma Mater', 'Class of 2026'], ['11:00', 'Recessional', 'All guests'],
  ],
  page4Title: 'With Gratitude', creditsTitle: 'WORKING COMMITTEES & ACKNOWLEDGEMENTS',
  credits: 'CEREMONY  ·  Elena Cruz, Chair  ·  Faculty & staff\nPROGRAMME  ·  Academic Affairs  ·  Student Council\nSTAGE & SOUND  ·  Arts Department  ·  Campus Services\n\nWith heartfelt thanks to our families, volunteers, and community partners.',
  close: '“The future belongs to those who keep learning.”\n\nCongratulations, Class of 2026.',
};
const conference: ProgramSpec = {
  id: 'prog-office-conference', name: 'Corporate Conference & Seminar Program', shortName: 'ANNUAL SUMMIT 2026',
  description: 'Four-page summit programme with keynote spotlight, morning agenda, afternoon tracks, venue information, and check-in details.',
  color: '#0f766e', dark: '#0f172a', accent: '#f59e0b', paper: '#f8fafc', display: 'Space Grotesk', body: 'Inter', layout: 'conference',
  // The generated-artwork shelf lives at `./templates/…` (see `generatedArtwork.ts`), not under `./assets/templates/…`,
  // which never existed — two of these three pointed at a path with no files behind it, and the third at a picture that
  // was never generated at all. The keynote detail is the sample graphic of the same name the gallery already ships.
  coverArt: './templates/abstract-violet-flow.jpg', coverAlt: 'Abstract flowing conference artwork',
  emblem: './templates/architecture-light.jpg', emblemAlt: 'Modern architectural detail',
  secondaryArt: SAMPLE_GRAPHICS.find((g) => g.id === 'speaker-stage')?.src ?? '', secondaryAlt: 'Speaker on a conference stage',
  detailArt: './assets/cliparts/school/clip-div-minimal-black.png', detailAlt: 'Minimal divider artwork',
  coverKicker: 'LEADERSHIP  ·  INNOVATION  ·  IMPACT', title: 'Ideas Into\nAction', subtitle: 'The people, practices, and possibilities shaping what comes next.', date: 'DECEMBER 12, 2026  ·  8:30 AM', venue: 'Harbour Conference Centre\nCebu City',
  page2Title: 'Morning Agenda', messageTitle: 'TIME  ·  SESSION  ·  ROOM',
  message: 'Welcome to the Annual Summit. We are bringing together people ready to share what works, ask better questions, and turn promising ideas into practical next steps.\n\nKeynote begins at 9:30 AM in the Main Hall. Please join us for lunch and afternoon workshops after the morning sessions.',
  morningAgenda: [
    ['TIME', 'SESSION', 'ROOM'], ['8:00', 'Registration & coffee', 'Atrium'], ['8:30', 'Opening & welcome', 'Main Hall'],
    ['9:00', 'State of the sector', 'Main Hall'], ['9:30', 'Keynote: Build for change', 'Main Hall'],
    ['10:30', 'Networking break', 'Atrium'], ['11:00', 'Case studies', 'Panel room'], ['12:00', 'Lunch & connections', 'Garden'],
  ],
  spotlight: 'KEYNOTE SPEAKER', spotlightText: 'Mara Villanueva\nBuilding for a changing world\n\nMain Hall · 9:30 AM',
  scheduleTitle: 'Afternoon Workshops', schedule: [
    ['TIME', 'TRACK / SESSION', 'ROOM / LEAD'], ['1:00', 'Track A: Strategy', 'Room 1'], ['1:00', 'Track B: Product', 'Room 2'],
    ['2:15', 'Track C: Design', 'Room 3'], ['2:15', 'Track D: Operations', 'Room 4'],
    ['2:15', 'Break & networking', 'Atrium'], ['2:45', 'Share-back: one next step', 'Main Hall'],
    ['3:15', 'Closing conversation', 'Mara Villanueva'],
  ],
  page4Title: 'Afternoon Tracks & Check-In', creditsTitle: 'WORKSHOPS  ·  VENUE  ·  CHECK-IN',
  credits: 'TRACK A  ·  Strategy — Room 1, 1:00 PM\nTRACK B  ·  Product — Room 2, 1:00 PM\nTRACK C  ·  Design — Room 3, 2:15 PM\nTRACK D  ·  Operations — Room 4, 2:15 PM\n\nWI-FI  ·  Summit-Guest  /  Welcome2026\nCHECK-IN  ·  Scan at the registration desk. Replace the sample QR destination before printing.\nTRANSIT  ·  Public transport stops at the north entrance.',
  close: 'Thank you to our speakers, partners, and participants.\n\nStay curious. Keep building together.',
};

export const REFRESHED_PROGRAM_TEMPLATES = [makeProgram(graduation), makeProgram(conference)];

const newSpecs: ProgramSpec[] = [
  {
    id: 'prog-recognition-honors', name: 'DepEd Recognition & Honors Program', shortName: 'RECOGNITION 2026',
    description: 'Four-page recognition programme with messages, honors roster, order of ceremony, and working committees.',
    color: '#7a243c', dark: '#4a1525', accent: '#e0a96d', paper: '#fbf5ec', display: 'Playfair Display', body: 'Plus Jakarta Sans', layout: 'recognition',
    coverArt: `${CERT}cert-bg-maroon-heritage.webp`, coverAlt: 'Maroon heritage certificate background',
    emblem: `${CERT}cert-seal-torch-laurel.png`, emblemAlt: 'Torch and laurel recognition seal',
    secondaryArt: `${CLIP}clip-prop-academic-medal.png`, secondaryAlt: 'Academic medal', detailArt: `${CLIP}clip-prop-trophy.png`, detailAlt: 'Award trophy',
    coverKicker: 'DEPARTMENT OF EDUCATION  ·  SCHOOL YEAR 2025–2026', title: 'Recognition\n& Honors', subtitle: 'Celebrating commitment, character, and outstanding achievement.', date: 'MARCH 27, 2026  ·  2:00 PM', venue: 'School Covered Court\nCebu City',
    page2Title: 'Messages & Welcome', messageTitle: 'A note of congratulations',
    message: 'To our learners and families,\n\nToday we recognize the dedication behind every milestone. The certificates presented are signs of something deeper: persistence, care for one another, and the courage to keep growing.\n\nWe thank our teachers, families, and community for making this year of learning possible.',
    spotlight: 'Guest Speaker', spotlightText: 'District Education Supervisor\nWords of encouragement\n\nWelcome, awardees!',
    scheduleTitle: 'Honors Roster', schedule: [
      ['RECOGNITION', 'HONOREE / GRADE', 'PRESENTATION'],
      ['With Highest Honors', '[Learner names]', 'Grade 6'], ['With Highest Honors', '[Learner names]', 'Grade 10'],
      ['With High Honors', '[Learner names]', 'Grade 6'], ['With High Honors', '[Learner names]', 'Grade 10'],
      ['With Honors', '[Learner names]', 'Grade 6'], ['With Honors', '[Learner names]', 'Grade 10'],
      ['Special Awards', '[Learner names]', 'School-wide'],
    ],
    page4Title: 'Honors & Acknowledgements', creditsTitle: 'HONORS ROSTER  ·  COMMITTEES',
    credits: 'PROGRAMME  ·  Academic Committee  ·  [Chair / members]\nSTAGE & AWARDS  ·  Faculty and student volunteers\nREGISTRATION  ·  Student Council\nSOUND & DOCUMENTATION  ·  Campus Media Team\n\nACKNOWLEDGEMENTS  ·  Families, teachers, school leadership, and community partners.\n\nReplace bracketed names with your official committee before printing.',
    close: 'Your effort matters. Your growth inspires us.\n\nCongratulations to every awardee.',
  },
  {
    id: 'prog-music-concert', name: 'Music, Concert & Recital Program', shortName: 'SCHOOL CONCERT 2026',
    description: 'Four-page recital programme with a poster-like cover, repertoire, performer spotlights, and acknowledgements.',
    color: '#4c3c98', dark: '#1e1b4b', accent: '#fcd34d', paper: '#fbf9f2', display: 'Playfair Display', body: 'Montserrat', layout: 'concert',
    coverArt: `${MUSIC}art-bg-gallery-stage-wide.webp`, coverAlt: 'Music performance on a gallery stage',
    emblem: `${MUSIC}art-badge-sining-at-musika-medal.webp`, emblemAlt: 'Sining at Musika medal',
    secondaryArt: `${MUSIC}art-sticker-choir-singers.webp`, secondaryAlt: 'Choir singers', detailArt: `${MUSIC}art-sticker-theater-masks.webp`, detailAlt: 'Theatre masks',
    coverKicker: 'MUSIC  ·  VOICE  ·  COMMUNITY', title: 'An Evening\nof Music', subtitle: 'A school concert celebrating the joy of making music together.', date: 'APRIL 18, 2026  ·  6:00 PM', venue: 'Performing Arts Hall\nCebu City',
    page2Title: 'Featured Performers', messageTitle: 'A note from the Music Department',
    message: 'Welcome to our annual concert. This programme is the result of many hours of listening, practice, collaboration, and brave first performances.\n\nWe hope each song offers a moment to pause, connect, and celebrate the creativity of our students. Thank you for being here to encourage them.',
    spotlight: 'Featured Ensemble', spotlightText: 'School Choir\nDirected by A. Reyes\n\nOpening the evening with a welcome song.',
    scheduleTitle: 'Repertoire · Acts I & II', schedule: [
      ['ACT', 'SELECTION', 'PERFORMER'], ['I', 'Opening: A joyful welcome', 'School Choir'], ['I', 'Sining at Musika', 'Grade 5 Ensemble'],
      ['I', 'A song for the islands', 'Vocal Group'], ['I', 'Interlude: Strings together', 'String Ensemble'],
      ['—', 'INTERMISSION · 15 MINUTES', '—'], ['II', 'Theatre and song medley', 'Drama Club & Choir'],
      ['II', 'Young instrumentalists', 'Student Soloists'], ['II', 'Finale: One school, many voices', 'All performers'],
    ],
    page4Title: 'Thank You for Listening', creditsTitle: 'MUSIC  ·  PRODUCTION  ·  ACKNOWLEDGEMENTS',
    credits: 'MUSIC DIRECTOR  ·  A. Reyes\nSTAGE MANAGER  ·  Performing Arts Team\nSOUND & LIGHT  ·  Campus Media Club\n\nWith thanks to families, teachers, volunteers, and everyone who helped our performers find their voice.',
    close: 'May the music stay with you long after the final note.',
  },
  {
    id: 'prog-wedding-celebration', name: 'Wedding & Anniversary Celebration Program', shortName: 'A CELEBRATION OF LOVE',
    description: 'Four-page wedding celebration programme featuring ceremony order, entourage, and reception details.',
    color: '#be185d', dark: '#533142', accent: '#bd9b61', paper: '#fdfbf7', display: 'Cormorant Garamond', body: 'Plus Jakarta Sans', layout: 'wedding',
    coverArt: `${WEDDING}val-wedding-bg-reception-courtyard-portrait.webp`, coverAlt: 'Courtyard wedding reception with flowers',
    emblem: `${WEDDING}val-wedding-sticker-wedding-bands-sampaguita.webp`, emblemAlt: 'Wedding bands with sampaguita',
    secondaryArt: `${WEDDING}val-wedding-sticker-rose-sampaguita-bouquet.webp`, secondaryAlt: 'Rose and sampaguita bouquet',
    detailArt: `${WEDDING}val-wedding-sticker-floral-wedding-cake.webp`, detailAlt: 'Floral wedding cake',
    coverKicker: 'WITH JOYFUL HEARTS  ·  WE INVITE YOU TO CELEBRATE', title: 'A Day to\nRemember', subtitle: 'The wedding celebration of\n[Name] & [Name]', date: 'JUNE 20, 2026  ·  4:00 PM', venue: 'Garden Pavilion\nCebu City',
    page2Title: 'A Welcome & A Promise', messageTitle: 'With love and gratitude',
    message: 'To our dear family and friends,\n\nThank you for joining us as we begin this new chapter. Your presence, kindness, and support have shaped our story, and we are grateful to share this day with you.\n\nMay this celebration be filled with laughter, happy memories, and the warmth of everyone we love.',
    spotlight: 'The Couple', spotlightText: '[Name] & [Name]\nTogether since [year]\n\nWith love, today and always.',
    scheduleTitle: 'Order of Ceremony', schedule: [
      ['TIME', 'MOMENT', 'DETAIL'], ['3:30', 'Guest arrival', 'Welcome music'], ['4:00', 'Processional', 'Wedding party'],
      ['4:10', 'Opening prayer', 'Officiant'], ['4:20', 'Exchange of vows', 'The couple'], ['4:35', 'Exchange of rings', 'Witnesses'],
      ['4:45', 'Signing & blessing', 'Family'], ['5:00', 'Recessional', 'Newlyweds'], ['5:30', 'Reception & dinner', 'Garden Pavilion'],
    ],
    page4Title: 'Celebrate & Dine', creditsTitle: 'ENTOURAGE  ·  RECEPTION  ·  THANK YOU',
    credits: 'PRINCIPAL SPONSORS  ·  [Names]\nMAID OF HONOR  ·  [Name]   BEST MAN  ·  [Name]\nBRIDESMAIDS  ·  [Names]   GROOMSMEN  ·  [Names]\n\nDINNER  ·  Welcome drinks, family-style dinner, and dessert\nCAKE CEREMONY  ·  Following dinner\nFIRST DANCE  ·  The newlyweds invite you to join them.',
    close: 'Thank you for being part of our beginning.\n\nWith love, [Name] & [Name].',
  },
  {
    id: 'prog-cultural-fiesta', name: 'Buwan ng Wika & Cultural Festival Program', shortName: 'BUWAN NG WIKA 2026',
    description: 'Four-page Filipino cultural festival programme with schedule, contests, showcase, and committee credits.',
    color: '#08745b', dark: '#382b20', accent: '#d7a63c', paper: '#fbf7e9', display: 'Playfair Display', body: 'Plus Jakarta Sans', layout: 'cultural',
    coverArt: `${CULTURE}bg-cultural-nook.webp`, coverAlt: 'Filipino cultural reading nook',
    emblem: `${CULTURE}sticker-anahaw-fan-sampaguita.webp`, emblemAlt: 'Anahaw fan with sampaguita',
    secondaryArt: `${CULTURE}sticker-banduria-guitar-duo.webp`, secondaryAlt: 'Bandurria musicians', detailArt: `${CULTURE}frame-hablon-border.webp`, detailAlt: 'Hablon woven textile border',
    coverKicker: 'WIKA  ·  KULTURA  ·  PAGKAKAISA', title: 'Wika at\nKultura', subtitle: 'A celebration of language, heritage, and the stories we share.', date: 'AGOSTO 28, 2026  ·  8:00 N.U.', venue: 'Paaralang [Pangalan]\nCebu City',
    page2Title: 'Maligayang Pagdating', messageTitle: 'Mensahe ng Pagdiriwang',
    message: 'Mga mag-aaral, pamilya, at panauhin,\n\nMaligayang pagdiriwang ng Buwan ng Wika! Sa pamamagitan ng ating mga wika, naipapasa natin ang mga kuwento, awit, at kaalamang bumubuo sa ating pagkakakilanlan.\n\nMakilahok, makinig, at ipagmalaki ang yaman ng kulturang Pilipino.',
    spotlight: 'Tampok na Pagtatanghal', spotlightText: 'Musika at Sayaw\nMga mag-aaral\n\nMga tinig at tugtugin ng pamayanan.',
    scheduleTitle: 'Iskedyul ng Pista', schedule: [
      ['ORAS', 'GAWAIN', 'PANGKAT'], ['8:00', 'Pambungad at panalangin', 'Paaralan'], ['8:20', 'Parada ng kasuotang Pilipino', 'Bawat baitang'],
      ['9:00', 'Sabayang pagbigkas', 'Mga kalahok'], ['10:00', 'Tugtuging katutubo', 'Pangkat Musika'], ['10:45', 'Paligsahan sa talumpati', 'Mga kalahok'],
      ['1:00', 'Sayaw at awiting-bayan', 'Pangkat Sining'], ['2:00', 'Pagkilala at pangwakas', 'Komite'],
    ],
    page4Title: 'Maraming Salamat', creditsTitle: 'PALIGSAHAN  ·  PAGTATANGHAL  ·  KOMITE',
    credits: 'PALIGSAHAN  ·  Tula, talumpati, at kasuotang Pilipino\nTANGHALAN  ·  Awit, sayaw, at tugtuging katutubo\n\nPANGKALAHATANG TAGAPANGULO  ·  [Pangalan]\nPAG-UUGNAY  ·  Mga guro at kawani\nPALAMUTI AT TUNOG  ·  Samahan ng mga magulang\n\nPalitan ang mga bracket ng opisyal na pangalan bago ilimbag.',
    close: 'Wika natin, yaman natin.\n\nMabuhay ang kulturang Pilipino!',
  },
];

export const PROGRAM_SUITE_TEMPLATES: TemplateDefinition[] = newSpecs.map(makeProgram);

export const REFRESHED_PROGRAM_TEMPLATE_BY_ID = new Map(REFRESHED_PROGRAM_TEMPLATES.map((template) => [template.id, template]));

function makeProgram(spec: ProgramSpec): TemplateDefinition {
  return makeProject(spec);
}
