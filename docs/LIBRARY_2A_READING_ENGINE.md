# Lifetime Library 2A | Reading Engine plan

Development checkpoint, 22 December 2026. Stages 2A.1 through 2A.6 are implemented on atlas-library-engine. Earlier checkpoints below describe the state when each stage landed.

## Stage 2A.1 | Implemented

Start from the featured book or any book detail. The timer strip follows Library navigation. Capture thought opens the existing Commonplace editor. Its saved entries survive timer discard. Finish opens a review, and closing that dialog leaves the finished timer available. Save writes one canonical session. Only the timer state survives a reload, not unsubmitted review or annotation fields.

Log reading on the featured book opens a shorter form for today outside any arc. Expand it to change the book, date, arc or progress mode. The full book and journal forms remain available. Pages read and bookmark movement are independent. Session history shows clock range, measured active time and pace. Analytics adds minutes per page. Stage 2A.2 adds the weekly time grid and book comparisons.

### Persistence and precision

The optional settings.readingTimer field is scoped to the workspace. Each transition updates preferences in a transaction using the timer ID and revision. No per-second writes or new Dexie stores. The final transaction checks the revision, validates the book and chapters, writes reading.timing and clears the draft. Ordinary captures keep their existing transaction scope. No database version change.

Times are Unix milliseconds with the original workspace time zone. Each closed interval covers active reading only. The session date uses the local start day. The clock continues during background time, sleep and closure unless paused. Backward jumps before the current interval block the action. Forward jumps and unattended time need review. Four or more active hours require explicit acknowledgement. Monotonic drift detection remains open.

The integer minutes field continues to serve older reports and goals. Library analytics uses exact intervals unless a different rounded minute count was saved. Corrections retain original measured intervals. Pace divides total eligible pages by total eligible hours. Missing page counts and zero time do not contribute. Date-only rows stay date-only.

Full ZIP backups containing timing data use version 25 to keep older readers from stripping fields. Untimed workspaces retain version 21. This branch does not import pending branch formats 22 through 24. Reconcile backup versions before integration with Life Wrapped. Data Studio historical reading templates remain unchanged and do not transfer clock intervals. Use full backups for exact recovery.

### Checks

Production Pages build, TypeScript, ESLint and 277 tests across 35 files passed. Initial tests exposed an extra settings table in ordinary Global Capture transactions and a test import ordering issue. Both were corrected. Fictional tests cover competing timer starts, stale writes, failed save rollback, duplicate saves, demo separation, backup restoration and duration corrections. Screenshots inspected at [1280 pixels](../output/timer-desktop.png) and [320 pixels](../output/timer-mobile.png). Narrow navigation was adjusted after review.

Full Atlas serial Chromium regression, the full baseline comparison up to 5000 books, physical-device suspension and later-phase workflows remain pending. No deployment, merge or personal browser access.

## Baseline and coexistence

Start from 7b12a15, matching origin/main and remote HEAD at inspection. Keep the illustrated WorldMural, ReadingLamp, typography, section styling, shelves, routes and shell. Capture at 733b2c0 contains pending Life Wrapped database work and local documentation and test edits. Its Library header lacks the mural wrapper. WinterArc at f5056ba has local Library, database, Winter Arc and reading plan changes. Both plan files already exist on main but differ bytewise. Check semantic differences before integrating anything. Authorship and remaining intentions are unconfirmed.

Use atlas-library-engine in LibraryEngine. Keep timing logic and views in Library files with small integration points. Recheck other branches before touching shared schemas and before integration. Coordinate any new store version with Life Wrapped. Never copy a whole older Library file over this release.

## First delivery | One reading session

The existing session editor, saveSession transaction, reading records, chapter links, optional minutes, position modes and pages-per-hour report are the foundation. The schema lacks explicit clock intervals. Extend it with optional timing details. Keep manual Quick Log available and all old IDs and dates intact.

1. Add Start reading beside the current book. Expand a compact strip in place with elapsed active time, pause, resume, capture and finish. Keep the mural still. Reuse Commonplace for explicitly saved thoughts, independent of timer discard.
2. Persist one draft per workspace with atomic ownership across tabs. Persist transitions immediately, checkpoint periodically and recover after closure. Use monotonic elapsed time while open and recorded instants plus local zone for history. Flag suspicious clock jumps and unconfirmed gaps for review. Never complete automatically.
3. Finish freezes the clock. Review start and end, breaks, active duration, actual pages, bookmark, chapters and optional note. Rereads count without advancing position. Allow corrections while retaining measured time separately. Save once with a stable ID and clear the draft atomically. Discard creates no session.
4. Show local date and time range, active minutes, pages and pace in session history. Include both dates overnight. Preserve manual entries as date-only unless the reader supplies times.

## Analytics | When and how I read

Reuse ReadingAnalytics period and arc filters. Add book and week selection. Keep the overview quiet with an expandable detail table and accessible labels.

