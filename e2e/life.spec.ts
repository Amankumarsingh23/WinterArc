import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const base = '#/atlas/chapters'
async function seed(page: Page, stress = false) {
  await page.goto(base)
  await expect(
    page.getByRole('heading', { name: 'The Autobiography' }),
  ).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          (await indexedDB.databases()).find((row) => row.name === 'WinterArc')
            ?.version,
      ),
    )
    .toBe(220)
  await page.evaluate(async (stress) => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      req.onsuccess = () => ok(req.result)
      req.onerror = () => fail(req.error)
    })
    const date = '2026-08-12',
      stamp = {
        created: date + 'T11:00:00.000Z',
        updated: date + 'T11:00:00.000Z',
      }
    const images = []
    for (let i = 0; i < (stress ? 36 : 3); i++) {
      const canvas = document.createElement('canvas')
      canvas.width = 800
      canvas.height = 440
      const c = canvas.getContext('2d')!
      const gradient = c.createLinearGradient(0, 0, 800, 440)
      gradient.addColorStop(0, ['#65929a', '#9c8d6e', '#c79a76'][i % 3])
      gradient.addColorStop(1, '#eccc9f')
      c.fillStyle = gradient
      c.fillRect(0, 0, 800, 440)
      c.fillStyle = '#eee1bc'
      c.beginPath()
      c.arc(500 - i * 4, 125, 48, 0, 7)
      c.fill()
      c.fillStyle = '#4d5b52'
      c.beginPath()
      c.moveTo(0, 350)
      c.lineTo(190, 190 + i)
      c.lineTo(310, 305)
      c.lineTo(440, 235 - i)
      c.lineTo(800, 367)
      c.lineTo(800, 440)
      c.lineTo(0, 440)
      c.fill()
      const image = await new Promise<Blob>((ok) =>
        canvas.toBlob((blob) => ok(blob!), 'image/jpeg', 0.8),
      )
      images.push(image)
    }
    const tx = db.transaction(
      [
        'lifeEntries',
        'memories',
        'pictures',
        'arcs',
        'settings',
        'books',
        'reading',
      ],
      'readwrite',
    )
    const committed = new Promise<void>((ok, fail) => {
      tx.oncomplete = () => ok()
      tx.onabort = () => fail(tx.error)
    })
    const entry = (kind: string, id: string, title: string, fields: object) =>
      tx.objectStore('lifeEntries').add({
        ...stamp,
        id,
        kind,
        title,
        body: '',
        ongoing: false,
        first: false,
        favorite: false,
        featured: false,
        order: 0,
        tags: [],
        chapters: [],
        refs: [],
        ...fields,
      })
    tx.objectStore('arcs').add({
      ...stamp,
      id: 'fictional-arc',
      name: 'Fictional research arc',
      start: '2026-01-01',
      archived: false,
    })
    tx.objectStore('settings').put({
      ...stamp,
      id: 'preferences',
      name: 'Fictional reader',
      zone: 'Asia/Kolkata',
      theme: 'Dark',
      animation: false,
      active: 'fictional-arc',
    })
    tx.objectStore('books').add({
      ...stamp,
      id: 'book',
      title: 'The shore notebook',
      author: 'Fictional author',
      category: 'Literature',
      total: 200,
      starting: 0,
      current: 35,
      start: '2026-01-01',
      completed: '2026-08-08',
      status: 'Completed',
    })
    for (const [i, image] of images.entries()) {
      const id = 'shore-' + i
      tx.objectStore('memories').add({
        ...stamp,
        id,
        date: '2026-08-' + String((i % 25) + 1).padStart(2, '0'),
        kind: 'gallery',
        caption: 'Fictional harbor light, plate ' + (i + 1),
        location: '',
        tags: [],
        bytes: image.size * 2,
        hidden: i === 2,
      })
      tx.objectStore('pictures').add({
        id: 'memory/' + id,
        image,
        thumbnail: image,
      })
    }
    entry('Chapter', 'coast', 'Years beside the harbor', {
      start: '2018',
      beginDay: '2018-01-01',
      end: '2026-08',
      endDay: '2026-08-31',
      subtitle: 'A fictional history of a familiar shoreline',
      body: '## Opening reflection\n\nWe learned the sound of the tide before we knew how to read its timetable.',
      closing: 'We still listen for the water from the old steps.',
      cover: 'shore-0',
      refs: [
        { table: 'memories', id: 'shore-0' },
        { table: 'memories', id: 'shore-2' },
        { table: 'books', id: 'book' },
      ],
    })
    entry('Chapter', 'return', 'The road back', {
      start: '2024-02',
      beginDay: '2024-02-01',
      ongoing: true,
      order: 1,
      body: 'Returning made the familiar streets worth a second look.',
      cover: 'shore-1',
      refs: [{ table: 'memories', id: 'shore-1' }],
    })
    entry('Story', 'notebook', 'A notebook at the ferry', {
      start: '2026-08-12',
      beginDay: '2026-08-12',
      body: 'The first page smelled faintly of salt. The ferry bell marked the hours while the notebook filled with unfamiliar place names.',
      chapters: ['coast', 'return'],
      featured: true,
      refs: [{ table: 'memories', id: 'shore-1' }],
    })
    entry('Milestone', 'journey', 'First ferry journey', {
      start: '2026-08',
      beginDay: '2026-08-01',
      first: true,
      body: 'A quiet morning with tide charts and no timetable.',
      chapters: ['coast'],
      featured: true,
    })
    entry('Object', 'bell', 'A brass bell', {
      start: '1990',
      beginDay: '1990-01-01',
      body: 'A fictional object entrusted to the harbor keeper.',
      chapters: ['coast'],
      featured: true,
      refs: [{ table: 'lifeEntries', id: 'journey' }],
    })
    if (stress) {
      for (let i = 0; i < 520; i++) {
        const y = 1994 + (i % 32)
        entry(
          i % 2 ? 'Milestone' : 'Story',
          'bench-' + i,
          'Fictional archive entry ' + i,
          {
            start: String(y),
            beginDay: y + '-01-01',
            chapters: ['coast'],
            body: 'An account of the fictional archive and the people who contributed to it. '.repeat(
              22,
            ),
            refs: [{ table: 'books', id: 'book' }],
            order: i,
          },
        )
      }
      for (let i = 0; i < 2200; i++)
        tx.objectStore('reading').add({
          ...stamp,
          id: 'read-' + i,
          bookId: 'book',
          date: '2026-08-' + String((i % 28) + 1).padStart(2, '0'),
          from: 0,
          to: 5,
          pages: 5,
          chapters: [],
        })
    }
    await committed
    db.close()
  }, stress)
  await page.reload()
}

