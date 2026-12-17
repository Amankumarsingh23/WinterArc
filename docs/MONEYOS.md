# MoneyOS · The Personal Treasury

Phase 5A, branch `atlas-moneyos`, starting from Release 6 (`a637b25`, tag `atlas-release-6`). MoneyOS is a local, private financial archive for the long run: accounts, a double-entry ledger, salary history, budgets, recurring schedules, investments, liabilities, goals, tax-year notes, insurance and a financial chronicle. It lives at `#/atlas/money` and loads only when opened.

It is not a bank, an adviser or a tax tool. It does not connect to financial institutions, fetch prices, sync to a cloud or apply tax rules. Every figure comes from a record the owner entered or imported.

## Architecture

| Layer | Files | Responsibility |
| --- | --- | --- |
| Arithmetic | `src/core/money.ts` | Integer minor units, currency table, Indian grouping, parsing, BigInt decimals for units, prices and rates, Indian financial years. |
| Schema | `src/core/money-schema.ts` | Zod schemas for 13 canonical stores, posting rules, derived index fields, enums. |
| Rules | `src/core/money-rules.ts` | Transaction-type semantics (`checkTransaction`) and whole-workspace validation for backups (`validateMoney`). |
| Rollups | `src/core/money-rollups.ts` | Pure derivation of monthly totals from postings. |
| Ledger | `src/modules/money/ledger.ts` | Every write: transactions, records, reversals, voids, reconciliation, rollup maintenance, paging. |
| Analysis | `src/modules/money/analysis.ts` | Positions at a date, summaries, net-worth series, XIRR, amortization, projections, recurring occurrences, milestones. |
| Builders | `src/modules/money/compose.ts` | Balanced postings for each common transaction type. |
| Rooms | `src/modules/money/*.tsx` | Lazy React rooms behind the `/atlas/money/*` route. |

Writes go through `ledger.ts` inside one Dexie read-write transaction that also updates the derived rollups. Batch validation gathers its lookups in a few bulk queries and then checks each row synchronously, so a 600-row import stays within one active IndexedDB transaction.

## Accounting model

Every transaction is a list of postings. Each posting names exactly one account or one category, an amount in integer minor units (paise for INR) and a currency.

- **Sign convention.** Positive amounts increase assets and expenses. Negative amounts increase liabilities, income and equity.
- **Balance.** The postings of each currency in a transaction sum to zero. A currency conversion balances each side through the system Currency conversion category and records the rate used.
- **No floating point.** Balances, totals and rollups are safe integers. Units, prices and rates are decimal strings with up to 8 places, multiplied with BigInt and rounded half away from zero only when converting to minor units.
- **Currencies stay separate.** Totals are kept per currency. Different currencies are never added together. The Treasury shows each currency on its own line until a rate is recorded.

### Transaction types

| Type | Shape | Counts as |
| --- | --- | --- |
| Expense | Asset or liability account credited; expense categories debited (splits allowed) | Spending |
| Income | Account debited; income categories credited; optional withheld deductions (tax, insurance) and amounts retained in own accounts (EPF, VPF) | Income |
| Refund | Reverse of an expense into an account | Reduces spending |
| Transfer | Between own accounts, including credit-card bill payments; optional fee or tax category | Neither income nor spending |
| Opening balance / Balance adjustment | One account against the Opening or Adjustment equity category | Neither |
| Investment purchase / sale | Cash account to investment account, optional holding and units; sales record cost basis and realized gain or loss separately | Not consumption |
| Loan received / repayment | Liability account (not a credit card); repayment splits principal from interest and fees | Only interest and fees are spending |
| Currency conversion | Two currencies with a recorded rate | Neither |
| Reversal | Exact negation of one posted original, once | Cancels the original |

Valuations are separate dated records with a source. They never create transactions.

### Invariants

These are enforced by the schema, `checkTransaction`, the ledger and the tests.

