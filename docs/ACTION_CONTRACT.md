# Atlas Action Contract (v1)

The Action Registry (`src/modules/capture/catalogue.ts`) describes every capture Atlas can perform. An action is a **narrowly scoped creation or progress operation**. No action deletes, merges, reconciles, publishes, seals, fulfils or bulk-updates records. A unit test refuses any action whose ID suggests otherwise (`delete`, `merge`, `publish`, `seal`, `reconcile` and similar).

This document is the contract. [UNIVERSAL_CAPTURE.md](UNIVERSAL_CAPTURE.md) describes the screens and how the contract is used.

## What every action declares

| Property | Meaning |
|---|---|
| `id`, `version` | A stable dotted identifier (`world.object.verb`) and an integer version. Changing inputs or meaning requires a new version. |
| `world`, `table` | The world that owns the result and the canonical table written to. |
| `title`, `purpose`, `keywords` | What the owner (or a future assistant) is told. |
| `fields` | The input schema: kind, required, options, limits, canonical `source` for references, `sensitive`, `default` (`today`, `activeArc` or a literal). |
| `defaults` | A plain description of the defaults applied. |
| `risk` | `low`, `moderate` or `high`. |
| `privacy` | `standard`, `personal` or `restricted`: the same tiers as Connected Discovery. |
| Confirmation | Derived, never declared: `high` → **explicit**; `moderate` risk or `restricted` privacy → **review**; otherwise **none**. Proposed input always needs at least review. |
| `duplicates`, `duplicateRule` | `none`; `notice` (similar records are shown; repeats are legitimate); `confirm` (the owner must add it anyway); `block` (the world forbids a second record). |
| Preview | The handler's `plan()`: read-only lines, duplicates, notices, a `blocked` reason and the record stamps it read. |
| Execution | The handler's `write()`, inside one Dexie transaction, through the world's own repository. |
| Result | A `Receipt`: action, version, world, table, id, privacy-safe title, canonical link, date, time, the record's `updated` stamp, `saved` or `already-saved`, and the undo kind. |
| `undo`, `undoRule` | `remove` (only if unchanged and unlinked), `void` (MoneyOS) or `none`. |
| `scopes` | The permission scope a non-owner principal must be granted: `capture.catalogue`, `activity`, `knowledge`, `finance`, `health`, `relationships`, `correspondence`, `administration`, `career` or `inbox`. |

## Lifecycle

