# Design system

## Atlas shell

Midnight charcoal `#191918` is the background, warm ivory `#f5ecda` is the primary text, and muted gold `#d7b981` marks actions and selected states. Raised surfaces use `#22211e`, secondary text uses `#c1b6a3`, and rules use `#403a31`. Keep semantic meaning in labels and iconography alongside colour. Pair Fraunces for editorial headings with DM Sans for interface copy.

Keep a compact desktop rail and mobile bottom bar. Start with a spacing rhythm of 4, 8, 12, 16, 24 and 32 CSS pixels. Use generous working margins on desktop and preserve primary actions at 320 CSS pixels. Each screen should have one main landmark, an unambiguous heading and predictable keyboard order.

## World personalities

Treat palette overrides and illustration as clues to a place. The launcher uses glacier ink for snow and constellations, leaf and timber for reading and the village, rust and paper for photographs and tickets, and amber for letters and archived pages. Winter Arc retains its existing theme and settings. Future worlds should choose layouts appropriate to their material, such as a shelf, a contact sheet or a chronological journal.

Create artwork as local SVG shapes with a sized view box and decorative accessibility semantics. Compass, arch, wood grain and cartographic lines carry the identity. Keep illustrated entrances legible at mobile sizes and offer a compact list using the same destinations, search, favourites, and visibility settings. Use actual workspace records for text and photographs.

## Motion and input

The transition tokens are 100 ms for immediate feedback, 130 ms for hover, 200 ms for navigation and 420 ms for special gestures such as aligning the compass. Use transitions that reverse on interruption. The sky changes with local time and the landscape uses fixed Northern Hemisphere seasons. The sky itself needs no continuous animation.

Respect `prefers-reduced-motion` by eliminating transition durations and providing the final selected state. Use visible focus, keyboard-reachable controls, and native modal focus management. The global command palette supports Ctrl/Cmd+K, arrow-key selection, Enter, Escape, and touch. Favourites and visibility affect both launcher and navigation results. Use concise accessible names and keep commands scoped to implemented routes.

## Phase 1 Library

Forest green `#242c25` anchors the rail and reading desk, walnut `#79553b` holds the shelf edges, and paper `#ece2cb` and brass `#d7b67e` support contrast. Leather red carries errors and book-spine accents. Use Fraunces for headings, DM Sans for everyday forms, and a brief 180 ms book-open transition with a static reduced-motion result.

| Direction    | Desktop                                             | Mobile                                            | Evaluation                                                                                                                                                                                          |
| ------------ | --------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reading Desk | [Desktop](atlas/library/explore-desk-desktop.png)   | [Mobile](atlas/library/explore-desk-mobile.png)   | Selected. Puts resume and capture before the illustrations on narrow screens. One local SVG and a short action hierarchy suit repeat visits and keyboard navigation.                                |
| The Stacks   | [Desktop](atlas/library/explore-stacks-desktop.png) | [Mobile](atlas/library/explore-stacks-mobile.png) | Collection-first scene with a wall of titles. Better suited to deliberate browsing, where covers may load incrementally. Using it as home would move capture below several rows of books on mobile. |

The first review reduced mobile desk artwork and simplified compact book-cover treatment so the current-reading list starts sooner. The second clarified completed-book summaries and made Wishlist and Archive available directly from the shelf toolbar.

Final [Reading Room desktop](atlas/library/room-desktop.png), [Reading Room mobile](atlas/library/room-mobile.png), [Bookshelf desktop](atlas/library/shelf-desktop.png), and [Bookshelf mobile](atlas/library/shelf-mobile.png) were captured with fictional records.

## Phase 0.5 exploration and review

| Direction       | Desktop                                          | Mobile                                         | Evaluation                                                                                                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Observatory | [Desktop](atlas/explorations/window-desktop.png) | [Mobile](atlas/explorations/window-mobile.png) | A room and changing view frame the everyday actions. The split layout makes it possible to show the greeting, capture and resume ahead of the illustration on narrow screens. Selected.                                                                                                             |
| The Field Atlas | [Desktop](atlas/explorations/map-desktop.png)    | [Mobile](atlas/explorations/map-mobile.png)    | A map leads a destination-first composition, with a smaller action strip and named regions. The larger illustration takes space away from workspace context and suggests map navigation that is hard to expose consistently on touch and keyboard. Keep the cartographic character in the branding. |

