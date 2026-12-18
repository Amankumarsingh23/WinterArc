import { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { seed } from './bench-seed'

/** Shared by the opt-in benchmarks. */
export async function initialJs(page: Page, dist: string) {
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
export async function until(page: Page, action: { click?: string; text?: string; hash?: string }, done: { selector: string; text: string }) {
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

export const noting = (results: Record<string, unknown>) => (key: string, samples: number[]) => {
  const sorted = [...samples].sort((a, b) => a - b)
  results[key] = Math.round(sorted[Math.floor(sorted.length / 2)])
  results[key + 'Samples'] = samples.map(Math.round)
}
export const opening = (page: Page) => async (url: string) => {
  await page.goto('about:blank')
  await page.goto(url)
}
export async function prepare(page: Page) {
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
export const probe = (page: Page) => page.evaluate(() => {
  const begin = performance.now()
  let x = 0
  for (let i = 0; i < 1e8; i++) x = (x + i * 7) | 0
  return performance.now() - begin + x * 0
})
