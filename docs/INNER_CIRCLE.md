# Inner Circle (Phase 5C)

*The people who make up a life.* A private archive of relationships, shared memories, family history and gratitude, at `#/atlas/circle`. It is not a CRM. It keeps no relationship scores, rankings, closeness or affection measures, neglect warnings, streaks, contact-frequency judgements or psychological profiles, and it does no location tracking or communication monitoring. Separation, estrangement and bereavement are recorded without judgement, and every field except a name is optional.

Branch `atlas-inner-circle`, built on the Career Chronicle checkpoint `7f040f5` (which contains MoneyOS `5e4a275` and production Release 6 `a637b25`). Development schema **v21**, backup **ZIP v19**. Not deployed, not merged into `main`.

## Data ownership

Inner Circle adds ten typed stores. Records in other worlds are referenced by canonical ID and never copied.

| Store | Holds | Indexes |
|---|---|---|
| `circlePeople` | Display and preferred name; any number of groups; partial birthday (day and month, year optional) with a derived `birthMD`; general location (a town, never live coordinates); portrait as a reference to a Memory Lane photograph; how and when you met; interests; private "things they love"; private notes; mentorship context and lessons; visibility (Normal / Private / Hidden); featured flag; *in memory* (date of death optional, remembrance opt-in); Life Calendar mode for the birthday (Off / generic / named); reminders; aliases kept after merges; people confirmed as distinct; a single optional *this is me* anchor. | `displayName`, `birthMD`, `*groups`, `*terms`, `*aliases` |
| `circleGroups` | User-defined relationship groups with order and description. A person can belong to many. | `order`, `name` |
| `circleBonds` | Family relationships: Parent, Guardian, Partner, Sibling, Chosen family, Other; nature (biological, adoptive, step, foster, in-law or free text); certainty (Documented / Remembered / Uncertain); optional start and end (separations keep their history); notes. A derived unique `pair` blocks duplicates and inverse duplicates. | `from`, `to`, `&pair`, `kind` |
| `circleMoments` | Relationship history: first meetings, shared chapters, milestones, family occasions, reunions, meaningful conversations, lessons, separations, reflections, other. Several people per record; start and end may overlap other chapters; quotations marked as *remembered paraphrase* or *recorded quotation*; private flag. | `kind`, `start`, `*people`, `*terms` |
| `circleShared` | The join table behind *Our Story*: one row per person and referenced record (photograph, journey, place, Life in Chapters entry, Calendar event, Before 30 dream, Playground project, hobby, Time Capsule letter, Second Brain note, arc, newspaper edition, Career record, MoneyOS transaction), with an optional note and a manual *shared on* date. A record shared with five people is five small rows, never five copies. | `&key`, `date`, `[person+date]`, `[table+target]` |
| `circleOccasions` | Anniversaries, family celebrations, personal milestones, remembrance, reunions, other. Annual or one-time; month required, day optional; per-year celebrations (Planned / Celebrated / Not this year); Calendar mode, reminders and hidden flags. | `md`, `kind`, `*people` |
| `circleGifts` | Gift Cabinet: ideas and gifts, including non-purchases (handmade, experience, time, letter). Budget is an **estimate**, never spending; actual spending is a link to MoneyOS transactions. | `status`, `target`, `*people`, `*transactions` |
| `circleIntentions` | Promises and intentions: hoped for, active, paused, fulfilled, changed, let go. *Agreed with them* defaults to off so nothing implies a mutual promise. Optional Before 30 dream link. No mandatory deadlines. | `status`, `target`, `*people` |
| `circleGratitude` | Gratitude Archive: what, why it mattered, an approximate date, private reflection. No counts, reciprocity or leaderboards. | `date`, `*people` |
| `circleHeritage` | Heritage Archive: family stories, oral histories, childhood memories, traditions, festivals, recipes (ingredients and method), ancestral places, family objects, migration, sayings, other. Language, era, place, storyteller (a person or a name), recording date, source, reliability (Remembered story / Documented fact / Uncertain account), private flag. Up to 60,000 characters, stored exactly as written in any script. | `kind`, `when`, `*people`, `*terms` |

Every store except the join table keeps `refs`, `archived` and a bounded `history` (30 JSON snapshots). Saves are optimistic: a save against a version changed in another tab is refused.