Both explorations were rendered in Chromium as schematic prototypes using fictional content. Both use small inline vector scenes. The Field Atlas introduces map labels and a larger visual area, while the Observatory leaves the interaction and reading order to regular HTML links.

The first implementation review brought current-arc context ahead of favourites, gave recent memories framed thumbnails, and sized the artwork independently of stored content. A second review widened the Winter Arc entrance artwork for desktop, aligned the first row, and tightened the launcher toolbar across breakpoints.

| Screen       | Desktop                                          | Mobile                                         |
| ------------ | ------------------------------------------------ | ---------------------------------------------- |
| Phase 0 home | [Desktop](atlas/explorations/before-desktop.png) | [Mobile](atlas/explorations/before-mobile.png) |
| Observatory  | [Desktop](atlas/home-desktop.png)                | [Mobile](atlas/home-mobile.png)                |
| Launcher     | [Desktop](atlas/modules-desktop.png)             | [Mobile](atlas/modules-mobile.png)             |
| Settings     | [Desktop](atlas/settings-desktop.png)            | [Mobile](atlas/settings-mobile.png)            |

## Phase 2A Cinema Club

Cinema black `#191419` and burgundy `#652c3a` frame antique brass and cream ticket paper. Fraunces carries marquee headings and DM Sans carries controls. The local SVG marquee uses brass rules, stage curtains and footlights. The diary uses a perforated film-strip edge. Tickets use cream paper and a brief stamp animation that becomes static with reduced motion.

| Study | Desktop | Mobile | Evaluation |
| --- | --- | --- | --- |
| The Marquee | [Desktop](atlas/cinema/marquee-desktop.png) | [Mobile](atlas/cinema/marquee-mobile.png) | Centred theatre artwork establishes the setting. The final Lobby moves the action controls ahead of the illustration to shorten mobile capture. |
| The Projection Room | [Desktop](atlas/cinema/projection-room-desktop.png) | [Mobile](atlas/cinema/projection-room-mobile.png) | Poster-first browsing gives the collection more presence. The artwork and posting order suit the Archive and reviews, while the Lobby favours quick viewing capture. |

The first visual pass corrected poster and form sizing and eliminated Archive overflow. The second reduced the mobile marquee illustration and tightened the action row, while keeping the capture and resume controls visible. Both studies and the final screens were rendered with fictional records.

| Final screen | Desktop | Mobile |
| --- | --- | --- |
| Lobby | [Desktop](atlas/cinema/lobby-desktop.png) | [Mobile](atlas/cinema/lobby-mobile.png) |
| Film Archive | [Desktop](atlas/cinema/archive-desktop.png) | [Mobile](atlas/cinema/archive-mobile.png) |
| Title detail | [Desktop](atlas/cinema/title-desktop.png) | [Mobile](atlas/cinema/title-mobile.png) |
| Next Screening | [Desktop](atlas/cinema/watchlist-desktop.png) | [Mobile](atlas/cinema/watchlist-mobile.png) |
| Screening Diary | [Desktop](atlas/cinema/diary-desktop.png) | [Mobile](atlas/cinema/diary-mobile.png) |
| Ticket Collection | [Desktop](atlas/cinema/tickets-desktop.png) | [Mobile](atlas/cinema/tickets-mobile.png) |
| Analytics | [Desktop](atlas/cinema/analytics-desktop.png) | [Mobile](atlas/cinema/analytics-mobile.png) |

## Phase 2B Memory Lane

Album paper, walnut and terracotta frame photographs and keep the archive distinct from Cinema Club. Fraunces is used for headings and DM Sans for controls. A small inline SVG album anchors the empty room. The archive uses white-bordered prints, a film-dark contact-sheet option and a brief image reveal with a static reduced-motion state. The photographs in these captures are generated landscape fixtures.

| Composition | Desktop | Mobile | Evaluation |
| --- | --- | --- | --- |
| Memory Room study | [Desktop](atlas/memories/room-study-desktop.png) | [Mobile](atlas/memories/room-study-mobile.png) | The centred album is recognizable. The final room moves art beside the heading on desktop and below capture on mobile. |
| Contact Sheet study | [Desktop](atlas/memories/contact-study-desktop.png) | [Mobile](atlas/memories/contact-study-mobile.png) | The opening strip helps browsing. The final room keeps capture first and uses the contact-sheet treatment in the gallery and print tools. |

The first refinement brought capture above the illustrations and grouped gallery prints by calendar month. The second reduced the mobile illustration and collapsed secondary filters, leaving search and arc selection visible so photographs appear sooner.

