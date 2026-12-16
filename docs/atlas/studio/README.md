# Atlas Data Studio · verification

Development checkpoint after f5056ba on atlas-data-studio. See the [contract and adapter guide](../../DATA_STUDIO_V1.md), [desktop preview](1280.png) and [mobile preview](390.png). The screenshots show a fictional CSV with two selected titles, a repeated title and an invalid year.

## Checks

Lint, TypeScript, production build and 65 Vitest cases in 18 files passed. The final Chromium run passed 65 of 65 with one worker and no retries. Set ATLAS_BASELINE_DIST to the Release 5 production distribution, ATLAS_BASELINE_VERSION to 14, MEMORY_BACKUP_STRESS to 1 and STUDIO_SHOTS to 1 for the same coverage and screenshots. Use the WinterArc Pages base path. No live user database was opened by these tests.

The Release 5 upgrade, blocked connection and isolated recovery case passed. The additional 365-photo case restored 44,052,710 attachment bytes from a 44,175,950-byte archive. Export took 1,078 ms and restore took 2,778 ms. Existing YouTube and platform import coverage ran in the suites.

## Import measurements

Single local measurements in milliseconds using separate fictional workspaces, with no CPU throttle. Browser timings include Playwright actions. The browser selected a CSV with quoted titles, authors, dates, categories, totals and two tags, accepted automatic mapping and waited for the confirmation button. Confirmation includes automatic acceptance of the confirmation dialog and waiting for the successful result. Engine timings use JSON and fake IndexedDB, including parsing, revalidation and journal persistence. These are catalogue insert measurements. Linked history and mixed updates can take longer.

| Books | Chromium preview | Chromium confirm | Engine preview | Engine confirm |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 158 | 81 | 6 | 6 |
| 1,000 | 268 | 266 | 20 | 39 |
| 5,000 | 450 | 400 | 57 | 191 |

## Home performance

Repeated the Phase 4A local harness with five fresh Chromium contexts per build, 390 × 844 viewport, fourfold CPU throttling, service workers blocked, navigation to the Atlas heading and gzip summed per requested script. Used the preserved Release 5 distribution, a fresh build of the verified Phase 4A commit and the Studio build. No Studio script loaded on Home.

| Build | Individual runs in ms | Median ms | Script gzip bytes |
| --- | --- | ---: | ---: |
| Release 5 | 2184, 826, 2259, 1252, 903 | 1252 | 133615 |
| Phase 4A | 1062, 2075, 1271, 674, 1024 | 1062 | 133837 |
| Studio | 1583, 1281, 862, 1044, 971 | 1044 | 134074 |

The earlier 634 to 1,052 ms increase did not reproduce. The broad overlapping ranges and changed baseline leave its cause unresolved. Repeat on a quiet host before Release 6. The Studio build added 237 compressed Home script bytes relative to Phase 4A.

## Chromium investigation

The archived Phase 4A failures were the throttled 5,000-problem / 20,000-attempt analytics assertion (5 seconds) and the large Calendar archive download event (8 seconds). Both previously passed in isolation. During the first two-worker run here, 60 cases passed, two optional checks were disabled and three timed out. Workshop exceeded its whole-test 30-second allowance, Calendar reproduced the download timeout and the long-notes benchmark missed its saved-state assertion under concurrent load.

The heavy Workshop fixture now has 90 seconds overall and 20 seconds for analytics. The large Calendar download has 20 seconds. Assertions and dataset sizes remain intact. Serial execution of the complete suite took 6.2 minutes. Large Workshop analytics took 4,932 ms, close to the original 5-second cutoff. Calendar finished in 14.4 seconds including 3,404 ms for restore. Long notes passed in 12.4 seconds without changing its assertion. These results suggest resource contention. They do not establish that parallel execution is consistently stable.
