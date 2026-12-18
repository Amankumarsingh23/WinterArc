# Universal Capture and Action Infrastructure (Phase 6C)

Universal Capture lets the owner record something from anywhere in Atlas, in a few seconds, in the world that owns it. Every capture goes through one registry of narrowly scoped actions. Each action validates its input, shows a preview that writes nothing, checks for duplicates, saves through the owning world's own repository, reads the record back, and returns a receipt with a link and a safe undo.

Branch `atlas-universal-capture`, built on Phase 6B (`d348d96`). IndexedDB schema v22 and ZIP backup format v20 are unchanged. Three optional fields were added to Second Brain entries (see [Data changes](#data-changes)).

The action registry and lifecycle are specified in [ACTION_CONTRACT.md](ACTION_CONTRACT.md).

## Where it lives

| Piece | File | Role |
|---|---|---|
| Action descriptors | `src/modules/capture/catalogue.ts` | The Action Registry: 56 actions and 12 navigation shortcuts. It imports no repository, so the palette and the desk can list actions without loading any world. |
| Kernel | `kernel.ts` | Field validation (unknown keys rejected), defaults (today in the workspace time zone, the active arc), the `CaptureError` codes and the receipt type. |
| Engine | `engine.ts` | Lifecycle: `prepare` (read-only preview) → `commit` (confirm, re-check, write, read back) → `undo`. Lazily loads one handler per world. |
| World handlers | `handlers/*.ts` (18 files) | Each calls its world's existing repository: the same validation, rollups and invariants as that world's own editor. |
| Canonical selectors | `selectors.ts` | Books, titles, problems, concepts, domains, hobbies, projects, places, accounts, categories, people and arcs, by label only. Hidden people and MoneyOS role categories are never offered. |
| Atlas Inbox | `inbox.ts` | A projection over Second Brain's inbox and Life Admin's inbox. See [Atlas Inbox](#atlas-inbox). |
| Batches | `batch.ts` | Several activities, each saved on its own. |
| Assistant contract | `contract.ts` | Provider-independent, deny-by-default interface for a future assistant. No model is integrated. |
| Preferences | `preferences.ts` | Recents, favourites and templates in `localStorage`, separately for the personal and demo workspaces. |
| Screens | `CaptureDialog.tsx`, `Capture.tsx`, `CaptureForm.tsx`, `capture.css` | The Command Desk dialog and the Capture Notebook (`/atlas/capture`, with Inbox, Batch and Templates). |
| Global entry | `src/atlas/GlobalCapture.tsx`, `src/atlas/capture-trigger.ts` | Mounted beside the command palette. `openCapture()` opens the desk from anywhere and loads it only then. |
| Visibility | `visible.ts` | Hides actions of worlds hidden in the launcher and Vitality kinds hidden in Vitality's settings. |

## Audit of what existed

| Capture path before 6C | What it did | After 6C |
|---|---|---|
| Winter Arc Quick log (`/?capture=1`) | Journal, reading and ritual logging inside the Winter Arc screen. | Kept, unchanged. Atlas Home now has a **Quick capture** button for Universal Capture and a separate **Winter Arc log** link. The desk also offers it as a shortcut. |
| Command palette | About 80 links that open world editors (`?action=add`, `/new` routes). | Kept. The palette also has **Capture anything**, and while typing it lists up to 8 matching actions (*Capture · …*) after the existing results. These open the desk over the current page. |
| World quick-entry sheets | Vitality `?log=`, Library and Cinema `?action=`, Memory Lane `?capture=`, Second Brain `/capture`, Life Admin inbox. | Kept. The same operations are available as actions; each action calls the same repository functions. |
| Second Brain inbox | Entries with `inbox: true`. | Became the general half of the Atlas Inbox. |
| Life Admin inbox | Practical tasks with Open, Waiting, Converted, Done and Cancelled states, and `convertedTo`. | Shown in the Atlas Inbox with its own conversion workflow; processed in Life Admin. |
| Cinema Smart Import, MoneyOS statement import, Data Studio | Bulk or network-backed imports. | Offered as shortcuts only. |

Nothing in these paths was shared: no common validation, previews, duplicate checks, retries or receipts. Each was correct for its own world, and stays so.

## Coverage matrix

All 20 world labels used by Connected Discovery and the Day Machine.

| World | Actions in Universal Capture | Kept in the full editor (shortcut) | Not offered, and why |
|---|---|---|---|
| Lifetime Library | Add a book · Record a reading session · Save a passage | Import many books with Data Studio | Reading progress is never inferred: without a last page, the place in the book does not move. |
| Cinema Club | Add a film or series · Save a YouTube video · Record a screening | Smart Import (fetches from the network) | — |
| Algorithm Workshop | Add a problem to the practice bank · Record a problem attempt · Record a day’s practice count | — | Revision rescheduling stays in the Workshop. |
| Skill Universe | Capture a concept · Record a learning session · Record learning evidence | Review concepts | Reviews reschedule revision cards, which follow the Skill Universe's own rules. |
| Second Brain | Capture an idea · Capture a knowledge entry · Save a quotation · Save a resource or link · Start a decision record · Capture anything to the Atlas Inbox | Import with Data Studio | — |
| Memory Lane | Add a photograph | — | Albums, stories and daily collages stay in Memory Lane. |
| Vitality | Record weight · sleep · hydration · a workout · a sports activity · a meal | — | Check-ins and body measurements beyond weight stay in Vitality. Hidden Vitality kinds are not offered. |
| Journal | Write a journal entry | — | One entry per day and arc (blocked otherwise). |
| Arc Hall | Record a general activity · Mark an arc milestone | Winter Arc daily log | Creating, closing and archiving arcs stay in Arc Hall. |
| Time Capsule | Start a letter to your future self (unsealed draft) | Seal or open letters | Sealing and opening are deliberate ceremonies. A capture never seals. |
| Life in Chapters | Record a life milestone · Record a first experience · Start a life story (draft) | — | Chapters and objects stay in Life in Chapters. |
| Before 30 | Capture a dream or ambition | — | A capture never marks a dream Fulfilled or Outgrown. |
| Explorer | Add a place to the wishlist · Record a visit · Capture a journey idea | — | No coordinates are stored by capture. |
| Playground | Capture a hobby interest · Create a project idea · Record a hobby session · Capture an experiment idea | — | — |
| MoneyOS | Record an expense · Record income · Record a transfer between accounts | Import a bank statement · Record a split, refund, loan or investment | Reconciliation, splits, refunds, loans, investments and currency conversion keep MoneyOS's own workflows. |
| Career Chronicle | Capture an achievement (draft) · Capture a professional project idea · Record a credential or course · Capture a career opportunity (draft) | — | Résumés and evidence publishing stay in Career. |
| Inner Circle | Record gratitude · Record a shared moment · Capture a gift idea · Add an occasion | Add a person | People are added deliberately in Inner Circle, with relationships and privacy. |
| Life Admin | Capture an administrative task · Capture a renewal to arrange · Open an administrative case · Add an appointment or deadline | Catalogue a document | Documents carry locations and identifiers; secrets are refused everywhere. |
| Life Calendar | Add a planned event | — | Plans are saved as Planned, never as done. |
| The Atlas Press | — | Create a monthly newspaper · Continue a draft | Editions are period-bound compositions. Published editions stay frozen; capture never writes to them. |

## How it works

### Entry points

- **Atlas Home**: *Quick capture* opens the Command Desk.
- **Atlas navigation**: a persistent *Capture* item on desktop and in the mobile bottom bar opens the Capture Notebook.
- **Command palette** (Ctrl / ⌘ K): *Capture anything*, and typed matches such as *Capture · Record hydration*.
- **World context**: opened while inside a world, the desk lists that world's actions first.
- **Anywhere in code**: `openCapture({ action, values })` from `src/atlas/capture-trigger.ts`.

### Two directions, evaluated

| | Command Desk | Capture Notebook |
|---|---|---|
| Shape | A small dialog over the current page. Type, arrow keys, Enter, fill, save. | A page: the world-grouped catalogue on the left and the form on the right. |
| Strength | Fast and keyboard-first; you never leave what you were doing. | You can see everything Atlas can capture; good for browsing and for the inbox, batches and templates. |
| Weakness | Discovering actions depends on typing. | Takes you to another page. |

Both are kept, because they serve different moments. The Desk is the default from Home, the palette and worlds. The Notebook is the *Capture* navigation item. They share one form, one registry and one engine.

### The form

- Compact fields with canonical selectors (records by label, never free-typed identifiers).
- Today's date and the active arc are filled in and labelled as defaults in the preview. The active arc is used only when the date falls inside it.
- Low-risk actions save in one step. Moderate-risk and restricted-privacy actions show the preview first. High-risk actions (MoneyOS and Vitality) need an explicit tick.
- Likely duplicates are listed with links. *Confirm*-type duplicates need *Add it anyway*; *block*-type rules prevent the save and say why.
- Errors are announced and focus moves to the first invalid field.
- The receipt names the world and links to the record. *Undo* is offered while it is safe. Restricted records show only their kind, for example "Vitality entry" or "Letter".
- For standard-privacy actions, an unfinished form is kept for the browser session.

### Atlas Inbox

The Atlas Inbox is a **projection, not a new store**.

- **General captures** are Second Brain entries with `inbox: true`, the inbox Second Brain already had. `inbox.capture` writes one.
- **Practical tasks** are Life Admin inbox items. They appear in the same list and keep Life Admin's own conversion workflow (*Open in Life Admin*).

| State | Second Brain entry |
|---|---|
| Unprocessed | `inbox: true`, no `awaiting`, not archived, no `capture` |
| Awaiting | `awaiting: true` |
| Processed | `capture: { action, table, id, at }` is set |
| Archived | `archived: true` |

Processing runs an ordinary action with `inboxId`. In **the same transaction** as the new record, the entry is marked processed with a reference to the result, so it can be processed only once (a second attempt is refused with `already-processed`). If the action fails, nothing is written and the item stays unprocessed. Undoing the capture reopens the item. The owner's text is prefilled into the action's form and stays editable.

### Templates

Templates keep an action's usual choices: selects, references, tags, short text and non-sensitive numbers. They never keep dates, amounts, health measures, photographs, long free text or links. Eight starters (daily reading, DSA practice, learning session, educational video, workout, daily expense, evening reflection, creative project session) contain only a name and an action.

### Several activities

The Batch page collects several previewed activities and saves them in order. There is **no cross-world atomicity**, and the page says so. Each entry is saved in its own transaction and reports *Saved*, *Already saved*, *Needs your confirmation* or *Not saved* with the reason. Retrying is safe: saved entries are found by their ID and are not written twice. High-risk entries are saved only when that entry's confirmation box is ticked.

### Larger imports

Bulk structured data belongs in Data Studio. The desk and Notebook link to it (*Import many books with Data Studio*, *Import many records with Data Studio*), together with MoneyOS's statement import.

### Cross-world visibility

Captures are ordinary records in their world's tables, so they appear wherever those tables are read:

- **Connected Discovery** is rebuilt per table by Dexie's `storagemutated` event: a capture is searchable at once, without a reload.
- **The Day Machine** projects the same tables.
- **Life Calendar** lists planned events.
- **The Atlas Press** reads records when an edition is composed. Published editions are frozen and never change.

Restricted records follow Connected Discovery's tiers: they are never searchable, and receipts show only their kind.

### Correction and undo

There is no blind deletion.

- **Undo** removes a record only if it is unchanged since the capture (its `updated` stamp matches) and nothing links to it. Linked records are found through Connected Discovery's relationship graph and the world's own dependants check, for example a book with reading sessions.
- **MoneyOS** captures are **voided**, never deleted, through MoneyOS's `setVoid`. Balances and rollups stay consistent and the history is kept.
- **Otherwise**, the receipt links to the record, to be corrected in its world.

## Privacy

- Everything is local. No network request is made by capture, and no model or provider is involved.
- Recents and favourites store action IDs only. Templates and drafts never contain sensitive fields, photos, amounts or health measures. Drafts are kept only for standard-privacy actions and only in `sessionStorage`.
- Fields marked `sensitive` use `autocomplete="off"`. Selectors show labels only. The palette lists action names, never records.
- Restricted receipts and previews for assistants hide the values.
- Life Admin's `secretProblem()` refuses labelled passwords, PINs, CVVs and one-time codes, private keys, and complete PAN, 12-digit identity, card or account numbers in Life Admin, Second Brain and inbox text.
- The demo workspace has its own database and its own preferences key (`atlas.capture.v1.demo`).
- Nothing is logged.

## Data changes

Additive, optional fields on `brainEntries` (`src/core/brain-schema.ts`):

| Field | Meaning |
|---|---|
| `intended` | The world the owner thought an inbox item belongs in. |
| `awaiting` | The inbox item is waiting on something. |
| `capture` | `{ action, table, id, at }`: what the inbox item became. |

There are no new tables, indexes or stores. The IndexedDB version stays at 22 and the ZIP format at v20. Backups validate through the same Zod schemas, so the new fields round-trip.

**Downgrade caveat:** an older build drops these unknown fields if it re-saves the entry. A processed item would then appear unprocessed again, though the record it became remains.

## Performance

All capture code is in lazy chunks: the desk, the Notebook, the form, the engine and one chunk per world handler. Atlas Home loads none of it. The palette chunk, already lazy, gains the action descriptors. See [Benchmarks](#benchmarks).

## Verification

All checks ran on the final candidate with `PAGES_BASE=/WinterArc/` and fictional workspaces only. The owner's real workspace was not opened.

| Check | Result |
|---|---|
| ESLint (`eslint .`) | Clean |
| TypeScript (`tsc -p . --noEmit`) | Clean |
| Unit and integration tests (vitest) | 29 files, 228 tests passed (197 before 6C, plus 31 capture tests) |
| Complete serial Chromium suite (one worker) | 119 tests: 113 passed, 6 skipped by design, 0 failed (14.0 min), on the final build. An earlier full run before the last visual fixes also passed (113 passed, 5 skipped). |
| Production Pages build | Succeeded, 239 precache entries |

**Unit tests** (`src/modules/capture/capture.test.ts`, 31 tests, expectations written by hand):
- **Registry:** complete, unique, versioned contracts; option lists identical to the world schemas; no destructive operations; sensitive financial and health inputs marked.
- **Validation:** per-field validation of every field kind; unknown keys refused.
- **Preview:** writes nothing (proved with a `storagemutated` listener).
- **Lifecycle:** a reading session from the current page without inferred progress; the active arc only inside its dates, labelled as a default; confirmation and acknowledgement rules; double submit and retry idempotency; legitimate repeats kept; stale previews refused; repository refusal keeping nothing, then a successful retry.
- **MoneyOS:** exact balanced postings and rollups; zero, ambiguous, cross-currency and wrong-kind input refused; correction by void.
- **Secrets** refused in Life Admin and inbox text.
- **Undo** refused after a change or a new link, and when sessions depend on a book.
- **Every world:** a representative capture saved through each of the 19 worlds' repositories; never fulfilling a dream or sealing a letter; the world's own blocks.
- **Atlas Inbox:** processed exactly once, reopened by undo, preserved on failure; Life Admin items projected without duplication.
- **Batches:** partial failure and safe retry; per-entry confirmation.
- **Cross-world:** visible in Discovery search and the Day Machine at once; restricted captures absent from general search; demo isolation.
- **Assistant contract:** an assistant denied by default and unable to execute; sensitive values hidden from it.

**Browser workflows** (`e2e/capture.spec.ts`, 6 tests):
- The Command Desk by keyboard from Home, the receipt, *Open record*, and the record surviving a reload.
- The palette opening the desk on an action; recents.
- Hydration requiring an explicit tick, its generic receipt without the amount, and undo, verified in IndexedDB.
- The Notebook: the duplicate *Add it anyway* gate, a reading session prefilled with the active arc and previewed as "from page 40 to 60" with *Defaults: Date, Arc*, and a template restoring the chosen category and author.
- The Atlas Inbox: capture, process into an idea with prefilled text, then *Processed* with "Became a record" and no second *Process*.
- A batch of two saved independently.
- Mobile at 390 px without horizontal scrolling, then an offline reload and a capture saved offline.

`CAPTURE_ART=1` writes the screenshots.

**Regression fixes in older specs:**
- `atlas.spec.ts`: the Winter Arc quick log is now opened through its own *Winter Arc log* link on Atlas Home.
- **A real test-helper defect:** `e2e/offline-ready.ts` used `page.waitForFunction` with an async predicate. Playwright treats the returned Promise as truthy, so the helper returned at once, before any service worker controlled the page. Earlier specs passed only because their pages had been open long enough. It now polls with `expect.poll`.

**Defects found and fixed on the way:**
- A batch entry was added with the form's stale draft instead of the prepared one.
- The arc selector showed "Outside any arc" while the engine would apply the active arc. The form now fills in the active arc and today's date, and marks them as defaults unless the owner changes them.
- *Open record* rendered as an empty gold pill, because link colours overrode the button style.
- The Notebook's form was off-screen on phones after choosing an action.

**Skipped tests, each by design:** `capture-bench` (needs `CAPTURE_BENCH=1`, run separately below), `discovery-bench` (`DISCOVER_BENCH=1`), `day-machine-bench` (`DAY_BENCH=1`), the Memory Lane attachment benchmark (`MEMORY_BACKUP_STRESS`), `older-builds` (`ATLAS_OLDER_DISTS`; no backup format changed) and the Release 6 rehearsal (`ATLAS_BASELINE_DIST`; no schema changed).

### Screenshots

`docs/atlas/capture/`: the Command Desk (`desk-desktop`, `desk-mobile`), the Notebook (`notebook-desktop`, `notebook-mobile`), a preview with defaults (`preview-desktop`), receipts (`receipt-desktop`, `receipt-mobile`) and the Atlas Inbox (`inbox-desktop`).

### Benchmarks

`e2e/capture-bench.spec.ts` (`CAPTURE_BENCH=1`) uses the same **105,800-record** fictional workspace as Phase 6B (now in `e2e/bench-seed.ts`): 300 books, 15,000 reading sessions, 1,000 titles, 8,000 screenings, 2,000 problems, 6,000 attempts, 500 concepts, 6,000 learning sessions, 5,000 photographs, 2,000 journal entries, 10,000 notes and 50,000 MoneyOS transactions. Medians of three runs on the same machine, Chromium, production build. The baseline is Phase 6B `d348d96`, built and served the same way (`CAPTURE_BENCH_BASELINE=1`). Gzip sizes are computed from the served files with Node's default gzip level.

| Measure | 6B baseline `d348d96` | 6C candidate |
|---|---|---|
| Home startup | 466 / 482 / 502 ms (three sessions) | 485 / 492 / 501 ms (three sessions) |
| Initial JavaScript, raw | 422,069 B (19 files) | 423,527 B (19 files), +1,458 B (+0.35%) |
| Initial JavaScript, gzip | 137,540 B | 137,998 B, +458 B (+0.33%) |
| Entry chunk, raw / gzip | 284,203 B / 90,784 B | 285,415 B / 91,187 B |
| Capture code loaded on Home | — | None |
| Open the Command Desk (first open in a page, loads its chunks) | — | 460 ms |
| Filter actions ("reading session") | — | 154 ms |
| Open the reading-session form (300-book selector filled) | — | 121 ms |
| Filter the book selector | — | 131 ms |
| Preview, including the duplicate check (15,000 sessions in the workspace) | — | 79 ms |
| Save, verify and read back | — | 107 ms |
| Capture then first search in Discovery (includes building the index in a new tab) | — | 1,927 ms |
| Capture Notebook (cold page load) | — | 485 ms |
| Atlas Inbox (cold page load, scans 10,000 Second Brain entries) | — | 1,626 ms |
| Batch of five ideas, save | — | 124 ms |

Home startup differs by less than the run-to-run spread on this machine, so it is reported per session rather than as one figure. The baseline measured 466, 482 and 502 ms in three sessions, and the candidate 485, 492 and 501 ms. The first candidate build loaded one extra small icon chunk on Home; Home now reuses icons it already loads, so both builds load 19 files.

Lazy chunks (raw / gzip):
- action descriptors: 44.7 KB / 10.9 KB, loaded with the palette or the desk;
- engine and form: 30.2 KB / 10.3 KB;
- desk: 5.1 KB / 2.1 KB;
- Notebook pages: 17.0 KB / 5.5 KB;
- styles: 10.0 KB / 2.6 KB.

Each world's handler loads only when one of its actions is first used. The command palette chunk grew by 0.6 KB raw.

## Older builds and the inbox (Phase 6D)

Builds before 6C open the same database but do not know the fields `intended`, `awaiting` and `capture`. If such a build saves an inbox item, those fields are lost. Without them the item could be processed twice.

- A record made from an inbox item now carries the item's id in its own id: `inbox-<item id>~<8 characters>`. Older builds never change ids.
- Processing looks for that id first. If it exists, Atlas refuses to process the item again (`reconcile`).
- The Atlas Inbox lists such items and offers **Restore processing notes**. It restores only what the id proves, and says the original action is unknown.
- Similar text or dates are never treated as proof. An item whose record was deleted, or that was processed elsewhere, is left for the owner to decide.
- `intended` and `awaiting` cannot be recovered. They are only notes.

**Limit:** items processed in a 6C development build have no such id and cannot be recognised. Atlas does not guess or write a processing history for them. Production was still Release 7, so no production item is affected; only a workspace used with a 6C development build can be.

From Release 8 complete backups are ZIP v21, which Release 7 refuses. Before that, Release 7 accepted such a backup and silently left out `intended`, `awaiting` and `capture`.

**Earlier offline tests.** The corrected `e2e/offline-ready.ts` is used by every offline test. The whole suite, including the older worlds' offline tests, was run again with it for 6D. Results are in [Evidence Layer](ATLAS_EVIDENCE_LAYER.md#verification).

## Known limitations

- **Photographs.** Memory Lane captures go through the existing photo pipeline, which stores a 1920 px JPEG display copy and a thumbnail, not the original file. Photographs are not offered in batches or inbox processing.
- **Navigation-only operations.** The shortcuts in the coverage matrix (Smart Import, skill reviews, sealing letters, Press editions, statement imports, complex MoneyOS transactions, people and documents) open the full editor rather than a compact form.
- **Inbox scale.** The inbox projection scans Second Brain entries; it is fast at 10,000 entries but is not indexed by state.
- **Undo is cautious.** A record that has been edited or linked since the capture can no longer be undone from the receipt.
- **Assistant contract.** Pending previews and confirmation tokens live in memory and expire after 10 minutes.
- **World entry points.** Worlds do not yet show their own capture buttons; the desk orders a world's actions first when opened from inside it.
