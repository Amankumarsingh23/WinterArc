import { offlineReady } from './offline-ready'
import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
const root = './#/atlas/vitality'
const date = '2026-11-01'

async function seed(page: Page, count: number) {
  await page.goto(root)
  await expect(
    page.getByRole('heading', { name: 'Vitality', exact: true }),
  ).toBeVisible()
  await page.evaluate(
    async ({ count, date }) => {
      const request = indexedDB.open('WinterArc')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const tx = db.transaction(
        ['arcs', 'weight', 'vitalityEntries', 'vitalityLibrary'],
        'readwrite',
      )
      const done = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      const stamp = {
        created: date + 'T12:00:00Z',
        updated: date + 'T12:00:00Z',
      }
      tx.objectStore('arcs').put({
        ...stamp,
        id: 'older',
        name: 'Fictional prior arc',
        start: '2020-01-01',
        archived: true,
      })
      tx.objectStore('vitalityLibrary').put({
        ...stamp,
        id: 'squat',
        kind: 'exercise',
        title: 'Goblet squat',
      })
      tx.objectStore('vitalityLibrary').put({
        ...stamp,
        id: 'plan',
        kind: 'routine',
        title: 'Quiet morning',
        exercises: [{ id: 'squat', name: 'Goblet squat' }],
      })
      tx.objectStore('vitalityLibrary').put({
        ...stamp,
        id: 'goal',
        kind: 'goal',
        title: 'Make time for evening walks',
      })
      for (let i = 0; i < count; i++) {
        const day = new Date(Date.UTC(2026, 10, 1) - i * 86400000)
          .toISOString()
          .slice(0, 10)
        const row = { ...stamp, date: day, arcId: i % 2 ? 'older' : undefined }
        tx.objectStore('weight').put({
          ...row,
          id: 'weight-' + i,
          kg: 69 + (i % 11) / 10,
        })
        tx.objectStore('vitalityEntries').put({
          ...row,
          id: 'workout-' + i,
          kind: 'workout',
          title: 'Morning strength',
          draft: i === 0,
          minutes: 35,
          exercises: [
            {
              name: 'Goblet squat',
              exerciseId: 'squat',
              sets: [
                { reps: 8, kg: 18 },
                { reps: 8, kg: 18 },
              ],
            },
          ],
        })
        tx.objectStore('vitalityEntries').put({
          ...row,
          id: 'sport-' + i,
          kind: 'sport',
          title: 'Badminton',
          minutes: i % 4 === 0 ? undefined : 45,
          distance: undefined,
          location: 'Fictional court',
        })
        tx.objectStore('vitalityEntries').put({
          ...row,
          id: 'sleep-' + i,
          kind: 'sleep',
          start: day + 'T00:15:00Z',
          end: day + 'T07:15:00Z',
          zone: 'UTC',
          nap: false,
          quality: 4,
        })
      }
      tx.objectStore('vitalityEntries').put({
        ...stamp,
        date,
        id: 'meal',
        kind: 'meal',
        title: 'Tomato and lentil soup',
        category: 'Lunch',
        favorite: true,
      })
      tx.objectStore('vitalityEntries').put({
        ...stamp,
        date,
        id: 'journal',
        kind: 'checkin',
        energy: 3,
        notes: 'Private fictional reflection',
      })
      await done
      db.close()
    },
    { count, date },
  )
  await page.reload()
}

