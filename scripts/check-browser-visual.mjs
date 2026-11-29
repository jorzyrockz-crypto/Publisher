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
    checks += 2;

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
    await page.screenshot({ path: `artifacts/browser-visual/${viewport.name}-editor.png`, fullPage: false });
    if (pageErrors.length) throw new Error(`${viewport.name}: browser runtime errors — ${pageErrors.join('; ')}`);
    checks += 3;
    await page.close();
    console.log(`PASS ${viewport.name} (${viewport.width}×${viewport.height})`);
  }

  console.log(`Browser visual smoke passed: ${checks} checks across ${viewports.length} viewports.`);
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