| Final screen | Desktop | Mobile |
| --- | --- | --- |
| Memory Room | [Desktop](atlas/memories/room-desktop.png) | [Mobile](atlas/memories/room-mobile.png) |
| Lifetime Gallery | [Desktop](atlas/memories/gallery-desktop.png) | [Mobile](atlas/memories/gallery-mobile.png) |
| Daily calendar | [Desktop](atlas/memories/calendar-desktop.png) | [Mobile](atlas/memories/calendar-mobile.png) |
| Album collection | [Desktop](atlas/memories/albums-desktop.png) | [Mobile](atlas/memories/albums-mobile.png) |
| Album detail | [Desktop](atlas/memories/album-desktop.png) | [Mobile](atlas/memories/album-mobile.png) |
| Photo Story | [Desktop](atlas/memories/story-desktop.png) | [Mobile](atlas/memories/story-mobile.png) |
| On This Day | [Desktop](atlas/memories/anniversary-desktop.png) | [Mobile](atlas/memories/anniversary-mobile.png) |
| Storage | [Desktop](atlas/memories/storage-desktop.png) | [Mobile](atlas/memories/storage-mobile.png) |
| Exports | [Desktop](atlas/memories/exports-desktop.png) | [Mobile](atlas/memories/exports-mobile.png) |

## Phase 2C Vitality

Forest and sage anchor the navigation and original botanical SVG. Ivory holds entries and graphs, with terracotta and lavender accents. Fraunces carries headings and DM Sans carries controls. Garden elements reflect days of documented participation and remain visible across gaps.

| Composition | Desktop | Mobile | Evaluation |
| --- | --- | --- | --- |
| The Garden | [Desktop](atlas/vitality/garden-home-desktop.png) | [Mobile](atlas/vitality/garden-home-mobile.png) | Selected. Places weight capture, workout capture and resume above the illustration on mobile. |
| The Wellness Journal | [Desktop](atlas/vitality/journal-study-desktop.png) | [Mobile](atlas/vitality/journal-study-mobile.png) | Prioritizes the editorial activity record. Its dated entries inform the final home's recent records section. |

The desktop review separated illustration and content and removed duplicate capture actions. The mobile review reduced the illustration height and gave secondary capture controls more space. Charts use plotted observations with labeled date ranges and explicit units. All screenshots use fictional records.

| View | Desktop | Mobile |
| --- | --- | --- |
| Body Chronicle | [Desktop](atlas/vitality/body-desktop.png) | [Mobile](atlas/vitality/body-mobile.png) |
| Training Room | [Desktop](atlas/vitality/training-desktop.png) | [Mobile](atlas/vitality/training-mobile.png) |
| Sports Club | [Desktop](atlas/vitality/sports-desktop.png) | [Mobile](atlas/vitality/sports-mobile.png) |
| Sleep Sanctuary | [Desktop](atlas/vitality/sleep-desktop.png) | [Mobile](atlas/vitality/sleep-mobile.png) |
| The Kitchen | [Desktop](atlas/vitality/kitchen-desktop.png) | [Mobile](atlas/vitality/kitchen-mobile.png) |
| Wellbeing Journal | [Desktop](atlas/vitality/wellbeing-desktop.png) | [Mobile](atlas/vitality/wellbeing-mobile.png) |
| Garden | [Desktop](atlas/vitality/garden-desktop.png) | [Mobile](atlas/vitality/garden-mobile.png) |
| Analytics | [Desktop](atlas/vitality/analytics-desktop.png) | [Mobile](atlas/vitality/analytics-mobile.png) |
| Retrospective | [Desktop](atlas/vitality/wrapped-desktop.png) | [Mobile](atlas/vitality/wrapped-mobile.png) |


## Phase 2D Skill Universe

Knowledge Galaxy is the default home. Its constellation links directly to exploration, while the Explorer?s Journal brings the latest active expedition and quick capture forward. Both compositions are available through preferences. The celestial palette uses midnight, indigo, starlight, nebula and antique gold with Fraunces headings and DM Sans body text. The original SVG has no animation. The Galaxy diagram uses distinct line patterns for relationship types, zoom with scrolling, and a compact list alternative.

The following Chromium captures use fictional workspaces.

