import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const root = './#/atlas/library'
test.use({ timezoneId: 'Asia/Kolkata' })

async function fixture(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-10T13:30:00Z'))
  await page.goto(root)
  await expect(
    page.getByRole('heading', { name: 'Reading Room' }),
  ).toBeVisible()
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('WinterArc')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(
          ['arcs', 'books', 'reading', 'chapters', 'settings'],
          'readwrite',
        )
        const stamp = {
          created: '2026-01-01T12:00:00.000Z',
          updated: '2026-01-01T12:00:00.000Z',
        }
        tx.objectStore('arcs').put({
          ...stamp,
          id: 'first',
          name: 'First Winter',
          start: '2026-01-01',
          end: '2026-02-01',
          archived: true,
        })
        tx.objectStore('arcs').put({
          ...stamp,
          id: 'next',
          name: 'New Arc',
          start: '2026-12-01',
          archived: false,
        })
        tx.objectStore('settings').put({
          ...stamp,
          id: 'preferences',
          zone: 'Asia/Kolkata',
          active: 'next',
          name: '',
          theme: 'Dark',
          animation: true,
        })
        const titles = [
          'Stories from the Ridge',
          'Notes on Systems',
          'The Floating Library',
          'Evening Field Notes',
          'A Book of Hours',
          'Small Ways of Seeing',
          'Old Mountain Roads',
          'The Last Lantern',
          'Reading the City',
        ]
        for (const [i, title] of titles.entries()) {
          const id = 'book-' + i
          tx.objectStore('books').put({
            ...stamp,
            id,
            title,
            author: ['Asha Sen', 'N. Mehra', 'Daniel West'][i % 3],
            arcId: 'first',
            edition: i === 1 ? 'Second edition' : undefined,
            category: i === 1 ? 'Technical' : 'Literature',
            status: [
              'Reading',
              'Reading',
              'Planned',
              'Completed',
              'Paused',
              'Planned',
              'Completed',
              'Planned',
              'Reading',
            ][i],
            total: i === 5 ? 0 : 264 + i * 12,
            current: 0,
            starting: 0,
            start: '2026-01-01',
            completed: i === 3 || i === 6 ? '2026-12-03' : undefined,
            reflection: i === 3 ? 'A quiet, generous book.' : undefined,
            rating: i === 3 ? 9 : undefined,
          })
        }
        tx.objectStore('chapters').put({
          ...stamp,
          id: 'ch-one',
          arcId: 'first',
          bookId: 'book-0',
          number: 1,
          title: 'The garden path',
          first: 1,
          last: 50,
        })
        tx.objectStore('reading').put({
          ...stamp,
          id: 'old-read',
          arcId: 'first',
          bookId: 'book-0',
          date: '2026-01-02',
          from: 0,
          to: 64,
          pages: 64,
          minutes: 38,
          chapters: ['ch-one'],
          notes: 'Winter bookmark',
        })
        tx.objectStore('reading').put({
          ...stamp,
          id: 'fresh-read',
          arcId: 'next',
          bookId: 'book-0',
          date: '2026-12-08',
          from: 64,
          to: 76,
          pages: 12,
          minutes: 22,
          chapters: [],
          notes: 'Read by the window.',
        })
        tx.objectStore('reading').put({
          ...stamp,
          id: 'other-read',
          bookId: 'book-1',
          date: '2026-12-07',
          from: 0,
          to: 20,
          pages: 20,
          chapters: [],
        })
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
        tx.onerror = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  })
  await page.reload()
  await expect(page.getByRole('link', { name: 'Resume reading' })).toBeVisible()
}

