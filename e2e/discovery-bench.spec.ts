import { expect, test } from '@playwright/test'
import { seed } from './bench-seed'
import { writeFile } from 'node:fs/promises'

// Opt-in benchmark: DISCOVER_BENCH=1. DISCOVER_BENCH_BASELINE=1 limits it to the steps that exist in
// Phase 6A (Home startup and initial JavaScript), so baseline and candidate builds can be timed on
// the same machine with the same fictional workspace. DISCOVER_BENCH_OUT names the JSON results file.
const enabled = process.env.DISCOVER_BENCH === '1'
const baseline = process.env.DISCOVER_BENCH_BASELINE === '1'
test.skip(!enabled, 'Benchmark runs only with DISCOVER_BENCH=1')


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
