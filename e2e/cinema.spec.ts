import { offlineReady } from './offline-ready'
import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
const root = './#/atlas/cinema'
const stamp = '2026-04-14T12:00:00.000Z'

async function seed(page: Page, size: number) {
  await page.goto(root)
  await expect(page.getByRole('heading', { name: 'Cinema Club' })).toBeVisible()
  await page.evaluate(
    async ({ size, stamp }) => {
      const request = indexedDB.open('WinterArc')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const tx = db.transaction(
        ['media', 'watch', 'arcs', 'settings'],
        'readwrite',
      )
      const finish = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      const record = { created: stamp, updated: stamp }
      const arcs = ['Spring Atlas', 'Archived Winter']
      for (const [i, name] of arcs.entries()) {
        tx.objectStore('arcs').put({
          ...record,
          id: 'arc-' + i,
          name,
          start: '2026-04-01',
          archived: i === 1,
        })
      }
      tx.objectStore('settings').put({
        ...record,
        id: 'preferences',
        name: 'Fictional visitor',
        zone: 'Asia/Kolkata',
        theme: 'Dark',
        animation: true,
        active: 'arc-0',
      })
      for (let i = 0; i < size; i++) {
        const names = [
          'The Brass Harbour',
          'Midnight at the Rialto',
          'Last Train to Velora',
          'A Room of Lanterns',
          'The Paper Sea',
          'Orchard in Winter',
        ]
        const title =
          names[i] ?? 'Fictional screening ' + String(i).padStart(4, '0')
        const status = [
          'Watching',
          'Completed',
          'Watchlist',
          'Watching',
          'Completed',
          'Watchlist',
        ][i % 6]
        const type = [
          'TV series',
          'Movie',
          'Movie',
          'Anime',
          'Short film',
          'Documentary',
        ][i % 6]
        tx.objectStore('media').put({
          ...record,
          id: 'title-' + i,
          title,
          status,
          type,
          year: 1986 + (i % 39),
          runtime: 87 + (i % 30),
          creator: 'Fictional director',
          genre: i % 2 ? 'Drama' : 'Adventure',
          language: i % 2 ? 'Hindi' : 'English',
          completed: status === 'Completed' ? '2026-04-14' : undefined,
          review:
            i === 1
              ? 'Private ending revealed here'
              : i === 0
                ? 'An absorbing mystery.'
                : undefined,
          spoilers: i === 1,
          priority: i % 4,
          tags: ['weekend'],
        })
        for (let j = 0; j < 10; j++) {
          tx.objectStore('watch').put({
            ...record,
            id: 'watch-' + i + '-' + j,
            mediaId: 'title-' + i,
            arcId: j % 3 ? 'arc-0' : undefined,
            date: '2026-04-' + String(j + 10).padStart(2, '0'),
            minutes: j % 7 ? 31 : undefined,
            outcome: j === 9 && i % 2 ? 'completed' : 'watched',
            rewatch: j === 9 && i % 4 === 1,
            season: 1,
            episodeIds: [j + 1],
          })
        }
      }
      await finish
      db.close()
    },
    { size, stamp },
  )
  await page.reload()
}

