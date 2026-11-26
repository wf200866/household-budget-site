// The ledger's single seed: household, categories, envelopes, recurring bills, savings goals and
// six months of entries. Everything the site shows is worked out from this at run time, so changing
// a number here moves every total, chart and envelope in the app.

export const HOUSEHOLD_NAME = 'Alvarez Household';
export const INCOME = 'Income';

export const MONTHS = [
  { key: '2026-06', short: 'Jun' },
  { key: '2026-07', short: 'Jul' },
  { key: '2026-08', short: 'Aug' },
  { key: '2026-09', short: 'Sep' },
  { key: '2026-10', short: 'Oct' },
  { key: '2026-11', short: 'Nov' },
];

export const DEFAULT_MONTH = '2026-11';

// Each category carries the colour used for it everywhere and the 50/30/20 bucket it feeds.
export const CATEGORIES = [
  { name: 'Housing', color: '#1d5b46', bucket: 'needs' },
  { name: 'Groceries', color: '#4b8a68', bucket: 'needs' },
  { name: 'Transport', color: '#79a48b', bucket: 'needs' },
  { name: 'Dining Out', color: '#b8752e', bucket: 'wants' },
  { name: 'Utilities', color: '#c99a52', bucket: 'needs' },
  { name: 'Kids & School', color: '#9a6a4c', bucket: 'needs' },
  { name: 'Entertainment', color: '#8c7f5a', bucket: 'wants' },
  { name: 'Health', color: '#5f7f8a', bucket: 'needs' },
  { name: 'Clothing', color: '#a35d4f', bucket: 'wants' },
  { name: 'Savings', color: '#2f6f55', bucket: 'savings' },
];

export const MEMBERS = [
  { id: 'maya', name: 'Maya Alvarez', role: 'Salaried · Northwind Studio', detail: 'Design lead, monthly pay on the 1st', earns: 4600, dependent: false },
  { id: 'leo', name: 'Leo Alvarez', role: 'Salaried · Cedar Works', detail: 'Operations coordinator, monthly pay on the 1st', earns: 2900, dependent: false },
  { id: 'side', name: 'Household side work', role: 'Freelance and resale', detail: 'Design invoices and weekend resale, paid mid-month', earns: 350, dependent: false },
  { id: 'sofia', name: 'Sofía Alvarez', role: 'Dependent · age 12', detail: 'Lincoln Elementary, year 7', earns: 0, dependent: true },
  { id: 'mateo', name: 'Mateo Alvarez', role: 'Dependent · age 8', detail: 'Lincoln Elementary, year 3', earns: 0, dependent: true },
];

export const ENVELOPES = [
  { category: 'Housing', amount: 1850 },
  { category: 'Groceries', amount: 750 },
  { category: 'Transport', amount: 380 },
  { category: 'Dining Out', amount: 300 },
  { category: 'Utilities', amount: 340 },
  { category: 'Kids & School', amount: 600 },
  { category: 'Entertainment', amount: 160 },
  { category: 'Health', amount: 260 },
  { category: 'Clothing', amount: 160 },
  { category: 'Savings', amount: 1200 },
];

export const RECURRING = [
  { id: 'mortgage', name: 'Meridian Mortgage', category: 'Housing', day: 1, amount: 1850, autopay: true },
  { id: 'gym', name: 'Riverbend Gym', category: 'Health', day: 2, amount: 45, autopay: true },
  { id: 'soccer', name: 'Willow Soccer Club', category: 'Kids & School', day: 3, amount: 60, autopay: false },
  { id: 'auto', name: 'Cascade Auto Insurance', category: 'Transport', day: 5, amount: 142, autopay: true },
  { id: 'internet', name: 'Fibrant Fiber', category: 'Utilities', day: 8, amount: 70, autopay: true },
  { id: 'pharmacy', name: 'Riverbend Pharmacy plan', category: 'Health', day: 9, amount: 38, autopay: true },
  { id: 'music', name: 'Oak Street Music Lessons', category: 'Kids & School', day: 10, amount: 120, autopay: false },
  { id: 'electric', name: 'City Power', category: 'Utilities', day: 12, amount: 128, autopay: true },
  { id: 'water', name: 'City Water', category: 'Utilities', day: 18, amount: 64, autopay: true },
  { id: 'streaming', name: 'Northlight Streaming', category: 'Entertainment', day: 20, amount: 26, autopay: true },
  { id: 'mobile', name: 'Pine Mobile', category: 'Utilities', day: 22, amount: 78, autopay: true },
  { id: 'cloud', name: 'Cloudbox & apps', category: 'Entertainment', day: 25, amount: 16, autopay: true },
];