| View | Desktop | Mobile |
| --- | --- | --- |
| Galaxy home | [Desktop](atlas/skills/galaxy-home-desktop.png) | [Mobile](atlas/skills/galaxy-home-mobile.png) |
| Journal home | [Desktop](atlas/skills/journal-home-desktop.png) | [Mobile](atlas/skills/journal-home-mobile.png) |
| Knowledge Galaxy | [Desktop](atlas/skills/galaxy-desktop.png) | [Mobile](atlas/skills/galaxy-mobile.png) |
| Concept Atlas | [Desktop](atlas/skills/concepts-desktop.png) | [Mobile](atlas/skills/concepts-mobile.png) |
| Concept detail | [Desktop](atlas/skills/concept-desktop.png) | [Mobile](atlas/skills/concept-mobile.png) |
| Expeditions | [Desktop](atlas/skills/expeditions-desktop.png) | [Mobile](atlas/skills/expeditions-mobile.png) |
| Learning Journal | [Desktop](atlas/skills/journal-desktop.png) | [Mobile](atlas/skills/journal-mobile.png) |
| Revision Room | [Desktop](atlas/skills/revision-desktop.png) | [Mobile](atlas/skills/revision-mobile.png) |
| Evidence Portfolio | [Desktop](atlas/skills/evidence-desktop.png) | [Mobile](atlas/skills/evidence-mobile.png) |
| Intellectual Chronicle | [Desktop](atlas/skills/chronicle-desktop.png) | [Mobile](atlas/skills/chronicle-mobile.png) |
| Analytics | [Desktop](atlas/skills/analytics-desktop.png) | [Mobile](atlas/skills/analytics-mobile.png) |
| Retrospective | [Desktop](atlas/skills/retrospective-desktop.png) | [Mobile](atlas/skills/retrospective-mobile.png) |


## Phase 2E Time Capsule

The illustrated Future Post Office is the default entry, with navigation by delivery state. The alternate Correspondence Desk puts the latest draft first. The artwork uses original SVG shelves and stationery with parchment, walnut, wax red, postal olive and brass. Fraunces is used for headings and DM Sans for forms and navigation. Opened letters have a short entrance transition that is removed under reduced motion. The archive also offers a compact list.

Fictional Chromium captures show both layouts and the principal rooms.

| View | Desktop | Mobile |
| --- | --- | --- |
| Future Post Office | [Desktop](atlas/time-capsule/post-office-desktop.png) | [Mobile](atlas/time-capsule/post-office-mobile.png) |
| Correspondence Desk | [Desktop](atlas/time-capsule/writing-desk-desktop.png) | [Mobile](atlas/time-capsule/writing-desk-mobile.png) |
| Correspondence Archive | [Desktop](atlas/time-capsule/archive-desktop.png) | [Mobile](atlas/time-capsule/archive-mobile.png) |
| Draft | [Desktop](atlas/time-capsule/draft-desktop.png) | [Mobile](atlas/time-capsule/draft-mobile.png) |
| Sealed letter | [Desktop](atlas/time-capsule/sealed-letter-desktop.png) | [Mobile](atlas/time-capsule/sealed-letter-mobile.png) |
| Opened letter | [Desktop](atlas/time-capsule/opened-letter-desktop.png) | [Mobile](atlas/time-capsule/opened-letter-mobile.png) |
| Memory Boxes | [Desktop](atlas/time-capsule/boxes-desktop.png) | [Mobile](atlas/time-capsule/boxes-mobile.png) |
| Prediction | [Desktop](atlas/time-capsule/prediction-desktop.png) | [Mobile](atlas/time-capsule/prediction-mobile.png) |
| Annual Life Interview | [Desktop](atlas/time-capsule/interview-desktop.png) | [Mobile](atlas/time-capsule/interview-mobile.png) |
| Print preview | [Desktop](atlas/time-capsule/print-desktop.png) | [Mobile](atlas/time-capsule/print-mobile.png) |

## Phase 2F visual review

Arc Hall uses an original landscape and banner illustration whose accent follows the arc theme. Its compact alternative prioritizes the historical and planned lists. The Workshop uses slate, blueprint lines and amber, with an original algorithm graph. Fraunces and DM Sans continue the Atlas typographic system. Both worlds use keyboard-operable controls and avoid decorative motion.

