import { offlineReady } from './offline-ready'
import { mkdir, stat } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { unzipSync } from 'fflate'
const root = './#/atlas/memories'

function makeFixture(page: Page, count: number) {
  return page.evaluate(async (count) => {
    const request = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((done, fail) => {
      request.onsuccess = () => done(request.result)
      request.onerror = () => fail(request.error)
    })
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!
    const palette = [
      ['#c88d67', '#e0bc87', '#576452'],
      ['#847b93', '#ee9c75', '#48515f'],
      ['#597a83', '#e3c67b', '#726650'],
      ['#aa8253', '#f0dba6', '#375759'],
    ]
    const encoded: { image: Blob; thumbnail: Blob }[] = []
    function scene(width: number, height: number, index: number) {
      canvas.width = width
      canvas.height = height
      const [top, mid, base] = palette[index % 4]
      const gradient = context.createLinearGradient(0, 0, 0, height)
      gradient.addColorStop(0, top)
      gradient.addColorStop(1, mid)
      context.fillStyle = gradient
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#f6dfa4'
      context.beginPath()
      context.arc(
        width * (0.3 + (index % 5) * 0.1),
        height * 0.3,
        height * 0.1,
        0,
        Math.PI * 2,
      )
      context.fill()
      for (let depth = 0; depth < 3; depth++) {
        context.globalAlpha = 0.47 + depth * 0.2
        context.fillStyle = base
        context.beginPath()
        context.moveTo(0, height)
        for (let x = 0; x <= width; x += width / 22)
          context.lineTo(
            x,
            height *
              (0.55 +
                depth * 0.12 +
                Math.sin((x / width) * 13 + depth + index) * 0.11),
          )
        context.lineTo(width, height)
        context.fill()
        context.globalAlpha = 1
      }
      const data = context.getImageData(0, 0, width, height)
      let random = 1 + index
      for (let i = 0; i < data.data.length; i += 4) {
        random = (Math.imul(random, 1664525) + 1013904223) >>> 0
        const grain = (random >>> 27) - 15
        for (let j = 0; j < 3; j++) data.data[i + j] += grain
      }
      context.putImageData(data, 0, 0)
      return new Promise<Blob>((done) =>
        canvas.toBlob((blob) => done(blob!), 'image/jpeg', 0.8),
      )
    }
    for (let index = 0; index < Math.min(count, 16); index++)
      encoded.push({
        image: await scene(896, 576, index),
        thumbnail: await scene(320, 205, index),
      })
    const date = '2026-11-01'
    const stamp = {
      created: date + 'T12:00:00.000Z',
      updated: date + 'T12:00:00.000Z',
    }
    let bytes = 0
    for (let start = 0; start < count; start += 125) {
      const tx = db.transaction(
        ['memories', 'pictures', 'arcs', 'settings', 'photoCollections'],
        'readwrite',
      )
      const done = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      if (start === 0) {
        tx.objectStore('arcs').put({
          ...stamp,
          id: 'era',
          name: 'Fictional coast',
          start: '2024-02-01',
          archived: false,
        })
        tx.objectStore('settings').put({
          ...stamp,
          id: 'preferences',
          name: 'Fictional visitor',
          zone: 'Asia/Kolkata',
          theme: 'Dark',
          animation: true,
          active: 'era',
        })
        for (const [id, kind, title] of [
          ['album', 'album', 'Along the coast'],
          ['story', 'story', 'The long way home'],
          ['museum', 'exhibition', 'Light over the ridge'],
        ]) {
          tx.objectStore('photoCollections').put({
            ...stamp,
            id,
            kind,
            title,
            photos: ['photo-0', 'photo-1', 'photo-2'],
            cover: 'photo-1',
            intro: 'An illustrated fictional collection.',
            narrative: 'Private story paragraph.',
            captions: { 'photo-1': 'An early sunrise' },
          })
        }
      }
      for (let i = start; i < Math.min(count, start + 125); i++) {
        const id = 'photo-' + i
        const attachment = encoded[i % encoded.length]
        const size = attachment.image.size + attachment.thumbnail.size
        bytes += size
        const day =
          i === 0
            ? '2024-02-29'
            : i === 1
              ? '2026-12-11'
              : i === 2
                ? '2028-02-29'
                : new Date(Date.UTC(2026, 11, 10) - i * 86400000)
                    .toISOString()
                    .slice(0, 10)
        tx.objectStore('memories').put({
          ...stamp,
          id,
          date: day,
          arcId: i % 3 && i % 4 === 0 ? 'era' : undefined,
          galleryArcId: i % 3 && i % 4 ? 'era' : undefined,
          kind: i % 4 ? 'gallery' : 'daily',
          favorite: i % 7 === 0,
          hidden: i === 4,
          caption:
            [
              'Hills at first light',
              'Across the valley',
              'A quiet shoreline',
              'Evening horizon',
              'Excluded photograph',
            ][i] ?? 'Fictional landscape ' + i,
          location: 'Imaginary coast',
          tags: ['coast'],
          bytes: size,
        })
        tx.objectStore('pictures').put({ ...attachment, id: 'memory/' + id })
      }
      await done
    }
    db.close()
    return {
      bytes,
      sample: [...new Uint8Array(await encoded[0].image.arrayBuffer())],
    }
  }, count)
}

