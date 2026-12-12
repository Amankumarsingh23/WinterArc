# Life in Chapters visual review

All records, illustrations and photographs in these samples are fictional. The illustrated Autobiography is the default. The Chronicle uses the same records in a compact layout.

| View | Desktop | Mobile |
| --- | --- | --- |
| Autobiography | [PNG](autobiography-desktop.png) | [PNG](autobiography-mobile.png) |
| Chronicle | [PNG](chronicle-desktop.png) | [PNG](chronicle-mobile.png) |
| Chapter reading room | [PNG](chapter-desktop.png) | [PNG](chapter-mobile.png) |
| Storybook editor | [PNG](storybook-desktop.png) | [PNG](storybook-mobile.png) |
| Personal Almanac | [PNG](almanac-desktop.png) | [PNG](almanac-mobile.png) |
| Autobiography Press | [PNG](press-desktop.png) | [PNG](press-mobile.png) |

The [sample A4 book](../../../output/pdf/a-harbor-notebook.pdf) uses two overlapping chapters. Hidden photographs are excluded.

## Local Chromium benchmarks

[Atlas Home timing](home-comparison.json) compares six alternating fresh, empty browser contexts per production build, with service workers blocked. It measures navigation until the Home heading. The Phase 3A median was 425 ms and the Phase 3B median was 419 ms.

[Life in Chapters timing](measurements.json) uses one fictional workspace with 520 generated history entries plus the sample records, 2,200 reading sessions, and 36 generated JPEGs. Values are milliseconds. Autosave includes the editor debounce and the browser assertion. Print includes the on-demand book preview and PDF generation for one selected chapter. Restore covers archive selection, preview, and replacement in an isolated browser context. These are local observations on one Windows machine.

Run `npm run e2e -- e2e/life.spec.ts --workers=1` for the browser scenarios. Set `LIFE_ARTIFACTS=1` to regenerate the stored captures, measurements and PDF.
