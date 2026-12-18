import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { seed } from './bench-seed'

// Opt-in benchmark: CAPTURE_BENCH=1, on the same 100,000-record fictional workspace as Phase 6B.
// CAPTURE_BENCH_BASELINE=1 limits it to the steps that exist before 6C (Home startup and initial
// JavaScript), so the 6B build can be measured on the same machine. CAPTURE_BENCH_DIST names the
// served build folder (default dist), used to report gzipped sizes. CAPTURE_BENCH_OUT names the JSON file.
const enabled = process.env.CAPTURE_BENCH === '1'
const baseline = process.env.CAPTURE_BENCH_BASELINE === '1'
const dist = resolve(process.env.CAPTURE_BENCH_DIST || 'dist')
test.skip(!enabled, 'Benchmark runs only with CAPTURE_BENCH=1')

async function initialJs(page: Page) {
  const urls = await page.evaluate(() =>
    performance.getEntriesByType('resource').filter((e) => (e as PerformanceResourceTiming).initiatorType === 'script' || e.name.endsWith('.js')).map((e) => e.name))
  let raw = 0
  let gzip = 0
  const files: string[] = []
  for (const url of new Set(urls)) {
    const path = new URL(url).pathname.replace(/^\/WinterArc\//, '')
    if (!path.endsWith('.js')) continue
    const bytes = await readFile(resolve(dist, path))
    raw += bytes.length
    gzip += gzipSync(bytes).length
    files.push(path)
  }
  return { raw, gzip, files }
}

test('Universal Capture on a 100,000-record fictional workspace', async ({ page }, info) => {
  test.setTimeout(1200000)
  const results: Record<string, unknown> = {}
  const median = (samples: number[]) => [...samples].sort((a, b) => a - b)[Math.floor(samples.length / 2)]
  async function time(key: string, work: () => Promise<unknown>, runs = 3) {
    const samples: number[] = []
    for (let i = 0; i < runs; i++) {
      const begin = Date.now()
      const inner = await work()
      samples.push(typeof inner === 'number' ? inner : Date.now() - begin)
    }
    results[key] = median(samples)
    results[key + 'Samples'] = samples
  }
  const open = async (url: string) => {
    await page.goto('about:blank')
    await page.goto(url)
  }

  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  const begin = Date.now()
  const seeded = await seed(page)
  results.records = seeded.records
  results.seedMs = Date.now() - begin

  await time('homeStartupMs', async () => {
    await open('./#/atlas')
    await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
  })
  const js = await initialJs(page)
  results.initialJsBytes = js.raw
  results.initialJsGzipBytes = js.gzip
  results.initialJsFiles = js.files
  results.captureCodeOnHome = js.files.some((f) => /capture/i.test(f))

  if (!baseline) {
    const desk = page.getByRole('dialog', { name: 'Universal capture' })
    const steps: Record<string, number[]> = { deskOpenMs: [], deskFilterMs: [], formOpenMs: [], selectorFilterMs: [], previewMs: [], saveMs: [] }
    for (let run = 0; run < 3; run++) {
      await open('./#/atlas')
      await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
      let t = Date.now()
      await page.getByRole('button', { name: 'Quick capture' }).click()
      await expect(desk.getByRole('combobox', { name: 'What do you want to capture?' })).toBeFocused()
      steps.deskOpenMs.push(Date.now() - t)
      t = Date.now()
      await page.keyboard.type('reading session', { delay: 0 })
      await expect(desk.getByRole('option', { selected: true })).toContainText('Record a reading session')
      steps.deskFilterMs.push(Date.now() - t)
      t = Date.now()
      await page.keyboard.press('Enter')
      // The canonical selector lists the first 200 of 300 books; the rest are found by filtering.
      await expect(desk.locator('#cap-bookId option')).toHaveCount(201, { timeout: 60000 })
      steps.formOpenMs.push(Date.now() - t)
      t = Date.now()
      await desk.getByRole('searchbox', { name: 'Filter book' }).fill('Fictional book 7 ')
      await expect(desk.locator('#cap-bookId option[value="b7"]')).toBeAttached({ timeout: 60000 })
      steps.selectorFilterMs.push(Date.now() - t)
      await desk.locator('#cap-bookId').selectOption('b7')
      await desk.getByRole('spinbutton', { name: 'Last page reached' }).fill(String(40 + run * 10))
      t = Date.now()
      await desk.getByRole('button', { name: 'Preview', exact: true }).click()
      await expect(desk.getByRole('region', { name: 'Preview' })).toBeVisible({ timeout: 60000 })
      steps.previewMs.push(Date.now() - t)
      t = Date.now()
      await desk.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(desk.getByRole('status').filter({ hasText: 'Saved in Lifetime Library' })).toBeVisible({ timeout: 60000 })
      steps.saveMs.push(Date.now() - t)
      await page.keyboard.press('Escape')
    }
    for (const [key, samples] of Object.entries(steps)) {
      results[key] = median(samples)
      results[key + 'Samples'] = samples
    }

    // A capture becomes searchable in Connected Discovery without a reload.
    let n = 0
    await time('searchableAfterSaveMs', async () => {
      const title = 'Benchmark capture ' + ['alpha', 'bravo', 'charlie'][n++]
      await open('./#/atlas/capture?action=brain.idea.create')
      await page.getByRole('textbox', { name: 'Idea', exact: true }).fill(title)
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
      const t = Date.now()
      await page.evaluate((q) => { location.hash = '#/atlas/discover?q=' + encodeURIComponent(q) }, '"' + title + '"')
      await expect(page.locator('.cx-status')).toHaveText(/^1 record for/, { timeout: 60000 })
      return Date.now() - t
    })
    await time('notebookOpenMs', async () => {
      await open('./#/atlas/capture')
      await expect(page.getByRole('region', { name: 'Capture catalogue' }).getByRole('button', { name: 'Add a book', exact: true })).toBeVisible()
    })
    // The inbox projection scans 10,000 Second Brain entries.
    await time('inboxOpenMs', async () => {
      await open('./#/atlas/capture/inbox')
      await expect(page.getByText('Nothing here.')).toBeVisible({ timeout: 60000 })
    })
    await time('batchFiveMs', async () => {
      await open('./#/atlas/capture/batch')
      const add = page.getByRole('region', { name: 'Add an activity' })
      for (let i = 0; i < 5; i++) {
        await add.getByRole('combobox', { name: 'Add an activity' }).selectOption({ label: 'Second Brain · Capture an idea' })
        await add.getByRole('textbox', { name: 'Idea', exact: true }).fill('Benchmark batch idea ' + i)
        await add.getByRole('button', { name: 'Add to batch' }).click()
        await expect(add.getByText('Added to the batch.')).toBeVisible()
      }
      const t = Date.now()
      await page.getByRole('button', { name: 'Save 5 entries' }).click()
      await expect(page.getByRole('status').filter({ hasText: /^Saved/ })).toHaveCount(5, { timeout: 60000 })
      return Date.now() - t
    })
    results.jsHeapBytes = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0)
  }
  const out = process.env.CAPTURE_BENCH_OUT || info.outputPath('capture-bench.json')
  await writeFile(out, JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results))
})
