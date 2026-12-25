import React, { useEffect, useMemo, useRef, useState } from 'react';
import { caretRangeAt, takeCaretPoint } from '../../utils/textCaret';
import QRCode from 'qrcode';
import {
  PublisherElement,
  TextElement,
  ShapeElement,
  ImageElement,
  TableElement,
  AccentElement,
  LineElement,
  QRElement,
} from '../../types/publisher';
import { Scissors, Quote, Award, QrCode, ImagePlus, Upload } from 'lucide-react';
import { buildWavyRectPath } from '../../utils/shapePaths';
import { buildShapePatternDataUri } from '../../utils/patternGenerator';
import { PATTERN_CATALOG } from '../../utils/patternGenerator';
import {
  buildFontString,
  curveGlyphBox,
  layoutText,
  lineGlyphBoxes,
  runBaseline,
  verticalOffset,
} from '../../utils/textLayout';
import type { GlyphBox } from '../../utils/textLayout';
import { buildTextEffectPainter } from '../../utils/textEffects';
import {
  flipsWholeElement,
  imageBoxStyle,
  imageContentRect,
  imageFit,
  imageMaskClip,
  maskOutlinePath,
} from '../../utils/imageFrame';
import {
  cornerCssRadius,
  cornerNeedsPath,
  cornerPath,
  cornerShapeOf,
  imageCornerShape,
} from '../../utils/cornerShape';
import {
  STICKER_SHEEN_ANGLE,
  isStickerImage,
  mirroredGradientAngle,
  stickerPaint,
  stickerShadowDrop,
} from '../../utils/stickerStyle';
import {
  placeholderInk,
  placeholderOpening,
  ratioLabel,
} from '../../utils/placeholderCatalog';
import {
  glintStarPath,
  resolveWordArtBackdrop,
  resolveWordArtPaint,
  unionBackdropBox,
  wordArtOutlineStrokeCss,
  wordArtBackdropLayers,
  wordArtCss,
  wordArtFaceGradientCss,
  wordArtGlints,
  wordArtTextureDataUri,
} from '../../utils/wordArt';
import type { WordArtGradient } from '../../utils/wordArt';
import { WordArtPlate } from '../common/WordArtPlate';
import { useImageAspect } from '../../hooks/useImageAspect';
import { useFontsReady } from '../../hooks/useFontsReady';
import { cssFontFamily } from '../../utils/textLayout';
import { elementClipPath } from '../../utils/shapeClip';
import { assetFor, type AssetVariant } from '../../utils/assetThumb';
import {
  buildImageCssFilter,
  hasPixelPass,
  isPixelEffectPreset,
  LINE_DETAIL_DEFAULT,
  LINE_STRENGTH_DEFAULT,
} from '../../utils/pictureEffects';
import { getStylizedDataUrl, PREVIEW_MAX_SIDE } from '../../utils/lineArtFilter';

interface ElementRendererProps {
  element: PublisherElement;
  isSelected: boolean;
  isEditing?: boolean;
  /** Image is being repositioned inside its frame: the crop is lifted. */
  isPhotoEditing?: boolean;
  isDropTarget?: boolean;
  pageNumber?: number;
  totalPages?: number;
  onTextChange?: (newText: string) => void;
  /** End the canvas edit session when the contentEditable loses focus. */
  onTextEditEnd?: () => void;
  onTableCellChange?: (row: number, col: number, value: string) => void;
  onImageReplace?: (src: string, name?: string) => void;
  /** Which rendition of a template's artwork to paint. Previews draw pages at a few hundred
   *  pixels and take the small WebP; the canvas and the PDF exporter take the original. */
  assetVariant?: AssetVariant;
}

export const ElementRenderer: React.FC<ElementRendererProps> = React.memo(
  ({
    element,
    isSelected,
    isEditing = false,
    isPhotoEditing = false,
    isDropTarget = false,
    pageNumber = 1,
    totalPages = 1,
    onTextChange,
    onTextEditEnd,
    onTableCellChange,
    onImageReplace,
    assetVariant = 'full',
  }) => {
  const renderInner = () => {
    switch (element.type) {
      case 'text':
        return (
          <TextRenderer
            element={element}
            isSelected={isSelected}
            isEditing={isEditing}
            pageNumber={pageNumber}
            totalPages={totalPages}
            onTextChange={onTextChange}
            onTextEditEnd={onTextEditEnd}
          />
        );
      case 'shape':
        return <ShapeRenderer element={element} />;
      case 'image':
        return (
          <ImageRenderer
            element={element}
            isPhotoEditing={isPhotoEditing}
            isDropTarget={isDropTarget}
            onImageReplace={onImageReplace}
            assetVariant={assetVariant}
          />
        );
      case 'table':
        return (
          <TableRenderer
            element={element}
            isSelected={isSelected}
            onTableCellChange={onTableCellChange}
          />
        );
      case 'accent':
        return <AccentRenderer element={element} />;
      case 'line':
        return <LineRenderer element={element} />;
      case 'qr':
        return <QRRenderer element={element} />;
      default:
        return null;
    }
  };

  // An image turns its own picture (below, on the <img>), so its frame, shadow and caption strip stay put. Turning the
  // whole element here as well would turn the picture twice, which is not at all.
  const wholeFlip = flipsWholeElement(element);
  const scaleX = wholeFlip && element.flipH ? -1 : 1;
  const scaleY = wholeFlip && element.flipV ? -1 : 1;

  // Images and shapes clip themselves; everything else is framed here so the
  // clip means the same thing whatever is inside it.
  const outerClip =
    element.type !== 'image' && element.type !== 'shape' ? elementClipPath(element) : undefined;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        transform: scaleX !== 1 || scaleY !== 1 ? `scale(${scaleX}, ${scaleY})` : undefined,
        mixBlendMode: element.blendMode || 'normal',
        clipPath: outerClip ? `path("${outerClip}")` : undefined,
        WebkitClipPath: outerClip ? `path("${outerClip}")` : undefined,
      }}
    >
      {renderInner()}
    </div>
  );
  },
  (prev, next) =>
    prev.element === next.element &&
    prev.isSelected === next.isSelected &&
    prev.isEditing === next.isEditing &&
    prev.isPhotoEditing === next.isPhotoEditing &&
    prev.onTextEditEnd === next.onTextEditEnd &&
    prev.pageNumber === next.pageNumber &&
    prev.totalPages === next.totalPages
);

/**
 * The painted part of a WordArt preset is not text, so it must stay on the canvas while the words
 * are being edited. View and edit mode share this renderer: putting the graphic directly in the
 * formatted view made entering the contentEditable branch erase it until the next blur.
 */
const WordArtBackdrops: React.FC<{
  element: TextElement;
  boxes: GlyphBox[];
}> = React.memo(({ element, boxes }) => {
  // The plate belongs to the preset — `resolveWordArtBackdrop` returns nothing for a style that never
  // had one — and the box may recolour it, resize it or hide it.
  const plates = useMemo(() => {
    const plate = resolveWordArtBackdrop(element);
    if (!plate) return null;
    // `block` scope is one banner around the whole headline: a two-line title, one plate.
    const painted =
      element.wordArtConfig?.backdropScope === 'block' && boxes.length > 1
        ? [unionBackdropBox(boxes)]
        : boxes;
    return painted
      .map((box, index) => {
        const backdrop = wordArtBackdropLayers(plate, box, element.fontSize);
        if (!backdrop) return null;
        return { backdrop, index };
      })
      .filter((entry): entry is { backdrop: NonNullable<ReturnType<typeof wordArtBackdropLayers>>; index: number } => entry !== null);
  }, [element, boxes]);
  if (!plates || plates.length === 0) return null;
  return (
    <>
      {plates.map(({ backdrop, index }) => {
        const { box: padded } = backdrop;
        return (
          <WordArtPlate
            key={`wa-backdrop-${index}`}
            plate={backdrop}
            uid={`${element.id}-${index}`}
            marker={element.id}
            style={{
              left: padded.x,
              top: padded.y,
              width: padded.width,
              height: padded.height,
            }}
          />
        );
      })}
    </>
  );
});

