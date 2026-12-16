# Atlas Release 5 · Knowledge & Life

Release 5 brings Second Brain, Life in Chapters and Life Calendar to the existing Winter Arc installation. The implementation checkpoint is `cb112ec5292daac26f71fb7416e59d585403e20c` on `atlas-life-calendar`. The preceding production baseline is Release 4 at `3f644efe4b9a440128e53e80d546ec4fe8bc8b5e`.

## Promotion status

The owner confirmed on 16 December 2026 that a fresh ZIP v10 of the actual Release 4 workspace was verified and stored privately, and authorized promotion. This satisfies the backup gate in the [migration plan](MIGRATION_PLAN.md#promotion-gate). The [release tag](https://github.com/Amankumarsingh23/WinterArc/tree/atlas-release-5) identifies the verified deployed commit once published.

## Production destinations

- [Second Brain](https://amankumarsingh23.github.io/WinterArc/#/atlas/second-brain)
- [Life in Chapters](https://amankumarsingh23.github.io/WinterArc/#/atlas/chapters)
- [Life Calendar](https://amankumarsingh23.github.io/WinterArc/#/atlas/calendar)
- [Checks and GitHub Pages workflow](https://github.com/Amankumarsingh23/WinterArc/actions/workflows/pages.yml)

## Upgrade and recovery

IndexedDB upgrades in place from v11 to v14. Second Brain, Life in Chapters and manual calendar events add their own stores. Historical projections reuse existing records. The workspace names, hosting origin, service worker scope and installed app identity are preserved. Complete backups use ZIP v13. JSON v1 and ZIP v2 through v12 remain importable.

If the upgrade is blocked, save work and close obsolete Atlas tabs and installed windows, then reopen Atlas online. Keep the upgraded database intact during recovery. Prefer a v14-compatible forward fix. To verify the pre-upgrade ZIP v10, open the pinned Release 4 build in an isolated profile, restore there and compare representative records and attachments. A v14-compatible build can restore the newer ZIP v13.

The [Release 4 tag](https://github.com/Amankumarsingh23/WinterArc/tree/atlas-release-4) remains the production recovery reference.

## Pre-promotion verification

Lint, type checking, the Pages build, 55 unit and integration tests, and all 62 Chromium tests passed. A rehearsal upgraded a populated fictional Release 4 workspace from v11 to v14. It checked the blocked-upgrade notice, service worker replacement, canonical records, attachments and isolated restoration of ZIP v10 and ZIP v13. The 24,000-activity calendar archive and 365-photograph backup also restored in isolated profiles.

## Known limits

Life Calendar keeps approximate dates at their original precision. The lifetime view uses nine-year windows, and recurrence edits apply to the series. External calendar synchronization, ICS exchange and background reminders are deferred. Autobiography books, comparison previews and postcards read live records. Previously published newspaper snapshots keep their saved contents. Browser print settings can change pagination.

## Owner verification after deployment

1. Open Atlas online in the usual browser profile. Confirm the app opens the personal workspace.
2. Check current and archived arcs, Library and Commonplace, screening history, photographs, skills, letters and previously published Aman Times issues.
3. Open the three new worlds. Check that their links lead back to the original records.
4. Export a fresh ZIP v13. Verify counts in the import preview and keep the archive privately.

See [Second Brain](SECOND_BRAIN.md), [Life in Chapters](LIFE_IN_CHAPTERS.md) and [Life Calendar](LIFE_CALENDAR.md) for privacy and feature limits.
