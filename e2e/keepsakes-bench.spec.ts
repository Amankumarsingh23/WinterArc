import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { initialJs, noting, opening, prepare, probe } from './bench-tools'
import { put, rowsOf } from './editorial-seed'
import { drawn, root, sheets } from './keepsakes-seed'
import { site } from './two-builds'

/**
 * Opt-in benchmarks, KEEPSAKES_BENCH=1, on the fictional workspace of the 6D benchmarks (about 124,000 records).
 * KEEPSAKES_BENCH_BEFORE_DIST is a build of Phase 7A. The two builds take turns, so a change in processor speed
 * reaches both alike. KEEPSAKES_BENCH_OUT is a path prefix for the JSON results.
 */
test.skip(process.env.KEEPSAKES_BENCH !== '1', 'Benchmark runs only with KEEPSAKES_BENCH=1')
const old = process.env.KEEPSAKES_BENCH_BEFORE_DIST
const save = async (results: object, name: string, fallback: string) => {
  await writeFile(process.env.KEEPSAKES_BENCH_OUT ? process.env.KEEPSAKES_BENCH_OUT + name : fallback, JSON.stringify(results, null, 2) + '\n')
  console.log(JSON.stringify(results))
}
const timed = async (run: () => Promise<unknown>) => { const begin = Date.now(); await run(); return Date.now() - begin }

test('Phase 7A beside this build: Atlas Home and its first download', async ({ browser }, info) => {
  test.skip(!old, 'Set KEEPSAKES_BENCH_BEFORE_DIST')
  test.setTimeout(300_000)
  const sites = [await site(old!), await site('dist')]
  try {
    const builds = []
    for (const [i, name] of (['before', 'after'] as const).entries()) {
      const page = await (await browser.newContext({ baseURL: sites[i].url, serviceWorkers: 'block' })).newPage()
      builds.push({ page, name, dist: resolve(i ? 'dist' : old!), results: { records: await prepare(page) } as Record<string, unknown>, samples: {} as Record<string, number[]> })
    }
    for (let run = 0; run < 9; run++)
      for (const { page, samples } of run % 2 ? [...builds].reverse() : builds) {
        const open = opening(page), add = (key: string, value: number) => (samples[key] ??= []).push(value)
        add('processorProbeMs', await probe(page))
        add('homeStartupMs', await timed(async () => { await open('./#/atlas'); await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible() }))
        add('dayMachineMs', await timed(async () => { await open('./#/atlas/calendar/day?date=2026-05-12'); await expect(page.getByRole('heading', { name: 'The day in numbers' })).toBeVisible({ timeout: 60_000 }) }))
      }
    for (const { page, dist, results, samples } of builds) {
      for (const [k, v] of Object.entries(samples)) noting(results)(k, v)
      await opening(page)('./#/atlas')
      await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
      const js = await initialJs(page, dist)
      Object.assign(results, { initialJsBytes: js.raw, initialJsGzipBytes: js.gzip, keepsakeCodeOnHome: js.files.some((f) => /Keepsake|image-/i.test(f)) })
    }
    await save(Object.fromEntries(builds.map((b) => [b.name, b.results])), 'before-after.json', info.outputPath('before-after.json'))
  } finally { for (const s of sites) s.close() }
})

/** From one key press in the title to the frame that shows it. */
const keystroke = (page: Page) => page.evaluate(() => new Promise<number>((ok) => {
  const field = document.querySelector<HTMLInputElement>('.ks-panel input[maxlength="240"]')!, begin = performance.now()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, field.value + 'a')
  field.dispatchEvent(new Event('input', { bubbles: true }))
  requestAnimationFrame(() => setTimeout(() => ok(performance.now() - begin)))
}))