1. **Describe**: the descriptor is listed without loading any world code.
2. **Validate**: values are normalised per field kind; unknown keys, wrong types, out-of-range numbers, invalid dates and unknown options are refused with per-field messages (`invalid`).
3. **Defaults**: empty fields with a declared default are filled and marked `default`. The active arc is used only when the date is inside it.
4. **Resolve**: references are checked against canonical records (selectors and the handler's reads).
5. **Preview** (`prepare`): the handler plans the write and **writes nothing**. A test listens to Dexie's `storagemutated` event to prove it. The preview carries the confirmation level, duplicates, notices, `blocked` and a fingerprint of everything it read.
6. **Confirm**: `explicit` needs a confirmation; `confirm`-type duplicates need an acknowledgement. Otherwise the commit is refused (`confirmation-required`, `acknowledgement-required`).
7. **Commit**: in one transaction over the handler's tables:
   - **Idempotency.** If a record with the draft's ID exists, the receipt says `already-saved` and nothing is written. The draft ID is the record ID, so double clicks, retries and a second tab are safe. An in-memory guard also merges concurrent submissions of the same draft.
   - **Stale-preview revalidation.** The plan is computed again and its fingerprint compared. If anything it read changed, the commit is refused (`stale`) and the owner sees a fresh preview.
   - A `blocked` plan is refused.
   - The world repository writes; for an inbox item, the item is marked processed in the same transaction.
8. **Read back**: the record is read again and the receipt is built from what was stored.
9. **Search invalidation**: automatic. Every Dexie write fires `storagemutated`, which Connected Discovery's derived parts listen to.
10. **Undo**: refused (`unsafe-undo`) if the record changed since the receipt, has incoming links, or has dependants (for example sessions). MoneyOS transactions are voided through `setVoid`, never deleted.

### Error codes

`invalid`, `blocked`, `stale`, `confirmation-required`, `acknowledgement-required`, `denied`, `already-processed`, `unsafe-undo`, `failed`. Each comes with a message for the owner, and `invalid` also with per-field messages.

## Provenance

Every input value carries one of four provenances, shown in previews:

| Provenance | Meaning |
|---|---|
| `user` | Typed or chosen by the owner. |
| `proposed` | Suggested by a non-owner principal, such as a future assistant. Forces at least a review. |
| `default` | Filled by Atlas (today, the active arc, a declared literal) and left unchanged by the owner. |
| `resolved` | Derived from existing records, for example "starts from page 40". |

## Assistant contract (no model integrated)

`src/modules/capture/contract.ts` is a provider-independent interface for a future assistant. It contains no model, provider, credential or network call.

| Operation | Owner | Assistant principal |
|---|---|---|
| `listActions` | All | Only actions whose scopes were granted. **The default grant is empty, so everything is denied.** |
| `getInputSchema` | JSON Schema per action | Same, for granted actions |
| `validateInput` | Yes | Granted actions; input marked `proposed` |
| `resolveReferences` | Yes | Only with a grant; restricted records show only their kind |
| `previewAction` | Yes | Granted actions; sensitive lines hidden; returns a token |
| `confirmAction` | **Owner only**: single-use confirmation, valid 10 minutes | Refused (`denied`) |
| `executeAction` | Needs the owner's confirmation for that exact preview | Same: there is no autonomous path |
| `getResult` | Canonical resolution of the result | Same |

## Registry (56 actions)

| Action | World | Writes to | Risk | Privacy | Confirmation | Duplicates | Undo | Scope |
|---|---|---|---|---|---|---|---|---|
| `library.book.add` v1 · Add a book | Library | `books` | low | standard | none | confirm | remove | catalogue |
| `library.session.create` v1 · Record a reading session | Library | `reading` | moderate | standard | review | notice | remove | activity |
| `library.commonplace.create` v1 · Save a passage or note from a book | Library | `commonplace` | low | standard | none | none | remove | knowledge |
| `cinema.title.add` v1 · Add a film or series | Cinema | `media` | low | standard | none | confirm | remove | catalogue |
| `cinema.video.add` v1 · Save a YouTube video | Cinema | `media` | low | standard | none | block | remove | catalogue |
| `cinema.screening.create` v1 · Record a screening | Cinema | `watch` | moderate | standard | review | notice | remove | activity |
| `dsa.problem.add` v1 · Add a problem to the practice bank | Workshop | `problems` | low | standard | none | confirm | remove | catalogue |
| `dsa.attempt.create` v1 · Record a problem attempt | Workshop | `attempts` | moderate | standard | review | notice | remove | activity |
| `dsa.activity.capture` v1 · Record a day’s practice count | Workshop | `dsa` | moderate | standard | review | block | remove | activity |
| `skills.concept.create` v1 · Capture a concept | Skills | `skills` | low | standard | none | confirm | remove | knowledge |
| `skills.session.create` v1 · Record a learning session | Skills | `learning` | moderate | standard | review | notice | remove | activity |
| `skills.evidence.create` v1 · Record learning evidence | Skills | `skillEvidence` | low | standard | none | none | remove | knowledge |
| `brain.idea.create` v1 · Capture an idea | Second Brain | `brainEntries` | low | standard | none | none | remove | knowledge |
| `brain.entry.create` v1 · Capture a knowledge entry | Second Brain | `brainEntries` | low | standard | none | none | remove | knowledge |
| `brain.quote.create` v1 · Save a quotation | Second Brain | `brainEntries` | low | standard | none | confirm | remove | knowledge |
| `brain.resource.create` v1 · Save a resource or link | Second Brain | `brainEntries` | low | standard | none | confirm | remove | knowledge |
| `brain.decision.create` v1 · Start a decision record | Second Brain | `brainEntries` | low | standard | none | none | remove | knowledge |
| `memories.photo.add` v1 · Add a photograph | Memory Lane | `memories` | moderate | standard | review | block | remove | activity |
| `vitality.weight.create` v1 · Record weight | Vitality | `weight` | high | restricted | explicit | block | remove | health |
| `vitality.sleep.create` v1 · Record sleep | Vitality | `vitalityEntries` | high | restricted | explicit | notice | remove | health |
| `vitality.water.create` v1 · Record hydration | Vitality | `vitalityEntries` | high | restricted | explicit | none | remove | health |
| `vitality.workout.create` v1 · Record a workout | Vitality | `vitalityEntries` | high | restricted | explicit | notice | remove | health |
| `vitality.sport.create` v1 · Record a sports activity | Vitality | `vitalityEntries` | high | restricted | explicit | notice | remove | health |
| `vitality.meal.create` v1 · Record a meal | Vitality | `vitalityEntries` | high | restricted | explicit | none | remove | health |
| `journal.entry.create` v1 · Write a journal entry | Journal | `journal` | moderate | personal | review | block | remove | activity |
| `arcs.activity.create` v1 · Record a general activity | Arcs | `activities` | moderate | standard | review | notice | remove | activity |
| `arcs.milestone.create` v1 · Mark an arc milestone | Arcs | `arcs` | moderate | standard | review | confirm | remove | activity |
| `capsule.letter.draft` v1 · Start a letter to your future self | Time Capsule | `letters` | moderate | restricted | review | none | remove | correspondence |
| `life.milestone.create` v1 · Record a life milestone | Life in Chapters | `lifeEntries` | low | standard | none | confirm | remove | activity |
| `life.first.create` v1 · Record a first experience | Life in Chapters | `lifeEntries` | low | standard | none | confirm | remove | activity |
| `life.story.draft` v1 · Start a life story | Life in Chapters | `lifeEntries` | low | standard | none | none | remove | knowledge |
| `dreams.dream.create` v1 · Capture a dream or ambition | Before 30 | `dreams` | low | standard | none | confirm | remove | catalogue |
| `explorer.place.add` v1 · Add a place to the wishlist | Explorer | `places` | low | standard | none | confirm | remove | catalogue |
| `explorer.visit.create` v1 · Record a visit | Explorer | `journeys` | moderate | standard | review | notice | remove | activity |
| `explorer.journey.plan` v1 · Capture a journey idea | Explorer | `journeys` | low | standard | none | none | remove | catalogue |
| `play.hobby.add` v1 · Capture a hobby interest | Playground | `hobbies` | low | standard | none | confirm | remove | catalogue |
| `play.project.create` v1 · Create a project idea | Playground | `creativeProjects` | low | standard | none | none | remove | catalogue |
| `play.session.create` v1 · Record a hobby session | Playground | `hobbySessions` | moderate | standard | review | notice | remove | activity |
| `play.experiment.create` v1 · Capture an experiment idea | Playground | `experiments` | low | standard | none | none | remove | catalogue |
| `money.expense.create` v1 · Record an expense | MoneyOS | `moneyTransactions` | high | restricted | explicit | notice | void | finance |
| `money.income.create` v1 · Record income | MoneyOS | `moneyTransactions` | high | restricted | explicit | notice | void | finance |
| `money.transfer.create` v1 · Record a transfer between accounts | MoneyOS | `moneyTransactions` | high | restricted | explicit | notice | void | finance |
| `career.achievement.create` v1 · Capture an achievement | Career | `careerAchievements` | moderate | restricted | review | none | remove | career |
| `career.project.idea` v1 · Capture a professional project idea | Career | `careerProjects` | low | personal | none | confirm | remove | career |
| `career.credential.create` v1 · Record a credential or course | Career | `careerCredentials` | moderate | personal | review | confirm | remove | career |
| `career.opportunity.draft` v1 · Capture a career opportunity | Career | `careerOpportunities` | moderate | restricted | review | confirm | remove | career |
| `circle.gratitude.create` v1 · Record gratitude | Inner Circle | `circleGratitude` | moderate | restricted | review | none | remove | relationships |
| `circle.moment.create` v1 · Record a shared moment | Inner Circle | `circleMoments` | high | restricted | explicit | none | remove | relationships |
| `circle.gift.create` v1 · Capture a gift idea | Inner Circle | `circleGifts` | moderate | restricted | review | none | remove | relationships |
| `circle.occasion.create` v1 · Add an occasion | Inner Circle | `circleOccasions` | moderate | personal | review | confirm | remove | relationships |
| `admin.task.create` v1 · Capture an administrative task | Life Admin | `adminInbox` | moderate | personal | review | confirm | remove | administration |
| `admin.renewal.create` v1 · Capture a renewal to arrange | Life Admin | `adminInbox` | moderate | personal | review | confirm | remove | administration |
| `admin.case.create` v1 · Open an administrative case | Life Admin | `adminCases` | moderate | restricted | review | confirm | remove | administration |
| `admin.appointment.create` v1 · Add an appointment or deadline | Life Admin | `adminAppointments` | moderate | restricted | review | notice | remove | administration |
| `calendar.event.create` v1 · Add a planned event | Personal calendar | `calendarEvents` | low | personal | none | notice | remove | catalogue |
| `inbox.capture` v1 · Capture anything to the Atlas Inbox | Second Brain | `brainEntries` | low | standard | none | none | remove | inbox |

Navigation-only shortcuts (no write; they open the world's full editor): `cinema.smart-import`, `skills.review`, `arcs.journal` (Winter Arc daily log), `capsule.seal`, `press.draft`, `press.new`, `money.import`, `money.other`, `circle.person`, `admin.document`, `studio.books`, `studio.any`. Each has a reason shown to the owner.

## Changing the contract

- Add an action: write its descriptor, add or extend a handler that calls the world's repository, and extend `capture.test.ts`. The registry tests check IDs, versions, scopes, target tables, option parity with the world schemas and sensitivity markings; the world test saves a representative capture through every handler.
- Change an action's inputs or meaning: bump `version`. Receipts carry the version they were produced with.
- Never add an action that deletes, merges, publishes, seals or bulk-updates. Those remain deliberate operations in their worlds.

## Records made from an inbox item (Phase 6D)

A record created while processing an inbox item has the id `inbox-<item id>~<8 characters>`. Committing a second time for the same item fails with `reconcile`, even when the item has lost its processing note. Reading evidence is a separate permission: see [Evidence Contract](EVIDENCE_CONTRACT.md#for-atlas-intelligence-phase-9-not-built).
