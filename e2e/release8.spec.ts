import { offlineReady } from './offline-ready'
import { now, seedEvidence } from './evidence-seed'
import { chromium, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { strFromU8, unzipSync } from 'fflate'

/**
 * Release 7 and Release 8 side by side, each as its real production build on one origin.
 * ATLAS_RELEASE7_DIST is a build of tag atlas-release-7 with the Pages base; ATLAS_CANDIDATE_DIST defaults to dist.
 * Every record is fictional and lives in a temporary browser profile.
 */
const release7 = process.env.ATLAS_RELEASE7_DIST
const candidate = resolve(process.env.ATLAS_CANDIDATE_DIST ?? 'dist')
const base = '/WinterArc/'
test.use({ actionTimeout: 15000 })
test.skip(!release7, 'Build atlas-release-7 and set ATLAS_RELEASE7_DIST')

/** One origin whose files can be switched from one build to the other, as a deployment does. */
async function site() {
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
  const state = { root: resolve(release7!) }
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const file = path.slice(base.length) || 'index.html'
    if (!path.startsWith(base) || !/^[\w./-]+$/.test(file) || file.includes('..')) return void res.writeHead(404).end()
    try {
      const body = await readFile(resolve(state.root, file))
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body)
    } catch { res.writeHead(404).end() }
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const url = 'http://127.0.0.1:' + (server.address() as { port: number }).port + base
  return { url, serve: (root: string) => { state.root = resolve(root) }, close: () => { server.closeAllConnections(); server.close() } }
}
type Dump = Record<string, unknown[]>
/** Every row of every store, pictures as their exact bytes. */
async function dump(page: Page): Promise<Dump> {
  const raw = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, fail) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result); o.onerror = () => fail(o.error) })
    const out: Record<string, unknown[]> = {}
    for (const name of [...db.objectStoreNames].sort()) {
      const rows = await new Promise<Record<string, unknown>[]>((ok) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result) })
      out[name] = await Promise.all(rows.map(async (row) => {
        const copy = { ...row }
        for (const [k, v] of Object.entries(row)) if (v instanceof Blob) copy[k] = 'bytes:' + [...new Uint8Array(await v.arrayBuffer())].map((b) => b.toString(16).padStart(2, '0')).join('')
        return copy
      }))
    }
    db.close()
    return out
  })
  return JSON.parse(JSON.stringify(raw, (_, v) => (typeof v === 'string' && v.startsWith('bytes:') ? 'sha256:' + createHash('sha256').update(v).digest('hex') + ':' + (v.length - 6) / 2 : v)))
}
const counts = (d: Dump) => Object.fromEntries(Object.entries(d).filter(([, rows]) => rows.length).map(([k, rows]) => [k, rows.length]))
const manifest = async (zip: string) => JSON.parse(strFromU8(unzipSync(await readFile(zip))['manifest.json'])) as { version: number; data: Record<string, Record<string, unknown>[]> }

