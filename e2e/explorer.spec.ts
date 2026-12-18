import { offlineReady } from './offline-ready'
import { test, expect, type Page } from '@playwright/test'
test.use({actionTimeout:10000})
const route = './#/atlas/explorer'
async function open(page: Page) {
  await page.goto(route)
  await expect(
    page.getByRole('heading', { name: 'My World Map' }),
  ).toBeVisible()
}
test('record and revisit, archive a diary and manage destinations offline', async ({
  page,
}) => {
  await open(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await offlineReady(page)
  await page.context().setOffline(true)
  await page.getByText('＋ New place').click()
  await page.getByLabel('Place name').fill('Courtyard')
  await page.getByLabel('Category', { exact: true }).fill('Café')
  await page.getByRole('button', { name: 'Save place' }).click()
  await page.getByText('Edit place').click()
  await page.getByLabel('Country', { exact: true }).fill('India')
  await page.getByRole('button', { name: 'Save place' }).click()
  for (const date of ['2010-06', '2025-02-09']) {
    await page.getByText('Record a visit').click()
    await page.getByLabel('Journey name').fill('Return ' + date)
    await page.getByLabel('Start date').fill(date)
    await page.getByRole('button', { name: 'Save journey' }).click()
    await page.getByRole('link', { name: 'Courtyard' }).first().click()
  }
  await expect(page.getByText('Compare visits · 2')).toBeVisible()
  // The place's visit list and its Connections panel (Phase 6B) both link the journey.
  await page.getByRole('link', { name: 'Return 2010-06' }).first().click()
  await page.getByText('Edit journey').click()
  await page.getByLabel('Archived').check()
  await page.getByRole('button', { name: 'Save journey' }).click()
  await page.getByRole('link', { name: 'Courtyard' }).first().click()
  await expect(page.getByText('Compare visits · 1')).toBeVisible()
  await page.getByText('Edit place').click()
  await page.getByLabel('Archived').check()
  await page.getByRole('button', { name: 'Save place' }).click()
  await page.getByText('Place catalogue').click()
  await page.getByLabel('Archived').check()
  await expect(page.getByText('Courtyard')).toBeVisible()
  await page.goto(route + '/map')
  await page.reload()
  await expect(page.locator('.xp-map')).toBeVisible()
})
async function seed(page: Page, count: number) {
  await open(page)
  await page.evaluate(async (count) => {
    const canvas = document.createElement('canvas')
    canvas.width = 900
    canvas.height = 440
    const c = canvas.getContext('2d')!
    const sky = c.createLinearGradient(0, 0, 0, 440)
    sky.addColorStop(0, '#156282')
    sky.addColorStop(0.55, '#ffc381')
    sky.addColorStop(1, '#26878a')
    c.fillStyle = sky
    c.fillRect(0, 0, 900, 440)
    c.fillStyle = '#ffe6ad'
    c.beginPath()
    c.arc(646, 176, 65, 0, 7)
    c.fill()
    for (let n = 0; n < 3; n++) {
      c.fillStyle = ['#8e8781', '#416a72', '#12464c'][n]
      c.beginPath()
      c.moveTo(0, 330)
      for (let x = 0; x < 910; x += 8)
        c.lineTo(
          x,
          144 + 59 * n + 58 * Math.sin(x / 84 + n) + 10 * Math.sin(x / 17),
        )
      c.lineTo(900, 330)
      c.fill()
    }
    for (let i = 0; i < 95; i++) {
      c.fillStyle = 'rgba(245,220,190,.42)'
      c.fillRect((i * 137) % 900, 335 + ((i * 73) % 105), (i % 33) + 12, 1)
    }
    const image = await new Promise<Blob>((done) =>
      canvas.toBlob((b) => done(b!), 'image/jpeg'),
    )
    const db = await new Promise<IDBDatabase>((done) => {
      const r = indexedDB.open('WinterArc')
      r.onsuccess = () => done(r.result)
    })
    const tx = db.transaction(
      ['places', 'journeys', 'memories', 'pictures'],
      'readwrite',
    )
    const stamp = {
      created: '2026-04-01T10:00:00.000Z',
      updated: '2026-04-01T10:00:00.000Z',
    }
    for (const id of ['photo', 'hidden']) {
      tx.objectStore('memories').put({
        ...stamp,
        id,
        kind: 'gallery',
        date: '2026-04-01',
        caption: id,
        location: '',
        tags: [],
        bytes: 2 * image.size,
        hidden: id === 'hidden',
      })
      tx.objectStore('pictures').put({
        id: 'memory/' + id,
        image,
        thumbnail: image,
      })
    }
    for (let i = 0; i < count; i++) {
      const id = String(i),
        date = '2026-04-' + String(19 - (i % 18)).padStart(2, '0')
      const title =
        ['Fort Kochi', 'Kanpur', 'Patna', 'Kyoto', 'Puducherry', 'Lisbon'][i] ??
        'Bay ' + id
      const country = i === 3 ? 'Japan' : i === 5 ? 'Portugal' : 'India'
      const coords = [
        [9.96, 76.24],
        [26.45, 80.33],
        [25.6, 85.14],
        [35.01, 135.77],
        [11.94, 79.81],
        [38.72, -9.14],
      ][i]
      tx.objectStore('places').put({
        ...stamp,
        id,
        title,
        category: 'City',
        country,
        region: [
          'Kerala',
          'Uttar Pradesh',
          'Bihar',
          'Kyoto',
          'Puducherry',
          'Lisbon',
        ][i],
        latitude: coords?.[0],
        longitude: coords?.[1],
        archived: false,
        status: i < 4 ? 'Visited' : 'Wishlist',
        tags: [],
        home: i === 2,
        local: i === 1,
        favorite: false,
      })
      if (i >= 4 && count === 6) continue
      tx.objectStore('journeys').put({
        ...stamp,
        id,
        title:
          [
            'The Malabar coast',
            'An afternoon by the Ganges',
            'A train home',
            'Spring in Kyoto',
          ][i] ?? 'Field notes ' + id,
        start: date,
        end: date,
        days: [date],
        status: 'Completed',
        archived: false,
        companions: 'Private companion',
        reflection: 'Private reflection',
        photoIds: i === 0 ? ['photo', 'hidden'] : [],
        stops: [
          {
            id,
            placeId: id,
            date,
            highlight: 'The last ferry crossed in the evening light.',
            dish: i === 0 ? 'Appam and stew' : undefined,
          },
        ],
      })
    }
    await new Promise<void>((ok, fail) => {
      tx.oncomplete = () => ok()
      tx.onerror = fail
    })
    db.close()
  }, count)
  await page.reload()
}
test('Explorer visual studies and private prints', async ({ page }, info) => {
  test.setTimeout(100000)
  await seed(page, 6)
  const shot = async (name: string, width: number) => {
    await page.evaluate(() => document.fonts.ready)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    await page.screenshot({
      fullPage: true,
      path: process.env.EXPLORER_ART
        ? 'docs/atlas/explorer/' + name + '-' + width + '.png'
        : info.outputPath(name + '-' + width + '.png'),
    })
  }
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 860 })
    for (const layout of ['Expedition', 'Journal', 'Compact']) {
      await page.goto(route)
      await page.getByLabel('Explorer layout').selectOption(layout)
      if (layout !== 'Compact')
        await expect(
          page.locator('.xp-hero img,.xp-grid img').first(),
        ).toBeVisible()
      await shot(layout, width)
    }
    await page.getByLabel('Explorer layout').selectOption('Expedition')
    for (const room of [
      'places',
      'map',
      'diaries',
      'journey/0',
      'wrapped',
      'food',
      'passport',
      'postcard',
      'book',
    ]) {
      await page.goto(route + '/' + room)
      await expect(page.locator('.xp h1')).toBeVisible()
      if (room === 'map') {
        await page.getByText('India Explorer').click()
        await expect(page.locator('.xp-map circle')).toHaveCount(4)
      }
      if (room === 'wrapped') await page.getByLabel('Year').fill('2026')
      const print = ['passport', 'postcard', 'book'].includes(room)
      if (print) {
        await page.locator('.xp-controls input[name=selection]').first().check()
        if (room === 'passport')
          await page
            .locator('.xp-controls input[name=selection]')
            .nth(1)
            .check()
        const paper = page.locator('.xp-paper')
        await expect(paper).not.toContainText('Private')
        await expect(paper.locator('img')).toHaveCount(0)
        if (room !== 'passport') {
          await page.getByLabel('Include photographs').check()
          if (room === 'postcard') {
            await page.getByLabel('Postcard photograph').selectOption('photo')
            await page
              .getByLabel('Printed greeting')
              .fill('The last ferry, a warm breeze, and a letter for you.')
          }
          await expect(paper.locator('img')).toHaveCount(1)
        }
        await page.emulateMedia({ media: 'print' })
        await expect(page.locator('.xp-toolbar')).toBeHidden()
        await page.pdf({
          path: info.outputPath(room + '-' + width + '.pdf'),
          format: 'A4',
          printBackground: true,
        })
      }
      await shot(room.replace('/', '-'), width)
      if (print) await page.emulateMedia({ media: 'screen' })
    }
  }
})
test('large fictional Explorer archive', async ({ page }) => {
  test.setTimeout(90000)
  await seed(page, 5000)
  const start = Date.now()
  await expect(page.getByText('Bay 4999', { exact: true })).toHaveCount(0)
  await expect(page.locator('.xp-feature')).toBeVisible()
  const home = Date.now()
  await page.goto(route + '/places')
  await page.getByLabel('Search Explorer').fill('Bay 4999')
  await expect(page.getByText('Bay 4999', { exact: true })).toBeVisible()
  const found = Date.now()
  await page.goto(route + '/map')
  await expect(page.locator('.xp-map')).toBeVisible()
  expect(await page.locator('.xp-map circle').count()).toBeLessThanOrEqual(50)
  console.log('EXPLORER_TIMES', home - start, found - home, Date.now() - found)
})
