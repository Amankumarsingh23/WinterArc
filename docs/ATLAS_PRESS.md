# The Atlas Press

Phase 2.5 adds the local publishing house at `#/atlas/press`. Its publication is **The Aman Times**. Release 3 remains the production baseline. The planned Release 4 will include this checkpoint and the preceding Arc Hall and Algorithm Workshop after a separate promotion.

## Reporting

`src/modules/press/reporting.ts` composes a report from read-only providers. Provider output includes a department identifier, a report version, a status, facts with stable metric keys, optional source references, and deterministic prose. `collect` isolates provider errors and can repeat the same calculations for an earlier range. To add a department, register its ID, title and provider, define its supported units and disclosure rules, and preserve support for older snapshots. Feature code owns the meaning of canonical data. Press reuses Cinema screening and ticket aggregation, Memory Lane resurfacing rules, and Arc Hall and Algorithm Workshop reporting.

Periods are inclusive and use the workspace's configured time zone. Date-only entries keep their recorded calendar day. Instant-based entries are queried with a UTC margin and rechecked in the workspace zone. An arc filter uses explicit recorded associations, including Memory Lane's explicit gallery association. Commonplace uses books linked by in-period reading when filtering by arc. Interviews and predictions have no arc association and are excluded from arc-filtered selections. Comparisons use separate matching keys and draw pairs only when both periods have a known comparable value. An empty provider, a failed provider, a recorded zero, and an unrecorded duration have distinct representations. Repeated references do not multiply the duration of one learning session. Identified episodes use Cinema's deduplication rules. DSA legacy counts stay separate from unique identified solves. There is no total of overlapping activity durations.

Departments cover numbers, literature, cinema, coding, learning, vitality, photographs, arcs, editorial, correspondence, comparison and the back page. Vitality defaults to aggregate workouts and sports. The explicit private selection desk can add a recorded weight observation. The introductory vitality coverage does not calculate personal records, sleep, hydration or nutrition summaries. Detailed practice and concept notes and closing-ceremony material can be authored manually in the issue. Dedicated excerpt pickers for those fields and structured Then & Now spreads remain future refinements. Goals and expedition progress shown from a canonical current state are labelled accordingly. Press has no external metadata fetch or scheduling.

## Issue lifecycle

Monthly and annual slots derive from the calendar period and optional arc association. Custom drafts use the selected range and optional arc. Special issues use a reference assigned at creation. A draft can refresh the facts without replacing edited prose. The editor can choose Brief, Classic or Collector, reorder and suppress departments and figures, choose sources and a photo cover, edit captions or excerpts, select a contact sheet of up to 60 eligible photos, and write a front-page story, editorial articles and a back page.

Publishing locally freezes the report and selected excerpt metadata. Changes to a canonical title or session leave the published figures and prose intact. A correction retains the original issue ID, number and publication date and increments the revision. The application stores the current revision. Save each edition to PDF if you want a physical or digital record of earlier revisions. Archive and restore from the archive change visibility. Deleting an edition leaves its source records in the workspace.

Photos and catalogue artwork use keyed local lookups with one shared copy of the original attachment. When an asset is removed, the issue retains the text and source reference and shows a placeholder where the asset was used. You can remove personal editorial copies, captions and photos from the issue using the redaction action. Existing PDFs are independent files.

## Privacy and print

The automated correspondence provider reads only Time Capsule's envelope index and produces aggregate counts and neutral opened-letter references. The letter body is accessed by key only after an explicit editor selection and verification that the envelope and letter are opened. Private photos, health observations, reviews, journal excerpts and other personal passages require selection. Shareable mode omits these selections, personal cover prose, the back page, private authored articles and edited factual prose. The issue headline, subtitle, catalogue titles and nonprivate authored articles remain visible. Review these fields and the preview before sharing. Atlas navigation and resume show the Press destination label.

Broadsheet uses a centred masthead, narrow rules and compact columns. Illustrated uses a left-aligned masthead, wider type and large image plates. Both use Fraunces and DM Sans, with original local artwork as the default cover. The digital edition has an issue contents menu, responsive columns and keyboard-operable controls. Print preview offers A4, US Letter and A3. It waits for fonts and available images, then opens the browser's print dialog. Page numbers, print-specific margins and layout rules are built into the document. Browser engines and printer settings can paginate differently. Sample PDFs were generated by Chromium from fictional data.

## Storage and recovery

