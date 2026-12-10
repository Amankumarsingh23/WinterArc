# Migration plan

Baseline commit `97da06cbbbe9567a6aaf565f77a9d7a1d21a1eb8` is the starting point on `atlas-foundation`. Production builds from `main` and stays on its existing URL and service worker scope.

## Phase 0

The original Dexie schemas for versions 1, 2 and 3 move into a shared database service. Phase 0 still opens schema v3 with the original names and store definitions. No upgrade logic or data rewrite is needed for existing v3 workspaces. Browsers coming from v1 or v2 use the original additive upgrade path to v3. Identifiers, attachment keys, archive format versions, and routes remain compatible. Atlas opens at `#/atlas` and the legacy root still opens Winter Arc.

Verification uses populated fictional databases. The upgrade case creates an older schema, opens it through the current database service, and verifies preserved records. The v3 compatibility case exports the workspace, checks counts and IDs, restores into an isolated database and checks relationships, attachment bytes and analytics. Browser tests operate in isolated Playwright profiles.

## Promotion gate

- Review ownership, route compatibility, data verification and production build output.
- Have the user export and verify a complete ZIP from the current production workspace. See [Privacy and backups](PRIVACY_AND_BACKUPS.md).
- Obtain confirmation of that backup before any production merge or deployment.
- Keep origin, repository base and service worker scope stable during a later promotion. After rollout, verify existing data in the user’s browser and confirm that the production shell and cached routes work.

Future data changes should use explicit versioned, additive migrations with pre- and post-migration checks. Any destructive cleanup needs its own reviewed process.
