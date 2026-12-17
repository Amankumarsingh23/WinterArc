# Career Chronicle (Phase 5B)

*The story of your professional life.* A private professional archive at `#/atlas/career`: history, achievements, portfolio, credentials, goals, opportunities, decisions, reviews, résumés and interview stories. It serves students, employees, independents, people between roles and retirees, and treats career breaks, changes of course and unsuccessful applications as ordinary parts of the record.

Branch `atlas-career-chronicle`, built on the accepted MoneyOS checkpoint `5e4a275`. Development schema **v20**, backup **ZIP v18**. Not deployed, not merged into `main`.

## Data ownership

Career Chronicle owns eleven typed stores. Everything else is referenced by canonical ID and never copied.

| Store | Holds | References |
|---|---|---|
| `careerExperiences` | Employment, internships, education, research, freelance, entrepreneurship, volunteering, student leadership, independent work, career breaks, other. Append-only **role periods** (title, team, change: started / promotion / lateral move / responsibility change / return), approximate dates, current flag, shareable summary, private reflection. | MoneyOS compensation, Life in Chapters, photographs, arcs, Second Brain, skills |
| `careerAchievements` | The Brag Book. STAR, CAR or free-form; category; draft flag; Hall of Achievements kind; measured metrics (value, unit, context, measurement date, evidence); skills; tags; feedback; private reflection; derived search `terms`. | experience, project; skills, mastery evidence, Second Brain, Life in Chapters, Before 30, photographs, Algorithm Workshop, MoneyOS milestones |
| `careerProjects` | Portfolio Gallery. Individual vs collaborative, **my contribution** separate from **team outcome**, tools, challenges, outcomes, lessons, metrics, public links. | experience; Playground projects, skills, expeditions, photographs, Second Brain, Algorithm Workshop |
| `careerCredentials` | Planned, in progress, earned, expired, retired; issue and expiry dates; public verification URL; renewal plan; opt-in Calendar expiry. | — |
| `careerGoals` | Exploring, active, paused, achieved, changed course, set aside; milestones; revision history. | projects, achievements (evidence); skills, expeditions, mastery evidence, Before 30, arcs, Library |
| `careerOpportunities` | Applications and opportunities with customizable stages, follow-up, preparation, decision and rationale; historical flag. | MoneyOS compensation (offer), stories, projects |
| `careerDecisions` | Alternatives, weighted criteria (0–10) with non-negotiables, manual scores, uncertainties, risks, decision, reasoning, later reflection. The original criteria, weights and scores are **frozen** when the decision date is first saved. | Second Brain decision record, opportunities |
| `careerReviews` | Performance reviews and promotion portfolios: period, self-assessment, goals, development, feedback summary, commitments, evidence sections by competency, responsibility, technical impact, leadership or collaboration. | achievements, projects |
| `careerResumes` | Profiles: purpose, master flag, section order, selected experiences / achievements / projects / credentials, skills, per-source **presentation wording**. | all of the above |
| `careerStories` | Interview Story Bank: STAR / CAR, behavioural categories, competencies, concise and detailed versions, practice notes. Reads Situation–Result live from the linked achievement. | achievement, experience |
| `careerJournal` | Reflections, lessons, mistakes, leadership and communication observations, career questions, values, direction changes, professional events, and lightweight **Person** entries (relationship and role context only). `includeInExports` opts an entry into Wrapped and the autobiography. | experience; Second Brain, Life in Chapters, Time Capsule, photographs, Calendar, arcs |

Every store keeps `refs`, `archived` and a bounded `history` (30 revisions, each a JSON snapshot of the prior version). Saves are optimistic: a save against a version changed in another tab is refused.

Deleting a Career record runs in a transaction scoped to Career stores only. Links from other Career records are **detached**, never cascaded, so a Career deletion cannot remove a MoneyOS, Skill Universe or any other world's record (tested).

## MoneyOS

