# Data model

Dexie opens `WinterArc` for personal data and `WinterArcDemo` for isolated samples. Both use the same schema. Versions below refer to Dexie schema versions.

| Version | Stores or changes                                                                                                                                          |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1       | `arcs`, `books`, `chapters`, `reading`, `dsa`, `media`, `watch`, `weight`, `journal`, `activities`, `settings`, `achievements`                             |
| 2       | Added `[arcId+date]` compound indexes to `reading` and `watch`                                                                                             |
| 3       | Added `memories`, `pictures`, `domains`, `skills`, `learning`, `letters`, `village`. Uniqueness is enforced for memory arc/date and village arc/milestone. |
| 4       | Added `[bookId+date]` on `reading` and stores `readingGoals` and `commonplace`. Existing rows are preserved in place.                                      |

The browser also stores the demo-mode selection as `winter-arc-demo` in localStorage. Atlas adds the separate `atlas.launcher.v1` key for launcher visibility and favourites. Service worker caches hold application assets. Workspace ZIPs include the selected database's records and attachments across all arcs.

Primary keys use stable string IDs, generally UUIDs. The settings row uses `preferences`. Most record stores carry `arcId`; Chapter and Reading also refer to `bookId`, and Watch refers to `mediaId`. Reading sessions can include chapter IDs. Skills point to a domain and optionally parent, prerequisite, book, chapter and session IDs. Learning history references a skill. Skill links to removed catalogue entries can remain as historical references. Weight and journal daily uniqueness is maintained by application logic and backup validation.

Book covers and title posters use inline image data in their catalogue rows. `pictures` stores JPEG full images and thumbnails as blobs under `memory/<id>` and `letter/<id>`. Memories always use a picture. Letter metadata records whether a picture is attached. Village unlock records carry a milestone key and timestamp. The original achievements row still stores badge names and the highest cabin day count.

## Ownership after extraction

| Owner          | Canonical records                                                                       | How Arcs uses them                                           |
| -------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Arcs           | Eras, journal, general activities, historic achievements and village milestones         | Renders filtered views and computes milestones from activity |
| Library        | Books, chapters and reading sessions                                                    | Uses original IDs and existing arc links                     |
| Cinema Club    | Media titles and watch sessions                                                         | Filters and aggregates watch logs                            |
| Vitality       | Weight measurements and later wellbeing data                                            | Uses measurements for trends and consistency                 |
| Memories       | Daily photographs and attachment references                                             | Shows memory events and gallery progression                  |
| Skill Universe | Domains, concepts and status history                                                    | Reads learning history and cross-links catalogue IDs         |
| Time Capsule   | Letters, reflections and attachment references                                          | Shows readiness metadata and post-office progression         |
| Core           | Workspace settings, store migrations, attachment blobs, shared relationship conventions | Serves live modules through local repositories               |

## Lifetime Library

The original book primary key is the canonical Library ID. A legacy book's arc is its original association, while a reading session's optional arc describes where that individual session was logged. Chapters belong to their book ID. A book appears in its original Winter Arc and in any arc with a linked reading session. Sessions without an arc appear in Library. Identical titles and different editions keep distinct IDs.

A stored total of zero denotes an unknown book length. A chapter with both page fields at zero has no page range. Session effort is the number of pages read. Bookmark position is derived separately from the baseline and dated sessions. Rereading leaves the bookmark in place. A deliberate correction sets it to the entered page, with zero inferred effort. Legacy sessions retain their high-water semantics. New sessions can mark page effort as unrecorded.

Commonplace rows reference a book and optionally a chapter or page. Goals cover books completed, pages read, or one named book in a date range. Completion dates live on the book. Arc-filtered completion reports show books associated with that arc, so their counts describe association and cannot be summed across arcs.

## Cinema Club

Schema v5 adds catalogue and watch indexes and the `cinemaAwards` store. The migration preserves existing rows. `media` owns the canonical title ID, optional original arc, catalogue status, metadata, inline poster and private reviews. `watch` owns the session ID, canonical `mediaId`, screening date and independent optional arc. Winter Arc displays its original catalogue and titles referenced by sessions in the selected arc. Cinema includes sessions outside an arc. Identical title names and remakes retain separate IDs.

