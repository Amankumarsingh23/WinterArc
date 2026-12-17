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
11. Goal allocations never exceed an account's recorded balance across all goals at the time they are made, so money is not counted twice. If later spending leaves an account below what goals hold from it, the Dream Fund and the goal show a warning asking for a release. Nothing is released automatically.
12. Liabilities are never valued. Assets without a valuation show at book value and say so.
13. A recurring schedule's occurrence can be confirmed by at most one posted transaction. This holds within one batch and when a voided confirmation is restored. Voiding a confirmation frees the occurrence.
14. A budget plans each expense category once per period and currency, and a period has at most one budget per currency.

### Balances and values

- **Book balance at date D** = monthly rollups before D's month + that month's postings up to D (an indexed range query).
- **Recorded value at date D** = latest valuation on or before D + (book(D) − book(valuation date)). Holding-level valuations take precedence over account-level ones. Later valuations are never used for earlier dates.
- **XIRR** is an annualised, money-weighted rate on a 365-day year. It is solved by bisection between −99.99% and 1,000%, stopping when the residual is below 10⁻⁷. Instead of a number it returns a stated reason when there is no contribution or no value, when the flows span less than a week (`insufficient`), when money moved in and out more than once so several rates could fit (`ambiguous`), or when no rate in the range fits (`no-convergence`). The Wealth Garden shows the reason in place of a rate.
- **Projections and calculators** are labelled hypothetical and never described as predictions, guarantees or advice. Assumptions:
  - The annual rate is converted to an effective monthly rate, (1 + r)^(1/12) − 1. Contributions are added at the end of each month, after that month's growth.
  - The yearly increase in contribution applies from the start of each new year. Inflation discounts to today's money with (1 + i)^years.
  - Calculations use full precision. Displayed values are rounded to whole rupees only at the end.
  - Financial independence is reached when the projected corpus covers inflated annual expenses ÷ withdrawal rate. If that does not happen within 80 years, the calculator says so.
  - Reference values: ₹50,000 a month at 10% for 10 years gives ₹99,93,193 from ₹60,00,000 contributed. At 0% the value equals the contributions. ₹1,00,000 at 6% inflation costs ₹1,79,085 in 10 years.
  - Invalid inputs are refused with a message instead of being treated as zero: non-numbers, negative amounts, returns or inflation at or below −100%, horizons that are not whole years from 1 to 60, and withdrawal rates outside (0, 100].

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
- Local storage is not encrypted. Anyone with access to this browser profile can read it.
- Discreet mode is a screen-privacy convenience, not encryption or security. It replaces displayed amounts with dots in every MoneyOS room, including tables, balance sheets and lists, and the setting survives reloads. It does not mask values typed into form fields, the Road to FI calculator's hypothetical figures, bar and chart lengths, Data Studio previews or printed pages (which have their own include controls).
- MoneyOS never asks for or stores passwords, PINs, OTPs, CVVs or full card or account numbers. The account mask accepts at most four letters or digits.
- Statements are parsed in the browser. Printed chronicles and keepsakes withhold amounts and private writing until each is explicitly included.
- Outside MoneyOS, financial content is excluded by default. Atlas Home shows no figures or payees. The command palette offers MoneyOS commands, and MoneyOS records are not part of global search. Life Calendar and Day Machine items use generic titles. The Aman Times includes its Treasury Desk only when an edition opts in, and then reports counts only. There is no shareable report or balance-sheet export.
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

### Acceptance audit (2026-12-17)

The audit added browser tests that drive the real forms and check that records persist, plus deterministic accounting scenarios and projection tests. It found and fixed the defects below. Architecture, schema (v19), ZIP format (v17) and screen designs are unchanged.

#### New tests

