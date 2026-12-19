import { offlineReady } from './offline-ready'
import { expect, test } from '@playwright/test'

const root = './#/atlas/cinema'
const first = '8ETRd0mgWAI'
const second = 'aBcDeFgHi12'
const failed = 'zYxWvUtSrQ9'

test('reviews a YouTube link, saves local artwork and learning references, and imports a mixed batch', async ({
  page,
  context,
}) => {
  const requests: string[] = []
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAE0lEQVR4nGM8tGEqAwwwwVnoHABLzAINrc0hHgAAAABJRU5ErkJggg==',
    'base64',
  )
  await page.route('https://www.youtube.com/oembed?*', async (route) => {
    const id = new URL(
      new URL(route.request().url()).searchParams.get('url')!,
    ).searchParams.get('v')!
    requests.push(id)
    const headers = { 'access-control-allow-origin': '*' }
    if (id === failed)
      return route.fulfill({ status: 404, headers, body: 'Unavailable' })
    await route.fulfill({
      headers,
      json: {
        title: id === first ? 'Mock harbor lesson' : 'Mock garden short',
        author_name: 'Fictional studio',
        thumbnail_url: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
      },
    })
  })
  await page.route('https://i.ytimg.com/**', async (route) => {
    if (route.request().url().includes(second)) return route.abort()
    await route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'image/png',
      body: png,
    })
  })
  await page.goto(root)
  await expect(page.getByRole('heading', { name: 'Cinema Club' })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          (await indexedDB.databases()).find((row) => row.name === 'WinterArc')
            ?.version,
      ),
    )
    .toBe(230)
  await page.evaluate(async () => {
    const open = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const tx = db.transaction(['skills', 'expeditions'], 'readwrite')
    const finish = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    const base = {
      created: '2026-05-01T00:00:00.000Z',
      updated: '2026-05-01T00:00:00.000Z',
    }
    tx.objectStore('skills').put({
      ...base,
      id: 'mock-concept',
      name: 'Fictional sampling concept',
      domainId: 'sample-domain',
      status: 'Learning',
    })
    tx.objectStore('expeditions').put({
      ...base,
      id: 'mock-trip',
      title: 'Fictional harbor expedition',
      state: 'Active',
      checkpoints: [],
    })
    await finish
    db.close()
  })
  await page.goto(root + '?action=add')
  const modal = page.getByRole('dialog')
  await modal
    .getByLabel('YouTube links')
    .fill('https://youtu.be/' + first + '?si=ignored')
  await modal.getByRole('button', { name: 'Fetch details' }).click()
  await modal.getByRole('button', { name: 'Review in title editor' }).click()
  await expect(
    modal.getByRole('textbox', { name: 'Title', exact: true }),
  ).toHaveValue('Mock harbor lesson')
  await expect(modal.getByLabel('Director or creator')).toHaveValue(
    'Fictional studio',
  )
  await expect(modal.getByLabel('Runtime in minutes')).toHaveValue('')
  await expect(modal.getByLabel('Video release date')).toHaveValue('')
  await expect(
    modal.getByRole('img', { name: 'Poster preview' }),
  ).toHaveAttribute('src', /^data:image\/jpeg/)
  await modal
    .getByRole('textbox', { name: 'Title', exact: true })
    .fill('Harbor lesson with my notes')
  await modal.getByLabel('Video category').last().selectOption('Educational')
  await modal.getByLabel('Resume position in seconds').fill('73')
  await modal.getByLabel('Video duration in seconds').fill('180')
  await modal.getByLabel('Watchlist priority').selectOption('3')
  await modal.getByLabel('Key takeaways').fill('Private fictional takeaway')
  await modal.getByLabel('Find related concepts').fill('sampling')
  await modal
    .getByRole('button', { name: 'Fictional sampling concept' })
    .click()
  await modal.getByLabel('Find related expeditions').fill('harbor')
  await modal
    .getByRole('button', { name: 'Fictional harbor expedition' })
    .click()
  await modal.getByRole('button', { name: 'Save title' }).click()
  await expect(
    page.getByRole('heading', { name: 'Harbor lesson with my notes' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Open on YouTube' }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=' + first)
  await expect(
    page.getByRole('link', { name: 'Resume at 1:13' }),
  ).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=' + first + '&t=73s',
  )
  await expect(
    page.getByRole('progressbar', { name: 'Recorded viewing progress' }),
  ).toHaveAttribute('value', '73')
  await expect(
    page.getByRole('link', { name: 'Fictional sampling concept' }),
  ).toHaveAttribute('href', /#\/atlas\/skills\/concepts\/mock-concept$/)
  await expect(
    page.getByRole('link', { name: 'Fictional harbor expedition' }),
  ).toHaveAttribute('href', /#\/atlas\/skills\/expeditions\/mock-trip$/)
  const titleUrl = page.url()

  await page.goto(root + '?action=add')
  await modal
    .getByLabel('YouTube links')
    .fill(
      [
        'https://youtube.com/shorts/' + first,
        'https://youtube.com/shorts/' + second,
        'https://youtu.be/' + second,
        'https://youtu.be/' + failed,
      ].join('\n'),
    )
  await modal.getByRole('button', { name: 'Fetch details' }).click()
  await expect(modal.getByText('Already in your catalogue.')).toBeVisible()
  await expect(modal.getByText('Duplicate link in this batch.')).toBeVisible()
  await expect(
    modal.getByText('Details fetched. Thumbnail unavailable.'),
  ).toBeVisible()
  await expect(modal.getByText(/Complete this entry manually/)).toBeVisible()
  await modal
    .getByRole('group', { name: 'Video 2' })
    .getByRole('textbox', { name: 'Title', exact: true })
    .fill('Edited garden short')
  const manual = modal.getByRole('group', { name: 'Video 4' })
  await expect(manual.getByLabel('Reference URL')).toHaveValue(
    'https://www.youtube.com/watch?v=' + failed,
  )
  await manual.getByLabel('Title', { exact: true }).fill('Saved manually')
  await manual.getByLabel('Include video 4').check()
  await modal.getByRole('button', { name: 'Save selected titles' }).click()
  await expect(
    page.getByRole('heading', { name: 'Edited garden short' }),
  ).toBeVisible()
  expect(requests.sort()).toEqual([first, second, failed].sort())

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true)
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(titleUrl)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Harbor lesson with my notes' }),
  ).toBeVisible()
  await expect(page.locator('img.cin-poster')).toHaveAttribute(
    'src',
    /^data:image\/jpeg/,
  )
  await expect(page.getByText('Private fictional takeaway')).toBeVisible()
  expect(requests).toHaveLength(3)
})
