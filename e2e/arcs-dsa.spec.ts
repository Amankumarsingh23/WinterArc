import { offlineReady } from './offline-ready'
import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
const arcs = './#/atlas/arcs'
const dsa = './#/atlas/dsa'

async function fixture(page: Page, problems: number, attempts: number) {
  await page.goto(dsa)
  await expect(
    page.getByRole('heading', { name: 'Algorithm Workshop' }),
  ).toBeVisible()
  await page.waitForFunction(async () =>
    (await indexedDB.databases()).some(
      (row) => row.name === 'WinterArc' && row.version === 180,
    ),
  )
  await page.evaluate(
    async ({ problems, attempts }) => {
      const request = indexedDB.open('WinterArc')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const tx = db.transaction(
        [
          'arcs',
          'dsa',
          'problems',
          'attempts',
          'patterns',
          'practiceRoadmaps',
          'practiceContests',
          'journal',
          'activities',
        ],
        'readwrite',
      )
      const done = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      const date = '2026-04-03'
      const base = {
        created: date + 'T12:00:00Z',
        updated: date + 'T12:00:00Z',
      }
      tx.objectStore('arcs').put({
        ...base,
        id: 'arc',
        name: 'Fictional spring arc',
        start: '2024-01-01',
        theme: 'Learning',
        intention: 'Make time for deliberate practice.',
        archived: false,
        state: 'Active',
        goals: [
          {
            id: 'goal',
            label: 'Solve a problem thoughtfully',
            kind: 'Problems solved',
            target: 5,
          },
        ],
        milestones: [
          {
            id: 'marker',
            title: 'First fictional milestone',
            date,
            editorial: true,
          },
        ],
      })
      tx.objectStore('arcs').put({
        ...base,
        id: 'archive',
        name: 'Fictional winter arc',
        start: '2024-01-01',
        end: '2026-07-01',
        archived: true,
      })
      tx.objectStore('journal').put({
        ...base,
        id: 'entry',
        arcId: 'arc',
        date,
        mood: 'Calm',
        moment: 'Fictional evening',
        notes: 'PRIVATE JOURNAL FIXTURE',
      })
      tx.objectStore('activities').put({
        ...base,
        id: 'activity',
        arcId: 'arc',
        date,
        title: 'Fictional notebook session',
      })
      tx.objectStore('dsa').put({
        ...base,
        id: 'counter',
        arcId: 'archive',
        date,
        mode: 'Quick',
        count: 12,
      })
      tx.objectStore('patterns').put({
        ...base,
        id: 'dp',
        title: 'Dynamic programming',
        conceptIds: [],
      })
      for (let i = 0; i < problems; i++)
        tx.objectStore('problems').put({
          ...base,
          id: 'p-' + i,
          title:
            i === 0
              ? 'Fictional stair paths'
              : 'Practice problem ' + String(i).padStart(4, '0'),
          platform: i % 2 ? 'Codeforces' : 'Custom',
          status: i % 3 ? 'Practising' : 'To try',
          rating: 1200 + (i % 10) * 100,
          tags: i === 0 ? ['staircase'] : ['practice'],
          patternIds: i % 2 ? [] : ['dp'],
          conceptIds: [],
          favourite: i === 0,
          revision: i === 0,
          review: date,
        })
      for (let i = 0; i < attempts; i++) {
        const day = new Date(Date.UTC(2026, 3, 3) - i * 3600000)
          .toISOString()
          .slice(0, 10)
        tx.objectStore('attempts').put({
          ...base,
          id: 'a-' + i,
          date: day,
          problemId: 'p-' + (i % problems),
          arcId: i % 3 === 0 ? 'arc' : i % 3 === 1 ? 'archive' : undefined,
          outcome: i % 4 ? 'Solved' : 'Attempted',
          minutes: i % 2 ? 20 : undefined,
          mistakes: i === 0 ? 'PRIVATE ATTEMPT FIXTURE' : undefined,
        })
      }
      tx.objectStore('practiceRoadmaps').put({
        ...base,
        id: 'sheet',
        title: 'Fictional DP practice',
        state: 'Active',
        items: [
          {
            id: 'aim',
            title: 'Describe a state',
            problemId: 'p-0',
            section: 'Foundations',
            done: false,
          },
        ],
        reflection: 'PRIVATE ROADMAP FIXTURE',
      })
      tx.objectStore('practiceContests').put({
        ...base,
        id: 'round',
        title: 'Fictional contest',
        platform: 'Codeforces',
        start: '2026-04-03T15:30:00Z',
        zone: 'Asia/Kolkata',
        status: 'Participated',
        rank: 21,
        before: 1200,
        after: 1255,
        attempted: ['p-0'],
        solved: [],
        upsolve: ['p-0'],
      })
      await done
      db.close()
    },
    { problems, attempts },
  )
  await page.reload()
}

