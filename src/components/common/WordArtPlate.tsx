import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  WORDART_REFERENCE_SIZE,
  WORDART_TILE_GLYPH_BOX,
  wordArtBackdropLayers,
  wordArtPlatePlacement,
  type WordArtBackdrop,
  type WordArtBackdropLayer,
} from '../../utils/wordArt';

/** What a plate looks like once `wordArtBackdropLayers` has turned a backdrop into geometry. */
export type WordArtPlateGeometry = {
  /** Solid fill used by any layer without its own fill. */
  fill: string;
  /** The padded box the paths were authored in. */
  box: { x: number; y: number; width: number; height: number };
  layers: WordArtBackdropLayer[];
};

/**
 * A preset's plate, painted once.
 *
 * This is the *only* SVG a backdrop has: the canvas element and the gallery tile both mount it, so a
 * tile cannot advertise a plate the editor would not paint. The geometry is the caller's — from
 * `wordArtBackdropLayers`, at the caller's type size — because the editor sizes a plate to a line box
 * and a tile sizes it to a preview word.
 *
 * `uid` keeps gradient ids apart: forty-nine tiles and one editor can be on screen at once, and a
 * shared `id` would make every plate wear the first one's ramp.
 */
export const WordArtPlate: React.FC<{
  plate: WordArtPlateGeometry;
  uid: string;
  /** Position and size of the padded box in the caller's space. */
  style?: React.CSSProperties;
  /** `data-wordart-backdrop` — the hook the gates and the interaction checks look for. */
  marker?: string;
  className?: string;
}> = ({ plate, uid, style, marker, className }) => {
  const { box: padded, layers, fill } = plate;
  return (
    <svg
      aria-hidden
      {...(marker ? { 'data-wordart-backdrop': marker } : {})}
      viewBox={`0 0 ${padded.width} ${padded.height}`}
      preserveAspectRatio="none"
      className={className}
      style={{
        position: 'absolute',
        overflow: 'visible',
        pointerEvents: 'none',
        ...style,
      }}
    >
      {layers.some((layer) => layer.gradient) && (
        <defs>
          {layers.map((layer, layerIndex) => {
            if (!layer.gradient) return null;
            // Same angled vector the exporter builds with `createLinearGradient`.
            const rad = ((layer.gradient.angle - 90) * Math.PI) / 180;
            const dx = Math.cos(rad) / 2;
            const dy = Math.sin(rad) / 2;
            return (
              <linearGradient
                key={`wa-plate-grad-${uid}-${layerIndex}`}
                id={`wa-plate-grad-${uid}-${layerIndex}`}
                x1={0.5 - dx}
                y1={0.5 - dy}
                x2={0.5 + dx}
                y2={0.5 + dy}
              >
                {[...layer.gradient.stops]
                  .sort((a, b) => a.offset - b.offset)
                  .map((stop) => (
                    <stop
                      key={`${stop.offset}-${stop.color}`}
                      offset={stop.offset}
                      stopColor={stop.color}
                    />
                  ))}
              </linearGradient>
            );
          })}
        </defs>
      )}
      {layers.map((layer, layerIndex) => (
        <path
          key={`wa-plate-${uid}-${layerIndex}`}
          d={layer.d}
          // A stroke-only layer (wood grain, plank border) must not be filled, exactly like the
          // exporter's `stroke()` branch.
          fill={
            layer.stroke
              ? 'none'
              : layer.gradient
                ? `url(#wa-plate-grad-${uid}-${layerIndex})`
                : (layer.fill ?? fill)
          }
          fillOpacity={layer.alpha}
          stroke={layer.stroke?.color}
          strokeWidth={layer.stroke?.width}
          strokeLinecap={layer.stroke ? 'round' : undefined}
          transform={`translate(${padded.width / 2} ${padded.height / 2 + layer.dy}) rotate(${
            (layer.tilt * 180) / Math.PI
          })`}
        />
      ))}
    </svg>
  );
};

/**
 * A plate behind a *sample* word, for a gallery tile.
 *
 * The tile used to author the plate for a fixed reference box and stretch it onto its own word, which
 * squashed the silhouette by up to 20 % — a preview that showed a different stroke from the one the
 * page would paint. The plate is now authored for the word the tile actually measured, at the tile's
 * own type size, so the shape is the page's shape and only the word's length differs. Before the
 * first measurement (and when server-rendering) the reference box is used, so there is a plate in the
 * first paint rather than a flash of bare text.
 */
const MeasuredWordArtPlatePreview: React.FC<{
  backdrop: WordArtBackdrop;
  uid: string;
  marker?: string;
  fontSize: number;
  children: React.ReactNode;
}> = ({ backdrop, uid, marker, fontSize, children }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      setMeasured((prev) =>
        prev && Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
          ? prev
          : { width, height }
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // A late web font changes the word's width, and the plate has to follow it.
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The page's per-line glyph box is `fontSize` tall and as wide as the letters (`lineGlyphBoxes`).
  // The *geometry* is authored for that box, while the CSS percentages are resolved against the
  // span's own box — the line box is ~25 % taller than the type, and padding around it drew a fatter
  // plate than any headline gets.
  const layout = measured && measured.width > 0 ? measured : null;
  const glyph = layout ? { width: layout.width, height: fontSize } : null;
  const plate = glyph
    ? wordArtBackdropLayers(backdrop, { x: 0, y: 0, width: glyph.width, height: glyph.height }, fontSize)
    : wordArtBackdropLayers(backdrop, WORDART_TILE_GLYPH_BOX, WORDART_REFERENCE_SIZE);
  const placement = plate
    ? wordArtPlatePlacement(plate.box, layout ? { x: 0, y: 0, ...layout } : WORDART_TILE_GLYPH_BOX)
    : undefined;

  return (
    <span ref={ref} className="relative inline-flex items-center justify-center max-w-full">
      {plate && placement && (
        <WordArtPlate plate={plate} uid={uid} marker={marker} style={placement} />
      )}
      {children}
    </span>
  );
};

export const WordArtPlatePreview: React.FC<{
  /** Nothing to paint for a style without a plate — skips layout measurement & ResizeObserver. */
  backdrop?: WordArtBackdrop;
  /** Unique per instance, for gradient ids. */
  uid: string;
  marker?: string;
  /** The tile's type size: the plate's padding is proportional to it, exactly like the page's. */
  fontSize: number;
  children: React.ReactNode;
}> = ({ backdrop, uid, marker, fontSize, children }) => {
  if (!backdrop) {
    return <span className="relative inline-flex items-center justify-center max-w-full">{children}</span>;
  }
  return (
    <MeasuredWordArtPlatePreview backdrop={backdrop} uid={uid} marker={marker} fontSize={fontSize}>
      {children}
    </MeasuredWordArtPlatePreview>
  );
};
