import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

// Phase 6B: Connected Discovery, exercised through real navigation on a fictional workspace.
test.use({ actionTimeout: 10000 })
const discover = (query = '') => './#/atlas/discover' + query

async function seed(page: Page) {
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const open = indexedDB.open('WinterArc')
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const stores = ['books', 'reading', 'commonplace', 'brainEntries', 'domains', 'skills', 'media', 'creativeProjects', 'careerProjects', 'circlePeople', 'circleMoments', 'envelopes', 'memories', 'problems', 'dsa', 'arcs', 'places', 'moneyTransactions']
    const tx = db.transaction(stores, 'readwrite')
    const put = (store: string, row: Record<string, unknown>) => tx.objectStore(store).put(row)
    const T = '2031-05-14T03:00:00.000Z'
    const stamp = (id: string) => ({ id, created: T, updated: T })
    const book = (id: string, title: string, extra: Record<string, unknown> = {}) => ({ ...stamp(id), title, author: 'Fictional Author', category: 'Technical', total: 500, starting: 0, current: 0, start: '2031-01-01', status: 'Reading', ...extra })
    const note = (id: string, title: string, body: string, extra: Record<string, unknown> = {}) => ({ ...stamp(id), kind: 'Note', title, body, tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false, ...extra })
    put('arcs', { ...stamp('arc'), name: 'Fictional Spring Arc', start: '2031-01-01', archived: false, state: 'Active', milestones: [] })
    put('books', book('ddia', 'Designing Data-Intensive Applications', { tags: ['distributed systems'], description: 'Replication, partitioning and consistency in distributed systems.', completed: '2031-03-02', status: 'Completed', current: 500 }))
    put('books', book('hindi', 'क्षितिज की ओर', { category: 'Literature', tags: ['हिंदी'] }))
    for (let i = 1; i <= 30; i++) put('books', book('bulk-' + i, 'Bulk catalogue volume ' + String(i).padStart(2, '0'), { start: '2030-01-' + String(i).padStart(2, '0') }))
    put('reading', { ...stamp('r1'), date: '2031-02-01', bookId: 'ddia', from: 0, to: 40, pages: 40, chapters: [] })
    put('reading', { ...stamp('r2'), date: '2031-03-01', bookId: 'ddia', from: 40, to: 500, pages: 460, chapters: [] })
    put('commonplace', { ...stamp('cp'), bookId: 'ddia', kind: 'Passage', date: '2031-02-01', text: 'Consensus is hard.' })
    put('brainEntries', note('n1', 'Replication and consistency', 'Notes on leader election and distributed consensus.', { tags: ['distributed systems'], refs: [{ table: 'books', id: 'ddia' }] }))
    put('domains', { ...stamp('dom'), name: 'Computing' })
    put('skills', { ...stamp('consensus'), domainId: 'dom', name: 'Distributed consensus', status: 'Learning', description: '', notes: '', evidence: '', prerequisites: [], books: ['ddia'], chapters: [], sessions: [], resource: '', tags: ['distributed systems'] })
    put('media', { ...stamp('lecture'), title: 'Distributed systems lecture', type: 'YouTube Video', status: 'Completed', conceptIds: ['consensus'] })
    put('creativeProjects', { ...stamp('durable'), title: 'DurableFlow', category: 'Software', tags: ['distributed systems'], status: 'In progress', selected: false, entries: [], days: [], bookId: 'ddia' })
    put('problems', { ...stamp('raft'), title: 'Distributed Raft log', platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: ['consensus'], tags: [], favourite: false, identity: 'leetcode:raft' })
    // Legacy Winter Arc practice: two revision rows of one named problem are one search result.
    put('dsa', { ...stamp('legacy-1'), arcId: 'arc', date: '2030-12-01', mode: 'Detailed', title: 'Distributed Legacy Problem', platform: 'LeetCode' })
    put('dsa', { ...stamp('legacy-2'), arcId: 'arc', date: '2030-12-08', mode: 'Detailed', title: 'Distributed Legacy Problem', platform: 'LeetCode', revision: true })
    put('places', { ...stamp('pune'), title: 'Pune', category: 'City', status: 'Visited', tags: [], favorite: false, local: false, home: false, archived: false })
    // Personal and restricted records.
    put('careerProjects', { ...stamp('proj'), title: 'Distributed processing project', refs: [{ table: 'books', id: 'ddia' }], history: [], archived: false, collaboration: 'Individual', status: 'Active', start: '', end: '', description: 'CONFIDENTIAL employer detail', responsibilities: '', contribution: '', teamOutcome: '', skills: [], tools: [], challenges: '', outcomes: '', lessons: '', metrics: [], links: [], reflection: '' })
    const person = { history: [], archived: false, preferredName: '', groups: [], self: false, birthMD: '', location: '', metWhen: '', metHow: '', context: '', lessons: '', interests: [], preferences: '', notes: '', featured: false, deceased: false, died: '', remember: false, birthdayCalendar: 'Generic', reminders: true, aliases: [], distinct: [], terms: [] }
    put('circlePeople', { ...stamp('asha'), displayName: 'Asha Distributed', visibility: 'Normal', ...person })
    put('circlePeople', { ...stamp('secret'), displayName: 'PRIVATE hidden person', visibility: 'Hidden', ...person })
    put('circleMoments', { ...stamp('moment'), kind: 'Reunion', title: 'PRIVATE distributed reunion', people: ['asha'], start: '2031-01-01', end: '', body: '', context: '', lesson: '', quotes: [], private: true, refs: [{ table: 'books', id: 'ddia' }], terms: [], history: [], archived: false })
    put('envelopes', { ...stamp('sealed'), title: 'PRIVATE distributed sealed letter', color: 'Amber', sealed: T, opening: '2040-01-01', type: 'Future self', state: 'Sealed', eligibility: '2040-01-01' })
    put('memories', { ...stamp('hidden-photo'), kind: 'gallery', date: '2031-05-14', caption: 'PRIVATE distributed photo', location: '', tags: ['distributed systems'], bytes: 8, hidden: true })
    put('moneyTransactions', { ...stamp('spend'), date: '2031-05-14', type: 'Expense', status: 'Posted', payee: 'PRIVATE distributed bookshop', tags: [], receipts: [], refs: [{ table: 'books', id: 'ddia' }], notes: '', revision: 0, history: [], postings: [], accounts: [], categories: [], holdings: [], accountDays: [], terms: ['private', 'distributed'] })
    await new Promise((ok, fail) => {
      tx.oncomplete = ok
      tx.onerror = () => fail(tx.error)
    })
    db.close()
  })
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
}
const results = (page: Page) => page.locator('.cx-list .cx-hit h3')