test('curates overlapping history, edits a story and prints a private fictional autobiography', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000)
  const save = process.env.LIFE_ARTIFACTS === '1'
  const shots = save
    ? resolve('docs/atlas/life-chapters')
    : info.outputPath('views')
  await mkdir(shots, { recursive: true })
  async function capture(name: string) {
    for (const [screen, w, h] of [
      ['desktop', 1440, 960],
      ['mobile', 390, 844],
    ] as const) {
      await page.setViewportSize({ width: w, height: h })
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({
        path: resolve(shots, name + '-' + screen + '.png'),
        animations: 'disabled',
      })
    }
    await page.setViewportSize({ width: 1440, height: 960 })
  }
  await seed(page)
  await expect(
    page.getByRole('link', { name: 'Years beside the harbor' }),
  ).toBeVisible()
  await capture('autobiography')
  await page.getByRole('button', { name: 'Show the chronicle' }).click()
  await expect(
    page.getByRole('heading', { name: 'The Chronicle' }),
  ).toBeVisible()
  await capture('chronicle')
  await page.getByRole('link', { name: 'Years beside the harbor' }).click()
  await expect(
    page.getByRole('heading', { name: 'Years beside the harbor' }),
  ).toBeVisible()
  await expect(page.getByText(/2018 \(year known\)/).first()).toBeVisible()
  await expect(
    page.getByRole('img', { name: 'Fictional harbor light, plate 1' }),
  ).toBeVisible()
  await expect(
    page.getByRole('img', { name: 'Fictional harbor light, plate 3' }),
  ).toHaveCount(0)
  await capture('chapter')
  await page.getByRole('link', { name: 'A notebook at the ferry' }).click()
  await page.getByRole('button', { name: 'Edit story' }).click()
  await page
    .getByRole('textbox', { name: 'Story', exact: true })
    .fill('A revised fictional recollection. The ferry bell marked the hours.')
  await expect(page.getByText('Story saved locally')).toBeVisible()
  await capture('storybook')
  await page.reload()
  await expect(
    page.getByRole('textbox', { name: 'Story', exact: true }),
  ).toHaveValue(/revised fictional/)
  await page.goto(base + '/firsts')
  await expect(
    page.getByRole('link', { name: 'First ferry journey' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'First ferry journey' }).click()
  await page.getByRole('link', { name: 'Commemorative postcard' }).click()
  await expect(
    page.getByRole('button', { name: 'Print or save postcard' }),
  ).toBeVisible()
  await page.goto(base + '/new?kind=Milestone')
  await page
    .getByRole('textbox', { name: 'Title', exact: true })
    .fill('An undated celebration')
  await page.getByRole('button', { name: 'Create milestone' }).click()
  await expect(
    page.getByRole('heading', { name: 'An undated celebration' }),
  ).toBeVisible()
  await expect(page.getByText('Dates unknown')).toBeVisible()
  await page.goto(base + '/firsts')
  await expect(
    page.getByRole('link', { name: 'An undated celebration' }),
  ).toHaveCount(0)
  await page.goto(base + '/almanac')
  await page.getByRole('button', { name: 'Generate almanac' }).click()
  await expect(
    page.getByRole('heading', { name: 'The Literary Review' }),
  ).toBeVisible()
  await expect(page.getByText('Books completed')).toBeVisible()
  await capture('almanac')
  await page.goto(base + '/press')
  await page.getByRole('checkbox', { name: 'Years beside the harbor' }).check()
  await page.getByRole('checkbox', { name: 'The road back' }).check()
  await page
    .getByRole('textbox', { name: 'Book title' })
    .fill('A Harbor Notebook')
  await page
    .getByRole('textbox', { name: 'Introduction' })
    .fill('A fictional autobiography assembled from two overlapping chapters.')
  await page.getByRole('button', { name: 'Prepare book preview' }).click()
  await expect(
    page.getByRole('article', { name: 'Autobiography preview' }),
  ).toBeVisible()
  await expect(page.getByText(/revised fictional recollection/)).toHaveCount(0)
  await page
    .getByRole('checkbox', {
      name: 'Include reflections and featured story text',
    })
    .check()
  await page
    .getByRole('checkbox', { name: 'Include selected photographs' })
    .check()
  await expect(
    page.getByText(/revised fictional recollection/).first(),
  ).toBeVisible()
  await expect(page.locator('.life-book img')).toHaveCount(4)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (image) => image.decode()))
  })
  await capture('press')
  if (save) await mkdir(resolve('output/pdf'), { recursive: true })
  const pdf = await page.pdf({
    path: save
      ? resolve('output/pdf/a-harbor-notebook.pdf')
      : info.outputPath('sample.pdf'),
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  })
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true)
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(base + '/entry/coast')
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Years beside the harbor' }),
  ).toBeVisible()
})

