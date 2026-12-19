# The Daily Portrait & Postcards (Phase 7B)

Branch `atlas-daily-portrait`, from `ad79f0c` (accepted Phase 7A). Not deployed and not merged. Schema v23, ZIP v23.

A keepsake is a page the owner chose to make. Nothing asks for one, counts them in a row or reports a day without one.

## What is new

| | |
|---|---|
| **Daily Portrait** | One day on one page: a title, a photograph or an engraving, a few recorded moments and figures, and the owner's own words |
| **Postcards from My Life** | A front and a back, made from a day, photograph, journey, completed experience, milestone or story, book, film or series, arc, life chapter, or the owner's own words |
| **Then & Now** | The same date in two years, side by side |
| **A day worth remembering** | One past day chosen at random. It shows the date and the names of its worlds, and nothing else until it is opened. |
| **The Keepsake Cabinet** | Everything kept, by month, with search, kind, year, order and favourites |

Entry points: Atlas Home, the command palette, the Day Machine (**Daily Portrait**), the Life Calendar's postcard, and completed items in Explorer, Before 30, Life in Chapters and Memory Lane. The earlier postcard generators work as before.

## Using it

1. Open a day in the Day Machine and press **Daily Portrait**, or start from the Cabinet.
2. The page is already filled with a few ordinary records, at most three figures and one photograph. Tick, untick, reorder and write.
3. Choose a layout and a size.
4. **Keep it**. Print it or save a PDF from its page, or make a copy to share.

Looking saves nothing. Words that were typed and left behind are kept as a draft.

### Live, draft and kept

| | Follows the records | Saved |
|---|---|---|
| A page just opened | Yes | No |
| **Draft** | Yes. When it is opened, changed records are read again and the page says what changed. The owner's words are never touched. | Yes |
| **Kept** | No. Its words, figures and labels stay as they were. | Yes. It can be a favourite or be deleted, but not edited. |

A kept page says when its records have changed since. **Make a revised copy** starts a new draft from it, and the kept one does not change. Keeping the same page twice gives one keepsake.

## Layouts

| Portrait | Character |
|---|---|
| Editorial | A large picture, the title, and moments beside figures |
| Minimal | Few words and much white space |
| Scrapbook | Several mounted photographs with captions |

| Postcard | Front |
|---|---|
| Photograph | The picture, with the place below |
| Engraving | One of four drawn scenes: hills, sea, window, night |
| Lettering | The place or title in large letters |

Engravings are decoration drawn in code. They are not a picture of the day. Each date begins with one of the four in turn, always the same one, so neighbouring days differ. The owner can pick another or leave it out, and a photograph takes its place. Sizes: A4 and A5 portraits and comparisons, A6 (148 × 105 mm) and A5 landscape (210 × 148 mm) postcards.

**Nothing is cut.** If the content does not fit, the Studio says so and the owner chooses less text, a larger sheet, or more than one page. A postcard that does not fit cannot be kept until it does. One day can hold 24 moments, 8 figures and 12 photographs; the Studio says when a limit is reached.

## Where the facts come from

| Fact | Existing source |
|---|---|
| Events | The Day Machine's projection, actual events only |
| Figures | Its daily summary. An activity recorded without a measurement is named, not shown as zero. |
| Quotations and excerpts | The Evidence Layer's reader. They can be shortened to one continuous part, not reworded. |
| Photographs | Memory Lane, with its rules for hidden and excluded pictures |
| A random day | The rules of On This Day and Take me back |

No title, caption, place, mood or reason is invented. A default title states the calendar ("A Saturday in May"). Places are those recorded on a photograph, journey or story, and Home is never offered. A book finished in March 1998 stays "March 1998". 29 February is compared only with leap years. Years with nothing recorded are named. A future day has no portrait.

No figure, report or streak counts keepsakes, and a keepsake is not evidence that something happened.

## Photographs

A keepsake refers to photographs and does not copy them, so a kept page takes about 2.5 kB. It stores each picture's SHA-256 fingerprint.

- If the photograph is later **deleted, hidden or replaced** in Memory Lane, the kept page says so in its place. It never shows a different picture.
- **For a page that must not depend on Memory Lane, save the PDF or image.**

## Privacy

Money is never read. Health measurements, sealed letters, job applications, anything Atlas marks as sensitive, hidden photographs and records that name a private person are not offered at all. Personal records (journal, people, career, practical life) may be offered for the owner's own page. They are marked and never ticked at first.

### A copy to share

Keeping a page does not allow any of it to be shared. **Prepare a copy to share** checks every part again, against the records as they are now:

