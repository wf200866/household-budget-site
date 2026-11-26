// Alvarez Household Ledger — the whole app in one module: seed store, money maths, charts, the eight
// screens and the hash router. Every total on screen is derived here; nothing is baked into the HTML.

import {
  MONTHS,
  DEFAULT_MONTH,
  CATEGORIES,
  INCOME,
  MEMBERS,
  RECURRING,
  createSeed,
} from './data.js';

const STORE = 'alvarez-ledger/v3';
const CATEGORY_NAMES = CATEGORIES.map((row) => row.name);
const COLOR_OF = Object.fromEntries(CATEGORIES.map((row) => [row.name, row.color]));
const BUCKET_OF = Object.fromEntries(CATEGORIES.map((row) => [row.name, row.bucket]));

/* ───────────────────────── formatting ───────────────────────── */

const usdWhole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usdCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const dayLong = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const monthLong = new Intl.DateTimeFormat('en-US', { month: 'long' });
const monthYearLong = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

function cash(value, cents = false) {
  const n = Number(value);
  const safe = Number.isFinite(n) ? n : 0;
  return cents ? usdCents.format(safe) : usdWhole.format(safe);
}

function signedCash(value, cents = false) {
  const n = Number(value) || 0;
  if (n === 0) return cash(0, cents);
  return `${n > 0 ? '+' : '−'}${cash(Math.abs(n), cents)}`;
}

function percentText(value, digits = 1) {
  const n = Number(value);
  return `${(Number.isFinite(n) ? n : 0).toFixed(digits)}%`;
}

function monthTitle(key) {
  const [y, m] = key.split('-').map(Number);
  return monthYearLong.format(new Date(y, m - 1, 1));
}

function monthWord(key) {
  const [y, m] = key.split('-').map(Number);
  return monthLong.format(new Date(y, m - 1, 1));
}

function daysIn(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function stepMonth(key, by) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function shortDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return dayShort.format(new Date(y, m - 1, d));
}

function longDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return dayLong.format(new Date(y, m - 1, d));
}

const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const sum = (values) => values.reduce((total, value) => total + (Number(value) || 0), 0);
const add = (rows, picker) => sum(rows.map(picker));
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/* ───────────────────────── persisted state ───────────────────────── */

const pristine = createSeed();

function clonePristine() {
  return JSON.parse(JSON.stringify(pristine));
}

function readState() {
  try {
    const raw = window.localStorage.getItem(STORE);
    if (!raw) return clonePristine();
    const saved = JSON.parse(raw);
    const shaped = saved
      && Array.isArray(saved.transactions)
      && Array.isArray(saved.budgets)
      && Array.isArray(saved.goals)
      && saved.billsPaid
      && typeof saved.billsPaid === 'object'
      && saved.settings
      && typeof saved.settings === 'object';
    if (!shaped) return clonePristine();
    return {
      version: 3,
      transactions: saved.transactions,
      budgets: saved.budgets,
      billsPaid: saved.billsPaid,
      goals: saved.goals,
      settings: { ...clonePristine().settings, ...saved.settings, currency: 'USD' },
    };
  } catch {
    return clonePristine();
  }
}

function persist() {
  try {
    window.localStorage.setItem(STORE, JSON.stringify({
      version: 3,
      transactions: db.transactions,
      budgets: db.budgets,
      billsPaid: db.billsPaid,
      goals: db.goals,
      settings: db.settings,
    }));
  } catch {
    /* private windows can refuse storage; the in-memory ledger still works */
  }
}

function restoreDemo() {
  try {
    window.localStorage.removeItem(STORE);
  } catch {
    /* ignore */
  }
  db = clonePristine();
  month = DEFAULT_MONTH;
}

let db = readState();
let month = DEFAULT_MONTH;

/* ───────────────────────── derivations ───────────────────────── */

const inMonth = (key) => db.transactions.filter((tx) => tx.date.slice(0, 7) === key);

function monthTotals(key) {
  const rows = inMonth(key);
  const income = add(rows.filter((tx) => tx.type === 'income'), (tx) => tx.amount);
  const expenses = rows.filter((tx) => tx.type === 'expense');
  const saved = add(expenses.filter((tx) => tx.category === 'Savings'), (tx) => tx.amount);
  const spent = add(expenses.filter((tx) => tx.category !== 'Savings'), (tx) => tx.amount);
  const days = daysIn(key);
  return {
    key,
    label: monthTitle(key),
    income,
    spent,
    saved,
    outflow: spent + saved,
    left: income - spent - saved,
    rate: income > 0 ? (saved / income) * 100 : 0,
    count: rows.length,
    incomeCount: rows.filter((tx) => tx.type === 'income').length,
    days,
    daily: spent / days,
  };
}

function spendByCategory(key) {
  const totals = Object.fromEntries(CATEGORY_NAMES.map((name) => [name, 0]));
  for (const tx of inMonth(key)) {
    if (tx.type !== 'expense') continue;
    if (!(tx.category in totals)) continue;
    totals[tx.category] += Number(tx.amount) || 0;
  }
  return totals;
}

function envelopeRows(key) {
  const totals = spendByCategory(key);
  const rows = db.budgets.map((budget) => {
    const paid = totals[budget.category] ?? 0;
    const limit = Number(budget.amount) || 0;
    const ratio = limit > 0 ? (paid / limit) * 100 : paid > 0 ? 100 : 0;
    const state = paid > limit + 0.004 ? 'over' : ratio >= 90 ? 'tight' : 'ok';
    return {
      category: budget.category,
      limit,
      paid,
      left: limit - paid,
      ratio,
      state,
      fill: clamp(ratio, 0, 100),
      over: state === 'over',
    };
  });
  const budgeted = add(rows, (row) => row.limit);
  const used = add(rows, (row) => row.paid);
  return {
    rows,
    budgeted,
    used,
    left: budgeted - used,
    overRows: rows.filter((row) => row.over),
    overCount: rows.filter((row) => row.over).length,
    within: rows.length - rows.filter((row) => row.over).length,
  };
}

function billRows(key) {
  const last = daysIn(key);
  const rows = RECURRING.map((bill) => ({
    ...bill,
    due: `${key}-${String(clamp(bill.day, 1, last)).padStart(2, '0')}`,
    paid: Boolean(db.billsPaid[`${bill.id}:${key}`]),
  }));
  rows.sort((a, b) => a.day - b.day || a.name.localeCompare(b.name));
  const total = add(rows, (row) => row.amount);
  const paidTotal = add(rows.filter((row) => row.paid), (row) => row.amount);
  return {
    rows,
    total,
    paidTotal,
    remaining: total - paidTotal,
    paidCount: rows.filter((row) => row.paid).length,
    autopay: rows.filter((row) => row.autopay).length,
    annual: total * 12,
    next: rows.find((row) => !row.paid) ?? null,
  };
}

function goalRows(anchor) {
  const rows = db.goals.map((goal) => {
    const history = Array.isArray(goal.contributions) ? goal.contributions : [];
    const average = history.length > 0 ? sum(history) / history.length : 0;
    const gap = Math.max(0, goal.target - goal.saved);
    const ratio = goal.target > 0 ? Math.min(100, (goal.saved / goal.target) * 100) : 0;
    const monthsLeft = gap <= 0 ? 0 : average > 0 ? Math.ceil(gap / average) : null;
    const finish = gap <= 0
      ? 'Reached'
      : monthsLeft === null
        ? 'No recent deposits'
        : monthTitle(stepMonth(anchor, monthsLeft));
    return { ...goal, average, gap, ratio, monthsLeft, finish, reached: gap <= 0 };
  });
  const saved = add(rows, (row) => row.saved);
  const target = add(rows, (row) => row.target);
  return {
    rows,
    saved,
    target,
    gap: Math.max(0, target - saved),
    ratio: target > 0 ? Math.min(100, (saved / target) * 100) : 0,
    plan: add(rows, (row) => row.monthlyPlan),
  };
}

function sixMonths(through) {
  const at = MONTHS.findIndex((entry) => entry.key === through);
  const end = at === -1 ? MONTHS.length - 1 : at;
  return MONTHS.slice(Math.max(0, end - 5), end + 1).map((entry) => ({
    key: entry.key,
    short: entry.short,
    month: monthWord(entry.key),
    ...monthTotals(entry.key),
  }));
}

