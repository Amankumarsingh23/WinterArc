import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

// Phase 6A: the Universal Day Machine, exercised through real navigation on a fictional workspace.
const D = '2031-05-14'
const day = (date: string, extra = '') => './#/atlas/calendar/day?date=' + date + extra
test.use({ actionTimeout: 10000 })

async function seed(page: Page) {
  await page.evaluate(async (D) => {
    const canvas = document.createElement('canvas')
    canvas.width = 360
    canvas.height = 240
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#6f8a7a'
    ctx.fillRect(0, 0, 360, 240)
    ctx.fillStyle = '#efe6d4'
    ctx.beginPath()
    ctx.arc(250, 80, 40, 0, Math.PI * 2)
    ctx.fill()
    const blob = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/jpeg'))
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const open = indexedDB.open('WinterArc')
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const stores = ['arcs', 'books', 'reading', 'media', 'watch', 'problems', 'attempts', 'dsa', 'learning', 'skills', 'memories', 'pictures', 'vitalityEntries', 'weight', 'brainEntries', 'dreams', 'moneyTransactions', 'moneyCategories', 'moneyAccounts', 'journal']
    const tx = db.transaction(stores, 'readwrite')
    const put = (store: string, row: Record<string, unknown>) => tx.objectStore(store).put(row)
    const stamp = (id: string, created = D + 'T03:00:00.000Z') => ({ id, created, updated: created })
    put('arcs', { ...stamp('arc'), name: 'Fictional Spring Arc', start: '2031-05-01', archived: false, state: 'Active', milestones: [] })
    put('books', { ...stamp('book'), title: 'Fictional Systems Book', author: 'A. Author', category: 'Technical', total: 600, starting: 0, current: 148, start: '2031-05-01', status: 'Reading' })
    put('reading', { ...stamp('session'), date: D, bookId: 'book', from: 100, to: 148, pages: 48, chapters: [], minutes: 60 })
    put('reading', { ...stamp('later-session'), date: '2031-05-16', bookId: 'book', from: 148, to: 160, pages: 12, chapters: [] })
    put('media', { ...stamp('video'), title: 'Fictional Lecture', type: 'YouTube Video', status: 'Completed' })
    put('watch', { ...stamp('view'), date: D, mediaId: 'video', minutes: 25, outcome: 'completed' })
    put('problems', { ...stamp('problem'), title: 'Fictional Two Sum', platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [], favourite: false, identity: 'leetcode:fictional' })
    put('attempts', { ...stamp('attempt'), problemId: 'problem', date: D, outcome: 'Solved', source: 'Manual', submission: 'fictional-attempt' })
    put('dsa', { ...stamp('legacy'), arcId: 'arc', date: D, mode: 'Quick', count: 3 })
    put('skills', { ...stamp('concept'), arcId: 'arc', domainId: 'domain', name: 'Fictional Graphs', status: 'Learning', description: '', notes: '', evidence: '', prerequisites: [], books: [], chapters: [], sessions: [], resource: '' })
    put('learning', { ...stamp('study'), arcId: 'arc', skillId: 'concept', date: D, kind: 'session', status: 'Learning', conceptIds: ['concept'], minutes: 40 })
    put('memories', { ...stamp('photo'), galleryArcId: 'arc', kind: 'gallery', date: D, caption: 'Fictional campus evening', location: '', tags: [], bytes: blob.size * 2 })
    put('memories', { ...stamp('hidden'), galleryArcId: 'arc', kind: 'gallery', date: D, caption: 'PRIVATE hidden photograph', location: '', tags: [], bytes: blob.size * 2, hidden: true })
    for (const id of ['photo', 'hidden']) put('pictures', { id: 'memory/' + id, image: blob, thumbnail: blob })
    put('vitalityEntries', { ...stamp('sleep'), kind: 'sleep', date: D, start: '2031-05-13T17:30:00.000Z', end: '2031-05-14T01:00:00.000Z', zone: 'Asia/Kolkata', nap: false, quality: 4 })
    put('weight', { ...stamp('weight'), date: D, kg: 71.5 })
    put('journal', { ...stamp('journal'), arcId: 'arc', date: D, mood: 'Calm', notes: 'PRIVATE journal body' })
    put('brainEntries', { ...stamp('note', D + 'T04:00:00.000Z'), kind: 'Note', title: 'Fictional negotiation note', body: 'PRIVATE body', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false })
    put('dreams', { ...stamp('target'), title: 'Fictional dream target', target: D, category: 'Adventure', status: 'Planned', why: '', description: '', actual: '', reflection: '', tags: '', currency: 'INR', steps: '', links: '', selected: false, small: false, loved: false, first: false, wish: false, refs: [], history: [] })
    put('moneyAccounts', { ...stamp('bank'), name: 'PRIVATE bank', kind: 'Savings account', currency: 'INR', archived: false, notes: '', reconciliations: [] })
    put('moneyCategories', { ...stamp('cat-groceries'), name: 'Groceries', kind: 'expense', archived: false })
    put('moneyTransactions', { ...stamp('spend'), date: D, type: 'Expense', status: 'Posted', payee: 'PRIVATE grocer', tags: [], receipts: [], refs: [], notes: '', revision: 0, history: [], postings: [{ id: 'a', accountId: 'bank', amount: -54321, currency: 'INR' }, { id: 'b', categoryId: 'cat-groceries', amount: 54321, currency: 'INR' }], accounts: ['bank'], categories: ['cat-groceries'], holdings: [], accountDays: ['bank|' + D + '|spend'], terms: ['private', 'grocer'] })
    // A large day: many sessions to exercise pagination and rendering.
    for (let i = 0; i < 60; i++) put('reading', { ...stamp('bulk-' + i), date: '2031-05-15', bookId: 'book', from: i, to: i + 1, pages: 1, chapters: [] })
    for (let i = 0; i < 40; i++) put('watch', { ...stamp('bulk-watch-' + i), date: '2031-05-15', mediaId: 'video', minutes: 5 })
    await new Promise((ok, fail) => {
      tx.oncomplete = ok
      tx.onerror = () => fail(tx.error)
    })
    db.close()
  }, D)
  // The fixture is written behind the app's back, and the calendar reads the arcs once. Start from a fresh document.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
}

