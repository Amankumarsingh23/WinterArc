# Connected Discovery (Phase 6B)

Connected Discovery lets the owner find any record in Atlas, see what it is documented as connected to, and follow those connections across worlds. It is exact, word-based retrieval over the owner's own records. It is **not** semantic or AI search: it never guesses meaning, never infers relationships and never sends anything off the device.

Branch `atlas-connected-discovery`, built on Phase 6A (`3711e0d`). Schema v22 and ZIP v20 are unchanged.

## Where it lives

| Piece | File | Role |
|---|---|---|
| Text matching | `src/core/text-search.ts` | Unicode normalisation, tokens, quoted phrases, highlight ranges, excerpts. `matchesSearch` in `src/core/search.ts` now delegates here, so every world's local search gains the same Hindi-safe folding. |
| Record registry | `src/modules/discover/records.ts` | For each table: world, type, canonical route, safe title, privacy tier, archive flag and searchable fields. Also `resolveRefs()`. It is a description of existing stores, not a catalogue: it holds no rows. |
| Derived-index plumbing | `src/modules/discover/derived.ts` | Per-table in-memory parts, invalidated by Dexie's `storagemutated` event (same tab and other tabs), one cache per open database. |
| Search | `src/modules/discover/search.ts` | Search contract v1, scoring, filters, facets, pagination. |
| Relationships | `src/modules/discover/graph.ts` | Relationship contract v1: explicit edges, history counts, contextual discovery, bounded neighbourhoods. |
| Linking | `src/modules/discover/links.ts` | Add or remove an explicit link through the owning world's own save function. |
| Retrieval contract | `src/modules/discover/contract.ts` | Read-only, versioned, bounded interface for future intelligence phases. |
| Screens | `Discover.tsx`, `MapView.tsx`, `Connections.tsx`, `ui.tsx`, `discover.css` | `/atlas/discover`, `/atlas/discover/map`, and the Connections panel inside worlds. |
| Panel entry point | `src/core/ConnectionsPanel.tsx` | Lazy wrapper used by worlds, so the panel's code loads only when a record page is opened. |

Everything is in lazy route chunks. Atlas Home gains one link, and the command palette gains one action and one "Search Atlas for …" command.

## Audit of what existed

| Area | Before 6B | After |
|---|---|---|
| Search | Each world filtered its own list with `matchesSearch`, which stripped **all** combining marks, including the Devanagari virama and nukta. "क्षितिज" and "कषतज" therefore matched each other. Second Brain, Life Admin and MoneyOS had separate term indexes (`*terms`). | One normaliser that only folds accents after Latin, Greek and Cyrillic letters. World-local searches keep working and now treat Devanagari correctly. The worlds' `*terms` indexes are left as they are: they serve each world's own screens. |
| Canonical references | `{table,id}` refs in Second Brain, Life in Chapters, Before 30, Career, Inner Circle, Life Admin and MoneyOS, each with its own route table (`refTargets`, `targets`, `refRoutes`, `sourceHref`). Several disagreed: Career sent calendar events and letters to world front pages, and Life sent journal entries to the Arcs journal page. | `records.ts` is the single description of routes, titles and privacy. World route tables are kept for their own pickers. A unit test checks that every world route table agrees with the registry, apart from the three documented Career exceptions (`calendarEvents`, `envelopes`, `skillEvidence`, which Career deliberately opens in their world context). |
| Backlinks | Second Brain found backlinks by scanning every note. Other worlds had none. | `graph.ts` builds one adjacency from explicit fields in every world, refreshed per table. Second Brain's own "Referenced by" list is unchanged. |
| Merges | Inner Circle keeps a merged person's old ID in `aliases`. Inner Circle, Life Admin and Second Brain followed it locally. | `resolveRefs()` follows aliases centrally (at most 5 hops, cycle-safe). |
| Day Machine | `circleShared` rows stored the source's date when the link was made. Chapters appeared only as day context. | See [Historical corrections](#historical-corrections). |
| Data Studio undo, imports, restores | Write through Dexie. | Every Dexie write fires `storagemutated`, so derived parts are rebuilt on the next request. Nothing derived is persisted, so restore and undo cannot leave a stale index behind. |

## Search contract (v1)

`search(db, request)` in `search.ts`. `searchContractVersion = 1`.

