/**
 * Generates `public/asset-packs/index.json` — a single discoverable catalog
 * of every built-in asset pack so external apps (GitHub Pages, jsDelivr,
 * Vercel, or local consumers) can enumerate kits without directory listing.
 *
 *   npm run packs:index          # write public/asset-packs/index.json
 *   npm run packs:index -- --check  # verify it is up to date
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PACKS_DIR = 'public/asset-packs';
const INDEX_PATH = join(PACKS_DIR, 'index.json');
const CHECK_ONLY = process.argv.includes('--check');

const dirs = readdirSync(PACKS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const packs = [];
for (const dir of dirs) {
  const manifestPath = join(PACKS_DIR, dir, 'manifest.json');
  if (!existsSync(manifestPath)) continue;
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
  const layers = {};
  for (const asset of assets) {
    const layer = asset.layer || 'other';
    layers[layer] = (layers[layer] ?? 0) + 1;
  }
  const previewAsset =
    assets.find((a) => a.layer === 'sticker' && a.thumb) ??
    assets.find((a) => a.thumb) ??
    null;

  packs.push({
    packId: manifest.packId || dir,
    name: manifest.name || dir,
    version: manifest.version || '1.0.0',
    count: assets.length,
    layers,
    manifestUrl: `./${dir}/manifest.json`,
    previewThumb: previewAsset ? `./${dir}/${previewAsset.thumb}` : null,
  });
}

const output = {
  version: 1,
  count: packs.length,
  totalAssets: packs.reduce((sum, p) => sum + p.count, 0),
  clipartCatalogUrl: '../assets/cliparts/school/catalog.json',
  packs,
};

const json = `${JSON.stringify(output, null, 2)}\n`;

if (CHECK_ONLY) {
  const current = existsSync(INDEX_PATH) ? readFileSync(INDEX_PATH, 'utf8') : '';
  if (current !== json) {
    console.error('✗ public/asset-packs/index.json is out of date — run `npm run packs:index`');
    process.exit(1);
  }
  console.log(`✓ public/asset-packs/index.json is up to date (${output.count} packs, ${output.totalAssets} assets)`);
  process.exit(0);
}

writeFileSync(INDEX_PATH, json, 'utf8');
console.log(`Wrote ${INDEX_PATH} (${output.count} packs, ${output.totalAssets} assets)`);
