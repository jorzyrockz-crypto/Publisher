/**
 * The marker that tells the dark theme a surface is a document, not chrome.
 *
 * Dark mode is written against the utility classes the artwork is made of, so `html.dark .bg-white` repaints a
 * template's white sheet as a panel. Every one of those rules is scoped `:not([data-paper-canvas="true"] *)`, which
 * means the fix lives on the sheet: set this on the element that paints a page's own background, and the page keeps
 * the colours it was designed with while the app around it follows the theme.
 *
 * Shared from one module rather than written out at each call site: five renderers have to agree, and an attribute name
 * that is only ever retyped is an attribute name that will eventually be retyped wrong. Read by the component, so the
 * name also survives minification.
 */
export const PAPER_CANVAS = { 'data-paper-canvas': 'true' } as const;