| View | Desktop | Mobile |
| --- | --- | --- |
| Arc Hall | [Desktop](atlas/arcs-dsa/arc-hall-desktop.png) | [Mobile](atlas/arcs-dsa/arc-hall-mobile.png) |
| Arc detail | [Desktop](atlas/arcs-dsa/arc-detail-desktop.png) | [Mobile](atlas/arcs-dsa/arc-detail-mobile.png) |
| Closing Ceremony | [Desktop](atlas/arcs-dsa/arc-wrapped-desktop.png) | [Mobile](atlas/arcs-dsa/arc-wrapped-mobile.png) |
| Lifetime Journal | [Desktop](atlas/arcs-dsa/journal-desktop.png) | [Mobile](atlas/arcs-dsa/journal-mobile.png) |
| Algorithm Workshop | [Desktop](atlas/arcs-dsa/workshop-desktop.png) | [Mobile](atlas/arcs-dsa/workshop-mobile.png) |
| Problem Bank | [Desktop](atlas/arcs-dsa/bank-desktop.png) | [Mobile](atlas/arcs-dsa/bank-mobile.png) |
| Pattern Atlas | [Desktop](atlas/arcs-dsa/pattern-desktop.png) | [Mobile](atlas/arcs-dsa/pattern-mobile.png) |
| Roadmap | [Desktop](atlas/arcs-dsa/roadmap-desktop.png) | [Mobile](atlas/arcs-dsa/roadmap-mobile.png) |
| Contest Arena | [Desktop](atlas/arcs-dsa/contest-desktop.png) | [Mobile](atlas/arcs-dsa/contest-mobile.png) |
| Analytics | [Desktop](atlas/arcs-dsa/analytics-desktop.png) | [Mobile](atlas/arcs-dsa/analytics-mobile.png) |


## The Aman Times

Broadsheet uses a centred masthead and column rules. Illustrated uses a wider masthead and image plates. Fraunces, DM Sans, ivory paper, ink and burgundy tie the print and reading views to The Atlas Press. See [The Atlas Press](ATLAS_PRESS.md).


## The Study

The illustrated Study uses walnut, paper, olive, ink and ochre. The compact Index uses the same controls and type without the illustration. See [Second Brain](SECOND_BRAIN.md).
## Life in Chapters

Life in Chapters uses a clothbound-book visual identity, an illustrated cover and a compact Chronicle. The autobiography print room uses an A4 editorial layout. See [Life in Chapters](LIFE_IN_CHAPTERS.md).
## Life Calendar

Life Calendar pairs a parchment Almanac with a midnight slate Time Observatory and lightweight astronomical artwork. See [Life Calendar](LIFE_CALENDAR.md).

## Phase 4A · Before 30

The Dream Atlas uses an illustrated panorama and a small selection of personal stories. The Cabinet of Possibilities uses object plates and search controls. The compact list removes plates. Original SVG paths, Fraunces and DM Sans pair deep teal with parchment, brass and terracotta. There is no motion. Navigation becomes a horizontally scrolling strip on narrow screens. [Desktop, mobile and print review](atlas/before-30/README.md).

## Phase 4B · Explorer

[Explorer](EXPLORER.md) uses ocean ink, forest accents, parchment, terracotta stamps and local SVG artwork. Desktop has a room rail. Mobile uses a horizontally scrolling room strip. The Expedition Room is the default after desktop and mobile review. A photo-led Journal and Compact browsing mode remain available. All changes of view are immediate. Print CSS hides the controls and suppresses ordinary route content.
## Phase 4C · Playground visual direction

Playground explored two directions over the same records, rooms and controls. Both use warm ochre, muted violet, terracotta, ink blue and cream, Fraunces headings and DM Sans interface text.

| Direction | Home | Cabinet room | Evaluation |
| --- | --- | --- | --- |
| The Cabinet of Wonders | [Desktop](atlas/playground/Cabinet-home-1280.png) · [Mobile](atlas/playground/Cabinet-home-390.png) | [Desktop](atlas/playground/Cabinet-cabinet-1280.png) · [Mobile](atlas/playground/Cabinet-cabinet-390.png) | **Selected as the default.** Specimen labels with catalogue numbers, a double rule under the title and ink-bordered cards read as a curated collection without implying ranking. Plain cream surfaces keep text contrast high. Capture actions sit above the artwork on mobile, and the editorial frame suits the Gallery, Museum and keepsake stamps. |
| The Workshop | [Desktop](atlas/playground/Workshop-home-1280.png) · [Mobile](atlas/playground/Workshop-home-390.png) | [Desktop](atlas/playground/Workshop-cabinet-1280.png) · [Mobile](atlas/playground/Workshop-cabinet-390.png) | Timber header and hero, a pegboard backdrop and taped, ruled sketchbook cards. It is warmer and more tactile, but the large timber hero delays capture on mobile, and the patterned backdrop and tilted cards add visual noise when scanning dozens of records. Kept as a selectable layout. Tilt is removed below 650 px. |

