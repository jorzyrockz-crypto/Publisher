import React, { useCallback, useMemo, useRef, useState } from 'react';

/**
 * A colour wheel, drawn rather than downloaded.
 *
 * The panel needs one thing a `+` and a hex field cannot give it: the *shape* of a colour, so that "a bit warmer",
 * "less of that" and "the same but darker" are gestures rather than numbers. A wheel is also the control a teacher
 * arriving from Canva, Figma or Word already knows.
 *
 * **Colour field, not a selector.** The disc is an HSV wheel whose saturation runs out with the radius, so it
 * carries the hue *and* the strength of the colour in one disc; the bar beside it is the value. That pair is the
 * whole of HSV — three coordinates, two controls, every colour reachable — and it is why this needs no second ring
 * for brightness. The disc is painted by one `<canvas>` at device resolution: a CSS gradient could fake the hue but
 * not the radius, and an SVG needs a mesh nothing here can generate cheaply.
 *
 * **What it writes.** `onChange` during a drag (a preview), `onCommit` once when the gesture ends. The panel turns
 * the first into transient writes and the second into the step that closes the undo entry — so dragging round the
 * wheel is one Undo, not sixty, which is the same contract every slider in this app has.
 */

/* ------------------------------------------------------------------ */
/* HSV, and the one conversion the wheel needs                        */
/* ------------------------------------------------------------------ */

export interface Hsv {
  /** Degrees, 0–360. */
  h: number;
  /** 0–1. */
  s: number;
  /** 0–1. */
  v: number;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** HSV → `#rrggbb`, lowercase, which is what every colour field in the document stores. */
export const hsvToHex = ({ h, s, v }: Hsv): string => {
  const hue = ((h % 360) + 360) % 360;
  const c = clamp(v) * clamp(s);
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = clamp(v) - c;
  const [r, g, b] =
    hue < 60
      ? [c, x, 0]
      : hue < 120
        ? [x, c, 0]
        : hue < 180
          ? [0, c, x]
          : hue < 240
            ? [0, x, c]
            : hue < 300
              ? [x, 0, c]
              : [c, 0, x];
  const hex = (n: number) =>
    Math.round(clamp(n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
};

/** `#rrggbb` → HSV. Anything that is not a six-digit hex becomes the wheel's home position. */
export const hexToHsv = (hex: string): Hsv => {
  const match = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!match) return { h: 235, s: 0, v: 1 };
  const int = parseInt(match[1], 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : delta / max, v: max };
};

/**
 * The disc's own orientation, in degrees, at the left of the ring's hues.
 *
 * 235° puts the scheme's indigo at the top of the wheel, which is where the eye lands first and where the colour in
 * most of these documents lives. It is only a rotation — every hue is still on the ring — because a wheel starting
 * at red is a wheel whose top is the colour nobody here uses.
 */
const WHEEL_START = 235;

/** Screen angle (0 at 12 o'clock, clockwise) → hue. The inverse of `screenAngleOf`. */
const hueAt = (screenAngle: number) => (((screenAngle + WHEEL_START) % 360) + 360) % 360;

/** Hue → screen angle (0 at 12 o'clock, clockwise). `hueAt` reads it back unchanged. */
const screenAngleOf = (hue: number) => (((hue - WHEEL_START) % 360) + 360) % 360;

/* ------------------------------------------------------------------ */
/* The wheel                                                          */
/* ------------------------------------------------------------------ */

/**
 * `cacheVersion` exists because the disc does not depend on the colour: it is the same wheel for every pick. Without
 * it the canvas would be repainted on every pointer move of a drag, for a picture that cannot have changed.
 */
let discCache: HTMLCanvasElement | null = null;
const DISC_CACHE_VERSION = 'hsv-wheel-1';
let discCacheKey = '';

const paintDisc = (size: number): HTMLCanvasElement | null => {
  // `document` is not there when this module is imported under SSR or in a gate's module load; the disc is then
  // simply not painted, and the wheel keeps a CSS fallback underneath it.
  if (typeof document === 'undefined') return null;
  const key = `${DISC_CACHE_VERSION}:${size}`;
  if (discCache && discCacheKey === key) return discCache;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const radius = size / 2;
  const image = context.createImageData(size, size);
  const data = image.data;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x + 0.5 - radius;
      const dy = y + 0.5 - radius;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const index = (y * size + x) * 4;
      if (distance > radius) {
        data[index + 3] = 0;
        continue;
      }
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      const [r, g, b] = hexToRgbTriplet(hsvToHex({ h: hueAt(angle), s: distance / radius, v: 1 }));
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      // A hair of anti-aliasing on the rim: a hard circle against white looks like a sticker, not a wheel.
      data[index + 3] = Math.round(clamp((radius - distance) / 1.2) * 255);
    }
  }
  context.putImageData(image, 0, 0);
  discCache = canvas;
  discCacheKey = key;
  return canvas;
};

