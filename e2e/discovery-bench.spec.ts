import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

// Opt-in benchmark: DISCOVER_BENCH=1. DISCOVER_BENCH_BASELINE=1 limits it to the steps that exist in
// Phase 6A (Home startup and initial JavaScript), so baseline and candidate builds can be timed on
// the same machine with the same fictional workspace. DISCOVER_BENCH_OUT names the JSON results file.
const enabled = process.env.DISCOVER_BENCH === '1'
const baseline = process.env.DISCOVER_BENCH_BASELINE === '1'
test.skip(!enabled, 'Benchmark runs only with DISCOVER_BENCH=1')

export async function seed(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const open = indexedDB.open('WinterArc')
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const start = Date.parse('2021-01-01T00:00:00Z')
    const dateOf = (i: number, salt: number) => new Date(start + ((i * 7919 + salt * 104729) % 3797) * 86400000).toISOString().slice(0, 10)
    const stamp = (id: string) => ({ id, created: '2031-01-01T00:00:00.000Z', updated: '2031-01-01T00:00:00.000Z' })
    const words = ['replication', 'consensus', 'partition', 'latency', 'graphs', 'pune', 'garden', 'मौसम']
    let records = 0
    let links = 0
    async function fill(store: string, count: number, row: (i: number) => Record<string, unknown>) {
      for (let from = 0; from < count; from += 5000) {
        const tx = db.transaction([store], 'readwrite')
        const os = tx.objectStore(store)
        for (let i = from; i < Math.min(count, from + 5000); i++) os.put(row(i))
        await new Promise((ok, fail) => {
          tx.oncomplete = ok
          tx.onerror = () => fail(tx.error)
        })
        records += Math.min(count, from + 5000) - from
      }
    }
    await fill('books', 300, (i) => ({ ...stamp('b' + i), title: 'Fictional book ' + i + ' on ' + words[i % 8], author: 'Author', category: 'Technical', total: 300, starting: 0, current: 10, start: '2021-01-01', status: 'Reading', description: 'A fictional study of ' + words[(i * 3) % 8] + '.' }))
    await fill('reading', 15000, (i) => ({ ...stamp('r' + i), date: dateOf(i, 1), bookId: 'b' + (i % 300), from: 1, to: 20, pages: 20, chapters: [], minutes: 30 }))
    await fill('media', 1000, (i) => ({ ...stamp('m' + i), title: 'Fictional title ' + i, type: i % 3 ? 'Movie' : 'YouTube Video', status: 'Completed' }))
    await fill('watch', 8000, (i) => ({ ...stamp('w' + i), date: dateOf(i, 2), mediaId: 'm' + (i % 1000), minutes: 40 }))
    await fill('problems', 2000, (i) => ({ ...stamp('p' + i), title: 'Fictional problem ' + i, platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [words[i % 8]], favourite: false, identity: 'f:' + i }))
    await fill('attempts', 6000, (i) => ({ ...stamp('a' + i), problemId: 'p' + (i % 2000), date: dateOf(i, 3), outcome: 'Solved', source: 'Manual', submission: 's' + i }))
    await fill('skills', 500, (i) => ({ ...stamp('k' + i), arcId: 'arc', domainId: 'dom', name: 'Fictional concept ' + i, status: 'Learning', description: 'About ' + words[i % 8], notes: '', evidence: '', prerequisites: i ? ['k' + (i - 1)] : [], books: ['b' + (i % 300)], chapters: [], sessions: [], resource: '' }))
    links += 500 + 499
    await fill('learning', 6000, (i) => ({ ...stamp('l' + i), arcId: 'arc', skillId: 'k' + (i % 500), date: dateOf(i, 5), kind: 'session', status: 'Learning', conceptIds: ['k' + (i % 500)], minutes: 25 }))
    await fill('memories', 5000, (i) => ({ ...stamp('ph' + i), galleryArcId: 'arc', kind: 'gallery', date: dateOf(i, 6), caption: 'Fictional photo ' + i + ' in ' + words[(i * 5) % 8], location: '', tags: [], bytes: 1000 }))
    await fill('journal', 2000, (i) => ({ ...stamp('j' + i), arcId: 'arc', date: dateOf(i, 9), mood: 'Calm' }))
    await fill('brainEntries', 10000, (i) => {
      const refs = [{ table: 'books', id: 'b' + (i % 300) }, ...(i % 4 ? [] : [{ table: 'skills', id: 'k' + (i % 500) }]), ...(i % 10 ? [] : [{ table: 'brainEntries', id: 'n' + ((i + 1) % 10000) }])]
      links += refs.length
      return { ...stamp('n' + i), created: dateOf(i, 11) + 'T06:00:00.000Z', kind: 'Note', title: 'Fictional note ' + i + (i % 997 ? '' : ' zephyr'), body: 'Notes about ' + words[i % 8] + ' and ' + words[(i * 3) % 8] + '. '.repeat(1) + 'Filler sentence for realistic length. '.repeat(6), tags: [words[(i * 7) % 8]], collections: [], refs, inbox: false, archived: false, favorite: false, excluded: false }
    })
    await fill('moneyTransactions', 50000, (i) => {
      const date = dateOf(i, 12)
      return { ...stamp('t' + i), date, type: 'Expense', status: 'Posted', tags: [], receipts: [], refs: i % 50 ? [] : [{ table: 'books', id: 'b' + (i % 300) }], notes: 'Fictional bookshop ' + i, revision: 0, history: [], postings: [{ id: 'a', accountId: 'bank', amount: -1000, currency: 'INR' }, { id: 'b', categoryId: 'cat-misc', amount: 1000, currency: 'INR' }], accounts: ['bank'], categories: ['cat-misc'], holdings: [], accountDays: ['bank|' + date + '|t' + i], terms: [] }
    })
    db.close()
    return { records, links }
  })
}