Compact ([desktop](atlas/playground/Compact-home-1280.png), [mobile](atlas/playground/Compact-home-390.png)) removes artwork and shows dense single-line rows for frequent capture and browsing. The choice is stored per workspace on the device. Final rooms were captured with fictional records at 1280 and 390 px: [Hobby Room](atlas/playground/hobbies-1280.png), [Creative Studio](atlas/playground/creativeProjects-1280.png), [project](atlas/playground/creativeProjects-bowls-390.png), [Experiment Lab](atlas/playground/experiments-1280.png), [experiment](atlas/playground/experiments-x0-1280.png), [Sessions](atlas/playground/hobbySessions-1280.png), [Gallery](atlas/playground/gallery-1280.png), [Unfinished Museum](atlas/playground/museum-390.png), [Time Machine](atlas/playground/machine-1280.png), [Wrapped](atlas/playground/wrapped-1280.png), [editor](atlas/playground/creativeProjects-new-390.png) and the [Creative Book](atlas/playground/book-1280.png) ([PDF](atlas/playground/creative-book.pdf)).

The review fixed capture-button contrast, which had been inheriting ink text on the dark button. It also fixed collapsed room drawers, gave mobile drawers two columns, and styled the shared Memory Lane picker classes, whose 640 px photographs overflowed a 390 px viewport. Artwork is lightweight inline SVG. Controls keep visible focus. Collections render 12 records per page. Reduced-motion preferences remove transitions. Print output hides all controls, prints a cover page, keeps book margins on the book itself rather than a global `@page`, and requires explicit inclusion of private writing and photographs.

## Phase 5A · MoneyOS directions

Palette: forest green, ink blue, ivory, muted gold and warm charcoal, with tabular numerals everywhere and Fraunces headings. Amounts are never colour-only: negative values carry a minus sign as well as the muted red.

| Direction | Home | Wealth | Notes |
| --- | --- | --- | --- |
| The Treasury | [Desktop](atlas/money/treasury-home-1280.png) · [Mobile](atlas/money/treasury-home-390.png) | [Desktop](atlas/money/treasury-wealth-1280.png) · [Mobile](atlas/money/treasury-wealth-390.png) | **Default.** Ivory ledger paper, gold-ruled stat cards and an open-ledger illustration. Reads as a calm private archive. |
| The Wealth Garden | [Desktop](atlas/money/garden-home-1280.png) · [Mobile](atlas/money/garden-home-390.png) | [Desktop](atlas/money/garden-wealth-1280.png) · [Mobile](atlas/money/garden-wealth-390.png) | Sage paper, rounded cards with a green edge, and holdings drawn as plants: solid leaves for documented valuations, dashed for book value. |
| Compact | [Desktop](atlas/money/compact-home-1280.png) · [Mobile](atlas/money/compact-home-390.png) | [Desktop](atlas/money/compact-wealth-1280.png) · [Mobile](atlas/money/compact-wealth-390.png) | No artwork, tighter cards and table rows for frequent entry. |

Rooms at 1280 and 390 px: [Ledger](atlas/money/ledger-1280.png), [Accounts](atlas/money/accounts-1280.png), [Budgets](atlas/money/plans-1280.png), [Dream Fund](atlas/money/goals-1280.png), [Salary Journey](atlas/money/salary-1280.png), [Time Machine](atlas/money/machine-1280.png), [Reports](atlas/money/reports-1280.png), [Road to FI](atlas/money/planner-1280.png), [Tax & insurance](atlas/money/tax-1280.png), [Chronicle](atlas/money/journal-1280.png), [Import](atlas/money/import-1280.png), [Settings](atlas/money/settings-1280.png); mobile versions use the `-390` suffix.

The review fixed stat groups that stacked full-width, list rows whose labels and amounts ran together, oversized radio buttons in quick capture, bar charts that drew without a track, a garden figure that kept its default margins and overflowed at 390 px, wide tables that widened the page on mobile (they now scroll inside their own box), and a mobile ledger that pushed amounts off-screen (rows now stack with the amount on the right).

## Phase 5B · Career Chronicle directions

