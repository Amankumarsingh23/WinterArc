import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { draft, printed, publishDraft, seedEditorial } from './editorial-seed'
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
