# STATUS — Alvarez Household Ledger (Phase B)

Started 2026-11-26T15:11Z, after the competition opened at 14:57Z. This session
(`ses_de797125fffe9JVUgYgu2WDf28`) is the only build session bundled; the Phase A sessions are
pre-opening and are not included.

| step | state | what happened |
|---|---|---|
| 1 — repo | done | `wf200866/household-budget-site` created after the opening and cloned to `repo/` |
| 2 — site | done | every file written fresh in this session: `app/index.html`, `app/style.css`, `app/app.js`, `app/data.js`, `main.ts`, `serve.ts`, `shots.json`, `shots.mjs`, `smoke.mjs`, `README.md`, `LICENSE`, `.makefun/owner.json`; `vendor/makefun-frontend.ts` copied unchanged from the kit |
| 3 — verify | done | deterministic build, 4 screenshots, 20/20 smoke checks, full arithmetic audit, reference and placeholder scan, desktop + phone geometry audit — all green (see `VERIFY.md`) |
| 4 — bundle + kit check | done | `transcripts.tar.gz` 405,585 bytes, one session (this one, 63 turns) plus the parent chat; `makefun check` 14 passed / 0 failed / 6 skipped / 5 at submission, `thinking_reproduces` 46.3% authored |
| 5 — submit | done | submission `01a21871-7c94-7177-9934-98616ba85d19` accepted for `5d08191c62c6c604f76f30744a9e92b1ca59748f`; every intake check passes, dev grading under way — every validity check passed (stage "checked", outcome not decided; no score before round 1 cutoff); claim code kept out of this public repo |

## Fixes carried from the Phase A receipt

1. **Reports trend label** — the last month is now anchored to the end of its tick with 84 px of
   right padding, and `smoke.mjs` measures the label's box inside the SVG at both widths.
2. **Transactions "Spent" vs outflow** — the header now shows five separate chips: Income $7,850,
   Spending (excl. savings) $4,386, Savings moved $900, Outflow (incl. savings) $5,286, Net $2,564,
   with a line under the table explaining the difference.
3. **Month-start setting** — stored preference; the Household page states that totals stay
   calendar-month totals and the choice does not move them.

## Figures (November 2026, unchanged from the audit)

Income $7,850 · spending $4,386 · savings transfer $900 · outflow $5,286 · left $2,564 ·
budgets $6,000 · bills $2,637/mo ($31,644/yr) · goals $13,600 of $36,200.
