# Atlas architecture and baseline audit

## Phase 4C checkpoint

Playground is an additive, lazy-loaded React module over the existing Dexie/local-first services. It owns hobby, creative project, experiment and optional session records, while cross-world links retain canonical IDs. The Gallery, Unfinished Museum, Cabinet, Time Machine, Wrapped and Creative Book are bounded projections over those records. Local SVG artwork supplies the Workshop/Cabinet visual directions without a new asset service; the compact layout, keyboard-visible controls, reduced-motion CSS and explicit print privacy keep capture usable on small screens. No cloud synchronization, external API or new dependency was introduced.

The Playground route chunk is 8.39 kB of JavaScript and 3.11 kB of CSS, gzip-compressed. The Creative Book is a separate 1.38 kB lazy chunk. Neither appears in Atlas Home's initial requests. Atlas Home was measured in seven cold Chromium contexts per build, with an empty workspace, 4× CPU slowdown and service workers blocked. Medians to the "A life in progress." heading were 1,049 ms on Release 5.1, 1,043 ms on Explorer and 1,037 ms on the candidate. Every build showed the same bimodal run pattern of about 600 ms and 1,050 ms. Initial JavaScript was 134,101, 134,339 and 134,790 gzip bytes respectively: the candidate adds 451 bytes, for the launcher entry, artwork and commands.

A fictional large workspace was measured in one serial Chromium run without throttling. It held 1,000 hobbies, 10,000 creative projects, 9,600 sessions, 1,000 experiments and real Memory Lane attachments. The Playground home reload took 964 ms, finding one project by search 53 ms, the Unfinished Museum 30 ms, the Time Machine 34 ms, a one-year Wrapped filter 77 ms, saving a session 440 ms, and a Day Machine page with Playground events 848 ms. Every collection rendered at most 12 cards. The module reads its four stores in one pass, so home reload time grows with workspace size. A paged indexed read is the next step if real archives grow well beyond this fixture.

During the Phase 4C full parallel Chromium run, `calendar.spec.ts` › "measures date queries and printing" timed out after 20 s while exporting a ZIP backup of its multi-year archive. It passed alone in 11.5 s and in the serial (`--workers=1`, as in CI) run. This is environmental timing under 68 concurrent tests, not an application defect. It matches the class of retries reported during Explorer verification.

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

## Phase 2A Cinema Club

`#/atlas/cinema` is a lazy module. Legacy `#/cinema` retains the Winter Arc view. Both write canonical titles and screenings through the Cinema repository. Atlas Home and Library require only navigation metadata. Cinema starts with bounded indexed reads for active titles, the queue, recent screenings and completion cycles. The unfiltered Archive and Diary query bounded pages. Filtered catalogue searches and Analytics can read a larger selection. Analytics, awards, Wrapped and ticket PNG rendering load on demand.

Poster uploads use the shared local thumbnail processor and the compatible inline poster field. Cinema contributes typed timeline metadata derived from screening IDs. Artwork uses SVG and browser styles. No external dependency or network service was added.

### Phase 2A verification and performance

Lint, TypeScript, 33 Vitest tests, 26 Chromium tests with the pinned Release 1 build, and the production build passed. A separate Chromium run using the older v3 production build also passed. The upgrade rehearsal compares IDs, catalogue posters, media history, archived arcs, reading, skills, sealed letters, attachment hashes and village records after reload and browser restart. It restores the source archive into a fresh Chromium profile and waits for the service worker to take control before starting the upgrade.

Measurements use local Windows Chromium, a 390 CSS pixel viewport, and 4× CPU slowdown. The stress run uses two workers and reports one observation per size. Lobby timings include visible workspace data, and save timings include the button action and dialog dismissal. The IndexedDB probe reads the newest 25 date-indexed sessions.

| Titles | Screenings | Indexed query | Lobby reload | Archive navigation | Save screening |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 20 | 200 | 12 ms | 859 ms | 418 ms | 285 ms |
| 200 | 2,000 | 26 ms | 879 ms | 376 ms | 350 ms |
| 2,000 | 20,000 | 45 ms | 1,139 ms | 285 ms | 1,336 ms |

