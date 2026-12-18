# Universal Day Machine (Phase 6A)

Phase 6A is the first checkpoint of Connected Atlas. It turns the Life Calendar's Day Machine into a privacy-aware way to explore any day across every Atlas world. It also defines the temporal contract that later checkpoints and Atlas Intelligence will build on.

It is an integration phase, not a new world. There is **no IndexedDB schema change** (still v22) and **no backup format change** (still ZIP v20). Every projection is a live, indexed read of canonical records, and there is no second activity store.

## Where it lives

| Piece | File |
| --- | --- |
| Shared temporal projection, contract v2 | `src/modules/calendar/projection.ts` (`project`) |
| Date semantics: actual, planned, informational, privacy, precision | `src/modules/calendar/semantics.ts` |
| Deterministic daily summary | `src/modules/calendar/summary.ts` (`summarize`) |
| Sensitive local reveal (health, money) | `src/modules/calendar/details.ts` |
| Read-only evidence contract for future intelligence | `src/modules/calendar/contract.ts` |
| Day Machine screen | `src/modules/calendar/DayMachine.tsx` (route `#/atlas/calendar/day`) |
| Shared calendar helpers | `src/modules/calendar/parts.tsx` |
| Date links from records | `src/core/DayLink.tsx` |
| Command palette dates | `src/atlas/date-command.ts` |
| MoneyOS daily figures | `summarizeDays` in `src/modules/money/analysis.ts` |

## The projection contract

`project({ db, range, zone, scope?, worlds? })` returns events sorted by date, instant and category. Version 2 adds fields, never renames them, so every existing consumer works unchanged: month and year views, On This Day, Parallel Lives, postcards, Portrait and Chronicle.

| Field | Meaning |
| --- | --- |
| `key` | Stable identity: `table:recordId:category:date` |
| `source` | Canonical table and record ID |
| `world`, `category`, `title`, `href` | Owning world, neutral category, display title (usually the category) and canonical route |
| `date`, `precision` | Civil date, or a month- or year-only date with precision `month` or `year` |
| `instant`, `time` | An exact recorded timestamp, or an explicitly entered local wall time |
| `occurrence` | `actual`, `planned` or `informational` |
| `privacy` | `standard`, `personal` or `sensitive` |
| `detail` | Safe display metadata. Only in `explore` scope, and only for `standard` events |
| `minutes`, `count` | Recorded duration; number of records in a grouped event |
| `arc`, `chapters`, `status`, `favorite` | Unchanged from version 1 |

### Scopes

| Scope | Used by | Behaviour |
| --- | --- | --- |
| `direct` (default) | Month, week, year and lifetime views, Parallel Lives | Neutral categories, no display metadata |
| `explore` | Day Machine, evidence contract | Adds safe display metadata such as book, film, problem and concept names, pages and minutes |
| `incidental` (also `resurfacing: true`) | On This Day, Take me back, documented-day search | Omits journal, calendar entries, Time Capsule, health measurements and personal worlds (MoneyOS, Career, Inner Circle, Life Admin, Explorer, Playground, Before 30). Applies the saved resurfacing switches. |

### Identity rules

- An event's identity never depends on a display title.
- One record can contribute several roles: a reading session and that day's book completion, or an arc start and an arc milestone.
- A recurring personal event contributes one event per occurrence date.
- Genuinely repeated activity stays distinct because every session is its own record. A rewatch is a separate `watch` row and is marked *Rewatch* in its detail.
- Arc milestones keep their existing `arc-milestone:arcId:milestoneId` key.
- A grouped financial day is `moneyTransactions:day:<date>:Financial records:<date>`.
- Existing keys and routes are unchanged.

## Event coverage matrix

*Before* means Release 7. *Now* means Phase 6A.