test('reads one book across arcs, records outside an arc, and preserves historical Winter Arc links', async ({
  page,
  context,
}) => {
  await fixture(page)
  await page.getByRole('link', { name: 'Resume reading' }).click()
  await expect(
    page.getByRole('heading', { name: 'Stories from the Ridge', level: 1 }),
  ).toBeVisible()
  await expect(page.getByText('Page 76 of 264', { exact: true })).toBeVisible()
  await expect(
    page.getByText('The garden path', { exact: false }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Log reading', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Log reading' })
  await expect(dialog.getByLabel('Arc', { exact: true })).toHaveValue('')
  await dialog.getByLabel('Ending page').fill('90')
  await dialog
    .getByLabel('Notes', { exact: true })
    .fill('Outside reading fixture')
  await dialog.getByRole('button', { name: 'Save session' }).click()
  await expect(page.getByText('Page 90 of 264', { exact: true })).toBeVisible()
  const row = page
    .getByRole('listitem')
    .filter({ hasText: 'Outside reading fixture' })
  await expect(row).toContainText('Outside any arc')
  await row.getByRole('button', { name: 'Edit session' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit reading session' })
  await edit.getByLabel('Reading progress').selectOption('reread')
  await edit.getByLabel('Pages read').fill('31')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(row).toContainText('31 pages')
  await expect(page.getByText('Page 76 of 264', { exact: true })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await row.getByRole('button', { name: 'Delete session' }).click()
  await expect(row).toHaveCount(0)
  await page.goto('./#/library/book-0')
  await expect(
    page.getByRole('heading', { name: 'Stories from the Ridge', level: 1 }),
  ).toBeVisible()
  await expect(page.getByText('Read by the window.')).toBeVisible()
  await expect(page.getByText('Winter bookmark', { exact: true })).toHaveCount(
    0,
  )
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(root + '/book/book-0')
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Stories from the Ridge', level: 1 }),
  ).toBeVisible()
  await expect(page.getByText('Winter bookmark', { exact: true })).toBeVisible()
})

test('creates a standalone chapter-based book, writes a passage and adds a reading goal from mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(root)
  await page.getByRole('button', { name: 'Command palette' }).click()
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('add a book')
  await palette.getByRole('combobox').press('Enter')
  const add = page.getByRole('dialog', { name: 'Add a book' })
  await add.getByLabel('Title', { exact: true }).fill('The Outside Reader')
  await add.getByLabel('Status').selectOption('Reading')
  await add.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'The Outside Reader', level: 1 }),
  ).toBeVisible()
  await expect(page.getByText('Page total unknown')).toBeVisible()
  await expect(page.locator('.lib-book-detail')).toHaveCSS(
    'animation-duration',
    '0s',
  )
  await page.getByRole('button', { name: 'Add chapter' }).click()
  const chapter = page.getByRole('dialog', { name: 'Add chapter' })
  await chapter.getByLabel('Chapter title').fill('Arrival')
  await chapter.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: 'Log reading', exact: true }).click()
  const capture = page.getByRole('dialog', { name: 'Log reading' })
  await capture.getByText('Chapters finished', { exact: true }).click()
  await capture.getByLabel('1. Arrival').check()
  await capture.getByRole('button', { name: 'Save session' }).click()
  await expect(page.locator('.lib-chapters')).toContainText('Finished')
  await page.getByRole('button', { name: 'Add entry' }).click()
  const entry = page.getByRole('dialog', { name: 'Add to Commonplace Book' })
  await entry.getByLabel('Entry', { exact: true }).fill('A fictional passage.')
  await entry.getByRole('button', { name: 'Save' }).click()
  await expect(
    page.getByRole('blockquote').getByText('A fictional passage.'),
  ).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Library navigation' })
    .getByRole('link', { name: 'Goals' })
    .click()
  await page.getByRole('button', { name: 'Add goal' }).click()
  const goal = page.getByRole('dialog', { name: 'Add reading goal' })
  await goal.getByLabel('Goal name').fill('A year of rereading')
  await goal.getByRole('button', { name: 'Save' }).click()
  await expect(
    page.getByText('A year of rereading', { exact: true }),
  ).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
})

test('Library screenshots from a fictional workspace', async ({
  page,
}, info) => {
  await fixture(page)
  const dir = process.env.UPDATE_LIBRARY_SCREENSHOTS
    ? 'docs/atlas/library'
    : info.outputPath('library')
  await mkdir(dir, { recursive: true })
  for (const [device, width, height] of [
    ['desktop', 1440, 970],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [slug, name] of [
      ['', 'Reading Room'],
      ['/shelf', 'Bookshelf'],
      ['/book/book-0', 'Stories from the Ridge'],
      ['/analytics', 'Reading Analytics'],
    ]) {
      await page.goto(root + slug)
      await expect(
        page.getByRole('heading', { name, level: 1, exact: true }),
      ).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
      if (slug === '/analytics') {
        await expect(page.getByText('A quiet, generous book.')).toHaveCount(0)
        await expect(
          page.getByRole('heading', { name: 'Reading Wrapped' }),
        ).toBeVisible()
      }
      await page.evaluate(() => document.fonts.ready)
      await page.mouse.move(0, 0)
      await page.screenshot({
        path:
          dir +
          '/' +
          (slug.includes('/book') ? 'detail' : slug.slice(1) || 'room') +
          '-' +
          device +
          '.png',
        fullPage: true,
        animations: 'disabled',
        style:
          '@media(max-width:800px){.library-world{position:relative}.lib-rail{position:absolute}}',
      })
    }
  }
})

