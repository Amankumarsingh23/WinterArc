import { offlineReady } from './offline-ready'
import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

test.use({ timezoneId: 'Asia/Kolkata' })

test('the bare production URL opens Atlas and mobile users can reach legacy Today', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('./?entry=release')
  await expect(page).toHaveURL(/\?entry=release#\/atlas$/)
  await expect(
    page.getByRole('heading', { name: 'A life in progress.' }),
  ).toBeVisible()
  await page
    .getByRole('link', { name: 'Winter Arc Today', exact: true })
    .click()
  await expect(page).toHaveURL(/#\/$/)
  await page.reload()
  await expect(page).toHaveURL(/#\/$/)
  await expect(
    page.getByRole('button', { name: 'Start your arc' }),
  ).toBeVisible()
})

test('Atlas capture uses the existing journal and keeps legacy hash routes working', async ({
  page,
}) => {
  await page.goto('./#/atlas')
  await expect(
    page.getByRole('heading', { level: 1, name: 'A life in progress.' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Winter Arc log' }).click()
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
  await page.getByRole('link', { name: 'Winter Arc log' }).click()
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
  await page.getByRole('checkbox', { name: 'Show Memory Lane' }).uncheck()
  await page.getByRole('checkbox', { name: 'Favourite Time Capsule' }).check()
  await nav.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('link', { name: /Time Capsule/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Memory Lane/ })).toHaveCount(0)
  await nav.getByRole('link', { name: 'Launcher' }).click()
  await page
    .getByRole('searchbox', { name: 'Find a destination' })
    .fill('reading sessions')
  await expect(
    page.getByRole('link', { name: /Reading library/ }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /Time Capsule/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'List', exact: true }).click()
  await expect(page.locator('.atlas-compact-worlds')).toBeVisible()
  await page.getByRole('link', { name: /Reading library/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Reading Room', level: 1 }),
  ).toBeVisible()
  await page.goto('./#/atlas/modules')
  await expect(page.locator('.atlas-compact-worlds')).toBeVisible()
  await page.keyboard.press('Control+k')
  const switcher = page.getByRole('dialog', { name: 'Command palette' })
  await expect(switcher.getByRole('combobox')).toBeFocused()
  await switcher.getByRole('combobox').fill('memory')
  await expect(switcher.getByRole('option', { name: /Memory Lane|photograph|gallery/ })).toHaveCount(0)
  await expect(switcher.getByRole('option', { name: 'Create a Memory Box' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(switcher).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Launcher' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /Memory Lane/ })).toHaveCount(0)
  await nav.getByRole('link', { name: 'Settings' }).click()
  await expect(
    page.getByRole('checkbox', { name: 'Show Memory Lane' }),
  ).not.toBeChecked()
  await expect(
    page.getByRole('checkbox', { name: 'Favourite Time Capsule' }),
  ).toBeChecked()
})

async function seedObservatory(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-10T13:30:00Z'))
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Arc name').fill('Fictional Winter Arc')
  await dialog.getByRole('button', { name: 'Start tracking' }).click()
  await expect(dialog).toHaveCount(0)
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 360
    canvas.height = 240
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#7c8f9c'
    ctx.fillRect(0, 0, 360, 240)
    ctx.fillStyle = '#f3d49a'
    ctx.beginPath()
    ctx.arc(254, 75, 27, 0, 2 * Math.PI)
    ctx.fill()
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#566b62', '#465e61', '#223e40'][i]
      ctx.beginPath()
      ctx.moveTo(0, 240)
      for (let x = 0; x <= 360; x += 6)
        ctx.lineTo(
          x,
          115 +
            i * 38 +
            24 * Math.sin(x / 62 + i * 2) +
            11 * Math.cos(x / 23 + i),
        )
      ctx.lineTo(360, 240)
      ctx.fill()
    }
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((jpeg) => resolve(jpeg!), 'image/jpeg'),
    )
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('WinterArc')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(
          ['settings', 'memories', 'pictures'],
          'readwrite',
        )
        const active = tx.objectStore('settings').get('preferences')
        active.onsuccess = () => {
          const id = 'atlas-fictional-memory'
          const stamp = new Date().toISOString()
          tx.objectStore('memories').put({
            id,
            arcId: active.result.active,
            created: stamp,
            updated: stamp,
            date: '2026-12-09',
            caption: 'The ridge at dusk',
            location: '',
            tags: [],
            bytes: blob.size * 2,
          })
          tx.objectStore('pictures').put({
            id: 'memory/' + id,
            image: blob,
            thumbnail: blob,
          })
        }
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  })
  await page.goto('./#/library')
  await expect(
    page.getByRole('heading', { name: 'Library', level: 1 }),
  ).toBeVisible()
  await page.goto('./#/atlas')
  await expect(
    page.getByRole('link', { name: 'Fictional Winter Arc' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /The ridge at dusk/ }),
  ).toBeVisible()
}

test('the observatory follows local time and opens real memory and resume routes from isolated fixtures', async ({
  page,
}) => {
  await seedObservatory(page)
  await expect(page.locator('.observatory')).toHaveAttribute('data-sky', 'dusk')
  await expect(page.locator('.observatory')).toHaveAttribute(
    'data-season',
    'winter',
  )
  await expect(
    page.getByRole('link', { name: 'Continue in Reading library' }),
  ).toHaveAttribute('href', '#/library')
  await expect(page.locator('.observatory-photo img')).toHaveJSProperty(
    'complete',
    true,
  )
  await page.getByRole('link', { name: /The ridge at dusk/ }).click()
  await expect(
    page.getByRole('heading', { name: 'The ridge at dusk' }),
  ).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-06-10T00:30:00Z'))
  await page.goto('./#/atlas')
  await expect(page.locator('.observatory')).toHaveAttribute('data-sky', 'dawn')
  await expect(page.locator('.observatory')).toHaveAttribute(
    'data-season',
    'summer',
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const compass = page.getByRole('button', { name: 'Align the compass' })
  await compass.click()
  await expect(compass).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.compass-needle')).toHaveCSS(
    'transition-duration',
    '0s',
  )
})

test('global palette keyboard navigation and mobile access route to available commands', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seedObservatory(page)
  await page.keyboard.press('Meta+k')
  const modal = page.getByRole('dialog', { name: 'Command palette' })
  const search = modal.getByRole('combobox')
  await expect(search).toHaveAttribute('aria-expanded', 'true')
  await search.fill('reading')
  await search.press('ArrowDown')
  await search.press('ArrowUp')
  await expect(modal.getByRole('option', { selected: true })).toContainText(
    'Reading library',
  )
  await search.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'Reading Room', level: 1 }),
  ).toBeVisible()
  await page.goto('./#/library')
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('button', { name: 'Command palette' }).click()
  await expect(search).toBeFocused()
  await search.fill('quick capture')
  await search.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Quick log' })).toBeVisible()
})

