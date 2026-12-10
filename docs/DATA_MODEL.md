# Data model

Dexie opens `WinterArc` for personal data and `WinterArcDemo` for isolated samples. Both use the same schema. Versions below refer to Dexie schema versions.

| Version | Stores or changes |
| --- | --- |
| 1 | `arcs`, `books`, `chapters`, `reading`, `dsa`, `media`, `watch`, `weight`, `journal`, `activities`, `settings`, `achievements` |
| 2 | Added `[arcId+date]` compound indexes to `reading` and `watch` |
| 3 | Added `memories`, `pictures`, `domains`, `skills`, `learning`, `letters`, `village`. Uniqueness is enforced for memory arc/date and village arc/milestone. |

The browser also stores the demo-mode selection as `winter-arc-demo` in localStorage. Atlas adds the separate `atlas.launcher.v1` key for launcher visibility and favourites. Service worker caches hold application assets. Workspace ZIPs include the selected database's records and attachments across all arcs.

Primary keys use stable string IDs, generally UUIDs. The settings row uses `preferences`. Most record stores carry `arcId`; Chapter and Reading also refer to `bookId`, and Watch refers to `mediaId`. Reading sessions can include chapter IDs. Skills point to a domain and optionally parent, prerequisite, book, chapter and session IDs. Learning history references a skill. Skill links to removed catalogue entries can remain as historical references. Weight and journal daily uniqueness is maintained by application logic and backup validation.

Book covers and title posters use inline image data in their catalogue rows. `pictures` stores JPEG full images and thumbnails as blobs under `memory/<id>` and `letter/<id>`. Memories always use a picture. Letter metadata records whether a picture is attached. Village unlock records carry a milestone key and timestamp. The original achievements row still stores badge names and the highest cabin day count.

## Ownership after extraction

| Owner | Canonical records | How Arcs uses them |
| --- | --- | --- |
| Arcs | Eras, journal, general activities, historic achievements and village milestones | Renders filtered views and computes milestones from activity |
| Library | Books, chapters and reading sessions | Uses original IDs and existing arc links |
| Cinema Club | Media titles and watch sessions | Filters and aggregates watch logs |
| Vitality | Weight measurements and later wellbeing data | Uses measurements for trends and consistency |
| Memories | Daily photographs and attachment references | Shows memory events and gallery progression |
| Skill Universe | Domains, concepts and status history | Reads learning history and cross-links catalogue IDs |
| Time Capsule | Letters, reflections and attachment references | Shows readiness metadata and post-office progression |
| Core | Workspace settings, store migrations, attachment blobs, shared relationship conventions | Serves live modules through local repositories |

These are ownership boundaries for extraction. Phase 0 still stores the same records and arc links. A future lifetime Library can read across arcs first, then introduce reusable catalogue ownership or membership links through a separately reviewed migration.
