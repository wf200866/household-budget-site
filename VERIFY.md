# VERIFY — Alvarez Household Ledger (Phase B, post-opening build)

All commands ran in this session on 2026-11-26 after the competition opened, from
`~/workspace/makefun/best-household-budget-site/repo`, with Node v24.22.1 and Chromium 1248 at
`~/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`. Nothing touches the network.
Evidence ids come from `~/workspace/evidence.sh`.

## 1. Deterministic hand-in and dossier (`e-e4f1`, `e-d794`)

```
rm -rf out1 out2 out && mkdir -p out1 out2
MAKEFUN_OUTPUT_DIR=out1 node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts
diff -r out1 out2          # exit 0, no output
MAKEFUN_OUTPUT_DIR=out node main.ts
```

- Both runs exited 0; `diff -r` found no difference, so the two dossier builds are byte-identical.
- `out/dossier.json` is 533,339 bytes (limit 1.5 MiB) and parses; `text` is 108,566 bytes
  (cap 163,840); it holds 4 images, the cover `1-dashboard.jpg`.
- Load block: **first load 4 files, 27,129 bytes gzip-9** (index.html 3,594 raw / 1,418 gzip,
  style.css 26,583 / 5,285, app.js 69,455 / 17,876, data.js 8,138 / 2,550). Whole app 107,770 bytes,
  no vendored file in `app/`, `URLs in the source: 0`.
- `vendor/makefun-frontend.ts` sha256 is
  `4c8da1c8e76490b3a847670f49137d3ec23953e3c988fe6a6cb320fce5739240`, identical to the kit copy.

## 2. Screenshots (`e-9c22`)

`node shots.mjs` exit 0. Each context cleared localStorage, blocked every non-local request, and
waited for `window.__shotReady`.

| file | viewport | bytes | limit | sha256 (first 12) |
|---|---|---|---|---|
| 1-dashboard.jpg | 1280x800 | 98,152 | 262,144 | c7b653061059 |
| 2-transactions.jpg | 1280x800 | 102,796 | 262,144 | 7fcbd44b6edd |
| 3-reports.jpg | 1280x800 | 69,684 | 262,144 | a73edaaffc93 |
| 4-dashboard-phone.jpg | 390x844 | 44,562 | 262,144 | 887fd9ba211c |

```
external requests blocked: 0
console errors: 0
page errors: 0
local failures: 0
```

Desktop long side 1280, short side 800; the phone shot is 844 tall and 390 wide, so the 360 px
short-side minimum holds.

## 3. Smoke test (`e-3ffd`)

`node smoke.mjs` exit 0, **20/20 checks passed**:

- All eight hash routes render an `h1` and more than 200 characters of content.
- The month picker re-renders September 2026 and back.
- **The transaction summary separates spending from the transfer**: Spending excl. savings
  **$4,386**, Savings moved **$900**, Outflow incl. savings **$5,286**, Net +$2,564.
- Groceries filter: 1 row, exactly the 1 seeded November grocery entry.
- Adding a $120 groceries entry dated 2026-11-26 moves November spending **$4,386 → $4,506**
  (+$120 exactly), and the Groceries envelope reads **$832 of $750, Over by $82, 111% used,
  Over budget**.
- 50/30/20 on $7,850 shows **$3,925 / $2,355 / $1,570**.
- Debt tool: $4,200 at 19.9% with $250 → **20 months, $764.00 interest**.
- Emergency fund with $4,386 a month → **$13,158 / $26,316**.
- **Reports trend**: six month labels, the first reads "June", the last reads the full
  "November", and the last label's box is inside the SVG's left and right edges.
- 0 external requests, 0 console errors, 0 page errors.

## 4. Arithmetic audit — November 2026 (`e-59a5`)

`node audit.mjs` exit 0, `AUDIT PASS: every quoted figure matches`. The audit sums the seed
directly instead of importing the app's derivations.

| figure | value |
|---|---|
| Income | **$7,850.00** = 4,600 + 2,900 + 350 |
| Spending (no savings transfer) | **$4,386.00** |
| Savings transfer | **$900.00** |
| Outflow | **$5,286.00** |
| Left over | **$2,564.00** |
| Savings rate | **11.46%** |
| Average daily spend | **$146.20** = 4,386 / 30 |

Category spends: Housing $1,850 · Groceries $712 · Transport $286 · Dining Out $248 ·
Utilities $342 · Kids & School $528 · Entertainment $118 · Health $206 · Clothing $96 ·
Savings $900. All ten sum to $5,286 (outflow); the nine non-savings sum to $4,386.
October spending $4,448. Budgets sum **$6,000**, used $5,286, left $714. Bills **$2,637/mo**,
**$31,644/yr**. Goals saved **$13,600** of **$36,200**, plan $900/mo, progress 37.57%.
50/30/20 targets $3,925 / $2,355 / $1,570.

### Debt hand check (4,200 at 19.9% APR, monthly rate 0.0165833, payment 250)

| month | interest | principal | payment | balance |
|---|---|---|---|---|
| 01 | 69.65 | 180.35 | 250.00 | 4,019.65 |
| 02 | 66.66 | 183.34 | 250.00 | 3,836.31 |
| 03 | 63.62 | 186.38 | 250.00 | 3,649.93 |
| 19 | 7.51 | 242.49 | 250.00 | 210.51 |
| 20 | 3.49 | 210.51 | 214.00 | 0.00 |

Twenty payments, last one $214.00; total interest **$764.00**, total paid **$4,964.00**.

## 5. Reference and placeholder scan (`e-d794`)

```
grep -rniE 'https?://|lorem|TODO|FIXME|placeholder' app/   # no match, exit 1
```

The favicon is an inline `data:` SVG; no script, stylesheet, font, image or frame names a remote
origin. `app/` holds 4 files and 107,770 bytes (limits: 993 entries / 16 MiB); `app/index.html`
is 3,594 bytes.

## 6. Layout geometry (`e-d0b6`)

All eight routes at 1280x800 and 390x844: horizontal scroll width equals client width (no sideways
scroll), no element inside `#view` crosses the right edge, and every chart axis label sits inside its
SVG. On desktop the overview's chart panel ends at y = 722 px, so the two charts sit above the fold
in an 800 px screenshot. On the phone the page stacks to one column and the cover shows the header,
navigation rail, stat cards and the start of the cash-flow chart.

## 7. Artifact manifest

| path | bytes | sha256 (first 12) |
|---|---|---|
| app/index.html | 3,594 | 0e740e6f12a1 |
| app/style.css | 26,583 | 430728799541 |
| app/app.js | 69,455 | 5f01fc121e71 |
| app/data.js | 8,138 | 77ffdab55479 |
| main.ts | 1,658 | 5e9f5a8ccfdf |
| out/dossier.json | 533,339 | a8671048f43d |
| screenshots/1-dashboard.jpg | 98,152 | c7b653061059 |
| screenshots/2-transactions.jpg | 102,796 | 7fcbd44b6edd |
| screenshots/3-reports.jpg | 69,684 | a73edaaffc93 |
| screenshots/4-dashboard-phone.jpg | 44,562 | 887fd9ba211c |

## 8. Not verified / deliberate limits

- No human-eye inspection of the screenshots was possible in this environment (the model cannot
  read images). Visual checks were geometric instead: no overflow, label boxes inside the SVG,
  chart panel above the fold, one-column stacking at 390 px.
- Deliberate: the month-start preference is stored and shown but totals remain calendar-month
  totals; the Household page says so rather than implying the arithmetic moves.
- Transactions are one aggregated entry per category per month (78 seed rows); individual receipts
  were not added, so the audit's figures stay exact.
