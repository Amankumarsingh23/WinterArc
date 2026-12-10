# Winter Arc

A little better every day. Winter Arc is a local-first journal for reading, DSA practice, cinema, night weight, and everyday life. Start an arc when you like, log the day from one dialog, and archive the arc whenever you’re ready.

[Open Winter Arc](https://amankumarsingh23.github.io/WinterArc/) · [Desktop screenshot](docs/desktop.png) · [360px mobile screenshot](docs/mobile.png)

![Desktop Today dashboard in the isolated demo workspace](docs/desktop.png)

## Atlas development

The `atlas-foundation` branch adds the Atlas home at `#/atlas`, plus a launcher, quick capture and launcher settings. Run the app locally and open `#/atlas`, or choose **Atlas home** from Winter Arc. The production link above still opens Winter Arc on `main`.

[Vision](docs/ATLAS_VISION.md) · [Audit and architecture](docs/ARCHITECTURE.md) · [Data model](docs/DATA_MODEL.md) · [Migration plan](docs/MIGRATION_PLAN.md) · [Roadmap](docs/MODULE_ROADMAP.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Privacy and backups](docs/PRIVACY_AND_BACKUPS.md)

The lifetime Library opens at `#/atlas/library` or from the Atlas launcher. Books can have reading sessions across several arcs and outside any arc. Winter Arc's existing Library route still shows reading for the selected arc. Library development uses schema v4 and exports ZIP v3. It can also restore earlier ZIP v2 and JSON v1 backups. Review the migration plan before promotion.

[Atlas desktop](docs/atlas/home-desktop.png) · [Atlas mobile](docs/atlas/home-mobile.png) · [Library desktop](docs/atlas/library/room-desktop.png) · [Library mobile](docs/atlas/library/room-mobile.png)

## What you can track

- **Library** — Technical and literature books, chapter checklists, session history, pace and progress. “From” is the last page already finished, so going from 20 to 35 records 15 pages. Page 0 is before the first page. Manual counts track rereading effort independently of the furthest page reached.
- **DSA** — Save a full daily total and optionally list individual problems. The day counts the larger of the daily total and the number of distinct new detailed problems. Revisions are available in history.
- **Cinema and body** — Watchlists, watch sessions, completed-title tickets, nightly measurements, seven-day averages, and an optional weight target.
- **Timeline and insights** — Revisit past days, filter by activity, see charts and persistent cabin milestones, and download a Winter Wrapped PNG. Weight and journal highlights require opt-in for each export screen.
- **Demo** — Browse sample data in a separate IndexedDB database. Exit the demo to return to your personal workspace.

## Personal space

Open **Personal space** in the sidebar or under **More** on mobile.

- **Memory Wall** holds one local photograph per day per arc, with optional captions, location labels and tags. Browse the wall or calendar, play photographs in chronological order, or export a month, custom range or entire arc. Collages with more than 12 photographs download as a ZIP of PNG or JPEG pages.
- **Knowledge Universe** starts empty. Import the optional six-domain starter tree or make your own. Use the graph or list to update concepts and connect them to books, chapters and reading sessions. A chapter completion can offer a review link for associated concepts. Status changes are recorded when you explicitly save them.
- **Time Capsule** keeps drafts, sealed letters, ready envelopes and opened letters by arc. A letter can include a photograph. Reflections are saved separately from the original. Sealing hides the letter in the app until the selected local date. Browser storage and backups contain readable letter content, and changing the device clock can affect availability.
- **Winter Village** grows from actual activity. Click an unlocked building to open its module, or select a locked plot to see its requirement. Unlock timestamps survive record edits and are scoped to the arc. The postcard and Winter Wrapped export use the current illustrated village. Wrapped includes a daily photograph or opened letter excerpt only if you explicitly select one.

| Screen             | Desktop                                 | Mobile                                |
| ------------------ | --------------------------------------- | ------------------------------------- |
| Winter Village     | [Desktop](docs/v2/village-desktop.png)  | [Mobile](docs/v2/village-mobile.png)  |
| Memory Wall        | [Desktop](docs/v2/memories-desktop.png) | [Mobile](docs/v2/memories-mobile.png) |
| Knowledge Universe | [Desktop](docs/v2/skills-desktop.png)   | [Mobile](docs/v2/skills-mobile.png)   |
| Time Capsule       | [Desktop](docs/v2/letters-desktop.png)  | [Mobile](docs/v2/letters-mobile.png)  |

The screenshots use an isolated browser and fictional entries. To regenerate them, run Playwright with `UPDATE_PERSONAL_SCREENSHOTS=1` and `--grep 'desktop and mobile personal'`.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

For checks, run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Run `npx playwright install chromium` before `npm run e2e`. Playwright serves the production build under a repository path and covers the logging journey, restore, reload, demo isolation, mobile navigation, and offline writes.

React, TypeScript, Vite, Tailwind CSS, Dexie/IndexedDB, Zod, React Router, Recharts, Lucide, and vite-plugin-pwa power the app.

## GitHub Pages

Choose **Settings → Pages → Source → GitHub Actions**, then push to `main` or run **Checks and GitHub Pages** from Actions. The workflow sets `PAGES_BASE` from the repository name. For a root-hosted copy, leave `PAGES_BASE` unset and serve `dist`. Routes use hashes, so links such as `#/timeline` work when opened directly.

On Android, open the deployed site in Chrome and choose **Install app** or **Add to Home screen** from the browser menu. On iOS Safari, use **Share → Add to Home Screen**. Open the installed app online once to cache its shell.

## Your data

Records, covers, and posters stay in browser storage. Backups and recap PNGs download to your device. Storage belongs to the browser profile and site origin. A new browser, preview port, or deployment domain can have a separate workspace. Clearing site data may erase records even when the browser grants persistent storage.

In **Settings → Data and privacy**, export a full ZIP backup. The ZIP contains a v2 manifest with attachment checksums and separate JPEG photographs and thumbnails. Import also accepts v1 JSON backups. To restore it on a fresh installation, start an arc to access Settings, then open **Import backup**, review the counts, and confirm. **Merge** keeps existing records when IDs or unique daily keys match. **Replace** swaps the whole current workspace for the backup. Imports validate the manifest and photo attachments before confirmation, then apply in one IndexedDB transaction. CSV downloads cover the selected arc and are intended for analysis.

### Database migration

Dexie upgrades `WinterArc` and the isolated `WinterArcDemo` from schema v2 to v3 in place. The upgrade adds seven stores for memory metadata, picture blobs, domains, skills, learning history, letters and village unlocks. Existing stores, data and indexes stay in place. The unique memory index enforces one photograph per arc and date. The deployed origin, repository path and service worker scope stay the same.

## Known limitations

- Photos are re-encoded locally as JPEG at up to 1920 pixels on the longest edge, with separate 360-pixel thumbnails. The input limit is 25 MB per photo. Camera access and supported formats depend on the browser.
- ZIP export and import assemble the archive in memory. Import caps archives at 1 GB. Devices with less available memory may hit a lower practical limit.

- Backups are manual. Browser storage does not synchronize between devices.
- Book completion and show status are controlled from their catalog editors. Watch sessions preserve actual minutes and optional episode information.
- The activity map shows recent weeks. The Timeline calendar and date filters can reach earlier days.