async function seed(page: Page, count: number) {
  await page.clock.setFixedTime(new Date('2028-02-29T09:00:00Z'))
  await page.goto(root)
  await expect(
    page.getByRole('heading', { name: 'The Memory Room' }),
  ).toBeVisible()
  const data = await makeFixture(page, count)
  await page.reload()
  return data
}
test('capture saves a valid file beside a corrupt one, keeps daily scope and works offline', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 820 })
  const { sample } = await seed(page, 8)
  await page.getByRole('button', { name: 'Command palette' }).click()
  await page.getByRole('combobox').fill('Add a photograph')
  await page.keyboard.press('Enter')
  const modal = page.getByRole('dialog', { name: 'Add photographs' })
  await modal.getByLabel('Choose photographs').setInputFiles([
    {
      name: 'fictional.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from(sample),
    },
    {
      name: 'corrupt.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('not a jpeg'),
    },
  ])
  await modal.getByLabel('Caption').fill('A new fictional print')
  await modal.getByRole('button', { name: 'Save photograph' }).click()
  await expect(modal.getByRole('status')).toContainText('1 saved. corrupt.jpg')
  await modal.getByRole('button', { name: 'Close' }).click()
  await page.goto(root + '/gallery')
  await page
    .getByRole('combobox', { name: 'Arc', exact: true })
    .selectOption('outside')
  await expect(
    page.getByRole('link', { name: /A new fictional print/ }),
  ).toBeVisible()
  await page.getByRole('link', { name: /A new fictional print/ }).click()
  await page.getByRole('button', { name: 'Open full-screen viewer' }).click()
  await expect(
    page.getByRole('dialog', { name: 'Photograph viewer' }).getByRole('img'),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(root + '/gallery')
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Lifetime Gallery' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /A new fictional print/ }),
  ).toBeVisible()
  await page.goto('./#/personal/memories')
  await expect(
    page.getByRole('heading', { name: 'Memory Wall', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Lifetime Memory Lane' }),
  ).toBeVisible()
  await expect(page.getByText('A new fictional print')).toHaveCount(0)
})

