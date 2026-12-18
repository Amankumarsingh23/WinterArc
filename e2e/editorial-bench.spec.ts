import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { initialJs, noting, opening, prepare, probe, until } from './bench-tools'
import { draft, layouts, put, rowsOf, saved, stage } from './editorial-seed'
import { studioStage } from './press-studio'
import { site } from './two-builds'

/**
 * Opt-in benchmarks, EDITORIAL_BENCH=1, on the fictional workspace of the 6D benchmarks (about 124,000 records).
 * EDITORIAL_BENCH_BEFORE_DIST is a build of atlas-release-8. The two builds take turns, so a change in processor
 * speed reaches both alike. EDITORIAL_BENCH_OUT is a path prefix for the JSON results.
 */
test.skip(process.env.EDITORIAL_BENCH !== '1', 'Benchmark runs only with EDITORIAL_BENCH=1')
const old = process.env.EDITORIAL_BENCH_BEFORE_DIST
const save = async (results: object, name: string, fallback: string) => {
  await writeFile(process.env.EDITORIAL_BENCH_OUT ? process.env.EDITORIAL_BENCH_OUT + name : fallback, JSON.stringify(results, null, 2) + '\n')
  console.log(JSON.stringify(results))
}
const T = '2026-06-01T00:00:00.000Z', period = { from: '2026-05-01', to: '2026-05-31' }
const sections = ['numbers', 'editorial', 'literary', 'cinema', 'coding', 'intellectual', 'vitality', 'photographs', 'arcs', 'letters', 'back']
/** A draft both builds can open: the original layout, nothing gathered yet. */
const original = (id: string, month: number) => ({ id, created: T, updated: T, slot: id, number: 'B ' + id, kind: 'Custom', period: { from: '2026-0' + month + '-01', to: '2026-0' + month + '-28' }, zone: 'Asia/Kolkata', headline: 'Benchmark ' + id, subtitle: '', coverStory: '', format: 'Classic', theme: 'Broadsheet', mode: 'Private', sections, hiddenFigures: [], edits: {}, articles: [], back: '', selections: [], excerpts: [], photoOrder: [], captions: {}, charts: true, reports: [], state: 'Draft', revision: 0, layoutVersion: 1 })
/** From one key press to the frame that shows it. */
const keystroke = (page: Page, label: string) => page.evaluate((text) => new Promise<number>((ok) => {
  const field = [...document.querySelectorAll('label')].find((l) => l.textContent?.startsWith(text))!.querySelector('textarea')!
  const begin = performance.now()
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, field.value + 'a')
  field.dispatchEvent(new Event('input', { bubbles: true }))
  requestAnimationFrame(() => setTimeout(() => ok(performance.now() - begin)))
}), label)

test('Release 8 beside this build', async ({ browser }, info) => {
  test.skip(!old, 'Set EDITORIAL_BENCH_BEFORE_DIST')
  test.setTimeout(600_000)
  const sites = [await site(old!), await site('dist')]
  try {
    const builds = await Promise.all((['before', 'after'] as const).map(async (name, i) => {
      const page = await (await browser.newContext({ baseURL: sites[i].url, serviceWorkers: 'block' })).newPage()
      return { name, page, dist: resolve(i ? 'dist' : old!), results: {} as Record<string, unknown>, samples: {} as Record<string, number[]> }
    }))
    for (const b of builds) {
      b.results.records = await prepare(b.page)
      await put(b.page, [0, 1, 2, 3, 4].map((n) => ['pressEditions', original('run' + n, n + 1)]))
    }
    for (let run = 0; run < 5; run++)
      for (const { page, samples } of run % 2 ? [...builds].reverse() : builds) {
        const open = opening(page), add = (key: string, value: number) => (samples[key] ??= []).push(value)
        add('processorProbeMs', await probe(page))
        let begin = Date.now()
        await open('./#/atlas')
        await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
        add('homeStartupMs', Date.now() - begin)
        begin = Date.now()
        await open('./#/atlas/press/studio/run' + run)
        await expect(page.getByRole('heading', { name: 'Editorial Studio' })).toBeVisible()
        add('studioStartupMs', Date.now() - begin)
        // The new Studio gathers a fresh draft by itself. Both are then asked to count once more.
        await expect(page.getByRole('button', { name: 'Refresh generated reports' })).toBeEnabled({ timeout: 60_000 })
        await page.waitForTimeout(500)
        begin = Date.now()
        await page.getByRole('button', { name: 'Refresh generated reports' }).click()
        // The old studio shows its articles when it has counted. The new one says so.
        await expect(page.locator('.st-changed').or(page.locator('summary').filter({ hasText: /^Edit article .*The Literary Review$/ })).first()).toBeVisible({ timeout: 60_000 })
        add('evidenceRefreshMs', Date.now() - begin)
        await studioStage(page, 'Writing')
        for (let n = 0; n < 5; n++) add('keystrokeMs', await keystroke(page, 'Cover story'))
      }
    for (const { page, dist, results, samples } of builds) {
      for (const [k, v] of Object.entries(samples)) noting(results)(k, v)
      await opening(page)('./#/atlas')
      await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
      const js = await initialJs(page, dist)
      Object.assign(results, { initialJsBytes: js.raw, initialJsGzipBytes: js.gzip, pressCodeOnHome: js.files.some((f) => /Press|Studio|Paper|bridge/i.test(f)) })
    }
    await save(Object.fromEntries(builds.map((b) => [b.name, b.results])), 'before-after.json', info.outputPath('before-after.json'))
  } finally { for (const s of sites) s.close() }
})