test('Atlas desktop and mobile screenshots', async ({ page }, info) => {
  const dir = process.env.UPDATE_ATLAS_SCREENSHOTS
    ? 'docs/atlas'
    : info.outputPath('screenshots')
  await mkdir(dir, { recursive: true })
  await seedObservatory(page)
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
      await page.mouse.move(0, 0)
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

test('the study saves a room and landscape, respects reduced motion and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seedObservatory(page)
  const change = page.getByRole('button', { name: 'Change the view' })
  await change.click()
  const panel = page.getByRole('dialog', { name: 'Change the view' })
  await panel.getByRole('combobox', { name: 'Room', exact: true }).selectOption('2')
  await panel.getByRole('combobox', { name: 'Landscape' }).selectOption('7')
  await panel.getByRole('combobox', { name: 'Window' }).selectOption('2')
  await panel.getByRole('button', { name: 'Done' }).click()
  await page.reload()
  const room = page.locator('.observatory-scene')
  await expect(room).toHaveAttribute('data-room', '2')
  await expect(room.locator('.study-train')).toHaveCSS('animation-name', 'none')
  await change.click()
  await expect(panel.getByRole('combobox', { name: 'Window' })).toHaveValue('2')
  await page.keyboard.press('Escape')
  await expect(change).toBeFocused()
  const quiet = page.getByRole('button', { name: 'Quiet mode' })
  await quiet.click()
  await expect(page.getByRole('dialog', { name: 'Quiet mode' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(quiet).toBeFocused()
})
