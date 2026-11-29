import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const port = 4178;
const baseUrl = `http://127.0.0.1:${port}`;
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  stdio: 'inherit',
  env: { ...process.env, BROWSER: 'none' },
});
let browser;

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {}
    await delay(500);
  }
  throw new Error('Vite did not become ready on port ' + port);
}

async function assertNoHorizontalOverflow(page, label) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  if (dimensions.document > dimensions.viewport + 1 || dimensions.body > dimensions.viewport + 1) {
    throw new Error(`${label}: horizontal overflow — ${JSON.stringify(dimensions)}`);
  }
}

async function assertPageFitsCanvas(page, label) {
  const bounds = await page.evaluate(() => {
    const viewport = document.querySelector('[data-canvas-viewport="true"]');
    const paper = document.querySelector('.print-page');
    if (!viewport || !paper) return null;
    const v = viewport.getBoundingClientRect();
    const p = paper.getBoundingClientRect();
    return {
      viewport: { left: v.left, top: v.top, right: v.right, bottom: v.bottom },
      paper: { left: p.left, top: p.top, right: p.right, bottom: p.bottom },
      paperWidth: p.width,
      paperHeight: p.height,
    };
  });
  if (!bounds) throw new Error(`${label}: canvas viewport or page is missing`);
  const tolerance = 3;
  if (
    bounds.paperWidth < 80 ||
    bounds.paperHeight < 100 ||
    bounds.paper.left < bounds.viewport.left - tolerance ||
    bounds.paper.top < bounds.viewport.top - tolerance ||
    bounds.paper.right > bounds.viewport.right + tolerance ||
    bounds.paper.bottom > bounds.viewport.bottom + tolerance
  ) {
    throw new Error(`${label}: page is clipped or not fitted in canvas — ${JSON.stringify(bounds)}`);
  }
}

try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  await mkdir('artifacts/browser-visual', { recursive: true });
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'laptop', width: 1280, height: 800 },
    { name: 'tablet-portrait', width: 768, height: 1024 },
    { name: 'phone', width: 390, height: 844 },
  ];
  let checks = 0;

  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'What will you design today?' }).waitFor({ state: 'visible', timeout: 20000 });
    const splash = page.locator('[data-brand-splash="true"]');
    if (await splash.count()) {
      await splash.click();
      await splash.waitFor({ state: 'detached', timeout: 5000 });
    }
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `artifacts/browser-visual/${viewport.name}-home.png`, fullPage: false });
    await assertNoHorizontalOverflow(page, viewport.name + ' home');
    if (viewport.width < 600) {
      const stripCanScroll = await page.getByRole('group', { name: 'Start a design' }).evaluate((el) => el.scrollWidth > el.clientWidth);
      if (!stripCanScroll) throw new Error('phone home: shortcut strip should scroll horizontally');
    }
    checks += 3;

    const search = page.getByRole('searchbox', { name: 'Search templates' });
    await search.fill('reading');
    const searchStatus = page.locator('[role="status"][aria-live="polite"]');
    await searchStatus.waitFor({ state: 'attached' });
    await page.waitForFunction(() => document.querySelector('[role="status"][aria-live="polite"]')?.textContent?.includes('templates match'));
    await search.fill('');
    await page.getByRole('button', { name: 'Blank Canvas' }).click();
    await page.locator('.print-page').first().waitFor({ state: 'visible', timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    await assertNoHorizontalOverflow(page, viewport.name + ' editor');
    await assertPageFitsCanvas(page, viewport.name + ' editor');
    if (viewport.width < 1024) {
      const openDrawer = page.getByRole('button', { name: 'Open the studio drawer' });
      await openDrawer.click();
      await page.getByRole('button', { name: 'Collapse drawer' }).waitFor({ state: 'visible' });
      await page.getByRole('button', { name: 'Collapse drawer' }).click();
      await openDrawer.waitFor({ state: 'visible' });
    }
    await page.screenshot({ path: `artifacts/browser-visual/${viewport.name}-editor.png`, fullPage: false });
    if (pageErrors.length) throw new Error(`${viewport.name}: browser runtime errors — ${pageErrors.join('; ')}`);
    checks += viewport.width < 1024 ? 5 : 4;
    await page.close();
    console.log(`PASS ${viewport.name} (${viewport.width}×${viewport.height})`);
  }

  console.log(`Browser visual smoke passed: ${checks} checks across ${viewports.length} viewports.`);
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
