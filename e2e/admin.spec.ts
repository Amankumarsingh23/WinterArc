import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'

// Every document, possession, organization and person in this file is fictional.
test.use({ actionTimeout: 15000 })
const route = './#/atlas/admin'
const art = (name: string, info: { outputPath: (n: string) => string }) => (process.env.ADMIN_ART ? 'docs/atlas/life-admin/' + name + '.png' : info.outputPath(name + '.png'))
async function open(page: Page, path = '') {
  await page.goto(route + (path ? '/' + path : ''))
  await expect(page.locator('.la-main h1, .la-doc h1, .la-compact-title').first()).toBeVisible()
}
const saveButton = (page: Page, what: string) => page.getByRole('button', { name: 'Save ' + what }).first()
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
async function onboard(page: Page) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill('Fictional admin arc')
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}

test('capture, convert, catalogue and renew through the real forms, also offline', async ({ page }) => {
  test.setTimeout(180000)
  await open(page)
  await expect(page.getByRole('heading', { name: 'What needs a little care' })).toBeVisible()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await offlineReady(page)
  await page.context().setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'What needs a little care' })).toBeVisible()

  // Quick capture, then sort it into a case. The inbox item records what it became.
  const capture = page.getByRole('form', { name: 'Quick capture' })
  await capture.getByLabel('What needs doing').fill('Fictional bank address update')
  await capture.getByRole('button', { name: 'Capture' }).click()
  await capture.getByRole('button', { name: 'Sort it now' }).click()
  await expect(page.getByRole('heading', { name: 'Fictional bank address update' })).toBeVisible()
  await page.getByLabel('Make it').selectOption('case')
  await page.getByRole('button', { name: 'Convert' }).click()
  await expect(page).toHaveURL(/admin\/cases\//)
  await expect(page.getByLabel('Case', { exact: true })).toHaveValue('Fictional bank address update')
  await expect(page.getByText(/From the inbox · captured/)).toBeVisible()
  await open(page, 'inbox')
  await expect(page.getByText('Nothing recorded here yet.')).toBeVisible() // converted items leave the open inbox

  // A document with an approximate issue date and an expiry, persisted across reloads.
  await open(page, 'documents/new')
  await page.getByLabel('Document name').fill('Fictional passport')
  await page.getByLabel('Issuing organization').fill('Fictional passport office')
  await page.getByLabel('Issued', { exact: true }).fill('2017-03')
  await page.getByLabel('Expires', { exact: true }).fill('2027-02-28')
  await page.getByLabel(/General storage location/).fill('SECRET-FOLDER blue file')
  await page.getByLabel(/Last four characters/).fill('Z9')
  await saveButton(page, 'document').click()
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('Issued', { exact: true })).toHaveValue('2017-03')
  await expect(page.getByLabel(/Last four characters/)).toHaveValue('Z9')
  // A full identifier is refused, not truncated silently.
  await page.getByLabel('Notes').fill('password: fictional-secret')
  await saveButton(page, 'document').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Notes').fill('')

  // Renewal needs explicit confirmation and keeps the earlier issue.
  const renewal = page.getByRole('region', { name: 'Renewal history' })
  await renewal.getByText('Record a renewal or replacement').click()
  await renewal.getByLabel('New issue date').fill('2027-02-10')
  await renewal.getByLabel('New expiry date').fill('2037-02-09')
  await expect(renewal.getByRole('button', { name: 'Record renewal' })).toBeDisabled()
  await renewal.getByLabel('I have received the renewed document').check()
  await renewal.getByRole('button', { name: 'Record renewal' }).click()
  await expect(renewal.locator('table')).toContainText('2027-02-28')
  await page.reload()
  await expect(page.getByLabel('Expires', { exact: true })).toHaveValue('2037-02-09')
  await expect(page.getByRole('region', { name: 'Renewal history' }).locator('table')).toContainText('2017-03')

  // The Observatory reads the canonical date; Calendar shows only a generic label.
  await open(page, 'observatory?days=730')
  const year = String(new Date().getFullYear())
  await page.goto(route + '/observatory?days=730')
  await expect(page.getByRole('heading', { name: 'The Renewal Observatory' })).toBeVisible()
  await page.context().setOffline(false)
  await open(page, 'appointments/new')
  await page.getByLabel('Purpose').fill('SECRET-VISIT fictional consulate')
  await page.getByLabel('Date', { exact: true }).fill(year + '-12-20')
  await saveButton(page, 'appointment').click()
  await saved(page)
  await page.goto('./#/atlas/calendar/day?date=' + year + '-12-20')
  await expect(page.locator('body')).toContainText('Appointment')
  await expect(page.locator('body')).not.toContainText('SECRET-VISIT')
  await page.goto('./#/atlas/calendar/day?date=2037-02-09')
  await expect(page.locator('body')).toContainText('Document expiry')
  await expect(page.locator('body')).not.toContainText('Fictional passport')
})

