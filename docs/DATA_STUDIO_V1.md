# Atlas Data Studio · contract v1

Open Settings → Data Studio or use Import / Export in Reading Room, Cinema Club or Algorithm Workshop. The command palette also opens the studio. The demo workspace has separate data and history.

Playground adds safe catalogue contracts for Hobby catalogue and Creative project ideas. They support versioned JSON/CSV field previews, Copy AI Prompt, duplicate preview and transactional undo through the existing Studio journal. Rich history entries, photographs, relationships, experiments and session imports are intentionally unsupported until a maintainable relationship-aware contract exists; users can capture those records in Playground itself.

## Move records

1. Choose a dataset. Open Fields & allowed values to see the canonical choices and defaults. Download either template, or copy the field-only prompt into a writing tool. Copying sends no workspace records. Supply only material you intend to share with that tool.
2. Choose a UTF-8 file or paste text. Each import accepts 1–5,000 records, up to 100 source columns and 10 MiB of UTF-8 text. Supply one dataset per batch.
3. Map headers to unique fields. Check ignored columns. An empty value never requests deletion. IDs for linked rows must already exist in this workspace. Import parent catalogues first, then use their exported IDs for activity. Do not guess historical dates.
4. Preview shows 20 rows at a time. New valid rows start on Add. Matches, file repeats and errors start on Skip. Inspect or edit a row to compare with its match. Applying edits rebuilds the preview and resets decisions. Bulk actions affect all pages and only eligible rows. Select Update for one matching destination, or Add for a genuinely separate row when allowed. Resolve repeated updates targeting the same ID by selecting one. Confirm the counts and destination.
5. History records successful batches. Undo reverses an entire batch after checking stored values and links. If data changed, review the affected records directly. Failed imports leave no partial records.

## Interchange

Versioned JSON contains version 1, dataset (exact key below) and records (an array of objects). A plain array of objects is also accepted as unversioned input. No backup manifest is accepted. Use JSON for structured arrays and exact IDs. Supported fields include id and created. Atlas assigns these when absent and maintains updated locally. References use exact IDs and never join on ambiguous titles. Existing rows keep their canonical IDs and creation timestamps on update. Omitting a value, null, a blank string or an empty list preserves an existing value. Use the owning editor to clear fields.

CSV or TSV needs a unique nonempty header row. Double quotes enclose delimiters and embedded newlines. Double an embedded quote. Use ISO calendar dates, UTC timestamps, true/false, decimal numbers and JSON arrays or pipe-delimited lists. CSV exports use JSON arrays and quote every cell. Text starting with spreadsheet formula syntax, control prefixes or an apostrophe gains a protective apostrophe. Keep the reserved _atlasEscaping column to reverse this on import. Other CSV sources keep their apostrophes. Spreadsheets can change dates, whitespace, leading zeros and numeric IDs. CSV cannot distinguish null, missing and empty fields. Split oversized exports before importing.

Both exports omit notes, cinema reviews, solutions, code, approaches, mistakes, revision notes and reading concepts unless explicitly included. Descriptions, titles, tags, references and ratings can themselves be sensitive. Exports include the whole selected dataset. Use full backup for attachments, unsupported fields or datasets, complete relationships and published issues.

## Registered datasets

The authoritative field list, defaults, match keys and help live in src/modules/studio/contracts.ts. Types, required fields, ranges and enums derive from the owning Zod schemas. All seven contracts support insert, update and export. Each supports ID matches. Additional matches below are possible duplicates. A source identifier collision cannot be added separately.

