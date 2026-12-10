# Migration plan

Baseline commit `97da06cbbbe9567a6aaf565f77a9d7a1d21a1eb8` is the starting point on `atlas-foundation`. Production builds from `main` and stays on its existing URL and service worker scope.

## Phase 0

The original Dexie schemas for versions 1, 2 and 3 move into a shared database service. Phase 0 still opens schema v3 with the original names and store definitions. No upgrade logic or data rewrite is needed for existing v3 workspaces. Browsers coming from v1 or v2 use the original additive upgrade path to v3. Identifiers, attachment keys, archive format versions, and routes remain compatible. Atlas opens at `#/atlas` and the legacy root still opens Winter Arc.

Verification uses populated fictional databases. The upgrade case creates an older schema, opens it through the current database service, and verifies preserved records. The v3 compatibility case exports the workspace, checks counts and IDs, restores into an isolated database and checks relationships, attachment bytes and analytics. Browser tests operate in isolated Playwright profiles.

## Phase 1 Library migration and recovery

Versions 1–3 required the reading session and book to share an arc. Phase 1 uses the existing book ID across contexts and allows the session arc to be absent. Dexie v4 retains the database names and every existing store, index, record ID, attachment and arc reference. It adds one reading index and two empty stores. There is no row backfill or title-based deduplication.

The app reads the new ZIP v3, legacy ZIP v2, and legacy JSON v1. ZIP v3 includes goals, commonplace entries, optional arc context and new reading metadata. It uses a new archive version so older apps reject it clearly. Existing picture checksums and files retain their ZIP structure. An export from before upgrading is the recovery point for the old app.

Before promotion verify a ZIP backup on the live origin. Rehearse v4 in a separate profile using a copy. If rollback is required, retain a separate v4 export to preserve new work. Open the old app in a fresh disposable profile and restore the verified pre-upgrade ZIP there. IndexedDB does not downgrade in place. Inspect recovered arcs and records before planning changes to the original browser storage.

## Promotion gate

- Review ownership, route compatibility, data verification and production build output.
- Have the user export and verify a complete ZIP from the current production workspace. See [Privacy and backups](PRIVACY_AND_BACKUPS.md).
- Obtain confirmation of that backup before any production merge or deployment.
- Keep origin, repository base and service worker scope stable during a later promotion. After rollout, verify existing data in the user’s browser and confirm that the production shell and cached routes work.

Future data changes should use explicit versioned, additive migrations with pre- and post-migration checks. Any destructive cleanup needs its own reviewed process.
