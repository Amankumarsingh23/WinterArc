import { offlineReady } from './offline-ready'
import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const calendar = '#/atlas/calendar'
test.use({ actionTimeout: 8000 })
test('explores a fictional calendar, preserves private events and creates printable keepsakes offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000)
  const root =
    process.env.CALENDAR_ARTIFACTS === '1'
      ? resolve('docs/atlas/life-calendar')
      : info.outputPath('views')
  await mkdir(root, { recursive: true })
  async function capture(name: string) {
    for (const [mode, width, height] of [
      ['desktop', 1440, 960],
      ['mobile', 390, 844],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({
        path: resolve(root, name + '-' + mode + '.png'),
        animations: 'disabled',
        fullPage: true,
      })
    }
    await page.setViewportSize({ width: 1440, height: 960 })
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date('2026-12-13T12:00:00.000Z'))
  await page.goto(calendar)
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  await page.evaluate(async () => {
    const open = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const tx = db.transaction(
      ['reading', 'lifeEntries', 'brainEntries'],
      'readwrite',
    )
    const stamp = {
      created: '2026-12-13T08:00:00.000Z',
      updated: '2026-12-13T08:00:00.000Z',
    }
    tx.objectStore('reading').add({
      ...stamp,
      id: 'reading-fixture',
      date: '2026-12-13',
      bookId: 'book-fixture',
      from: 1,
      to: 18,
      pages: 18,
      chapters: [],
    })
    tx.objectStore('brainEntries').add({
      ...stamp,
      id: 'note-fixture',
      kind: 'Idea',
      title: 'A fictional idea',
      body: 'SECRET STORY BODY',
      tags: [],
      refs: [],
      collections: [],
      inbox: false,
      archived: false,
      excluded: false,
      favorite: false,
    })
    tx.objectStore('lifeEntries').add({
      ...stamp,
      id: 'history-fixture',
      kind: 'Milestone',
      title: 'A fictional first',
      body: 'SECRET RECOLLECTION',
      start: '2025-12-13',
      beginDay: '2025-12-13',
      ongoing: false,
      favorite: true,
      first: true,
      featured: false,
      order: 0,
      tags: [],
      refs: [],
      chapters: [],
    })
    await new Promise<void>((ok, fail) => {
      tx.oncomplete = () => ok()
      tx.onabort = () => fail(tx.error)
    })
    db.close()
  })
  await page.reload()
  await expect(
    page.getByRole('link', { name: 'Reading session', exact: true }),
  ).toBeVisible()
  await capture('almanac')
  await page.getByRole('button', { name: 'Show the Time Observatory' }).focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'The Time Observatory' }),
  ).toBeVisible()
  await capture('observatory')
  await page.getByLabel('World', { exact: true }).selectOption('Library')
  await expect(page.getByRole('link', { name: 'Idea captured' })).toHaveCount(0)
  await page
    .getByRole('link', { name: 'Add calendar event', exact: true })
    .click()
  await page
    .getByLabel('Title', { exact: true })
    .fill('Fictional solstice gathering')
  await page
    .getByLabel('Description', { exact: true })
    .fill('PRIVATE APPOINTMENT DETAILS')
  await page.getByLabel('Intended date').fill('2026-12-13')
  await page.getByLabel('Local time').fill('09:30')
  await page.getByLabel('Event category').selectOption('Anniversary')
  await page.getByLabel('Recurrence').selectOption('Annual')
  await page.getByLabel('Keep in the Anniversary Book').check()
  await page.getByRole('button', { name: 'Save event' }).click()
  await expect(
    page.getByRole('heading', { name: /13 December 2026/ }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Anniversary', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('PRIVATE APPOINTMENT DETAILS')).toHaveCount(0)
  await expect(page.getByText('SECRET STORY BODY')).toHaveCount(0)
  await capture('day-machine')
  await page.getByRole('button', { name: 'Previous documented day' }).click()
  await expect(
    page.getByRole('heading', { name: /13 December 2025/ }),
  ).toBeVisible()
  await page.goto(calendar + '/on-this-day?date=2026-12-13')
  await expect(
    page.getByRole('link', { name: 'First experience' }),
  ).toBeVisible()
  await capture('on-this-day')
  await page.goto(calendar + '/anniversaries')
  await expect(
    page.getByText('Fictional solstice gathering').first(),
  ).toBeVisible()
  await capture('anniversary')
  await page.goto(calendar + '/weeks')
  await page.getByLabel('Birth date or year').fill('2000-02-29')
  await expect(
    page.getByRole('link', { name: 'Week beginning 2000-02-29' }),
  ).toBeVisible()
  await capture('weeks')
  await page.goto(calendar + '/portrait?date=2025-12-13')
  await expect(
    page.getByRole('link', { name: 'First experience' }),
  ).toBeVisible()
  await capture('portrait')
  await page.goto(calendar + '/compare')
  await page.getByLabel('Align the elapsed portions').check()
  await page.getByRole('button', { name: 'Generate comparison' }).click()
  await expect(
    page.getByRole('heading', { name: 'Parallel Lives comparison' }),
  ).toBeVisible()
  await expect(
    page.getByText(/2026-12-01 to 2026-12-13 · 13 days/),
  ).toBeVisible()
  await page
    .getByLabel('Personal observation')
    .fill('A fictional private note for this comparison.')
  await expect(page.locator('.cal-print')).not.toContainText(
    'fictional private note',
  )
  await capture('parallel')
  const comparison = await page.pdf({
    path: info.outputPath('comparison.pdf'),
    format: 'A4',
    printBackground: true,
  })
  expect(comparison.subarray(0, 5).toString()).toBe('%PDF-')
  await page.goto(calendar + '/postcard?date=2026-12-13')
  await page
    .getByLabel('Personal caption')
    .fill('Light through a December window.')
  await expect(page.locator('.cal-print')).not.toContainText('Light through')
  await page
    .getByLabel('Include my caption and selected photograph in print')
    .check()
  await expect(page.locator('.cal-print')).toContainText('Light through')
  await capture('postcard')
  const postcard = await page.pdf({
    path: info.outputPath('postcard.pdf'),
    format: 'A4',
    printBackground: true,
  })
  expect(postcard.subarray(0, 5).toString()).toBe('%PDF-')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true)
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(calendar + '/day?date=2026-12-13')
  await page.reload()
  await expect(
    page.getByRole('link', { name: 'Anniversary', exact: true }),
  ).toBeVisible()
})

