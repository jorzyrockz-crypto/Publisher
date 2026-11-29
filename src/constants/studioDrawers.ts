/**
 * The Designer shell's drawer identity.
 *
 * These names used to live in `DesignerToolRail` alone. They moved here because the drawer is now
 * something other parts of the app can *ask for* — Home's Story Kit card, for instance, opens the
 * editor with the Tools drawer already showing the kit, the way the ribbon build opened the docked
 * asset-pack column. A component importing a type back out of another component would have made
 * that request circular; a constant module keeps the two ends pointing at the same names.
 */
export const DESIGNER_DRAWER_TABS = [
  'edit',
  'text',
  'media',
  'stock',
  'tools',
  'visuals',
  'collage',
  'brand',
  'pages',
  'settings',
] as const;

export type DesignerDrawerTab = (typeof DESIGNER_DRAWER_TABS)[number];