test.use({ timezoneId: 'America/New_York' })
test('mobile command capture, DST split, routine and private retrospective work offline', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page, 4)
  await page.getByRole('button', { name: 'Command palette' }).click()
  await page.getByRole('combobox').fill('Log sleep')
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Log sleep' })
  await dialog.getByLabel('Record date').fill('2026-11-01')
  await dialog.getByLabel('Bedtime', { exact: true }).fill('2026-11-01T01:30')
  await dialog.getByLabel('Wake-up', { exact: true }).fill('2026-11-01T02:30')
  await dialog
    .getByRole('combobox', { name: 'Bedtime occurrence' })
    .selectOption('earlier')
  await dialog.getByRole('button', { name: 'Save record' }).click()
  await expect(dialog).toHaveCount(0)
  await page.goto(root + '/sleep')
  await expect(page.getByText(/120 min/)).toBeVisible()
  await page.goto(root + '/training?log=workout&template=plan')
  const workout = page.getByRole('dialog', { name: 'Start workout' })
  await workout.getByRole('button', { name: 'Add routine exercises' }).click()
  await workout.getByRole('button', { name: 'Add set' }).click()
  await workout.getByLabel('Repetitions set 1').fill('6')
  await workout.getByLabel('Resistance (kg)').fill('20')
  await workout.getByRole('button', { name: 'Save record' }).click()
  await expect(workout).toHaveCount(0)
  await expect(page.getByText(/120 kg × reps/)).toBeVisible()
  await page.goto(root + '/wrapped')
  await expect(
    page.getByRole('heading', { name: 'Vitality Retrospective' }),
  ).toBeVisible()
  await expect(page.getByText('Private fictional reflection')).toHaveCount(0)
  await expect(
    page.getByRole('heading', { name: 'Weight by recorded day' }),
  ).toHaveCount(0)
  await page
    .getByLabel('Include weight, body measurements and private reflections')
    .check()
  await expect(page.getByText('Private fictional reflection')).toBeVisible()
  await page.goto(root + '/settings')
  await page.getByLabel('The Kitchen').uncheck()
  await page.getByRole('button', { name: 'Save Vitality preferences' }).click()
  await expect(page.getByRole('status')).toContainText('Preferences saved')
  await expect(
    page
      .getByRole('navigation', { name: 'Vitality navigation' })
      .getByText('The Kitchen'),
  ).toHaveCount(0)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(root + '/training')
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Training Room' }),
  ).toBeVisible()
  await expect(page.getByText(/120 kg × reps/)).toBeVisible()
  await page.goto('./#/body')
  await expect(
    page.getByRole('heading', { name: 'Body', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Lifetime Vitality' }),
  ).toBeVisible()
})

test('renders and captures both landing compositions and the Vitality rooms', async ({
  page,
}) => {
  test.setTimeout(90000)
  await seed(page, 12)
  if (process.env.VITALITY_SCREENSHOTS)
    await mkdir('docs/atlas/vitality', { recursive: true })
  const scenes = [
    ['', 'garden-home', 'Vitality'],
    ['?composition=journal', 'journal-study', 'Vitality'],
    ['/body', 'body', 'Body Chronicle'],
    ['/training', 'training', 'Training Room'],
    ['/sports', 'sports', 'Sports Club'],
    ['/sleep', 'sleep', 'Sleep Sanctuary'],
    ['/kitchen', 'kitchen', 'The Kitchen'],
    ['/journal', 'wellbeing', 'Wellbeing Journal'],
    ['/garden', 'garden', 'Vitality Garden'],
    ['/analytics', 'analytics', 'Vitality Analytics'],
    ['/wrapped', 'wrapped', 'Vitality Retrospective'],
  ]
  for (const [device, width, height] of [
    ['desktop', 1440, 1020],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [route, name, heading] of scenes) {
      await page.goto(root + route)
      await expect(
        page.getByRole('heading', { name: heading, exact: true }),
      ).toBeVisible()
      if (heading === 'Vitality')
        await expect(
          page.getByText('Make time for evening walks'),
        ).toBeVisible()
      if (name === 'garden')
        await expect(page.getByText('Garden bench placed')).toBeVisible()
      if (name === 'analytics')
        await expect(
          page.getByRole('img', { name: /Weight by recorded day/ }),
        ).toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width)
      if (process.env.VITALITY_SCREENSHOTS) {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          path: 'docs/atlas/vitality/' + name + '-' + device + '.png',
          animations: 'disabled',
        })
      }
    }
  }
})

for (const count of [30, 365, 2000]) {
  test(
    'Vitality benchmark ' + count + ' records per category',
    async ({ page, context }) => {
      test.setTimeout(90000)
      await page.setViewportSize({ width: 390, height: 844 })
      await seed(page, count)
      const client = await context.newCDPSession(page)
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      let start = Date.now()
      await page.reload()
      await expect(page.getByText('Make time for evening walks')).toBeVisible()
      const home = Date.now() - start
      const scripts = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .map((entry) => new URL(entry.name).pathname)
          .filter((path) => path.endsWith('.js')),
      )
      await page.goto(root + '?log=weight')
      await page.getByLabel('Record date').fill('2026-11-03')
      await page.getByLabel('Weight (kg)').fill('70.3')
      start = Date.now()
      await page.getByRole('button', { name: 'Save record' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      const save = Date.now() - start
      start = Date.now()
      await page.goto(root + '/analytics?kind=weight')
      await expect(
        page.getByRole('img', { name: /Weight by recorded day/ }),
      ).toBeVisible()
      console.log(
        'VITALITY_BENCHMARK',
        JSON.stringify({
          count,
          homeMs: home,
          saveMs: save,
          analyticsMs: Date.now() - start,
          scripts,
        }),
      )
    },
  )
}