test('measures date queries and printing in a multi-year fictional archive', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(90000)
  await page.clock.setFixedTime(new Date('2026-12-13T12:00:00.000Z'))
  await page.goto(calendar)
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  await page.evaluate(async () => {
    const request = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      request.onsuccess = () => ok(request.result)
      request.onerror = () => fail(request.error)
    })
    const tx = db.transaction(
      [
        'reading',
        'watch',
        'calendarEvents',
        'journal',
        'books',
        'media',
        'arcs',
        'settings',
      ],
      'readwrite',
    )
    const created = '2018-01-01T12:00:00.000Z'
    const common = { created, updated: created }
    for (let n = 0; n < 3; n++)
      tx.objectStore('arcs').add({
        ...common,
        id: 'fictional-arc-' + n,
        name: 'Fictional arc ' + n,
        start: '2018-01-01',
        archived: n > 0,
      })
    tx.objectStore('settings').add({
      ...common,
      id: 'preferences',
      name: 'Reader',
      zone: 'UTC',
      theme: 'Light',
      animation: false,
      active: 'fictional-arc-0',
    })
    tx.objectStore('books').add({
      ...common,
      id: 'book',
      title: 'Fictional book',
      author: 'Reader',
      category: 'Literature',
      total: 100,
      starting: 0,
      current: 10,
      start: '2018-01-01',
      status: 'Reading',
    })
    tx.objectStore('media').add({
      ...common,
      id: 'film',
      title: 'Fictional film',
      type: 'Movie',
      status: 'Watching',
    })
    for (let index = 0; index < 8000; index++) {
      const date = new Date(Date.UTC(2018, 0, 1 + (index % 3200)))
        .toISOString()
        .slice(0, 10)
      const stamp = {
        id: 'fiction-' + index,
        created: date + 'T12:00:00.000Z',
        updated: date + 'T12:00:00.000Z',
      }
      tx.objectStore('reading').put({
        ...stamp,
        date,
        bookId: 'book',
        from: 1,
        to: 10,
        pages: 10,
        chapters: [],
      })
      tx.objectStore('watch').put({
        ...stamp,
        date,
        mediaId: 'film',
        minutes: 30,
      })
      tx.objectStore('journal').put({
        ...stamp,
        date,
        arcId: 'fictional-arc-' + Math.floor(index / 3200),
        title: 'Fictional journal',
        mood: '',
      })
      if (index < 120)
        tx.objectStore('calendarEvents').put({
          ...stamp,
          date,
          kind: 'Anniversary',
          status: 'Planned',
          title: 'Fictional anniversary ' + index,
          description: '',
          commemorate: true,
          recurrence: 'Annual',
        })
    }
    await new Promise<void>((ok, fail) => {
      tx.oncomplete = () => ok()
      tx.onabort = () => fail(tx.error)
    })
    db.close()
  })
  const result: Record<string, number> = {}
  async function time(key: string, work: () => Promise<unknown>) {
    const start = performance.now()
    await work()
    result[key] = Math.round(performance.now() - start)
  }
  await time('startup', async () => {
    await page.goto(calendar + '?date=2026-08-13')
    await expect(
      page.getByRole('link', { name: 'Reading session', exact: true }).first(),
    ).toBeVisible()
  })
  await time('month', async () => {
    await page.getByRole('button', { name: 'Previous', exact: true }).click()
    await expect(page.getByText('2026-07-01 to 2026-07-31')).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Reading session', exact: true }).first(),
    ).toBeVisible()
  })
  await time('year', async () => {
    await page.getByLabel('Calendar view').selectOption('Year')
    await expect(
      page.getByRole('button', { name: /^July · [1-9]/ }),
    ).toBeVisible()
  })
  await time('day', async () => {
    await page.goto(calendar + '/day?date=2026-07-13')
    await expect(
      page.getByRole('link', { name: 'Reading session', exact: true }).first(),
    ).toBeVisible()
  })
  await time('random', async () => {
    await page
      .getByRole('button', { name: 'Take me back', exact: true })
      .click()
    await expect(
      page.getByRole('link', { name: 'Reading session', exact: true }).first(),
    ).toBeVisible()
    await expect(
      page.getByRole('status').filter({ hasText: 'Looking through' }),
    ).toHaveCount(0)
  })
  await time('anniversaries', async () => {
    await page.goto(calendar + '/anniversaries')
    await expect(
      page.getByText('Fictional anniversary 119', { exact: true }).first(),
    ).toBeVisible()
  })
  await page.goto(calendar + '/compare')
  await page.getByLabel('From A').fill('2025-07-01')
  await page.getByLabel('Through A').fill('2025-07-31')
  await page.getByLabel('From B').fill('2026-07-01')
  await page.getByLabel('Through B').fill('2026-07-31')
  await time('parallel', async () => {
    await page.getByRole('button', { name: 'Generate comparison' }).click()
    await expect(
      page.getByRole('heading', { name: 'Parallel Lives comparison' }),
    ).toBeVisible()
  })
  await time('print', () =>
    page.pdf({ path: info.outputPath('archive-comparison.pdf'), format: 'A4' }),
  )
  await page.goto('#/settings')
  const download = page.waitForEvent('download', { timeout: 20000 })
  await page.getByRole('button', { name: 'Export backup' }).click()
  const archive = info.outputPath('fictional-calendar.zip')
  await (await download).saveAs(archive)
  const destination = await browser.newContext({
    baseURL: info.project.use.baseURL,
  })
  try {
    const restored = await destination.newPage()
    await restored.goto('#/')
    await restored.getByRole('button', { name: 'Start your arc' }).click()
    await restored
      .getByRole('dialog')
      .getByLabel('Arc name')
      .fill('Recovery fixture')
    await restored.getByRole('dialog').getByLabel('Display name').fill('Reader')
    await restored.getByRole('button', { name: 'Start tracking' }).click()
    await expect(
      restored.getByRole('heading', { name: 'Welcome back, Reader.' }),
    ).toBeVisible()
    await restored.goto('#/settings')
    await time('restore', async () => {
      await restored.getByLabel('Import backup').setInputFiles(archive)
      const dialog = restored.getByRole('dialog')
      await dialog.getByText('Replace all records', { exact: false }).click()
      await dialog.getByRole('button', { name: 'Confirm replace' }).click()
      await expect(restored.locator('.toast')).toContainText('Backup restored', { timeout: 20000 })
    })
    await restored.goto(calendar + '/anniversaries')
    await expect(
      restored.getByText('Fictional anniversary 119', { exact: true }).first(),
    ).toBeVisible()
  } finally {
    await destination.close()
  }
  console.log('LIFE_CALENDAR_BENCHMARK', result)
  if (process.env.CALENDAR_ARTIFACTS === '1') {
    const dir = resolve('docs/atlas/life-calendar')
    await mkdir(dir, { recursive: true })
    await writeFile(
      resolve(dir, 'measurements.json'),
      JSON.stringify(result, null, 2) + '\n',
    )
  }
})
