import { offlineReady } from './offline-ready'
import { test, expect } from '@playwright/test'
test('Data Studio previews, imports and undoes offline', async ({
  page,
}, info) => {
  await page.goto('./#/settings/studio?dataset=media')
  await page
    .getByLabel('Paste CSV')
    .fill(
      'title,type,year,status\nNight Train,Movie,2023,Watchlist\nThe Orchard,Documentary,2025,Completed\nNight Train,Movie,2023,Watchlist\nFirst Light,Movie,unknown,Watchlist',
    )
  await page.getByRole('button', { name: 'Map columns' }).click()
  await page.getByRole('button', { name: 'Preview records' }).click()
  await expect(
    page.getByText('Duplicate in file', { exact: false }),
  ).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await offlineReady(page)
  await page.context().setOffline(true)
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    await page.screenshot({
      path: process.env.STUDIO_SHOTS
        ? 'docs/atlas/studio/' + width + '.png'
        : info.outputPath(width + '.png'),
      fullPage: true,
    })
  }
  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Confirm import (2)' }).click()
  await expect(
    page.getByText('Imported 2 records.', { exact: false }),
  ).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Batch undone.')).toBeVisible()
})
