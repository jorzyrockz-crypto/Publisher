import React from 'react';
import type { WordArtBackdropLayer } from '../../utils/wordArt';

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
