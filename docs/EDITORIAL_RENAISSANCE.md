# The Aman Times · Editorial Renaissance (Phase 7A)

Branch `atlas-editorial-renaissance`, from `e71719a` (Release 8 `7d4844c` plus one documentation commit). Not deployed and not merged. It extends [The Atlas Press](ATLAS_PRESS.md): the same database, the same reports, the same published editions.

## What is new

| | |
|---|---|
| **Purposes** | Daily Gazette, Sunday Edition, Monthly Chronicle, Annual Collector's, Birthday, Era, Travel Special, Intellectual Review, Career Special and Custom. A purpose sets the period, departments, layout, tone and a working headline. Each can be changed. |
| **Editorial Studio** | Seven stages: Edition, Evidence, Departments, Stories and photographs, Writing, Layout, Review and publish. They can be opened in any order. A simple edition needs the form and one press. |
| **Saving** | Drafts are stored as they are typed |
| **Four layouts** | Classic Broadsheet, Illustrated Journal, Literary Review, Collector's Edition |
| **Typed pieces** | 12 kinds, from a short news item to a timeline or a photo essay |
| **Photographs** | Cover, features, essays and contact sheets, with a frame, a focal point and a caption for this edition only |
| **Evidence** | Every figure can be opened to the records behind it. A piece can name the records it rests on. |
| **External assistant** | Optional: a prompt to read and copy, and a strict check of the answer. See the [response contract](EDITORIAL_RESPONSE_CONTRACT.md). |
| **Archive** | Covers, shelves by year, purpose, favourites, search, and editions about these same days in earlier years |

## Using it

1. **New edition**: choose a purpose and a date, then **Create draft**. Atlas counts the records of the period by itself.
2. Go to any stage you need. Skip the others.
3. **Review and publish** lists what must be fixed (a missing headline) and what is worth a look. Then **Publish locally**.

**Publish locally** keeps the edition on this device. It sends nothing anywhere. A printed copy or PDF holds everything on the page, so share one only if you mean to.

### What never happens by itself

- Gathering records again replaces figures and sources only. Headlines, articles, captions, choices, frames and layout stay as they are.
- A published edition is never recounted, rewritten or given a new layout. A correction is held on the page until you publish it as a revision.
- If another tab has stored a newer version, this page stops saving, says so, and keeps your text on the screen.
- Nothing is written for you. Suggested photographs come from dates, captions, favourites and shape, and say so. Atlas does not look at what a picture shows.
- An empty department is left out. A quiet day is a short newspaper.

## Design

Two directions were drawn with fictional records before any was built: [a broadsheet](atlas/editorial/explorations/) and a quiet quarterly. The broadsheet became the default for days, weeks and months. The quarterly became the Literary Review. The other two layouts were built from the same parts.

| Layout | For | Character |
|---|---|---|
| Classic Broadsheet | Days, weeks, months | Centred masthead, narrow columns, short items and figures beside the lead |
| Illustrated Journal | Journeys, birthdays | A wide plate, then text and photographs in turn |
| Literary Review | Books and ideas | One calm column, headings in the margin, few pictures |
| Collector's Edition | Years and eras | Cover with contents, one subject after another, a colophon |

Rules shared by all four: Fraunces for headlines and text, DM Sans for small print, ink and paper with one accent, no gradients, no animation and no dashboard tiles. Columns follow the length of the writing, so a short paragraph is not split into three. A heading stays with its text. A rule belongs to the heading below it. Photographs keep their own shape unless the owner chose a frame.

`layoutVersion` 1 is the original renderer and is not changed. `layoutVersion` 2 is the new one. Old editions and old drafts stay at 1. A draft moves to 2 only when its owner chooses a new layout. Changing the new renderer in a way that moves published text needs a new number.

## Pieces

| Kind | Prints |
|---|---|
| Article, Letter from the editor, Reflection | Headline, standfirst, byline, text |
| Short news item | On the front page of a broadsheet, otherwise in its department |
| Spotlight | Text beside the recorded book or film cover |
| Milestone | An announcement |
| Photo feature, Photo essay | One picture and its story; several pictures, or a contact sheet |
| Pull quote | Words and whose they are |
| Timeline, Fact box | Lines of two parts |
| Figures | Up to 12 counted figures with small drawings |

Writing can be marked as a recorded fact, a personal reflection, an interpretation or creative writing. The page prints the last three, so a later reader does not take them for records. Nothing is HTML: text is always printed as text.