Request:

| Field | Meaning |
|---|---|
| `query` | Words and "quoted phrases". Every word and phrase must match. |
| `worlds`, `types` | Optional filters. |
| `tags` | Records carrying all of these explicit tags. |
| `from`, `to` | `YYYY-MM-DD`. Approximate dates (`2019`, `2019-06`) match when their span overlaps. |
| `scope` | `general` (default) or `personal`. Always explicit; there is no "everything" scope. |
| `archived` | Include archived, outgrown or draft records. Off by default. |
| `sort` | `relevance`, `newest`, `oldest` or `title`. |
| `offset`, `limit` | Pagination. `limit` is capped at 50. |

An empty query with no filters returns nothing: the contract never lists the whole archive.

Each hit returns: `key` (`table:id`, a stable canonical reference), `table`, `id`, `world`, `type`, safe `title`, `excerpt` (standard records only), `date` and `dated` (what the date means: *Finished*, *Taken*, *Refers to*, *Began* …), `why` (which fields matched), `marks` (highlight ranges), `tags`, `href` (the canonical route), `archived` and `personal`. The result also returns `total` and world and type facet counts, computed within the requested scope only.

### Ranking

Ranking is deterministic and explainable. For each query word the best match counts:

| Where | Exact word | Word prefix | Inside a word (3+ letters) |
|---|---|---|---|
| Title | 100 | 60 | 30 |
| Explicit tag | 70 | 40 | — |
| Details (author, platform, place, kind …) | 40 | 20 | 10 |
| Text (description, note body, passage) | 15 | 6 | 6 |

Quoted phrases add 80 in the title or 20 in the text. Whole-query bonuses: the title equals the query (+300), a multi-word query appears in the title (+120), the title starts with the query (+60). Archived records lose 5. Ties break by date (newest first; undated last), then title, then key. There is no popularity, recency boost, personalisation or learned weight. The ranking test in `discover.test.ts` states the expected order by hand.

### Normalisation

NFKC, lower case, then accents are removed only from Latin, Greek and Cyrillic letters (`é` → `e`, `ü` → `u`), then NFC. Devanagari and other scripts keep every combining mark, so matras, virama and nukta still distinguish words. Words split on anything that is not a letter, mark or number.

### Future embeddings

`Hit.why`, the contract's `method: 'lexical'` and the per-table `search()` field extractors are the hooks. A later phase can add a semantic method beside `lexical` using the same field extractors and privacy tiers. Nothing here creates embeddings or vectors.

## Coverage matrix

Tiers: **S** standard (general search, text and excerpts), **P** personal (only with "Include personal worlds"; titles and details, never body text), **R** restricted (never indexed, never named, never counted).

| World | Records searched (tier) | Fields searched | Never searched |
|---|---|---|---|
| Library | Books (S), commonplace entries (S) | title, tags, author, category, genre, edition, description; passage text | — chapters, reading sessions are history, shown on the book |
| Cinema | Titles (S) | title, tags, creator, genre, language, country, type, year, takeaways | screenings are history |
| Memory Lane | Photographs (S), albums, stories, exhibitions (S) | caption, tags, location, description; collection title, intro | hidden photos, photos in hidden albums, hidden collections (R) |
| Skills | Concepts (S), domains, expeditions, learning evidence (S) | name, tags, aliases, mastery, status, description, objective | learning sessions, reviews, revision cards are history |
| Workshop | Problems, patterns, roadmaps, contests (S); legacy Winter Arc named problems (S) | title, tags, platform, number, difficulty, notes | attempts are history; legacy *Quick* counts are not records |
| Arcs | Arcs, activity records (S) | name, theme, description, intention; activity title and tags | — |
| Journal | Journal entries (P) | date and tags only | entry text |
| Second Brain | Notes, quotes, sources and the rest (S), collections (S) | title, tags, kind, attribution, source type, body, commentary | archived notes unless requested; excluded notes are never in a scope that hides them |
| Life in Chapters | Chapters, stories, milestones, firsts and the rest (S) | title, tags, kind, category, location, theme, subtitle, body | — |
| Before 30 | Dreams (S) | title, tags, category, status, description, why | outgrown dreams unless requested |
| Explorer | Places, journeys (S) | title, tags, category, city, region, country, status, description, itinerary | journey companions (names of people) |
| Playground | Hobbies, creative projects, experiments (S) | title, tags, category, status, description, hypothesis, conclusion | sessions are history |
| Atlas Press | Published editions (S) | headline, subtitle | unpublished editions (R) |
| Vitality | Exercises, routines, sports (S); meals and recipes (S unless nutrition is hidden) | title and kind | health goals, every measurement, body records (R) |
| Personal calendar | Events (P) | title, kind | — |
| Time Capsule | Opened letters, annual interviews (P) | title and date | sealed letters, drafts, archived letters, predictions, memory boxes (R) |
| Career | Experiences, projects, achievements, credentials, goals, interview stories (P) | title and details | drafts (archived), opportunities, decisions, reviews, résumés, career journal (R) |
| Inner Circle | People with normal visibility, groups, moments, heritage, occasions (P) | name and details | hidden or private people, private moments and heritage, hidden occasions, gifts, intentions, gratitude (R) |
| Life Admin | Handbook entries, possessions, checklist templates, checklists (P) | title and details | documents, cases, appointments, warranties, memberships, service, housing, inbox, emergency references, audits, private handbook entries (R) |
| MoneyOS | — | — | every MoneyOS store (R) |