| World | Record and date | Before | Now | Occurrence | Privacy |
| --- | --- | --- | --- | --- | --- |
| Library | Reading session (`reading.date`) | Category only | Book, pages, minutes, reread | actual | standard |
| | Book completed (`books.completed`) | ✓ | + title | actual | standard |
| | Book started (`books.start`, never *Planned* books) | — | ✓ | actual | standard |
| | Commonplace entry (`commonplace.date`) | — | ✓ book and entry kind, never the text | actual | standard |
| | Catalogue or wishlist additions | — | Deliberately excluded | | |
| Cinema | Screening (`watch.date`), including YouTube | Category only | Title, season or episode, minutes, rewatch, partial or finished | actual | standard |
| | Title completed (`media.completed`) | ✓ | + title | actual | standard |
| | Watchlist additions | — | Deliberately excluded | | |
| Algorithm Workshop | Practice attempt (`attempts.date`) | ✓ | + problem, outcome, revision, upsolve | actual | standard |
| | Contest (`practiceContests.start`, an instant) | UTC date slice; missed on the last day of a range | Workspace-local day, timed | actual | standard |
| | Legacy Winter Arc DSA (`dsa.date`) | — | *Legacy practice count* or *Legacy named problem*, never merged with attempts | actual | standard |
| Skill Universe | Learning session or mastery change (`learning.date`) | ✓ | + concepts, new level, minutes | actual | standard |
| | Learning evidence (`skillEvidence.date`) | — | ✓ | actual | standard |
| | Concept review (`skillReviews.date`) | — | ✓ | actual | standard |
| Memory Lane | Photograph (`memories.date`) | ✓ | ✓ hidden photographs and hidden albums excluded | actual | standard |
| | Photo story or exhibition start (`photoCollections.start`) | — | ✓ never hidden collections, never resurfaced | actual | standard |
| Vitality | Workout, sport | ✓ including drafts | Drafts excluded, title and minutes added | actual | standard |
| | Sleep, nap, meal, hydration, check-in, body measurement | — | Generic label only, never resurfaced | actual | sensitive |
| | Weight (`weight.date`) | — | Generic label only | actual | sensitive |
| Time Capsule | Letter opened (`envelopes.opened`) | ✓ | ✓ | actual | personal |
| | Letter written (`envelopes.created`) | — | ✓ unopened letters link to the archive room | actual | personal |
| | Annual, birthday or personal interview (`interviews.date`) | — | ✓ | actual | personal |
| Arc Hall | Arc started, closed, milestone | ✓ | + names | actual | standard |
| Winter Arc | Activity record (`activities.date`) | — | ✓ | actual | standard |
| | Journal entry | ✓ | ✓ never the body | actual | personal |
| Second Brain | Note or idea created, review recorded | ✓ | + title | actual | standard |
| | Historical date of the information (`brainEntries.date`) | — | *Dated knowledge* | informational | standard |
| Life in Chapters | Milestone, story, first experience | ✓ | + title; approximate dates keep their precision | actual | standard |
| Before 30 | Dream fulfilled | ✓ | + title | actual | standard |
| | Dream target | ✓ | Now explicitly planned | planned | standard |
| Explorer | Journey day, travel visit (completed journeys only) | ✓ | + title | actual | standard |
| | Planned journey start | — | ✓ | planned | standard |
| Playground | Hobby session, discovery, project day, experiment | ✓ | + names, minutes | actual | standard |
| MoneyOS | Payment due, expected income, policy renewal | ✓ | Now explicitly planned | planned | sensitive |
| | Financial milestone, first salary | ✓ | ✓ | actual | sensitive |
| | Posted transactions (`moneyTransactions.date`) | — | One value-free group per day: "*N* financial records", linked to that day's ledger; void records excluded | actual | sensitive |
| Career Chronicle | Role began, achievement, review, credential renewal, follow-up, interview stage | ✓ | Renewals, follow-ups and stages are planned | mixed | personal |
| Inner Circle | Birthday, anniversary, occasion | ✓ | ✓ | informational | personal |
| | Shared moment (`circleMoments.start`) | — | Generic label; private and archived moments excluded; partial dates keep their precision | actual | personal |
| Life Admin | Appointment, deadline, expiry, renewal, follow-up, maintenance, transition target | ✓ | Planned | planned | personal |
| | Completed appointment | Shown as *Appointment* | *Appointment attended* | actual | personal |
| Atlas Press | Newspaper published (`published` only, never drafts) | ✓ | + headline | actual | standard |
| Personal calendar | Event, recurrence, originally planned date | ✓ | Completed is actual, cancelled is informational, otherwise planned | mixed | personal |

## Date semantics