- `src/modules/money/acceptance.test.ts`, 17 cases. Scenarios A–H with hand-computed expectations:

  | Scenario | What is checked | Result |
  | --- | --- | --- |
  | A · Salary and expenses | ₹1,00,000 salary, ₹25,000 of expenses: closing ₹85,000, income ₹1,00,000, expenses ₹25,000, net worth ₹85,000 | Pass |
  | B · Credit card lifecycle | ₹8,000 card spending, ₹6,000 bill payment: card owes ₹2,000, expenses ₹8,000 once, the payment is neither income nor spending | Pass |
  | C · Investment | ₹50,000 purchase is a contribution, not an expense; a ₹60,000 valuation raises net worth from ₹80,000 to ₹90,000 only from its date | Pass |
  | D · Loan | ₹1,00,000 loan is not income; a repayment of ₹10,000 principal and ₹2,000 interest gives loan −₹90,000, expenses ₹2,000 (interest only) | Pass |
  | E · Goals | Allocations capped at the balance across goals; a third goal is refused; releases allowed; net worth unchanged; later spending is reported as over-allocation | Pass |
  | F · Historical and backdated | A later valuation is not applied to earlier dates; a backdated correction updates balances, months, FY and net worth, and keeps revision history | Pass |
  | G · FY boundary | 31 March and 1 April fall in FY2025-26 and FY2026-27 | Pass |
  | H · Import undo conflicts | Undo refused after an imported row is edited, reversed or reconciled; clean undo otherwise | Pass |

  Further cases cover duplicate recurring confirmations (including within one batch and when restoring a void), projection reference values, zero return, invalid and extreme inputs, amortization ending at exactly zero, and XIRR `ok`, `insufficient`, `ambiguous` and `no-convergence`.
- `e2e/money-workflows.spec.ts`, 11 Chromium cases, each through the real interface with reloads:
  1. Budgets: create, edit, monthly recorded and remaining, annual view, delete, persistence.
  2. Recurring: create a schedule, confirm an occurrence from its Record link, the next date advances, the same occurrence is refused a second time.
  3. Goals: allocate, refuse double counting, warn after later spending, release.
  4. Salary: two packages over time, edit, a linked salary receipt counted once as income.
  5. Valuations: holding, purchase, dated valuation; Time Machine before and after the valuation date, comparison view.
  6. Reconciliation: compare without changing records, then an explicit adjustment visible in the ledger.
  7. Insurance and FY organizer: FY boundary totals, invalid FY, notes, checklist and deduction persistence, policy edit, renewal on the Day Machine without insurer, policy or amount.
  8. Chronicle: write, edit, print withholding private writing until included.
  9. Road to FI: reference outputs, hypothetical labelling, zero return, invalid inputs refused.
  10. Integrations: command palette navigation and payee search, Atlas Home, Day Machine "Payment due", Treasury Desk opt-in in The Aman Times with counts only, discreet mode across six rooms.
  11. Archive, reload and a ZIP restore in a fresh profile preserving accounts, budgets, schedules, goals, packages, policies and Chronicle entries, then Verify totals.

#### Defects found and fixed

| Defect | Fix |
| --- | --- |
| A recurring occurrence could be recorded twice (revisiting the Record link) | The ledger refuses a second posted transaction for the same schedule occurrence; the schedule list skips confirmed occurrences |
| Spending after an allocation left goals holding more than the account had, silently | A warning on the Dream Fund and the goal, naming the account and asking for a release |
| Budgets could not be deleted | "Delete budget" with confirmation |
| The budget Period field could not be typed into (it rejected partial input) | The field keeps partial text and changes the view once it is a valid YYYY or YYYY-MM |
| The Road to FI calculator treated non-numbers as zero and accepted impossible inputs | Strict parsing; a clear message names the field; no projection is shown until inputs are valid |
| `project`, `futureCost` and `independence` accepted non-finite, negative or out-of-range inputs | They validate and throw |
| FY organizer notes saved on every keystroke against a stale version, which could fail | Notes save on leaving the field |
| The deduction form cleared even when saving failed | It clears only after a successful save |
| The Reports print link printed the current calendar year in FY view without saying so | The link names the calendar year it prints |

#### Regression results

- ESLint, `tsc -b` and the Pages build: clean.
- Vitest: 110 of 110 (22 files).
- Full serial Chromium suite: 86 passed, 1 skipped (the optional memory stress test), 9.7 minutes. This run included the v18 → v19 release rehearsal against the Release 6 build, which passed.
- Migration and Home evidence from Phase 5A is reused: the audit changed no schema, storage, backup format or Home code.
- The ledger's validation was restructured, so the 50,000-transaction benchmark was repeated. On the day of the audit this machine ran everything about 2–3 times slower than during Phase 5A. An A/B run of the committed Phase 5A build on the same machine at the same time gave the same figures, so the difference is the machine, not the change:

  | 50,244 transactions, ms | Phase 5A build (A/B, same day) | Audit build |
  | --- | --- | --- |
  | Rebuild derived totals | 3,904 | 3,913 |
  | Verify totals | 5,236 | 5,260 |
  | Treasury after reload | 696 | 685 |
  | Ledger first page | 446 | 459 |
  | Next page | 130 | 181 |
  | Exact search | 103 | 96 |
  | Broad search | 609 | 585 |
  | Account filter | 125 | 137 |
  | Reports | 507 | 499 |
  | Time Machine | 277 | 266 |
  | Wealth Garden | 899 | 899 |
  | Quick capture save | 478 | 414 |
  | 500-row import | 2,196 | 2,090 |
  | Atlas Home after reload | 522 | 522 |

