# Migration plan

Baseline commit `97da06cbbbe9567a6aaf565f77a9d7a1d21a1eb8` is the starting point on `atlas-foundation`. Production builds from `main` and stays on its existing URL and service worker scope.

## Phase 0

The original Dexie schemas for versions 1, 2 and 3 move into a shared database service. Phase 0 still opens schema v3 with the original names and store definitions. No upgrade logic or data rewrite is needed for existing v3 workspaces. Browsers coming from v1 or v2 use the original additive upgrade path to v3. Identifiers, attachment keys, archive format versions, and routes remain compatible. Atlas opens at `#/atlas` and the legacy root still opens Winter Arc.

Verification uses populated fictional databases. The upgrade case creates an older schema, opens it through the current database service, and verifies preserved records. The v3 compatibility case exports the workspace, checks counts and IDs, restores into an isolated database and checks relationships, attachment bytes and analytics. Browser tests operate in isolated Playwright profiles.

## Phase 1 Library migration and recovery

Versions 1–3 required the reading session and book to share an arc. Phase 1 uses the existing book ID across contexts and allows the session arc to be absent. Dexie v4 retains the database names and every existing store, index, record ID, attachment and arc reference. It adds one reading index and two empty stores. There is no row backfill or title-based deduplication.

The app reads the new ZIP v3, legacy ZIP v2, and legacy JSON v1. ZIP v3 includes goals, commonplace entries, optional arc context and new reading metadata. It uses a new archive version so older apps reject it clearly. Existing picture checksums and files retain their ZIP structure. An export from before upgrading is the recovery point for the old app.

The original production build is pinned by the annotated tag `winter-arc-production-v2`. Atlas Home opens at the existing bare production URL. An explicit `#/` still opens Winter Arc Today, and saved hash links retain their destinations. The installed app keeps its name, start URL, scope and icons.

## Release 1 recovery

1. Before promotion, export and verify the pre-upgrade ZIP using the instructions below. Keep that ZIP in private storage.
2. If Atlas appears stale or a data screen stays on its opening message, finish any edits in other windows and close every Winter Arc tab and installed app window for the same browser profile. Reopen the production URL while online. If the old shell still appears, reload once after the service worker has updated. Clearing site data would delete the workspace.
3. If a problem persists, preserve the original browser profile and its upgraded IndexedDB. If Settings still opens, export a separate ZIP v3 to capture work since the upgrade. Keep both archives.
4. Prefer a forward fix on the existing origin that still opens schema v4. Rebuilding or redeploying the v3 code alone cannot reopen an already upgraded database.
5. For emergency read access, build the pinned v3 tag and serve it on an isolated local origin in a fresh browser profile. Start a temporary arc, open **Settings → Import backup**, choose the verified pre-upgrade ZIP, inspect the review, and confirm **Replace** in that fresh workspace. Check the archived arcs, counts and photograph previews. Keep the original upgraded workspace intact. The pre-upgrade ZIP represents the time of export. Use a v4-capable build to read or restore the later ZIP v3.

The Chromium release rehearsal serves the pinned v3 build and the candidate on the same local origin. It creates a real ZIP v2 with fictional rows, exercises the service worker update and a blocked upgrade, compares stored rows and attachment hashes after a reload and browser restart, and restores the ZIP in a separate Chromium context. To repeat it, build the tag and candidate with `PAGES_BASE=/WinterArc/`, set `ATLAS_BASELINE_DIST` to the tag's absolute `dist` path, and run `npm run e2e -- e2e/release.spec.ts --workers=1` from the candidate checkout.

## Promotion gate

- Review ownership, route compatibility, data verification and production build output.
- Have the user export and verify a complete ZIP from the current production workspace. See [Privacy and backups](PRIVACY_AND_BACKUPS.md).
- Obtain confirmation of that backup before any production merge or deployment.
- Keep origin, repository base and service worker scope stable during a later promotion. After rollout, verify existing data in the user’s browser and confirm that the production shell and cached routes work.

Future data changes should use explicit versioned, additive migrations with pre- and post-migration checks. Any destructive cleanup needs its own reviewed process.

## Release 1 deployment record