test('the Studio with sixty photographs and a full answer', async ({ page }, info) => {
  test.setTimeout(400_000)
  const results: Record<string, unknown> = {}, note = noting(results), open = opening(page)
  results.records = await prepare(page)
  note('processorProbeMs', [await probe(page)])
  await page.evaluate(async (T) => {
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
    for (let n = 0; n < 60; n++) {
      const [w, h] = n % 3 ? [1920, 1280] : [1280, 1920], image = await draw(n, w, h), thumbnail = await draw(n, w / 6, h / 6)
      const tx = db.transaction(['memories', 'pictures'], 'readwrite')
      tx.objectStore('memories').put({ id: 'big' + n, created: T, updated: T, kind: 'gallery', date: '2026-05-' + String((n % 31) + 1).padStart(2, '0'), caption: 'Plate ' + n, location: '', tags: [], bytes: image.size + thumbnail.size })
      tx.objectStore('pictures').put({ id: 'memory/big' + n, image, thumbnail })
      await new Promise((ok) => (tx.oncomplete = ok))
    }
    db.close()
  }, T)
  const ids = Array.from({ length: 60 }, (_, n) => 'big' + n), story = Array.from({ length: 60 }, (_, n) => 'Paragraph ' + (n + 1) + '. The fictional editor walked along the shore, put the notebook away, and came back with the next page in mind.').join('\n\n')
  const base = { kind: 'Custom', purpose: 'custom', period, sections, format: 'Collector' }
  await draft(page, 'photos', { ...base, headline: 'Choosing photographs' })
  await draft(page, 'large', { ...base, period: { ...period, to: '2026-05-30' }, headline: 'A large edition', layout: layouts.collector, coverStory: story, cover: 'big1', photoOrder: ids, articles: Array.from({ length: 20 }, (_, n) => ({ id: 'a' + n, kind: 'article', title: 'Article ' + n, body: story.slice(0, 4000), sensitive: false, department: 'editorial' })) })

  await open('./#/atlas/press/studio/photos')
  await expect(page.locator('.st-desk').first()).toBeVisible({ timeout: 60_000 })
  await saved(page)
  await stage(page, 'Stories and photographs')
  await expect(page.locator('.st-ideas li').first()).toBeVisible()
  const picks: number[] = []
  for (let n = 1; n <= 5; n++) {
    const begin = Date.now()
    await page.locator('.st-ideas li').first().getByRole('button').click()
    await expect(page.locator('.st-photos > li')).toHaveCount(n)
    await expect(page.locator('.st-photos > li').last().locator('img').first()).toBeVisible()
    picks.push(Date.now() - begin)
  }
  note('photoSelectionMs', picks)
  await saved(page)

  // The largest answer the contract allows: twelve articles. The time includes building the evidence again.
  await stage(page, 'Writing')
  await page.getByRole('button', { name: 'Work with an outside writing assistant' }).click()
  await expect(page.getByRole('button', { name: 'Prepare the prompt' })).toBeEnabled()
  note('promptMs', [await until(page, { click: 'button', text: 'Prepare the prompt' }, { selector: '.st-outbound', text: 'BEGIN EVIDENCE' })])
  await page.getByLabel('I have read this text and want to share it').check()
  await page.getByRole('button', { name: 'I copied it myself' }).click()
  await saved(page)
  const bridge = (await rowsOf<{ id: string; bridge?: { request: string; fingerprint: string; evidence: { ref: string; value?: number | null }[] } }>(page, 'pressEditions')).find((r) => r.id === 'photos')!.bridge!
  const metric = bridge.evidence.find((e) => typeof e.value === 'number')!, checks: number[] = []
  for (let run = 0; run < 3; run++) {
    await page.getByLabel('Answer from the assistant').fill(JSON.stringify({ contract: 'atlas-editorial-response', version: 1, edition: bridge.request, evidence: bridge.fingerprint, articles: Array.from({ length: 12 }, (_, n) => ({ id: 'r' + run + n, kind: 'article', department: 'editorial', headline: 'Draft ' + run + n, body: story.slice(0, 11_000), claims: [{ metric: metric.ref, value: metric.value }] })) }))
    const begin = Date.now()
    await page.getByRole('button', { name: 'Check this answer' }).click()
    await expect(page.locator('.st-proposal')).toHaveCount(12 * (run + 1), { timeout: 60_000 })
    checks.push(Date.now() - begin)
  }
  note('responseCheckMs', checks)
  await saved(page)

  await open('./#/atlas/press/studio/large')
  await expect(page.locator('.st-desk').first()).toBeVisible({ timeout: 60_000 })
  await saved(page)
  await stage(page, 'Writing')
  const keys: number[] = []
  for (let n = 0; n < 10; n++) keys.push(await keystroke(page, 'Cover story'))
  note('largeKeystrokeMs', keys)
  await saved(page)
  const previews: number[] = [], prints: number[] = [], pdfs: number[] = []
  const decoded = () => page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images, (i) => i.decode())) })
  for (let run = 0; run < 3; run++) {
    let begin = Date.now()
    await open('./#/atlas/press/issue/large')
    await expect(page.locator('.press-newspaper[data-ready]')).toBeVisible({ timeout: 60_000 })
    await decoded()
    previews.push(Date.now() - begin)
    begin = Date.now()
    await open('./#/atlas/press/issue/large/print')
    await expect(page.locator('.press-newspaper[data-ready]')).toBeVisible({ timeout: 60_000 })
    await decoded()
    prints.push(Date.now() - begin)
    begin = Date.now()
    results.pdfBytes = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).length
    pdfs.push(Date.now() - begin)
  }
  note('largePreviewMs', previews)
  note('printPreparationMs', prints)
  note('pdfMs', pdfs)
  await save(results, 'studio.json', info.outputPath('studio.json'))
})