Restricted worlds have deliberate entry points instead: the search page's **Search inside a private world** links open MoneyOS's ledger, Life Admin's own search, Inner Circle's people list and Career's Brag Book with the same query.

**Legacy Winter Arc records.** Legacy `dsa` rows are kept apart from Workshop problems (they are never copied into `problems`). A named legacy problem logged several times (revisions) is grouped by platform and title into one result that opens the legacy history. Aggregate *Quick* counts have no title and are not searched.

## Canonical resolution

`resolveRefs(db, refs)` in `records.ts` is the single resolver for search hits, panels, the map, links and the retrieval contract. It returns, per reference:

| Status | Meaning |
|---|---|
| `available` | The record exists and is visible in this scope. |
| `archived` | The record exists but is archived, outgrown or a draft. Still openable. |
| `merged` | An Inner Circle person was merged; `canonical` names the surviving person. |
| `restricted` | The record exists but is private. Only a generic type label is returned (for example *Sealed letter*, *Career decision*), never its title. |
| `unavailable` | The record has been deleted. Shown respectfully as *No longer in Atlas*; the link is never silently dropped from its owner. |
| `invalid` | Not a known table or malformed. |

Rules: a stored reference is never rewritten by resolution. Alias chains stop after 5 hops or on a cycle and resolve to the last valid person. A record never links to itself (`links.ts` refuses, and the graph drops self-edges). Resolution never creates rows.

## Relationship contract (v1)

`graph.ts`, `relationContractVersion = 1`. Only fields a person filled in become edges. Each edge has a category with an outgoing and an incoming label:

| Category | Stored in (the owner edits these fields) | Outgoing / incoming label |
|---|---|---|
| `cites` | Second Brain `refs` | Cites / Cited in Second Brain |
| `story` | Life in Chapters `refs` | Draws on / Part of a life story |
| `during` | Life entry `chapters` | During chapter / Entries in this chapter |
| `career` | Career `refs` | Career evidence / Career evidence for |
| `involves` | Inner Circle `refs`, `people`, heritage `storyteller`; Life Admin `people` | Involves / Appears in |
| `shared` | Inner Circle `circleShared` (record shared with a person) | Shared with / Shared experiences |
| `admin` | Life Admin `refs`, possession `photoId`, checklist and housing `lifeEntryId`, housing `placeId` | Connected in Life Admin / Connected from Life Admin |
| `dream` | Before 30 `refs` | Connected to / Connected to a dream |
| `concept` | `conceptIds` on cinema titles, problems, patterns, learning evidence; expedition checkpoints | Concept / Linked from |
| `expedition` | Cinema `expeditionIds` | Learning expedition / In expedition |
| `prerequisite` | Concept and expedition `prerequisites` | Requires / Prerequisite of |
| `related` | Concept `related` | Related concept / Related concept |
| `source` | Concept `books` | Learned from / Concepts learned from it |
| `pattern` | Problem `patternIds` | Pattern / Problems using this pattern |
| `part` | Concept `parent`, `domainId`; pattern `parent`; Playground `hobbyId`; Career experience, project and achievement fields | Part of / Includes |
| `inspired` | Playground, Explorer and Inner Circle intention link fields (`arcId`, `skillId`, `brainId`, `lifeId`, `dreamId`, `placeId`, `journeyId`, `bookId`, `mediaId`, `activityId`, `photoIds`) | Connected to / Connected from |
| `visited` | Journey `stops[].placeId` | Visits / Visited on |
| `mentions` | Journal entry and activity `links` | Mentions / Mentioned in a journal |
| `owned` | Reading sessions, commonplace entries, screenings, attempts, learning sessions, concept reviews, hobby sessions | shown as *History recorded with it*: counts and date range, not individual edges |