function categoryMix(key) {
  const now = spendByCategory(key);
  const at = MONTHS.findIndex((entry) => entry.key === key);
  const before = at > 0 ? spendByCategory(MONTHS[at - 1].key) : null;
  const rows = CATEGORY_NAMES.filter((name) => name !== 'Savings')
    .map((name) => {
      const amount = now[name] ?? 0;
      const earlier = before ? before[name] ?? 0 : 0;
      return {
        category: name,
        amount,
        share: 0,
        earlier,
        change: before ? amount - earlier : 0,
        changePct: before && earlier > 0 ? ((amount - earlier) / earlier) * 100 : null,
      };
    })
    .sort((a, b) => b.amount - a.amount);
  const total = add(rows, (row) => row.amount);
  for (const row of rows) row.share = total > 0 ? (row.amount / total) * 100 : 0;
  return { rows, total, earlierTotal: before ? add(rows, (row) => row.earlier) : null };
}

function biggestBills(key, limit = 8) {
  return inMonth(key)
    .filter((tx) => tx.type === 'expense' && tx.category !== 'Savings')
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

function splitPlan(income, key) {
  const base = Number.isFinite(Number(income)) && Number(income) > 0 ? Number(income) : 0;
  const totals = spendByCategory(key);
  const actual = { needs: 0, wants: 0, savings: totals.Savings ?? 0 };
  for (const name of CATEGORY_NAMES) {
    if (BUCKET_OF[name] === 'needs') actual.needs += totals[name] ?? 0;
    if (BUCKET_OF[name] === 'wants') actual.wants += totals[name] ?? 0;
  }
  const targets = { needs: base * 0.5, wants: base * 0.3, savings: base * 0.2 };
  return {
    income: base,
    targets,
    actual,
    diffs: {
      needs: actual.needs - targets.needs,
      wants: actual.wants - targets.wants,
      savings: actual.savings - targets.savings,
    },
    unassigned: base - actual.needs - actual.wants - actual.savings,
  };
}

function payoffPlan(balance, aprPercent, monthlyPayment) {
  const principal = Number(balance);
  const payment = Number(monthlyPayment);
  const apr = Number(aprPercent);
  if (!Number.isFinite(principal) || principal <= 0) return { error: 'Enter a balance above zero.' };
  if (!Number.isFinite(payment) || payment <= 0) return { error: 'Enter a monthly payment above zero.' };
  if (!Number.isFinite(apr) || apr < 0) return { error: 'Enter an APR of zero or more.' };
  const rate = apr / 100 / 12;
  if (rate > 0 && payment <= principal * rate) {
    return { error: 'That payment does not cover the monthly interest, so the balance never falls.' };
  }
  let left = principal;
  let months = 0;
  let interest = 0;
  let paid = 0;
  let lastPayment = 0;
  while (left > 0.004 && months < 1200) {
    const charged = left * rate;
    const principalPart = Math.min(payment - charged, left);
    const bill = principalPart + charged;
    left -= principalPart;
    interest += charged;
    paid += bill;
    lastPayment = bill;
    months += 1;
  }
  return { months, interest, paid, lastPayment };
}

function rainyDay(monthlySpend, currentBalance) {
  const monthly = Number(monthlySpend) > 0 ? Number(monthlySpend) : 0;
  const current = Number(currentBalance) || 0;
  return {
    three: monthly * 3,
    six: monthly * 6,
    months: monthly > 0 ? current / monthly : 0,
    threePct: monthly > 0 ? Math.min(100, (current / (monthly * 3)) * 100) : 0,
    sixPct: monthly > 0 ? Math.min(100, (current / (monthly * 6)) * 100) : 0,
  };
}

/* ───────────────────────── charts ───────────────────────── */

function compactMoney(value) {
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `$${Math.round(value)}`;
}

function capRect(x, y, w, h, r) {
  if (h < 0.8) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x} ${y + h}L${x} ${y + rr}Q${x} ${y} ${x + rr} ${y}L${x + w - rr} ${y}Q${x + w} ${y} ${x + w} ${y + rr}L${x + w} ${y + h}Z`;
}

function cashflowChart(series) {
  const W = 660;
  const H = 262;
  const padL = 54;
  const padR = 12;
  const padT = 16;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const peak = Math.max(8000, ...series.map((row) => Math.max(row.income, row.spent)));
  const max = Math.ceil(peak / 2000) * 2000;
  const band = plotW / series.length;
  const barW = clamp(band / 5.2, 7, 19);
  const gap = 4;
  const cluster = barW * 3 + gap * 2;
  const yAt = (value) => padT + plotH - (value / max) * plotH;

  const lines = [0, 1, 2, 3, 4].map((step) => {
    const value = (max / 4) * step;
    const y = yAt(value);
    return `<line class="gridline" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"/>`
      + `<text class="tick" x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end">${compactMoney(value)}</text>`;
  }).join('');

  const groups = series.map((row, index) => {
    const start = padL + band * index + (band - cluster) / 2;
    const bars = [
      ['Income', row.income, '#2f6f55'],
      ['Spending', row.spent, '#b8752e'],
      ['Saved', row.saved, '#93b3a1'],
    ].map(([name, value, fill], slot) => {
      const x = start + slot * (barW + gap);
      const y = yAt(value);
      return `<path d="${capRect(x, y, barW, padT + plotH - y, 3)}" fill="${fill}"><title>${esc(row.month)} · ${name} ${cash(value)}</title></path>`;
    }).join('');
    const cx = padL + band * index + band / 2;
    return `${bars}<text class="tick" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${esc(row.short)}</text>`;
  }).join('');

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Income, spending and savings, June to November 2026">${lines}${groups}</svg>`;
}

function donutChart(items, total) {
  const size = 196;
  const center = size / 2;
  const radius = size * 0.36;
  const stroke = size * 0.115;
  const circle = 2 * Math.PI * radius;
  let run = 0;
  const arcs = items.filter((item) => item.value > 0).map((item) => {
    const length = (item.value / Math.max(1, total)) * circle;
    const arc = `<circle cx="${center}" cy="${center}" r="${radius.toFixed(2)}" fill="none" stroke="${item.color}" stroke-width="${stroke.toFixed(1)}" stroke-dasharray="${length.toFixed(2)} ${(circle - length).toFixed(2)}" stroke-dashoffset="${(-run).toFixed(2)}" transform="rotate(-90 ${center} ${center})"><title>${esc(item.label)} ${cash(item.value)}</title></circle>`;
    run += length;
    return arc;
  }).join('');
  const empty = `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="#ece5d8" stroke-width="${stroke.toFixed(1)}"/>`;
  return `<svg class="donut" viewBox="0 0 ${size} ${size}" role="img" aria-label="Spending by category for the selected month">`
    + `${arcs || empty}`
    + `<text class="donut-big" x="${center}" y="${center - 6}" text-anchor="middle">${cash(total)}</text>`
    + `<text class="donut-cap" x="${center}" y="${center + 15}" text-anchor="middle">spent</text>`
    + '</svg>';
}

function trendChart(series) {
  const W = 800;
  const H = 248;
  const padL = 58;
  const padR = 84; // room for the last month's full name, which is anchored to its end
  const padT = 28;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const peak = Math.max(5000, ...series.map((row) => Math.max(row.spent, row.income)));
  const max = Math.ceil(peak / 2000) * 2000;
  const xAt = (index) => padL + (series.length > 1 ? (plotW / (series.length - 1)) * index : plotW / 2);
  const yAt = (value) => padT + plotH - (value / max) * plotH;
  const points = series.map((row, index) => ({ x: xAt(index), y: yAt(row.spent), row, index }));

  const line = points.map((point, index) => {
    if (index === 0) return `M${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    const previous = points[index - 1];
    const mid = (previous.x + point.x) / 2;
    return `C${mid.toFixed(1)} ${previous.y.toFixed(1)} ${mid.toFixed(1)} ${point.y.toFixed(1)} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  }).join(' ');

  const area = points.length > 0
    ? `${line} L${points[points.length - 1].x.toFixed(1)} ${padT + plotH} L${points[0].x.toFixed(1)} ${padT + plotH} Z`
    : '';

  const grid = [0, 1, 2, 3].map((step) => {
    const value = (max / 3) * step;
    const y = yAt(value);
    return `<line class="gridline" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"/>`
      + `<text class="tick" x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end">${compactMoney(value)}</text>`;
  }).join('');

  const dots = points.map((point) => `<circle class="node" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="4"><title>${esc(point.row.month)} spending ${cash(point.row.spent)}</title></circle>`).join('');
  const values = points.map((point) => `<text class="ptval" x="${point.x.toFixed(1)}" y="${(point.y - 10).toFixed(1)}" text-anchor="middle">${compactMoney(point.row.spent)}</text>`).join('');
  const labels = points.map((point) => {
    const anchor = point.index === 0 ? 'start' : point.index === points.length - 1 ? 'end' : 'middle';
    return `<text class="tick xlab" x="${point.x.toFixed(1)}" y="${H - 11}" text-anchor="${anchor}">${esc(monthWord(point.row.key))}</text>`;
  }).join('');

  return `<svg class="chart trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly spending, June to November 2026">`
    + `${grid}<path d="${area}" fill="#eaf1ec"/>`
    + `<path d="${line}" fill="none" stroke="#1d5b46" stroke-width="2.5" stroke-linecap="round"/>`
    + `${dots}${values}${labels}</svg>`;
}