- Weekly totals and change against the same elapsed portion of last week. Show active time, manual time separately, reading days, median session length and longest continuous stretch.
- Monday to Sunday grid by local hour, shaded by active minutes. Split intervals at hour and midnight boundaries and exclude pauses. Provide a narrow-screen day list. Optional 4 AM rollover changes Library grouping only.
- Pace trend by week and book. Divide total recorded pages by total eligible hours using only sessions with both values and positive duration. Show minutes per page when pages are positive. Use exact seconds for timers and keep legacy integer minutes compatible. Never double-count measured and corrected duration.
- Compare morning, afternoon, evening and night by session start for pace. Show sample size and label the grouping. Do not invent hourly page counts. Distinguish most time spent from fastest pace. Withhold rankings until at least three eligible sessions per compared group.
- Include date-only logs in applicable totals, never in clock charts. Show coverage. A 21:45 to 22:30 session paused 21:55 to 22:05 with 14 pages yields 35 active minutes, 24 pages/hour and hourly totals of 10 and 25 minutes.

## Subsequent increments

1. Canonical book, optional editions and journeys, lifecycle, completion reflections and chapter revision. Preserve ambiguous legacy history without inferred journeys.
2. Editable metadata preview after provider review, manual fallback, duplicate warnings and local covers. Queue, recommendations, ownership and lending.
3. Extend connected commands, discovery and privacy-safe relationships. Validate Data Studio round trips and undo before enabling new datasets. Keep historical newspaper snapshots immutable.

## Verification before acceptance

Use fictional profiles only. Compare baseline and candidate screenshots at 320 px and desktop, inspect keyboard focus and reduced motion. Exercise reload, competing tabs, offline recovery, discard, midnight, clock changes, duplicate saves, annotation, reread and manual edits. Verify backup and restore, demo separation, Winter Arc, Day Machine, Second Brain and Times totals. Run lint, types, tests, Pages build and serial Chromium workflows. Benchmark baseline and candidate with 100/1000, 1000/12000 and 5000/50000 books/sessions. Record actual results and screenshot paths here when implemented. No deployment or merge.

Keep later phases separate. 2B covers physical shelves and spreads, 2C deeper comparisons and forecasting, 2D knowledge connections and maps, 2E retrospectives and the Almanac.

## Stage 2A.1 browser results

All eight serial Chromium Library scenarios passed, including running and paused reloads offline, review recovery, capture, discard and quick reread. Single-run fictional stress checks recorded the following timings in milliseconds. These are candidate measurements only.

| Books | Sessions | Query | Room | Navigation | Search |
| --- | --- | --- | --- | --- | --- |
| 12 | 144 | 7 | 1334 | 957 | 77 |
| 100 | 1200 | 38 | 1491 | 209 | 70 |
| 1000 | 12000 | 406 | 2711 | 442 | 84 |

## Stage 2A.2 | Reading rhythm

Analytics now filters by canonical book, arc and period. This week compares Monday through today with the same weekdays last week, including the entire matching weekday last week. Custom dates can select a historical week. The filters select sessions by actual start date. Time of day uses the zone captured by the timer. No new records, migration or backup changes.

The grid sums active minutes for each local weekday and hour. It splits active intervals at hour boundaries, counts repeated daylight-saving hours and skips gaps. The optional 4 AM view moves early hours to the preceding weekday in this grid only. Changing filters resets this view. The peak is the first busiest hour in a tie. Select a filled cell or expand the text list for exact totals.

Manual logs with minutes contribute to overall duration, median session length, book pace and weekly pace. They never acquire invented hours. Timer duration corrections count in totals and pace by start time. Corrected sessions and sessions over seven active days are omitted from the hourly grid and longest uninterrupted interval. An unpaused interval describes the timer state, not a measurement of attention.

The pace lists show up to eight recent weeks with recorded time and the eight books with most recorded time. Each group uses total eligible pages divided by total eligible hours. Morning starts at 06:00, afternoon at 12:00, evening at 17:00 and night at 21:00. Start-time rankings require at least three eligible sessions in at least two groups and a unique winner. The full session belongs to its start group because page counts are recorded per session.

The first browser fixture incorrectly expected two hourly cells from a session entirely within one hour. The revised fictional session runs 19:30 to 20:15 with a ten-minute pause. Expected active minutes are 20 and 15. Browser filter tests use the accessible combobox names.

Verification passed for 281 unit and integration tests, TypeScript, lint, the Pages build and eight serial Library Chromium scenarios. The final punctuation fix was rebuilt and the offline timer-to-analytics workflow passed again. Inspected [desktop](../output/rhythm-desktop.png) and [mobile](../output/rhythm-mobile.png) views with fictional records. The full cross-world browser suite remains pending.

## Stage 2A.3 | Reading journeys and editions

Open a book and choose Start journey. First reading, Reread and Selective revisit each have their own initial bookmark, dated sessions, reading intention and optional arc. Manage journey allows pausing, setting aside with a reason, marking did not finish and resuming. Finish journey requires only a completion date, which defaults to today. A rating, reflection, takeaway and willingness to reread are optional.