const hexToRgbTriplet = (hex: string): [number, number, number] => {
  const int = parseInt(hex.slice(1), 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
};

export interface ColourWheelProps {
  /** The colour the field holds now. */
  value: string;
  /** Every move of a drag — a preview. */
  onChange: (hex: string) => void;
  /** The gesture ended: the colour is final, and this is where the undo entry closes. */
  onCommit: (hex: string) => void;
  /** What the colour is for, so the wheel can be announced properly ("Fill colour"). */
  label?: string;
  /** Which way the boundary blurs: 0–1 of the visible band that fades into `wheelFade`. */
  wheelFade?: number;
  /** Hides the numeric readout where space is tight. */
  compact?: boolean;
}

/**
 * The wheel itself: a saturation/value disc, a value bar, and a readout.
 *
 * Deliberately uncontrolled between gestures: HSV is held in state so a drag is smooth and hue survives a trip
 * through black or white (a hex cannot remember the hue of `#000000`, and a wheel that snapped back to red every
 * time you touched the bottom of the bar would be unusable). The state re-seeds from `value` whenever the colour
 * changes from outside — a swatch, the hex field, undo — which is the same "whose edit is this?" rule the hex field
 * in `SmartColourPanel` already follows.
 */
export const ColourWheel: React.FC<ColourWheelProps> = ({
  value,
  onChange,
  onCommit,
  label = 'Colour',
  wheelFade = 0.18,
  compact = false,
}) => {
  const [draft, setDraft] = useState<Hsv>(() => hexToHsv(value));
  const [seen, setSeen] = useState(value);
  const [dragging, setDragging] = useState(false);
  const discRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  /**
   * The disc's size, measured rather than fixed.
   *
   * The panel lives in a 296 px drawer (≈250 px of content) and in a full-width tablet pane. A hard 216 px disc
   * overflows the drawer and looks lost on the tablet, so it takes what the column can give: the bar and its
   * gutter are reserved, and the disc is the rest, bounded at both ends so it is neither a postage stamp nor a
   * full-screen circle. The disc cache is keyed by size, so a resize repaints once and then stays cached.
   */
  const [discSize, setDiscSize] = useState(184);

  // A colour that arrived from somewhere else wins — including the echo of the write this wheel just made, which
  // matches `draft` and so changes nothing.
  if (value !== seen) {
    setSeen(value);
    const incoming = hexToHsv(value);
    // Keep the hue the user was working with when the incoming colour is black or a grey: the hex cannot carry it,
    // and losing it would make the marker jump across the wheel on the way down the value bar.
    setDraft((prev) =>
      incoming.s === 0 || incoming.v === 0
        ? { ...incoming, h: prev.h }
        : incoming
    );
  }

  const paint = useCallback(() => {
    const canvasSize = discSize;
    const disc = paintDisc(canvasSize);
    const canvas = discRef.current;
    if (!disc || !canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(canvasSize * dpr)) {
      canvas.width = Math.round(canvasSize * dpr);
      canvas.height = Math.round(canvasSize * dpr);
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, canvasSize, canvasSize);
    context.drawImage(disc, 0, 0, canvasSize, canvasSize);
  }, [discSize]);

  React.useEffect(() => {
    const node = wrapRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const width = node.clientWidth;
      if (!width) return;
      setDiscSize(Math.round(Math.min(240, Math.max(132, width - 50))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Painted on mount, and again only when the size actually changes (or the panel is re-created).
  React.useEffect(paint, [paint]);

  const radius = discSize / 2;

  /** Where the marker sits for the current hue and saturation — the inverse of `hueAt`. */
  const marker = useMemo(() => {
    // `screenAngleOf` is degrees from 12 o'clock clockwise; atan2/cos/sin measure from 3 o'clock, hence the −90.
    const radians = ((screenAngleOf(draft.h) - 90) * Math.PI) / 180;
    return {
      x: radius + Math.cos(radians) * draft.s * radius,
      y: radius + Math.sin(radians) * draft.s * radius,
    };
  }, [draft.h, draft.s, radius]);

  const fromPointer = (clientX: number, clientY: number): Hsv => {
    const canvas = discRef.current;
    if (!canvas) return draft;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = clientX - rect.left - cx;
    const dy = clientY - rect.top - cy;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    return {
      h: hueAt(angle),
      // A press outside the disc is still a vote for "this hue": the distance is clamped, not ignored, so dragging
      // past the rim keeps you on it instead of stopping dead.
      s: clamp(distance / (rect.width / 2)),
      v: 1,
    };
  };

  const startGesture = () => {
    draggingRef.current = true;
    setDragging(true);
  };
  const endGesture = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    onCommit(hsvToHex(draft));
  };

  const applyDraft = (next: Hsv) => {
    setDraft(next);
    onChange(hsvToHex(next));
  };

  const hex = hsvToHex(draft);
  const pureHue = hsvToHex({ h: draft.h, s: 1, v: 1 });

  return (
    <div className="flex flex-col gap-2" ref={wrapRef}>
      <div className="flex items-start gap-2.5">
        <div className="relative flex-shrink-0">
          <canvas
            ref={discRef}
            role="slider"
            tabIndex={0}
            aria-label={`${label} hue and saturation`}
            aria-valuemin={0}
            aria-valuemax={359}
            aria-valuenow={Math.round(draft.h)}
            aria-valuetext={`Hue ${Math.round(draft.h)} degrees, ${Math.round(draft.s * 100)}% saturation, ${hex.toUpperCase()}`}
            width={discSize}
            height={discSize}
            style={{ width: discSize, height: discSize, touchAction: 'none' }}
            className="rounded-full cursor-crosshair touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              startGesture();
              applyDraft(fromPointer(event.clientX, event.clientY));
            }}
            onPointerMove={(event) => {
              if (!draggingRef.current) return;
              applyDraft(fromPointer(event.clientX, event.clientY));
            }}
            onPointerUp={endGesture}
            onPointerCancel={endGesture}
            onLostPointerCapture={endGesture}
            onKeyDown={(event) => {
              // The keyboard has to reach every colour too: arrows walk the hue, Shift+arrows move faster.
              const step = event.shiftKey ? 12 : 2;
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                const next = {
                  ...draft,
                  h: (draft.h + (event.key === 'ArrowRight' ? step : -step) + 360) % 360,
                };
                setDraft(next);
                onCommit(hsvToHex(next));
              } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault();
                const next = {
                  ...draft,
                  s: clamp(draft.s + (event.key === 'ArrowUp' ? step : -step) / 100),
                };
                setDraft(next);
                onCommit(hsvToHex(next));
              }
            }}
          />
          {/* The marker: a ring on the disc, white outside and dark inside so it reads on every colour. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute w-[18px] h-[18px] rounded-full border-2 border-white -translate-x-1/2 -translate-y-1/2"
            style={{
              left: marker.x,
              top: marker.y,
              boxShadow: `0 0 0 1px rgba(22,26,34,0.55)${dragging ? ', 0 0 0 4px rgba(255,255,255,0.35)' : ''}`,
              background: hex,
            }}
          />
          {/* A fade at the rim, so the disc sits inside the panel instead of being a pasted circle. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              boxShadow: 'inset 0 0 0 1px rgba(22,26,34,0.10)',
              background: `radial-gradient(circle at 50% 50%, transparent 0%, transparent ${Math.round(
                (1 - wheelFade) * 100
              )}%, rgba(255,255,255,0.9) 100%)`,
            }}
          />
        </div>

        {/* Value: the third coordinate, and the only one a wheel cannot show. As tall as the disc, so the two read
            as one control rather than a wheel with a stub beside it. */}
        <div
          className="relative w-[38px] flex-shrink-0 rounded-full overflow-hidden border border-black/10 cursor-pointer touch-manipulation"
          style={{
            height: discSize,
            background: `linear-gradient(to top, #000000, ${pureHue})`,
            touchAction: 'none',
          }}
          role="slider"
          tabIndex={0}
          title="Brightness"
          aria-label={`${label} brightness`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(draft.v * 100)}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            startGesture();
            const rect = event.currentTarget.getBoundingClientRect();
            applyDraft({ ...draft, v: clamp(1 - (event.clientY - rect.top) / rect.height) });
          }}
          onPointerMove={(event) => {
            if (!draggingRef.current) return;
            const rect = event.currentTarget.getBoundingClientRect();
            applyDraft({ ...draft, v: clamp(1 - (event.clientY - rect.top) / rect.height) });
          }}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onLostPointerCapture={endGesture}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            const next = { ...draft, v: clamp(draft.v + (event.key === 'ArrowUp' ? 5 : -5) / 100) };
            setDraft(next);
            onCommit(hsvToHex(next));
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 h-[3px] -translate-y-1/2 bg-white"
            style={{ top: `${(1 - draft.v) * 100}%`, boxShadow: '0 0 0 1px rgba(22,26,34,0.45)' }}
          />
        </div>
      </div>

      {/* The colour the wheel has reached, and what it is called: the same pair the row above shows, so a pick is
          never made blind. */}
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="w-6 h-6 rounded-full border border-black/10 flex-shrink-0"
          style={{ background: hex }}
        />
        {compact ? (
          <span className="font-mono text-[10.5px] font-semibold text-[#4a5661]">{hex.toUpperCase()}</span>
        ) : (
          <>
            <span className="font-mono text-[11px] font-semibold text-[#3d4854]">{hex.toUpperCase()}</span>
            <span className="ml-auto text-[9.5px] text-[#8d99a5]">
              {Math.round(draft.h)}° · {Math.round(draft.s * 100)}% · {Math.round(draft.v * 100)}%
            </span>
          </>
        )}
      </div>
    </div>
  );
};
