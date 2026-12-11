# Atlas project guidance

Read [the Atlas Constitution](docs/ATLAS_CONSTITUTION.md) before changing product behaviour, data ownership, or the design system.

Use the existing React, TypeScript, Vite, and Dexie stack. Keep module code behind its route boundary. Use fictional workspaces for tests and previews. Review the [migration plan](docs/MIGRATION_PLAN.md) before a production promotion.

Build the remaining Phase 2 modules from the latest verified development checkpoint. Keep module commits, regression checks and migration rehearsals independent. Batch production promotion unless the owner requests an earlier release. Use existing verified backups as checkpoints during development. Before the consolidated schema-changing release, confirm that a verified complete backup covers the owner's current browser workspace. Obtain a fresh backup if personal records have changed.
