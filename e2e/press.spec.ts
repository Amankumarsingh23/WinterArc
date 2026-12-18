import { offlineReady } from './offline-ready'
import { publishLocally, refreshReports, studioStage } from './press-studio'
import { expect, test, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = '#/atlas/press'
async function seed(page: Page) {
  await page.goto(root)
  await expect(
    page.getByRole('heading', { name: 'The Atlas Press' }),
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
  await page.evaluate(async () => {
    const request = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const rows: [string, object][] = []
    const stamp = (id: string, date: string) => ({
      id,
      date,
      created: date + 'T12:00:00.000Z',
      updated: date + 'T12:00:00.000Z',
      arcId: 'winter-fiction',
    })
    const add = (table: string, id: string, date: string, fields: object) =>
      rows.push([table, { ...stamp(id, date), ...fields }])
    add('arcs', 'winter-fiction', '2026-10-01', {
      name: 'The harbor notebook',
      start: '2026-10-01',
      end: '2026-12-31',
      archived: false,
    })
    add('arcs', 'earlier-fiction', '2025-12-01', {
      name: 'The first winter',
      start: '2025-12-01',
      end: '2025-12-31',
      archived: true,
    })
    const notes = [
      ['harbor', 'The Lantern at Low Tide', 'Mara Field', 124],
      ['maps', 'A Field Guide to Imagined Maps', 'Ellis Rowan', 82],
      ['weather', 'The Small Weather Almanac', 'Clara Finch', 46],
    ] as const
    for (const [id, title, author, pages] of notes) {
      const date = '2026-12-05'
      add('books', id, date, {
        title,
        author,
        category: 'Literature',
        total: pages,
        starting: 0,
        current: pages,
        start: '2026-12-01',
        completed: date,
        status: 'Completed',
      })
      add('reading', id + '-reading', date, {
        bookId: id,
        from: 0,
        to: pages,
        pages,
        minutes: pages,
        chapters: [],
      })
    }
    add('reading', 'last-year', '2025-12-05', {
      bookId: 'harbor',
      arcId: 'earlier-fiction',
      from: 0,
      to: 34,
      pages: 34,
      chapters: [],
    })
    add('reading', 'sparse-read', '2026-11-12', {
      bookId: 'maps',
      from: 0,
      to: 17,
      pages: 17,
      chapters: [],
    })
    for (const [id, title, type, minutes] of [
      ['signal', 'The Last Signal', 'Movie', 96],
      ['north', 'Northbound', 'TV series', 42],
      ['clouds', 'Cloud Atlas for Beginners', 'Short film', 19],
    ] as const) {
      add('media', id, '2026-12-01', {
        title,
        type,
        status: 'Completed',
        rating: 8,
      })
      add('watch', id + '-watch', '2026-12-08', {
        mediaId: id,
        minutes,
        outcome: 'completed',
      })
    }
    add('watch', 'signal-repeat', '2026-12-11', {
      mediaId: 'signal',
      minutes: 30,
      outcome: 'partial',
      rewatch: true,
    })
    add('dsa', 'legacy-quota', '2026-12-09', { mode: 'Quick', count: 7 })
    add('domains', 'math', '2026-12-02', {
      name: 'Applied mathematics',
      description: '',
    })
    for (const [id, name] of [
      ['graphs', 'Graph traversal'],
      ['signals', 'Signal sampling'],
    ]) {
      add('skills', id, '2026-12-03', {
        domainId: 'math',
        name,
        status: 'Understood',
        description: '',
        notes: '',
        evidence: '',
        prerequisites: [],
        books: [],
        chapters: [],
        sessions: [],
        resource: '',
      })
    }
    add('learning', 'winter-study', '2026-12-10', {
      skillId: 'graphs',
      conceptIds: ['graphs', 'signals'],
      status: 'Learning',
      kind: 'session',
      minutes: 55,
      notes: '',
    })
    add('vitalityEntries', 'winter-walk', '2026-12-11', {
      kind: 'sport',
      title: 'Harbor walk',
      minutes: 35,
    })
    add('journal', 'winter-journal', '2026-12-10', {
      mood: 'Calm',
      notes: 'Fictional journal passage selected for testing.',
    })
    add('envelopes', 'sealed-fiction', '2026-12-09', {
      opening: '2035-12-09',
      sealed: '2026-12-09T12:00:00.000Z',
      color: 'Mint',
      attachment: false,
    })
    add('letters', 'sealed-fiction', '2026-12-09', {
      title: 'SEALED_FICTIONAL_TITLE',
      body: 'SEALED_FICTIONAL_BODY',
      opening: '2035-12-09',
      occasion: 'SEALED_FICTIONAL_OCCASION',
      color: 'Mint',
      attachment: false,
      sealed: '2026-12-09T12:00:00.000Z',
    })
    const palettes = [
      ['#f6cd9b', '#718a88', '#3a4c51'],
      ['#c3d8dd', '#547788', '#223c49'],
      ['#f2d3b7', '#9d7769', '#3c4a50'],
      ['#bcc6d8', '#776680', '#26394c'],
    ]
    for (let n = 1; n <= 16; n++) {
      const canvas = document.createElement('canvas')
      canvas.width = 1000
      canvas.height = 650
      const ctx = canvas.getContext('2d')!
      const [sky, water, ground] = palettes[n % palettes.length]
      const gradient = ctx.createLinearGradient(0, 0, 0, 650)
      gradient.addColorStop(0, sky)
      gradient.addColorStop(0.55, water)
      gradient.addColorStop(1, ground)
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 1000, 650)
      ctx.fillStyle = '#fce7ba'
      ctx.beginPath()
      ctx.arc(
        130 + n * 41,
        100 + (n % 4) * 31,
        34 + (n % 3) * 9,
        0,
        Math.PI * 2,
      )
      ctx.fill()
      for (let k = 0; k < 18; k++) {
        ctx.strokeStyle = k % 3 === 0 ? '#ffe1bc88' : '#dbe8e352'
        ctx.lineWidth = 2 + (k % 3)
        ctx.beginPath()
        ctx.moveTo((k * 37 + n * 13) % 330, 402 + k * 12)
        ctx.lineTo(610 + ((k * 53 + n * 17) % 390), 402 + k * 12)
        ctx.stroke()
      }
      ctx.fillStyle = ground
      ctx.beginPath()
      ctx.moveTo(0, 650)
      ctx.lineTo(0, 410 + n * 3)
      ctx.lineTo(240 + n * 14, 460)
      ctx.lineTo(560, 650)
      ctx.fill()
      for (let k = 0; k < 7; k++)
        ctx.fillRect(43 + k * 23, 405 + (k % 4) * 11, 4, 96)
      const image = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, 'image/jpeg', 0.82),
      )
      canvas.width = 240
      canvas.height = 156
      const preview = canvas.getContext('2d')!
      const bitmap = await createImageBitmap(image!)
      preview.drawImage(bitmap, 0, 0, 240, 156)
      bitmap.close()
      const thumbnail = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, 'image/jpeg', 0.73),
      )
      const id = 'shore-' + n
      add('memories', id, '2026-12-' + String(n).padStart(2, '0'), {
        caption: 'Harbor light, plate ' + n,
        location: 'Fictional shore',
        tags: [],
        bytes: image!.size + thumbnail!.size,
      })
      rows.push(['pictures', { id: 'memory/' + id, image, thumbnail }])
    }
    const transaction = db.transaction(
      [...new Set(rows.map(([table]) => table))],
      'readwrite',
    )
    const finished = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error)
    })
    for (const [table, row] of rows) transaction.objectStore(table).put(row)
    await finished
    db.close()
  })
}

