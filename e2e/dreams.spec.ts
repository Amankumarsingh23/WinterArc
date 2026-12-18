import { offlineReady } from './offline-ready'
import { test, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const root = './#/atlas/before-30'
test('captures, links, fulfils, prints and archives dreams offline', async ({
  page,
  context,
}) => {
  await page.goto(root)
  await page.getByText('＋ Capture a dream').click()
  await page.getByLabel('Title', { exact: true }).fill('First sunrise walk')
  await page.getByLabel('Why this matters').fill('A quiet morning')
  await page.getByLabel('30 Before 30').check()
  await page.evaluate(async () => {
    const request = indexedDB.open('WinterArc')
    await new Promise<void>((resolve) => {
      request.onsuccess = () => {
        const tx = request.result.transaction(
          ['books', 'memories', 'pictures'],
          'readwrite',
        )
        tx.objectStore('memories').put({
          id: 'sky',
          date: '2026-06-05',
          caption: 'Dawn',
        })
        const image = new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><circle cx="15" cy="15" r="10" fill="orange"/></svg>',
          ],
          { type: 'image/svg+xml' },
        )
        tx.objectStore('pictures').put({
          id: 'memory/sky',
          image,
          thumbnail: image,
        })
        tx.objectStore('books').put({ id: 'field', title: 'Field Guide' })
        tx.oncomplete = () => {
          request.result.close()
          resolve()
        }
      }
    })
  })
  await page.getByLabel('Source world').selectOption('books')
  await page.getByLabel('Link record').selectOption('field')
  await page.getByLabel('Source world').selectOption('memories')
  await page.getByLabel('Link record').selectOption('sky')
  await page.getByText('Save dream').click()
  await page.getByRole('navigation').getByText('30 Before 30').click()
  await page.getByText('First sunrise walk').click()
  await expect(page.locator('a[href$="/library/book/field"]')).toBeVisible()
  await page.getByRole('combobox', { name: 'Status' }).selectOption('Fulfilled')
  await page.getByLabel('Achievement date').fill('2026-06-05')
  await page.getByLabel('How it felt').fill('Private peace')
  await page.getByText('Save dream').click()
  await page.getByText('Experience Passport').click()
  await page.getByText('Make a postcard').click()
  await expect(page.locator('.leaf')).not.toContainText('Private peace')
  await expect(page.locator('.leaf img')).toHaveCount(0)
  await page.getByLabel('Include linked photographs').check()
  await expect(page.locator('.leaf img')).toBeVisible()
  await page.getByLabel('Include private writing').check()
  await expect(page.locator('.leaf')).toContainText('Private peace')
  await page.getByRole('navigation').getByText('Book of Experiences').click()
  await page.getByLabel('First sunrise walk').check()
  await expect(page.locator('.leaf img')).toHaveCount(0)
  await expect(page.locator('.leaf')).not.toContainText('Private peace')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('navigation').getByText('Dream Catalogue').click()
  await page.getByText('First sunrise walk').click()
  await page.getByRole('combobox', { name: 'Status' }).selectOption('Outgrown')
  await page.getByText('Save dream').click()
  await page.getByText('Dreams That Changed').click()
  await expect(page.getByText('First sunrise walk')).toBeVisible()
})
test('fictional illustrated collection and bounded search', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.goto(root)
  await page.getByText('＋ Capture a dream').click()
  await page
    .getByLabel('Title', { exact: true })
    .fill('Take the mountain railway')
  await page.getByText('Save dream').click()
  await page.getByText('Take the mountain railway').waitFor()
  await page.evaluate(async () => {
    const request = indexedDB.open('WinterArc')
    await new Promise<void>((resolve) => {
      request.onsuccess = () => {
        const tx = request.result.transaction('dreams', 'readwrite'),
          table = tx.objectStore('dreams'),
          read = table.getAll()
        read.onsuccess = () => {
          const base = read.result[0]
          const titles = [
            'Take the mountain railway',
            'Bind a book by hand',
            'See the winter sky from Hanle',
            'Learn to sail',
            'Sketch the old city',
            'Grow a balcony garden',
            'Ride to the coast',
            'Bake a sourdough loaf',
            'Watch the cranes return',
          ]
          for (let i = 0; i < 5000; i++)
            table.put({
              ...base,
              id: i ? String(i) : base.id,
              title: titles[i] || 'Journey ' + i,
              updated: new Date(Date.now() - i * 10000).toISOString(),
              category: ['Travel', 'Creativity', 'Adventure'][i % 3],
              selected: i < 3,
              status:
                i < 3
                  ? 'Considering'
                  : i < 6
                    ? 'In progress'
                    : i < 9
                      ? 'Fulfilled'
                      : 'Someday',
              completed: i >= 6 && i < 9 ? '2026-09-0' + i : undefined,
              why: 'I wanted to see where the road ended.',
              actual: 'We reached the sea with an hour of daylight left.',
              reflection: 'I still remember the salt on my sleeves.',
            })
        }
        tx.oncomplete = () => {
          request.result.close()
          resolve()
        }
      }
    })
  })
  const folder = process.env.DREAM_ART
    ? 'docs/atlas/before-30'
    : test.info().outputPath('art')
  await mkdir(folder, { recursive: true })
  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready.then(() => true))
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width)
      await page.screenshot({
        path: folder + '/' + name + '-' + width + '.png',
        fullPage: !['cabinet','compact'].includes(name),
      })
    }
    const t = Date.now()
    await page.goto(root + '/catalogue')
    await page.reload()
    await page.getByText('Take the mountain railway').waitFor()
    const visible = Date.now()
    await expect(page.locator('.dream article')).toHaveCount(24)
    await shot('cabinet')
    await page.getByText('Compact list').click()
    await shot('compact')
    const start = Date.now()
    await page.getByPlaceholder('Search dreams or tags').fill('Journey 4999')
    await page.getByText('Journey 4999').waitFor()
    console.log({
      width,
      rows: 5000,
      reload: visible - t,
      search: Date.now() - start,
    })
    await page.getByText('Dream Atlas', { exact: true }).click()
    await page.getByText('Ride to the coast').waitFor()
    await shot('atlas')
    await page.getByText('Experience Passport').click()
    await shot('passport')
    await page.getByText('Make a postcard').first().click()
    await page.locator('.leaf').waitFor()
    await shot('postcard')
    await page.getByText('Experience Passport').click()
    await page.getByText('Ride to the coast').click()
    await page.getByText('Dream to Reality').waitFor()
    await shot('reality')
    await page.getByRole('navigation').getByText('Book of Experiences').click()
    await page.getByLabel('Ride to the coast').check()
    await page.getByLabel('Include private writing').check()
    await page.emulateMedia({ media: 'print' })
    await shot('book')
    await page.emulateMedia({ media: 'screen' })
  }
})
