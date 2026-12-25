import React, { useState } from 'react';
import { ChevronDown, Pipette } from 'lucide-react';
import { SmartPalette } from './SmartPalette';
import { ColourWheel } from './ColourWheel';
import { ColourCollections, type SmartColourCollections } from './ColourCollections';
import type { ColorTarget } from '../../utils/documentPalette';
import { sameColour, settledHex, wholeHex } from '../../utils/hexInput';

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

/**
 * The hex field: typed into, pasted into, and showing the colour in use — and those three have to agree.
 *
 * It used to be controlled by the colour alone and to accept only a whole `#rrggbb`, so the first key a person typed
 * was put back and a colour could be pasted but never typed. What is being typed is now the field's own — an *edit* —
 * until it ends:
 *
 *  - six digits (`#` or not) are applied the moment they are whole ({@link wholeHex}), as a paste always was, so the
 *    page shows them while they are typed;
 *  - anything else waits for the end of the edit — Enter, or leaving the field — because three digits may be the start
 *    of six: shorthand expands then ({@link settledHex}), and what is not a colour is dropped and the colour in use
 *    comes back;
 *  - an edit is over the moment a colour arrives that it did not apply (a swatch, the other tab, undo), so the field
 *    never shows text for a colour the element no longer has.
 *
 * `pick` is what a swatch calls too, so a colour typed here lands in the recent colours like any other.
 */
const HexField: React.FC<{ value: string; onPick: (hex: string) => void }> = ({ value, onPick }) => {
  const [edit, setEdit] = useState<{ text: string; applied: string | null } | null>(null);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    // The colour changed. If it is the one this edit just applied it is the edit's own echo; any other is somebody else's.
    setSeen(value);
    if (edit && !(edit.applied && sameColour(edit.applied, value))) setEdit(null);
  }

  const wanted = edit ? settledHex(edit.text) : null;
  /** Typed text that the element does not have yet: a half-typed colour, shorthand, or something that is not a colour. */
  const pending = edit !== null && (wanted === null || !sameColour(wanted, value));

  const type = (text: string) => {
    const whole = wholeHex(text);
    setEdit({ text, applied: whole ?? edit?.applied ?? null });
    if (whole && !sameColour(whole, value)) onPick(whole);
  };
  const settle = () => {
    setEdit(null);
    if (pending && wanted) onPick(wanted);
  };

  return (
    <input
      value={edit ? edit.text : value === 'transparent' ? '' : value}
      onChange={(e) => type(e.target.value)}
      // Clicking in selects the colour, so the next key replaces it instead of landing after it.
      onFocus={(e) => e.currentTarget.select()}
      onBlur={settle}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          settle();
        } else if (e.key === 'Escape' && pending) {
          // Drop the unapplied text and keep this Escape to ourselves: `PageCanvas` leaves framing mode on any Escape
          // that reaches `window`, and changing your mind about a colour is not a request to do that. With nothing
          // unapplied the Escape is not ours, and goes on as it always did.
          e.stopPropagation();
          setEdit(null);
        }
      }}
      placeholder="#161A22"
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      inputMode="text"
      aria-label="Hex colour value"
      className="w-full h-12 px-3 rounded-[12px] border border-[#d3c9f9] bg-white text-[16px] font-mono outline-none"
    />
  );
};

export interface ColourRole {
  id: string;
  label: string;
  /** Two letters, so Fill and Frame still read as different things at a glance. */
  glyph?: string;
}