In three separate cold runs with an empty workspace, median time to the heading was 611 ms on Release 1 Atlas Home, 604 ms on candidate Atlas Home, and 621 ms on the Cinema Lobby. Atlas Home transferred 130,079 bytes gzipped on Release 1 and 130,318 bytes on the candidate. Cinema requested 157,043 bytes gzipped, including the shared entry and vendor code. The Cinema route chunk contributes 8.98 kB gzip and the lazy Analytics chunk contributes 2.70 kB gzip. Small timing differences between these local runs may reflect normal variance.

An additional fixture used 200 distinct synthetic 240×360 JPEG posters with 9.14 million inline data URL characters. The Archive rendered 24 poster elements, and the first poster decoded after 231 ms. These are synthetic local results. Physical-device latency, very large poster-filtered searches, and browser print output outside Chromium remain unmeasured.

For future modules and Library optimization, use a date compound index when a view filters by owner and time, retrieve only the first visible page plus one row to detect more results, and bulk-fetch metadata for that page's unique parent IDs. These patterns let Cinema open without materializing its full session history. Keep aggregate reports behind lazy route boundaries, and load image decoding or rendering work only on the views that use it.

The Release 2 candidate measured 157,349 bytes of initial Cinema JavaScript gzip-compressed per asset. Across three cold local Chromium runs at 4× CPU slowdown, the median Lobby heading appeared in 630 ms. Atlas Home medians were 612 ms on Release 1 and 638 ms on the candidate. In the separate 2,000-title and 20,000-screening regression run, the indexed 25-row query took 29 ms, Lobby reload took 1,358 ms, Archive navigation took 561 ms, and saving a screening took 762 ms. These measurements use emulation and include browser scheduling and visibility sampling.

## Phase 2B Memory Lane

`#/atlas/memories` loads the standalone photo archive. Winter Arc Memory Wall remains at `#/personal/memories` and uses the same repository to write daily photos. Memory Lane queries date and arc indexes, reads 25 metadata records for each 24-photo gallery page, and fetches thumbnails for the rendered photos. Full stored images are opened in the viewer and selected exports. Capture, collections and the storage/export workshop have separate route chunks. Batch processing decodes and commits one file at a time, reporting failed files separately.

The storage scan takes batches of 32 attachment keys and reports image and thumbnail bytes separately. Complete workspace backups retain the original in-memory ZIP implementation. Portable ZIPs use the stored JPEGs and are limited to 40 selected photos and 30 MB. Canvas collages use up to 12 photos per sheet, capped at 60 selected photos in Memory Lane. Print routes use the current selection and default to withholding private text.

### Phase 2B verification and performance

Lint, type checking, 35 unit and integration tests, 32 Chromium E2E tests and the production build passed. The browser rehearsal used the pinned Release 2 build with a populated v5 workspace. It exercised service worker control, an older open connection, blocked-upgrade guidance, byte and row comparisons across restart, and isolated restoration using both the pre-upgrade and new archives.

The Windows Chromium gallery benchmark uses a 390 CSS pixel viewport and 4× CPU throttling. Each size is one observation from the two-worker suite. The attachment fixture uses 16 generated landscape variants with realistic JPEG size and distinct stored image and thumbnail blobs. The measurement includes browser input and visibility sampling.

| Photos | Image and thumbnail data | Room reload | Gallery and first thumbnail | Full image | One photo save |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 3.62 MB | 1,045 ms | 474 ms | 544 ms | 530 ms |
| 365 | 44.05 MB | 1,001 ms | 460 ms | 394 ms | 564 ms |
| 2,000 | 241.39 MB | 1,075 ms | 693 ms | 399 ms | 704 ms |

The mixed-batch journey kept one successful upload when another file was corrupt. The separate, unthrottled complete backup run exported 365 photographs as a 44.18 MB ZIP in 1.63 s and previewed and restored it in 2.83 s in a fresh browser context. The larger fixture tests browsing and writes, with no complete ZIP benchmark at that scale. Available memory and browser quotas vary. No physical-device performance, HEIC decoding or camera hardware measurement was made.

