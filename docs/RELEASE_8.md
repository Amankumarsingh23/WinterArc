# Atlas Release 8 · Connected Atlas

**Status: live since 18 December 2026.** Tag `atlas-release-8`, commit `7d4844c`. The owner confirmed a ZIP v20 backup and authorized the release.

| Part | Checkpoint |
|---|---|
| 6A [Universal Day Machine](UNIVERSAL_DAY_MACHINE.md) | `3711e0d` |
| 6B [Connected Discovery](CONNECTED_DISCOVERY.md) | `d348d96` |
| 6C [Universal Capture](UNIVERSAL_CAPTURE.md) | `5232005` |
| 6D [Evidence Layer](ATLAS_EVIDENCE_LAYER.md) | `2164bdd` |
| Address filter audit | `a333d15` |
| Release 8 hardening | `84466c3`, `1facbe3`, `8a5e56b`, `1589a29` |

Branch `atlas-evidence-layer`. Schema **v22** (unchanged since Release 7). Complete backup **ZIP v21**.

## What the hardening changed

- **An open arc form could erase a milestone.** With the form open, a milestone added through Universal Capture was lost on **Save arc**. The form now refuses to save over an arc that changed after it was opened. The same check covers the closing ceremony and archiving.
- **Two resurfacing choices in quick succession kept only the second.** Preferences are now changed from what is stored, in one transaction, rather than from what was drawn.
- **A Replace could make every later backup unusable.** This fault is also in Release 7. Awards were written for the arc that had just been removed, and later backups were refused. See [Privacy and backups](PRIVACY_AND_BACKUPS.md#release-8--zip-v21).
- **The export confirmation could come back.** Changing the text and changing it back restored an earlier confirmation. It now has to be given again.
- **The backup format is ZIP v21**, so that older builds refuse what they would otherwise restore incompletely. See the [decision](MIGRATION_PLAN.md#why-the-backup-format-is-now-zip-v21).

## Saved records and two tabs

Filters kept in the address and records kept in the database are separate matters. The audit in `a333d15` concerns only the address, where no saved record is involved.

**Protected against a stale save, checked in this release:** Universal Capture (one record per draft, also from two tabs), processing an inbox item (once, also from two tabs), MoneyOS transactions and corrections, Data Studio import and undo, Second Brain notes, Life stories, Skills concepts, arcs, and shared preferences.

**Not protected:** if the same record is edited in two tabs, the last save wins in Library (books, sessions, chapters, goals, Commonplace), Cinema (titles, screenings, awards), Workshop, Vitality, Journal and activities, Skills expeditions and evidence, and personal calendar events. Explorer was not established either way. Capture preferences and templates are kept per browser, and the last tab to write them wins. This predates Release 8. Phase 8 should treat it as one piece of work. Until then, edit a record in one tab at a time.

## Verification

18 December 2026, on a clean checkout of `1589a29`, Node 24, `PAGES_BASE=/WinterArc/`, other sessions idle. Only documentation changed afterwards. The tested bundle is `index-jTVqvdIw.js`, and the served files were identical to a clean build of that commit. Fictional records only.

| Check | Result |
|---|---|
| Lint, type check, production Pages build | passed |
| Unit and integration | 269 passed in 33 files |
| Complete serial Chromium suite (141 tests) | **136 passed, 0 failed, 5 skipped** in 10.8 minutes, no retries |
| Upgrade rehearsal from Release 6 (separate run) | passed |

**The five skips** are the opt-in benchmarks: `capture-bench`, `day-machine-bench`, `discovery-bench` and the two in `evidence-bench`. They measure speed and were not repeated for Release 8. The tests that need older builds and the 365-photograph backup test were switched on and passed.

**Two tests that had failed now and then:**

- *Day Machine, "travels to any recorded day".* Its fixture is written directly to IndexedDB, which the open page does not notice. If arcs had already been read, the spring arc was missing. With that order forced, it failed three times out of three. The test now reloads after writing the fixture and waits for the page; it then passed three out of three. The application was not changed.
- *Library, 1,000 books.* No setup fault. The test slows the processor fourfold, and the page then sometimes needed more than the default five seconds. At twelvefold it failed at each such wait, yet the page always finished. The waits in the slowed part now allow 30 seconds, and the measured times are still printed. The test therefore checks that the page opens, not that it opens within five seconds.

## Upgrade and recovery rehearsal

`e2e/release8.spec.ts` uses the real Release 7 build (its bundle is the one in production) and this candidate, on one origin, in temporary profiles.

| Checked | Result |
|---|---|
| Every row of every store before and after the upgrade (36 stores with records), photographs compared by hash | identical |
| Account balances, a published newspaper, sealed letters, links between worlds, inbox items | unchanged |
| Offline reload once the cache is ready | works |
| ZIP v20 from Release 7 restored in Release 8, in a fresh profile | restored |
| ZIP v21 restored in Release 8, in a fresh profile | restored |
| ZIP v21 given to Release 7 and Release 6 | refused, workspace unchanged |
| Inbox note removed by a save in Release 7 | recognised, restored, not processed twice |
| Workspace that had been through a Replace | can be backed up and restored again |

`e2e/release.spec.ts` passed from Release 7 and from Release 6. `e2e/older-builds.spec.ts` passed for both.

## Known limits

- The automated check on outgoing text is not perfect redaction. The owner must read the text. See [Evidence Contract](EVIDENCE_CONTRACT.md).
- Release 8 backups cannot be restored into Release 7.
- Inbox items processed by a 6C development build cannot be recognised if an older build removed their note. Production is not affected.
- Two very quick presses of a paging button may count as one.
- Two-tab edits, as listed above.
- Long evidence reports take seconds on a slow machine.
- Only Chromium was tested, on one laptop. Real phones and other browsers were not.

## Production

- The first run ([13](https://github.com/Amankumarsingh23/WinterArc/actions/runs/50310330655), `d77876c`) failed and deployed nothing. The Connected Discovery test used the Connections panel without scrolling to it, and the panel loads only near the screen. `7d4844c` corrects the test. The application is unchanged.
- Run [14](https://github.com/Amankumarsingh23/WinterArc/actions/runs/50318915198) passed every step and deployed `7d4844c`, bundle `index-jTVqvdIw.js`.
- A fictional workspace was made on the live Release 7 before the deployment and reopened afterwards. All 38 stores with records were identical, offline use worked, and ZIP v20 and v21 were both restored in fresh Release 8 profiles. Release 7 refused ZIP v21 and its workspace was unchanged.
- 45 routes opened without an error. The 16 Phase 6 browser tests passed against production; two offline tests needed longer limits, because a first visit can take more than a minute to store everything for offline use.

## Before promotion (done)

1. Export a complete ZIP v20 from the real Release 7 workspace, check it in the import preview without applying it, and store it privately. If the preview refuses it, do not promote: the workspace may have the Replace fault described above.
2. Confirm the backup and authorize production.
3. Afterwards, export a ZIP v21 and keep both archives.
