import { offlineReady } from './offline-ready'
import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const root = './#/atlas/skills'
const title = 'Available light'

async function seed(
  page: Page,
  domainCount: number,
  count: number,
  sessions: number,
) {
  await page.goto(root)
  await expect(
    page.getByRole('heading', { name: 'Skill Universe' }),
  ).toBeVisible()
  await page.evaluate(
    async ({ domainCount, count, sessions }) => {
      const req = indexedDB.open('WinterArc')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const tx = db.transaction(
        [
          'domains',
          'skills',
          'learning',
          'expeditions',
          'revisions',
          'skillEvidence',
        ],
        'readwrite',
      )
      const done = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      const date = '2026-10-25'
      const stamp = {
        created: date + 'T12:00:00Z',
        updated: date + 'T12:00:00Z',
      }
      for (let i = 0; i < domainCount; i++)
        tx.objectStore('domains').put({
          ...stamp,
          id: 'domain-' + i,
          name:
            ['Photography', 'Distributed systems', 'Music theory'][i] ??
            'Subject ' + i,
        })
      for (let i = 0; i < count; i++)
        tx.objectStore('skills').put({
          ...stamp,
          id: 'concept-' + i,
          domainId: 'domain-' + (i % domainCount),
          name:
            ['Available light', 'Exposure meter', 'Colour temperature'][i] ??
            'Concept ' + String(i).padStart(4, '0'),
          status: i % 3 === 0 ? 'Understood' : 'Learning',
          description:
            i === 0 ? 'Using existing light to make photographs.' : '',
          notes: i === 0 ? 'PRIVATE CONCEPT NOTES' : '',
          evidence: '',
          prerequisites: i === 0 ? ['concept-1'] : [],
          related: i === 0 ? ['concept-2'] : [],
          parent: i === 1 ? 'concept-0' : undefined,
          books: [],
          chapters: [],
          sessions: [],
          resource: '',
          aliases: i === 1 ? ['Photometer'] : [],
        })
      for (let i = 0; i < sessions; i++) {
        const day = new Date(Date.UTC(2026, 9, 25) - i * 3600000)
          .toISOString()
          .slice(0, 10)
        const id = 'concept-' + (i % count)
        tx.objectStore('learning').put({
          ...stamp,
          id: 'session-' + i,
          date: day,
          skillId: id,
          conceptIds: [id],
          kind: 'session',
          status: 'Not started',
          minutes: 25,
          notes: 'PRIVATE STUDY NOTES',
        })
      }
      tx.objectStore('expeditions').put({
        ...stamp,
        id: 'expedition',
        title: 'Learning to see',
        objective: 'Practice with different kinds of light.',
        state: 'Active',
        checkpoints: [
          {
            id: 'task',
            title: 'Make a contact sheet',
            conceptId: 'concept-0',
            complete: false,
          },
        ],
        prerequisites: [],
        resources: [],
        reflection: 'PRIVATE EXPEDITION REFLECTION',
      })
      tx.objectStore('revisions').put({
        ...stamp,
        id: 'plan',
        conceptId: 'concept-0',
        due: date,
        question: 'How does the quality of light change at a window?',
        answer: 'Distance and angle change apparent source size.',
        practice: false,
        dismissed: false,
      })
      tx.objectStore('skillEvidence').put({
        ...stamp,
        id: 'sheet',
        title: 'Autumn contact sheet',
        date,
        description: 'Comparing window and outdoor light.',
        kind: 'Project',
        conceptIds: ['concept-0', 'concept-1'],
        resources: [{ kind: 'books', value: 'unavailable' }],
      })
      await done
      db.close()
    },
    { domainCount, count, sessions },
  )
  await page.reload()
}