- **Civil dates** (`YYYY-MM-DD`) are local calendar days and are compared as strings. Range endpoints are inclusive.
- **Instants** (note creation, letters, newspaper publication, contest start) are converted to the configured workspace time zone, including daylight-saving offsets. Index queries are padded by a day on each side and then filtered by the local day.
- **Wall times** typed by the owner, such as a calendar event at 09:30, stay wall times and are labelled "local".
- **Approximate dates** (month-only or year-only) appear only in ranges that contain their whole possible span. A month-only story never lands on a day.
- **Unknown dates** produce no event. No time is ever invented to build a chronology. The Timeline arrangement separates *Through the day* (recorded times) from *Recorded for the day, without a time*.
- **Record-entry time is not activity time.** Import or creation timestamps are used only where they are the event itself: note capture and letter writing. A book's catalogue date, a concept's creation and a transaction's import time are never treated as activity.
- **Plans versus history.** Plans, due dates and occasions are listed in their own section, *Plans, due dates and occasions*. They are never counted in the daily figures. A dream target, a payment due date or an appointment never becomes an accomplishment. A future date shows only plans.
- **Edits and deletions** appear immediately because every view is a live projection of canonical records.
- **Published newspaper snapshots** are untouched. The Day Machine only links to them.

## The Day Machine screen

- **Date selection:** previous, next and today; a date picker; month and year fields (clamped to the last valid day); jumps of one month, one year, five years and ten years; chapter and milestone jumps; previous and next documented day; *Take me back*.
- **Context line:** weekday, covering life chapters and active arcs.
- **The day in numbers:** the daily summary, described below.
- **Photographs from this day:** up to eight thumbnails, never the full image. Shown by default in the rich layout and on request in the compact layout. Each thumbnail re-checks eligibility.
- **What was recorded:** grouped by world or as a timeline. Filters for world, category and what happened versus what was planned. Rich (world cards) or compact (dense list) layout. Lists render 24 at a time.
- **Private details:** explicit switches to reveal health and financial values on this screen only.
- **Stable deep links:** `?date=`, `&world=`, `&category=`, `&show=actual|planned`, `&view=timeline` and `&layout=compact`. Old links (`?date=`, `?jump=random`, `?jump=year`) work as before.
- **Empty days** say that nothing was recorded *in Atlas*, "which says nothing about how the day was lived". There is no filler, inference or judgement.

### Entry points

- The Life Calendar's *Open Day Machine* link.
- The **Day Machine** quick action on Atlas Home.
- **Command palette dates.** Type `2025-12-18`, `18/12/2025`, `18 Dec 2025`, `December 18, 2025`, `3rd March`, `yesterday`, `last year` or `5 years ago` to get *Open the Day Machine on …*.
- **Record date links** ("See everything from this day") on Memory Lane photographs, Life in Chapters entries, and journal and activity records. They appear only for exact dates.
- Existing commands: *Open Day Machine*, *Take me back*, *Show this day last year*.

## Daily metrics

`summarize(db, range, zone)` calls Atlas Press `collect()` for the range and keeps a curated set of non-sensitive figures. Each figure carries provenance `press:<department>:<metric>`, so the newspaper and the Day Machine share one definition.

- Reading: pages, sessions, books completed, reading minutes.
- Cinema: screenings, titles, YouTube viewing sessions, viewing minutes.
- Algorithm Workshop: **identified problems solved**, attempts, contests, and **legacy aggregate problems as a separate count**. The two practice counts are never added together.
- Learning: sessions, concepts studied, reviews, evidence.
- Photographs: eligible photographs only.
- Also workouts, sports and activity minutes, hobby sessions, notes and ideas, life milestones, journal entries, letters written and opened, travel days and dreams fulfilled.

How values are shown:

- A number is a recorded value. A measurement keeps a recorded zero.
- **"— (not recorded)"** means the activity exists but the measurement was not entered, for example a session without pages.
- A count of zero is omitted, and a department with nothing recorded is absent.
- A department that fails to load is listed as **Unavailable**.

Health values and money amounts are never part of the summary.

## Privacy boundaries

| Access | Health values | Money amounts, payees, accounts | Personal titles: people, administration, career, letters, journal, calendar entries | Hidden photographs, sealed letter contents, private decisions |
| --- | --- | --- | --- | --- |
| Default projection (all scopes) | Not read | Not read; posted records are counted per day | Generic categories only | Excluded at the query boundary |
| Deliberate exploration | Not read | Not read | Generic categories only | Excluded |
| Local reveal on the Day Machine | Read for that day only, without notes | Calculated by MoneyOS `summarizeDays` for that day | Unchanged | Excluded |
| Incidental resurfacing | Not projected | Not projected | Not projected | Excluded |
| Editorial output | Unchanged: Press departments keep their own opt-in rules | Unchanged | Unchanged | Excluded |
| Evidence contract (future AI) | Not available | Not available | Generic categories only | Excluded |