In three cold local Chromium runs per route at 4× CPU slowdown, the median Memory Room heading appeared in 983 ms. Memory Lane loaded 156,657 bytes of gzip-compressed JavaScript, including shared code. Atlas Home medians were 1,200 ms on Release 2 and 1,293 ms on the candidate. Atlas Home JavaScript grew by 309 gzip-compressed bytes, and the Memory Lane route chunk stayed out of its initial requests. Timing varied across runs.

## Phase 2C Vitality

The lazy Vitality route owns Body Chronicle, Training, Sports, Sleep, Kitchen, Wellbeing, Garden and retrospective views. Winter Arc retains its arc-specific Body screen and uses the same canonical weight repository. The home reads bounded recent activity, user-created goals and the latest unfinished workout. Category histories page 24 records at a time. Charts and retrospective queries load on demand and use SVG. Editing and catalogues load separately.

Training entries use one ordered array of exercises and their logged sets. Templates copy their exercise sequence into a workout while stable exercise identifiers link progression. Drafts are explicit. Qualitative check-ins, nutritional fields and all categories are optional. The Garden's cosmetic milestones use recorded participation days and ignore body weight, calories and activity intensity.

### Phase 2C verification and performance

Lint, type checking, 37 unit and integration tests, 37 Chromium browser tests and the production build passed. The full browser suite rehearsed the upgrade from the pinned Release 2 v5 build. A separate browser run repeated the migration and recovery from the accepted Memory Lane v6 build. Both runs used fictional data, checked an older open database connection, and compared records and attachment bytes across restart. They exercised isolated restoration of the original archive and the new ZIP v6 archive.

The local Windows Chromium benchmark used a 390 CSS pixel viewport and 4x CPU throttling. Each row is one observation from the two-worker suite. The fixture contains the specified number of historical records in each of four categories, plus a meal and check-in. Times include browser input and visibility sampling.

| Records per category | Vitality reload | Save a weight | Open analytics |
| ---: | ---: | ---: | ---: |
| 30 | 1,012 ms | 171 ms | 181 ms |
| 365 | 633 ms | 288 ms | 741 ms |
| 2,000 | 1,046 ms | 257 ms | 1,801 ms |

Across three separate cold local runs at 4x CPU slowdown with service workers blocked for comparable asset requests, the median Vitality heading appeared in 925 ms. Its initial JavaScript was 156,179 gzip-compressed bytes including shared modules. Atlas Home medians were 782 ms on the Memory Lane checkpoint and 965 ms on the candidate, with run ranges of 694–803 ms and 764–1,215 ms respectively. Atlas Home requested 365 additional gzip-compressed JavaScript bytes. The Vitality route, capture and analysis chunks were absent from Atlas Home's initial requests. Physical-device and non-Chromium performance were outside these measurements.


## Phase 2D Skill Universe

The lifetime routes start at `#/atlas/skills`. The home reads bounded indexed queries for active expeditions, recent learning and assessments, due dates, and evidence. The graph, catalogue, journals, revision and analysis load in separate route chunks. The Galaxy renders at most 16 immediate neighbours and queries the parent index for children. It uses a deterministic radial layout with a keyboard-accessible list view. Catalogue results and chronology load 24 records at a time. Domain and date queries use IndexedDB indexes. Alias and tag substring matching scans the selected index range and returns one page. Analytics reads the history only when opened.

Winter Arc and Skill Universe share the domain, concept and learning stores. Mastery assessments keep their own dated events. A session can associate several concepts with one duration, an optional expedition, and an optional historical arc. Expedition checkpoints and revision schedules do not change mastery.

### Phase 2D startup measurements

Seven cold Chromium runs per route used a 390 CSS pixel viewport, 4x CPU slowdown, and local hosting with service workers blocked for comparable asset requests. Skill Universe's median heading render was 690 ms, with 155,735 gzip-compressed JavaScript bytes including shared modules. Atlas Home's median was 867 ms on the Vitality checkpoint and 823 ms on the candidate. The ranges were 683–5,907 ms and 617–879 ms, respectively. Other local checks were active during the measurement. The large spread means the timing does not establish an Atlas Home speedup. Atlas Home requested 71 extra gzip-compressed JavaScript bytes, and the Skill Universe rooms stayed out of those requests.

