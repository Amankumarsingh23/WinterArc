import { expect, type Locator, type Page } from '@playwright/test'
import { put, rowsOf, seedEditorial } from './editorial-seed'

const T = '2031-05-14T03:00:00.000Z'
const stamp = (id: string) => ({ id, created: T, updated: T })
export const root = './#/atlas/keepsakes'
export type Kept = Record<string, unknown> & { id: string; title: string; state: string; kind: string; design: string; updated: string; favorite: boolean; revises?: string; leaves: { date: string; items: { kind: string; text?: string }[]; figures: { metric: string; value: number }[]; photos: { id: string; caption: string; print: string }[] }[] }
export const keepsakes = (page: Page) => rowsOf<Kept>(page, 'keepsakes')

/**
 * The editorial fixture, with days of every kind on top. Today is 20 June 2031.
 * 7 May: reading only. 31 May: the busy day. 24 May: five photographs, p10 to p14. 2 March 1998: one old record.
 * 10 May has records in 2030 and 2031. 29 February 2028 has one record.
 */
export async function seedKeepsakes(page: Page) {
  await seedEditorial(page)
  const life = (id: string, title: string, start: string, extra = {}) => ['lifeEntries', { ...stamp(id), kind: 'Milestone', title, start, beginDay: start.padEnd(10, '-01'), body: '', chapters: [], refs: [], tags: [], favorite: false, featured: false, first: false, order: 0, ongoing: false, ...extra }] as [string, Record<string, unknown>]
  const place = (id: string, title: string) => ['places', { ...stamp(id), title, category: 'Town', status: 'Visited', address: '', motivation: '', description: '', tags: [], favorite: false, archived: false, local: false, home: false }] as [string, Record<string, unknown>]
  const stop = (id: string, placeId: string, date: string, photoIds: string[]) => ({ id, placeId, date, activity: '', journal: '', highlight: '', dish: '', foodNote: '', photoIds })
  await put(page, [
    life('old', 'Moved to the house by the hill', '1998-03-02'),
    life('leap', 'A walk on the leap day', '2028-02-29'),
    life('y30', 'Planted the neem tree', '2030-05-10'),
    life('hi', 'पहली कविता छपी', '2031-05-31', { body: 'उस दिन घर में सबने मिलकर खीर बनाई।\n\nThe paper smelled of fresh ink.' }),
    ['books', { ...stamp('b4'), title: 'A Small History of Lighthouses', author: 'Nora Vale', category: 'History', total: 240, starting: 0, current: 240, start: '2030-04-01', status: 'Completed', completed: '2030-05-10' }],
    ['reading', { ...stamp('r30'), date: '2030-05-10', bookId: 'b4', from: 200, to: 240, pages: 40, minutes: 55, chapters: [] }],
    ['media', { ...stamp('f9'), title: 'The Quiet Harbour', type: 'Movie', status: 'Completed', completed: '2031-05-31', rating: 8, review: 'I kept thinking about the last boat leaving without its lights.' }],
    ['watch', { ...stamp('w9'), mediaId: 'f9', date: '2031-05-31', outcome: 'completed', minutes: 112 }],
    ['problems', { ...stamp('p-x'), title: 'Longest fictional path', platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [], favourite: false }],
    ['attempts', { ...stamp('a-x'), problemId: 'p-x', date: '2031-05-31', outcome: 'Solved', source: 'Manual', minutes: 35 }],
    ['learning', { ...stamp('l-x'), skillId: 'k1', date: '2031-05-31', status: 'Learning', kind: 'session', conceptIds: ['k1'], minutes: 45 }],
    ['commonplace', { ...stamp('cp31'), bookId: 'b1', kind: 'Passage', date: '2031-05-31', text: 'What a system forgets is as designed as what it remembers.' }],
    ['journal', { ...stamp('j31'), arcId: 'arc', date: '2031-05-31', mood: 'Calm', notes: 'SECRET journal line for the last of May' }],
    place('north', 'North Beach'), place('fort', 'The Old Fort'),
    ['journeys', { ...stamp('shore'), title: 'Three days along the northern shore', status: 'Completed', start: '2031-05-10', end: '2031-05-12', days: ['2031-05-10', '2031-05-12'], stops: [stop('s1', 'north', '2031-05-10', ['p3']), stop('s2', 'fort', '2031-05-12', ['p4'])], itinerary: '', transport: '', companions: '', lessons: '', archived: false }],
    ['journeys', { ...stamp('dreamt'), title: 'A crossing not yet made', status: 'Planned', start: '2031-05-31', end: '2031-06-30', days: [], stops: [stop('s1', 'north', '2031-05-31', [])], itinerary: '', transport: '', companions: '', lessons: '', archived: false }],
  ])
  await page.evaluate(async (T) => {
    const db = await new Promise<IDBDatabase>((ok, fail) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result); o.onerror = () => fail(o.error) })
    const all = ['The ferry at noon', 'Nets drying', 'Looking back from the point', 'Evening, almost still', 'The lamp room']
    const rows = await Promise.all(all.map(async (caption, i) => {
      const from = await new Promise<{ image: Blob; thumbnail: Blob }>((ok) => { const r = db.transaction('pictures').objectStore('pictures').get('memory/' + ['p2', 'p6', 'p4', 'p5', 'p7'][i]); r.onsuccess = () => ok(r.result) })
      return { caption, i, ...from }
    }))
    const tx = db.transaction(['memories', 'pictures'], 'readwrite')
    for (const { caption, i, image, thumbnail } of rows) {
      const id = 'p' + (10 + i)
      tx.objectStore('memories').put({ id, created: T, updated: T, kind: 'gallery', date: '2031-05-24', caption, location: '', tags: [], bytes: image.size + thumbnail.size })
      tx.objectStore('pictures').put({ id: 'memory/' + id, image, thumbnail })
    }
    await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onabort = () => fail(tx.error) })
    db.close()
  }, T)
  await page.reload()
}
export const sheets = (page: Page) => page.locator('.ka')
/** The studio has read its records, the page is drawn and nothing is in the way of keeping it. */
export const settled = async (page: Page) => {
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeEnabled({ timeout: 30_000 })
  await expect(sheets(page).first()).toBeVisible()
}
export async function keepIt(page: Page) {
  await settled(page)
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page).toHaveURL(/keepsakes\/item\//)
  await expect(sheets(page).first()).toBeVisible()
  return decodeURIComponent(page.url().split('/item/')[1])
}
export async function drawn(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (i) => i.decode().catch(() => {})))
  })
}
/** Anything on a sheet that leaves it, is cut off, is too small to read, or runs into its neighbour. */
export const faults = (sheet: Locator) => sheet.evaluate((node) => {
  const el = node as HTMLElement
  const out: string[] = [], scale = el.getBoundingClientRect().width / el.offsetWidth, edge = el.getBoundingClientRect()
  const text = [...el.querySelectorAll<HTMLElement>('h2, h3, p, dt, dd, figcaption, footer, .ka-kind, .ka-text')].filter((n) => n.innerText.trim() && n.getClientRects().length)
  for (const n of text) {
    const r = n.getBoundingClientRect(), size = (parseFloat(getComputedStyle(n).fontSize) * 72) / 96
    if (r.left < edge.left - 1 || r.right > edge.right + 1 || r.top < edge.top - 1 || r.bottom > edge.bottom + 1) out.push('outside: ' + n.innerText.slice(0, 40))
    if (n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).display !== 'inline') out.push('cut: ' + n.innerText.slice(0, 40))
    if (size < 7) out.push('small (' + size.toFixed(1) + 'pt): ' + n.innerText.slice(0, 40))
  }
  const leaves = [...text, ...el.querySelectorAll<HTMLElement>('img')].filter((n) => !text.some((m) => m !== n && n.contains(m)))
  leaves.forEach((a, i) => leaves.slice(i + 1).forEach((b) => {
    const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(), slack = 3 * scale
    if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > slack && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > slack) out.push('overlap: ' + (a.innerText || 'picture').slice(0, 30) + ' / ' + (b.innerText || 'picture').slice(0, 30))
  }))
  return out
})
