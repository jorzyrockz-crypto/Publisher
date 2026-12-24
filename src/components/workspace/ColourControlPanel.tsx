import React from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { SmartColourPanel } from '../common/SmartColourPanel';
import { resolveWordArtConfig } from '../../utils/wordArt';
import { wordArtConfigPatch } from '../../utils/wordArtConfigWrite';
import { wordArtColourPatch } from '../../types/colourControl';
import { DEFAULT_BACKGROUND_PATTERN } from '../../utils/patternGenerator';
import { withoutLink, type ThemeField, type ThemeRole } from '../../utils/themeLinks';
import { IMAGE_COLOUR_ROLES, QR_COLOUR_ROLES, TABLE_COLOUR_ROLES } from '../../types/colourControl';
import { buildTextEffectPainter, textEffectSwatch, textEffectUsesAccent } from '../../utils/textEffects';
import { stickerOutlineColourPatch, stickerPaint } from '../../utils/stickerStyle';
import { GRADIENT_PRESETS } from '../../constants/colorCollections';
import type { SmartColourCollections } from '../common/ColourCollections';
import type { PaintFields } from '../../utils/colorCollections';
import {
  activeGradientPreset,
  isGradientStop,
  paintOf,
  pageGradient,
  shapeGradientPatch,
  shapeSolidPatch,
  showsGradients,
  wordArtGradientPatch,
  wordArtPaint,
} from '../../utils/colorCollections';
import { recolorSvgDataUri } from '../../utils/svgRecolor';
import type { ColorTarget } from '../../utils/documentPalette';
import type { ImageColourRole, ShapeColourRole, StickerColourRole, TextColourRole } from '../../types/colourControl';
import type {
  ImageElement,
  PageBackgroundGradient,
  PageBackgroundPattern,
  PublisherElement,
  QRElement,
  ShapeElement,
  TableElement,
  TextElement,
} from '../../types/publisher';

/**
 * How a colour pick from this drawer tells the document where the colour came from.
 *
 * Every panel here ends in `updateElement`, and `updateElement` links whatever field `themeField` names to
 * whatever role `themeRole` carries. Spread this next to the hex: a pick that came from the Theme group links the
 * field, any other pick unlinks it, and the width a stroke colour brings travels in the same write, so the whole
 * gesture stays one Undo step. Stated once, here, rather than six times over.
 */
const themeOf = (field: ThemeField, role?: string) =>
  ({ themeField: field, themeRole: role as ThemeRole | undefined }) as {
    themeField: ThemeField;
    themeRole?: ThemeRole;
  };

/**
 * The two text colours that are document ink rather than an effect.
 *
 * A text's fill is its words; its highlight is the paper behind them. A stroke, an effect colour, a shadow and a
 * border belong to the effect that paints them — a scheme that recoloured a neon glow would be changing the design,
 * not the palette — so they are left out and stay bespoke.
 */
const TEXT_THEME_FIELD: Partial<Record<TextColourRole, ThemeField>> = {
  fill: 'color',
  highlight: 'backgroundColor',
};

const TEXT_ROLES = [
  { id: 'fill', label: 'Fill', glyph: 'Aa' },
  { id: 'highlight', label: 'Highlight', glyph: 'Ab' },
  { id: 'stroke', label: 'Stroke', glyph: 'Ao' },
  { id: 'effect', label: 'Effect', glyph: '✦' },
  { id: 'shadow', label: 'Shadow', glyph: '◐' },
  { id: 'border', label: 'Border', glyph: '▢' },
  { id: 'gradientEnd', label: 'End', glyph: '◨' },
] as const;

/** Which field each text role writes. One table, for the same reason as the shape one: a role can never point at a field it does not own. */
const TEXT_COLOUR_FIELD: Record<TextColourRole, keyof TextElement> = {
  fill: 'color',
  highlight: 'backgroundColor',
  stroke: 'textStrokeColor',
  effect: 'textEffectColor',
  shadow: 'shadowColor',
  border: 'borderColor',
  gradientEnd: 'textGradientColor2',
};

/**
 * The text roles worth a tab for *this* box right now — the shape panel's rule, for the same reasons. Six tabs
 * in a drawer are 57 px each, and a tab that writes a field nothing draws is the failure this panel exists to
 * avoid: an Effect tab on plain text, or a Shadow tab under Neon, would be a swatch that looks live and changes
 * nothing. Fill, Highlight and Stroke are always there; the rest appear when the box is wearing them, so a box
 * shows three to five. The role the panel was opened on always stays, so a request never opens on a tab that is
 * not there.
 */