| Key | Owner and required input for new records | Matching and references |
| --- | --- | --- |
| media | Cinema Club · title, type, reference for YouTube Video | Title, type and year. Canonical YouTube ID. Watchlist by default. No automatic metadata requests. |
| watch | Cinema Club · mediaId, date | Existing title, date, season and episode. Supply only known minutes and episode data. |
| books | Lifetime Library · title, category, start | Title, author and edition. Planned by default. No ISBN field. Supply an actual catalogue or planned start. Page total zero means unknown. |
| readingGoals | Lifetime Library · title, start, end, kind, target | Title, kind, interval and bookId. Single-book goals require an existing book and target 1. |
| reading | Lifetime Library · bookId, date, from, to, pages | Book, date, positions, pages and position mode. Chapters must belong to that book. Rereads retain position. Corrections use set. Use zero and pagesRecorded false for unmeasured pages. |
| problems | Algorithm Workshop · title, platform | Platform and externalId via externalKey, or title and platform. Supply existing patternIds and conceptIds. Defaults to To try. |
| attempts | Algorithm Workshop · problemId, date, outcome | Existing problem, date, outcome and occurred, plus unique submission when supplied. Use Codeforces:123 for submission 123. Optional roadmapId and contestId must exist. |

Use arcId only for an existing arc. An established historical association cannot be replaced. Catalogue completion alone never creates activity or supplies completion dates. DSA quick counts stay in their legacy store. Importing an attempt never turns an aggregate into named solves. Existing analytics read the original module tables. Published newspaper editions are never rewritten.

## Storage and recovery

Dexie schema 16 adds importJournal with primary key id and index at. No canonical store or historical record is rewritten during upgrade. This is private device-local history. The most recent ten successful batches retain counts, timestamp, dataset and before/after values, which may include existing private material. Storage quota errors abort the transaction. Undo consumes the entry. ZIP v14 and earlier restore support stays independent. Backups include imported canonical rows and exclude the journal. Merge and replace clear it atomically to avoid replay against another timeline.

Undo checks after-images, scans canonical records for matching ID values before deleting inserts, and restores updates through the owning repository. An unrelated identical string may conservatively block removal. Textual mentions and external files are outside link checks. New links or incompatible changes can prevent undo. The journal is short-term recovery, not a substitute for backups.

## Developer guide · v1

The lazy /settings/studio route loads contracts, local parsing, preview and journal code together. No adapter is needed on Home. Keep UI selection tied to the workspace passed to the engine. The file reader never executes imported content.

1. Register one owning dataset in contracts.ts with its canonical database key, supported columns, defaults, natural match and field rules. Extend the field renderer for new types. Keep private fields out of default exports. Version incompatible formats separately and reject unknown versions.
2. In engine.ts resolve foreign keys from the owning stores. Add source identity rules, business checks, distinct insert/update eligibility and canonical normalization. Reuse the module schema. Supply explicit dates for historical activity.
3. In journal.ts register the owner save function. For optimized inserts use a repository batch method enforcing identical constraints. All repository work must join the existing Dexie transaction. Never fetch or schedule external work during commit. Commit rebuilds the preview under the write lock, checks matches and selected payloads, then writes results and journal together. Undo uses the same transaction boundary.
4. Exercise round trips, stale previews, reference failures, rollback, privacy and safe undo on fictional databases. Add the world shortcut and command keywords. Test mobile, offline and earlier backup recovery. Do not add a new importer or change production routing.

## Branch isolation

This checkpoint starts from atlas-before-30 at f5056ba26d5526a6c103580b562c989b5a200b9e. The original WinterArc checkout retained pending changes in core/database.ts, Library.tsx, library-forms.tsx, library.test.ts, reading-model.ts, library/repository.ts, winter-arc/forms.tsx, model.ts and screens.tsx plus reading-plan.ts, syllabus.ts and public/reading-2027. They implement category expansion, goal measures and the 2027 plan. A separate release commit c16f972 already exists for those changes. No files from that change were copied here. Release 5.1 reconciles the checkpoint with c16f972. The Library contracts inherit all 33 categories and the books, pages, book, days and minutes goal measures. The opt-in plan remains separate from Studio history. Do not replace a production workspace with this development build.

## Phase 4B · Explorer

The Explorer places dataset supports catalogue and wishlist import, update, undo and export. Supply title and category. Status defaults to Wishlist. Possible duplicates match title, country, region and city. Latitude and longitude must arrive as a pair. Default exports omit exact coordinates, address, motivation and reflection. Titles, tags, descriptions, source URLs, regions and cities can still reveal location. Catalogue status creates no journey or stamp. Use workspace backup for journeys, ordered stops, archives, photo references and cross-world links. Standalone journey import awaits safe multi-record reference mapping.

