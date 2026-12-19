import { expect, test, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PNG } from './png-size'
import { put, rowsOf } from './editorial-seed'
import { drawn, faults, keepIt, root, seedKeepsakes, settled, sheets } from './keepsakes-seed'

/**
 * The fictional specimens of Phase 7B, made through the studio and then printed. Every sheet is checked for text
 * that leaves the page, is cut, is too small or overlaps. Set ATLAS_KEEPSAKE_ART to a folder to save them.
 */
const art = process.env.ATLAS_KEEPSAKE_ART && resolve(process.env.ATLAS_KEEPSAKE_ART)
const title = (page: Page, text: string) => page.getByLabel('Title', { exact: true }).fill(text)
const design = (page: Page, name: string) => page.getByRole('radio', { name }).check()
/** Chosen entries move to the top of their list, so the next one is always looked up again. */
const press = async (page: Page, what: string) => { const next = page.locator(what); while (await next.count()) await next.first().click() }
const choose = async (page: Page, name: RegExp) => { const box = page.getByRole('checkbox', { name }).first(); if (!(await box.isChecked())) await box.click(); await expect(box).toBeChecked() }
const personal = (page: Page) => page.getByLabel(/Also offer personal records/).check()
const specimens: { name: string; path: string; pages: number; make?: (page: Page) => Promise<void> }[] = [
  { name: 'quiet-reading-day', path: '/portrait?date=2031-05-07', pages: 1, make: (page) => design(page, 'Minimal') },
  { name: 'busy-day', path: '/portrait?date=2031-05-31', pages: 1, make: async (page) => {
    await personal(page)
    for (const text of [/The Quiet Harbour/, /Longest fictional path/, /पहली कविता छपी/]) await choose(page, text)
    await page.getByLabel('Use recorded words').selectOption({ value: 'commonplace:cp31' })
    await page.getByLabel('Reflection', { exact: true }).fill('A full day, and an unhurried one.')
  } },
  { name: 'no-photographs', path: '/portrait?date=2031-05-19', pages: 1 },
  { name: 'photographs', path: '/portrait?date=2031-05-24', pages: 1, make: async (page) => {
    await design(page, 'Scrapbook')
    await press(page, '.ks-photos button[aria-pressed="false"]')
    await title(page, 'A day by the water')
  } },
  { name: 'photographs-editorial', path: '/portrait?date=2031-05-24', pages: 1, make: async (page) => {
    await page.locator('.ks-photos button[aria-pressed="false"]').first().click()
    await page.getByLabel('Size').selectOption('Compact')
  } },
  { name: 'sparse-historical-day', path: '/portrait?date=1998-03-02', pages: 1, make: async (page) => {
    await choose(page, /Moved to the house/)
  } },
  { name: 'long-title', path: '/portrait?date=2031-05-11', pages: 1, make: (page) => title(page, 'The afternoon I finally sat down with the unfinished notebook, the cold tea and every letter I had been meaning to answer since the monsoon') },
  { name: 'mixed-hindi-english', path: '/portrait?date=2031-05-31', pages: 1, make: async (page) => {
    await personal(page)
    await choose(page, /पहली कविता छपी/)
    await title(page, 'पहली कविता, the first printed page')
    await page.getByLabel('Subtitle').fill('घर की मेज़ पर एक अख़बार')
    await page.getByLabel('Use recorded words').selectOption({ value: 'lifeEntries:hi' })
    await page.getByLabel('Reflection', { exact: true }).fill('उस शाम की रोशनी अब भी याद है।\n\nWe read it aloud twice, once in each language.')
  } },
  { name: 'journey-postcard', path: '/postcard?from=journey&id=shore', pages: 2, make: async (page) => {
    await page.getByRole('button', { name: 'North Beach' }).click()
    await page.getByLabel('Message').fill('We walked until the path ran out, then turned around and walked it again.\n\nThe fort was closed. It did not matter.')
  } },
  { name: 'milestone-postcard', path: '/postcard?from=milestone&id=lm1', pages: 2, make: async (page) => {
    await page.getByLabel('Message').fill('My voice shook for one minute and then it did not.')
    await page.getByLabel('Short reflection').fill('Keep the notes. Lose the slides.')
  } },
  { name: 'photograph-postcard-upright', path: '/postcard?from=photograph&id=p11', pages: 2, make: (page) => page.getByLabel('Message').fill('Nets drying, and nobody in a hurry.') },
  { name: 'lettered-postcard', path: '/postcard?from=experience&id=dr', pages: 2, make: async (page) => {
    await design(page, 'Lettering')
    await page.getByLabel('Size').selectOption('Large card')
    await page.getByLabel('Message').fill('It was cold, and then it was gold.')
  } },
  { name: 'then-and-now', path: '/comparison?then=2030-05-10&now=2031-05-10', pages: 1, make: async (page) => {
    for (const list of await page.getByRole('list', { name: 'Also recorded' }).all()) if (await list.getByRole('checkbox').count()) await list.getByRole('checkbox').first().click()
    await page.getByLabel('Reflection', { exact: true }).fill('The neem is taller than I am now.')
  } },
]
const pages = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length ?? 0

