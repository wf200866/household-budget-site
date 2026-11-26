// Offline smoke test: every route renders, the ledger's filters and totals behave, one new expense
// moves spending by exactly its amount, the three calculators answer known figures, the reports
// chart shows the full last month label, and the transaction summary separates spending from outflow.
// Usage: node smoke.mjs [appDir]

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = fileURLToPath(new URL('.', import.meta.url));
const appDir = resolve(process.argv[2] ?? join(here, 'app'));
const chrome = process.env.CHROME_PATH ?? join(process.env.HOME, '.cache/ms-playwright/chromium-1248/chrome-linux64/chrome');

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  const file = resolve(join(appDir, normalize(pathname === '/' ? '/index.html' : pathname)));
  if (!file.startsWith(appDir)) return response.writeHead(403).end();
  try {
    const info = statSync(file);
    if (!info.isFile()) throw new Error('not a file');
    response.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream', 'content-length': info.size });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.addInitScript(() => {
  try { window.localStorage.clear(); } catch { /* ignore */ }
});
const outside = [];
const consoleErrors = [];
const pageErrors = [];
await context.route('**/*', (route) => {
  const url = route.request().url();
  if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
  outside.push(url);
  return route.abort();
});
const page = await context.newPage();
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => pageErrors.push(error.message));

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

