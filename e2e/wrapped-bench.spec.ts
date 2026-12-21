import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { prepare, opening, initialJs } from './bench-tools'
import { site } from './two-builds'
import { wrapped } from './wrapped-seed'

test('Life Wrapped on the large fictional workspace', async ({ browser }, info) => {
  const old = process.env.ATLAS_PHASE7B_DIST
  test.skip(!old || !process.env.WRAPPED_BENCH, 'Set WRAPPED_BENCH and ATLAS_PHASE7B_DIST')
  test.setTimeout(480000)
  const results: Record<string, unknown> = {}
  const save = () => writeFile(process.env.WRAPPED_BENCH || info.outputPath('wrapped.json'), JSON.stringify(results, null, 2))
  for (const [label, dist] of [['before', old!], ['after', resolve(process.env.ATLAS_CANDIDATE_DIST ?? 'dist')]]) {
    const web = await site(dist)
    const context = await browser.newContext({ baseURL: web.url, serviceWorkers: 'block', reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      const ms = async (key: string, action: () => Promise<unknown>) => {
        const start = Date.now()
        await action()
        results[key] = Date.now() - start
        await save()
      }
      results[label + 'Records'] = await prepare(page)
      for (let i = 1; i <= 3; i++) await ms(label + 'Home' + i, async () => {
        await opening(page)('./#/atlas')
        await expect(page.getByRole('heading', { name: 'A life in progress.' })).toBeVisible()
      })
      const js = await initialJs(page, dist)
      results[label + 'Bytes'] = [js.raw, js.gzip]
      results[label + 'WrappedOnHome'] = js.files.filter((f) => /LifeWrapped|Journey-|Yearbook|KeptBook/.test(f))
      await save()
      if (label === 'before') continue
      const open = (name: string, path: string, selector: string) => ms(name, async () => {
        await opening(page)(wrapped + path)
        await page.locator(selector).first().waitFor({ timeout: 90000 })
      })
      await open('annual', '/year/2025', '.wr-opening')
      await ms('chapter', async () => {
        await page.locator('.wr-wall').press('End')
        await page.locator('#wr-letter:not(.wr-curtain)').waitFor()
      })
      await open('monthly', '/month/2025-05', '.wr-opening')
      await open('comparison', '/compare/year/2025', '.wr-diptych figure')
      await open('lifetime', '/lifetime/all', '.wr-opening')
      await open('studio', '/studio/year/2025', '.wr-spread .wr-leaf')
      await ms('style', async () => {
        const choice = page.locator('.wr-editions button').nth(1)
        await choice.click()
        await expect(choice).toHaveAttribute('aria-pressed', 'true')
      })
      await page.getByRole('navigation', { name: 'Parts of the studio' }).getByRole('button', { name: 'Keep' }).click()
      await page.getByRole('button', { name: 'Keep it' }).click()
      await page.waitForURL('**/book/*')
      const kept = page.url()
      await ms('reopen', async () => {
        await opening(page)(kept)
        await page.locator('.wr-spread .wr-leaf').first().waitFor()
      })
      await ms('printPreparation', async () => {
        results.pages = await page.evaluate(async () => {
          await document.fonts.ready
          dispatchEvent(new Event('beforeprint'))
          const n = [...document.querySelectorAll('.wr-printing .wr-leaf')].filter((x) => x.getBoundingClientRect().height > 0).length
          dispatchEvent(new Event('afterprint'))
          return n
        })
        expect(results.pages).toBeTruthy()
      })
    } finally { await context.close(); web.close() }
  }
})