The populated benchmark used fictional records, the same mobile viewport and 4x CPU slowdown. Each row is one observation from the two-worker regression suite. The measurements include input and visibility sampling. The search was an alias query. Physical-device and non-Chromium performance remain unmeasured.

| Domains | Concepts | Learning sessions | Render Galaxy | Open concept | Alias search | Save session | Open analytics |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 100 | 100 | 710 ms | 371 ms | 1,056 ms | 208 ms | 203 ms |
| 30 | 1,000 | 1,000 | 1,304 ms | 263 ms | 1,363 ms | 210 ms | 283 ms |
| 30 | 5,000 | 20,000 | 1,329 ms | 283 ms | 1,267 ms | 203 ms | 2,707 ms |

### Phase 2D verification

Lint, type checking, 38 unit and integration tests, the production build, and all 42 Chromium regression cases passed. The opt-in 365-photo complete export and restore ran separately with the stress flag. The production v5 and Vitality v7 upgrade rehearsals used fictional records and tested blocked upgrades, service worker transitions, record and attachment comparisons across restart, and restoration of the original and ZIP v7 archives in isolated profiles. The new browser journeys exercised keyboard selection, command palette navigation, multi-concept capture, recall, evidence with a missing source, print privacy and offline reload. Both home compositions and the principal rooms were reviewed at desktop and mobile sizes.


## Phase 2E Time Capsule

The lifetime module starts at `#/atlas/time-capsule`. The entry room, letter editor/archive, private collections and printing use lazy-loaded routes. The standalone home and Observatory use an IndexedDB envelope projection for readiness. Archive filters read that projection in pages of 18. Searching across message text reads only letters that have been opened. The full photograph is decoded on explicit request and its object URL follows the existing shared cleanup lifecycle.

Both letter interfaces use the same local repository. Each write updates its envelope projection and picture in the same transaction. Autosave in the lifetime editor starts once meaningful draft fields are present and serializes revisions. File selections are stored on explicit save or sealing. Replies use separate letter IDs. Backup restoration regenerates projections from canonical letters.

### Phase 2E startup measurements

Five cold local Chromium runs per route used a 390 CSS pixel viewport and 4x CPU throttling. Service workers were blocked for the asset comparison. Other checks were active on the same machine. The final Time Capsule home median heading render was 1,652 ms and requested 155,584 gzip-compressed JavaScript bytes including shared modules. Atlas Home medians were 1,829 ms on Skill Universe and 1,764 ms on the candidate, with ranges of 1,681–1,964 ms and 1,639–2,025 ms. Initial Atlas Home JavaScript grew by 431 gzip-compressed bytes. Splitting the lightweight date formatter from the date validation schema removed the extra validation payload seen in the first comparison.

The separate 2,000-letter workload with 120 fictional JPEG attachment pairs exported its complete workspace in 1,372 ms and previewed and restored the archive in an isolated profile in 1,241 ms. The fixture shares the generated image pattern across attachments. These are local observations and do not establish timing on physical devices or with large original photographs.

The populated interaction benchmarks used the same mobile viewport and 4x CPU throttle. Each row is one observation during the two-worker Chromium suite. Timing includes input and browser visibility checks.

| Letters | JPEG attachment pairs | Home reload | Archive | Save draft | Seal | Open | Show attachment |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | 5 | 815 ms | 791 ms | 319 ms | 158 ms | 240 ms | 150 ms |
| 500 | 24 | 919 ms | 695 ms | 253 ms | 147 ms | 109 ms | 106 ms |
| 2,000 | 120 | 745 ms | 240 ms | 445 ms | 142 ms | 120 ms | 134 ms |

### Phase 2E verification

Lint, type checking, the production build and 40 unit and integration tests passed. Fictional Chromium rehearsals upgraded the deployed Release 2 schema v5 and Skill Universe schema v8 to v9. They verified blocked-upgrade guidance, service worker changes, exact rows and attachment hashes across restarts, and recovery from the pre-upgrade archives and ZIP v8 in isolated profiles. The standalone module tests covered local draft persistence, explicit opening, Open When, private print options, references, interview comparison, and offline access. The collection and large backup tests were rerun with explicit waits for the save and onboarding confirmations.

