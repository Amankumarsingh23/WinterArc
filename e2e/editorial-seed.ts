import { expect, type Page } from '@playwright/test'
import { seedEvidence } from './evidence-seed'

/** Rows written straight into the local database of a temporary browser profile. */
export async function put(page: Page, rows: [string, Record<string, unknown>][]) {
  await page.evaluate(async (list) => {
    const db = await new Promise<IDBDatabase>((ok, fail) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result); o.onerror = () => fail(o.error) })
    const tx = db.transaction([...new Set(list.map(([t]) => t))], 'readwrite')
    for (const [table, row] of list) tx.objectStore(table).put(row)
    await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onabort = () => fail(tx.error) })
    db.close()
  }, rows)
}
export async function rowsOf<T = Record<string, unknown>>(page: Page, table: string): Promise<T[]> {
  return page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((ok, fail) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result); o.onerror = () => fail(o.error) })
    const rows = await new Promise<unknown[]>((ok) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result) })
    db.close()
    return rows
  }, table) as Promise<T[]>
}
export const editionRow = async (page: Page, id: string) => (await rowsOf<Record<string, unknown>>(page, 'pressEditions')).find((r) => r.id === id)!

const T = '2031-05-14T03:00:00.000Z'
/** Nine fictional photographs: p1 to p5 are wide, p6 to p8 upright, p9 hidden. p1 has a caption. */
export const photoIds = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'] as const
export async function seedEditorial(page: Page) {
  await seedEvidence(page)
  await page.evaluate(async (T) => {
    const db = await new Promise<IDBDatabase>((ok, fail) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result); o.onerror = () => fail(o.error) })
    const skies = [['#f3d2a4', '#8fa9ad', '#42555a'], ['#cfdde3', '#7b98a8', '#2f4653'], ['#f0c9a6', '#a07b6b', '#46393a'], ['#d9dfd0', '#8ba287', '#3c4f3d'], ['#e6d3df', '#8f7f9c', '#3a3550']]
    const draw = async (n: number, w: number, h: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const c = canvas.getContext('2d')!, [a, b, g] = skies[n % skies.length]
      const sky = c.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, a)
      sky.addColorStop(0.7, b)
      c.fillStyle = sky
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#fdeecb'
      c.beginPath()
      c.arc(w * (0.2 + ((n * 17) % 60) / 100), h * 0.26, Math.min(w, h) * 0.07, 0, 7)
      c.fill()
      for (let layer = 0; layer < 4; layer++) {
        c.globalAlpha = 0.45 + layer * 0.18
        c.fillStyle = g
        c.beginPath()
        c.moveTo(0, h)
        for (let x = 0; x <= w; x += 4) c.lineTo(x, h * (0.5 + layer * 0.12) + Math.sin(x / (w * 0.09) + n + layer * 2) * h * 0.035 + Math.sin(x / (w * 0.031) + n * 3) * h * 0.012)
        c.lineTo(w, h)
        c.fill()
      }
      c.globalAlpha = 1
      const image = await new Promise<Blob>((ok) => canvas.toBlob((x) => ok(x!), 'image/jpeg', 0.85))
      const small = document.createElement('canvas')
      small.width = Math.round((w / Math.max(w, h)) * 320)
      small.height = Math.round((h / Math.max(w, h)) * 320)
      small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height)
      return { image, thumbnail: await new Promise<Blob>((ok) => small.toBlob((x) => ok(x!), 'image/jpeg', 0.8)) }
    }
    const pictures = await Promise.all(Array.from({ length: 9 }, (_, i) => (i < 5 || i === 8 ? draw(i, 1500, 1000) : draw(i, 1000, 1400))))
    const tx = db.transaction(['memories', 'pictures', 'books', 'reading', 'lifeEntries', 'journeys'], 'readwrite')
    const stamp = (id: string) => ({ id, created: T, updated: T })
    pictures.forEach((p, i) => {
      const id = 'p' + (i + 1)
      tx.objectStore('memories').put({ ...stamp(id), date: '2031-05-' + String(6 + i * 2).padStart(2, '0'), caption: i === 0 ? 'The shore path, early' : '', location: '', tags: [], bytes: p.image.size + p.thumbnail.size, ...(i === 8 ? { hidden: true, caption: 'SECRET hidden picture' } : {}) })
      tx.objectStore('pictures').put({ id: 'memory/' + id, ...p })
    })
    for (const [id, title, author] of [['b2', 'A Field Guide to Imagined Maps', 'Ellis Rowan'], ['b3', 'नदी की चिट्ठी', 'मीरा वर्मा']]) tx.objectStore('books').put({ ...stamp(id), title, author, category: 'Literature', total: 200, starting: 0, current: 200, start: '2030-11-01', status: 'Completed', completed: '2030-12-20' })
    tx.objectStore('lifeEntries').put({ ...stamp('ch-shore'), kind: 'Chapter', title: 'The shore years', body: '', start: '2030-11', end: '2031-05', beginDay: '2030-11-01', endDay: '2031-05-31', ongoing: false, favorite: false, first: false, order: 0, featured: false, chapters: [], tags: [], refs: [] })
    tx.objectStore('lifeEntries').put({ ...stamp('ms-page'), kind: 'Milestone', title: 'Finished the first notebook', body: '', start: '2031-05-20', beginDay: '2031-05-20', ongoing: false, favorite: false, first: true, order: 1, featured: false, chapters: [], tags: [], refs: [] })
    await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onabort = () => fail(tx.error) })
    db.close()
  }, T)
}