/* ───────────────────────── markup atoms ───────────────────────── */

function pageHead(kicker, title, lede, actions = '') {
  return `<header class="pagehead">
    <div class="pagehead-copy">
      <p class="kicker">${esc(kicker)}</p>
      <h1>${esc(title)}</h1>
      ${lede ? `<p class="lede">${lede}</p>` : ''}
    </div>
    ${actions ? `<div class="pagehead-acts">${actions}</div>` : ''}
  </header>`;
}

function statCard(label, value, note, tone = '') {
  return `<article class="stat ${tone}">
    <p class="stat-k">${esc(label)}</p>
    <p class="stat-v">${value}</p>
    <p class="stat-n">${note}</p>
  </article>`;
}

function chip(label, value, tone = '') {
  return `<span class="chip"><span>${label}</span><b class="${tone}">${value}</b></span>`;
}

function meter(value, tone = 'ok', label = '') {
  const width = clamp(Number(value) || 0, 0, 100);
  return `<div class="meter" role="progressbar" aria-valuenow="${Math.round(width)}" aria-valuemin="0" aria-valuemax="100"${label ? ` aria-label="${esc(label)}"` : ''}><span class="meter-fill ${tone}" style="width:${width.toFixed(1)}%"></span></div>`;
}

function catDot(category) {
  return `<span class="dot" style="background:${COLOR_OF[category] ?? '#7a827c'}"></span>`;
}

function catLabel(category) {
  return `<span class="cat">${catDot(category)}${esc(category)}</span>`;
}

function pill(text, tone) {
  return `<span class="pill pill-${tone}">${esc(text)}</span>`;
}

/* ───────────────────────── overview ───────────────────────── */

function drawOverview() {
  const totals = monthTotals(month);
  const env = envelopeRows(month);
  const bills = billRows(month);
  const goals = goalRows(month);
  const mix = categoryMix(month);
  const series = sixMonths(month);
  const recent = inMonth(month)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 8);
  const shortMonth = MONTHS.find((row) => row.key === month)?.short ?? '';
  const overSpend = add(env.overRows, (row) => Math.abs(row.left));
  const openBills = bills.rows.filter((row) => !row.paid);
  const billList = (openBills.length > 0 ? openBills : bills.rows).slice(0, 5);

  const recentRows = recent.map((tx) => `<tr>
    <td class="date-col">${esc(shortDay(tx.date))}</td>
    <td><span class="payee">${esc(tx.payee)}</span></td>
    <td>${catLabel(tx.category)}</td>
    <td class="num ${tx.type === 'income' ? 'in' : 'out'}">${tx.type === 'income' ? '+' : '−'}${cash(tx.amount, true)}</td>
  </tr>`).join('');

  const billItems = billList.map((bill) => `<li class="bill-line">
    <span class="bill-date"><strong>${bill.day}</strong><em>${esc(shortMonth)}</em></span>
    <span class="bill-body"><b>${esc(bill.name)}</b><em>${esc(bill.category)}${bill.autopay ? ' · autopay' : ''}</em></span>
    <span class="bill-amt">${cash(bill.amount)}</span>
  </li>`).join('');

  const legend = mix.rows.map((row) => `<li>
    <span>${catDot(row.category)}${esc(row.category)}</span>
    <span class="leg-val">${cash(row.amount)} <em>${percentText(row.share)}</em></span>
  </li>`).join('');

  const goalStrip = goals.rows.map((goal) => `<article class="goal-mini">
    <div class="goal-mini-head"><h3>${esc(goal.name)}</h3><span>${percentText(goal.ratio, 0)}</span></div>
    ${meter(goal.ratio, 'ok', `${goal.name} progress`)}
    <p class="goal-mini-figs"><b>${cash(goal.saved)}</b> of ${cash(goal.target)}</p>
    <p class="fine">${goal.reached ? 'Target reached' : `On pace for ${esc(goal.finish)}`}</p>
  </article>`).join('');

  return `${pageHead('Household overview', totals.label,
    'Maya, Leo, Sofía and Mateo — one calm view of the month, from the first deposit to the last bill.',
    '<a class="btn btn-main" href="#/transactions">Add a transaction</a><a class="btn btn-line" href="#/reports">Open reports</a>')}

  <section class="stats" aria-label="Month totals">
    ${statCard('Income', cash(totals.income), `${totals.incomeCount} deposits · salaries and side work`)}
    ${statCard('Spending', cash(totals.spent), `${cash(totals.daily, true)} a day across the month`)}
    ${statCard('Saved', cash(totals.saved), `${percentText(totals.rate, 2)} savings rate`)}
    ${statCard('Left over', cash(totals.left), 'after spending and the savings transfer', totals.left >= 0 ? 'tone-pos' : 'tone-neg')}
  </section>

  <div class="health">
    <span class="health-tag">Budget health</span>
    <span><b>${env.within} of ${env.rows.length}</b> categories within budget</span>
    <span class="health-note">${env.overCount > 0 ? `${env.overCount} over by ${cash(overSpend)}` : 'nothing over its limit'}</span>
    <span class="health-note">${cash(env.left)} left in the plan</span>
    <a class="link" href="#/budgets">Review budgets</a>
  </div>

  <div class="split charts">
    <section class="panel">
      <div class="panel-head">
        <div><h2>Cash flow</h2><p class="panel-sub">Income against spending and savings, June to November</p></div>
        <span class="aside-note">Monthly</span>
      </div>
      <div class="legend" aria-hidden="true">
        <span><i style="background:#2f6f55"></i>Income</span>
        <span><i style="background:#b8752e"></i>Spending</span>
        <span><i style="background:#93b3a1"></i>Saved</span>
      </div>
      ${cashflowChart(series)}
    </section>

    <section class="panel">
      <div class="panel-head">
        <div><h2>Where the money went</h2><p class="panel-sub">${esc(totals.label)} · ${cash(totals.spent)} spent</p></div>
        <a class="link" href="#/reports">Details</a>
      </div>
      <div class="donut-wrap">
        ${donutChart(mix.rows.map((row) => ({ label: row.category, value: row.amount, color: COLOR_OF[row.category] })), totals.spent)}
        <ul class="donut-legend">${legend}</ul>
      </div>
    </section>
  </div>

  <div class="split">
    <section class="panel">
      <div class="panel-head">
        <div><h2>Recent transactions</h2><p class="panel-sub">Latest entries in ${esc(totals.label)}</p></div>
        <a class="link" href="#/transactions">All ${totals.count}</a>
      </div>
      <table class="grid tight">
        <thead><tr><th>Date</th><th>Payee</th><th>Category</th><th class="num">Amount</th></tr></thead>
        <tbody>${recentRows}</tbody>
      </table>
    </section>

    <section class="panel">
      <div class="panel-head">
        <div><h2>Bills due this month</h2><p class="panel-sub">${cash(bills.remaining)} still to pay of ${cash(bills.total)}</p></div>
        <a class="link" href="#/bills">All bills</a>
      </div>
      <ul class="bill-list">${billItems}</ul>
      <p class="fine bill-foot">${bills.paidCount} of ${bills.rows.length} marked paid · ${bills.autopay} on autopay</p>
    </section>
  </div>

  <section class="panel">
    <div class="panel-head">
      <div><h2>Savings goals</h2><p class="panel-sub">${cash(goals.saved)} set aside of ${cash(goals.target)} across four goals</p></div>
      <a class="link" href="#/goals">Manage goals</a>
    </div>
    <div class="goal-strip">${goalStrip}</div>
  </section>`;
}

/* ───────────────────────── transactions ───────────────────────── */

const txFilter = { q: '', cat: 'all', kind: 'all', scope: 'month' };
const txForm = { open: false, edit: null };