interface SmartColourPanelProps {
  /** The colour in use, so the palette can mark it and the hex field can show it. */
  value: string;
  /**
   * `role` is present only when the colour came from the **Theme** group.
   *
   * That is the whole theming rule: a pick carrying a role *links* the field to it (so a scheme switch recolours
   * it); a pick without one writes the hex and leaves the field bespoke. No prompt, no hex matching.
   */
  onPick: (hex: string, role?: string) => void;
  /** What the colour is for — the palette filters swatches by contrast for this role. */
  target: ColorTarget;
  /** The roles this colour can take. Omitted: one colour, one meaning. */
  roles?: readonly ColourRole[];
  role?: string;
  onRole?: (id: string) => void;
  /** Taller on a tablet, where the panel is the whole interaction. */
  maxHeightClass?: string;
  /**
   * The wheel is in a drag: a preview, not a step.
   *
   * The panel is a *view* of the colour, and every `onPick` it makes is a committed write — one Undo each. A wheel
   * reports sixty positions in a gesture, so its owner has to bracket the drag: `begin` on the first move and
   * `end` on the last, which is exactly the `beginInteraction`/`endInteraction` pair a slider uses. Optional,
   * because a surface with no history to bracket (a gate, a plain form) has nothing to open.
   */
  beginColourGesture?: () => void;
  endColourGesture?: () => void;
  /**
   * The curated Collections section: six fixed moods of eight, and sixteen gradients.
   *
   * Optional as a *pair of answers*, not as a feature: the caller says what this surface can take a gradient on, what
   * is painted now, and who writes one. A surface that says nothing gets no section — a gate or a plain form has no
   * document to paint, and a "Gradients" pill that wrote nowhere would be the one control in this app that looks live
   * and does nothing.
   */
  collections?: SmartColourCollections;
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
  beginColourGesture,
  endColourGesture,
  collections,
}) => {
  const [recent, setRecent] = useState<string[]>(readRecent);
  /**
   * The wheel is folded away by default.
   *
   * The row it replaces was one circle wide; an open wheel is 216 px and would push the suggestions — the thing this
   * panel is *for* — off the first screen of a 296 px drawer. So the circle in the row is the colour in use and the
   * way in: the panel opens with the wheel already unfolded when the colour is bespoke, because that is a person who
   * is about to choose one.
   */
  const [wheelOpen, setWheelOpen] = useState(false);

  const pick = (hex: string, role?: string) => {
    onPick(hex, role);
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

  const hasEyeDropper =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { EyeDropper?: unknown }).EyeDropper);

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
          {/*
            The colour in use, and the way into the wheel. It used to be a `+` that re-picked the colour already
            there — the only button in this row that was not a colour, and the only one that changed nothing when
            pressed (it added the current colour to Recent, which pressing it twice already did). Now it is the
            colour selection itself: the swatch shows the colour, and pressing it unfolds every colour there is.
          */}
          <button
            type="button"
            title={wheelOpen ? 'Hide the colour wheel' : 'Pick any colour — colour wheel'}
            aria-label={wheelOpen ? 'Hide the colour wheel' : 'Pick any colour from the colour wheel'}
            aria-expanded={wheelOpen}
            onClick={() => setWheelOpen((open) => !open)}
            className={`relative w-11 h-11 rounded-full border flex items-center justify-center active:scale-95 transition cursor-pointer touch-manipulation ${
              wheelOpen ? 'border-[#6e56cf] ring-2 ring-[#d3c9f9]' : 'border-[#d3c9f9]'
            }`}
            style={{
              background:
                value === 'transparent'
                  ? 'repeating-conic-gradient(#e5e9ee 0% 25%, #ffffff 0% 50%) 50% / 10px 10px'
                  : value,
            }}
          >
            {/* A ring under a chevron, so the swatch stays readable whatever colour it is wearing. */}
            <span
              className="w-5 h-5 rounded-full bg-white/85 text-[#3d4854] flex items-center justify-center shadow-sm"
              aria-hidden="true"
            >
              <ChevronDown
                size={13}
                strokeWidth={3}
                className={`transition-transform ${wheelOpen ? 'rotate-180' : ''}`}
              />
            </span>
          </button>
          {hasEyeDropper && (
            <button
              type="button"
              title="Pick a colour from the screen"
              aria-label="Pick a colour from the screen"
              onClick={openEyedropper}
              className="w-11 h-11 rounded-full border border-[#d3c9f9] bg-white flex items-center justify-center text-[#4a5661] active:scale-95 transition cursor-pointer touch-manipulation"
            >
              <Pipette size={18} />
            </button>
          )}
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

      {wheelOpen && (
        <div className="rounded-[14px] border border-[#e2dcf7] bg-white/60 p-2.5">
          {/*
            A wheel pick is bespoke by definition: it is a colour the person chose, not a role they linked. So it
            goes through `pick` with no role, which is the same sentence every other swatch obeys.
          */}
          <ColourWheel
            value={value === 'transparent' ? '#ffffff' : value}
            label={role ? `${role} colour` : 'Colour'}
            onChange={(hex) => {
              if (beginColourGesture) {
                beginColourGesture();
              }
              pick(hex);
            }}
            onCommit={() => endColourGesture?.()}
          />
        </div>
      )}

      {collections && (
        <ColourCollections value={value} target={target} {...collections} />
      )}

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
        <HexField value={value} onPick={pick} />
      </div>
    </div>
  );
};