test('reading timer recovers, saves measured intervals and discards without logging', async ({
  page,
}) => {
  await fixture(page)
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  const at = (time: string) =>
    page.clock.setFixedTime(new Date('2026-12-10T' + time + ':00Z'))
  await at('14:00')
  await button('Start timer').click()
  await expect(button('Pause')).toBeVisible()
  await offlineReady(page)
  await page.context().setOffline(true)
  await at('14:05')
  await page.reload()
  await expect(page.getByRole('timer')).toHaveText('00:05:00')
  await at('14:10')
  await button('Pause').click()
  await expect(page.getByRole('timer')).toHaveText('00:10:00')
  await page.reload()
  await expect(button('Resume timer')).toBeVisible()
  await page.setViewportSize({ width: 320, height: 760 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320)
  await page.screenshot({ path: 'output/timer-mobile.png' })
  await at('14:20')
  await button('Resume timer').click()
  await button('Capture thought').click()
  await page
    .getByLabel('Entry', { exact: true })
    .fill('A fictional observation')
  await button('Save').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 850 })
  await at('14:45')
  await expect(page.getByRole('timer')).toHaveText('00:35:00')
  await page.screenshot({ path: 'output/timer-desktop.png' })
  await button('Finish reading').click()
  await expect(page.getByLabel('Minutes', { exact: true })).toHaveValue('35')
  await page.reload()
  await button('Review session').click()
  await page.getByLabel('Pages read', { exact: true }).fill('14')
  await button('Save session').click()
  await expect(button('Start timer')).toBeVisible()
  await button('Start timer').click()
  page.once('dialog', (dialog) => dialog.accept())
  await button('Discard').click()
  await expect(button('Start timer')).toBeVisible()
  await page.reload()
  await page.locator('.lib-rail').getByText('Analytics').click()
  const rhythm = page.getByRole('region', { name: 'Reading rhythm' })
  await expect(
    rhythm.getByRole('button', { name: /Thu 19:00.*20m/ }),
  ).toBeVisible()
  await expect(
    rhythm.getByRole('button', { name: /Thu 20:00.*15m/ }),
  ).toBeVisible()
  await page
    .getByRole('combobox', { name: 'Period', exact: true })
    .selectOption('week')
  await page
    .getByRole('combobox', { name: 'Book', exact: true })
    .selectOption('book-0')
  await expect(rhythm).toContainText('Monday through Thursday')
  await rhythm.getByRole('button', { name: /Thu 20:00/ }).click()
  await expect(rhythm).toContainText('Selected hour')
  await rhythm.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'output/rhythm-desktop.png' })
  await page.setViewportSize({ width: 320, height: 760 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320)
  await rhythm.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'output/rhythm-mobile.png' })
  await page
    .getByRole('combobox', { name: 'Book', exact: true })
    .selectOption('book-1')
  await expect(rhythm).toContainText('Start a timer')
  await page.locator('.lib-rail').getByText('Journal').click()
  await expect(page.getByText(/24.0 pages\/h/)).toHaveCount(1)
  await expect(page.getByText(/00:35:00 active/)).toContainText('7:30:00')
})

test('quick log saves date-only reading and expands for rereads', async ({
  page,
}) => {
  await fixture(page)
  const log = page.getByRole('button', { name: 'Log reading', exact: true })
  await log.click()
  const form = page.getByRole('dialog')
  await expect(form.getByLabel('Starting page')).toBeHidden()
  await form.getByLabel('Ending page').fill('82')
  await form.getByRole('button', { name: 'Save session' }).click()
  await expect(form).toHaveCount(0)
  await page.reload()
  await log.click()
  await form.getByText('Change book, date, arc or reading progress').click()
  await expect(form.getByLabel('Starting page')).toHaveValue('82')
  await form.getByLabel('Reading progress').selectOption('reread')
  await form.getByLabel('Pages read').fill('5')
  await form.getByRole('button', { name: 'Save session' }).click()
  await expect(form).toHaveCount(0)
  await page.getByRole('link', { name: 'Resume reading' }).click()
  await expect(page.getByText('Page 82 of 264', { exact: true })).toBeVisible()
})

