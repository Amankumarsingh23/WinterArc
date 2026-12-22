# Privacy and backups

Winter Arc stores personal records and attachments in IndexedDB at the hosting origin, inside the browser profile that created them. The repository and development environment contain code and fictional fixtures. They cannot inspect or back up the actual browser workspace.

## Export a complete backup from production

1. Open [Winter Arc](https://amankumarsingh23.github.io/WinterArc/) using the same browser, profile and device where you normally record data.
2. If the demo banner appears, choose **Exit demo**. Check that your own arc and familiar records are visible.
3. Open **Settings** from the sidebar or under **More** on mobile. In **Data and privacy**, choose **Export backup**. This exports the complete current workspace, including archived arcs and attachment files. CSV downloads cover selected record types and are intended for analysis.
4. Confirm the download completed and locate the dated `winter-arc-backup-YYYY-MM-DD.zip` file. Check that **Last backup** has updated. Keep a second copy in a private location. Repeat from any other device or browser profile that holds separate records.
5. To validate the export in the original workspace, select that file through **Import backup**, wait for **Review backup import**, and check the displayed counts. Close the review dialog before choosing a merge or replace action. For a full restore rehearsal, use a separate browser profile, start a temporary arc there, then import and explicitly confirm **Replace** in that isolated profile. Check representative records and photographs before confirming the backup is ready.

The ZIP includes private photographs, letter bodies, reflections, and other activity records. Library ZIP v3 also includes reading goals and Commonplace entries. The printable Reading Wrapped includes aggregate reading information and lets you explicitly add completion reflections. It keeps session notes and Commonplace entries in the private Library. Sealing limits in-app visibility by local date. Browser storage and the exported archive contain readable letter content. Keep backups off public repositories and shared folders.

The Phase 0 launcher uses device-local visibility and favourite settings. Personal records, module settings and attachments continue to travel via the workspace backup. The launcher settings are excluded from that ZIP.

The production migration gate requires user confirmation of a complete backup and review of the migration plan. Test restores use fictional databases only.

## After Release 1 promotion

Open **Winter Arc Today** from Atlas. In your usual browser profile, verify current and archived arcs, reading history, DSA, entertainment, weight history, photo previews, skills, future letters and village progression. Open **Lifetime Library** and check that a familiar book and its historical reading sessions agree with Winter Arc. Then export a fresh ZIP v3 from Winter Arc Settings. Keep it alongside the pre-upgrade ZIP.

## Cinema Club candidate

ZIP v4 includes Cinema catalogue metadata, processed poster data, screenings, private notes and annual awards. Older ZIP v2 and v3 and JSON v1 still import. Cinema Wrapped includes aggregate activity, award selections and ticket art. Private reviews and reflections require explicit inclusion. Spoiler text is concealed in private previews until revealed and is omitted from global timeline metadata. Keep personal archives and printed exports private.

## After Release 2 promotion

In your usual browser profile, verify existing Winter Arc records and archived arcs, Library goals and Commonplace entries, Cinema titles and screenings, original arc links, poster and photograph previews, skills, future letters and village progress. Then export a fresh ZIP v4 and keep it privately alongside the verified pre-upgrade ZIP v3.

## Memory Lane candidate

Photographs, exact date and manually entered location labels, captions, albums and stories stay in the local browser database. Canvas processing re-encodes uploads as JPEG and avoids carrying the original metadata into the stored image. Browser camera and HEIC decoding support varies. Stored images are resized to a maximum edge of 1,920 pixels and may differ from the originals in resolution and quality. Keep original files separately when original fidelity matters.

A photograph or album can be excluded from resurfacing. Story and comparison print layouts hide private text by default. Portable photo ZIPs contain chosen stored photographs and basic metadata; they cannot restore an Atlas workspace. Complete ZIP v5 archives include everything and should be kept privately. Browser storage may be lost or evicted. A persistence grant reduces eviction risk and does not replace an independent backup. An ordinary unlocked browser profile can access these records.

## Vitality candidate

Health, training, sleep, nutrition and wellbeing records are stored locally. No external health services, telemetry or automatic nutrition estimates are used. ZIP v6 is the private workspace backup and includes Vitality data. The printable retrospective omits weight, body measurements and private reflections by default. An explicit checkbox includes them when requested. Global timeline projections supply the record type, date and identity without measurements or reflections. The browser profile can access its own records, so use a private profile and trusted backup storage.


## Phase 2D Skill Universe

Skill Universe remains local. ZIP v7 is a complete private archive and includes concept notes, learning difficulties, expedition reflections, and revision answers. External resources are opened only through explicit links. Timeline previews omit private journal content. The printable retrospective excludes notes by default and can include recent journal notes with explicit consent. Review dates are manual. Snooze moves the later of today or the existing review date forward seven days.


## Phase 2E Time Capsule

Sealing is a local interface feature. Browser storage, device access, developer tools and complete workspace ZIP backups can reveal the original text and photographs, and the device clock can affect eligibility. Release and date previews show only envelope metadata. The Observatory readiness link uses a Boolean result with no title, opening condition or other letter details. Timeline links identify opened correspondence generically. The archive can search sealed letters by title, type and tags. It searches body text only for opened letters.

An opening date is a calendar date in the configured workspace time zone. The date is the earliest opening day, with late opening allowed. An Open When condition requires the owner to confirm it, and a date alongside a condition must also be reached. Opening is deliberate and records an actual timestamp. Returning an unopened letter to drafts is an explicit cancellation that clears the current seal. The original creation timestamp is preserved. Calendars receive a generic all-day event with the chosen date and no letter text.

Print views contain selected opened correspondence. Photographs, private reflections and interview answers each require explicit inclusion. ZIP v8 retains all of these for recovery. Memory Boxes keep references to existing photos and letters. Sealing a box affects only what its own interface reveals, and later edits, deletion or visibility changes to a referenced item still apply. Time Capsule checks for ready letters on visits and while its page is active. It does not schedule externally delivered notifications.

## Phase 2F privacy

ZIP v9 includes complete journal entries, notes, snippets, arc reflections and contest reflections. Timeline links show generic activity labels. Printable reflections and photographs require explicit inclusion. Code snippets are stored as text.

The optional Codeforces previews use the official anonymous API. The caller supplies a public handle for submissions and ratings. Each preview requests one page of up to 100 submissions and waits at least two seconds between requests. Saving is explicit and idempotent by platform and submission IDs. The rating endpoint supplies the observed rating-update time, and the contest list supplies upcoming start times. LeetCode uses manual entry or local JSON import. [Codeforces API introduction](https://codeforces.com/apiHelp) · [Codeforces methods](https://codeforces.com/apiHelp/methods) · [LeetCode terms](https://leetcode.com/terms/)


## Issues and exports

Workspace ZIP v10 includes private issues and excerpts. Newspaper print preview supports a shareable mode with stricter disclosure. Review any exported PDF before sharing it. See [The Atlas Press](ATLAS_PRESS.md).


## YouTube link retrieval

Cinema contacts YouTube when the user requests details for a pasted link. Saved artwork is local, and private takeaways stay out of shareable newspaper previews. ZIP v10 backups containing YouTube titles require a compatible build when restored. See [Cinema Smart Link Import](CINEMA_SMART_IMPORT.md).


## Second Brain and ZIP v11

## Playground and ZIP v16

Playground records and linked photographs are private workspace data. The Creative Book excludes writing, reflections and photographs until each is explicitly selected for printing. By default it prints only the title, category, status, hobby, dates and journal-entry count of each piece. "Include writing and reflections" adds the description, motivation, reflection, lessons and the latest 12 drafts and milestones. "Include photographs" adds up to six linked photographs per piece. Life Calendar receives neutral categories (Hobby session, Creative milestone, Experiment) and canonical links, never titles or reflections. Published Atlas Press issues keep their frozen snapshot when Playground records are added later. Creativity & Hobbies appears only when it is selected for an edition. Gallery and retrospective views use stable Memory Lane references and do not duplicate attachment bytes. Playground Wrapped reports only recorded hobbies, sessions, projects, creations and discoveries; it does not invent time or effort. ZIP v16 includes the four Playground stores and existing attachment files, while older ZIP formats remain restorable with empty Playground collections.

Portable note files contain private writing. Workspace exports include the new canonical records. Published shareable issues omit Second Brain excerpts. See [Second Brain](SECOND_BRAIN.md).
## Life in Chapters

ZIP v12 includes Life in Chapters and existing attachments. The private autobiography print flow requires explicit inclusion of reflections and photographs. The Aman Times uses dated activity and explicitly selected excerpts. See [Life in Chapters](LIFE_IN_CHAPTERS.md).
## Life Calendar

ZIP v13 includes private calendar events and the optional resurfacing preferences. Historical previews apply source privacy restrictions. See [Life Calendar](LIFE_CALENDAR.md).

## Phase 4A · Before 30

All dreams, history and linked IDs are local and included in complete backups. Keep archives private. The loved-ones flag suppresses home, calendar and newspaper projections. It is a collection filter, not encryption or a separate login. Titles remain visible when browsing the catalogue and relevant collections. Calendar labels omit the title and are excluded from incidental resurfacing. The optional Before 30 newspaper department counts dated fulfilments only, with no titles, prose from the dream or images. Publication freezes the selected report.

Postcards and the book print selected titles, dates and artwork. Writing and eligible photographs require separate opt-ins, reset on book selection changes. Hidden photographs and hidden albums are excluded. Review the preview and wait for images to load before printing. Source URLs open only on request.

## Phase 4B · Explorer

Explorer records locations only by manual entry or deliberate Studio import. There are no geolocation calls, map tiles, automatic lookups or companion directory. Following a source link opens the destination explicitly. Hidden memories and photographs from hidden albums are omitted. Print previews start with no selections. Private text, companions and pictures require inclusion. Selected titles, dates, stops and a typed postcard greeting are printable. Review these fields for sensitive details. Complete ZIPs are private and contain locations and writing. Calendar projections withhold names and are excluded from automatic resurfacing.

## Phase 5A · MoneyOS and ZIP v17

MoneyOS keeps financial records only in this browser's IndexedDB. It makes no network requests for prices, banks or analytics and has no cloud sync. Local storage is not encrypted, and discreet mode only hides figures on screen; it does not protect the data. MoneyOS never asks for passwords, PINs, OTPs, CVVs or full card or account numbers, and accepts at most the last four characters as a mask. Statements are read locally. ZIP v17 contains every account, transaction, salary package, goal, policy and private note, so treat it like a bank statement. Printed chronicles withhold amounts and writing unless each is included. Calendar items use generic titles, and The Aman Times reports counts only after an edition opts in. Data Studio treats descriptions, receipts, masks and institutions as private fields. Develop and test with fictional records only.

## Phase 5B · Career Chronicle and ZIP v18

Career Chronicle keeps professional records only in this browser's IndexedDB, makes no network requests and integrates with no employer system, email, repository or chat tool. Storage is not encrypted and is not an enterprise vault. Every editor warns against storing proprietary code, internal data, client information, confidential financials, restricted research, credentials, security-sensitive architecture, non-public employer documents or anything an employment agreement prohibits. Atlas Home, global search, Calendar and newspapers show no Career titles, organizations or outcomes; Calendar uses generic labels for exact dates only. Résumés, portfolios, postcards and Wrapped exclude reflections, feedback, evidence notes, compensation and private journal entries; the Brag Book and autobiography include reflections only after an explicit checkbox. Person entries hold role context and lessons, not contact details. ZIP v18 contains every Career record including private reflections; store it as privately as the workspace itself. Develop and test with fictional records only.

## Phase 5C · Inner Circle and ZIP v19

Inner Circle holds information about other people, so it asks for little: names, approximate dates, a general location and what you choose to remember. It does not request or store government identifiers, authentication secrets, others' medical records, precise live locations, unnecessary financial details, confidential employer or family documents, or private communications collected without permission. There is no contacts import, social-network, messaging or location integration, no facial recognition and no inference of relationships or feelings; nothing is transmitted. Atlas Home and global search show no names; Calendar and the Day Machine use generic labels unless you name a non-private person's birthday or an occasion yourself; resurfacing excludes Inner Circle; newspapers have no People department. Private and hidden people, private notes, reflections, private moments and private heritage are left out of every book, postcard, tree, album and Wrapped unless *Include private people, notes and reflections* is ticked for that print. Printed trees omit birth years by default. Sealed Time Capsule letters never reveal their title or contents. People who have died raise no celebratory prompts; a remembrance appears only if chosen. ZIP v19 contains every Inner Circle record including private notes; store it as privately as the workspace itself, and remember it describes other people. Develop and test with fictional people, families and photographs only.

## Phase 5D · Life Admin and ZIP v20

Life Admin is a catalogue of where things are, not a vault. It never asks for passwords, OTPs, PINs, recovery codes, private keys or full payment card details, and saving or importing refuses text that looks like one (labelled values such as `password:` or `otp=`, PEM private keys, PAN-shaped and 12-digit identity-like numbers, and 13–19 digit card-like numbers). Document and serial numbers are kept only as a *mask* of at most four characters. Locations are general (*document folder at home*), never an address; possessions carry no monetary value; scans are not stored (a possession may point to an existing Memory Lane photograph).

Kept out of Atlas Home, global search previews, Life Calendar titles, the Day Machine and resurfacing: Calendar sees only *Appointment*, *Administrative deadline*, *Follow-up*, *Document expiry*, *Warranty ends*, *Membership renewal*, *Lease ends*, *Maintenance due* or *Transition target*. Prints leave out locations, masks, notes, lessons, reflections and private handbook entries unless *Include private details* is ticked; the emergency sheet prints a sensitive card's fields only when each is individually ticked. Data Studio exports treat location, contact, cancellation, lessons, outcome, coverage and the document renewal procedure as private fields. The Aman Times gains no Practical Life department in this phase.

Every room's footer says that browser storage is not encrypted, masking is not encryption, and complete backups include these records. ZIP v20 adds the fifteen Life Admin arrays; JSON v1 and ZIP v2–19 import them as empty. Restores refuse two reminder preferences for one record and two live audits for one year; links between Life Admin records and other worlds stay advisory. All development, test and screenshot data are fictional.

## Phase 6A · Universal Day Machine

No stored data, schema or backup format changes. ZIP v20 is unchanged.

The temporal projection separates four kinds of access: deliberate exploration, incidental resurfacing, local sensitive detail and the read-only evidence contract.

- Health values, money amounts, payees and accounts are never read into default projections or the daily summary. MoneyOS contributes only a per-day count of posted records.
- People, administration, career, correspondence, journal and personal calendar events stay generic in every scope.
- Hidden photographs, hidden albums, private Inner Circle moments, archived or excluded notes, private decisions and sealed letter contents are excluded at the query boundary.
- The Day Machine's reveal switches show health values (without notes) and MoneyOS-calculated daily totals on that screen only. They are never stored, placed in the address, exported, carried to another view or made available to the evidence contract.
- Nothing is transmitted.

See [Universal Day Machine](UNIVERSAL_DAY_MACHINE.md#privacy-boundaries).

## Release 7 · ZIP v20 in production

Release 7 makes ZIP v20 the production backup format. It contains MoneyOS ledgers, Career reflections, notes about other people and household administration, all readable. Before promotion, export a complete ZIP v16 from Release 6 and check its counts in the import preview without applying it. After promotion, export a ZIP v20 and keep it beside the ZIP v16: Release 6 cannot read ZIP v20. The cumulative privacy review and the limits of discreet mode, masks and secret detection are in [Release 7](RELEASE_7.md#privacy). Development, tests and screenshots used fictional records only.

## Phase 6B · Connected Discovery

No stored data, schema or backup format changes. ZIP v20 is unchanged. The search index lives only in the open tab's memory and is never written, exported or included in backups.

- Search tiers: standard records are searched by text; personal worlds (Career, Inner Circle, Life Admin, Time Capsule, Journal, personal calendar) only when *Include personal worlds* is ticked, and only by title and details; restricted records are never indexed, named or counted.
- Restricted: every MoneyOS store, health measurements and goals, sealed and draft letters, hidden or private people, moments and heritage, confidential Career records (opportunities, decisions, reviews, résumés, career journal), sensitive Life Admin records, unpublished editions, hidden photographs and photographs in hidden albums.
- Snippets, highlights, facet counts, Connection Map labels and backlink previews come from the same tiered documents, so they cannot reveal restricted records. Panels never say that something was hidden.
- No search history is kept, and the command palette never searches records.
- Nothing is transmitted.

See [Connected Discovery](CONNECTED_DISCOVERY.md#privacy).

## Phase 6C · Universal Capture

Capture is local: no network request, model or provider is involved. ZIP v20 is unchanged; the optional `brainEntries` fields `intended`, `awaiting` and `capture` are included in backups like any other field.

- Recents and favourites store action IDs only. Templates never keep dates, amounts, health measures, photographs, long free text or links, and never a field marked sensitive.
- Unfinished forms are kept in `sessionStorage` for standard-privacy actions only.
- Restricted captures (MoneyOS, Vitality, Time Capsule letters, Inner Circle gratitude, moments and gift ideas, Life Admin cases and appointments, Career achievements and opportunities) show only their kind in receipts, and follow Connected Discovery's tiers, so they are never searchable.
- Sensitive inputs use `autocomplete="off"`. Selectors show labels only, never hidden people or MoneyOS role categories.
- Life Admin's secret detection also guards Second Brain and inbox captures.
- The demo workspace has its own database and its own preferences key.
- The future assistant contract denies everything by default and hides sensitive preview values from non-owner principals; only the owner can confirm.

See [Universal Capture](UNIVERSAL_CAPTURE.md#privacy).

## Phase 6D · Evidence Layer

- A report reads only the worlds selected for it. MoneyOS and health values need their own tick each time, and that choice is never stored.
- Showing something on this device never permits sending it. A report for someone else or for an AI is built separately, from 12 standard worlds only.
- Outgoing text has no ids, links, photographs, people, sealed letters, passwords or codes, employer information, journal, money, health measurements or private administration.
- Titles and notes that name someone in Inner Circle, a travel companion or an employer, or look like an identifier, are withheld. Nicknames and descriptions cannot be recognised. **Read the text before you share it.**
- Atlas sends nothing. Copying into an AI service gives that service the text, under its own terms. Copying by hand does not make it private.
- The clipboard and saved files are outside Atlas. Delete them yourself.
- Evidence writes nothing. A workspace restored from a full backup gives the same evidence, which a test confirms by fingerprint.
- **Backups contain the resized copies of photographs (at most 1920 px), not the original files.** Keep your originals.

## Release 8 · ZIP v21

Release 8 writes ZIP v21 and reads JSON v1 and ZIP v2 to v21.

- **A Release 8 backup cannot be restored into Release 7 or earlier.** They answer *This ZIP backup version is unsupported.* and change nothing. This is deliberate: Release 7 accepted the previous format and silently dropped the Atlas Inbox notes.
- **Keep the ZIP v20 exported from Release 7 before the upgrade.** It is the only archive Release 7 can restore. Export a fresh ZIP v21 after the upgrade and keep both.
- A backup holds every record in readable form. Store it as privately as the workspace itself.

**Backups refused after a Replace.** In Release 7, replacing the workspace with a backup of a different arc could leave an award for the arc that was removed. Every backup made afterwards was then refused with *A achievements record references a missing arc.* Release 8 no longer creates such an award, leaves existing ones out of new backups, and can read the affected backups. Awards are calculated from records, so nothing written by the owner is lost.

**Outgoing evidence.** The check on titles and excerpts is not perfect redaction. Read the whole text before sharing it. See [Evidence Contract](EVIDENCE_CONTRACT.md).

## Phase 7A · Editorial Renaissance

- **Publishing is local.** *Publish locally* keeps an edition on this device. A PDF or printed copy holds everything on the page.
- **Private in the newspaper does not mean allowed outside.** A prompt for an outside assistant is built from `external` evidence only. The edition's headline, your articles, captions, photograph ids and pictures are never in it.
- A confirmation covers one exact text. Any change withdraws it.
- The check on outgoing text cannot recognise everything private. **Read the whole prompt.** Once pasted elsewhere, it is held under that service's terms.
- An answer is untrusted text. It becomes proposals for one draft, and cannot publish, change a record or name a table.
- Draft editions keep the last prompt's evidence and unused proposals, so they are in a full backup until the edition is published or you press **Forget the prompt**.

**ZIP v22.** Phase 7A writes ZIP v22 and reads JSON v1 and ZIP v2 to v22. Release 8 and earlier refuse v22 and change nothing. Keep a ZIP v21 exported from Release 8 before any upgrade.

## Phase 7B · Keepsakes

- A kept page is as private as the workspace. Printing it from its own page includes everything on it.
- **Choosing something for a page does not allow it to be shared.** *Prepare a copy to share* checks each part again and starts with ordinary records and figures only. Writing and photographs need a tick for each copy, and the choices are not stored.
- Money, health measurements and sealed letters are never offered. Journal, people, career and practical-life records cannot enter a copy to share.
- The check cannot judge what the owner wrote or what a photograph shows. **Look at the page before sharing it.**
- Deleting a record does not erase its text from a page that was already kept. Delete the keepsake as well if the text should go.
- Hiding or deleting a photograph in Memory Lane removes it from every kept page. PDFs and images saved earlier are not affected.
- Nothing is sent by Atlas.

**ZIP v23.** Phase 7B writes ZIP v23, with drafts and kept pages, and reads JSON v1 and ZIP v2 to v23. Phase 7A and earlier refuse v23 and change nothing.

## Phase 7C · [Life Wrapped](ATLAS_LIFE_WRAPPED.md)

A ZIP from this build (v28) includes local writing, private figures, styles and kept snapshots. Treat the complete ZIP as private. A shelf label uses only the period. A shared book is rebuilt separately under current permissions. Text and photographs require review. Deleted or hidden image files leave their windows unavailable. Deleting a source does not erase historical words or figures in a kept book.
