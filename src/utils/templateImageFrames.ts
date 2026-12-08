import type { DocumentProject, ImageElement } from '../types/publisher';
import { IMAGE_MASK_SHAPES } from './imageFrame';
import { isStickerImage } from './stickerStyle';

export interface TemplateImageFrameNormalizationStats {
  imagesChecked: number;
  fitDefaultsApplied: number;
  zoomValuesCorrected: number;
  panValuesCorrected: number;
  invalidMasksCleared: number;
  invalidRotationsCorrected: number;
}

const EMPTY_STATS = (): TemplateImageFrameNormalizationStats => ({
  imagesChecked: 0,
  fitDefaultsApplied: 0,
  zoomValuesCorrected: 0,
  panValuesCorrected: 0,
  invalidMasksCleared: 0,
  invalidRotationsCorrected: 0,
});

const FITS = new Set(['cover', 'contain', 'fill']);
const ROTATIONS = new Set([0, 90, 180, 270]);
const MASKS = new Set<string>(IMAGE_MASK_SHAPES);

/**
 * Normalizes only invalid or missing image-frame metadata in a template.
 *
 * Intentional mask shapes, custom clip paths, authored frame geometry, and
 * explicit fit choices are preserved. Ordinary photos default to proportional
 * cover; stickers default to contain so their transparent edges are not cut.
 */
export function normalizeTemplateImageFrames(
  project: DocumentProject,
  stats: TemplateImageFrameNormalizationStats = EMPTY_STATS(),
): { project: DocumentProject; stats: TemplateImageFrameNormalizationStats } {
  const next: DocumentProject = {
    ...project,
    pages: project.pages.map((page) => ({
      ...page,
      elements: page.elements.map((element) => {
        if (element.type !== 'image') return element;
        const image = element as ImageElement;
        stats.imagesChecked += 1;
        const patch: Partial<ImageElement> = {};

        if (!FITS.has(String(image.objectFit))) {
          patch.objectFit = isStickerImage(image) ? 'contain' : 'cover';
          stats.fitDefaultsApplied += 1;
        }

        const scale = Number(image.imageScale);
        if (!Number.isFinite(scale) || scale < 1 || scale > 2.5) {
          patch.imageScale = Number.isFinite(scale) ? Math.min(2.5, Math.max(1, scale)) : 1;
          stats.zoomValuesCorrected += 1;
        }

        for (const axis of ['panX', 'panY'] as const) {
          const value = image[axis];
          if (value !== undefined && (!Number.isFinite(value) || value < -50 || value > 50)) {
            patch[axis] = Number.isFinite(value) ? Math.min(50, Math.max(-50, value)) : 0;
            stats.panValuesCorrected += 1;
          }
        }

        if (image.maskShape !== undefined && !MASKS.has(image.maskShape)) {
          patch.maskShape = 'none';
          stats.invalidMasksCleared += 1;
        }

        if (image.imageRotation !== undefined && !ROTATIONS.has(image.imageRotation)) {
          const degrees = Number(image.imageRotation);
          patch.imageRotation = Number.isFinite(degrees)
            ? (((Math.round(degrees / 90) * 90) % 360 + 360) % 360) as ImageElement['imageRotation']
            : 0;
          stats.invalidRotationsCorrected += 1;
        }

        return Object.keys(patch).length ? { ...image, ...patch } : image;
      }),
    })),
  };

  return { project: next, stats };
}
