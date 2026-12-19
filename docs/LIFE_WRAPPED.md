# Atlas Life Wrapped

Phase 7C, in progress. Branch `atlas-life-wrapped`, from `0290015`. Schema v23 and ZIP v23 are unchanged so far.

Life Wrapped is a retrospective of one period, shown as a walk through a small exhibition. The three presentations (Journey, Almanac, Yearbook) read one model, [`model.ts`](../src/modules/wrapped/model.ts). That model takes its figures from an Evidence Packet and calculates none of its own.

## State

Built: the period reader, the model, the line, two editions (Almanac and Exhibition) and three of the nine chapters (Opening, The Moments I Kept, The Chapters I Lived). The route is `/atlas/wrapped/:kind/:key`. Not built yet: the other six chapters, the private drawer, the other four editions, the Atelier, the Almanac and Yearbook presentations, comparison, the letter, sharing and printing.

## What is reused

None of the existing pages is replaced or changed.

| Existing part | Use in Life Wrapped |
| --- | --- |
| Evidence Layer: `buildPacket`, metric definitions, `eventAllowed` | Already the source of every figure, event and permission |
| Day Machine projection | Already the events behind the wheel and the road, through the packet's single reading |
| Daily Portrait and Keepsakes: `lines`, `Scene`, inked photographs, seasons and moon | Already the drawing toolkit. `mix` and `numbers` moved from `drawings.tsx` to `lines.tsx`, and kept pages draw as before |
| Memory Lane and Press photographs | Already the picture suggestions and loading |
| Life in Chapters, Arcs, Before 30 | Already the landmarks on the road |
| Reading Analytics and the Library bookshelf | Planned: links from chapter 2. Figures come from the Library metric definitions |
| Cinema Analytics | Planned: link from chapter 3 |
| Coding Workshop and Skills retrospective, and the Skills map | Planned: links from chapters 2 and 4, and the map's records for the constellation |
| Playground | Planned: the gallery records in chapter 4 |
| Explorer and its map (`land.ts`) | Planned: the land outline and recorded visits in chapter 5 |
| Vitality Analysis and heatmaps | Planned: the movement records in chapter 7 |
| Money Reports, Career Wrapped, Inner Circle Wrapped, Life Admin | Planned: links from the private drawer, only after the owner adds each one |
| Arc Closing Ceremony and Winter review | Planned: links from an arc's retrospective |
| Time Capsule interviews | Planned: authorized reflections offered in the letter. Sealed letters are never opened or mentioned |
| Keepsake Cabinet, Press paper and print styles | Planned: the shelf and the printed book |
| Parallel Lives, `comparePeriods` | Planned: the diptych |

## What each picture says

| Chapter | From the records | Decoration |
| --- | --- | --- |
| Opening | One ray for each day. Its length is the number of worlds with something recorded that day, up to five rings. For a long period there is one ray for each month. The moons are at their real phases | Season bands and marks, the compass, paper, ray colours |
| The Moments I Kept | One window for each part of the period. Lit: it holds a photograph or keepsake. Closed: nothing was chosen. Bare: still to come | The house and its colours, sky, sun, hills, trees |
| The Chapters I Lived | One landmark for each record, in the part it was recorded in. Its shape is the kind of record. The road is longer where there are more landmarks. The moon is at its real phase on the last day | Hills, trees, weather, stars, folds, landmark colours |
| The line | Nothing | All of it |

Each chapter also has *How to read this*, which gives the same facts as text.

## Checks

```
vitest run src/modules/wrapped src/modules/keepsakes
playwright test wrapped.spec
```

`ATLAS_WRAPPED_ART=<folder>` also saves the screenshots. `e2e/wrapped-seed.ts` writes an invented year, 2031, seen from 3 January 2032, in a full and a sparse version. Every record and photograph in it is fictional.