Ratings use the existing zero-to-ten scale. Want to watch maps to `Watchlist`. Paused and Archived extend the existing statuses. Catalogue status is editable. An explicit screening outcome records a partial, watched segment, completed season or completed cycle. Manual series positions and optional season totals live on the title.

Viewing effort sums recorded minutes by session. Unrecorded duration stays absent. Identified episodes are deduplicated by title, season and episode number for the selected range. Count-only entries are reported separately. Partial sessions and rewatches contribute effort and are excluded from episode completion totals. The app cannot infer time overlaps because sessions contain dates and optional duration without start times.

Tickets use source record IDs. Explicit completions use `screening-{watch.id}`. A dated catalogue completion uses `catalogue-{media.id}` unless an initial screening records the same title and date. Correcting or deleting a source changes the ticket projection. My Film Awards stores user-assigned annual categories, optional title references and private reflections.

## Memory Lane

Schema v6 retains the original `memories` rows and the unique `[arcId+date]` index. A missing `kind` identifies a legacy daily record. Arc-specific daily photographs use `arcId`. Gallery photographs use the separate optional `galleryArcId` with its own date index, so several can share an arc and date without occupying the daily slot. Daily photographs outside an arc use a transactional date check. Winter Village credits arc-specific daily photographs only. All photographs use the original `memory/<id>` JPEG image and separate thumbnail keys.

`photoCollections` owns albums, stories and exhibitions, with ordered photograph IDs, optional cover and captions, optional date range, and optional album and arc references. Album deletion removes collection references and preserves photographs. Photograph deletion atomically removes its attachment and all collection memberships, cover references and captions. Letter image keys are separate. The hidden flag on a photograph or album excludes matching images from incidental resurfacing.

On This Day uses the same month and day in earlier years. Leap-day matches therefore surface on February 29 only. Exact date strings preserve local calendar intent. Then & Now is an on-demand comparison and does not create another record or image.

## Vitality

Schema v7 adds a date/arc index on `weight` and the `vitalityEntries` and `vitalityLibrary` stores. Existing records remain byte-for-byte unchanged. `weight` is canonical across both worlds. Its existing date/arc uniqueness holds, and outside-arc entries have a separate daily slot. Multiple historical arc measurements on one date remain separate. The lifetime chart shows their daily mean and weights rolling means by individual observations over elapsed calendar days. Missing dates have no synthetic points. Weight and optional body measurements are separate records with units of kilograms and centimetres. The existing personal weight target stays on workspace preferences.

Vitality entry types own body measurements, training, sports, sleep, meals, water and check-ins. Each entry has its own ID, date, optional arc and optional notes. Training volume sums actual resistance multiplied by repetitions for sets with recorded resistance. Exercise catalogue IDs group history where available. Ad-hoc exercises group by entered name. Sleep saves exact instants and the recording timezone, with options for repeated local times and validation of nonexistent times. Elapsed sleep uses the difference between the instants. Garden features derive from distinct days with documented participation, excluding unfinished workouts.


## Phase 2D Skill Universe

The `domains`, `skills` and `learning` stores retain their original keys. Domain and concept arc ownership is optional for new lifetime records. A study session can reference lifetime concepts and concepts from several historical arcs. Its optional arc is independent of concept ownership. Hierarchy, prerequisites and general relationships are separate. New hierarchy and prerequisite edges are checked for cycles during the writing transaction. The older four-stage status remains available to Winter Arc. Legacy Not started displays as Unexplored in Skill Universe, while Learning, Understood and Applied keep their names. Discovered projects to Not started in the older screen and Mastered projects to Applied. Historic assessments retain their saved values and timestamps.

New stores are `expeditions`, `skillEvidence`, `revisions` and `skillReviews`. Each revision plan is unique per concept. Reviews are independent dated entries. Evidence can refer to multiple concepts and can link to stable canonical Library or DSA identifiers. Optional resource references can outlive their source; the interface displays them as unavailable. The retrospective and chronological previews use explicit projections for private content.


## Phase 2E Time Capsule