export const GOALS = [
  {
    id: 'emergency',
    name: 'Emergency fund',
    target: 10000,
    saved: 6250,
    monthlyPlan: 300,
    contributions: [300, 300, 300, 300, 300, 300],
    note: 'Six months of essential bills, kept in a high-yield account.',
  },
  {
    id: 'vacation',
    name: 'Family vacation',
    target: 3200,
    saved: 1850,
    monthlyPlan: 150,
    contributions: [150, 150, 150, 150, 150, 150],
    note: 'Two weeks in the mountains next summer, cabin and travel included.',
  },
  {
    id: 'car',
    name: 'New car',
    target: 8000,
    saved: 3400,
    monthlyPlan: 200,
    contributions: [200, 200, 200, 200, 200, 200],
    note: 'Replace the wagon before the next inspection cycle.',
  },
  {
    id: 'college',
    name: "Kids' college",
    target: 15000,
    saved: 2100,
    monthlyPlan: 250,
    contributions: [250, 250, 250, 250, 250, 250],
    note: 'Seed money for Sofía and Mateo, kept apart from the emergency fund.',
  },
];

// One expense line per category per month; the amount for that month comes from SPEND_BY_MONTH.
const SPEND_BY_MONTH = {
  '2026-06': { Housing: 1850, Groceries: 662, Transport: 310, 'Dining Out': 276, Utilities: 331, 'Kids & School': 505, Entertainment: 96, Health: 172, Clothing: 138, Savings: 900 },
  '2026-07': { Housing: 1850, Groceries: 728, Transport: 296, 'Dining Out': 238, Utilities: 349, 'Kids & School': 470, Entertainment: 104, Health: 188, Clothing: 82, Savings: 900 },
  '2026-08': { Housing: 1850, Groceries: 690, Transport: 322, 'Dining Out': 265, Utilities: 372, 'Kids & School': 610, Entertainment: 135, Health: 120, Clothing: 110, Savings: 900 },
  '2026-09': { Housing: 1850, Groceries: 745, Transport: 268, 'Dining Out': 210, Utilities: 318, 'Kids & School': 560, Entertainment: 88, Health: 230, Clothing: 64, Savings: 900 },
  '2026-10': { Housing: 1850, Groceries: 684, Transport: 304, 'Dining Out': 292, Utilities: 355, 'Kids & School': 495, Entertainment: 142, Health: 148, Clothing: 178, Savings: 900 },
  '2026-11': { Housing: 1850, Groceries: 712, Transport: 286, 'Dining Out': 248, Utilities: 342, 'Kids & School': 528, Entertainment: 118, Health: 206, Clothing: 96, Savings: 900 },
};

const COST_LINES = [
  { category: 'Housing', payee: 'Meridian Mortgage', day: 1 },
  { category: 'Groceries', payee: 'Harvest Market', day: 6 },
  { category: 'Transport', payee: 'Shell & Metro Transit', day: 9 },
  { category: 'Utilities', payee: 'City Power, Water & Fiber', day: 12 },
  { category: 'Dining Out', payee: "Luigi's Trattoria & takeout", day: 14 },
  { category: 'Kids & School', payee: 'Lincoln Elementary & clubs', day: 17 },
  { category: 'Health', payee: 'Cascade Health & Pharmacy', day: 19 },
  { category: 'Entertainment', payee: 'Northlight Streaming & Cinema', day: 23 },
  { category: 'Clothing', payee: 'Thread & Co.', day: 26 },
  { category: 'Savings', payee: 'Monthly savings plan', day: 28 },
];

const INCOME_LINES = [
  { payee: 'Maya Alvarez — Northwind Studio', day: 1, amount: 4600 },
  { payee: 'Leo Alvarez — Cedar Works', day: 1, amount: 2900 },
  { payee: 'Alvarez side work — design invoice', day: 15, amount: 350 },
];

const two = (value) => String(value).padStart(2, '0');

export function createSeed() {
  const transactions = [];
  for (const month of MONTHS) {
    let n = 0;
    for (const line of INCOME_LINES) {
      transactions.push({
        id: `${month.key}-in-${++n}`,
        date: `${month.key}-${two(line.day)}`,
        payee: line.payee,
        category: INCOME,
        type: 'income',
        amount: line.amount,
      });
    }
    for (const line of COST_LINES) {
      transactions.push({
        id: `${month.key}-out-${++n}`,
        date: `${month.key}-${two(line.day)}`,
        payee: line.payee,
        category: line.category,
        type: 'expense',
        amount: SPEND_BY_MONTH[month.key][line.category],
      });
    }
  }
  return {
    version: 3,
    transactions,
    budgets: ENVELOPES.map((row) => ({ ...row })),
    billsPaid: {},
    goals: GOALS.map((goal) => ({ ...goal, contributions: goal.contributions.slice() })),
    settings: {
      currency: 'USD',
      monthStart: 1,
      householdName: HOUSEHOLD_NAME,
    },
  };
}