**Figures are facts. Writing is not checked.** The records behind a piece show where a statement comes from. They do not prove it, and Atlas says so beside them. "Unrecorded" is different from zero.

## Photographs

- The edition stores photograph ids, captions, a frame and a focal point. No picture is copied, changed or stored twice.
- Removing a photograph from an edition never deletes it. If it is deleted in Memory Lane, the edition shows *Photograph unavailable*.
- Pictures print from the resized copies Atlas keeps, not from camera originals.
- Hidden photographs are not suggested and are never shown on an archive cover. They can be chosen deliberately.

## Printing

Press **Print or Save as PDF** in the print preview. In the browser's dialog, turn **Headers and footers** off, because Atlas prints its own. **Background graphics** may be on or off. The paper is white whatever theme Atlas wears; photographs and the accent colour print as they are. For a PDF that can be searched, choose **Save as PDF** and not a virtual printer such as **Microsoft Print to PDF**, which stores no text.

## Privacy

Three things are kept apart: publishing on this device, a shareable copy, and text for an outside assistant.

| | Holds |
|---|---|
| Private copy | Everything the owner put in |
| Shareable view | Headline, subtitle, figures, named records and articles not marked private. No photographs, private excerpts, front page story or back page. |
| Prompt | Only `external` evidence from the departments ticked, after every Phase 6D rule. Never the owner's own writing, captions or pictures. |

Titles of dreams, journeys, places, life entries, creative projects, photo stories and career records are offered in the Studio and marked private. They print only when ticked and never appear in the shareable view. Choosing them for the newspaper does not let them into a prompt. Career titles can never be sent. The others need their department ticked again in the prompt, where it is never ticked in advance. New pieces and accepted external drafts start private. The **redact** action also removes pictures from pieces, credits, frames and any prompt.

## How it is built

| File in `src/modules/press/` | Does |
|---|---|
| `purposes.ts`, `layouts.ts`, `pieces.ts` | What purposes, layouts and pieces are. No React. |
| `bridge.ts` | Prompt, answer, checks and acceptance. No React, no network. |
| `draft.ts` | One open draft: page state, saving in order, conflicts |
| `Studio.tsx`, `Studio*.tsx`, `Inspect.tsx` | The stages |
| `Paper.tsx`, `paper.css` | The four layouts |
| `Reading.tsx` | The reader, print preview and the original layouts |
| `Archive.tsx`, `Cover.tsx`, `Create.tsx` | Archive and new edition |

**Reused, not rebuilt:** figures from `reporting.ts` and the metric catalogue; records behind a figure from `drill`; prompts from `buildPacket` with scope `external`; photographs through Memory Lane's own visibility rules; search stays in Connected Discovery, and the archive filters its own cards only. The Evidence Layer gained one addition: a packet can return where each reference came from, for use on this device.

Everything loads on demand. Atlas Home loads none of it.

## Storage and backups

The database stays at **schema v22**. No store or index was added and no record is rewritten on opening.

The backup format becomes **ZIP v22**. An older build would accept a v21 archive with the new pieces, frames and layouts, and drop them without a word, because its validation removes fields it does not know. A new number makes it refuse the archive before it touches anything.

| | |
|---|---|
| This build reads | JSON v1 and ZIP v2 to v22, including every Release 8 backup |
| Release 8 and earlier, given a v22 archive | *This ZIP backup version is unsupported.* Nothing changes. |
| Release 8, opening this workspace | Opens it, but a draft saved there loses what Phase 7A added. Not supported. Close every Atlas tab when upgrading. |

Before an eventual promotion, export and keep a Release 8 ZIP v21. It is the only archive Release 8 can restore.

## Limitations

- Chromium was used to check print. Other browsers may break pages differently.
- Page numbers come from the browser's print engine.
- An edition that follows one arc cannot use the external assistant: the evidence packet covers the whole period and its figures would not match.
- The check on outgoing text is not redaction. Read the prompt before you share it.
- Atlas compares figures, references and quotations in an answer. It cannot tell whether a sentence is true.
- Only the current revision of a corrected edition is kept. Save a PDF to keep an earlier one.
- A career edition can hold confidential work. Atlas warns about it and cannot judge it.
- Hindi uses the fonts of the device. Atlas ships none for Devanagari.
- An edition holds at most 60 photographs and 50 pieces.

## Left for later