const base = {
  theme: 'Broadsheet', mode: 'Private', zone: 'Asia/Kolkata', subtitle: '', coverStory: '', captions: {}, back: '', articles: [], hiddenFigures: [], edits: {}, selections: [], excerpts: [], photoOrder: [],
  charts: true, reports: [], state: 'Draft', revision: 0, layoutVersion: 2, format: 'Classic', tone: 'Literary',
}
export const layouts = {
  broadsheet: { style: 'broadsheet', columns: 3, density: 'Balanced', hero: 'Above', photos: 'Medium', breaks: [] },
  journal: { style: 'journal', columns: 2, density: 'Balanced', hero: 'Plate', photos: 'Large', breaks: [] },
  literary: { style: 'literary', columns: 1, density: 'Airy', hero: 'Above', photos: 'Small', breaks: [] },
  collector: { style: 'collector', columns: 2, density: 'Balanced', hero: 'Plate', photos: 'Medium', breaks: [] },
}
/** A draft as the app stores it, with writing already in place. The Studio gathers its records when it is first opened. */
export async function draft(page: Page, id: string, fields: Record<string, unknown>) {
  const row = { ...base, id, created: T, updated: T, slot: id, number: 'D ' + id, kind: 'Custom', purpose: 'custom', layout: layouts.broadsheet, ...fields }
  await put(page, [['pressEditions', row]])
  return row
}
export const photo = (id: string) => 'photo:' + id

export const stage = async (page: Page, name: string) => {
  await page.getByRole('navigation', { name: 'Stages of this edition' }).getByRole('button', { name }).click()
  await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()
}
export const saved = (page: Page) => expect(page.locator('.st-status')).toHaveText('Saved')
/** Opens a seeded draft, waits for its records, and publishes it through the Studio. */
export async function publishDraft(page: Page, id: string) {
  await page.goto('./#/atlas/press/studio/' + id + '?stage=evidence')
  await expect(page.getByText(/This edition reports through/)).toBeVisible()
  await expect(page.locator('.st-desk').first()).toBeVisible()
  await stage(page, 'Review and publish')
  await page.getByRole('button', { name: 'Publish locally' }).click()
  await expect(page).toHaveURL(new RegExp('/issue/' + id + '$'))
  await expect(page.locator('.press-newspaper[data-ready]')).toBeVisible()
}
export async function printed(page: Page, id: string, paper = 'A4', path?: string, printBackground = true) {
  await page.goto('./#/atlas/press/issue/' + id + '/print')
  await page.getByLabel('Paper size').selectOption(paper)
  // Only the new layouts say when their photographs have arrived.
  await expect(page.locator('.press-newspaper:is([data-ready], :not(.tat))')).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (i) => i.decode()))
  })
  return page.pdf({ path, preferCSSPageSize: true, printBackground, tagged: true })
}

export const studio = './#/atlas/press/studio/'
export const monthly = { kind: 'Monthly', purpose: 'monthly', number: 'M 2031-05', period: { from: '2031-05-01', to: '2031-05-31' }, headline: 'A month by the harbour', sections: ['numbers', 'editorial', 'literary', 'cinema', 'photographs', 'back'] }
/** Opens a draft and waits until its first gathering is stored. */
export async function ready(page: Page, id: string) {
  await page.goto(studio + id + '?stage=evidence')
  await expect(page.locator('.st-desk').first()).toBeVisible()
  await saved(page)
}
/** Corrects one of the sixteen reading sessions of May, which had 20 pages. */
export const changeFirstOfMay = (page: Page, pages: number) => put(page, [['reading', { id: 'may-1', created: T, updated: T, date: '2031-05-01', bookId: 'b1', from: 0, to: 20, pages, minutes: 30, chapters: [] }]])