test('rereads a completed book in a longer edition without replacing the original', async ({
  page,
}) => {
  await fixture(page)
  await page.goto(root + '/book/book-3')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await button('Start journey').click()
  await expect(dialog.getByLabel('Journey type')).toHaveValue('Reread')
  await dialog.getByRole('combobox', { name: 'Edition' }).selectOption('new')
  await dialog.getByLabel('Edition name').fill('Field edition')
  await dialog.getByLabel('Page count').fill('510')
  await dialog.getByLabel('Translator').fill('Mira Vale')
  await dialog.locator('[name=editionCover]').setInputFiles({
    name: 'edition.png',
    mimeType: 'image/png',
    buffer: await page.screenshot({
      clip: { x: 0, y: 0, width: 120, height: 180 },
    }),
  })
  await dialog.getByLabel('Reading intention').fill('Compare the translations')
  await button('Begin reading').click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.lib-book-detail img')).toHaveAttribute(
    'src',
    /^data:image/,
  )
  await button('Log reading').click()
  await expect(dialog.getByLabel('Starting page')).toHaveValue('0')
  await dialog.getByLabel('Ending page').fill('340')
  await button('Save session').click()
  await expect(page.getByText('Page 340 of 510', { exact: true })).toBeVisible()
  await button('Manage journey').click()
  await dialog.getByLabel('Journey status').selectOption('Set aside')
  await dialog.getByLabel('Reason').fill('Waiting for the other translation')
  await button('Save journey').click()
  await page.getByText('Waiting for the other translation').waitFor()
  await button('Resume or edit').click()
  await dialog.getByLabel('Journey status').selectOption('Reading')
  await button('Save journey').click()
  await button('Start timer').click()
  await expect(button('Pause')).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-10T14:00:00Z'))
  await button('Finish reading').click()
  await expect(dialog.getByLabel('Starting page')).toHaveValue('340')
  await dialog.getByLabel('Ending page').fill('350')
  await button('Save session').click()
  await expect(page.getByText('Page 350 of 510', { exact: true })).toBeVisible()
  await button('Add entry').click()
  await dialog.getByLabel('Page', { exact: true }).fill('349')
  await dialog
    .getByLabel('Entry', { exact: true })
    .fill('A note from the longer translation.')
  await button('Save').click()
  await expect(
    page
      .locator('.lib-passages')
      .getByText('A note from the longer translation.'),
  ).toBeVisible()
  await button('Finish journey').click()
  await dialog.getByLabel('Journey rating').fill('7')
  await dialog
    .getByLabel('Reflection (optional)')
    .fill('The second translation felt quieter.')
  await page.screenshot({ path: 'output/journey-finish.png' })
  await button('Save completion').click()
  await expect(dialog).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(/9 \/ 10/)).toBeVisible()
  await expect(page.getByText('A quiet, generous book.')).toBeVisible()
  await page.getByText('Edition, sessions and reflections').click()
  await expect(
    page.getByText('The second translation felt quieter.'),
  ).toBeVisible()
  await expect(page.getByText(/Translated by Mira Vale/)).toBeVisible()
  await expect(page.getByText('7 / 10')).toBeVisible()
  await page.screenshot({ path: 'output/journey-history.png' })
  await page.setViewportSize({ width: 320, height: 760 })
  await page.locator('.lib-journeys').scrollIntoViewIfNeeded()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320)
  await page.screenshot({ path: 'output/journey-mobile.png' })
  await button('Start journey').click()
  await dialog
    .getByRole('combobox', { name: 'Edition' })
    .selectOption({ label: 'Field edition' })
  await button('Begin reading').click()
  await expect(page.getByText('Page 0 of 510', { exact: true })).toBeVisible()
})