test('measures chapter navigation and almanac with 520 historical entries and 2,200 sessions', async ({
  page,
}, info) => {
  test.setTimeout(90000)
  await seed(page, true)
  const measure: Record<string, number> = {}
  let start = performance.now()
  await page.goto('#/atlas')
  await expect(
    page.getByRole('heading', { name: 'A life in progress.' }),
  ).toBeVisible()
  measure.atlas = Math.round(performance.now() - start)
  start = performance.now()
  await page.goto(base)
  await expect(
    page.getByRole('link', { name: 'Years beside the harbor' }),
  ).toBeVisible()
  measure.startup = Math.round(performance.now() - start)
  start = performance.now()
  await page.getByRole('link', { name: 'Years beside the harbor' }).click()
  await expect(
    page.getByRole('heading', { name: 'Stories, milestones and mementos' }),
  ).toBeVisible()
  measure.chapter = Math.round(performance.now() - start)
  await page.getByText('Choose a source', { exact: true }).click()
  start = performance.now()
  await page.getByLabel('Find source').fill('Fictional harbor')
  await expect(
    page.getByRole('button', { name: /Select Fictional harbor light/ }).first(),
  ).toBeVisible()
  measure.references = Math.round(performance.now() - start)
  await page.goto(base + '/entry/notebook?edit=1')
  start = performance.now()
  await page
    .getByRole('textbox', { name: 'Story', exact: true })
    .fill('Historical benchmark edit.')
  await expect(page.getByText('Story saved locally')).toBeVisible()
  measure.autosave = Math.round(performance.now() - start)
  await page.goto(base + '/almanac')
  start = performance.now()
  await page.getByRole('button', { name: 'Generate almanac' }).click()
  await expect(
    page.getByRole('heading', { name: 'The Literary Review' }),
  ).toBeVisible()
  measure.almanac = Math.round(performance.now() - start)
  await page.goto(base + '/press')
  await page.getByRole('checkbox', { name: 'Years beside the harbor' }).check()
  start = performance.now()
  await page.getByRole('button', { name: 'Prepare book preview' }).click()
  await expect(
    page.getByRole('article', { name: 'Autobiography preview' }),
  ).toBeVisible()
  await page.pdf({
    path: info.outputPath('benchmark.pdf'),
    preferCSSPageSize: true,
  })
  measure.print = Math.round(performance.now() - start)
  await page.goto('#/settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const archive = info.outputPath('fictional-life.zip')
  await (await download).saveAs(archive)
  const isolated = await page
    .context()
    .browser()!
    .newContext({ baseURL: info.project.use.baseURL })
  try {
    const recovery = await isolated.newPage()
    await recovery.goto('#/')
    await recovery.getByRole('button', { name: 'Start your arc' }).click()
    await recovery
      .getByRole('dialog')
      .getByLabel('Arc name')
      .fill('Fictional recovery arc')
    await recovery.getByRole('dialog').getByLabel('Display name').fill('Reader')
    await recovery.getByRole('button', { name: 'Start tracking' }).click()
    await expect(
      recovery.getByRole('heading', { name: 'Welcome back, Reader.' }),
    ).toBeVisible()
    await recovery.goto('#/settings')
    start = performance.now()
    await recovery.getByLabel('Import backup').setInputFiles(archive)
    const dialog = recovery.getByRole('dialog')
    await dialog.getByText('Replace all records', { exact: false }).click()
    await dialog.getByRole('button', { name: 'Confirm replace' }).click()
    await expect(recovery.locator('.toast')).toContainText('Backup restored')
    measure.restore = Math.round(performance.now() - start)
    await recovery.goto(base + '/entry/coast')
    await expect(
      recovery.getByRole('heading', { name: 'Years beside the harbor' }),
    ).toBeVisible()
    await expect(
      recovery.getByRole('img', { name: 'Fictional harbor light, plate 1' }),
    ).toBeVisible()
    expect(
      await recovery.evaluate(async () => {
        const req = indexedDB.open('WinterArc')
        const db = await new Promise<IDBDatabase>((ok, fail) => {
          req.onsuccess = () => ok(req.result)
          req.onerror = () => fail(req.error)
        })
        const count = db
          .transaction('lifeEntries')
          .objectStore('lifeEntries')
          .count()
        const total = await new Promise<number>((ok, fail) => {
          count.onsuccess = () => ok(count.result)
          count.onerror = () => fail(count.error)
        })
        db.close()
        return total
      }),
    ).toBe(525)
  } finally {
    await isolated.close()
  }
  if (process.env.LIFE_ARTIFACTS === '1')
    await writeFile(
      resolve('docs/atlas/life-chapters/measurements.json'),
      JSON.stringify(measure, null, 2) + '\n',
    )
  console.log('LIFE_BENCHMARK', measure)
})
