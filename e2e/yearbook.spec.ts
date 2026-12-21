import { expect, test, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { rowsOf } from './editorial-seed'
import { drawn } from './keepsakes-seed'
import { seedYear, wrapped } from './wrapped-seed'

/**
 * Life Wrapped: the studio, the kept book, the copy to share, the Almanac and the comparison. Set ATLAS_WRAPPED_ART
 * to a folder to keep pictures and PDFs.
 */
const art = process.env.ATLAS_WRAPPED_ART && resolve(process.env.ATLAS_WRAPPED_ART)
const shot = async (page: Page, name: string, fullPage = false) => {
  if (!art) return
  await mkdir(art, { recursive: true })
  await page.screenshot({ path: resolve(art, name + '.png'), fullPage })
}
const books = (page: Page) => rowsOf<Record<string, unknown>>(page, 'yearbooks')
const ready = async (page: Page) => { await expect(page.locator('.wr-spread .wr-leaf').first()).toBeVisible({ timeout: 30_000 }); await expect(page.locator('.wr-spread [role=status]')).toHaveCount(0, { timeout: 30_000 }); await drawn(page) }
const saved = (page: Page) => expect(page.locator('.wr-saved')).toHaveText('Saved', { timeout: 10_000 })
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Parts of the studio' }).getByRole('button', { name }).click()
const hindi = 'यह साल धीरे-धीरे खुला। पहले सर्दी की धुंध आई, फिर बारिश, और फिर वह खिड़की जिससे समुद्र दिखता था। मैंने सोचा था कि सब कुछ याद रहेगा, पर याद वही रहा जो किसी के साथ देखा।'
const letter = ['Dear 2031,', 'I did not expect to remember the tea stall more than the summit. Nobody took a picture of the moment itself, only of the steam.', hindi, 'What surprised me was how many of the good days had nothing written on them.\nI would like the next year to have more of those.', 'Yours, until the paper yellows'].join('\n\n')
/** Every page of a book is laid out, and nothing in it is cut off. */
async function leavesOf(page: Page) {
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await expect(page.locator('.wr-printing .wr-leaf').first()).toBeAttached({ timeout: 30_000 })
  const found = await page.locator('.wr-printing .wr-leaf').evaluateAll((all) => all.map((leaf) => {
    const cut = [...leaf.querySelectorAll<HTMLElement>('.wr-text, .wr-written, .wr-text-words, .wr-columns > div, .wr-cover-words, .wr-words, .wr-marks li, .wr-ledger')].filter((x) => { const box = x.getBoundingClientRect(), page = leaf.getBoundingClientRect(); return box.width > 0 && ((x.scrollHeight > x.clientHeight + 2 && getComputedStyle(x).overflowY !== "visible") || box.bottom > page.bottom + 1 || box.right > page.right + 1 || box.left < page.left - 1) })
    return { folio: (leaf as HTMLElement).dataset.page, kind: leaf.className, cut: cut.filter((x) => !x.closest('.wr-window') || x.matches('.wr-written')).map((x) => x.className), links: leaf.querySelectorAll('a, button').length, text: (leaf as HTMLElement).innerText }
  }))
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))
  expect(found.flatMap((l) => l.cut.map((c) => l.folio + ' ' + c))).toEqual([])
  expect(found.reduce((n, l) => n + l.links, 0)).toBe(0)
  return found
}

