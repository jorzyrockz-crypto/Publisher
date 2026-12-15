/**
 * Shared model and builder for large-format tarpapel template specs.
 *
 * Specs describe one assembled poster in normalized coordinates plus the A4 tile grid used to print
 * it. `tarpapelToProject` turns that spec into one editable page at assembled size; the printer
 * continues to slice that page into sheets at print time.
 *
 * The school catalogue registers ten refreshed posters plus the retained Dive Into Reading banner
 * through this shared model. Keep this module focused on the reusable chassis and print geometry.
 */
import type {
  DocumentProject,
  ImageElement,
  Page,
  PublisherElement,
  TextElement,
  WordArtStyle,
} from '../types/publisher';

const MM = 3.7795275591; // 96 dpi
const mm = (value: number) => Math.round(value * MM);
const PT = 96 / 72; // point → px
const INK = '#1f2937';

const SHEET = {
  landscape: { width: mm(297), height: mm(210) },
  portrait: { width: mm(210), height: mm(297) },
};

export interface TarpapelTiling {
  paper: 'A4';
  orientation: 'landscape' | 'portrait';
  cols: number;
  rows: number;
  overlapMm: number;
  cropMarks: boolean;
}

interface LayerBase {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TarpapelAssetLayer extends LayerBase {
  type: 'asset';
  /** Public asset path, normally `./asset-packs/<pack>/full/<asset>.webp`. */
  assetId: string;
  layerRole: 'backdrop' | 'frame' | 'sticker';
  opacity?: number;
  locked?: boolean;
  /** Repeat the piece side by side, keeping each copy at the same normalized height. */
  repeatX?: number;
}

/** Flat or gradient fills. */
export interface TarpapelShapeLayer extends LayerBase {
  type: 'shape';
  fill: string;
  fillColor2?: string;
  gradientAngle?: number;
  shapeType?: 'rectangle' | 'rounded-rect' | 'circle' | 'triangle';
  /** Degrees clockwise about the shape's centre. */
  rotation?: number;
  stroke?: { color: string; width: number };
  radius?: number;
  opacity?: number;
  locked?: boolean;
}

export interface TarpapelWordArtLayer extends LayerBase {
  type: 'wordart';
  text: string;
  wordArtId: WordArtStyle;
  fontFamily: string;
  fontSizePt: number;
  align: 'left' | 'center' | 'right';
  arc?: number;
  editable?: boolean;
}

export interface TarpapelTextLayer extends LayerBase {
  type: 'text';
  text: string;
  fontFamily: string;
  fontWeight: TextElement['fontWeight'];
  fontSizePt: number;
  color: string;
  align: 'left' | 'center' | 'right';
  letterSpacing?: number;
  editable?: boolean;
}

export type TarpapelLayer =
  | TarpapelAssetLayer
  | TarpapelShapeLayer
  | TarpapelWordArtLayer
  | TarpapelTextLayer;

export interface TarpapelTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  packId: string;
  thumbnailColor: string;
  thumbnailGradient: string;
  tiling: TarpapelTiling;
  canvas: { widthMm: number; heightMm: number };
  background: string;
  layers: TarpapelLayer[];
}

export interface TarpapelGeometry {
  canvasWidth: number;
  canvasHeight: number;
  sheetWidth: number;
  sheetHeight: number;
  overlap: number;
  /** Sheet origin in canvas px, row-major. */
  sheets: { col: number; row: number; x: number; y: number }[];
}

/** Compute the assembled poster and each sheet's origin from the A4 grid. */
export function tarpapelGeometry(spec: TarpapelTemplate): TarpapelGeometry {
  const sheet = SHEET[spec.tiling.orientation];
  const overlap = mm(spec.tiling.overlapMm);
  const canvasWidth = spec.tiling.cols * sheet.width - (spec.tiling.cols - 1) * overlap;
  const canvasHeight = spec.tiling.rows * sheet.height - (spec.tiling.rows - 1) * overlap;
  const sheets: TarpapelGeometry['sheets'] = [];

  for (let row = 0; row < spec.tiling.rows; row += 1) {
    for (let col = 0; col < spec.tiling.cols; col += 1) {
      sheets.push({
        col,
        row,
        x: col * (sheet.width - overlap),
        y: row * (sheet.height - overlap),
      });
    }
  }

  return { canvasWidth, canvasHeight, sheetWidth: sheet.width, sheetHeight: sheet.height, overlap, sheets };
}

const resolveAsset = (assetId: string): string | null =>
  assetId.startsWith('./') || assetId.startsWith('data:') ? assetId : null;