test('mobile capture preserves spoilers and produces a stable editable ticket offline', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page, 6)
  await expect(page.getByText('Private ending revealed here')).toHaveCount(0)
  await page.getByRole('button', { name: 'Command palette' }).click()
  await page.getByRole('dialog').getByRole('combobox').fill('Log viewing')
  await page.keyboard.press('Enter')
  const log = page.getByRole('dialog', { name: 'Log viewing' })
  await log
    .getByRole('combobox', { name: 'Title', exact: true })
    .selectOption('title-2')
  await log.getByLabel('Screening date').fill('2026-04-25')
  await log.getByRole('combobox', { name: 'Arc', exact: true }).selectOption('')
  await log
    .getByRole('combobox', { name: 'Viewing outcome' })
    .selectOption('completed')
  await log.getByLabel('Screening notes').fill('A private closing scene')
  await log.getByLabel('Contains spoilers').check()
  await log.getByRole('button', { name: 'Save screening' }).click()
  await expect(log).toHaveCount(0)
  await page.goto(root + '/tickets')
  const stub = page.getByRole('link', {
    name: 'View ticket for Last Train to Velora',
  })
  const link = await stub.getAttribute('href')
  await expect(stub).toBeVisible()
  await page.reload()
  await expect(stub).toHaveAttribute('href', link!)
  expect(
    await stub
      .locator('..')
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('none')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(root + '/diary')
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Screening Diary' }),
  ).toBeVisible()
  const row = page.locator('article').filter({ hasText: '2026-04-25' })
  await expect(row).toContainText('Duration unavailable')
  await expect(row).toContainText('Outside an arc')
  await expect(row.getByText('A private closing scene')).toBeHidden()
  await row.getByText('Reveal spoiler notes').click()
  await expect(row.getByText('A private closing scene')).toBeVisible()
  await row.getByRole('link', { name: 'Edit' }).click()
  await log
    .getByRole('combobox', { name: 'Viewing outcome' })
    .selectOption('partial')
  await log.getByRole('button', { name: 'Save screening' }).click()
  await expect(row).toContainText('Partial')
  await page.goto(root + '/tickets')
  await expect(stub).toHaveCount(0)
  await page.goto('./#/cinema')
  await expect(
    page.getByRole('heading', { name: 'Cinema', exact: true }),
  ).toBeVisible()
})

test('Cinema artwork, destinations and printable retrospectives render with fictional data', async ({
  page,
}) => {
  await seed(page, 12)
  await page.goto(root + '/awards')
  await page.getByRole('spinbutton', { name: 'Year', exact: true }).fill('2026')
  await page.getByLabel('Category').fill('Favourite discovery')
  await page
    .getByRole('combobox', { name: 'Title', exact: true })
    .selectOption('title-1')
  await page.getByLabel('Private reflection').fill('Private awards reflection')
  await page.getByRole('button', { name: 'Save award' }).click()
  await expect(
    page.getByRole('heading', { name: 'Favourite discovery' }),
  ).toBeVisible()
  await page.goto(root + '/wrapped')
  await page.getByRole('spinbutton', { name: 'Year', exact: true }).fill('2026')
  await expect(
    page.getByRole('heading', { name: 'Favourite discovery' }),
  ).toBeVisible()
  await expect(page.getByText('Private awards reflection')).toHaveCount(0)
  await page.getByLabel('Include private reviews and reflections').check()
  await expect(page.getByText('Private awards reflection')).toBeVisible()
  const scenes = [
    ['', 'lobby', 'Cinema Club'],
    ['?composition=marquee', 'marquee', 'Cinema Club'],
    ['?composition=projection', 'projection-room', 'Cinema Club'],
    ['/archive', 'archive', 'Film Archive'],
    ['/title/title-0', 'title', 'The Brass Harbour'],
    ['/watchlist', 'watchlist', 'Next Screening'],
    ['/diary', 'diary', 'Screening Diary'],
    ['/tickets', 'tickets', 'Ticket Collection'],
    ['/analytics', 'analytics', 'Cinema Analytics'],
  ]
  if (process.env.CINEMA_SCREENSHOTS)
    await mkdir('docs/atlas/cinema', { recursive: true })
  for (const [device, width, height] of [
    ['desktop', 1440, 1020],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [path, name, heading] of scenes) {
      await page.goto(root + path)
      await expect(
        page.getByRole('heading', { name: heading, exact: true }),
      ).toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width)
      if (process.env.CINEMA_SCREENSHOTS) {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          path: 'docs/atlas/cinema/' + name + '-' + device + '.png',
          animations: 'disabled',
        })
      }
    }
  }
})