Restricted data is excluded in the providers and the final projection pass, not hidden with CSS. Personal and sensitive events have no `detail` even if a provider supplies one.

The reveal switches live in component state. They are not in the address, not persisted, not exported, and reset when the date changes or the screen closes. Nothing is sent over the network.

## Evidence contract for future intelligence

`src/modules/calendar/contract.ts` is version 1 of a deterministic, read-only interface:

| Operation | Returns |
| --- | --- |
| `readRange({ db, zone, range, worlds?, actualOnly? })` | Authorized events in an inclusive range (at most ten years) |
| `readDay(db, zone, day)` | A day's events and its daily summary |
| `readRecord(db, zone, range, table, id)` | Every event one canonical record contributes |
| `comparePeriods(db, zone, first, second)` | Two summaries with the same definitions |

Responses carry `version`, `range`, `zone`, scope (`authorized-explore`), canonical references, occurrence, precision, privacy and metric provenance.

There are no arbitrary queries, no sensitive values, no LLM integration, no embeddings, no autonomous execution and no external APIs. A reveal on screen never widens the contract. Phase 6D's evidence packets and Phase 9's Atlas Intelligence should call these functions rather than the database.

## Performance

- Every provider uses an existing IndexedDB index: `date`, `start`, `completed`, `created`, `opened`, `published`, `days` or the MoneyOS `date` index.
- Single-day retrieval never scans a workspace.
- Detail names are fetched with bounded, de-duplicated `bulkGet` calls, shared between providers, and only in `explore` scope.
- MoneyOS groups a day with one indexed range read and never renders individual transactions.
- Thumbnails are limited to eight. The Day Machine is part of the already lazy Life Calendar chunk, so Atlas Home gains only a link.

