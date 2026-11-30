import type { DocumentColorMode, DocumentProject } from '../types/publisher';

type ColorChannels = { r: number; g: number; b: number; a: number };

// WordArt and text gradients store their paint in numbered fields such as
// textGradientColor2, fillColor1 and fillColor2. Include those stops so a
// document-wide mode switch treats gradient paint the same as solid paint.
const COLOR_PROPERTY = /(?:color|colour)\d*$/i;
const COLOR_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_PATTERN = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i;

function parseColor(value: string): ColorChannels | null {
  const hex = value.trim();
  if (COLOR_PATTERN.test(hex)) {
    const raw = hex.slice(1);
    const expanded = raw.length === 3
      ? raw.split('').map((part) => part + part).join('')
      : raw;
    return {
      r: parseInt(expanded.slice(0, 2), 16),
      g: parseInt(expanded.slice(2, 4), 16),
      b: parseInt(expanded.slice(4, 6), 16),
      a: expanded.length === 8 ? parseInt(expanded.slice(6, 8), 16) / 255 : 1,
    };
  }
  const match = RGB_PATTERN.exec(hex);
  if (!match) return null;
  return {
    r: Math.min(255, Math.max(0, Number(match[1]))),
    g: Math.min(255, Math.max(0, Number(match[2]))),
    b: Math.min(255, Math.max(0, Number(match[3]))),
    a: match[4] === undefined ? 1 : Math.min(1, Math.max(0, Number(match[4]))),
  };
}

function toHex(value: number): string {
  return Math.round(value).toString(16).padStart(2, '0');
}

function formatColor(channels: ColorChannels): string {
  const { r, g, b, a } = channels;
  return a < 1
    ? `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Number(a.toFixed(3))})`
    : `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function convertColor(value: string, mode: Exclude<DocumentColorMode, 'rgb'>): string {
  const channels = parseColor(value);
  if (!channels) return value;
  if (mode === 'grayscale') {
    // WCAG relative-luminance weights are not a print profile; this is a neutral display conversion.
    const gray = channels.r * 0.2126 + channels.g * 0.7152 + channels.b * 0.0722;
    return formatColor({ ...channels, r: gray, g: gray, b: gray });
  }

  // CMYK is retained as a document working-mode flag, not destructively written into RGB paint values.
  // The actual CMYK plate conversion remains in the dedicated print-export pipeline.
  return value;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function restoreOriginalColors(value: unknown, originals: Record<string, string>, path = '$'): unknown {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((entry, index) => restoreOriginalColors(entry, originals, `${path}[${index}]`));
  }
  const restored: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const childPath = `${path}.${key}`;
    restored[key] = Object.prototype.hasOwnProperty.call(originals, childPath)
      ? originals[childPath]
      : restoreOriginalColors(child, originals, childPath);
  }
  return restored;
}

function convertTree(
  value: unknown,
  mode: Exclude<DocumentColorMode, 'rgb'>,
  originals: Record<string, string>,
  path = '$'
): unknown {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((entry, index) => convertTree(entry, mode, originals, `${path}[${index}]`));
  }
  const converted: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const childPath = `${path}.${key}`;
    if (typeof child === 'string' && COLOR_PROPERTY.test(key) && parseColor(child)) {
      originals[childPath] = child;
      converted[key] = convertColor(child, mode);
    } else {
      converted[key] = convertTree(child, mode, originals, childPath);
    }
  }
  return converted;
}

/** Count the editable colour values this document can convert without mutating it. */
export function countConvertibleDocumentColors(project: DocumentProject): number {
  let count = 0;
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (typeof child === 'string' && COLOR_PROPERTY.test(key) && parseColor(child)) count += 1;
      else visit(child);
    }
  };
  visit(project.pages);
  visit(project.masterPage);
  visit(project.masterPages);
  return count;
}

/**
 * Switch the document's editable colour values as one project operation.
 * Original source values are retained in project metadata so switching modes is reversible and undoable.
 * CMYK mode uses the app's documented generic screen approximation; it is not an ICC soft proof.
 */
export function convertDocumentColorMode(
  project: DocumentProject,
  targetMode: DocumentColorMode
): DocumentProject {
  const currentMode = project.colorMode ?? 'rgb';
  if (currentMode === targetMode) return project;

  const working = clone(project);
  const originals = working.colorModeOriginals ?? {};
  const source = currentMode === 'rgb'
    ? working
    : (restoreOriginalColors(working, originals) as DocumentProject);

  if (targetMode === 'rgb') {
    const restored = restoreOriginalColors(source, originals) as DocumentProject;
    delete restored.colorMode;
    delete restored.colorModeOriginals;
    return restored;
  }

  if (targetMode === 'cmyk') {
    const converted = clone(source);
    converted.colorMode = 'cmyk';
    delete converted.colorModeOriginals;
    return converted;
  }

  const nextOriginals: Record<string, string> = {};
  const converted = convertTree(source, targetMode, nextOriginals) as DocumentProject;
  converted.colorMode = targetMode;
  converted.colorModeOriginals = nextOriginals;
  return converted;
}