The existing `letters` table owns every letter body, original creation time, optional date, sealing and opening times, and its photograph (a resized copy) under `letter/<id>`. Arc ownership is optional for new lifetime letters. Opening conditions, recipients, tags, stationery, conversation references and archival state are additive. The derived `envelopes` table holds titles, type and delivery metadata for indexed retrieval. Bodies, conditions, recipients, occasion text, reflections and attachment bytes are absent from the projection. Archived and opened are separate properties on the canonical letter.

`capsuleBoxes` keeps optional delivery conditions and typed enclosures, with existing photographs and letters referenced by ID. A missing source can remain in the box. `predictions` stores the original answer separately from the later outcome and reflection. `interviews` stores each question?s stable ID and wording beside the original answer. Follow-up interviews can reuse question IDs for comparisons even where the wording changes.

## Phase 2F ownership

Arcs extend the original records with optional lifecycle state, goals, themes, milestones and closing snapshots. A single primary active arc keeps the legacy experience compatible. Selecting an archived arc for viewing does not activate it. Copying an arc copies its structure with fresh goal identifiers, while activities remain on their original records. Saving a ceremony again refreshes its linked totals.

Journal uniqueness is per calendar date and optional arc. Attempts keep a stable problem ID, optional arc, and optional roadmap or contest. Historical aggregate and named DSA logs retain their original IDs and values. Reliable platform IDs allow deduplication, and titles alone never establish identity. Public submission IDs are unique. Imported submission timestamps preserve their observed instants.


## Publication storage

Dexie v11 adds press editions and a derived issue-card index. Issues retain reporting periods, versioned facts, editorial copies and optional canonical source references. Restore rebuilds cards from editions. See [The Atlas Press](ATLAS_PRESS.md).


## YouTube catalogue titles

YouTube Video extends the canonical Cinema catalogue with optional video category, manual position and duration, release date, takeaways, concept IDs and expedition IDs. The existing screening records remain canonical for viewing history. See [Cinema Smart Link Import](CINEMA_SMART_IMPORT.md).


## Second Brain ownership

Brain entries contain notes, ideas, quotations, decisions and lessons. Collections store metadata and an ordered list of member references. See [Second Brain](SECOND_BRAIN.md).
## Life in Chapters

IndexedDB v13 adds `lifeEntries`, with indexes for kind and manual order, chapter membership, and derived date bounds. The record keeps the original date precision. Memory Lane exhibitions can optionally reference Cabinet objects by ID. See [Life in Chapters](LIFE_IN_CHAPTERS.md).
## Life Calendar

IndexedDB v14 adds `calendarEvents` for manual entries and recurrence. Existing worlds keep ownership of all projected activities. See [Life Calendar](LIFE_CALENDAR.md).

## Phase 4A · Before 30

IndexedDB v15 adds dreams keyed by id with target and completed date indexes. Only the title needs user input. The row holds status, description, why, optional target and cost, currency, a free-form category, tags, steps, source lines, completion, actual experience and reflection. The history array keeps prior versions of intention and experience fields. The selected flag denotes membership of the 30, including any retained outgrown selections. Other flags mark small adventures, loved ones, firsts and wishlist items. Someday shows unfinished, unarchived dreams without a target.

Each reference is a table name and stable ID. A letter uses its envelope for selection. A memory uses the existing memory attachment. Missing targets do not invalidate the dream. Stamps derive from its ID, so editing a title preserves the mark.

## Phase 4B · Explorer

Dexie v17 adds places (id, title, status) and journeys (id, start, end, multi-entry days). An ordered stop has a stable ID within its journey and a required placeId. A single stop can represent a visit. Dates retain year, month or day precision. The repository derives unique exact dates for active completed trips. Optional arc, dream, life entry, brain entry and Memory Lane references preserve the source identifiers. Archive keeps all IDs. ZIP v15 validates stop destinations and derived days.

## Phase 4C · Playground