Dexie v11 adds canonical `pressEditions`, derived `issueCards`, book start/completion indexes and the skill creation index. The existing personal and demo database names are retained. The additive upgrade leaves canonical records and attachments in place. ZIP v10 includes drafts, published snapshots, editorial selections and the existing attachment files and checksums. Restore rebuilds issue cards. The importer continues to accept JSON v1 and ZIP v2?v9. A historical source reference can outlive its canonical record. Validation checks issue structure and unique slots while allowing that case. A complete workspace ZIP contains personal material and should be stored privately. The newspaper PDF is a separate export.

The Chromium migration rehearsal uses populated Release 3 v9 storage, tests the blocked upgrade and service worker replacement, and checks stable IDs, attachment bytes, offline behavior and restoration of the older ZIP into an isolated upgraded profile. Once upgraded, recover with v11-compatible code and a verified workspace backup. Returning to an older deployment does not downgrade IndexedDB.

## Performance and review

The Press route, studio and reader load on demand. Home and archive read compact issue cards, with 18 cards per archive page. Providers use indexed ranges and keyed related-record fetches. The photograph selector uses thumbnails. Only selected photos are rendered in a publication, using stored display images and the existing object URL lifecycle. Collector lists can hold the indexed reporting period in memory. Archive text search filters lightweight metadata locally. Browser timings are local observations and vary by device, cache and viewport.

Atlas Home reached its heading in a median 381 ms on the candidate and 385 ms on Release 3 in six alternating empty-workspace trials. The four-millisecond difference is within run-to-run variation. See the [Home comparison](atlas/press/home-comparison.json).

See [Chromium measurements](atlas/press/measurements.json), the [desktop and mobile screen studies](atlas/press/README.md), and the [fictional sample PDFs](../output/pdf/). Reproduce them with `PRESS_ARTIFACTS=1` and `npm run e2e -- e2e/press.spec.ts`.

## Future departments

The Financial Express derives facts from MoneyOS. Keep income, expenses, transfers, savings, investments, valuation changes, liabilities and net worth distinct. Transfers between owned accounts are not income or expenses. Career & Work uses Career Chronicle. Travel & Exploration uses Explorer. People & Relationships uses Inner Circle. Dreams & Adventures uses Before 30. Arts & Hobbies uses Playground. Life Chapters, Soundtrack of My Life and Family Heritage Archive use their future canonical modules. They should apply the same reporting contract, preserve stable references, and require deliberate selection of personal passages. Each future department should expose comparable periods and units only where supported by records.


## YouTube coverage

The Cinema Gazette now reports videos with recorded screenings in the issue period. Video highlights and private takeaway excerpts require explicit selection. Published issues retain their original snapshot. See [Cinema Smart Link Import](CINEMA_SMART_IMPORT.md).


## Release 4 edition layout

The Brief uses a single print column. The Classic protects compact department introductions and metric labels. The Collector retains detailed figures and uses a denser contact sheet for large photo selections. An issue stores the local activity cutoff used for its facts. The comparison heading reflects the actual comparison dates. See [Atlas Release 4](RELEASE_4.md).


## Ideas & Reflections

An optional Second Brain desk contributes factual counts. Selected excerpts require explicit inclusion and remain private in shareable previews. See [Second Brain](SECOND_BRAIN.md).
## Life in Chapters

The optional Life & Milestones department uses existing Life records, and requires explicit selection for private excerpts. Pre-existing publication snapshots retain their original content. See [Life in Chapters](LIFE_IN_CHAPTERS.md).
## Life Calendar

Parallel Lives consumes existing Press reporting metrics. Private comparison selections require explicit inclusion and existing newspaper snapshots are retained. See [Life Calendar](LIFE_CALENDAR.md).

## People & Relationships and Practical Life (Phase 6D)

Both departments are optional and start excluded. Include them in the Editorial Studio, refresh, then tick the names and stories you want printed. The shareable view leaves those out. Private and hidden people, sealed letters, document details, costs and open matters are never offered. Details: [Atlas Evidence Layer](ATLAS_EVIDENCE_LAYER.md#newspapers-and-the-day-machine).

All departments now take the names of their figures from the shared catalogue. Published editions keep the names and values they were printed with. The printable MoneyOS Chronicle now follows the financial year.

An edition that includes either new department cannot be opened by a build from before 6D.

## Editorial Renaissance (Phase 7A)

The Studio has seven stages and stores drafts as they are typed. New editions have a purpose, typed pieces, per-edition photograph frames and one of four new layouts. An optional bridge prepares a prompt for an outside writing assistant and checks the pasted answer. See [Editorial Renaissance](EDITORIAL_RENAISSANCE.md) and the [response contract](EDITORIAL_RESPONSE_CONTRACT.md).

Everything above about reporting, periods, privacy and snapshots still holds. Editions made before 7A keep the Broadsheet or Illustrated page described above, unchanged. Where this document describes the earlier single-page studio, the new document replaces it.
