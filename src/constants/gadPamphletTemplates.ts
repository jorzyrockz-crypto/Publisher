import type { TemplateDefinition } from './templates';
import type { ImageElement, Page, PublisherElement, ShapeElement, TextElement } from '../types/publisher';

const W = 1056;
const H = 816;
const PANEL = W / 3;
const INK = '#26324a';
const MUTED = '#5f6b7d';
const PAPER = '#fffaf4';

type Palette = {
  primary: string;
  dark: string;
  accent: string;
};

const P: Palette = {
  primary: '#7446a8',
  dark: '#3e285f',
  accent: '#f2b84b',
};

function shape(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor: string,
  shapeType: ShapeElement['shapeType'] = 'rectangle',
  zIndex = 1,
  extra: Partial<ShapeElement> = {},
): ShapeElement {
  return {
    id, type: 'shape', shapeType, x, y, width, height, rotation: 0, zIndex,
    fillColor, strokeColor: 'transparent', strokeWidth: 0, ...extra,
  };
}

function text(
  id: string,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  color = INK,
  options: Partial<TextElement> = {},
): TextElement {
  return {
    id, type: 'text', x, y, width, height, rotation: 0, zIndex: 20,
    text: value, fontFamily: 'Aptos', fontSize, fontWeight: 'normal',
    fontStyle: 'normal', textDecoration: 'none', color,
    textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10,
    lineHeight: 1.3, padding: 0, autoFit: 'shrink', autoSizeText: true,
    ...options,
  };
}

function panelBase(id: string, x: number, color: string): ShapeElement {
  return shape(id, x, 0, PANEL, H, color, 'rectangle', 0);
}

function accentOrb(id: string, x: number, y: number, size: number, color: string, z = 2) {
  return shape(id, x, y, size, size, color, 'circle', z);
}

function hill(id: string, x: number, y: number, width: number, height: number, color: string, rotation = 0) {
  return shape(id, x, y, width, height, color, 'triangle', 3, { rotation });
}

function panelTitle(elements: PublisherElement[], id: string, x: number, eyebrow: string, title: string, color = P.dark) {
  elements.push(
    text(`${id}-eyebrow`, eyebrow.toUpperCase(), x + 34, 48, PANEL - 68, 24, 11, P.primary,
      { fontWeight: '800', letterSpacing: 1.6 }),
    text(`${id}-title`, title, x + 34, 82, PANEL - 68, 104, 36, color,
      { fontFamily: 'Georgia', fontWeight: 'bold', lineHeight: 1.08 }),
  );
}

function bullet(elements: PublisherElement[], id: string, x: number, y: number, heading: string, body: string, color = INK) {
  elements.push(
    shape(`${id}-dot`, x, y + 4, 12, 12, P.accent, 'circle', 12),
    text(`${id}-heading`, heading, x + 24, y, PANEL - 82, 30, 18, color, { fontWeight: '800' }),
    text(`${id}-body`, body, x + 24, y + 29, PANEL - 82, 66, 15, MUTED, { lineHeight: 1.35 }),
  );
}

function coverIllustration(elements: PublisherElement[], x: number) {
  // A native, editable vector landscape and welcoming school community motif.
  elements.push(
    accentOrb(`cover-sun-${x}`, x + 220, 418, 82, '#f8cf75', 2),
    hill(`cover-hill-a-${x}`, x + 12, 520, 330, 220, '#a8c5ad'),
    hill(`cover-hill-b-${x}`, x + 128, 560, 290, 180, '#719b83', 4),
    shape(`cover-ground-${x}`, x, 690, PANEL, 126, '#426d5b', 'rectangle', 5),
    shape(`cover-school-${x}`, x + 116, 550, 132, 112, '#fff7e8', 'rounded-rect', 8),
    shape(`cover-roof-${x}`, x + 100, 520, 164, 58, P.primary, 'triangle', 9),
    shape(`cover-door-${x}`, x + 171, 602, 30, 60, '#b77b55', 'rounded-rect', 10),
    shape(`cover-window-a-${x}`, x + 132, 590, 24, 24, '#8cc8d8', 'rectangle', 10),
    shape(`cover-window-b-${x}`, x + 210, 590, 24, 24, '#8cc8d8', 'rectangle', 10),
    // Two simplified people; every piece remains independently editable.
    accentOrb(`person-head-a-${x}`, x + 48, 620, 34, '#bd805f', 12),
    shape(`person-body-a-${x}`, x + 40, 654, 50, 70, '#f2b84b', 'rounded-rect', 12),
    accentOrb(`person-head-b-${x}`, x + 270, 610, 34, '#8e5b46', 12),
    shape(`person-body-b-${x}`, x + 260, 644, 54, 80, '#e9e2f3', 'rounded-rect', 12),
  );
}


