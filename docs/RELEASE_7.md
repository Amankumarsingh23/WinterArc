# Atlas Release 7 · The Architecture of Adulthood

Release 7 adds the four Phase 5 worlds to the existing Winter Arc installation: MoneyOS, Career Chronicle, Inner Circle and Life Admin. Every earlier world is unchanged. The release candidate is the `atlas-life-admin` commit that adds this document. It builds on the accepted checkpoints in order:

| Phase | World | Accepted commit | Schema | Complete backup |
|---|---|---|---|---|
| Release 6 (production) | Explorer and Playground | `a637b25` | v18 | ZIP v16 |
| 5A | [MoneyOS](MONEYOS.md) | `5e4a275` | v19 | ZIP v17 |
| 5B | [Career Chronicle](CAREER.md) | `7f040f5` | v20 | ZIP v18 |
| 5C | [Inner Circle](INNER_CIRCLE.md) | `e578230` | v21 | ZIP v19 |
| 5D | [Life Admin](LIFE_ADMIN.md) | `4766f66` | v22 | ZIP v20 |

Production `main` was still at Release 6 (`a637b25`) when the candidate was prepared, so the branch fast-forwards `main`. No production change needed reconciling.

## Promotion status

On 17 December 2026 the owner confirmed that a fresh, complete ZIP v16 of the actual Release 6 workspace had been exported, checked in the import preview without being applied, and stored privately, and authorized promotion. This meets the backup requirement in the [migration plan](MIGRATION_PLAN.md#promotion-gate). The [release tag](https://github.com/Amankumarsingh23/WinterArc/tree/atlas-release-7) marks the verified deployed commit. The code was verified at `4e0ebcc`; the deployed commit adds only this paragraph.

## Production destinations

- [MoneyOS](https://amankumarsingh23.github.io/WinterArc/#/atlas/money)
- [Career Chronicle](https://amankumarsingh23.github.io/WinterArc/#/atlas/career)
- [Inner Circle](https://amankumarsingh23.github.io/WinterArc/#/atlas/circle)
- [Life Admin](https://amankumarsingh23.github.io/WinterArc/#/atlas/admin)
- [Workspace settings and backups](https://amankumarsingh23.github.io/WinterArc/#/settings)
- [Checks and GitHub Pages workflow](https://github.com/Amankumarsingh23/WinterArc/actions/workflows/pages.yml)

## Changes made during the cumulative audit

The audit reviewed the four worlds together, focused on financial correctness, cross-world references, privacy, migration and backups. It found one defect and fixed it. It added no features.

- **People merged in Inner Circle disappeared from Life Admin.** Merging two people keeps the removed person's ID as an alias of the person kept. Inner Circle and Career (whose mentor links live in Inner Circle's shared-story table, which the merge re-points) already followed aliases. Life Admin's person picker, its reference links and the emergency reference sheet, and Second Brain's source links, looked the ID up directly. A contact linked before a merge showed as *Unavailable person*, and an explicitly included emergency card printed without the contact's name. These now resolve through the alias. Stored Life Admin records are not rewritten, and no data was lost.
- **New cumulative tests.** `src/core/release7.test.ts` (5 cases) builds one ledger shared by all four worlds: salary linked to a Career compensation package, a gift and its refund, a credit card bill paid by transfer, an investment purchase and valuation, a loan and its repayment, and a USD account. It links those transactions from Career, Inner Circle and Life Admin, then edits and deletes every linking record. Every MoneyOS row, balance, report total and rollup must stay identical. It also checks that a transaction deleted in MoneyOS leaves the linking records in place and shows the link as unavailable. Data Studio must refuse to undo an imported statement that Life Admin cites, and must flag a repeat import as duplicates. The merge fix is covered, and a ZIP v20 round trip must restore every Phase 5 store row for row. `e2e/release7.spec.ts` drives the MoneyOS forms in Chromium for the workflows that earlier phases verified only in unit tests: a loan and its repayment, a USD account beside INR, and month and financial-year report totals, checked after a reload.

## Upgrade and recovery

IndexedDB upgrades in place from v18 to v22 in one opening, through v19 (13 MoneyOS stores and the derived `moneyRollups` cache), v20 (11 Career stores), v21 (10 Inner Circle stores) and v22 (15 Life Admin stores). Every step only adds empty stores. No existing store, index, row, record ID, attachment key, database name, origin, service worker scope or installed-app identity changes.

Complete backups use ZIP v20. JSON v1 and ZIP v2 to v19 remain importable, and the worlds an archive does not contain default to empty. Restores validate the financial workspace (balanced postings, references, reversals) and the family graph before writing anything, then rebuild the money rollups. **Release 6 cannot read ZIP v20**: it reports *This ZIP backup version is unsupported.* and changes nothing.

If the upgrade is blocked, save work and close other Atlas tabs and installed windows, then reopen Atlas online. Never open the upgraded v22 database with an older build, and never clear site data to resolve a blocked connection. Prefer a v22-compatible forward fix from `atlas-release-7`. To check the pre-upgrade ZIP v16, run the `atlas-release-6` build in an isolated profile and restore it there. The [migration plan](MIGRATION_PLAN.md#release-7--the-architecture-of-adulthood) has the full procedure.

## Pre-promotion verification

All checks ran on 17 December 2026 on the final candidate code with Node 24.22.1 and `PAGES_BASE=/WinterArc/`. Only documentation changed after them.

- Lint, type checking and the production Pages build passed.
- All **166** unit and integration tests passed in 26 files (161 accepted at Phase 5D plus the 5 cumulative cases), run serially.
- The complete serial Chromium suite: **103 passed, 3 skipped, 0 failed** in 8.8 minutes, with no stall. The new `e2e/release7.spec.ts` was added after that run started and passed in its own run.
- The three skips need inputs the default run does not have, and each was covered separately:
  - `release.spec.ts` (upgrade rehearsal) and `older-builds.spec.ts` need a baseline build. Both passed against a Release 6 build rebuilt from `a637b25` with the Pages base (`ATLAS_BASELINE_VERSION=18`). The rehearsal populated every v18 store with fictional records in an isolated Chromium profile, including arcs, books and reading goals, screenings and thumbnails, photographs with attachment hashes, skills, Second Brain, sealed letters, a published Aman Times edition, Before 30, Explorer and Playground. It upgraded in place to v22, compared every row, checked the blocked-upgrade notice and service worker replacement, and restored ZIP v16 and ZIP v20 into separate fresh profiles. The older Release 6 build refused a ZIP v20 with *This ZIP backup version is unsupported.* and kept its workspace.
  - `memories.spec.ts` (opt-in 365-photograph backup stress test, `MEMORY_BACKUP_STRESS=1`). Backup and attachment code has not changed since it last passed.
- The intermediate v19, v20 and v21 rehearsals passed in the Phase 5D verification. No schema, migration or backup code changed after them.
- Life Admin at 20,000 records, in the full run and in two isolated reruns: Steward's Office 959 to 1,048 ms, document search 225 ms, Renewal Observatory 1,080 to 1,398 ms. One full-run reading of 853 ms for a possession's story did not reproduce (45 and 69 ms in isolation, 73 ms at Phase 5D).
- **The Life Admin stall reported at Phase 5D did not reproduce.** The suites were run one at a time, never in parallel with the unit tests, because CPU contention made unrelated tests time out in earlier phases.

## Privacy

Release 7 adds financial records, professional history, information about other people and household administration. The audit confirmed these defaults with fictional records only. The owner's workspace was not opened.

- Atlas Home, global search previews, Life Calendar, the Day Machine and resurfacing show no amounts, organizations, outcomes, people's names, document details or locations. Calendar entries use generic labels such as *Payment due*, *Document expiry* or *Appointment*.
- The Aman Times reports MoneyOS activity as counts only, and only in an edition that opts in to the Treasury Desk. It has no Career, People or Practical Life department.
- Printed and shareable documents leave out amounts, reflections, private notes, private people, locations and masks unless included for that print. The Life Admin emergency sheet prints a sensitive card only field by field. Sealed Time Capsule letters never show their title or contents anywhere.
- MoneyOS discreet mode replaces displayed amounts with dots on this device. It is screen privacy, not encryption, and it does not mask form inputs, the Road to FI figures, bar lengths or Data Studio previews.
- MoneyOS never asks for passwords, PINs, OTPs, CVVs or full card or account numbers, and keeps at most the last four characters as a mask. Life Admin keeps document numbers the same way and also refuses to save text that looks like a password, OTP, private key, full card number or national identifier. That check is a heuristic safety net, and neither world is a vault.
- Browser storage is not encrypted. A ZIP v20 contains every record in readable form, including bank history, private reflections and notes about other people. Store it as privately as the workspace itself.

## Known limits

These are documented and do not block the release.

- **Deferred**: The Aman Times Career, People and Practical Life departments; Data Studio imports for several record kinds in each world; reminders while Atlas is closed (Atlas cannot notify in the background).
- **Partially verified workflows**: Investment sales and realized gains, currency conversion transactions, budget rollover, Wealth Garden and XIRR, and the First Salary keepsake link are covered by unit tests, but no browser test drives them end to end. Cross-world links are verified in unit tests and in representative forms only. See the coverage matrices in each world's document.
- **MoneyOS**: The Chronicle print link in Reports prints a calendar year, also when the view shows a financial year. Goal allocations are checked against today's balances, and the over-allocation warning is advisory. Discreet mode has the scope above. Reports cover INR only; other currencies appear in the balance sheet.
- **Inner Circle**: A shared-story row keeps the date it had when it was linked. If the source record's date changes later, the row keeps its place until it is re-linked. Occasions compute a full year on open.
- **Advisory integrity**: Links between worlds are not enforced. A record deleted in one world shows as unavailable where it was cited, rather than being refused or cascading.
- **Large archives**: The Renewal Observatory and Steward's Office read two years of dates on open (about 1 s at 20,000 records). Career's Chronicle and Hall take 1.5 to 2.5 s at 20,000 records. Life Admin's `remove()` scans every Life Admin store. Explorer and Playground read their full archives. Indexed paging is planned for Phase 8.
- **Verification gaps**: Real-device testing and testing in browsers other than Chromium are outstanding. Browser print settings can change pagination.

## Owner verification after deployment

1. Open Atlas online in your usual browser profile and check that it opens your own workspace. If the upgrade notice appears, close the other Atlas tabs and installed windows.
2. Check current and archived arcs, the Library and reading plan, screening history and thumbnails, photographs, skills, sealed letters, Before 30, Explorer, Playground and earlier Aman Times issues.
3. Open MoneyOS, Career Chronicle, Inner Circle and Life Admin. They start empty for your workspace. Add one fictional or real record in each if you want to try them.
4. Export a fresh ZIP v20, check the counts in the import preview without applying it, and keep it privately **beside** the pre-upgrade ZIP v16. Do not delete the ZIP v16: it is the only archive Release 6 can restore.
5. If you can, open Atlas once on a phone and once in a non-Chromium browser.

## Deployment record

On 17 December 2026 `main` was fast-forwarded from `a637b25` to `17dca8c`, without force. The [Checks and GitHub Pages run](https://github.com/Amankumarsingh23/WinterArc/actions/runs/50098185261) passed lint, type checking, unit tests, the serial Chromium suite and the build, then deployed. Production serves the bundle `index-CdY6e_0k.js`, identical to the locally verified build. Tag `atlas-release-7` marks `17dca8c`. Earlier release tags are unchanged.

### Live production checks

These ran against the production site in isolated browser profiles with fictional records, on 17 and 18 December 2026. They are separate from the local migration rehearsals above.

- **Upgrade in place.** A profile opened on Release 6 before deployment (database version 180, 52 stores, one fictional arc) was reopened after it. The new service worker took control, the database opened at version 220 with 102 stores (the 50 Phase 5 stores added) and the arc kept its ID. MoneyOS, Career Chronicle, Inner Circle, Life Admin and the legacy `#/` link opened directly. An already-open tab kept its old shell until it was reopened, as documented.
- **Browser suite against production:** 103 passed, 1 failed, 3 skipped. The skips are the local-only upgrade and older-build checks and the opt-in photograph stress test. The suite covers every world, the launcher, favourites, the command palette, resume navigation, Data Studio imports and undo, privacy-controlled prints, published newspaper snapshots, backup export and isolated restore, and the new loan, currency and report test.
- **The one failure is a test timing issue, not an application defect.** `personal.spec.ts` › *desktop and mobile personal-space screenshots and reduced-motion navigation* goes offline about 7 s after a first visit and reloads (`page.reload: net::ERR_INTERNET_DISCONNECTED`). On the production network the service worker needed 15 to 28 s to precache 196 files and take control of a first visit, so nothing could answer the reload yet. It fails the same way when rerun alone. When the same steps wait for the worker to take control, the offline reload of the Time Capsule page succeeds, and MoneyOS, Life Admin, Inner Circle, Career Chronicle and the Library all open offline with no failed requests. The test passes against the local preview and in CI, where installation is near-instant.
- **Not reproduced live:** the blocked-upgrade notice. It needs an older connection to stay open while a new build deploys, and it was verified in the local rehearsal.