test('Transition Desk, handbook, emergency sheet and printable documents keep private details out', async ({ page }, info) => {
  test.setTimeout(180000)
  await open(page, 'desk')
  const kit = page.locator('.la-kits li').filter({ hasText: 'Moving to another city' })
  await kit.getByRole('button', { name: 'Start now' }).click()
  await expect(page.getByRole('heading', { name: 'Moving to another city' })).toBeVisible()
  const first = page.locator('.la-checklist li').first()
  const text = (await first.locator('.la-check span').first().textContent())!
  await first.locator('.la-check input').click()
  await expect(first.locator('.la-check input')).toBeChecked()
  await expect(page.getByRole('status', { name: 'Progress' })).toContainText('1 of')
  await page.getByLabel('State of ' + text).selectOption('Done')
  const form = page.getByRole('form', { name: 'Links and reflections' })
  await form.getByLabel('Lessons for next time').fill('PRIVATE-LESSON fictional')
  await form.getByRole('button', { name: 'Save details' }).click()
  await page.reload()
  await expect(page.getByRole('status', { name: 'Progress' })).toContainText('1 of')
  await page.getByRole('link', { name: 'Print this checklist' }).click()
  const run = page.getByRole('article', { name: 'Checklist' })
  await expect(run).toContainText('☑ ' + text)
  await expect(run).not.toContainText('PRIVATE-LESSON')
  await page.screenshot({ path: art('print-transition-checklist', info), fullPage: true })

  // Handbook in Hindi, one private entry excluded by default.
  await open(page, 'handbook/new')
  await page.getByLabel('Title', { exact: true }).fill('गैस सिलेंडर की बुकिंग')
  await page.getByLabel('Guide', { exact: true }).fill('हर महीने की पहली तारीख को बुक करें।')
  await saveButton(page, 'entry').click()
  await saved(page)
  await open(page, 'handbook/new')
  await page.getByLabel('Title', { exact: true }).fill('PRIVATE-ENTRY fictional')
  await page.getByLabel(/Private \(left out/).check()
  await saveButton(page, 'entry').click()
  await saved(page)
  await page.goto(route + '/print/handbook')
  const hb = page.getByRole('article', { name: 'Steward’s Handbook' })
  await expect(hb).toContainText('हर महीने की पहली तारीख को बुक करें।')
  await expect(hb).not.toContainText('PRIVATE-ENTRY')
  await page.screenshot({ path: art('print-stewards-handbook', info), fullPage: true })
  await page.pdf({ path: info.outputPath('handbook.pdf'), format: 'A4' })

  // Household inventory leaves storage places out unless included.
  await open(page, 'household/new')
  await page.getByLabel('Possession', { exact: true }).fill('Fictional table fan')
  await page.getByLabel('How it came to you').selectOption('Gifted')
  await page.getByLabel('General location').fill('SECRET-SHELF')
  await saveButton(page, 'possession').click()
  await saved(page)
  await page.goto(route + '/print/inventory')
  const inv = page.getByRole('article', { name: 'Household inventory' })
  await expect(inv).toContainText('Fictional table fan')
  await expect(inv).not.toContainText('SECRET-SHELF')
  await page.getByLabel(/Include private details/).check()
  await expect(inv).toContainText('SECRET-SHELF')
  await page.screenshot({ path: art('print-household-inventory', info), fullPage: true })

  // Emergency sheet: a sensitive card prints nothing until each field is ticked.
  await open(page, 'emergency/new')
  await page.getByLabel('Reference', { exact: true }).fill('SENSITIVE-CARD family doctor')
  await page.getByLabel('Details').fill('Fictional clinic, ask for the duty doctor')
  await saveButton(page, 'reference').click()
  await saved(page)
  await page.goto(route + '/print/emergency')
  const sheet = page.getByRole('article', { name: 'Emergency reference sheet' })
  await expect(sheet).toContainText('may be unavailable')
  await expect(sheet).not.toContainText('SENSITIVE-CARD')
  await page.getByLabel(/SENSITIVE-CARD family doctor · title/).check()
  await expect(sheet).toContainText('SENSITIVE-CARD')
  await expect(sheet).not.toContainText('Fictional clinic')
  await page.screenshot({ path: art('print-emergency-sheet', info), fullPage: true })

  // Annual audit: no score, printable.
  await open(page, 'audits')
  await page.getByRole('button', { name: 'Start the review' }).click()
  await expect(page.getByRole('heading', { name: /Annual Life Audit/ })).toBeVisible()
  await expect(page.locator('body')).not.toContainText(/score/i)
  await page.getByRole('link', { name: 'Print this review' }).click()
  await expect(page.locator('.la-doc h1')).toContainText('Annual Life Audit')
  await page.screenshot({ path: art('print-annual-review', info), fullPage: true })
})

test('Data Studio document import persists, reviews duplicates and undoes', async ({ page }) => {
  test.setTimeout(120000)
  await open(page, 'documents/new')
  await page.getByLabel('Document name').fill('Fictional voter card')
  await saveButton(page, 'document').click()
  await saved(page)
  await page.goto('./#/settings/studio?dataset=adminDocuments')
  await page.getByText('Fields & allowed values').click()
  await expect(page.getByText(/never send real document numbers/).first()).toBeVisible()
  await page.getByLabel('Paste CSV').fill('name,category,issued,expires,location\nFictional voter card,Identity,,,\nFictional degree certificate,Academic,2022-06,,Steel cupboard\nFictional rent agreement,Housing,2025-04-01,2026-03-31,Blue folder')
  await page.getByRole('button', { name: 'Map columns' }).click()
  await page.getByRole('button', { name: 'Preview records' }).click()
  await expect(page.locator('text=Possible duplicate >> visible=true').first()).toBeVisible()
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: /Confirm import \(2\)/ }).click()
  await expect(page.getByText('Imported 2 records.', { exact: false })).toBeVisible()
  await open(page, 'documents')
  await page.reload()
  await expect(page.getByRole('link', { name: /Fictional degree certificate/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Fictional voter card/ })).toHaveCount(1)
  await page.getByRole('link', { name: /Fictional rent agreement/ }).click()
  await expect(page.getByLabel('Expires', { exact: true })).toHaveValue('2026-03-31')
  await page.goto('./#/settings/studio?dataset=adminDocuments')
  await page.getByRole('button', { name: 'Undo' }).first().click()
  await expect(page.getByText('Batch undone.')).toBeVisible()
  await open(page, 'documents')
  await page.reload()
  await expect(page.getByRole('link', { name: /Fictional degree certificate/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Fictional voter card/ })).toBeVisible()
})

