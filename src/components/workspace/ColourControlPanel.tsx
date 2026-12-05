import React from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { SmartColourPanel } from '../common/SmartColourPanel';
import { resolveWordArtConfig } from '../../utils/wordArt';
import { wordArtConfigPatch } from '../../utils/wordArtConfigWrite';
import { wordArtColourPatch } from '../../types/colourControl';
import { IMAGE_COLOUR_ROLES, QR_COLOUR_ROLES, TABLE_COLOUR_ROLES } from '../../types/colourControl';
import type { ColorTarget } from '../../utils/documentPalette';
import type { ShapeColourRole } from '../../types/colourControl';
import type {
  ImageElement,
  PublisherElement,
  QRElement,
  ShapeElement,
  TableElement,
  TextElement,
} from '../../types/publisher';

const TEXT_ROLES = [
  { id: 'fill', label: 'Fill', glyph: 'Aa' },
  { id: 'highlight', label: 'Highlight', glyph: 'Ab' },
  { id: 'stroke', label: 'Stroke', glyph: 'Ao' },
] as const;

const SHAPE_ROLES = [
  { id: 'fill', label: 'Fill', glyph: '◼' },
  { id: 'gradientEnd', label: 'End', glyph: '◨' },
  { id: 'stroke', label: 'Frame', glyph: '▢' },
  { id: 'patternInk', label: 'Pattern ink', glyph: '▨' },
  { id: 'patternGround', label: 'Ground', glyph: '▧' },
  { id: 'patternGround2', label: 'Ground 2', glyph: '◧' },
  { id: 'label', label: 'Label', glyph: 'Aa' },
  { id: 'glow', label: 'Glow', glyph: '◉' },
] as const;

/** Which field each shape role writes. One table, so a role can never point at a field it does not own. */
const SHAPE_COLOUR_FIELD: Record<ShapeColourRole, keyof ShapeElement> = {
  fill: 'fillColor',
  gradientEnd: 'gradientColor2',
  stroke: 'strokeColor',
  patternInk: 'patternColor',
  patternGround: 'patternBgColor',
  patternGround2: 'patternBgColor2',
  label: 'labelColor',
  glow: 'glowColor',
};

/**
 * The shape roles that mean something for *this* shape right now.
 *
 * Eight tabs in a drawer are 37 px each, and "Pattern ink" already wraps at six. More to the point, a tab
 * that writes a field nothing draws is the failure this panel was built to avoid — a pattern has no `fill`
 * showing, a solid has no gradient end, a glow that is off has no colour. So the row shows the colours the
 * shape is actually wearing, and never fewer than three.
 *
 * The role the panel was opened on always stays, so a request can never open on a tab that is not there.
 * `fill` reads "Start" over a gradient, because that is what it is.
 */
const shapeRolesFor = (shape: ShapeElement, current: ShapeColourRole) => {
  const fillType = shape.fillType ?? 'solid';
  return SHAPE_ROLES.filter(({ id }) => {
    if (id === current) return true;
    switch (id) {
      case 'fill':
        return fillType !== 'pattern';
      case 'gradientEnd':
        return fillType === 'linear-gradient';
      case 'patternInk':
      case 'patternGround':
        return fillType === 'pattern';
      case 'patternGround2':
        return fillType === 'pattern' && shape.patternBgType === 'gradient';
      case 'glow':
        return Boolean(shape.glow);
      default:
        return true;
    }
  }).map((role) => (role.id === 'fill' && fillType === 'linear-gradient' ? { ...role, label: 'Start' } : role));
};

const TEXT_TARGET: Record<string, ColorTarget> = { fill: 'text', highlight: 'fill', stroke: 'stroke' };

/**
 * The Smart Colour panel's host: it answers "what colour is this, and who writes it".
 *
 * The drawer only knows *which* colour it was opened on — a shape's fill, a WordArt's rim, the page —
 * and this component looks the element up again on every render. That is deliberate: the panel stays
 * open while you keep picking, and every pick has to read the document as it now is, not as it was when
 * the button that opened it was pressed.
 */