async function visit(hash) {
  await page.goto(`${base}/index.html${hash}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
  await page.waitForTimeout(80);
}

const routes = [
  ['#/', 'November 2026'],
  ['#/transactions', 'Transactions'],
  ['#/budgets', 'Budgets'],
  ['#/bills', 'Bills & recurring'],
  ['#/goals', 'Savings goals'],
  ['#/reports', 'Reports'],
  ['#/tools', 'Tools'],
  ['#/household', 'Household'],
];
for (const [hash, title] of routes) {
  await visit(hash);
  const state = await page.evaluate(() => ({
    heading: document.querySelector('#view h1')?.textContent.trim() ?? '',
    chars: document.querySelector('#view')?.innerText.trim().length ?? 0,
  }));
  check(`route ${hash} renders`, state.heading.includes(title) && state.chars > 200, `${state.heading} · ${state.chars} chars`);
}

await visit('#/');
await page.selectOption('#month', '2026-09');
await page.waitForFunction(() => document.querySelector('#view h1')?.textContent.includes('September 2026'));
check('month picker re-renders September', (await page.textContent('#view h1')).includes('September 2026'));
await page.selectOption('#month', '2026-11');
await page.waitForFunction(() => document.querySelector('#view h1')?.textContent.includes('November 2026'));

await visit('#/transactions');
const chipList = await page.evaluate(() => [...document.querySelectorAll('#tx-chips .chip')]
  .map((chip) => ({ label: chip.querySelector('span')?.textContent.trim() ?? '', value: chip.querySelector('b')?.textContent.trim() ?? '' })));
const spendingChip = chipList.find((chip) => chip.label.startsWith('Spending'));
const savingsChip = chipList.find((chip) => chip.label === 'Savings moved');
const outflowChip = chipList.find((chip) => chip.label.startsWith('Outflow'));
check('transaction summary separates spending from the savings transfer',
  spendingChip?.value === '$4,386' && savingsChip?.value === '$900' && outflowChip?.value === '$5,286',
  chipList.map((chip) => `${chip.label}=${chip.value}`).join(' | '));

await page.selectOption('#tx-cat-filter', 'Groceries');
await page.waitForTimeout(120);
const groceryRows = await page.locator('#tx-body tr').count();
const seededGroceries = await page.evaluate(() =>
  window.__ledger.state.transactions.filter((tx) => tx.category === 'Groceries' && tx.date.startsWith('2026-11')).length);
check('groceries filter matches the seed', groceryRows === seededGroceries && groceryRows > 0, `${groceryRows} rows vs ${seededGroceries} seeded`);
await page.selectOption('#tx-cat-filter', 'all');
await page.waitForTimeout(100);

await visit('#/');
const money = (text) => Number(String(text).replace(/[^0-9.-]/g, ''));
const spendBefore = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.stat')].find((node) => node.querySelector('.stat-k')?.textContent.trim() === 'Spending');
  return card?.querySelector('.stat-v')?.textContent.trim() ?? '';
});

await visit('#/transactions');
await page.click('#new-tx');
await page.waitForSelector('#tx-form');
await page.fill('input[name="date"]', '2026-11-26');
await page.fill('input[name="payee"]', 'Smoke Test Groceries');
await page.selectOption('#tx-type', 'expense');
await page.selectOption('#tx-cat', 'Groceries');
await page.fill('input[name="amount"]', '120');
await page.click('#tx-form button[type="submit"]');
await page.waitForSelector('#tx-panel', { state: 'detached', timeout: 8000 });
await page.waitForTimeout(120);

await visit('#/');
const spendAfter = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.stat')].find((node) => node.querySelector('.stat-k')?.textContent.trim() === 'Spending');
  return card?.querySelector('.stat-v')?.textContent.trim() ?? '';
});
check('a $120 expense raises the month spending by exactly $120', money(spendAfter) - money(spendBefore) === 120, `${spendBefore} -> ${spendAfter}`);

await visit('#/budgets');
const groceryEnv = await page.evaluate(() => {
  const row = document.querySelector('.env[data-cat="Groceries"]');
  return { now: Number(row?.querySelector('.meter')?.getAttribute('aria-valuenow')), text: row?.innerText ?? '' };
});
check('the groceries envelope turns over budget at $832 of $750',
  groceryEnv.now === 100 && /over budget/i.test(groceryEnv.text) && /832/.test(groceryEnv.text),
  `${groceryEnv.now}% · ${groceryEnv.text.replace(/\n/g, ' | ').slice(0, 150)}`);

await visit('#/tools');
const plan = await page.locator('#split-rows').innerText();
check('50/30/20 on $7,850 gives $3,925 / $2,355 / $1,570', ['3,925', '2,355', '1,570'].every((value) => plan.includes(value)), plan.replace(/\n/g, ' | ').slice(0, 130));

const debt = await page.evaluate(() => ({
  months: document.querySelector('#debt-months')?.textContent.trim(),
  interest: document.querySelector('#debt-interest')?.textContent.trim(),
}));
check('debt payoff: $4,200 at 19.9% with $250 is 20 months and $764.00 interest', debt.months === '20' && debt.interest === '$764.00', `${debt.months} months · ${debt.interest}`);

await page.fill('#fund-monthly', '4386');
await page.waitForTimeout(100);
const fund = await page.evaluate(() => ({
  three: document.querySelector('#fund-three')?.textContent.trim(),
  six: document.querySelector('#fund-six')?.textContent.trim(),
}));
check('emergency fund: $4,386 a month gives $13,158 / $26,316', fund.three === '$13,158' && fund.six === '$26,316', `${fund.three} / ${fund.six}`);

await visit('#/reports');
const trend = await page.evaluate(() => {
  const svg = document.querySelector('svg.trend');
  if (!svg) return null;
  const labels = [...svg.querySelectorAll('.xlab')];
  const last = labels[labels.length - 1];
  const first = labels[0];
  const box = last.getBoundingClientRect();
  const frame = svg.getBoundingClientRect();
  return {
    count: labels.length,
    lastText: last.textContent.trim(),
    firstText: first.textContent.trim(),
    insideRight: box.right <= frame.right - 1,
    insideLeft: box.left >= frame.left + 1,
  };
});
check('reports trend shows the full November label inside the chart',
  trend && trend.count === 6 && trend.lastText === 'November' && trend.firstText === 'June' && trend.insideRight && trend.insideLeft,
  JSON.stringify(trend));

check('no external requests', outside.length === 0, `${outside.length} ${outside.slice(0, 3).join(' ')}`);
check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));

await browser.close();
server.close();

const failed = checks.filter((entry) => !entry.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
