import { offlineReady } from './offline-ready'
import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const root = './#/atlas/time-capsule'
const date = '2025-02-15'
const secret = 'Fictional private future message'
const legacy = 'Letter from the winter coast'

async function seed(page: Page, count = 50, attachments = 0) {
  await page.goto(root)
  await expect(
    page.getByRole('heading', { name: 'The Future Post Office' }),
  ).toBeVisible()
  await page.waitForFunction(async () =>
    (await indexedDB.databases()).some(
      (item) => item.name === 'WinterArc' && item.version === 180,
    ),
  )
  await page.evaluate(
    async ({ count, attachments, date, legacy }) => {
      const open = indexedDB.open('WinterArc')
      open.onupgradeneeded = () => open.transaction?.abort()
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 220
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#8b7659'
      ctx.fillRect(0, 0, 320, 220)
      ctx.fillStyle = '#e9cba5'
      ctx.fillRect(50, 25, 145, 80)
      const blob = await new Promise<Blob>((done) =>
        canvas.toBlob((result) => done(result!), 'image/jpeg'),
      )
      const tx = db.transaction(
        [
          'letters',
          'envelopes',
          'pictures',
          'capsuleBoxes',
          'interviews',
          'arcs',
          'predictions',
        ],
        'readwrite',
      )
      const completed = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      const stamp = {
        created: date + 'T12:00:00Z',
        updated: date + 'T12:00:00Z',
      }
      tx.objectStore('arcs').put({
        ...stamp,
        id: 'coast',
        name: 'Fictional winter coast',
        start: date,
        archived: true,
      })
      for (let i = 0; i < count; i++) {
        const id = 'letter-' + i
        const opening =
          i === 0 ? '2025-03-01' : i % 3 === 0 ? '2099-02-28' : '2025-03-15'
        const opened =
          i !== 0 && i % 3 === 1 ? '2025-04-15T02:45:00Z' : undefined
        const sealed = i !== 1 ? stamp.created : undefined
        const title =
          i === 0
            ? legacy
            : i === 1
              ? 'A draft to continue'
              : 'Fictional envelope ' + i
        const attachment = i === 0 || i < attachments
        tx.objectStore('letters').put({
          ...stamp,
          id,
          opening,
          opened: sealed ? opened : undefined,
          sealed,
          title,
          body:
            i === 0
              ? 'A fictional winter afternoon by the sea.'
              : 'Fictional personal writing. '.repeat(18),
          color: 'Amber',
          occasion: '',
          attachment,
          arcId: i % 2 === 0 ? 'coast' : undefined,
          reflection:
            sealed && opened ? 'Private retrospective reflection' : undefined,
        })
        tx.objectStore('envelopes').put({
          ...stamp,
          id,
          opening,
          opened: sealed ? opened : undefined,
          sealed,
          title,
          color: 'Amber',
          type: 'Future self',
          eligibility: opening,
          state: !sealed ? 'Drafts' : opened ? 'Opened' : 'Sealed',
          arcId: i % 2 === 0 ? 'coast' : undefined,
        })
        if (attachment)
          tx.objectStore('pictures').put({
            id: 'letter/' + id,
            image: blob,
            thumbnail: blob,
          })
      }
      tx.objectStore('capsuleBoxes').put({
        ...stamp,
        id: 'walk',
        title: 'Keepsakes from a winter walk',
        introduction: 'Fictional introductions stay in the box.',
        items: [{ kind: 'photo', value: 'missing' }],
      })
      tx.objectStore('interviews').put({
        ...stamp,
        id: 'reflection',
        date,
        kind: 'Annual',
        answers: [
          {
            id: 'matters',
            question: 'What matters most to me right now?',
            answer: 'Private interview response',
          },
        ],
      })
      tx.objectStore('predictions').put({
        ...stamp,
        id: 'plan',
        title: 'An imaginary journey',
        written: date,
        review: date,
        answer: 'An original prediction',
      })
      await completed
      db.close()
    },
    { count, attachments, date, legacy },
  )
  await page.reload()
}