for (const size of [20, 200, 2000]) {
  test('Cinema benchmark ' + size + ' titles', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await seed(page, size)
    const client = await context.newCDPSession(page)
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const query = await page.evaluate(async () => {
      const start = performance.now()
      const request = indexedDB.open('WinterArc')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const tx = db.transaction('watch')
      await new Promise<void>((resolve, reject) => {
        const query = tx
          .objectStore('watch')
          .index('date')
          .openCursor(null, 'prev')
        let count = 0
        query.onerror = () => reject(query.error)
        query.onsuccess = () => {
          const row = query.result
          if (!row || ++count === 25) resolve()
          else row.continue()
        }
      })
      db.close()
      return Math.round(performance.now() - start)
    })
    let start = Date.now()
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Cinema Club' }),
    ).toBeVisible()
    await expect(page.getByText('Now showing')).toBeVisible()
    const lobby = Date.now() - start
    const scripts = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((entry) => new URL(entry.name).pathname)
        .filter((path) => path.endsWith('.js')),
    )
    start = Date.now()
    await page
      .getByRole('navigation', { name: 'Cinema Club navigation' })
      .getByRole('link', { name: 'Film Archive' })
      .click()
    await expect(
      page.getByRole('heading', { name: 'Film Archive' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: /^A Room of Lanterns/ }),
    ).toBeVisible()
    const archive = Date.now() - start
    await page.goto(root + '?action=log')
    const form = page.getByRole('dialog', { name: 'Log viewing' })
    await form
      .getByRole('combobox', { name: 'Title', exact: true })
      .selectOption('title-0')
    start = Date.now()
    await form.getByRole('button', { name: 'Save screening' }).click()
    await expect(form).toHaveCount(0)
    console.log(
      'CINEMA_BENCHMARK',
      JSON.stringify({
        titles: size,
        sessions: size * 10,
        queryMs: query,
        lobbyMs: lobby,
        archiveMs: archive,
        saveMs: Date.now() - start,
        scripts,
      }),
    )
  })
}

test('manual poster, watchlist pick and ticket PNG stay local to the chosen workspace', async ({
  page,
}) => {
  await seed(page, 6)
  const posterBytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 900
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#652c3a'
    ctx.fillRect(0, 0, 640, 900)
    ctx.fillStyle = '#c9a568'
    ctx.fillRect(40, 50, 560, 800)
    const poster = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, 'image/png'),
    )
    return [...new Uint8Array(await poster!.arrayBuffer())]
  })
  await page.goto(root + '?action=add')
  const editor = page.getByRole('dialog', { name: 'Title editor' })
  await editor
    .getByRole('textbox', { name: 'Title', exact: true })
    .fill('Lanterns at Low Tide')
  await editor
    .getByRole('spinbutton', { name: 'Runtime in minutes' })
    .fill('42')
  await editor
    .getByRole('textbox', { name: 'Genre', exact: true })
    .fill('Mystery')
  await editor
    .getByLabel('Poster', { exact: true })
    .setInputFiles({
      name: 'fictional-poster.png',
      mimeType: 'image/png',
      buffer: Buffer.from(posterBytes),
    })
  await editor.getByRole('button', { name: 'Save title' }).click()
  await expect(
    page.getByRole('heading', { name: 'Lanterns at Low Tide' }),
  ).toBeVisible()
  await expect(page.locator('.cin-detail img')).toHaveAttribute(
    'src',
    /^data:image\/jpeg;base64,/,
  )
  await page.goto(root + '/watchlist?choose=1')
  await page
    .getByRole('textbox', { name: 'Genre', exact: true })
    .fill('mystery')
  await page.getByRole('spinbutton', { name: 'Minutes available' }).fill('50')
  await expect(
    page
      .getByRole('status')
      .getByRole('link', { name: 'Lanterns at Low Tide' }),
  ).toBeVisible()
  await page.goto(root + '/tickets?ticket=screening-watch-1-9')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download ticket PNG' }).click()
  expect((await download).suggestedFilename()).toBe(
    'cinema-screening-watch-1-9.png',
  )
  await page.evaluate(() => localStorage.setItem('winter-arc-demo', '1'))
  await page.goto(root + '/archive')
  await page.reload()
  await expect(page.getByText('Demo workspace')).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Lanterns at Low Tide/ }),
  ).toHaveCount(0)
  await page.evaluate(() => localStorage.removeItem('winter-arc-demo'))
  await page.reload()
  await expect(
    page.getByRole('link', { name: /Lanterns at Low Tide/ }),
  ).toBeVisible()
})