## Phase 2F development checkpoint

Arc Hall and Algorithm Workshop use independently lazy lifetime routes. Arc Hall reads bounded recent records. The default lens uses explicit arc associations within the arc dates. The date-range lens can include records from other arcs and outside all arcs. Lifetime statistics count underlying records once.

The Workshop home and history use indexed, bounded pages. Search checks catalogue names, platform identifiers and tags. Analytics loads separately, finds each problem's first accepted attempt before filtering by range, and preserves aggregate legacy counts in a separate measure.

### Local startup measurements

Five fresh 390 px Chromium contexts per route ran at 4x CPU slowdown with service workers blocked so the HTTP asset requests were comparable. The medians were 810 ms for Arc Hall and 865 ms for Algorithm Workshop. Initial gzip-compressed JavaScript totals were 158,710 bytes and 155,436 bytes respectively. Atlas Home requested 496 additional gzip-compressed bytes. Its medians were 914 ms on Release 3 and 676 ms on the candidate, with run ranges of 737-1,603 ms and 635-1,557 ms. Timing varied and these observations do not establish a speedup. Physical-device performance remains unmeasured.

The populated Workshop benchmark used a single Chromium worker, the same mobile viewport and 4x CPU throttling. Each row is one observation with fictional practice, overlapping historical arcs, and journal records. Timings include browser input and visibility checks.

| Problems | Attempts | Home reload | Search | Platform filter | Save attempt | Analytics |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 300 | 967 ms | 593 ms | 150 ms | 417 ms | 673 ms |
| 1,000 | 5,000 | 503 ms | 1,281 ms | 207 ms | 348 ms | 2,148 ms |
| 5,000 | 20,000 | 700 ms | 1,033 ms | 1,948 ms | 286 ms | 4,816 ms |

In the clean two-worker regression run, the largest fixture saved an attempt in 97 ms and opened analytics in 2,201 ms. The spread across runs reflects local scheduling and load.

### Verification

Lint, type checking, 42 unit and integration tests, the production build, and all 54 Chromium cases passed. The clean browser run included the pinned Release 3 v9-to-v10 rehearsal and the large attachment restoration cases. The upgrade verified older-tab guidance, service worker replacement, exact legacy rows and attachment hashes across restart, isolated recovery from ZIP v8, and restoration of the candidate ZIP v9. No new dependencies were added.


## The Atlas Press

The Press route lazily loads the studio and reader. Read-only reporting providers reuse canonical module semantics, while a canonical issue store and derived archive cards support local publication. See [The Atlas Press](ATLAS_PRESS.md).


## Phase 3A Second Brain

The lazy-loaded Study owns local intellectual records and typed relationships. Existing world archives remain canonical. See [Second Brain](SECOND_BRAIN.md).
## Life in Chapters

Life in Chapters is a lazy world at `#/atlas/chapters`. Its separate print room uses live typed references. See [Life in Chapters](LIFE_IN_CHAPTERS.md).
## Life Calendar

Phase 3C adds a lazy temporal world and bounded historical projections over canonical module data. See [Life Calendar](LIFE_CALENDAR.md).

## Phase 4A · Before 30

The lazy route #/atlas/before-30 uses the shared workspace, command palette and destination registry. A second lazy boundary loads the postcard and book controls. The catalogue currently sorts and searches the workspace's dream rows in memory, renders 24 at a time and displays up to three per home section. Source pickers load metadata for one world at a time and show 50 matches. Attachment blobs are read only on explicit inclusion.

The repository serializes selection checks and intention history in a Dexie write transaction. The source table enum, label and route map, and picker form the extension points for Explorer, MoneyOS, Career Chronicle and Inner Circle. Add typed references when a canonical store exists. Calendar and Press consume indexed dates independently of the React route. See [review and measurements](atlas/before-30/README.md).

## Phase 4B · Explorer

Explorer loads at /atlas/explorer. Map and print code split again at the view boundary. Place and journey writes use a shared repository. Calendar events use an indexed set of exact days and generic titles. The optional Travel & Exploration desk receives a count of distinct days. Published issue snapshots stay immutable. Future money and relationship features can reference stable journey and stop IDs. Explorer owns neither a ledger nor a contact directory.

