import { expect, type Page } from '@playwright/test'

export type StudioStage = 'Edition' | 'Evidence' | 'Departments' | 'Stories and photographs' | 'Writing' | 'Layout' | 'Review and publish'
/**
 * Opens one stage of the Editorial Studio. Releases before Phase 7A show everything on one page, so for
 * them there is nothing to open. That lets the upgrade tests drive an old and a new build the same way.
 */
export async function studioStage(page: Page, name: StudioStage) {
  await expect(page.getByRole('heading', { name: 'Editorial Studio' })).toBeVisible()
  const stage = page.getByRole('navigation', { name: 'Stages of this edition' }).getByRole('button', { name, exact: true })
  if (await stage.count()) {
    await stage.click()
    await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()
  }
}
/** Counts the records again and waits until it is done. */
export async function refreshReports(page: Page) {
  await studioStage(page, 'Evidence')
  await page.getByRole('button', { name: 'Refresh generated reports' }).click()
  await expect(page.getByText('Gathering records…')).toHaveCount(0)
}
export async function publishLocally(page: Page, headline: string) {
  await studioStage(page, 'Review and publish')
  await page.getByRole('button', { name: 'Publish locally' }).click()
  await expect(page.getByRole('button', { name: 'Publish locally' })).toHaveCount(0)
  await expect(page.locator('.press-newspaper').getByRole('heading', { name: headline, exact: true })).toBeVisible()
}