async function prepare(
  page: Page,
  title: string,
  format: string,
  month = '2026-12',
) {
  await page.goto(root + '/new')
  await page.getByLabel('Reporting month').fill(month)
  await page.getByLabel('Working headline').fill(title)
  await page.getByLabel('Edition format').selectOption(format)
  await page.getByRole('button', { name: 'Create draft' }).click()
  await expect(
    page.getByRole('heading', { name: 'Editorial Studio' }),
  ).toBeVisible()
  const now = performance.now()
  await refreshReports(page)
  await studioStage(page, 'Writing')
  await expect(
    page
      .locator('summary')
      .filter({ hasText: /^Edit article .*The Literary Review$/ }),
  ).toBeVisible()
  return Math.round(performance.now() - now)
}

async function publish(page: Page, title: string) {
  await publishLocally(page, title)
  return page.url()
}

test('edits, publishes and prints fictional editions with privacy and offline navigation', async ({
  page,
}, info) => {
  test.setTimeout(180_000)
  const artifacts = process.env.PRESS_ARTIFACTS === '1'
  const screenshots = artifacts
    ? resolve('docs/atlas/press')
    : info.outputPath('screenshots')
  const pdfs = artifacts ? resolve('output/pdf') : info.outputPath('pdf')
  await mkdir(screenshots, { recursive: true })
  await mkdir(pdfs, { recursive: true })
  const measures: Record<string, number> = {}
  async function capture(name: string, section?: string) {
    if (!artifacts) return
    for (const [label, width, height] of [
      ['desktop', 1440, 1000],
      ['mobile', 390, 844],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => document.fonts.ready)
      if (section) await page.locator(section).scrollIntoViewIfNeeded()
      else await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({
        path: resolve(screenshots, name + '-' + label + '.png'),
        animations: 'disabled',
      })
    }
    await page.setViewportSize({ width: 1440, height: 1000 })
  }
  async function pdf(url: string, name: string, photos = 0, paper = 'A4') {
    const start = performance.now()
    await page.goto(url + '/print')
    await expect(
      page.getByRole('button', { name: 'Print or Save as PDF' }),
    ).toBeVisible()
    await page.getByLabel('Paper size').selectOption(paper)
    await expect(page.locator('.press-newspaper img')).toHaveCount(photos)
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
    measures[name + ' preview'] = Math.round(performance.now() - start)
    if (name === 'classic') await capture('print-preview')
    const print = performance.now()
    const bytes = await page.pdf({
      path: ['brief', 'classic', 'collector'].includes(name)
        ? resolve(pdfs, 'aman-times-' + name + '.pdf')
        : info.outputPath('aman-times-' + name + '.pdf'),
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
    })
    measures[name + ' PDF'] = Math.round(performance.now() - print)
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  }
  await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'))
  await seed(page)
  const openTime = performance.now()
  await page.goto('#/atlas')
  await expect(
    page.getByRole('heading', { name: 'A life in progress.' }),
  ).toBeVisible()
  measures['Atlas Home startup'] = Math.round(performance.now() - openTime)
  const pressTime = performance.now()
  await page.goto(root)
  await expect(
    page.getByRole('heading', { name: 'The Atlas Press' }),
  ).toBeVisible()
  measures['Press startup'] = Math.round(performance.now() - pressTime)
  await capture('home')
  measures['sparse prepare'] = await prepare(
    page,
    'November in a few lines',
    'Brief',
    '2026-11',
  )
  await page
    .getByLabel('Cover story')
    .fill(
      'Seventeen pages and a quiet afternoon. Some months need little more than a bookmark.',
    )
  const brief = await publish(page, 'November in a few lines')
  await pdf(brief, 'brief')
  measures['active prepare'] = await prepare(
    page,
    'The month of small discoveries',
    'Classic',
  )
  await page
    .getByLabel('Subtitle')
    .fill('Books, screenings and a notebook filled by the harbor')
  await page
    .getByLabel('Cover story')
    .fill(
      'On the first cold morning, the harbor had the clarity of a clean page. By the end of the month that page held three books, an evening at the cinema, and the beginning of a better map of the work ahead.',
    )
  await studioStage(page, 'Edition')
  await page.getByLabel('Historical comparison').selectOption('A year ago')
  let start = performance.now()
  await page.getByRole('button', { name: 'Use this period and gather again' }).click()
  await studioStage(page, 'Writing')
  await expect(
    page.locator('summary').filter({ hasText: /^Edit article .*Historical comparison$/ }),
  ).toBeVisible()
  await expect(page.getByText(/2025-12-01 to 2025-12-31/)).toHaveCount(1)
  measures['historical prepare'] = Math.round(performance.now() - start)
  await expect(page.getByLabel('Cover story')).toHaveValue(/first cold morning/)
  await page
    .getByLabel(/Looking ahead or a personal note/)
    .fill('Leave room for another walk, and carry the small notebook.')
  await capture('studio')
  start = performance.now()
  const classic = await publish(page, 'The month of small discoveries')
  await expect(page.getByText(/Leave room for another walk/)).toBeVisible()
  await expect(page.getByText('Reported through 18 December 2026.')).toBeVisible()
  // 124 + 82 + 46 pages this December, 34 the December before.
  const compared = page.locator('#press-section-historical')
  await expect(compared.getByRole('heading', { level: 2 })).toHaveText('A Year Ago')
  await expect(compared.getByRole('row', { name: /Pages read/ })).toContainText(/34\s*252/)
  measures['publication save and navigation'] = Math.round(
    performance.now() - start,
  )
  await expect(page.getByText('SEALED_FICTIONAL_BODY')).toHaveCount(0)
  await expect(page.getByText('SEALED_FICTIONAL_TITLE')).toHaveCount(0)
  await capture('broadsheet')
  await capture('front-page')
  for (const id of [
    'numbers',
    'literary',
    'cinema',
    'coding',
    'intellectual',
    'historical',
  ])
    await capture(id, '#press-section-' + id)
  await pdf(classic, 'classic')
  await pdf(classic, 'classic-letter', 0, 'Letter')
  await page.goto(root + '/new?type=Special')
  await page.getByLabel('From', { exact: true }).fill('2026-12-01')
  await page.getByLabel('Through', { exact: true }).fill('2026-12-31')
  await page.getByLabel('Working headline').fill('Along the winter shoreline')
  await page.getByLabel('Edition format').selectOption('Collector')
  await page.getByRole('button', { name: 'Create draft' }).click()
  await expect(
    page.getByRole('heading', { name: 'Editorial Studio' }),
  ).toBeVisible()
  start = performance.now()
  await refreshReports(page)
  await studioStage(page, 'Stories and photographs')
  const photoSources = page.locator('details').filter({
    has: page
      .locator('summary')
      .filter({ hasText: /^Source selection .*Photographs/ }),
  })
  await photoSources.locator('summary').click()
  measures['photo-heavy prepare'] = Math.round(performance.now() - start)
  const photoChoices = await photoSources.getByRole('checkbox').all()
  expect(photoChoices).toHaveLength(16)
  for (const choice of photoChoices) await choice.check()
  await page.getByLabel('Cover photograph').selectOption('shore-1')
  await studioStage(page, 'Layout')
  await page.getByRole('radio', { name: /^Illustrated Journal/ }).check()
  await studioStage(page, 'Writing')
  await page.getByLabel('Subtitle').fill('Sixteen studies in harbor light')
  await page
    .getByLabel('Cover story')
    .fill(
      'The same shore drew a different horizon every day. These plates follow the changing color of the water, the long shadows on the path, and the light caught in the late afternoon.',
    )
  const collector = await publish(page, 'Along the winter shoreline')
  await capture('illustrated')
  await capture('photo-essay', '#press-section-photographs')
  await page.getByLabel('Show shareable view').check()
  await expect(page.locator('.press-newspaper img')).toHaveCount(0)
  await expect(
    page.getByText('The same shore drew', { exact: false }),
  ).toHaveCount(0)
  await page.getByLabel('Show shareable view').uncheck()
  // Sixteen photographs: the cover is not printed a second time.
  await pdf(collector, 'collector', 16)
  await pdf(collector, 'collector-a3', 16, 'A3')
  start = performance.now()
  await page.goto(root + '/archive')
  await expect(
    page.getByRole('link', { name: 'Along the winter shoreline' }),
  ).toBeVisible()
  measures['archive load'] = Math.round(performance.now() - start)
  await capture('archive')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
  await offlineReady(page)
  await page.context().setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('link', { name: 'Along the winter shoreline' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Along the winter shoreline' }).click()
  await expect(
    page.getByRole('heading', { name: 'Along the winter shoreline' }),
  ).toBeVisible()
  if (artifacts) {
    await page.context().setOffline(false)
    await prepare(page, 'Long text layout study', 'Brief', '2026-10')
    const long = Array.from(
      { length: 36 },
      (_, i) =>
        `Passage ${i + 1}. The fictional editor walked along the shore, put the notebook away, and returned with the next paragraph in mind.`,
    ).join('\n\n')
    await page.getByLabel('Cover story').fill(long)
    const longIssue = await publish(page, 'Long text layout study')
    await pdf(longIssue, 'long-text')

    await page.evaluate(async () => {
      const open = indexedDB.open('WinterArc')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      const tx = db.transaction(['issueCards', 'reading'], 'readwrite')
      const finished = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      for (let index = 0; index < 500; index++) {
        const year = 2014 + (index % 12)
        const date = year + '-02-08'
        const timestamp = date + 'T12:00:00.000Z'
        tx.objectStore('issueCards').put({
          id: 'stress-card-' + index,
          slot: 'stress-slot-' + index,
          headline: 'Fictional archive issue ' + index,
          number: 'S ' + index,
          state: 'Published',
          kind: 'Special',
          year: String(year),
          from: date,
          to: date,
          updated: timestamp,
          published: timestamp,
        })
        for (let session = 0; session < 24; session++) {
          tx.objectStore('reading').put({
            id: 'stress-reading-' + index + '-' + session,
            date,
            created: timestamp,
            updated: timestamp,
            bookId: 'harbor',
            from: 0,
            to: 12,
            pages: 12,
            minutes: 22,
            chapters: [],
          })
        }
      }
      await finished
      db.close()
    })
    start = performance.now()
    await page.goto(root + '/archive')
    await expect(page.locator('.press-shelf li')).toHaveCount(18)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page.getByText('Page 2', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('link', { name: /Fictional archive issue/ }).first(),
    ).toBeVisible()
    measures['504 cards open and next page'] = Math.round(
      performance.now() - start,
    )
    measures['12,000 sessions historical month'] = await prepare(
      page,
      'February archive',
      'Brief',
      '2025-02',
    )
    await writeFile(
      resolve(screenshots, 'measurements.json'),
      JSON.stringify(measures, null, 2) + '\n',
    )
  }
})