test('demo isolation, Home and search privacy, and backup restore', async ({ page, browser }, info) => {
  test.setTimeout(150000)
  await onboard(page)
  await open(page, 'documents/new')
  await page.getByLabel('Document name').fill('Fictional Confidential Deed')
  await page.getByLabel(/General storage location/).fill('Fictional locker')
  await saveButton(page, 'document').click()
  await saved(page)
  await page.goto('./#/atlas')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Fictional Confidential Deed')
  await page.goto('./#/atlas/modules')
  await expect(page.getByRole('link', { name: /Life Admin/ }).first()).toBeVisible()
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog')
  if (await search.isVisible()) {
    await search.getByRole('combobox').or(search.getByRole('textbox')).first().fill('Confidential')
    await expect(search).not.toContainText('Fictional Confidential Deed')
    await page.keyboard.press('Escape')
  }

  await page.evaluate(() => localStorage.setItem('winter-arc-demo', '1'))
  await page.reload()
  await open(page, 'documents')
  await expect(page.locator('.la-demo')).toHaveText('Demo workspace')
  await expect(page.getByText('Fictional Confidential Deed')).toHaveCount(0)
  await page.evaluate(() => localStorage.removeItem('winter-arc-demo'))
  await page.reload()
  await open(page, 'documents')
  await expect(page.getByRole('link', { name: /Fictional Confidential Deed/ })).toBeVisible()

  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const path = info.outputPath('fictional-admin.zip')
  await (await downloading).saveAs(path)
  const manifest = JSON.parse(strFromU8(unzipSync(await readFile(path))['manifest.json']))
  expect(manifest.version).toBe(24)
  expect(manifest.data.adminDocuments.map((d: { name: string }) => d.name)).toEqual(['Fictional Confidential Deed'])
  const fresh = await browser.newContext({ baseURL: page.url().split('#')[0] })
  try {
    const other = await fresh.newPage()
    await onboard(other)
    await other.goto('./#/settings')
    await other.getByLabel('Import backup').setInputFiles(path)
    const review = other.getByRole('dialog')
    await review.getByText('Replace all records', { exact: false }).click()
    await review.getByRole('button', { name: 'Confirm replace' }).click()
    await expect(other.locator('.toast')).toContainText('Backup restored')
    await open(other, 'documents')
    await expect(other.getByRole('link', { name: /Fictional Confidential Deed/ })).toBeVisible()
  } finally {
    await fresh.close()
  }
})

