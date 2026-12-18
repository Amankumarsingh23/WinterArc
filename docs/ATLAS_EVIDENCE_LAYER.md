# Atlas Evidence Layer (Phase 6D)

> Atlas calculates. AI interprets. You decide.

The evidence layer is the fourth and last part of Connected Atlas. It gives every figure in Atlas one definition, shows the records behind it, and prepares bounded reports that the owner can read, compare, print or copy. It contains no AI, sends nothing and stores nothing: reports exist only while they are on screen.

Schema v22 is unchanged. 6D was built with ZIP v20. Release 8 raises the backup format to ZIP v21; see the [migration plan](MIGRATION_PLAN.md#release-8--connected-atlas). The packet format is described in [Evidence Contract](EVIDENCE_CONTRACT.md).

## Parts

| File in `src/modules/evidence/` | Does |
|---|---|
| `catalogue.ts` | The 94 metric definitions. Data only. |
| `scopes.ts` | Privacy scopes, what each may read, and the check on outgoing text. |
| `figures.ts`, `values.ts` | Calls the authoritative calculations. `values.ts` holds calculators for figures the newspaper does not report. |
| `packet.ts`, `contract.ts` | Builds one Evidence Packet from one request. |
| `drill.ts` | The canonical records behind a figure, 20 at a time. |
| `compare.ts` | Two packets side by side. |
| `selection.ts` | Excerpts and photograph references, added one at a time. |
| `export.ts` | JSON, Markdown, short report and the AI prompt. |
| `presets.ts` | Starting points for the desk, and what each world does not report. |
| `ResearchDesk.tsx`, `Report.tsx`, `ComparePage.tsx`, `CataloguePage.tsx`, `ExportReview.tsx`, `Charts.tsx` | The Research Desk, loaded only on its route. |

`src/modules/press/connected.ts` holds the records behind the two new newspaper departments.

## The Research Desk

Open it from Atlas Home, the command palette or `/atlas/research`. An address may carry a preset and dates (`?preset=annual`, `?from=…&to=…`). It can never carry a privacy scope or a sensitive world.

- **Report.** Choose a preset, a period, who it is for, worlds and events. The report shows figures, charts, events, what is missing, connections and published newspapers. Any figure opens the records behind it, with links to them.
- **Compare.** Two periods: the one before, a year earlier, arcs, life chapters or any dates.
- **Definitions.** Every metric, what dates it, what missing data means, and what each world does not report.

Nine presets (weekly reflection, monthly review, annual retrospective, intellectual growth, reading and culture, professional development, creative life, newspaper evidence, custom) only fill in the form. They share one packet builder.

Charts show the events over time, the events by world, and recorded minutes by world on one shared scale. Each has its numbers as text or a table. There is no score of any kind.

## Audit and coverage matrix

What was found in existing reporting, and what evidence now does with it.

| World | Metrics | Privacy | Overlaps, cost or inconsistency found | Not reliably calculable, or left out |
|---|---|---|---|---|
| Library | 5 | standard | Sessions, pages and completed books were already separate. Sessions without a page count stay missing. | Goal milestones (derived, no date), ownership, ratings |
| Cinema | 18 | standard | Screenings, unique titles, recorded episodes and typed-in episode counts are four figures and stay so. | Ratings as figures; film reviews (no date) |
| Workshop | 10 | standard | **Read every attempt for any period** to find first solves. Now bounded. Contests fell on the UTC day, now the local day. Legacy problem counts are separate metrics and never added to identified solves. | Current roadmap and pattern status |
| Skills | 9 | standard | Sessions, studied concepts and mastery changes are separate. Old `learning` rows without a kind are self-assessments, not sessions. | Current level, revision schedule |
| Second Brain | 3 | personal | Notes are dated by the local day of writing. | Edits, tags; the text of decisions |
| Memory Lane | 2 | standard | Photographs and photographed days are different figures. | Hidden photographs and albums, entirely |
| Vitality | 8 | standard and sensitive | Draft workouts are not workouts. Sleep average needs a stated number of nights. | Meals, wellbeing and measurements as figures; any medical reading |
| Journal | 1 | personal | Counted only here, not again under Arcs. | Mood, text (text can be an excerpt on this device) |
| Arcs | 4 | standard | Reading, practice and learning inside an arc count in their own worlds. The Arc Hall reads the same records and is not a second source. Only milestones marked for the newspaper count. | Arc snapshots and goals |
| Time Capsule | 3 | personal | Letters written, opened and interviews. | Titles, recipients and conditions of sealed letters; predictions (no outcome date) |
| Life in Chapters | 3 | standard | A milestone known only to a year counts only in a period that covers that year. | Places, objects |
| Before 30 | 1 | standard | Only dreams marked fulfilled, with a date. | Open dreams, targets, ages |
| Explorer | 3 | standard | Planned journeys are not travel. | Plans, companions, coordinates |
| Playground | 3 | standard | A completed project needs an end date. | Current status |
| MoneyOS | 5 | sensitive | Uses MoneyOS totals as they are, one per currency. Transfers and investment purchases are not spending. **The printable Chronicle ignored financial years.** Fixed. | Accounts, balances, payees, categories, notes |
| Career | 3 | personal | Had no reporting. Counts only. | Employers, applications, reviews, compensation, outcomes |
| Inner Circle | 5 | personal | Had no newspaper department. | Private and hidden people; any measure of a relationship |
| Life Admin | 6 | personal | Had no newspaper department. Completed work only. | Documents, identifiers, locations, costs, emergency details, open matters |
| Personal calendar | 1 | personal | Plans and completions are separate. Occasions are labelled as such. | Titles, descriptions |
| Atlas Press | 1 | standard | Figures in published newspapers are quoted as printed. | Drafts |

Not supported in evidence: filtering a report by arc. Compare an arc's dates instead.

## Correctness rules

- **Nothing is turned into zero.** A measurement is `recorded`, `partial` (some records lack it), `unmeasured` (none has it) or `none` (no records).
- **Percentages** appear only between equally long periods, when both are complete and the first has at least 5. Otherwise the report says why there is none. Calendar months and years count as equal.
- **Periods of different length** also get a rate per 7 or 30 days, except for money and for counts of different things (such as unique titles), which do not grow evenly with time.
- **Currencies** are never added together or converted.
- **Dates** keep their precision. A month-only record is never placed on a day.
- **Periods that are not over** are counted up to today, and say so.
- No report states a cause, or judges health, personality, relationships, ability or productivity.

## Newspapers and the Day Machine

The newspaper, the Day Machine and the desk use the same catalogue names and the same calculations. Tests compare all three.

**People & Relationships** reports shared moments, celebrations, shared experiences, gratitude and family heritage. **Practical Life** reports cases resolved, transitions, checklists, maintenance, appointments attended and tasks done. For both:

- Neither is in any edition until the owner includes it. Excluding it again discards what was prepared.
- Names and stories start unselected. Only ticked ones are printed.
- A record that names a private, hidden, archived or missing person is left out entirely, count included. Occasions follow memorial settings.
- Life Admin items carry general titles, such as *Document application resolved*, except for a checklist or transition, which keeps the title its owner gave it once ticked.
- The shareable view shows none of these names or titles.
- Appointments and tasks are described as routine obligations, not achievements.

Published papers are frozen. Refreshing a draft never touches them. **Builds before 6D cannot read an edition that includes either department**, because they do not know its name.

## Dated events added

Case resolved, case update, transition or checklist completed, maintenance completed, practical task completed, hobby journal entry, creative milestone, gratitude, heritage and early self-assessments now appear in the Day Machine under each world's existing privacy rules.

Still deferred: prediction outcomes and film reviews (no recorded date), reading-goal milestones (derived), concept creation, and celebrated occasions as separate events (the occasion is already there).

## Verification

Fictional workspaces only. The owner's workspace was not opened.

**Unit and integration.** 263 tests in 31 files. `evidence.test.ts` has 27, on a June 2031 fixture whose figures were counted by hand. They cover every metric, agreement with Atlas Press and the Day Machine, drill-down, missing values, approximate dates, several currencies, unequal periods, each privacy scope, hidden photographs, sealed letters, truncation, frozen newspapers, both departments, restore from a full backup and the separate demo workspace.

**Browser.** `evidence.spec.ts` has 6 tests: report, drill-down and navigation with the database unchanged; the AI export reviewed, copied and saved, with no network request leaving the device; comparison; phone, keyboard and offline use; a lost inbox note; and both departments included, published, shared and printed.

**These are the results of 6D itself.** The final results for the whole release are in [Release 8](RELEASE_8.md#verification).

**Complete browser suite.** Run serially three times, with the upgrade rehearsal, the older-build check and the 365-photograph backup test switched on. The five opt-in benchmarks are skipped in a normal run; the two for the evidence layer were run separately. No run was free of failures, and each failure was followed up:

| Run | Build | Passed | Skipped | Failed |
|---|---|---|---|---|
| 1 | `b1861a8` | 120 | 6 | 1 |
| 2 | `0f0c017` | 121 | 5 | 1 |
| 3 | `2ee4f82` | 122 | 5 | 1 |

1. The upgrade rehearsal did not know a v22 starting point. The test was extended, and passed in runs 2 and 3.
2. A real fault in Connected Discovery since 6B: a filter changed straight after **Clear filters** brought the old filter back, because each change started from the filters last drawn. Discovery and the Connection Map now start from the address. A new test forces the timing; it failed before the fix and passes after it.
3. The 1,000-book Library page missed a five-second limit while other work was running on this laptop and the test's own fourfold slowdown was on. It passed in runs 1 and 2. Run again three times each, in turn with 6C, it passed all six times: the page took a median of 3.5 s here and 3.7 s in 6C.

The offline tests of the older worlds are part of these runs and use the corrected helper from 6C. All passed.

**Print.** The A4 newspaper with both departments was rendered to PDF and its page inspected. Other paper sizes were not inspected for these departments.

Screenshots: `docs/atlas/evidence/`. `EVIDENCE_ART=1` makes them again.

## Benchmarks

129,800 fictional records, 50,000 of them MoneyOS transactions. Medians of three, Chromium, production build. The two builds were measured in turn within one run, because this laptop was running at about a fifth of its full speed. Treat the times as slow-machine figures and the comparison as the result.

| | 6C `5232005` | 6D |
|---|---|---|
| Atlas Home startup | 442 ms | 442 ms |
| Workshop analytics, one month | 2,081 ms | 136 ms |
| Workshop analytics, lifetime | 2,062 ms | 2,292 ms |
| Newspaper refresh, one month | 4,227 ms | 495 ms |
| Initial JavaScript, raw | 423,527 B | 424,630 B (+0.26%) |
| Initial JavaScript, gzip | 137,998 B | 138,508 B (+0.37%) |

Lifetime analytics became about 11% slower. It still has to read every attempt, so bounding the period does not help there.

| Research Desk | Time |
|---|---|
| Open | 483 ms |
| Report, one day: first / again | 95 / 158 ms |
| Report, one month: first / again | 392 / 514 ms |
| Report, one year: first / again | 3.0 / 3.1 s |
| Report, lifetime: first / again | 9.8 / 10.0 s |
| Report, lifetime, every world with MoneyOS (one run) | 16.5 s |
| Leave one event out of a lifetime report | 0.2 s |
| Records behind a lifetime figure (15,000 sessions) | 1.1 s |
| Compare two years, four worlds | 5.4 s |
| Export JSON / Markdown | 75 / 16 ms |
| Memory after the largest report | 109 MB |

When the laptop ran at full speed, a year took 1.0 s and a lifetime 3.4 s. Most of that time is spent waiting for IndexedDB, and the page stays responsive. "Again" is not faster because **Gather evidence** always reads the records afresh. Raw results: `docs/atlas/evidence/benchmark-*.json`.

## Known limits

- **The automated check on outgoing text is an aid, not a guarantee of redaction.** In a note that is otherwise eligible, it cannot reliably recognise every name, nickname, secret or piece of confidential information. A person who is not in Inner Circle, a nickname, a description of someone, a misspelling, or a confidential fact in ordinary words all pass it. Excerpts are never added on their own: the owner picks each one, and must read the complete text before copying or saving it.
- Very long periods take seconds on a slow machine.
- Workshop's *Current roadmap* and similar present-day states are not in any report.
- The quick-change fault found in Discovery was then checked on every screen that keeps filters in the address. Setters that keep the other filters now start from `liveParams()` (`src/core/live-params.ts`); `e2e/quick-filters.spec.ts` covers seven of these screens. Buttons that step from the drawn page (Next day, year arrows, pagers) can still count two very quick presses as one. This is accepted. It concerns the address only: no saved record is involved. Saved records have their own, separate protection, described in [Release 8](RELEASE_8.md#saved-records-and-two-tabs).
- A finished report is not saved. Copy or save it to keep it.
- See also [which builds can share a workspace](MIGRATION_PLAN.md#which-builds-can-share-a-workspace).

## Metric catalogue

A version changes whenever the same records could give a different value.

### Library (5)

Date: the session’s reading date; the book’s completion date. Source: `reading`, `books`. Calculated by `press/reporting.ts collect → literary`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `library.pages@1` | Pages read | pages | sum | standard | `pages` |
| `library.sessions@1` | Reading sessions | sessions | count | standard | `reads` |
| `library.minutes@1` | Recorded reading minutes | minutes | sum | standard | `reading-time` |
| `library.chapters@1` | Distinct linked chapter records | chapters | distinct | standard | `chapters` |
| `library.books-completed@1` | Books completed | books | count | standard | `books` |

### Cinema (18)

Date: the screening date. Source: `watch`, `media`. Calculated by `press/reporting.ts collect → cinema`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `cinema.titles@1` | Unique screened titles | titles | distinct | standard | `titles` |
| `cinema.screenings@1` | Screenings | sessions | count | standard | `screenings` |
| `cinema.films-completed@1` | Films completed | titles | distinct | standard | `films` |
| `cinema.series-completed@1` | Series completed | titles | distinct | standard | `series` |
| `cinema.films@1` | Films watched | titles | distinct | standard | `films-watched` |
| `cinema.series@1` | Series watched | titles | distinct | standard | `series-watched` |
| `cinema.videos@1` | YouTube videos watched | titles | distinct | standard | `videos-watched` |
| `cinema.videos-completed@1` | YouTube videos completed | titles | distinct | standard | `videos-completed` |
| `cinema.video-sessions@1` | YouTube viewing sessions | sessions | count | standard | `video-viewings` |
| `cinema.other@1` | Other media watched | titles | distinct | standard | `other-watched` |
| `cinema.other-completed@1` | Other media completed | titles | distinct | standard | `other-completed` |
| `cinema.cycles@1` | Completion cycles | sessions | count | standard | `cycles` |
| `cinema.seasons@1` | Season completion sessions | sessions | count | standard | `seasons` |
| `cinema.episodes@1` | Identified episodes | episodes | distinct | standard | `episodes` |
| `cinema.episode-counts@1` | Count-only episodes | episodes | sum | standard | `episode-counts` |
| `cinema.partials@1` | Partial screenings | sessions | count | standard | `partials` |
| `cinema.rewatches@1` | Rewatch screenings | sessions | count | standard | `rewatches` |
| `cinema.minutes@1` | Recorded viewing minutes | minutes | sum | standard | `watch-time` |

### Workshop (10)

Date: the attempt date; a contest on its local day; the winter arc day. Source: `attempts`, `problems`, `practiceContests`, `dsa`. Calculated by `core/phase-two-reporting.ts practiceReport`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `workshop.solves@1` | Unique identified solves | problems | distinct | standard | `solves` |
| `workshop.new-solves@1` | Newly solved problems | problems | count | standard | `new-solves` |
| `workshop.attempts@1` | Identified attempts | attempts | count | standard | `attempts` |
| `workshop.resolves@1` | Re-solves | attempts | count | standard | `resolves` |
| `workshop.upsolves@1` | Upsolves | attempts | count | standard | `upsolves` |
| `workshop.minutes@1` | Recorded practice minutes | minutes | sum | standard | `practice-time` |
| `workshop.contests@1` | Contest participations | contests | count | standard | `contests` |
| `workshop.revisions@1` | Revision attempts | attempts | count | standard | `revision` |
| `workshop.legacy-count@1` | Legacy aggregate problems | problems | sum | standard | `legacy` |
| `workshop.legacy-named@1` | Legacy named entries | entries | count | standard | `named-legacy` |

### Skills (9)

Date: the session, review or evidence date. Source: `learning`, `skills`. Calculated by `press/reporting.ts collect → intellectual`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `skills.concepts-created@1` | Concepts created | concepts | count | standard | `concepts-created` |
| `skills.concepts@1` | Concepts studied | concepts | distinct | standard | `concepts-studied` |
| `skills.domains@1` | Domains represented | domains | distinct | standard | `domains` |
| `skills.mastery@1` | Mastery updates | changes | count | standard | `mastery` |
| `skills.sessions@1` | Learning sessions | sessions | count | standard | `study` |
| `skills.minutes@1` | Recorded learning minutes | minutes | sum | standard | `study-time` |
| `skills.reviews@1` | Reviews recorded | reviews | count | standard | `reviews` |
| `skills.evidence@1` | New evidence items | items | count | standard | `evidence` |
| `skills.expeditions@1` | Expeditions with sessions | expeditions | distinct | standard | `expeditions` |

### Vitality (8)

Date: the activity date; the measurement date. Source: `vitalityEntries`, `weight`. Calculated by `press/reporting.ts collect → vitality`, `evidence/values.ts health`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `vitality.workouts@1` | Workouts | sessions | count | standard | `workouts` |
| `vitality.sports@1` | Sports sessions | sessions | count | standard | `sports` |
| `vitality.minutes@1` | Recorded activity minutes | minutes | sum | standard | `activity-time` |
| `vitality.sleep-nights@1` | Nights of sleep recorded | days | count | sensitive | – |
| `vitality.sleep-average@1` | Average recorded sleep | hours | average | sensitive | – |
| `vitality.water@1` | Hydration recorded | ml | sum | sensitive | – |
| `vitality.weight-count@1` | Weight measurements | records | count | sensitive | – |
| `vitality.weight-latest@1` | Latest recorded weight | kg | latest | sensitive | – |

### Memory Lane (2)

Date: the photograph’s date. Source: `memories`. Calculated by `press/reporting.ts collect → photographs`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `memories.photos@1` | Eligible photographs | photographs | count | standard | `photos` |
| `memories.days@1` | Days photographed | days | distinct | standard | `photo-days` |

### Arcs (4)

Date: the arc’s start, end or milestone date; the activity date. Source: `arcs`, `activities`. Calculated by `core/phase-two-reporting.ts editorialSummary`, `evidence/values.ts arcs`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `arcs.started@1` | Arcs started | arcs | count | standard | `arcs-start` |
| `arcs.completed@1` | Arcs completed | arcs | count | standard | `arcs-close` |
| `arcs.milestones@1` | Selected arc milestones | milestones | count | standard | `milestones` |
| `arcs.activities@1` | Activity records | records | count | standard | – |

### Journal (1)

Date: the entry date. Source: `journal`. Calculated by `core/phase-two-reporting.ts editorialSummary`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `journal.entries@1` | Journal entries | entries | count | personal | `journal` |

### Second Brain (3)

Date: the local day the entry was captured. Source: `brainEntries`. Calculated by `press/reporting.ts collect → ideas`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `brain.notes@1` | Notes and fragments captured | entries | count | personal | `brain-notes` |
| `brain.ideas@1` | Ideas captured | entries | count | personal | `brain-ideas` |
| `brain.decisions@1` | Decisions recorded | entries | count | personal | `brain-decisions` |

### Life in Chapters (3)

Date: the entry’s own date, exact or approximate. Source: `lifeEntries`. Calculated by `press/reporting.ts collect → life`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `life.milestones@1` | Life milestones recorded | milestones | count | standard | `life-milestones` |
| `life.chapters-begun@1` | Life chapters begun | chapters | count | standard | `life-chapters-start` |
| `life.chapters-completed@1` | Life chapters completed | chapters | count | standard | `life-chapters-end` |

### Time Capsule (3)

Date: the local day the letter was written or opened; the interview date. Source: `envelopes`, `interviews`. Calculated by `press/reporting.ts collect → letters`, `evidence/values.ts interviews`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `capsule.written@1` | Letters written | letters | count | personal | `letter-written` |
| `capsule.opened@1` | Letters opened | letters | count | personal | `letter-opened` |
| `capsule.interviews@1` | Interviews with yourself | entries | count | personal | – |

### Playground (3)

Date: the session date; the dated journal entry, or the project’s end. Source: `hobbySessions`, `creativeProjects`, `hobbies`, `experiments`. Calculated by `press/reporting.ts collect → creativity`, `evidence/values.ts creative`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `playground.sessions@1` | Hobby sessions | sessions | count | standard | `creative-sessions` |
| `playground.milestones@1` | Creative milestones | milestones | count | standard | – |
| `playground.completed@1` | Creative projects completed | items | count | standard | – |

### MoneyOS (5)

Date: the transaction date. Source: `moneyTransactions`, `moneyCategories`, `moneyAccounts`. Calculated by `press/reporting.ts collect → money`, `money/analysis.ts summarize, summarizeDays`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `money.records@1` | Financial records kept | records | count | sensitive | `money-records` |
| `money.budgets@1` | Monthly plans made | plans | count | sensitive | `money-budgets` |
| `money.income@1` | Income | money | sum | sensitive | – |
| `money.spending@1` | Spending | money | sum | sensitive | – |
| `money.invested@1` | Added to investments | money | sum | sensitive | – |

### Explorer (3)

Date: the days of a completed journey. Source: `journeys`. Calculated by `press/reporting.ts collect → travel`, `evidence/values.ts travel`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `explorer.days@1` | Documented travel days | days | distinct | standard | `travel-days` |
| `explorer.journeys@1` | Journeys with documented days | journeys | distinct | standard | – |
| `explorer.places@1` | Places visited | places | distinct | standard | – |

### Before 30 (1)

Date: the fulfilment date. Source: `dreams`. Calculated by `press/reporting.ts collect → dreams`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `dreams.fulfilled@1` | Dreams fulfilled | dreams | count | standard | `dreams-fulfilled` |

### Inner Circle (5)

Date: the recorded date of the moment, occasion or shared record. Source: `circleMoments`, `circleOccasions`, `circleShared`, `circleGratitude`, `circleHeritage`. Calculated by `press/reporting.ts collect → people`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `circle.moments@1` | Shared moments recorded | moments | count | personal | `people-moments` |
| `circle.celebrations@1` | Occasions celebrated | occasions | count | personal | `people-celebrations` |
| `circle.shared@1` | Shared experiences | items | distinct | personal | `people-shared` |
| `circle.gratitude@1` | Gratitude entries | entries | count | personal | `people-gratitude` |
| `circle.heritage@1` | Family heritage recorded | records | count | personal | `people-heritage` |

### Life Admin (6)

Date: the date the work was finished. Source: `adminCases`, `adminRuns`, `adminService`, `adminAppointments`, `adminInbox`. Calculated by `press/reporting.ts collect → practical`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `admin.cases@1` | Cases resolved | cases | count | personal | `practical-cases` |
| `admin.transitions@1` | Life transitions completed | checklists | count | personal | `practical-transitions` |
| `admin.checklists@1` | Checklists completed | checklists | count | personal | `practical-checklists` |
| `admin.maintenance@1` | Maintenance and repairs done | jobs | count | personal | `practical-service` |
| `admin.appointments@1` | Appointments attended | appointments | count | personal | `practical-appointments` |
| `admin.tasks@1` | Practical tasks done | tasks | count | personal | `practical-tasks` |

### Career (3)

Date: the recorded professional date. Source: `careerAchievements`, `careerCredentials`, `careerProjects`. Calculated by `evidence/values.ts career`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `career.achievements@1` | Professional achievements | items | count | personal | – |
| `career.credentials@1` | Credentials earned | items | count | personal | – |
| `career.projects@1` | Professional projects completed | items | count | personal | – |

### Atlas Press (1)

Date: the local day of publication. Source: `pressEditions`. Calculated by `evidence/values.ts editions`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `press.published@1` | Newspapers published | editions | count | standard | – |

### Personal calendar (1)

Date: the day the event was completed. Source: `calendarEvents`. Calculated by `evidence/values.ts calendar`.

| Metric | Name | Unit | Aggregation | Privacy | Newspaper key |
|---|---|---|---|---|---|
| `calendar.completed@1` | Calendar events completed | events | count | personal | – |

