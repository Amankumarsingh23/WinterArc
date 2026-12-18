# Life Admin (Phase 5D)

*The Steward's Office.* A calm catalogue of the practical side of life at `#/atlas/admin`: where documents are and when they need renewing, applications and requests still waiting, the household and its maintenance, memberships, housing, life transitions and the procedures you have learned. It is a document **locator**, not a vault. It holds no scans, passwords, codes or full numbers, assigns no monetary values, files nothing and contacts no one.

Branch `atlas-life-admin`, built on the accepted Inner Circle checkpoint `e578230` (which contains Career Chronicle `7f040f5`, MoneyOS `5e4a275` and production Release 6 `a637b25`). Development schema **v22**, backup **ZIP v20**. Not deployed, not merged into `main`.

## Data ownership

Fifteen typed stores, listed with their indexes in [`DATA_MODEL.md`](DATA_MODEL.md#phase-5d--life-admin). What Life Admin owns, and what it only points at:

| Concern | Authoritative record | Life Admin keeps |
|---|---|---|
| Purchases, repairs, deposits, warranties bought | MoneyOS transactions | Links by ID (`transactions`, `deposits`). Never creates, edits, totals or deletes a transaction. |
| Insurance renewals | MoneyOS policies | Reads `renewal` for the Observatory; a vehicle may link its policy. |
| Subscription cost and payment dates | MoneyOS recurring items | A membership may link `recurringId`; the subscription then appears once, as the membership. No amounts. |
| Professional credentials | Career Chronicle | Reads `expires` for the Observatory. |
| People (emergency contacts, helpers, document holders) | Inner Circle | Person IDs only. |
| Photographs of possessions | Memory Lane | `photoId` only; deleting a possession never deletes the photograph. |
| Homes as chapters and places | Life in Chapters, Explorer | `lifeEntryId`, `placeId`; Life Admin holds lease dates, utilities and responsibilities. |
| Appointments already in the calendar | Life Calendar | `eventId`; such an appointment is not projected a second time. |
| Document metadata, cases, inventory, schedules, service history, checklists, handbook, emergency references, audits | **Life Admin** | Typed stores with history. |

Every record keeps `refs` to other worlds (allow-listed tables), `archived` and a 30-snapshot `history`. Saves are optimistic: a stale tab cannot overwrite a newer save. Deletion clears references inside Life Admin and never follows them anywhere else.

## Rooms

Steward's Office (landing) · Inbox · Documents · Renewals (Observatory) · Cases · Appointments · Household · Maintenance · Warranties · Housing · Memberships · Transition Desk · Checklists · Handbook · Emergency · Annual audit · Time Machine · Wrapped · Search · Print.

- **The Steward's Office** shows the *Life Readiness Board* (four counts: needs attention, coming up, waiting on others, in the inbox — never a score), quick capture, *Needs attention* (reminders reached, hard deadlines within a week, follow-ups due, appointments awaiting an outcome), *Coming up* (120 days), *Waiting on others*, transitions in progress, household maintenance, *Expiry not recorded*, recent activity and the drawers to every room. Status words are calm; nothing is red.
- **Administrative inbox.** Capture first, sort later. An item converts to exactly one document, case, maintenance task, appointment, or an item in an active checklist. The new record keeps the original words (`origin`), the inbox item records what it became, and a second conversion is refused. An appointment needs a real date.
- **Document Archive.** Categories, issuer, issue and expiry (exact, approximate or unknown; *does not expire* is a separate, explicit choice), the status lifecycle (Planned acquisition, Application submitted, Awaiting issuance, Active, Renewal required, Expired, Replaced, Lost; archive separately), a general storage location, a four-character mask, the renewal procedure, related people and cases. *Record a renewal* needs the tick *I have received the renewed document*; the previous issue becomes a version and is never overwritten. Atlas never marks anything approved or renewed by itself.
- **Renewal Observatory.** Every renewal date from Life Admin, MoneyOS and Career over 30 days to two years, grouped by month, filterable by world. Each row shows the actual date and, separately, the reminder date (default lead per kind, or your own lead or date, or muted). Unknown expiries are listed as unknown. Month ends and 29 February are clamped and the anchor day restored (31 Jan → 29 Feb → 31 Mar). Reminders appear when Atlas is open; there are no background notifications.
- **Administrative cases.** Organization, masked reference, contact reference (never contacted), expected response, follow-up, a dated timeline, required actions, outcome, closing date and lessons; Inner Circle people who help. Statuses: Planned, Submitted, Waiting, Blocked, Resolved, Cancelled (plus archive).
- **Appointments and deadlines.** Purpose, date, optional time, general location, preparation checklist, materials, outcome and follow-up; optionally linked to an existing Life Calendar event so there is only one calendar entry.
- **Household Registry.** Possessions with category, brand, model, acquisition (purchased, gifted, inherited, borrowed, second-hand, made), approximate acquisition date, a Memory Lane photograph, general location, condition, mask, residence and MoneyOS links. *The Story of My Possessions* is the dated lifecycle (Acquired, In use, Stored, Lent, Under repair, Replaced, Sold, Donated, Lost, Retired, condition changes, notes) together with its service history. No value is ever computed.
- **Maintenance, warranties and vehicles.** Schedules repeat every few months and/or every so much use. A date-based schedule is due from its last service (or an exact acquisition date); recording a service that fulfils a schedule updates it in the same transaction. Usage-based schedules use only readings you enter and never invent a date. Warranties hold claims and extensions and never infer eligibility. A vehicle is a possession with a vehicle section: type, description, links to registration, pollution certificate and licence documents (metadata only), a MoneyOS insurance policy, manual readings and Explorer journeys. No registration or licence numbers, no tracking.
- **Housing.** Residences by general area, lease dates, agreement document, MoneyOS deposits, utilities and services (masked), responsibilities, related checklists and cases; linked to Life in Chapters and Explorer rather than duplicating them.
- **Memberships and subscriptions.** Organization, kind, next renewal, cadence, status, cancellation procedure, MoneyOS recurring link. *Record a renewal you have confirmed* moves the date by one cadence; nothing renews or cancels automatically.
- **Transition Desk and checklist library.** Ten starter kits: university graduation, joining a first job, changing employers, moving to another city, setting up a new apartment, international travel, buying a vehicle, setting up a household, annual administrative review, emergency preparedness. Each is labelled *a starting point to adapt … check official sources*; they are generic and Indian-oriented, not legal requirements. Templates have revisions; starting one creates an independent instance that records the revision. Items can be Done or Not applicable, have due dates, notes and links, and may depend on other items (an item cannot be completed while its prerequisites are open). Runs can be paused, completed, cancelled, archived and resumed.
- **Personal Handbook.** Procedures, household instructions, maintenance guides, relocation lessons, document practices, references and frequently needed information, in any language. Each entry is labelled personal experience, official source (which then requires a source) or mixed, with a last-verified date and links; private entries stay out of the Steward's Handbook unless included.
- **Emergency preparedness.** Contact references (Inner Circle people), document locations, essential services, device recovery steps, instructions for trusted people, household preparedness and backup readiness. Cards are *sensitive* by default. The page and the printed sheet say plainly that Atlas lives in one browser and may be unavailable if that device is lost.
- **Annual Life Audit.** A voluntary review built from what is recorded: documents, renewals, insurance and credentials, open cases, maintenance, memberships, emergency references and backup readiness. Each item is Unreviewed, Fine, Needs action, Not applicable or Unknown. An empty section reads *nothing recorded* until you confirm there is genuinely nothing. One live review per year; older reviews are kept. No score.

### Signature experiences

| Experience | Route | Notes |
|---|---|---|
| Life Readiness Board | Office | Counts and lists only. |
| Document Locator | `documents`, `search` | Titles and categories are searchable in any script; locations, masks and notes are not indexed. |
| Renewal Observatory | `observatory?days=&world=` | Actual and reminder dates side by side. |
| The Story of My Possessions | `household/:id` | Lifecycle, condition changes and service history. |
| Transition Desk | `desk`, `runs/:id` | Kits, independent instances, dependencies. |
| Personal Handbook | `handbook` | Sources and last-verified dates. |
| Administrative Time Machine | `machine?at=` | What the records showed on a past date: the issue valid then, possessions held then, residences, open cases, memberships, warranties, transitions. Later statuses are never applied backwards; undated records are counted, not guessed. |
| Life Admin Wrapped | `wrapped?year=` | Cases resolved, transitions completed, maintenance, renewals, acquisitions, appointments kept. Its print lists counts only unless private details are included. |
| Steward's Handbook | `print/handbook` | Chosen handbook entries and checklist templates; private entries excluded by default. |

Printable documents: Steward's Handbook, a transition checklist (`print/run/:id`), household inventory, emergency reference sheet, annual review (`print/audit/:id`) and Wrapped. Each offers A4 or Letter, browser print, Markdown and plain text, *Choose what to include*, and *Include private details* off by default. The emergency sheet goes further: titles and details of non-sensitive cards start selected; names, document locations and every field of a sensitive card print only when ticked one by one.

## Cross-world integration

- **Life Calendar and the Day Machine:** a *Life Admin* world with generic labels only (*Appointment*, *Administrative deadline*, *Follow-up*, *Document expiry*, *Warranty ends*, *Membership renewal*, *Lease ends*, *Maintenance due*, *Transition target*). Never a title, organization, location or note; excluded from resurfacing.
- **MoneyOS, Career, Inner Circle, Memory Lane, Life in Chapters, Explorer:** see *Data ownership* above. Every reference opens the record in its own world.
- **Second Brain and Life in Chapters** can reference handbook entries and possessions.
- **Before 30, Playground, Arc Hall, Time Capsule:** available as `refs` on records (dreams, creative projects, hobbies, arcs, letters). Sealed letters remain sealed.
- **Atlas Home and global search** show the launcher tile and seven commands (capture, new document, new case, new possession, renewals, Transition Desk, handbook), hidden when Life Admin is hidden; never records.
- **The Aman Times:** no Practical Life department in this phase (added, opt-in, in [6D](ATLAS_EVIDENCE_LAYER.md#newspapers-and-the-day-machine)). Published editions are untouched by Life Admin deletion and survive the ZIP v20 round trip (tested).

## Design

Two directions plus Compact, chosen per device: **The Steward's Office** (default: a desk with a readiness board and a walnut cabinet of brass-handled drawers) and **The Life Almanac** (slate blue, an A–Z index beside a timeline of the months ahead). See [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md#phase-5d--life-admin-directions). The Office is the default because capture and *what needs care* come first; the Almanac suits looking ahead month by month. Screenshots at 1280 and 390 px: [`atlas/life-admin/`](atlas/life-admin/) — `office-home`, `almanac-home`, `compact-home`, `*-documents`, every room, and `print-*` (Steward's Handbook, transition checklist, household inventory, emergency sheet, annual review, Wrapped).

## Data Studio

Six datasets — documents, household inventory, memberships and warranties (the renewal records), cases and checklist templates — described in [`DATA_STUDIO_V1.md`](DATA_STUDIO_V1.md#phase-5d--life-admin).

## Privacy

See [`PRIVACY_AND_BACKUPS.md`](PRIVACY_AND_BACKUPS.md#phase-5d--life-admin-and-zip-v20). In short: no secrets or full identifiers (refused on save and import), masks of at most four characters, general locations only, no scans, no values, nothing in Home, search previews, calendar titles or the Day Machine, private details out of prints and exports unless included, and a footer in every room saying storage is not encrypted, masking is not encryption and backups contain these records. No document scanning, government portals, employer systems, banking or cloud storage integrations. All development, test and screenshot data are fictional; the owner's workspace was not opened.

## Verification

Commands run with Node 24: `eslint .` (clean), `tsc --noEmit` (clean), `vitest run src --no-file-parallelism` (**161 tests, 25 files, all passing**), `vite build` with `PAGES_BASE=/WinterArc/`, and the complete serial Chromium suite (`playwright test --workers=1`: **103 passed, 2 skipped**; the skips are the release rehearsal and older-build check, which need baseline builds and were run separately below).

Unit tests (`src/modules/admin/admin.test.ts`, 20) cover: inbox conversion to case and checklist, original words kept, double conversion refused, appointments needing a date; approximate, unknown and no-expiry documents, impossible dates, mask length, renewal versions and stale-save conflicts; refusal of passwords, OTPs, PAN-shaped, Aadhaar-like and card-like numbers and private keys (and no false positive on UUID references); Unicode search that ignores locations and notes; month-end, leap-year and anchor-day arithmetic and membership renewals; subscription dates identical to MoneyOS `occurrences`; one Observatory across documents, warranties, memberships, leases, MoneyOS policies and subscriptions (linked subscription shown once) and Career credentials, with reminder leads, chosen dates and muting; case timelines; generic Life Calendar and Day Machine labels with resurfacing excluded and linked appointments not duplicated; possession lifecycle, schedules fulfilled by service records, departed possessions, warranty extensions, deletion that keeps service history, MoneyOS transactions and Memory Lane photographs; usage maintenance only from readings; ten sound starter kits; independent instances, dependencies, Not applicable, template revisions; sourced handbook entries; the annual audit (no score, *nothing recorded* ≠ confirmed none, one per year); the Time Machine without retroactive status; Wrapped; private exclusion in handbook, inventory, emergency and checklist prints; Data Studio duplicates, secret refusal, reference checks, private export fields, persistence after reopening and conflict-aware undo; ZIP v20 round trip with photographs, newspaper preservation and pre-Life Admin archives; restore refusing duplicate audits; v21→v22 upgrade of a populated Inner Circle and Career workspace; demo isolation. `studio.test.ts` round-trips all six new datasets.

Chromium (`e2e/admin.spec.ts`, 6) drives the real forms, offline: quick capture → convert to a case; a document with an approximate date, reload persistence, refusal of a password; confirmed renewal keeping the earlier issue; the Observatory; an appointment and an expiry in the Calendar day view with generic labels only. Transition Desk start, check, Not applicable, reload, checklist print without private lessons; Hindi handbook and its print without the private entry (also as PDF); household inventory without locations until included; emergency sheet printing a sensitive card only field by field; annual audit and its print. Data Studio import with duplicate review, reload and undo. Demo isolation, Home, launcher and command search privacy, ZIP v20 export and restore into a fresh profile. All three layouts and 25 rooms at 1280 and 390 px with overflow and page-error checks, five prints. The 20,000-record benchmark.

### Migration and older builds

Each baseline was rebuilt from its commit into the session scratchpad with the Pages base and rehearsed with `e2e/release.spec.ts` (populate the baseline in an isolated fictional profile, export, upgrade in place to v22, export ZIP v20, restore both archives into fresh profiles and compare every row and attachment hash):

| Baseline | Commit | Schema | Result |
|---|---|---|---|
| Release 6 (production) | `a637b25` | v18 | passed |
| MoneyOS | `5e4a275` | v19 | passed |
| Career Chronicle | `7f040f5` | v20 | passed |
| Inner Circle | `e578230` | v21 | passed (seeds an Inner Circle person, carried through unchanged) |

`e2e/older-builds.spec.ts` (gated by `ATLAS_OLDER_DISTS`) exports a ZIP v20 from this build and imports it into each of those four builds: every one shows *This ZIP backup version is unsupported.*, offers no replace, and keeps its own workspace. A v20 backup therefore cannot be restored into production; keep the Release 6 ZIP v16 backup until Release 7 is accepted.

### Performance

Fictional archive of **20,000 Life Admin records** (2,000 inbox items, 5,000 documents with a sixth in Hindi, 2,000 cases with timelines, 5,000 possessions, 4,000 service records, 1,000 memberships, 1,000 checklists). Milliseconds, Chromium, this machine, idle run:

| Measure | ms |
|---|---|
| Steward's Office (reload, all cards) | 978 |
| Document Archive first page / selective search / Hindi search | 350 / 224 / 22 |
| Household Registry first page / next page | 28 / 40 |
| Story of a possession with service history | 73 |
| Renewal Observatory, two years across worlds | 1,078 |
| Case with timeline | 101 |
| Start a transition kit (install + instantiate + open) | 999 |
| Time Machine / Wrapped | 333 / 352 |
| Household inventory print (1,000 items) | 904 |
| Quick capture | 408 |
| Data Studio import of 500 possessions (preview, commit) | 1,382 |
| Atlas Home afterwards | 354 |

A first run under background load measured up to twice these values (Observatory 2,103 ms). Atlas Home against the Inner Circle build, served locally, 12 alternating cold loads: median **852 ms vs 853 ms**. Initial JavaScript and CSS referenced by `index.html`: **88.85 KiB** gzip vs **88.64 KiB** (+0.21 KiB: launcher entry, commands, artwork, calendar world). Life Admin is lazy: shell 5.0, Office 2.8, records 14.3, views 6.3, print 3.7, repository 11.2, CSS 3.5 KiB gzip.

## Defects found and corrected during this phase

1. Maintenance schedules saved without an explicit *active* flag never received a next date, because derivation ran before defaults. Only an explicit `false` now pauses a schedule (found by the unit test).
2. Data Studio treated a membership's `renewal` *date* as private, like a document's renewal *procedure*, so default exports dropped it. The rule is now dataset-specific.
3. The readiness board's in-page links used `#attention`, which the hash router would treat as a route; they are buttons that scroll.
4. A badge tone shared the `.la-note` class name and inherited paragraph styling; renamed.
5. The handbook form had no way to mark an entry private (added once; a duplicate toggle introduced while fixing it was removed).
6. *Needs attention* repeated "Date passed" twice; the Observatory ran the world label into the date. Both reworded.
7. `adminService` could not be referenced as a conversion target in the reference union; added.

## Requirement coverage

**Verified** = implemented and exercised at runtime. **Partial** = implemented, only part exercised. **Deferred** = not built, by decision.

| Requirement | Status | Evidence |
|---|---|---|
| Steward's Office: attention, upcoming, waiting, kits, maintenance, recent, capture, navigation, calm statuses | Verified | unit `office`; e2e Office, screenshots |
| Administrative inbox and one-way conversion keeping original context | Verified | unit; e2e capture → case |
| Document Archive: categories, lifecycle, approximate/unknown dates, location, mask, renewal procedure, versions never overwritten, explicit renewal confirmation, no OCR | Verified | unit; e2e form, reload, renewal |
| Renewal Observatory across Life Admin, MoneyOS (insurance, subscriptions) and Career; lead times; actual vs reminder date; unknown dates; leap years/month end; no background notifications | Verified | unit; e2e Observatory |
| Administrative cases: timeline, statuses, masked reference, Inner Circle helpers, never contacts | Verified (unit) / Partial (UI) | unit; e2e conversion and case page; timeline entry not added in Chromium |
| Appointments and deadlines; Life Calendar without competing events | Verified | unit `eventId`; e2e Calendar day |
| Household Registry: acquisition methods, photo by reference, location, condition, no values, masked serial | Verified (unit) / Partial (UI) | unit; e2e form; Memory Lane photo link not clicked in Chromium |
| Possession lifecycle, dated condition changes, deletion keeps money and photos | Verified (unit) | unit |
| Warranties, claims, extensions, service history, no eligibility inference | Verified (unit) / Partial (UI) | unit; rooms screenshotted |
| Vehicles: date/usage maintenance, manual readings only, no identifiers, no tracking | Verified (unit) | unit `usageDue` |
| Housing via Life in Chapters / Explorer links; MoneyOS deposits; general area | Partial | stored and rendered; links not exercised in tests |
| Memberships: MoneyOS authoritative, no auto renew/cancel, confirmed renewals | Verified (unit) | unit renewals and Observatory de-duplication |
| Transition Desk: ten kits, independent instances, N/A, dependencies, pause/resume, revisions | Verified | unit; e2e start, check, print |
| Checklist library, revision history, repeat instantiation | Verified | unit |
| Personal Handbook: personal vs official with source, last verified, multilingual, private | Verified | unit; e2e Hindi entry and print |
| Emergency preparedness: Inner Circle contacts, document locations, no secrets, no access guarantees, field-by-field printing | Verified | unit compose; e2e sheet |
| Annual Life Audit: no score, nothing recorded vs confirmed none, history | Verified | unit; e2e start and print |
| Administrative Time Machine without retroactive status | Verified (unit) | unit; room screenshotted |
| Life Admin Wrapped; Steward's Handbook print excluding private by default | Verified | unit; e2e prints |
| Calendar, Day Machine, Home, search previews, prints and exports keep private details out | Verified | unit; e2e |
| Second Brain and Life in Chapters references | Partial | targets registered; not exercised in tests |
| Before 30, Playground, Arc Hall, Time Capsule via refs | Partial | allow-listed `refs`; no dedicated UI test |
| The Aman Times Practical Life department | Deferred, then built in 6D | editions preserved (unit) |
| Data Studio: six datasets, CSV/JSON, docs, templates, prompt with sensitivity warning, preview, duplicates, transactional import, undo, persistence after reload | Verified | unit; e2e import → reload → undo |
| Secrets and full identifiers refused | Verified | unit; e2e password refused |
| Backup ZIP v20 with attachments; older formats restore; older builds reject v20 safely | Verified | unit; e2e restore; `older-builds.spec.ts` |
| Migrations from v18, v19, v20, v21 | Verified | release rehearsals; unit v21→v22 |
| Demo isolation | Verified | unit; e2e |
| Two directions + Compact, 1280 and 390 px, no overflow | Verified | e2e screenshots with overflow checks |
| ≥20,000-record performance; Home and bundle comparison | Verified | above |

## Known limitations and deferred work

- **Deferred**: The Aman Times Practical Life department; Data Studio import of inbox items, appointments, service history, residences, runs, handbook, emergency references and audits; reminders while Atlas is closed.
- The Observatory and Office read up to two years of dates on open (about 1 s at 20,000 records).
- `remove()` scans every Life Admin store to clear references (correct, but proportional to archive size).
- Integrity between Life Admin and other worlds is advisory; links to missing records show as unavailable.
- Secret detection is a heuristic safety net, not a guarantee; it can miss unusual formats and could refuse an unusual legitimate number.
- ZIP v20 cannot be imported by Release 6, MoneyOS, Career or Inner Circle builds.

### Cumulative backlog carried forward

From Inner Circle: The Aman Times People department; Data Studio import of family relationships, chapters, intentions and shared-story links; shared-story sort dates captured at link time; full-year occasions computation on open. From Career Chronicle and MoneyOS: see [`CAREER.md`](CAREER.md) and [`MONEYOS.md`](MONEYOS.md) (their limitations stand unchanged). Across phases: no background notifications; cloud persistence and synchronisation remain Phase 8.

## Next milestone

Accepted by the owner at `4766f66`. [Release 7](RELEASE_7.md) promotes MoneyOS, Career Chronicle, Inner Circle and Life Admin together. Its cumulative audit changed Life Admin in one place: person links, reference links and the emergency sheet now follow an Inner Circle merge alias. Production exports ZIP v16 until then: keep that backup.