## Phase 5A · MoneyOS

MoneyOS loads at `#/atlas/money` behind its own lazy route, with a second lazy boundary per room, so Atlas Home loads none of it. The accounting core sits in `src/core` (`money.ts`, `money-schema.ts`, `money-rules.ts`, `money-rollups.ts`) so backups, Data Studio and the module share one set of rules. All ledger writes go through `src/modules/money/ledger.ts`, which updates the derived `moneyRollups` cache in the same Dexie transaction. Balances at any date combine monthly rollups with one indexed range query. Ledger browsing and search use keyset pagination on `[date+id]`, the multi-entry `accountDays` key and the `terms` prefix index; no room loads the whole ledger. Life Calendar, The Aman Times, commands and resume consume MoneyOS through generic projections without amounts. See [MoneyOS](MONEYOS.md).

## Phase 5B · Career Chronicle

Career Chronicle loads at `#/atlas/career` behind its own lazy route; the shell, record editors, views and print documents are separate chunks, so Atlas Home loads none of it. The schema lives in `src/core/career-schema.ts` (eleven typed stores, enums, `weigh`, term derivation). `src/modules/career/repository.ts` owns writes: validation, bounded revision history, optimistic concurrency, Career-scoped non-cascading deletion, the chronicle, Time Machine, Wrapped and calendar dates. `compose.ts` builds every printable document as a pure function that only reads audience-safe fields. Brag Book paging and search use the `date` index and the multi-entry `terms` index (the rarest query word drives the index; drafts are a reserved term). Calendar, Second Brain, Life in Chapters and Data Studio consume Career through generic projections and canonical references; MoneyOS compensation is read live by ID. See [Career Chronicle](CAREER.md).

## Phase 5C · Inner Circle

Inner Circle loads at `#/atlas/circle` behind its own lazy route; the shell, people, records, views and print documents are separate chunks. The schema lives in `src/core/circle-schema.ts` (ten typed stores, derived keys, `validateCircle` for restores). `src/modules/circle/repository.ts` owns writes: validation, bounded history, optimistic concurrency, family-graph checks (existence, unique pairs, no inverse parents, no cycles), merge with reference re-pointing, scoped deletion, the shared-story join table, occasion projection, the bounded family view, constellation and retrospectives. `compose.ts` builds printable documents as pure functions that drop sealed letters and private material unless explicitly included. Lists page through indexes: people by the rarest search term, Our Story through `[person+date]`, occasions through month-day ranges. Calendar, Second Brain, Life in Chapters, Career Chronicle and Data Studio consume Inner Circle through generic projections and canonical references. See [Inner Circle](INNER_CIRCLE.md).

## Phase 5D · Life Admin

Life Admin loads at `#/atlas/admin` behind its own lazy route. The shell (`Admin.tsx`), the Steward's Office (`Office.tsx`), the record editors (`Records.tsx`), the views (`Views.tsx`: Renewal Observatory, Transition Desk, checklist runs, Time Machine, Wrapped, Annual Audit, search) and printing (`Print.tsx`, with pure composition in `compose.ts`) are separate chunks. The schema lives in `src/core/admin-schema.ts` (fifteen typed stores, derivation, secret detection, month-end date arithmetic); persistence and cross-world reads live in `src/modules/admin/repository.ts`; the ten starter kits are in `templates.ts`.

- **Renewals are projections, not a store.** `renewals(db, from, to)` reads Life Admin documents, warranties, memberships, leases and maintenance, MoneyOS policies and subscriptions, and Career credentials through their date indexes. Reminder preferences (`adminReminders`, keyed `table|id`) only add a reminder date beside the canonical one. A MoneyOS subscription already described by a membership (`recurringId`) appears once. `nextPayment` mirrors MoneyOS `occurrences` (tested for equality).
- **Life Calendar** gains a *Life Admin* world. Its provider returns only generic labels and nothing for resurfacing; appointments linked to an existing calendar event (`eventId`) are not projected twice.
- **Deletion is scoped.** `remove()` clears references inside the fifteen admin stores (including vehicle document fields, checklist item links, claim and version case links) and deletes the record's reminder preference. Records in other worlds are never touched.
- **Saves** follow the Inner Circle pattern: zod validation, a 30-snapshot history, optimistic conflict detection on `updated`, derived index fields (`terms`, document `expiry`, possession `due` and schedule `next`), and a refusal of anything that looks like a secret or full identifier.
- Registered with the launcher, favourites, visibility, resume navigation (print routes excluded), seven commands and the Atlas artwork. Second Brain and Life in Chapters can reference handbook entries and possessions.

