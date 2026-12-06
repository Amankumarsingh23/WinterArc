# Winter Arc

A little better every day. Winter Arc is a local-first journal for reading, DSA practice, cinema, night weight, and everyday life. Start an arc when you like, log the day from one dialog, and archive the arc whenever you’re ready.

[Open Winter Arc](https://amankumarsingh23.github.io/WinterArc/) · [Desktop screenshot](docs/desktop.png) · [360px mobile screenshot](docs/mobile.png)

![Desktop Today dashboard in the isolated demo workspace](docs/desktop.png)

## What you can track

- **Library** — Technical and literature books, chapter checklists, session history, pace and progress. “From” is the last page already finished, so going from 20 to 35 records 15 pages. Page 0 is before the first page. Manual counts track rereading effort independently of the furthest page reached.
- **DSA** — Save a full daily total and optionally list individual problems. The day counts the larger of the daily total and the number of distinct new detailed problems. Revisions are available in history.
- **Cinema and body** — Watchlists, watch sessions, completed-title tickets, nightly measurements, seven-day averages, and an optional weight target.
- **Timeline and insights** — Revisit past days, filter by activity, see charts and persistent cabin milestones, and download a Winter Wrapped PNG. Weight and journal highlights require opt-in for each export screen.
- **Demo** — Browse sample data in a separate IndexedDB database. Exit the demo to return to your personal workspace.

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

In **Settings → Data and privacy**, export a full JSON backup. To restore it on a fresh installation, start an arc to access Settings, then open **Import backup**, review the counts, and confirm. **Merge** keeps existing records when IDs or unique daily keys match. **Replace** swaps the whole current workspace for the backup. Imports validate references and apply in one transaction. CSV downloads cover the selected arc and are intended for analysis.

## Known limitations

- Backups are manual. Browser storage does not synchronize between devices.
- Book completion and show status are controlled from their catalog editors. Watch sessions preserve actual minutes and optional episode information.
- The activity map shows recent weeks. The Timeline calendar and date filters can reach earlier days.