async function open(browser: Browser, url: string, options = {}) {
  const context = await browser.newContext({ baseURL: url, serviceWorkers: 'block', ...options })
  return { context, page: await context.newPage() }
}
async function onboard(page: Page, arc: string) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill(arc)
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}
async function exportBackup(page: Page, to: string) {
  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  await (await downloading).saveAs(to)
  await expect(page.locator('.toast')).toContainText('Backup downloaded')
  return to
}
async function restoreBackup(page: Page, zip: string) {
  await page.goto('./#/settings')
  await page.getByLabel('Import backup').setInputFiles(zip)
  const review = page.getByRole('dialog')
  await review.getByText('Replace all records', { exact: false }).click()
  await review.getByRole('button', { name: 'Confirm replace' }).click()
  await expect(page.locator('.toast')).toContainText('Backup restored')
}
/** The shared fixture writes some rows loosely. One export and Replace gives them the form the app itself stores. */
async function fixture(browser: Browser, page: Page, url: string, zip: string) {
  const loose = await open(browser, url)
  await seedEvidence(loose.page)
  await exportBackup(loose.page, zip)
  await loose.context.close()
  await page.clock.setFixedTime(now)
  await onboard(page, 'Fictional arc to replace')
  await restoreBackup(page, zip)
}
const strayAwards = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
  const tx = db.transaction(['arcs', 'achievements'], 'readwrite'), arcs = tx.objectStore('arcs').getAllKeys()
  arcs.onsuccess = () => {
    const awards = tx.objectStore('achievements').getAllKeys()
    awards.onsuccess = () => { for (const id of awards.result) if (!arcs.result.includes(id)) tx.objectStore('achievements').delete(id) }
  }
  await new Promise((ok) => (tx.oncomplete = ok))
  db.close()
})
async function publish(page: Page, headline: string, departments: string[] = []) {
  await page.goto('./#/atlas/press/new')
  await page.getByLabel('Reporting month').fill('2031-05')
  await page.getByLabel('Working headline').fill(headline)
  await page.getByLabel('Edition format').selectOption('Classic')
  await page.getByRole('button', { name: 'Create draft' }).click()
  await expect(page.getByRole('heading', { name: 'Editorial Studio' })).toBeVisible()
  for (const name of departments) await page.getByRole('button', { name: 'Include ' + name }).click()
  await page.getByRole('button', { name: 'Refresh generated reports' }).click()
  await expect(page.locator('summary').filter({ hasText: /^Edit article .*The Literary Review$/ })).toBeVisible()
  for (const name of departments) await expect(page.locator('summary').filter({ hasText: new RegExp('^Edit article .*' + name) })).toBeVisible()
  await page.getByRole('button', { name: 'Publish locally' }).click()
  await expect(page.getByRole('heading', { name: headline, exact: true })).toBeVisible()
  return new URL(page.url()).hash
}
async function captureToInbox(page: Page, text: string) {
  await page.goto('./#/atlas/capture?action=inbox.capture')
  const form = page.getByRole('region', { name: 'Capture form' })
  await form.getByRole('textbox', { name: 'What do you want to keep?' }).fill(text)
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
}
async function processAsIdea(page: Page, text: string) {
  await page.goto('./#/atlas/capture/inbox')
  await page.getByRole('listitem').filter({ hasText: text }).getByRole('button', { name: 'Process' }).click()
  await page.getByRole('combobox', { name: 'Turn it into' }).selectOption({ label: 'Second Brain · Capture an idea' })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
}
/** Chooses a backup in an older build and checks that nothing at all in its workspace changed. */
async function refused(browser: Browser, url: string, zip: string) {
  const { context, page } = await open(browser, url)
  try {
    await onboard(page, 'Fictional older arc')
    await page.goto('./#/settings')
    const before = await dump(page)
    await page.getByLabel('Import backup').setInputFiles(zip)
    await expect(page.getByText('This ZIP backup version is unsupported.').first()).toBeVisible()
    await expect(page.getByRole('button', { name: /^Confirm/ })).toHaveCount(0)
    expect(await dump(page)).toEqual(before)
  } finally { await context.close() }
}

