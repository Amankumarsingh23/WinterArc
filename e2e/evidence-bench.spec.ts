import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { seed } from './bench-seed'

// Opt-in benchmarks, EVIDENCE_BENCH=1, on the 6B/6C fictional workspace plus 24,000 practice attempts.
// The first test needs EVIDENCE_BENCH_BEFORE (address) and EVIDENCE_BENCH_BEFORE_DIST (folder) of an
// earlier build. It alternates the two builds, so a change in processor speed reaches both alike.
// EVIDENCE_BENCH_OUT is a path prefix for the JSON results.
test.skip(process.env.EVIDENCE_BENCH !== '1', 'Benchmark runs only with EVIDENCE_BENCH=1')
const before = process.env.EVIDENCE_BENCH_BEFORE

async function initialJs(page: Page, dist: string) {
  const urls = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => new URL(e.name).pathname.endsWith('.js')).map((e) => e.name))
  let raw = 0, gzip = 0
  const files: string[] = []
  for (const url of new Set(urls)) {
    const path = new URL(url).pathname.replace(/^\/WinterArc\//, '')
    const bytes = await readFile(resolve(dist, path))
    raw += bytes.length
    gzip += gzipSync(bytes).length
    files.push(path)
  }
  return { raw, gzip, files }
}
/** Time inside the page from an action until a condition holds, without the test runner's polling. */
async function until(page: Page, action: { click?: string; text?: string; hash?: string }, done: { selector: string; text: string }) {
  return page.evaluate(([a, d]) => new Promise<number>((ok, fail) => {
    // Done means a match that was not there before the action.
    const matches = () => [...document.querySelectorAll(d.selector)].filter((e) => e.textContent?.includes(d.text))
    const before = new Set(matches())
    const begin = performance.now()
    if (a.hash) location.hash = a.hash
    else ([...document.querySelectorAll(a.click!)].find((e) => !a.text || e.textContent?.trim() === a.text) as HTMLElement).click()
    const look = () => {
      if (matches().some((e) => !before.has(e))) ok(performance.now() - begin)
      else if (performance.now() - begin > 60000) fail(Error('Waited too long for ' + d.text))
      else requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  }), [action, done] as const)
}

const noting = (results: Record<string, unknown>) => (key: string, samples: number[]) => {
  const sorted = [...samples].sort((a, b) => a - b)
  results[key] = Math.round(sorted[Math.floor(sorted.length / 2)])
  results[key + 'Samples'] = samples.map(Math.round)
}
const opening = (page: Page) => async (url: string) => {
  await page.goto('about:blank')
  await page.goto(url)
}
async function prepare(page: Page) {
  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  const seeded = await seed(page)
  const more = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    const T = '2031-01-01T00:00:00.000Z', start = Date.parse('2021-01-01T00:00:00Z')
    for (let from = 0; from < 24000; from += 6000) {
      const tx = db.transaction('attempts', 'readwrite')
      for (let i = from; i < from + 6000; i++) tx.objectStore('attempts').put({ id: 'x' + i, created: T, updated: T, problemId: 'p' + (i % 2000), date: new Date(start + ((i * 7919) % 3797) * 86400000).toISOString().slice(0, 10), outcome: i % 3 ? 'Solved' : 'Attempted', source: 'Manual' })
      await new Promise((ok) => (tx.oncomplete = ok))
    }
    db.close()
    return 24000
  })
  return seeded.records + more
}
/** A fixed amount of arithmetic, to show how fast the processor was running. */
const probe = (page: Page) => page.evaluate(() => {
  const begin = performance.now()
  let x = 0
  for (let i = 0; i < 1e8; i++) x = (x + i * 7) | 0
  return performance.now() - begin + x * 0
})
const save = async (results: object, fallback: string, name: string) => {
  await writeFile(process.env.EVIDENCE_BENCH_OUT ? process.env.EVIDENCE_BENCH_OUT + name : fallback, JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results))
}

test('before and after, alternately', async ({ browser, baseURL }, info) => {
  test.skip(!before, 'Needs an earlier build in EVIDENCE_BENCH_BEFORE')
  test.setTimeout(400000)
  const months = ['2026-05', '2026-04', '2026-03']
  const builds = await Promise.all([['before', before!, process.env.EVIDENCE_BENCH_BEFORE_DIST!], ['after', baseURL!, 'dist']].map(async ([name, url, dist]) => {
    const page = await (await browser.newContext({ baseURL: url })).newPage()
    const results: Record<string, unknown> = {}
    return { name, page, dist: resolve(dist), results, samples: {} as Record<string, number[]> }
  }))
  for (const b of builds) b.results.records = await prepare(b.page)
  for (let run = 0; run < 3; run++)
    for (const { page, samples } of run % 2 ? [...builds].reverse() : builds) {
      const open = opening(page)
      const add = (key: string, value: number) => (samples[key] ??= []).push(value)
      add('processorProbeMs', await probe(page))
      const begin = Date.now()
      await open('./#/atlas')
      await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
      add('homeStartupMs', Date.now() - begin)
      for (const [key, from, to] of [['dsaMonthMs', '2026-05-01', '2026-05-31'], ['dsaLifetimeMs', '2021-01-01', '2031-12-31']]) {
        await open('./#/atlas/dsa')
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
        add(key, await until(page, { hash: '#/atlas/dsa/analytics?period=Custom&from=' + from + '&to=' + to }, { selector: 'main, body', text: 'Problems by pattern' }))
      }
      await open('./#/atlas/press/new')
      await page.getByLabel('Reporting month').fill(months[run])
      await page.getByLabel('Working headline').fill('Benchmark ' + months[run])
      await page.getByRole('button', { name: 'Create draft' }).click()
      await expect(page.getByRole('heading', { name: 'Editorial Studio' })).toBeVisible()
      add('pressRefreshMs', await until(page, { click: 'button', text: 'Refresh generated reports' }, { selector: 'summary', text: 'The Literary Review' }))
    }
  for (const { page, dist, results, samples } of builds) {
    for (const [k, v] of Object.entries(samples)) noting(results)(k, v)
    await opening(page)('./#/atlas')
    await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
    const js = await initialJs(page, dist)
    Object.assign(results, { initialJsBytes: js.raw, initialJsGzipBytes: js.gzip, evidenceCodeOnHome: js.files.some((f) => /research|evidence/i.test(f)) })
  }
  await save(Object.fromEntries(builds.map((b) => [b.name, b.results])), info.outputPath('before-after.json'), '-before-after.json')
})

