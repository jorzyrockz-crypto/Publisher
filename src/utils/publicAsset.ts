/**
 * Resolve files copied from /public without assuming the app is hosted at the domain root.
 *
 * Vite sets BASE_URL from the configured `base` value:
 * - Vercel/root deployment: /
 * - GitHub Pages project deployment: /Publisher/
 */
export const publicAsset = (path: string): string => {
  const base = import.meta.env?.BASE_URL || '/';
  return `${base.replace(/\/?$/, '/')}${path.replace(/^\/+/, '')}`;
};