GitHub Pages deployed commit `32240d43dafa95c01f15cc3c9e35f7b051ca794d` on 10 December 2026 after the workspace owner confirmed a verified private backup. The release tag is `atlas-release-1`. The pre-release baseline remains available as `winter-arc-production-v2`. [GitHub Actions checks and deployment](https://github.com/Amankumarsingh23/WinterArc/actions/runs/48600302619)

The release passed 30 local unit and integration tests and 20 Chromium E2E tests, including the v3-to-v4 upgrade and recovery rehearsal. Production Chromium checks verified the bare entry, launcher, command palette, Lifetime Library, Winter Arc Today and legacy route reloads. Atlas Home, Lifetime Library and Winter Arc Today also reloaded offline. The production manifest retains the Winter Arc identity and `/WinterArc/` scope. The active service worker completed an update check and cached the candidate under that scope. [Atlas production](https://amankumarsingh23.github.io/WinterArc/)

An isolated Chromium profile opened before deployment detected the candidate in the service worker cache but timed out waiting for Atlas Home during rollout. A fresh isolated profile passed the post-rollout checks. If an older tab shows a stale shell, close the existing tabs and installed app windows, then reopen the production URL online. The local v3-to-v4 rehearsal verified preservation of fictional records across reload and restart. The owner's records and installed app still require the [post-release checks](PRIVACY_AND_BACKUPS.md#after-release-1-promotion).

## Phase 2A candidate migration

Schema v5 adds indexes on `media` and `watch` and the `cinemaAwards` store. It retains the database identities. Existing inline posters, IDs, ratings, historical arc associations and other module records stay in place.

Cinema exports ZIP v4. It accepts ZIP v2 and v3 and JSON v1, validating relationships before transactional restoration. Release 1 reports ZIP v4 as unsupported. Before a future promotion, confirm a fresh private ZIP v3 from the actual Release 1 workspace. Preserve the upgraded IndexedDB profile and prefer a v5-compatible forward fix. For emergency read access with Release 1, run the `atlas-release-1` build on an isolated origin and restore the verified pre-upgrade ZIP v3 in a fresh profile. Keep a distinct ZIP v4 for restoring post-upgrade work with a v5-capable build.

### Release 2 preparation

When an older connection blocks the upgrade, Atlas displays instructions to save open edits and close the other Atlas or Winter Arc tabs and installed app windows. Keep the upgrading tab open. The notice clears once IndexedDB opens successfully. If a stale shell persists, reopen the existing production URL online with the other windows closed and keep the browser's storage intact.

The release rehearsal serves the pinned Release 1 build and candidate on one local origin. It waits for the candidate worker to take control, holds an older database connection open, verifies the visible guidance, then closes that connection and compares fictional records after upgrade, reload and restart. It restores the pre-upgrade ZIP in separate v4 and v5 profiles and restores the new ZIP v4 in another isolated v5 profile.

To repeat the Release 1 rehearsal, build the `atlas-release-1` tag with `PAGES_BASE=/WinterArc/`. Set `ATLAS_BASELINE_DIST` to that build's absolute `dist` path and `ATLAS_BASELINE_VERSION=4`, then run `npm run e2e -- e2e/release.spec.ts --workers=1` on the candidate.

## Phase 2B candidate migration

Memory Lane adds IndexedDB v6 and ZIP v5. The original daily compound uniqueness and binary keys remain. Gallery arc associations are indexed separately. Existing rows are preserved in place. Complete ZIP v5 includes all collection references and checksums. The reader accepts ZIP v2, v3 and v4 and JSON v1. Release 2 reports ZIP v5 as unsupported.

For a future production promotion, close older Atlas tabs and installed app windows and verify a fresh ZIP v4 from the real Release 2 workspace first. Preserve any upgraded browser storage. Recover with v6-compatible application code on the existing origin, or restore the pre-upgrade ZIP v4 in a fresh profile with the pinned `atlas-release-2` build on an isolated origin. Export changes recorded after upgrade to a separate ZIP v5 when available. IndexedDB does not downgrade in place.

## Phase 2 development and consolidated release

Production continues from Release 2 while Vitality builds on the verified Memory Lane commit. Phase-specific fixtures and checkpoints remain usable throughout development. Rehearse the cumulative v5-to-v7 upgrade against the pinned Release 2 build and the v6-to-v7 upgrade against the Memory Lane checkpoint.

Schema v7 adds indexes and Vitality stores in place. ZIP v6 carries the new records and preferences. JSON v1 and ZIP v2 through v5 remain readable. The production promotion is separate. Confirm a complete, verified backup that covers the owner's actual workspace at promotion time. Preserve upgraded storage. Prefer a v7-compatible forward fix. To recover the pre-upgrade archive, use the matching older build and restore in an isolated fresh browser profile. Do not downgrade IndexedDB in place.

To repeat either browser rehearsal, build the baseline at `/WinterArc/`, point `ATLAS_BASELINE_DIST` at its absolute build directory, set `ATLAS_BASELINE_VERSION` to `5` or `6`, and run `npm run e2e -- e2e/release.spec.ts --workers=1` from the candidate. The fixture checks historical weight, reading, films and awards, personal photographs, sealed letter attachments, and memory collections where the baseline supported them.


## Phase 2D Skill Universe

Schema v8 adds indexes and four stores without rewriting rows. Existing database names and attachment keys are preserved. ZIP v7 includes Skill Universe records and preferences and keeps the existing attachment manifests and checksums. JSON v1 and ZIP v2 through v6 remain readable. Rehearse upgrades from production v5 and the cumulative development build v7 using fictional workspaces. Older open tabs receive the existing close-tab guidance.

Keep production and the release recovery references in place during this phase. At consolidated promotion, use a verified backup covering the owner's actual workspace. If a problem is found after upgrade, keep the upgraded database and prefer a v8-compatible fix. For pre-upgrade recovery, use the matching saved application and restore the pre-upgrade archive in an isolated profile, then compare counts and representative contents. Do not attempt an IndexedDB downgrade in the upgraded profile.


## Phase 2E Time Capsule

Schema v9 adds the envelope projection and the Memory Box, prediction and interview stores. A versioned transaction indexes existing letter metadata without writing to the original letter or picture stores. ZIP v8 carries the canonical additions and preserves the established picture path and checksum format. JSON v1 and ZIP v2?v7 imports remain supported. Both replacement and merge restoration reconstruct the envelope projection from the resulting canonical letters.

The upgrade keeps the original personal and demo database names. Close obsolete tabs or installed app windows if the upgrade notice appears. Keep the upgraded database intact during recovery. Prefer a v9-compatible forward fix. To recover from a pre-upgrade ZIP, open the matching saved build in a fresh isolated profile, restore there, and compare counts, original messages and attachments. Keep the existing release backup gate for the later consolidated production promotion.

## Phase 2F development migration

Release 3 remains the production baseline with IndexedDB v9 and ZIP v8. Schema v10 adds the problem, attempt, pattern, roadmap and contest stores and journal indexes without rewriting original rows. ZIP v9 exports the new canonical records. JSON v1 and ZIP v2 through ZIP v8 remain readable. Keep upgraded browser storage intact during recovery. Restore a pre-upgrade archive in a fresh isolated profile using the matching baseline and compare its counts and attachments.


## Phase 2.5 migration

Dexie v11 is additive. ZIP v10 is the full-workspace format, with the previous JSON and ZIP readers retained. The rehearsal starts from deployed Release 3 v9 and restores into a fresh upgraded profile. See [The Atlas Press](ATLAS_PRESS.md).


## Phase 3A additive migration

IndexedDB v12 creates the two new stores and leaves existing rows in place. ZIP v11 includes the new data and the previous readers remain supported. See [Second Brain](SECOND_BRAIN.md).
## Life in Chapters

Phase 3B adds one store in IndexedDB v13. Complete workspace backups use ZIP v12, with earlier formats still importable. Recovery uses a schema-compatible build and an isolated restore. See [Life in Chapters](LIFE_IN_CHAPTERS.md).
## Life Calendar

Phase 3C adds the v14 calendar store and arcs end-date index. The full archive is ZIP v13. Keep the schema-compatible recovery approach and isolate restored workspaces. See [Life Calendar](LIFE_CALENDAR.md).

## Phase 4A · Before 30

Developed from Release 5 d92938b7bf6cfdfd400e1856a1f7679da3110e44. Dexie adds an empty dreams store without rewriting older tables. ZIP v14 includes dreams. JSON v1 and ZIP v2–13 default the new array to empty. A merge exceeding 30 curated entries aborts atomically. Deselect entries before retrying. Replace restores the entire supplied archive.

For a rehearsal build Release 5 at /WinterArc/ separately, point ATLAS_BASELINE_DIST at that output, set ATLAS_BASELINE_VERSION=14 and MEMORY_BACKUP_STRESS=1 and run Chromium. Use isolated profiles. Retain the verified Release 5 ZIP v13 before any future promotion. Never open the upgraded personal database with an older build. Recover using a v15-compatible build or restore the older archive into an isolated Release 5 profile. Phase 4A has no production promotion.

## Release 5.1 · Before 30 and Data Studio

Release tag `atlas-release-5.1` combines production `c16f972` and Studio `61bdd4d`. The public address remains https://amankumarsingh23.github.io/WinterArc/ and the manifest, service worker scope and WinterArc / WinterArcDemo names stay unchanged. Revisit online to receive the service worker, save open edits and close older tabs if the upgrade is blocked. Reopen online before relying on offline access.

Dexie upgrades schema 14 to 16 by adding dreams and importJournal. Existing rows and indexes remain in place. The Library retains 33 categories, five goal measures and the optional 30-book / 32-goal plan. Its covers are now precached. Studio uses the canonical enums. Before 30 opens at #/atlas/before-30 and Studio at #/settings/studio. See [Studio contracts](DATA_STUDIO_V1.md) for privacy and the ten-batch undo policy.

Local verification used an independent build of c16f972, ATLAS_BASELINE_VERSION=14, ATLAS_BASELINE_DIST pointing at its dist directory, MEMORY_BACKUP_STRESS=1 and one Chromium worker. Lint, type checking, 67 unit/integration cases, all 65 browser cases and the Pages build passed. The rehearsal checked IDs, records, links, blocked connections, attachment bytes, earlier ZIP restoration and a separate 365-photo round trip. The new ZIP v14 includes dreams, accepts JSON v1 and ZIP v2–13, omits the journal and clears undo history on restore.

### Recovery

1. Stop edits if a migration or restore looks wrong. Keep site data and existing archives intact. Never uninstall the PWA or clear storage to resolve a blocked connection. Close other tabs and retry with a compatible build.
2. If the app opens, export a new full ZIP in Settings. Keep that file separate from the pre-upgrade ZIP. Verify checksums, record references and photos in an isolated profile before considering replacement.
3. Fix forward from the release tag with schema 16 and the same database names and scope. Publish the reviewed fix through the normal Pages workflow. A direct redeploy of c16f972 cannot open an upgraded database.
4. If recovery from backup is necessary, open a clean isolated profile with a compatible build and restore there first. Compare records, links, snapshots and attachments. Replace on the original profile only with explicit owner approval after preserving any later data. For a legacy v14 workspace rehearsal, use the pre-upgrade ZIP v13 with c16f972 in isolation. Older builds cannot read ZIP v14. A restore cannot recover unexported changes or the private undo journal.

## Phase 4B · Explorer

Start from atlas-release-5.1 (c8f0a1d). IndexedDB v17 adds two empty stores. Existing tables, attachment keys, database names and PWA scope stay unchanged. JSON v1 and ZIP v2–14 default missing travel tables to empty. ZIP v15 includes both tables. Rehearse with ATLAS_BASELINE_DIST pointing to a Release 5.1 Pages build, ATLAS_BASELINE_VERSION=16 and MEMORY_BACKUP_STRESS=1. Keep production on 5.1. Before any future rollout retain a verified full backup. Never downgrade a v17 profile. Recover in an isolated compatible profile, verify IDs and attachments and fix forward.

## Phase 4C · Playground checkpoint

The `atlas-playground` checkpoint starts at Explorer `d8b02ef`. Schema v18 adds only the four Playground stores; upgrades from Release 5.1 v16 and Explorer v17 are additive and preserve prior rows, IDs, attachments and database names. ZIP v16 adds Playground records and earlier imports default them to empty. A Release 6 review must rehearse both upgrades in isolated fictional profiles, verify backup restoration and attachment integrity, and keep production on Release 5.1. Do not open a v18 profile with an older build or deploy this checkpoint.

Phase 4C rehearsal. Release 5.1 (`c8f0a1d`), Explorer (`d8b02ef`) and the candidate were each built with `PAGES_BASE=/WinterArc/`. `release.spec.ts` › "deployed baseline upgrades and recovers in separate Chromium profiles" passed with `ATLAS_BASELINE_VERSION=16` against the Release 5.1 build and with `ATLAS_BASELINE_VERSION=17` against the Explorer build. Each run populated the pinned build in its own persistent profile, upgraded it to v18, compared every store's rows, confirmed the four new stores were empty, exported and re-read ZIP backups (v14 or v15 from the baseline, v16 from the candidate), and recovered them in separate profiles. Building a baseline without `PAGES_BASE` serves assets from `/` and fails onboarding. That failure comes from the build, not a migration defect.

Unit coverage in `src/modules/playground/playground.test.ts` round-trips a ZIP v16 with Playground rows and verifies attachment bytes after restore. It confirms that a v15 manifest without Playground stores restores with empty collections, and that broken Playground references are rejected before restore.

## Release 6 · The Art of Living

Release tag `atlas-release-6` promotes `atlas-playground`, which includes Explorer, onto Release 5.1 `c8f0a1d` as a fast-forward. Dexie upgrades schema 16 to 18 by adding six empty stores. Existing rows, indexes, attachment keys, database names, origin, service worker scope and manifest identity stay unchanged. ZIP v16 is the complete backup format. JSON v1 and ZIP v2–15 stay readable.

Verification used Node 24.22.1, `PAGES_BASE=/WinterArc/`, `ATLAS_BASELINE_DIST` set to the Release 5.1 build and `ATLAS_BASELINE_VERSION=16`, with one Chromium worker. On Windows Git Bash, set `MSYS_NO_PATHCONV=1`. Otherwise `PAGES_BASE` is rewritten into a Windows path and the build serves broken asset URLs. Lint, type checking, 77 unit/integration cases and the Pages build passed. 71 browser cases passed, and the opt-in 365-photo stress case was skipped after passing in the Phase 4C audit. See [Release 6](RELEASE_6.md).

### Recovery

Follow the Release 5.1 recovery steps above with the following substitutions. The compatible schema is 18 and the current archive is ZIP v16. The pre-upgrade archive is the owner's ZIP v14, which restores in isolation into the `atlas-release-5.1` build. A direct redeploy of `c8f0a1d` cannot open an upgraded v18 database. Fix forward from `atlas-release-6`.


## Phase 5A · MoneyOS

Starts from `atlas-release-6` (`a637b25`). Dexie upgrades schema 18 to 19 by adding 13 empty MoneyOS stores and the derived `moneyRollups` cache. Existing rows, indexes, attachment keys, database names, origin, service-worker scope and manifest identity stay unchanged. ZIP v17 adds the MoneyOS arrays; JSON v1 and ZIP v2–16 import them as empty. Restores validate the whole financial workspace (balance, references, derived fields, reversals) before writing, then rebuild the rollups from the restored transactions. Release 6 reports ZIP v17 as unsupported.

This phase is not deployed. Before any future promotion: export and verify a fresh ZIP v16 from the real Release 6 workspace, keep it alongside the new ZIP v17, and never open a v19 profile with an older build. Recover by fixing forward with a v19-compatible build, or restore the pre-upgrade ZIP v16 into the `atlas-release-6` build in an isolated fresh profile.

## Phase 5B · Career Chronicle

Starts from the accepted MoneyOS checkpoint `5e4a275` (schema 19). Dexie upgrades 19 to 20 by adding eleven empty Career stores; no existing store, index, row, attachment key, database name, route, origin or manifest identity changes. ZIP v18 adds the Career arrays; JSON v1 and ZIP v2–17 import them as empty. Rehearsed in Chromium from production Release 6 (`a637b25`, v18) and from MoneyOS (`5e4a275`, v19), including recovery in separate profiles, and in a unit test that upgrades a populated v19 MoneyOS workspace and confirms balances, rollups, compensation and recurring links and goal allocations are unchanged. Release 6 and the MoneyOS build report ZIP v18 as unsupported. Release 7 must still obtain a verified backup of the owner's workspace before promotion.

## Phase 5C · Inner Circle

Starts from the Career Chronicle checkpoint `7f040f5` (schema 20). Dexie upgrades 20 to 21 by adding ten empty Inner Circle stores; no existing store, index, row, attachment key, database name, route, origin or manifest identity changes. ZIP v19 adds the ten Inner Circle arrays; JSON v1 and ZIP v2–18 import them as empty. Restores validate the family graph (existing people, unique pairs, no Parent cycles, at most one *this is me*) and shared-story keys. Rehearsed in Chromium, with recovery in separate profiles, from production Release 6 (`a637b25`, v18), MoneyOS (`5e4a275`, v19) and Career Chronicle (`7f040f5`, v20), each rebuilt from its commit; and in a unit test that upgrades a populated v20 workspace. Photographs, MoneyOS ledgers, Career records, sealed letters and published newspaper editions survive the upgrade and a ZIP v19 round trip. Release 6, MoneyOS and Career builds reject ZIP v19 with *This ZIP backup version is unsupported.* before reading any record, so a v19 backup cannot be restored into an older build; keep the last v18 backup until Release 7 is accepted. Release 7 must still obtain a verified backup of the owner's workspace before promotion.

## Phase 5D · Life Admin

Starts from the accepted Inner Circle checkpoint `e578230` (schema 21). Dexie upgrades 21 to 22 by adding fifteen empty Life Admin stores; no existing store, index, row, attachment key, database name, route, origin or manifest identity changes, and no new attachment kind is introduced (possessions reference Memory Lane photographs). ZIP v20 adds the fifteen Life Admin arrays; JSON v1 and ZIP v2–19 import them as empty. Restores refuse duplicate reminder preferences and two live audits for one year; cross-world links stay advisory. Rehearsed in Chromium, with recovery in separate profiles, from production Release 6 (`a637b25`, v18), MoneyOS (`5e4a275`, v19), Career Chronicle (`7f040f5`, v20) and Inner Circle (`e578230`, v21), each rebuilt from its commit with the Pages base; and in a unit test that upgrades a populated v21 workspace. All four older builds reject ZIP v20 with *This ZIP backup version is unsupported.* and keep their workspace (`e2e/older-builds.spec.ts`). Production still runs Release 6 and exports ZIP v16: keep that backup. Release 7 must obtain the owner's explicit confirmation of a fresh verified backup before promotion.

## Release 7 · The Architecture of Adulthood

Release tag `atlas-release-7` promotes `atlas-life-admin`, which contains MoneyOS `5e4a275`, Career Chronicle `7f040f5`, Inner Circle `e578230` and Life Admin `4766f66`, onto Release 6 `a637b25` as a fast-forward. A Release 6 workspace opens the new build once and Dexie applies v19, v20, v21 and v22 in sequence, adding 50 empty stores (13 MoneyOS stores and the `moneyRollups` cache, 11 Career, 10 Inner Circle, 15 Life Admin). No existing store or index is transformed. ZIP v20 is the complete backup format. JSON v1 and ZIP v2–19 stay readable, and missing worlds import as empty.

The cumulative rehearsal rebuilt the Release 6 baseline from `a637b25` with `PAGES_BASE=/WinterArc/` and ran `e2e/release.spec.ts` against the release candidate with `ATLAS_BASELINE_VERSION=18`. The MoneyOS, Career Chronicle and Inner Circle intermediate rehearsals (v19, v20, v21) passed in the [Life Admin verification](LIFE_ADMIN.md#migration-and-older-builds). The candidate changed no schema, migration or backup code after them, so they were not repeated. See [Release 7](RELEASE_7.md) for the results.

### Recovery

1. If the upgrade notice appears, save work and close every other Atlas tab and installed window, then reopen Atlas online. Never clear site data and never uninstall the app to resolve it.
2. A redeploy of `a637b25` cannot open an upgraded v22 database, and IndexedDB does not downgrade. Do not use an older build as a rollback. Fix forward from `atlas-release-7` with a v22-compatible build on the same origin.
3. To inspect the pre-upgrade state, run the `atlas-release-6` build on an isolated origin or in a fresh browser profile and restore the owner's ZIP v16 there with **Replace**. Compare counts, photographs and sealed letters.
4. Records entered after the upgrade exist only in the v22 workspace and in ZIP v20 exports. Release 6 rejects ZIP v20 before reading any record, so keep both archives until Release 7 is accepted.

## Phase 6B · Connected Discovery

No schema, store, index or backup-format change: schema v22 and ZIP v20 remain current. The search index and relationship adjacency are rebuilt in memory from existing stores in each tab, so there is nothing to migrate, back up or roll back. Inner Circle's `reconcileShared()` rewrites only the derived sort `date` of `circleShared` rows whose source date changed; it keeps `updated`, and the value is recomputed again on every open. A Release 7 build ignores the change. Development and tests used fictional workspaces only; the owner's production workspace was not opened.

## Phase 6C · Universal Capture

No schema, store, index or backup-format change: schema v22 and ZIP v20 remain current. The three new `brainEntries` fields (`intended`, `awaiting`, `capture`) are optional and validated by the existing Zod schema, so existing data and backups need no migration and restore round-trips them. Rollback caveat: a pre-6C build drops these fields if it re-saves an entry, so a processed inbox item could reappear as unprocessed; the record it became is unaffected. Capture preferences (`atlas.capture.v1.personal` and `.demo` in `localStorage`) and session drafts are device-local and not part of backups.

## Phase 6D · Evidence Layer

No schema, store, index or backup-format change in 6D itself. Release 8 then raised the backup format to ZIP v21 (below).

### Which builds can share a workspace

An unchanged schema does not make an older build safe. Release 7 and every Phase 6 build open the same database, with these limits:

| If this build opens a 6D workspace | What happens |
|---|---|
| Release 7, 6A or 6B | Saving an inbox item drops its processing note. 6D recognises the item afterwards and offers to restore the note. `intended` and `awaiting` are lost. |
| Release 7 to 6C | A newspaper that includes People & Relationships or Practical Life cannot be read there, and a backup that contains one is refused. |
| Release 7 and every build before Release 8 | Refuses a ZIP v21 backup and changes nothing. |
| Release 6 or earlier | Cannot open the v22 database, and refuses ZIP v20 and v21. |

**Supported:** moving forward to 6D from Release 7 or later. **Not supported:** going back to an older build after using 6D, or using two versions on one workspace. Close every Atlas tab when upgrading. If something goes wrong, fix forward with a v22-compatible build.

Development and tests used fictional workspaces only. The owner's workspace was not opened.

### Upgrade rehearsals

`e2e/release.spec.ts` was run from builds of Release 7 (`ATLAS_BASELINE_VERSION=22`) and Release 6 (`18`) to this build, on fictional records. Both passed: records equal before and after, old and new backups restored in a fresh profile, offline reload, and recovery of the earlier backup on the earlier build. From Release 7 there is no schema upgrade, so an older tab that is still open does not hold the new build up. `older-builds.spec.ts` confirmed that Release 6 refuses a ZIP v20. A separate check with the Release 7 and 6C code confirmed that both refuse a backup whose newspaper includes a new department.

## Release 8 · Connected Atlas

Starts from production Release 7 (`17dca8c`, schema 22, ZIP v20) and contains 6A `3711e0d`, 6B `d348d96`, 6C `5232005` and 6D `2164bdd`. **No schema, store or index changes**: the database stays at v22 and no record is rewritten on opening. An older tab that is still open therefore does not hold the new build up, and no upgrade notice appears.

### Why the backup format is now ZIP v21

Older builds check only the version number of a ZIP. The Release 7 build was given a backup made by this candidate while it was still labelled v20. It accepted it, offered **Confirm merge**, and would have dropped the optional inbox fields `capture`, `intended` and `awaiting` without a word, because its validation removes fields it does not know. A marker inside the manifest would be ignored in the same way. Only the version number is refused before any record is read.

- The content is the same as a ZIP v20 from a 6D build. Only the number is new.
- Release 8 reads JSON v1 and ZIP v2 to v21, including ZIP v20 from Release 7 and from the Phase 6 development builds.
- Release 7 and earlier refuse ZIP v21 with *This ZIP backup version is unsupported.* and change nothing.
- **Cost:** records entered after the upgrade cannot be moved back to Release 7 by backup.

A newer database version was considered and rejected. It would also stop an older build from opening the live workspace, but it is a schema change with no data reason, and it would remove the only way to open the workspace if the new build failed.

### Recovery

1. Before promotion, export a complete ZIP v20 from the real Release 7 workspace, check it in the import preview without applying it, and keep it.
2. If Release 8 misbehaves, stop editing and do not clear site data or uninstall the app. Export a ZIP v21 if the app opens, then fix forward with a v22-compatible build.
3. Release 7 can technically open the workspace, because the schema is the same. It is not a supported rollback. It keeps the records, but saving an inbox item there drops its processing note, and it cannot read a newspaper with a Phase 6 department. Release 8 recognises such inbox items afterwards and will not process them twice.
4. To inspect the state before the upgrade, run `atlas-release-7` in an isolated profile and restore the ZIP v20 there with **Replace**.
5. Do not use two versions on one workspace.

The rehearsal and its results are in [Release 8](RELEASE_8.md#upgrade-and-recovery-rehearsal).

## Phase 7A · Editorial Renaissance

Starts from Release 8 (`7d4844c`, documentation `e71719a`, schema 22, ZIP v21). **No schema, store or index change**, and no record is rewritten on opening. An older tab does not hold the new build up.

**Why ZIP v22.** Release 8 would accept a v21 archive that holds the new edition fields and drop them silently. As with v21, only the version number is refused before any record is read. The cost is the same: records entered after the upgrade cannot go back to Release 8 by backup.

| Case | Result |
|---|---|
| A Release 8 ZIP v21 in this build | Restores record for record |
| A ZIP v22 in Release 8 | *This ZIP backup version is unsupported.* Nothing changes. |
| A paper published in Release 8, opened here | The same text and the same pixels, on screen and in print |
| A Release 8 draft, opened here | Keeps its original layout until its owner chooses a new one |

`e2e/editorial-upgrade.spec.ts` checks all four against the production build of `atlas-release-8` on fictional records.

**Not deployed.** Before an eventual promotion: export a ZIP v21 from Release 8, check it in the import preview, keep it, and close every Atlas tab. If something goes wrong, fix forward with a v22-compatible build. Opening the workspace with Release 8 afterwards is not supported.

## Phase 7B · Keepsakes

Starts from Phase 7A (`ad79f0c`, schema 22, ZIP v22). Schema v23 adds the `keepsakes` store. No existing record is rewritten.

**This upgrade goes one way.** IndexedDB does not downgrade, so Release 8 and Phase 7A cannot open a workspace that this build has opened.

**Older tabs.** Unlike 7A, this upgrade waits while an older Atlas tab is open. Atlas asks the owner to close it and then continues.

**Why ZIP v23.** An older build would accept the archive and drop the new store silently. Only the version number is refused before any record is read.

| Case | Result |
|---|---|
| A Release 8 or Phase 7A workspace opened in place | Every record is the same, and the Cabinet is empty |
| A Release 8 ZIP v21 or Phase 7A ZIP v22 in this build | Restores record for record |
| A ZIP v23 in Release 8 or Phase 7A | Refused. Nothing changes. |

`e2e/keepsakes-upgrade.spec.ts` checks these against production builds of both, on fictional records.

**Not deployed.** Before an eventual promotion: export a ZIP v21 from Release 8, check it in the import preview, keep it, and close every Atlas tab. If something goes wrong, stop editing, do not clear site data, and fix forward with a v23-compatible build. To go back, restore the kept ZIP v21 into Release 8 in a separate browser profile. Anything entered after the upgrade is not in it.

## Phase 7C · [Life Wrapped](ATLAS_LIFE_WRAPPED.md)

The Phase 7C candidate adds two stores at v24 without rewriting earlier rows. Its ZIP reader accepts prior versions and supplies empty yearbook collections when absent. The new writer uses v24 so an older reader rejects the archive before restore. For any separately authorized promotion, verify a complete pre-upgrade backup with attachments and rehearse restoration in isolation. A downgrade needs the older backup and a separate profile. No promotion is part of Phase 7C.

## Phase 7 joined with the Release 8 Library work

`atlas-life-wrapped` now contains production `main` (Release 8 with the Living Study, the illustrated worlds and the Library engine). Production kept database v22 and wrote ZIP v25 to v27 for optional Library fields, leaving v22 to v24 to Phase 7. The combined build opens database v24 (keepsakes at v23, yearbooks at v24) and **always writes ZIP v28**. It reads ZIP v2 to v28. Current production reads up to v27, so it refuses a combined backup before touching its workspace. That refusal is tested against a build of production `main`. Production cannot open a v24 database: after a release, fix forward, never roll back to an older build.
