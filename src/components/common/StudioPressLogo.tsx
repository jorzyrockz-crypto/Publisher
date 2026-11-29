import React from 'react';
import { BRAND } from '../../constants/brand';

interface StudioPressLogoProps {
  size?: number;
  className?: string;
  /** Opt out of the radius when a surface supplies its own mask (the splash's halo, for instance). */
  rounded?: boolean;
}

/**
 * The official mark: the delivered artwork, scaled.
 *
 * This used to be an SVG emblem *drawn* in code — a squircle, a dove, a palette arc — which was a decent guess
 * at a logo and not the logo. The identity is now the artwork the app ships
 * (`brand/studiopress-icon-master.png` → `public/brand/*`), so the component is an `<img>` with two jobs:
 *
 *   · **never distort it.** Width and height are the same number, `object-fit: contain`, and the intrinsic
 *     aspect is 1 — so no caller can stretch the hummingbird into a wide mark by passing one dimension.
 *   · **never dress it up.** The artwork already has its own ground, its own rim light and its own corner
 *     radius; the only thing this adds is the radius clip that removes the black matte it arrived on.
 *
 * `docs/identity.md`.
 */
export const StudioPressLogo: React.FC<StudioPressLogoProps> = ({
  size = 26,
  className = '',
  rounded = true,
}) => (
  <img
    src={BRAND.mark.src}
    srcSet={BRAND.mark.srcSet}
    // Square by definition: one number drives both axes.
    width={size}
    height={size}
    alt=""
    aria-hidden="true"
    data-brand-mark="true"
    draggable={false}
    decoding="async"
    className={`flex-shrink-0 select-none object-contain ${className}`}
    style={{
      width: size,
      height: size,
      borderRadius: rounded ? Math.round(size * BRAND.mark.radius) : undefined,
    }}
  />
);