/** A schema-valid fictional Life Admin archive written straight to IndexedDB. */
async function seed(page: Page, n: { inbox: number; documents: number; cases: number; possessions: number; service: number; memberships: number; runs: number }) {
  await open(page)
  return page.evaluate(async (n) => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => { req.onsuccess = () => ok(req.result); req.onerror = () => fail(req.error) })
    const at = '2025-01-01T09:00:00.000Z'
    const base = (id: string, i: number) => ({ id, created: at, updated: new Date(Date.parse(at) + i * 60000).toISOString(), history: [], archived: false })
    const pad = (x: number) => String(x).padStart(2, '0')
    const words = (...p: string[]) => [...new Set(p.join(' ').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length >= 2))]
    const year = new Date().getFullYear()
    const soon = (i: number) => (year + (i % 3)) + '-' + pad((i % 12) + 1) + '-' + pad((i % 28) + 1)
    const cats = ['Identity', 'Academic', 'Employment', 'Housing', 'Vehicle', 'Insurance reference', 'Certificate', 'Travel', 'Household', 'Other']
    const inbox = Array.from({ length: n.inbox }, (_, i) => ({ ...base('i' + i, i), title: 'Fictional errand ' + i, description: '', category: '', due: i % 4 === 0 ? soon(i) : '', deadline: i % 8 === 0 ? 'Hard deadline' : 'None', priority: 'Normal', status: i % 5 === 0 ? 'Done' : 'Open', followUp: '', checklist: [], completion: '', completed: '', refs: [], terms: words('Fictional errand ' + i) }))
    const documents = Array.from({ length: n.documents }, (_, i) => {
      const name = i % 6 === 0 ? 'प्रमाण पत्र ' + i : 'Fictional document ' + i
      const expires = i % 3 === 0 ? '' : soon(i)
      return { ...base('d' + i, i), name, category: cats[i % cats.length], customCategory: '', issuer: 'Fictional office', status: 'Active', issued: String(2010 + (i % 15)), expires, noExpiry: false, expiry: expires, location: 'Fictional folder', mask: '', renewal: '', caseIds: [], people: [], versions: [], notes: '', refs: [], terms: words(name, cats[i % cats.length]) }
    })
    const cs = ['Planned', 'Submitted', 'Waiting', 'Blocked', 'Resolved', 'Cancelled']
    const cases = Array.from({ length: n.cases }, (_, i) => ({ ...base('c' + i, i), title: 'Fictional case ' + i, category: 'Other', organization: 'Fictional office', opened: String(2015 + (i % 10)) + '-' + pad((i % 12) + 1), status: cs[i % cs.length], mask: '', documentIds: [], people: [], contact: '', expected: '', followUp: i % 7 === 0 ? soon(i) : '', updates: Array.from({ length: i % 5 }, (_, j) => ({ id: 'u' + i + '-' + j, date: '2024-0' + (j + 1) + '-10', note: 'Fictional update ' + j })), actions: [], outcome: '', closed: cs[i % cs.length] === 'Resolved' ? '2025-06-01' : '', lessons: '', refs: [], terms: words('Fictional case ' + i) }))
    const pc = ['Electronics', 'Appliance', 'Furniture', 'Tools', 'Bicycle', 'Kitchen', 'Books and media', 'Other']
    const acq = ['Purchased', 'Gifted', 'Inherited', 'Borrowed', 'Second-hand']
    const possessions = Array.from({ length: n.possessions }, (_, i) => {
      const next = i % 4 === 0 ? soon(i) : ''
      return { ...base('p' + i, i), name: 'Fictional possession ' + i, category: pc[i % pc.length], customCategory: '', brand: 'Fictional', model: 'M' + i, acquired: String(2012 + (i % 13)), acquisition: acq[i % acq.length], location: 'Fictional room', condition: '', status: 'In use', mask: '', people: [], events: [], schedules: next ? [{ id: 'sc' + i, title: 'Fictional servicing', everyMonths: 6, unit: '', last: '', next, active: true }] : [], due: next, transactions: [], notes: '', refs: [], terms: words('Fictional possession ' + i, pc[i % pc.length], 'Fictional', 'M' + i) }
    })
    const service = Array.from({ length: n.service }, (_, i) => ({ ...base('s' + i, i), title: 'Fictional service ' + i, possessionId: 'p' + (i % Math.max(n.possessions, 1)), kind: 'Maintenance', status: 'Done', date: String(2016 + (i % 9)) + '-' + pad((i % 12) + 1) + '-' + pad((i % 28) + 1), provider: '', outcome: '', nextRecommended: '', transactions: [], notes: '', refs: [] }))
    const memberships = Array.from({ length: n.memberships }, (_, i) => ({ ...base('m' + i, i), organization: 'Fictional club ' + i, kind: 'Membership', type: '', start: '2020', renewal: soon(i), cadence: 'Yearly', status: 'Active', ended: '', cancellation: '', location: '', mask: '', renewals: [], notes: '', refs: [] }))
    const runs = Array.from({ length: n.runs }, (_, i) => ({ ...base('r' + i, i), title: 'Fictional checklist ' + i, kind: 'Checklist', purpose: '', start: '', target: '', status: i % 3 ? 'Completed' : 'Active', completed: i % 3 ? '2025-0' + ((i % 9) + 1) + '-01' : '', sections: [{ id: 'rs' + i, title: 'Steps', items: Array.from({ length: 6 }, (_, j) => ({ id: 'ri' + i + '-' + j, text: 'Fictional step ' + j, explanation: '', materials: [], dependsOn: [], category: '', state: j < 3 ? 'Done' : 'Open', done: '', due: '', note: '', documentIds: [], caseIds: [] })) }], documentIds: [], caseIds: [], goalIds: [], completion: '', reflection: '', refs: [] }))
    const put = (store: string, rows: object[]) => new Promise<void>((ok, fail) => {
      const tx = db.transaction(store, 'readwrite')
      for (const r of rows) tx.objectStore(store).put(r)
      tx.oncomplete = () => ok(); tx.onerror = () => fail(tx.error)
    })
    const t0 = performance.now()
    await put('adminInbox', inbox); await put('adminDocuments', documents); await put('adminCases', cases); await put('adminPossessions', possessions)
    await put('adminService', service); await put('adminMemberships', memberships); await put('adminRuns', runs)
    db.close()
    return { seededMs: Math.round(performance.now() - t0), total: inbox.length + documents.length + cases.length + possessions.length + service.length + memberships.length + runs.length }
  }, n).then(async (r) => { await page.reload(); await expect(page.locator('.la-main h1, .la-compact-title').first()).toBeVisible(); return r })
}

