# Life Calendar visual review

These rendered examples use a fictional workspace. The default Almanac prioritizes date navigation. The Time Observatory uses the same calendar controls alongside an illustrated introduction.

| View | Desktop | Mobile |
| --- | --- | --- |
| Almanac | [PNG](almanac-desktop.png) | [PNG](almanac-mobile.png) |
| Time Observatory | [PNG](observatory-desktop.png) | [PNG](observatory-mobile.png) |
| Day Machine | [PNG](day-machine-desktop.png) | [PNG](day-machine-mobile.png) |
| Parallel Lives | [PNG](parallel-desktop.png) | [PNG](parallel-mobile.png) |
| Anniversary Book | [PNG](anniversary-desktop.png) | [PNG](anniversary-mobile.png) |
| On This Day | [PNG](on-this-day-desktop.png) | [PNG](on-this-day-mobile.png) |
| Life in Weeks | [PNG](weeks-desktop.png) | [PNG](weeks-mobile.png) |
| Portrait of a Year | [PNG](portrait-desktop.png) | [PNG](portrait-mobile.png) |
| Time Travel Postcard | [PNG](postcard-desktop.png) | [PNG](postcard-mobile.png) |

[Atlas Home measurements](home-comparison.json) use six alternating runs per build in fresh, empty local Chromium contexts with service workers blocked. They measure navigation to the Home heading.

[Archive measurements](measurements.json) use Windows Chromium and a workspace containing 24,000 activity records across reading, Cinema and journal, plus 120 recurring anniversaries. The observations include browser action and assertion time. The ZIP restore measures file selection, validation and replacement in an isolated context. Printing measures a generated Chromium PDF. The startup measurement uses a previously opened browser. These timings are local observations, with no physical-device benchmark.

Run `npm run e2e -- e2e/calendar.spec.ts --workers=1` for the browser scenarios. Set `CALENDAR_ARTIFACTS=1` to regenerate screenshots and archive measurements.
