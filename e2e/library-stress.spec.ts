import { expect, test } from '@playwright/test'

for (const size of [12, 100, 1000]) {
  test(
    'reads and filters a fictional collection with ' + size + ' books',
    async ({ page, context }) => {
      test.setTimeout(120000)
      await page.setViewportSize({ width: 390, height: 844 })
      const root = './#/atlas/library'
      await page.goto(root)
      await expect(
        page.getByRole('heading', { name: 'Reading Room', level: 1 }),
      ).toBeVisible()
      const queryMs = await page.evaluate(async (size) => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('WinterArc')
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
        const stamp = {
          created: '2025-01-01T12:00:00.000Z',
          updated: '2025-01-01T12:00:00.000Z',
        }
        try {
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(['books', 'reading', 'arcs'], 'readwrite')
            for (let era = 0; era < 4; era++)
              tx.objectStore('arcs').put({
                ...stamp,
                id: 'test-era-' + era,
                name: 'Year ' + (2020 + era),
                start: 2020 + era + '-01-01',
                archived: true,
              })
            for (let i = 0; i < size; i++) {
              const id = 'stress-' + i
              tx.objectStore('books').put({
                ...stamp,
                id,
                title:
                  i === size - 1
                    ? 'Rare Lantern Almanac'
                    : 'Library volume ' + String(i).padStart(4, '0'),
                author: 'Fictional Author',
                category: i % 2 ? 'Literature' : 'Technical',
                status: i < 8 ? 'Reading' : 'Completed',
                total: 440,
                current: 0,
                starting: 0,
                start: '2020-01-01',
                completed: i < 8 ? undefined : '2025-04-08',
              })
              for (let j = 0; j < 12; j++) {
                const year = 2020 + Math.floor(j / 2)
                const date =
                  year +
                  '-' +
                  String((i % 12) + 1).padStart(2, '0') +
                  '-' +
                  String(j + 1).padStart(2, '0')
                tx.objectStore('reading').put({
                  ...stamp,
                  id: id + '-' + j,
                  bookId: id,
                  arcId: j < 8 ? 'test-era-' + Math.floor(j / 2) : undefined,
                  date,
                  from: j * 20,
                  to: j * 20 + 20,
                  pages: 20,
                  chapters: [],
                  minutes: j % 3 ? 25 : undefined,
                  notes: 'Fictional reading note for measurement.',
                })
              }
            }
            tx.oncomplete = () => resolve()
            tx.onabort = () => reject(tx.error)
            tx.onerror = () => reject(tx.error)
          })
          const now = performance.now()
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(
              ['books', 'reading', 'arcs', 'settings', 'readingGoals'],
              'readonly',
            )
            tx.objectStore('books').getAll()
            tx.objectStore('reading').index('date').getAll()
            tx.objectStore('arcs').index('start').getAll()
            tx.objectStore('settings').get('preferences')
            tx.objectStore('readingGoals').getAll()
            tx.oncomplete = () => resolve()
            tx.onabort = () => reject(tx.error)
            tx.onerror = () => reject(tx.error)
          })
          return performance.now() - now
        } finally {
          db.close()
        }
      }, size)
      const cdp = await context.newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      // From here the page runs at a quarter of this laptop's speed, which itself varies threefold. These waits ask
      // whether the page opens; how long it took is reported below, not judged by a five-second default.
      const slowed = expect.configure({ timeout: 30000 })
      const began = performance.now()
      await page.reload()
      await slowed(
        page.getByRole('link', { name: 'Resume reading' }),
      ).toBeVisible()
      const room = performance.now() - began
      const js = await page.evaluate(() =>
        Array.from(
          new Set(
            performance
              .getEntriesByType('resource')
              .map((entry) => new URL(entry.name).pathname)
              .filter((path) => path.endsWith('.js')),
          ),
        ).sort(),
      )
      const entered = performance.now()
      await page.getByRole('link', { name: 'Bookshelf', exact: true }).click()
      await slowed(
        page.getByRole('heading', { name: 'Bookshelf', level: 1 }),
      ).toBeVisible()
      const nav = performance.now() - entered
      expect(await page.locator('.lib-shelf-book').count()).toBeLessThanOrEqual(
        48,
      )
      const searched = performance.now()
      await page
        .getByRole('searchbox', { name: 'Find a book' })
        .fill('Rare Lantern Almanac')
      await slowed(
        page.getByRole('link', { name: /Rare Lantern Almanac/ }),
      ).toBeVisible()
      const search = performance.now() - searched
      expect(await page.locator('.lib-shelf-book').count()).toBe(1)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(390)
      console.log(
        'LIBRARY_STRESS ' +
          JSON.stringify({
            books: size,
            sessions: size * 12,
            queryMs: Math.round(queryMs),
            roomMs: Math.round(room),
            navigationMs: Math.round(nav),
            searchMs: Math.round(search),
            js,
          }),
      )
    },
  )
}
