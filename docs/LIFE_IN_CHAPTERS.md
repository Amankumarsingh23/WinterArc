# Life in Chapters

Phase 3B adds a private local world at `#/atlas/chapters`. The illustrated Autobiography and compact Chronicle share the same chapter records. Storybook, Firsts, Places I Called Home and the Cabinet of Curiosities are views of the same collection.

## Records and dates

Life in Chapters owns chapters, stories, milestones, places and meaningful objects. Entries can belong to multiple overlapping chapters. Firsts are milestones explicitly marked as first experiences. Removing a Life entry removes only that record. Related records use typed references and stable IDs. A missing target is shown as unavailable. Memory Lane owns photographs and exhibitions, Second Brain owns notes, and Time Capsule owns letters. Exhibitions can reference Cabinet objects by ID. Future worlds can add typed sources when their canonical records exist.

Dates may contain a year, year and month, or a complete date. Missing dates stay unknown. Derived day bounds support indexed queries while the interface keeps the original precision. The Almanac uses overlap for historical entries and existing reporting projections for recorded activity. The Aman Times counts a dated life event only when its possible date range falls entirely within the edition period.

## Privacy and publication

Writing autosaves locally after a short pause. Date suggestions use eligible existing records and require manual selection. Private narratives remain private by default. Opened letter references use envelope metadata. Hidden portraits and photographs are excluded from automatic suggestions and the printed book. Use the existing Memory Lane resurfacing controls for photographs.

Select chapters in Autobiography Press, arrange their order, supply a title and introduction, then preview. Include reflections, featured stories and photographs through separate controls. Print to A4 or save a standalone PDF. The preview is generated from current records. Saved PDFs can contain private material and should be stored accordingly. The optional Life & Milestones department in The Aman Times uses dated activity and selected excerpts. Existing edition snapshots remain unchanged.

## Migration and recovery

IndexedDB v13 adds the lifeEntries store. ZIP v12 includes its records and existing attachment files. JSON v1 and ZIP v2 through v11 remain importable. The archive manifest has an existing 50 MB uncompressed limit. Reference IDs survive backup and restore. Open older tabs can block an upgrade. Close obsolete Atlas tabs or installed windows when prompted and retry. Recover with a compatible application and restore a pre-upgrade archive in an isolated workspace. Keep the upgraded database intact.

## Performance and boundaries

The world and print room load separately. Chapter lists use indexed pagination. References resolve on demand and photographs load through the existing local attachment path. Reference suggestions are bounded. The book includes up to twelve linked photographs per chapter and four per featured entry. Print pagination varies by browser. The stress fixture, sample PDF and screenshots use fictional data. Timings represent local Windows Chromium observations.

[Visual samples and measurements](atlas/life-chapters/README.md)