const textRolesFor = (text: TextElement, current: TextColourRole) => {
  const effect = buildTextEffectPainter(text).id;
  return TEXT_ROLES.filter(({ id }) => {
    if (id === current) return true;
    switch (id) {
      case 'effect':
        return textEffectUsesAccent(effect);
      case 'shadow':
        return effect === 'shadow';
      case 'border':
        return Boolean(text.borderWidth);
      case 'gradientEnd':
        // The far end exists only while the fill is a ramp — a tab that writes a field nothing draws is the
        // failure this panel exists to avoid.
        return text.textFillType === 'gradient';
      default:
        return true;
    }
  });
};

/** What the panel is titled for each text role. The first three are the names the bar's chips have always used. */
const TEXT_ROLE_TITLE: Record<TextColourRole, string> = {
  fill: 'Text fill',
  highlight: 'Text highlight',
  stroke: 'Text stroke',
  effect: 'Effect colour',
  shadow: 'Shadow colour',
  border: 'Border colour',
  gradientEnd: 'Gradient end',
};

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

/** Which field each picture role writes. One table, like the shape, text and sticker ones. */
const IMAGE_COLOUR_FIELD: Record<ImageColourRole, keyof ImageElement> = {
  frame: 'borderArtColor',
  accent: 'borderArtColor2',
  border: 'borderColor',
  shadow: 'shadowColor',
  duotoneDark: 'duotoneDark',
  duotoneLight: 'duotoneLight',
};

/** The new picture roles appear as tabs only when that look is on; frame and accent stay as before. */
const imageRolesFor = (image: ImageElement, current: ImageColourRole) =>
  IMAGE_COLOUR_ROLES.filter(({ id }) => {
    if (id === current) return true;
    if (id === 'shadow') return Boolean(image.shadow);
    if (id === 'duotoneDark' || id === 'duotoneLight') return Boolean(image.duotoneOn);
    return true;
  });

const STICKER_ROLES = [
  { id: 'outline', label: 'Outline', glyph: '▢' },
  { id: 'ring', label: 'Ring', glyph: '◎' },
  { id: 'glow', label: 'Glow', glyph: '◉' },
] as const;

/** Which field each sticker role writes. One table, for the same reason as the shape and text ones. */
const STICKER_COLOUR_FIELD: Record<StickerColourRole, keyof ImageElement> = {
  outline: 'stickerOutlineColor',
  ring: 'stickerOutlineColor2',
  glow: 'stickerGlowColor',
};

/** What the panel is titled for each sticker role. */
const STICKER_ROLE_TITLE: Record<StickerColourRole, string> = {
  outline: 'Sticker outline',
  ring: 'Outer ring',
  glow: 'Neon glow',
};

// The rim and the ring sit against the page, so they are judged as outlines; a glow only has to be seen, so it
// is judged as a fill — the loosest test, the same call the text and shape glows make.
const STICKER_TARGET: Record<StickerColourRole, ColorTarget> = {
  outline: 'stroke',
  ring: 'stroke',
  glow: 'fill',
};

/**
 * The sticker roles worth a tab for *this* sticker right now — the text and shape panels' rule. The rim is
 * always there; the ring only when it is switched on, and the glow only under the Neon finish, because a tab
 * for a colour nothing paints is a swatch that looks live and changes nothing. The role the panel was opened
 * on always stays. With one tab left there is nothing to switch between, so the caller shows none.
 */
const stickerRolesFor = (sticker: ImageElement, current: StickerColourRole) => {
  const paint = stickerPaint(sticker);
  return STICKER_ROLES.filter(({ id }) => {
    if (id === current) return true;
    switch (id) {
      case 'ring':
        return paint.ringWidth > 0;
      case 'glow':
        return paint.finish === 'neon';
      default:
        return true;
    }
  });
};

