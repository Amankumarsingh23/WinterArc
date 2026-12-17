# Explorer · Phase 4B

This development checkpoint starts at atlas-release-5.1, c8f0a1d. Use the Explorer launcher or command palette on the development build. No production promotion is part of this checkpoint.

## First journey

1. Choose New place. Enter a name and category. Country, region, city, address and coordinates are voluntary. Mark a residence, an everyday place or a favourite. Use the Life in Chapters picker to connect a home or milestone.
2. Choose Record a visit on the place, or start a new journey and choose its stops. A trip can remain planned. Use one stop per day or activity and repeat a place as needed. A blank end or visit date uses the start, as described in the form. Use a year or month when the exact day is unknown.
3. Mark a journey completed to include it in the diaries, map visit counts, passport and retrospective. Editing the catalogue label alone cannot earn a stamp. Archiving a journey removes it from these projections while retaining its records. Archived places remain available in existing histories. Open a place to compare dated accounts.
4. Link Memory Lane images at the place, trip or stop. Open the Food Atlas for dishes and memories. Nearby is a hand-curated collection plus common everyday categories. No proximity inference or nearby search service runs.
5. Choose a print room, select destinations or completed trips and check the preview. The passport uses the earliest recorded visit per place. The postcard takes one trip, a greeting and an optional linked photograph. The book starts each selected trip on a new printed page. Private prose, photographs and companion names start excluded. The browser controls paper size, headers and PDF output.

## Visual review

The Expedition Room leads with original local mountain and compass artwork, a map link and the most recent passage. Its desktop split and shorter mobile illustration reveal the latest journey earlier. It is the default. The Traveller’s Journal uses an editorial masthead, a large eligible travel photograph and warm ink. Compact removes the large artwork and uses dense lists. The preference is local and separate in demo mode. No motion is required.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Expedition Room | [1280](atlas/explorer/Expedition-1280.png) | [390](atlas/explorer/Expedition-390.png) |
| Traveller’s Journal | [1280](atlas/explorer/Journal-1280.png) | [390](atlas/explorer/Journal-390.png) |
| Compact | [1280](atlas/explorer/Compact-1280.png) | [390](atlas/explorer/Compact-390.png) |
| Catalogue | [1280](atlas/explorer/places-1280.png) | [390](atlas/explorer/places-390.png) |
| India view | [1280](atlas/explorer/map-1280.png) | [390](atlas/explorer/map-390.png) |
| Diaries | [1280](atlas/explorer/diaries-1280.png) | [390](atlas/explorer/diaries-390.png) |
| Journey | [1280](atlas/explorer/journey-0-1280.png) | [390](atlas/explorer/journey-0-390.png) |
| Food Atlas | [1280](atlas/explorer/food-1280.png) | [390](atlas/explorer/food-390.png) |
| Wrapped | [1280](atlas/explorer/wrapped-1280.png) | [390](atlas/explorer/wrapped-390.png) |
| Passport print | [1280](atlas/explorer/passport-1280.png) | [390](atlas/explorer/passport-390.png) |
| Postcard print | [1280](atlas/explorer/postcard-1280.png) | [390](atlas/explorer/postcard-390.png) |
| Travel book print | [1280](atlas/explorer/book-1280.png) | [390](atlas/explorer/book-390.png) |

Screenshots use fictional records and local test artwork. Print review covered stamp legibility, image containment, greeting placement and exclusion of editor controls. The offline test exercises creating, revisiting, editing and archiving. The visual test generates A4 PDFs and verifies private writing, companions and hidden photos remain excluded.

## Map and historical accuracy

The lazy map uses [Natural Earth 1:110m land](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson), [public domain](https://www.naturalearthdata.com/about/terms-of-use/). The local SVG path uses a rectangular projection of longitude and latitude in hundredths of a degree. The India view crops the coastline and filters the catalogue by India, IN, Bharat or भारत. States, union territories and countries use user-supplied names. Political boundaries, distance estimates, inferred coordinates and live tiles are absent. Missing coordinates remain fully usable in the list. Each page shows at most 50 map points. Overlapping pins can be distinguished in the list.

Travel Wrapped includes trips with a recorded date in the selected year. It counts unique exact start, stop and end days. It does not fill the gaps. Trip-wide photographs belong to the start year and stop photographs to their visit year. On This Day uses exact previous stop anniversaries. Day Machine shows anonymous activity on recorded dates only, with a link to the journey. The optional newspaper desk uses day counts. An approximate year never generates a January 1 event.

## Boundaries

Place and journey editors link one record per optional world and multiple photographs. Source records retain ownership. Some links may become unavailable after source removal. Place imports use Studio v1. Journeys and ordered stops travel in full ZIP backups only. MoneyOS and Inner Circle can later reference existing journey and stop IDs. Companions are plain text. No new synchronization, financial or relationship system is included.


## Verification · December 2026

The verified base was c8f0a1d424871b7b2419e5725cd3532998dbfccd. Lint, TypeScript, production build and 70 Vitest cases in 19 files passed. All 68 Chromium journeys passed across the full serial run and one focused retry. The first run passed 66. The large Calendar test hit an eight-second wait when opening the isolated recovery context. The Library screenshot case timed out during a long interruption. With the same build and unchanged assertions both passed via --last-failed in 16.4 seconds. Calendar restore took 2,277 ms. The migration fixture used a Release 5.1 distribution, baseline schema 16, the /WinterArc/ Pages base and separate Chromium profiles. The 365-photo recovery fixture restored 44,052,710 attachment bytes. Privacy and archived edition assertions passed.

The Home harness used five new 390 × 844 Chromium contexts per local production build, service workers blocked, 4× CPU throttling and navigation to the Home heading. Release 5.1 took 2831, 880, 1100, 937 and 908 ms (median 937). Explorer took 932, 925, 964, 889 and 804 ms (median 925). Requested script gzip totals rose from 134,101 to 134,339 bytes. No Explorer, map or travel print script loaded on Home. The sample is small and the elapsed difference falls within observed variation.

The browser archive fixture used 5,000 fictional places and 5,000 completed single-stop journeys. In the full run the Explorer landing view became visible 1,881 ms after reload returned, navigation and search took 487 ms and opening the map took 448 ms. The focused run measured 2,065 / 265 / 556 ms. These are local wall-clock observations, not guarantees. The current implementation reads travel rows into memory, then bounds list rendering and markers. Very large catalogues with long journal text may eventually benefit from indexed paging. Recreate the artwork with EXPLORER_ART=1 and the Explorer Chromium spec.