One canonical book owns its editions and journeys as optional arrays with stable IDs. The original edition remains on the book. A separate edition can be reused and may include page count, language, translator, ISBN, publisher, publication date, format and locally processed cover. A journey without an edition ID uses the original edition. Edition metadata is entered when adding an edition. Editing existing edition metadata is not yet supported.

At most one journey per book can be reading. The timer retains the ID it started with. Save or discard it before changing the active journey. Library session forms and Commonplace entries default to the active journey. Global session capture uses its bookmark. Chapter records remain shared by the book, with completion derived from the relevant sessions. Use Library to log journey-specific sessions. Standalone Winter Arc logging continues to use unassigned history.

Existing sessions and notes remain unassigned unless explicitly linked in Library. No dates, completed journeys or historical editions are inferred. The original bookmark is calculated independently. Page totals include each session once. A first-reading completion updates the book completion. Rereads and selective revisits keep the previous book completion, rating and reflection intact. Analytics distinguishes dated journey completions and rereads from canonical books completed. Filters use the journey's own arc for journey counts and each session's own arc for activity.

Full ZIP backups containing editions or journeys use version 26. Workspaces without them retain the earlier format selection. There are no new Dexie stores or database versions. The restore validator checks journey and edition IDs, parent books, dates, page bounds, arc references and linked timers and Commonplace records. Data Studio templates do not round-trip these new relationships. Use a full workspace backup for that. Integration with pending Life Wrapped backup formats still needs review before release.

Fictional examples show [journey history](../output/journey-history.png), [completion](../output/journey-finish.png) and [mobile history](../output/journey-mobile.png).

Stage 2A.3 verification passed TypeScript, ESLint, 283 tests across 36 files, the Pages build and nine serial Chromium Library scenarios. A changed validation message broke one existing test on the first run. The original diagnostic was restored with extra journey guidance. The rerun passed. The browser workflow used a 510-page translation alongside a 300-page original, saved a note on page 349, paused and resumed the journey, checked both reflections after reload, then reused the edition. The backup test restored a separate reread with original history into an isolated fictional database. Edition-specific image upload, a complete Atlas browser run and a 5000-book benchmark remain unverified.


## Stages 2A.4 and 2A.5 | Capture, study and collections

Book lookup is optional. Searching sends a title or ISBN to Open Library. Selecting a result requests the cover and puts editable values into the form. Title searches return approximate page counts. Manual entry and stored cover thumbnails work offline.

The [chapter workspace](../output/chapter-study.png) stores summaries and takeaways on chapters. A Commonplace record owns the annotation, commentary, tags and optional chapter and journey links. [Collections](../output/collection-mobile.png) are memberships on the canonical book. Local recommendations rank unread wishlist titles by reading priority, source, and similarity to highly rated books, with modes for short books and unfamiliar categories.

## Stage 2A.6 | Connected Atlas

- Search for collection names, ISBNs, edition information, chapter titles and Commonplace tags in Discovery. Chapter notes, personal commentary, recommender names and journey reflections are excluded from the new search fields. Commonplace passage text remains searchable as before.
- The command palette opens What to read next, Reading analytics and Reading goals. The Home desk book and Resume reading prioritize the saved reading timer.
- Second Brain can cite the exact chapter or annotation and return to it. The book page also opens linked Life in Chapters and Before 30 drafts. No destination record is saved until its own form is submitted.
- Global Capture links new passages to an active journey from its start date and supports commentary and tags. Winter Arc uses the relevant edition bounds. A linked journey makes the book available in its arc even before the first session. The arc log uses lifetime bookmark progress but arc totals remain scoped to that arc.
- Day Machine projects dated starts and completions with stable journey links and avoids duplicate first completions. New Times reports describe finished rereads and selective revisits separately from unique books. Saved editions remain unchanged. The standalone Life Wrapped branch is outside this release.
- Data Studio supports ISBN, collections, reading priority, recommendation source, original reflection and journey IDs on historical sessions. Import the parent book and use a journey already present on it. Use full workspace ZIP for exact recovery of timers, editions, journeys, covers and chapter annotations.
- ZIP version 27 protects enhanced Library metadata from silent loss in older readers. Timer-only and journey-only archives still use versions 25 and 26. Versions 22–24 are reserved for pending work in another branch. No Dexie store or version changes. An old build needs its own pre-upgrade backup for recovery.

### Verification at the 2A.6 checkpoint

The fictional workspace suite passed 290 tests across 37 files with one worker and a 30-second per-test timeout. TypeScript, lint and the production Pages build passed. The serial Atlas Chromium run exercised 148 cases, with 134 passes, 12 conditional skips and two failures. The Day Machine locator was narrowed to the exact link, and the Playground initial load timeout did not recur. Both passed on the final build alongside the Library source-navigation and Data Studio undo checks. All 12 Library browser cases passed. The full run preceded the final Data Studio collection update guard adjustment, which is covered by the final unit suite. Large optional benchmarks and external older-build fixtures were not run. Production and personal workspace backups were not accessed.