## Phase 5A · MoneyOS

Four datasets join the registry, owned by MoneyOS: `moneyAccounts`, `moneyTransactions`, `moneyGoals` and `moneyValuations`, in CSV and JSON. Account imports seed the default categories first. Transaction rows must carry balanced postings and pass the same type rules as the ledger. A ledger row updates an existing transaction only by exact ID; a row with the same date, first account and amount is flagged as a possible duplicate and starts on Skip, but is never assumed to be the same transaction. Previews read only the existing transactions on the batch's dates and IDs, not the whole ledger. Ledger rows commit in one batch together with their rollups. Undo refuses when a reconciliation was recorded after the batch on any touched account. `description`, `receipts`, `mask` and `institution` are private fields.

MoneyOS's own statement importer (`#/atlas/money/import`) builds on the same preview, commit and undo. It maps date, description, debit, credit or a single signed amount, running balance and reference columns; reads DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD MMM YYYY, YYYY-MM-DD and MM/DD/YYYY only in the format chosen; accepts Indian and international grouping, ₹ and Rs., parentheses and Cr/Dr; reports total money in, money out and net change; checks the running balance in either order; and can post selected rows as transfers with another own account. Nothing is uploaded.

## Phase 5B · Career Chronicle

Five datasets join the registry, owned by Career Chronicle: `careerExperiences`, `careerProjects`, `careerAchievements`, `careerCredentials` and `careerOpportunities`, in CSV and JSON. Role periods, interview stages and metrics are JSON arrays in a cell. `experienceId` and `projectId` must name existing records. An achievement with the same title, date and experience is only a possible duplicate and starts on Skip; nothing is merged automatically. Achievement search terms are derived on import. `reflection`, `feedback`, `offerEstimate` and `rationale` are private fields. Goals, decisions, reviews, résumés, stories, journal entries and cross-world `refs` are not importable. No AI service or résumé parser is involved: prepare rows from a master résumé yourself or with Copy AI Prompt.

## Phase 5C · Inner Circle

Five datasets: `circlePeople`, `circleOccasions`, `circleHeritage`, `circleGifts` and `circleGratitude`, in CSV and JSON. Lists (groups, interests, people) are `|`-separated in CSV. `people` and `groups` must name existing records. A matching name, or title and date, is only a possible duplicate and starts on Skip; nothing is merged automatically (merging is a reviewed action in Inner Circle). Birthday keys, occasion month-days and search terms are derived on import, and Unicode text is kept exactly. Templates and the Copy AI Prompt use fictional people and warn against sending real people's details to an AI service. `notes`, `preferences` and `reflection` are private fields. Undo is refused while other records reference the batch. Family relationships, chapters, intentions, shared-story links and cross-world `refs` are not importable; a family-graph import is deferred until cycle and inverse checks can run across the file and the workspace together.

## Phase 5D · Life Admin

Six datasets: `adminDocuments`, `adminPossessions`, `adminMemberships`, `adminWarranties`, `adminCases` and `adminTemplates`, in CSV and JSON with field documentation, templates and the Copy AI Prompt. Every dataset's rules end with a warning to use fictional examples with external AI and never send real document numbers, addresses, account details or passwords. Rows are derived exactly as a save would be (search terms, document `expiry`, possession `due`) and are refused when they contain secret-looking text or a mask longer than four characters. `people` must resolve to Inner Circle and `possessionId` to the Household Registry. Template `sections` are JSON and their dependencies must be acyclic; importing a template never changes checklists already started. Location, contact, cancellation, lessons, outcome, coverage and a document's renewal procedure are private fields, left out of default exports. **Not importable**: inbox items, appointments, service history, residences, runs, handbook, emergency references, audits and reminders.

## Phase 6C · Universal Capture

Universal Capture is for one record, or a few, at a time. Larger structured imports stay in Data Studio: the capture desk and Notebook link here (`/settings/studio`, and `?dataset=books` for books), and to MoneyOS's statement import. Records captured through Universal Capture export, import and undo in Data Studio like any other row. The optional `brainEntries` fields `intended`, `awaiting` and `capture` pass through the existing schema.
