import type { TemplateDefinition } from './templates';
import type { Page, PublisherElement, ShapeElement, TextElement } from '../types/publisher';

const W = 1056;
const H = 816;
const PANEL = W / 3;
const INK = '#26324a';
const MUTED = '#5f6b7d';
const PAPER = '#fffaf4';

type Palette = {
  primary: string;
  dark: string;
  soft: string;
  accent: string;
  pale: string;
};

const P: Palette = {
  primary: '#7446a8',
  dark: '#3e285f',
  soft: '#eadcf7',
  accent: '#f2b84b',
  pale: '#fbf6ff',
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
    text(`${id}-title`, title, x + 34, 82, PANEL - 68, 104, 29, color,
      { fontFamily: 'Georgia', fontWeight: 'bold', lineHeight: 1.08 }),
  );
}

function bullet(elements: PublisherElement[], id: string, x: number, y: number, heading: string, body: string, color = INK) {
  elements.push(
    shape(`${id}-dot`, x, y + 4, 12, 12, P.accent, 'circle', 12),
    text(`${id}-heading`, heading, x + 24, y, PANEL - 82, 25, 15, color, { fontWeight: '800' }),
    text(`${id}-body`, body, x + 24, y + 29, PANEL - 82, 66, 12, MUTED, { lineHeight: 1.35 }),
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

function createTeachersPamphlet(): TemplateDefinition {
  const outside: PublisherElement[] = [
    panelBase('gad-out-flap-bg', 0, '#f5edfb'),
    panelBase('gad-out-back-bg', PANEL, '#fffaf4'),
    panelBase('gad-out-cover-bg', PANEL * 2, P.dark),
    // Fold guides are visible as subtle dotted rules in the editor and can be hidden before printing.
    shape('gad-out-fold-1', PANEL - 1, 0, 2, H, '#d8c9e6', 'rectangle', 90, { opacity: 0.65 }),
    shape('gad-out-fold-2', PANEL * 2 - 1, 0, 2, H, '#d8c9e6', 'rectangle', 90, { opacity: 0.65 }),
  ];

  panelTitle(outside, 'flap', 0, 'A school community commitment', 'Every learner deserves respect.', P.dark);
  outside.push(
    text('flap-copy', 'Gender equality begins with the everyday choices we make—in our classrooms, offices, homes, and communities.', 34, 220, PANEL - 68, 108, 15, MUTED),
    shape('flap-quote-bg', 28, 374, PANEL - 56, 150, '#e8d9f5', 'rounded-rect', 4),
    text('flap-quote', '“Respect is not optional. It is how we make every space safe for everyone.”', 52, 400, PANEL - 104, 96, 19, P.dark, { fontFamily: 'Georgia', fontStyle: 'italic', fontWeight: 'bold' }),
    text('flap-footer', 'LEARN • LISTEN • ACT', 34, 744, PANEL - 68, 24, 11, P.primary, { fontWeight: '800', letterSpacing: 1.5 }),
  );

  panelTitle(outside, 'back', PANEL, 'Take action', 'Where to seek help', P.dark);
  outside.push(
    text('back-copy', 'If you experience or witness gender-based violence, bullying, or sexual harassment:', PANEL + 34, 214, PANEL - 68, 76, 13, MUTED),
  );
  bullet(outside, 'back-step-1', PANEL + 34, 306, 'Tell a trusted adult', 'Approach a teacher, school head, guidance personnel, or designated child protection focal person.');
  bullet(outside, 'back-step-2', PANEL + 34, 426, 'Report safely', 'Share what happened without confronting the person responsible or spreading private details.');
  bullet(outside, 'back-step-3', PANEL + 34, 546, 'Ask for support', 'The school should listen, document appropriately, protect privacy, and refer when needed.');
  outside.push(
    shape('back-contact-bg', PANEL + 26, 682, PANEL - 52, 90, P.soft, 'rounded-rect', 5),
    text('back-contact', 'SCHOOL CONTACT / REFERRAL DESK\n[Insert school contact details]', PANEL + 44, 700, PANEL - 88, 58, 12, P.dark, { fontWeight: 'bold' }),
  );

  outside.push(
    accentOrb('cover-orb-a', PANEL * 2 + 250, 34, 76, '#9b78bd', 2),
    accentOrb('cover-orb-b', PANEL * 2 + 288, 90, 28, P.accent, 3),
    text('cover-kicker', 'GENDER AND DEVELOPMENT • SCHOOL ADVOCACY', PANEL * 2 + 34, 192, PANEL - 68, 40, 10, '#e8d9f5', { fontWeight: '800', letterSpacing: 1.3 }),
    text('cover-title', 'SAFE\nSCHOOLS.\nEQUAL\nVOICES.', PANEL * 2 + 34, 244, PANEL - 68, 210, 42, '#ffffff', { fontFamily: 'Georgia', fontWeight: 'bold', lineHeight: 1.02 }),
    text('cover-subtitle', 'Preventing gender-based violence, bullying, and sexual harassment', PANEL * 2 + 36, 466, PANEL - 72, 78, 15, '#f1e8fa', { fontWeight: '600' }),
  );
  coverIllustration(outside, PANEL * 2);

  const inside: PublisherElement[] = [
    panelBase('gad-in-left-bg', 0, '#fffaf4'),
    panelBase('gad-in-middle-bg', PANEL, '#f5effb'),
    panelBase('gad-in-right-bg', PANEL * 2, '#edf6f2'),
    shape('gad-in-fold-1', PANEL - 1, 0, 2, H, '#d8c9e6', 'rectangle', 90, { opacity: 0.65 }),
    shape('gad-in-fold-2', PANEL * 2 - 1, 0, 2, H, '#d8c9e6', 'rectangle', 90, { opacity: 0.65 }),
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
    margins: { top: 36, right: 36, bottom: 36, left: 36 },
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
    category: 'GAD Pamphlet',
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