test('Connected Discovery on a 100,000-record fictional workspace', async ({ page }, info) => {
  test.setTimeout(1200000)
  const results: Record<string, number | number[]> = {}
  async function time(key: string, work: () => Promise<unknown>, runs = 3) {
    const samples: number[] = []
    for (let i = 0; i < runs; i++) {
      const begin = Date.now()
      const inner = await work()
      samples.push(typeof inner === 'number' ? inner : Date.now() - begin)
    }
    samples.sort((a, b) => a - b)
    results[key] = samples[Math.floor(samples.length / 2)]
    results[key + 'Samples'] = samples
  }
  const open = async (url: string) => {
    await page.goto('about:blank')
    await page.goto(url)
  }
  const status = page.locator('.cx-status')
  const box = page.getByLabel('Search Atlas')

  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  const begin = Date.now()
  const seeded = await seed(page)
  results.records = seeded.records
  results.links = seeded.links
  results.seedMs = Date.now() - begin

  await time('homeStartupMs', async () => {
    await open('./#/atlas')
    await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
  })
  results.initialJsBytes = await page.evaluate(() =>
    performance.getEntriesByType('resource').filter((e) => (e as PerformanceResourceTiming).initiatorType === 'script' || e.name.endsWith('.js')).reduce((n, e) => n + (e as PerformanceResourceTiming).decodedBodySize, 0))

  if (!baseline) {
    // Cold: a fresh tab builds the derived index from every searchable table, then answers.
    await time('firstSearchColdMs', async () => {
      await open('./#/atlas/discover?q=replication')
      await expect(status).toHaveText(/records for “replication”/, { timeout: 60000 })
    })
    const fresh = async (query: string, pattern: RegExp) => {
      await box.fill('')
      await expect(status).toHaveText('')
      const begin = Date.now()
      await box.fill(query)
      await expect(status).toHaveText(pattern, { timeout: 60000 })
      return Date.now() - begin
    }
    // Warm timings include the 220 ms typing pause before the search starts.
    await time('exactSearchMs', () => fresh('"Fictional note 7777"', /^1 record for/))
    await time('rareTermMs', () => fresh('zephyr', /records for “zephyr”/))
    await time('broadSearchMs', () => fresh('fictional', /records for “fictional”/))
    const broadStatus = (await status.textContent())!
    results.broadTotal = Number(broadStatus.replace(/[^\d]/g, ''))
    await time('typingMs', async () => {
      await box.fill('')
      await expect(status).toHaveText('')
      await box.pressSequentially('consensus', { delay: 60 })
      const begin = Date.now()
      await expect(status).toHaveText(/records for “consensus”/, { timeout: 60000 })
      return Date.now() - begin
    })
    await box.fill('fictional')
    await expect(status).toHaveText(/records for “fictional”/)
    await time('worldFilterMs', async () => {
      const begin = Date.now()
      await page.getByLabel(/^World/).selectOption('Second Brain')
      await expect(status).not.toHaveText(broadStatus)
      await expect(page.locator('.cx-hit:not([data-world="Second Brain"])')).toHaveCount(0)
      const took = Date.now() - begin
      await page.getByLabel(/^World/).selectOption('')
      await expect(status).toHaveText(broadStatus)
      return took
    })
    await time('dateFilterMs', async () => {
      const begin = Date.now()
      await page.getByRole('textbox', { name: 'From', exact: true }).fill('2025-01-01')
      await expect(page).toHaveURL(/from=2025-01-01/)
      await expect(page.locator('.cx-results')).toHaveAttribute('aria-busy', 'false')
      const took = Date.now() - begin
      await page.getByRole('textbox', { name: 'From', exact: true }).fill('')
      await expect(page).not.toHaveURL(/from=/)
      await expect(page.locator('.cx-results')).toHaveAttribute('aria-busy', 'false')
      return took
    })
    await time('nextPageMs', async () => {
      await box.fill('graphs')
      await expect(status).toHaveText(/records for “graphs”/)
      await expect(page.locator('.cx-hit')).toHaveCount(20)
      const begin = Date.now()
      await page.getByRole('button', { name: /Show more results/ }).click()
      await expect(page.locator('.cx-hit')).toHaveCount(40)
      const took = Date.now() - begin
      await box.fill('')
      await expect(status).toHaveText('')
      return took
    })
    await page.getByText('About this search').click()
    const stats = page.locator('.cx-about [data-bytes]')
    await expect(stats).toBeVisible()
    results.indexDocuments = Number(await stats.getAttribute('data-documents'))
    results.indexBytes = Number(await stats.getAttribute('data-bytes'))
    results.jsHeapBytes = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0)

    // Incremental maintenance: a record created elsewhere in the same tab, then searched without a reload.
    let n = 0
    await time('incrementalUpdateMs', async () => {
      const title = 'Benchmark story ' + ['alpha', 'bravo', 'charlie'][n++]
      await page.evaluate(() => { location.hash = '#/atlas/chapters/new?kind=Story' })
      await page.getByRole('textbox', { name: 'Title', exact: true }).fill(title)
      await page.getByRole('button', { name: 'Create story' }).click()
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      const begin = Date.now()
      await page.evaluate((q) => { location.hash = '#/atlas/discover?q=' + encodeURIComponent(q) }, '"' + title + '"')
      await expect(status).toHaveText(/^1 record for/, { timeout: 60000 })
      return Date.now() - begin
    })

    // Connected Record panel on a book cited by about 33 notes, a concept and 50 reading sessions.
    await time('recordPanelMs', async () => {
      await open('./#/atlas/library/book/b7')
      const begin = Date.now()
      const panel = page.locator('.cx-panel')
      await panel.scrollIntoViewIfNeeded()
      await expect(panel.getByText('Documented connections')).toBeVisible({ timeout: 60000 })
      await expect(panel.getByText(/Reading history · 50 records/)).toBeVisible()
      return Date.now() - begin
    })
    results.backlinksShown = await page.locator('.cx-panel .cx-rel-group li').count()
    await time('connectionMapMs', async () => {
      await open('./#/atlas/discover/map?ref=books:b7')
      await expect(page.getByRole('region', { name: 'Connections as a list' }).getByRole('listitem').first()).toBeVisible({ timeout: 60000 })
    })
    await time('connectionMapTwoStepsMs', async () => {
      const begin = Date.now()
      await page.getByLabel(/^Reach/).selectOption('2')
      await expect(page.locator('svg .cx-node').nth(20)).toBeAttached({ timeout: 60000 })
      const took = Date.now() - begin
      await page.getByLabel(/^Reach/).selectOption('1')
      return took
    })
    results.mapNodes = await page.locator('svg .cx-node').count()
  }
  const out = process.env.DISCOVER_BENCH_OUT || info.outputPath('discovery-bench.json')
  await writeFile(out, JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results))
})
