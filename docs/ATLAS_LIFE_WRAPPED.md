# Atlas Life Wrapped

Phase 7C on `atlas-life-wrapped`, based on Phase 7B at `0290015`. Local acceptance candidate. No production migration has been made.

## First walk

Open **Life Wrapped** from Atlas Home or the command palette. Pick a year, month, quarter, birthday year, arc, chapter, custom range or lifetime. December opens the current year first. In other months the first suggestion is the preceding year.

- **Journey** starts in Almanac on archival paper. Swipe, use the arrows, choose a chapter, or focus the wall and use Left, Right, Page Up, Page Down, Home or End. On phones, **More** holds editions, figures and Studio. **How to read this** explains the picture. Record controls expose full titles when a drawn label has to be short.
- **Figures** opens the Almanac. Choose a row to inspect the versioned definition, coverage and records. **Set it beside another** opens two pictures, both date ranges and the differences for compatible metrics. The heading distinguishes unfinished periods. The comparison gives no percentage from an absent or zero baseline.
- **Make it yours** opens Yearbook Studio. Try Exhibition, Night Sky, Monsoon, Matchbox or Cinema. Choose a palette or sample a photograph locally. Change the pen, lettering, paper, cover and chapter treatments. Lock choices before **Surprise me**, undo a change or save the style for another period. Only an edit starts a draft.
- Choose chapters, move selected records forward, replace a suggestion, close a window, add words and explicitly opt into any private ledger. Review the facing pages. **Keep it** freezes the edition. Reopen it from Life Wrapped or the Keepsake Cabinet. Make corrections on a revised copy.
- Use **Prepare a copy to share** before making a file for another person. Review every page. Printing the ordinary studio or kept book includes local material, including any private drawer.

## What is reused

| Existing part | Role |
| --- | --- |
| Evidence Layer and Day Machine | The period, permissions, metric definitions, source records and dated events. The model reuses the packet reading for the wheel and road. |
| Research Desk and Parallel Lives | The same record drill-down and packet comparison. No life score or winner. |
| Library, Skills, Cinema | Completions, sessions, concept relationships and screenings. A repeat screening is distinct from another title. |
| Workshop and Playground | Dated practice, projects and experiments. Legacy totals do not create identified solves. |
| Explorer and Vitality | Recorded visits and positions, workouts and sport sessions subject to visibility settings. |
| Memory Lane, Press, Daily Portrait | Local pictures, visibility checks, fingerprinting, engraved plates, seeded strokes, calendar seasons and calculated moon phases. |
| Life in Chapters, arcs, Before 30 | Dated events and landmarks. Arc ownership is distinguished from a coincident date. |
| Existing excerpts and reflections | Optional owner-selected words. No sealed letter is read. |
| MoneyOS, Career, Inner Circle and Life Admin | Separate opt-in local ledger. Currency units remain distinct. |
| Keepsake Cabinet and print tools | Shelf, revisions, image rendering and browser printing. A yearbook has its own page plan. |

Existing world reports, Winter review and arc closing remain available separately.

## What the drawings mean

| Chapter | Evidence | Decoration |
| --- | --- | --- |
| Opening | A ray per day, or month over long spans. Length follows recorded worlds up to five rings. Moon phases are calculated for the dates. | Compass, ink, seasonal bands and paper. Calendar seasons do not describe observed weather. |
| Intellectual Life | One spine per displayed completion, thickness from recorded pages or the standard width when unknown. One star per studied concept, size from sessions, joins from recorded relationships. | Book height, colour, invented cover patterns and star positions. |
| Culture | One stub or poster per screened title, first screening date and repeat count. Favourites precede early titles on the marquee. | Tilt, theatre lights, poster illustrations and colours. |
| Things I Made | Weeks or years of practice grouped by craft, plus finished projects. Picks and triangles have the caps stated in the legend. | Fabric, ornamental borders and gallery patterns. |
| World I Explored | A stamp per displayed visit. Pins require a recorded position, excluding home. | Contours, ornament and sea. No inferred route or geocoding. |
| Moments I Kept | A window per period part. A lit window holds a chosen photograph or keepsake. Closed means nothing chosen. A future part is distinct. | House, trees, hills, sky and sunset. |
| Life in Motion | One frame per displayed workout or sport session in date order. | Pose cycles through a stride. It says nothing about speed, effort or health. |
| Chapters I Lived | Landmarks follow recorded dates and kinds. More landmarks need more room. | Weather, relief, foliage, stars and road geometry. The final moon is calculated. |
| Letter | Only the owner's words. | Lamp, paper, pen and writing line. |
| Connecting line | None. Its endpoints meet in the current order. | Entirely decorative. |