MoneyOS `refs` are not indexed, so a transaction's link to a book never shows on the book.

Edges are deduplicated by `(from, to, category)`. Deleting a link edits only the record that stores it (through that world's own save, which keeps its history and undo); it never deletes either record.

### Connected Record panels

The **Connections** panel appears on: books, cinema titles, concepts, notes, life entries (editable), Career experiences, projects, achievements, credentials, goals and stories, Inner Circle people, moments, heritage, occasions and groups, Life Admin possessions, handbook, templates and checklists, dreams, Explorer places and journeys, and Playground records. It computes nothing until it scrolls into view. Sections:

1. **Documented connections**, grouped by category and direction (*links here* / *linked from here*).
2. **History recorded with it**: counts and date ranges of owned history (reading sessions, screenings, attempts …).
3. **Add a connection** (Life in Chapters, where the link store lives on the record being viewed).
4. **Contextual discovery** (collapsed, labelled *not documented relationships*): records that share an explicit tag, and life chapters whose dates cover the record's date. It explains that sharing a tag or a date does not mean they are related. Nothing is ever saved from this section.
5. **Open the Connection Map**.

In personal worlds, personal-tier neighbours are included by default. Elsewhere, *Include personal worlds* must be ticked. Private neighbours are silently omitted; the panel never says that something was hidden.

### Connection Map

`/atlas/discover/map?ref=table:id`. A deterministic radial SVG drawn without a graph library: direct connections on an inner ring, second steps (optional, *Two steps (bounded)*) beside their parent on an outer ring. At most 40 nodes and 80 edges; when a cap is reached the map says some connections were left out and the list shows the same records. Filters: reach, world, personal worlds. Every node is a link (the centre opens the record, others recentre the map). An accessible list, *Connections as a list*, carries the same information with *Centre here* buttons. There are no importance scores, centrality, sizes by degree or force simulation.

## Index architecture and overhead

There is no stored index. On the first search in a tab, each searchable table is read once and turned into compact documents (normalised title, details, tags and up to 8,000 characters of text for standard records only). Per-table parts are kept in memory for the tab's lifetime.

- **Freshness.** Dexie fires `storagemutated` for every write in this tab and, through its broadcast channel, in other tabs. The touched tables' parts are dropped and rebuilt on the next request. Edits, imports, Data Studio undo, deletes, archive, restore, merges and backups therefore refresh exactly the affected tables. A part built while its table changed is discarded (generation counter).
- **Privacy changes.** Hiding a photo or album, or changing Vitality's hidden categories, invalidates dependent tables (memories ↔ photo collections, settings → Vitality library).
- **Demo isolation.** Caches are keyed by database instance, so the demo workspace and the personal workspace never share an index.
- **Typing.** The search box waits 220 ms after typing stops. A request counter discards responses to older requests.
- **Overhead.** *About this search* on the search page reports the documents indexed and approximate memory.
- **Versioning.** `searchContractVersion` changes when the shape changes. Because nothing is persisted, there is nothing to migrate.

Restricted records are never turned into documents, so they cannot appear in results, counts, highlights, excerpts or facets.

## Privacy

| Channel | Protection |
|---|---|
| Results, counts, facets | Restricted records are excluded before scoring; personal records only with explicit scope. |
| Snippets and highlights | Excerpts come only from standard-tier text. Personal records show title and details only. |
| Autocomplete and palette | The command palette never searches records; it offers one *Search Atlas for "…"* command. The map's record picker uses the general scope. |
| Graph labels and backlink previews | Restricted neighbours are omitted, not labelled. No "N hidden" hints. |
| Search history | None is kept. The query lives only in the address bar of the current tab. |
| Hidden index fields | Documents for restricted rows are never created; personal documents keep no text. |
| Sealed letters | Never indexed by title, text or attachment, and resolved only as *Sealed letter*. |
| External transmission | None. No network requests, no cloud, no model. |

## Retrieval contract for future intelligence (v1)

`contract.ts`, `retrievalContractVersion = 1`. Read-only, bounded:

- `searchRecords(db, request)` — the search contract with validated dates, at most 50 results, `method: 'lexical'`.
- `getRecords(db, refs)` — at most 50 references; returns `available`, `withheld` (restricted), `unavailable` or `invalid`. Never returns field values beyond the safe title, type, world, dates and route.
- `resolveReferences(db, refs)` — canonical resolution.
- `relationshipsOf(db, ref, scope)` and `relatedWithin(db, ref, options)` — documented edges and bounded neighbourhoods.

Scope is reported as `general` or `authorised-personal`. There are no write operations, no free-form queries and no edge or record counts outside the caller's scope. Nothing here calls an LLM, an embedding provider or a vector store.

## Historical corrections

1. **Shared-experience dates.** `circleShared` rows store a sort `date`, copied when the link was made. The Day Machine now reads the source record's **current** date (`sharedExperiences()` in `projection.ts`), so editing the source moves the shared experience. Inner Circle's `reconcileShared()` updates stale stored dates when Inner Circle opens, without touching `updated`. Shared experiences appear in the Day Machine as *Shared experience* (actual occurrence). Money transactions, private or hidden sources and unopened letters are skipped.
2. **Chapter boundaries.** Life chapters now produce *Chapter began* and *Chapter ended* events through the `beginDay` and `endDay` indexes, keeping the chapter's date precision. Chapters still appear as day context too.

Both use the Day Machine projection; the 37-event Day Machine fixture is unchanged.

## Verification

All checks ran on the final candidate with `PAGES_BASE=/WinterArc/` and fictional workspaces only.

| Check | Result |
|---|---|
| ESLint (`eslint .`) | Clean |
| TypeScript (`tsc -b`) | Clean |
| Unit and integration tests (vitest, serial) | 28 files, 197 tests passed |
| Complete serial Chromium suite | 112 tests: 106 passed, 5 skipped, 1 failed (see below) |
| Production Pages build | Succeeded, 208 precache entries |

**Unit tests** (`src/modules/discover/discover.test.ts`, 22 tests, expectations written by hand): Unicode folding and Hindi (virama and nukta kept), exact, prefix, multi-word and phrase matching, a hand-ordered ranking, world, type, tag and date filters, pagination, general and personal scopes, restricted records never returned, freshness after edit, delete, hide, hidden album, bulk import with Data Studio undo, and clear-and-refill (the path backup restore takes), demo isolation, index statistics, canonical resolution (available, archived, merged, restricted, unavailable, invalid), alias cycles, documented connections, private-neighbour exclusion, adding and removing a link with Career history, map bounds, contextual discovery, route-table consistency, the retrieval contract, shared-experience dates with reconciliation, and chapter boundaries.

**Browser workflow** (`e2e/discovery.spec.ts`, one continuous test): Atlas Home to Discovery; empty state; results in ranked order with highlights; grouping, world, type and date filters, ordering; personal scope; a confidential Career record never found; phrase and Hindi queries; 30 results paged 20 + 10; keyboard navigation; the book's Connections panel; a second tab updating live; creating a Life story and linking it through the panel; searching it after reload; renaming it in its world and finding the new title; the Connection Map (direct and two steps, list alternative, recentring); removing the link without deleting either record; the palette's *Search Atlas for "…"* command; the private-world links; offline reload. `DISCOVER_ART=1` writes the screenshots below.

**Regression fixes in older specs.** The Connections panel repeats link names on record pages, and the palette's new search command contains the typed text. Locators in Brain, Explorer, Library, Time Capsule, MoneyOS and Skills specs were made exact or scoped. The MoneyOS privacy check now asserts that the only palette entry containing a payee's name is the echo of the typed text, and that no ledger record or amount is shown. A real defect found on the way: the search page's and map's checkboxes briefly reverted after a click while the router updated the address. They now answer at once (`Toggle` in `ui.tsx`).

**The one failure in the final full run** was a Brain locator of the same kind, which only matches twice once the panel has loaded. It was fixed, and the Brain, Explorer and Library tests then passed three repeated runs each, apart from one Brain repeat that stalled on an offline reload and hit its 30-second limit (the test normally takes about 7 seconds; three more repeats passed). In the first full run, the Workshop 5,000-problem benchmark and the 2,000-letter ZIP restoration failed while type-checking ran alongside; both passed when re-run alone, and both passed in the final full run.

**Skipped tests, each by design:** `day-machine-bench` (needs `DAY_BENCH=1`), `discovery-bench` (needs `DISCOVER_BENCH=1`, run separately below), the Memory Lane attachment benchmark (needs `MEMORY_BACKUP_STRESS`), `older-builds` (needs `ATLAS_OLDER_DISTS`; no backup format changed), and the Release 6 rehearsal (needs `ATLAS_BASELINE_DIST`; no schema changed).

### Screenshots

`docs/atlas/discovery/`, desktop and mobile: welcome (`discover-empty`), ranked results, grouped results, no matches, private-world links, a book's Connections panel, a Life story after linking, and the Connection Map.

### Benchmarks

`e2e/discovery-bench.spec.ts` seeds a fictional workspace of **105,800 records** (300 books, 15,000 reading sessions, 1,000 titles, 8,000 screenings, 2,000 problems, 6,000 attempts, 500 concepts, 6,000 learning sessions, 5,000 photographs, 2,000 journal entries, 10,000 notes, 50,000 MoneyOS transactions) with **14,499 explicit links** (note citations, concept sources and prerequisites, and transaction references, which are deliberately not indexed). Medians of three runs, same machine, Chromium, production build. Warm search times include the 220 ms typing pause.

| Measure | 6A baseline `3711e0d` | 6B candidate |
|---|---|---|
| Home startup | 429 ms | 420 ms |
| Initial JavaScript (decoded) | 420,075 B | 422,069 B (+0.5%) |
| Entry chunk, gzip | 90,239 B | 90,430 B |
| First search in a fresh tab (index built) | — | 1,520 ms |
| Exact phrase search | — | 335 ms |
| Rare word (11 results) | — | 353 ms |
| Broad word (18,800 results) | — | 348 ms |
| Result after the last keystroke | — | 222 ms |
| World filter | — | 62 ms |
| Date filter | — | 67 ms |
| Next page | — | 61 ms |
| Index maintenance: record created in the same tab, then searched | — | 27 ms |
| Connections panel on a book with 36 connections and 50 sessions (cold page load) | — | 2,369 ms |
| Connection Map (cold page load) | — | 1,518 ms |
| Map, switch to two steps | — | 39 ms |
| Documents indexed | — | 20,800 |
| Index size (estimate) | — | 21.4 MB of strings; JS heap 50 MB after indexing |

Lazy chunks (gzip): search page 5.9 KB, Connections panel 3.7 KB (plus a 0.5 KB loader), shared engine 11.5 KB, styles 2.2 KB. A full rebuild is the first-search figure; it happens once per tab and again only for tables that change. The panel's cold time is dominated by building the relationship adjacency over every link-bearing table; later panels in the same tab reuse it.

The first benchmark attempt ran while the machine was heavily loaded (seeding took 70 s instead of 5.6 s) and reported times about ten times higher across the board; it was discarded and the run repeated on an idle machine.

## Known limitations

- Matching is lexical. It does not handle spelling mistakes, stemming ("replicate" does not find "replication") or synonyms.
- Personal records are searched by title and details only. Their body text is never searched, even with personal scope.
- Linking is offered only where the link is stored on the record being viewed (Life in Chapters panels). Other worlds keep their own link pickers.
- The Connection Map is bounded at 40 nodes. Very connected records show a cap notice rather than every neighbour.
- The first search in a tab builds the index (about 1.5 s for 100k records); the first Connections panel builds the relationship adjacency (about 2.4 s on a cold page). Both are kept in memory for the tab and rebuilt per changed table.
- The index holds about 21 MB of strings for 20,800 searchable records; a far larger archive would need a persisted index, which this phase avoided.
- Deferred from 6A and still deferred: predictions, memory boxes, MoneyOS valuations and budgets, dated sub-records inside Life Admin records.