function txPool() {
  if (txFilter.scope === 'all') return db.transactions.slice();
  if (txFilter.scope === 'quarter') {
    const at = MONTHS.findIndex((row) => row.key === month);
    const allowed = MONTHS.slice(Math.max(0, at - 2), at + 1).map((row) => row.key);
    return db.transactions.filter((tx) => allowed.includes(tx.date.slice(0, 7)));
  }
  return db.transactions.filter((tx) => tx.date.slice(0, 7) === month);
}

function visibleTx() {
  const needle = txFilter.q.trim().toLowerCase();
  return txPool()
    .filter((tx) => txFilter.cat === 'all' || tx.category === txFilter.cat)
    .filter((tx) => txFilter.kind === 'all' || tx.type === txFilter.kind)
    .filter((tx) => !needle || `${tx.payee} ${tx.category} ${tx.date}`.toLowerCase().includes(needle))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

function txTotals(rows) {
  const income = add(rows.filter((tx) => tx.type === 'income'), (tx) => tx.amount);
  const outflow = add(rows.filter((tx) => tx.type === 'expense'), (tx) => tx.amount);
  const savings = add(rows.filter((tx) => tx.type === 'expense' && tx.category === 'Savings'), (tx) => tx.amount);
  return { count: rows.length, income, savings, spending: outflow - savings, outflow, net: income - outflow };
}

function txSummary(rows) {
  const totals = txTotals(rows);
  return chip('Transactions', totals.count)
    + chip('Income', cash(totals.income), 'in')
    + chip('Spending <em>excl. savings</em>', cash(totals.spending), 'out')
    + chip('Savings moved', cash(totals.savings))
    + chip('Outflow <em>incl. savings</em>', cash(totals.outflow), 'out')
    + chip('Net', signedCash(totals.net), totals.net >= 0 ? 'in' : 'out');
}

function txRows(rows) {
  if (rows.length === 0) {
    return '<tr><td class="empty" colspan="6">No transactions match these filters. Clear the search or widen the period.</td></tr>';
  }
  return rows.map((tx) => `<tr>
    <td class="date-col">${esc(longDay(tx.date))}</td>
    <td><span class="payee">${esc(tx.payee)}</span></td>
    <td>${catLabel(tx.category)}</td>
    <td><span class="tag ${tx.type}">${tx.type === 'income' ? 'Income' : 'Expense'}</span></td>
    <td class="num ${tx.type === 'income' ? 'in' : 'out'}">${tx.type === 'income' ? '+' : '−'}${cash(tx.amount, true)}</td>
    <td class="row-acts">
      <button type="button" class="btn btn-xs" data-edit="${esc(tx.id)}">Edit</button>
      <button type="button" class="btn btn-xs btn-danger" data-remove="${esc(tx.id)}">Delete</button>
    </td>
  </tr>`).join('');
}

function txFormHtml() {
  const editing = txForm.edit ? db.transactions.find((tx) => tx.id === txForm.edit) ?? null : null;
  const value = editing ?? { date: `${month}-15`, payee: '', category: 'Groceries', type: 'expense', amount: '' };
  const options = [INCOME, ...CATEGORY_NAMES]
    .map((name) => `<option value="${esc(name)}"${value.category === name ? ' selected' : ''}>${esc(name)}</option>`)
    .join('');
  return `<section class="panel form-panel" id="tx-panel">
    <div class="panel-head">
      <div><h2>${editing ? 'Edit transaction' : 'New transaction'}</h2><p class="panel-sub">Type a positive amount; the type sets which way the money goes.</p></div>
      ${editing ? '<button type="button" class="btn btn-quiet btn-sm" id="tx-cancel">Cancel edit</button>' : ''}
    </div>
    <form id="tx-form" class="form-grid" novalidate>
      <label class="field"><span>Date</span><input type="date" name="date" value="${esc(value.date)}" min="2026-06-01" max="2026-11-30" required></label>
      <label class="field"><span>Payee</span><input type="text" name="payee" value="${esc(value.payee)}" maxlength="80" required autocomplete="off"></label>
      <label class="field"><span>Type</span><select name="type" id="tx-type">
        <option value="expense"${value.type === 'expense' ? ' selected' : ''}>Expense</option>
        <option value="income"${value.type === 'income' ? ' selected' : ''}>Income</option>
      </select></label>
      <label class="field"><span>Category</span><select name="category" id="tx-cat">${options}</select></label>
      <label class="field"><span>Amount (USD)</span><input type="number" name="amount" value="${value.amount === '' ? '' : esc(String(value.amount))}" min="0.01" step="0.01" required inputmode="decimal"></label>
      <div class="field submit-field"><span>&nbsp;</span><button type="submit" class="btn btn-main">${editing ? 'Save changes' : 'Add transaction'}</button></div>
      <p class="form-error" id="tx-error" role="alert"></p>
    </form>
  </section>`;
}

function drawTransactions() {
  const rows = visibleTx();
  const totals = txTotals(rows);
  const scopeWord = txFilter.scope === 'all' ? 'all six months'
    : txFilter.scope === 'quarter' ? 'the last three months' : 'this month';
  const catOptions = ['all', INCOME, ...CATEGORY_NAMES]
    .map((name) => `<option value="${esc(name)}"${txFilter.cat === name ? ' selected' : ''}>${name === 'all' ? 'All categories' : esc(name)}</option>`)
    .join('');
  const kindOptions = [['all', 'All types'], ['expense', 'Expenses'], ['income', 'Income']]
    .map(([value, label]) => `<option value="${value}"${txFilter.kind === value ? ' selected' : ''}>${label}</option>`)
    .join('');
  const scopeOptions = [['month', 'This month'], ['quarter', 'Last 3 months'], ['all', 'All 6 months']]
    .map(([value, label]) => `<option value="${value}"${txFilter.scope === value ? ' selected' : ''}>${label}</option>`)
    .join('');

  return `${pageHead('Ledger', 'Transactions',
    `Every entry in ${scopeWord}. The totals below follow the filters and keep everyday spending apart from the savings transfer.`,
    '<button type="button" class="btn btn-main" id="new-tx">Add transaction</button>')}

  ${txForm.open ? txFormHtml() : ''}

  <div class="chips" id="tx-chips">${txSummary(rows)}</div>

  <section class="panel">
    <div class="toolbar">
      <label class="field inline search"><span>Search</span><input type="search" id="tx-search" value="${esc(txFilter.q)}" autocomplete="off"></label>
      <label class="field inline"><span>Category</span><select id="tx-cat-filter">${catOptions}</select></label>
      <label class="field inline"><span>Type</span><select id="tx-kind-filter">${kindOptions}</select></label>
      <label class="field inline"><span>Period</span><select id="tx-scope">${scopeOptions}</select></label>
      <span class="toolbar-note" id="tx-count">${totals.count} shown</span>
    </div>
    <div class="table-wrap">
      <table class="grid" id="tx-table">
        <thead><tr><th>Date</th><th>Payee</th><th>Category</th><th>Type</th><th class="num">Amount</th><th class="row-acts">Actions</th></tr></thead>
        <tbody id="tx-body">${txRows(rows)}</tbody>
      </table>
    </div>
  </section>
  <p class="fine">Spending counts everyday expenses only. The $900 monthly savings transfer is listed as its own Savings line, and Outflow is spending plus that transfer. Edits save to this browser; Household → Reset restores the seed.</p>`;
}

/* ───────────────────────── budgets ───────────────────────── */

let editingBudget = null;

function budgetRowHtml(row) {
  if (editingBudget === row.category) {
    return `<div class="env editing">
      <div class="env-top">
        <h3 class="env-name">${catDot(row.category)}${esc(row.category)}</h3>
        <span class="fine">Spent ${cash(row.paid)} so far</span>
      </div>
      <form class="env-edit" data-budget-form="${esc(row.category)}">
        <label class="field inline"><span>Monthly budget</span><input type="number" name="amount" min="0" step="10" value="${row.limit}" inputmode="decimal"></label>
        <button type="submit" class="btn btn-main btn-sm">Save</button>
        <button type="button" class="btn btn-quiet btn-sm" data-cancel-budget>Cancel</button>
      </form>
    </div>`;
  }
  const copy = row.state === 'over' ? `Over by ${cash(Math.abs(row.left))}`
    : row.state === 'tight' ? `${cash(row.left)} left · close`
      : `${cash(row.left)} left`;
  const tone = row.state === 'over' ? 'over' : row.state === 'tight' ? 'tight' : 'ok';
  const badge = row.state === 'over' ? pill('Over budget', 'over')
    : row.state === 'tight' ? pill('Nearly there', 'tight') : pill('On track', 'ok');
  return `<div class="env" data-cat="${esc(row.category)}">
    <div class="env-top">
      <h3 class="env-name">${catDot(row.category)}${esc(row.category)}</h3>
      <span class="env-figs"><b>${cash(row.paid)}</b><span>of ${cash(row.limit)}</span></span>
    </div>
    ${meter(row.fill, tone, `${row.category} budget use`)}
    <div class="env-foot">
      ${badge}
      <span class="${row.state === 'over' ? 'out' : 'fine'}">${copy}</span>
      <span class="fine">${percentText(row.ratio, 0)} used</span>
      <button type="button" class="btn btn-xs" data-edit-budget="${esc(row.category)}">Edit amount</button>
    </div>
  </div>`;
}

function drawBudgets() {
  const env = envelopeRows(month);
  const totals = monthTotals(month);
  const spare = totals.income - env.budgeted;
  return `${pageHead('Planning', 'Budgets',
    `Monthly envelopes for ${totals.label}. Change any amount in place and every bar, badge and total recalculates at once.`,
    '<a class="btn btn-line" href="#/reports">See the category report</a>')}

  <div class="chips">
    ${chip('Budgeted', cash(env.budgeted))}
    ${chip('Spent <em>incl. savings</em>', cash(env.used), 'out')}
    ${chip('Remaining', cash(env.left), env.left < 0 ? 'out' : 'in')}
    ${chip('Over budget', `${env.overCount} ${env.overCount === 1 ? 'category' : 'categories'}`)}
    ${chip('Unbudgeted income', cash(spare))}
  </div>

  <section class="panel">
    <div class="panel-head">
      <div><h2>The month's envelopes</h2><p class="panel-sub">Spending counts what has been entered in ${esc(totals.label)}; the Savings envelope counts the monthly transfer.</p></div>
      <span class="aside-note">${env.within} of ${env.rows.length} within budget</span>
    </div>
    <div class="env-list">${env.rows.map(budgetRowHtml).join('')}</div>
  </section>

  <p class="fine">The envelopes total ${cash(env.budgeted)} against ${cash(totals.income)} of income, which leaves ${cash(spare)} for irregular costs. Savings is an envelope too: ${cash(totals.saved)} moved this month.</p>`;
}

/* ───────────────────────── bills ───────────────────────── */

function drawBills() {
  const bills = billRows(month);
  const byCategory = {};
  for (const bill of bills.rows) byCategory[bill.category] = (byCategory[bill.category] ?? 0) + bill.amount * 12;
  const named = ['Housing', 'Utilities', 'Kids & School', 'Health'].reduce((total, name) => total + (byCategory[name] ?? 0), 0);

  const rows = bills.rows.map((bill) => `<tr class="${bill.paid ? 'paid-row' : ''}">
    <td class="date-col">${esc(longDay(bill.due))}</td>
    <td><span class="payee">${esc(bill.name)}</span>${bill.paid ? '<span class="paid-tag">Paid</span>' : ''}</td>
    <td>${catLabel(bill.category)}</td>
    <td class="num">${cash(bill.amount, true)}</td>
    <td><span class="tag ${bill.autopay ? 'income' : 'expense'}">${bill.autopay ? 'Autopay' : 'Manual'}</span></td>
    <td class="row-acts">
      <button type="button" class="btn btn-xs ${bill.paid ? '' : 'btn-main'}" data-bill="${esc(bill.id)}">${bill.paid ? 'Mark unpaid' : 'Mark paid'}</button>
    </td>
  </tr>`).join('');

  return `${pageHead('Recurring', 'Bills & recurring',
    'The same twelve commitments every month. Marking one paid updates this month only and never moves money.',
    '<a class="btn btn-line" href="#/budgets">Check the envelopes</a>')}

  <div class="chips">
    ${chip('Monthly bills', cash(bills.total))}
    ${chip('Paid', cash(bills.paidTotal), 'in')}
    ${chip('Still to pay', cash(bills.remaining), 'out')}
    ${chip('On autopay', `${bills.autopay} of ${bills.rows.length}`)}
    ${chip('Yearly cost', cash(bills.annual))}
  </div>

  <div class="split wide">
    <section class="panel">
      <div class="panel-head">
        <div><h2>This month's schedule</h2><p class="panel-sub">${bills.paidCount} of ${bills.rows.length} paid · ${cash(bills.remaining)} remaining</p></div>
        <span class="aside-note">${bills.next ? `Next: ${esc(bills.next.name)}` : 'All paid'}</span>
      </div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>Due</th><th>Bill</th><th>Category</th><th class="num">Amount</th><th>Mode</th><th class="row-acts">Status</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>

    <aside class="panel side">
      <h2>What the year costs</h2>
      <p class="big-number">${cash(bills.annual)}</p>
      <p class="panel-sub">Twelve monthly charges at today's amounts, before any price change.</p>
      <ul class="mini-list">
        <li><span>Housing share</span><b>${cash(byCategory.Housing ?? 0)}</b></li>
        <li><span>Utilities share</span><b>${cash(byCategory.Utilities ?? 0)}</b></li>
        <li><span>Kids &amp; school share</span><b>${cash(byCategory['Kids & School'] ?? 0)}</b></li>
        <li><span>Health share</span><b>${cash(byCategory.Health ?? 0)}</b></li>
        <li><span>Everything else</span><b>${cash(bills.annual - named)}</b></li>
      </ul>
      <p class="fine">Marking a bill paid is a checklist, not a payment.</p>
    </aside>
  </div>`;
}

/* ───────────────────────── goals ───────────────────────── */

function drawGoals() {
  const goals = goalRows(month);
  const cards = goals.rows.map((goal) => `<article class="goal-card">
    <div class="goal-card-head">
      <div><h2>${esc(goal.name)}</h2><p class="panel-sub">${esc(goal.note)}</p></div>
      <span class="goal-percent">${percentText(goal.ratio, 0)}</span>
    </div>
    ${meter(goal.ratio, 'ok', `${goal.name} progress`)}
    <div class="goal-figs">
      <span><b>${cash(goal.saved)}</b> saved</span>
      <span class="fine">${cash(goal.target)} target</span>
      <span class="fine">${goal.reached ? 'Complete' : `${cash(goal.gap)} to go`}</span>
    </div>
    <p class="goal-plan">${goal.reached
      ? 'Target reached. Move the monthly amount to another goal when you are ready.'
      : goal.monthsLeft === null
        ? 'No recent deposits recorded, so there is no finish date to project yet.'
        : `Average ${cash(goal.average)} a month · on pace for <b>${esc(goal.finish)}</b>`}</p>
    <form class="goal-actions" data-goal="${esc(goal.id)}" novalidate>
      <label class="field inline"><span>Amount</span><input type="number" name="amount" min="0.01" step="10" inputmode="decimal" aria-label="Amount for ${esc(goal.name)}"></label>
      <button type="submit" class="btn btn-main btn-sm">Add funds</button>
      <button type="button" class="btn btn-quiet btn-sm" data-goal-out="${esc(goal.id)}">Withdraw</button>
      <p class="goal-error" role="alert"></p>
    </form>
  </article>`).join('');

  return `${pageHead('Saving', 'Savings goals',
    'Four pots with their own finish dates. Add funds or record a withdrawal; the monthly ledger stays separate.',
    '<a class="btn btn-line" href="#/tools">Emergency-fund calculator</a>')}

  <section class="panel goal-overall">
    <div>
      <p class="kicker">Across all goals</p>
      <p class="big-number">${percentText(goals.ratio, 2)}</p>
      <p class="panel-sub">${cash(goals.saved)} saved of ${cash(goals.target)}. The plan moves ${cash(goals.plan)} a month across the four goals.</p>
    </div>
    ${meter(goals.ratio, 'ok', 'Overall savings progress')}
    <div class="goal-overall-stats">
      <span><b>${cash(goals.saved)}</b><em>Saved</em></span>
      <span><b>${cash(goals.gap)}</b><em>Still to save</em></span>
      <span><b>${cash(goals.plan)}</b><em>Monthly plan</em></span>
    </div>
  </section>

  <div class="goal-grid">${cards}</div>`;
}

/* ───────────────────────── reports ───────────────────────── */

function drawReports() {
  const totals = monthTotals(month);
  const mix = categoryMix(month);
  const series = sixMonths(month);
  const at = MONTHS.findIndex((row) => row.key === month);
  const previousKey = at > 0 ? MONTHS[at - 1].key : null;
  const previous = previousKey ? monthTotals(previousKey) : null;
  const change = previous ? totals.spent - previous.spent : null;
  const changePct = previous && previous.spent > 0 ? (change / previous.spent) * 100 : null;
  const biggest = biggestBills(month, 6);

  const rows = mix.rows.map((row) => `<tr>
    <td>${catLabel(row.category)}</td>
    <td class="num">${cash(row.amount, true)}</td>
    <td class="share-col"><span class="share"><span style="width:${row.share.toFixed(1)}%;background:${COLOR_OF[row.category]}"></span></span><span class="fine">${percentText(row.share)}</span></td>
    <td class="num fine">${previous ? cash(row.earlier, true) : '—'}</td>
    <td class="num ${row.change > 0 ? 'out' : row.change < 0 ? 'in' : 'fine'}">${previous ? signedCash(row.change, true) : '—'}</td>
    <td class="num ${row.change > 0 ? 'out' : row.change < 0 ? 'in' : 'fine'}">${row.changePct === null ? '—' : `${row.changePct > 0 ? '+' : '−'}${percentText(Math.abs(row.changePct))}`}</td>
  </tr>`).join('');

  const bigItems = biggest.map((tx) => `<li>
    <span class="big-when">${esc(shortDay(tx.date))}</span>
    <span class="big-body"><b>${esc(tx.payee)}</b><em>${esc(tx.category)}</em></span>
    <span class="big-amt">${cash(tx.amount, true)}</span>
  </li>`).join('');

  return `${pageHead('Analysis', 'Reports',
    `${monthWord(month)} measured against the months before it, with every category's share and change.`,
    '<a class="btn btn-line" href="#/transactions">Open the ledger</a>')}

  <div class="chips">
    ${chip('Spending', cash(totals.spent), 'out')}
    ${chip(`vs ${previous ? monthWord(previousKey) : 'prior month'}`, previous ? `${signedCash(change)} · ${changePct > 0 ? '+' : '−'}${percentText(Math.abs(changePct))}` : '—', change > 0 ? 'out' : 'in')}
    ${chip('Average day', cash(totals.daily))}
    ${chip('Saved', cash(totals.saved))}
    ${chip('Savings rate', percentText(totals.rate, 2))}
  </div>

  <section class="panel">
    <div class="panel-head">
      <div><h2>Six-month spending trend</h2><p class="panel-sub">Monthly spending, June to November. Hover a point for its exact figure.</p></div>
      <span class="aside-note">Excludes savings transfers</span>
    </div>
    ${trendChart(series)}
  </section>

  <div class="split">
    <section class="panel">
      <div class="panel-head">
        <div><h2>Category breakdown</h2><p class="panel-sub">Share of ${esc(monthWord(month))} spending, and the move from ${previous ? esc(monthWord(previousKey)) : 'the prior month'}.</p></div>
      </div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>Category</th><th class="num">${esc(monthWord(month))}</th><th>Share</th><th class="num">${previous ? esc(monthWord(previousKey)) : 'Prior'}</th><th class="num">Change</th><th class="num">%</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="fine">Category totals add up to ${cash(mix.total)}, the month's spending total. The ${cash(totals.saved)} savings transfer is tracked separately.</p>
    </section>

    <aside class="panel side">
      <h2>Biggest expenses</h2>
      <p class="panel-sub">${esc(monthWord(month))} · top ${biggest.length}</p>
      <ul class="big-list">${bigItems}</ul>
      <a class="link" href="#/transactions">See the full ledger</a>
    </aside>
  </div>`;
}

/* ───────────────────────── tools ───────────────────────── */

function planLine(label, share, target, actual, diff) {
  const width = target > 0 ? Math.min(100, (actual / target) * 100) : 0;
  const over = diff > 0;
  return `<div class="plan-line">
    <div class="plan-head"><span>${label} <em>${share}</em></span><b class="${over ? 'out' : 'in'}">${cash(actual)} <span class="fine">of ${cash(target)}</span></b></div>
    ${meter(width, over ? 'over' : 'ok')}
    <p class="plan-foot ${over ? 'out' : 'in'}">${signedCash(diff)} ${over ? 'over target' : 'under target'}</p>
  </div>`;
}

function drawTools() {
  const totals = monthTotals(month);
  const plan = splitPlan(totals.income, month);
  const debt = payoffPlan(4200, 19.9, 250);
  const fund = rainyDay(totals.spent, goalRows(month).rows.find((goal) => goal.id === 'emergency')?.saved ?? 0);

  return `${pageHead('Calculators', 'Tools',
    'Three quick checks for the household: a spending split, a debt payoff, and the size of the rainy-day fund.',
    '<a class="btn btn-line" href="#/goals">Open savings goals</a>')}

  <div class="toolgrid">
    <section class="panel tool-card">
      <div class="panel-head"><div><h2>50 / 30 / 20 planner</h2><p class="panel-sub">Split take-home income into needs, wants and savings, then compare it with this month.</p></div></div>
      <label class="field"><span>Monthly take-home income</span><input type="number" id="split-income" value="${plan.income}" min="0" step="50" inputmode="decimal"></label>
      <div id="split-rows">
        ${planLine('Needs', '50%', plan.targets.needs, plan.actual.needs, plan.diffs.needs)}
        ${planLine('Wants', '30%', plan.targets.wants, plan.actual.wants, plan.diffs.wants)}
        ${planLine('Savings', '20%', plan.targets.savings, plan.actual.savings, plan.diffs.savings)}
      </div>
      <p class="fine" id="split-note">${cash(plan.unassigned)} of this month's income is not in any of the three buckets.</p>
    </section>

    <section class="panel tool-card">
      <div class="panel-head"><div><h2>Debt payoff</h2><p class="panel-sub">A fixed payment each month. Interest compounds monthly and the last payment shrinks to clear the balance.</p></div></div>
      <div class="form-grid compact">
        <label class="field"><span>Balance</span><input type="number" id="debt-balance" value="4200" min="0" step="50" inputmode="decimal"></label>
        <label class="field"><span>APR %</span><input type="number" id="debt-apr" value="19.9" min="0" step="0.1" inputmode="decimal"></label>
        <label class="field"><span>Monthly payment</span><input type="number" id="debt-payment" value="250" min="0" step="10" inputmode="decimal"></label>
      </div>
      <div class="calc">
        <div class="calc-line"><span>Months to payoff</span><b id="debt-months">${debt.error ? '—' : debt.months}</b></div>
        <div class="calc-line"><span>Total interest</span><b id="debt-interest">${debt.error ? '—' : cash(debt.interest, true)}</b></div>
        <div class="calc-line"><span>Total paid</span><b id="debt-paid">${debt.error ? '—' : cash(debt.paid, true)}</b></div>
        <p class="form-error" id="debt-note" role="alert">${debt.error ? esc(debt.error) : ''}</p>
      </div>
    </section>

    <section class="panel tool-card">
      <div class="panel-head"><div><h2>Emergency fund</h2><p class="panel-sub">Three and six months of essential spending, measured against the balance you have.</p></div></div>
      <div class="form-grid compact two">
        <label class="field"><span>Monthly expenses</span><input type="number" id="fund-monthly" value="${totals.spent}" min="0" step="50" inputmode="decimal"></label>
        <label class="field"><span>Current fund</span><input type="number" id="fund-balance" value="${goalRows(month).rows.find((goal) => goal.id === 'emergency')?.saved ?? 0}" min="0" step="50" inputmode="decimal"></label>
      </div>
      <div class="calc">
        <div class="calc-line"><span>3-month target</span><b id="fund-three">${cash(fund.three)}</b></div>
        <div class="calc-line"><span>6-month target</span><b id="fund-six">${cash(fund.six)}</b></div>
        <div class="calc-line"><span>Current coverage</span><b id="fund-cover">${fund.months.toFixed(1)} months</b></div>
      </div>
      <div class="fund-bars">
        <div><span class="fine">Of the 3-month target</span><div id="fund-three-bar">${meter(fund.threePct)}</div></div>
        <div><span class="fine">Of the 6-month target</span><div id="fund-six-bar">${meter(fund.sixPct)}</div></div>
      </div>
    </section>
  </div>

  <section class="panel note-panel">
    <h2>How the numbers work</h2>
    <p>Needs pool Housing, Groceries, Transport, Utilities, Kids &amp; School and Health. Wants pool Dining Out, Entertainment and Clothing. Savings counts the monthly transfer. Debt interest compounds at APR ÷ 12, and every calculator follows the month selected at the top of the page.</p>
  </section>`;
}

/* ───────────────────────── household ───────────────────────── */

function drawHousehold() {
  const earned = add(MEMBERS, (member) => member.earns);
  const monthsOnFile = new Set(db.transactions.map((tx) => tx.date.slice(0, 7))).size;
  const startDay = Number(db.settings.monthStart) || 1;
  const startLabel = startDay === 1 ? '1st' : startDay === 5 ? '5th' : startDay === 15 ? '15th' : '28th';

  const memberRows = MEMBERS.map((member) => `<tr>
    <td><span class="payee">${esc(member.name)}</span><span class="sub-line">${esc(member.detail)}</span></td>
    <td>${esc(member.role)}</td>
    <td class="num">${member.dependent ? '<span class="fine">Dependent</span>' : cash(member.earns, true)}</td>
    <td class="num fine">${member.dependent ? '—' : percentText((member.earns / earned) * 100)}</td>
  </tr>`).join('');

  return `${pageHead('Setup', 'Household',
    'Who earns what, how the demo is configured, and the controls for the data kept in this browser.',
    '<a class="btn btn-line" href="#/transactions">Review the ledger</a>')}

  <div class="split">
    <section class="panel">
      <div class="panel-head">
        <div><h2>Members</h2><p class="panel-sub">Two adults, two children, one shared side-income line.</p></div>
        <span class="aside-note">${cash(earned)} a month</span>
      </div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>Member</th><th>Role</th><th class="num">Monthly</th><th class="num">Share</th></tr></thead>
          <tbody>${memberRows}</tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head"><div><h2>Settings</h2><p class="panel-sub">USD is fixed; the household name appears in the footer.</p></div></div>
      <form id="pref-form" class="stack-form">
        <label class="field"><span>Household name</span><input type="text" id="pref-name" maxlength="48" value="${esc(db.settings.householdName)}"></label>
        <label class="field"><span>Currency</span><input type="text" value="USD — US dollar" disabled></label>
        <label class="field"><span>Month starts on</span><select id="pref-start">
          <option value="1"${startDay === 1 ? ' selected' : ''}>1st of the month</option>
          <option value="5"${startDay === 5 ? ' selected' : ''}>5th of the month</option>
          <option value="15"${startDay === 15 ? ' selected' : ''}>15th of the month</option>
          <option value="28"${startDay === 28 ? ' selected' : ''}>28th of the month</option>
        </select></label>
        <button type="submit" class="btn btn-main">Save settings</button>
        <p class="fine">The saved cycle starts on the ${startLabel}. Totals stay calendar-month totals; this preference is stored with your other settings and does not move them.</p>
      </form>
    </section>
  </div>

  <section class="panel">
    <div class="panel-head">
      <div><h2>Demo data</h2><p class="panel-sub">Edits live in this browser's localStorage. Export writes the full current dataset as JSON.</p></div>
      <span class="aside-note">${db.transactions.length} transactions · ${monthsOnFile} months</span>
    </div>
    <div class="data-grid">
      <div class="data-cell"><span>Transactions</span><b>${db.transactions.length}</b></div>
      <div class="data-cell"><span>Budget envelopes</span><b>${db.budgets.length}</b></div>
      <div class="data-cell"><span>Recurring bills</span><b>${RECURRING.length}</b></div>
      <div class="data-cell"><span>Savings goals</span><b>${db.goals.length}</b></div>
      <div class="data-cell"><span>Months covered</span><b>${MONTHS.length}</b></div>
    </div>
    <div class="data-actions">
      <button type="button" class="btn btn-main" id="export-data">Download JSON</button>
      <button type="button" class="btn btn-danger" id="reset-data">Reset demo data</button>
      <span class="fine" id="data-note">The export covers transactions, budgets, paid flags, goals and settings.</span>
    </div>
  </section>

  <section class="panel note-panel">
    <h2>About this site</h2>
    <p>The Alvarez family is fictional: Maya and Leo, their children Sofía and Mateo, and a quiet month in November 2026. The site is plain HTML, CSS and JavaScript with no build step, no framework and no network requests. Every figure comes from one seed dataset, and Reset restores it.</p>
  </section>`;
}

/* ───────────────────────── interactions ───────────────────────── */

function bindTransactions(host) {
  const search = host.querySelector('#tx-search');
  const cat = host.querySelector('#tx-cat-filter');
  const kind = host.querySelector('#tx-kind-filter');
  const scope = host.querySelector('#tx-scope');

  function repaint() {
    const rows = visibleTx();
    const body = host.querySelector('#tx-body');
    const chips = host.querySelector('#tx-chips');
    const count = host.querySelector('#tx-count');
    if (body) body.innerHTML = txRows(rows);
    if (chips) chips.innerHTML = txSummary(rows);
    if (count) count.textContent = `${rows.length} shown`;
  }

  search?.addEventListener('input', () => { txFilter.q = search.value; repaint(); });
  cat?.addEventListener('change', () => { txFilter.cat = cat.value; repaint(); });
  kind?.addEventListener('change', () => { txFilter.kind = kind.value; repaint(); });
  scope?.addEventListener('change', () => { txFilter.scope = scope.value; repaint(); });

  host.querySelector('#new-tx')?.addEventListener('click', () => {
    txForm.open = true;
    txForm.edit = null;
    paint(false);
  });

  host.querySelector('#tx-cancel')?.addEventListener('click', () => {
    txForm.open = false;
    txForm.edit = null;
    paint(false);
  });

  const type = host.querySelector('#tx-type');
  const category = host.querySelector('#tx-cat');
  if (type && category) {
    if (type.value === 'income') {
      category.value = INCOME;
      category.disabled = true;
    }
    type.addEventListener('change', () => {
      if (type.value === 'income') {
        category.value = INCOME;
        category.disabled = true;
      } else {
        category.disabled = false;
        if (category.value === INCOME) category.value = 'Groceries';
      }
    });
  }

  host.querySelector('#tx-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const error = host.querySelector('#tx-error');
    const payee = String(data.get('payee') ?? '').trim();
    const amount = round2(data.get('amount'));
    const kindValue = String(data.get('type') ?? 'expense');
    const date = String(data.get('date') ?? '');
    const categoryValue = kindValue === 'income' ? INCOME : String(data.get('category') ?? 'Groceries');
    if (!payee) { error.textContent = 'Add a payee before saving.'; return; }
    if (!Number.isFinite(amount) || amount <= 0) { error.textContent = 'Enter an amount above zero.'; return; }
    if (!/^2026-(0[6-9]|1[01])-\d{2}$/.test(date)) { error.textContent = 'Pick a date between June and November 2026.'; return; }
    if (txForm.edit) {
      const row = db.transactions.find((tx) => tx.id === txForm.edit);
      if (row) Object.assign(row, { date, payee, amount, type: kindValue, category: categoryValue });
    } else {
      db.transactions.push({
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date, payee, amount, type: kindValue, category: categoryValue,
      });
    }
    txForm.open = false;
    txForm.edit = null;
    persist();
    month = date.slice(0, 7);
    syncMonthPicker();
    paint(false);
  });

  host.querySelector('#tx-table')?.addEventListener('click', (event) => {
    const edit = event.target.closest('[data-edit]')?.getAttribute('data-edit');
    const remove = event.target.closest('[data-remove]')?.getAttribute('data-remove');
    if (edit) {
      txForm.edit = edit;
      txForm.open = true;
      paint(false);
      return;
    }
    if (remove) {
      const row = db.transactions.find((tx) => tx.id === remove);
      if (!row) return;
      if (!window.confirm(`Delete the ${row.payee} entry of ${cash(row.amount, true)}?`)) return;
      db.transactions = db.transactions.filter((tx) => tx.id !== remove);
      persist();
      paint(false);
    }
  });
}

function bindBudgets(host) {
  host.addEventListener('click', (event) => {
    const edit = event.target.closest('[data-edit-budget]')?.getAttribute('data-edit-budget');
    if (edit) {
      editingBudget = edit;
      paint(false);
      return;
    }
    if (event.target.closest('[data-cancel-budget]')) {
      editingBudget = null;
      paint(false);
    }
  });

  host.querySelectorAll('[data-budget-form]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const categoryName = form.getAttribute('data-budget-form');
      const amount = round2(new FormData(form).get('amount'));
      if (!Number.isFinite(amount) || amount < 0) {
        form.querySelector('input')?.focus();
        return;
      }
      const row = db.budgets.find((budget) => budget.category === categoryName);
      if (row) row.amount = amount;
      editingBudget = null;
      persist();
      paint(false);
    });
  });
}

function bindBills(host) {
  host.addEventListener('click', (event) => {
    const id = event.target.closest('[data-bill]')?.getAttribute('data-bill');
    if (!id) return;
    const key = `${id}:${month}`;
    if (db.billsPaid[key]) delete db.billsPaid[key];
    else db.billsPaid[key] = true;
    persist();
    paint(false);
  });
}

function bindGoals(host) {
  function move(goalId, direction, form) {
    const goal = db.goals.find((row) => row.id === goalId);
    if (!goal) return;
    const amount = round2(new FormData(form).get('amount'));
    const error = form.querySelector('.goal-error');
    if (!Number.isFinite(amount) || amount <= 0) {
      error.textContent = 'Enter an amount above zero.';
      return;
    }
    if (direction === 'out' && amount > goal.saved) {
      error.textContent = `Only ${cash(goal.saved)} is saved in this goal.`;
      return;
    }
    if (direction === 'in') {
      goal.saved = round2(goal.saved + amount);
      goal.contributions = [...goal.contributions, amount];
    } else {
      goal.saved = round2(goal.saved - amount);
    }
    persist();
    paint(false);
  }

  host.querySelectorAll('[data-goal]').forEach((form) => {
    const goalId = form.getAttribute('data-goal');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      move(goalId, 'in', form);
    });
    form.querySelector('[data-goal-out]')?.addEventListener('click', () => move(goalId, 'out', form));
  });
}

function bindTools(host) {
  const income = host.querySelector('#split-income');
  const rowsHost = host.querySelector('#split-rows');
  const note = host.querySelector('#split-note');

  function redrawPlan() {
    const plan = splitPlan(income.value, month);
    rowsHost.innerHTML = [
      planLine('Needs', '50%', plan.targets.needs, plan.actual.needs, plan.diffs.needs),
      planLine('Wants', '30%', plan.targets.wants, plan.actual.wants, plan.diffs.wants),
      planLine('Savings', '20%', plan.targets.savings, plan.actual.savings, plan.diffs.savings),
    ].join('');
    note.textContent = `${cash(plan.unassigned)} of this month's income is not in any of the three buckets.`;
  }
  income?.addEventListener('input', redrawPlan);

  const balance = host.querySelector('#debt-balance');
  const apr = host.querySelector('#debt-apr');
  const payment = host.querySelector('#debt-payment');
  const months = host.querySelector('#debt-months');
  const interest = host.querySelector('#debt-interest');
  const paid = host.querySelector('#debt-paid');
  const debtNote = host.querySelector('#debt-note');

  function redrawDebt() {
    const result = payoffPlan(balance.value, apr.value, payment.value);
    if (result.error) {
      months.textContent = '—';
      interest.textContent = '—';
      paid.textContent = '—';
      debtNote.textContent = result.error;
      return;
    }
    months.textContent = String(result.months);
    interest.textContent = cash(result.interest, true);
    paid.textContent = cash(result.paid, true);
    debtNote.textContent = result.months >= 1200 ? 'At this payment the balance takes over a century to clear.' : '';
  }
  [balance, apr, payment].forEach((field) => field?.addEventListener('input', redrawDebt));

  const monthly = host.querySelector('#fund-monthly');
  const fundBalance = host.querySelector('#fund-balance');
  const three = host.querySelector('#fund-three');
  const six = host.querySelector('#fund-six');
  const cover = host.querySelector('#fund-cover');
  const threeBar = host.querySelector('#fund-three-bar');
  const sixBar = host.querySelector('#fund-six-bar');

  function redrawFund() {
    const fund = rainyDay(monthly.value, fundBalance.value);
    three.textContent = cash(fund.three);
    six.textContent = cash(fund.six);
    cover.textContent = `${fund.months.toFixed(1)} months`;
    threeBar.innerHTML = meter(fund.threePct);
    sixBar.innerHTML = meter(fund.sixPct);
  }
  [monthly, fundBalance].forEach((field) => field?.addEventListener('input', redrawFund));
}