- Evidence screenshots for corrected workflows: `docs/atlas/money/audit-budget-deleted.png`, `audit-goal-over-allocation.png`, `audit-planner-invalid-input.png` (written by `MONEY_ART=1`).

#### Coverage matrix

Runtime verified means a browser test drives the interface and checks persisted results. Partially verified means unit tests cover the logic and the screen renders, but no browser test drives the whole flow.

| Requirement | Status |
| --- | --- |
| Exact integer paise, explicit currencies, balanced postings | Implemented and runtime verified |
| Transfers and credit card payments | Implemented and runtime verified |
| Investment purchases, holdings, dated valuations | Implemented and runtime verified |
| Loans, repayments and interest | Implemented and partially verified (scenario D; loan form and schedule not driven in a browser) |
| Investment sales and realized gains | Implemented and partially verified (unit tests) |
| Multicurrency and currency conversion | Implemented and partially verified (unit tests) |
| Corrections, history, reversal, void, restore, delete | Implemented and runtime verified |
| Budgets: create, edit, delete, monthly and annual reporting | Implemented and runtime verified |
| Budget rollover | Implemented and partially verified (unit tests) |
| Recurring: create, confirm, skip, duplicate prevention | Implemented and runtime verified (skip: unit only) |
| Goals: allocate, release, double-count prevention | Implemented and runtime verified |
| Salary packages, history, linked receipts | Implemented and runtime verified |
| First Salary keepsake from an income transaction | Implemented and partially verified (letter printing verified; the keepsake link not driven) |
| Reconciliation and explicit adjustments | Implemented and runtime verified |
| Time Machine and historical reporting | Implemented and runtime verified |
| Reports: month, year, FY, Money Wrapped, journey costs | Implemented and partially verified (rendered; totals unit-tested) |
| Wealth Garden and XIRR | Implemented and partially verified (XIRR cases unit-tested; room rendered) |
| Insurance policies and renewals | Implemented and runtime verified |
| Indian FY organizer | Implemented and runtime verified |
| Chronicle create, edit, print withholding | Implemented and runtime verified |
| Road to FI calculators, assumptions, invalid input | Implemented and runtime verified |
| Life Calendar and Day Machine items | Implemented and runtime verified (Payment due, Policy renewal) |
| Treasury Desk in The Aman Times | Implemented and runtime verified |
| MoneyOS commands and navigation | Implemented and runtime verified (5 of 7 commands driven; the other 2 are registered the same way) |
| Second Brain `?tag=` capture | Implemented and partially verified (not driven) |
| Cross-world references on transactions | Implemented and partially verified (unit tests) |
| Data Studio statement import, duplicates, undo | Implemented and runtime verified |
| Import undo conflicts | Implemented and partially verified (scenario H) |
| Privacy: Home, search, calendar, newspaper, prints | Implemented and runtime verified |
| Discreet mode within its documented scope | Implemented and runtime verified |
| Demo workspace isolation | Implemented and runtime verified |
| Archive, reload and ZIP backup restore | Implemented and runtime verified |
| Three layouts, desktop and mobile without overflow | Implemented and runtime verified |
| 50,000-transaction performance | Implemented and runtime verified |
| Migration v18 → v19 | Implemented and runtime verified |
| Shareable or printable balance-sheet report | Deferred: not built. Only the Chronicle and keepsakes print, with amounts withheld by default |
| Automatic market prices, bank APIs, cloud sync | Deferred by design: excluded by the privacy constraints |

Nothing in the brief is missing without being listed above.

#### Known limitations

- Goal allocations are checked against balances on today's date. The over-allocation warning is advisory; nothing is released automatically.
- The Budgets room offers Record links only for occurrences from today onwards. Earlier occurrences can be recorded from the ledger editor by choosing the schedule.
- The Chronicle print link in Reports prints a calendar year, also when the view shows a financial year.
- Discreet mode does not mask form inputs, the Road to FI figures, bar lengths or Data Studio previews (see Privacy).
- Local storage is not encrypted.
