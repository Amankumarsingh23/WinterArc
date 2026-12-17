# Atlas Release 6 · The Art of Living

Release 6 adds Explorer and Playground to the existing Winter Arc installation. Before 30, Data Studio and every earlier world are unchanged. The implementation checkpoint is `51ad651` on `atlas-playground`, which contains Explorer `d8b02ef`. The preceding production baseline is Release 5.1 at `c8f0a1d424871b7b2419e5725cd3532998dbfccd`. No production changes were made after Release 5.1, so the branch fast-forwards `main`.

## Promotion status

On 17 December 2026 the owner confirmed that a fresh ZIP v14 of the actual Release 5.1 workspace had been verified and stored privately, and authorized promotion. This meets the backup requirement in the [migration plan](MIGRATION_PLAN.md#promotion-gate). The [release tag](https://github.com/Amankumarsingh23/WinterArc/tree/atlas-release-6) marks the verified deployed commit.

## Production destinations

- [Explorer](https://amankumarsingh23.github.io/WinterArc/#/atlas/explorer)
- [Playground](https://amankumarsingh23.github.io/WinterArc/#/atlas/playground)
- [Before 30](https://amankumarsingh23.github.io/WinterArc/#/atlas/before-30)
- [Data Studio](https://amankumarsingh23.github.io/WinterArc/#/settings/studio)
- [Checks and GitHub Pages workflow](https://github.com/Amankumarsingh23/WinterArc/actions/workflows/pages.yml)

## Upgrade and recovery

IndexedDB upgrades in place from v16 to v18. Schema v17 adds `places` and `journeys`. Schema v18 adds `hobbies`, `creativeProjects`, `experiments` and `hobbySessions`. Neither version transforms existing stores. Record IDs, historical arc associations, attachment keys, published newspaper snapshots and the Data Studio import journal stay in place. The WinterArc and WinterArcDemo database names, hosting origin, service worker scope and installed app identity are unchanged.

Complete backups use ZIP v16. JSON v1 and ZIP v2 through v15 remain importable, and travel and Playground collections default to empty. Release 5.1 cannot read ZIP v16.

If the upgrade is blocked, save work and close other Atlas tabs and installed windows, then reopen Atlas online. Never open the upgraded v18 database with an older build, and never clear site data to resolve a blocked connection. Prefer a v18-compatible forward fix. To check the pre-upgrade ZIP v14, run the `atlas-release-5.1` build in an isolated profile and restore it there. The [migration plan](MIGRATION_PLAN.md#release-6--the-art-of-living) has the full recovery procedure.

## Pre-promotion verification

All checks ran on 17 December 2026 at `51ad651` with Node 24.22.1.

- Lint, type checking and the Pages build with `PAGES_BASE=/WinterArc/` passed.
- All 77 unit and integration tests passed in 20 files.
- In one serial Chromium run, 71 tests passed and 1 was skipped. The production rehearsal ran against a pinned Release 5.1 build (`ATLAS_BASELINE_VERSION=16`). It populated every v16 store in its own profile, upgraded to v18 and compared every row. It also checked the blocked-upgrade notice and service worker replacement, then exported and restored ZIP v14 and ZIP v16 in separate profiles.
- The skipped test is the opt-in 365-photograph backup stress test (`MEMORY_BACKUP_STRESS=1`). It passed in the Phase 4C audit, and the backup and attachment code has not changed since.
- Explorer and Playground print tests passed, including privacy exclusions. Regression tests for the Phase 4C editing, navigation race, contrast, mobile photograph overflow and Creative Book defects also passed.
- Visual review and performance evidence come from the Phase 4C audit because the implementation has not changed. Atlas Home medians were 1,049 ms on Release 5.1 and 1,037 ms on the candidate, measured over seven cold runs at 4× CPU slowdown. Initial JavaScript is about 131.6 KiB gzip. See [Architecture](ARCHITECTURE.md).

## Known limits

- Playground reads a workspace's full hobby, project, experiment and session archive into memory, then bounds what it renders. Explorer does the same with places and journeys. Very large archives will need indexed paging. This is planned for Phase 8 and does not block release.
- Real-device testing and testing in browsers other than Chromium are still outstanding.
- Browser print settings can change pagination.
- Published Aman Times snapshots keep their saved contents. New editions can report Explorer and Playground activity.

## Owner verification after deployment

1. Open Atlas online in your usual browser profile. Confirm that it opens your own workspace. If the upgrade notice appears, close the other Atlas tabs and windows.
2. Check current and archived arcs, the Library and reading plan, screening history and thumbnails, photographs, skills, sealed letters, Before 30 and previously published Aman Times issues.
3. Open Explorer and Playground. Check that cross-world links lead back to the original records.
4. Export a fresh ZIP v16. Check the counts in the import preview and keep the archive privately.
5. If you can, open Atlas once on a phone and once in a non-Chromium browser.

See [Explorer](EXPLORER.md) and the [Phase 4C checkpoint](MODULE_ROADMAP.md#phase-4c-checkpoint) for privacy and feature limits.