1. Each transaction balances to zero in every currency.
2. Every posting has exactly one account or category, a non-zero amount and the account's own currency.
3. Units appear only with a holding that belongs to the posting's account.
4. Derived index fields (`accounts`, `categories`, `holdings`, `accountDays`, `terms`) always equal `derive()` of the postings.
5. A voided transaction contributes nothing. Rollups always equal a full recomputation (`verifyRollups`). The randomized invariant test checks this after 160 mixed operations.
6. Permanent deletion is allowed only for a voided transaction that nothing references.
7. A reversal exactly negates its original, an original is reversed at most once, and a reversal cannot itself be reversed.
8. Corrections keep the creation time, increment the revision and keep up to 20 earlier versions in history.
9. Saves use the `updated` stamp as an optimistic version. A save against a stale version is refused. `bump()` makes stamps strictly increasing even within one millisecond.
10. An account's currency, and whether it is an asset or a liability, cannot change once it has transactions.
11. Goal allocations never exceed an account's recorded balance across all goals, so money is not counted twice.
12. Liabilities are never valued. Assets without a valuation show at book value and say so.

### Balances and values

- **Book balance at date D** = monthly rollups before D's month + that month's postings up to D (an indexed range query).
- **Recorded value at date D** = latest valuation on or before D + (book(D) − book(valuation date)). Holding-level valuations take precedence over account-level ones. Later valuations are never used for earlier dates.
- **XIRR** uses bisection and returns a reason instead of a number when there are too few flows, more than one sign change, or no convergence.
- **Projections and calculators** are labelled hypothetical. They use effective annual compounding with end-of-month contributions: ₹50,000 a month at 10% for 10 years gives ₹99,93,193.

## Rooms

| Room | Contents |
| --- | --- |
| Treasury | Net worth, assets, liabilities and liquid funds per currency; this month; quick capture; upcoming expected items; Dream Fund; recent transactions. Shows a clear empty state instead of zeros when nothing is recorded. |
| Ledger | Keyset-paged browsing (50 a page), search by merchant, description or tag prefix, filters by account, category, type and dates, voided toggle. Detail view with postings, history, correction, reversal, void, restore and permanent delete. |
| Accounts | 13 account kinds, opening balance as a ledger entry, reconciliation with an explicit Balance adjustment and history, holdings, valuations, loan schedule. Stores at most the last four characters of an account or card number. |
| Budgets | Monthly or yearly plans per expense category, optional rollover, annual view and history. Plans never create transactions. |
| Recurring | Expected subscriptions, bills, EMIs, SIPs, salary and family support. Expected items stay expected until recorded. Occurrences can be skipped. |
| Dream Fund | Goals with allocations from accounts, optional Before 30 link, monthly amount needed (hypothetical). |
| Wealth Garden | Invested capital, recorded value, unrealized and realized gains, income, allocation by kind, holdings with XIRR, valuation age. |
| Salary Journey | CTC packages with components, expected versus actually received, First Salary keepsake. No employer is hardcoded. |
| Time Machine | Personal balance sheet at any date, comparison date, net-worth series and milestones. |
| Reports | Month, calendar year, Indian financial year and lifetime summaries; where money went; income sources; Money Wrapped; cost of journeys linked to Explorer. |
| Road to FI | Projection, purchasing power and financial-independence calculators, all hypothetical. |
| Tax & insurance | Financial-year organizer with the owner's own checklist and deduction notes, recorded salary, interest and tax totals. No tax rules or compliance claims. Insurance policies with renewal dates. |
| Chronicle | First salary, annual letters, milestones and reflections, plus money-tagged Second Brain decisions and lessons. Printable chronicle and keepsakes. |
| Import | Bank and card statement import (see Data Studio). |
| Settings | Privacy notes, categories, exchange rates, verify and rebuild derived totals. |

Layouts: **Treasury** (ink blue and muted gold on ivory), **Wealth Garden** (forest greens, rounded cards, plant artwork) and **Compact** (dense, no artwork). Discreet mode replaces amounts with dots on this device. The choice of layout and discreet mode is stored per workspace in local storage.