MoneyOS remains the only source of compensation. An experience links MoneyOS compensation records; an opportunity links a MoneyOS record with status *Offer* or keeps a free-text **offer estimate (not income)**. The experience page shows linked packages only on request, read live, with their status (offered / accepted, not yet received / current / past) and the number of posted salary transactions in the ledger carrying that `compensationId`. Career Chronicle creates no transactions, totals or salary history of its own. Résumés, portfolios and other documents never include compensation. The Hall's *First salary* exhibit reads MoneyOS's own journal entry and shows its title and date only.

## Cross-world integration

- **Second Brain and Life in Chapters** can now reference `careerExperiences`, `careerAchievements` and `careerProjects` (added to `brainTargets`, which Life inherits). Labels resolve live.
- **Life Calendar / Day Machine** project Career dates with generic labels only (*Career follow-up*, *Interview stage*, *Credential renewal*, *Performance review*, *Promotion discussion*, *Professional achievement*, *Professional first*, *Role began*, *Promotion*, *Professional event*). Approximate dates are not projected, historical or closed opportunities are not projected, credentials only when opted in, drafts never. Career is excluded from resurfacing.
- **Hall of Achievements** references MoneyOS *First salary* entries and fulfilled Before 30 dreams linked from achievements instead of duplicating them.
- **Skill Universe, Playground, Time Capsule, Memory Lane, Arc Hall, Algorithm Workshop, Library, MoneyOS** are linked through the per-record *Connected across Atlas* picker. Skill names typed on achievements are labels; the canonical link is the `skills` reference.
- **Commands**: capture an achievement, Brag Book, Résumé Studio, Professional Chronicle, track an opportunity, Professional Time Machine. Launcher, favourites, visibility and resume navigation (print routes excluded) are registered.
- **Atlas Home** shows nothing from Career Chronicle beyond the launcher tile. Global search lists commands only, never records.
- **The Aman Times**: no Career department in this phase. Published snapshots are untouched.

## Rooms

Study (landing) · Chronicle · Brag Book · Portfolio · Hall · Experiences · Credentials · Goals · Opportunities · Decision Observatory · Reviews & promotion · Résumé Studio · Story Bank · Journal & people · Career Wrapped · Professional Time Machine · Print.

Print documents (`#/atlas/career/print/…`): résumé, self-review / promotion portfolio, Brag Book (date range), Professional Autobiography, My First Job, milestone postcard, Career Wrapped. Each offers A4 or Letter, browser print, Markdown and plain-text download. Brag Book and autobiography include private reflections only after an explicit checkbox; the others never do. Résumés are single-column selectable text; no applicant-tracking or hiring outcome is claimed.

*Letters to My Professional Self* use Time Capsule (link a letter from any Career record); there is no separate correspondence system.

## Design

Two directions plus Compact, chosen per device in the header:

| Direction | Composition |
|---|---|
| **The Career Study** (default) | Warm ivory, walnut rule beside the title, quick capture as a wood-toned band, then a grid of editorial cards: active roles, recent achievements, goals, next 90 days, active projects, reflections, credentials. |
| **The Professional Archive** | Cool grey gallery, a navy museum plaque, a directory of *wings* (one per collection), a horizontal chronicle strip of recent moments, uppercase catalogue cards, capture at the end. |
| **Compact** | Capture first, then the current chapter, recent achievements, the next 90 days and goals in one dense column; list rows become single lines. |

The Study is the default because capture and the next 90 days are visible without scrolling on desktop and mobile; the Archive reads better for browsing and is retained. Palette: deep navy, warm ivory, muted bronze, walnut, forest, charcoal. Serif headings, no animation, visible focus rings, reduced-motion respected. Form hints are `aria-describedby`, so field names are their labels alone.

Screenshots (1280 and 390 px) are in [`atlas/career/`](atlas/career/): `study-home`, `archive-home`, `compact-home`, `*-brag`, every room, and the print outputs `print-resume.png`, `print-promotion.png`, `print-autobiography.png`.