Measurements are in [the verification record](#verification).

## Offline readiness verification

End-to-end tests no longer go offline after a bare `navigator.serviceWorker.ready` or a fixed delay. The shared helper `e2e/offline-ready.ts` waits for three things:

1. An activated worker that controls the page.
2. The app shell (`index.html`) in CacheStorage.
3. Every same-origin script and stylesheet the page has loaded, including lazy chunks, in CacheStorage.

All 25 offline checks in the suite use it. `e2e/day-machine.spec.ts` adds a first-visit test on a throttled connection (150 ms latency, 1.6 Mbps): it waits for real readiness, then reloads offline. The caching strategy is unchanged.

## Verification

Runs on the development machine, Windows, Node 24.22.1, on 18 December 2026.

- **Lint and TypeScript:** clean.
- **Unit and integration:** 27 files, 175 tests passed (`vitest run src --no-file-parallelism`). `day-machine.test.ts` builds a fictional workspace with activity in every world on 14 May 2031. It compares the projection with an independently written list of 37 events: world, category, record and occurrence. It also covers:
  - identity and navigation;
  - safe detail;
  - hidden photographs, sealed letters, private decisions, private moments and draft workouts;
  - health and money privacy in every scope;
  - incidental exclusions;
  - wishlists and watchlists;
  - approximate dates;
  - edits and deletions;
  - a time-zone boundary;
  - the daily summary (Press provenance, legacy counts kept separate, *not recorded* versus zero);
  - the reveal functions, including MoneyOS totals that exclude a voided record;
  - the evidence contract;
  - demo isolation;
  - command-palette date parsing.

  Existing calendar, admin, circle, career and money projection tests pass unchanged.
- **Serial Chromium regression** (`playwright test --workers=1`, production Pages build): 106 passed and 3 skipped. The skipped tests are the opt-in benchmark, older-build checks and the baseline upgrade rehearsal, which need environment variables. The first run reported three failures in older specs, which used `getByText('Payment due').first()` and similar. The new Category filter's hidden `<option>` matched first; the events themselves were present. Those three assertions now target the event link. The seven specs that visit the Day Machine pass again (41 tests) after the final polish.
- **`e2e/day-machine.spec.ts`** exercises the real screens:
  - rich and world-grouped by default, with privacy by default;
  - local reveal, reset on date change, and absence from the address and other views;
  - world and occurrence filters, timeline and compact layout, deep links;
  - canonical navigation, documented-day navigation, date, month and today controls;
  - the empty day, a 100-record day with pagination, keyboard operation;
  - the Home quick action, command-palette date, record date link and hidden-photo protection;
  - offline reload;
  - a throttled first-visit offline test.

### Screenshots

Desktop (1440 px) and mobile (390 px) captures in [docs/atlas/day-machine](atlas/day-machine/):

- `rich-default`
- `privacy-default`
- `revealed`
- `timeline`
- `compact`
- `empty-day`
- `large-day`
- `date-selection`

Every capture asserts no horizontal overflow. Reduced motion is emulated. Recreate them with `DAY_ART=1`.

### Performance

`DAY_BENCH=1 playwright test e2e/day-machine-bench.spec.ts` seeds 110,812 fictional records into browser IndexedDB:

- 50,000 MoneyOS transactions
- 15,000 reading sessions
- 8,000 screenings
- 6,000 attempts and 3,000 legacy DSA rows
- 6,000 learning sessions
- 5,000 photographs
- 8,000 Vitality rows
- 3,000 notes and 3,000 journal and activity rows

It then times real navigation. The Release 7 build (`8d28eeb`, entry bundle identical to production) ran the steps that exist there (`DAY_BENCH_BASELINE=1`). Both runs used the same machine and workspace. Values are medians of three, in milliseconds, from navigation start until the content is visible.

| Measure | Release 7 | Phase 6A |
| --- | --- | --- |
| Atlas Home startup | 379 | 390 |
| Single-day Day Machine | 955 | 984 |
| Week view | 958 | 966 |
| Month view | 953 | 964 |
| Next documented day, click to rendered | 343 | 351 |
| Daily summary visible | — | 960 |
| World-grouped rendering | — | 948 |
| Timeline rendering | — | 963 |
| Eight-thumbnail gallery loaded | — | 679 |
| Initial compressed JavaScript (entry, gzip) | 88.3 KiB | 88.3 KiB |

Phase 6A projects many more record types per day within about 3% of Release 7.

About 900 ms of every full-page figure is the shared cost of a cold load: route chunk, Dexie open and first render. A same-page click (next documented day) costs about 350 ms. The main bottleneck is Press reporting in the daily summary. Its practice report reads every attempt, which grows with the archive. The summary loads alongside the events, so it does not delay them.

## Known limitations and deferred event types

- Not projected because there is no meaningful recorded date: film reviews (undated), cinema awards (year only), expedition checkpoints, concept creation, catalogue and watchlist additions.
- Deferred to later checkpoints:
  - Time Capsule predictions and memory boxes.
  - Reading goals (plan ranges) and Skills revision due dates (planned).
  - MoneyOS valuations and budgets.
  - Possession lifecycle events (dated sub-records inside a record).
- Added in 6D: Life Admin case updates and completed work, Playground hobby journal entries and milestones, Inner Circle gratitude and heritage, and early skill self-assessments.
- Previous and next documented day use the incidental scope, so they respect On This Day's switches and skip personal worlds.
- Daily figures reuse Press reporting. Until 6D its practice report read every attempt to identify first solves. It now reads only the period and the earlier attempts of the problems solved in it.
- Inner Circle birthdays reuse the occasion projection; per-person filtering beyond its existing visibility rules is unchanged.

## Phase 6B additions

- **Shared experiences.** Inner Circle's `circleShared` links are projected as *Shared experience* events (actual occurrence, personal tier) on the source record's **current** date, so editing the source moves them. Money transactions, private or hidden sources and unopened letters are skipped. Inner Circle also corrects stale stored sort dates when it opens (`reconcileShared`).
- **Chapter boundaries.** Life chapters produce *Chapter began* and *Chapter ended* events through the `beginDay` and `endDay` indexes, keeping the chapter's date precision. Chapters still appear as day context.

The 37-event fixture is unchanged. See [Connected Discovery](CONNECTED_DISCOVERY.md#historical-corrections).

## Phase 6D additions

- Daily figures take their names and definitions from the [metric catalogue](ATLAS_EVIDENCE_LAYER.md#metric-catalogue). Each carries its reference, such as `library.pages@1`.
- `project` accepts `evidence: { health }`. The evidence builder uses it so that health values are not read unless the owner granted them.
