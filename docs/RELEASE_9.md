# Atlas Release 9 · Signature Experiences, first part

**Status: ready, not deployed.** Candidate commit `930d34d` on branch `atlas-life-wrapped`. The owner must confirm a freshly exported and verified backup of the real workspace before anything is pushed to `main` or deployed.

| Part | Checkpoint |
|---|---|
| Production `main` (Release 8, Living Window, illustrated worlds, Library engine) | `d088ee4` |
| 7A [Editorial Renaissance](EDITORIAL_RENAISSANCE.md) | `ad79f0c` |
| 7B [Daily Portrait & Postcards](DAILY_PORTRAIT.md) | `0290015` |
| 7C [Life Wrapped](ATLAS_LIFE_WRAPPED.md) | `764d21b` |
| Join with production and ZIP v28 | `930d34d` |

`atlas-living-window` holds five commits that are not ancestors of the candidate. Production `main` contains their later, released form (reading-timer link, revised prints, envelope fix). `atlas-library-engine` has nothing beyond `main`, and its worktree has no uncommitted changes.

## Storage

- **Database v24.** v23 adds `keepsakes`; v24 adds `yearbooks` and `yearbookStyles`. Both are additive, and no existing row, index, ID, attachment key, database name, route or origin changes.
- **Backup ZIP v28, always.** Production wrote ZIP v25 to v27 for optional Library fields, and Phase 7 used v22 to v24. v28 is the first format that holds both. This build reads JSON v1 and ZIP v2 to v28.
- **Older builds refuse v28 before changing anything.** Tested against builds of production `main`, Release 8, 7A and 7B, and the older baselines.
- **No rollback.** Production cannot open a v24 database. After release, fix forward on the same origin.

## Verification on `930d34d`

Run on mains power with sleep blocked and no other heavy work, on 22 December 2026.

| Check | Result |
|---|---|
| Lint, TypeScript | Pass |
| Unit and integration | 410 of 410 |
| Production Pages build | Pass. A fresh build's service worker is identical to the one tested |
| Complete serial Chromium suite | **219 passed, 0 failed**, 10 skipped, exit 0, 23.6 minutes |

The 10 skips are the optional benchmarks (`ATLAS_*_BENCH`).

The migration rehearsal (`release.spec.ts`) used a build of production `main` as the deployed baseline. It created a representative fictional workspace in one browser profile and opened it with the candidate. It then exported ZIP v28 and restored it in separate profiles. The workspace held books and reading, photographs and their pictures, money records, sealed letters, published newspapers, keepsakes and yearbooks, and every record survived.

Upgrades in place and exact archive restores were checked from Release 8, 7A and 7B. The Library fields of ZIP v25 to v27 round-trip in the unit tests. Offline reloads and first visits on a throttled connection pass in every world's suite. The service worker updates automatically (`autoUpdate`). An open page shows the new version on the next reload after the update has downloaded.

## Known limitations

- The earlier unexplained Playwright shutdown hang did not occur.
- On battery, the large restore tests (2,000 letters, 2,000 people, a multi-year archive) can exceed their limits. On mains they pass in a quarter of the time.
- The benchmarks were not rerun for this candidate.
- Nothing here detects sensitive information in the owner's own writing. See [Privacy and backups](PRIVACY_AND_BACKUPS.md).

## Deploying

1. The owner exports a complete backup from the live site, opens it to check it, and confirms.
2. Fast-forward `main` to the candidate (`main` is an ancestor of it), push, and tag `atlas-release-9`.
3. Check the live site: version, a backup export reading v28, offline reload.
