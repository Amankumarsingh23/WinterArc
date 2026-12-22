# Module roadmap

| Stage                      | Modules                                                                                                                             | Scope                                                                                                                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 0                    | Winter Arc inside Atlas                                                                                                             | Preserve existing functionality, data and routes. Establish a launcher and local services.                                                                                                                  |
| Phase 0.5                  | Creative Foundation                                                                                                                 | Introduce the Atlas Constitution, Observatory, illustrated and compact launcher, shared motion tokens, and global commands.                                                                                 |
| Phase 1                    | Library                                                                                                                             | Extract the existing catalogue, chapters and reading sessions into the first standalone module. Keep those rows and identifiers. Validate a lifetime view and arc-filtered views against the same fixtures. |
| Phase 2A                   | Cinema Club                                                                                                                         | Released as the lifetime film archive with shared screenings, tickets and analytics. |
| Phases 2B?2E | Memory Lane, Vitality, Skill Universe, Time Capsule | Shipped together in Release 3. |
| Phases 2F, 2.5 and 2.6 | Arc Hall, Algorithm Workshop, The Aman Times, Smart Link Import | Shipped in Release 4. |
| Phase 3A | Second Brain | Local knowledge archive, ideas and decision journals. |
| Phase 3B–3C | Life in Chapters, Life Calendar | Shipped in Release 5. |
| Phase 4A | [Before 30](atlas/before-30/README.md) | Live in Release 5.1. |
| Maintenance | Data Studio | Live in Release 5.1. |
| Phase 4B | [Explorer](EXPLORER.md) | Live in [Release 6](RELEASE_6.md). |
| Phase 4C | Playground | Live in [Release 6](RELEASE_6.md). |
| Release 6 | The Art of Living | Explorer and Playground in production with Before 30. Tag `atlas-release-6`. |
| Phase 5A | [MoneyOS](MONEYOS.md) | Accepted at `5e4a275` (schema v19, ZIP v17). Live in [Release 7](RELEASE_7.md). |
| Phase 5B | [Career Chronicle](CAREER.md) | Accepted at `7f040f5` (schema v20, ZIP v18). Live in [Release 7](RELEASE_7.md). |
| Phase 5C | [Inner Circle](INNER_CIRCLE.md) | Accepted at `e578230` (schema v21, ZIP v19). Live in [Release 7](RELEASE_7.md). |
| Phase 5D | [Life Admin](LIFE_ADMIN.md) | Accepted at `4766f66` (schema v22, ZIP v20). Live in [Release 7](RELEASE_7.md). |
| Release 7 | The Architecture of Adulthood | Live. The four Phase 5 worlds, promoted together after a cumulative audit (schema v22, ZIP v20). Tag `atlas-release-7` at `17dca8c`. |
| Phase 6 | Connected Atlas | Planned. Universal Day Machine, historical date exploration, cross-world search, canonical relationships and unified capture. Lays the foundations later intelligence needs (a common retrieval interface, privacy-aware projections, structured action contracts) without choosing an AI provider. |
| Phase 7 | Signature experiences | Planned. Life Wrapped, an enhanced Aman Times with daily editions, the Memory Museum and personal storytelling. |
| Phase 8 | Atlas Durability | Planned. Hybrid local-cloud persistence, synchronization, security, recovery, and indexed paging for full-archive worlds such as Playground, Explorer and the Life Admin Observatory. |
| Phase 9 | Atlas Intelligence | Proposed. AI-assisted capture, questions over the archive, semantic search and editorial help, built on the Phase 6 foundations. |
| Phase 10 | Atlas Agents | Proposed. Authorized natural-language actions and automation. |
| Future experiences         | Signature views and exports                                                                                                         | Group storytelling and reflection inside the parent experiences below.                                                                                                                                      |

### Creative experiences by parent

| Parent                           | Future experiences                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| Atlas Home                       | Four Seasons, Quiet Room                                                                       |
| Memory Lane and Life in Chapters | Cabinet of Curiosities, Soundtrack of My Life |
| Eras and Winter Village          | Life Wrapped, collectible milestone postcards, My Little World                                 |