Dexie v18 adds `hobbies`, `creativeProjects`, `experiments` and `hobbySessions`. Hobbies keep free-text categories, motivations, optional goals and references, historical discovery dates, statuses, tags, linked Memory Lane photographs and dated interest entries. Projects keep their associated hobby, status, milestones/drafts/progress, source links, creation and completion dates, lessons and explicit gallery selection. Experiments preserve the original hypothesis separately from observations, results and conclusion. Sessions are optional dated records with an optional duration, notes and project link. Changing a hobby's status in the editor appends a dated Interest entry, such as "Interest changed from Curious to Active.", so historical changes in interest are kept rather than overwritten. Saves use the record's `updated` stamp as an optimistic version, so an edit made elsewhere is refused rather than silently overwritten. Cabinet keepsakes are derived per year from documented sessions and are never stored.

The `days` index on projects and experiments is derived from exact dates and entries, never entered independently. Approximate dates remain valid and inconsistent ranges are rejected. References are stable IDs validated transactionally; backup validation checks hobby, project and session relationships. Photograph fields contain existing Memory Lane IDs only. ZIP v16 carries these records and earlier ZIP versions import them as empty collections.

## Phase 5A · MoneyOS

Dexie v19 adds 13 canonical stores and one derived cache without touching earlier tables:

| Store | Indexes | Notes |
| --- | --- | --- |
| moneyAccounts | id, kind | Currency, optional institution, mask of at most four characters, reconciliation history. |
| moneyCategories | id, kind, parent | Expense, income or equity; system roles for opening, adjustment, conversion, realized gains, interest, dividends, fees and tax. Defaults have stable `cat-*` IDs. |
| moneyTransactions | id, date, [date+id], *accountDays, *categories, *holdings, *terms, recurringId, compensationId, reverses, updated | Balanced postings in integer minor units, status, revision history, references. Index fields are derived and checked. |
| moneyHoldings | id, accountId | Instruments inside an investment account. |
| moneyValuations | id, date, accountId, holdingId | Dated value with a source; never a transaction. |
| moneyRates | id, date | Recorded exchange rates with a source. |
| moneyBudgets | id, period | One plan per period and currency. |
| moneyRecurring | id, accountId | Expected schedules; never posted automatically. |
| moneyGoals | id, dreamId | Targets and dated allocations from accounts. |
| moneyCompensation | id, effective | CTC packages and components. |
| moneyPolicies | id, renewal | Insurance policies without policy numbers. |
| moneyTaxYears | id (`FY2027-28`) | Owner's checklist and deduction notes. |
| moneyJournal | id, kind, date | First salary, annual letters, milestones, reflections. |
| moneyRollups | id, month, [subject+month] | Derived monthly sums per account, category (`c:`) and holding (`h:`); rebuilt on restore, never exported as truth. |

Amounts are safe integers in minor units. Units, prices and rates are decimal strings. See [MoneyOS](MONEYOS.md) for the accounting invariants.

## Phase 5B · Career Chronicle

Schema v20 adds eleven stores. Every row has `id`, `created`, `updated`, `refs` (canonical `{table, id}` links to other worlds), `archived` and `history` (≤30 prior versions as JSON). Dates are `YYYY`, `YYYY-MM` or `YYYY-MM-DD` unless marked exact.

| Store | Indexes | Notes |
|---|---|---|
| careerExperiences | id, type, start, end, updated, organization | Append-only `roles` periods (title, team, change, start, end, responsibilities); `approximate`, `current`, `shareable`, private `reflection`. |
| careerAchievements | id, date, updated, category, hall, experienceId, projectId, *tags, *terms | STAR / CAR / free form, `draft`, `hall`, `metrics[]` (label, value, unit, context, measured, evidence). `terms` is derived and includes `__draft` for drafts. |
| careerProjects | id, experienceId, status, start, updated | `contribution` vs `teamOutcome`, tools, metrics, public `links`. |
| careerCredentials | id, status, issued, expires, updated | `expires` is exact; `calendar` opts the expiry into Life Calendar. |
| careerGoals | id, status, target, updated | Milestones; `projectIds`, `evidenceIds`. |
| careerOpportunities | id, status, applied, followUp, updated, compensationId | `stages[]`, `historical`, `compensationId` (MoneyOS) or `offerEstimate` text, never income. |
| careerDecisions | id, decided, updated | `alternatives`, `criteria` (weight 0–10, `mustHave`), `scores` (0–10), frozen `original`, optional `brainId`. |
| careerReviews | id, kind, date, updated | Performance review or promotion portfolio; `sections[]` referencing achievements and projects. |
| careerResumes | id, updated | Section `order`, selected IDs, `wording` per source ID. |
| careerStories | id, achievementId, updated, *categories | Presentation versions only; Situation–Result are read from the achievement. |
| careerJournal | id, kind, date, updated, experienceId | Includes lightweight `Person` entries; `includeInExports`. |