test('the Research Desk', async ({ page }, info) => {
  test.setTimeout(400000)
  const results: Record<string, unknown> = {}, note = noting(results), open = opening(page)
  results.records = await prepare(page)
  note('processorProbeMs', [await probe(page)])
    const ready = { selector: '.rd-report', text: 'What is missing' }
  const desk: number[] = []
  for (let i = 0; i < 3; i++) {
    const begin = Date.now()
    await open('./#/atlas/research')
    await expect(page.getByRole('button', { name: 'Gather evidence' })).toBeEnabled()
    desk.push(Date.now() - begin)
  }
  note('deskStartupMs', desk)
  const select = async (from: string, to: string) => {
    await page.getByRole('combobox', { name: 'Period' }).selectOption('custom')
    await page.getByRole('textbox', { name: 'From' }).fill(from)
    await page.getByLabel('To', { exact: true }).fill(to)
  }
  for (const [key, from, to] of [['day', '2026-05-10', '2026-05-10'], ['month', '2026-05-01', '2026-05-31'], ['year', '2025-01-01', '2025-12-31'], ['lifetime', '', '']]) {
    const cold: number[] = [], warm: number[] = []
    for (let run = 0; run < 3; run++) {
      await open('./#/atlas/research')
      await expect(page.getByRole('button', { name: 'Gather evidence' })).toBeEnabled()
      if (from) await select(from, to)
      else await page.getByRole('combobox', { name: 'Period' }).selectOption('lifetime')
      cold.push(await until(page, { click: 'button', text: 'Gather evidence' }, ready))
      warm.push(await until(page, { click: 'button', text: 'Gather evidence' }, ready))
    }
    note(key + 'ColdMs', cold)
    note(key + 'WarmMs', warm)
    if (key === 'lifetime') {
      // The largest list there is: every reading session, and every transaction's home in MoneyOS.
      const drill: number[] = []
      for (let i = 0; i < 3; i++) {
        drill.push(await until(page, { click: '[data-metric="library.pages"] > button' }, { selector: '.rd-behind', text: 'Page 1 of' }))
        await page.locator('[data-metric="library.pages"] > button').click()
      }
      note('drillLifetimeMs', drill)
      // Leaving one event out of a lifetime report reuses what the open report has read.
      await page.getByRole('combobox', { name: 'Events' }).selectOption('all')
      await until(page, { click: 'button', text: 'Gather evidence' }, ready)
      const leave: number[] = []
      for (let i = 0; i < 3; i++) leave.push(await until(page, { click: '.rd-remove' }, { selector: '.rd-report', text: (i ? i + 1 + ' events' : '1 event') + ' left out by you' }))
      note('lifetimeAdjustMs', leave)
      const format: Record<string, number[]> = { exportJsonMs: [], exportMarkdownMs: [] }
      for (let i = 0; i < 3; i++) {
        format.exportJsonMs.push(await until(page, { click: '.rd-tabs button', text: 'Structured data' }, { selector: '.rd-outbound', text: '"contract": 1' }))
        format.exportMarkdownMs.push(await until(page, { click: '.rd-tabs button', text: 'Readable document' }, { selector: '.rd-outbound', text: '## Figures' }))
      }
      for (const [k, v] of Object.entries(format)) note(k, v)
      results.lifetimeExportBytes = (await page.locator('.rd-outbound').textContent())!.length
    }
  }
  // Everything on this device, MoneyOS's 50,000 transactions included.
  await page.getByRole('radio', { name: /with money or health/ }).check()
  await page.getByRole('checkbox', { name: 'MoneyOS totals' }).check()
  await page.getByRole('button', { name: 'Select all' }).click()
  await page.getByRole('combobox', { name: 'Period' }).selectOption('lifetime')
  note('lifetimeEveryWorldMs', [await until(page, { click: 'button', text: 'Gather evidence' }, ready)])
  results.jsHeapBytes = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0)
  const compare: number[] = []
  for (let i = 0; i < 3; i++) {
    await open('./#/atlas/research/compare')
    await page.getByRole('combobox', { name: 'Later period' }).selectOption('last-year')
    await expect(page.getByRole('button', { name: 'Compare', exact: true })).toBeEnabled()
    compare.push(await until(page, { click: 'form button.rd-button' }, { selector: '.rd-compare', text: 'Difference' }))
  }
  note('compareYearsMs', compare)
  note('processorProbeAfterMs', [await probe(page)])
  await save(results, info.outputPath('research-desk.json'), '-desk.json')
})
