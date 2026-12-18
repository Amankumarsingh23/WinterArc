# Life Calendar

Phase 3C adds the lazy world at `#/atlas/calendar`. The Almanac opens to the month view. The illustrated Time Observatory is available from the same page. Day Machine, On This Day, Anniversary Book, Life in Weeks, Portrait of a Year, Monthly Chronicle, Parallel Lives and Time Travel Postcards use the same calendar dates and canonical records.

## Temporal projection

`project({ db, range, zone, resurfacing?, worlds? })` returns a read-only list with a stable key, typed source table and ID, safe category, original date precision, optional exact instant or entered wall time, canonical link, and available arc and chapter associations. Keys identify an event role on a date, so a session and a separately dated title completion can both appear. Counts and comparisons use reporting metrics separately.

Providers use existing IndexedDB indexes, with timestamp queries padded before conversion into the configured workspace time zone. Date-only values are civil dates. Timestamp values use the configured time zone, including daylight-saving offsets. Manual local times stay wall times. Date-only events are grouped by world in Day Machine. Range endpoints are inclusive. Month-only and year-only occurrences appear only when the selected range contains their full possible date. An undated story and the creation or import date of a retrospectively written story add no dated event.

Life Calendar links to source rooms when a world has no record-level route. Indexed date reads are the default. Second Brain review history is embedded in note records, so review lookup scans candidates with an indexed last update on or after the lower boundary. Month and year views load metadata. Images are resolved locally only in views that explicitly show or select them. Lists render in pages of 24. Lifetime shows navigable nine-year windows. Comparative ranges are limited to ten years per side. On This Day searches the previous twenty years, and documented-day navigation searches in yearly windows up to twelve years away. Random selection samples distinct eligible days in the first nonempty window.

Future worlds can add a bounded source provider with its own canonical route and date semantics. MoneyOS, Career Chronicle, Explorer, Inner Circle, Before 30, Playground and Life Admin can supply projected dates and privacy-safe labels from their own stores. Comparisons can consume report measures as they become available.

## Events, recurring dates and privacy

Life Calendar owns lightweight personal events. They can link to a Life in Chapters milestone by ID. A single series supports weekly, monthly and annual recurrence and an optional inclusive end. Monthly and annual dates clamp to the final valid day of the target month. A February 29 anniversary uses February 28 in common years and returns to February 29 in leap years. On This Day requires an exact month and day, so February 29 matches leap years. A completed event can retain both its intended date and actual completion date. Cancelled and completed series stop expanding. Individual occurrence exceptions and background reminders are deferred.

Historical lists use neutral categories. Personal event title and description are available in the private edit screen. Resurfacing omits journal, personal calendar events and Time Capsule, applies Memory Lane exclusions, excludes archived or excluded Brain notes and private decisions, and only uses favourited Life entries. The saved category switches in On This Day also apply to random and adjacent documented-day searches. With no workspace preferences yet, switches apply to the current view. Sealed letters, private journal bodies, wellbeing measurements and precise addresses are absent from the projection. Opened correspondence can contribute an anonymous opening event in direct calendar views.

Life in Weeks uses the entered birth date for exact weeks and an optional user-chosen horizon. A year alone opens the corresponding calendar year without calculating an exact age. Birth input is session-only. The Portrait and Chronicle are live exploratory views. The Personal Almanac and The Aman Times still own their original reporting and publishing experiences.

Parallel Lives reuses Press reporting for factual metrics and separates missing evidence from a recorded zero. In-progress ranges are clipped to today and can be aligned to the same elapsed duration. Selected photographs, story excerpts, an individually selected annual interview answer and a personal observation can be included explicitly. The comparison and postcard previews use live references and can be printed to PDF. Published newspaper snapshots retain their original contents. Calendar exchange via ICS, persisted comparison configurations, external synchronization and universal search remain deferred.

## Universal Day Machine (Phase 6A)

Phase 6A extends the shared projection to contract version 2. Events now carry:

- an occurrence: actual, planned or informational;
- date precision;
- a privacy class;
- in deliberate exploration only, safe display metadata.

New providers cover legacy DSA, commonplace entries, book starts, learning evidence and reviews, activities, interviews, written letters, dated knowledge, photo stories, Vitality measurements, planned journeys, Inner Circle shared moments and grouped MoneyOS days.

The Day Machine adds:

- daily figures from Press reporting;
- world and timeline arrangements, rich and compact layouts;
- filters, a thumbnail gallery and a local health and financial reveal;
- entry points from Atlas Home, the command palette and record pages.

There are no schema or backup changes. See [Universal Day Machine](UNIVERSAL_DAY_MACHINE.md).

## Upgrade and backup

IndexedDB v14 adds `calendarEvents` and an end-date index to the existing arcs store. It preserves database names, record IDs, attachments and edition snapshots. ZIP v13 adds calendar events and carries the optional resurfacing preference in workspace settings. JSON v1 and ZIP v2–v12 remain importable. Close older applications or tabs if an upgrade is blocked. Recover using a compatible build and an isolated restore. See the [migration plan](MIGRATION_PLAN.md).

[Rendered studies and measurements](atlas/life-calendar/README.md)