test('searches every world, follows documented connections and keeps private records out', async ({ page, context }, info) => {
  test.setTimeout(300000)
  const art = process.env.DISCOVER_ART === '1' ? resolve('docs/atlas/discovery') : info.outputPath('views')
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
  // Discovery opens the workspace database; seed it, then start from Atlas Home.
  await page.goto(discover())
  await expect(page.getByRole('heading', { name: 'Search your universe' })).toBeVisible()
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'WinterArc'))).toBe(true)
  await seed(page)
  await page.goto('./#/atlas')
  await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()

  // Atlas Home opens Discovery.
  await page.getByRole('link', { name: 'Discover', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Search your universe' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Start with a word you remember' })).toBeVisible()
  await capture('discover-empty')

  // A broad search across worlds, ranked by hand-checked rules: title matches first (dated newest
  // first, then undated by title), then tag matches. Restricted and personal records stay out.
  const general = ['Distributed Raft log', 'Distributed Legacy Problem', 'Distributed consensus', 'Distributed systems lecture', 'Replication and consistency', 'Designing Data-Intensive Applications', 'DurableFlow']
  await page.getByLabel('Search Atlas').fill('distributed')
  await expect(page.locator('.cx-status')).toHaveText('7 records for “distributed”')
  await expect(results(page)).toHaveText(general)
  await expect(page.locator('.cx-hit mark').first()).toHaveText('Distributed')
  await expect(page.locator('.cx-hit').first()).toContainText('Matched: title')
  await expect(page).toHaveURL(/q=distributed/)
  const main = page.locator('main')
  for (const secret of ['PRIVATE', 'CONFIDENTIAL', 'Asha', 'processing project']) await expect(main).not.toContainText(secret)
  await capture('discover-results')

  // Grouping, filters and ordering all live in the address.
  await page.getByLabel('Group by world').check()
  await expect(page.getByRole('region', { name: 'Workshop' }).locator('h3 a')).toHaveText(['Distributed Raft log', 'Distributed Legacy Problem'])
  await capture('discover-grouped')
  await page.getByLabel('Group by world').uncheck()
  await page.getByLabel(/^World/).selectOption('Library')
  await expect(results(page)).toHaveText(['Designing Data-Intensive Applications'])
  await page.getByLabel(/^World/).selectOption('')
  await page.getByLabel(/^Record type/).selectOption({ label: 'Problem (1)' })
  await expect(results(page)).toHaveText(['Distributed Raft log'])
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await page.getByRole('textbox', { name: 'From', exact: true }).fill('2031-03-01')
  await page.getByRole('textbox', { name: 'To', exact: true }).fill('2031-03-31')
  await expect(results(page)).toHaveText(['Designing Data-Intensive Applications'])
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await page.getByLabel(/^Order/).selectOption('oldest')
  await expect(results(page).first()).toHaveText('Distributed Legacy Problem')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(results(page)).toHaveText(general)

  // Personal worlds only when chosen, and only titles: confidential text never matches or shows.
  await page.getByLabel('Include personal worlds').check()
  await expect(page.locator('.cx-status')).toHaveText('9 records for “distributed”')
  await expect(results(page)).toContainText(['Distributed processing project', 'Asha Distributed'])
  for (const secret of ['PRIVATE', 'CONFIDENTIAL']) await expect(main).not.toContainText(secret)
  await page.getByLabel('Search Atlas').fill('confidential employer')
  await expect(page.getByRole('heading', { name: 'Nothing recorded in Atlas matches this yet.' })).toBeVisible()
  await page.getByLabel('Include personal worlds').uncheck()
  await capture('discover-empty-result')

  // Phrases, Hindi and pagination.
  await page.getByLabel('Search Atlas').fill('"leader election"')
  await expect(results(page)).toHaveText(['Replication and consistency'])
  await expect(page.locator('.cx-excerpt mark')).toHaveText(['leader', 'election'])
  await page.getByLabel('Search Atlas').fill('क्षितिज')
  await expect(results(page)).toHaveText(['क्षितिज की ओर'])
  await page.getByLabel('Search Atlas').fill('bulk catalogue')
  await expect(page.locator('.cx-status')).toHaveText('30 records for “bulk catalogue”')
  await expect(results(page)).toHaveCount(20)
  await page.getByRole('button', { name: 'Show more results (10 remaining)' }).click()
  await expect(results(page)).toHaveCount(30)
  await expect(results(page).nth(20)).toHaveText('Bulk catalogue volume 10')

  // Keyboard: reach a result from the search box and open it.
  await page.getByLabel('Search Atlas').fill('designing data')
  await expect(results(page)).toHaveText(['Designing Data-Intensive Applications'])
  await page.getByRole('link', { name: 'Designing Data-Intensive Applications', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/atlas\/library\/book\/ddia/)

  // The book's Connections panel: documented links both ways, history, and separate context.
  const panel = page.locator('.cx-connections')
  await panel.scrollIntoViewIfNeeded()
  await expect(panel.getByRole('heading', { name: /Cited in Second Brain/ })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Replication and consistency' }).first()).toBeVisible()
  await expect(panel.getByRole('heading', { name: /Concepts learned from it/ })).toBeVisible()
  await expect(panel.getByRole('heading', { name: /Connected from/ })).toBeVisible()
  await expect(panel).toContainText('Reading history · 2 records')
  await expect(panel).toContainText('Commonplace entries · 1 record')
  for (const secret of ['PRIVATE', 'MoneyOS', 'reunion', 'processing project']) await expect(panel).not.toContainText(secret)
  await panel.getByText('Contextual discovery').click()
  await expect(panel.locator('.cx-context')).toContainText('Sharing a tag')
  await expect(panel.locator('.cx-context')).toContainText('Sharing a tag or a date does not mean they are related.')
  // The career project linking here appears once personal worlds are included, by title only.
  await panel.getByLabel('Include personal worlds').check()
  await expect(panel.getByRole('heading', { name: /Career evidence for/ })).toBeVisible()
  await expect(panel).not.toContainText('CONFIDENTIAL')
  await panel.getByLabel('Include personal worlds').uncheck()
  await capture('connections-book')

  // A second tab on the same book sees links made in the first, without reloading.
  const other = await context.newPage()
  await other.goto('./#/atlas/library/book/ddia')
  const otherPanel = other.locator('.cx-connections')
  await otherPanel.scrollIntoViewIfNeeded()
  await expect(otherPanel.getByRole('heading', { name: /Cited in Second Brain/ })).toBeVisible()
  await expect(otherPanel).not.toContainText('Part of a life story')

  // Create a canonical record through its own world, link it from the Connections panel, then find it.
  await page.goto('./#/atlas/chapters/new?kind=Story')
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('The summer I learned replication')
  await page.getByRole('button', { name: 'Create story' }).click()
  await expect(page.getByRole('heading', { name: 'The summer I learned replication' })).toBeVisible()
  const lifePanel = page.locator('.cx-connections')
  await lifePanel.scrollIntoViewIfNeeded()
  await expect(lifePanel).toContainText('No documented connections yet. Add one below.')
  await lifePanel.getByRole('button', { name: 'Add a connection' }).click()
  await lifePanel.getByLabel('Find a record to link').fill('designing')
  await lifePanel.getByRole('listitem').filter({ hasText: 'Designing Data-Intensive Applications' }).getByRole('button', { name: 'Link' }).click()
  await expect(lifePanel.getByRole('status')).toHaveText('Linked to Designing Data-Intensive Applications.')
  await expect(lifePanel.getByRole('heading', { name: /Draws on/ })).toBeVisible()
  await capture('connections-life-linked')
  // The other tab updates on its own.
  await expect(otherPanel.getByRole('heading', { name: /Part of a life story/ })).toBeVisible()
  await expect(otherPanel.getByRole('link', { name: 'The summer I learned replication' })).toBeVisible()
  await other.close()
  // Search finds the new record, and it survives a reload.
  await page.goto(discover('?q=summer+replication'))
  await expect(results(page)).toHaveText(['The summer I learned replication'])
  await page.reload()
  await expect(results(page)).toHaveText(['The summer I learned replication'])
  await results(page).getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'The summer I learned replication' })).toBeVisible()
  const storyUrl = page.url()
  // Edit its title through its world; search follows the canonical record.
  await page.goto(storyUrl.replace(/\?.*$/, '') + '?edit')
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('The replication summer')
  await page.getByRole('button', { name: /Save/ }).first().click()
  await expect(page.getByRole('heading', { name: 'The replication summer' })).toBeVisible()
  await page.goto(discover('?q=summer+replication'))
  await expect(results(page)).toHaveText(['The replication summer'])

  // The Connection Map: bounded, deterministic, with a list alternative.
  await page.goto('./#/atlas/library/book/ddia')
  // The panel computes nothing until it is near the screen, so go to it as a reader would.
  await page.locator('.cx-connections').scrollIntoViewIfNeeded()
  await page.locator('.cx-connections').getByRole('link', { name: 'Open the Connection Map' }).click()
  await expect(page.getByRole('heading', { name: 'Designing Data-Intensive Applications', level: 1 })).toBeVisible()
  const list = page.getByRole('region', { name: 'Connections as a list' })
  await expect(list.getByRole('listitem')).toHaveCount(4)
  await expect(list).toContainText('Replication and consistency Cites Designing Data-Intensive Applications')
  await expect(list).toContainText('The replication summer Draws on Designing Data-Intensive Applications')
  await expect(page.locator('.cx-node')).toHaveCount(5)
  for (const secret of ['PRIVATE', 'processing project']) await expect(page.locator('main')).not.toContainText(secret)
  await page.getByLabel(/^Reach/).selectOption('2')
  await expect(page.locator('.cx-node')).toHaveCount(8)
  await expect(list).toContainText('Distributed systems lecture Concept Distributed consensus')
  await capture('connection-map')
  await list.getByRole('listitem').filter({ hasText: 'Distributed consensus' }).first().getByRole('button', { name: 'Centre here' }).click()
  await expect(page.getByRole('heading', { name: 'Distributed consensus', level: 1 })).toBeVisible()

  // Removing a link leaves both records in place.
  await page.goto(storyUrl.replace(/\?.*$/, ''))
  const linked = page.locator('.cx-connections')
  await linked.scrollIntoViewIfNeeded()
  await linked.getByRole('button', { name: 'Remove link to Designing Data-Intensive Applications' }).click()
  await expect(linked.getByRole('status')).toContainText('The record itself is unchanged.')
  await page.goto(discover('?q=designing'))
  await expect(results(page)).toHaveText(['Designing Data-Intensive Applications'])

  // The command palette stays a navigator and hands full search to Discovery.
  await page.goto('./#/atlas')
  await page.keyboard.press('Control+K')
  await page.getByRole('combobox', { name: 'Search commands' }).fill('graphs and things')
  await expect(page.getByRole('option', { name: 'Search Atlas for “graphs and things”' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/atlas\/discover\?q=graphs%20and%20things|#\/atlas\/discover\?q=graphs\+and\+things/)

  // Private worlds have their own deliberate entry points; nothing financial is searched here.
  await page.goto(discover('?q=bookshop'))
  await expect(page.getByRole('heading', { name: 'Nothing recorded in Atlas matches this yet.' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'MoneyOS ledger' })).toHaveAttribute('href', '#/atlas/money/ledger?q=bookshop')
  await capture('discover-private-worlds')

  // Offline after the service worker has cached the app.
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(discover('?q=distributed'))
  await expect(results(page)).toHaveText(general)
  await context.setOffline(false)
})

test('filters changed in quick succession do not undo each other', async ({ page }) => {
  await page.goto(discover('?q=distributed&type=Problem'))
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeVisible()
  // All three changes happen before the page can redraw.
  await page.evaluate(() => {
    const fill = (label: string, value: string) => {
      const input = [...document.querySelectorAll('label')].find((l) => l.textContent?.trim() === label)!.querySelector('input')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === 'Clear filters')!.click()
    fill('From', '2031-03-01')
    fill('To', '2031-03-31')
  })
  await expect(page).toHaveURL(/\?q=distributed&from=2031-03-01&to=2031-03-31$/)
})
