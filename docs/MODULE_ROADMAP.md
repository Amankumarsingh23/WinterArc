# Module roadmap

| Stage                      | Modules                                                                                                                             | Scope                                                                                                                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 0                    | Winter Arc inside Atlas                                                                                                             | Preserve existing functionality, data and routes. Establish a launcher and local services.                                                                                                                  |
| Phase 0.5                  | Creative Foundation                                                                                                                 | Introduce the Atlas Constitution, Observatory, illustrated and compact launcher, shared motion tokens, and global commands.                                                                                 |
| Phase 1                    | Library                                                                                                                             | Extract the existing catalogue, chapters and reading sessions into the first standalone module. Keep those rows and identifiers. Validate a lifetime view and arc-filtered views against the same fixtures. |
| Phase 2A                   | Cinema Club                                                                                                                         | Released as the lifetime film archive with shared screenings, tickets and analytics. |
| Phase 2B                   | Memory Lane                                                                                                                         | Development candidate with daily photographs, lifetime albums, photo stories, exhibitions, exports and storage management. |
| Next extraction candidates | Vitality, Skill Universe, Time Capsule, Arcs                                                                                         | Extract and verify one existing world at a time. |
| Future                     | Second Brain, Life in Chapters, Life Calendar, Before 30, Explorer, Playground, MoneyOS, Career Chronicle, Inner Circle, Life Admin | Establish ownership, privacy boundaries and useful standalone workflows before building these modules.                                                                                                      |
| Future experiences         | Signature views and exports                                                                                                         | Group storytelling and reflection inside the parent experiences below.                                                                                                                                      |

### Creative experiences by parent

| Parent                           | Future experiences                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| Atlas Home                       | Four Seasons, Quiet Room                                                                       |
| Memory Lane and Life in Chapters | Cabinet of Curiosities, The Aman Times monthly newspaper, Soundtrack of My Life |
| Eras and Winter Village          | Life Wrapped, collectible milestone postcards, My Little World                                 |
| Second Brain                     | Commonplace Book                                                                               |

These are potential views over existing records. The roadmap follows the [Atlas Constitution](ATLAS_CONSTITUTION.md) on privacy and attention.

Phase 1 added standalone Library and tested its shared reading repository against historical arcs and ZIP restoration. A library-wide Commonplace search across other media, designed retrospective templates, a binary cover store and virtual scrolling remain later options. Keep the same canonical IDs through subsequent module extractions.

Phase 2A shipped Cinema Club in Atlas Release 2. Optional external metadata, a full episode catalogue, and physical-device benchmarking remain later work.

Phase 2B adds Memory Lane with daily capture, a lifetime archive, photo collections, viewing and export tools. External geocoding, face recognition, persistent comparison collections and streaming workspace backups remain outside this phase. Production promotion requires a separate review and a new actual-workspace backup.

Phase 2C adds Vitality on its development branch, based on the Memory Lane checkpoint. Complete the remaining worlds as independent development checkpoints and batch production promotion unless the owner requests an earlier release. Each checkpoint retains migration and regression verification. The consolidated release retains a backup gate appropriate to the owner's current data and the cumulative migration.


## Phase 2D checkpoint

Skill Universe builds on the accepted Vitality development checkpoint and keeps concepts, learning, evidence and revisions available offline. Treat v8 as the current development schema. Production remains on Release 2 pending a separate consolidated promotion. Time Capsule is the next independent development phase.


## Phase 2E checkpoint and agreed sequencing

Time Capsule is the local correspondence and reflection module. Finish Phase 2F as the next independent checkpoint, then run the consolidated Phase 2 production promotion. Move the first edition of The Aman Times forward to Phase 2.5. It will draw from worlds that are already available, and new departments can join as their parent worlds arrive. Reuse canonical records and explicit inclusion rules for private content.

The following candidates are proposals for later planning.

| Parent | Candidates |
| --- | --- |
| Life in Chapters and Life Calendar | Personal Almanac, Parallel Lives, Day Machine, Firsts Collection |
| Decision and career reflections | Decision Observatory, Unfinished Museum |
| Inner Circle and Memory Lane | Family Heritage Archive, Personal Documentary |
| Second Brain | Personal Book of Wisdom, Idea Incubator |
| Time Capsule | Annual Life Interview extensions |
| Publishing and durability | Atlas Printing Press, Atlas Forever Export |

## Phase 2F checkpoint

Release 3 remains live. Arcs and Algorithm Workshop build locally from its deployed commit. The next milestone is the first edition of The Aman Times in Phase 2.5. [Release 3 documentation](RELEASE_3.md)

The read-only editorial function is `editorialSummary(db, { from, to, arcId? }, selection?)` in `src/core/phase-two-reporting.ts`. Calendar ranges are inclusive. An optional arc filter means explicit ownership. The return value covers arc starts and completions, selected milestones and village achievements, journal counts, identified DSA attempts and solves, legacy aggregates, pattern totals, contest participation and ratings, and current roadmap progress. Journal excerpts require selected IDs and are capped at 500 characters.

Library and Cinema can build dated summaries from existing reading and watch sessions. Memory Lane should apply its existing hidden-item filtering before explicitly selecting photographs. Vitality's safe event projection exposes category and date. Skill Universe has dated learning projections. Time Capsule can offer safe envelope metadata and opened dates. Keep sealed text, private reflections and sensitive measurements outside the default editorial contract. This checkpoint adds no publication or editorial workflow.


## Phase 2.5 and planned Release 4

Phase 2.5 adds The Atlas Press and The Aman Times. The intended Release 4 includes the completed Phase 2F and Phase 2.5 development checkpoints. The future newspaper departments and their data contracts are listed in [The Atlas Press](ATLAS_PRESS.md).


## Phase 2.6 and planned Release 4

Cinema Smart Link Import joins Phase 2F and Phase 2.5 in the intended Release 4. See [Cinema Smart Link Import](CINEMA_SMART_IMPORT.md).