These are potential views over existing records. The roadmap follows the [Atlas Constitution](ATLAS_CONSTITUTION.md) on privacy and attention.

Phase 1 added standalone Library and tested its shared reading repository against historical arcs and ZIP restoration. A library-wide Commonplace search across other media, designed retrospective templates, a binary cover store and virtual scrolling remain later options. Keep the same canonical IDs through subsequent module extractions.

Phase 2A shipped Cinema Club in Atlas Release 2. YouTube Smart Link Import shipped in Release 4. A full episode catalogue and physical-device benchmarking remain later work.

Release 3 shipped Memory Lane, Vitality, Skill Universe and Time Capsule. Release 4 followed with Phase 2F, The Aman Times and Cinema Smart Link Import. See [Atlas Release 4](RELEASE_4.md) for the verified production baseline.

The following candidates are proposals for later planning.

| Parent | Candidates |
| --- | --- |
| Life in Chapters and Life Calendar | Personal Almanac, Parallel Lives, Day Machine, Firsts Collection |
| Decision and career reflections | Decision Observatory, Unfinished Museum |
| Inner Circle and Memory Lane | Family Heritage Archive, Personal Documentary |
| Second Brain | Personal Book of Wisdom, Idea Incubator |
| Time Capsule | Annual Life Interview extensions |
| Publishing and durability | Atlas Printing Press, Atlas Forever Export |

## Phase 4C checkpoint

Playground is the local-first home for hobbies, creative projects and personal experiments. Its canonical stores are `hobbies`, `creativeProjects`, `experiments` and `hobbySessions`; retrospective views derive counts only from recorded rows and never add streaks, points, rankings or inferred effort. Dexie schema v18 and ZIP v16 are additive and preserve existing IDs, attachments, database names and earlier backup readers. Data Studio exposes safe catalogue imports for hobbies and creative project ideas; rich entries, photographs and relationships remain in-app-only. Playground is lazy-loaded. It shipped in [Release 6](RELEASE_6.md). The route currently reads the whole Playground archive into memory before bounding what it renders. Indexed paging is deferred to Phase 8.

## Phase 2F checkpoint

Arc Hall and Algorithm Workshop shipped in Release 4 after their independent development checkpoint.

The read-only editorial function is `editorialSummary(db, { from, to, arcId? }, selection?)` in `src/core/phase-two-reporting.ts`. Calendar ranges are inclusive. An optional arc filter means explicit ownership. The return value covers arc starts and completions, selected milestones and village achievements, journal counts, identified DSA attempts and solves, legacy aggregates, pattern totals, contest participation and ratings, and current roadmap progress. Journal excerpts require selected IDs and are capped at 500 characters.

Library and Cinema can build dated summaries from existing reading and watch sessions. Memory Lane should apply its existing hidden-item filtering before explicitly selecting photographs. Vitality's safe event projection exposes category and date. Skill Universe has dated learning projections. Time Capsule can offer safe envelope metadata and opened dates. Keep sealed text, private reflections and sensitive measurements outside the default editorial contract. This checkpoint adds no publication or editorial workflow.


## Phase 2.5 and Release 4

Phase 2.5 adds The Atlas Press and The Aman Times. Release 4 includes the Phase 2F and Phase 2.5 checkpoints. The future newspaper departments and their data contracts are listed in [The Atlas Press](ATLAS_PRESS.md).


## Phase 2.6 and Release 4

Cinema Smart Link Import joins Phase 2F and Phase 2.5 in Release 4. See [Cinema Smart Link Import](CINEMA_SMART_IMPORT.md).


## Phase 3A

See [Second Brain](SECOND_BRAIN.md) for ownership and verification. Life in Chapters follows in Phase 3B. Future newspaper improvements include balancing sparse final Collector pages, first-page Classic spacing and concept separators.
## Life in Chapters

Phase 3B adds [Life in Chapters](LIFE_IN_CHAPTERS.md), including Firsts, the Personal Almanac, and Autobiography Press. Life Calendar remains a subsequent checkpoint.
## Life Calendar