test('draft persistence, intentional sealing, replies, printable privacy and offline correspondence', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page)
  await page.getByRole('button', { name: 'Command palette' }).click()
  await page
    .getByRole('combobox', { name: 'Search commands' })
    .fill('Write a letter')
  await page.getByRole('option', { name: 'Write a letter', exact: true }).click()
  await page
    .getByLabel('Title', { exact: true })
    .fill('Open When fictional return')
  await page.getByRole('textbox', { name: 'Letter', exact: true }).fill(secret)
  await page
    .getByLabel('Open when', { exact: true })
    .fill('I return to the coast')
  await expect(
    page.getByRole('status').getByText('Draft saved locally'),
  ).toBeVisible()
  await page.goto(root + '/continue')
  await expect(
    page.getByRole('textbox', { name: 'Letter', exact: true }),
  ).toHaveValue(secret, {
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Prepare to seal' }).click()
  await page.getByRole('button', { name: 'Seal letter', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Open envelope' }),
  ).toBeVisible()
  const sealedRoute = page.url()
  await expect(page.getByText(secret)).toHaveCount(0)
  await page.goto(root + '/archive')
  await page.getByLabel('Search correspondence').fill(secret)
  await expect(page.getByText('No letters in this view.')).toBeVisible()
  await page.goto(root + '/print?letter=' + sealedRoute.split('/').at(-1))
  await expect(
    page.getByRole('button', { name: 'Print selection' }),
  ).toBeDisabled()
  await expect(page.getByText(secret)).toHaveCount(0)
  await page.goto(sealedRoute)
  await page
    .getByLabel('I’m choosing to open this Open When letter now')
    .check()
  await page.getByRole('button', { name: 'Open envelope' }).click()
  await expect(page.getByText(secret)).toBeVisible()
  await expect(page.locator('.tc-open')).toHaveCSS('animation-name', 'none')
  await page.getByLabel('Private reflection').fill('Private opening reflection')
  await page.getByRole('button', { name: 'Save reflection' }).click()
  await page.getByRole('link', { name: 'Print opened letter' }).click()
  await expect(page.getByText(secret)).toBeVisible()
  await expect(page.getByText('Private opening reflection')).toHaveCount(0)
  await page.getByLabel('Include private reflections').check()
  await expect(page.getByText('Private opening reflection')).toBeVisible()
  await page.goto(sealedRoute)
  await page.getByRole('button', { name: 'Reply to this letter' }).click()
  await expect(
    page.getByRole('heading', { name: 'Letter draft' }),
  ).toBeVisible()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
    'Re: Open When fictional return',
  )
  await expect(
    page.getByRole('textbox', { name: 'Letter', exact: true }),
  ).toHaveValue('')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
    'Re: Open When fictional return',
  )
})

test('rendered post office and writing desk plus the correspondence and collections rooms', async ({
  page,
}, info) => {
  await seed(page, 12)
  const path = process.env.CAPSULE_SCREENSHOTS
    ? 'docs/atlas/time-capsule'
    : info.outputPath('screenshots')
  await mkdir(path, { recursive: true })
  const rooms = [
    ['post-office', '', 'The Future Post Office'],
    ['writing-desk', '?layout=desk', 'The Correspondence Desk'],
    ['archive', '/archive', 'Correspondence Archive'],
    ['draft', '/letter/letter-1', 'Letter draft'],
    ['sealed-letter', '/letter/letter-3', 'Fictional envelope 3'],
    ['opened-letter', '/letter/letter-4', 'Fictional envelope 4'],
    ['boxes', '/boxes', 'Memory Boxes'],
    ['prediction', '/predictions/plan', 'An imaginary journey'],
    ['interview', '/interviews/reflection', 'Interview · ' + date],
    ['print', '/print?letter=letter-4', 'Opened correspondence print'],
  ]
  for (const [device, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [file, route, heading] of rooms) {
      await page.goto(root + route)
      await expect(
        page.getByRole('heading', { name: heading, level: 1, exact: true }),
      ).toBeVisible()
      if (file === 'post-office' || file === 'writing-desk')
        await expect(page.getByRole('link', { name: legacy })).toBeVisible()
      if (file === 'print')
        await expect(page.locator('.tc-print-letter')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll('main *')]
            .filter(
              (element) =>
                element.getBoundingClientRect().right > innerWidth + 1,
            )
            .slice(0, 10)
            .map((element) => element.tagName + '.' + element.className),
        ),
        file + ' at ' + width,
      ).toEqual([])
      await page.screenshot({
        path: path + '/' + file + '-' + device + '.png',
        fullPage: true,
        animations: 'disabled',
      })
    }
  }
})