test('capture an edition and study its chapter offline', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('https://openlibrary.org/search.json**', (r) =>
    r.fulfill({
      json: { docs: [{ title: 'Moon Atlas', author_name: ['Sample Author'] }] },
    }),
  )
  await page.route('https://openlibrary.org/isbn/**', (r) =>
    r.fulfill({
      json: {
        title: 'Moon Atlas',
        number_of_pages: 123,
        publishers: ['Sample Press'],
        covers: [99],
      },
    }),
  )
  const cover = await page.screenshot({
    clip: { x: 0, y: 0, width: 120, height: 180 },
  })
  await page.route('https://covers.openlibrary.org/**', (r) =>
    r.fulfill({
      contentType: 'image/png',
      body: cover,
    }),
  )
  await page.goto(root)
  await page.getByRole('button', { name: 'Command palette' }).click()
  const box = page.getByRole('combobox')
  await box.fill('add a book')
  await box.press('Enter')
  const dialog = page.getByRole('dialog')
  const q = dialog.getByLabel('Book lookup')
  await q.fill('Moon')
  await q.press('Enter')
  await expect(dialog.getByRole('button', { name: /Moon Atlas/ })).toBeVisible()
  await q.fill('978-0-306-40615-7')
  await q.press('Enter')
  await dialog.getByRole('button', { name: /Moon Atlas/ }).click()
  await expect(dialog.getByLabel('Total pages')).toHaveValue('123')
  await expect(dialog.getByAltText('Retrieved cover')).toBeVisible()
  await dialog.getByLabel('Title', { exact: true }).fill('Moon Atlas Revised')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: 'Add chapter' }).click()
  await dialog.getByLabel('Chapter title').fill('Craters')
  await dialog.getByLabel('Chapter summary').fill('A rocky surface')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await page.locator('.lib-study summary').click()
  await page.getByText('Add annotation').click()
  await dialog.getByLabel('Entry', { exact: true }).fill('Impact')
  await dialog.getByLabel('My commentary').fill('Compare the two rims')
  await dialog.getByLabel('Tags').fill('geology')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.lib-study')).toContainText('Compare the two rims')
  await offlineReady(page)
  await page.context().setOffline(true)
  await page.reload()
  await expect(page.locator('.lib-book-detail img')).toHaveAttribute(
    'src',
    /^data:image/,
  )
  await page.locator('.lib-study summary').click()
  await expect(page.locator('.lib-study')).toContainText('A rocky surface')
  await page.getByLabel('Find annotations').fill('geology')
  await expect(page.locator('.lib-passages')).toContainText('Impact')
  await page
    .locator('.lib-chapters')
    .screenshot({ path: 'output/chapter-study.png' })
})

test('builds and renames a collection and recommends only unread members', async ({
  page,
}) => {
  await fixture(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(root + '/shelf')
  await page.getByText('New collection', { exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Collection name').fill('Sunday reads')
  await dialog.getByLabel(/The Floating Library/).check()
  await dialog.getByLabel(/Stories from the Ridge/).check()
  await dialog.getByText('Save collection').click()
  await expect(page.locator('.lib-shelf-book')).toHaveCount(2)
  await page.getByText('What to read next').click()
  await expect(page.locator('.lib-picks a')).toHaveCount(1)
  await expect(page.locator('.lib-picks')).toContainText('The Floating Library')
  await page
    .locator('.lib-collections')
    .screenshot({ path: 'output/collection-mobile.png' })
  await page.getByText('Manage collection', { exact: true }).click()
  await dialog.getByLabel('Collection name').fill('Saturday reads')
  await dialog.getByText('Save collection').click()
  await expect(page.locator('.lib-collections select')).toHaveValue(
    'Saturday reads',
  )
  await page.reload()
  await expect(page.locator('.lib-shelf-book')).toHaveCount(2)
  await page.getByText('Manage collection', { exact: true }).click()
  await dialog.getByText('Clear selection').click()
  await dialog.getByLabel(/Remove this collection/).check()
  await dialog.getByText('Save collection').click()
  await expect(page.locator('.lib-shelf-book')).toHaveCount(9)
})

test('follows exact Library sources across Atlas and opens collection picks from the palette', async ({
  page,
}) => {
  await fixture(page)
  await page.goto(root + '/book/book-0?chapter=ch-one')
  await expect(page.locator('.lib-study')).toHaveAttribute('open', '')
  await page.getByRole('link', { name: 'Connect chapter to a note' }).click()
  await page.getByLabel('Thought or Markdown').fill('A garden thought')
  await page.getByRole('button', { name: 'Save to inbox' }).click()
  await page.getByText('Open captured item').click()
  const source = page.locator('a[href*="chapter=ch-one"]').first()
  await expect(source).toBeVisible()
  await source.click()
  await expect(page.locator('.lib-study')).toHaveAttribute('open', '')
  await page.getByText('Connect this book to Atlas').click()
  await page.getByText('Write a life story').click()
  await expect(
    page.getByText(/Linked Library source: Stories from the Ridge/),
  ).toBeVisible()
  await page.goto(root + '/book/book-0')
  await page.getByText('Connect this book to Atlas').click()
  await page.getByText('Create a Before 30 dream').click()
  await expect(
    page.getByRole('link', { name: /Library.*Stories from the Ridge/ }),
  ).toBeVisible()
  await page.keyboard.press('Control+k')
  const command = page.getByRole('dialog').getByRole('combobox')
  await command.fill('What to read next')
  await command.press('Enter')
  await expect(page.locator('.lib-picks a').first()).toBeVisible()
})
