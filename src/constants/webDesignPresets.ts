import type { BrandKit, PublisherElement, ShapeElement, TextElement } from '../types/publisher';

export type WebPresetCategory =
  | 'cards'
  | 'devices'
  | 'controls'
  | 'dividers'
  | 'tech';

export const WEB_PRESET_CATEGORIES: WebPresetCategory[] = [
  'cards',
  'devices',
  'controls',
  'dividers',
  'tech',
];

export const WEB_PRESET_CATEGORY_LABELS: Record<'all' | WebPresetCategory, string> = {
  all: 'All presets',
  cards: 'UI Cards & Blocks',
  devices: 'Browser & Device',
  controls: 'Buttons & Badges',
  dividers: 'Dividers & Blobs',
  tech: 'Tech & Accents',
};

export interface WebPresetPalette {
  primary: string;
  secondary: string;
  accent: string;
  dark: string;
  light: string;
  surface: string;
}

export const DEFAULT_WEB_PALETTE: WebPresetPalette = {
  primary: '#4f46e5',
  secondary: '#06b6d4',
  accent: '#f59e0b',
  dark: '#0f172a',
  light: '#eef2ff',
  surface: '#ffffff',
};

export function paletteFromBrandKit(kit?: BrandKit | null): WebPresetPalette {
  if (!kit) return DEFAULT_WEB_PALETTE;
  return {
    primary: kit.colors.primary || DEFAULT_WEB_PALETTE.primary,
    secondary: kit.colors.secondary || DEFAULT_WEB_PALETTE.secondary,
    accent: kit.colors.accent || DEFAULT_WEB_PALETTE.accent,
    dark: kit.colors.dark || DEFAULT_WEB_PALETTE.dark,
    light: kit.colors.light || DEFAULT_WEB_PALETTE.light,
    surface: '#ffffff',
  };
}

export interface NativeWebPreset {
  id: string;
  name: string;
  kind: 'native-group';
  category: WebPresetCategory;
  hint: string;
  width: number;
  height: number;
  buildElements: (
    originX: number,
    originY: number,
    palette: WebPresetPalette,
    headingFont: string,
    bodyFont: string,
    groupId: string,
    idPrefix: string
  ) => PublisherElement[];
  buildPreviewSvg: (palette: WebPresetPalette) => string;
}

export interface SvgWebPreset {
  id: string;
  name: string;
  kind: 'svg-graphic';
  category: WebPresetCategory;
  hint: string;
  width: number;
  height: number;
  buildSvg: (palette: WebPresetPalette) => string;
}

export type WebDesignPreset = NativeWebPreset | SvgWebPreset;

export const toWebPresetDataUri = (svg: string): string =>
  `data:image/svg+xml,${encodeURIComponent(svg)}`;

/* ── Shared element constructors ─────────────────────────────────────────────────────── */

function makeRect(
  id: string,
  groupId: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  zIndex: number,
  overrides: Partial<ShapeElement> = {}
): ShapeElement {
  return {
    id,
    type: 'shape',
    name,
    groupId,
    shapeType: 'rounded-rect',
    x,
    y,
    width,
    height,
    rotation: 0,
    zIndex,
    fillColor: '#ffffff',
    strokeColor: '#e2e8f0',
    strokeWidth: 1,
    cornerRadius: 12,
    ...overrides,
  };
}

function makeText(
  id: string,
  groupId: string,
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  zIndex: number,
  overrides: Partial<TextElement> = {}
): TextElement {
  return {
    id,
    type: 'text',
    name,
    groupId,
    text,
    x,
    y,
    width,
    height,
    rotation: 0,
    zIndex,
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 14,
    fontWeight: 'normal',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    verticalAlign: 'top',
    columns: 1,
    columnGap: 16,
    padding: 0,
    color: '#0f172a',
    lineHeight: 1.25,
    letterSpacing: 0,
    ...overrides,
  };
}

/* ── 24 Curated Web Preset Design Elements ───────────────────────────────────────────── */