test('collections, anniversary, contact sheet and rendered desktop and mobile studies', async ({
  page,
}, info) => {
  test.setTimeout(65000)
  await seed(page, 30)
  await page.goto(root + '/on-this-day')
  await expect(
    page.getByRole('link', { name: /Hills at first light/ }),
  ).toBeVisible()
  await page.goto(root + '/albums?new=1')
  const create = page.getByRole('dialog')
  await create
    .getByRole('textbox', { name: 'Title', exact: true })
    .fill('Fictional second album')
  await create.getByLabel('Across the valley', { exact: true }).check()
  await create.getByRole('button', { name: 'Save collection' }).click()
  await expect(
    page.getByRole('heading', { name: 'Fictional second album' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Transfer photographs' }).click()
  const transfer = page.getByRole('dialog', { name: 'Transfer photographs' })
  await transfer
    .getByRole('combobox', { name: 'Destination album' })
    .selectOption('album')
  await transfer.getByRole('combobox', { name: 'Action' }).selectOption('move')
  await transfer.getByLabel('Across the valley', { exact: true }).check()
  await transfer.getByRole('button', { name: 'Apply transfer' }).click()
  await expect(
    page.getByText('album · 0 photographs', { exact: false }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Delete album' }).click()
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(
    page.getByRole('heading', { name: 'Lifetime Albums' }),
  ).toBeVisible()
  await page.goto(root + '/collection/story')
  await expect(page.getByText('Private story paragraph.')).toBeVisible()
  await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' })
  await expect(page.getByText('Private story paragraph.')).toBeHidden()
  await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' })
  await page.goto(root + '/exports?collection=album')
  await page.getByLabel(/Across the valley/).check()
  await page.getByRole('combobox', { name: 'Format' }).selectOption('portable')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export selection' }).click()
  const file = info.outputPath('fictional-photos.zip')
  await (await downloaded).saveAs(file)
  const { readFile } = await import('node:fs/promises')
  const contents = unzipSync(await readFile(file))
  expect(Object.keys(contents)).toContain('photograph-01.jpg')
  expect(new TextDecoder().decode(contents['photographs.json'])).not.toContain(
    'Across the valley',
  )
  await page.getByRole('combobox', { name: 'Format' }).selectOption('png')
  const png = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export selection' }).click()
  expect((await png).suggestedFilename()).toMatch(/\.png$/)

  if (process.env.MEMORY_SCREENSHOTS)
    await mkdir('docs/atlas/memories', { recursive: true })
  for (const [device, width, height] of [
    ['desktop', 1440, 1020],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [url, name, heading] of [
      ['', 'room', 'The Memory Room'],
      ['?composition=room', 'room-study', 'The Memory Room'],
      ['?composition=contact', 'contact-study', 'The Memory Room'],
      ['/gallery', 'gallery', 'Lifetime Gallery'],
      ['/calendar', 'calendar', 'One Photo a Day'],
      ['/albums', 'albums', 'Lifetime Albums'],
      ['/collection/album', 'album', 'Along the coast'],
      ['/collection/story', 'story', 'The long way home'],
      ['/on-this-day', 'anniversary', 'On This Day'],
      ['/storage', 'storage', 'Storage management'],
      ['/exports?collection=album', 'exports', 'Memory exports'],
    ]) {
      await page.goto(root + url)
      await expect(
        page.getByRole('heading', { name: heading, exact: true }),
      ).toBeVisible()
      if (name === 'storage') {
        await page.getByRole('button', { name: 'Scan photo storage' }).click()
        await expect(page.getByText('Scan for breakdown')).toHaveCount(0)
      }
      if (name === 'exports') await page.getByLabel(/Across the valley/).check()
      if (
        [
          'room',
          'room-study',
          'contact-study',
          'gallery',
          'albums',
          'album',
          'story',
          'anniversary',
          'exports',
        ].includes(name)
      )
        await expect(page.locator('.ml-image img').first()).toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width)
      if (process.env.MEMORY_SCREENSHOTS) {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          path: 'docs/atlas/memories/' + name + '-' + device + '.png',
          animations: 'disabled',
        })
      }
    }
  }
})

for (const count of [30, 365, 2000]) {
  test(
    'Memory Lane benchmark ' + count + ' photographs',
    async ({ page, context }) => {
      test.setTimeout(90000)
      await page.setViewportSize({ width: 390, height: 844 })
      const { bytes, sample } = await seed(page, count)
      const client = await context.newCDPSession(page)
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      const scripts = new Set<string>()
      page.on('request', (request) => {
        const path = new URL(request.url()).pathname
        if (path.endsWith('.js')) scripts.add(path)
      })
      let start = Date.now()
      await page.reload()
      await expect(
        page.getByRole('heading', { name: 'The Memory Room' }),
      ).toBeVisible()
      await expect(page.locator('.ml-image img').first()).toBeVisible()
      const roomMs = Date.now() - start
      const initialScripts = [...scripts]
      start = Date.now()
      await page
        .getByRole('navigation', { name: 'Memory Lane navigation' })
        .getByRole('link', { name: 'Gallery', exact: true })
        .click()
      await expect(
        page.getByRole('heading', { name: 'Lifetime Gallery' }),
      ).toBeVisible()
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLImageElement>('.ml-print img')
            ?.naturalWidth,
      )
      const galleryMs = Date.now() - start
      expect(await page.locator('.ml-print').count()).toBeLessThanOrEqual(24)
      start = Date.now()
      await page.locator('.ml-print').first().click()
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLImageElement>('.ml-image-full img')
            ?.naturalWidth,
      )
      const imageMs = Date.now() - start
      await page.goto(root + '?capture=gallery')
      await page.getByLabel('Choose photographs').setInputFiles({
        name: 'fixture.jpg',
        mimeType: 'image/jpeg',
        buffer: Buffer.from(sample),
      })
      start = Date.now()
      await page.getByRole('button', { name: 'Save photograph' }).click()
      await expect(
        page.getByRole('button', { name: 'Open full-screen viewer' }),
      ).toBeVisible()
      console.log(
        'MEMORY_BENCHMARK',
        JSON.stringify({
          count,
          bytes,
          roomMs,
          galleryMs,
          imageMs,
          saveMs: Date.now() - start,
          scripts: initialScripts,
        }),
      )
    },
  )
}