Phase 3C adds [Life Calendar](LIFE_CALENDAR.md), Day Machine and Parallel Lives. [Release 5](RELEASE_5.md) includes all three Phase 3 worlds. The release tag records the verified production checkpoint.

## Phase 6 · Connected Atlas

Phase 6 connects the individual worlds. It needs no LLM, cloud or paid services.

- **6A · Universal Day Machine** (branch `atlas-day-machine`): comprehensive, privacy-aware historical exploration of any day across every world. It also provides a versioned temporal evidence contract. See [Universal Day Machine](UNIVERSAL_DAY_MACHINE.md).
- **6B · Connected Discovery** (branch `atlas-connected-discovery`): unified, privacy-tiered search across every world, central canonical resolution, backlinks and documented relationships, Connected Record panels and a bounded Connection Map. See [Connected Discovery](CONNECTED_DISCOVERY.md).
- **6C · Universal Capture** (branch `atlas-universal-capture`): an Action Registry of 56 validated, versioned actions across 19 worlds, previewed before any write, idempotent and stale-safe, with receipts and safe undo; the Command Desk and Capture Notebook; the Atlas Inbox; templates; multi-activity capture; and a deny-by-default action contract for future assistants. See [Universal Capture](UNIVERSAL_CAPTURE.md).
- **6D · Atlas Evidence Layer** (branch `atlas-evidence-layer`, `2164bdd`): one metric catalogue, the Research Desk, period comparison, the People & Relationships and Practical Life newspaper departments, and authorized evidence packets. See [Atlas Evidence Layer](ATLAS_EVIDENCE_LAYER.md).
- **Next: [Release 8 · Connected Atlas](RELEASE_8.md)**, the cumulative production deployment of 6A to 6D. The candidate is prepared and not deployed. It needs the owner's acceptance and explicit confirmation of a current backup.

### Future intelligence integration

Atlas Intelligence (Phase 9) and Atlas Agents (Phase 10) should read history only through `src/modules/calendar/contract.ts`, and records and relationships only through `src/modules/discover/contract.ts`, and their successors. That contract returns canonical references, date semantics, privacy scope and metric provenance. It never runs arbitrary queries and never exposes sensitive values. Any later widening needs its own explicit, per-request authorization and must not inherit an on-screen reveal.

They may propose writes only through `src/modules/capture/contract.ts` ([Action Contract](ACTION_CONTRACT.md)). An assistant principal starts with no granted scopes, its input is always marked *proposed* and reviewed, sensitive preview values are hidden from it, and only the owner can confirm a single, specific preview. There is no autonomous execution path, and no action deletes, merges, publishes or seals.

For reports, comparisons and figures they should use the [Evidence Contract](EVIDENCE_CONTRACT.md). Its `assistant` scope refuses every request until that phase defines how the owner grants and revokes it.

## Phase 7 · Signature Experiences

- **7A · The Aman Times: Editorial Renaissance** (branch `atlas-editorial-renaissance`): purposes, a staged Studio with automatic saving, four layouts, typed pieces, photograph frames, evidence beside the writing, an optional bridge to an outside assistant, and an archive of covers. Accepted at `ad79f0c`. Not deployed. See [Editorial Renaissance](EDITORIAL_RENAISSANCE.md).
- **7B · The Daily Portrait & Postcards** (branch `atlas-daily-portrait`): one-page portraits, postcards, Then & Now, a day worth remembering and the Keepsake Cabinet, with a separate, stricter copy to share. Schema v23, ZIP v23. Built, not deployed, awaiting the owner's acceptance. See [Daily Portrait](DAILY_PORTRAIT.md).
- **7C to 7F**: not started. Each needs its own go-ahead.

An assistant inside Atlas (Phase 9) may later produce the same [editorial response](EDITORIAL_RESPONSE_CONTRACT.md). It would pass through the same checks and the same review, and could not publish.

## Phase 7C · [Life Wrapped](ATLAS_LIFE_WRAPPED.md)

Life Wrapped is the third Phase 7 experience. The Journey, Almanac, Yearbook Studio and Cabinet shelf are on the acceptance branch. Existing reports stay available. Owner acceptance and any production promotion are separate decisions. Phase 7D has not started.