const COVER_ART = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 760"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#d9efff"/><stop offset=".58" stop-color="#fff4d8"/><stop offset="1" stop-color="#f7c9a5"/></linearGradient><linearGradient id="mount" x2="0" y2="1"><stop stop-color="#6db6a0"/><stop offset="1" stop-color="#245f62"/></linearGradient><linearGradient id="purple" x2="0" y2="1"><stop stop-color="#9b55c8"/><stop offset="1" stop-color="#54258e"/></linearGradient><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#ffe58a"/><stop offset="1" stop-color="#efa928"/></linearGradient></defs><rect width="700" height="760" fill="url(#sky)"/><circle cx="540" cy="155" r="66" fill="#fff4bd" opacity=".8"/><path d="M0 380 115 255 205 335 325 205 440 340 555 230 700 365V760H0Z" fill="#8fc6c0"/><path d="M0 420 135 305 250 390 385 270 510 395 620 290 700 360V760H0Z" fill="url(#mount)"/><path d="M0 470Q170 390 310 465T700 445V760H0Z" fill="#5c9a65"/><g fill="#286b52"><path d="M20 360q35-105 72 0zM65 375q38-125 78 0zM585 360q34-115 70 0zM630 380q32-95 65 0z"/></g><g transform="translate(350 390)"><rect x="0" y="88" width="270" height="155" rx="8" fill="#fff1d2"/><path d="M-18 100 132 12 288 100Z" fill="#32765e"/><path d="M-18 100 132 12 288 100" fill="none" stroke="#f7c54c" stroke-width="9"/><rect x="26" y="125" width="48" height="58" rx="4" fill="#85cce0"/><rect x="98" y="125" width="48" height="58" rx="4" fill="#85cce0"/><rect x="174" y="125" width="48" height="58" rx="4" fill="#85cce0"/><rect x="112" y="175" width="48" height="68" rx="8" fill="#9d6b4f"/><path d="M232 20V-40" stroke="#6b4b3a" stroke-width="5"/><path d="M235-38 280-25 235-8Z" fill="#e93f56"/><path d="M235-38 257-31 235-8Z" fill="#fff"/></g><g transform="translate(55 420)"><path d="M20 300q-10-90 35-128 55-28 92 0 43 38 32 128Z" fill="#e8c7a7"/><path d="M32 182q-8-82 55-94 72 10 63 94l-25 23H56Z" fill="#222d46"/><ellipse cx="88" cy="150" rx="48" ry="57" fill="#c88763"/><path d="M42 148q-5-75 48-80 60 6 55 78-22-32-52-32-26 0-51 34Z" fill="#20263b"/><path d="M55 213 88 244 122 213 148 300H28Z" fill="#f4eee2"/><path d="M87 245 102 245 112 300H78Z" fill="#7044a2"/></g><g transform="translate(210 430)"><path d="M12 290q-6-85 38-130 52-25 94 4 36 37 28 126Z" fill="#d7a17d"/><ellipse cx="86" cy="145" rx="46" ry="55" fill="#d99a75"/><path d="M40 145q-8-65 48-77 58 10 53 80-18-30-49-30-30 0-52 27Z" fill="#24243c"/><path d="M48 205q38 33 76 0l40 85H10Z" fill="#b98bd5"/><path d="M84 206 84 286" stroke="#fff" stroke-width="7"/><rect x="112" y="242" width="36" height="52" rx="5" fill="#6b3c9a"/></g><path d="M0 655Q170 570 330 660T700 635V760H0Z" fill="url(#purple)"/><path d="M0 638Q170 555 330 644T700 620" fill="none" stroke="url(#gold)" stroke-width="30"/><path d="M0 690Q170 615 330 700T700 680" fill="none" stroke="#c77be0" stroke-width="18" opacity=".8"/></svg>`;
const INSIDE_ART = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 260"><defs><linearGradient id="dawn" x2="0" y2="1"><stop stop-color="#d9efff"/><stop offset=".7" stop-color="#fff4d8"/><stop offset="1" stop-color="#f7d0a5"/></linearGradient><linearGradient id="hills" x2="0" y2="1"><stop stop-color="#80c1a2"/><stop offset="1" stop-color="#246b58"/></linearGradient><linearGradient id="wave" x2="0" y2="1"><stop stop-color="#9c58c7"/><stop offset="1" stop-color="#51248b"/></linearGradient></defs><rect width="1200" height="260" fill="url(#dawn)"/><circle cx="600" cy="45" r="38" fill="#fff2b7"/><path d="M0 150 120 70 230 140 360 55 500 150 640 65 770 145 920 50 1050 145 1200 75V260H0Z" fill="#8fc8c0"/><path d="M0 175 140 105 270 175 410 92 560 176 710 96 850 175 1010 90 1130 170 1200 140V260H0Z" fill="url(#hills)"/><path d="M0 205Q190 145 370 205T740 195T1200 180V260H0Z" fill="#4f946a"/><g transform="translate(870 82)"><rect x="0" y="65" width="210" height="85" rx="5" fill="#fff1d2"/><path d="M-14 70 105 4 225 70Z" fill="#35785f"/><rect x="24" y="88" width="38" height="34" fill="#80c9dd"/><rect x="82" y="88" width="38" height="34" fill="#80c9dd"/><rect x="145" y="88" width="38" height="34" fill="#80c9dd"/><path d="M190 5V-30" stroke="#75533c" stroke-width="4"/><path d="M193-28 228-18 193-7Z" fill="#e83e54"/></g><g fill="#264e52"><circle cx="155" cy="180" r="16"/><path d="M130 245q0-55 25-55t25 55Z"/><circle cx="205" cy="188" r="14"/><path d="M185 245q0-44 20-44t20 44Z"/><circle cx="265" cy="178" r="16"/><path d="M242 245q0-52 23-52t23 52Z"/></g><path d="M0 225Q250 175 460 230T900 215T1200 210V260H0Z" fill="url(#wave)"/><path d="M0 218Q250 168 460 223T900 208T1200 203" fill="none" stroke="#f6c44b" stroke-width="13"/></svg>`;
function svgImage(id: string, svg: string, x: number, y: number, width: number, height: number, zIndex = 2): ImageElement {
  return { id, type: 'image', name: 'Illustrated GAD artwork', src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, x, y, width, height, rotation: 0, zIndex, opacity: 1, imageFit: 'cover', imageScale: 1, imageRotation: 0, flipH: false, flipV: false, panX: 0, panY: 0 } as ImageElement;
}

