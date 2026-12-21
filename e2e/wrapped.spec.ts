import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { drawn } from './keepsakes-seed'
import { landmarks, made, seedYear, windows, wrapped } from './wrapped-seed'

/**
 * Life Wrapped: the Journey. Set ATLAS_WRAPPED_ART to a folder to keep the pictures, and ATLAS_WRAPPED_EDITIONS to
 * choose the editions that are photographed.
 */
const art = process.env.ATLAS_WRAPPED_ART && resolve(process.env.ATLAS_WRAPPED_ART)
const editions = (process.env.ATLAS_WRAPPED_EDITIONS ?? 'almanac,exhibition').split(',')
const wall = (page: Page) => page.locator('.wr-wall')
const stand = (page: Page, left: number) => wall(page).evaluate((el, x) => { el.scrollLeft = x }, left)
const starts = (page: Page) => page.locator('.wr-chapter').evaluateAll((all) => all.map((c) => ({ id: c.id.slice(3), left: (c as HTMLElement).offsetLeft, width: (c as HTMLElement).offsetWidth })))
/** Walks from one end to the other, so that every chapter has been near and is open. */
async function walkThrough(page: Page) {
  await expect(page.locator('.wr-opening')).toBeAttached({ timeout: 30_000 })
  // Suspense can leave a hidden copy in the tree during a lazy import.
  await expect.poll(async () => (await starts(page)).every((c) => c.width > 0)).toBe(true)
  const before = await starts(page), width = page.viewportSize()!.width
  for (let x = 0; x < before.at(-1)!.left + width; x += width) { await stand(page, x); await page.waitForTimeout(60) }
  await expect(page.locator('.wr-curtain')).toHaveCount(0, { timeout: 30_000 })
  await expect(page.getByRole('status')).toHaveCount(0)
  await drawn(page)
  // A chapter opens at exactly the width its curtain had, so nothing moved under the reader.
  expect(await starts(page)).toEqual(before)
  return before
}

for (const kind of ['full', 'sparse'] as const) for (const [size, width, height] of [['desktop', 1440, 900], ['phone', 390, 844]] as const)
  test('a ' + kind + ' year on a ' + size, async ({ page }) => {
    test.setTimeout(240_000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height })
    await seedYear(page, kind)
    if (art) await mkdir(art, { recursive: true })
    for (const edition of editions) {
      await page.goto(wrapped + '/year/2031?edition=' + edition)
      const walls = await walkThrough(page), count = made[kind]
      expect(walls.map((w) => w.id)).toEqual(kind === 'full' ? ['opening', 'mind', 'culture', 'made', 'world', 'moments', 'motion', 'road', 'letter'] : ['opening', 'mind', 'culture', 'made', 'moments', 'motion', 'road', 'letter'])
      // One thing in the picture, and one button, for each record behind it.
      const things = (label: string) => page.getByRole('list', { name: label, exact: true }).getByRole('button')
      await expect(things('The books')).toHaveCount(count.books)
      await expect(things('The concepts')).toHaveCount(count.stars)
      await expect(page.locator('.wr-star')).toHaveCount(count.stars)
      await expect(page.locator('.wr-joined')).toHaveCount(count.joined)
      await expect(things('The titles')).toHaveCount(count.films)
      await expect(things('Finished projects')).toHaveCount(count.works)
      await expect(things('Places')).toHaveCount(count.visits)
      await expect(page.locator('.wr-pin')).toHaveCount(count.pins)
      await expect(page.locator('.wr-panes button')).toHaveCount(windows[kind])
      await expect(page.locator('.wr-moments image')).toHaveCount(windows[kind])
      await expect(page.locator('.wr-marks li')).toHaveCount(landmarks[kind])
      // The chapters stand edge to edge, and the line leaves one where it enters the next. It ends in the letter.
      const lines = await page.locator('.wr-chapter').evaluateAll((all) => all.map((c) => { const at = c.querySelector('.wr-line')!.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number); return { from: at.slice(0, 2), to: at.slice(-2) } }))
      walls.slice(1).forEach((c, i) => expect(c.left).toBe(walls[i].left + walls[i].width))
      lines.slice(1).forEach((l, i) => { expect(l.from).toEqual([0, lines[i].to[1]]); expect(lines[i].to[0]).toBeCloseTo(walls[i].width, 0) })
      // Landmark labels never cover one another.
      const boxes = await page.locator('.wr-marks a').evaluateAll((all) => all.map((a) => a.getBoundingClientRect().toJSON() as DOMRect))
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4).toBe(false)))
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      if (!art) continue
      for (const [i, w] of walls.entries()) for (let k = 0; k < Math.ceil(w.width / width - 0.02); k++) {
        await stand(page, Math.min(w.left + k * width, w.left + w.width - width))
        await page.waitForTimeout(90)
        await page.screenshot({ path: resolve(art, [kind, edition, size, i + 1 + '-' + w.id + (k ? '-' + (k + 1) : '')].join('_') + '.png') })
      }
    }
    expect(errors).toEqual([])
  })

test('keyboard and phone navigation with reduced motion, birthdays, arcs and an empty month', async ({ page }) => {
  test.setTimeout(120000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await seedYear(page, 'full')
  for (const [name, path] of [['birthday', '/birthday/2031?born=2000-02-29'], ['arc', '/arc/arc'], ['empty', '/month/2030-05']]) {
    await page.goto(wrapped + path)
    await expect(page.locator('.wr-opening')).toBeVisible()
    const menu = page.locator('.wr-menu summary')
    await menu.click()
    await expect(page.getByRole('combobox', { name: 'Edition' })).toHaveValue('almanac')
    await menu.click()
    await expect(page.locator('.wr-opening .wr-line').first()).toHaveCSS('animation-name', 'none')
    if (art) await page.screenshot({ path: resolve(art, 'phone_' + name + '.png') })
    await wall(page).press('ArrowRight')
    await expect.poll(() => wall(page).evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
    await wall(page).press('Home')
    await expect.poll(() => wall(page).evaluate((el) => el.scrollLeft)).toBe(0)
    await page.getByRole('button', { name: 'Walk on' }).click()
    await expect.poll(() => wall(page).evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
    await page.goto(wrapped)
    await expect(page.locator('.wr-times').first()).toBeVisible()
  }
})