| Direction | Study | Brag Book | Character |
|---|---|---|---|
| The Career Study | [Desktop](atlas/career/study-home-1280.png) · [Mobile](atlas/career/study-home-390.png) | [Desktop](atlas/career/study-brag-1280.png) · [Mobile](atlas/career/study-brag-390.png) | **Default.** Warm ivory desk, walnut title rule, wood-toned capture band, editorial cards with a bronze top edge. |
| The Professional Archive | [Desktop](atlas/career/archive-home-1280.png) · [Mobile](atlas/career/archive-home-390.png) | [Desktop](atlas/career/archive-brag-1280.png) · [Mobile](atlas/career/archive-brag-390.png) | Gallery grey, navy museum plaque, a directory of collection wings, a horizontal chronicle strip and catalogue-style cards. |
| Compact | [Desktop](atlas/career/compact-home-1280.png) · [Mobile](atlas/career/compact-home-390.png) | [Desktop](atlas/career/compact-brag-1280.png) · [Mobile](atlas/career/compact-brag-390.png) | Capture first, single dense column, one-line list rows. |

Rooms at 1280 and 390 px in [`atlas/career/`](atlas/career/) (`chronicle`, `projects`, `hall`, `experiences`, `credentials`, `opportunities`, `journal`, `stories`, editors and `wrapped`, `machine`). Print outputs: [résumé](atlas/career/print-resume.png), [promotion portfolio](atlas/career/print-promotion.png), [autobiography](atlas/career/print-autobiography.png). Palette: navy `#172e40`, ivory `#f8f2e6`, bronze `#9a6a32`, walnut `#5a3b24`, forest `#2f5a45`, charcoal `#24272b`. Private fields use a dashed, tinted textarea and a *private* note. Field hints are `aria-describedby`.

## Phase 5C · Inner Circle directions

| Direction | Living Room | People | Character |
|---|---|---|---|
| The Living Room | [Desktop](atlas/inner-circle/living-home-1280.png) · [Mobile](atlas/inner-circle/living-home-390.png) | [Desktop](atlas/inner-circle/living-people-1280.png) · [Mobile](atlas/inner-circle/living-people-390.png) | **Default.** Warm ivory room, framed photographs on a walnut mantelpiece, dusty-rose capture shelf, editorial cards. |
| The Constellation | [Desktop](atlas/inner-circle/constellation-home-1280.png) · [Mobile](atlas/inner-circle/constellation-home-390.png) | [Desktop](atlas/inner-circle/constellation-people-1280.png) · [Mobile](atlas/inner-circle/constellation-people-390.png) | Soft indigo hero and a night-sky map of groups. Equal stars, alphabetical order; position and colour mean nothing beyond the group. |
| Compact | [Desktop](atlas/inner-circle/compact-home-1280.png) · [Mobile](atlas/inner-circle/compact-home-390.png) | [Desktop](atlas/inner-circle/compact-people-1280.png) · [Mobile](atlas/inner-circle/compact-people-390.png) | Capture and a person finder first, one column. |

Rooms at 1280 and 390 px in [`atlas/inner-circle/`](atlas/inner-circle/) (profile `people-p0`, `tree-focus-p3`, `constellation`, `occasions`, `gratitude`, `heritage`, `moments`, `gifts-new`, `intentions-new`, `letters`, `reunion`, `wrapped`, `groups`, `duplicates`). Print outputs: [Our Story](atlas/inner-circle/print-story-p0-1280.png), [Family Heritage Book in Hindi](atlas/inner-circle/print-heritage-book.png), [family tree](atlas/inner-circle/print-tree-1280.png), [Friendship Album](atlas/inner-circle/print-album-1280.png), [Gratitude Book](atlas/inner-circle/print-gratitude-1280.png), [Wrapped](atlas/inner-circle/print-wrapped-1280.png). Palette: ivory `#f7efe2`, dusty rose `#c98b84`, terracotta `#a9532f`, sage `#6f8a6b`, walnut `#5b3a26`, indigo `#3d3f74`. Family tree tiers use generation names, not hierarchy; Devanagari, Gujarati and Tamil fall back to system Indic fonts.

## Phase 5D · Life Admin directions

Palette: warm ivory `#f5efe3`, slate blue `#3e5470`, muted olive `#6b7046`, walnut `#5a3d29`, brass `#a8832f`, charcoal `#2b2b29`. Serif headings, calm status badges (no alarm red: *care* tone is a muted rust), counts without scores, visible focus, reduced motion and forced colours respected.