test('keyboard Galaxy, expeditions, journal, evidence and revision stay private and work offline', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page, 3, 8, 1)
  await expect(
    page.getByRole('link', { name: 'Learning to see' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Command palette' }).click()
  await page
    .getByRole('dialog')
    .getByRole('combobox')
    .fill('Open Knowledge Galaxy')
  await page.getByRole('option', { name: 'Open Knowledge Galaxy', exact: true }).click()
  await page.getByLabel('Search concepts').fill('Available light')
  await page.locator('.sku-results').getByRole('link', { name: title }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Exposure meter, Learning, Prerequisite/ }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Use compact list' }).click()
  await expect(
    page.getByRole('link', { name: 'Exposure meter' }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Collapse connections' }).click()
  await page.getByRole('link', { name: 'Open Available light' }).click()
  await page.getByRole('link', { name: 'Log learning', exact: true }).click()
  await page.getByLabel('Search studied concepts').fill('Photometer')
  await page.getByRole('button', { name: /Exposure meter/ }).click()
  await page.getByLabel('Recorded minutes').fill('42')
  await page.getByLabel('Notes and discoveries').fill('PRIVATE NEW SESSION')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Learning Journal' }),
  ).toBeVisible()
  await expect(page.getByText(/42 min/)).toBeVisible()
  await expect(page.getByText('PRIVATE NEW SESSION')).toHaveCount(0)
  await page.goto(root + '/expeditions/expedition')
  await page.getByRole('checkbox', { name: 'Complete', exact: true }).check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('1 of 1 complete')).toBeVisible()
  await page.goto(root + '/evidence/sheet')
  await expect(page.getByText(/source unavailable/).first()).toBeVisible()
  await page.goto(root + '/revision?concept=concept-0')
  await page.getByText('Reveal your answer').click()
  await expect(
    page.getByText('Distance and angle change apparent source size.').last(),
  ).toBeVisible()
  await page.getByLabel('Recall difficulty').selectOption('Further practice')
  await page.getByRole('button', { name: 'Record review' }).click()
  await expect(page.getByText(/· Further practice/).last()).toBeVisible()
  await page.goto(root + '/retrospective')
  await expect(page.locator('dt').getByText('Recorded minutes')).toBeVisible()
  await expect(page.getByText('PRIVATE NEW SESSION')).toHaveCount(0)
  await page.getByLabel('Include my recent private journal notes').check()
  await expect(page.getByText('PRIVATE NEW SESSION')).toBeVisible()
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
    page.getByRole('heading', { name: 'Learning retrospective' }),
  ).toBeVisible()
  await expect(page.getByText('PRIVATE NEW SESSION')).toHaveCount(0)
})

test('captures both landing compositions and the principal rooms on desktop and mobile', async ({
  page,
}, info) => {
  await seed(page, 3, 12, 6)
  const path = process.env.SKILLS_SCREENSHOTS
    ? 'docs/atlas/skills'
    : info.outputPath('screenshots')
  await mkdir(path, { recursive: true })
  const screens = [
    ['galaxy-home', '', 'Skill Universe'],
    ['journal-home', '?layout=journal', 'Skill Universe'],
    ['galaxy', '/galaxy?focus=concept-0', 'Knowledge Galaxy'],
    ['concepts', '/concepts', 'Concept Atlas'],
    ['concept', '/concepts/concept-0', title],
    ['expeditions', '/expeditions', 'Learning Expeditions'],
    ['journal', '/journal', 'Learning Journal'],
    ['revision', '/revision?concept=concept-0', 'Revision Room'],
    ['evidence', '/evidence', 'Evidence Portfolio'],
    ['chronicle', '/chronicle', 'Intellectual Chronicle'],
    ['analytics', '/analytics', 'Learning analytics'],
    ['retrospective', '/retrospective', 'Learning retrospective'],
  ]
  for (const [name, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [file, route, heading] of screens) {
      await page.goto(root + route)
      await expect(
        page.getByRole('heading', { name: heading, exact: true, level: 1 }),
      ).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width)
      await page.screenshot({
        path: path + '/' + file + '-' + name + '.png',
        fullPage: true,
        animations: 'disabled',
      })
    }
  }
})

for (const [domains, count, sessions] of [
  [10, 100, 100],
  [30, 1000, 1000],
  [30, 5000, 20000],
]) {
  test(
    'Skill Universe benchmark ' +
      count +
      ' concepts and ' +
      sessions +
      ' sessions',
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await seed(page, domains, count, sessions)
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      const start = Date.now()
      await page.goto(root + '/galaxy?focus=concept-0')
      await expect(
        page.getByRole('group', { name: 'Concept constellation' }),
      ).toBeVisible()
      const graphMs = Date.now() - start
      const navStart = Date.now()
      await page.getByRole('link', { name: 'Open Available light' }).click()
      await expect(
        page.getByRole('heading', { name: 'Available light', level: 1 }),
      ).toBeVisible()
      const navigationMs = Date.now() - navStart
      await page.goto(root + '/concepts')
      const searchStart = Date.now()
      await page.getByLabel('Search concepts').fill('Photometer')
      await expect(page.locator('.sku-results li')).toHaveCount(1)
      await expect(
        page.locator('.sku-results').getByText('Exposure meter'),
      ).toBeVisible()
      const searchMs = Date.now() - searchStart
      await page.goto(root + '/journal/new?concept=concept-0')
      await page.getByLabel('Recorded minutes').fill('40')
      const saveStart = Date.now()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(
        page.getByRole('heading', { name: 'Learning Journal' }),
      ).toBeVisible()
      const saveMs = Date.now() - saveStart
      const analyticsStart = Date.now()
      await page.goto(root + '/analytics')
      await expect(
        page.locator('dt').getByText('Recorded minutes'),
      ).toBeVisible()
      const analyticsMs = Date.now() - analyticsStart
      console.log(
        'SKILLS_BENCHMARK ' +
          JSON.stringify({
            domains,
            count,
            sessions,
            graphMs,
            navigationMs,
            searchMs,
            saveMs,
            analyticsMs,
          }),
      )
    },
  )
}
