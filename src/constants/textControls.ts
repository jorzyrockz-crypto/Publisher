/**
 * Which text controls the canvas bar routes through the edit panel.
 *
 * The bar keeps the controls that are one click and one outcome (bold, italic, the size
 * steppers, the alignment cycle). Anything that needs a value *picked* — the font, the colour
 * — opens here instead of cramming a picker into the pill.
 *
 * The four `wordart-*` sections are the same idea one level down: a WordArt headline's bar keeps
 * the direct actions (size, alignment, reset, remove) and hands the decisions — the preset, the
 * palette, the depth, the curve — to this panel, which has room for a slider and a gallery.
 */
export const TEXT_PANEL_SECTIONS_ENABLED = true;

export type TextControlSection =
  | 'type'
  | 'letters'
  | 'colour'
  | 'textbox'
  | 'wordart-presets'
  | 'wordart-fill'
  | 'wordart-effects'
  | 'wordart-curve'
  | 'wordart-backdrop';

export const TEXT_CONTROL_TITLES: Record<TextControlSection, string> = {
  type: 'Fonts',
  letters: 'Letters & spacing',
  colour: 'Text color',
  textbox: 'Text Box',
  'wordart-presets': 'WordArt presets',
  'wordart-fill': 'Fill & Stroke',
  'wordart-effects': '3D & Shadow',
  'wordart-curve': 'Curve',
  'wordart-backdrop': 'Backdrop',
};

/** True for the sections the WordArt panel owns. */
export const isWordArtSection = (section: TextControlSection | null): boolean =>
  Boolean(section && section.startsWith('wordart-'));
