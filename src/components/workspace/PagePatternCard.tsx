import React, { useRef } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import {
  PATTERN_CATALOG,
  DEFAULT_BACKGROUND_PATTERN,
  buildPatternBackgroundStyle,
} from '../../utils/patternGenerator';
import { COLOR_SCHEMES } from '../../constants/colorSchemes';
import { DrawerCard as Card } from './DrawerCard';
import { DrawerSlider } from './DrawerSlider';
import type { PageBackgroundPattern } from '../../types/publisher';

/**
 * The page's seamless pattern, in the drawer.
 *
 * It lived only in the Inspector, 170 lines under “Seamless Background Pattern Generator”, which made the one
 * page control the drawer did not own also the one whose only home was the collapsed panel on the right. A
 * pattern is a page *fill*, and Page mode is where a page is edited — so the controls are here, beside Page fill,
 * and the Inspector's copy is deleted rather than duplicated (`docs/edit-panel.md`, step 7's rule).
 *
 * **This card moves no pixels.** The pattern is drawn by five readers — the page canvas, the preview card, the
 * page thumbnails, Design ideas, and the PNG/PDF exporter — all reading `page.backgroundPattern` through
 * `buildPatternBackgroundStyle`/`buildPatternSvg`. The card only writes that field, through the same
 * `setPageBackgroundPattern` the Inspector used, so a document edited here is the same document.
 *
 * Three things it is careful about:
 *
 *   · **Clear writes `undefined`, not `{ type: 'none' }`.** Both paint the same nothing, but `undefined` is a page
 *     a template can be re-coloured into, and it is what “no pattern” means everywhere else in the app.
 *   · **A drag is one undo step.** A range input reports every step, so forty pointer moves would be forty undo
 *     entries. The card takes one snapshot on pointer-down (`beginInteraction`, the same pair the canvas and the
 *     WordArt sliders use) and closes it on release.
 *   · **The swatches are drawn over the page's own fill.** A pattern is only legible against the colour under it;
 *     a catalogue shown on white would make a pale ink look fine and then vanish on the page.
 */
