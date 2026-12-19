import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { drawn } from './keepsakes-seed'
import { landmarks, seedYear, windows, wrapped } from './wrapped-seed'

/** Life Wrapped, the first three chapters. Set ATLAS_WRAPPED_ART to a folder to keep the pictures. */
const art = process.env.ATLAS_WRAPPED_ART && resolve(process.env.ATLAS_WRAPPED_ART)
const ready = async (page: Page) => {
  await expect(page.locator('#wr-road')).toBeAttached({ timeout: 30_000 })
  await expect(page.getByRole('status')).toHaveCount(0)
  await drawn(page)
}
const wall = (page: Page) => page.locator('.wr-wall')
const stand = (page: Page, left: number) => wall(page).evaluate((el, x) => { el.scrollLeft = x }, left)
const starts = (page: Page) => page.locator('.wr-chapter').evaluateAll((all) => all.map((c) => ({ left: (c as HTMLElement).offsetLeft, width: (c as HTMLElement).offsetWidth })))

for (const kind of ['full', 'sparse'] as const)
  test('a ' + kind + ' year, in two editions, on a desktop and a phone', async ({ page }) => {
    test.setTimeout(120_000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width: 1440, height: 900 })
    await seedYear(page, kind)
    if (art) await mkdir(art, { recursive: true })
    for (const [size, width, height] of [['desktop', 1440, 900], ['phone', 390, 844]] as const)
      for (const edition of ['almanac', 'exhibition']) {
        await page.setViewportSize({ width, height })
        await page.goto(wrapped + '/year/2031?edition=' + edition)
        await ready(page)
        // One button for each lit window and one entry for each landmark.
        await expect(page.locator('.wr-panes button')).toHaveCount(windows[kind])
        await expect(page.locator('.wr-marks li')).toHaveCount(landmarks[kind])
        await expect(page.locator('.wr-moments image')).toHaveCount(windows[kind])
        // The chapters stand edge to edge, and the line leaves one where it enters the next.
        const walls = await starts(page), lines = await page.locator('.wr-line').evaluateAll((all) => all.map((p) => { const d = p.getAttribute('d')!, at = d.match(/-?[\d.]+/g)!.map(Number); return { from: at.slice(0, 2), to: at.slice(-2) } }))
        walls.slice(1).forEach((c, i) => expect(c.left).toBe(walls[i].left + walls[i].width))
        lines.slice(1).forEach((l, i) => { expect(l.from).toEqual([0, lines[i].to[1]]); expect(lines[i].to[0]).toBe(walls[i].width) })
        // Landmark labels never cover one another.
        const boxes = await page.locator('.wr-marks a').evaluateAll((all) => all.map((a) => a.getBoundingClientRect().toJSON() as DOMRect))
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4).toBe(false)))
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
        if (!art) continue
        const name = [kind, edition, size].join('-'), road = walls[2]
        for (const [chapter, left] of [['1-opening', walls[0].left], ['2-moments', walls[1].left], ...Array.from({ length: Math.ceil(road.width / width) }, (_, i) => ['3-road-' + (i + 1), Math.min(road.left + i * width, road.left + road.width - width)])] as [string, number][]) {
          await stand(page, left)
          await page.waitForTimeout(120)
          await page.screenshot({ path: resolve(art, name + '-' + chapter + '.png') })
        }
      }
    expect(errors).toEqual([])
  })