test('arc lifecycle, lifetime journal, postcard privacy and independent Workshop practice work offline', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await fixture(page, 12, 30)
  await page.goto(arcs)
  await page.getByRole('link', { name: 'Create an arc' }).focus()
  await page.keyboard.press('Enter')
  await page
    .getByRole('combobox', { name: 'Starter template', exact: true })
    .selectOption('Graduation')
  await page.getByLabel('Arc name').fill('Fictional graduation arc')
  await page
    .getByRole('combobox', { name: 'State', exact: true })
    .selectOption('Active')
  await page
    .getByRole('textbox', { name: 'Intention' })
    .fill('PRIVATE ARC INTENTION')
  await page.getByRole('button', { name: 'Create arc', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Fictional graduation arc' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Closing Ceremony' }).click()
  await page
    .getByRole('textbox', { name: 'Private closing reflection' })
    .fill('PRIVATE CLOSING WORDS')
  await page
    .getByRole('button', { name: 'Save closing reflection and snapshot' })
    .click()
  await expect(page.getByRole('status').getByText('Saved')).toBeVisible()
  await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' })
  await expect(
    page.getByRole('textbox', { name: 'Private closing reflection' }),
  ).not.toBeVisible()
  await expect(page.getByRole('heading', { name: 'Looking back' })).toHaveCount(
    0,
  )
  await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' })
  await page.getByLabel('Include private reflections').check()
  await expect(
    page.getByRole('heading', { name: 'Looking back' }),
  ).toBeVisible()
  await expect(
    page.getByText('PRIVATE CLOSING WORDS', { exact: true }).last(),
  ).toBeVisible()
  await page.goto(arcs + '/journal/journal/new')
  await page
    .getByRole('textbox', { name: 'Private notes' })
    .fill('Fictional lifetime journal text')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Lifetime journal' }),
  ).toBeVisible()
  await page.goto(dsa + '/attempt/new?problem=p-0')
  await page
    .getByRole('combobox', { name: 'Outcome', exact: true })
    .selectOption('Solved')
  await page.getByLabel('Recorded minutes').fill('25')
  await page.getByLabel('Revision session').check()
  await page.getByRole('button', { name: 'Save attempt' }).click()
  await expect(
    page.getByRole('heading', { name: 'Practice history' }),
  ).toBeVisible()
  await page
    .getByRole('combobox', { name: 'Arc', exact: true })
    .selectOption('lifetime')
  await expect(
    page.getByRole('link', { name: 'Fictional stair paths' }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: 'View legacy history' }).click()
  await page
    .getByRole('combobox', { name: 'Arc', exact: true })
    .selectOption('archive')
  await expect(page.getByText(/12 aggregate problems/)).toBeVisible()
  await page.goto(dsa + '/wrapped')
  await expect(page.getByText('Unique identified solves')).toBeVisible()
  await expect(page.getByText('PRIVATE ATTEMPT FIXTURE')).toHaveCount(0)
  await page.getByLabel('Include selected-period private attempt notes').check()
  await expect(page.getByText('PRIVATE ATTEMPT FIXTURE')).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Coding Wrapped' }),
  ).toBeVisible()
  await expect(page.getByText('PRIVATE ATTEMPT FIXTURE')).toHaveCount(0)
  await page.goto(arcs)
  await page.reload()
  await expect(
    page.getByRole('link', { name: 'Fictional graduation arc' }),
  ).toBeVisible()
})