test('Steward’s Office, Life Almanac and Compact on desktop and mobile, every room and print', async ({ page }, info) => {
  test.setTimeout(400000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(page.url() + ' ' + e.message))
  await seed(page, { inbox: 12, documents: 30, cases: 12, possessions: 20, service: 30, memberships: 6, runs: 4 })
  const shot = async (name: string, width: number) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(300)
    const wide = await page.evaluate((w) => [...document.querySelectorAll('.la *, .la-doc *')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.la-nav') && !e.closest('.la-table')).slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + (e.textContent ?? '').slice(0, 40)), width)
    expect(wide, name + ' overflows at ' + width).toEqual([])
    await page.screenshot({ fullPage: true, path: art(name + '-' + width, info) })
  }
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 860 })
    for (const [layout, cls] of [['The Steward’s Office', 'office'], ['The Life Almanac', 'almanac'], ['Compact', 'compact']]) {
      await open(page)
      await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption({ label: layout })
      await expect(page.locator('.la.la-dir-' + cls)).toBeVisible()
      await open(page)
      await expect(page.locator('[role=status]').filter({ hasText: 'Opening' })).toHaveCount(0)
      await shot(cls + '-home', width)
      await open(page, 'documents')
      await shot(cls + '-documents', width)
    }
    await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption({ label: 'The Steward’s Office' })
    for (const room of ['inbox', 'inbox/i1', 'documents/d1', 'observatory', 'cases', 'cases/c4', 'appointments', 'household', 'household/p0', 'service', 'warranties', 'housing', 'memberships', 'memberships/m1', 'desk', 'runs/r0', 'checklists', 'handbook', 'emergency', 'audits', 'machine', 'wrapped', 'search?q=fictional', 'documents/new', 'household/new']) {
      await open(page, room).catch((e) => { throw Error(room + ': ' + errors.join(' | ') + ' ' + String(e).slice(0, 200)) })
      await expect(page.locator('[role=alert]')).toHaveCount(0)
      await shot(room.replace(/[/?=,]/g, '-'), width)
    }
  }
  await page.setViewportSize({ width: 1280, height: 860 })
  for (const doc of ['inventory', 'handbook', 'emergency', 'run/r0', 'wrapped?year=2025']) {
    await page.goto(route + '/print/' + doc)
    await expect(page.locator('.la-doc h1')).toBeVisible()
    await shot('print-' + doc.split('?')[0].replace('/', '-'), 1280)
  }
  expect(errors).toEqual([])
})

