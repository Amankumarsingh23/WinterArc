import { offlineReady } from './offline-ready'
import { everything, seedEvidence } from './evidence-seed'
import { publishLocally, refreshReports, studioStage } from './press-studio'
import { expect, test, type Page } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Phase 6D: the Research Desk and the two new newspaper departments, on a fictional workspace.
// EVIDENCE_ART=1 writes screenshots to docs/atlas/evidence/ and a printed newspaper to output/pdf/.
test.use({ actionTimeout: 10000 })
const art = process.env.EVIDENCE_ART === '1'
const desktop = { width: 1280, height: 900 }, mobile = { width: 390, height: 844 }
async function shot(page: Page, name: string, locator?: string) {
  if (!art) return
  const dir = resolve('docs/atlas/evidence')
  await mkdir(dir, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  if (locator) await page.locator(locator).first().evaluate((e) => e.scrollIntoView({ block: 'start' }))
  await page.screenshot({ path: resolve(dir, name + '.png'), animations: 'disabled' })
}
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
const figure = (page: Page, id: string) => page.locator('[data-metric="' + id + '"]')
async function open(page: Page) {
  await page.goto('./#/atlas/research')
  await expect(page.getByRole('heading', { level: 1, name: 'Gather the evidence' })).toBeVisible()
}
async function gather(page: Page) {
  await page.getByRole('button', { name: 'Gather evidence' }).click()
  await expect(page.getByText('Report ready.')).toBeVisible()
}

test('a monthly review shows hand-counted figures, their records and what is missing, and writes nothing', async ({ page }) => {
  await page.setViewportSize(desktop)
  await seedEvidence(page)
  const before = await everything(page)
  await page.goto('./#/atlas')
  await page.getByRole('link', { name: 'Research Desk' }).click()
  await expect(page.getByLabel('Start from')).toHaveValue('monthly')
  await expect(page.getByText('1 May 2031 to 31 May 2031')).toBeVisible()
  await shot(page, 'desk-desktop')
  await gather(page)
  for (const [id, text] of [
    ['library.pages', '320 pages'], ['library.sessions', '16 sessions'], ['library.minutes', '450 minutes'], ['library.books-completed', '1 book'],
    ['cinema.titles', '3 titles'], ['cinema.screenings', '4 sessions'], ['workshop.solves', '8 problems'], ['skills.sessions', '4 sessions'], ['skills.minutes', '180 minutes'],
    ['vitality.workouts', '5 sessions'], ['memories.photos', '1 photograph'], ['dreams.fulfilled', '1 dream'],
  ]) await expect(figure(page, id).getByRole('button').first(), id).toContainText(text)
  await expect(figure(page, 'library.minutes')).toContainText('from 15 of 16 records')
  // Worlds that were not chosen are not mentioned, and neither is anything hidden.
  const report = page.getByRole('article', { name: 'Evidence report' })
  await expect(report).not.toContainText(/SECRET|Asha|Ravi|71\.5/)
  await shot(page, 'report-desktop', '.rd-report')

  // The records behind a figure, then out to the canonical book and back.
  const pages = figure(page, 'library.pages')
  await pages.getByRole('button').first().click()
  await expect(pages).toContainText('16 records')
  await expect(pages.getByRole('link', { name: 'Fictional Systems' })).toHaveCount(16)
  await shot(page, 'evidence-behind-desktop', '[data-metric="library.pages"]')
  await expect(page.locator('.recharts-surface').first()).toBeVisible()
  await page.getByText('View as a table').first().click()
  await shot(page, 'charts-desktop', '[aria-labelledby="rd-charts"]')
  await shot(page, 'events-desktop', '[aria-labelledby="rd-events"]')

  // Leaving an event out changes the list, not the figures.
  await page.getByRole('button', { name: /^Leave out Dream fulfilled/ }).click()
  await expect(page.getByText('1 event left out by you.')).toBeVisible()
  await expect(figure(page, 'dreams.fulfilled')).toContainText('1 dream')
  await page.getByRole('button', { name: 'Put back' }).click()
  await expect(page.getByRole('button', { name: /^Leave out Dream fulfilled/ })).toBeVisible()

  // A photograph is added by reference.
  await page.getByText('Add your own words and photographs').click()
  await page.getByRole('checkbox', { name: /Above the valley/ }).check()
  await expect(page.locator('.rd-outbound')).toContainText('landscape, 640 × 480 (resized copy)')
  await expect(report.getByText('SECRET photograph')).toHaveCount(0)
  expect(await everything(page)).toBe(before)

  await figure(page, 'library.pages').getByRole('link', { name: 'Fictional Systems' }).first().click()
  await expect(page).toHaveURL(/\/atlas\/library\/book\/b1/)
})

test('an AI report is reviewed in full, holds nothing private and is copied only on request', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize(desktop)
  await seedEvidence(page)
  const outside: string[] = []
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) outside.push(r.url()) })
  await open(page)
  // A sensitive reveal on this device first. It must not carry over to the outgoing report.
  await page.getByRole('radio', { name: /For me, with money or health/ }).check()
  await page.getByRole('checkbox', { name: 'Health measurements in Vitality' }).check()
  await gather(page)
  await expect(figure(page, 'vitality.weight-latest')).toContainText('71.5 kg')
  await page.getByRole('radio', { name: /To paste into an AI/ }).check()
  await expect(page.getByRole('article', { name: 'Evidence report' })).toHaveCount(0)
  for (const world of ['MoneyOS', 'Journal', 'Career', 'Inner Circle', 'Life Admin', 'Time Capsule', 'Second Brain']) await expect(page.getByRole('checkbox', { name: world, exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Select all' }).click()
  await page.getByRole('combobox', { name: 'Events' }).selectOption('all')
  await page.getByRole('checkbox', { name: 'Include documented connections' }).check()
  await gather(page)
  await page.getByText('Add your own words', { exact: true }).click()
  await page.getByRole('checkbox', { name: /On steady habits/ }).check()
  await page.getByRole('checkbox', { name: /A queue is a promise/ }).check()
  await page.getByRole('checkbox', { name: /Talked about this with Asha/ }).check()
  const text = page.getByRole('region', { name: 'Complete text: AI prompt' })
  await expect(text).toContainText('Small sessions survived the busy weeks.')
  await expect(page.getByText(/left out because they mention a person/).or(page.getByText(/left out because it mentions/)).or(page.getByText(/was left out because/)).first()).toBeVisible()
  const copy = page.getByRole('button', { name: 'Copy AI Prompt' })
  await expect(copy).toBeDisabled()
  const confirm = page.getByRole('checkbox', { name: 'I have read this text and want to share it' })
  await confirm.check()
  await shot(page, 'export-review-desktop', '.rd-export')
  // Changing the evidence withdraws the confirmation: it covered the earlier text only.
  await page.getByRole('checkbox', { name: /On steady habits/ }).uncheck()
  await expect(text).not.toContainText('Small sessions survived the busy weeks.')
  await expect(confirm).not.toBeChecked()
  await expect(copy).toBeDisabled()
  // Nor does putting the excerpt back revive it, or looking at another format and returning.
  await page.getByRole('checkbox', { name: /On steady habits/ }).check()
  await expect(text).toContainText('Small sessions survived the busy weeks.')
  await expect(confirm).not.toBeChecked()
  await confirm.check()
  await page.getByRole('button', { name: 'Structured data' }).click()
  await expect(confirm).not.toBeChecked()
  await page.getByRole('button', { name: 'AI prompt' }).click()
  await expect(confirm).not.toBeChecked()
  await expect(copy).toBeDisabled()
  await page.getByRole('checkbox', { name: /On steady habits/ }).uncheck()
  await confirm.check()
  await copy.click()
  await expect(page.getByText('Copied. Where it goes next is your decision.')).toBeVisible()
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')
  expect(copied).toBe(await text.evaluate((e) => e.textContent))
  expect(copied).toContain('Pages read: 320 pages')
  expect(copied).toContain('Use only the evidence below')
  expect(copied).not.toMatch(/SECRET|Asha|Ravi|Move to a new home|71\.5|#\/atlas|\/atlas\//)
  for (const format of ['Readable document', 'Short factual report', 'Structured data']) {
    await page.getByRole('button', { name: format }).click()
    await expect(page.locator('.rd-outbound')).not.toContainText(/SECRET|Asha|Ravi|71\.5|\/atlas\//)
  }
  await confirm.check()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as a file' }).click()])
  expect(file.suggestedFilename()).toBe('atlas-evidence-2031-05-01-to-2031-05-31.json')
  const packet = JSON.parse(await readFile((await file.path())!, 'utf8'))
  expect(packet).toMatchObject({ contract: 1, scope: 'external', period: { from: '2031-05-01', to: '2031-05-31', days: 31, zone: 'Asia/Kolkata' }, attachments: [] })
  expect(outside).toEqual([])
})

test('two periods are compared with differences, percentages only where valid, and rates', async ({ page }) => {
  await page.setViewportSize(desktop)
  await seedEvidence(page)
  await page.goto('./#/atlas/research/compare')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  const row = (id: string) => page.locator('tr[data-metric="' + id + '@1"]')
  await expect(row('library.pages')).toContainText('160 pages')
  await expect(row('library.pages')).toContainText('+160 · +100%')
  await expect(row('library.minutes')).toContainText('Some records lack this measurement.')
  await expect(row('library.books-completed')).toContainText('none recorded')
  await shot(page, 'compare-desktop', '.rd-form')
  // A life chapter of another length: no percentage, and a rate with its denominator.
  await page.getByLabel('Earlier period').selectOption({ label: 'Chapter · Campus years' })
  await expect(page.getByRole('table')).toHaveCount(0)
  await page.getByLabel('Earlier period').selectOption('custom')
  await page.getByRole('textbox', { name: 'From' }).fill('2031-04-01')
  await page.getByLabel('To', { exact: true }).fill('2031-04-10')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  // 1, 4, 7 and 10 April: 64 pages in 10 days is 44.8 per 7 days; 320 in 31 days is 72.26.
  await expect(row('library.pages')).toContainText('44.8 → 72.26 per 7 days')
  await expect(row('library.pages')).toContainText('The periods are 10 and 31 days long.')
  await page.goto('./#/atlas/research/figures')
  await page.locator('summary').filter({ hasText: 'Cinema' }).click()
  await expect(page.getByText('cinema.titles@1')).toBeVisible()
  await shot(page, 'definitions-desktop')
})

test('the desk works by keyboard on a phone, offline, and keeps the demo apart', async ({ page, context }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize(mobile)
  await seedEvidence(page)
  await open(page)
  await fits(page)
  await shot(page, 'desk-mobile')
  await gather(page)
  await expect(page.locator('.recharts-surface').first()).toBeVisible()
  await fits(page)
  await expect(page.getByRole('article', { name: 'Evidence report' })).toBeFocused()
  await shot(page, 'report-mobile', '.rd-report')
  await shot(page, 'charts-mobile', '[aria-labelledby="rd-charts"]')
  await shot(page, 'events-mobile', '[aria-labelledby="rd-events"]')
  const pages = figure(page, 'library.pages').getByRole('button').first()
  await pages.focus()
  await page.keyboard.press('Enter')
  await expect(figure(page, 'library.pages')).toContainText('16 records')
  await shot(page, 'evidence-behind-mobile', '[data-metric="library.pages"]')
  await shot(page, 'export-review-mobile', '.rd-export')
  await fits(page)

  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Gather the evidence' })).toBeVisible()
  await gather(page)
  await expect(figure(page, 'library.pages')).toContainText('320 pages')
  await expect(page.locator('.recharts-surface').first()).toBeVisible()
  await page.getByRole('link', { name: 'Compare' }).click()
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('tr[data-metric="library.pages@1"]')).toContainText('+100%')
  await fits(page)
  // The difference is in view without scrolling sideways.
  expect(await page.locator('.rd-scroll').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  await shot(page, 'compare-mobile', '.rd-compare')
  await context.setOffline(false)

  await page.evaluate((key) => localStorage.setItem(key, '1'), 'winter-arc-demo')
  await page.goto('./#/atlas/research')
  await page.reload()
  await expect(page.getByText('Demo workspace')).toBeVisible()
  await gather(page)
  await expect(page.getByRole('article', { name: 'Evidence report' })).not.toContainText(/Fictional Systems|First public talk|320 pages/)
})

test('a processed capture that lost its note is recognised, not processed twice', async ({ page }) => {
  await seedEvidence(page)
  await page.goto('./#/atlas/capture?action=inbox.capture')
  const form = page.getByRole('region', { name: 'Capture form' })
  await form.getByRole('textbox', { name: 'What do you want to keep?' }).fill('Fictional thought about order')
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Universal Capture' }).getByRole('link', { name: 'Inbox' }).click()
  await page.getByRole('listitem').filter({ hasText: 'Fictional thought about order' }).getByRole('button', { name: 'Process' }).click()
  await page.getByRole('combobox', { name: 'Turn it into' }).selectOption({ label: 'Second Brain · Capture an idea' })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
  const ideas = () => page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    const rows = await new Promise<Record<string, unknown>[]>((ok) => { const r = db.transaction('brainEntries').objectStore('brainEntries').getAll(); r.onsuccess = () => ok(r.result) })
    db.close()
    return rows.filter((r) => r.kind === 'Idea').length
  })
  expect(await ideas()).toBe(1)
  // What an older build does when it saves the item: it keeps only the fields it knows.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    const tx = db.transaction('brainEntries', 'readwrite'), store = tx.objectStore('brainEntries')
    const all = store.getAll()
    all.onsuccess = () => { for (const row of all.result) if (row.capture) { delete row.capture; delete row.intended; delete row.awaiting; store.put({ ...row, inbox: true, archived: false }) } }
    await new Promise((ok) => (tx.oncomplete = ok))
    db.close()
  })
  await page.goto('./#/atlas/capture/inbox')
  await page.reload()
  await expect(page.getByText(/One item became a record but has no processing note/)).toBeVisible()
  await shot(page, 'inbox-restore')
  await page.getByRole('button', { name: 'Restore processing notes' }).click()
  await expect(page.getByText(/One item became a record but has no processing note/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Processed', exact: true }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Fictional thought about order' })).toContainText('Became a record')
  expect(await ideas()).toBe(1)
})

