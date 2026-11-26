// Take the four screenshots listed in shots.json from app/ served on localhost, with every request
// that is not local, data: or blob: blocked. Usage: node shots.mjs [appDir]

import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = fileURLToPath(new URL('.', import.meta.url));
const appDir = resolve(process.argv[2] ?? join(here, 'app'));
const plan = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const chrome = process.env.CHROME_PATH ?? join(process.env.HOME, '.cache/ms-playwright/chromium-1248/chrome-linux64/chrome');
const MAX_BYTES = 262144;

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const server = createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  const file = resolve(join(appDir, normalize(pathname === '/' ? '/index.html' : pathname)));
  if (!file.startsWith(appDir)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const info = statSync(file);
    if (!info.isFile()) throw new Error('not a file');
    response.writeHead(200, {
      'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': info.size,
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const outside = [];
const consoleErrors = [];
const pageErrors = [];
const localFailures = [];
const written = [];

for (const shot of plan) {
  const context = await browser.newContext({ viewport: shot.viewport, deviceScaleFactor: 1, bypassCSP: false });
  await context.addInitScript(() => {
    try { window.localStorage.clear(); } catch { /* ignore */ }
  });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    outside.push(url);
    return route.abort();
  });

  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`${shot.file}: ${message.text()}`);
  });
  page.on('pageerror', (error) => pageErrors.push(`${shot.file}: ${error.message}`));
  page.on('requestfailed', (request) => {
    if (request.url().startsWith(base)) localFailures.push(`${shot.file}: ${request.url()}`);
  });

  await page.goto(`${base}/index.html${shot.path}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
  await page.waitForTimeout(300);

  const target = join(here, 'screenshots', shot.file);
  await page.screenshot({ path: target, type: 'jpeg', quality: 82 });
  const bytes = statSync(target).size;
  written.push({ file: shot.file, size: `${shot.viewport.width}x${shot.viewport.height}`, bytes });
  if (bytes > MAX_BYTES) console.error(`too large: ${shot.file} is ${bytes} bytes`);
  await context.close();
}

await browser.close();
server.close();

for (const shot of written) console.log(`${shot.file} ${shot.size} ${shot.bytes} bytes`);
console.log(`external requests blocked: ${outside.length}${outside.length ? ` ${outside.slice(0, 5).join(' ')}` : ''}`);
console.log(`console errors: ${consoleErrors.length}${consoleErrors.length ? ` ${consoleErrors.join(' | ')}` : ''}`);
console.log(`page errors: ${pageErrors.length}${pageErrors.length ? ` ${pageErrors.join(' | ')}` : ''}`);
console.log(`local failures: ${localFailures.length}${localFailures.length ? ` ${localFailures.join(' | ')}` : ''}`);

const bad = outside.length > 0 || consoleErrors.length > 0 || pageErrors.length > 0
  || localFailures.length > 0 || written.some((shot) => shot.bytes > MAX_BYTES);
process.exit(bad ? 1 : 0);
