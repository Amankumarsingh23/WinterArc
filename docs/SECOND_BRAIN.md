# Second Brain

Second Brain is Atlas's local notebook. The illustrated Study is the default home. The Index offers a compact alternative. Quick capture writes to an unclassified inbox. The Archive supports local text search, tags, favourites, archive filtering and incremental results. Related work lives in the Commonplace Book, Idea Incubator, Decision Observatory and Personal Book of Wisdom.

## Ownership and relationships

IndexedDB v12 adds the canonical `brainEntries` and `brainCollections` stores. A single entry can be displayed across several views. Library Commonplace is projected directly from its original indexed store. Skill Universe continues to own concepts, expeditions, learning history and mastery. New notes can reference those records and the other supported worlds by typed table and ID. Selecting a source searches one explicitly chosen table. Note backlinks are local to the note store. Links to deleted records display an unavailable state and can be removed without editing the original source. Sealed letters have no directory or selector in this module.

Capture can be titleless. Editing the title and body saves after a brief idle period and serializes writes. The editor warns before leaving the browser while a save is pending and flushes on in-app navigation. Metadata uses an explicit save. An optimistic version check rejects conflicting edits. Original structured decisions are preserved when subsequent outcomes and reflections are appended.

Markdown supports headings, paragraphs, quotes, strong text, inline code, code fences and HTTP(S) links. HTML and other syntax are shown as text. No remote resources are loaded from Markdown. Collection membership is referenced by ID. Manual ordering is available for collection anthologies, while the Book of Wisdom uses the first tag as its thematic chapter.

## Exports and privacy

Portable exports can contain one Markdown note, a collection or all Second Brain entries as validated Atlas note JSON. Plain text and Markdown imports create a fresh entry and retain the original filename. The local preview requires explicit confirmation. Atlas JSON keeps stable identifiers and skips duplicates. Unavailable destinations are retained as advisory typed references and may resolve when their original workspace is available. Portable notes and printable anthologies may contain private writing. Complete workspace ZIP v11 includes the new stores. The 50 MB uncompressed record-manifest limit applies at export and restore. JSON v1 and ZIP v2 through v10 remain importable.

Resurfacing is opt-in per entry. Archived or excluded material is ineligible. Global commands and resume navigation show static labels. The Aman Times has an optional Ideas & Reflections desk with factual entry counts. A private excerpt must be selected deliberately before its body is read. Shareable previews omit these excerpts. Older snapshots retain their frozen figures and structure.

## Verification and boundaries

Release 4 remains the production and recovery baseline. The v11 to v12 upgrade adds empty stores and preserves existing Commonplace, arc, publication and attachment records. The browser rehearsal checks a blocked older connection, service worker replacement, ZIP v10 import and ZIP v11 restoration in isolated workspaces.

The archive uses IndexedDB indexes for time, category, tag, collection and due dates. Text filtering and backlink lookup still inspect local candidates. The Markdown renderer does not implement tables, embeds, plugins or a rich-text editor. Chaptered anthologies use browser printing. Atlas Home remains lazy relative to Second Brain. The benchmark fixtures use long fictional Markdown and note-to-note references. Results are local estimates. The autosave interval includes the 400 ms idle debounce, and similar fixture prose compresses more easily than diverse writing. At 5,000 notes, backlink lookup and Study filters still scan local candidates. The empty-profile Atlas Home comparison alternated six trials per build, with service workers blocked.

Run the browser suite with `ATLAS_BASELINE_VERSION=11` and `ATLAS_BASELINE_DIST` set to the local build of `atlas-release-4`, built with the `/WinterArc/` base. Set `MEMORY_BACKUP_STRESS=1` for the attachment-heavy restoration and `BRAIN_ARTIFACTS=1` to refresh the review artifacts.

[Phase 3A screenshots and measurements](atlas/second-brain/README.md)
