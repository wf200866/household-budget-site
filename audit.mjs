// Independent arithmetic audit of the November 2026 figures the site quotes. It sums the seed
// itself instead of importing the app's derivations, so a mistake in app.js cannot hide here.
// Usage: node audit.mjs

import { createSeed, RECURRING } from './app/data.js';

const db = createSeed();
const MONTH = '2026-11';
const failures = [];

const round2 = (value) => Math.round(value * 100) / 100;
const money = (value) => `$${value.toFixed(2)}`;

function expect(name, actual, wanted, tolerance = 0.005) {
  const ok = Math.abs(actual - wanted) <= tolerance;
  if (!ok) failures.push(name);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${money(actual)} (want ${money(wanted)})`);
}

const inMonth = (key) => db.transactions.filter((tx) => tx.date.slice(0, 7) === key);
const total = (rows, pick) => rows.reduce((sum, row) => sum + pick(row), 0);

const rows = inMonth(MONTH);
const income = total(rows.filter((tx) => tx.type === 'income'), (tx) => tx.amount);
const expenses = rows.filter((tx) => tx.type === 'expense');
const saved = total(expenses.filter((tx) => tx.category === 'Savings'), (tx) => tx.amount);
const outflow = total(expenses, (tx) => tx.amount);
const spent = outflow - saved;
const left = income - outflow;
const rate = (saved / income) * 100;
const daily = spent / 30;

console.log('NOVEMBER 2026');
console.log(`income ${money(income)} = 4,600 + 2,900 + 350`);
console.log(`spending ${money(spent)} (everyday categories)`);
console.log(`savings transfer ${money(saved)}`);
console.log(`outflow ${money(outflow)} = spending + savings`);
console.log(`left over ${money(left)} = income - outflow`);
console.log(`savings rate ${rate.toFixed(2)}% = ${money(saved)} / ${money(income)}`);
console.log(`average daily spend ${money(daily)} = ${money(spent)} / 30 days`);

expect('income', income, 7850);
expect('spending', spent, 4386);
expect('savings transfer', saved, 900);
expect('outflow', outflow, 5286);
expect('left over', left, 2564);
expect('savings rate %', round2(rate * 100) / 100, 11.46);
expect('average daily spend', round2(daily), 146.2);

const byCategory = {};
for (const tx of expenses) byCategory[tx.category] = (byCategory[tx.category] ?? 0) + tx.amount;
const wanted = {
  Housing: 1850,
  Groceries: 712,
  Transport: 286,
  'Dining Out': 248,
  Utilities: 342,
  'Kids & School': 528,
  Entertainment: 118,
  Health: 206,
  Clothing: 96,
  Savings: 900,
};

console.log('\nCATEGORY SPENDS');
for (const [name, amount] of Object.entries(wanted)) {
  console.log(`${name}: ${money(byCategory[name] ?? 0)}`);
  expect(`category ${name}`, byCategory[name] ?? 0, amount);
}
expect('all ten categories sum to outflow', total(Object.values(byCategory), (value) => value), 5286);
expect('nine non-savings categories sum to spending',
  total(Object.entries(byCategory).filter(([name]) => name !== 'Savings'), ([, value]) => value), 4386);

const october = total(inMonth('2026-10').filter((tx) => tx.type === 'expense' && tx.category !== 'Savings'), (tx) => tx.amount);
expect('October spending for the report change', october, 4448);

const budgetSum = total(db.budgets, (row) => row.amount);
const budgetUsed = total(db.budgets, (row) => byCategory[row.category] ?? 0);
console.log(`\nBUDGETS: sum ${money(budgetSum)}, used ${money(budgetUsed)}, left ${money(budgetSum - budgetUsed)}`);
expect('budget envelopes sum', budgetSum, 6000);
expect('envelope spending incl. savings', budgetUsed, 5286);
expect('envelope remainder', budgetSum - budgetUsed, 714);

const billSum = total(RECURRING, (bill) => bill.amount);
console.log(`\nBILLS: ${RECURRING.length} recurring charges, ${money(billSum)} a month, ${money(billSum * 12)} a year`);
expect('monthly bills', billSum, 2637);
expect('yearly bills', billSum * 12, 31644);

const goalsSaved = db.goals.reduce((sum, goal) => sum + goal.saved, 0);
const goalsTarget = db.goals.reduce((sum, goal) => sum + goal.target, 0);
const goalsPlan = db.goals.reduce((sum, goal) => sum + goal.monthlyPlan, 0);
console.log(`\nGOALS: saved ${money(goalsSaved)} = 6,250 + 1,850 + 3,400 + 2,100; target ${money(goalsTarget)}; plan ${money(goalsPlan)}`);
expect('goals saved', goalsSaved, 13600);
expect('goals target', goalsTarget, 36200);
expect('goals monthly plan', goalsPlan, 900);
expect('goals progress %', round2((goalsSaved / goalsTarget) * 100 * 100) / 100, 37.57);

const split = { needs: 7850 * 0.5, wants: 7850 * 0.3, savings: 7850 * 0.2 };
console.log(`\n50/30/20 on 7,850: needs ${money(split.needs)}, wants ${money(split.wants)}, savings ${money(split.savings)}`);
expect('50/30/20 needs', split.needs, 3925);
expect('50/30/20 wants', split.wants, 2355);
expect('50/30/20 savings', split.savings, 1570);

console.log('\nDEBT AMORTISATION 4,200 at 19.9% APR, monthly rate 0.0165833, payment 250');
let balance = 4200;
let interestSum = 0;
let paidSum = 0;
let months = 0;
let lastPayment = 0;
const monthlyRate = 19.9 / 100 / 12;
while (balance > 0.004 && months < 1200) {
  const charged = balance * monthlyRate;
  const toPrincipal = Math.min(250 - charged, balance);
  const payment = toPrincipal + charged;
  balance -= toPrincipal;
  interestSum += charged;
  paidSum += payment;
  lastPayment = payment;
  months += 1;
  if (months <= 3 || months >= 19) {
    console.log(`month ${String(months).padStart(2, '0')}: interest ${charged.toFixed(2)}, principal ${toPrincipal.toFixed(2)}, payment ${payment.toFixed(2)}, balance ${Math.max(0, balance).toFixed(2)}`);
  }
}
expect('debt months', months, 20);
expect('debt total interest', interestSum, 764, 0.01);
expect('debt total paid', paidSum, 4964, 0.01);
console.log(`final payment ${money(lastPayment)}`);

const mix = Object.entries(byCategory).filter(([name]) => name !== 'Savings').map(([, value]) => value);
const mixTotal = total(mix, (value) => value);
const shareSum = mix.reduce((sum, value) => sum + (value / mixTotal) * 100, 0);
expect('report category shares sum to 100%', shareSum, 100, 0.001);

expect('seed transaction count', db.transactions.length, 78);

console.log(failures.length === 0 ? '\nAUDIT PASS: every quoted figure matches' : `\nAUDIT FAIL: ${failures.join(', ')}`);
process.exit(failures.length === 0 ? 0 : 1);