const TextRenderer: React.FC<{
  element: TextElement;
  isSelected: boolean;
  isEditing: boolean;
  pageNumber: number;
  totalPages: number;
  onTextChange?: (t: string) => void;
  onTextEditEnd?: () => void;
}> = ({ element, isEditing, pageNumber, totalPages, onTextChange, onTextEditEnd }) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);

  const resolvedText = useMemo(() => {
    if (isEditing) return element.text;
    return element.text
      .replace(/{{PageNumber}}/gi, String(pageNumber))
      .replace(/{{TotalPages}}/gi, String(totalPages));
  }, [element.text, isEditing, pageNumber, totalPages]);

  const layoutElement = useMemo(
    () => (resolvedText === element.text ? element : { ...element, text: resolvedText }),
    [element, resolvedText]
  );

  // Measurements taken before the webfont arrives are measurements of the fallback, and a cached
  // one does not heal by itself: the glyphs repaint in the real face and the line that was fitted to
  // Helvetica is now wider than its box. Re-laying out whenever the document's fonts settle is what
  // keeps a Baloo name from sitting shifted right and clipped in the gallery.
  const fontsReady = useFontsReady();
  // A style can carry an arc (0.15 = a gentle smile); the element's own Curve control still wins,
  // and a style's arc only applies while the type is one line — `layoutText` resolves all of that
  // through `resolveTextCurve`, so there is nothing to pre-compute here.
  // `layoutText` measures the document's fonts, and the tick is the only handle on them — the rule
  // cannot see through the call, so it reads the dependency as redundant when it is the point.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const layout = useMemo(() => layoutText(layoutElement), [layoutElement, fontsReady]);
  const offset = useMemo(() => verticalOffset(layout, layoutElement), [layout, layoutElement]);

  // Keyboard input is captured on every keystroke so nothing is lost if the
  // box is deselected (or unmounted) without ever firing blur.
  const pendingTextRef = useRef<string | null>(null);
  const commitRef = useRef(onTextChange);
  commitRef.current = onTextChange;

  const flushPendingText = () => {
    const pending = pendingTextRef.current;
    pendingTextRef.current = null;
    if (pending !== null && commitRef.current) commitRef.current(pending);
  };

  // Entering edit mode: seed the DOM, focus it and drop the caret at the end so
  // the very first keystroke lands in the box.
  useEffect(() => {
    if (!isEditing) return;
    const editor = editorRef.current;
    if (!editor) return;

    editor.innerText = element.text;
    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });
      // If a click opened this box, the caret belongs where the click was — the browser's own caret
      // was thrown away when the editable node appeared. Otherwise: the end, as before.
      const asked = takeCaretPoint(element.id);
      const askedRange = asked ? caretRangeAt(asked.x, asked.y) : null;
      const caret =
        askedRange && editor.contains(askedRange.startContainer) ? askedRange : document.createRange();
      if (caret !== askedRange) {
        caret.selectNodeContents(editor);
        caret.collapse(false);
      }
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(caret);
    }

    return () => flushPendingText();
  }, [isEditing, element.id]);

  // A contentEditable session writes a raw text node into the box. When we go
  // back to the formatted view React mounts the line spans but does not know
  // about that node, so it would render the text twice. Scrub it.
  useEffect(() => {
    if (isEditing) return;
    const node = viewRef.current;
    if (!node) return;
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === 3) child.remove();
    });
  }, [isEditing, element.id, element.text]);

  const maxBoxRadius = Math.min(element.width, element.height) / 2;
  const clampedBoxRadius = element.borderRadius ? Math.min(element.borderRadius, maxBoxRadius) : 0;
  const hasBoxGradient =
    element.boxFillType === 'linear-gradient' &&
    Boolean(element.backgroundColor) &&
    element.backgroundColor !== 'transparent' &&
    Boolean(element.boxGradientColor2);
  const boxShadowCss = element.boxShadow
    ? (element.boxShadowBlur ?? 0) === 0
      ? `3px 4px 0px ${element.boxShadowColor || 'rgba(15, 23, 42, 0.2)'}`
      : `0 6px ${element.boxShadowBlur ?? 18}px ${element.boxShadowColor || 'rgba(15, 23, 42, 0.14)'}`
    : element.boxGlow
      ? `0 0 ${element.boxGlowSize ?? 12}px ${element.boxGlowColor || '#38bdf8'}`
      : undefined;

  const boxStyle: React.CSSProperties = {
    backgroundColor: hasBoxGradient ? undefined : element.backgroundColor || 'transparent',
    backgroundImage: hasBoxGradient
      ? `linear-gradient(${element.boxGradientAngle ?? 135}deg, ${element.backgroundColor}, ${element.boxGradientColor2})`
      : undefined,
    border: element.borderWidth && element.borderStyle !== 'none'
      ? `${element.borderWidth}px ${element.borderStyle || 'solid'} ${element.borderColor || '#000'}`
      : 'none',
    borderRadius: clampedBoxRadius ? `${clampedBoxRadius}px` : undefined,
    boxShadow: boxShadowCss,
    boxSizing: 'border-box',
    overflow: element.isWordArt ? 'visible' : 'hidden',
    outline: 'none',
  };

  // WordArt is painted from the same spec the exporter uses; the CSS classes
  // are only for the gallery previews. The paint is *resolved*: the preset with this box's own
  // overrides folded in (`wordArtConfig`), so Fill & Stroke, 3D & Shadow and the curve controls reach
  // the canvas without the element ever leaving its style.
  // Resolved once per element, not once per render: a drag re-renders the page every animation frame,
  // and folding a preset's overrides into a paint is string work nobody should pay for sixty times a
  // second. The result depends only on the element.
  const waPaint = useMemo(() => resolveWordArtPaint(element), [element]);
  const waCss = useMemo(
    () => wordArtCss(element.isWordArt ? element.wordArtStyle : undefined, waPaint),
    [element.isWordArt, element.wordArtStyle, waPaint]
  );
  // WordArt layers are a drop-shadow chain: `text-shadow` would bleed through
  // the clipped gradient fill and turn the metal muddy.
  const waFilter = waCss.filter;
  const waStroke = waCss.webkitTextStroke
    ? { WebkitTextStroke: waCss.webkitTextStroke, paintOrder: waCss.paintOrder }
    : {};

  const hasBoxPaint =
    (!!element.backgroundColor && element.backgroundColor !== 'transparent') ||
    (!!element.borderWidth && element.borderStyle !== 'none');

  // One box per line: the gradient, the sparkles and the painted backdrop are clipped/placed by
  // it. Before the font has been measured the list can come back empty — falling back to the whole
  // element keeps the first paint (and any headless render) from reading an undefined box.
  const measuredBoxes: GlyphBox[] = layout.curve
    ? [curveGlyphBox(layout.curve, offset) ?? { x: 0, y: offset, width: element.width, height: element.height }]
    : lineGlyphBoxes(layout, offset);
  const boxes: GlyphBox[] = measuredBoxes.length
    ? measuredBoxes
    : [{ x: 0, y: 0, width: element.width, height: element.height }];

  if (isEditing) {
    return (
      <div
        key="text-edit"
        style={{
          ...boxStyle,
          width: '100%',
          height: '100%',
          position: 'relative',
        }}
      >
        <WordArtBackdrops element={element} boxes={boxes} />
        <div
          ref={editorRef}
          style={{
          width: '100%',
          height: '100%',
          padding: `${element.paddingTop ?? element.padding}px ${element.paddingRight ?? element.padding}px ${element.paddingBottom ?? element.padding}px ${element.paddingLeft ?? element.padding}px`,
          position: 'relative',
          zIndex: 1,
          color: waCss.color ?? element.color,
          fontFamily: cssFontFamily(element.fontFamily),
          // Paint at the fitted size so typing inside a shrunk box does not jump.
          fontSize: `${layout.fontSize}px`,
          fontWeight: (waCss.fontWeight ?? element.fontWeight) as React.CSSProperties['fontWeight'],
          ...(waCss.backgroundImage
            ? {
                backgroundImage: waCss.backgroundImage,
                WebkitBackgroundClip: 'text' as const,
                backgroundClip: 'text' as const,
                WebkitTextFillColor: 'transparent',
              }
            : {}),
          ...waStroke,
          // A drop shadow on the editable box would also outline its fill and
          // border, so only paint the stack when the box itself is bare.
          ...(waFilter && !hasBoxPaint ? { filter: waFilter } : {}),
          fontStyle: waCss.fontStyle ?? element.fontStyle,
          textDecoration: element.textDecoration,
          textTransform: element.textTransform || 'none',
          fontVariant: element.fontVariant || 'normal',
          letterSpacing: element.letterSpacing ? `${element.letterSpacing}px` : undefined,
          wordSpacing: element.wordSpacing ? `${element.wordSpacing}px` : undefined,
          textIndent: element.textIndent ? `${element.textIndent}px` : undefined,
          textAlign: element.textAlign,
          lineHeight: element.lineHeight,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          overflow: 'hidden',
          cursor: 'text',
          display: 'flex',
          flexDirection: 'column',
          justifyContent:
            element.verticalAlign === 'middle'
              ? 'center'
              : element.verticalAlign === 'bottom'
              ? 'flex-end'
              : 'flex-start',
        }}
        contentEditable
        suppressContentEditableWarning
        spellCheck
        role="textbox"
        tabIndex={0}
        onInput={(e) => {
          pendingTextRef.current = e.currentTarget.innerText;
          // Keep the model in step while typing so thumbnails, counters and the
          // inspector stay live; the DOM is never re-seeded while focused.
          onTextChange?.(e.currentTarget.innerText);
          pendingTextRef.current = null;
        }}
        onBlur={(e) => {
          const next = e.currentTarget.innerText;
          pendingTextRef.current = null;
          if (onTextChange && next !== element.text) onTextChange(next);
          // Blurring ends the edit session as well as committing the text. Without this,
          // Escape or a toolbar click leaves editingTextId latched and the object ignores
          // the next click/drag as though it were still being edited.
          onTextEditEnd?.();
        }}
        onKeyDown={(e) => {
          // Keep typing inside the box: no global shortcuts, Escape leaves edit mode.
          e.stopPropagation();
          if (e.key === 'Escape') {
            e.preventDefault();
            (e.currentTarget as HTMLDivElement).blur();
          }
        }}
          onMouseDown={(e) => e.stopPropagation()}
        />
      </div>
    );
  }

  const paint = buildTextEffectPainter(element);

  // The face's ramp as data rather than as `waCss.backgroundImage`: every letter is painted from its own
  // background box, so the ramp has to be placed (and sized) per glyph box — see `gradientStyle`.
  const faceGradient: WordArtGradient | undefined =
    waPaint?.gradient ??
    (paint.gradient || element.textFillType === 'gradient'
      ? {
          angle: paint.gradient?.angle ?? element.textGradientAngle ?? 90,
          stops: [
            { offset: 0, color: paint.gradient?.from ?? element.color },
            { offset: 1, color: paint.gradient?.to ?? element.textGradientColor2 ?? '#6e56cf' },
          ],
        }
      : undefined);

  /**
   * The second keyline of a bubble-sign style. One `-webkit-text-stroke` per span, so the dark ring
   * is a silhouette *under* the letters: a copy of the glyphs stroked wide enough to clear the white
   * rim, filled in the same dark ink, then covered by the real glyphs. The rim's outer edge sits at
   * `strokeWidth`, so the keyline clears it by exactly its own width.
   */
  // Rim + ring, in em, from the same helper the stylesheet and the canvas painter use: the
  // silhouette has to clear the whole rim or the dark keyline is hidden under it, and both have to
  // grow with the type.
  const outlineKeyline = wordArtOutlineStrokeCss(element.wordArtStyle, waPaint);

  /**
   * The keyline and the rim are drawn as SVG, not as `-webkit-text-stroke`.
   *
   * `-webkit-text-stroke` joins glyph corners with a *miter* and there is no CSS property to round
   * it, so a thick rim grows a spike off every sharp point — the top of the N in the coral sticker
   * was a hairline dagger, and the A of the bubble sign had one too. SVG `stroke-linejoin` is
   * geometry, so it actually rounds; the canvas painter has always set `ctx.lineJoin = 'round'`,
   * and this is the DOM catching up with the exporter. Only the silhouettes move to SVG — the
   * gradient face stays DOM text, which is what `wordArtCss` is written for.
   */
  const strokeLayers: {
    key: string;
    color: string;
    stroke: string;
    dxEm?: number;
    dyEm?: number;
    opacity?: number;
    hollow?: boolean;
  }[] = [];
  if (waCss.ghostOffset) {
    const g = waCss.ghostOffset;
    const strokeEm = `${Math.round((g.width / 72) * 1000) / 1000}em`;
    strokeLayers.push({
      key: 'ghost',
      color: g.color,
      stroke: `${strokeEm} ${g.color}`,
      dxEm: g.dxEm,
      dyEm: g.dyEm,
      opacity: g.opacity,
      hollow: true,
    });
  }
  if (waCss.outline && outlineKeyline) {
    strokeLayers.push({ key: 'outline', color: waCss.outline.color, stroke: outlineKeyline });
  }
  if (waCss.rimStroke) {
    strokeLayers.push({ key: 'rim', color: waCss.rimStroke.color, stroke: waCss.rimStroke.css });
  }

  /**
   * The stroke the *face* carries itself, for the styles whose rim is thin enough to stay on the
   * letters. A rim too fat for that (`waCss.rimStroke` — see `rimNeedsOwnLayer`) is a silhouette
   * layer instead, because Chromium and WebKit paint `-webkit-text-stroke` over a
   * `background-clip: text` gradient and the face would be swallowed.
   */
  const strokeStyle: React.CSSProperties = waCss.rimStroke
    ? {}
    : waCss.webkitTextStroke
      ? { WebkitTextStroke: waCss.webkitTextStroke, paintOrder: waCss.paintOrder }
      : paint.strokeWidth
        ? { WebkitTextStroke: `${paint.strokeWidth}px ${paint.strokeColor}`, paintOrder: 'stroke fill' }
        : {};

  // First entry in a text-shadow list sits on top — effects were painted above
  // the WordArt stack in the exporter, so they come first here too.
  const glyphShadow = paint.cssShadow || undefined;

  const baseColor = waCss.color ?? (paint.fillTransparent ? 'transparent' : element.color);
  // Sparkles are shared geometry: the exporter draws the same stars from the
  // same per-line boxes.
  const glints = element.isWordArt
    ? boxes.flatMap((box) =>
        wordArtGlints(element.wordArtStyle, box.width, box.height).map((glint) => ({
          ...glint,
          x: box.x + glint.x,
          y: box.y + glint.y,
        }))
      )
    : [];

  /**
   * One ramp across the whole word, seen through each letter's own background box.
   *
   * The image is `box` — the line, or the whole arc — plus a bleed on every side in which the end
   * colours carry on, so a swash or a descender that leans out of the box is still inked. It is sized
   * in pixels: a `100% 100%` image is only as big as the letter it is on, and offsetting that by the
   * letter's place in the word pushed it clean out of the letter, which left curved type with a rim
   * and no face.
   *
   * `dx`/`dy` place the box's corner in the span: from the span's own corner, or — `centred`, for a
   * curved glyph, whose span is centred on its point — from the span's centre.
   */
  const gradientStyle = (
    box: { width: number; height: number },
    dx: number,
    dy: number,
    centred = false
  ): React.CSSProperties => {
    if (!faceGradient) return {};
    const bleed = layout.fontSize * 2;
    const place = (inset: number) => {
      // `50%` centres the image on the span whatever the span measures; the rest is centre to centre.
      const at = (offsetPx: number, size: number) =>
        centred ? `calc(50% + ${offsetPx + size / 2}px)` : `${offsetPx - inset}px`;
      return `${at(dx, box.width)} ${at(dy, box.height)}`;
    };
    const size = (inset: number) => `${box.width + inset * 2}px ${box.height + inset * 2}px`;
    const face = wordArtFaceGradientCss(faceGradient, box.width, box.height, bleed);
    const texture = waPaint?.texture;
    return {
      backgroundImage: texture ? `url("${wordArtTextureDataUri(texture)}"), ${face}` : face,
      backgroundRepeat: texture ? 'repeat, no-repeat' : 'no-repeat',
      backgroundSize: texture ? `${size(0)}, ${size(bleed)}` : size(bleed),
      backgroundPosition: texture ? `${place(0)}, ${place(bleed)}` : place(bleed),
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
      color: 'transparent',
    };
  };

  /**
   * A WordArt run is given a little horizontal padding so its own background box is wider than its
   * letters. `-webkit-background-clip: text` paints the gradient inside the *border box*, so a
   * script swash or an italic overhang that leaves that box loses its fill and reads as a slice
   * through the last letter — the R in Bangers italic, the tail of Pacifico. A negative margin of
   * the same size puts the box back exactly where it was, so the glyphs do not move.
   */
  const RUN_PAD_EM = 0.2;
  /** The same room above and below: script ascenders and descenders leave a one-line box too. */
  const RUN_PAD_BLOCK_EM = 0.5;
  const padsBlock = element.isWordArt && Boolean(faceGradient);

  /**
   * The face — and the glitch slices, which are copies of it. The keyline and the rim are not
   * rendered here: they are SVG stroke layers (`renderStrokedLayer`), because a text stroke cannot
   * round its joins.
   */
  const renderGlyphs = (color: string, prefix: string, withEffects: boolean) => {
    if (layout.curve) {
      return layout.curve.chars.map((char, index) =>
        char.text.trim() ? (
          <span
            key={`${prefix}-c${index}`}
            style={{
              position: 'absolute',
              left: char.x,
              top: offset + char.y,
              transform: `translate(-50%, -50%) rotate(${char.angle}deg)`,
              fontSize: `${char.fontSize}px`,
              lineHeight: 1,
              whiteSpace: 'pre',
              color,
              // Padding only, no negative margin: this span is centred by `translate(-50%)`, which
              // would move by the padding and put the glyph off its own rim.
              ...(element.isWordArt
                ? {
                    paddingInline: `${RUN_PAD_EM}em`,
                    paddingBlock: padsBlock ? `${RUN_PAD_BLOCK_EM}em` : undefined,
                  }
                : {}),
              ...(withEffects
                ? gradientStyle(boxes[0], boxes[0].x - char.x, boxes[0].y - (offset + char.y), true)
                : {}),
              ...(withEffects ? strokeStyle : {}),
              textShadow: withEffects ? glyphShadow : undefined,
            }}
          >
            {char.text}
          </span>
        ) : null
      );
    }

    return layout.lines.map((line, lineIndex) =>
      line.runs.map((run, runIndex) => {
        if (!run.text) return null;
        const isSpace = run.kind === 'space';
        const runPad = element.isWordArt && !isSpace ? RUN_PAD_EM * run.fontSize : 0;
        const runPadBlock = padsBlock && !isSpace ? RUN_PAD_BLOCK_EM * run.fontSize : 0;
        const lineBox = boxes[lineIndex] ?? boxes[0];
        const highlight =
          withEffects && element.highlightColor && run.kind !== 'marker'
            ? element.highlightColor
            : undefined;
        return (
          <span
            key={`${prefix}-${lineIndex}-${runIndex}`}
            style={{
              position: 'absolute',
              left: run.x,
              // Taller by the same amount both ways: the type is centred in this box, so it stays put.
              // The box is the *line* box: `line.textTop` is the em-box top — it already carries the
              // half-leading — so centring in [textTop, line.height] would apply the half-leading a
              // second time and drop every run (lineHeight - fontSize) px too low. The plate below is
              // authored from `textTop`, so the letters slid down out of their own backdrop: a band of
              // empty wood above them and almost none under the baseline.
              top: offset + line.y + run.baselineShift - runPadBlock,
              height: line.height + runPadBlock * 2,
              display: 'inline-flex',
              alignItems: 'center',
              fontSize: `${run.fontSize}px`,
              lineHeight: 1,
              letterSpacing: element.letterSpacing ? `${element.letterSpacing}px` : undefined,
              wordSpacing: element.wordSpacing ? `${element.wordSpacing}px` : undefined,
              color: isSpace ? 'transparent' : color,
              // Room for the overhang, pulled back by the same amount: the box grows, the glyphs
              // stay on their measured x, and the gradient's origin is corrected in `gradientStyle`.
              ...(runPad
                ? { paddingInline: `${RUN_PAD_EM}em`, marginInline: `-${RUN_PAD_EM}em` }
                : {}),
              ...(withEffects && !isSpace
                ? gradientStyle(
                    // The glyph box, not the line box: the canvas ramps over `lineGlyphBoxes`, and a
                    // ramp spanning `line.height` stretched the stops past the letters.
                    { width: lineBox.width, height: lineBox.height },
                    lineBox.x - run.x + runPad,
                    // The span now starts at the line top, so walk back down to the glyph box's own
                    // top — giving back the half-leading and any baseline shift on the way.
                    lineBox.y - (offset + line.y + run.baselineShift) + runPadBlock
                  )
                : {}),
              ...(withEffects ? strokeStyle : {}),
              textShadow: withEffects ? glyphShadow : undefined,
              backgroundColor: highlight,
              textDecoration: element.textDecoration,
              width: isSpace ? run.width : undefined,
              // Nothing is clipped here any more: a run's box is one line tall and the type leans
              // out of it, and the element's own frame (the `viewRef` box) is the thing that keeps
              // plain text off the page. A space still clips its fixed width.
              overflow: isSpace ? 'hidden' : undefined,
              whiteSpace: 'pre',
            }}
          >
            {run.kind === 'leader' ? leaderDom(run, element) : run.text}
          </span>
        );
      })
    );
  };

  /**
   * One stroked layer — the dark keyline, the white rim — as SVG `<text>`.
   *
   * The em width is the stylesheet's and the canvas painter's (`"0.167em #ffffff"`), turned into px
   * at this run's own type size — exactly what that em resolves to on a text stroke.
   * Font family, weight, slant, kerning and ligatures are inherited from the `viewRef` box, so the
   * only thing set here is the size the run is painted at.
   *
   * Baselines come from `runBaseline`, which asks the font for the metrics CSS lays the run's flex
   * box out with — otherwise the silhouette would sit a few pixels off its own letters and the rim
   * would be fat on one side and thin on the other.
   */
  const renderStrokedLayer = (layer: {
    key: string;
    color: string;
    stroke: string;
    dxEm?: number;
    dyEm?: number;
    opacity?: number;
    hollow?: boolean;
  }) => {
    const [widthPart, ...colorParts] = layer.stroke.trim().split(' ');
    const widthEm = Number.parseFloat(widthPart) || 0;
    const strokeColor = colorParts.join(' ') || layer.color;
    const common = {
      fill: layer.hollow ? 'none' : layer.color,
      stroke: strokeColor,
      strokeLinejoin: 'round' as const,
      strokeLinecap: 'round' as const,
      strokeMiterlimit: 2,
      paintOrder: 'stroke fill' as const,
    };
    // Exactly the properties the face's run spans carry, so the silhouette is the same shape: font
    // family, weight, slant, kerning and ligatures are inherited from `viewRef`, and `wordSpacing`
    // is deliberately absent because the run spans do not set it either.
    const textStyle = (size: number): React.CSSProperties => ({
      fontSize: `${size}px`,
      letterSpacing: element.letterSpacing ? `${element.letterSpacing}px` : undefined,
      whiteSpace: 'pre',
    });
    const glyphs = layout.curve
      ? layout.curve.chars.map((char, index) =>
          char.text.trim() ? (
            <text
              key={`${layer.key}-c${index}`}
              x={char.x}
              // The span is centred on the glyph, so the baseline is the glyph centre plus the
              // half-leading the flex box adds — the em box is centred, not top-aligned.
              y={
                offset +
                char.y +
                runBaseline(buildFontString(element, char.fontSize), char.fontSize) -
                char.fontSize / 2
              }
              textAnchor="middle"
              transform={`rotate(${char.angle} ${char.x} ${offset + char.y})`}
              strokeWidth={widthEm * char.fontSize}
              style={textStyle(char.fontSize)}
              {...common}
            >
              {char.text}
            </text>
          ) : null
        )
      : layout.lines.map((line, lineIndex) =>
          line.runs.map((run, runIndex) => {
            if (!run.text || run.kind === 'space') return null;
            return (
              <text
                key={`${layer.key}-${lineIndex}-${runIndex}`}
                x={run.x}
                y={
                  offset +
                  line.textTop +
                  run.baselineShift +
                  // Anchored at `textTop` (the em-box top), so the default `lineHeight === size`:
                  // passing the line's height here would add the half-leading the anchor already
                  // carries, and the keyline would hang below the fill it outlines.
                  runBaseline(buildFontString(element, run.fontSize), run.fontSize)
                }
                strokeWidth={widthEm * run.fontSize}
                style={textStyle(run.fontSize)}
                {...common}
              >
                {run.text}
              </text>
            );
          })
        );

    return (
      <svg
        key={`wa-${layer.key}`}
        aria-hidden="true"
        viewBox={`0 0 ${element.width} ${element.height}`}
        width={element.width}
        height={element.height}
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'visible',
          pointerEvents: 'none',
          opacity: layer.opacity,
          transform:
            layer.dxEm || layer.dyEm
              ? `translate(${(layer.dxEm ?? 0) * layout.fontSize}px, ${(layer.dyEm ?? 0) * layout.fontSize}px)`
              : undefined,
        }}
      >
        {glyphs}
      </svg>
    );
  };

  // A painted highlight has to run past the glyphs to look like paint, and past the element box
  // too. The type itself must still be clipped (a run that overflows the box cannot bleed onto the
  // page), so the swipes sit on the unclipped outer box and the glyphs keep a clipped inner one.
  // Same coordinates, same paths as the exporter — only the clipping differs from before.
  return (
    <div
      key="text-view"
      style={{
        ...boxStyle,
        width: '100%',
        height: '100%',
        position: 'relative',
      }}
    >
      <WordArtBackdrops element={element} boxes={boxes} />

      <div
        ref={viewRef}
        style={{
          position: 'absolute',
          inset: 0,
          // A WordArt rim, keyline, cast shadow and arch all paint outside the glyphs — and the box
          // is the box. Clipping a sticker border at the frame is the one thing that makes a style
          // look broken rather than placed, so word art is allowed out; plain text still cannot
          // bleed onto the page.
          overflow: element.isWordArt ? 'visible' : 'hidden',
          fontFamily: cssFontFamily(element.fontFamily),
          fontWeight: (waCss.fontWeight ?? element.fontWeight) as React.CSSProperties['fontWeight'],
          // style-level italic (synthwave, liquid metal) slants the type too
          fontStyle: waCss.fontStyle ?? element.fontStyle,
          fontKerning: element.kerning === false ? 'none' : 'normal',
          fontVariantLigatures: element.ligatures ? 'common-ligatures' : 'none',
          fontVariant: element.fontVariant === 'small-caps' ? 'small-caps' : undefined,
          userSelect: 'none',
        }}
      >
      {layout.dropCap && (
        <span
          style={{
            position: 'absolute',
            left: layout.dropCap.x,
            top: offset + layout.dropCap.y,
            fontSize: `${layout.dropCap.size}px`,
            lineHeight: 1,
            fontWeight: 'bold',
            fontFamily: cssFontFamily(element.fontFamily),
            color: baseColor,
            whiteSpace: 'pre',
            ...strokeStyle,
            textShadow: paint.cssShadow || undefined,
            // The cap wears its own face, never an inherited one: a gradient style's letters are painted
            // per box from `faceGradient`, and the cap sits outside those spans — in `baseColor` it would
            // come out flat (or transparent) while the line behind it wears the preset's ramp. The canvas
            // painter has always filled the cap with the same `fillStyle` as the run, so this is parity.
            ...(faceGradient && !paint.fillTransparent
              ? gradientStyle(
                  boxes[0],
                  boxes[0].x - layout.dropCap.x,
                  boxes[0].y - (offset + layout.dropCap.y)
                )
              : {}),
          }}
        >
          {layout.dropCap.char}
        </span>
      )}

      {/*
        One filter over the whole sign — silhouette *and* face — not one over the face alone.

        A `drop-shadow` filter paints its copies behind the element it is applied to, so with the
        filter on the face layer the cast shadow and the extrusion copies went down *over* the dark
        keyline the layer below had just drawn: the sign lost its outer line wherever the shadow
        crossed it. Wrapping both layers puts the shadows behind the keyline, where the canvas
        painter has always drawn them, and the filter still runs once over the word, so glows and
        extrusions behind neighbouring glyphs join up instead of stacking per letter.
      */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          // The shadow stack is in `em` (see `shadowCss`), so the element carrying it has to know
          // the type size — inherited from the page it would be 16px, and every sign would get a
          // shadow sized for body copy.
          fontSize: `${layout.fontSize}px`,
          ...(waFilter ? { filter: waFilter } : {}),
        }}
      >
        {/* The keyline under everything, then the rim: both stroked in SVG so their joins round
            off instead of spiking, and both filled in their own colour so only a band shows once
            the layers above are painted over them. */}
        {strokeLayers.map((layer) => renderStrokedLayer(layer))}
        <div style={{ position: 'absolute', inset: 0, color: baseColor }}>
          {renderGlyphs(baseColor, 'base', true)}
        </div>
      </div>

      {/* Sparkle pass — same anchors and star geometry as the exporter. */}
      {glints.length > 0 && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${element.width} ${element.height}`}
          width={element.width}
          height={element.height}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}
        >
          {glints.map((glint, index) => (
            <g key={`glint-${index}`} opacity={glint.opacity}>
              <circle
                cx={glint.x}
                cy={glint.y}
                r={glint.radius * 2}
                fill="url(#wordart-glint-halo)"
              />
              <path d={glintStarPath(glint)} fill="#ffffff" />
            </g>
          ))}
          <defs>
            <radialGradient id="wordart-glint-halo">
              <stop offset="0%" stopColor="#ffffff" stopOpacity={0.85} />
              <stop offset="45%" stopColor="#ffffff" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
            </radialGradient>
          </defs>
        </svg>
      )}

      {/* Splice / glitch slices: clipped copies offset in colour. */}
      {paint.slices.map((slice, sliceIndex) => (
        <div
          key={`slice-${sliceIndex}`}
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: `inset(${slice.top * 100}% ${slice.right * 100}% ${
              slice.bottom * 100
            }% ${slice.left * 100}%)`,
            transform: `translate(${slice.dx}px, ${slice.dy}px)`,
            opacity: slice.opacity ?? 1,
            pointerEvents: 'none',
          }}
        >
          {renderGlyphs(slice.color, `slice-${sliceIndex}`, false)}
        </div>
      ))}
      </div>
    </div>
  );
};

function leaderDom(
  run: { text: string; width: number },
  element: TextElement
): React.ReactNode {
  if (run.text === '─') {
    return (
      <span
        style={{
          display: 'block',
          width: run.width,
          borderTop: `1px solid ${element.color}`,
          height: 1,
        }}
      />
    );
  }
  const unit = run.text === '-' ? '- ' : '. ';
  const count = Math.max(0, Math.floor(run.width / 8));
  return <span style={{ whiteSpace: 'pre' }}>{unit.repeat(count)}</span>;
}

const ShapeRenderer: React.FC<{ element: ShapeElement }> = ({ element }) => {
  const { width, height, shapeType, fillColor, strokeColor, strokeDash, cornerRadius } = element;
  // A shape authored without a stroke (the hero veil, a generated panel, anything saved before the
  // keyline field existed) has no `strokeWidth`. Reading it as-is put `undefined` into `width -
  // strokeWidth` and every rect was drawn with `NaN` geometry and React dropped the attribute.
  const strokeWidth = element.strokeWidth ?? 0;
  const dashArray =
    strokeDash === 'dashed' ? '8 4' : strokeDash === 'dotted' ? '3 3' : undefined;

  const filters: string[] = [];
  if (element.shadow) {
    filters.push(
      `drop-shadow(3px 4px ${element.shadowBlur || 6}px ${element.shadowColor || 'rgba(0,0,0,0.3)'})`
    );
  }
  if (element.glow) {
    filters.push(
      `drop-shadow(0 0 ${element.glowSize || 12}px ${element.glowColor || '#38bdf8'})`
    );
  }
  const shadowFilter = filters.length > 0 ? filters.join(' ') : undefined;

  const gradId = `grad-${element.id}`;
  const patId = `pat-${element.id}`;
  const effectiveFill =
    element.fillType === 'linear-gradient'
      ? `url(#${gradId})`
      : element.fillType === 'pattern'
        ? `url(#${patId})`
        : fillColor;

  const renderSvgShape = (overrideFill?: string) => {
    switch (shapeType) {
      case 'rectangle':
        if (element.waveEdge && element.waveEdge !== 'none') {
          return (
            <path
              d={buildWavyRectPath(
                width,
                height,
                strokeWidth,
                element.waveEdge,
                element.waveAmplitude ?? 18,
                element.waveFrequency ?? 2
              )}
              fill={overrideFill ?? effectiveFill}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
              strokeLinejoin="round"
            />
          );
        }
        if (element.cornerShape) {
          return (
            <path
              d={cornerPath(cornerShapeOf(element, width, height), width, height, strokeWidth)}
              fill={overrideFill ?? effectiveFill}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
              strokeLinejoin="round"
            />
          );
        }
        return (
          <rect
            x={strokeWidth / 2}
            y={strokeWidth / 2}
            width={width - strokeWidth}
            height={height - strokeWidth}
            rx={cornerRadius || 0}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      case 'rounded-rect': {
        /*
         * The Corners panel's shape wins; without it this is the renderer it always was: the yellow handle's
         * fraction, else the legacy pixel radius, else 12. `cornerShapeOf` owns that fallback chain so the canvas,
         * the export and this agree on it — they used not to.
         */
        if (element.cornerShape) {
          return (
            <path
              d={cornerPath(cornerShapeOf(element, width, height), width, height, strokeWidth)}
              fill={overrideFill ?? effectiveFill}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
              strokeLinejoin="round"
            />
          );
        }
        const maxR = Math.min(width, height) / 2;
        const rxVal =
          cornerRadius !== undefined
            ? cornerRadius
            : element.adjustValue !== undefined
              ? element.adjustValue * maxR
              : 12;
        return (
          <rect
            x={strokeWidth / 2}
            y={strokeWidth / 2}
            width={width - strokeWidth}
            height={height - strokeWidth}
            rx={rxVal}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'circle':
        return (
          <ellipse
            cx={width / 2}
            cy={height / 2}
            rx={(width - strokeWidth) / 2}
            ry={(height - strokeWidth) / 2}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      case 'triangle': {
        const apexX = width * (element.adjustValue ?? 0.5);
        return (
          <polygon
            points={`${apexX},${strokeWidth} ${width - strokeWidth},${height - strokeWidth} ${strokeWidth},${height - strokeWidth}`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'diamond':
        return (
          <polygon
            points={`${width / 2},${strokeWidth} ${width - strokeWidth},${height / 2} ${width / 2},${height - strokeWidth} ${strokeWidth},${height / 2}`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      case 'star': {
        const cx = width / 2;
        const cy = height / 2;
        const outerR = Math.min(cx, cy) - strokeWidth;
        const innerR = outerR * (element.adjustValue ?? 0.45);
        const points: string[] = [];
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const angle = (i * Math.PI) / 5 - Math.PI / 2;
          points.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
        }
        return (
          <polygon
            points={points.join(' ')}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'banner': {
        const notch = width * (element.adjustValue ?? 0.12);
        return (
          <path
            d={`M 0 0 L ${width} 0 L ${width - notch} ${height / 2} L ${width} ${height} L 0 ${height} L ${notch} ${height / 2} Z`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'callout':
        return (
          <path
            d={`M 10 10 
                H ${width - 10} 
                A 10 10 0 0 1 ${width} 20 
                V ${height - 30} 
                A 10 10 0 0 1 ${width - 10} ${height - 20} 
                H 60 
                L 30 ${height - 2} 
                L 40 ${height - 20} 
                H 10 
                A 10 10 0 0 1 0 ${height - 30} 
                V 20 
                A 10 10 0 0 1 10 10 Z`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      case 'arrow-right': {
        const arrowHeadW = width * (element.adjustValue ?? 0.32);
        const shaftH = height * 0.5;
        const shaftY = (height - shaftH) / 2;
        return (
          <polygon
            points={`0,${shaftY} ${width - arrowHeadW},${shaftY} ${width - arrowHeadW},0 ${width},${height / 2} ${width - arrowHeadW},${height} ${width - arrowHeadW},${shaftY + shaftH} 0,${shaftY + shaftH}`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'heart':
        return (
          <path
            d={`M ${width / 2} ${height * 0.85}
                C ${width * 0.15} ${height * 0.6}, 0 ${height * 0.35}, 0 ${height * 0.22}
                C 0 ${height * 0.08}, ${width * 0.2} 0, ${width * 0.38} 0
                C ${width * 0.46} 0, ${width / 2} ${height * 0.12}, ${width / 2} ${height * 0.12}
                C ${width / 2} ${height * 0.12}, ${width * 0.54} 0, ${width * 0.62} 0
                C ${width * 0.8} 0, ${width} ${height * 0.08}, ${width} ${height * 0.22}
                C ${width} ${height * 0.35}, ${width * 0.85} ${height * 0.6}, ${width / 2} ${height * 0.85} Z`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      case 'arrow-double': {
        const headW = width * (element.adjustValue ?? 0.25);
        const shaftH = height * 0.45;
        const shaftY = (height - shaftH) / 2;
        return (
          <polygon
            points={`0,${height / 2} ${headW},0 ${headW},${shaftY} ${width - headW},${shaftY} ${width - headW},0 ${width},${height / 2} ${width - headW},${height} ${width - headW},${shaftY + shaftH} ${headW},${shaftY + shaftH} ${headW},${height}`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'hexagon': {
        const pts = [
          `${width * 0.25},${strokeWidth}`,
          `${width * 0.75},${strokeWidth}`,
          `${width - strokeWidth},${height / 2}`,
          `${width * 0.75},${height - strokeWidth}`,
          `${width * 0.25},${height - strokeWidth}`,
          `${strokeWidth},${height / 2}`,
        ];
        return (
          <polygon
            points={pts.join(' ')}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'badge-burst': {
        const cx = width / 2;
        const cy = height / 2;
        const outerR = Math.min(cx, cy) - strokeWidth;
        const innerR = outerR * (element.adjustValue ?? 0.78);
        const pts: string[] = [];
        for (let i = 0; i < 24; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const angle = (i * Math.PI) / 12;
          pts.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
        }
        return (
          <polygon
            points={pts.join(' ')}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'parallelogram': {
        const skew = width * (element.adjustValue ?? 0.2);
        return (
          <polygon
            points={`${skew},${strokeWidth} ${width - strokeWidth},${strokeWidth} ${width - skew},${height - strokeWidth} ${strokeWidth},${height - strokeWidth}`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'trapezoid': {
        const inset = width * (element.adjustValue ?? 0.18);
        return (
          <polygon
            points={`${inset},${strokeWidth} ${width - inset},${strokeWidth} ${width - strokeWidth},${height - strokeWidth} ${strokeWidth},${height - strokeWidth}`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'pentagon': {
        const cx = width / 2;
        const cy = height / 2;
        const r = Math.min(cx, cy) - strokeWidth;
        const pts = Array.from({ length: 5 }, (_, i) => {
          const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
          return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
        });
        return (
          <polygon
            points={pts.join(' ')}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'cross': {
        const arm = element.adjustValue ?? 0.35;
        const x1 = width * ((1 - arm) / 2);
        const x2 = width * ((1 + arm) / 2);
        const y1 = height * ((1 - arm) / 2);
        const y2 = height * ((1 + arm) / 2);
        return (
          <polygon
            points={`${x1},${strokeWidth} ${x2},${strokeWidth} ${x2},${y1} ${width - strokeWidth},${y1} ${width - strokeWidth},${y2} ${x2},${y2} ${x2},${height - strokeWidth} ${x1},${height - strokeWidth} ${x1},${y2} ${strokeWidth},${y2} ${strokeWidth},${y1} ${x1},${y1}`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      }
      case 'cloud':
        return (
          <path
            d={`M ${width * 0.25} ${height * 0.8}
                C ${width * 0.08} ${height * 0.8}, ${width * 0.04} ${height * 0.55}, ${width * 0.18} ${height * 0.45}
                C ${width * 0.16} ${height * 0.22}, ${width * 0.38} ${height * 0.12}, ${width * 0.52} ${height * 0.24}
                C ${width * 0.64} ${height * 0.1}, ${width * 0.88} ${height * 0.2}, ${width * 0.84} ${height * 0.44}
                C ${width * 0.96} ${height * 0.52}, ${width * 0.94} ${height * 0.8}, ${width * 0.75} ${height * 0.8} Z`}
            fill={overrideFill ?? effectiveFill}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      case 'merged': {
        // New merges are real geometry: one path, one fill, one outline.
        if (element.mergedPath) {
          const baseW = element.mergedBaseWidth || width || 1;
          const baseH = element.mergedBaseHeight || height || 1;
          const sx = width / baseW;
          const sy = height / baseH;
          return (
            <path
              d={element.mergedPath}
              fillRule="nonzero"
              fill={overrideFill ?? effectiveFill}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
              transform={sx !== 1 || sy !== 1 ? `scale(${sx} ${sy})` : undefined}
            />
          );
        }

        const parts = element.mergedParts || [];
        if (parts.length === 0) return null;
        const op = element.mergeOp || 'union';
        const maskId = `merge-mask-${element.id}`;
        const clipId = `merge-clip-${element.id}`;

        const renderPartTransform = (p: (typeof parts)[0]) =>
          `translate(${p.x}, ${p.y}) rotate(${p.rotation}, ${p.width / 2}, ${p.height / 2})`;

        if (op === 'subtract' && parts.length >= 2) {
          return (
            <>
              <defs>
                <mask id={maskId}>
                  <path
                    d={parts[0].d}
                    transform={renderPartTransform(parts[0])}
                    fill="#ffffff"
                  />
                  {parts.slice(1).map((p, idx) => (
                    <path
                      key={idx}
                      d={p.d}
                      transform={renderPartTransform(p)}
                      fill="#000000"
                    />
                  ))}
                </mask>
              </defs>
              <g mask={`url(#${maskId})`}>
                <path
                  d={parts[0].d}
                  transform={renderPartTransform(parts[0])}
                  fill={overrideFill ?? effectiveFill}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                />
              </g>
            </>
          );
        }

        if (op === 'intersect' && parts.length >= 2) {
          return (
            <>
              <defs>
                <clipPath id={clipId}>
                  <path d={parts[1].d} transform={renderPartTransform(parts[1])} />
                </clipPath>
              </defs>
              <g clipPath={`url(#${clipId})`}>
                <path
                  d={parts[0].d}
                  transform={renderPartTransform(parts[0])}
                  fill={overrideFill ?? effectiveFill}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                />
              </g>
            </>
          );
        }

        if (op === 'combine' && parts.length >= 2) {
          return (
            <>
              <defs>
                <mask id={`${maskId}-a`}>
                  <rect width={width} height={height} fill="#ffffff" />
                  {parts.slice(1).map((p, idx) => (
                    <path
                      key={idx}
                      d={p.d}
                      transform={renderPartTransform(p)}
                      fill="#000000"
                    />
                  ))}
                </mask>
                <mask id={`${maskId}-b`}>
                  <rect width={width} height={height} fill="#ffffff" />
                  <path
                    d={parts[0].d}
                    transform={renderPartTransform(parts[0])}
                    fill="#000000"
                  />
                </mask>
              </defs>
              <g>
                <path
                  d={parts[0].d}
                  transform={renderPartTransform(parts[0])}
                  fill={overrideFill ?? effectiveFill}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                  mask={`url(#${maskId}-a)`}
                />
                {parts.slice(1).map((p, idx) => (
                  <path
                    key={idx}
                    d={p.d}
                    transform={renderPartTransform(p)}
                    fill={overrideFill ?? effectiveFill}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                    mask={`url(#${maskId}-b)`}
                  />
                ))}
              </g>
            </>
          );
        }

        // Union
        return (
          <g>
            {parts.map((p, idx) => (
              <path
                key={idx}
                d={p.d}
                transform={renderPartTransform(p)}
                fill={overrideFill ?? effectiveFill}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
              />
            ))}
          </g>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <svg
        width={width}
        height={height}
        style={{
          overflow: 'visible',
          filter: shadowFilter,
        }}
      >
        {(element.fillType === 'linear-gradient' ||
          (element.fillType === 'pattern' && element.patternBgType === 'gradient')) && (
          <defs>
            <linearGradient
              id={gradId}
              gradientTransform={`rotate(${
                element.fillType === 'pattern'
                  ? (element.patternBgAngle ?? 135)
                  : (element.gradientAngle ?? 90)
              }, 0.5, 0.5)`}
            >
              <stop
                offset="0%"
                stopColor={
                  element.fillType === 'pattern'
                    ? (element.patternBgColor || '#fdf2f8')
                    : fillColor
                }
              />
              <stop
                offset="100%"
                stopColor={
                  element.fillType === 'pattern'
                    ? (element.patternBgColor2 || '#e0f2fe')
                    : (element.gradientColor2 || '#38bdf8')
                }
              />
            </linearGradient>
          </defs>
        )}
        {element.fillType === 'pattern' && element.patternType && element.patternType !== 'none' && (() => {
          const tileSize = element.patternScale ?? 24;
          const isGradBg = element.patternBgType === 'gradient';
          const dataUri = buildShapePatternDataUri(
            element.patternType,
            element.patternColor ?? '#4f46e5',
            isGradBg ? 'transparent' : (element.patternBgColor ?? '#ffffff'),
            tileSize,
            1.5,
            element.patternOpacity ?? 0.8,
          );
          return (
            <defs>
              <pattern id={patId} width={tileSize} height={tileSize} patternUnits="userSpaceOnUse">
                <image href={dataUri} width={tileSize} height={tileSize} />
              </pattern>
            </defs>
          );
        })()}
        {(() => {
          const clipD = elementClipPath(element);
          const shapeClipId = `shape-clip-${element.id}`;
          const children = (
            <>
              {element.fillType === 'pattern' && element.patternBgType === 'gradient' && (
                <g>{renderSvgShape(`url(#${gradId})`)}</g>
              )}
              {renderSvgShape()}
            </>
          );
          if (!clipD) return children;
          return (
            <>
              <defs>
                <clipPath id={shapeClipId}>
                  <path d={clipD} />
                </clipPath>
              </defs>
              <g clipPath={`url(#${shapeClipId})`}>{children}</g>
            </>
          );
        })()}
      </svg>
      {element.label && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: element.labelColor || '#ffffff',
            fontSize: `${element.labelFontSize || 14}px`,
            fontWeight: 'bold',
            textAlign: 'center',
            padding: '8px',
            pointerEvents: 'none',
          }}
        >
          {element.label}
        </div>
      )}
    </div>
  );
};

const ImageRenderer: React.FC<{
  element: ImageElement;
  isDropTarget?: boolean;
  isPhotoEditing?: boolean;
  onImageReplace?: (src: string, name?: string) => void;
  assetVariant?: AssetVariant;
}> = ({ element, isDropTarget = false, isPhotoEditing = false, onImageReplace, assetVariant = 'full' }) => {
  // If a thumb is missing (art added after the last regeneration), fall straight back to the
  // original plate rather than showing a broken picture in the gallery.
  const [thumbFailed, setThumbFailed] = useState(false);
  const fallbackSrc = assetVariant === 'thumb' && !thumbFailed ? assetFor(element.src, 'thumb') : element.src;
  /*
   * A pixel effect has no CSS chain: the drawing *is* a bitmap derived from the picture, so the
   * `<img>` below swaps to it while `element.src` — the photograph — is left exactly where it was.
   * `el.src` is never rewritten; the effect is re-derived when the picture or its parameters change,
   * exactly like a tone slider re-applies.
   */
  const pixelPass = hasPixelPass(element);
  const pixelPreset = isPixelEffectPreset(element.effectPreset) ? element.effectPreset : 'none';
  const effectSource = pixelPass ? fallbackSrc : null;
  /*
   * What has been derived, and for which picture. Keyed by source rather than by parameters on
   * purpose: while a slider is being dragged the *previous* drawing stays on screen until the new
   * one lands (no flicker back to the photograph), and a picture whose source has changed shows the
   * photograph until its own drawing is ready — never the old picture's drawing on the new one.
   * The "no pixel preset" case is answered during render, so the effect never has to clear state,
   * and a source that will not decode simply never lands: the photograph shows through unfiltered,
   * because a filter that breaks a picture is worse than one that did not run.
   */
  const [derived, setDerived] = useState<{ source: string; url: string } | null>(null);
  useEffect(() => {
    if (!pixelPass || !effectSource) return;
    let cancelled = false;
    void getStylizedDataUrl(effectSource, {
      preset: pixelPreset,
      lineDetail: element.lineDetail ?? LINE_DETAIL_DEFAULT,
      lineStrength: element.lineStrength ?? LINE_STRENGTH_DEFAULT,
      knockoutWhite: element.knockoutWhite ?? false,
      posterize: element.posterize,
      halftone: element.halftone,
      duotone: element.duotoneOn
        ? { dark: element.duotoneDark || '#1e1b4b', light: element.duotoneLight || '#fde68a' }
        : undefined,
      maxSide: PREVIEW_MAX_SIDE,
    })
      .then((url) => {
        if (!cancelled && url) setDerived({ source: effectSource, url });
      })
      .catch(() => {
        // A source that will not decode, or a canvas that taints: leave the photograph showing.
      });
    return () => {
      cancelled = true;
    };
  }, [
    pixelPass,
    pixelPreset,
    effectSource,
    element.lineDetail,
    element.lineStrength,
    element.knockoutWhite,
    element.posterize,
    element.halftone,
    element.duotoneOn,
    element.duotoneDark,
    element.duotoneLight,
  ]);
  const stylizedSrc = pixelPass && derived && derived.source === effectSource ? derived.url : null;
  const imageSrc = stylizedSrc ?? fallbackSrc;
  const placeholderInputRef = useRef<HTMLInputElement>(null);
  // Compact certificate logo slots need a smaller icon and single-line label.
  const isCompactPlaceholder = element.width < 80 || element.height < 80;
  /*
   * The opening an empty slot draws its outline in.
   *
   * A slot cut to a star used to show a dashed *rectangle* with two crossed diagonals — the outline and
   * the clip disagreed, so a shaped hole looked like a square hole with a star's corners missing. The
   * two now come from one path, and the print renderer asks the same function.
   */
  const slotOpening = placeholderOpening(element);
  // An empty slot traces the frame it will have: a picture with corners of its own shows those corners dashed, from
  // the same `cornerPath` the picture itself will be clipped by once one is dropped in.
  const slotCorners = imageCornerShape(element, element.width, element.height);
  const slotOutline = !element.src
    ? maskOutlinePath(slotOpening, element.width, element.height, 1, slotCorners)
    : '';
  // One chain, one builder: `buildImageCssFilter` is the same string the exporter paints
  // (`canvasRenderer.drawImageElement`), so a preset cannot look right here and wrong in the PNG.
  // `''` means nothing applies; `undefined` keeps React from writing an empty `filter` property.
  const getFilterStyle = () => buildImageCssFilter(element) || undefined;

  const getBorderArtClasses = () => {
    const hoverLift =
      art === 'puffy-clay' || art === 'doodle-box' || art === 'candy-stripe' || art === 'stitched-scrapbook'
        ? 'border-art-interactive '
        : '';
    switch (element.borderArt) {
      case 'double-gold':
        return `${hoverLift}border-4 border-amber-500 ring-2 ring-amber-300 ring-offset-2`;
      case 'art-deco':
        return `${hoverLift}border-4 border-slate-800 shadow-[0_0_0_3px_#fff,0_0_0_6px_#334155]`;
      case 'dots-and-dashes':
        return `${hoverLift}border-4 border-dashed border-indigo-600`;
      default:
        return hoverLift.trim();
    }
  };

  const getMaskRadius = () => {
    if (isPhotoEditing) return undefined;
    if (element.maskShape === 'circle') return '50%';
    /*
     * The Corners panel's geometry, asked for once, here.
     *
     * `imageCornerShape` resolves all three legacy spellings — `maskShape: 'rounded'` (24 px, which this function
     * and `FastPage` used to disagree about), a stray `borderRadius`, and nothing at all — so a picture's corner is
     * the same number on the sheet, in the thumbnail and in the export.
     */
    const corners = imageCornerShape(element, element.width, element.height);
    const css = corners ? cornerCssRadius(corners, element.width, element.height) : undefined;
    if (css) return css;
    if (corners && cornerNeedsPath(corners)) return undefined;
    if (element.maskShape === 'rounded') return '24px';
    return element.borderRadius ? `${element.borderRadius}px` : undefined;
  };

  // While the photo is being repositioned the frame is lifted, so the whole
  // picture is visible and only re-crops when the user clicks away. Circle and
  // rounded frames stay on border-radius (they must follow the box aspect).
  const getClipPath = () => {
    if (isPhotoEditing) return undefined;
    if (element.maskShape === 'circle' || element.maskShape === 'rounded') return undefined;
    // Cut and Squircle are chamfers and superellipses: CSS has no radius for them, so the frame is a clip path —
    // which also clips the drop shadow, and is why the panel says so rather than letting a shadow vanish quietly.
    const corners = imageCornerShape(element, element.width, element.height);
    if (corners && cornerNeedsPath(corners)) {
      return `path("${cornerPath(corners, element.width, element.height)}")`;
    }
    return imageMaskClip(element);
  };

  const imgScale = element.imageScale || 1;
  // The picture's own mirror — on the <img>, and on the sheen layer that shines on it.
  const pictureFlip = [element.flipH ? 'scaleX(-1)' : '', element.flipV ? 'scaleY(-1)' : ''].filter(Boolean).join(' ');
  const panX = element.panX || 0;
  const panY = element.panY || 0;
  const natural = useImageAspect(element.src);

  const art = element.borderArt || 'none';
  const artColor = element.borderArtColor || element.borderColor || '#ffffff';
  const artColor2 = element.borderArtColor2 || '#4f46e5';
  const artWidth = element.borderArtWidth ?? (art !== 'none' ? 4 : 0);
  const artPad =
    element.borderArtPadding ??
    (art === 'polaroid'
      ? 10
      : art === 'stitched-scrapbook' || art === 'stamp-postage'
      ? 12
      : art !== 'none' && art !== 'dots-and-dashes'
      ? 6
      : 0);
  const effect = element.effectPreset || 'none';
  const isStickerMode = isStickerImage(element);

  // Candy-stripe art insets the picture by its padding; everything else fills
  // the box. Absolute placement is measured from the padding box, so the
  // offset has to be added back.
  const picturePad = !isStickerMode && art === 'candy-stripe' ? 4 : 0;
  const innerBox = {
    width: Math.max(1, element.width - picturePad * 2),
    height: Math.max(1, element.height - picturePad * 2),
  };
  // The picture is drawn at its fitted size times the zoom and then slid by
  // `pan` — the same geometry the exporter and the crop gesture use, so a
  // zoomed picture can still be composed inside its frame.
  const picture = natural
    ? imageContentRect(
        innerBox,
        natural,
        { fit: imageFit(element), scale: imgScale },
        { panX, panY }
      )
    : null;

  /*
   * The picture before its intrinsic size is known.
   *
   * This used to be the `object-fit` fallback: `width: 100%`, `height: 100%`, `object-fit: cover`.
   * That is the *same* bug as the base stylesheet, wearing a different hat — `cover` recomputes its
   * own box whenever the frame changes, so a crop made before the image decoded scaled the picture
   * instead of moving the window over it. Deriving the box from the frame's own ratio at 1x keeps
   * the geometry explicit and keeps `max-width` from getting a say.
   */
  const pendingRect = { left: 0, top: 0, width: innerBox.width, height: innerBox.height };

  const getStickerContourFilter = (): string => {
    if (!isStickerMode) return '';
    // What is painted is `stickerPaint`'s answer — the same one the drawer's sticker panel shows.
    const { outlineWidth: w1, outlineColour: c1, ringWidth: w2, ringColour: c2, finish, glowColour } = stickerPaint(element);
    const parts: string[] = [];

    if (w1 > 0) {
      const d = Math.max(1, Math.round(w1 * 0.72));
      const offsets = [
        [w1, 0],
        [-w1, 0],
        [0, w1],
        [0, -w1],
        [d, d],
        [-d, d],
        [d, -d],
        [-d, -d],
      ];
      offsets.forEach(([ox, oy]) => {
        parts.push(`drop-shadow(${ox}px ${oy}px 0px ${c1})`);
      });
    }

    if (w2 > 0) {
      const r2 = w1 + w2;
      const isLarge = Math.max(element.width, element.height) > 640;
      const d2 = Math.max(1, Math.round(r2 * 0.72));
      const offsets2 = isLarge
        ? [
            [r2, 0],
            [-r2, 0],
            [0, r2],
            [0, -r2],
          ]
        : [
            [r2, 0],
            [-r2, 0],
            [0, r2],
            [0, -r2],
            [d2, d2],
            [-d2, d2],
            [d2, -d2],
            [-d2, -d2],
          ];
      offsets2.forEach(([ox, oy]) => {
        parts.push(`drop-shadow(${ox}px ${oy}px 0px ${c2})`);
      });
    }

    if (finish === 'neon') {
      parts.push(`drop-shadow(0px 0px 10px ${glowColour})`, `drop-shadow(0px 0px 18px ${glowColour})`);
    } else if (finish === 'puffy') {
      parts.push(`drop-shadow(0px ${stickerShadowDrop(8, element.flipV)}px 12px rgba(15,23,42,0.34))`);
    } else {
      parts.push(`drop-shadow(0px ${stickerShadowDrop(5, element.flipV)}px 8px rgba(15,23,42,0.22))`);
    }

    return parts.join(' ');
  };

  const getOuterEffectStyle = (): React.CSSProperties => {
    if (isStickerMode) {
      return {
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'visible',
        backgroundColor: 'transparent',
        boxSizing: 'border-box',
        contain: 'layout style',
      };
    }

    const shadows: string[] = [];
    if (element.shadow) {
      shadows.push(
        `${element.shadowOffsetX ?? 0}px ${element.shadowOffsetY ?? 8}px ${element.shadowBlur || 14}px ${
          element.shadowColor || 'rgba(0,0,0,0.28)'
        }`
      );
    }
    if (effect === 'clay') {
      shadows.push(
        '0 12px 24px rgba(15,23,42,0.18)',
        'inset 0 6px 12px rgba(255,255,255,0.65)',
        'inset 0 -6px 12px rgba(15,23,42,0.16)'
      );
    } else if (effect === 'cartoon') {
      shadows.push('5px 5px 0 #0f172a');
    } else if (effect === 'animation') {
      shadows.push('0 0 18px rgba(56,189,248,0.45)');
    } else if (art === 'neon-frame') {
      shadows.push(`0 0 14px ${artColor}`, `0 0 28px ${artColor2}`);
    } else if (art === 'art-deco') {
      shadows.push(`0 0 0 3px ${artColor2}`, `0 0 0 6px ${artColor}`);
    } else if (art === 'double-gold') {
      shadows.push(`0 0 0 3px ${artColor2}`, `0 0 0 6px ${artColor}`);
    } else if (art === 'polaroid') {
      shadows.push('0 8px 20px rgba(15,23,42,0.22)');
    } else if (art === 'puffy-clay') {
      shadows.push(`0 8px 0 ${artColor2}`, '0 12px 20px rgba(0, 131, 143, 0.15)');
    } else if (art === 'doodle-box') {
      shadows.push(`6px 6px 0 ${artColor2}`);
    }

    let outerBorder = element.borderWidth
      ? `${element.borderWidth}px solid ${element.borderColor || '#cbd5e1'}`
      : undefined;
    if (effect === 'cartoon') {
      outerBorder = '3px solid #0f172a';
    } else if (art === 'dots-and-dashes') {
      outerBorder = `${artWidth}px dashed ${artColor}`;
    } else if (art === 'stamp-postage') {
      outerBorder = `2px solid ${artColor2}`;
    } else if (art === 'filmstrip') {
      outerBorder = `${artWidth}px solid ${artColor}`;
    } else if (art === 'stitched-scrapbook') {
      outerBorder = `${Math.max(4, artWidth)}px solid ${artColor}`;
    } else if (art === 'candy-stripe') {
      outerBorder = undefined;
    } else if (art === 'puffy-clay') {
      outerBorder = `${Math.max(2, artWidth)}px solid #ffffff`;
    } else if (art === 'pastel-rainbow') {
      outerBorder = `${Math.max(3, artWidth)}px solid transparent`;
    } else if (art === 'doodle-box') {
      outerBorder = `${Math.max(2, artWidth)}px solid #3d348b`;
    } else if (art === 'dotted-double') {
      outerBorder = `${Math.max(2, artWidth)}px solid ${artColor2}`;
    } else if (art !== 'none') {
      outerBorder = `${artWidth}px solid ${artColor}`;
    }

    const borderRadiusStyle =
      effect === 'clay'
        ? '26px'
        : art === 'stitched-scrapbook' || art === 'dotted-double'
        ? '16px'
        : art === 'candy-stripe'
        ? '18px'
        : art === 'puffy-clay'
        ? '24px'
        : art === 'pastel-rainbow'
        ? '20px'
        : art === 'doodle-box'
        ? '16px 22px 18px 24px'
        : getMaskRadius();

    let backgroundImage: string | undefined;
    if (art === 'candy-stripe') {
      backgroundImage = `repeating-linear-gradient(45deg, ${artColor}, ${artColor} 10px, ${artColor2} 10px, ${artColor2} 20px)`;
    } else if (art === 'pastel-rainbow') {
      backgroundImage = `linear-gradient(#ffffff, #ffffff), linear-gradient(135deg, ${artColor}, #fad0c4, ${artColor2}, #c2e9fb)`;
    }

    const clipPathValue = getClipPath();

    const stampMask =
      art === 'stamp-postage'
        ? 'radial-gradient(8px at 8px 8px, #0000 98%, #000) -8px -8px / 20px 20px'
        : undefined;

    return {
      width: '100%',
      height: '100%',
      position: 'relative',
      overflow:
        isPhotoEditing ||
        art === 'washi-tape' ||
        art === 'dotted-double' ||
        art === 'doodle-box' ||
        art === 'puffy-clay'
          ? 'visible'
          : 'hidden',
      borderRadius: element.clipPathD ? undefined : borderRadiusStyle,
      clipPath: clipPathValue,
      WebkitClipPath: clipPathValue,
      backgroundColor:
        art === 'polaroid' ||
        art === 'classic-frame' ||
        art === 'stamp-postage' ||
        art === 'filmstrip' ||
        art === 'stitched-scrapbook' ||
        art === 'puffy-clay' ||
        art === 'doodle-box' ||
        art === 'dotted-double'
          ? artColor
          : undefined,
      backgroundImage,
      backgroundOrigin: art === 'pastel-rainbow' ? 'padding-box, border-box' : undefined,
      backgroundClip: art === 'pastel-rainbow' ? 'padding-box, border-box' : undefined,
      outline:
        art === 'stitched-scrapbook'
          ? `2px dashed ${artColor2}`
          : art === 'dotted-double'
          ? '4px dotted #d8b4fe'
          : undefined,
      outlineOffset:
        art === 'stitched-scrapbook' ? '-8px' : art === 'dotted-double' ? '4px' : undefined,
      mask: stampMask,
      WebkitMask: stampMask,
      padding:
        art === 'polaroid'
          ? `${artPad}px ${artPad}px ${Math.max(26, artPad * 2.8)}px ${artPad}px`
          : artPad > 0
          ? `${artPad}px`
          : undefined,
      border: outerBorder,
      boxShadow: shadows.length > 0 ? shadows.join(', ') : undefined,
      boxSizing: 'border-box',
    };
  };

  return (
    <div style={getOuterEffectStyle()} className={getBorderArtClasses()}>
      {/* Decorative Corner Accents for Specialized Collage BorderArt */}
      {art === 'washi-tape' && (
        <>
          <div
            style={{
              position: 'absolute',
              top: '-10px',
              left: '-14px',
              width: '56px',
              height: '18px',
              backgroundColor: artColor,
              opacity: 0.85,
              transform: 'rotate(-26deg)',
              zIndex: 10,
              boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '-10px',
              right: '-14px',
              width: '56px',
              height: '18px',
              backgroundColor: artColor2,
              opacity: 0.85,
              transform: 'rotate(24deg)',
              zIndex: 10,
              boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
              pointerEvents: 'none',
            }}
          />
        </>
      )}

      {art === 'stars' && (
        <>
          <span
            style={{
              position: 'absolute',
              top: '2px',
              left: '4px',
              color: artColor,
              fontSize: '14px',
              zIndex: 10,
              pointerEvents: 'none',
            }}
          >
            ★
          </span>
          <span
            style={{
              position: 'absolute',
              bottom: '2px',
              right: '4px',
              color: artColor2,
              fontSize: '14px',
              zIndex: 10,
              pointerEvents: 'none',
            }}
          >
            ★
          </span>
        </>
      )}

      <div
        style={{
          width: '100%',
          height: '100%',
          overflow: isStickerMode ? 'visible' : 'hidden',
          backgroundColor: !isStickerMode && art === 'candy-stripe' ? artColor2 : undefined,
          padding: !isStickerMode && art === 'candy-stripe' ? '4px' : undefined,
          borderRadius: isStickerMode
            ? undefined
            : art === 'polaroid'
              ? '4px'
              : art === 'candy-stripe'
              ? '10px'
              : effect === 'clay' || art === 'puffy-clay'
              ? '18px'
              : art === 'stitched-scrapbook' ||
                art === 'pastel-rainbow' ||
                art === 'doodle-box' ||
                art === 'dotted-double'
              ? '10px'
              : undefined,
          position: 'relative',
        }}
      >
        {element.src ? (
          <>
            <img
              src={imageSrc}
              onError={assetVariant === 'thumb' ? () => setThumbFailed(true) : undefined}
              alt={element.alt || 'Publication image'}
              decoding="async"
              // Gallery and sidebar previews are often offscreen; the canvas itself is not, and a
              // lazy full-res image would flash in on first paint of the sheet being edited.
              loading={assetVariant === 'thumb' ? 'lazy' : undefined}
              style={{
                // The picture is placed by explicit pixels, computed once in `imageContentRect` and
                // emitted by `imageBoxStyle` — the same function the crop gesture solves against, so
                // what a crop promises and what the browser paints cannot drift apart.
                ...imageBoxStyle(picture ?? pendingRect, picturePad),
                // rotate/flip about the centre of the frame, like the exporter
                transformOrigin: `${innerBox.width / 2 - (picture ?? pendingRect).left}px ${
                  innerBox.height / 2 - (picture ?? pendingRect).top
                }px`,
                transform:
                  [
                    !picture && imgScale !== 1 ? `scale(${imgScale})` : '',
                    element.imageRotation ? `rotate(${element.imageRotation}deg)` : '',
                    pictureFlip,
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined,
                filter: [getStickerContourFilter(), getFilterStyle()]
                  .filter((f) => f && f !== 'none')
                  .join(' ') || undefined,
                imageRendering: 'auto',
                pointerEvents: 'none',
              }}
            />
            {(element.vignette ?? 0) > 0 && !isStickerMode && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 42%, rgba(0,0,0,${
                    0.7 * Math.min(1, Math.max(0, (element.vignette ?? 0) / 100))
                  }) 100%)`,
                  borderRadius: art === 'polaroid' ? '2px' : effect === 'clay' ? '18px' : undefined,
                }}
              />
            )}
            {isStickerMode && element.stickerFinish === 'glossy' && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  // Turned with the picture, so the sheen stays on the die-cut shape it shines on. The light is the page's,
                  // not the sticker's: the gradient is painted mirrored, so it still reads as coming from the top-left.
                  transform: pictureFlip || undefined,
                  background: `linear-gradient(${mirroredGradientAngle(STICKER_SHEEN_ANGLE, element.flipH, element.flipV)}deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.12) 32%, rgba(255,255,255,0) 48%)`,
                  WebkitMaskImage: `url(${element.src})`,
                  maskImage: `url(${element.src})`,
                  WebkitMaskSize: 'contain',
                  maskSize: 'contain',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                  WebkitMaskPosition: 'center',
                  maskPosition: 'center',
                }}
              />
            )}
          </>
        ) : (
          <div
            className={`w-full h-full relative flex flex-col items-center justify-center overflow-hidden transition-colors ${
              isDropTarget ? 'ring-4' : ''
            }`}
            style={{
              filter: getFilterStyle(),
              backgroundColor: isDropTarget ? placeholderInk.targetPlate : placeholderInk.plate,
              ...(isDropTarget
                ? { boxShadow: `inset 0 0 0 2px ${placeholderInk.targetLine}`, textDecoration: 'none' }
                : {}),
            }}
          >
            {/*
              * The slot's outline — its own shape, not a rectangle.
              *
              * Drawn dashed in the ink `placeholderCatalog` names, so the screen and the printed page use
              * one palette. The viewBox is the element in its own pixels, which is why the path needs no
              * scaling: the same string the exporter clips to.
            */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              preserveAspectRatio="none"
              viewBox={`0 0 ${Math.max(1, element.width)} ${Math.max(1, element.height)}`}
              aria-hidden="true"
            >
              <path
                d={slotOutline}
                fill="none"
                stroke={isDropTarget ? placeholderInk.targetLine : placeholderInk.line}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            <input
              ref={placeholderInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && onImageReplace) {
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    onImageReplace(
                      String(ev.target?.result || ''),
                      file.name.replace(/\.[^.]+$/, '')
                    );
                  };
                  reader.readAsDataURL(file);
                }
                e.target.value = '';
              }}
            />

            <div className={`relative z-10 flex flex-col items-center text-center ${isCompactPlaceholder ? 'gap-1 px-1' : 'gap-1.5 px-2'}`}>
              <div
                className={`${isCompactPlaceholder ? 'w-7 h-7' : 'w-9 h-9'} rounded-xl flex items-center justify-center shadow-xs ${
                  isDropTarget
                    ? 'bg-indigo-600 text-white scale-110 transition-transform'
                    : 'bg-white/95 border border-slate-200 text-indigo-600'
                }`}
              >
                {isDropTarget ? <Upload size={isCompactPlaceholder ? 14 : 17} /> : <ImagePlus size={isCompactPlaceholder ? 14 : 17} />}
              </div>
              <span className={`${isCompactPlaceholder ? 'text-[9px] leading-none whitespace-nowrap' : 'text-[11px]'} font-bold tracking-tight`}>
                {isDropTarget ? 'Drop Image to Fill' : element.name || 'Picture Placeholder'}
              </span>
              {!isDropTarget && element.width >= 96 && element.height >= 84 && onImageReplace && (
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    placeholderInputRef.current?.click();
                  }}
                  className="px-2.5 py-1 rounded-full bg-white hover:bg-[#6e56cf] text-[#5c4bb8] hover:text-white border border-[#d3c9f9] text-[10px] font-bold shadow-xs transition cursor-pointer"
                >
                  Choose Photo
                </button>
              )}
              {/*
                * The ratio, not the pixel box.
                *
                * "240×180" told a teacher nothing they could act on, and it went stale the moment the slot
                * was dragged. The proportion is the reason they chose this slot in the first place — and
                * it is what a photo has to match — so that is what the label says, at every size.
              */}
              {!isDropTarget && element.width >= 74 && element.height >= 54 && (
                <span className="text-[9.5px] font-medium" style={{ color: placeholderInk.note }}>
                  {ratioLabel(element.width, element.height)}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {art === 'polaroid' && element.borderArtCaption && (
        <div
          style={{
            position: 'absolute',
            left: '8px',
            right: '8px',
            bottom: '4px',
            textAlign: 'center',
            fontSize: '11px',
            fontWeight: 600,
            fontFamily: 'Georgia, serif',
            color: '#334155',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            pointerEvents: 'none',
          }}
        >
          {element.borderArtCaption}
        </div>
      )}
    </div>
  );
};

const TableRenderer: React.FC<{
  element: TableElement;
  isSelected: boolean;
  onTableCellChange?: (row: number, col: number, val: string) => void;
}> = ({ element, isSelected, onTableCellChange }) => {
  const showHeader = element.showHeaderRow !== false;
  const banded = element.bandedRows !== false;
  const pad = element.cellPadding ?? 8;
  const baseFontSize = element.fontSize ?? 12;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        overflow: 'auto',
        border: `${element.borderWidth}px solid ${element.borderColor}`,
        backgroundColor: element.cellBg || '#ffffff',
        borderRadius: '6px',
      }}
    >
      <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {element.data.map((row, rIdx) => {
            const isHeader = showHeader && rIdx === 0;
            const isAlt = !isHeader && banded && rIdx % 2 === 0;
            const rowBg = isHeader
              ? element.headerBg
              : isAlt && element.altRowBg
              ? element.altRowBg
              : element.cellBg;

            return (
              <tr key={rIdx}>
                {row.map((cellText, cIdx) => (
                  <td
                    key={cIdx}
                    style={{
                      border: `${element.borderWidth}px solid ${element.borderColor}`,
                      backgroundColor: rowBg,
                      color: isHeader ? element.headerColor : element.cellColor,
                      fontWeight: isHeader ? 'bold' : 'normal',
                      padding: `${pad}px ${pad + 4}px`,
                      fontSize: `${isHeader ? baseFontSize + 1 : baseFontSize}px`,
                    }}
                    contentEditable={isSelected}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      if (onTableCellChange) {
                        onTableCellChange(rIdx, cIdx, e.currentTarget.innerText);
                      }
                    }}
                  >
                    {cellText}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

const AccentRenderer: React.FC<{ element: AccentElement }> = ({ element }) => {
  switch (element.accentType) {
    case 'coupon':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            border: `2px dashed ${element.accentColor}`,
            backgroundColor: '#ffffff',
            padding: '16px',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div className="absolute -top-3 left-4 bg-white px-2 flex items-center gap-1 text-xs text-slate-500 font-mono">
            <Scissors size={14} className="text-slate-600" />
            <span>CLIP & SAVE</span>
          </div>
          <div>
            <div
              style={{
                color: element.accentColor,
                fontSize: '18px',
                fontWeight: 'bold',
                fontFamily: 'Segoe UI',
              }}
            >
              {element.title}
            </div>
            <div className="text-sm font-semibold text-slate-700 mt-1">{element.subtitle}</div>
            <div className="text-xs text-slate-500 mt-2 leading-relaxed">{element.text}</div>
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-dashed border-slate-200 text-[11px] text-slate-400">
            <span>OFFICIAL PUBLISHER COUPON</span>
            <span className="font-mono font-bold text-slate-600">EXP: DEC 2026</span>
          </div>
        </div>
      );

    case 'pull-quote':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            borderLeft: `5px solid ${element.accentColor}`,
            backgroundColor: '#f8fafc',
            padding: '16px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <Quote size={28} style={{ color: element.accentColor }} className="mb-2 opacity-80" />
          <div
            style={{
              fontSize: '17px',
              fontStyle: 'italic',
              fontFamily: 'Georgia, serif',
              color: '#1e293b',
              lineHeight: 1.4,
            }}
          >
            {element.title}
          </div>
          {element.subtitle && (
            <div
              style={{
                fontSize: '13px',
                fontWeight: '600',
                color: element.accentColor,
                marginTop: '8px',
              }}
            >
              {element.subtitle}
            </div>
          )}
        </div>
      );

    case 'masthead':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderTop: `4px solid ${element.accentColor}`,
            borderBottom: `2px solid ${element.accentColor}`,
            padding: '10px 0',
            backgroundColor: '#ffffff',
          }}
        >
          <div
            style={{
              fontSize: '32px',
              fontWeight: '900',
              fontFamily: 'Georgia, serif',
              letterSpacing: '2px',
              color: element.accentColor,
              textAlign: 'center',
            }}
          >
            {element.title}
          </div>
          <div
            style={{
              fontSize: '11px',
              textTransform: 'uppercase',
              letterSpacing: '1px',
              color: '#64748b',
              marginTop: '4px',
              fontFamily: 'Segoe UI',
            }}
          >
            {element.subtitle}
          </div>
        </div>
      );

    case 'badge':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: element.accentColor,
            color: '#ffffff',
            borderRadius: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '0 16px',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
            fontWeight: 'bold',
            fontSize: '12px',
            letterSpacing: '0.5px',
          }}
        >
          <Award size={16} />
          <span>{element.badgeText || 'SPECIAL AWARD'}</span>
        </div>
      );

    default:
      return null;
  }
};

const LineRenderer: React.FC<{ element: LineElement }> = ({ element }) => {
  const { width, strokeColor, strokeWidth, strokeDash } = element;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          height: `${strokeWidth}px`,
          backgroundColor: strokeDash === 'solid' ? strokeColor : 'transparent',
          borderTop:
            strokeDash !== 'solid'
              ? `${strokeWidth}px ${strokeDash || 'dashed'} ${strokeColor}`
              : undefined,
        }}
      />
    </div>
  );
};

const QRRenderer: React.FC<{ element: QRElement }> = ({ element }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(element.value || 'https://example.com', {
      margin: 1,
      width: 256,
      color: {
        dark: element.fgColor || '#0f172a',
        light: element.bgColor || '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [element.value, element.fgColor, element.bgColor]);

  return (
    <div
      className="w-full h-full flex items-center justify-center rounded-lg overflow-hidden border border-slate-200/80 shadow-2xs"
      style={{ backgroundColor: element.bgColor || '#ffffff' }}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt="QR Code"
          decoding="async"
          className="w-full h-full object-contain pointer-events-none"
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-slate-400">
          <QrCode size={32} />
          <span className="text-[10px] mt-1">QR Code</span>
        </div>
      )}
    </div>
  );
};