Deletion is scoped to Inner Circle stores. Deleting a person removes their family relationships and shared-story rows and strips them from people lists, storyteller and quote-speaker fields; the photographs, letters, transactions and Career records they pointed at are untouched (tested). Deleting a referenced record elsewhere leaves an *Unavailable record* line rather than a broken page.

### Family graph rules

- No self-links; both people must exist.
- One relationship per pair and kind; for symmetric kinds the pair is order-independent, so a sibling cannot be added twice from both sides.
- A parent cannot also be recorded as the child of the same person, and no chain of Parent links may form a cycle (checked on save, on merge and on backup restore).
- Nothing is inferred: grandparents, cousins and in-laws appear only through recorded links, and names or shared households never create relationships.
- The tree view is bounded (three generations each way, 150 people) and says when it was trimmed. An accessible list of every relationship is offered beside the drawing.

### Duplicates and merging

*Possible duplicates* are people with the same normalised name or alias, unless already confirmed as distinct. Nothing is merged automatically. A merge, after confirmation, keeps the chosen record, fills its blank fields, unions groups, interests and aliases (the dropped name becomes an alias), appends notes, re-points family links (dropping ones that would become self-links, duplicates or cycles), shared-story rows, people lists, storytellers and quote speakers, then deletes the dropped record and adds a *Merged …* revision.

## Cross-world integration