Empty subject chapters fall away. A missing measure stays distinct from a recorded zero. The graphic limits in `walls.ts` keep touch targets legible. The wall can show up to 120 books, 60 concepts, 48 titles, 18 projects, 24 visits, 96 activities and 90 landmarks. Printed illustrations use lower limits. Notes list additional records, with at most 96 individual movement entries. The Almanac provides the underlying figures. A printed book is selective.

## Data and privacy

`period.ts` uses inclusive civil dates. A 29 February birthday falls on 28 February in non-leap years. The birthday is supplied by the owner and appears in the local route. Avoid sharing an address or browser history. The date range remains part of a kept edition. A lifetime walk longer than 800 days reports progress and can stop between worlds. Detailed chapter records require indexed reads in addition to packet metrics.

`model.ts` supplies all three views. Studio keeps the evidence snapshot separate from choices and writing. Draft updates check the last stored revision before writing. The reader decides whether to refresh changed evidence. A kept composition retains its picture selection and a separate description of exclusions, window choices and ordering for revision. Identical saves reuse an existing book. The original remains when a revision is created or deleted.

Database v24 adds (ZIP v24 before the merge with Release 8's Library work, ZIP v28 since) **yearbooks** and **yearbookStyles**. The one- or two-day keepsake format cannot represent the period, ordered chapters, versioned definitions, many selected records and writing of a book. Styles can exist without a book. Earlier backups receive empty collections. A book holds references and SHA-256 fingerprints of its selected photos. Keep a complete backup including the image files. Deleted, replaced or hidden photos cannot be reconstructed from a fingerprint. Frozen words and figures may still refer to removed records. Delete the local book separately to remove that history.

A shelf shows periods instead of authored titles. The share review checks current permissions, availability, links to people, identifiers and photo state. The shared edition is composed separately. Personal words and pictures start off, the drawer is excluded, and unavailable records cannot be re-enabled. Removing a displayed record also withholds its world's totals and day marks in that copy. The app cannot detect every sensitive detail in writing or imagery. Share only a reviewed, rendered file. Complete workspace ZIPs are private.

## Print and verification

The browser lays out A4 pages on demand, including a cover, endpapers, chapter openings, numbered notes and a panorama across facing pages. Print at 100%, with browser headers and footers off. A CSS containment boundary on each leaf prevents wide art from shrinking the whole book. The same fonts serve the Journey and the book. Devanagari rendering depends on available glyphs.

Use Node with the locked dependencies. Set `PAGES_BASE=/WinterArc/` for the Pages build. Run lint, TypeScript, Vitest and Playwright Chromium with one worker and zero retries. For the visual fixtures set `ATLAS_WRAPPED_ART` to a local output folder. The tests paint fictional photographs and use a fixed January 2032 clock. Set `ATLAS_PHASE7B_DIST` to a built 0290015 and `WRAPPED_BENCH` to a JSON output path to include the large-workspace benchmark. Upgrade tests use builds of Releases 7 and 8 and Phases 7A and 7B. See the [acceptance report](PHASE_7C_ACCEPTANCE.md).