async function noOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true)
}

test('travels to any recorded day across worlds with privacy-safe defaults', async ({ page, context }, info) => {
  test.setTimeout(240000)
  const art = process.env.DAY_ART === '1' ? resolve('docs/atlas/day-machine') : info.outputPath('views')
  await mkdir(art, { recursive: true })
  async function capture(name: string) {
    for (const [mode, width, height] of [['desktop', 1440, 960], ['mobile', 390, 844]] as const) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => document.fonts.ready)
      await noOverflow(page)
      await page.screenshot({ path: resolve(art, name + '-' + mode + '.png'), fullPage: true, animations: 'disabled' })
    }
    await page.setViewportSize({ width: 1440, height: 960 })
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date('2031-05-20T06:30:00.000Z'))
  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  await seed(page)

  // The rich, world-grouped default.
  await page.goto(day(D))
  await expect(page.getByRole('heading', { name: /14 May 2031/ })).toBeVisible()
  await expect(page.locator('.dm-context')).toHaveText('Fictional Spring Arc')
  const numbers = page.getByRole('region', { name: 'The day in numbers' })
  await expect(numbers.locator('[data-provenance="press:literary:pages"]')).toContainText('48')
  await expect(numbers.locator('[data-provenance="press:coding:solves"]')).toContainText('1')
  await expect(numbers.locator('[data-provenance="press:coding:legacy"]')).toContainText('Legacy aggregate problems (separate count)')
  for (const world of ['Library', 'Cinema', 'Workshop', 'Skills', 'Memory Lane', 'Vitality', 'Journal', 'Second Brain', 'MoneyOS'])
    await expect(page.getByRole('heading', { name: world, exact: true }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Reading session', exact: true })).toBeVisible()
  await expect(page.getByText('Fictional Systems Book · 48 pages · 60 min')).toBeVisible()
  await expect(page.getByText('3 problems (aggregate)')).toBeVisible()
  const plans = page.getByRole('region', { name: 'Plans, due dates and occasions' })
  await expect(plans.getByRole('link', { name: 'Dream target' })).toBeVisible()
  await expect(page.locator('.dm-gallery img')).toHaveCount(1)
  // Default privacy: no health values, money, private text or hidden photographs.
  const main = page.locator('main')
  for (const secret of ['71.5', '543', '₹', 'PRIVATE', '7 h 30'])
    await expect(main).not.toContainText(secret)
  await expect(page.getByRole('link', { name: '1 financial record' })).toBeVisible()
  await capture('rich-default')
  await capture('privacy-default')

  // Deliberate, local reveal. It is not kept in the address or carried into other views.
  await page.getByLabel('Reveal health details on this screen').check()
  await expect(main).toContainText('71.5 kg')
  await expect(main).toContainText('7 h 30 min · quality 4/5')
  await page.getByLabel('Reveal financial details on this screen').check()
  await expect(main).toContainText('543.21')
  expect(page.url()).not.toMatch(/reveal|health|money/i)
  await capture('revealed')
  await page.getByRole('button', { name: 'Next day' }).click()
  await page.getByRole('button', { name: 'Previous day' }).click()
  await expect(page.getByRole('heading', { name: /14 May 2031/ })).toBeVisible()
  await expect(page.getByLabel('Reveal health details on this screen')).not.toBeChecked()
  await expect(main).not.toContainText('71.5')
  await page.goto('./#/atlas/calendar?date=' + D + '&view=Day')
  await expect(page.locator('main')).not.toContainText('71.5')

  // Filters, arrangements and layouts all have stable deep links.
  await page.goto(day(D))
  await page.getByLabel(/^World/).selectOption('Library')
  await expect(page).toHaveURL(/world=Library/)
  await expect(page.getByRole('heading', { name: 'Cinema', exact: true })).toHaveCount(0)
  await page.getByLabel(/^World/).selectOption('')
  await page.getByLabel(/^Show/).selectOption('actual')
  await expect(plans).toHaveCount(0)
  await page.getByLabel(/^Show/).selectOption('all')
  await page.getByRole('button', { name: 'Timeline' }).click()
  await expect(page).toHaveURL(/view=timeline/)
  await expect(page.getByRole('heading', { name: 'Through the day' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recorded for the day, without a time' }).first()).toBeVisible()
  await capture('timeline')
  await page.getByRole('button', { name: 'Compact' }).click()
  await expect(page).toHaveURL(/layout=compact/)
  await expect(page.locator('.dm-gallery')).toHaveCount(0)
  await capture('compact')
  await page.goto(day(D, '&layout=compact'))
  await expect(page.getByRole('button', { name: 'Compact' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Rich' }).click()

  // Canonical source navigation.
  await page.getByRole('link', { name: 'Reading session', exact: true }).click()
  await expect(page).toHaveURL(/#\/atlas\/library\/book\/book/)

  // Documented-day navigation and date selection.
  await page.goto(day(D))
  await page.getByRole('button', { name: 'Next documented day' }).click()
  await expect(page.getByRole('heading', { name: /15 May 2031/ })).toBeVisible()
  await page.getByLabel('Historical date').fill('2031-05-10')
  await expect(page.getByRole('heading', { name: /10 May 2031/ })).toBeVisible()
  await expect(page.getByText(/This is a quiet page in the archive/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'The day in numbers' })).toHaveCount(0)
  await capture('empty-day')
  await page.getByLabel(/^Month/).fill('2030-02')
  await expect(page.getByRole('heading', { name: /10 February 2030/ })).toBeVisible()
  await page.getByRole('button', { name: 'Today' }).click()
  await expect(page.getByRole('heading', { name: /20 May 2031/ })).toBeVisible()
  await capture('date-selection')

  // A large day renders a bounded first page with more on request.
  await page.goto(day('2031-05-15', '&view=timeline&layout=compact'))
  await expect(page.locator('.dm-events li')).toHaveCount(24)
  await page.getByRole('button', { name: /Show more records/ }).click()
  await expect(page.locator('.dm-events li')).toHaveCount(48)
  await page.goto(day('2031-05-15'))
  await expect(page.getByRole('region', { name: 'The day in numbers' })).toContainText('60')
  await capture('large-day')

  // Keyboard: the reveal and arrangement controls are reachable and operable.
  await page.goto(day(D))
  await page.getByRole('button', { name: 'Timeline' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/view=timeline/)
  await page.getByLabel('Reveal health details on this screen').focus()
  await page.keyboard.press('Space')
  await expect(main).toContainText('71.5 kg')

  // Entry points: Home quick action, command palette dates and record date links.
  await page.goto('./#/atlas')
  await page.getByRole('link', { name: 'Day Machine', exact: true }).click()
  await expect(page.getByRole('heading', { name: /20 May 2031/ })).toBeVisible()
  await page.goto('./#/atlas')
  await page.getByRole('button', { name: /Command palette/ }).click()
  await page.getByRole('combobox', { name: 'Search commands' }).fill('14/05/2031')
  await expect(page.getByRole('option', { name: /Open the Day Machine on 14 May 2031/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: /14 May 2031/ })).toBeVisible()
  await page.goto('./#/atlas/memories/photo/photo')
  await page.getByRole('link', { name: 'See everything from this day' }).click()
  await expect(page.getByRole('heading', { name: /14 May 2031/ })).toBeVisible()
  // Hidden photographs cannot be reached through date discovery.
  await expect(page.locator('main')).not.toContainText('PRIVATE hidden photograph')

  // Offline: a controlled, fully cached page keeps working.
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: /14 May 2031/ })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Reading session', exact: true })).toBeVisible()
  await context.setOffline(false)
})

test('a first visit becomes usable offline on a throttled connection', async ({ browser }) => {
  test.setTimeout(240000)
  const context = await browser.newContext()
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  // Roughly a fast 3G connection: 150 ms latency, 1.6 Mbps down, 750 kbps up.
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  })
  await page.goto('./#/atlas/calendar/day?date=' + D)
  await expect(page.getByRole('heading', { name: /14 May 2031/ })).toBeVisible({ timeout: 60000 })
  await offlineReady(page, 180000)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: /14 May 2031/ })).toBeVisible()
  await page.goto('./#/atlas')
  await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
  await context.close()
})