// A shadow or an effect accent only has to be seen against the page, so it is judged as a fill (the loosest
// test); a border is an outline round the box, so it is judged as one.
const TEXT_TARGET: Record<TextColourRole, ColorTarget> = {
  fill: 'text',
  highlight: 'fill',
  stroke: 'stroke',
  effect: 'fill',
  shadow: 'fill',
  border: 'stroke',
  gradientEnd: 'fill',
};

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
    setPageBackgroundGradient,
    applyPageFill,
    setPageBackgroundPattern,
    updateElement,
    isEditingMaster,
    masterPages,
    activeMasterId,
    beginInteraction,
    endInteraction,
  } = usePublisher();

  if (!colourControl) return null;
  const request = colourControl;

  /*
   * One wheel drag, one undo step.
   *
   * Every pick this panel makes is a committed write, so a drag round the wheel would otherwise fill the history
   * with sixty entries — and one Ctrl+Z would step back a degree instead of undoing the colour. The wheel brackets
   * its gesture; `beginInteraction` snapshots the document on the first move, and `endInteraction` keeps that
   * snapshot as the single step. The page writers below commit through `commitProject` too, which pushes its own
   * entry per call, so they get the same brackets for the same reason.
   */
  const gesture = {
    beginColourGesture: beginInteraction,
    endColourGesture: endInteraction,
  };

  /** The page's paper, which is the surface most colours in this panel are actually judged against. */
  const pagePaper = activePage.backgroundGradient?.color1 || activePage.backgroundColor || '#ffffff';

  const pool: PublisherElement[] = isEditingMaster
    ? masterPages.find((m) => m.id === activeMasterId)?.elements || project.masterPage?.elements || []
    : activePage.elements;

  /** The panel is about one thing; if that thing is gone, so is the panel. */
  const element =
    request.kind === 'page-fill' || request.kind === 'page-pattern-ink'
      ? undefined
      : pool.find((el) => el.id === request.elementId);

  /* ─── curated collections: one wiring for every panel below ─────────────────────────────────── */

  /**
   * A curated pick, wired the same way for every panel this component hosts.
   *
   * The strip itself is `ColourCollections`; what differs per branch is only *what a pick writes*, and there are
   * exactly two answers:
   *
   *   · `solid` — one field, usually, plus the pair that takes a fill back out of gradient mode (`fillType: 'solid'`
   *     with its colour, or the pattern ground's equivalent), so a flat colour after a gradient lands cleanly;
   *   · `onGradient` — one preset expanded into every field it needs at once. That is the whole atomicity rule: a
   *     gradient applied over four `updateElement` calls would be four Undo steps, and the third one would be the
   *     intermediate state a person would have to step through to get back.
   *
   * `write` is supplied by the branch and does two things in one commit: it writes the patch, and it clears the theme
   * links of every field the patch touches. A curated colour is a decision, and a decision does not follow a scheme.
   */
  const curated = (spec: {
    /** What is painted now, so the strip marks the swatch or the tile in use. */
    paint: PaintFields;
    /** The surface the colour lands on, for the contrast badge. */
    surface?: string;
    solid: (hex: string) => Record<string, unknown>;
    /** One committed write of the whole patch. */
    write: (patch: Record<string, unknown>) => void;
    /** A preset expanded into fields. Defaults to the standard expansion for this request. */
    gradient?: (preset: (typeof GRADIENT_PRESETS)[number]) => Record<string, unknown> | null;
  }): SmartColourCollections => ({
    gradient: showsGradients(request),
    paint: spec.paint,
    activeGradientId: activeGradientPreset(request, spec.paint, activePage.backgroundGradient)?.id,
    /*
     * The `End` tab of a gradient fill is a *stop*, not a gradient of its own: the pill strip is still there (the
     * fill can be a gradient, and the panel is pointed at half of it) but the tile that is marked is the fill's, which
     * is what `activeGradientId` above reads. `isGradientStop` is the predicate that names the difference, and it is
     * the reason a preset pressed on `End` writes the whole gradient rather than only a far stop.
     */
    stopOnly: isGradientStop(request),
    surface: spec.surface ?? activePage.backgroundColor ?? '#ffffff',
    onPick: (hex) => spec.write(spec.solid(hex)),
    onGradient: (preset) => {
      const patch =
        spec.gradient?.(preset) ??
        (request.kind === 'page-fill'
          ? { backgroundGradient: pageGradient(preset) }
          : request.kind === 'wordart'
            ? wordArtGradientPatch(preset)
            : shapeGradientPatch(request, preset));
      if (patch) spec.write(patch);
    },
  });

  /**
   * A write that clears the links of the fields it touches, whatever the patch is.
   *
   * The links are read from the element as it is *now* and every named field is dropped, so a shape whose fill
   * followed the scheme and has just been given a Pastel pink is a shape that no longer follows it — and a shape whose
   * stroke still does is untouched, because the stroke is not in the list.
   */
  const dropLink = (links: PublisherElement['themeLinks'], fields: (ThemeField | undefined)[]) => {
    let next = links;
    for (const field of fields) if (field) next = withoutLink(next, field);
    return next;
  };

  const elementWrite =
    (target: PublisherElement, fields: ThemeField[]) =>
    (patch: Record<string, unknown>) => {
      let links = target.themeLinks;
      for (const field of fields) links = withoutLink(links, field);
      updateElement(target.id, { ...patch, themeLinks: links } as Partial<PublisherElement>);
    };

  /**
   * The page's write, and the one place the fill and the gradient stay together.
   *
   * `applyPageFill` commits once for both, so a gradient applied to a page is one Undo and comes off as one — and a
   * solid pick clears the gradient rather than leaving it painted underneath. The fields it unlinks are its own
   * business (see the context), because the page's gradient stops are page fields, not element ones.
   */
  const pageWrite = (patch: Record<string, unknown>) => {
    // A solid pick says so explicitly: `backgroundGradient: undefined` clears the gradient, because a page with a
    // gradient painted over a fill would still show the gradient after a flat colour was chosen.
    if ('backgroundGradient' in patch) {
      const gradient = patch.backgroundGradient as PageBackgroundGradient | undefined;
      applyPageFill({ gradient, color: gradient ? undefined : (patch.__hex as string) });
      return;
    }
    const hex = Object.values(patch).find((value) => typeof value === 'string' && value.startsWith('#')) as
      | string
      | undefined;
    if (hex) applyPageFill({ color: hex });
  };

  /**
   * The pattern ink's write — the page's `backgroundPattern.color`, and nothing else.
   *
   * It goes through the same setter the ink has always used, with no theme role, which is exactly what a curated pick
   * means: this ink, decided, no longer following a scheme. The tile, scale and opacity ride along untouched, so a
   * colour never quietly re-seeds a pattern somebody had adjusted.
   */
  const pageWritePattern = (pattern: PageBackgroundPattern) => (patch: Record<string, unknown>) => {
    const color = (patch.backgroundPattern as { color?: string } | undefined)?.color;
    if (color) setPageBackgroundPattern({ ...pattern, color });
  };



  if (request.kind === 'page-fill') {
    const pagePaint = paintOf(request, activePage);
    // While the page wears a gradient, the panel shows its near stop: that is the colour a swatch can be compared
    // with, and the fill underneath is not what is on the page.
    const pageValue = activePage.backgroundGradient?.color1 || activePage.backgroundColor || '#ffffff';
    return (
      <SmartColourPanel
        {...gesture}
        value={pageValue}
        target="background"
        // The page is linked the same way an element is: a Theme pick links the fill, anything else unlinks it.
        onPick={(hex, role) =>
          setPageBackgroundColor(hex, role ? (role as ThemeRole) : undefined)
        }
        collections={curated({
          paint: pagePaint,
          surface: pagePaint.fillColor,
          solid: (hex) => ({ backgroundGradient: undefined, __hex: hex }),
          write: pageWrite,
        })}
      />
    );
  }

  /*
   * The page's pattern ink. The panel shows what is painted — the ink the tiles are currently drawn in — and
   * writes only that field, never the page fill. A pattern with no ink to read (never set, or cleared) still
   * opens, on the default the tiles would be seeded with, so the button is never a dead end.
   */
  if (request.kind === 'page-pattern-ink') {
    const pattern = activePage.backgroundPattern ?? DEFAULT_BACKGROUND_PATTERN;
    return (
      <SmartColourPanel
        {...gesture}
        value={pattern.color}
        target="fill"
        onPick={(hex, role) => setPageBackgroundPattern({ ...pattern, color: hex }, role ? (role as ThemeRole) : undefined)}
        // An ink is one colour by nature — a pattern is drawn in it, so there is no second stop to have. The strip
        // still offers the six moods, and its Gradients pill is absent rather than present-and-inert.
        collections={curated({
          paint: {},
          surface: activePage.backgroundColor,
          solid: (hex) => ({ backgroundPattern: { ...pattern, color: hex } }),
          write: pageWritePattern(pattern),
        })}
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
    // A glow colour on a style with no glow yet would change nothing on screen, so it brings a 12 px glow
    // with it; the same rule a text stroke colour follows when it brings a width.
    const colourWrite = (hex: string) =>
      wordArtConfigPatch(text, {
        ...wordArtColourPatch(key, hex),
        ...(key === 'glowColor' && (config.glowBlur ?? 0) <= 0 ? { glowBlur: 12 } : {}),
      });
    return (
      <SmartColourPanel
        {...gesture}
        value={String(config[key] ?? '#ffffff')}
        target="fill"
        onPick={(hex, role) =>
          updateElement(text.id, {
            ...colourWrite(hex),
            // The WordArt colours live in the config blob, and the theme's roles do not name a blob field, so a
            // WordArt colour is always bespoke: it writes the hex and leaves the theme alone.
            themeField: undefined,
          })
        }
        // The face is the one WordArt colour with a second stop, so it is the one that gets a Gradients pill: a
        // preset writes `fillMode`, both stops and the angle in one patch. Every other key is a single colour.
        collections={curated({
          paint: wordArtPaint(config as unknown as Record<string, unknown>),
          solid: (hex) => colourWrite(hex),
          gradient: (preset) => wordArtConfigPatch(text, wordArtGradientPatch(preset)),
          write: (patch) => updateElement(text.id, { ...(patch as Partial<TextElement>), themeField: undefined }),
        })}
      />
    );
  }

  if (request.kind === 'table') {
    const table = element as TableElement;
    const value = String(table[request.role] ?? (request.role === 'altRowBg' ? '#f1f5f9' : '#ffffff'));
    return (
      <SmartColourPanel
        {...gesture}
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
        onPick={(hex, role) =>
          updateElement(table.id, {
            [request.role]: hex,
            // The same rule as everywhere else, and the reason a `TABLE_THEMES` preset survives a scheme switch:
            // the preset writes its own three colours with no role, so the table ends up bespoke.
            ...themeOf(request.role, role),
          } as Partial<TableElement>)
        }
        // A cell's ground is one colour: a gradient is not available, and the strip hides the pill rather than
        // offering one that would be ignored.
        collections={curated({
          paint: {},
          surface: pagePaper,
          solid: (hex) => ({ [request.role]: hex } as Record<string, unknown>),
          write: elementWrite(table, [request.role]),
        })}
      />
    );
  }

  if (request.kind === 'qr') {
    const qr = element as QRElement;
    return (
      <SmartColourPanel
        {...gesture}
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
        collections={curated({
          paint: {},
          surface: request.role === 'fgColor' ? qr.bgColor || '#ffffff' : undefined,
          solid: (hex) => ({ [request.role]: hex }),
          // `fgColor` and `bgColor` are not theme fields — a QR is scanned, not restyled — so there is no link to
          // clear and the array is empty on purpose. The write still goes through one path.
          write: elementWrite(qr, []),
        })}
      />
    );
  }

  if (request.kind === 'image') {
    const image = element as ImageElement;
    const role = request.role;
    const field = IMAGE_COLOUR_FIELD[role];
    const fallback: Record<ImageColourRole, string> = {
      frame: '#ffffff',
      accent: '#4f46e5',
      border: '#cbd5e1',
      shadow: '#0f172a',
      duotoneDark: '#1e1b4b',
      duotoneLight: '#fde68a',
    };
    const shown = String((image[field] as string | undefined) || fallback[role]);
    const tabs = imageRolesFor(image, role);
    // A colour on a picture that is switched off brings what paints it, so a pick is never invisible.
    const patchFor = (hex: string): Partial<ImageElement> => {
      if (role === 'border') return { borderColor: hex, ...(image.borderWidth ? {} : { borderWidth: 1 }) };
      if (role === 'shadow') return { shadowColor: hex, ...(image.shadow ? {} : { shadow: true }) };
      if (role === 'duotoneDark' || role === 'duotoneLight') return { [field]: hex, duotoneOn: true } as Partial<ImageElement>;
      return { [field]: hex } as Partial<ImageElement>;
    };
    return (
      <SmartColourPanel
        {...gesture}
        value={shown}
        // A frame sits around a picture and an outline is a ring, so both are judged against paper; the others are fills.
        target={role === 'frame' || role === 'accent' || role === 'border' ? 'background' : 'fill'}
        roles={tabs.length > 1 ? tabs : undefined}
        role={role}
        onRole={(next) =>
          openColourControl({
            ...request,
            role: next as typeof request.role,
            label: `${IMAGE_COLOUR_ROLES.find((r) => r.id === next)?.label ?? next} colour`,
          })
        }
        // Picture colours are artwork, not document ink: they never follow the scheme.
        onPick={(hex) => updateElement(image.id, patchFor(hex))}
        collections={curated({
          paint: {},
          surface: pagePaper,
          solid: (hex) => patchFor(hex) as Record<string, unknown>,
          // None of these fields is a theme field, so there is no link to clear — the array is empty on purpose and
          // the write still goes through one path, so a picture behaves like everything else here.
          write: elementWrite(image, []),
        })}
      />
    );
  }

  if (request.kind === 'sticker') {
    const sticker = element as ImageElement;
    const role = request.role;
    const field = STICKER_COLOUR_FIELD[role];
    // The painted colour, not the stored one: an unset rim is white, an unset ring indigo, an unset glow sky blue
    // (`stickerPaint`, which the renderers read too), and `sticker.stickerOutlineColor` alone is `undefined`.
    const paint = stickerPaint(sticker);
    const shown: Record<StickerColourRole, string> = {
      outline: paint.outlineColour,
      ring: paint.ringColour,
      glow: paint.glowColour,
    };
    const tabs = stickerRolesFor(sticker, role);
    return (
      <SmartColourPanel
        {...gesture}
        value={shown[role]}
        target={STICKER_TARGET[role]}
        roles={tabs.length > 1 ? tabs : undefined}
        role={role}
        onRole={(next) =>
          openColourControl({ ...request, role: next as StickerColourRole, label: STICKER_ROLE_TITLE[next as StickerColourRole] })
        }
        // `picked` is deliberately unused: a sticker is artwork — its rim, ring and glow are part of the picture —
        // so a pick here never links a field, even from the Theme group. The scheme recolours document ink.
        onPick={(hex) =>
          // A rim colour on a sticker with no rim would change nothing you can see, so it brings a width.
          updateElement(
            sticker.id,
            role === 'outline'
              ? stickerOutlineColourPatch(sticker, hex)
              : ({ [field]: hex } as Partial<ImageElement>)
          )
        }
        collections={curated({
          paint: {},
          surface: pagePaper,
          // The same patch the panel's own pick uses, so a curated rim brings its width exactly as a bespoke one does.
          solid: (hex) =>
            role === 'outline'
              ? (stickerOutlineColourPatch(sticker, hex) as Record<string, unknown>)
              : ({ [field]: hex } as Record<string, unknown>),
          write: elementWrite(sticker, []),
        })}
      />
    );
  }

  if (request.kind === 'artwork') {
    const art = element as ImageElement;
    return (
      <SmartColourPanel
        {...gesture}
        value={request.from}
        target="fill"
        // An artwork colour is the hex inside an image, not a field: the paint in use is the one the request names,
        // and there is no gradient to be had.
        collections={curated({
          paint: { fillColor: request.from },
          solid: (hex) => ({ from: hex }),
          write: (patch) => {
            const next = String(patch.from ?? request.from).toLowerCase();
            if (next === request.from.toLowerCase()) return;
            const src = recolorSvgDataUri(art.src, { [request.from]: next });
            if (src === art.src) return;
            updateElement(art.id, { originalSrc: art.originalSrc || art.src, src });
            openColourControl({ ...request, from: next });
          },
        })}
        onPick={(hex) => {
          const next = hex.toLowerCase();
          if (next === request.from.toLowerCase()) return;
          const src = recolorSvgDataUri(art.src, { [request.from]: next });
          // Not an SVG any more (or the colour is gone): nothing to replace, and nothing to write.
          if (src === art.src) return;
          // `originalSrc` keeps the first untouched art, so Reset can always get back to it.
          updateElement(art.id, { originalSrc: art.originalSrc || art.src, src });
          // Follow the colour: the next pick replaces *this* one, not the one that has just stopped existing.
          openColourControl({ ...request, from: next });
        }}
      />
    );
  }

  if (request.kind === 'text') {
    const text = element as TextElement;
    const role = request.role;
    const field = TEXT_COLOUR_FIELD[role];
    // What the panel shows is what the renderers paint, not just what is stored — an unset colour is a colour too
    // (see `textEffectSwatch`). The Inspector's swatches guessed: one fixed purple for every effect, a pale grey
    // for a border that paints black.
    const painted = buildTextEffectPainter(text);
    const shown: Record<TextColourRole, string> = {
      fill: text.color || 'transparent',
      highlight: text.backgroundColor || 'transparent',
      // The painter's answer while a stroke is on the page: Outline, Hollow and Neon fall back to the effect's
      // colour for an unset stroke, and treat a stored #000000 as unset, so the field alone can disagree with
      // the page. With no stroke painted it is the stored colour, else the "no colour" checkerboard.
      stroke: painted.strokeWidth > 0 ? painted.strokeColor : text.textStrokeColor || 'transparent',
      effect: textEffectSwatch(text),
      shadow: text.shadowColor || textEffectSwatch(text),
      border: text.borderColor || '#000000',
      // The renderer's own fallback for an unset second stop (ElementRenderer's faceGradient).
      gradientEnd: text.textGradientColor2 || '#6e56cf',
    };
    return (
      <SmartColourPanel
        {...gesture}
        value={shown[role]}
        target={TEXT_TARGET[role]}
        roles={textRolesFor(text, role)}
        role={role}
        onRole={(next) =>
          openColourControl({ ...request, role: next as TextColourRole, label: TEXT_ROLE_TITLE[next as TextColourRole] })
        }
        onPick={(hex, picked) => {
          const patch: Partial<TextElement> = {
            [field]: hex,
            // Only the text's own ink and its highlight are theme fields. A stroke, an effect colour, a shadow and
            // a border are effects, not the document's palette, and the scheme leaves them alone.
            ...(TEXT_THEME_FIELD[role] ? themeOf(TEXT_THEME_FIELD[role], picked) : {}),
          } as Partial<TextElement>;
          // A stroke colour on text with no stroke would change nothing visible, so it brings a width. But if an
          // effect is already painting one (Outline paints 3 px with no `textStrokeWidth` at all), the pick must
          // keep that width — `!text.textStrokeWidth` alone thinned a 3 px outline to 2 px on the first colour.
          if (role === 'stroke' && painted.strokeWidth <= 0) patch.textStrokeWidth = 2;
          // The same for a border: a colour on a box with no border is a border you cannot see.
          if (role === 'border') patch.borderWidth = text.borderWidth || 1;
          updateElement(text.id, patch);
        }}
        // Every text colour is a single colour — a letter is drawn in one, however the box around it is filled — so
        // the strip offers six moods and no Gradients pill. The two colours that *are* document ink clear their
        // link here as well, which is what makes a curated red stay red through a scheme switch.
        collections={curated({
          paint: { fillColor: shown.fill },
          surface: pagePaper,
          solid: (hex) =>
            ({
              [field]: hex,
              ...(role === 'stroke' && painted.strokeWidth <= 0 ? { textStrokeWidth: 2 } : {}),
              ...(role === 'border' ? { borderWidth: text.borderWidth || 1 } : {}),
            }) as Record<string, unknown>,
          write: (patch) =>
            updateElement(text.id, {
              ...(patch as Partial<TextElement>),
              themeLinks: dropLink(text.themeLinks, [TEXT_THEME_FIELD[role]]),
            }),
        })}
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
        {...gesture}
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
      onPick={(hex, picked) =>
        updateElement(
          element.id,
          isShape
            ? ({ [field]: hex, ...themeOf(field as ThemeField, picked) } as Partial<PublisherElement>)
            : // A picture's BorderArt frame is artwork, like a sticker's rim: never linked.
              ({ borderColor: hex } as Partial<PublisherElement>)
        )
      }
      /*
       * The strip, wired for whichever role the panel is open on.
       *
       * A shape's fill and pattern ground are the two that can be gradients, and the fill is reached two ways — the
       * Fill tab and the End tab — so a gradient pressed on either paints the whole fill and puts the far end where
       * the panel is pointed. A solid pressed on either takes the fill back out of gradient mode, so "gradient,
       * then flat" is one press and not a gradient with a colour hidden behind it.
       */
      collections={
        isShape
          ? curated({
              paint: paintOf(request, activePage, shape as unknown as Record<string, unknown>),
              surface: pagePaper,
              solid: (hex) => shapeSolidPatch(request, hex) ?? { [field]: hex },
              write: elementWrite(shape, [
                field as ThemeField,
                ...(request.role === 'fill' || request.role === 'gradientEnd' ? (['gradientColor2'] as ThemeField[]) : []),
                ...(request.role === 'patternGround' || request.role === 'patternGround2'
                  ? (['patternBgColor', 'patternBgColor2'] as ThemeField[])
                  : []),
              ]),
            })
          : undefined
      }
    />
  );
};