for (const [count, attachments] of [
  [50, 5],
  [500, 24],
  [2000, 120],
]) {
  test('Time Capsule benchmark ' + count + ' letters', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await seed(page, count, attachments)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    let start = Date.now()
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'The Future Post Office' }),
    ).toBeVisible()
    const homeMs = Date.now() - start
    start = Date.now()
    await page
      .getByRole('navigation', { name: 'Time Capsule' })
      .getByRole('link', { name: 'Archive' })
      .click()
    await expect(page.locator('.tc-shelves li').first()).toBeVisible()
    const archiveMs = Date.now() - start
    await page.goto(root + '/letter/new')
    await page.getByLabel('Title', { exact: true }).fill('Performance fixture')
    start = Date.now()
    await page
      .getByRole('textbox', { name: 'Letter', exact: true })
      .fill('A test letter.')
    await page.getByRole('button', { name: 'Save draft', exact: true }).click()
    await expect(
      page.getByRole('heading', { name: 'Letter draft' }),
    ).toBeVisible()
    const saveMs = Date.now() - start
    await page.getByLabel('Intended opening date').fill('2099-01-01')
    await page.getByRole('button', { name: 'Prepare to seal' }).click()
    start = Date.now()
    await page.getByRole('button', { name: 'Seal letter', exact: true }).click()
    await expect(page.getByText(/scheduled to become ready/)).toBeVisible()
    const sealMs = Date.now() - start
    await page.goto(root + '/letter/letter-0')
    start = Date.now()
    await page.getByRole('button', { name: 'Open envelope' }).click()
    await expect(
      page.getByText('A fictional winter afternoon by the sea.'),
    ).toBeVisible()
    const openMs = Date.now() - start
    start = Date.now()
    await page.getByRole('button', { name: 'Show enclosed photograph' }).click()
    await expect(
      page.getByAltText('Photograph enclosed in the opened letter'),
    ).toBeVisible()
    const attachmentMs = Date.now() - start
    console.log(
      'CAPSULE_BENCHMARK ' +
        JSON.stringify({
          count,
          attachments,
          homeMs,
          archiveMs,
          saveMs,
          sealMs,
          openMs,
          attachmentMs,
        }),
    )
  })
}
test('Memory Box opening, prediction history and interview comparison', async ({
  page,
}) => {
  await seed(page, 12)
  await page.goto(root + '/boxes/walk')
  await page
    .getByLabel('Open when', { exact: true })
    .fill('I am ready to remember')
  await page.getByRole('button', { name: 'Save Memory Box' }).click()
  await expect(page.getByRole('status').getByText('Saved')).toBeVisible()
  await page.getByLabel('Confirm sealing this box').check()
  await page.getByRole('button', { name: 'Seal Memory Box' }).click()
  await expect(
    page.getByText('Fictional introductions stay in the box.'),
  ).toHaveCount(0)
  await page.getByLabel(/Confirm the opening condition/).check()
  await page.getByRole('button', { name: 'Open Memory Box' }).click()
  await expect(
    page.getByText('Fictional introductions stay in the box.'),
  ).toBeVisible()
  await expect(page.getByText('Photograph unavailable')).toBeVisible()
  await page.goto(root + '/predictions/plan')
  await page
    .getByRole('textbox', { name: 'What happened' })
    .fill('A different route was chosen')
  await page.getByRole('button', { name: 'Save outcome' }).click()
  await expect(page.getByRole('status').getByText('Saved')).toBeVisible()
  await page.reload()
  await expect(page.getByText('An original prediction')).toBeVisible()
  await expect(
    page.getByRole('textbox', { name: 'What happened' }),
  ).toHaveValue('A different route was chosen')
  await page.goto(root + '/interviews/new')
  await page
    .getByLabel('Your answer, optional')
    .fill('Another year, another answer')
  await page.getByRole('button', { name: 'Keep interview' }).click()
  await page.getByLabel('Compare with').selectOption('reflection')
  await expect(page.getByText('Private interview response')).toBeVisible()
  await page.getByRole('link', { name: 'Prepare interview print' }).click()
  await expect(page.getByText('Another year, another answer')).toHaveCount(0)
  await page.getByLabel('Include private interview answers').check()
  await expect(page.getByText('Another year, another answer')).toBeVisible()
})

