import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'

// Every figure, name and statement in this file is fictional.
test.use({ actionTimeout: 15000 })
const route = './#/atlas/money'
async function open(page: Page, path = '') {
  await page.goto(route + (path ? '/' + path : ''))
  await expect(page.locator('.mo-main h1').first()).toBeVisible()
}
const capture = (page: Page) => page.getByRole('form', { name: 'Quick financial capture' })

async function addAccount(page: Page, name: string, kind: string, opening: string, asOf: string) {
  await open(page, 'accounts/new')
  await page.getByLabel('Account name').fill(name)
  await page.getByRole('combobox', { name: 'Kind', exact: true }).selectOption(kind)
  if (opening) {
    await page.getByLabel(/^(Balance|Amount owed)$/).fill(opening)
    await page.getByLabel('As of').fill(asOf)
  }
  await page.getByRole('button', { name: 'Add account' }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
}

test('offline journey: accounts, capture, card payment, discreet mode, import and undo', async ({ page }) => {
  test.setTimeout(120000)
  await open(page)
  await expect(page.getByRole('heading', { name: 'The Treasury' })).toBeVisible()
  // Missing data is not shown as zero.
  await expect(page.getByText('No financial records yet.', { exact: false })).toBeVisible()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await offlineReady(page)
  await page.context().setOffline(true)

  await addAccount(page, 'Fictional Savings', 'Savings account', '1,00,000', '2026-11-01')
  await addAccount(page, 'Fictional Card', 'Credit card', '5000', '2026-11-01')
  // Card numbers are refused beyond a short suffix.
  await open(page, 'accounts/new')
  await expect(page.getByLabel('Last four characters (optional)')).toHaveAttribute('maxlength', '4')

  await open(page)
  const form = capture(page)
  await form.getByLabel('Amount').fill('450')
  await form.getByLabel('Merchant or purpose').fill('Fictional Café')
  await form.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Fictional Savings · INR' })
  await form.getByLabel('Date').fill('2026-12-05')
  await form.getByRole('button', { name: 'Record' }).click()
  await expect(form.getByRole('status')).toHaveText('Expense recorded.')

  // Paying the card bill is a transfer: neither income nor spending.
  await open(page, 'ledger/new')
  await page.getByRole('combobox', { name: 'Type', exact: true }).selectOption('Transfer')
  await page.getByLabel('Effective date').fill('2026-12-10')
  await page.getByRole('combobox', { name: 'From', exact: true }).selectOption({ label: 'Fictional Savings · INR' })
  await page.getByRole('combobox', { name: 'To', exact: true }).selectOption({ label: 'Fictional Card · INR' })
  await page.getByLabel('Amount', { exact: true }).fill('5,000')
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByText('Postings', { exact: false }).first()).toBeVisible()

  await open(page)
  const stats = page.locator('.mo-stats')
  await expect(stats.locator('.mo-stat').filter({ hasText: 'Net worth' })).toContainText('94,550')
  await expect(stats.locator('.mo-stat').filter({ hasText: 'Recorded liabilities' })).toContainText('0')
  const month = page.locator('.mo-card').filter({ hasText: 'This month' })
  await expect(month.locator('.mo-stat').filter({ hasText: 'Expenses' })).toContainText('450')
  await expect(month.locator('.mo-stat').filter({ hasText: 'Income' })).toContainText('₹0.00')
  // With no income there is no savings rate to report, rather than a misleading 0% or 100%.
  await expect(month.locator('.mo-stat').filter({ hasText: 'Savings rate' })).toContainText('Not recorded')

  // Discreet mode hides figures on screen (presentation only, not security).
  await page.getByRole('button', { name: 'Discreet mode' }).click()
  await expect(page.locator('.mo-main')).not.toContainText('94,550')
  await expect(page.locator('.mo-main')).toContainText('••••')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Show amounts' })).toBeVisible()
  await page.getByRole('button', { name: 'Show amounts' }).click()
  await expect(page.locator('.mo-main')).toContainText('94,550')

  // Bank statement import with debit/credit columns, Indian grouping and running balance.
  await open(page, 'import')
  await page.getByRole('combobox', { name: 'Statement account', exact: true }).selectOption({ label: 'Fictional Savings · INR' })
  await page.getByText('Or paste the statement text').click()
  await page.getByLabel('Statement text').fill('Date,Narration,Withdrawal,Deposit,Balance\n11/12/2026,FICTIONAL GROCER,"1,200.00",,"93,350.00"\n12/12/2026,FICTIONAL REFUND,,200.00,"93,550.00"\n')
  await page.getByRole('combobox', { name: 'Date', exact: true }).selectOption('Date')
  await page.getByRole('combobox', { name: 'Description', exact: true }).selectOption('Narration')
  await page.getByRole('combobox', { name: 'Debit (money out)', exact: true }).selectOption('Withdrawal')
  await page.getByRole('combobox', { name: 'Credit (money in)', exact: true }).selectOption('Deposit')
  await page.getByRole('combobox', { name: 'Running balance (optional)', exact: true }).selectOption('Balance')
  await expect(page.locator('.mo-stat').filter({ hasText: 'Rows read' })).toContainText('2')
  await expect(page.getByText('Running balance checks out', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Preview import' }).click()
  await page.getByRole('button', { name: 'Import 2 transactions into Fictional Savings' }).click()
  await expect(page.getByRole('status').filter({ hasText: '2 transactions added' })).toBeVisible()
  await open(page, 'ledger')
  await expect(page.getByRole('link', { name: 'FICTIONAL GROCER' })).toBeVisible()
  // Re-importing the same statement flags duplicates instead of adding them again.
  await open(page, 'import')
  await page.getByRole('combobox', { name: 'Statement account', exact: true }).selectOption({ label: 'Fictional Savings · INR' })
  await page.getByText('Or paste the statement text').click()
  await page.getByLabel('Statement text').fill('Date,Narration,Withdrawal,Deposit\n11/12/2026,FICTIONAL GROCER,"1,200.00",\n')
  await page.getByRole('combobox', { name: 'Date', exact: true }).selectOption('Date')
  await page.getByRole('combobox', { name: 'Debit (money out)', exact: true }).selectOption('Withdrawal')
  await page.getByRole('combobox', { name: 'Credit (money in)', exact: true }).selectOption('Deposit')
  await page.getByRole('button', { name: 'Preview import' }).click()
  await expect(page.getByText('1 possible duplicates', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Import 0 transactions/ })).toBeDisabled()
  // Undo the earlier batch from the import journal.
  await page.getByRole('button', { name: 'Undo' }).first().click()
  await expect(page.getByRole('status').filter({ hasText: 'Import undone.' })).toBeVisible()
  await open(page, 'ledger')
  await expect(page.getByRole('link', { name: 'Fictional Café' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'FICTIONAL GROCER' })).toHaveCount(0)

  // Correction, reversal and void safeguards.
  await page.getByRole('link', { name: 'Fictional Café' }).click()
  await page.getByRole('button', { name: 'Correct' }).click()
  await page.getByLabel('Merchant or payee').fill('Fictional Café (corrected)')
  await page.getByRole('button', { name: 'Save correction' }).click()
  await expect(page.getByText('Correction history (1)')).toBeVisible()
  await page.getByRole('button', { name: 'Void' }).click()
  await expect(page.getByRole('button', { name: 'Restore' })).toBeVisible()
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByRole('button', { name: 'Void' })).toBeVisible()

  await open(page, 'settings')
  await page.getByRole('button', { name: 'Verify totals' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Verified' })).toBeVisible()

  await page.context().setOffline(false)
  await page.reload()
  await open(page)
  await expect(page.locator('.mo-stat').filter({ hasText: 'Net worth' })).toContainText('94,550')

  // Atlas Home and search never show amounts.
  await page.goto('./#/atlas')
  await expect(page.locator('body')).not.toContainText('94,550')
  await expect(page.locator('body')).not.toContainText('₹')
})

async function onboard(page: Page) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill('Fictional money arc')
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}

test('demo workspace is isolated and backups restore MoneyOS records', async ({ page, browser }, info) => {
  test.setTimeout(120000)
  await onboard(page)
  await addAccount(page, 'Fictional Reserve', 'Savings account', '42,000', '2026-10-01')
  await page.evaluate(() => localStorage.setItem('winter-arc-demo', '1'))
  await page.reload()
  await open(page)
  await expect(page.locator('.mo-demo')).toHaveText('Demo workspace')
  await expect(page.getByText('No financial records yet.', { exact: false })).toBeVisible()
  await page.evaluate(() => localStorage.removeItem('winter-arc-demo'))
  await page.reload()
  await open(page)
  await expect(page.locator('.mo-stat').filter({ hasText: 'Net worth' })).toContainText('42,000')

  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const path = info.outputPath('fictional-money.zip')
  await (await downloading).saveAs(path)
  const files = unzipSync(await readFile(path))
  expect(JSON.parse(strFromU8(files['manifest.json'])).version).toBe(24)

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
    await open(other)
    await expect(other.locator('.mo-stat').filter({ hasText: 'Net worth' })).toContainText('42,000')
    await open(other, 'settings')
    await other.getByRole('button', { name: 'Verify totals' }).click()
    await expect(other.getByRole('status').filter({ hasText: 'Verified' })).toBeVisible()
  } finally {
    await fresh.close()
  }
})

