import type { TemplateDefinition } from './templates';
import type { ImageElement, Page, PageMargins, ShapeElement, TextElement } from '../types/publisher';

const SP = './asset-packs/school-programs-v1/full/';

/* Crisp vector sweeps & geometric facets (URL-encoded SVG data URIs). */
const SVG_NAVY_TOP_ARC =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20150%22%20width%3D%22320%22%20height%3D%22150%22%3E%3Cpath%20d%3D%22M0%2C0%20L320%2C0%20C280%2C95%20175%2C145%200%2C130%20Z%22%20fill%3D%22%230f172a%22%2F%3E%3Cpath%20d%3D%22M0%2C130%20C175%2C145%20280%2C95%20320%2C0%20L320%2C14%20C275%2C112%20170%2C156%200%2C142%20Z%22%20fill%3D%22%23d97706%22%2F%3E%3C%2Fsvg%3E';

const SVG_PHOTO_RING_ARC =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20460%20460%22%20width%3D%22460%22%20height%3D%22460%22%3E%3Ccircle%20cx%3D%22230%22%20cy%3D%22230%22%20r%3D%22222%22%20fill%3D%22none%22%20stroke%3D%22%230f172a%22%20stroke-width%3D%2212%22%20stroke-dasharray%3D%22760%20640%22%20stroke-dashoffset%3D%22190%22%20stroke-linecap%3D%22round%22%2F%3E%3Ccircle%20cx%3D%22230%22%20cy%3D%22230%22%20r%3D%22206%22%20fill%3D%22none%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%226%22%20stroke-dasharray%3D%22680%20620%22%20stroke-dashoffset%3D%22160%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E';

const SVG_NAVY_BOTTOM_WAVE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20360%22%20width%3D%22794%22%20height%3D%22360%22%3E%3Cpath%20d%3D%22M0%2C130%20C230%2C20%20510%2C230%20794%2C70%20L794%2C360%20L0%2C360%20Z%22%20fill%3D%22%23d97706%22%2F%3E%3Cpath%20d%3D%22M0%2C155%20C245%2C48%20515%2C248%20794%2C95%20L794%2C360%20L0%2C360%20Z%22%20fill%3D%22%230f172a%22%2F%3E%3C%2Fsvg%3E';

const SVG_EMERALD_CORNER_LATTICE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20260%20260%22%20width%3D%22260%22%20height%3D%22260%22%3E%3Cpolygon%20points%3D%220%2C0%20260%2C0%20260%2C260%22%20fill%3D%22%2314532d%22%2F%3E%3Cpolygon%20points%3D%2270%2C0%20260%2C0%20260%2C190%22%20fill%3D%22%2315803d%22%2F%3E%3Cpolygon%20points%3D%22145%2C0%20260%2C0%20260%2C115%22%20fill%3D%22%23f59e0b%22%2F%3E%3C%2Fsvg%3E';

const SVG_EMERALD_BOTTOM_FACETS =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20430%22%20width%3D%22794%22%20height%3D%22430%22%3E%3Cpolygon%20points%3D%220%2C140%20340%2C40%20794%2C190%20794%2C430%200%2C430%22%20fill%3D%22%23dcfce7%22%2F%3E%3Cpolygon%20points%3D%220%2C185%20260%2C85%20560%2C235%20794%2C110%20794%2C430%200%2C430%22%20fill%3D%22%2315803d%22%20fill-opacity%3D%220.88%22%2F%3E%3Cpolygon%20points%3D%220%2C235%20460%2C145%20794%2C250%20794%2C430%200%2C430%22%20fill%3D%22%2314532d%22%2F%3E%3Cpolygon%20points%3D%22510%2C155%20794%2C85%20794%2C250%22%20fill%3D%22%23f59e0b%22%20fill-opacity%3D%220.92%22%2F%3E%3C%2Fsvg%3E';

type Box = readonly [x: number, y: number, width: number, height: number];
type TextOptions = {
  color: string;
  size: number;
  weight?: TextElement['fontWeight'];
  font?: string;
  align?: TextElement['textAlign'];
  valign?: TextElement['verticalAlign'];
  line?: number;
  spacing?: number;
  z?: number;
};

