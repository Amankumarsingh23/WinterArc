import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = './#/atlas/second-brain'
test('captures, autosaves and connects local notes, and reads them offline', async ({
  page,
  context,
}, info) => {
  const out =
    process.env.BRAIN_ARTIFACTS === '1'
      ? resolve('docs/atlas/second-brain')
      : info.outputPath('brain')
  await mkdir(out, { recursive: true })
  async function shots(name: string) {
    for (const [size, width, height] of [
      ['desktop', 1440, 940],
      ['mobile', 390, 844],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.screenshot({
        path: resolve(out, name + '-' + size + '.png'),
        animations: 'disabled',
      })
    }
    await page.setViewportSize({ width: 1440, height: 940 })
  }
  await page.goto(root)
  await expect(page.getByRole('heading', { name: 'The Study' })).toBeVisible()
  await shots('study')
  await page.getByRole('button', { name: 'Use compact index' }).click()
  await expect(page.getByRole('heading', { name: 'The Index' })).toBeVisible()
  await shots('index')
  async function capture(text: string, kind = 'Note') {
    await page.goto(root + '/capture')
    await page.getByLabel('Thought or Markdown').fill(text)
    await page
      .getByRole('combobox', { name: 'Type', exact: true })
      .selectOption(kind)
    await page.getByRole('button', { name: 'Save to inbox' }).click()
    await page.getByRole('link', { name: 'Open captured item' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      text.split('\n')[0],
    )
    return page.url()
  }
  const first = await capture('A fictional reading observation')
  const note = await capture('A starting note')
  await page.getByRole('button', { name: 'Edit note' }).click()
  await page
    .getByRole('textbox', { name: 'Title', exact: true })
    .fill('Fictional connected note')
  await page
    .getByRole('textbox', { name: 'Text', exact: true })
    .fill(
      '## Reading desk\n\n**Local Markdown**\n\n<script>unsafe()</script>\n\n[Unsafe](javascript:unsafe)',
    )
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible()
  await shots('editor')
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Reading desk' }),
  ).toBeVisible()
  await expect(
    page.getByText('<script>unsafe()</script>', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Unsafe' })).toHaveCount(0)
  await page.getByText('Add a source or related note', { exact: true }).click()
  await page.getByLabel('Find source').fill('reading observation')
  await page
    .getByRole('button', { name: 'Link A fictional reading observation' })
    .click()
  // The note's own source list and, since Phase 6B, its Connections panel both name the link.
  await page.locator('.cx-panel').scrollIntoViewIfNeeded()
  await expect(
    page
      .locator('.cx-panel')
      .getByRole('link', { name: 'A fictional reading observation' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'A fictional reading observation' }),
  ).toHaveCount(2)
  await page.goto(first)
  await expect(
    page.getByRole('heading', { name: 'Referenced by' }),
  ).toBeVisible()
  // "Referenced by" lists the backlink; the Connections panel may list it as well.
  await expect(
    page.getByRole('link', { name: 'Fictional connected note' }).first(),
  ).toBeVisible()
  await page.goto(root + '/archive')
  await page.getByLabel('Search entries').fill('Markdown')
  await expect(
    page.getByRole('link', { name: 'Fictional connected note' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'A fictional reading observation' }),
  ).toHaveCount(0)
  await shots('archive')
  await capture('Bring a field notebook', 'Lesson')
  await page.goto(root + '/anthology')
  await expect(
    page.getByRole('heading', { name: 'Personal Book of Wisdom' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Bring a field notebook' }),
  ).toBeVisible()
  await shots('wisdom')
  const pdf = await page.pdf({
    path: info.outputPath('fictional-wisdom.pdf'),
    printBackground: true,
  })
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true)
  await offlineReady(page)
  await context.setOffline(true)
  await page.goto(note)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Fictional connected note' }),
  ).toBeVisible()
})

async function seed(page: Page, count: number) {
  await page.goto(root)
  await expect(page.getByRole('heading', { name: 'The Study' })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          (await indexedDB.databases()).find((row) => row.name === 'WinterArc')
            ?.version,
      ),
    )
    .toBe(240)
  await page.evaluate(async (count) => {
    const request = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const tx = db.transaction(
      ['brainEntries', 'arcs', 'settings', 'books'],
      'readwrite',
    )
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    const day = '2026-12-12T10:00:00.000Z'
    tx.objectStore('arcs').add({
      id: 'bench-arc',
      name: 'Fictional benchmark arc',
      start: '2026-12-01',
      archived: false,
      created: day,
      updated: day,
    })
    tx.objectStore('settings').put({
      id: 'preferences',
      name: 'Fictional benchmark',
      zone: 'Asia/Kolkata',
      theme: 'Dark',
      animation: false,
      active: 'bench-arc',
      created: day,
      updated: day,
    })
    tx.objectStore('books').add({
      id: 'bench-book',
      title: 'The fictional notebook',
      author: 'Fictional author',
      category: 'Literature',
      status: 'Reading',
      total: 220,
      starting: 0,
      current: 10,
      start: '2026-12-01',
      created: day,
      updated: day,
    })
    const prose = (
      '## Fictional study\n\nA thought about reconciling design assumptions with empirical results. ' +
      'Detailed observations from a fictional reading exercise. '
    ).repeat(14)
    for (let i = 0; i < count; i++) {
      tx.objectStore('brainEntries').add({
        id: 'note-' + i,
        kind: 'Note',
        title: 'Fictional indexed notebook ' + i,
        body: prose + (i === count - 1 ? ' distinctive marker' : ''),
        created: day,
        updated: new Date(Date.parse(day) + i).toISOString(),
        tags: ['fictional'],
        collections: [],
        refs: [
          ...(i ? [{ table: 'brainEntries', id: 'note-' + (i - 1) }] : []),
          ...(i % 10 === 0 ? [{ table: 'books', id: 'bench-book' }] : []),
        ],
        inbox: false,
        archived: false,
        favorite: false,
        excluded: true,
      })
    }
    await done
    db.close()
  }, count)
}

test('benchmarks 100, 1,000 and 5,000 long local notes', async ({
  browser,
}, info) => {
  test.setTimeout(160000)
  const measures = []
  for (const count of [100, 1000, 5000]) {
    const context = await browser.newContext({
      baseURL: info.project.use.baseURL,
      acceptDownloads: true,
    })
    try {
      const page = await context.newPage()
      await seed(page, count)
      let start = performance.now()
      await page.goto('./#/atlas')
      await expect(
        page.getByRole('heading', { name: 'A life in progress.' }),
      ).toBeVisible()
      const atlas = Math.round(performance.now() - start)
      start = performance.now()
      await page.goto(root)
      await expect(
        page
          .getByRole('link', {
            name: 'Fictional indexed notebook ' + (count - 1),
            exact: true,
          })
          .first(),
      ).toBeVisible()
      const startup = Math.round(performance.now() - start)
      await page.goto(root + '/archive')
      start = performance.now()
      await page.getByLabel('Search entries').fill('distinctive marker')
      await page
        .getByRole('link', {
          name: 'Fictional indexed notebook ' + (count - 1),
          exact: true,
        })
        .click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Fictional indexed notebook ' + (count - 1),
      )
      const search = Math.round(performance.now() - start)
      start = performance.now()
      await page.getByRole('button', { name: 'Edit note' }).click()
      await expect(
        page.getByRole('textbox', { name: 'Text', exact: true }),
      ).toBeVisible()
      const editing = Math.round(performance.now() - start)
      start = performance.now()
      await page
        .getByRole('textbox', { name: 'Title', exact: true })
        .fill('Revised fictional note')
      await expect(
        page.getByText('Saved locally', { exact: true }),
      ).toBeVisible()
      const autosave = Math.round(performance.now() - start)
      start = performance.now()
      await page
        .getByRole('link', {
          name: 'Fictional indexed notebook ' + (count - 2),
          exact: true,
        })
        .click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Fictional indexed notebook ' + (count - 2),
      )
      const relationship = Math.round(performance.now() - start)
      const pending = page.waitForEvent('download', { timeout: 20000 })
      await page.goto('./#/settings')
      await page
        .getByRole('button', { name: 'Export backup' })
        .click({ timeout: 6000 })
      const backup = await pending
      const path = await backup.path()
      const bytes = (
        await import('node:fs/promises').then((fs) => fs.stat(path!))
      ).size
      measures.push({
        count,
        atlas,
        startup,
        search,
        editing,
        autosave,
        relationship,
        bytes,
      })
    } finally {
      await context.close()
    }
  }
  const report = JSON.stringify(measures, null, 2)
  if (process.env.BRAIN_ARTIFACTS === '1')
    await writeFile(
      resolve('docs/atlas/second-brain/measurements.json'),
      report + '\n',
    )
  console.log('BRAIN_BENCHMARK', report)
})