test('Release 7 refuses every Release 8 backup, and Release 8 restores it whole', async ({ browser }, info) => {
  test.setTimeout(180000)
  const web = await site()
  try {
    web.serve(candidate)
    // Only an inbox item that was processed. Release 7 knows every store and value in it, but not the processing
    // fields: accepting this backup would drop them without a word.
    const quiet = await open(browser, web.url)
    await onboard(quiet.page, 'Fictional candidate arc')
    await captureToInbox(quiet.page, 'Fictional thought')
    await processAsIdea(quiet.page, 'Fictional thought')
    await expect(quiet.page.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
    const inbox = await exportBackup(quiet.page, info.outputPath('inbox.zip'))
    expect((await manifest(inbox)).data.brainEntries.filter((r) => r.capture)).toHaveLength(1)
    await quiet.context.close()

    // A published newspaper with both new departments.
    const papers = await open(browser, web.url)
    await fixture(browser, papers.page, web.url, info.outputPath('fixture.zip'))
    const issue = await publish(papers.page, 'A month among people', ['People & Relationships', 'Practical Life'])
    const printed = await papers.page.locator('.press-newspaper').innerText()
    const newspaper = await exportBackup(papers.page, info.outputPath('newspaper.zip'))
    const written = await dump(papers.page)
    const snapshot = (await manifest(newspaper)).data.pressEditions[0].snapshot as { id: string }[]
    expect(snapshot.map((d) => d.id)).toEqual(expect.arrayContaining(['people', 'practical']))
    await papers.context.close()

    web.serve(release7!)
    await refused(browser, web.url, inbox)
    await refused(browser, web.url, newspaper)

    web.serve(candidate)
    const fresh = await open(browser, web.url)
    await fresh.page.clock.setFixedTime(now)
    await onboard(fresh.page, 'Fictional other arc')
    await restoreBackup(fresh.page, newspaper)
    const restored = await dump(fresh.page)
    // The export time is noted after the file is made, so it is the one thing the file cannot hold.
    const { lastBackup, ...settings } = written.settings[0] as Record<string, unknown>
    expect(lastBackup).toBeTruthy()
    expect(restored).toEqual({ ...written, settings: [settings] })
    await fresh.page.goto('./' + issue)
    await expect(fresh.page.locator('.press-newspaper')).toContainText('People & Relationships')
    expect(await fresh.page.locator('.press-newspaper').innerText()).toBe(printed)
    await fresh.context.close()
  } finally { web.close() }
})

test('a workspace recovered with Replace can be backed up and recovered again, also when Release 7 did it', async ({ browser }, info) => {
  test.setTimeout(120000)
  const web = await site()
  try {
    /** Recovers a backup over a new arc, as the recovery steps say, and exports the result. */
    const recover = async (from: string | undefined, name: string) => {
      const { context, page } = await open(browser, web.url)
      await onboard(page, 'Fictional ' + name)
      if (from) await restoreBackup(page, from)
      await page.goto('./#/')
      await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
      const zip = await exportBackup(page, info.outputPath(name + '.zip'))
      const data = await dump(page)
      await context.close()
      return { zip, arcs: data.arcs.map((r) => (r as { id: string }).id), awards: data.achievements.map((r) => (r as { arcId: string }).arcId) }
    }
    const first = await recover(undefined, 'first')
    const byOlder = await recover(first.zip, 'recovered-by-7')
    // Release 7 also noted awards for the arc that Replace had just removed, and then refuses its own backup.
    expect(byOlder.awards.length).toBe(2)
    web.serve(candidate)
    const rescued = await recover(byOlder.zip, 'rescued')
    expect([rescued.arcs, rescued.awards]).toEqual([first.arcs, first.arcs])
    const again = await recover(rescued.zip, 'again')
    expect([again.arcs, again.awards]).toEqual([first.arcs, first.arcs])
  } finally { web.close() }
})

test('a processing note removed by Release 7 is recognised and restored, never processed twice', async ({ browser }) => {
  test.setTimeout(120000)
  const web = await site()
  const { context, page } = await open(browser, web.url)
  const entries = async () => (await dump(page)).brainEntries as { id: string; kind: string; capture?: { id: string; action: string }; inbox: boolean; updated: string }[]
  try {
    web.serve(candidate)
    await onboard(page, 'Fictional shared arc')
    await captureToInbox(page, 'Fictional thought about order')
    await processAsIdea(page, 'Fictional thought about order')
    await expect(page.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
    const item = (await entries()).find((r) => r.capture)!
    const idea = (await entries()).find((r) => r.kind === 'Idea')!
    expect(item.capture!.id).toBe(idea.id)

    // The real Release 7 opens the same workspace and saves the note through its own form.
    web.serve(release7!)
    await page.goto('./?older=1#/atlas/second-brain/note/' + item.id)
    await page.getByRole('button', { name: 'Edit note' }).click()
    await page.getByRole('checkbox', { name: 'Keep in inbox' }).check()
    await page.getByRole('checkbox', { name: /archive/i }).uncheck()
    await page.getByRole('button', { name: 'Save details' }).click()
    await expect.poll(async () => (await entries()).find((r) => r.id === item.id)!.capture).toBeUndefined()
    expect((await entries()).find((r) => r.id === item.id)!.inbox).toBe(true)

    web.serve(candidate)
    await page.goto('./?newer=1#/atlas/capture/inbox')
    await expect(page.getByText(/One item became a record but has no processing note/)).toBeVisible()
    await processAsIdea(page, 'Fictional thought about order')
    await expect(page.getByRole('alert')).toContainText('already became a record')
    expect((await entries()).filter((r) => r.kind === 'Idea').map((r) => r.id)).toEqual([idea.id])
    await page.goto('./#/atlas/capture/inbox')
    await page.reload()
    await page.getByRole('button', { name: 'Restore processing notes' }).click()
    await expect(page.getByText(/One item became a record but has no processing note/)).toHaveCount(0)
    const after = await entries()
    // The note names the record and admits that the original action is not known.
    expect(after.find((r) => r.id === item.id)!).toMatchObject({ inbox: false, capture: { action: 'recovered', id: idea.id } })
    expect(after.filter((r) => r.kind === 'Idea')).toEqual([idea])
  } finally { await context.close(); web.close() }
})

test('a full Release 7 workspace becomes Release 8 unchanged, works offline and can be recovered', async ({ browser }, info) => {
  test.setTimeout(300000)
  const web = await site()
  const profile = await mkdtemp(join(tmpdir(), 'atlas-release-8-'))
  let context: BrowserContext | undefined
  try {
    context = await chromium.launchPersistentContext(profile, { channel: 'chromium', baseURL: web.url, acceptDownloads: true })
    const page = context.pages()[0]
    page.setDefaultTimeout(15000)
    await fixture(browser, page, web.url, info.outputPath('fixture.zip'))
    // Release 7 leaves awards for the arc just replaced (see the test above). They are not part of this rehearsal.
    await page.goto('./#/atlas/calendar')
    await strayAwards(page)
    const account = async (name: string, currency: string, opening: string) => {
      await page.goto('./#/atlas/money/accounts/new')
      await page.getByLabel('Account name').fill(name)
      await page.getByRole('combobox', { name: 'Kind', exact: true }).selectOption('Savings account')
      await page.getByLabel('Currency', { exact: true }).fill(currency)
      await page.getByLabel(/^(Balance|Amount owed)$/).fill(opening)
      await page.getByLabel('As of').fill('2031-05-01')
      await page.getByRole('button', { name: 'Add account' }).click()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    }
    await account('Fictional Savings', 'INR', '1,00,000')
    await account('Fictional Dollars', 'USD', '1,000')
    await page.goto('./#/atlas/money')
    const quick = page.getByRole('form', { name: 'Quick financial capture' })
    await quick.getByLabel('Amount').fill('450.25')
    await quick.getByLabel('Merchant or purpose').fill('Fictional Café')
    await quick.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Fictional Savings · INR' })
    await quick.getByLabel('Date').fill('2031-05-20')
    await quick.getByRole('button', { name: 'Record' }).click()
    await expect(quick.getByRole('status')).toHaveText('Expense recorded.')
    // A note still waiting in the Release 7 inbox, which also cites a book in another world.
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
      const tx = db.transaction('brainEntries', 'readwrite'), at = '2031-05-15T03:00:00.000Z'
      tx.objectStore('brainEntries').put({ id: 'waiting', created: at, updated: at, kind: 'Note', title: 'Fictional waiting note', body: 'Finish the fictional chapter', tags: [], collections: [], refs: [{ table: 'books', id: 'b1' }], inbox: true, archived: false, favorite: false, excluded: true })
      await new Promise((ok) => (tx.oncomplete = ok))
      db.close()
    })
    const issue = await publish(page, 'A Release 7 month')
    const balances = async () => { await page.goto('./#/atlas/money/accounts'); await expect(page.getByText('Fictional Dollars').first()).toBeVisible(); await expect(page.locator('.mo-main')).toContainText('99,549.75'); return page.locator('.mo-main').innerText() }
    const paper = async () => { await page.goto('./' + issue); await expect(page.locator('.press-newspaper')).toContainText('The Literary Review'); return page.locator('.press-newspaper').innerText() }
    const old = await exportBackup(page, info.outputPath('release-7.zip'))
    expect((await manifest(old)).version).toBe(20)
    await page.goto('./#/atlas')
    const before = { money: await balances(), paper: await paper(), data: await dump(page) }
    expect(Object.keys(counts(before.data)).length).toBeGreaterThan(25)

    // The deployment: the installed Release 7 worker finds the new build and hands over.
    await offlineReady(page)
    web.serve(candidate)
    const entry = (await readFile(resolve(candidate, 'index.html'), 'utf8')).match(/assets\/index-[^"]+\.js/)![0]
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update())
    await expect.poll(async () => { await page.reload(); return page.evaluate(() => [...document.scripts].map((s) => s.src).join()) }, { timeout: 90000, intervals: [1000] }).toContain(entry)
    await page.goto('./#/atlas/discover')
    await expect(page.getByRole('heading', { name: 'Search your universe' })).toBeVisible()

    expect(await balances()).toBe(before.money)
    expect(await paper()).toBe(before.paper)
    const upgraded = await dump(page)
    expect(counts(upgraded)).toEqual(counts(before.data))
    expect(upgraded).toEqual(before.data)
    console.log('RELEASE8_UPGRADE ' + JSON.stringify(counts(upgraded)))
    await page.goto('./#/atlas/time-capsule/letter/sealed')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.locator('body')).not.toContainText('SECRET letter body')
    // The waiting note and the book it cites, seen from the new Inbox and the new connections.
    await page.goto('./#/atlas/capture/inbox')
    await expect(page.getByRole('listitem').filter({ hasText: 'Fictional waiting note' })).toContainText('Unprocessed')
    await expect(page.getByText(/no processing note/)).toHaveCount(0)
    await page.goto('./#/atlas/library/book/b1')
    await expect(page.locator('main')).toContainText('Fictional waiting note')

    await offlineReady(page)
    await context.setOffline(true)
    await page.reload()
    expect(await balances()).toBe(before.money)
    await processAsIdea(page, 'Fictional waiting note')
    await expect(page.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
    await context.setOffline(false)

    // Recovery both ways: each backup into a clean profile of Release 8, and the older one into Release 7.
    const latest = await exportBackup(page, info.outputPath('release-8.zip'))
    const now8 = await dump(page)
    const without = (d: Dump) => ({ ...d, settings: d.settings.map((r) => ({ ...(r as object), lastBackup: undefined })) })
    for (const [root, zip, expected] of [[candidate, old, before.data], [candidate, latest, now8], [release7!, old, before.data]] as const) {
      web.serve(root)
      const recovery = await open(browser, web.url)
      await onboard(recovery.page, 'Fictional recovery arc')
      await restoreBackup(recovery.page, zip)
      if (root === release7) await strayAwards(recovery.page)
      expect(without(await dump(recovery.page))).toEqual(without(expected))
      await recovery.context.close()
    }
    web.serve(release7!)
    await refused(browser, web.url, latest)
  } finally {
    await context?.close()
    web.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 3 })
  }
})
