# Alvarez Household Ledger

[![make.fun competition](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/c/best-household-budget-site-20261126-1457)

[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/wf200866/household-budget-site/rank.svg)](https://make.fun/c/best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/wf200866/household-budget-site/reward.svg)](https://make.fun/c/best-household-budget-site-20261126-1457)

A calm monthly budget for a fictional family of four. The Alvarez Household Ledger has eight
sections, each reached from the sidebar:

- **Overview** — the month at a glance: income, spending, savings, what is left, a six-month cash-flow
  bar chart, a spending donut, recent transactions, bills still due and progress on every goal.
- **Transactions** — the full ledger for one month, the last three or all six, with search, category
  and type filters, live totals that separate everyday spending ($4,386) from the savings transfer
  ($900) and show outflow ($5,286), plus add, edit and delete.
- **Budgets** — ten editable envelopes; every bar, badge and remaining figure recalculates as soon as
  an amount is saved.
- **Bills & recurring** — twelve monthly commitments with per-month paid flags, the still-to-pay total
  and the yearly cost of the same list.
- **Savings goals** — four pots with average deposits, projected finish dates, add funds and withdraw.
- **Reports** — a six-month spending trend, category shares with month-over-month change, and the
  biggest expenses.
- **Tools** — a 50/30/20 planner, a debt-payoff calculator and an emergency-fund target, all live.
- **Household** — the members and their shares, the settings, and export / reset for the local data.

Every figure is computed in the browser from one seed dataset in `app/data.js`. Edits persist in
localStorage, and **Reset demo data** on the Household page restores the seed. The site is plain HTML,
CSS and vanilla JavaScript with no build step, no framework and no network requests.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

To write the hand-in folder locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `app/` and `screenshots/` into the output folder and writes `dossier.json` with
`vendor/makefun-frontend.ts`.

## Checks

```sh
node smoke.mjs     # routes, filters, a $120 expense, the three calculators, the trend label
node audit.mjs     # every November 2026 figure quoted in VERIFY.md, summed independently
node shots.mjs     # retakes the four screenshots in shots.json
```

`smoke.mjs` and `shots.mjs` serve `app/` on localhost and block every non-local request.

## Layout

- `app/index.html` — the shell: brand, section links, month picker, view container, footer
- `app/style.css` — the whole look, from type and palette to tables, charts and phone layout
- `app/app.js` — seed store, money maths, SVG charts, the eight screens and the hash router
- `app/data.js` — the single seed dataset

## Competition

Entry for make.fun's *Make the best household budget site* bounty
(`best-household-budget-site-20261126-1457`). Referral code: `ynd604sb`.

## License

MIT. See `LICENSE`.