test('20,000-record fictional archive stays responsive', async ({ page }) => {
  test.setTimeout(600000)
  const out: Record<string, number> = {}
  Object.assign(out, await seed(page, { inbox: 2000, documents: 5000, cases: 2000, possessions: 5000, service: 4000, memberships: 1000, runs: 1000 }))
  const time = async (label: string, run: () => Promise<unknown>) => { const t = Date.now(); await run(); out[label] = Date.now() - t }
  await time('officeMs', async () => { await page.reload(); await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible(); await expect(page.locator('.la-attention li').first()).toBeVisible() })
  await time('documentsMs', async () => { await open(page, 'documents'); await expect(page.locator('.la-list li')).toHaveCount(30) })
  await time('documentSearchMs', async () => { await page.getByLabel('Search The Document Archive').fill('document 4321'); await expect(page.locator('.la-list li')).toHaveCount(1) })
  await time('unicodeSearchMs', async () => { await page.getByLabel('Search The Document Archive').fill('प्रमाण'); await expect(page.locator('.la-list li')).toHaveCount(30) })
  await time('inventoryMs', async () => { await open(page, 'household'); await expect(page.locator('.la-list li')).toHaveCount(30) })
  await time('inventoryPageMs', async () => { await page.getByRole('button', { name: 'More' }).click(); await expect(page.locator('.la-list li')).toHaveCount(30) })
  await time('possessionStoryMs', async () => { await open(page, 'household/p0'); await expect(page.getByRole('region', { name: 'Maintenance and repairs' })).toBeVisible() })
  await time('renewalsMs', async () => { await open(page, 'observatory?days=730'); await expect(page.locator('.la-renewals li').first()).toBeVisible() })
  await time('caseHistoryMs', async () => { await open(page, 'cases/c4'); await expect(page.getByRole('region', { name: 'Case timeline' })).toContainText('Fictional update 3') })
  await time('checklistMs', async () => {
    await open(page, 'desk')
    await page.locator('.la-kits li').filter({ hasText: 'Moving to another city' }).getByRole('button', { name: 'Start now' }).click()
    await expect(page.getByRole('heading', { name: 'Moving to another city' })).toBeVisible()
  })
  await time('machineMs', async () => { await open(page, 'machine'); await expect(page.getByRole('heading', { name: 'Administrative Time Machine' })).toBeVisible() })
  await time('wrappedMs', async () => { await open(page, 'wrapped'); await expect(page.getByRole('heading', { name: /The practical year of/ })).toBeVisible() })
  await time('inventoryPrintMs', async () => { await page.goto(route + '/print/inventory'); await expect(page.locator('.la-doc h3').first()).toBeVisible() })
  await time('captureMs', async () => {
    await open(page)
    const capture = page.getByRole('form', { name: 'Quick capture' })
    await capture.getByLabel('What needs doing').fill('Benchmark errand')
    await capture.getByRole('button', { name: 'Capture' }).click()
    await expect(capture.getByRole('status')).toContainText('Captured')
  })
  await time('importMs', async () => {
    await page.goto('./#/settings/studio?dataset=adminPossessions')
    await page.getByLabel('Paste CSV').fill('name,category,acquired\n' + Array.from({ length: 500 }, (_, i) => 'Fictional import ' + i + ',Tools,20' + String(10 + (i % 15))).join('\n'))
    await page.getByRole('button', { name: 'Map columns' }).click()
    await page.getByRole('button', { name: 'Preview records' }).click()
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: /Confirm import \(500\)/ }).click()
    await expect(page.getByText('Imported 500 records.', { exact: false })).toBeVisible()
  })
  await time('homeMs', async () => { await page.goto('./#/atlas'); await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible() })
  console.log('ADMIN_BENCHMARK ' + JSON.stringify(out))
})
