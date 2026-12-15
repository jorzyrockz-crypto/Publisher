import type { TemplateDefinition } from './templates';

const SP = './asset-packs/school-programs-v1/full/';
const SB = './asset-packs/storybook-reading-v1/full/';

/* ------------------------------------------------------------------ *
 * Inline SVG Vector Shapes (URL-encoded, exact viewBox aspect ratios)
 * ------------------------------------------------------------------ */

const SVG_SIP_CHEVRON_TOP =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org/2000/svg%22%20viewBox%3D%220%200%20360%20420%22%20width%3D%22360%22%20height%3D%22420%22%3E%3Cpolygon%20points%3D%22110%2C0%20360%2C0%20360%2C380%20220%2C240%22%20fill%3D%22%230f172a%22%2F%3E%3Cpolygon%20points%3D%22180%2C0%20360%2C0%20360%2C260%20265%2C165%22%20fill%3D%22%231d4ed8%22%2F%3E%3Cpolygon%20points%3D%22245%2C0%20360%2C0%20360%2C140%20305%2C85%22%20fill%3D%22%23f59e0b%22%2F%3E%3C%2Fsvg%3E';

const SVG_SIP_BOTTOM_WEDGE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org/2000/svg%22%20viewBox%3D%220%200%20794%20290%22%20width%3D%22794%22%20height%3D%22290%22%3E%3Cpolygon%20points%3D%220%2C40%20794%2C155%20794%2C290%200%2C290%22%20fill%3D%22%23f59e0b%22%2F%3E%3Cpolygon%20points%3D%220%2C62%20794%2C175%20794%2C290%200%2C290%22%20fill%3D%22%230f172a%22%2F%3E%3C%2Fsvg%3E';

const SVG_AR_CORNER_RED =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org/2000/svg%22%20viewBox%3D%220%200%20240%20240%22%20width%3D%22240%22%20height%3D%22240%22%3E%3Cpolygon%20points%3D%220%2C0%20240%2C0%20240%2C240%22%20fill%3D%22%239f1239%22%2F%3E%3Cpolygon%20points%3D%2280%2C0%20240%2C0%20240%2C160%22%20fill%3D%22%23e11d48%22%2F%3E%3Cpolygon%20points%3D%22155%2C0%20240%2C0%20240%2C85%22%20fill%3D%22%23fda4af%22%2F%3E%3C%2Fsvg%3E';

const SVG_AR_STEPPED_PEAKS =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org/2000/svg%22%20viewBox%3D%220%200%20794%20340%22%20width%3D%22794%22%20height%3D%22340%22%3E%3Cpolygon%20points%3D%220%2C120%20230%2C230%20520%2C70%20794%2C195%20794%2C340%200%2C340%22%20fill%3D%22%23fecdd3%22%2F%3E%3Cpolygon%20points%3D%220%2C165%20280%2C260%20590%2C115%20794%2C210%20794%2C340%200%2C340%22%20fill%3D%22%23e11d48%22%20fill-opacity%3D%220.88%22%2F%3E%3Cpolygon%20points%3D%220%2C215%20350%2C140%20794%2C245%20794%2C340%200%2C340%22%20fill%3D%22%23881337%22%2F%3E%3C%2Fsvg%3E';

const SVG_LAC_TOP_WAVE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20230%22%20width%3D%22794%22%20height%3D%22230%22%3E%3Cpath%20d%3D%22M0%2C0%20L794%2C0%20L794%2C155%20C580%2C235%20260%2C95%200%2C195%20Z%22%20fill%3D%22%23f43f5e%22%20fill-opacity%3D%220.32%22%2F%3E%3Cpath%20d%3D%22M0%2C0%20L794%2C0%20L794%2C125%20C560%2C205%20250%2C65%200%2C165%20Z%22%20fill%3D%22%234c0519%22%2F%3E%3C%2Fsvg%3E';

const SVG_LAC_BOTTOM_WAVE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20270%22%20width%3D%22794%22%20height%3D%22270%22%3E%3Cpath%20d%3D%22M0%2C95%20C250%2C15%20540%2C165%20794%2C65%20L794%2C270%20L0%2C270%20Z%22%20fill%3D%22%23f43f5e%22%20fill-opacity%3D%220.35%22%2F%3E%3Cpath%20d%3D%22M0%2C125%20C265%2C48%20545%2C192%20794%2C98%20L794%2C270%20L0%2C270%20Z%22%20fill%3D%22%234c0519%22%2F%3E%3C%2Fsvg%3E';

const SVG_BRIGADA_BLUE_ARC =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20640%22%20width%3D%22794%22%20height%3D%22640%22%3E%3Cpath%20d%3D%22M0%2C110%20C340%2C110%20610%2C335%20670%2C640%20L0%2C640%20Z%22%20fill%3D%22%231d4ed8%22%20fill-opacity%3D%220.94%22%2F%3E%3Cpath%20d%3D%22M0%2C490%20L794%2C490%20L794%2C640%20L0%2C640%20Z%22%20fill%3D%22%231e3a8a%22%2F%3E%3C%2Fsvg%3E';