/** Writes a fictional ledger straight to IndexedDB, then asks MoneyOS to rebuild its derived totals. */
async function seed(page: Page, extra = 0) {
  await addAccount(page, 'Fictional Salary Account', 'Savings account', '2,50,000', '2025-01-01')
  const seeded = await page.evaluate(async (extra) => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => { req.onsuccess = () => ok(req.result); req.onerror = () => fail(req.error) })
    const read = <T,>(store: string) => new Promise<T[]>((ok) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result as T[]) })
    const bank = (await read<{ id: string; name: string }>('moneyAccounts')).find((a) => a.name === 'Fictional Salary Account')!.id
    const at = '2025-01-01T09:00:00.000Z', st = { created: at, updated: at }
    const account = (id: string, name: string, kind: string, more = {}) => ({ ...st, id, name, kind, currency: 'INR', archived: false, reconciliations: [], ...more })
    const accounts = [account('a-card', 'Fictional Rewards Card', 'Credit card', { mask: '4321', creditLimit: 20000000 }), account('a-mf', 'Fictional Mutual Funds', 'Mutual funds'), account('a-epf', 'Fictional EPF', 'Retirement (EPF, PPF, NPS)'), account('a-loan', 'Fictional Education Loan', 'Loan', { interestRate: '9.5' }), account('a-cash', 'Wallet cash', 'Cash')]
    let n = 0
    const tx: object[] = []
    const today = new Date().toISOString().slice(0, 10)
    const add = (date: string, type: string, payee: string, legs: [string, number][], more: Record<string, unknown> = {}) => {
      if (date > today) return ''
      const id = 't' + String(n++).padStart(6, '0')
      const postings = legs.map(([target, amount], i) => ({ id: 'p' + i, ...(target.startsWith('cat-') ? { categoryId: target } : { accountId: target }), amount, currency: 'INR', ...(more.holding && !target.startsWith('cat-') && amount > 0 && target === 'a-mf' ? { holdingId: more.holding, units: more.units } : {}) }))
      const accts = [...new Set(postings.flatMap((p) => ('accountId' in p ? [p.accountId as string] : [])))]
      const tags = (more.tags as string[]) ?? []
      tx.push({ ...st, id, date, type, status: 'Posted', payee, tags, postings, receipts: [], refs: [], revision: 0, history: [], accounts: accts, categories: [...new Set(postings.flatMap((p) => ('categoryId' in p ? [p.categoryId as string] : [])))], holdings: [...new Set(postings.flatMap((p) => ('holdingId' in p ? [p.holdingId as string] : [])))], accountDays: accts.map((a) => a + '|' + date + '|' + id), terms: [...new Set([payee, ...tags].join(' ').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2))].slice(0, 40) })
      return id
    }
    add('2025-01-01', 'Opening balance', 'Opening balance', [['a-loan', -60000000], ['cat-opening', 60000000]])
    let first = ''
    for (let m = 0; m < 24; m++) {
      const y = 2025 + Math.floor(m / 12), mo = String((m % 12) + 1).padStart(2, '0'), d = (day: number) => y + '-' + mo + '-' + String(day).padStart(2, '0')
      const salary = add(d(1), 'Income', 'Fictional Employer salary', [[bank, 9800000], ['a-epf', 720000], ['cat-salary', -12000000], ['cat-tax', 1480000]], { tags: ['salary'] })
      if (!m) first = salary
      add(d(3), 'Expense', 'Fictional landlord rent', [[bank, -2500000], ['cat-rent', 2500000]])
      add(d(5), 'Investment purchase', 'Fictional index fund SIP', [[bank, -1500000], ['a-mf', 1500000]], { holding: 'h-index', units: (100 + m).toFixed(3) })
      add(d(7), 'Loan repayment', 'Fictional education loan EMI', [[bank, -1200000], ['a-loan', 780000], ['cat-interest-paid', 420000]])
      add(d(9), 'Expense', 'Fictional Grocer', [[bank, -620000 - m * 1000], ['cat-groceries', 620000 + m * 1000]])
      add(d(12), 'Expense', 'Fictional train pass', [['a-card', -180000], ['cat-transport', 180000]])
      add(d(14), 'Expense', 'Fictional bookshop', [['a-card', -90000], ['cat-books', 90000]], { tags: ['reading'] })
      add(d(16), 'Expense', 'Monthly family support', [[bank, -1000000], ['cat-family', 1000000]])
      add(d(20), 'Transfer', 'Card bill payment', [[bank, -270000], ['a-card', 270000]])
      add(d(22), 'Expense', 'Fictional dinner out', [['a-card', -150000], ['cat-food', 150000]])
      if (m % 6 === 5) add(d(25), 'Expense', 'Fictional trek to the hills', [[bank, -2400000], ['cat-travel', 2400000]], { tags: ['travel'] })
    }
    // Bulk history for the benchmark: one transaction per entry, spread across ten years.
    if (extra) add('2015-01-01', 'Opening balance', 'Opening balance', [['a-cash', 2000000000], ['cat-opening', -2000000000]])
    for (let i = 0; i < extra; i++) {
      const day = new Date(Date.UTC(2015, 0, 1) + (i % 3650) * 86400000).toISOString().slice(0, 10)
      add(day, 'Expense', 'Fictional kirana k' + i, [['a-cash', -(1000 + (i % 500) * 10)], [['cat-groceries', 'cat-food', 'cat-transport', 'cat-misc'][i % 4], 1000 + (i % 500) * 10]])
    }
    const stores = ['moneyAccounts', 'moneyTransactions', 'moneyHoldings', 'moneyValuations', 'moneyGoals', 'moneyBudgets', 'moneyCompensation', 'moneyJournal', 'moneyRecurring', 'moneyPolicies']
    const t = db.transaction(stores, 'readwrite')
    const done = new Promise<void>((ok, fail) => { t.oncomplete = () => ok(); t.onabort = () => fail(t.error) })
    for (const a of accounts) t.objectStore('moneyAccounts').put(a)
    for (const row of tx) t.objectStore('moneyTransactions').put(row)
    t.objectStore('moneyHoldings').put({ ...st, id: 'h-index', accountId: 'a-mf', name: 'Fictional Nifty Index Fund', kind: 'Mutual fund / SIP', unit: 'units', archived: false })
    t.objectStore('moneyValuations').put({ ...st, id: 'v1', date: '2026-12-01', accountId: 'a-mf', holdingId: 'h-index', value: 39500000, currency: 'INR', price: '13.5', source: 'Fictional fund statement' })
    t.objectStore('moneyGoals').put({ ...st, id: 'g1', title: 'Emergency fund', template: 'Emergency fund', target: 60000000, currency: 'INR', priority: 1, status: 'Active', accountIds: [bank], allocations: [{ id: 'al1', date: '2026-06-01', accountId: bank, amount: 30000000 }] })
    t.objectStore('moneyGoals').put({ ...st, id: 'g2', title: 'Parents’ anniversary trip', template: 'Family support', target: 15000000, currency: 'INR', targetDate: '2027-11-01', priority: 2, status: 'Active', accountIds: [], allocations: [] })
    t.objectStore('moneyBudgets').put({ ...st, id: 'b1', period: '2026-12', currency: 'INR', lines: [{ categoryId: 'cat-groceries', planned: 700000, rollover: false }, { categoryId: 'cat-food', planned: 200000, rollover: false }, { categoryId: 'cat-rent', planned: 2500000, rollover: false }] })
    t.objectStore('moneyCompensation').put({ ...st, id: 'c1', employer: 'Fictional Systems Pvt Ltd', role: 'Graduate engineer', status: 'Current', effective: '2025-01-01', currency: 'INR', ctc: 160000000, components: [{ id: 'k1', label: 'Basic', kind: 'Fixed pay', annual: 72000000 }, { id: 'k2', label: 'HRA and allowances', kind: 'Fixed pay', annual: 72000000 }, { id: 'k3', label: 'Employer PF', kind: 'Employer contribution', annual: 8640000 }, { id: 'k4', label: 'Performance bonus', kind: 'Variable pay', annual: 7360000 }] })
    t.objectStore('moneyJournal').put({ ...st, id: 'j1', kind: 'First salary', date: '2025-01-01', title: 'My first salary', body: 'Fictional keepsake: bought sweets for the family.', transactionId: first })
    t.objectStore('moneyRecurring').put({ ...st, id: 'r1', title: 'Fictional music subscription', kind: 'Subscription', direction: 'Outgoing', amount: 11900, currency: 'INR', accountId: 'a-card', categoryId: 'cat-subscriptions', cadence: 'Monthly', start: '2026-01-28', active: true, skipped: [] })
    t.objectStore('moneyPolicies').put({ ...st, id: 'pol1', kind: 'Health', insurer: 'Fictional Health Insurer', label: 'Family floater', cover: 50000000, premium: 1800000, currency: 'INR', frequency: 'Yearly', renewal: '2027-03-01', nominee: 'Recorded', active: true })
    await done
    db.close()
    return tx.length
  }, extra)
  // Raw IndexedDB writes bypass Dexie's in-memory query cache, so start a fresh page.
  await page.reload()
  await open(page, 'settings')
  const started = Date.now()
  await page.getByRole('button', { name: 'Rebuild derived totals' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Derived totals rebuilt' })).toBeVisible({ timeout: 120000 })
  return { count: seeded + 1, rebuildMs: Date.now() - started }
}

test('Treasury, Wealth Garden and Compact directions on desktop and mobile', async ({ page }, info) => {
  test.setTimeout(240000)
  await seed(page)
  await open(page, 'settings')
  await page.getByRole('button', { name: 'Verify totals' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Verified' })).toBeVisible()
  const shot = async (name: string, width: number) => {
    await page.evaluate(() => document.fonts.ready)
    const wide = await page.evaluate((w) => [...document.querySelectorAll('.mo *')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.mo-nav, .mo-table, .mo-scroll')).slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + (e.textContent ?? '').slice(0, 40)), width)
    expect(wide, name).toEqual([])
    await page.screenshot({ fullPage: true, path: process.env.MONEY_ART ? 'docs/atlas/money/' + name + '-' + width + '.png' : info.outputPath(name + '-' + width + '.png') })
  }
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 860 })
    for (const layout of ['Treasury', 'Garden', 'Compact']) {
      await open(page)
      await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption(layout)
      await expect(page.locator('.mo.mo-' + layout)).toBeVisible()
      for (const room of ['', 'wealth']) {
        await open(page, room)
        await shot(layout.toLowerCase() + '-' + (room || 'home'), width)
      }
    }
    await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption('Treasury')
    for (const room of ['ledger', 'accounts', 'plans', 'goals', 'salary', 'machine', 'reports', 'planner', 'tax', 'journal', 'import', 'settings']) {
      await open(page, room)
      await expect(page.locator('[role=alert]')).toHaveCount(0)
      await shot(room, width)
    }
  }
  await open(page)
  await expect(page.locator('.mo-stat').filter({ hasText: 'Recorded liabilities' })).not.toContainText('Not recorded')
  // The Chronicle prints without amounts or private writing unless explicitly included.
  await page.goto(route + '/print?kind=chronicle&year=2025')
  await expect(page.getByRole('heading', { name: '2025' })).toBeVisible()
  await expect(page.locator('.mo-chronicle')).toContainText('Amount withheld')
  await expect(page.locator('.mo-chronicle')).not.toContainText('bought sweets')
  await page.getByLabel('Include amounts').check()
  await page.getByLabel('Include private writing').check()
  await expect(page.locator('.mo-chronicle')).toContainText('bought sweets')
  await expect(page.locator('.mo-chronicle')).not.toContainText('Amount withheld')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.mo-print-controls')).toBeHidden()
  await page.pdf({ path: info.outputPath('chronicle.pdf'), format: 'A4', printBackground: true })
  await page.emulateMedia({ media: 'screen' })
})

test('50,000-transaction fictional ledger stays responsive', async ({ page }) => {
  test.setTimeout(600000)
  const out: Record<string, number> = {}
  const { count, rebuildMs } = await seed(page, 50000)
  out.transactions = count
  out.rebuildMs = rebuildMs
  const time = async (label: string, run: () => Promise<unknown>) => { const t = Date.now(); await run(); out[label] = Date.now() - t }
  await time('verifyMs', async () => {
    await page.getByRole('button', { name: 'Verify totals' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Verified' })).toBeVisible({ timeout: 120000 })
  })
  await time('treasuryMs', async () => { await page.goto(route); await page.reload(); await expect(page.locator('.mo-stat').filter({ hasText: 'Net worth' }).first()).toContainText('₹') })
  await time('ledgerMs', async () => { await open(page, 'ledger'); await expect(page.locator('.mo-table tbody tr')).toHaveCount(50) })
  await time('olderPageMs', async () => { await page.getByRole('button', { name: 'Older' }).click(); await expect(page.getByText('Page 2')).toBeVisible(); await expect(page.locator('.mo-table tbody tr')).toHaveCount(50) })
  await time('searchMs', async () => { await page.getByLabel('Search').fill('k49999'); await expect(page.getByRole('link', { name: 'Fictional kirana k49999' })).toBeVisible(); await expect(page.locator('.mo-table tbody tr')).toHaveCount(1) })
  await time('broadSearchMs', async () => { await page.getByLabel('Search').fill('kirana'); await expect(page.locator('.mo-table tbody tr')).toHaveCount(50) })
  await time('accountFilterMs', async () => { await page.getByLabel('Search').fill(''); await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Wallet cash' }); await expect(page.locator('.mo-table tbody tr')).toHaveCount(50) })
  await time('reportsMs', async () => { await open(page, 'reports'); await expect(page.locator('.mo-main .mo-stat').first()).toBeVisible() })
  await time('timeMachineMs', async () => { await open(page, 'machine'); await expect(page.getByRole('table', { name: 'Assets' })).toBeVisible() })
  await time('wealthMs', async () => { await open(page, 'wealth'); await expect(page.getByText('Fictional Nifty Index Fund').first()).toBeVisible() })
  await time('createMs', async () => {
    await open(page)
    const form = capture(page)
    await form.getByLabel('Amount').fill('321')
    await form.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Wallet cash · INR' })
    await form.getByRole('button', { name: 'Record' }).click()
    await expect(form.getByRole('status')).toHaveText('Expense recorded.')
  })
  const rows = Array.from({ length: 500 }, (_, i) => `${String((i % 28) + 1).padStart(2, '0')}/11/2026,FICTIONAL STATEMENT ROW ${i},${100 + i}.00,`)
  await time('import500Ms', async () => {
    await open(page, 'import')
    await page.getByRole('combobox', { name: 'Statement account', exact: true }).selectOption({ label: 'Wallet cash · INR' })
    await page.getByText('Or paste the statement text').click()
    await page.getByLabel('Statement text').fill('Date,Narration,Debit,Credit\n' + rows.join('\n'))
    await page.getByRole('combobox', { name: 'Date', exact: true }).selectOption('Date')
    await page.getByRole('combobox', { name: 'Description', exact: true }).selectOption('Narration')
    await page.getByRole('combobox', { name: 'Debit (money out)', exact: true }).selectOption('Debit')
    await page.getByRole('combobox', { name: 'Credit (money in)', exact: true }).selectOption('Credit')
    await page.getByRole('button', { name: 'Preview import' }).click()
    await page.getByRole('button', { name: 'Import 500 transactions into Wallet cash' }).click()
    await expect(page.getByRole('status').filter({ hasText: '500 transactions added' })).toBeVisible({ timeout: 120000 })
  })
  await time('homeMs', async () => { await page.goto('./#/atlas'); await page.reload(); await expect(page.locator('main h1, main h2').first()).toBeVisible() })
  console.log('MONEY_BENCHMARK ' + JSON.stringify(out))
})
