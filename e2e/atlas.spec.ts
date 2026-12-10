import { mkdir } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('Atlas capture uses the existing journal and keeps legacy hash routes working', async ({
  page,
}) => {
  await page.goto('./#/atlas')
  await expect(
    page.getByRole('heading', { level: 1, name: 'A life in progress.' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Quick capture' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Start tracking' }).click()
  await expect(dialog).toHaveAccessibleName('Quick log')
  await dialog.getByRole('button', { name: 'Journal', exact: true }).click()
  await dialog.getByLabel('Memorable moment').fill('A fictional Atlas evening')
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await expect(dialog).toHaveCount(0)

  await page.goto('./#/timeline')
  await expect(
    page.getByText('A fictional Atlas evening', { exact: true }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByText('A fictional Atlas evening', { exact: true }),
  ).toBeVisible()
  const routes = [
    ['/library', 'Library'],
    ['/dsa', 'DSA'],
    ['/cinema', 'Cinema'],
    ['/body', 'Body'],
    ['/insights', 'Insights'],
    ['/settings', 'Settings'],
    ['/personal/village', 'Winter Village'],
    ['/personal/memories', 'Memory Wall'],
    ['/personal/skills', 'Knowledge Universe'],
    ['/personal/letters', 'Time Capsule'],
  ]
  for (const [route, title] of routes) {
    await page.goto('./#' + route)
    await expect(
      page.getByRole('heading', { level: 1, name: title }),
    ).toBeVisible()
  }
  await page.getByRole('link', { name: 'Atlas home' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'A life in progress.' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Quick capture' }).click()
  await expect(dialog).toHaveAccessibleName('Quick log')
  await dialog.getByRole('button', { name: 'Done' }).click()
  await expect(page).toHaveURL(/#\/$/)
})

test('mobile launcher search and preferences persist, including on an offline reload', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('./#/atlas')
  const nav = page.getByRole('navigation', { name: 'Atlas navigation' })
  await nav.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: 'Show Memory Wall' }).uncheck()
  await page.getByRole('checkbox', { name: 'Favourite Time Capsule' }).check()
  await nav.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('link', { name: /Time Capsule/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Memory Wall/ })).toHaveCount(0)
  await nav.getByRole('link', { name: 'Launcher' }).click()
  await page
    .getByRole('searchbox', { name: 'Find a destination' })
    .fill('reading sessions')
  await expect(
    page.getByRole('link', { name: /Reading library/ }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /Time Capsule/ })).toHaveCount(0)
  await page.keyboard.press('Control+k')
  const switcher = page.getByRole('dialog', { name: 'Switch destination' })
  await expect(switcher.getByRole('searchbox')).toBeFocused()
  await switcher.getByRole('searchbox').fill('memory')
  await expect(switcher.getByText('No destinations found.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(switcher).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Launcher' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /Memory Wall/ })).toHaveCount(0)
  await nav.getByRole('link', { name: 'Settings' }).click()
  await expect(
    page.getByRole('checkbox', { name: 'Show Memory Wall' }),
  ).not.toBeChecked()
  await expect(
    page.getByRole('checkbox', { name: 'Favourite Time Capsule' }),
  ).toBeChecked()
})

test('Atlas desktop and mobile screenshots', async ({ page }, info) => {
  const dir = process.env.UPDATE_ATLAS_SCREENSHOTS
    ? 'docs/atlas'
    : info.outputPath('screenshots')
  await mkdir(dir, { recursive: true })
  for (const [mode, width, height] of [
    ['desktop', 1440, 940],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [route, heading] of [
      ['home', 'A life in progress.'],
      ['modules', 'Launcher'],
      ['settings', 'Settings'],
    ] as const) {
      await page.goto('./#/atlas' + (route === 'home' ? '' : '/' + route))
      await expect(
        page.getByRole('heading', { name: heading, level: 1 }),
      ).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({
        path: dir + '/' + route + '-' + mode + '.png',
        fullPage: true,
        animations: 'disabled',
        style:
          '@media (max-width:760px) { .atlas-shell { position:relative } .atlas-rail { position:absolute } }',
      })
    }
  }
})