- **Memory Lane, Explorer, Life in Chapters, Life Calendar, Before 30, Playground, hobbies, Second Brain, arcs, The Aman Times, Career Chronicle, MoneyOS** — linked through *Add a shared experience* on a profile (or *Connected across Atlas* on a record). Labels, dates and photographs are read live.
- **Time Capsule** — the Correspondence Room lists letters linked to people. A sealed letter is shown only as *Sealed letter · opens …*: no title, body or attachment, on screen, in books, in Markdown or in text exports (tested). Drafts show as *Letter draft*. Atlas never sends anything; *shared on* is a date you record yourself.
- **Career Chronicle** — a Career *Person* journal entry shows the Inner Circle people it is linked to, or offers *Add … to Inner Circle*, which creates the person and links the entry. Career entries are never converted or copied.
- **MoneyOS** — gifts link existing transactions; Inner Circle creates no transactions, totals or budgets, and the estimate is labelled *never counted as spending*.
- **Second Brain and Life in Chapters** can reference `circlePeople` and `circleHeritage`.
- **Life Calendar and the Day Machine** project birthdays and occasions under the *Inner Circle* world with generic labels (*Birthday*, *Anniversary*, *Remembrance*…). A name appears only when chosen for that person or occasion **and** the person is not private. Calendar mode *Off* removes it. Inner Circle is excluded from resurfacing.
- **Commands** — add a person, record gratitude, preserve a family story, upcoming occasions, open the Family Tree, find a person (all hidden when Inner Circle is hidden). Launcher tile, favourites, visibility and resume navigation (print routes excluded) are registered.
- **Atlas Home and global search** show only the launcher tile and commands, never people or records.
- **The Aman Times** — no People department in this phase (added, opt-in, in [6D](ATLAS_EVIDENCE_LAYER.md#newspapers-and-the-day-machine)); published snapshots are untouched (a ZIP round trip preserves `pressEditions`, tested).

## Rooms

Living Room (landing) · People · Constellation · Family Tree · Occasions · Our history (relationship chapters and conversations) · Gratitude · Heritage · For them (intentions) · Gift Cabinet · Correspondence · Reunion Time Machine · Wrapped · Groups · Possible duplicates · Print.

The Living Room shows featured people (only those you mark), quick capture (gratitude, a moment, a family story or a person), the next 60 days of occasions with reminders on, recently shared memories, intentions, gratitude, the family archive and groups. People who have died appear only as a remembrance, and only if chosen. Birthdays and occasions for archived people do not appear.

### Signature experiences

| Experience | Route | Notes |
|---|---|---|
| Our Story | profile → select items → `print/story/:id?items=…` | Only the items you tick. Photographs at full width. |
| Shared memory postcard | select one item | Same rules, one page. |
| Family Heritage Book | `print/heritage` | Grouped by kind; storyteller, recording date and reliability printed; private records excluded unless included. |
| Friendship Album | Reunion → *Friendship Album* | Chosen people and period. |
| Gratitude Book | `print/gratitude` | Private reflections excluded unless included. |
| Reunion Time Machine | `reunion?people=…&from&to` | What you recorded with chosen people. |
| Family Tree print | `print/tree?focus=` | Private people and birth years excluded unless included. |
| Inner Circle Wrapped | `wrapped?year=` | Counts describe records, never relationships; people listed alphabetically; private and hidden people never named. |
| Gift Cabinet | `gifts` | Ideas, plans and given gifts. |

Every print offers A4 or Letter, browser print, Markdown and plain-text download, a *Choose what to include* list and one *Include private people, notes and reflections* checkbox, off by default. Text uses `dir="auto"` and Devanagari, Gujarati and Tamil font fallbacks.

## Design

Two directions plus Compact, chosen per device in the header:

| Direction | Composition |
|---|---|
| **The Living Room** (default) | Warm ivory room, framed photographs on a walnut mantelpiece, a dusty-rose capture shelf, then editorial cards. |
| **The Constellation** | Soft indigo hero and a night-sky map of groups beside the coming occasions; cards below. Every star is the same size; position and colour carry no meaning beyond the group; names are alphabetical. |
| **Compact** | Capture first, a person finder, the next occasions, recent shared memories and gratitude in one column. |

The Living Room is the default because it puts people and capture first without implying any order between them; the Constellation is better for seeing groups at a glance. Palette: warm ivory, dusty rose, terracotta, muted sage, walnut, soft indigo. Serif headings, no animation, reduced motion respected, visible focus. Screenshots (1280 and 390 px) are in [`atlas/inner-circle/`](atlas/inner-circle/): `living-home`, `constellation-home`, `compact-home`, `*-people`, every room, and `print-*` outputs.

## Data Studio

Five datasets: `circlePeople`, `circleOccasions`, `circleHeritage`, `circleGifts`, `circleGratitude`, in CSV and versioned JSON with field documentation, templates and the Copy AI Prompt. The prompt and every template use fictional examples and warn against sending real people's details to an AI service. `people` references must resolve. A matching name (or title and date) is only a *possible duplicate* that starts on Skip. Commit and undo use the transactional journal; undo is refused while other records reference the batch. `notes`, `preferences` and `reflection` are private fields. **Not importable**: family relationships (a graph import needs cycle and inverse validation across the file and the workspace; deferred), relationship chapters, intentions, shared-story links and cross-world `refs`.

## Privacy and data minimisation

Inner Circle does not ask for and should not hold government ID numbers, passwords or other authentication secrets, other people's medical records, precise live locations, unnecessary financial details, confidential employer or family documents, or private communications collected without permission. The person form carries a *Keep only what helps you remember them* note saying so. There is no contacts import, social network, messaging or location integration, no facial recognition and no automated inference of relationships, grief, conflict or romance. Nothing is transmitted or synchronised. Browser storage is not encrypted, and complete Atlas backups contain these records: the footer of every room says so. All development and test data are fictional.

## Verification

See the hand-off report and [`MIGRATION_PLAN.md`](MIGRATION_PLAN.md) for the final candidate's results. Unit tests (`src/modules/circle/circle.test.ts`, 18) cover people CRUD, partial birthdays, groups, stale saves and demo isolation; one self record; duplicates and merging; family validation and cycles; a 400-child bounded graph; multi-person shared history, paging and non-deletion; sealed letters in stories, books and postcards; quotation kinds; Career integration; occasion recurrence, 29 February, year boundaries and bereavement; Calendar and Day Machine labels; gifts and MoneyOS; intentions history; Hindi, Gujarati, Tamil and emoji heritage search and books; private exclusion; Data Studio import, duplicates and undo; ZIP v19 round trip with photographs and newspapers; v20→v21 migration.

Chromium tests (`e2e/circle.spec.ts`, 6) drive the real forms: people, groups, birthdays without years, archive and restore, offline reload, quick capture, a family relationship and the refused cycle, linking a real JPEG from Memory Lane and printing Our Story with it; Hindi heritage, gratitude, occasions, gifts and intentions with reload persistence and books; Calendar Day Machine generic and named labels; Data Studio import, duplicate review, persistence and undo; demo isolation, Home and search privacy, ZIP export and restore into a fresh profile; all three directions and every room at 1280 and 390 px with overflow and page-error checks; and the large-archive benchmark.

### Performance

Fictional archive of **23,707 records**: 2,000 people in 8 groups, 1,199 family links, 10,000 shared-story links over 2,000 photographs, 3,000 occasions, 3,000 gratitude entries, 3,000 heritage records (a quarter in Hindi), 1,500 relationship chapters. Milliseconds, Chromium, this machine, on an otherwise idle run (a run under background load was up to 3× slower).

| Measure | ms |
|---|---|
| Living Room (reload) | 657 |
| People list, first page | 419 |
| People search, selective / broad term | 61 / 62 |
| Profile / profile with 400+ shared memories | 461 / 100 |
| Our Story, next page | 164 |
| Family tree (3 generations) | 524 |
| Constellation | 590 (2,813 before the single-pass fix) |
| Occasions almanac, 12 months / next page | 1,292 / 200 (5,817 before paging) |
| Heritage search in Hindi | 464 |
| Wrapped / Reunion | 1,233 / 450 (4,280 before indexed reads) |
| Heritage Book print / tree print | 901 / 71 |
| Quick capture | 434 |
| Data Studio import of 500 people (preview, commit) | 2,599 |
| Atlas Home afterwards | 422 |

Atlas Home against the Career Chronicle build, both served locally, alternating six cold loads: median **530 ms** vs **542 ms** (within noise). Initial JavaScript and CSS referenced by `index.html`: **88.81 KiB** gzip vs **88.48 KiB** (+0.33 KiB: launcher entry, commands, artwork). Inner Circle code is lazy: shell 4.4 KiB, people 6.4, records 10.7, views 7.1, print 4.2, repository 6.8, CSS 3.8 KiB gzip.

## Defects found and corrected during this phase

1. The shared word splitter dropped combining marks, so Devanagari words such as *गाँव* were split and could not be found. It now keeps `\p{M}`; this also fixes Career search for Indic text.
2. Career Chronicle's *Connected across Atlas* links to Second Brain notes and Life in Chapters entries used wrong routes. Corrected.
3. Data Studio previews labelled rows without a `title` as *Record*. People now show their name.
4. The Constellation read every group's members twice and scanned the people table for the ungrouped; it is now one ordered pass (2.8 s → 0.6 s at 2,000 people).
5. The Occasions almanac rendered every birthday and occasion of the year at once (5.8 s at 5,000 items); it renders 150 at a time.
6. Reunion and Wrapped scanned all shared links and resolved every target; they now read through each chosen person's index and resolve only the newest 200 (4.3 s → 0.45 s).
7. Printed family trees showed birth years by default; they now need *Include private people, notes and reflections*.
8. Constellation group names were drawn over the stars; labels now sit below each cluster with a halo.

## Requirement coverage

**Verified** = implemented and exercised at runtime (unit test against IndexedDB, and/or Chromium through the real UI). **Partial** = implemented, but only part of it runs in a test. **Deferred** = not built in this phase, by decision.

| Requirement | Status | Evidence |
|---|---|---|
| People catalogue: create, edit, archive, restore, delete, reload persistence, offline | Verified | unit people CRUD; e2e *real forms* |
| Multiple groups per person; user-defined groups | Verified | unit; e2e (two groups through the form) |
| Partial and approximate dates; birthdays without a year; no assumed age | Verified | unit; e2e (`Year (optional)` stays empty, no age shown) |
| Duplicate review and reference-preserving merge; no auto-merge | Verified (unit) / Partial (UI) | unit merge re-points bonds, shared rows, storytellers; the Duplicates room is screenshotted but merge is not clicked in Chromium |
| Relationship history: overlapping chapters, archive/restore, history kept | Verified | unit; e2e moment rooms render |
| Our Story by reference; multi-person without duplication; paging; explicit selection for books | Verified | unit; e2e link a real JPEG → book with photo; benchmark paging |
| Removing references never deletes other worlds' records | Verified | unit (Career, photos); e2e person deletion keeps `memories` and `pictures` |
| Family tree: kinds, adoptive/step/chosen, uncertain, deceased; no self-links, cycles or inverse duplicates; no inference; accessible list; bounded; printable with privacy | Verified | unit validation + 400-child bound; e2e cycle refused in UI, tree and list, print screenshot |
| Constellation: deterministic, equal stars, list alternative, mobile | Verified | e2e both widths, overflow check |
| Occasions: annual/once, partial dates, 29 Feb, recurrence reuse, planned vs celebrated, reminders off, hidden, bereavement | Verified | unit; e2e occasion + almanac |
| No promised background notifications | Verified | copy on Occasions; no notification code |
| Gift Cabinet with MoneyOS links; estimate ≠ spending; non-purchase gifts | Verified (unit) / Partial (UI) | unit MoneyOS unchanged; e2e saves a handmade gift with estimate; linking a transaction is not clicked in Chromium |
| Promises and intentions: change, pause, let go; `agreed` off by default; Before 30 link | Verified (unit) / Partial (UI) | unit history; e2e checks `agreed` defaults off; Before 30 picker not exercised in Chromium |
| Gratitude Archive; no quantification | Verified | unit; e2e form, reload, Gratitude Book |
| Conversations and lessons; paraphrase vs recorded quote | Verified (unit) / Partial (UI) | unit quotation kinds, Hindi text, invalid kind refused, speaker deletion keeps the words; quotes are not edited in Chromium |
| Correspondence Room via Time Capsule; sealed contents never exposed; never sends | Verified (unit) / Partial (UI) | unit sealed letter excluded from labels and books; Correspondence room screenshotted with no letters |
| Heritage Archive: kinds, storyteller, reliability, Unicode/Hindi, no translation, book | Verified | unit Hindi/Gujarati/Tamil/emoji; e2e Hindi through the form, reload, search, printed book |
| Mentors via Career Person entries, no duplication | Verified (unit) / Partial (UI) | unit link and Career deletion; the *Add to Inner Circle* button is not clicked in Chromium |
| Calendar and Day Machine privacy; resurfacing excluded | Verified | unit; e2e Day Machine generic labels and the opt-in named label |
| Atlas Home and global search privacy | Verified | e2e |
| Private exclusion in prints; explicit include | Verified | unit; e2e Our Story and Heritage Book |
| Signature experiences (Our Story, Heritage Book, Friendship Album, Gratitude Book, Reunion, Wrapped, Postcard, Tree) | Verified (render) | e2e renders each; Postcard covered in unit only (sealed letter and private chapter excluded) |
| Data Studio: 5 datasets, preview, duplicates, transactional import, undo, persistence after reload | Verified | unit; e2e import → reload → undo |
| Data Studio family-graph import | Deferred | documented above |
| Newspaper preservation | Verified | unit ZIP round trip keeps `pressEditions` |
| Backup and attachment integrity (ZIP v19), restore into a fresh profile | Verified | unit; e2e export → restore |
| Migrations from v18, v19 and v20 | Verified | e2e release rehearsals; unit v20→v21 |
| Demo isolation | Verified | unit; e2e |
| Two directions + Compact, desktop and 390 px, no overflow | Verified | e2e screenshots with overflow and page-error checks |
| Large-archive performance | Verified | benchmark above |
| The Aman Times People department | Deferred | |
| Arc Hall and Life Admin integration | Deferred | |

## Known limitations and deferred work

- **Deferred**: The Aman Times People department; Data Studio import of family relationships, chapters, intentions and links; Arc Hall and Life Admin integration; reminders while Atlas is closed (Atlas cannot notify in the background; reminders appear when it is opened).
- The sort date of a shared-story row is captured when the link is made; if the source record's date changes later, the row keeps its place until re-linked (the label and date shown are read live).
- The Occasions almanac computes a full year on open (about 2 s at 2,000 people and 3,000 occasions); it renders 150 at a time.
- Integrity between Inner Circle records and other worlds is advisory: restores accept links to missing records and show them as unavailable. Family-graph integrity (cycles, duplicates, missing people) is enforced on restore.
- ZIP v19 cannot be imported by Release 6, MoneyOS or Career builds (they report it as unsupported).
