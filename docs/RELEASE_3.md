# Atlas Release 3

Release 3 brings Memory Lane, Vitality, Skill Universe and Time Capsule into the existing Atlas installation. The reviewed implementation checkpoint is `65cb57610851ac46e8a2c961bfedbbcf1ef99330`, built on `atlas-release-2`. The public URL and installed Winter Arc identity retain the `/WinterArc/` scope.

- [Atlas Home](https://amankumarsingh23.github.io/WinterArc/)
- [Memory Lane](https://amankumarsingh23.github.io/WinterArc/#/atlas/memories)
- [Vitality](https://amankumarsingh23.github.io/WinterArc/#/atlas/vitality)
- [Skill Universe](https://amankumarsingh23.github.io/WinterArc/#/atlas/skills)
- [Time Capsule](https://amankumarsingh23.github.io/WinterArc/#/atlas/time-capsule)
- [GitHub Pages workflow](https://github.com/Amankumarsingh23/WinterArc/actions/workflows/pages.yml)

## Release checks

Lint, type checking, the production build, 40 unit and integration tests and all 49 Chromium cases passed locally. The browser suite included the 2,000-letter backup and the 365-photo restoration, as well as the v5-to-v9 rehearsal with stable identifiers, historical arc links, matching attachment hashes, a held database connection, service worker replacement, restart and isolated recovery. The v8-to-v9 development checkpoint rehearsal also passed.

## Opening and recovery

When an older window blocks the upgrade, save open edits and close the other Atlas or Winter Arc tabs and installed app windows. Keep the upgrading tab open. If the site still shows a stale shell, reopen the same production URL online. Keep the browser’s upgraded storage intact.

Prefer a v9-compatible forward fix for a workspace that has already upgraded. For access to the pre-upgrade state, open the pinned `atlas-release-2` build on an isolated origin in a fresh profile and restore the owner’s existing verified private checkpoint there. Compare counts, attachments and representative historical records. Keep ZIP v8 exports for restoring the upgraded schema. See [migration and recovery](MIGRATION_PLAN.md) and [privacy and backups](PRIVACY_AND_BACKUPS.md).

Sealing is an interface feature. Complete backups contain readable private records. The release checks use fictional data. Personal records and physical installed-app behaviour are for the owner to verify in their own profile.
