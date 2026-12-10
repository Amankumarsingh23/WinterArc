# Atlas architecture and baseline audit

## Baseline

Commit `97da06cbbbe9567a6aaf565f77a9d7a1d21a1eb8` on `main`. Repository [WinterArc](https://github.com/Amankumarsingh23/WinterArc) deploys to [GitHub Pages](https://amankumarsingh23.github.io/WinterArc/) via `.github/workflows/pages.yml`. The workflow checks Node 24 builds and runs ESLint, TypeScript, Vitest and Playwright before publishing from `main`. Vite PWA precaches the application shell, routes and local fonts. Routes use a hash router under `/WinterArc/`. The installed PWA name, manifest identity and service worker scope are preserved during this phase.

The stack is React 19, React Router 7, TypeScript 5.9, Vite 8, Dexie 4, Zod 4, Tailwind CSS 4, Recharts, Lucide, local fonts and fflate. Vitest and fake-indexeddb exercise storage logic. Playwright exercises the real browser with isolated contexts.

Implemented at baseline:

- Today, era management and archives, quick logging, reading catalogue and chapters, DSA, entertainment, nightly weight, journal and general activities.
- Timeline history and calendar, Insights, existing badges and cabin, Winter Wrapped exports, demo isolation and preferences.
- Memory Wall with local photo processing, calendar, slideshow and collage export. Skill graph with starter topics, status history and reading links. Future letters with reflections. Village with permanent arc-scoped milestones and postcard export.
- Backup ZIP v2 holds a JSON manifest and separately validated JPEG attachments. JSON v1 imports remain available. Merge keeps existing matching records, and confirmed Replace restores a full workspace in one transaction. CSV and recaps are partial exports.

Baseline verification passed lint, type checking, 13 Vitest tests, seven Chromium journeys and the production build. The largest generated JavaScript chunk was 564 kB minified, or 176 kB gzip, and triggered Vite's size warning.

The existing application did not provide a standalone launcher, lifetime catalogue, general-purpose cross-module search, or any of the other proposed Atlas modules. Camera capture depends on the device and browser. The letter lock is an app interaction driven by local date. ZIP imports and exports assemble archives in memory. Winter Arc queries a full metadata snapshot before scoping records to an arc. Dense history and very large archives merit separate performance work.

## Foundation

`src/main.tsx` owns the hash router and lazy top-level module boundaries. `src/atlas` owns the personal home, launcher, shared navigation and device-local launcher preferences. Winter Arc keeps its pages, business logic, its workspace repository and record operations, and visual treatment under `src/modules/winter-arc`. Its established deep links remain valid. The root remains Today. `#/atlas` is the Atlas home, `#/atlas/settings` holds launcher controls, and the existing `#/settings` owns workspace preferences, arcs and backups.

Core services cover schema and DB transactions, IDs and record stamps, local dates, shared relationships, workspace settings, binary attachment processing, backup/import/export, lightweight text search, timeline ordering and analytics primitives. Only one module is live. Capture routes to its existing quick log and uses its existing writes and validation. Type and schema boundaries are shared so a later module can query the same records without copying them.

Future modules should expose a route and explicit repository operations. Timeline contributors should project typed events from their own records. Use the source module, source entity ID, event kind, date in the configured zone and an optional era reference. Derive event identity from the source record so it stays stable. Expose display metadata appropriate for the timeline. Sealed letter bodies and private attachments stay in their owner. Introduce a shared timeline index only when indexed queries over source records are insufficient.

Possible synchronization can later use stable IDs, timestamps and explicit ownership. Conflict tracking, deletion tombstones, authentication and network transport are outside Phase 0.

## Phase 0 verification

Lint, type checking, all 14 Vitest tests, all 10 Chromium journeys and the production build passed. The browser suite was verified with one worker and a 90-second timeout to account for local runner contention. A legacy navigation race found in that suite was fixed by completing catalogue redirects before background achievement updates.

The Atlas route's shared entry and route dependencies total about 91 kB of gzipped JavaScript. The largest generated chunk is the lazy chart bundle at about 459 kB minified and 129 kB gzip. These are build sizes. Device latency and very large workspace behaviour remain to be measured.

## Phase 0.5

The Observatory route shows the locally selected arc and up to two memory thumbnails from that arc. Its optional read bundle opens existing workspace tables through Dexie without registering a schema upgrade. The command palette is a lazy global extension of quick switching. The illustrated launcher is a projection of existing destinations. Resume paths and launcher presentation preferences are device-local.

### Phase 0.5 measurements

The initial Observatory route requested 399,338 bytes of JavaScript, or 129,434 bytes when gzip-compressed per asset, including its deferred workspace reader. The art ships as inline SVG with no standalone illustration requests. The two artwork source files total 16,019 bytes, or 5,085 bytes compressed separately.

Three cold local Chromium runs used Pixel 7 emulation at 412 CSS pixels, 4× CPU slowdown, 40 ms network latency, and 1.6 Mbps download. Median first contentful paint was 0.80 s, and the home heading became visible after a median 1.26 s. The median launcher click-to-visible-heading time was 0.49 s, including Playwright input and visibility sampling. The largest initial layout shift sum was 0.00054 in the empty workspace, with no horizontal overflow. Real-device latency and performance in large populated workspaces remain unmeasured. Separate browser journeys covered populated fixtures and the 320 px launcher.

Phase 0.5 passed lint, type checking, 27 unit and integration tests, all 12 Chromium journeys, and the production build. Package manifests and lockfiles are unchanged.

## Phase 1 Library

`#/atlas/library` owns the lifetime reading experience. Winter Arc retains `#/library` and `#/library/:id`. Both use the Library repository for validated, transactional book, chapter, and session writes. Winter Arc projects only its scoped sessions. Library queries catalogue and sessions together, groups sessions by book once per observed snapshot, and retrieves chapters and commonplace notes by book on demand. Bookshelf and Journal bound rendered rows with incremental pages. Reading Analytics loads in a separate route chunk using SVG and native meters. No chart library is loaded by Library.

The command palette includes Find a book, Resume reading, Log reading and Add a book. Retrospectives use a deterministic print layout. Completion reflections require an explicit checkbox. Passages and session notes are kept in their private screens. Manual book covers reuse the existing local thumbnail processor and legacy inline cover field.

### Phase 1 verification and stress measurements

Lint, type checking, 30 unit and integration tests, all 18 Chromium journeys, and the production build passed. Coverage includes opening a populated v3 database, restoring legacy ZIP v2 and new ZIP v3 with attachments, canonical IDs across arcs, old deep links, outside-arc reading, mobile capture, and offline access. Dependencies are unchanged.

The initial Library route requested 509,521 bytes of JavaScript in the production build, or 158,958 bytes compressed per asset. The Library route chunk alone was 34.5 KB minified and about 9.7 KB gzip. Reading Analytics adds about 2.2 KB gzip on demand. Initial Library navigation does not fetch Recharts. The lamp and book spines use local inline artwork; the stylesheet is about 3.8 KB gzip.

The reproducible Chromium fixture in `e2e/library-stress.spec.ts` spans six fictional years. The query probe times a local IndexedDB transaction over the same stores and date index used by the Library. Subsequent timings use 390 px mobile emulation with 4× CPU throttling and include Playwright visibility sampling. Reloads use a warm local build. One observation per size is shown.

| Books | Sessions | IndexedDB query | Reading Room visible after reload | Bookshelf heading after selecting it | Search result after entering title |
| ----: | -------: | --------------: | --------------------------------: | -----------------------------------: | ---------------------------------: |
|    12 |      144 |           55 ms |                            836 ms |                               251 ms |                             124 ms |
|   100 |    1,200 |          127 ms |                          1,742 ms |                               454 ms |                             242 ms |
| 1,000 |   12,000 |        1,280 ms |                          3,281 ms |                               392 ms |                             206 ms |

The shelf renders at most 48 books initially and the journal renders 25 sessions. Initial reading metadata still includes the full session history. Legacy covers remain inline in book records, and new cover uploads reuse compressed thumbnails. These fixtures use generated spines, so large cover collections and physical-device performance remain unmeasured. A paged indexed aggregate and separate cover-blob store would address the startup bottleneck if needed.

## Proposed verification and budgets

- Keep Atlas startup below 150 KiB gzipped JavaScript including its shared vendor code. Load module code and charts on demand. Track each initial route separately and treat existing Winter Arc chunk sizes as a baseline to improve.
- Target a local home or launcher transition within 100 ms after load and a useful initial render within 2.5 seconds on a mid-range mobile device. Add representative large fictional workspaces before treating either goal as a release gate.
- Keep schema, restore, route compatibility, navigation and offline tests in regression coverage. Measure desktop and mobile layouts, verify reduced motion, and inspect exported builds under the repository path.