## Release 7 · cumulative Phase 5

The four Phase 5 worlds share the Dexie database (schema v22) and the backup format (ZIP v20 in Release 7, v21 from Release 8) but own their records separately. Each world's `remove()` and Inner Circle's `merge()` run in a Dexie transaction limited to that world's stores, so they cannot write to another world. Other worlds hold MoneyOS transactions, compensation packages and subscriptions as ID references only (`transactions`, `transactionId`, `compensationId`, `recurringId`) and read amounts live. MoneyOS rows are written only by its ledger, by Data Studio's MoneyOS import and undo (through the same ledger functions), and by backup restore. Data Studio refuses to undo a batch that any store still cites. People merged in Inner Circle keep the removed ID as an alias. Inner Circle, Life Admin and Second Brain resolve a stored person ID through that alias, so links made before a merge still work. `src/core/release7.test.ts` checks these boundaries in one combined workspace. See [Release 7](RELEASE_7.md).

## Phase 6A · Universal Day Machine

Connected Atlas begins by refining, not replacing, the Life Calendar projection.

- `project()` in `src/modules/calendar/projection.ts` is the single temporal read model. Contract version 2 is additive. A final pass applies `semantics.ts`: occurrence, privacy and precision. That pass strips display metadata from personal and sensitive events.
- Providers read existing date indexes only, so there is no schema change and no derived event store.
- Daily figures (`summary.ts`) reuse Atlas Press `collect()`.
- MoneyOS remains the only money calculator: its new `summarizeDays` shares the rollup classification with `summarize`.
- `contract.ts` is the versioned, read-only evidence interface for Phase 6D and Atlas Intelligence.
- The Day Machine screen (`DayMachine.tsx`) stays inside the lazy Life Calendar chunk. Atlas Home gains one link.
- The command palette recognises dates (`src/atlas/date-command.ts`).
- `src/core/DayLink.tsx` links records to their day.

End-to-end offline checks share `e2e/offline-ready.ts`, which waits for a controlling worker and cached assets. See [Universal Day Machine](UNIVERSAL_DAY_MACHINE.md).

## Phase 6B · Connected Discovery

Connected Discovery adds one lazy route, `/atlas/discover`, and a lazy Connections panel inside existing record pages. Everything else is a read model over existing stores.