The first real edition showed what could be better. None of this is built, and none of it blocked acceptance.

- Pagination and column balance: a list of figures can split across two pages, and some columns and pages end half empty.
- Photo essays with more expression.
- Figures that are not repeated: a number can appear in an article, in the department's sentence and in its table.
- Writing that reads more naturally and still rests on the evidence.
- Searchable text in PDFs made by virtual printers, where that is possible at all. **Save as PDF** already gives it.

The line that says how many pieces began with an outside assistant stays.

## Verification

Fictional records only. The owner's workspace was not opened.

| Checked | How |
|---|---|
| Saving, reload, two tabs, refresh without overwriting, frames, drill-down, corrections, archive, offline, backup, demo, keyboard, phone | `e2e/editorial.spec.ts`, reading the stored rows back |
| Private titles in print, sharing, search, archive and prompt | `src/modules/press/private-titles.test.ts` |
| Prompt privacy, confirmation, refused answers, accept, replace, back page headline, stale evidence | `e2e/editorial-bridge.spec.ts` |
| Release 8 papers, drafts and backups | `e2e/editorial-upgrade.spec.ts`, against the Release 8 production build |
| White paper in both themes, with and without background graphics, in the new and the original layouts; the back page headline in all four designs | `e2e/editorial-print.spec.ts`, comparing what the PDFs draw |
| Eight printed specimens | `e2e/editorial-print.spec.ts`; the PDFs were then read page by page |
| Rules and limits | `src/modules/press/editorial.test.ts` |

[Printed specimens](atlas/editorial/print/) and [screens](atlas/editorial/screens/) come from the same tests.

Phase 7A was accepted on 19 December 2026 with two repairs: the back page headline and white paper in print.

**Final run on `1c21cfb`, 19 December 2026:** type check and lint clean; 303 unit tests passed; production Pages build passed. The complete serial Chromium suite has 168 tests: 161 passed, none failed and 7 opt-in benchmarks were skipped, without retries.

The run before it, on `9b76938`, had one failure. The test that compares Release 8 papers byte for byte found a photograph that differed by up to 4 of 255 levels. Release 8 differs from itself in the same way, because Chromium does not always scale a picture to the same pixels. The test now requires every pixel outside the photographs to be equal and allows only that rounding inside them. It passed 16 repeats, and still fails when the masthead changes by one shade.

**Acceptance run on `e53c637`, 19 December 2026:** type check and lint clean; 302 unit tests passed; production Pages build passed. The complete serial Chromium suite has 166 tests. In one run, without retries and without the laptop sleeping, 159 passed, none failed and 7 opt-in benchmarks were skipped. It included the upgrade from Release 8 with its ZIP v21, and the refusal of a ZIP v22 by the Release 6, 7 and 8 builds. An earlier run of `8bb1a94` had six failures that passed when repeated.

The [first experiment](atlas/editorial/experiment/README.md) with an outside assistant succeeded: a real answer was imported, checked, reviewed by the owner and published, all 12 pieces on six pages. The folder has the fictional workspace, the prompt, the answer and the printed result.

### Speed

Release 8 and this build took turns on a workspace of 129,800 fictional records. The laptop was on battery and short of memory, so compare the two columns and not the times with earlier releases. Values are medians.

| | Release 8 | Phase 7A |
|---|---|---|
| Atlas Home, 14 starts each | 1,554 ms | 1,492 ms |
| First JavaScript | 424,718 bytes (138,564 gzip) | 424,919 bytes (138,655 gzip) |
| Studio opens | 1,940 ms | 2,001 ms |
| Records gathered again | 2,652 ms | 1,409 ms |
| One key press in the cover story | 4 ms | 4 ms |

| Phase 7A only | |
|---|---|
| Choose a photograph | 594 ms |
| Prepare a prompt | 1,883 ms |
| Check an answer of 12 long articles, evidence counted again | 1,859 ms |
| One key press in an edition of 20 articles and 60 photographs | 57 ms |
| Open that edition, every picture decoded | 4,978 ms |
| Open its print preview | 5,223 ms |
| Make its PDF | 1,891 ms |

Two of 25 key presses in the first run took 1.5 and 1.9 s. Six further runs of the same steps showed no frame longer than 150 ms, so this was put down to the laptop. Raw results: [comparison](atlas/editorial/benchmark-before-after.json), [Studio](atlas/editorial/benchmark-studio.json).
