import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'

async function start(page: Page) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Arc name').fill('A quiet winter')
  await dialog.getByLabel('Display name').fill('Aman')
  await dialog.getByRole('button', { name: 'Start tracking' }).click()
  await expect(
    page.getByRole('heading', { name: 'Welcome back, Aman.' }),
  ).toBeVisible()
}
async function go(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Primary', exact: true })
    .getByRole('link', { name, exact: true })
    .click()
}
test('logs a day, edits history, and round-trips a backup', async ({
  page,
}, testInfo) => {
  await start(page)
  await go(page, 'Library')
  await page.getByRole('button', { name: 'Add book', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Title', { exact: true }).fill('Systems book')
  await dialog.getByLabel('Total pages').fill('200')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(
    page.getByRole('heading', { name: 'Systems book' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Add chapter' }).click()
  await dialog.getByLabel('Chapter title').fill('Storage')
  await dialog.getByLabel('First page').fill('1')
  await dialog.getByLabel('Last page').fill('20')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('button', { name: 'Log reading' }).click()
  await dialog.getByLabel('Last page finished in session').fill('20')
  await dialog.getByLabel('1. Storage').check()
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Pages 1–20 · Completed')).toBeVisible()
  await go(page, 'Library')
  await page.getByRole('button', { name: 'Add book', exact: true }).click()
  await dialog.getByLabel('Title', { exact: true }).fill('A novel')
  await dialog.getByLabel('Category').selectOption('Literature')
  await dialog.getByLabel('Total pages').fill('150')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(
    page.getByRole('heading', { name: 'A novel', exact: true }),
  ).toBeVisible()
  await go(page, 'Cinema')
  await page.getByRole('button', { name: 'Add title', exact: true }).click()
  await dialog.getByLabel('Title', { exact: true }).fill('A winter film')
  await dialog.getByLabel('Status').selectOption('Completed')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(
    page.getByRole('heading', { name: 'A winter film' }),
  ).toBeVisible()
  await go(page, 'Today')
  await page.getByRole('button', { name: 'Quick log', exact: true }).click()
  await dialog
    .getByRole('combobox', { name: 'Book', exact: true })
    .selectOption({ label: 'A novel' })
  await dialog.getByLabel('Last page finished in session').fill('12')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await expect(dialog.getByLabel('Last page already finished')).toHaveValue(
    '12',
  )
  await dialog.getByRole('button', { name: 'DSA', exact: true }).click()
  await dialog.getByLabel('Questions solved').fill('5')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await expect(
    dialog.getByRole('button', { name: 'Save changes' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Detailed', exact: true }).click()
  await dialog.getByLabel('Problem name').fill('Tree traversal')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await expect(dialog.getByLabel('Problem name')).toHaveValue('')
  await dialog.getByRole('button', { name: 'Cinema', exact: true }).click()
  await dialog.getByLabel('Minutes watched').fill('75')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await expect(dialog.getByLabel('Minutes watched')).toHaveValue('')
  await dialog.getByRole('button', { name: 'Body', exact: true }).click()
  await dialog.getByLabel('Night weight (kg)', { exact: true }).fill('71.25')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await expect(
    dialog.getByRole('button', { name: 'Save changes' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Journal', exact: true }).click()
  await dialog.getByLabel('Mood').selectOption('Calm')
  await dialog.getByLabel('Memorable moment').fill('Tea with friends')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await expect(
    dialog.getByRole('button', { name: 'Save changes' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await expect(page.locator('.metric-grid')).toContainText('20 pages')
  await expect(page.locator('.metric-grid')).toContainText('12 pages')
  await expect(page.locator('.metric-grid')).toContainText('5 problems')
  await expect(page.locator('.metric-grid')).toContainText('75 min')
  await expect(page.locator('.metric-grid')).toContainText('71.25 kg')
  await go(page, 'Insights')
  await expect(
    page.getByRole('heading', { name: 'Winter Wrapped' }),
  ).toBeVisible()
  await expect(page.getByText('First Chapter', { exact: true })).toBeVisible()
  const png = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PNG' }).click()
  expect((await png).suggestedFilename()).toBe('winter-arc-wrapped.png')
  await page.reload()
  await expect(
    page.getByText('Tea with friends', { exact: true }),
  ).toBeVisible()
  await go(page, 'Timeline')
  await page.getByRole('button', { name: 'Edit Tea with friends' }).click()
  await dialog.getByLabel('Date', { exact: true }).fill('2025-01-02')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText(/2 Jan 2025/)).toBeVisible()
  await page.getByRole('button', { name: 'Delete Tea with friends' }).click()
  await dialog.getByRole('button', { name: 'Delete entry' }).click()
  await expect(page.getByText('Tea with friends', { exact: true })).toHaveCount(
    0,
  )
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(
    page.getByText('Tea with friends', { exact: true }),
  ).toBeVisible()
  await go(page, 'Settings')
  const exporting = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const file = testInfo.outputPath('backup.json')
  await (await exporting).saveAs(file)
  await page.getByLabel('Import backup').setInputFiles(file)
  await expect(dialog).toContainText('2 books')
  await dialog.getByText('Replace all records', { exact: false }).click()
  await dialog.getByRole('button', { name: 'Confirm replace' }).click()
  await expect(page.locator('.toast')).toContainText('Backup restored')
  await go(page, 'Timeline')
  await expect(
    page.getByText('Tea with friends', { exact: true }),
  ).toBeVisible()
})
test('mobile navigation and local writes survive offline reload', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await start(page)
  const mobile = page.getByRole('navigation', { name: 'Mobile navigation' })
  await mobile.getByRole('button', { name: 'More' }).click()
  await page
    .getByRole('navigation', { name: 'More destinations' })
    .getByRole('link', { name: 'Body' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Body', exact: true }),
  ).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Body', exact: true }),
  ).toBeVisible()
  await mobile.getByRole('button', { name: 'Quick log' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Body', exact: true }).click()
  await dialog.getByLabel('Night weight (kg)', { exact: true }).fill('70.1')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await expect(
    dialog.getByRole('button', { name: 'Save changes' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await page.reload()
  await expect(page.getByText('70.1 kg', { exact: true }).first()).toBeVisible()
  for (const label of ['Today', 'Library', 'Timeline']) {
    await mobile.getByRole('link', { name: label, exact: true }).click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360)
  }
})
test('demo preview screenshots', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Try the demo' }).click()
  await expect(page.getByText('Demo workspace · sample data')).toBeVisible()
  await page.screenshot({
    path: info.outputPath('winter-desktop.png'),
    animations: 'disabled',
  })
  await page.setViewportSize({ width: 360, height: 800 })
  await page.screenshot({
    path: info.outputPath('winter-mobile.png'),
    animations: 'disabled',
  })
  await page.getByRole('button', { name: 'Exit demo', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Start your arc' }),
  ).toBeVisible()
})
