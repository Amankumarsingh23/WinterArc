import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

// Opt-in benchmark: DAY_BENCH=1. DAY_BENCH_BASELINE=1 limits it to steps that exist in Release 7,
// so baseline and candidate builds can be timed on the same machine with the same workspace.
// DAY_BENCH_OUT names the JSON results file.
const enabled = process.env.DAY_BENCH === '1'
const baseline = process.env.DAY_BENCH_BASELINE === '1'
const T = '2029-03-15'
test.skip(!enabled, 'Benchmark runs only with DAY_BENCH=1')

async function seed(page: Page) {
  return page.evaluate(async (T) => {
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const open = indexedDB.open('WinterArc')
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 320
    canvas.getContext('2d')!.fillRect(0, 0, 480, 320)
    const blob = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/jpeg'))
    const start = Date.parse('2021-01-01T00:00:00Z')
    const span = Date.parse('2031-05-20T00:00:00Z') - start
    let n = 0
    // Deterministic pseudo-random dates spread over ten years.
    const dateOf = (i: number, salt: number) =>
      new Date(start + ((i * 7919 + salt * 104729) % 3797) * 86400000).toISOString().slice(0, 10)
    void span
    const stamp = (id: string) => ({ id, created: '2031-01-01T00:00:00.000Z', updated: '2031-01-01T00:00:00.000Z' })
    async function fill(store: string, count: number, row: (i: number) => Record<string, unknown>) {
      for (let from = 0; from < count; from += 5000) {
        const tx = db.transaction([store], 'readwrite')
        const os = tx.objectStore(store)
        for (let i = from; i < Math.min(count, from + 5000); i++) os.put(row(i))
        await new Promise((ok, fail) => {
          tx.oncomplete = ok
          tx.onerror = () => fail(tx.error)
        })
        n += Math.min(count, from + 5000) - from
      }
    }
    await fill('books', 300, (i) => ({ ...stamp('b' + i), title: 'Fictional book ' + i, author: 'Author', category: 'Fiction', total: 300, starting: 0, current: 10, start: '2021-01-01', status: 'Reading' }))
    await fill('reading', 15000, (i) => ({ ...stamp('r' + i), date: i < 6 ? T : dateOf(i, 1), bookId: 'b' + (i % 300), from: 1, to: 20, pages: 20, chapters: [], minutes: 30 }))
    await fill('media', 1000, (i) => ({ ...stamp('m' + i), title: 'Fictional title ' + i, type: i % 3 ? 'Movie' : 'YouTube Video', status: 'Completed' }))
    await fill('watch', 8000, (i) => ({ ...stamp('w' + i), date: i < 4 ? T : dateOf(i, 2), mediaId: 'm' + (i % 1000), minutes: 40 }))
    await fill('problems', 2000, (i) => ({ ...stamp('p' + i), title: 'Fictional problem ' + i, platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [], favourite: false, identity: 'f:' + i }))
    await fill('attempts', 6000, (i) => ({ ...stamp('a' + i), problemId: 'p' + (i % 2000), date: i < 5 ? T : dateOf(i, 3), outcome: 'Solved', source: 'Manual', submission: 's' + i }))
    await fill('dsa', 3000, (i) => ({ ...stamp('d' + i), arcId: 'arc', date: i < 1 ? T : dateOf(i, 4), mode: 'Quick', count: 3 }))
    await fill('skills', 500, (i) => ({ ...stamp('k' + i), arcId: 'arc', domainId: 'dom', name: 'Fictional concept ' + i, status: 'Learning', description: '', notes: '', evidence: '', prerequisites: [], books: [], chapters: [], sessions: [], resource: '' }))
    await fill('learning', 6000, (i) => ({ ...stamp('l' + i), arcId: 'arc', skillId: 'k' + (i % 500), date: i < 3 ? T : dateOf(i, 5), kind: 'session', status: 'Learning', conceptIds: ['k' + (i % 500)], minutes: 25 }))
    await fill('memories', 5000, (i) => ({ ...stamp('ph' + i), galleryArcId: 'arc', kind: 'gallery', date: i < 12 ? T : dateOf(i, 6), caption: 'Fictional photo ' + i, location: '', tags: [], bytes: blob.size * 2 }))
    await fill('pictures', 12, (i) => ({ id: 'memory/ph' + i, image: blob, thumbnail: blob }))
    await fill('vitalityEntries', 6000, (i) => ({ ...stamp('v' + i), kind: 'water', date: i < 2 ? T : dateOf(i, 7), ml: 250 }))
    await fill('weight', 2000, (i) => ({ ...stamp('wt' + i), date: i < 1 ? T : dateOf(i, 8), kg: 70 }))
    await fill('journal', 2000, (i) => ({ ...stamp('j' + i), arcId: 'arc', date: i < 1 ? T : dateOf(i, 9), mood: 'Calm' }))
    await fill('activities', 1000, (i) => ({ ...stamp('ac' + i), arcId: 'arc', date: dateOf(i, 10), title: 'Fictional activity ' + i }))
    await fill('brainEntries', 3000, (i) => ({ ...stamp('n' + i), created: (i < 2 ? T : dateOf(i, 11)) + 'T06:00:00.000Z', kind: 'Note', title: 'Fictional note ' + i, body: '', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false }))
    await fill('moneyTransactions', 50000, (i) => {
      const date = i < 15 ? T : dateOf(i, 12)
      return { ...stamp('t' + i), date, type: 'Expense', status: 'Posted', tags: [], receipts: [], refs: [], notes: '', revision: 0, history: [], postings: [{ id: 'a', accountId: 'bank', amount: -1000, currency: 'INR' }, { id: 'b', categoryId: 'cat-misc', amount: 1000, currency: 'INR' }], accounts: ['bank'], categories: ['cat-misc'], holdings: [], accountDays: ['bank|' + date + '|t' + i], terms: [] }
    })
    db.close()
    return n
  }, T)
}