export const WEB_DESIGN_PRESETS: WebDesignPreset[] = [
  // ── 1. UI Cards & Blocks (5 native editable groups) ──────────────────────────────────
  {
    id: 'web-kpi-card',
    name: 'Stat / KPI Card',
    kind: 'native-group',
    category: 'cards',
    hint: 'Bold metric card with accent bar and sublabel',
    width: 240,
    height: 128,
    buildElements: (ox, oy, p, hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'KPI Card', ox, oy, 240, 128, 1, {
        fillColor: p.surface,
        strokeColor: '#e2e8f0',
        strokeWidth: 1.5,
        cornerRadius: 16,
        shadow: true,
        shadowBlur: 18,
      }),
      makeRect(`${id}-bar`, g, 'Accent Bar', ox + 20, oy + 22, 6, 42, 2, {
        fillColor: p.primary,
        strokeWidth: 0,
        cornerRadius: 4,
      }),
      makeText(`${id}-num`, g, 'KPI Metric', '98.4%', ox + 38, oy + 16, 180, 42, 3, {
        fontFamily: hFont,
        fontSize: 34,
        fontWeight: '800',
        color: p.dark,
      }),
      makeText(`${id}-lbl`, g, 'KPI Label', 'Customer Satisfaction', ox + 38, oy + 58, 180, 22, 4, {
        fontFamily: bFont,
        fontSize: 13,
        fontWeight: '600',
        color: '#475569',
      }),
      makeRect(`${id}-pill`, g, 'Trend Pill', ox + 20, oy + 90, 92, 24, 5, {
        fillColor: p.light,
        strokeWidth: 0,
        cornerRadius: 12,
      }),
      makeText(`${id}-trend`, g, 'Trend Text', '+12.4% MoM', ox + 26, oy + 93, 80, 18, 6, {
        fontFamily: bFont,
        fontSize: 10.5,
        fontWeight: 'bold',
        color: p.primary,
        textAlign: 'center',
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="14" y="18" width="132" height="84" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        <rect x="26" y="34" width="5" height="30" rx="2.5" fill="${p.primary}"/>
        <rect x="38" y="34" width="66" height="16" rx="4" fill="${p.dark}"/>
        <rect x="38" y="55" width="84" height="8" rx="3" fill="#94a3b8"/>
        <rect x="26" y="74" width="56" height="16" rx="8" fill="${p.light}"/>
        <rect x="36" y="80" width="36" height="4" rx="2" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-feature-card',
    name: 'Feature Card',
    kind: 'native-group',
    category: 'cards',
    hint: 'Icon badge + heading + short description',
    width: 240,
    height: 176,
    buildElements: (ox, oy, p, hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'Feature Card', ox, oy, 240, 176, 1, {
        fillColor: p.surface,
        strokeColor: '#e2e8f0',
        strokeWidth: 1.5,
        cornerRadius: 16,
        shadow: true,
        shadowBlur: 16,
      }),
      makeRect(`${id}-icon-bg`, g, 'Icon Circle', ox + 22, oy + 22, 44, 44, 2, {
        shapeType: 'circle',
        fillColor: p.light,
        strokeWidth: 0,
      }),
      makeText(`${id}-icon`, g, 'Icon Glyph', '✦', ox + 22, oy + 31, 44, 28, 3, {
        fontSize: 20,
        fontWeight: 'bold',
        color: p.primary,
        textAlign: 'center',
      }),
      makeText(`${id}-title`, g, 'Feature Title', 'Fast & Modular', ox + 22, oy + 78, 196, 28, 4, {
        fontFamily: hFont,
        fontSize: 18,
        fontWeight: 'bold',
        color: p.dark,
      }),
      makeText(
        `${id}-body`,
        g,
        'Feature Description',
        'Build clean web mockups and landing pages in minutes with reusable blocks.',
        ox + 22,
        oy + 108,
        196,
        52,
        5,
        {
          fontFamily: bFont,
          fontSize: 12.5,
          color: '#64748b',
          lineHeight: 1.4,
        }
      ),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="20" y="12" width="120" height="96" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="44" cy="36" r="13" fill="${p.light}"/>
        <circle cx="44" cy="36" r="5" fill="${p.primary}"/>
        <rect x="31" y="59" width="74" height="10" rx="3" fill="${p.dark}"/>
        <rect x="31" y="75" width="96" height="6" rx="3" fill="#94a3b8"/>
        <rect x="31" y="86" width="80" height="6" rx="3" fill="#cbd5e1"/>
      </svg>`,
  },
  {
    id: 'web-testimonial-card',
    name: 'Testimonial Card',
    kind: 'native-group',
    category: 'cards',
    hint: '5-star rating, customer quote, and author line',
    width: 280,
    height: 158,
    buildElements: (ox, oy, p, hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'Testimonial Card', ox, oy, 280, 158, 1, {
        fillColor: p.surface,
        strokeColor: '#e2e8f0',
        strokeWidth: 1.5,
        cornerRadius: 16,
        shadow: true,
        shadowBlur: 16,
      }),
      makeText(`${id}-stars`, g, 'Stars', '★★★★★', ox + 22, oy + 18, 120, 22, 2, {
        fontSize: 15,
        color: p.accent,
        letterSpacing: 2,
      }),
      makeText(
        `${id}-quote`,
        g,
        'Quote Text',
        '“The easiest way to assemble sharp product mockups and campaign graphics.”',
        ox + 22,
        oy + 44,
        236,
        58,
        3,
        {
          fontFamily: bFont,
          fontSize: 12.5,
          fontStyle: 'italic',
          color: p.dark,
          lineHeight: 1.4,
        }
      ),
      makeRect(`${id}-avatar`, g, 'Avatar', ox + 22, oy + 110, 30, 30, 4, {
        shapeType: 'circle',
        fillColor: p.primary,
        strokeWidth: 0,
      }),
      makeText(`${id}-init`, g, 'Initials', 'MJ', ox + 22, oy + 117, 30, 16, 5, {
        fontFamily: hFont,
        fontSize: 10.5,
        fontWeight: 'bold',
        color: '#ffffff',
        textAlign: 'center',
      }),
      makeText(`${id}-name`, g, 'Author Name', 'Mikaela Santos', ox + 60, oy + 110, 180, 16, 6, {
        fontFamily: hFont,
        fontSize: 11.5,
        fontWeight: 'bold',
        color: p.dark,
      }),
      makeText(`${id}-role`, g, 'Author Role', 'Design Lead · Studio', ox + 60, oy + 126, 180, 14, 7, {
        fontFamily: bFont,
        fontSize: 10,
        color: '#64748b',
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="12" y="16" width="136" height="88" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="28" cy="34" r="3.5" fill="${p.accent}"/>
        <circle cx="38" cy="34" r="3.5" fill="${p.accent}"/>
        <circle cx="48" cy="34" r="3.5" fill="${p.accent}"/>
        <circle cx="58" cy="34" r="3.5" fill="${p.accent}"/>
        <circle cx="68" cy="34" r="3.5" fill="${p.accent}"/>
        <rect x="24" y="47" width="110" height="6" rx="3" fill="${p.dark}"/>
        <rect x="24" y="58" width="90" height="6" rx="3" fill="#64748b"/>
        <circle cx="34" cy="84" r="10" fill="${p.primary}"/>
        <rect x="50" y="77" width="54" height="6" rx="2" fill="${p.dark}"/>
        <rect x="50" y="87" width="40" height="4" rx="2" fill="#94a3b8"/>
      </svg>`,
  },
  {
    id: 'web-pricing-card',
    name: 'Pricing Tier Card',
    kind: 'native-group',
    category: 'cards',
    hint: 'Popular plan tier with price, features, and CTA',
    width: 224,
    height: 274,
    buildElements: (ox, oy, p, hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'Pricing Card', ox, oy, 224, 274, 1, {
        fillColor: p.surface,
        strokeColor: p.primary,
        strokeWidth: 2,
        cornerRadius: 18,
        shadow: true,
        shadowBlur: 18,
      }),
      makeRect(`${id}-tag`, g, 'Popular Tag', ox + 20, oy + 18, 76, 22, 2, {
        fillColor: p.light,
        strokeWidth: 0,
        cornerRadius: 11,
      }),
      makeText(`${id}-tag-t`, g, 'Tag Text', 'POPULAR', ox + 20, oy + 23, 76, 14, 3, {
        fontFamily: bFont,
        fontSize: 9.5,
        fontWeight: '800',
        color: p.primary,
        textAlign: 'center',
        letterSpacing: 1,
      }),
      makeText(`${id}-plan`, g, 'Plan Name', 'Pro Plan', ox + 20, oy + 50, 180, 24, 4, {
        fontFamily: hFont,
        fontSize: 18,
        fontWeight: 'bold',
        color: p.dark,
      }),
      makeText(`${id}-price`, g, 'Price', '$19/mo', ox + 20, oy + 78, 180, 38, 5, {
        fontFamily: hFont,
        fontSize: 30,
        fontWeight: '800',
        color: p.dark,
      }),
      makeText(
        `${id}-list`,
        g,
        'Features',
        '✓  Unlimited projects\n✓  Brand Kit sync\n✓  HD print exports\n✓  Priority templates',
        ox + 20,
        oy + 126,
        184,
        84,
        6,
        {
          fontFamily: bFont,
          fontSize: 12,
          color: '#334155',
          lineHeight: 1.65,
        }
      ),
      makeRect(`${id}-cta`, g, 'CTA Button', ox + 20, oy + 220, 184, 36, 7, {
        fillColor: p.primary,
        strokeWidth: 0,
        cornerRadius: 18,
      }),
      makeText(`${id}-cta-t`, g, 'CTA Label', 'Choose Pro →', ox + 20, oy + 229, 184, 20, 8, {
        fontFamily: bFont,
        fontSize: 12.5,
        fontWeight: 'bold',
        color: '#ffffff',
        textAlign: 'center',
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="38" y="6" width="84" height="108" rx="10" fill="#ffffff" stroke="${p.primary}" stroke-width="2.5"/>
        <rect x="48" y="15" width="32" height="10" rx="5" fill="${p.light}"/>
        <rect x="48" y="31" width="44" height="8" rx="2" fill="${p.dark}"/>
        <rect x="48" y="43" width="52" height="13" rx="3" fill="${p.dark}"/>
        <rect x="48" y="64" width="60" height="4" rx="2" fill="#94a3b8"/>
        <rect x="48" y="73" width="52" height="4" rx="2" fill="#94a3b8"/>
        <rect x="48" y="82" width="58" height="4" rx="2" fill="#94a3b8"/>
        <rect x="48" y="93" width="64" height="14" rx="7" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-toast-popup',
    name: 'Notification Toast',
    kind: 'native-group',
    category: 'cards',
    hint: 'Floating status popup with dot, title, and timestamp',
    width: 268,
    height: 68,
    buildElements: (ox, oy, p, hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'Toast Card', ox, oy, 268, 68, 1, {
        fillColor: p.surface,
        strokeColor: '#e2e8f0',
        strokeWidth: 1.5,
        cornerRadius: 14,
        shadow: true,
        shadowBlur: 18,
      }),
      makeRect(`${id}-dot`, g, 'Status Dot', ox + 16, oy + 20, 28, 28, 2, {
        shapeType: 'circle',
        fillColor: p.light,
        strokeWidth: 0,
      }),
      makeText(`${id}-chk`, g, 'Check', '✓', ox + 16, oy + 24, 28, 20, 3, {
        fontSize: 13,
        fontWeight: 'bold',
        color: p.primary,
        textAlign: 'center',
      }),
      makeText(`${id}-t`, g, 'Toast Title', 'Design published!', ox + 54, oy + 16, 155, 18, 4, {
        fontFamily: hFont,
        fontSize: 13,
        fontWeight: 'bold',
        color: p.dark,
      }),
      makeText(`${id}-s`, g, 'Toast Message', 'Shared with 24 team members', ox + 54, oy + 36, 195, 16, 5, {
        fontFamily: bFont,
        fontSize: 11,
        color: '#64748b',
      }),
      makeText(`${id}-time`, g, 'Timestamp', 'now', ox + 216, oy + 16, 36, 14, 6, {
        fontFamily: bFont,
        fontSize: 9.5,
        color: '#94a3b8',
        textAlign: 'right',
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="10" y="38" width="140" height="44" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="32" cy="60" r="10" fill="${p.light}"/>
        <path d="M28 60 L31 63 L36 57" fill="none" stroke="${p.primary}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="50" y="49" width="66" height="8" rx="3" fill="${p.dark}"/>
        <rect x="50" y="62" width="84" height="6" rx="3" fill="#94a3b8"/>
      </svg>`,
  },

  // ── 2. Browser & Device (2 native editable groups + 1 SVG wireframe) ─────────────────
  {
    id: 'web-browser-frame',
    name: 'Browser Window',
    kind: 'native-group',
    category: 'devices',
    hint: 'Clean browser chrome with URL bar & canvas area',
    width: 420,
    height: 270,
    buildElements: (ox, oy, p, _hFont, bFont, g, id) => [
      makeRect(`${id}-shell`, g, 'Browser Frame', ox, oy, 420, 270, 1, {
        fillColor: p.surface,
        strokeColor: '#cbd5e1',
        strokeWidth: 1.5,
        cornerRadius: 14,
        shadow: true,
        shadowBlur: 22,
      }),
      makeRect(`${id}-bar`, g, 'Top Bar', ox, oy, 420, 38, 2, {
        fillColor: '#f8fafc',
        strokeColor: '#e2e8f0',
        strokeWidth: 1,
        cornerRadius: 12,
      }),
      makeRect(`${id}-d1`, g, 'Close Dot', ox + 16, oy + 14, 10, 10, 3, {
        shapeType: 'circle',
        fillColor: '#fb7185',
        strokeWidth: 0,
      }),
      makeRect(`${id}-d2`, g, 'Min Dot', ox + 32, oy + 14, 10, 10, 4, {
        shapeType: 'circle',
        fillColor: '#fbbf24',
        strokeWidth: 0,
      }),
      makeRect(`${id}-d3`, g, 'Max Dot', ox + 48, oy + 14, 10, 10, 5, {
        shapeType: 'circle',
        fillColor: '#34d399',
        strokeWidth: 0,
      }),
      makeRect(`${id}-url`, g, 'Address Bar', ox + 84, oy + 9, 252, 20, 6, {
        fillColor: '#eef2f6',
        strokeWidth: 0,
        cornerRadius: 10,
      }),
      makeText(`${id}-url-t`, g, 'URL Text', 'https://your-site.com', ox + 96, oy + 12, 228, 14, 7, {
        fontFamily: bFont,
        fontSize: 9.5,
        color: '#64748b',
        textAlign: 'center',
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="10" y="16" width="140" height="88" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        <path d="M10 24 A8 8 0 0 1 18 16 H142 A8 8 0 0 1 150 24 V34 H10 Z" fill="#f1f5f9"/>
        <circle cx="22" cy="25" r="3" fill="#fb7185"/>
        <circle cx="32" cy="25" r="3" fill="#fbbf24"/>
        <circle cx="42" cy="25" r="3" fill="#34d399"/>
        <rect x="54" y="21" width="76" height="8" rx="4" fill="#e2e8f0"/>
        <rect x="22" y="46" width="54" height="44" rx="5" fill="${p.light}"/>
        <rect x="84" y="46" width="54" height="18" rx="4" fill="#f1f5f9"/>
        <rect x="84" y="70" width="38" height="8" rx="3" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-phone-frame',
    name: 'Mobile Phone Frame',
    kind: 'native-group',
    category: 'devices',
    hint: 'Minimal rounded phone bezel for app mockups',
    width: 176,
    height: 332,
    buildElements: (ox, oy, p, _hFont, _bFont, g, id) => [
      makeRect(`${id}-bezel`, g, 'Phone Bezel', ox, oy, 176, 332, 1, {
        fillColor: p.dark,
        strokeColor: '#334155',
        strokeWidth: 2,
        cornerRadius: 30,
        shadow: true,
        shadowBlur: 20,
      }),
      makeRect(`${id}-screen`, g, 'Phone Screen', ox + 10, oy + 10, 156, 312, 2, {
        fillColor: p.surface,
        strokeWidth: 0,
        cornerRadius: 22,
      }),
      makeRect(`${id}-island`, g, 'Speaker Pill', ox + 64, oy + 18, 48, 12, 3, {
        fillColor: p.dark,
        strokeWidth: 0,
        cornerRadius: 6,
      }),
      makeRect(`${id}-home`, g, 'Home Indicator', ox + 60, oy + 310, 56, 4, 4, {
        fillColor: '#cbd5e1',
        strokeWidth: 0,
        cornerRadius: 2,
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="52" y="8" width="56" height="104" rx="12" fill="${p.dark}"/>
        <rect x="56" y="12" width="48" height="96" rx="8" fill="#ffffff"/>
        <rect x="70" y="16" width="20" height="4" rx="2" fill="${p.dark}"/>
        <rect x="62" y="28" width="36" height="24" rx="4" fill="${p.light}"/>
        <rect x="62" y="58" width="32" height="5" rx="2" fill="${p.primary}"/>
        <rect x="62" y="68" width="26" height="4" rx="2" fill="#cbd5e1"/>
        <rect x="69" y="102" width="22" height="2" rx="1" fill="#94a3b8"/>
      </svg>`,
  },
  {
    id: 'web-dashboard-wireframe',
    name: 'Dashboard Wireframe',
    kind: 'svg-graphic',
    category: 'devices',
    hint: 'Scalable vector mini dashboard illustration',
    width: 340,
    height: 220,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 220" width="340" height="220">
        <rect x="4" y="4" width="332" height="212" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        <rect x="4" y="4" width="66" height="212" rx="16" fill="#f8fafc"/>
        <rect x="54" y="4" width="16" height="212" fill="#f8fafc"/>
        <line x1="70" y1="4" x2="70" y2="216" stroke="#e2e8f0" stroke-width="1.5"/>
        <rect x="18" y="22" width="38" height="10" rx="5" fill="${p.primary}"/>
        <rect x="18" y="50" width="38" height="7" rx="3.5" fill="#cbd5e1"/>
        <rect x="18" y="68" width="32" height="7" rx="3.5" fill="#cbd5e1"/>
        <rect x="18" y="86" width="36" height="7" rx="3.5" fill="#cbd5e1"/>
        <rect x="88" y="22" width="74" height="52" rx="10" fill="${p.light}"/>
        <rect x="100" y="34" width="32" height="10" rx="3" fill="${p.primary}"/>
        <rect x="100" y="50" width="48" height="6" rx="3" fill="#94a3b8"/>
        <rect x="172" y="22" width="74" height="52" rx="10" fill="#f1f5f9"/>
        <rect x="184" y="34" width="36" height="10" rx="3" fill="${p.dark}"/>
        <rect x="184" y="50" width="44" height="6" rx="3" fill="#94a3b8"/>
        <rect x="256" y="22" width="66" height="52" rx="10" fill="#f1f5f9"/>
        <rect x="268" y="34" width="28" height="10" rx="3" fill="${p.accent}"/>
        <rect x="268" y="50" width="42" height="6" rx="3" fill="#94a3b8"/>
        <rect x="88" y="88" width="234" height="110" rx="12" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
        <rect x="108" y="150" width="22" height="32" rx="4" fill="${p.light}"/>
        <rect x="142" y="128" width="22" height="54" rx="4" fill="${p.primary}"/>
        <rect x="176" y="140" width="22" height="42" rx="4" fill="${p.secondary}"/>
        <rect x="210" y="114" width="22" height="68" rx="4" fill="${p.primary}"/>
        <rect x="244" y="132" width="22" height="50" rx="4" fill="${p.accent}"/>
        <rect x="278" y="106" width="22" height="76" rx="4" fill="${p.primary}"/>
      </svg>`,
  },

  // ── 3. Buttons & Badges (3 native editable groups + 1 SVG star strip) ────────────────
  {
    id: 'web-cta-primary',
    name: 'Primary CTA Pill',
    kind: 'native-group',
    category: 'controls',
    hint: 'Rounded call-to-action button with editable text',
    width: 196,
    height: 48,
    buildElements: (ox, oy, p, _hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'CTA Pill', ox, oy, 196, 48, 1, {
        fillColor: p.primary,
        strokeWidth: 0,
        cornerRadius: 24,
        shadow: true,
        shadowBlur: 14,
      }),
      makeText(`${id}-lbl`, g, 'CTA Label', 'Get Started  →', ox + 12, oy + 14, 172, 22, 2, {
        fontFamily: bFont,
        fontSize: 15,
        fontWeight: 'bold',
        color: '#ffffff',
        textAlign: 'center',
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="22" y="42" width="116" height="36" rx="18" fill="${p.primary}"/>
        <rect x="46" y="56" width="54" height="8" rx="4" fill="#ffffff"/>
        <path d="M106 60 H116 M112 55 L117 60 L112 65" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
  },
  {
    id: 'web-cta-outline',
    name: 'Outlined Pill Button',
    kind: 'native-group',
    category: 'controls',
    hint: 'Secondary outline button for hero pairs',
    width: 176,
    height: 48,
    buildElements: (ox, oy, p, _hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'Outline Pill', ox, oy, 176, 48, 1, {
        fillColor: '#ffffff',
        strokeColor: p.primary,
        strokeWidth: 2,
        cornerRadius: 24,
      }),
      makeText(`${id}-lbl`, g, 'Button Label', 'Learn More', ox + 12, oy + 14, 152, 22, 2, {
        fontFamily: bFont,
        fontSize: 15,
        fontWeight: 'bold',
        color: p.primary,
        textAlign: 'center',
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="24" y="42" width="112" height="36" rx="18" fill="#ffffff" stroke="${p.primary}" stroke-width="3"/>
        <rect x="52" y="56" width="56" height="8" rx="4" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-status-badge',
    name: 'Status / Promo Chip',
    kind: 'native-group',
    category: 'controls',
    hint: 'Compact pill badge with live indicator dot',
    width: 132,
    height: 30,
    buildElements: (ox, oy, p, _hFont, bFont, g, id) => [
      makeRect(`${id}-bg`, g, 'Chip Background', ox, oy, 132, 30, 1, {
        fillColor: p.light,
        strokeColor: p.primary,
        strokeWidth: 1,
        cornerRadius: 15,
      }),
      makeRect(`${id}-dot`, g, 'Live Dot', ox + 12, oy + 11, 8, 8, 2, {
        shapeType: 'circle',
        fillColor: p.primary,
        strokeWidth: 0,
      }),
      makeText(`${id}-lbl`, g, 'Chip Text', 'NEW RELEASE', ox + 26, oy + 7, 94, 16, 3, {
        fontFamily: bFont,
        fontSize: 10.5,
        fontWeight: '800',
        color: p.primary,
        letterSpacing: 0.8,
      }),
    ],
    buildPreviewSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
        <rect x="28" y="46" width="104" height="28" rx="14" fill="${p.light}" stroke="${p.primary}" stroke-width="2"/>
        <circle cx="46" cy="60" r="5" fill="${p.primary}"/>
        <rect x="58" y="56" width="60" height="8" rx="4" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-star-rating',
    name: '5-Star Rating Strip',
    kind: 'svg-graphic',
    category: 'controls',
    hint: 'Crisp vector star row for reviews & social proof',
    width: 220,
    height: 44,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 44" width="220" height="44">
        <polygon points="24,4 29,16 42,17 32,25 35,38 24,31 13,38 16,25 6,17 19,16" fill="${p.accent}"/>
        <polygon points="67,4 72,16 85,17 75,25 78,38 67,31 56,38 59,25 49,17 62,16" fill="${p.accent}"/>
        <polygon points="110,4 115,16 128,17 118,25 121,38 110,31 99,38 102,25 92,17 105,16" fill="${p.accent}"/>
        <polygon points="153,4 158,16 171,17 161,25 164,38 153,31 142,38 145,25 135,17 148,16" fill="${p.accent}"/>
        <polygon points="196,4 201,16 214,17 204,25 207,38 196,31 185,38 188,25 178,17 191,16" fill="${p.accent}"/>
      </svg>`,
  },

  // ── 4. Dividers & Blobs (7 recolorable hex SVGs) ─────────────────────────────────────
  {
    id: 'web-wave-soft',
    name: 'Soft Wave Divider',
    kind: 'svg-graphic',
    category: 'dividers',
    hint: 'Smooth section break for hero & banner layouts',
    width: 480,
    height: 110,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 110" width="480" height="110">
        <path d="M0 54 C90 10 175 96 270 50 C355 10 420 74 480 38 L480 110 L0 110 Z" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-wave-double',
    name: 'Layered Double Wave',
    kind: 'svg-graphic',
    category: 'dividers',
    hint: 'Two-tone layered wave for modern landing headers',
    width: 480,
    height: 120,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 120" width="480" height="120">
        <path d="M0 44 C110 8 210 92 320 42 C395 8 445 58 480 34 L480 120 L0 120 Z" fill="${p.secondary}" opacity="0.55"/>
        <path d="M0 64 C96 24 196 108 308 58 C392 20 440 80 480 56 L480 120 L0 120 Z" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-diagonal-slash',
    name: 'Diagonal Section Cut',
    kind: 'svg-graphic',
    category: 'dividers',
    hint: 'Crisp angled band divider with accent stripe',
    width: 480,
    height: 100,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 100" width="480" height="100">
        <polygon points="0,78 480,14 480,30 0,94" fill="${p.accent}"/>
        <polygon points="0,90 480,26 480,100 0,100" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-scalloped-edge',
    name: 'Scalloped Ribbon Edge',
    kind: 'svg-graphic',
    category: 'dividers',
    hint: 'Playful curved scalloped strip divider',
    width: 480,
    height: 72,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 72" width="480" height="72">
        <path d="M0 32 Q30 0 60 32 T120 32 T180 32 T240 32 T300 32 T360 32 T420 32 T480 32 V72 H0 Z" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-blob-primary',
    name: 'Organic Blob Shape',
    kind: 'svg-graphic',
    category: 'dividers',
    hint: 'Soft abstract background blob behind photos',
    width: 240,
    height: 220,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 220" width="240" height="220">
        <path d="M126 16 C176 12 224 48 220 104 C216 162 174 206 118 204 C62 202 18 164 20 112 C22 58 70 20 126 16 Z" fill="${p.primary}" opacity="0.88"/>
      </svg>`,
  },
  {
    id: 'web-blob-accent',
    name: 'Dual Organic Blob',
    kind: 'svg-graphic',
    category: 'dividers',
    hint: 'Layered two-tone blob for hero accents',
    width: 240,
    height: 220,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 220" width="240" height="220">
        <path d="M138 22 C192 26 228 74 214 132 C200 186 146 212 88 198 C34 184 14 132 32 82 C50 32 90 18 138 22 Z" fill="${p.light}"/>
        <path d="M118 38 C164 34 200 68 194 118 C188 164 146 190 98 184 C54 178 32 140 42 96 C52 54 78 42 118 38 Z" fill="${p.accent}" opacity="0.85"/>
      </svg>`,
  },
  {
    id: 'web-arch-frame',
    name: 'Soft Arch Frame',
    kind: 'svg-graphic',
    category: 'dividers',
    hint: 'Editorial rounded arch outline backdrop',
    width: 220,
    height: 260,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 260" width="220" height="260">
        <path d="M22 246 V112 A88 88 0 0 1 198 112 V246 Z" fill="${p.light}" stroke="${p.primary}" stroke-width="5"/>
        <path d="M40 246 V116 A70 70 0 0 1 180 116 V246" fill="none" stroke="${p.accent}" stroke-width="2.5" stroke-dasharray="6 6"/>
      </svg>`,
  },

  // ── 5. Tech & Accents (5 recolorable hex SVGs) ───────────────────────────────────────
  {
    id: 'web-dot-matrix',
    name: 'Dot Grid Matrix',
    kind: 'svg-graphic',
    category: 'tech',
    hint: 'Subtle dot pattern accent behind UI cards',
    width: 180,
    height: 180,
    buildSvg: (p) => {
      const dots: string[] = [];
      for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 7; c += 1) {
          dots.push(`<circle cx="${18 + c * 24}" cy="${18 + r * 24}" r="4" fill="${p.primary}"/>`);
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180" opacity="0.45">${dots.join('')}</svg>`;
    },
  },
  {
    id: 'web-perspective-grid',
    name: 'Perspective Tech Grid',
    kind: 'svg-graphic',
    category: 'tech',
    hint: 'Retro-modern horizon wireframe grid',
    width: 360,
    height: 180,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 180" width="360" height="180">
        <g stroke="${p.primary}" stroke-width="1.5" opacity="0.55">
          <line x1="0" y1="30" x2="360" y2="30"/>
          <line x1="0" y1="54" x2="360" y2="54"/>
          <line x1="0" y1="84" x2="360" y2="84"/>
          <line x1="0" y1="122" x2="360" y2="122"/>
          <line x1="0" y1="168" x2="360" y2="168"/>
          <line x1="180" y1="0" x2="180" y2="180"/>
          <line x1="150" y1="0" x2="96" y2="180"/>
          <line x1="120" y1="0" x2="12" y2="180"/>
          <line x1="210" y1="0" x2="264" y2="180"/>
          <line x1="240" y1="0" x2="348" y2="180"/>
        </g>
      </svg>`,
  },
  {
    id: 'web-glow-rings',
    name: 'Concentric Rings',
    kind: 'svg-graphic',
    category: 'tech',
    hint: 'Minimal orbital rings behind icons or devices',
    width: 220,
    height: 220,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">
        <circle cx="110" cy="110" r="98" fill="none" stroke="${p.light}" stroke-width="4"/>
        <circle cx="110" cy="110" r="76" fill="none" stroke="${p.primary}" stroke-width="2" stroke-dasharray="8 8" opacity="0.6"/>
        <circle cx="110" cy="110" r="52" fill="none" stroke="${p.secondary}" stroke-width="2.5" opacity="0.7"/>
        <circle cx="110" cy="34" r="6" fill="${p.accent}"/>
        <circle cx="186" cy="110" r="5" fill="${p.primary}"/>
      </svg>`,
  },
  {
    id: 'web-cursor-pointer',
    name: 'Browser Cursor Accent',
    kind: 'svg-graphic',
    category: 'tech',
    hint: 'Clean UI arrow cursor with click ripple rings',
    width: 120,
    height: 120,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
        <circle cx="38" cy="32" r="18" fill="none" stroke="${p.accent}" stroke-width="3" opacity="0.8"/>
        <circle cx="38" cy="32" r="9" fill="none" stroke="${p.primary}" stroke-width="2.5"/>
        <polygon points="38,32 54,96 68,72 94,64" fill="${p.dark}" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
      </svg>`,
  },
  {
    id: 'web-sparkle-cluster',
    name: 'Sparkle Accent Cluster',
    kind: 'svg-graphic',
    category: 'tech',
    hint: 'Crisp AI/launch sparkle stars for headlines',
    width: 140,
    height: 140,
    buildSvg: (p) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140" width="140" height="140">
        <path d="M58 14 L66 48 L100 56 L66 64 L58 98 L50 64 L16 56 L50 48 Z" fill="${p.primary}"/>
        <path d="M104 68 L108 86 L126 90 L108 94 L104 112 L100 94 L82 90 L100 86 Z" fill="${p.accent}"/>
        <path d="M98 18 L101 29 L112 32 L101 35 L98 46 L95 35 L84 32 L95 29 Z" fill="${p.secondary}"/>
      </svg>`,
  },
];

export function getWebPresetPreviewUri(preset: WebDesignPreset, palette: WebPresetPalette): string {
  const svg = preset.kind === 'native-group' ? preset.buildPreviewSvg(palette) : preset.buildSvg(palette);
  return toWebPresetDataUri(svg);
}