| Direction | Composition |
|---|---|
| **The Steward's Office** (default) | A desk header with a walnut edge, the Life Readiness Board (four counts), quick capture on a brass-edged card, attention / coming-up / waiting cards, then a cabinet of brass-handled walnut drawers leading to every room. |
| **The Life Almanac** | Slate-blue header, small-caps title over a rule, a sticky A–Z index beside a month-by-month timeline, olive-topped cards with square corners: a printed reference feel. |
| **Compact** | Capture, board, search and the three essential lists in one column. |

Print documents use a white A4 or Letter sheet, serif text and a brass note rule. Screenshots (1280 and 390 px) are in [`atlas/life-admin/`](atlas/life-admin/).

## Phase 6C · Universal Capture

Two directions were built and both are kept:

| Direction | Composition |
|---|---|
| **Command Desk** (default from Home, the palette and worlds) | A 640 px dialog in the palette's style: a pen icon and one search field, grouped results (Favourites, Recent, the current world, Suggested) with the world on the right, a keyboard hint footer. Choosing an action swaps the list for the compact form. Full screen below 560 px. |
| **Capture Notebook** (`/atlas/capture`) | The world-grouped catalogue as brass-edged pills on the left, a sticky raised panel with the form on the right; one column below 860 px. Tabs: Capture, Inbox, Batch, Templates. |

Shared components use the Atlas shell palette (`#191918` ground, `#22211e` raised, `#f5ecda` text, `#c1b6a3` secondary, `#d7b981` brass, `#403a31` rules), Fraunces headings and DM Sans text. Previews sit in a dashed brass frame headed *nothing is saved yet*; defaults and resolved values are labelled. High-risk captures show a brass-bordered confirmation tick. Receipts name the world and offer *Open record*, *Undo* and *Capture another*. Two-column fields collapse to one below 560 px, controls are at least 40 px tall, focus rings are brass, and motion is removed under reduced-motion preferences. The Atlas navigation gains *Capture* (four items in the mobile bar). Screenshots (1280 and 390 px) are in [`atlas/capture/`](atlas/capture/).

## Phase 7A · The Aman Times

Four print layouts share one ink, one paper tone and one oxblood accent, Fraunces for headlines and text and DM Sans for small print: **Classic Broadsheet** (three columns, short items beside the lead), **Illustrated Journal** (a wide plate, then text and pictures in turn), **Literary Review** (one column, headings in the margin) and **Collector's Edition** (cover, contents, colophon). No gradients, animation or dashboard tiles. Small drawings beside figures are lines and bars that print in black.

The Studio is a working desk, not a newspaper: a row of stages that scrolls sideways on a phone, one subject at a time, the save state always visible. Archive covers are typographic and show a photograph only when the edition has a visible one.

The two directions drawn first are in [`atlas/editorial/explorations/`](atlas/editorial/explorations/), the screens in [`atlas/editorial/screens/`](atlas/editorial/screens/) and the printed specimens in [`atlas/editorial/print/`](atlas/editorial/print/).

## Phase 7B · Keepsakes

The sheets share Fraunces, DM Sans, a warm paper tone on screen and white in print. **Editorial** has one large picture and moments beside figures, **Minimal** is mostly white space, and **Scrapbook** mounts photographs with paper tape. Postcards have a **Photograph**, **Engraving** or **Lettering** front, and a back with a message, postmark, stamp and address lines.

The engravings are drawn in code with flat colour, dark outlines and ruled lines: six landscapes, five rooms and roads that suit a subject, and a woven pattern, each in five seasons and four lights. They share one palette, so a shelf of them belongs together. They are decoration and never stand for a real place. Important things stand between y 230 and 590 of the 1440 × 820 canvas, which is what a full page still shows. A quiet day is set larger instead of being filled. The smallest type is fixed, so a full page asks for a choice and does not shrink.

The rooms use a blue-green ground with brass in the dark theme and paper with oxblood in the light one. On a phone the forms come first and **See the page** jumps to the sheet.

Printed specimens are in [`atlas/keepsakes/print/`](atlas/keepsakes/print/), images in [`atlas/keepsakes/images/`](atlas/keepsakes/images/) and screens in [`atlas/keepsakes/screens/`](atlas/keepsakes/screens/).

## Phase 7C · [Life Wrapped](ATLAS_LIFE_WRAPPED.md)

Almanac is the default edition. Exhibition, Night Sky, Monsoon, Matchbox and Cinema vary lettering, palette and composition. The connecting line carries no amount. Use the chapter legend for the distinction between documentary marks and ornament. Keep the keyboard controls, mobile chapter selector, motion preferences and print containment when changing a chapter.