const SVG_BRIGADA_STAMP =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20180%20180%22%20width%3D%22180%22%20height%3D%22180%22%3E%3Ccircle%20cx%3D%2290%22%20cy%3D%2290%22%20r%3D%2284%22%20fill%3D%22%231e3a8a%22%20fill-opacity%3D%220.92%22%20stroke%3D%22%23fbbf24%22%20stroke-width%3D%224%22%2F%3E%3Ccircle%20cx%3D%2290%22%20cy%3D%2290%22%20r%3D%2272%22%20fill%3D%22none%22%20stroke%3D%22%2393c5fd%22%20stroke-width%3D%221.5%22%20stroke-dasharray%3D%224%204%22%2F%3E%3C%2Fsvg%3E';

const SVG_SMEA_LEFT_SWEEP =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20560%201123%22%20width%3D%22560%22%20height%3D%221123%22%3E%3Cpath%20d%3D%22M0%2C0%20L455%2C0%20C390%2C390%20435%2C775%20555%2C1123%20L0%2C1123%20Z%22%20fill%3D%22%2310b981%22%2F%3E%3Cpath%20d%3D%22M0%2C0%20L435%2C0%20C370%2C390%20415%2C775%20532%2C1123%20L0%2C1123%20Z%22%20fill%3D%22%230f172a%22%2F%3E%3C%2Fsvg%3E';

const SVG_DRRM_TOP_CHEVRON =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20300%22%20width%3D%22794%22%20height%3D%22300%22%3E%3Cpolygon%20points%3D%220%2C0%20794%2C0%20794%2C145%20397%2C295%200%2C145%22%20fill%3D%22%230f172a%22%2F%3E%3Cpolygon%20points%3D%220%2C125%20397%2C272%20794%2C125%20794%2C152%20397%2C300%200%2C152%22%20fill%3D%22%23ea580c%22%2F%3E%3C%2Fsvg%3E';

const SVG_DRRM_BOT_CHEVRON =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20330%22%20width%3D%22794%22%20height%3D%22330%22%3E%3Cpolygon%20points%3D%220%2C165%20397%2C15%20794%2C165%20794%2C330%200%2C330%22%20fill%3D%22%23ea580c%22%2F%3E%3Cpolygon%20points%3D%220%2C195%20397%2C48%20794%2C195%20794%2C330%200%2C330%22%20fill%3D%22%230f172a%22%2F%3E%3C%2Fsvg%3E';

const SVG_READING_TOP_WAVE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20460%20190%22%20width%3D%22460%22%20height%3D%22190%22%3E%3Cpath%20d%3D%22M0%2C0%20L460%2C0%20C380%2C115%20210%2C175%200%2C155%20Z%22%20fill%3D%22%2399f6e4%22%20fill-opacity%3D%220.65%22%2F%3E%3Cpath%20d%3D%22M0%2C0%20L360%2C0%20C290%2C95%20155%2C140%200%2C125%20Z%22%20fill%3D%22%230f766e%22%2F%3E%3C%2Fsvg%3E';

const SVG_READING_BOT_WAVE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%20410%22%20width%3D%22794%22%20height%3D%22410%22%3E%3Cpath%20d%3D%22M0%2C155%20C230%2C35%20520%2C245%20794%2C95%20L794%2C410%20L0%2C410%20Z%22%20fill%3D%22%235eead4%22%20fill-opacity%3D%220.48%22%2F%3E%3Cpath%20d%3D%22M0%2C195%20C260%2C85%20540%2C270%20794%2C130%20L794%2C410%20L0%2C410%20Z%22%20fill%3D%22%2310b981%22%20fill-opacity%3D%220.62%22%2F%3E%3Cpath%20d%3D%22M0%2C235%20C280%2C135%20550%2C290%20794%2C165%20L794%2C410%20L0%2C410%20Z%22%20fill%3D%22%230f766e%22%2F%3E%3C%2Fsvg%3E';

const SVG_GAD_SWEEP_OVERLAY =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%201123%22%20width%3D%22794%22%20height%3D%221123%22%3E%3Cpath%20d%3D%22M0%2C0%20L794%2C0%20L794%2C220%20C540%2C170%20410%2C310%20410%2C530%20C410%2C750%20540%2C880%20794%2C835%20L794%2C1123%20L0%2C1123%20Z%22%20fill%3D%22%23faf5ff%22%2F%3E%3Cpath%20d%3D%22M794%2C220%20C540%2C170%20410%2C310%20410%2C530%20C410%2C750%20540%2C880%20794%2C835%22%20fill%3D%22none%22%20stroke%3D%22%237c3aed%22%20stroke-width%3D%2214%22%2F%3E%3Cpath%20d%3D%22M0%2C875%20C290%2C815%20530%2C925%20794%2C855%20L794%2C1123%20L0%2C1123%20Z%22%20fill%3D%22%23f59e0b%22%2F%3E%3Cpath%20d%3D%22M0%2C895%20C290%2C835%20530%2C942%20794%2C875%20L794%2C1123%20L0%2C1123%20Z%22%20fill%3D%22%234c1d95%22%2F%3E%3C%2Fsvg%3E';

const SVG_CPC_SAND_SLATE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20794%201123%22%20width%3D%22794%22%20height%3D%221123%22%3E%3Cpath%20d%3D%22M0%2C0%20L794%2C0%20L794%2C470%20C530%2C330%20240%2C320%200%2C430%20Z%22%20fill%3D%22%23f5ebe0%22%2F%3E%3Cpath%20d%3D%22M0%2C430%20C240%2C320%20530%2C330%20794%2C470%20L794%2C490%20C530%2C350%20240%2C340%200%2C450%20Z%22%20fill%3D%22%23d97706%22%2F%3E%3C%2Fsvg%3E';