export const ColourControlPanel: React.FC = () => {
  const {
    colourControl,
    openColourControl,
    activePage,
    project,
    setPageBackgroundColor,
    updateElement,
    isEditingMaster,
    masterPages,
    activeMasterId,
  } = usePublisher();

  if (!colourControl) return null;
  const request = colourControl;

  const pool: PublisherElement[] = isEditingMaster
    ? masterPages.find((m) => m.id === activeMasterId)?.elements || project.masterPage?.elements || []
    : activePage.elements;

  /** The panel is about one thing; if that thing is gone, so is the panel. */
  const element =
    request.kind === 'page-fill' ? undefined : pool.find((el) => el.id === request.elementId);

  if (request.kind === 'page-fill') {
    return (
      <SmartColourPanel
        value={activePage.backgroundColor || '#ffffff'}
        target="background"
        onPick={(hex) => setPageBackgroundColor(hex)}
      />
    );
  }

  if (!element) {
    return (
      <p className="text-[12px] text-[#6a7682] leading-relaxed">
        That element is no longer on the page. Pick something else and the panel will follow.
      </p>
    );
  }

  if (request.kind === 'wordart') {
    const text = element as TextElement;
    const config = resolveWordArtConfig(text);
    const key = request.key;
    return (
      <SmartColourPanel
        value={String(config[key] ?? '#ffffff')}
        target="fill"
        onPick={(hex) => updateElement(text.id, wordArtConfigPatch(text, wordArtColourPatch(key, hex)))}
      />
    );
  }

  if (request.kind === 'table') {
    const table = element as TableElement;
    const value = String(table[request.role] ?? (request.role === 'altRowBg' ? '#f1f5f9' : '#ffffff'));
    return (
      <SmartColourPanel
        value={value}
        // A table's colours sit behind text, so they are judged as surfaces, not as ink.
        target="background"
        roles={TABLE_COLOUR_ROLES}
        role={request.role}
        onRole={(role) =>
          openColourControl({
            ...request,
            role: role as typeof request.role,
            label: `${TABLE_COLOUR_ROLES.find((r) => r.id === role)?.label ?? role} colour`,
          })
        }
        onPick={(hex) => updateElement(table.id, { [request.role]: hex } as Partial<TableElement>)}
      />
    );
  }

  if (request.kind === 'qr') {
    const qr = element as QRElement;
    return (
      <SmartColourPanel
        value={String(qr[request.role] ?? (request.role === 'fgColor' ? '#000000' : '#ffffff'))}
        target={request.role === 'fgColor' ? 'text' : 'background'}
        roles={QR_COLOUR_ROLES}
        role={request.role}
        onRole={(role) =>
          openColourControl({
            ...request,
            role: role as typeof request.role,
            label: `${QR_COLOUR_ROLES.find((r) => r.id === role)?.label ?? role} colour`,
          })
        }
        onPick={(hex) => updateElement(qr.id, { [request.role]: hex } as Partial<QRElement>)}
      />
    );
  }

  if (request.kind === 'image') {
    const image = element as ImageElement;
    const field = request.role === 'accent' ? 'borderArtColor2' : 'borderArtColor';
    return (
      <SmartColourPanel
        value={String((image[field] as string | undefined) || (request.role === 'accent' ? '#4f46e5' : '#ffffff'))}
        // A frame sits around a picture, so it is judged against paper, not against ink.
        target="background"
        roles={IMAGE_COLOUR_ROLES}
        role={request.role}
        onRole={(role) =>
          openColourControl({
            ...request,
            role: role as typeof request.role,
            label: `${IMAGE_COLOUR_ROLES.find((r) => r.id === role)?.label ?? role} colour`,
          })
        }
        onPick={(hex) => updateElement(image.id, { [field]: hex } as Partial<ImageElement>)}
      />
    );
  }

  if (request.kind === 'text') {
    const text = element as TextElement;
    const writable =
      request.role === 'fill' ? 'color' : request.role === 'highlight' ? 'backgroundColor' : 'textStrokeColor';
    const raw = (text as unknown as Record<string, unknown>)[writable];
    return (
      <SmartColourPanel
        value={typeof raw === 'string' && raw ? raw : 'transparent'}
        target={TEXT_TARGET[request.role] ?? 'text'}
        roles={TEXT_ROLES}
        role={request.role}
        onRole={(role) =>
          openColourControl({ ...request, role: role as typeof request.role, label: `Text ${role}` })
        }
        onPick={(hex) => {
          const patch: Partial<TextElement> = { [writable]: hex } as Partial<TextElement>;
          if (request.role === 'stroke' && !text.textStrokeWidth) patch.textStrokeWidth = 2;
          updateElement(text.id, patch);
        }}
      />
    );
  }

  // Shapes: one panel, a role per colour a shape can wear — the paint (and a gradient's far end), the frame
  // around it, a pattern's ink and grounds, the centre label and the outer glow. Each role names the field it
  // writes in SHAPE_COLOUR_FIELD, so the panel always edits the colour the user pressed, and shapeRolesFor
  // decides which of them are worth a tab for this shape.
  const shape = element as ShapeElement;
  const isShape = element.type === 'shape';
  const image = element as ImageElement;
  const field = request.role === 'stroke' ? 'strokeColor' : SHAPE_COLOUR_FIELD[request.role] ?? 'fillColor';
  // What an *unset* field is drawn as. These have to be the renderers' own defaults (ElementRenderer's
  // ShapeRenderer and canvasRenderer's drawShapeElement) — a swatch that shows a different colour from the one
  // on the page is a swatch that lies.
  const fallback: Record<string, string> = {
    fillColor: '#6e56cf',
    gradientColor2: '#38bdf8',
    strokeColor: '#5c4bb8',
    patternColor: '#4f46e5',
    patternBgColor: '#ffffff',
    patternBgColor2: '#e0f2fe',
    labelColor: '#ffffff',
    glowColor: '#38bdf8',
  };
  const rawValue = isShape ? shape[field] : image.borderColor ?? '#cbd5e1';
  const value = String((rawValue as string | undefined) || fallback[field as string] || '#ffffff');

  return (
    <SmartColourPanel
      value={value}
      target={request.role === 'stroke' ? 'stroke' : request.role === 'label' ? 'text' : 'fill'}
      roles={isShape ? shapeRolesFor(shape, request.role) : undefined}
      role={request.role === 'fill' ? 'fill' : request.role}
      onRole={(role) =>
        openColourControl({
          ...request,
          role: role as typeof request.role,
          // Titled from the tab as it reads for this shape — "Start" over a gradient — not from SHAPE_ROLES.
          label: `${shapeRolesFor(shape, role as ShapeColourRole).find((r) => r.id === role)?.label ?? role} colour`,
        })
      }
      onPick={(hex) =>
        updateElement(
          element.id,
          isShape
            ? ({ [field]: hex } as Partial<PublisherElement>)
            : ({ borderColor: hex } as Partial<PublisherElement>)
        )
      }
    />
  );
};
