import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { inflateSync } from 'node:zlib'
import { draft, editionRow, layouts, monthly, printed, publishDraft, put, rowsOf, seedEditorial } from './editorial-seed'
import { specimens } from './editorial-specimens'

/**
 * The eight specimen editions, each published through the Studio and printed by Chromium.
 * EDITORIAL_ARTIFACTS=1 keeps the PDFs and the screenshots in docs/atlas/editorial.
 */
const keep = process.env.EDITORIAL_ARTIFACTS === '1'
const pages = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length
/** The fewest and most pages each specimen may need. A quiet month stays on one page. */
const length: Record<string, [number, number]> = {
  'daily-gazette': [1, 1], 'sunday-edition': [2, 3], 'photo-feature': [3, 4], 'monthly-chronicle': [3, 4], 'intellectual-review': [3, 4], 'collectors-edition': [5, 6], 'sparse-no-photographs': [1, 1], 'hindi-english': [1, 2],
}
for (const [name, { paper, row }] of Object.entries(specimens))
  test('prints the ' + name + ' specimen on ' + paper, async ({ page }, info) => {
    test.setTimeout(90_000)
    const folder = keep ? resolve('docs/atlas/editorial/print') : info.outputPath('print')
    await mkdir(folder, { recursive: true })
    await page.setViewportSize({ width: 1280, height: 900 })
    await seedEditorial(page)
    await draft(page, name, row)
    await publishDraft(page, name)
    for (const [label, width] of [['desktop', 1280], ['mobile', 390]] as const) {
      await page.setViewportSize({ width, height: 900 })
      // Nothing may be wider than the screen: not a headline, a figure, a photograph or a table.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), label).toBeLessThanOrEqual(0)
      await page.locator('.press-newspaper').screenshot({ path: resolve(folder, name + '-' + label + '.png') })
    }
    await page.setViewportSize({ width: 1280, height: 900 })
    const pdf = await printed(page, name, paper, resolve(folder, name + '.pdf'))
    const [least, most] = length[name]
    expect(pages(pdf)).toBeGreaterThanOrEqual(least)
    expect(pages(pdf)).toBeLessThanOrEqual(most)
  })

/** Everything drawn in a PDF: page content and pictures, without its dates and ids. */
const drawn = (pdf: Buffer) => {
  const out: string[] = []
  for (let at = pdf.indexOf('stream\n'); at >= 0; at = pdf.indexOf('stream\n', at + 7)) {
    if (pdf.subarray(at - 3, at).toString() === 'end') continue
    const bytes = pdf.subarray(at + 7, pdf.indexOf('endstream', at))
    try { out.push(inflateSync(bytes).toString('latin1')) } catch { out.push(bytes.toString('latin1')) }
  }
  return out
}
const wear = async (page: Page, theme: 'Dark' | 'Light') => {
  const [settings] = await rowsOf(page, 'settings')
  await put(page, [['settings', { ...settings, theme }]])
  // The theme is put on when Atlas opens on one of its own pages, and stays on for the newspaper.
  await page.goto('./#/')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase())
}
const canvas = (page: Page) => page.evaluate(() => { const s = getComputedStyle(document.documentElement); return [s.colorScheme, s.backgroundColor] })

test('prints the same white paper in the dark and the light theme, with and without background graphics', async ({ page }) => {
  test.setTimeout(90_000)
  await seedEditorial(page)
  const words = { ...monthly, back: 'A closing note.', photoOrder: ['p1', 'p6'] }
  await draft(page, 'new', words)
  await draft(page, 'original', { ...words, slot: 'original', kind: 'Custom', purpose: undefined, tone: undefined, layout: undefined, layoutVersion: 1, theme: 'Illustrated' })
  await publishDraft(page, 'new')
  for (const id of ['new', 'original']) {
    const papers: Record<string, string[]> = {}
    for (const theme of ['Dark', 'Light'] as const) {
      await wear(page, theme)
      await page.goto('./#/atlas/press/issue/' + id + '/print')
      await expect(page.locator('.press-newspaper')).toBeVisible()
      const screen = await canvas(page)
      expect(screen).toEqual(theme === 'Dark' ? ['dark', 'rgb(16, 26, 39)'] : ['light', 'rgb(243, 237, 226)'])
      await page.emulateMedia({ media: 'print' })
      expect(await canvas(page)).toEqual(['light', 'rgb(255, 255, 255)'])
      await page.emulateMedia({ media: null })
      // The theme on screen is the one that was chosen.
      expect(await canvas(page)).toEqual(screen)
      for (const background of [true, false]) papers[theme + background] = drawn(await printed(page, id, 'A4', undefined, background))
    }
    expect(papers.Darktrue.length).toBeGreaterThan(3)
    for (const background of [true, false]) expect(papers['Dark' + background].join() === papers['Light' + background].join(), id + ', background graphics ' + background).toBe(true)
  }
})

test('prints the headline of the back page in every design, and nothing in its place when there is none', async ({ page }) => {
  test.setTimeout(90_000)
  await seedEditorial(page)
  const back = page.locator('.tat-desk-back')
  // One edition of a kind may be published for a period, so each design covers its own days.
  for (const [i, [style, layout]] of Object.entries(layouts).entries()) {
    await draft(page, style, { ...monthly, kind: 'Custom', period: { from: '2031-05-01', to: '2031-05-2' + i }, layout, back: 'The last words.', backTitle: 'What a Record Can Keep', backDeck: 'A closing note' })
    await publishDraft(page, style)
    await printed(page, style)
    await expect(back.getByRole('heading', { name: 'What a Record Can Keep', level: 3 })).toBeVisible()
    await expect(back.locator('.tat-deck')).toHaveText('A closing note')
    await expect(back.locator('.tat-body')).toHaveText('The last words.')
  }
  // The shareable view still leaves out the whole back page.
  await page.getByLabel('Show shareable view').check()
  await expect(back).toHaveCount(0)
  await expect(page.locator('.press-newspaper')).not.toContainText('What a Record Can Keep')

  // An edition published before the repair has no headline there. Its owner can add one in a corrected revision.
  await draft(page, 'plain', { ...monthly, back: 'The last words.' })
  await publishDraft(page, 'plain')
  await expect(back.locator('h3, .tat-deck, header')).toHaveCount(0)
  const before = await editionRow(page, 'plain')
  await page.getByRole('link', { name: 'Create corrected revision' }).click()
  await page.getByRole('navigation', { name: 'Stages of this edition' }).getByRole('button', { name: 'Writing' }).click()
  await page.getByLabel('Back page headline (optional)').fill('What a Record Can Keep')
  await page.getByRole('navigation', { name: 'Stages of this edition' }).getByRole('button', { name: 'Review and publish' }).click()
  await page.getByRole('button', { name: 'Publish corrected revision' }).click()
  await expect(back.getByRole('heading', { name: 'What a Record Can Keep', level: 3 })).toBeVisible()
  const after = await editionRow(page, 'plain')
  expect([after.back, after.published, after.headline, after.snapshot, after.revision]).toEqual([before.back, before.published, before.headline, before.snapshot, 1])
})