## Cross-world integration

- **Atlas Home** shows the MoneyOS destination with no amounts.
- **Command palette** offers seven MoneyOS commands, hidden when the launcher hides MoneyOS. Resume returns to the last room, never to a print page.
- **Life Calendar** shows generic titles only: Payment due, Expected income, First salary, Financial milestone, Policy renewal. No amounts or payees.
- **The Aman Times** has a Treasury Desk that is off by default. When an edition opts in, it reports counts only.
- **Second Brain** Capture accepts a `?tag=` preset so decisions can be filed with a money tag.
- **References** link transactions to arcs, journeys, places, hobbies, projects, books, films, vitality entries, Second Brain entries, life chapters and Before 30 dreams.

## Privacy

- Records stay in this browser's IndexedDB. Nothing is uploaded, analysed or synchronised. There are no financial API calls.
- Local storage is not encrypted. Anyone with access to this browser profile can read it. Discreet mode hides figures on screen; it is not security.
- MoneyOS never asks for or stores passwords, PINs, OTPs, CVVs or full card or account numbers. The account mask accepts at most four letters or digits.
- Statements are parsed in the browser. Printed chronicles and keepsakes withhold amounts and private writing until each is explicitly included.
- ZIP backups include every financial record and are private documents. Store them as carefully as bank statements.

## Verification

All results below come from fictional data on 2026-12-17, Node 24, Chromium, Windows 11, `PAGES_BASE=/WinterArc/`.

### Verified

- `src/modules/money/money.test.ts`, 16 cases: arithmetic and formats, Indian FY boundaries, transfers and card repayment, splits, refunds and reversals, loans and investments, multicurrency and mask rejection, backdating, history, reconciliation, void and delete, a randomized 160-operation invariant test, valuations, XIRR, series and milestones, projections, amortization, recurring occurrences and budgets, goal double-funding, paging and search, ZIP v17 restore with rollup rebuild, category seeding, and a 600-row Studio batch commit and undo with duplicate detection.
- `e2e/money.spec.ts`, 4 Chromium cases:
  - **Offline journey.** Accounts with opening balances, quick capture, card bill as transfer, Treasury figures, discreet mode across reload, statement import with debit/credit columns, Indian grouping and running-balance check, duplicate detection on re-import, batch undo, correction history, void and restore, verify totals, and no amounts on Atlas Home.
  - **Demo isolation and backup.** The demo workspace stays empty. A ZIP v17 export restores in a separate profile and its totals verify.
  - **Design directions.** All three layouts and every room at 1280 and 390 px with no horizontal page overflow; Chronicle print withholds amounts and writing until included.
  - **50,000 transactions.** Results below.

| 50,244 transactions | ms |
| --- | --- |
| Rebuild derived totals | 1,413 |
| Verify totals | 1,905 |
| Treasury after reload | 428 |
| Ledger first page | 862 |
| Next page | 41 |
| Exact search | 37 |
| Broad search (50 of 50,000 matches) | 319 |
| Account filter | 53 |
| Reports | 359 |
| Time Machine | 122 |
| Wealth Garden | 855 |
| Quick capture save | 163 |
| 500-row statement import (preview and commit) | 743 |
| Atlas Home after reload | 400 |

Atlas Home loads the same scripts as Release 6 and no MoneyOS code. The entry chunk grows from 280,256 to 281,200 bytes (89,355 to 89,687 gzipped). Median first contentful paint on a fresh profile is 88 ms for both builds.

### Not yet verified in a browser

These compile, lint and render in screenshots, but no automated test exercises their forms end to end: the budget, recurring, goal allocation, salary package, valuation, reconciliation, policy, tax-year and journal editors; the Road to FI calculators; Life Calendar items; the Treasury Desk in The Aman Times; and the MoneyOS commands in the palette. Their underlying ledger and analysis functions are covered by unit tests.
