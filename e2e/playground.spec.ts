import { offlineReady } from './offline-ready'
import { test, expect, type Page } from '@playwright/test'
test.use({ actionTimeout: 10000 })
const route = './#/atlas/playground'
async function open(page: Page, path = '') {
  await page.goto(route + path)
  await expect(page.locator('.pg h1').first()).toBeVisible()
}
const save = (page: Page, name: string) =>
  page.getByRole('button', { name: 'Save ' + name }).click()

test('hobbies, sessions, projects and experiments persist offline', async ({ page }) => {
  test.setTimeout(90000)
  await open(page)
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await offlineReady(page)
  await page.context().setOffline(true)

  // Hobby with an approximate historical date, then edited twice.
  await page.getByText('＋ New hobby').click()
  await page.getByLabel('Hobby name').fill('Watercolour')
  await page.getByLabel('Category').fill('Painting')
  await page.getByLabel('Discovered').fill('2009')
  await save(page, 'hobby')
  await expect(page.getByRole('heading', { name: 'Watercolour' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Status').selectOption('Active')
  await save(page, 'hobby')
  await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible()
  await expect(page.locator('.pg-panel small').first()).toContainText('Active')
  // Changes in interest are kept as dated history.
  await expect(page.getByText('Interest changed from Curious to Active.')).toBeVisible()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Personal goals').fill('Paint one postcard a month')
  await save(page, 'hobby')
  await expect(page.getByText('Paint one postcard a month')).toBeVisible()

  // Optional activity session linked to the hobby.
  await page.getByRole('link', { name: 'Log session' }).click()
  await page.getByLabel('Session title').fill('Sunday wash')
  await page.getByLabel('Session date').fill('2026-03-08')
  await page.getByLabel('Minutes (optional)').fill('45')
  await save(page, 'session')
  await expect(page.getByRole('heading', { name: 'Sunday wash' })).toBeVisible()

  // Creative project from a template with a dated milestone.
  await open(page, '/creativeProjects/new')
  await page.getByLabel('Starting template').selectOption('Drawing')
  await page.getByLabel('Project name').fill('Harbour sketchbook')
  await page.getByRole('combobox', { name: 'Hobby', exact: true }).selectOption({ label: 'Watercolour' })
  await page.getByLabel('Creation date').fill('2026-02')
  await page.getByRole('button', { name: 'Add entry' }).click()
  await page.getByLabel('Entry date').fill('2026-03-08')
  await page.getByLabel('Entry text').fill('First full spread finished')
  await page.getByLabel('Reflection').fill('Private reflection about the harbour')
  await save(page, 'project')
  await expect(page.getByRole('heading', { name: 'Harbour sketchbook' })).toBeVisible()
  await page.getByRole('button', { name: 'Show in gallery' }).click()
  await expect(page.getByRole('button', { name: 'Remove from gallery' })).toBeVisible()
  // Editing after an in-place change must use the current version.
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Description').fill('Ink and wash studies of boats')
  await save(page, 'project')
  await expect(page.getByText('Ink and wash studies of boats')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)

  // Unfinished Museum and resuming.
  await page.getByRole('button', { name: 'Pause in museum' }).click()
  await open(page, '/museum')
  await expect(page.getByRole('heading', { name: 'Harbour sketchbook' })).toBeVisible()
  await page.getByRole('heading', { name: 'Harbour sketchbook' }).click()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.locator('.pg-panel small').first()).toContainText('In progress')
  await open(page, '/museum')
  await expect(page.getByRole('heading', { name: 'Harbour sketchbook' })).toHaveCount(0)
  await open(page, '/gallery')
  await expect(page.getByRole('heading', { name: 'Harbour sketchbook' })).toBeVisible()

  // Experiment keeps its original hypothesis.
  await open(page, '/experiments/new')
  await page.getByLabel('Question').fill('Does morning light change my palette?')
  await page.getByLabel('Original hypothesis').fill('Mornings feel warmer')
  await page.getByLabel('Start date').fill('2026-03')
  await save(page, 'experiment')
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(page.getByLabel('Original hypothesis')).toHaveJSProperty('readOnly', true)
  await page.getByRole('button', { name: 'Add entry' }).click()
  await page.getByLabel('Entry date').fill('2026-03-08')
  await page.getByLabel('Entry text').fill('Cooler blues before nine')
  await page.getByLabel('Results').fill('Mixed observations; no causal claim')
  await save(page, 'experiment')
  await expect(page.getByText('Mornings feel warmer')).toBeVisible()
  await expect(page.getByText('Cooler blues before nine')).toBeVisible()

  // Time Machine and Wrapped only count recorded rows.
  await open(page, '/wrapped')
  await page.getByLabel('From', { exact: true }).fill('2026-01-01')
  await page.getByLabel('Through', { exact: true }).fill('2026-12-31')
  const tile = (name: string) => page.locator('.pg-grid article').filter({ hasText: name })
  await expect(tile('Sessions documented')).toContainText('1')
  await expect(tile('Projects attempted')).toContainText('1')

  // Life Calendar / Day Machine show the dated session and milestone.
  await page.goto('./#/atlas/calendar/day?date=2026-03-08')
  // The calendar uses neutral, privacy-safe categories and canonical links.
  await expect(page.getByRole('link', { name: 'Creative milestone' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Experiment' })).toBeVisible()
  await page.getByRole('link', { name: 'Hobby session' }).click()
  await expect(page.getByRole('heading', { name: 'Sunday wash' })).toBeVisible()

  await page.reload()
  await open(page, '/hobbies')
  await expect(page.getByRole('heading', { name: 'Watercolour' })).toBeVisible()
})

// Fictional workspace with real attachment bytes; scale > 1 builds a large archive.
async function seed(page: Page, scale = 1) {
  await open(page)
  await page.evaluate(async (scale) => {
    const paint = async (hue: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = 640; canvas.height = 400
      const c = canvas.getContext('2d')!
      const g = c.createLinearGradient(0, 0, 640, 400)
      g.addColorStop(0, `hsl(${hue} 45% 62%)`); g.addColorStop(1, `hsl(${hue + 40} 40% 30%)`)
      c.fillStyle = g; c.fillRect(0, 0, 640, 400)
      c.fillStyle = '#f6e7c6'; c.beginPath(); c.arc(420, 150, 70, 0, 7); c.fill()
      c.fillStyle = '#1c3244'; c.fillRect(0, 300, 640, 100)
      return new Promise<Blob>(done => canvas.toBlob(b => done(b!), 'image/jpeg'))
    }
    // Paint first: awaiting inside an IndexedDB transaction would auto-commit it.
    const images = await Promise.all([0, 1, 2].map(i => paint(20 + i * 90)))
    const db = await new Promise<IDBDatabase>(done => { const r = indexedDB.open('WinterArc'); r.onsuccess = () => done(r.result) })
    const tx = db.transaction(['hobbies', 'creativeProjects', 'experiments', 'hobbySessions', 'memories', 'pictures', 'brainEntries'], 'readwrite')
    const stamp = { created: '2026-04-01T10:00:00.000Z', updated: '2026-04-01T10:00:00.000Z' }
    for (const [i, id] of ['kiln', 'harbour', 'private'].entries()) {
      const image = images[i]
      tx.objectStore('memories').put({ ...stamp, id, kind: 'gallery', date: '2026-03-0' + (i + 1), caption: id === 'private' ? 'Private sketch' : 'Studio photograph', location: '', tags: [], bytes: 2 * image.size, hidden: false })
      tx.objectStore('pictures').put({ id: 'memory/' + id, image, thumbnail: image })
    }
    tx.objectStore('brainEntries').put({ ...stamp, id: 'idea', kind: 'Note', title: 'Notes on glaze chemistry', body: '', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false })
    const hobbies = [
      ['clay', 'Pottery', 'Ceramics', 'Active', '2019-05'], ['water', 'Watercolour', 'Painting', 'Exploring', '2009'],
      ['bread', 'Sourdough', 'Cooking', 'Active', '2021-04-12'], ['guitar', 'Fingerstyle guitar', 'Music', 'Paused', '2015'],
      ['kite', 'Kite making', 'Craft', 'Curious', undefined], ['film', 'Film photography', 'Photography', 'Retired', '2012-08'],
    ] as const
    const hobbyCount = scale > 1 ? 50 * scale : hobbies.length
    for (let i = 0; i < hobbyCount; i++) {
      const [id, title, category, status, discovered] = hobbies[i] ?? ['h' + i, 'Hobby ' + i, 'Category ' + (i % 12), 'Exploring', undefined]
      tx.objectStore('hobbies').put({ ...stamp, id, title, category, status, discovered, tags: [], motivation: i < 6 ? 'Hands busy, mind quiet.' : undefined,
        entries: i === 0 ? [{ id: 'e0', date: '2019-05', kind: 'Interest', text: 'First wheel class' }, { id: 'e1', date: '2026-02-02', kind: 'Discovery', text: 'Ash glazes run beautifully' }] : [] })
    }
    const projects = [
      ['bowls', 'Six breakfast bowls', 'Ceramics', 'Completed', 'clay', '2026-01', '2026-03-02', true, ['kiln']],
      ['zine', 'Harbour zine', 'Writing', 'In progress', 'water', '2026-02-14', undefined, true, ['harbour', 'private']],
      ['loaf', 'Rye loaf series', 'Cooking', 'Unfinished', 'bread', '2025-11', undefined, false, []],
      ['song', 'A song for my sister', 'Music', 'Paused', 'guitar', '2024-06', undefined, false, []],
      ['kiteA', 'Box kite', 'DIY', 'Abandoned', 'kite', '2025-05', undefined, false, []],
      ['app', 'Plant watering app', 'Software', 'Idea', undefined, undefined, undefined, false, []],
      ['roll', 'Last roll of Portra', 'Photography', 'Completed', 'film', '2018-09', '2018-10', true, []],
    ] as const
    const projectCount = scale > 1 ? 500 * scale : projects.length
    for (let i = 0; i < projectCount; i++) {
      const [id, title, category, status, hobbyId, start, end, selected, photoIds] = projects[i] ?? ['p' + i, 'Project ' + i, 'Writing', ['Idea', 'In progress', 'Completed', 'Paused'][i % 4], 'h' + (i % hobbyCount), '2025-0' + (1 + (i % 9)), undefined, i % 7 === 0, []]
      const entries = i < 3 ? [{ id: 'm' + i, date: '2026-03-08', kind: 'Milestone', text: 'Private milestone note ' + i }] : []
      tx.objectStore('creativeProjects').put({ ...stamp, id, title, category, status, hobbyId, start, end, selected, photoIds: [...photoIds], tags: [], entries,
        days: [...new Set([start, ...entries.map(e => e.date), end].filter(d => d?.length === 10))],
        motivation: 'Private motivation for ' + title, reflection: 'Private reflection on ' + title, lessons: i === 0 ? 'Trim when leather-hard.' : undefined,
        brainId: i === 0 ? 'idea' : undefined })
    }
    for (let i = 0; i < 24 * scale * scale; i++) {
      const date = (2024 + (i % 3)) + '-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(1 + (i % 27)).padStart(2, '0')
      tx.objectStore('hobbySessions').put({ ...stamp, id: 's' + i, title: ['Throwing practice', 'Wash study', 'Starter feed', 'Scales'][i % 4] + ' ' + i,
        hobbyId: ['clay', 'water', 'bread', 'guitar'][i % 4], projectId: i % 4 === 0 ? 'bowls' : undefined, date, minutes: i % 3 ? 30 + i % 60 : undefined, reflection: i % 5 === 0 ? 'Felt unhurried.' : undefined })
    }
    for (let i = 0; i < (scale > 1 ? 50 * scale : 2); i++)
      tx.objectStore('experiments').put({ ...stamp, id: 'x' + i, title: i ? 'Experiment ' + i : 'Does a cold proof change the crumb?', hypothesis: 'A longer proof gives a more open crumb', approach: 'Bake pairs a week apart', hobbyId: 'bread',
        start: '2026-02-01', end: i ? undefined : '2026-03-01', days: i ? ['2026-02-01'] : ['2026-02-01', '2026-03-01'], entries: [], results: 'Two of three loaves were more open.', conclusion: i ? undefined : 'Inconclusive; keep observing.' })
    await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onerror = fail })
    db.close()
  }, scale)
  await page.reload()
}

test('design directions, all rooms and privacy-controlled Creative Book', async ({ page }, info) => {
  test.setTimeout(180000)
  await seed(page)
  const shot = async (name: string, width: number) => {
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ fullPage: true, path: process.env.PLAYGROUND_ART ? 'docs/atlas/playground/' + name + '-' + width + '.png' : info.outputPath(name + '-' + width + '.png') })
  }
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 860 })
    for (const layout of ['Cabinet', 'Workshop', 'Compact']) {
      for (const room of ['', '/cabinet']) {
        await open(page, room)
        await page.getByLabel('Layout').selectOption(layout)
        await expect(page.locator('.pg.' + layout)).toBeVisible()
        await shot(layout + (room ? '-cabinet' : '-home'), width)
      }
    }
    await page.getByLabel('Layout').selectOption('Cabinet')
    for (const room of ['hobbies', 'creativeProjects', 'experiments', 'hobbySessions', 'gallery', 'museum', 'machine', 'wrapped', 'creativeProjects/bowls', 'experiments/x0', 'creativeProjects/new']) {
      await open(page, '/' + room)
      if (room === 'wrapped') {
        await page.getByLabel('From', { exact: true }).fill('2026-01-01')
        await page.getByLabel('Through', { exact: true }).fill('2026-12-31')
        await expect(page.locator('.pg-grid article').filter({ hasText: 'Creations completed' })).toContainText('1')
      }
      if (room === 'museum') for (const t of ['Rye loaf series', 'A song for my sister', 'Box kite'])
        await expect(page.getByRole('heading', { name: t })).toBeVisible()
      if (room === 'gallery') await expect(page.locator('.pg-grid img').first()).toBeVisible()
      await shot(room.replace('/', '-'), width)
    }
    // Creative Book: nothing private prints until explicitly included.
    await open(page, '/book')
    await page.getByRole('button', { name: 'Select gallery pieces' }).click()
    const paper = page.locator('.pg-pages')
    await expect(paper.locator('article')).toHaveCount(3)
    await expect(paper).toContainText('Six breakfast bowls')
    await expect(paper).not.toContainText('Private')
    await expect(paper.locator('img')).toHaveCount(0)
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.pg-controls').first()).toBeHidden()
    await page.pdf({ path: info.outputPath('book-default-' + width + '.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true })
    await page.emulateMedia({ media: 'screen' })
    await page.getByLabel('Include writing and reflections').check()
    await page.getByLabel('Include photographs').check()
    await expect(paper).toContainText('Private reflection on Harbour zine')
    await expect(paper.locator('img')).toHaveCount(3)
    await page.emulateMedia({ media: 'print' })
    await page.pdf({ path: process.env.PLAYGROUND_ART ? 'docs/atlas/playground/creative-book.pdf' : info.outputPath('book-included-' + width + '.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true })
    await page.emulateMedia({ media: 'screen' })
    await shot('book', width)
  }
})

test('cross-world references open canonical records and Studio imports undo', async ({ page }) => {
  test.setTimeout(90000)
  await seed(page)
  await open(page, '/creativeProjects/bowls')
  await page.getByRole('link', { name: 'Second Brain ↗' }).click()
  await expect(page).toHaveURL(/second-brain\/note\/idea/)
  await open(page, '/creativeProjects/bowls')
  await page.locator('.xp-gallery a').first().click()
  await expect(page).toHaveURL(/memories\/photo\/kiln/)
  // Connect an Explorer-free record through the editor and follow it back.
  await open(page, '/creativeProjects/zine')
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByText('Connect Atlas records').click()
  await page.getByRole('combobox', { name: 'Second Brain', exact: true }).selectOption({ label: 'Notes on glaze chemistry' })
  await save(page, 'project')
  await expect(page.getByRole('link', { name: 'Second Brain ↗' })).toBeVisible()
  // Data Studio hobby catalogue import, duplicate detection and undo.
  await page.goto('./#/settings/studio?dataset=hobbies')
  await page.getByLabel('Paste CSV').fill('title,category,status\nCalligraphy,Lettering,Curious\nPottery,Ceramics,Active\nCalligraphy,Lettering,Curious')
  await page.getByRole('button', { name: 'Map columns' }).click()
  await page.getByRole('button', { name: 'Preview records' }).click()
  await expect(page.getByText('Duplicate in file', { exact: false })).toBeVisible()
  page.on('dialog', d => d.accept())
  await page.getByRole('button', { name: /Confirm import \(1\)/ }).click()
  await expect(page.getByText('Imported 1 records.', { exact: false })).toBeVisible()
  await open(page, '/hobbies')
  await expect(page.getByRole('heading', { name: 'Calligraphy' })).toBeVisible()
  await page.goto('./#/settings/studio?dataset=hobbies')
  await page.getByRole('button', { name: 'Undo' }).first().click()
  await expect(page.getByText('Batch undone.')).toBeVisible()
  await open(page, '/hobbies')
  await expect(page.getByRole('heading', { name: 'Calligraphy' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Pottery' })).toBeVisible()
})

test('large fictional Playground workspace', async ({ page }) => {
  test.setTimeout(240000)
  await seed(page, 20) // 1,000 hobbies, 10,000 projects, 9,600 sessions, 1,000 experiments
  const time = async (label: string, run: () => Promise<unknown>) => { const t = Date.now(); await run(); out[label] = Date.now() - t }
  const out: Record<string, number> = {}
  await time('homeMs', async () => { await page.reload(); await expect(page.getByRole('heading', { name: 'On the worktable' })).toBeVisible() })
  expect(await page.locator('.pg-grid article').count()).toBeLessThanOrEqual(12)
  await time('searchMs', async () => {
    await open(page, '/creativeProjects')
    await page.getByLabel('Search collection').fill('Project 9999')
    await expect(page.getByRole('heading', { name: 'Project 9999', exact: true })).toBeVisible()
  })
  expect(await page.locator('.pg-grid article').count()).toBeLessThanOrEqual(12)
  await time('museumMs', async () => { await open(page, '/museum'); await expect(page.locator('.pg-grid article').first()).toBeVisible() })
  await time('timeMachineMs', async () => { await open(page, '/machine'); await expect(page.locator('.pg-grid article').first()).toBeVisible() })
  await time('wrappedMs', async () => {
    await open(page, '/wrapped')
    await page.getByLabel('From', { exact: true }).fill('2025-01-01')
    await page.getByLabel('Through', { exact: true }).fill('2025-12-31')
    await expect(page.locator('.pg-grid article').filter({ hasText: 'Sessions documented' })).toContainText(/\d/)
  })
  await time('saveMs', async () => {
    await open(page, '/hobbySessions/new')
    await page.getByLabel('Session title').fill('Benchmark session')
    await page.getByRole('combobox', { name: 'Hobby (required)' }).selectOption('clay')
    await save(page, 'session')
    await expect(page.getByRole('heading', { name: 'Benchmark session' })).toBeVisible()
  })
  await time('calendarMonthMs', async () => { await page.goto('./#/atlas/calendar/day?date=2025-02-02'); await expect(page.getByRole('heading', { name: 'Playground' })).toBeVisible() })
  console.log('PLAYGROUND_BENCHMARK ' + JSON.stringify(out))
})