test('a yearbook is made, kept, revised and deleted', async ({ page }) => {
  test.setTimeout(240_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await seedYear(page, 'full')
  await page.goto(wrapped + '/studio/year/2031')
  await ready(page)
  // Looking at a studio writes nothing.
  expect(await books(page)).toHaveLength(0)
  await shot(page, 'studio_look')
  await tab(page, 'Words')
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('The year of the sea window')
  await page.getByRole('textbox', { name: 'Introduction', exact: true }).fill('Mostly small things, kept because they were small.\n\n' + hindi)
  await page.getByRole('textbox', { name: 'The letter', exact: true }).fill(letter)
  await saved(page)
  await drawn(page)
  await shot(page, 'studio_words')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('textbox', { name: 'The letter', exact: true })).toHaveValue('')
  await page.getByRole('textbox', { name: 'The letter', exact: true }).fill(letter)
  await tab(page, 'Chapters')
  await page.getByRole('button', { name: 'Move The Things I Made earlier' }).click()
  await page.getByRole('button', { name: 'A Year in Culture', exact: true }).click()
  await page.getByLabel('Its name').fill('पर्दे पर एक साल')
  await page.getByLabel('Your own line under it').fill('Two of these I would watch again tomorrow.')
  await shot(page, 'studio_chapters')
  await tab(page, 'Windows')
  await page.getByRole('button', { name: 'Close the window of June 2031' }).click()
  await page.getByRole('button', { name: 'Change February 2031' }).click()
  await page.waitForTimeout(300)
  await shot(page, 'studio_windows')
  await tab(page, 'Private')
  await page.getByRole('checkbox', { name: 'Life Admin' }).check()
  await page.getByRole('checkbox', { name: 'Life Admin' }).uncheck()
  await saved(page)
  const [draft] = await books(page)
  expect([draft.state, draft.title, (draft.titles as Record<string, string>).culture, (draft.order as string[]).slice(0, 4), draft.letter]).toEqual(['Draft', 'The year of the sea window', 'पर्दे पर एक साल', ['opening', 'mind', 'made', 'culture'], letter])
  // The draft is there again after the window is closed.
  await page.reload()
  await ready(page)
  await tab(page, 'Words')
  await expect(page.getByRole('textbox', { name: 'The letter', exact: true })).toHaveValue(letter)
  const leaves = await leavesOf(page)
  expect(leaves.length % 2).toBe(0)
  expect(leaves.map((l) => l.text).join(' ')).toContain('Yours, until the paper yellows')
  await tab(page, 'Keep')
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByText('Kept. It stays as it is today.')).toBeVisible({ timeout: 30_000 })
  const [kept] = await books(page)
  expect([kept.state, (kept.photoIds as string[]).length, (kept.removed as string[]).length]).toEqual(['Kept', 9, 0])
  await ready(page)
  expect((kept.layout as { removed: string[] }).removed).toContain('window:2031-06-01')
  await expect(page.getByRole('heading', { name: 'Changed in Atlas since then' })).toHaveCount(0)
  await shot(page, 'kept_book')
  await page.getByRole('link', { name: 'Prepare a copy to share' }).click()
  await expect(page.getByRole('heading', { name: 'A copy to share' })).toBeVisible()
  await ready(page)
  const shared = (await leavesOf(page)).map((l) => l.text).join(' ')
  expect(shared).not.toContain('The year of the sea window')
  expect(shared).not.toContain('Dear 2031')
  expect(shared).toContain('The Salt Cartographer')
  await shot(page, 'share')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save the page on show as an image' }).click()
  expect((await download).suggestedFilename()).toBe('atlas-yearbook-page-1.png')
  await page.getByRole('link', { name: 'Back to the book' }).click()
  await expect(page.getByRole('heading', { name: 'This book' })).toBeVisible()
  await ready(page)
  // A record changes afterwards. The book says so and stays as it is.
  await page.evaluate(() => new Promise<void>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => { const tx = o.result.transaction('books', 'readwrite'), s = tx.objectStore('books'), q = s.get('done0'); q.onsuccess = () => s.put({ ...q.result, title: 'Renamed afterwards' }); tx.oncomplete = () => { o.result.close(); ok() } } }))
  await page.reload()
  await ready(page)
  await expect(page.getByRole('heading', { name: 'Changed in Atlas since then' })).toBeVisible()
  await expect(page.getByText('1 book changed')).toBeVisible()
  expect((await leavesOf(page)).map((l) => l.text).join(' ')).not.toContain('Renamed afterwards')
  await page.getByRole('button', { name: 'Make a revised copy' }).click()
  await ready(page)
  await expect(page.getByText('Your records have changed since this draft was made.')).toBeVisible()
  await page.getByRole('button', { name: 'Use the records as they are now' }).click()
  await saved(page)
  const both = await books(page)
  expect(both).toHaveLength(2)
  expect(both.find((b) => b.id !== kept.id)?.removed).toContain('window:2031-06-01')
  expect(both.find((b) => b.id === kept.id)).toEqual(kept)
  expect(both.find((b) => b.id !== kept.id)).toMatchObject({ state: 'Draft', revises: kept.id, letter })
  expect(JSON.stringify(both.find((b) => b.id !== kept.id))).toContain('Renamed afterwards')
  // The cabinet shows a spine. Deleting the book leaves every record.
  await page.goto('./#/atlas/keepsakes')
  await expect(page.locator('.wr-spine')).toHaveText('2031')
  await expect(page.locator('.wr-shelf')).not.toContainText('The year of the sea window')
  await expect(page.getByText('The cabinet is empty.')).toHaveCount(0)
  await shot(page, 'cabinet')
  await page.goto(wrapped + '/book/' + (kept.id as string))
  await page.getByRole('button', { name: 'Delete this yearbook…' }).click()
  await page.getByRole('button', { name: 'Delete yearbook' }).click()
  await expect(page.getByRole('heading', { name: 'Life Wrapped' })).toBeVisible()
  await shot(page, 'threshold', true)
  expect((await books(page)).map((b) => b.state)).toEqual(['Draft'])
  expect([(await rowsOf(page, 'books')).length, (await rowsOf(page, 'memories')).length]).toEqual([27, 10])
  expect(errors).toEqual([])
})

