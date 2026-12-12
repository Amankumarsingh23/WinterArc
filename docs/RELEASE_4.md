# Atlas Release 4

Release 4 brings Arc Hall, Algorithm Workshop, The Atlas Press and YouTube Smart Link Import to the existing Atlas installation. It keeps the GitHub Pages origin, service worker scope, installed Winter Arc identity and workspace database names.

- [Arc Hall](https://amankumarsingh23.github.io/WinterArc/#/atlas/arcs)
- [Algorithm Workshop](https://amankumarsingh23.github.io/WinterArc/#/atlas/dsa)
- [The Atlas Press](https://amankumarsingh23.github.io/WinterArc/#/atlas/press)
- [Cinema Club title editor](https://amankumarsingh23.github.io/WinterArc/#/atlas/cinema?action=add)
- [Checks and GitHub Pages workflow](https://github.com/Amankumarsingh23/WinterArc/actions/workflows/pages.yml)

## Newspaper refinement

The Brief prints in one column. The Classic uses two columns with grouped metric pairs, compact catalogue cards and protected section introductions. The Collector keeps the detailed figures and uses denser contact sheets for large photo selections. The main figures and department summaries have distinct roles. The full detail remains available in the digital edition and the Collector. Studio can suppress zero activity in the main layout while keeping recorded values, unknowns and detailed statistics distinct.

The issue masthead shows the planned range and the actual activity cutoff when the edition covers an unfinished period. Report refresh excludes dates after the workspace's local day. Explicit photo selections after the cutoff are labelled and remain separate from activity counts. Historical headings follow the comparison dates. Existing snapshots retain their published figures and text. Issues created before the cutoff field existed can display that the cutoff was unrecorded.

Fictional [Brief](../output/pdf/aman-times-brief.pdf), [Classic](../output/pdf/aman-times-classic.pdf) and [Collector](../output/pdf/aman-times-collector.pdf) samples use the Chromium A4 print path. The verification also exercises US Letter, A3 and a multi-page long text. Printer and browser settings can change pagination.

## Upgrade and recovery

Release 3 used IndexedDB v9 and ZIP v8. The cumulative upgrade adds the version 10 practice stores and the version 11 newspaper stores and indexes. Newspaper refinement adds optional document fields and leaves the IndexedDB version and ZIP v10 format unchanged. Earlier archives remain readable. The pinned [Release 3 baseline](https://github.com/Amankumarsingh23/WinterArc/releases/tag/atlas-release-3) is retained for isolated recovery.

The fictional Chromium rehearsal compares canonical records, IDs, arc associations and attachment bytes before and after migration. It checks a held database connection, service worker replacement, reload, and restoration of the pre-upgrade and post-upgrade ZIPs in fresh isolated profiles.

If an old tab blocks the upgrade, save its edits and close the other Atlas or Winter Arc tabs and installed app windows. Keep the upgrading tab open. If needed, reopen the same production URL online. For a workspace that already upgraded, use a v11-compatible build and compatible ZIP restore. To access the pre-upgrade workspace, restore the verified pre-upgrade ZIP in a fresh profile with the pinned baseline on an isolated origin. Keep the upgraded browser storage intact.

After opening Release 4 in your normal browser, verify representative historical arcs, reading and DSA records, viewing history, photographs, skills, sealed letters and village milestones. Export a fresh private ZIP v10 checkpoint after verification. [Migration and recovery](MIGRATION_PLAN.md) ? [Privacy and backups](PRIVACY_AND_BACKUPS.md)
