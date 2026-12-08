import React from 'react';
import { usePublisher } from '../../context/PublisherContext';
import {
  CORNER_STYLES,
  DEFAULT_CORNER_RADII,
  PICTURE_DEFAULT_CORNER,
  clampCornerRadii,
  cornerCssRadius,
  cornerNeedsPath,
  cornerPath,
  cornerShapeOf,
  imageCornerShape,
  type CornerShape,
  type CornerStyle,
} from '../../utils/cornerShape';
import { DrawerCard as Card } from './DrawerCard';
import { DrawerSlider as Slider } from './DrawerSlider';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import type { ImageElement, ShapeElement } from '../../types/publisher';

/**
 * The Corners card: one control for shapes and pictures.
 *
 * It replaces `ShapePanel`'s radius slider and the picture's hard-coded "Rounded" mask, which were four different
 * mechanisms for one idea (see `utils/cornerShape.ts` for the history). Everything here writes `cornerShape` and,
 * for a shape, keeps `cornerRadius` in step — so the canvas's yellow handle, the export and this slider are one
 * number rather than three.
 *
 * Two things it says out loud rather than hiding:
 *
 *   · **Cut and Squircle have no shadow.** They are drawn with a clip path (`border-radius` cannot chamfer or
 *     superellipse), and a clip path clips the drop shadow too. The card says so and disables Glow instead of
 *     leaving a shadow that silently vanishes when the style is chosen.
 *   · **A polygon frame wins.** A star or a heart already has corners of its own; the card explains that and is
 *     still shown, so the control does not disappear and leave the user hunting for it.
 */

type CornerTarget = {
  cornerShape?: CornerShape;
  cornerRadius?: number;
  adjustValue?: number;
  width: number;
  height: number;
};

const asNumbers = (radii: readonly number[]): [number, number, number, number] => [
  radii[0] ?? 0,
  radii[1] ?? 0,
  radii[2] ?? 0,
  radii[3] ?? 0,
];

/** A tile's preview: the style drawn at 34 px on a small canvas, using the same path the renderers use. */
const StylePreview: React.FC<{ style: CornerStyle; active: boolean }> = ({ style, active }) => {
  const w = 34;
  const h = 24;
  const d = cornerPath({ style, radii: [7, 7, 7, 7] }, w, h);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="overflow-visible">
      <path
        d={d}
        fill={active ? '#6e56cf' : '#e6e1fb'}
        stroke={active ? '#5c4bb8' : '#c9c2e6'}
        strokeWidth={1}
      />
    </svg>
  );
};

