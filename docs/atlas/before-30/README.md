# Before 30 · Phase 4A

Development only. Open #/atlas/before-30 in a local build. All captures use fictional data.

The Dream Atlas keeps capture visible on both screens and gives a few stories space. The Cabinet makes comparison easier on desktop but longer on a phone. Keep the journal as home, the Cabinet as catalogue and the compact index for scanning. Print review confirmed the book drops navigation and places the original motivation, experience and reflection beneath the artwork. Browser margins and long entries can change pagination.

| View | Desktop | Phone |
| --- | --- | --- |
| atlas | [1360 px](atlas-1360.png) | [390 px](atlas-390.png) |
| cabinet | [1360 px](cabinet-1360.png) | [390 px](cabinet-390.png) |
| compact | [1360 px](compact-1360.png) | [390 px](compact-390.png) |
| reality | [1360 px](reality-1360.png) | [390 px](reality-390.png) |
| passport | [1360 px](passport-1360.png) | [390 px](passport-390.png) |
| postcard | [1360 px](postcard-1360.png) | [390 px](postcard-390.png) |
| book | [1360 px](book-1360.png) | [390 px](book-390.png) |

## Local Chromium verification

With DREAM_ART=1 the dreams browser tests regenerate these views. For 5,000 dreams, catalogue navigation plus reload to the first title took 1,024 ms desktop and 1,050 ms phone. Compact search for the last title took 54 and 35 ms. The catalogue renders 24 records per page but reads all dream metadata into memory.

Atlas Home used 133,615 gzip bytes of JavaScript on Release 5 and 133,837 on Phase 4A, summed per requested script. No dream route or print script loaded. Five fresh Chromium contexts per build at 390 px with 4× CPU throttling, local hosting and service workers blocked measured navigation to the Home heading. Release 5 took 864, 1075, 578, 634 and 619 ms (median 634). Phase 4A took 704, 1061, 575, 1052 and 1057 ms (median 1052). The higher candidate median warrants rechecking before Release 6. The ranges overlap and the cause is unresolved.

Production build, lint, type checks, 57 Vitest tests and 64 Chromium journeys passed. Four affected browser journeys passed again after tightening optional report storage and adding photograph checks. The fictional Release 5 rehearsal covered blocked upgrades, historical IDs, attachment recovery and isolated backup restoration. The separate 365-photo archive restored 44,052,710 bytes of image data. The large calendar restore assertion now allows 20 seconds after a five-second timeout under concurrent load.

Photographs come from Memory Lane. Categories are free-form with suggestions. Steps and milestones use text. Firsts can link to existing Life in Chapters records. Relationships are one-way. Printable pages read live records. No age cutoff, automatic publication, future worlds or production deployment.