function createTeachersPamphlet(): TemplateDefinition {
  const outside: PublisherElement[] = [
    panelBase('gad-out-flap-bg', 0, '#f5edfb'),
    panelBase('gad-out-back-bg', PANEL, '#fffaf4'),
    panelBase('gad-out-cover-bg', PANEL * 2, P.dark),
  ];

  outside.push(svgImage('gad-flap-landscape-art', INSIDE_ART, 0, 540, PANEL, 276, 1));
  panelTitle(outside, 'flap', 0, 'A school community commitment', 'Every learner deserves respect.', P.dark);
  outside.push(
    text('flap-copy', 'Gender equality begins with the everyday choices we make—in our classrooms, offices, homes, and communities.', 34, 220, PANEL - 68, 108, 17, MUTED),
    shape('flap-quote-bg', 28, 374, PANEL - 56, 150, '#e8d9f5', 'rounded-rect', 4),
    text('flap-quote', '“Respect is not optional. It is how we make every space safe for everyone.”', 52, 400, PANEL - 104, 96, 22, P.dark, { fontFamily: 'Georgia', fontStyle: 'italic', fontWeight: 'bold' }),
    text('flap-footer', 'LEARN • LISTEN • ACT', 34, 744, PANEL - 68, 24, 11, P.primary, { fontWeight: '800', letterSpacing: 1.5 }),
  );

  panelTitle(outside, 'back', PANEL, 'Take action', 'Where to seek help', P.dark);
  outside.push(
    text('back-copy', 'If you experience or witness gender-based violence, bullying, or sexual harassment:', PANEL + 34, 214, PANEL - 68, 76, 16, MUTED),
  );
  bullet(outside, 'back-step-1', PANEL + 34, 306, 'Tell a trusted adult', 'Approach a teacher, school head, guidance personnel, or designated child protection focal person.');
  bullet(outside, 'back-step-2', PANEL + 34, 426, 'Report safely', 'Share what happened without confronting the person responsible or spreading private details.');
  bullet(outside, 'back-step-3', PANEL + 34, 546, 'Ask for support', 'The school should listen, document appropriately, protect privacy, and refer when needed.');
  outside.push(
    shape('back-contact-bg', PANEL + 26, 682, PANEL - 52, 90, '#f1e8f8', 'rounded-rect', 5),
    text('back-contact', 'SCHOOL CONTACT / REFERRAL DESK\n[Insert school contact details]', PANEL + 44, 700, PANEL - 88, 58, 12, P.dark, { fontWeight: 'bold' }),
  );

  outside.push(
    svgImage('gad-cover-teacher-art', COVER_ART, PANEL * 2, 526, PANEL, 290, 2),
    text('cover-kicker', 'GENDER AND DEVELOPMENT • SCHOOL ADVOCACY', PANEL * 2 + 34, 192, PANEL - 68, 40, 11, '#e8d9f5', { fontWeight: '800', letterSpacing: 1.3 }),
    text('cover-title', 'SAFE\nSCHOOLS.\nEQUAL\nVOICES.', PANEL * 2 + 34, 244, PANEL - 68, 210, 48, '#ffffff', { fontFamily: 'Georgia', fontWeight: 'bold', lineHeight: 1.02 }),
    text('cover-subtitle', 'Preventing gender-based violence, bullying, and sexual harassment', PANEL * 2 + 36, 466, PANEL - 72, 78, 17, '#f1e8fa', { fontWeight: '600' }),
  );
  // Detailed school-community illustration replaces the former geometric placeholder.

  const inside: PublisherElement[] = [
    panelBase('gad-in-left-bg', 0, '#fffaf4'),
    panelBase('gad-in-middle-bg', PANEL, '#f5effb'),
    panelBase('gad-in-right-bg', PANEL * 2, '#edf6f2'),
    svgImage('gad-inside-landscape-art', INSIDE_ART, 0, 680, W, 136, 1),
  ];

  panelTitle(inside, 'inside-prevent', 0, '01 • Prevention', 'Build a culture of respect');
  inside.push(
    text('prevent-intro', 'Prevention starts before harm happens. Make respect visible in routines, language, and decisions.', 34, 214, PANEL - 68, 82, 13, MUTED),
  );
  bullet(inside, 'prevent-a', 34, 324, 'Set clear expectations', 'Explain acceptable conduct, boundaries, and reporting options to all learners and personnel.');
  bullet(inside, 'prevent-b', 34, 452, 'Challenge harmful behavior', 'Address sexist jokes, exclusion, intimidation, and harassment early and consistently.');
  bullet(inside, 'prevent-c', 34, 580, 'Make spaces inclusive', 'Use fair participation, respectful language, and accessible activities for everyone.');

  panelTitle(inside, 'inside-respond', PANEL, '02 • Response', 'Listen. Protect. Act.', P.dark);
  inside.push(
    text('respond-intro', 'A safe response takes the concern seriously and puts the affected person’s safety and dignity first.', PANEL + 34, 214, PANEL - 68, 82, 13, MUTED),
  );
  bullet(inside, 'respond-a', PANEL + 34, 324, 'Listen without blame', 'Stay calm. Believe the person enough to listen and avoid questions that suggest fault.');
  bullet(inside, 'respond-b', PANEL + 34, 452, 'Ensure immediate safety', 'Address urgent risks and connect the person with a trusted support person.');
  bullet(inside, 'respond-c', PANEL + 34, 580, 'Keep information private', 'Share details only with people who need them to provide protection and support.');

  panelTitle(inside, 'inside-refer', PANEL * 2, '03 • Referral', 'Connect to the right support', '#245c4a');
  inside.push(
    text('refer-intro', 'Referral is a supportive hand-off—not a way to dismiss or pass on responsibility.', PANEL * 2 + 34, 214, PANEL - 68, 82, 13, MUTED),
  );
  bullet(inside, 'refer-a', PANEL * 2 + 34, 324, 'Follow school procedures', 'Refer to the designated school focal person or child protection mechanism.');
  bullet(inside, 'refer-b', PANEL * 2 + 34, 452, 'Coordinate appropriately', 'Engage parents, health, social welfare, or other authorized services when required.');
  bullet(inside, 'refer-c', PANEL * 2 + 34, 580, 'Follow through', 'Check that support was received and that retaliation or further harm is addressed.');

  const page = (id: string, name: string, elements: PublisherElement[]): Page => ({
    id, name, width: W, height: H, orientation: 'landscape',
    backgroundColor: PAPER,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
    guides: [
      { id: `${id}-fold-a`, orientation: 'vertical', position: PANEL },
      { id: `${id}-fold-b`, orientation: 'vertical', position: PANEL * 2 },
    ],
    elements,
  });

  return {
    id: 'gad-teachers-trifold',
    name: 'GAD Advocacy • Teachers Trifold',
    description: 'Editable, two-sided A4 landscape trifold on prevention, response, and referral for a safer, more inclusive school.',
    category: 'Brochure',
    thumbnailColor: P.primary,
    thumbnailGradient: 'linear-gradient(135deg, #3e285f 0%, #7446a8 58%, #f2b84b 100%)',
    project: {
      id: 'proj-gad-teachers-trifold',
      name: 'GAD Advocacy • Teachers Trifold.pub',
      pageSizeName: 'a4-landscape',
      colorScheme: 'office',
      activePageIndex: 0,
      pages: [
        page('gad-outside', 'Outside • Back / Flap / Cover', outside),
        page('gad-inside', 'Inside • Three advocacy panels', inside),
      ],
      masterPage: { elements: [], showOnAllPages: false },
    },
  };
}

export const GAD_PAMPHLET_TEMPLATES: TemplateDefinition[] = [createTeachersPamphlet()];