test('figures, two periods side by side, and the studio on a phone', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await seedYear(page, 'full')
  await page.goto(wrapped + '/almanac/year/2031')
  const row = page.getByRole('button', { name: /^Books completed/ })
  await expect(row).toContainText('26', { timeout: 30_000 })
  await row.click()
  await expect(page.locator('.wr-behind')).toContainText('26 records', { timeout: 10_000 })
  await shot(page, 'almanac', true)
  await page.goto(wrapped + '/compare/quarter/2031-4')
  await expect(page.locator('.wr-diptych figure')).toHaveCount(2, { timeout: 30_000 })
  await drawn(page)
  await expect(page.locator('.wr-diptych figcaption strong')).toHaveText(['July to September 2031', 'October to December 2031'])
  await shot(page, 'compare', true)
  for (const [name, path] of [['studio', '/studio/year/2031'], ['almanac', '/almanac/year/2031'], ['compare', '/compare/month/2031-10'], ['threshold', '']]) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(wrapped + path)
    if (name === 'studio') await ready(page)
    else await expect(page.locator(name === 'almanac' ? '.wr-figures' : name === 'compare' ? '.wr-diptych' : '.wr-times').first()).toBeVisible({ timeout: 30_000 })
    await drawn(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await shot(page, 'phone_' + name, true)
  }
})

/** Each page of a book for inspection, and the real PDF of it. */
const looks: [name: string, kind: 'full' | 'sparse', edition: string, theme: string, backgrounds: boolean][] = [
  ['almanac', 'full', 'almanac', 'Dark', false], ['exhibition', 'full', 'exhibition', 'Light', true], ['night', 'full', 'night', 'Dark', false], ['monsoon', 'sparse', 'monsoon', 'Light', false], ['matchbox', 'full', 'matchbox', 'Light', true], ['cinema', 'sparse', 'cinema', 'Dark', false], ['sparse', 'sparse', 'almanac', 'Light', false],
]
for (const [name, kind, edition, theme, backgrounds] of looks) test('a printed book, ' + name, async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await seedYear(page, kind)
  await page.evaluate((theme) => new Promise<void>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => { const tx = o.result.transaction('settings', 'readwrite'), s = tx.objectStore('settings'), q = s.get('preferences'); q.onsuccess = () => s.put({ ...q.result, theme }); tx.oncomplete = () => { o.result.close(); ok() } } }), theme)
  await page.goto(wrapped + '/studio/year/2031')
  await page.reload()
  await ready(page)
  await page.locator('.wr-editions button').nth(['almanac', 'exhibition', 'night', 'monsoon', 'matchbox', 'cinema'].indexOf(edition)).click()
  await tab(page, 'Words')
  if (kind === 'full') { await page.getByRole('textbox', { name: 'The letter', exact: true }).fill(letter); await page.getByRole('textbox', { name: 'Introduction', exact: true }).fill(hindi) }
  if (name === 'night') { await page.getByRole('textbox', { name: 'Title', exact: true }).fill('समुद्र वाली खिड़की का साल'); await page.getByRole('textbox', { name: 'The letter', exact: true }).fill(Array(7).fill(hindi).join('\n\n')) }
  if (kind === 'sparse') await page.getByRole('textbox', { name: 'The letter', exact: true }).fill('A quiet year. I am glad of it.')
  await saved(page)
  await ready(page)
  const leaves = await leavesOf(page)
  if (!art) return
  await mkdir(art, { recursive: true })
  await writeFile(resolve(art, 'book_' + name + '.pdf'), await page.pdf({ preferCSSPageSize: true, printBackground: backgrounds }))
  expect(leaves.length).toBeGreaterThan(8)
})