`brainTargets` (and so Life in Chapters references) gain `careerExperiences`, `careerAchievements` and `careerProjects`.

## Phase 5C · Inner Circle

Schema v21 adds ten stores. Rows other than `circleShared` have `id`, `created`, `updated`, `refs`, `archived` and `history` (≤30 prior versions). Partial dates are `YYYY`, `YYYY-MM` or `YYYY-MM-DD`.

| Store | Indexes | Notes |
|---|---|---|
| circlePeople | id, displayName, updated, birthMD, *groups, *terms, *aliases | `birthDay`/`birthMonth`/`birthYear` all optional; derived `birthMD` (`MM-DD`, or `MM-00` without a day). `visibility` Normal / Private / Hidden; `featured` is stored as the reserved term `__featured` (IndexedDB cannot index booleans). `photoId` names a Memory Lane photograph. `deceased`, `died`, `remember`; `birthdayCalendar` Off / Generic / Named; `aliases`, `distinct`; at most one `self`. |
| circleGroups | id, order, name | User-defined; people hold group IDs. |
| circleBonds | id, from, to, &pair, kind | Parent / Guardian (directed), Partner / Sibling / Chosen family / Other (symmetric); `nature`, `label`, `certainty`, `start`, `end`. `pair` is derived and unique. No self-links or Parent cycles. |
| circleMoments | id, kind, start, updated, *people, *terms | Overlapping chapters; `quotes[]` marked paraphrase or recorded quotation; `private`. |
| circleShared | id, &key, date, [person+date], [table+target], updated | Join rows `person → {table, target}` with `note`, `shared` (manual date) and a sort `date` captured when linked. `key` = `person|table|target`. |
| circleOccasions | id, md, kind, updated, *people | `recurrence` Annual / Once, `year`, `month`, optional `day`, derived `md`; `celebrations[]` per year; `calendar`, `reminders`, `hidden`. |
| circleGifts | id, status, target, updated, *people, *transactions | `budget` is an estimate in minor units; `transactions` are MoneyOS IDs; optional `occasionId`. |
| circleIntentions | id, status, target, updated, *people | `agreed` defaults to false; optional `dreamId` (Before 30). |
| circleGratitude | id, date, updated, *people | `reflection` is private. |
| circleHeritage | id, kind, when, updated, *people, *terms | `body` ≤ 60,000 characters in any script; `storyteller` (person ID) or `storytellerName`; `recorded`, `source`, `reliability`; recipe `ingredients` and `method`; `private`. |

`brainTargets` (and so Life in Chapters references) gain `circlePeople` and `circleHeritage`. The calendar world list gains *Inner Circle*. The shared word splitter now keeps combining marks (`\p{M}`), so Devanagari and other Indic words are indexed whole; this also corrects Career search for such text.

## Phase 5D · Life Admin