test('attachment-heavy complete workspace export and isolated restoration', async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(
    !process.env.MEMORY_BACKUP_STRESS,
    'Run the attachment benchmark explicitly',
  )
  test.setTimeout(120000)
  const { bytes } = await seed(page, 365)
  await page.goto('./#/settings')
  const file = info.outputPath('fictional-workspace.zip')
  const download = page.waitForEvent('download')
  const start = Date.now()
  await page.getByRole('button', { name: 'Export backup' }).click()
  await (await download).saveAs(file)
  const exportMs = Date.now() - start
  const fresh = await browser.newContext({ baseURL })
  try {
    const restore = await fresh.newPage()
    await restore.goto('./#/')
    await restore.getByRole('button', { name: 'Start your arc' }).click()
    await restore.getByLabel('Arc name').fill('Isolated restore')
    await restore.getByLabel('Display name').fill('Fictional reader')
    await restore.getByRole('button', { name: 'Start tracking' }).click()
    await expect(
      restore.getByRole('heading', { name: 'Welcome back, Fictional reader.' }),
    ).toBeVisible()
    await restore.goto('./#/settings')
    const started = Date.now()
    await restore.getByLabel('Import backup').setInputFiles(file)
    const dialog = restore.getByRole('dialog')
    await expect(dialog).toContainText('365 photographs', { timeout: 60000 })
    await dialog.getByText('Replace all records', { exact: false }).click()
    await dialog.getByRole('button', { name: 'Confirm replace' }).click()
    await expect(restore.locator('.toast')).toContainText('Backup restored', {
      timeout: 20000,
    })
    const restoreMs = Date.now() - started
    await restore.goto(root + '/collection/story')
    await expect(
      restore.getByRole('heading', { name: 'The long way home' }),
    ).toBeVisible()
    await expect(restore.locator('.ml-essay img').first()).toBeVisible()
    console.log(
      'MEMORY_BACKUP_BENCHMARK',
      JSON.stringify({
        count: 365,
        bytes,
        zipBytes: (await stat(file)).size,
        exportMs,
        restoreMs,
      }),
    )
  } finally {
    await fresh.close()
  }
})