test('Day Machine on a 100,000-record fictional workspace', async ({ page }, info) => {
  test.setTimeout(900000)
  const results: Record<string, number | number[]> = {}
  async function time(key: string, work: () => Promise<unknown>, runs = 3) {
    const samples: number[] = []
    for (let i = 0; i < runs; i++) {
      const begin = Date.now()
      await work()
      samples.push(Date.now() - begin)
    }
    samples.sort((a, b) => a - b)
    results[key] = samples[Math.floor(samples.length / 2)]
    results[key + 'Samples'] = samples
  }
  await page.clock.setFixedTime(new Date('2031-05-20T06:30:00.000Z'))
  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  const begin = Date.now()
  results.records = await seed(page)
  results.seedMs = Date.now() - begin

  await time('homeStartupMs', async () => {
    await page.goto('about:blank')
    await page.goto('./#/atlas')
    await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
  })
  const open = async (url: string) => {
    await page.goto('about:blank')
    await page.goto(url)
  }
  await time('singleDayMs', async () => {
    await open('./#/atlas/calendar/day?date=' + T)
    await expect(page.getByRole('link', { name: 'Reading session', exact: true }).first()).toBeVisible()
    await expect(page.getByText('Reading this date…')).toHaveCount(0)
  })
  await time('weekMs', async () => {
    await open('./#/atlas/calendar?date=' + T + '&view=Week')
    await expect(page.getByRole('link', { name: 'Reading session', exact: true }).first()).toBeVisible()
    await expect(page.getByText('Reading this period…')).toHaveCount(0)
  })
  await time('monthMs', async () => {
    await open('./#/atlas/calendar?date=' + T + '&view=Month')
    await expect(page.getByRole('link', { name: 'Reading session', exact: true }).first()).toBeVisible()
    await expect(page.getByText('Reading this period…')).toHaveCount(0)
  })
  await time('documentedDayMs', async () => {
    await open('./#/atlas/calendar/day?date=' + T)
    await expect(page.getByRole('link', { name: 'Reading session', exact: true }).first()).toBeVisible()
    const heading = await page.getByRole('heading', { level: 1 }).textContent()
    const begin = Date.now()
    await page.getByRole('button', { name: 'Next documented day' }).click()
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(heading!)
    await expect(page.getByText('Reading this date…')).toHaveCount(0)
    results.documentedDayClickMs = Date.now() - begin
  })
  if (!baseline) {
    await time('summaryMs', async () => {
      await open('./#/atlas/calendar/day?date=' + T)
      await expect(page.locator('[data-provenance="press:literary:pages"]')).toBeVisible()
    })
    await time('worldGroupedMs', async () => {
      await open('./#/atlas/calendar/day?date=' + T)
      await expect(page.getByRole('heading', { name: 'MoneyOS', exact: true }).first()).toBeVisible()
      await expect(page.locator('.dm-world').first()).toBeVisible()
    })
    await time('timelineMs', async () => {
      await open('./#/atlas/calendar/day?date=' + T + '&view=timeline')
      await expect(page.getByRole('heading', { name: 'Through the day' })).toBeVisible()
    })
    await time('thumbnailsMs', async () => {
      await open('./#/atlas/calendar/day?date=' + T)
      // Some randomly dated fixture photos have no stored picture and show a placeholder instead.
      await page.waitForFunction(() => {
        const images = [...document.querySelectorAll<HTMLImageElement>('.dm-gallery img')]
        return images.length >= 6 && images.every((img) => img.complete && img.naturalWidth > 0)
      })
    })
  }
  const out = process.env.DAY_BENCH_OUT || info.outputPath('day-machine-bench.json')
  await writeFile(out, JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results))
})