test('the studio and a cabinet of six hundred keepsakes in a large workspace', async ({ page }, info) => {
  test.setTimeout(300_000)
  const results: Record<string, unknown> = {}, note = noting(results), open = opening(page)
  results.records = await prepare(page)
  note('processorProbeMs', [await probe(page)])
  const T = '2026-06-01T00:00:00.000Z', day = '2026-05-12'
  await page.evaluate(async ([T, day]) => {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
    const draw = (n: number, w: number, h: number) => {
      canvas.width = w
      canvas.height = h
      for (let i = 0; i < 400; i++) {
        c.fillStyle = 'hsl(' + ((n * 37 + i) % 360) + ' 40% ' + (30 + (i % 50)) + '%)'
        c.fillRect((i * 97) % w, (i * 61) % h, w / 8, h / 8)
      }
      return new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/jpeg', 0.85))
    }
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    for (let n = 0; n < 24; n++) {
      const [w, h] = n % 3 ? [1920, 1280] : [1280, 1920], image = await draw(n, w, h), thumbnail = await draw(n, w / 6, h / 6)
      const tx = db.transaction(['memories', 'pictures'], 'readwrite')
      tx.objectStore('memories').put({ id: 'big' + n, created: T, updated: T, kind: 'gallery', date: day, caption: 'Plate ' + n, location: '', tags: [], bytes: image.size + thumbnail.size })
      tx.objectStore('pictures').put({ id: 'memory/big' + n, image, thumbnail })
      await new Promise((ok) => (tx.oncomplete = ok))
    }
    db.close()
  }, [T, day])

  const ready = async () => { await expect(page.getByRole('button', { name: 'Keep it' })).toBeEnabled({ timeout: 60_000 }); await expect(sheets(page).first()).toBeVisible() }
  const first: number[] = [], dates: number[] = []
  for (let run = 0; run < 5; run++) first.push(await timed(async () => { await open(root + '/portrait?date=' + day); await ready() }))
  note('firstPortraitMs', first)
  for (let n = 1; n <= 8; n++) dates.push(await timed(async () => { await page.getByLabel('Date', { exact: true }).fill('2026-04-' + String(n + 10)); await expect(sheets(page)).toContainText(n + 10 + ' April 2026') ; await ready() }))
  note('dateSwitchMs', dates)
  await page.getByLabel('Date', { exact: true }).fill(day)
  await ready()
  const photos: number[] = []
  for (let n = 0; n < 6; n++) photos.push(await timed(async () => { const count = await sheets(page).locator('img').count(); await page.locator('.ks-photos button[aria-pressed="false"]').first().click(); await expect(sheets(page).locator('img')).toHaveCount(count + 1); await drawn(page) }))
  note('photoSelectionMs', photos)
  const keys: number[] = []
  for (let n = 0; n < 12; n++) keys.push(await keystroke(page))
  note('keystrokeMs', keys)
  await page.getByLabel(/Allow more than one page/).check()
  await ready()
  note('keepMs', [await timed(async () => { await page.getByRole('button', { name: 'Keep it' }).click(); await expect(page).toHaveURL(/\/item\//); await expect(sheets(page)).toBeVisible() })])
  const id = decodeURIComponent(page.url().split('/item/')[1]), [row] = await rowsOf<Record<string, unknown>>(page, 'keepsakes')
  results.storedRowBytes = JSON.stringify(row).length

  await put(page, Array.from({ length: 600 }, (_, n) => {
    const date = `20${String(10 + (n % 17)).padStart(2, '0')}-${String((n % 12) + 1).padStart(2, '0')}-${String((n % 28) + 1).padStart(2, '0')}`, leaf = (row.leaves as { photos: unknown[] }[])[0]
    return ['keepsakes', { ...row, id: 'k' + n, mark: 'm' + n, title: 'Fictional keepsake ' + n, date, leaves: [{ ...leaf, date, photos: leaf.photos.slice(n % 6, (n % 6) + 1) }], photoIds: ['big' + (n % 6)] }]
  }))
  const cabinet: number[] = [], reopen: number[] = [], prepareCopy: number[] = [], image: number[] = [], years: number[] = [], rediscovered: number[] = []
  for (let run = 0; run < 5; run++) {
    cabinet.push(await timed(async () => { await open(root); await expect(page.locator('.ks-cover')).toHaveCount(24); await expect(page.locator('.ks-cover img')).toHaveCount(24); await drawn(page) }))
    reopen.push(await timed(async () => { await open(root + '/item/' + id); await expect(sheets(page)).toBeVisible({ timeout: 60_000 }); await drawn(page) }))
    prepareCopy.push(await timed(async () => { await open(root + '/share/' + id); await expect(sheets(page)).toBeVisible({ timeout: 60_000 }) }))
    image.push(await timed(async () => { const done = page.waitForEvent('download'); await page.getByRole('button', { name: 'Save as image' }).click(); await done }))
  }
  for (let run = 0; run < 3; run++) {
    years.push(await timed(async () => { await open(root + '/then-and-now?date=' + day); await expect(page.locator('.ks-years > li').first()).toBeVisible({ timeout: 60_000 }) }))
    rediscovered.push(await timed(async () => { await open(root + '/remember'); await expect(page.getByRole('button', { name: 'Another day' })).toBeVisible({ timeout: 60_000 }) }))
  }
  note('cabinetStartupMs', cabinet)
  note('reopenMs', reopen)
  note('shareReviewMs', prepareCopy)
  note('imageExportMs', image)
  note('thenAndNowMs', years)
  note('rememberMs', rediscovered)
  await open(root + '/item/' + id)
  await expect(sheets(page)).toBeVisible()
  await drawn(page)
  const pdfs: number[] = []
  for (let run = 0; run < 3; run++) pdfs.push(await timed(async () => { results.pdfBytes = (await page.pdf({ preferCSSPageSize: true })).length }))
  note('pdfMs', pdfs)
  await save(results, 'studio.json', info.outputPath('studio.json'))
})