export const PagePatternCard: React.FC = () => {
  const {
    activePage,
    project,
    setPageBackgroundPattern,
    beginInteraction,
    endInteraction,
    openColourControl,
  } = usePublisher();

  const pattern = activePage.backgroundPattern;
  const active = Boolean(pattern && pattern.type !== 'none');
  /** What the sliders show: the pattern in hand, or the values a first press would seed. */
  const shown: PageBackgroundPattern = pattern ?? DEFAULT_BACKGROUND_PATTERN;
  const ground = activePage.backgroundColor || '#ffffff';
  const themeInk =
    COLOR_SCHEMES.find((scheme) => scheme.id === project.colorScheme)?.primary ??
    COLOR_SCHEMES[0].primary;

  /**
   * One commit — a tile press, Clear, or Match theme. A new tile seeds a readable size, as the Inspector did.
   *
   * `keepLink` because none of these is a colour choice: a tile, a size and a strength leave the ink where it is,
   * including whether it follows the theme. Only the drawer changes that, and `Match theme` below, which links.
   */
  const set = (next: PageBackgroundPattern | undefined) =>
    setPageBackgroundPattern(next, undefined, { keepLink: true });

  /*
   * One gesture, one undo step. The ref matters: a keyboard nudge fires `keydown` on every repeat, and without it
   * each repeat would take another snapshot and turn one held arrow into a pile of undo entries.
   */
  const dragging = useRef(false);
  const startDrag = () => {
    if (dragging.current) return;
    dragging.current = true;
    beginInteraction();
  };
  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    endInteraction();
  };

  /**
   * A slider wrote a value.
   *
   * On a bare page the first change also seeds the pattern — otherwise the cards below the catalogue (which only
   * exist once a pattern is on) would have nothing to drag, and a drag on nothing would write nothing. The seed
   * lands inside the gesture, so seed + drag are one undo step, and one Ctrl+Z removes both.
   */
  const write = (patch: Partial<PageBackgroundPattern>) => {
    set({ ...(pattern ?? DEFAULT_BACKGROUND_PATTERN), ...patch });
  };

  /** A slider, wired so its whole drag is one undo step. */
  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    format: (value: number) => string,
    resetTo: number,
    patch: (value: number) => Partial<PageBackgroundPattern>,
    step = 1,
    title?: string
  ) => (
    <div onPointerDown={startDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onKeyDown={startDrag} onKeyUp={endDrag}>
      <DrawerSlider
        label={label}
        title={title}
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        resetTo={resetTo}
        onChange={(next) => write(patch(next))}
      />
    </div>
  );

  return (
    <Card
      id="page-pattern"
      title="Pattern"
      hint={
        active
          ? 'Strength and weight are the tile itself; ink is the colour it is drawn in, on top of the page fill.'
          : 'A seamless tile behind everything on the page. It paints under the elements and exports with them.'
      }
    >
      <div className="space-y-2.5">
        {active && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => set(undefined)}
              className="text-[10.5px] font-semibold text-[#5c4bb8] hover:underline cursor-pointer"
              aria-label="Clear background pattern"
            >
              Clear
            </button>
          </div>
        )}

        {/* The catalogue, at a size a person can tell apart, over the page's real fill. */}
        <div className="grid grid-cols-5 gap-1.5">
          {PATTERN_CATALOG.map((tile) => {
            const isOn = pattern?.type === tile.id;
            const swatch: PageBackgroundPattern = { ...shown, type: tile.id, scale: 18, opacity: 0.45 };
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => set({ ...shown, type: tile.id })}
                aria-pressed={isOn}
                aria-label={`${tile.label} pattern`}
                title={tile.label}
                className={`h-9 rounded-[7px] border cursor-pointer transition ${
                  isOn
                    ? 'border-[#6e56cf] ring-2 ring-[#6e56cf]/25'
                    : 'border-[#e5e9ee] hover:border-[#c9bcf6]'
                }`}
                style={{ backgroundColor: ground, ...buildPatternBackgroundStyle(swatch) }}
              />
            );
          })}
        </div>

        {active && pattern && (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openColourControl({ kind: 'page-pattern-ink', label: 'Pattern ink' })}
                aria-label="Pattern ink colour"
                title="Pattern ink — smart colours"
                className="w-8 h-6 rounded-[6px] border border-[#e5e9ee] cursor-pointer flex-shrink-0"
                style={{ backgroundColor: pattern.color }}
              />
              <span className="font-mono text-[10.5px] font-semibold text-[#4a5661]">
                {pattern.color.toUpperCase()}
              </span>
              <button
                type="button"
                // `Match theme` *is* a theme pick, so it links the ink: the pattern keeps following the scheme
                // after the press, which is what the button promises. Any other pick — a swatch, the hex field,
                // the eyedropper — arrives with no role and unlinks it, which is why the two must go through the
                // same writer.
                onClick={() => setPageBackgroundPattern({ ...pattern, color: themeInk }, 'primary')}
                className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#f4f2ff] text-[#5c4bb8] hover:bg-[#efeafd] transition cursor-pointer"
                title="Use the document's theme colour"
              >
                Match theme
              </button>
            </div>

            {slider(
              'Tile size',
              pattern.scale,
              12,
              120,
              (value) => `${value}px`,
              DEFAULT_BACKGROUND_PATTERN.scale,
              (scale) => ({ scale }),
              1,
              'Pattern tile size'
            )}
            {slider(
              'Strength',
              Math.round(pattern.opacity * 100),
              5,
              100,
              (value) => `${value}%`,
              Math.round(DEFAULT_BACKGROUND_PATTERN.opacity * 100),
              (value) => ({ opacity: value / 100 }),
              1,
              'Pattern strength'
            )}
            {slider(
              'Weight',
              pattern.strokeWidth,
              1,
              8,
              (value) => `${value}px`,
              DEFAULT_BACKGROUND_PATTERN.strokeWidth,
              (strokeWidth) => ({ strokeWidth }),
              0.5,
              'Pattern stroke weight'
            )}
            {slider(
              'Angle',
              pattern.rotation,
              0,
              180,
              (value) => `${value}°`,
              DEFAULT_BACKGROUND_PATTERN.rotation,
              (rotation) => ({ rotation }),
              5,
              'Pattern rotation'
            )}
          </>
        )}
      </div>
    </Card>
  );
};