## Data Studio

Five datasets: `careerExperiences`, `careerProjects`, `careerAchievements`, `careerCredentials`, `careerOpportunities`, in CSV and versioned JSON, with field documentation, templates and the Copy AI Prompt generated from the schema. `experienceId` and `projectId` must resolve. Matching titles (with date and experience) are only **possible duplicates** that start on Skip. Commit and undo use the existing transactional journal. `reflection`, `feedback`, `offerEstimate` and `rationale` are private fields. Not importable: goals, decisions, reviews, résumés, stories, journal, cross-world `refs`, metric evidence files. No AI service or résumé parser is used; a master résumé is imported by preparing rows yourself.

## Privacy

This is a private personal application, not an enterprise system. Every editor carries a warning against storing proprietary code, internal data, client information, confidential financials, restricted research, credentials, security-sensitive architecture, non-public employer documents or anything prohibited by an employment agreement. Browser storage is unencrypted. Private fields are marked and styled. There are no integrations with employer systems, email, repositories or chat. All tests use fictional organizations and people.

## Verification (final candidate)

Results are for the committed candidate; see the commit message for the hash.

| Check | Result |
|---|---|
| TypeScript (`tsc -b`) | Passed |
| ESLint (whole project) | Passed |
| Unit and integration (`--no-file-parallelism`) | **123 / 123** (110 prior + 13 Career) |
| Complete serial Chromium suite | **91 passed, 2 skipped** (see [Final regression](#final-regression)) |
| Upgrade rehearsal from production Release 6 (`a637b25`, v18) | Passed |
| Upgrade rehearsal from accepted MoneyOS (`5e4a275`, v19) | Passed |
| Populated v19 MoneyOS workspace → v20 (balances, rollups, compensation link, recurring link, goal allocation) | Passed (unit) |
| Production Pages build | Passed |

Career unit tests: promotions and overlapping roles with approximate dates and the Time Machine; stale-save refusal and non-cascading deletion; draft capture, indexed search and pagination; goal lifecycle; weighted decisions and frozen assumptions; Calendar and Day Machine privacy; résumé composition without private data; review portfolio by reference; MoneyOS offered vs received; Second Brain references; Data Studio duplicate handling and undo; ZIP v18 round trip and pre-Career archives; v19→v20 migration.

Career Chromium tests: capture → enrich → reload → archive → delete, offline; experiences with promotion, overlap, invalid range, chronicle filters, Time Machine, Day Machine privacy; résumé, story, decision matrix, promotion portfolio, autobiography and Brag Book print outputs (with PDF generation); demo isolation, Home privacy and ZIP restore into a fresh profile; all three directions and every room at 1280 and 390 px with overflow and page-error checks; the large-archive benchmark.

### Performance

Fictional archive of **19,901 records**: 10,000 achievements, 3,000 projects, 3,000 opportunities, 3,000 journal entries, 600 credentials, 300 experiences. Milliseconds, Chromium, this machine; timings varied up to 3× between runs under background load, so two representative runs are shown.

| Measure | Run A | Run B |
|---|---|---|
| Study (reload) | 446 | 606 |
| Brag Book first page | 441 | 425 |
| Older page | 127 | 160 |
| Search, selective term | 1524 → **83** after fix | 83 |
| Search, broad term | 92 | 76 |
| Category filter | 75 | 122 |
| Chronicle (60 moments) | 1426 | 2559 |
| Hall | 1453 | 2245 |
| Projects / opportunities lists | 65 / 79 | 243 / 215 |
| Wrapped | 467 | 737 |
| Time Machine | 545 | 930 |
| Brag Book print, one month | 933 | 615 |
| Autobiography print | 94 | 198 |
| Quick capture (navigate + save) | 1506 | 2539 |

Atlas Home against the accepted MoneyOS build, both served locally, alternating six cold loads: median **656 ms** vs **643 ms** baseline (within noise). Initial JavaScript and CSS referenced by `index.html`: **88.48 KiB** gzip vs **88.28 KiB** (+0.2 KiB, the launcher entry and commands). Career code is entirely lazy: shell 3.4 KiB, records 10.4 KiB, views 5.0 KiB, print 4.2 KiB gzip.

## Defects found and corrected during this phase

1. The branch was cut from `72014fc` with the MoneyOS audit copied in as uncommitted edits and two stale MoneyOS documents. Rebased onto `5e4a275`; documents restored.
2. The first slice stored every collection in one untyped `career` table with free-text details. Replaced (before any release) by eleven typed stores, so Data Studio, metrics, stages and weighted decisions have real fields.
3. Data Studio's journal silently skipped writes for datasets it had no case for: Career imports reported success and stored nothing. Fixed and covered by tests.
4. After the first save of a new record, a stale live-query result remounted a blank editor under the new ID. Results now carry the ID they were read for.
5. The credentials list ordered by an unindexed field and crashed. Index added.
6. A boolean compound index for drafts could never match (IndexedDB cannot index booleans). Drafts are now a reserved term in the multi-entry term index, making the draft count indexed.
7. Textareas overflowed at 390 px. Sizing fixed; the screenshot test fails on any overflow.
8. Hint text inside labels polluted accessible names. Hints are now described-by.
9. Brag Book search drove the index with the first word; a common word scanned everything (≈2 s). The rarest word now drives the index (83 ms).
10. The route lookup used `in`, which matched inherited names such as `constructor`. Uses an own-property check.
11. Four existing Chromium specs (Second Brain, Life, Press, Smart Import) asserted the v19 IndexedDB version `190`; updated to `200`.
12. Two MoneyOS Chromium tests (budget edit, Chronicle letter edit) reloaded immediately after clicking Save, racing the asynchronous write. The budget test failed identically against the accepted `5e4a275` build, so this was pre-existing and not caused by Career. The application was correct (the value persisted once the save finished); the tests now wait for the saved view before reloading. No MoneyOS source changed.

## Final regression

Final candidate, serial Chromium (`--workers=1`), production Pages build served on port 4195:

- First complete run: 85 passed, 2 skipped, 6 failed. The failures were the four stale `190` assertions and the budget race (defects 11 and 12).
- After those fixes: 90 passed, 2 skipped, 1 failed (the Chronicle letter race, defect 12, which is intermittent).
- After fixing that test: `money-workflows.spec.ts` passed 11 / 11 in three consecutive runs, and the final complete run gave **91 passed, 2 skipped, 0 failed**.
- The two skipped tests are the existing opt-in tests, unchanged from MoneyOS.
- Unit and integration tests: 123 / 123. TypeScript and ESLint are clean.

## Known limitations and deferred work

- **Deferred**: The Aman Times Career department; Day Machine professional activity beyond generic dated events; photographs printed inside the autobiography (photos are linked, not embedded); Data Studio for goals, decisions, reviews, résumés, stories and journal; a dedicated salary-history view inside Career (MoneyOS Salary Journey is linked instead); creating a Second Brain decision from the Observatory (it links an existing one); Inner Circle and Life Admin integration (Person entries and stable IDs are the boundary).
- Chronicle and Hall take about 1.5–2.5 s at 20,000 records because they read all experiences, projects and exhibits before rendering; pagination exists only in the chronicle view's rendering. Acceptable for now; revisit with an indexed moment table if archives grow further.
- Skills on achievements and projects are free-text labels; canonical Skill Universe links are explicit references.
- Integrity between Career records is advisory: restores accept links to missing records and show them as unavailable rather than refusing the archive.
- ZIP v18 cannot be imported by Release 6 or the MoneyOS build (they report it as unsupported).

Carried forward from MoneyOS: rerun the complete regression before Release 7, address significant privacy or financial-correctness concerns, and keep the printable balance sheet in the backlog.