const SVG_SELG_DIAMOND_GRID =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20390%20740%22%20width%3D%22390%22%20height%3D%22740%22%3E%3Cg%20transform%3D%22translate(160%2C150)%20rotate(45)%22%3E%3Crect%20x%3D%22-95%22%20y%3D%22-95%22%20width%3D%22190%22%20height%3D%22190%22%20rx%3D%2224%22%20fill%3D%22%231d4ed8%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(30%2C280)%20rotate(45)%22%3E%3Crect%20x%3D%22-95%22%20y%3D%22-95%22%20width%3D%22190%22%20height%3D%22190%22%20rx%3D%2224%22%20fill%3D%22%230f172a%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(160%2C410)%20rotate(45)%22%3E%3Crect%20x%3D%22-95%22%20y%3D%22-95%22%20width%3D%22190%22%20height%3D%22190%22%20rx%3D%2224%22%20fill%3D%22%2338bdf8%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(30%2C540)%20rotate(45)%22%3E%3Crect%20x%3D%22-95%22%20y%3D%22-95%22%20width%3D%22190%22%20height%3D%22190%22%20rx%3D%2224%22%20fill%3D%22%23f59e0b%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E';

export const ADDITIONAL_COVER_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'cover-sip-aip-plan',
    name: 'School Improvement Plan (E-SIP & AIP) Cover',
    description:
      'Clean architectural A4 cover for Enhanced School Improvement Plans (E-SIP) and Annual Implementation Plans (AIP) with top-right navy and gold chevrons and a lower wedge.',
    category: 'Cover Document',
    thumbnailColor: '#1d4ed8',
    thumbnailGradient: 'linear-gradient(135deg, #ffffff 0%, #dbeafe 52%, #0f172a 100%)',
    project: {
      id: 'proj-cover-sip-aip',
      name: 'School Improvement Plan Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'corporate',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1',
          name: 'Cover Page',
          width: 794,
          height: 1123,
          orientation: 'portrait',
          backgroundColor: '#ffffff',
          margins: { top: 48, right: 56, bottom: 48, left: 64 },
          guides: [],
          elements: [
            {
              id: 'sip-top-chevron', type: 'image', name: 'Top Right Chevron', src: SVG_SIP_CHEVRON_TOP,
              x: 434, y: 0, width: 360, height: 420, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'sip-agency', type: 'text', x: 64, y: 58, width: 380, height: 60, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION\nRegion [Region]  •  Division of [Division]\n[Name of School]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#334155', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'sip-kicker', type: 'text', x: 64, y: 280, width: 520, height: 24, rotation: 0, zIndex: 3,
              text: '3-YEAR PLANNING CYCLE  •  SY 2026–2029',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12.5, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#1d4ed8', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2.2, padding: 0,
            },
            {
              id: 'sip-title', type: 'text', x: 64, y: 314, width: 640, height: 215, rotation: 0, zIndex: 3,
              text: 'SCHOOL\nIMPROVEMENT\nPLAN',
              fontFamily: 'Plus Jakarta Sans', fontSize: 60, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#0f172a', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.05, letterSpacing: -0.8, padding: 0,
            },
            {
              id: 'sip-rule', type: 'shape', shapeType: 'rectangle', x: 64, y: 544, width: 96, height: 6, rotation: 0, zIndex: 2, strokeColor: 'transparent', strokeWidth: 0, fillColor: '#f59e0b',
            },
            {
              id: 'sip-subtitle', type: 'text', x: 64, y: 568, width: 560, height: 64, rotation: 0, zIndex: 3,
              text: 'Enhanced School Improvement Plan (E-SIP)\n& Annual Implementation Plan (AIP)',
              fontFamily: 'Plus Jakarta Sans', fontSize: 17, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#475569', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'sip-bot-wedge', type: 'image', name: 'Bottom Navy Wedge', src: SVG_SIP_BOTTOM_WEDGE,
              x: 0, y: 833, width: 794, height: 290, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'sip-spt-lbl', type: 'text', x: 64, y: 962, width: 660, height: 20, rotation: 0, zIndex: 3,
              text: 'SCHOOL PLANNING TEAM (SPT)',
              fontFamily: 'Plus Jakarta Sans', fontSize: 10.5, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#fbbf24', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'sip-head', type: 'text', x: 64, y: 988, width: 660, height: 36, rotation: 0, zIndex: 3,
              text: '[SCHOOL HEAD NAME], Principal / SPT Chairperson',
              fontFamily: 'Plus Jakarta Sans', fontSize: 20, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'sip-district', type: 'text', x: 64, y: 1030, width: 660, height: 26, rotation: 0, zIndex: 3,
              text: 'School ID: [000000]   •   [District Name]   •   Schools Division of [Division]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#cbd5e1', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-action-research',
    name: 'Action Research & Innovation Cover',
    description:
      'Editorial A4 manuscript and binder cover for BERF / Division Classroom-Based Action Research with a crimson geometric corner lattice and stepped lower peaks.',
    category: 'Cover Document',
    thumbnailColor: '#9f1239',
    thumbnailGradient: 'linear-gradient(135deg, #fafaf9 0%, #fecdd3 55%, #881337 100%)',
    project: {
      id: 'proj-cover-action-research',
      name: 'Action Research Manuscript Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'warm',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#fafaf9',
          margins: { top: 48, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'ar-corner-red', type: 'image', name: 'Crimson Corner Lattice', src: SVG_AR_CORNER_RED,
              x: 554, y: 0, width: 240, height: 240, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'ar-agency', type: 'text', x: 64, y: 58, width: 460, height: 60, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION\nSchools Division of [Division]\n[Name of School]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#334155', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'ar-kicker', type: 'text', x: 64, y: 236, width: 650, height: 24, rotation: 0, zIndex: 3,
              text: 'CLASSROOM-BASED INQUIRY  •  BERF / DIVISION RESEARCH',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#be123c', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'ar-title', type: 'text', x: 64, y: 270, width: 660, height: 156, rotation: 0, zIndex: 3,
              text: 'ACTION\nRESEARCH',
              fontFamily: 'Lora', fontSize: 64, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#1c1917', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.04, padding: 0,
            },
            {
              id: 'ar-rule', type: 'shape', shapeType: 'rectangle', x: 64, y: 444, width: 96, height: 5, rotation: 0, zIndex: 2, strokeColor: 'transparent', strokeWidth: 0, fillColor: '#e11d48',
            },
            {
              id: 'ar-study-title', type: 'text', x: 64, y: 468, width: 650, height: 140, rotation: 0, zIndex: 3,
              text: '“[Full Title of Action Research Study or Instructional Innovation Project]”',
              fontFamily: 'Lora', fontSize: 21, fontWeight: 'bold', fontStyle: 'italic', textDecoration: 'none',
              color: '#44403c', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.4, padding: 0,
            },
            {
              id: 'ar-peaks', type: 'image', name: 'Stepped Crimson Peaks', src: SVG_AR_STEPPED_PEAKS,
              x: 0, y: 783, width: 794, height: 340, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'ar-proponent-lbl', type: 'text', x: 64, y: 968, width: 660, height: 20, rotation: 0, zIndex: 3,
              text: 'PROPONENT / RESEARCHER',
              fontFamily: 'Plus Jakarta Sans', fontSize: 10.5, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#fecdd3', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'ar-proponent', type: 'text', x: 64, y: 994, width: 660, height: 36, rotation: 0, zIndex: 3,
              text: '[RESEARCHER FULL NAME], [Position]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 21, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'ar-meta', type: 'text', x: 64, y: 1036, width: 660, height: 24, rotation: 0, zIndex: 3,
              text: 'Learning Area: [Subject]   •   School Year 2026–2027',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffe4e6', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-lac-inset-training',
    name: 'SLAC & INSET Training Portfolio Cover',
    description:
      'Dual-wave plum and rose A4 binder cover for School Learning Action Cell (SLAC) sessions and In-Service Training (INSET) documentation.',
    category: 'Cover Document',
    thumbnailColor: '#4c0519',
    thumbnailGradient: 'linear-gradient(135deg, #4c0519 0%, #fff1f2 50%, #881337 100%)',
    project: {
      id: 'proj-cover-lac-inset',
      name: 'SLAC & INSET Portfolio Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'warm',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#fffbfc',
          margins: { top: 32, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'lac-top-wave', type: 'image', name: 'Top Plum Wave', src: SVG_LAC_TOP_WAVE,
              x: 0, y: 0, width: 794, height: 230, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'lac-agency', type: 'text', x: 64, y: 36, width: 666, height: 48, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION  •  DIVISION OF [DIVISION]\n[NAME OF SCHOOL]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffe4e6', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'lac-kicker', type: 'text', x: 64, y: 292, width: 666, height: 24, rotation: 0, zIndex: 3,
              text: 'PROFESSIONAL DEVELOPMENT  •  SY 2026–2027',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#be123c', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2.4, padding: 0,
            },
            {
              id: 'lac-title', type: 'text', x: 64, y: 332, width: 666, height: 154, rotation: 0, zIndex: 3,
              text: 'SLAC & INSET\nPORTFOLIO',
              fontFamily: 'Lora', fontSize: 58, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#4c0519', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.08, letterSpacing: 1, padding: 0,
            },
            {
              id: 'lac-rule', type: 'shape', shapeType: 'rectangle', x: 349, y: 508, width: 96, height: 4, rotation: 0, zIndex: 2, strokeColor: 'transparent', strokeWidth: 0, fillColor: '#f43f5e',
            },
            {
              id: 'lac-subtitle', type: 'text', x: 110, y: 534, width: 574, height: 76, rotation: 0, zIndex: 3,
              text: 'School Learning Action Cell Session Guides,\nTraining Matrices & Faculty Development Records',
              fontFamily: 'Plus Jakarta Sans', fontSize: 16, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#57534e', textAlign: 'center', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.5, padding: 0,
            },
            {
              id: 'lac-bot-wave', type: 'image', name: 'Bottom Plum Wave', src: SVG_LAC_BOTTOM_WAVE,
              x: 0, y: 853, width: 794, height: 270, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'lac-coord', type: 'text', x: 64, y: 988, width: 666, height: 34, rotation: 0, zIndex: 3,
              text: 'LAC Facilitator: [Coordinator Full Name]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 19, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'lac-sub-footer', type: 'text', x: 64, y: 1028, width: 666, height: 24, rotation: 0, zIndex: 3,
              text: '[Grade Level / Department]   •   Noted by: [School Head Name], Principal',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#fecdd3', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-brigada-eskwela',
    name: 'Brigada Eskwela Report Cover',
    description:
      'Full-bleed school campus cover with a sweeping cobalt-blue quarter-circle sweep and circular emblem stamp for Brigada Eskwela and Adopt-a-School portfolios.',
    category: 'Cover Document',
    thumbnailColor: '#1d4ed8',
    thumbnailGradient: 'linear-gradient(135deg, #93c5fd 0%, #1d4ed8 55%, #1e3a8a 100%)',
    project: {
      id: 'proj-cover-brigada-eskwela',
      name: 'Brigada Eskwela Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'vibrant',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#1e3a8a',
          margins: { top: 48, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'be-photo', type: 'image', name: 'School Campus Scene', src: `${SP}sp-backdrop-buwan-ng-wika-school-entrance-v1.webp`,
              x: 0, y: 0, width: 794, height: 780, rotation: 0, zIndex: 1, objectFit: 'cover', aspectRatioLocked: false, locked: true,
            },
            {
              id: 'be-blue-arc', type: 'image', name: 'Sweeping Cobalt Arc', src: SVG_BRIGADA_BLUE_ARC,
              x: 0, y: 483, width: 794, height: 640, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'be-stamp-bg', type: 'image', name: 'Circular Stamp Seal', src: SVG_BRIGADA_STAMP,
              x: 556, y: 54, width: 180, height: 180, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'be-stamp-txt', type: 'text', x: 572, y: 106, width: 148, height: 76, rotation: 0, zIndex: 3,
              text: 'DEPED\nBRIGADA\n2026',
              fontFamily: 'Plus Jakarta Sans', fontSize: 15, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#fef08a', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.25, letterSpacing: 1.5, padding: 0,
            },
            {
              id: 'be-kicker', type: 'text', x: 64, y: 706, width: 520, height: 22, rotation: 0, zIndex: 3,
              text: 'ADOPT-A-SCHOOL & PARTNERSHIP REPORT',
              fontFamily: 'Plus Jakarta Sans', fontSize: 11.5, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#fde047', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'be-title', type: 'text', x: 64, y: 736, width: 640, height: 148, rotation: 0, zIndex: 3,
              text: 'BRIGADA\nESKWELA',
              fontFamily: 'Plus Jakarta Sans', fontSize: 62, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.04, padding: 0,
            },
            {
              id: 'be-subtitle', type: 'text', x: 64, y: 896, width: 640, height: 30, rotation: 0, zIndex: 3,
              text: 'Bayanihan sa Paaralan  •  School Readiness & Stakeholder Mobilization',
              fontFamily: 'Lora', fontSize: 16, fontWeight: 'bold', fontStyle: 'italic', textDecoration: 'none',
              color: '#dbeafe', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'be-footer', type: 'text', x: 64, y: 996, width: 666, height: 54, rotation: 0, zIndex: 3,
              text: '[NAME OF SCHOOL]  •  Schools Division of [Division]\nBrigada Coordinator: [Coordinator Name]   •   School Head: [Principal Name]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#eff6ff', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.5, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-smea-quarterly',
    name: 'SMEA Quarterly Review Cover',
    description:
      'Asymmetric dark-slate and emerald sweep overlapping a faculty planning backdrop for School Monitoring, Evaluation, and Adjustment (SMEA) reports.',
    category: 'Cover Document',
    thumbnailColor: '#0f172a',
    thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #10b981 58%, #f8fafc 100%)',
    project: {
      id: 'proj-cover-smea',
      name: 'SMEA Quarterly Review Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'corporate',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#0f172a',
          margins: { top: 48, right: 56, bottom: 48, left: 56 }, guides: [],
          elements: [
            {
              id: 'smea-photo', type: 'image', name: 'Faculty Planning Room', src: `${SP}sp-backdrop-faculty-meeting-staff-room-v1.webp`,
              x: 240, y: 0, width: 554, height: 1123, rotation: 0, zIndex: 1, objectFit: 'cover', aspectRatioLocked: false, locked: true,
            },
            {
              id: 'smea-left-sweep', type: 'image', name: 'Dark Slate Left Sweep', src: SVG_SMEA_LEFT_SWEEP,
              x: 0, y: 0, width: 560, height: 1123, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'smea-agency', type: 'text', x: 56, y: 64, width: 340, height: 58, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION\nSchools Division of [Division]\n[Name of School]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 11.5, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#cbd5e1', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'smea-kicker', type: 'text', x: 56, y: 286, width: 340, height: 24, rotation: 0, zIndex: 3,
              text: 'QUARTER [1–4]  •  SY 2026–2027',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#34d399', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'smea-title', type: 'text', x: 56, y: 320, width: 350, height: 210, rotation: 0, zIndex: 3,
              text: 'SMEA\nQUARTERLY\nREPORT',
              fontFamily: 'Plus Jakarta Sans', fontSize: 52, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.06, padding: 0,
            },
            {
              id: 'smea-rule', type: 'shape', shapeType: 'rectangle', x: 56, y: 548, width: 76, height: 5, rotation: 0, zIndex: 3, strokeColor: 'transparent', strokeWidth: 0, fillColor: '#10b981',
            },
            {
              id: 'smea-subtitle', type: 'text', x: 56, y: 572, width: 330, height: 92, rotation: 0, zIndex: 3,
              text: 'School Monitoring, Evaluation &\nAdjustment Performance Review\nand Bottleneck Analysis',
              fontFamily: 'Plus Jakarta Sans', fontSize: 14.5, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#94a3b8', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.5, padding: 0,
            },
            {
              id: 'smea-footer', type: 'text', x: 56, y: 966, width: 380, height: 84, rotation: 0, zIndex: 3,
              text: 'M&E Coordinator: [Name]\nSchool Head: [Principal Name]\nDate Presented: [Month Day, 2026]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12.5, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#e2e8f0', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.55, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-drrm-contingency',
    name: 'School DRRM & Contingency Plan Cover',
    description:
      'High-contrast navy and burnt-orange geometric chevron A4 cover for School Disaster Risk Reduction & Management (SDRRM) Contingency Plans.',
    category: 'Cover Document',
    thumbnailColor: '#ea580c',
    thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #ea580c 52%, #ffffff 100%)',
    project: {
      id: 'proj-cover-drrm',
      name: 'School DRRM Contingency Plan Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'vibrant',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#ffffff',
          margins: { top: 40, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'drrm-top-chev', type: 'image', name: 'Top Navy Chevron', src: SVG_DRRM_TOP_CHEVRON,
              x: 0, y: 0, width: 794, height: 300, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'drrm-agency', type: 'text', x: 64, y: 44, width: 666, height: 56, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION  •  SCHOOL DISASTER RISK REDUCTION & MANAGEMENT\n[NAME OF SCHOOL]  •  DIVISION OF [DIVISION]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 11.5, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#fed7aa', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.5, letterSpacing: 0.8, padding: 0,
            },
            {
              id: 'drrm-kicker', type: 'text', x: 64, y: 344, width: 666, height: 24, rotation: 0, zIndex: 3,
              text: 'SAFETY & PREPAREDNESS MANUAL  •  SY 2026–2027',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ea580c', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2.2, padding: 0,
            },
            {
              id: 'drrm-title', type: 'text', x: 64, y: 382, width: 666, height: 152, rotation: 0, zIndex: 3,
              text: 'SDRRM\nCONTINGENCY PLAN',
              fontFamily: 'Plus Jakarta Sans', fontSize: 54, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#0f172a', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.08, padding: 0,
            },
            {
              id: 'drrm-subtitle', type: 'text', x: 100, y: 554, width: 594, height: 64, rotation: 0, zIndex: 3,
              text: 'Emergency Evacuation Protocols, Hazard Mapping,\nEarly Warning Systems & Continuity of Learning',
              fontFamily: 'Plus Jakarta Sans', fontSize: 15.5, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#475569', textAlign: 'center', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.5, padding: 0,
            },
            {
              id: 'drrm-bot-chev', type: 'image', name: 'Bottom Navy Chevron', src: SVG_DRRM_BOT_CHEVRON,
              x: 0, y: 793, width: 794, height: 330, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'drrm-coord', type: 'text', x: 64, y: 978, width: 666, height: 34, rotation: 0, zIndex: 3,
              text: 'School DRRM Coordinator: [Coordinator Name]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 19, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'drrm-head', type: 'text', x: 64, y: 1018, width: 666, height: 26, rotation: 0, zIndex: 3,
              text: 'Approved by: [School Head Name], Principal   •   [Barangay / Municipality]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#fdba74', textAlign: 'center', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-reading-phil-iri',
    name: 'Phil-IRI & Literacy Portfolio Cover',
    description:
      'Organic flowing teal and emerald waves on crisp white with a circular library vignette for Phil-IRI, CRLA, and Catch-Up Fridays reading binders.',
    category: 'Cover Document',
    thumbnailColor: '#0f766e',
    thumbnailGradient: 'linear-gradient(135deg, #ffffff 0%, #5eead4 52%, #0f766e 100%)',
    project: {
      id: 'proj-cover-reading-phil-iri',
      name: 'Phil-IRI Literacy Portfolio Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'nature',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#ffffff',
          margins: { top: 48, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'ri-top-wave', type: 'image', name: 'Top Teal Curve', src: SVG_READING_TOP_WAVE,
              x: 0, y: 0, width: 460, height: 190, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'ri-agency', type: 'text', x: 470, y: 52, width: 268, height: 58, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION\nDivision of [Division]\n[Name of School]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 11.5, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#134e4a', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.4, padding: 0,
            },
            {
              id: 'ri-kicker', type: 'text', x: 64, y: 230, width: 420, height: 24, rotation: 0, zIndex: 3,
              text: 'PHIL-IRI & CRLA  •  SY 2026–2027',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#0f766e', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'ri-title', type: 'text', x: 64, y: 262, width: 430, height: 154, rotation: 0, zIndex: 3,
              text: 'READING\nPORTFOLIO',
              fontFamily: 'Plus Jakarta Sans', fontSize: 56, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#0f172a', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.05, padding: 0,
            },
            {
              id: 'ri-subtitle', type: 'text', x: 64, y: 428, width: 310, height: 92, rotation: 0, zIndex: 3,
              text: 'Literacy Assessment Profiles,\nIntervention Tracking & Catch-Up Fridays Documentation',
              fontFamily: 'Plus Jakarta Sans', fontSize: 14.5, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#475569', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.5, padding: 0,
            },
            {
              id: 'ri-photo', type: 'image', name: 'Library Reading Vignette', src: `${SB}bg-treehouse-library-wide.webp`,
              x: 410, y: 374, width: 330, height: 330, rotation: 0, zIndex: 2, objectFit: 'cover', aspectRatioLocked: true, borderRadius: 165, locked: true,
            },
            {
              id: 'ri-bot-wave', type: 'image', name: 'Flowing Emerald Waves', src: SVG_READING_BOT_WAVE,
              x: 0, y: 713, width: 794, height: 410, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'ri-coord', type: 'text', x: 64, y: 974, width: 666, height: 36, rotation: 0, zIndex: 3,
              text: 'Reading Coordinator: [Teacher Full Name]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 20, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'ri-grade', type: 'text', x: 64, y: 1016, width: 666, height: 26, rotation: 0, zIndex: 3,
              text: '[Grade Level & Section]   •   English & Filipino Literacy Program',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13.5, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#ccfbf1', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-gad-advocacy',
    name: 'GAD Plan & Budget Binder Cover',
    description:
      'Curved arch photo window framed by deep royal-violet and gold sweeps for Gender and Development (GAD) Plans, Budgets, and Accomplishment Reports.',
    category: 'Cover Document',
    thumbnailColor: '#6d28d9',
    thumbnailGradient: 'linear-gradient(135deg, #faf5ff 0%, #7c3aed 55%, #4c1d95 100%)',
    project: {
      id: 'proj-cover-gad',
      name: 'GAD Plan & Budget Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'vibrant',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#faf5ff',
          margins: { top: 48, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'gad-photo', type: 'image', name: 'Inclusive Classroom Scene', src: `${SP}sp-backdrop-gad-inclusive-classroom-v1.webp`,
              x: 380, y: 200, width: 414, height: 660, rotation: 0, zIndex: 1, objectFit: 'cover', aspectRatioLocked: false, locked: true,
            },
            {
              id: 'gad-sweep', type: 'image', name: 'Violet Arch Frame Overlay', src: SVG_GAD_SWEEP_OVERLAY,
              x: 0, y: 0, width: 794, height: 1123, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'gad-agency', type: 'text', x: 64, y: 54, width: 666, height: 54, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION  •  GENDER AND DEVELOPMENT FOCAL POINT SYSTEM\n[NAME OF SCHOOL]  •  DIVISION OF [DIVISION]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 11.5, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#4c1d95', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'gad-kicker', type: 'text', x: 64, y: 262, width: 320, height: 24, rotation: 0, zIndex: 3,
              text: 'ANNUAL GPB & AR  •  2026',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#7c3aed', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'gad-title', type: 'text', x: 64, y: 294, width: 330, height: 210, rotation: 0, zIndex: 3,
              text: 'GAD\nPLAN &\nBUDGET',
              fontFamily: 'Plus Jakarta Sans', fontSize: 54, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#2e1065', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.06, padding: 0,
            },
            {
              id: 'gad-subtitle', type: 'text', x: 64, y: 522, width: 310, height: 92, rotation: 0, zIndex: 3,
              text: 'Gender-Responsive Programs,\nAttribution & Accomplishment\nDocumentation',
              fontFamily: 'Plus Jakarta Sans', fontSize: 14.5, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#5b21b6', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.5, padding: 0,
            },
            {
              id: 'gad-focal', type: 'text', x: 64, y: 966, width: 666, height: 36, rotation: 0, zIndex: 3,
              text: 'GAD Focal Person: [Coordinator Full Name]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 20, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'gad-head', type: 'text', x: 64, y: 1008, width: 666, height: 26, rotation: 0, zIndex: 3,
              text: 'Approved by: [School Head Name], Principal   •   School Year 2026–2027',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13.5, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#ede9fe', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-child-protection-guidance',
    name: 'Child Protection & Guidance Cover',
    description:
      'Warm sand and deep charcoal diagonal sweep with a circular counseling-room vignette for Child Protection Committee (CPC) and Guidance folders.',
    category: 'Cover Document',
    thumbnailColor: '#1e293b',
    thumbnailGradient: 'linear-gradient(135deg, #f5ebe0 0%, #d97706 48%, #1e293b 100%)',
    project: {
      id: 'proj-cover-cpc-guidance',
      name: 'Child Protection & Guidance Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'warm',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#1e293b',
          margins: { top: 48, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'cpc-sand-sweep', type: 'image', name: 'Sand & Amber Sweep', src: SVG_CPC_SAND_SLATE,
              x: 0, y: 0, width: 794, height: 1123, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'cpc-photo', type: 'image', name: 'Guidance Counseling Room', src: `${SP}sp-backdrop-gad-counseling-room-v1.webp`,
              x: 446, y: 84, width: 280, height: 280, rotation: 0, zIndex: 3, objectFit: 'cover', aspectRatioLocked: true, borderRadius: 140, locked: true,
            },
            {
              id: 'cpc-agency', type: 'text', x: 64, y: 68, width: 360, height: 64, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION\nSchools Division of [Division]\n[Name of School]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#44403c', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'cpc-kicker', type: 'text', x: 64, y: 520, width: 666, height: 24, rotation: 0, zIndex: 3,
              text: 'LEARNER WELFARE & SAFE SCHOOLS  •  DO 40, S. 2012',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#fbbf24', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 2, padding: 0,
            },
            {
              id: 'cpc-title', type: 'text', x: 64, y: 556, width: 666, height: 154, rotation: 0, zIndex: 3,
              text: 'CHILD PROTECTION\n& GUIDANCE',
              fontFamily: 'Lora', fontSize: 54, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#fefce8', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.08, padding: 0,
            },
            {
              id: 'cpc-subtitle', type: 'text', x: 64, y: 724, width: 620, height: 64, rotation: 0, zIndex: 3,
              text: 'Child Protection Committee (CPC) Records,\nGuidance Interventions & Referral Registry',
              fontFamily: 'Plus Jakarta Sans', fontSize: 16, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#cbd5e1', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'cpc-footer', type: 'text', x: 64, y: 966, width: 666, height: 76, rotation: 0, zIndex: 3,
              text: 'Guidance Designate: [Coordinator Name]   •   School Head: [Principal Name]\nSTRICTLY CONFIDENTIAL  •  DATA PRIVACY ACT (RA 10173)',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12.5, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#fde68a', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.65, padding: 0,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cover-student-org-selg',
    name: 'SELG / SSLG Student Leadership Cover',
    description:
      'Modern rotated diamond mosaic along the left margin paired with crisp right-aligned typography for SELG / SSLG and Student Club binders.',
    category: 'Cover Document',
    thumbnailColor: '#0284c7',
    thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #0284c7 55%, #f8fafc 100%)',
    project: {
      id: 'proj-cover-selg-sslg',
      name: 'SELG SSLG Student Government Cover.pub',
      pageSizeName: 'a4',
      colorScheme: 'vibrant',
      activePageIndex: 0,
      pages: [
        {
          id: 'p1', name: 'Cover Page', width: 794, height: 1123, orientation: 'portrait', backgroundColor: '#f8fafc',
          margins: { top: 48, right: 56, bottom: 48, left: 64 }, guides: [],
          elements: [
            {
              id: 'selg-diamonds', type: 'image', name: 'Rotated Diamond Mosaic', src: SVG_SELG_DIAMOND_GRID,
              x: 0, y: 120, width: 390, height: 740, rotation: 0, zIndex: 2, objectFit: 'contain', aspectRatioLocked: true,
            },
            {
              id: 'selg-agency', type: 'text', x: 340, y: 58, width: 398, height: 58, rotation: 0, zIndex: 3,
              text: 'DEPARTMENT OF EDUCATION\nSchools Division of [Division]\n[Name of School]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
              color: '#334155', textAlign: 'right', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.45, padding: 0,
            },
            {
              id: 'selg-kicker', type: 'text', x: 360, y: 310, width: 378, height: 24, rotation: 0, zIndex: 3,
              text: 'LEARNER GOVERNMENT  •  SY 2026–2027',
              fontFamily: 'Plus Jakarta Sans', fontSize: 11.5, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#0284c7', textAlign: 'right', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, letterSpacing: 1.8, padding: 0,
            },
            {
              id: 'selg-title', type: 'text', x: 350, y: 344, width: 388, height: 210, rotation: 0, zIndex: 3,
              text: 'SELG &\nSSLG\nPORTFOLIO',
              fontFamily: 'Plus Jakarta Sans', fontSize: 52, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#0f172a', textAlign: 'right', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.06, padding: 0,
            },
            {
              id: 'selg-rule', type: 'shape', shapeType: 'rectangle', x: 650, y: 572, width: 88, height: 5, rotation: 0, zIndex: 2, strokeColor: 'transparent', strokeWidth: 0, fillColor: '#f59e0b',
            },
            {
              id: 'selg-subtitle', type: 'text', x: 370, y: 594, width: 368, height: 92, rotation: 0, zIndex: 3,
              text: 'Student Leadership Resolutions,\nClub Action Plans & Campus\nAccomplishment Reports',
              fontFamily: 'Plus Jakarta Sans', fontSize: 14.5, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#475569', textAlign: 'right', verticalAlign: 'top', columns: 1, columnGap: 10, lineHeight: 1.5, padding: 0,
            },
            {
              id: 'selg-bot-bar', type: 'shape', shapeType: 'rectangle', x: 0, y: 944, width: 794, height: 179, rotation: 0, zIndex: 2, strokeColor: 'transparent', strokeWidth: 0, fillColor: '#0f172a',
            },
            {
              id: 'selg-bot-gold', type: 'shape', shapeType: 'rectangle', x: 0, y: 944, width: 794, height: 5, rotation: 0, zIndex: 3, strokeColor: 'transparent', strokeWidth: 0, fillColor: '#f59e0b',
            },
            {
              id: 'selg-president', type: 'text', x: 64, y: 974, width: 674, height: 36, rotation: 0, zIndex: 3,
              text: 'SELG / SSLG President: [Student Leader Full Name]',
              fontFamily: 'Plus Jakarta Sans', fontSize: 19, fontWeight: '800', fontStyle: 'normal', textDecoration: 'none',
              color: '#ffffff', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
            {
              id: 'selg-adviser', type: 'text', x: 64, y: 1016, width: 674, height: 26, rotation: 0, zIndex: 3,
              text: 'Teacher-Adviser: [Adviser Name]   •   Approved: [School Head Name], Principal',
              fontFamily: 'Plus Jakarta Sans', fontSize: 13, fontWeight: '600', fontStyle: 'normal', textDecoration: 'none',
              color: '#7dd3fc', textAlign: 'left', verticalAlign: 'middle', columns: 1, columnGap: 10, lineHeight: 1.2, padding: 0,
            },
          ],
        },
      ],
    },
  },
];
