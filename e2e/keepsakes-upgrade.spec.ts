import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { seedEvidence } from './evidence-seed'
import { keepIt, keepsakes, root, seedKeepsakes, settled, sheets } from './keepsakes-seed'
import { dump, exportBackup, manifest, onboard, open, restoreBackup, site } from './two-builds'

/**
 * Workspaces and archives across the upgrade to Phase 7B, each side as its real production build on one origin.
 * ATLAS_RELEASE8_DIST is a build of tag atlas-release-8, ATLAS_PHASE7A_DIST one of ad79f0c, both with the Pages base.
 */
const candidate = resolve(process.env.ATLAS_CANDIDATE_DIST ?? 'dist')
const older = [
  { name: 'Phase 7B', dist: process.env.ATLAS_PHASE7B_DIST, zip: 23 },
  { name: 'Release 8', dist: process.env.ATLAS_RELEASE8_DIST, zip: 21 },
  { name: 'Phase 7A', dist: process.env.ATLAS_PHASE7A_DIST, zip: 22 },
]
test.use({ actionTimeout: 15_000 })

for (const { name, dist, zip: version } of older) {
  test(name + ': its workspace opens in place and its archive restores exactly', async ({ browser }, info) => {
    test.skip(!dist, 'Build ' + name + ' and set its folder')
    test.setTimeout(150_000)
    const web = await site(dist!)
    try {
      // The fixture writes rows loosely. One export and Replace gives them the form the app stores.
      const loose = await open(browser, web.url)
      await seedEvidence(loose.page)
      const first = await exportBackup(loose.page, info.outputPath('loose.zip'))
      await loose.context.close()
      const from = await open(browser, web.url)
      await onboard(from.page, 'To be replaced')
      await restoreBackup(from.page, first)
      const zip = await exportBackup(from.page, info.outputPath('older.zip')), written = await dump(from.page)
      expect((await manifest(zip)).version).toBe(version)
      if (version === 23) expect(written.keepsakes).toEqual([])
      else expect(written.keepsakes).toBeUndefined()

      // The same browser profile, after the deployment.
      web.serve(candidate)
      await from.page.goto('./#/atlas')
      await from.page.reload()
      await from.page.goto(root)
      await expect(from.page.getByText('The cabinet is empty.')).toBeVisible()
      expect(await dump(from.page)).toEqual({ ...written, keepsakes: [], yearbooks: [], yearbookStyles: [] })
      await from.context.close()

      const here = await open(browser, web.url)
      await onboard(here.page, 'To be replaced')
      await restoreBackup(here.page, zip)
      const { lastBackup, ...settings } = written.settings[0] as Record<string, unknown>
      expect(lastBackup).toBeTruthy()
      expect(await dump(here.page)).toEqual({ ...written, settings: [settings], keepsakes: [], yearbooks: [], yearbookStyles: [] })
      await here.context.close()
    } finally { web.close() }
  })

  test(name + ': refuses a Phase 7C archive before it changes anything', async ({ browser }, info) => {
    test.skip(!dist, 'Build ' + name + ' and set its folder')
    test.setTimeout(150_000)
    const web = await site(candidate)
    try {
      const here = await open(browser, web.url)
      await seedKeepsakes(here.page)
      await here.page.goto(root + '/portrait?date=2031-05-24')
      await settled(here.page)
      await here.page.getByLabel('Title', { exact: true }).fill('A day by the water')
      await keepIt(here.page)
      const newer = await exportBackup(here.page, info.outputPath('phase-7b.zip')), [kept] = await keepsakes(here.page)
      expect((await manifest(newer)).version).toBe(28)
      await here.context.close()

      // It restores here, into an empty profile, with the portrait and its photograph.
      const clean = await open(browser, web.url)
      await onboard(clean.page, 'To be replaced')
      await restoreBackup(clean.page, newer)
      expect(await keepsakes(clean.page)).toEqual([kept])
      await clean.page.goto(root + '/item/' + kept.id)
      await expect(sheets(clean.page)).toContainText('A day by the water')
      await expect(sheets(clean.page).locator('img')).toHaveCount(1)
      await clean.context.close()

      web.serve(dist!)
      const back = await open(browser, web.url)
      await onboard(back.page, 'Kept as it is')
      const safe = await dump(back.page)
      await back.page.goto('./#/settings')
      await back.page.getByLabel('Import backup').setInputFiles(newer)
      await expect(back.page.getByText('This ZIP backup version is unsupported.').first()).toBeVisible()
      await expect(back.page.getByRole('button', { name: 'Confirm replace' })).toHaveCount(0)
      expect(await dump(back.page)).toEqual(safe)
      await back.context.close()
    } finally { web.close() }
  })
}