test('render Arc Hall and Algorithm Workshop in fictional desktop and mobile workspaces', async ({
  page,
}, info) => {
  await fixture(page, 12, 30)
  const target = process.env.PHASE_TWO_SCREENSHOTS
    ? 'docs/atlas/arcs-dsa'
    : info.outputPath('screenshots')
  await mkdir(target, { recursive: true })
  const screens = [
    ['arc-hall', arcs, 'Arc Hall'],
    ['arc-detail', arcs + '/arc/arc', 'Fictional spring arc'],
    ['arc-wrapped', arcs + '/arc/arc/wrapped', 'Closing Ceremony'],
    ['journal', arcs + '/journal', 'Lifetime journal'],
    ['workshop', dsa, 'Algorithm Workshop'],
    ['bank', dsa + '/problems', 'Problem Bank'],
    ['pattern', dsa + '/patterns/dp', 'Dynamic programming'],
    ['roadmap', dsa + '/roadmaps/sheet', 'Fictional DP practice'],
    ['contest', dsa + '/contests/round', 'Fictional contest'],
    ['analytics', dsa + '/analytics', 'Practice analytics'],
  ]
  for (const [device, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [file, route, name] of screens) {
      await page.goto(route)
      await expect(
        page.getByRole('heading', { name, exact: true, level: 1 }),
      ).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        file + ' ' + device,
      ).toBeLessThanOrEqual(width)
      await page.screenshot({
        path: target + '/' + file + '-' + device + '.png',
        fullPage: true,
        animations: 'disabled',
      })
    }
  }
})

for (const [problems, attempts] of [
  [100, 300],
  [1000, 5000],
  [5000, 20000],
]) {
  test(
    'Workshop benchmark ' + problems + ' problems ' + attempts + ' attempts',
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      // The 25k-row fixture and throttled analytics share this test budget.
      test.setTimeout(90000)
      await fixture(page, problems, attempts)
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      let start = Date.now()
      await page.reload()
      await expect(
        page.getByRole('heading', { name: 'Algorithm Workshop' }),
      ).toBeVisible()
      const homeMs = Date.now() - start
      await page.goto(dsa + '/problems')
      start = Date.now()
      await page.getByLabel('Search problems').fill('staircase')
      await expect(
        page.getByRole('link', { name: 'Fictional stair paths' }),
      ).toBeVisible()
      const searchMs = Date.now() - start
      start = Date.now()
      await page
        .getByRole('combobox', { name: 'Platform', exact: true })
        .selectOption('Codeforces')
      await expect(page.getByText('No matching problems.')).toBeVisible()
      const filterMs = Date.now() - start
      await page.goto(dsa + '/attempt/new?problem=p-0')
      await page.getByLabel('Recorded minutes').fill('33')
      start = Date.now()
      await page.getByRole('button', { name: 'Save attempt' }).click()
      await expect(
        page.getByRole('heading', { name: 'Practice history' }),
      ).toBeVisible()
      const saveMs = Date.now() - start
      start = Date.now()
      await page.goto(dsa + '/analytics')
      await expect(page.getByText('Unique identified solves')).toBeVisible({ timeout: 20000 })
      const analyticsMs = Date.now() - start
      console.log(
        'WORKSHOP_BENCHMARK ' +
          JSON.stringify({
            problems,
            attempts,
            homeMs,
            searchMs,
            filterMs,
            saveMs,
            analyticsMs,
          }),
      )
    },
  )
}
