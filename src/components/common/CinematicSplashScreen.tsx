import React, { useEffect, useState } from 'react';
import { BRAND, BRAND_GROUND, BRAND_PALETTE } from '../../constants/brand';
import { StudioPressLogo } from './StudioPressLogo';

/**
 * The first second of the app: the identity on its own ground.
 *
 * The mark is the official artwork, untouched — not a redrawn emblem, not a recoloured version of it. What the
 * screen adds is the ground it was designed against (the deep indigo of the icon), one soft bloom of its own
 * violet and one of its mint far behind it, the wordmark, and a progress thread in the palette. Nothing overlaps
 * the artwork, nothing animates its proportions, and the exit is a fade rather than a zoom because a logo that
 * lunges at you is not a premium one.
 *
 * Plays once per browser session, dismissable immediately with a click, Escape, Enter or Space. Under
 * `prefers-reduced-motion` everything holds still and the screen simply leaves.
 */
export const CinematicSplashScreen: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('studiopress_splash_seen') !== '1';
    } catch {
      return true;
    }
  });
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!visible) return;

    const dismiss = () => {
      setExiting(true);
      try {
        sessionStorage.setItem('studiopress_splash_seen', '1');
      } catch {
        // ignore storage errors
      }
      window.setTimeout(() => setVisible(false), 420);
    };

    const timer = window.setTimeout(dismiss, 1550);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') dismiss();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [visible]);

  if (!visible) return null;

  const handleSkip = () => {
    setExiting(true);
    try {
      sessionStorage.setItem('studiopress_splash_seen', '1');
    } catch {
      // ignore
    }
    window.setTimeout(() => setVisible(false), 400);
  };

  return (
    <div
      onClick={handleSkip}
      role="status"
      aria-label={`Loading ${BRAND.name}`}
      data-brand-splash="true"
      className={`fixed inset-0 z-[9999] flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ease-out ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{ backgroundColor: BRAND_GROUND }}
    >
      {/* The mark's own two colours, far away and very soft — light on the ground, not decoration on the logo. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[560px] w-[560px] rounded-full opacity-[0.28] blur-[110px] sp-splash-orb"
        style={{
          background: `radial-gradient(circle, ${BRAND_PALETTE.violet} 0%, transparent 68%)`,
          top: '12%',
          left: '22%',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full opacity-[0.16] blur-[110px] sp-splash-orb-delayed"
        style={{
          background: `radial-gradient(circle, ${BRAND_PALETTE.mint} 0%, transparent 70%)`,
          right: '20%',
          bottom: '14%',
        }}
      />

      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="sp-splash-logo">
          <StudioPressLogo size={104} />
        </div>

        <h1 className="sp-splash-title mt-6 text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">
          Studio
          <span
            style={{
              backgroundImage: `linear-gradient(92deg, ${BRAND_PALETTE.lavender} 0%, ${BRAND_PALETTE.mint} 100%)`,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            Press
          </span>
        </h1>

        <p className="sp-splash-sub mt-2 text-xs font-medium tracking-[0.14em] uppercase text-white/55 sm:text-[13px]">
          {BRAND.tagline} &bull; {BRAND.descriptor}
        </p>

        <div className="mt-8 h-[3px] w-44 overflow-hidden rounded-full bg-white/12">
          <div
            className="sp-splash-bar h-full rounded-full"
            style={{
              background: `linear-gradient(90deg, ${BRAND_PALETTE.lavender} 0%, ${BRAND_PALETTE.violet} 55%, ${BRAND_PALETTE.mint} 100%)`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