| Part | In the copy |
|---|---|
| Ordinary records and figures | Ticked at first |
| Title, subtitle, place, message, reflection, photographs, captions, permitted excerpts and personal worlds | Only when ticked for this copy |
| Every journal, people, career and practical-life record, private excerpts, records naming a person, records that cannot be checked any more, hidden or replaced photographs, text that looks like a number, password or code | Cannot be ticked |

What is left out is absent from the copy, not covered. Choices are not stored, so each copy starts again. Atlas sends nothing: the owner saves the image or PDF and does the rest. Image files are redrawn without camera metadata.

**Limits.** Atlas warns when writing may name someone it has recorded. It cannot know every name, and it cannot see what is in a photograph. Read and look at the copy before sharing it. **Print** on the ordinary page is for the owner: it holds everything on that page.

## Printing and images

- The sheet prints dark ink on white paper in either theme, with or without background graphics. Text in a PDF can be selected and searched, including Hindi.
- Use the paper size named on the page and 100 % scale. A printer that does not support A6 scales or centres the card by its own rules. For a postcard, print on both sides and flip on the short edge, or print the two pages separately.
- Pages longer than one sheet have margins, and some browsers print their own header and footer there. Turn off *Headers and footers* in the print window.
- The shareable copy can be saved as PNG. If a browser cannot draw it, the page says so; use the PDF. Only Chromium was tested.
- Hindi uses the system's Devanagari typeface, so its shape differs between devices.

## Storage and backups

One new store, `keepsakes`. See the [data model](DATA_MODEL.md#phase-7b--keepsakes).

**Schema v23** adds the store and changes no record. **An older build cannot open the workspace afterwards.** Backups are ZIP v23 and hold drafts and kept pages. ZIP v21 from Release 8 and v22 from Phase 7A restore exactly. Both older builds refuse v23 and change nothing. See the [migration plan](MIGRATION_PLAN.md#phase-7b--keepsakes).

Search finds a keepsake by its kind and date only. Its words are not in the index.

## Code

| `src/modules/keepsakes/` | |
|---|---|
| `compose.ts` | Pure rules: first composition, following records, limits, routes |
| `material.ts` | What may be offered, through existing contracts |
| `repository.ts` | Drafts, keeping, photograph states, the Cabinet |
| `share.ts` | Review and the shareable copy |
| `Artifact.tsx`, `Scenes.tsx`, `artifact.css` | The sheet itself. `renderer: 1`: a change that would move a kept page needs a new number. |
| `Studio.tsx`, `Kept.tsx`, `Cabinet.tsx`, `Rooms.tsx`, `Stage.tsx` | The rooms |
| `image.ts` | PNG export on the device |

Routes are below `/atlas/keepsakes`. The code loads only there.

## Performance

129,800 fictional records, production builds, Chromium on one laptop, medians. Home and Day Machine: nine runs, alternating with Phase 7A.

| | Phase 7A | Phase 7B |
|---|---|---|
| Atlas Home | 414 ms | 419 ms |
| Day Machine | 521 ms | 528 ms |
| First JavaScript, gzip | 138,646 bytes | 138,929 bytes |

| In the studio | |
|---|---|
| First portrait | 1,051 ms |
| Another date | 925 ms |
| Choosing a photograph | 140 ms |
| One keystroke | 9 ms |
| Keep | 137 ms |
| Cabinet with 601 keepsakes | 512 ms |
| Opening a kept page | 548 ms |
| Review before sharing | 1,019 ms |
| Image | 94 ms |
| Then & Now, every year | 2,562 ms |
| A day worth remembering | 1,584 ms |

Measured before the last cosmetic changes to the Cabinet covers and the phone layout. Raw results: [before and after](atlas/keepsakes/benchmark-before-after.json), [studio](atlas/keepsakes/benchmark-studio.json).

## Tests and specimens

| File | Covers |
|---|---|
| `keepsakes.test.ts` | Rules, following, sources, privacy, sharing, storage, backup |
| `e2e/keepsakes.spec.ts` | The complete experience, offline, keyboard, phone, both themes, print |
| `e2e/keepsakes-artifacts.spec.ts` | 13 fictional specimens: each is rejected if text leaves the page, is cut, is too small or overlaps |
| `e2e/keepsakes-upgrade.spec.ts` | Upgrade and archives against the real Release 8 and Phase 7A builds. Needs `ATLAS_RELEASE8_DIST` and `ATLAS_PHASE7A_DIST`. |
| `e2e/keepsakes-bench.spec.ts` | Only with `KEEPSAKES_BENCH=1` |

Specimens: [PDFs](atlas/keepsakes/print/), [images](atlas/keepsakes/images/) and [screens](atlas/keepsakes/screens/) on desktop and phone. Set `ATLAS_KEEPSAKE_ART` to a folder to make them again. Every person, place and record in them is fictional.

## Not in this phase

Life Wrapped, the Museum, any AI or network service, sending postcards, and keeping original photograph files.
