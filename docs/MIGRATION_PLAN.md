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