/** Convert a normalized spec layer stack to the canvas elements used by the editor. */
export function tarpapelCanvasElements(spec: TarpapelTemplate): PublisherElement[] {
  const geo = tarpapelGeometry(spec);
  const out: PublisherElement[] = [];

  spec.layers.forEach((layer, index) => {
    const x = layer.x * geo.canvasWidth;
    const y = layer.y * geo.canvasHeight;
    const width = layer.w * geo.canvasWidth;
    const height = layer.h * geo.canvasHeight;
    const zIndex = index + 1;

    if (layer.type === 'shape') {
      const element: PublisherElement = {
        id: `tp-${layer.id}`,
        type: 'shape',
        name: layer.id,
        shapeType: layer.shapeType ?? (layer.radius ? 'rounded-rect' : 'rectangle'),
        x,
        y,
        width,
        height,
        rotation: layer.rotation ?? 0,
        zIndex,
        fillColor: layer.fill,
        fillType: layer.fillColor2 ? 'linear-gradient' : 'solid',
        gradientColor2: layer.fillColor2,
        gradientAngle: layer.gradientAngle,
        strokeColor: layer.stroke?.color ?? 'transparent',
        strokeWidth: layer.stroke?.width ?? 0,
        cornerRadius: layer.radius,
        opacity: layer.opacity,
        locked: layer.locked,
      };
      out.push(element);
      return;
    }

    if (layer.type === 'asset') {
      const src = resolveAsset(layer.assetId);
      if (!src) return;

      const copies = Math.max(1, layer.repeatX ?? 1);
      if (copies > 1) {
        const copyWidth = width / copies;
        for (let i = 0; i < copies; i += 1) {
          out.push({
            id: `tp-${layer.id}-${i + 1}`,
            type: 'image',
            name: `${layer.id} ${i + 1}`,
            src,
            alt: layer.assetId,
            x: x + i * copyWidth,
            y,
            width: copyWidth,
            height,
            rotation: 0,
            zIndex,
            objectFit: layer.layerRole === 'backdrop' ? 'cover' : 'contain',
            opacity: layer.opacity,
            imageScale: 1,
            aspectRatioLocked: false,
            locked: layer.locked,
          });
        }
        return;
      }

      const element: ImageElement = {
        id: `tp-${layer.id}`,
        type: 'image',
        name: layer.id,
        src,
        alt: layer.assetId,
        x,
        y,
        width,
        height,
        rotation: 0,
        zIndex,
        objectFit: layer.layerRole === 'backdrop' ? 'cover' : 'contain',
        opacity: layer.opacity,
        imageScale: 1,
        aspectRatioLocked: false,
        locked: layer.locked,
      };
      out.push(element);
      return;
    }

    const isWordArt = layer.type === 'wordart';
    const fontSize = layer.fontSizePt * PT;
    const element: TextElement = {
      id: `tp-${layer.id}`,
      type: 'text',
      name: layer.id,
      x,
      y,
      width,
      height,
      rotation: 0,
      zIndex,
      text: layer.text,
      fontFamily: layer.fontFamily,
      fontSize,
      fontWeight: isWordArt ? '900' : layer.fontWeight,
      fontStyle: 'normal',
      textDecoration: 'none',
      letterSpacing: isWordArt ? undefined : layer.letterSpacing,
      color: isWordArt ? INK : layer.color,
      textAlign: layer.align,
      verticalAlign: 'middle',
      columns: 1,
      columnGap: 12,
      lineHeight: isWordArt ? 1.02 : 1.25,
      padding: isWordArt ? Math.round(fontSize * 0.05) : 0,
      isWordArt,
      wordArtStyle: isWordArt ? layer.wordArtId : undefined,
      textCurve: isWordArt && layer.arc ? Math.round(layer.arc * 100) : undefined,
      autoFit: 'none',
      autoSizeText: false,
    };
    out.push(element);
  });

  return out;
}

/** Build one editable page at the size of the assembled poster; printing slices it into sheets. */
export function tarpapelToProject(spec: TarpapelTemplate): DocumentProject {
  const geo = tarpapelGeometry(spec);
  const name = spec.name.replace(/\s*\(.*\)$/, '');

  const page: Page = {
    id: `page-${spec.id}`,
    name,
    width: geo.canvasWidth,
    height: geo.canvasHeight,
    orientation: geo.canvasWidth >= geo.canvasHeight ? 'landscape' : 'portrait',
    backgroundColor: spec.background,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
    guides: [],
    elements: tarpapelCanvasElements(spec),
  };

  return {
    id: `proj-${spec.id}`,
    name,
    pages: [page],
    activePageIndex: 0,
    pageSizeName: 'custom',
    colorScheme: 'ocean-navy',
    masterPage: { elements: [], showOnAllPages: false },
  };
}