- `src/core/text-search.ts` is the shared normaliser. It keeps Devanagari combining marks, folds only Latin, Greek and Cyrillic accents, and supports quoted phrases and highlight ranges. `matchesSearch` delegates to it, so world-local searches change behaviour only for scripts the old diacritic stripping damaged.
- `src/modules/discover/records.ts` is the single description of each table: world, type, canonical route, safe title, privacy tier and searchable fields. `resolveRefs()` is the central resolver: available, archived, merged (Inner Circle aliases), restricted, unavailable or invalid. It holds no rows and is not a second catalogue.
- The search index and the relationship adjacency are derived in memory, per table and per open database (`derived.ts`). Dexie's `storagemutated` event (same tab and other tabs) drops the parts of the tables that changed. Nothing is persisted, so there is no schema change, no backup change and nothing to migrate or restore.
- Relationships come only from fields the owner filled in. MoneyOS references are not indexed.
- `contract.ts` is the versioned, read-only retrieval contract for later intelligence phases.
- The Day Machine projection gains shared experiences (dated by the source's current date) and chapter boundaries.

See [Connected Discovery](CONNECTED_DISCOVERY.md).

## Phase 6C · Universal Capture

Universal Capture adds one lazy route, `/atlas/capture` (Notebook, Inbox, Batch, Templates), and a lazily loaded Command Desk dialog mounted beside the command palette (`GlobalCapture`, opened with `openCapture()`).

- `src/modules/capture/catalogue.ts` is the Action Registry: descriptors only, with no repository imports, so the palette and the desk can list actions without loading any world.
- `engine.ts` runs the lifecycle: validate, defaults, read-only preview, confirmation, then one Dexie transaction that checks idempotency (the draft ID is the record ID), re-plans to detect a stale preview, writes through the world's repository and reads the record back.
- `handlers/*.ts` hold one lazily loaded handler per world. Each calls that world's existing repository functions, so validation, rollups and invariants are the world's own.
- Photos are processed before the transaction (`handler.files`), because a Dexie transaction must not await non-Dexie work.
- Search invalidation needs no code: Connected Discovery's derived parts already listen to `storagemutated`.
- The Atlas Inbox is a projection over Second Brain's `inbox` entries and Life Admin's `adminInbox`, not a new store.
- `contract.ts` is the provider-independent, deny-by-default action contract for future assistants. No model is integrated.

See [Universal Capture](UNIVERSAL_CAPTURE.md) and [Action Contract](ACTION_CONTRACT.md).

## Phase 6D · Evidence Layer

- `src/modules/evidence/` calculates nothing that a world, Atlas Press or MoneyOS already calculates. `catalogue.ts` names the authoritative function for each figure.
- `buildPacket` checks the authorization first, reads only the selected worlds and period through existing indexes, and returns a plain object. It writes nothing.
- The desk, its charts (recharts) and its styles load only on `/atlas/research`.
- Reports are not stored. An open report keeps what it has read in memory, so leaving out one event does not read everything again. That memory is tied to the request, the scope and the data version, and goes when the page closes or the audience changes.
- `press/connected.ts` supplies the records for People & Relationships and Practical Life to the newspaper, the desk and the drill-down.

See [Atlas Evidence Layer](ATLAS_EVIDENCE_LAYER.md) and [Evidence Contract](EVIDENCE_CONTRACT.md).

## Phase 7A · Editorial Renaissance

- The Aman Times keeps one database and one reporting engine. `purposes.ts`, `layouts.ts`, `pieces.ts` and `bridge.ts` are plain functions without React. The Studio stages call them.
- `layoutVersion` decides the renderer. Version 1 in `Reading.tsx` is frozen. Version 2 is `Paper.tsx`. A published edition never changes version.
- `draft.ts` keeps one open draft: the page changes at once, saves run one after another, and a conflict stops saving without losing text.
- The bridge builds its evidence with `buildPacket` and scope `external`. It makes no request and has no write path except through the draft the owner is editing.
- Studio, Paper, Bridge, Archive and the drill-down are separate chunks. Atlas Home loads none of them.

See [Editorial Renaissance](EDITORIAL_RENAISSANCE.md) and [Editorial Response Contract](EDITORIAL_RESPONSE_CONTRACT.md).

## Phase 7B · Keepsakes

- `src/modules/keepsakes/` composes pages and calculates nothing. Events come from the Day Machine's projection, figures from its daily summary, excerpts from the Evidence Layer, and photographs through Memory Lane's visibility rules.
- A keepsake is an output. No projection, metric, report or award reads the `keepsakes` store.
- A draft reads its records again (`follow` in `compose.ts`). A kept row is frozen: `repository.ts` refuses to edit it.
- `Artifact.tsx` draws only what its composition holds. `share.ts` makes a new composition without the parts that were left out, so a shared page cannot contain them.
- `renderer: 1` fixes the look of kept pages. A change that would move them needs a new number.
- Everything loads only below `/atlas/keepsakes`. Connected Discovery knows a keepsake by kind and date.

See [The Daily Portrait & Postcards](DAILY_PORTRAIT.md).

## Phase 7C · [Life Wrapped](ATLAS_LIFE_WRAPPED.md)

The Home link and command open a lazy route at `/atlas/wrapped`. Journey loads nearby chapters. The Almanac uses the evidence report drill-down and comparison. Studio and the Cabinet load their own views. All three presentations consume the same retrospective, with separate live, kept and share compositions.
