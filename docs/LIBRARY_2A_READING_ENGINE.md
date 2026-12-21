# Lifetime Library 2A | Reading Engine plan

Planning checkpoint, 21 December 2026. No product changes or migration.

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