export const CornerPanel: React.FC<{ element: ShapeElement | ImageElement }> = ({ element }) => {
  const { updateElement } = usePublisher();

  const isPicture = element.type === 'image';
  const picture = isPicture ? (element as ImageElement) : null;
  /*
   * What each kind starts from. A picture's default is 24 px — the value the "Rounded" mask painted — so switching
   * it to a real corner control changes nothing it looked like, only what it can now do.
   */
  const resolved: CornerShape = isPicture
    ? imageCornerShape(element as ImageElement, element.width, element.height) ?? PICTURE_DEFAULT_CORNER
    : cornerShapeOf(element as ShapeElement, element.width, element.height);

  const style = resolved.style;
  const radii = asNumbers(resolved.radii);
  const linked = resolved.linked !== false;
  const maxRadius = Math.round(Math.min(element.width, element.height) / 2);
  const noShadow = cornerNeedsPath(resolved);

  const patch = (next: Partial<CornerShape>) =>
    updateElement(element.id, { cornerShape: { ...resolved, ...next } });

  /** One slider moves all four, proportionally, so a linked ticket keeps its shape as it grows. */
  const setLinkedRadius = (value: number) => patch({ radii: [value, value, value, value], linked: true });

  const setCorner = (index: number, value: number) => {
    const next = asNumbers(radii);
    next[index] = value;
    patch({ radii: next });
  };

  const setStyle = (next: CornerStyle) => {
    /*
     * A style press is one write, and it carries the radii with it: Square is four zeroes, and every other style
     * keeps the radius the shape already had so pressing "Round" on a 12 px rectangle does not silently become a
     * 24 px one. A shape that has never had a radius gets the drawer's own 12.
     */
    const target = next === 'square' ? [0, 0, 0, 0] : radii.some((radius) => radius > 0) ? radii : DEFAULT_CORNER_RADII;
    patch({ style: next, radii: asNumbers(target) });
  };

  // The legacy slider on a shape is gone; the shape's own `cornerRadius` follows this control so the canvas handle
  // and every reader of the old field stay in step.
  const writeShapeRadius = (value: number) => {
    if (isPicture) {
      setLinkedRadius(value);
      return;
    }
    updateElement(element.id, {
      cornerShape: { ...resolved, radii: [value, value, value, value], linked: true },
      cornerRadius: value,
    });
  };

  const cornerLabels = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];

  return (
    <>
      <Card
        title="Corners"
        id="corners"
        hint={
          noShadow
            ? 'Cut and Squircle are drawn as a clip path, and a clip path clips a shadow — Glow is off while this style is on.'
            : 'Corner radius is in pixels and follows the shape as it resizes.'
        }
      >
        <div className="grid grid-cols-3 gap-1">
          {CORNER_STYLES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setStyle(option.id)}
              aria-pressed={style === option.id}
              title={option.hint}
              className={`${CHIP(style === option.id)} flex flex-col items-center justify-center gap-1 h-auto py-1.5`}
            >
              <StylePreview style={option.id} active={style === option.id} />
              <span className="text-[10px] leading-none">{option.label}</span>
            </button>
          ))}
        </div>

        {/*
          The one sentence a picture needs when it is cropped to a polygon: a star has corners already, and rounding
          them is a different shape rather than a rounded one.
        */}
        {picture && picture.maskShape && picture.maskShape !== 'none' && picture.maskShape !== 'rounded' && (
          <p className="text-[10px] leading-snug text-[#b45309]">
            This picture is cropped to a {picture.maskShape}. Its frame comes from that shape — choose Plain in Crop
            to shape to use corners instead.
          </p>
        )}

        <div>
          <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold text-[#4a5661]">
            <span>{linked ? 'All corners' : 'Corner radius'}</span>
            <button
              type="button"
              onClick={() => patch({ linked: !linked })}
              aria-pressed={!linked}
              className="text-[10px] font-semibold text-[#5c4bb8] hover:underline cursor-pointer"
              title={linked ? 'Set each corner on its own' : 'Move all four corners together'}
            >
              {linked ? 'Set each corner' : 'Link all four'}
            </button>
          </div>
          {linked ? (
            <Slider
              label="Corner radius"
              value={radii[0]}
              min={0}
              max={Math.max(1, maxRadius)}
              format={(value) => `${Math.round(value)}px`}
              resetTo={0}
              onChange={writeShapeRadius}
            />
          ) : (
            <div className="grid grid-cols-2 gap-x-2 gap-y-1">
              {radii.map((radius, index) => (
                <Slider
                  key={cornerLabels[index]}
                  label={`${cornerLabels[index]} radius`}
                  title={`${cornerLabels[index]} corner radius`}
                  value={radius}
                  min={0}
                  max={Math.max(1, maxRadius)}
                  format={(value) => `${Math.round(value)}px`}
                  resetTo={0}
                  onChange={(value) => setCorner(index, value)}
                />
              ))}
            </div>
          )}
          {/*
            The same numbers the slider writes, as a "what will this actually draw" line: the panel clamps radii to
            the box exactly as the renderers do, so a 200 px slider on a 40 px box is not promising something the
            picture will not do.
          */}
          <p className="mt-1 text-[9.5px] leading-snug text-[#9aa4af]">
            Drawn at {clampCornerRadii(radii, element.width, element.height).map((value) => Math.round(value)).join(' · ')} px
            {cornerCssRadius({ ...resolved, radii }, element.width, element.height) === undefined && noShadow
              ? ' — as a path.'
              : ' — as a radius.'}
          </p>
        </div>
      </Card>
    </>
  );
};