for (const s of specimens)
  test('specimen: ' + s.name, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width: 1440, height: 1000 })
    await seedKeepsakes(page)
    await page.goto(root + s.path)
    await settled(page)
    await s.make?.(page)
    await settled(page)
    const id = await keepIt(page)
    await drawn(page)
    for (const sheet of await sheets(page).all()) expect(await faults(sheet)).toEqual([])
    const save = async (name: string, data: Buffer) => { if (art) { await mkdir(art, { recursive: true }); await writeFile(resolve(art, name), data) } }
    await save(s.name + '-desktop.png', await page.screenshot({ fullPage: true }))
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: false, tagged: true })
    expect(pages(pdf)).toBe(s.pages)
    await save(s.name + '.pdf', pdf)
    await page.setViewportSize({ width: 390, height: 844 })
    await drawn(page)
    await save(s.name + '-phone.png', await page.screenshot({ fullPage: true }))
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await page.setViewportSize({ width: 1440, height: 1000 })
    // The copy for somebody else, with everything that may be ticked ticked, as an image.
    await page.goto(root + '/share/' + encodeURIComponent(id))
    await expect(page.getByRole('heading', { name: 'A copy to share' })).toBeVisible()
    await expect(sheets(page).first()).toBeVisible()
    await press(page, '.ks-picks input:not(:disabled):not(:checked)')
    await drawn(page)
    for (const button of await page.getByRole('button', { name: /as image$/ }).all()) {
      const downloading = page.waitForEvent('download')
      await button.click()
      const file = await downloading, data = await PNG.read(await file.path())
      expect(file.suggestedFilename()).toMatch(/^atlas-keepsake(-front|-back)?\.png$/)
      expect(data.width).toBeGreaterThan(1500)
      expect(data.text).toBe(false)
      await save(s.name + '-' + file.suggestedFilename().replace('atlas-keepsake', 'image'), data.bytes)
    }
  })

test('the rooms, in both themes and on a phone', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await seedKeepsakes(page)
  for (const path of ['/portrait?date=2031-05-24', '/portrait?date=2031-05-07', '/postcard?from=journey&id=shore', '/postcard?from=milestone&id=lm1', '/comparison?then=2030-05-10&now=2031-05-10', '/portrait?date=1998-03-02']) {
    await page.goto(root + path)
    await keepIt(page)
  }
  await page.getByRole('button', { name: /Favourite/ }).click()
  for (const theme of ['Dark', 'Light']) {
    const [row] = await rowsOf<Record<string, unknown>>(page, 'settings')
    await put(page, [['settings', { ...row, theme }]])
    for (const [size, width, height] of [['desktop', 1440, 1000], ['phone', 390, 844]] as const) {
      await page.setViewportSize({ width, height })
      await page.goto('./#/atlas')
      for (const [name, path] of [['cabinet', ''], ['studio', '/portrait?date=2031-05-31'], ['then-and-now-room', '/then-and-now?date=2031-05-10'], ['remember', '/remember']]) {
        await page.goto(root + path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect(page.locator('.ks main [role=status]').filter({ hasText: '…' })).toHaveCount(0)
        await drawn(page)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
        if (art) await page.screenshot({ path: resolve(art, 'room-' + name + '-' + theme.toLowerCase() + '-' + size + '.png'), fullPage: size === 'phone' && name !== 'studio' })
      }
    }
  }
})