test('People & Relationships and Practical Life are chosen, printed and kept out of a shareable paper', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await seedEvidence(page)
  await page.goto('./#/atlas/press/new')
  await page.getByLabel('Reporting month').fill('2031-05')
  await page.getByLabel('Working headline').fill('A month among people')
  await page.getByLabel('Edition format').selectOption('Classic')
  await page.getByRole('button', { name: 'Create draft' }).click()
  await expect(page.getByRole('heading', { name: 'Editorial Studio' })).toBeVisible()
  // Neither department is in a paper until the owner includes it.
  await refreshReports(page)
  await studioStage(page, 'Writing')
  await expect(page.locator('summary').filter({ hasText: /^Edit article .*The Literary Review$/ })).toBeVisible()
  await expect(page.locator('summary').filter({ hasText: /^Edit article .*(People & Relationships|Practical Life)/ })).toHaveCount(0)
  await studioStage(page, 'Departments')
  await page.getByRole('button', { name: 'Include People & Relationships' }).click()
  await page.getByRole('button', { name: 'Include Practical Life' }).click()
  await refreshReports(page)
  await studioStage(page, 'Stories and photographs')
  for (const title of ['People & Relationships', 'Practical Life']) {
    const sources = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: new RegExp('^Source selection .*' + title) }) })
    await sources.locator('summary').first().click()
    for (const box of await sources.getByRole('checkbox').all()) await box.check()
  }
  await publishLocally(page, 'A month among people')
  const people = page.locator('#press-section-people'), practical = page.locator('#press-section-practical')
  await expect(people).toContainText('Reunion at the old library')
  await expect(people).toContainText('Monsoon khichdi')
  await expect(page.locator('.press-newspaper')).not.toContainText(/SECRET|Ravi/)
  await expect(practical).toContainText('Move to a new home')
  await expect(practical).toContainText('Document application resolved')
  await shot(page, 'press-people-desktop', '#press-section-people')
  await shot(page, 'press-practical-desktop', '#press-section-practical')
  const url = page.url()
  await page.getByLabel('Show shareable view').check()
  await expect(page.locator('.press-newspaper')).not.toContainText(/Reunion at the old library|Monsoon khichdi|A patient listener|Family lunch|Asha|Move to a new home/)
  await page.getByLabel('Show shareable view').uncheck()
  await page.setViewportSize(mobile)
  await shot(page, 'press-people-mobile', '#press-section-people')
  await page.setViewportSize({ width: 1440, height: 1000 })
  const printed = await page.locator('.press-newspaper').innerText()

  // Editing the records afterwards changes neither the paper nor what the desk quotes from it.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    const tx = db.transaction('reading', 'readwrite'), store = tx.objectStore('reading')
    const get = store.get('may-1')
    get.onsuccess = () => store.put({ ...get.result, pages: 500 })
    await new Promise((ok) => (tx.oncomplete = ok))
    db.close()
  })
  await page.reload()
  await expect(people).toContainText('Reunion at the old library')
  expect(await page.locator('.press-newspaper').innerText()).toBe(printed)
  await page.goto(url + '/print')
  await expect(page.getByRole('button', { name: 'Print or Save as PDF' })).toBeVisible()
  if (art) {
    await mkdir(resolve('output/pdf'), { recursive: true })
    await page.evaluate(() => document.fonts.ready)
    await page.pdf({ path: resolve('output/pdf/aman-times-people-practical.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true })
  }
  await open(page)
  await page.getByRole('combobox', { name: 'Period' }).selectOption('custom')
  await page.getByRole('textbox', { name: 'From' }).fill('2031-05-01')
  await page.getByLabel('To', { exact: true }).fill('2031-06-20')
  await gather(page)
  await expect(figure(page, 'library.pages')).toContainText('800 pages')
  await page.locator('summary').filter({ hasText: 'A month among people' }).click()
  await expect(page.getByText('Pages read: 320', { exact: true })).toBeVisible()
})