Schema v22 adds fifteen stores. Rows have `id`, `created`, `updated`, `refs` (`{table,id}` into an allow-listed set of worlds), and, except reminders, `archived` and `history` (≤30 prior versions). Approximate dates are `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; empty means unknown. A *mask* is at most four letters or digits.

| Store | Holds | Indexes |
|---|---|---|
| `adminInbox` | Captured items: title, details, category, due date, kind of date (none / soft target / hard deadline), priority, status (Open, Waiting, Done, Cancelled, Converted), follow-up, checklist, `convertedTo`. | `status`, `due`, `followUp`, `*terms` |
| `adminDocuments` | Document metadata: name, category, issuer, status lifecycle, issued, expires (or `noExpiry`), derived `expiry` (first possible day), general location, mask, renewal procedure, people, cases, `versions` (earlier issues, never overwritten), notes, inbox `origin`. | `category`, `status`, `expiry`, `*terms`, `*people`, `*caseIds` |
| `adminCases` | Administrative cases: organization, opened, status (Planned, Submitted, Waiting, Blocked, Resolved, Cancelled), mask, contact reference, expected response, follow-up, dated `updates`, actions, outcome, closed, lessons, warranty. | `status`, `opened`, `followUp`, `expected`, `closed`, `*terms`, `*documentIds`, `*people` |
| `adminAppointments` | Purpose, kind (appointment / deadline), date, time, general location, case, document, optional Life Calendar `eventId`, preparation, materials, status, outcome, follow-up. | `date`, `status`, `followUp`, `eventId`, `caseId` |
| `adminPossessions` | Name, category, brand, model, acquired, acquisition (incl. gifted, inherited, borrowed, second-hand), Memory Lane `photoId`, location, condition, ownership status, mask, residence, dated lifecycle `events`, maintenance `schedules` (by months and/or usage, derived `next`), derived `due`, MoneyOS `transactions`, optional `vehicle` (type, description, document links, MoneyOS policy, manual readings, Explorer journeys). No value field. | `category`, `status`, `acquired`, `due`, `residenceId`, `*terms`, `*transactions` |
| `adminWarranties` | Kind, provider, start, end, coverage text, location, contact, status, claims, extensions, transactions. | `possessionId`, `end`, `status` |
| `adminService` | Maintenance and repairs: possession or residence, schedule fulfilled, kind, status, date, provider, outcome, usage reading, transactions, warranty, case. | `date`, `status`, `possessionId`, `residenceId`, `[possessionId+date]` |
| `adminResidences` | Housing: kind, general area, start, end, Life in Chapters entry, Explorer place, lease dates, agreement document, MoneyOS deposits, utilities and services, responsibilities, checklists, cases. | `start`, `end`, `leaseEnd` |
| `adminMemberships` | Organization, kind, type, start, next renewal, cadence, status, ended, cancellation procedure, MoneyOS `recurringId`, mask, recorded renewals. No amounts. | `renewal`, `status`, `recurringId` |
| `adminTemplates` | Checklist templates: kind (Transition kit / Checklist / Emergency), purpose, sections and items (explanation, materials, `dependsOn` within the template, acyclic), `revision`, `builtIn`. | `kind`, `title`, `builtIn` |
| `adminRuns` | Independent instances: template and revision, Life in Chapters entry, start, target, status, item states (Open / Done / Not applicable), item notes, linked documents, cases, goals, completion, reflection. | `kind`, `status`, `templateId`, `target`, `completed` |
| `adminHandbook` | Procedures and references: kind, body, steps, basis (personal / official / mixed; official needs a source), last verified, links, templates, language, private flag. | `kind`, `verified`, `*terms` |
| `adminEmergency` | Emergency references: kind, details, Inner Circle people, document locations, `sensitive` (default true), order. | `kind`, `order` |
| `adminAudits` | Annual Life Audit: year (one live audit per year), sections with items (outcome Unreviewed / Fine / Needs action / Not applicable / Unknown) and `confirmedNone`, goals, reflection. No score. | `year`, `status` |
| `adminReminders` | Reminder preference for a dated record: `key` (`table|id`, unique), lead days, chosen date, muted. | `&key`, `remindOn` |

`brainTargets` gain `adminHandbook` and `adminPossessions`; the calendar world list gains *Life Admin*.

## Phase 6B · Connected Discovery

No new stores or fields. `src/modules/discover/records.ts` describes, for every existing table, its world, record type, canonical route, safe title, privacy tier and searchable fields; `graph.ts` lists which existing fields are relationships. Canonical references remain `{table, id}`. A reference to a merged Inner Circle person resolves through `circlePeople.aliases`. `circleShared.date` is a derived sort value that follows the source record's date.

## Phase 6C · Universal Capture

No new stores or indexes. Three optional fields on `brainEntries` support the Atlas Inbox: `intended` (the world an inbox item probably belongs in), `awaiting` (waiting on something) and `capture` (`{ action, table, id, at }`: what the item became when processed). Captured records are ordinary rows in their world's tables, written through that world's repository. The ID of a captured record is the capture draft's ID, which makes saving idempotent. See [Universal Capture](UNIVERSAL_CAPTURE.md#data-changes).

## Phase 6D · Evidence Layer

No new stores, indexes or fields. Schema v22 is unchanged. Evidence Packets, comparisons and exports are never saved by Atlas.

Release 8 writes ZIP v21. Its content is the same as ZIP v20 from a 6D build. The number changed so that older builds refuse a backup they could only restore incompletely.

- `pressEditions` may now name two more departments, `people` and `practical`, and eight more source kinds: `moment`, `occasion`, `shared`, `gratitude`, `heritage`, `adminCase`, `adminRun` and `adminService`. Only an edition that uses them contains them, and builds before 6D cannot read such an edition.
- Records made from an inbox item use ids of the form `inbox-<item id>~<8 characters>`. They are ordinary ids to every other part of Atlas.

### What Atlas keeps of a photograph

Atlas keeps two JPEG copies: one resized so its longest side is at most 1920 px, and a thumbnail of at most 360 px. Camera metadata is not carried over. **The original file is not kept**, and no backup contains it. Keep originals in your own photo library. Storing originals belongs to a later durability phase.

## Phase 7A · Editorial Renaissance

No new stores or indexes. Schema v22 is unchanged. `pressEditions` gains optional fields, so every older edition is valid as it is:

| Field | Holds |
|---|---|
| `purpose`, `tone`, `byline`, `favorite` | What the edition is for, and notes about it |
| `layout` | Style, columns, spacing, cover placement, photograph size and page breaks. Required when `layoutVersion` is 2. |
| `crops` | For each photograph: frame and focal point in per cent. Never a picture. |
| `credits` | Nature, origin and evidence of the front and back page |
| `backTitle`, `backDeck` | Headline and standfirst of the back page. Only `layoutVersion` 2 may have them. |
| `articles[]` | `kind`, `department`, `deck`, `byline`, `attribution`, `photos` (ids), `arrangement`, `entries`, `figures` (metric keys), `nature`, `origin`, `evidence` |
| `bridge` | The last prompt's choices, fingerprint and evidence, and the proposals read from answers. Removed on publishing. |

`issueCards` (derived) gains `purpose`, `subtitle`, `cover` (an id) and `favorite`. The backup format is ZIP v22; see [Editorial Renaissance](EDITORIAL_RENAISSANCE.md#storage-and-backups).

## Phase 7B · Keepsakes

Schema v23 adds one store and changes no other record. Index: `id, date, state, mark, updated, *photoIds`.

| `keepsakes` field | Holds |
|---|---|
| `kind`, `design`, `size`, `renderer`, `long`, `scene` | What it is and how it is drawn |
| `art` (optional) | How the engraving is drawn: `season`, `light`, `moon` (0 to 7) and `seed`. Absent on the earliest pages. |
| `inked` (optional) | Photographs are printed in Atlas ink |
| `title`, `subtitle`, `reflection`, `message`, `place` | The owner's words |
| `quote` | A verbatim part of a record, its credit and its reference |
| `source` | What a postcard was made from |
| `leaves[]` | One day, or two for Then & Now: `date` at its recorded precision, `through`, `items` (reference, category, text), `figures` (metric, label, value), `photos` (reference, caption, SHA-256 fingerprint, size) |
| `state`, `kept`, `mark` | Draft or Kept, when, and a hash that stops the same page being kept twice |
| `revises`, `favorite` | The page this one is a revised copy of; a favourite |
| `date`, `photoIds` | Copied from `leaves` for the index, and checked against them |

The text and figures are copies made on the day of keeping. The references may point to records that no longer exist, and such a row stays valid. **Photographs are never copied into this store.**

## Phase 7C · [Life Wrapped](ATLAS_LIFE_WRAPPED.md)

Dexie v24 adds `yearbooks` (drafts and kept retrospective snapshots indexed by date, state, fingerprint, update and photograph IDs) and `yearbookStyles` (named styles indexed by update). A revision points to its original. A book is an artifact and contributes no new activity to reports. The v23 keepsake rows are unchanged.