test('full ZIP restoration with 2,000 letters and 120 attachment pairs', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(120_000)
  await seed(page, 2000, 120)
  await page.goto('./#/settings')
  const startExport = Date.now()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const backup = info.outputPath('fictional-correspondence.zip')
  await (await downloading).saveAs(backup)
  const exportMs = Date.now() - startExport
  const isolated = await browser.newContext({
    baseURL: page.url().split('#')[0],
  })
  try {
    const fresh = await isolated.newPage()
    await fresh.goto('./#/')
    await fresh.getByRole('button', { name: 'Start your arc' }).click()
    await fresh
      .getByRole('dialog')
      .getByLabel('Arc name')
      .fill('Fictional recovery arc')
    await fresh.getByRole('dialog').getByLabel('Display name').fill('Writer')
    await fresh.getByRole('button', { name: 'Start tracking' }).click()
    await expect(
      fresh.getByRole('heading', { name: 'Welcome back, Writer.' }),
    ).toBeVisible()
    await fresh.goto('./#/settings')
    const startRestore = Date.now()
    await fresh.getByLabel('Import backup').setInputFiles(backup)
    await fresh
      .getByRole('dialog')
      .getByText('Replace all records', { exact: false })
      .click()
    await fresh
      .getByRole('dialog')
      .getByRole('button', { name: 'Confirm replace' })
      .click()
    await expect(fresh.locator('.toast')).toContainText('Backup restored')
    const restoreMs = Date.now() - startRestore
    const counts = await fresh.evaluate(async () => {
      const request = indexedDB.open('WinterArc')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const tables = ['letters', 'pictures', 'envelopes']
      const transaction = db.transaction(tables, 'readonly')
      const result = await Promise.all(
        tables.map(
          (table) =>
            new Promise<number>((resolve, reject) => {
              const count = transaction.objectStore(table).count()
              count.onsuccess = () => resolve(count.result)
              count.onerror = () => reject(count.error)
            }),
        ),
      )
      db.close()
      return result
    })
    expect(counts).toEqual([2000, 120, 2000])
    console.log(
      'CAPSULE_BACKUP_BENCHMARK ' +
        JSON.stringify({ count: 2000, attachments: 120, exportMs, restoreMs }),
    )
    await fresh.goto(root + '/letter/letter-0')
    await expect(fresh.getByRole('heading', { name: legacy })).toBeVisible()
    await expect(
      fresh.getByText('A fictional winter afternoon by the sea.'),
    ).toHaveCount(0)
  } finally {
    await isolated.close()
  }
})