const text = (
  id: string,
  [x, y, width, height]: Box,
  value: string,
  opts: TextOptions,
): TextElement => ({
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
  // The project model calls CSS 700-weight `bold`.
  fontWeight: opts.weight ?? 'normal',
  fontStyle: 'normal',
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
  opts: { fit?: ImageElement['objectFit']; radius?: number; z?: number } = {},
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
  zIndex: opts.z ?? 3,
  objectFit: opts.fit ?? 'contain',
  aspectRatioLocked: true,
  borderRadius: opts.radius,
  // Built-in pack art follows the catalogue's locked-art convention; inline SVG geometry stays editable.
  locked: !src.startsWith('data:'),
});

const COVER_MARGINS: PageMargins = { top: 48, right: 56, bottom: 48, left: 64 };
const coverPage = (id: string, backgroundColor: string, elements: Page['elements']): Page => ({
  id,
  name: 'Folder Cover',
  width: 794,
  height: 1123,
  orientation: 'portrait',
  backgroundColor,
  margins: { ...COVER_MARGINS },
  guides: [],
  elements,
});

export const FOLDER_COVER_TEMPLATES: TemplateDefinition[] = [
  /* ------------------------------------------------------------------ *
   * 1. Teacher Portfolio Folder Cover (Curved Sweep & Circular Photo)
   * ------------------------------------------------------------------ */
  {
    id: 'cover-folder-teacher-rpms',
    name: 'Teacher Portfolio Folder Cover',
    description:
      'Modern A4 folder cover for Teacher RPMS–PPST Portfolios and COT binders featuring bold left-aligned typography, a circular classroom photo framed by sweeping navy and gold arcs, and a curved footer wave.',
    category: 'Cover Document',
    thumbnailColor: '#0f172a',
    thumbnailGradient: 'linear-gradient(135deg, #ffffff 0%, #dbeafe 45%, #0f172a 100%)',
    project: {
      id: 'proj-cover-folder-teacher-rpms',
      name: 'Teacher Portfolio Folder Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'corporate',
      activePageIndex: 0,
      pages: [
        coverPage('p1', '#ffffff', [
          image('tpf-top-arc', 'Top Corner Curve', SVG_NAVY_TOP_ARC, [0, 0, 320, 150], { z: 2 }),
          image(
            'tpf-seal',
            'Laurel Star Emblem',
            `${SP}sp-badge-faculty-meeting-laurel-star-v1.webp`,
            [454, 48, 34, 68],
          ),
          text('tpf-agency', [500, 54, 238, 58], 'DEPARTMENT OF EDUCATION\nDivision of [Division]\n[Name of School]', {
            size: 11.5,
            weight: 'bold',
            color: '#334155',
            valign: 'middle',
            line: 1.4,
          }),
          text('tpf-kicker', [64, 196, 440, 24], 'RPMS–PPST & COT  •  SY 2026–2027', {
            size: 12,
            weight: '800',
            color: '#b45309',
            valign: 'middle',
            line: 1.2,
            spacing: 2,
          }),
          text('tpf-title', [64, 228, 460, 152], 'TEACHER’S\nPORTFOLIO', {
            size: 58,
            weight: '800',
            color: '#0f172a',
            valign: 'top',
            line: 1.05,
            spacing: -0.5,
          }),
          text(
            'tpf-subtitle',
            [64, 392, 280, 88],
            'Classroom Observation Records, Means of Verification & Instructional Artifacts',
            { size: 14, weight: '600', color: '#475569', line: 1.5 },
          ),
          shape('tpf-accent-rule', [64, 496, 72, 5], '#d97706'),
          image('tpf-photo-arc', 'Concentric Frame Arcs', SVG_PHOTO_RING_ARC, [314, 344, 460, 460], { z: 2 }),
          image(
            'tpf-photo',
            'Classroom Scene Photo',
            `${SP}sp-backdrop-buwan-ng-wika-classroom-celebration-v1.webp`,
            [344, 374, 400, 400],
            { fit: 'cover', radius: 200 },
          ),
          image('tpf-bottom-wave', 'Bottom Sweeping Wave', SVG_NAVY_BOTTOM_WAVE, [0, 763, 794, 360], { z: 2 }),
          text('tpf-prepared-lbl', [64, 938, 520, 20], 'PREPARED & SUBMITTED BY', {
            size: 10.5,
            weight: '800',
            color: '#fbbf24',
            valign: 'middle',
            line: 1.2,
            spacing: 2,
          }),
          text('tpf-owner', [64, 964, 660, 38], '[TEACHER FULL NAME]', {
            size: 25,
            weight: '800',
            color: '#ffffff',
            valign: 'middle',
            line: 1.2,
            spacing: 0.6,
          }),
          text('tpf-role', [64, 1008, 660, 44], '[Teacher I / II / III]   •   [Grade Level & Learning Area]\nRater: [School Head Name], Principal', {
            size: 13,
            weight: '600',
            color: '#cbd5e1',
            valign: 'top',
            line: 1.45,
          }),
          shape('tpf-rule-top', [96, 154, 634, 1.5], '#cbd5e1'),
        ]),
      ],
    },
  },

  /* ------------------------------------------------------------------ *
   * 2. Class Records Folder Cover (Modern Angular Geometric Facets)
   * ------------------------------------------------------------------ */
  {
    id: 'cover-folder-class-advisory',
    name: 'Class Records Folder Cover',
    description:
      'Modern geometric A4 folder cover for Class Advisory & DepEd School Forms (SF1–SF10) featuring a top-right corner lattice, clean open typography, and layered emerald-and-amber facets.',
    category: 'Cover Document',
    thumbnailColor: '#15803d',
    thumbnailGradient: 'linear-gradient(135deg, #fafaf9 0%, #bbf7d0 50%, #14532d 100%)',
    project: {
      id: 'proj-cover-folder-class-advisory',
      name: 'Class Records Folder Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'nature',
      activePageIndex: 0,
      pages: [
        coverPage('p1', '#fafaf9', [
          image(
            'crf-top-lattice',
            'Geometric Corner Lattice',
            SVG_EMERALD_CORNER_LATTICE,
            [534, 0, 260, 260],
            { z: 2 },
          ),
          text('crf-agency', [64, 58, 440, 58], 'DEPARTMENT OF EDUCATION\nSchools Division of [Division]\n[Name of School]', {
            size: 12,
            weight: 'bold',
            color: '#1e293b',
            valign: 'middle',
            line: 1.45,
          }),
          text('crf-kicker', [64, 256, 650, 24], 'HOMEROOM ADVISORY  •  SY 2026–2027', {
            size: 12.5,
            weight: '800',
            color: '#15803d',
            valign: 'middle',
            line: 1.2,
            spacing: 2.2,
          }),
          text('crf-title', [64, 290, 660, 158], 'CLASS\nRECORDS', {
            size: 68,
            weight: '800',
            color: '#0f172a',
            valign: 'top',
            line: 1.02,
            spacing: -0.8,
          }),
          shape('crf-accent-bar', [64, 462, 88, 6], '#f59e0b'),
          text('crf-subtitle', [64, 484, 580, 64], 'DepEd School Forms (SF1, SF2, SF5, SF9, SF10)\n& Learner Progress Compilation', {
            size: 16,
            weight: '600',
            color: '#475569',
            line: 1.45,
          }),
          image('crf-bottom-facets', 'Geometric Mountain Facets', SVG_EMERALD_BOTTOM_FACETS, [0, 693, 794, 430], { z: 2 }),
          text('crf-section-lbl', [64, 918, 660, 20], 'GRADE LEVEL & SECTION', {
            size: 10.5,
            weight: '800',
            color: '#fde047',
            valign: 'middle',
            line: 1.2,
            spacing: 2,
          }),
          text('crf-section', [64, 944, 666, 38], '[GRADE LEVEL] — [SECTION NAME]', {
            size: 25,
            weight: '800',
            color: '#ffffff',
            valign: 'middle',
            line: 1.2,
            spacing: 0.6,
          }),
          text('crf-adviser', [64, 988, 666, 28], 'Class Adviser: [Teacher Full Name]   •   Room [00]', {
            size: 14,
            weight: '600',
            color: '#dcfce7',
            valign: 'middle',
            line: 1.2,
          }),
          text('crf-privacy', [64, 1054, 666, 20], 'CONFIDENTIAL LEARNER RECORDS  •  DATA PRIVACY ACT (RA 10173)', {
            size: 10,
            weight: 'bold',
            color: '#86efac',
            valign: 'middle',
            line: 1.2,
            spacing: 1.4,
          }),
        ]),
      ],
    },
  },
];