function bindHousehold(host) {
  host.querySelector('#pref-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = host.querySelector('#pref-name').value.trim() || 'Alvarez Household';
    const start = Number(host.querySelector('#pref-start').value) || 1;
    db.settings.householdName = name;
    db.settings.monthStart = [1, 5, 15, 28].includes(start) ? start : 1;
    persist();
    paint(false);
  });

  host.querySelector('#export-data')?.addEventListener('click', () => {
    const payload = JSON.stringify({
      format: 'alvarez-ledger/v3',
      exportedAt: new Date().toISOString(),
      currency: 'USD',
      settings: db.settings,
      budgetAmounts: db.budgets,
      billsPaid: db.billsPaid,
      goals: db.goals,
      transactions: db.transactions,
    }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `alvarez-household-${month}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    const note = host.querySelector('#data-note');
    if (note) note.textContent = `Downloaded alvarez-household-${month}.json (${payload.length.toLocaleString('en-US')} bytes).`;
  });

  host.querySelector('#reset-data')?.addEventListener('click', () => {
    if (window.confirm('Reset the demo? Every edit in this browser will be replaced by the original seed data.')) {
      restoreDemo();
      syncMonthPicker();
      paint(false);
    }
  });
}

/* ───────────────────────── router ───────────────────────── */

const ROUTES = [
  { id: 'overview', label: 'Overview', draw: drawOverview, bind: null },
  { id: 'transactions', label: 'Transactions', draw: drawTransactions, bind: bindTransactions },
  { id: 'budgets', label: 'Budgets', draw: drawBudgets, bind: bindBudgets },
  { id: 'bills', label: 'Bills & recurring', draw: drawBills, bind: bindBills },
  { id: 'goals', label: 'Savings goals', draw: drawGoals, bind: bindGoals },
  { id: 'reports', label: 'Reports', draw: drawReports, bind: null },
  { id: 'tools', label: 'Tools', draw: drawTools, bind: bindTools },
  { id: 'household', label: 'Household', draw: drawHousehold, bind: bindHousehold },
];

let paintTicket = 0;

function currentRoute() {
  const raw = (window.location.hash || '#/').split('?')[0];
  const slug = raw.replace(/^#\/?/, '').replace(/\/$/, '');
  if (slug === '') return ROUTES[0];
  return ROUTES.find((route) => route.id === slug) ?? null;
}

function drawMissing() {
  return `<section class="panel error-panel">
    <p class="kicker">Not found</p>
    <h1>There is no page at that address</h1>
    <p class="lede">The ledger has eight sections. Start from the overview and follow a link in the sidebar.</p>
    <p><a class="btn btn-main" href="#/">Back to the overview</a></p>
  </section>`;
}

function syncMonthPicker() {
  const picker = document.getElementById('month');
  if (picker) picker.value = month;
}

function paint(keepScroll = false) {
  const ticket = ++paintTicket;
  const route = currentRoute();
  const host = document.getElementById('view');
  window.__shotReady = false;

  const crumb = document.getElementById('crumb');
  if (crumb) crumb.textContent = route ? route.label : 'Not found';
  document.title = `${route ? route.label : 'Not found'} · Alvarez Household Ledger`;

  document.querySelectorAll('#side-nav a').forEach((link) => {
    const active = Boolean(route) && link.getAttribute('data-page') === route.id;
    link.classList.toggle('on', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const footName = document.getElementById('foot-name');
  if (footName) footName.textContent = db.settings.householdName;

  host.innerHTML = route ? route.draw() : drawMissing();
  if (ticket !== paintTicket) return;
  if (route && route.bind) route.bind(host);
  if (!keepScroll) window.scrollTo(0, 0);
  window.__shotReady = true;
}

syncMonthPicker();
document.getElementById('month')?.addEventListener('change', (event) => {
  if (MONTHS.some((row) => row.key === event.target.value)) {
    month = event.target.value;
    paint(false);
  }
});
document.querySelector('.skip')?.addEventListener('click', (event) => {
  event.preventDefault();
  document.getElementById('view')?.focus();
});
window.addEventListener('hashchange', () => paint());
paint();

// A small handle for the offline smoke test: the same state and month the pages use.
window.__ledger = {
  get state() { return db; },
  get month() { return month; },
};
