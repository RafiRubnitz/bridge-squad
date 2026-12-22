import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('..', import.meta.url).pathname;
const outDir = join(root, 'playtest-output');
await mkdir(outDir, { recursive: true });

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = normalize(join(root, pathname));
    if (!file.startsWith(root)) throw new Error('outside root');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end('not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

const playwrightModule = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(
  playwrightModule.startsWith('/') ? pathToFileURL(playwrightModule).href : playwrightModule
);

const seconds = Number(process.env.PLAYTEST_SECONDS || 14);
const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('requestfailed', (request) => errors.push(`requestfailed: ${request.url()}`));

  await page.goto(`${base}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__bridgeSquad?.snapshot().drawCalls > 0);
  await page.screenshot({ path: join(outDir, 'menu-phone.png') });

  await page.click('#start');
  await page.waitForTimeout(1200);
  await page.mouse.move(195, 620);
  await page.mouse.down();
  await page.mouse.move(310, 620, { steps: 12 });
  await page.waitForTimeout(1800);
  await page.mouse.move(90, 620, { steps: 16 });
  await page.waitForTimeout(1800);
  await page.mouse.up();
  const manual = await page.evaluate(() => window.__bridgeSquad.snapshot());
  await page.screenshot({ path: join(outDir, 'manual-phone.png') });

  await page.goto(`${base}/?autotest=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__bridgeSquad?.snapshot().mode === 'playing');
  await page.waitForFunction(() => window.__bridgeSquad.snapshot().distance >= 55 || window.__bridgeSquad.snapshot().mode !== 'playing', null, { timeout: 90000 });
  await page.screenshot({ path: join(outDir, 'autotest-phone.png') });
  await page.waitForFunction((target) => window.__bridgeSquad.snapshot().distance >= target || window.__bridgeSquad.snapshot().mode !== 'playing', seconds * 8, { timeout: 120000 });
  const autotest = await page.evaluate(() => window.__bridgeSquad.snapshot());
  await page.screenshot({ path: join(outDir, 'autotest-late-phone.png') });

  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  desktop.on('pageerror', (error) => errors.push(`desktop pageerror: ${error.message}`));
  await desktop.goto(`${base}/?autotest=1`, { waitUntil: 'networkidle' });
  await desktop.waitForTimeout(4500);
  await desktop.screenshot({ path: join(outDir, 'autotest-desktop.png') });
  const desktopState = await desktop.evaluate(() => window.__bridgeSquad.snapshot());

  const report = { base, seconds, manual, autotest, desktop: desktopState, errors };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (manual.distance < 25 || manual.mode !== 'playing') process.exitCode = 1;
  if (autotest.distance < seconds * 7) process.exitCode = 1;
  if (autotest.barrelsBroken + autotest.kills === 0) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
