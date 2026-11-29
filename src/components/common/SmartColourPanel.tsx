import React, { useState } from 'react';
import { Pipette, Plus } from 'lucide-react';
import { SmartPalette } from './SmartPalette';
import type { ColorTarget } from '../../utils/documentPalette';

const RECENT_KEY = 'ms_publisher_recent_colours_v1';

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.filter((c) => typeof c === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#6a7682] mb-1.5">
    {children}
  </div>
);

export interface ColourRole {
  id: string;
  label: string;
  /** Two letters, so Fill and Frame still read as different things at a glance. */
  glyph?: string;
}

interface SmartColourPanelProps {
  /** The colour in use, so the palette can mark it and the hex field can show it. */
  value: string;
  onPick: (hex: string) => void;
  /** What the colour is for — the palette filters swatches by contrast for this role. */
  target: ColorTarget;
  /** The roles this colour can take. Omitted: one colour, one meaning. */
  roles?: readonly ColourRole[];
  role?: string;
  onRole?: (id: string) => void;
  /** Taller on a tablet, where the panel is the whole interaction. */
  maxHeightClass?: string;
}

/**
 * The Smart Colour panel: one colour, chosen well.
 *
 * This is the whole of what a colour control needs — the document's own palette (mined colours,
 * harmonies of its dominant hue, contrast-filtered for the role), the recent colours, the system
 * eyedropper, a hex field. It is a *panel*, not a popover: it needs height, a scrollbar and 48 px
 * targets, none of which fit in a floating pill, and every toolbar that colours something now opens
 * this in the drawer instead of folding the same palette into 200 px of popover.
 *
 * Extracted so there is exactly one implementation. The canvas bar, the WordArt rows, the Edit drawer
 * and the text panel all point here, so "suggestions" can never mean four different things again.
 */
export const SmartColourPanel: React.FC<SmartColourPanelProps> = ({
  value,
  onPick,
  target,
  roles,
  role,
  onRole,
  maxHeightClass = 'max-h-[46vh]',
}) => {
  const [recent, setRecent] = useState<string[]>(readRecent);

  const pick = (hex: string) => {
    onPick(hex);
    setRecent((prev) => {
      const next = [hex, ...prev.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // storage is optional here
      }
      return next;
    });
  };

  const openEyedropper = () => {
    const Ctor = (
      window as unknown as {
        EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
      }
    ).EyeDropper;
    if (!Ctor) return;
    void new Ctor()
      .open()
      .then((result) => pick(result.sRGBHex))
      .catch(() => undefined);
  };

  return (
    <div className="space-y-3">
      {roles && (
        <div>
          <SectionLabel>Applies to</SectionLabel>
          <div className="grid gap-1.5 p-1.5 rounded-[14px] bg-[#f1eff9] border border-[#e2dcf7]" style={{ gridTemplateColumns: `repeat(${roles.length}, minmax(0, 1fr))` }}>
            {roles.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onRole?.(option.id)}
                aria-pressed={role === option.id}
                className={`min-h-[48px] rounded-[10px] flex flex-col items-center justify-center gap-0.5 transition cursor-pointer active:scale-95 touch-manipulation ${
                  role === option.id ? 'bg-white text-[#5c4bb8] shadow-xs' : 'text-[#4a5661]'
                }`}
              >
                <span className="text-[17px] font-bold leading-none">{option.glyph ?? 'Aa'}</span>
                <span className="text-[11px] font-semibold">{option.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <SectionLabel>Current colours</SectionLabel>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            title="Keep this colour"
            aria-label="Keep this colour"
            onClick={() => pick(value === 'transparent' ? '#111827' : value)}
            className="w-11 h-11 rounded-full border border-[#d3c9f9] bg-white flex items-center justify-center text-[#4a5661] active:scale-95 transition cursor-pointer touch-manipulation"
          >
            <Plus size={18} />
          </button>
          <button
            type="button"
            title="Pick a colour from the screen"
            aria-label="Pick a colour from the screen"
            onClick={openEyedropper}
            className="w-11 h-11 rounded-full border border-[#d3c9f9] bg-white flex items-center justify-center text-[#4a5661] active:scale-95 transition cursor-pointer touch-manipulation"
          >
            <Pipette size={18} />
          </button>
          <span
            title={value}
            aria-label={`Current colour ${value}`}
            className="w-11 h-11 rounded-full border-2 border-white ring-2 ring-[#6e56cf]"
            style={{
              background:
                value === 'transparent'
                  ? 'repeating-conic-gradient(#e5e9ee 0% 25%, #ffffff 0% 50%) 50% / 10px 10px'
                  : value,
            }}
          />
          {recent.slice(0, 5).map((hex) => (
            <button
              key={hex}
              type="button"
              title={hex}
              aria-label={`Recent colour ${hex}`}
              onClick={() => pick(hex)}
              className="w-11 h-11 rounded-full border border-[#e5e9ee] active:scale-95 transition cursor-pointer touch-manipulation"
              style={{ background: hex }}
            />
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>Suggestions</SectionLabel>
        <SmartPalette
          value={value}
          target={target}
          onSelect={pick}
          showHeader={false}
          size="touch"
          maxHeightClass={maxHeightClass}
        />
      </div>

      <div>
        <SectionLabel>Hex</SectionLabel>
        <input
          value={value === 'transparent' ? '' : value}
          onChange={(e) => {
            const next = e.target.value.trim();
            if (/^#[0-9a-fA-F]{6}$/.test(next)) pick(next);
          }}
          placeholder="#161A22"
          spellCheck={false}
          inputMode="text"
          aria-label="Hex colour value"
          className="w-full h-12 px-3 rounded-[12px] border border-[#d3c9f9] bg-white text-[16px] font-mono outline-none"
        />
      </div>
    </div>
  );
};
