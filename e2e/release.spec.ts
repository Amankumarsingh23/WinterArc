import { offlineReady } from './offline-ready'
import { chromium, expect, test, type Page } from '@playwright/test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { strFromU8, unzipSync } from 'fflate'

const base = '/WinterArc/'
const baseline = process.env.ATLAS_BASELINE_DIST
const baselineVersion = Number(process.env.ATLAS_BASELINE_VERSION ?? '3') * 10
// Releases 7 and 8 share schema 22 but write ZIP v20 and v21, so Release 8 needs ATLAS_BASELINE_ZIP=21.
const baselineZip = Number(process.env.ATLAS_BASELINE_ZIP ?? (baselineVersion >= 160 ? baselineVersion / 10 - 2 : baselineVersion / 10 - 1))

function database(page: Page, seed = false) {
  return page.evaluate(async (seed) => {
    const picture = await new Promise<Blob | null>((done) =>
      document.createElement('canvas').toBlob(done, 'image/jpeg'),
    )
    const open = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((done, fail) => {
      open.onsuccess = () => done(open.result)
      open.onerror = () => fail(open.error)
    })
    const stores = [
      'arcs',
      'books',
      'reading',
      'memories',
      'pictures',
      'domains',
      'skills',
      'letters',
      'village',
      'media',
      'watch',
      'weight',
      'learning',
      'dsa',
      'journal',
      'activities',
    ]
    if (db.version >= 40) stores.push('readingGoals', 'commonplace')
    if (db.version >= 50) stores.push('cinemaAwards')
    if (db.version >= 60) stores.push('photoCollections')
    if (db.version >= 70) stores.push('vitalityEntries', 'vitalityLibrary')
    if (db.version >= 80)
      stores.push('expeditions', 'skillEvidence', 'revisions', 'skillReviews')
    if (db.version >= 90)
      stores.push('capsuleBoxes', 'predictions', 'interviews')
    if (db.version >= 100)
      stores.push(
        'problems',
        'attempts',
        'patterns',
        'practiceRoadmaps',
        'practiceContests',
      )
    if (db.version >= 110) stores.push('pressEditions')
    if (db.version >= 120) stores.push('brainEntries', 'brainCollections')
    if (db.version >= 130) stores.push('lifeEntries')
    if (db.version >= 140) stores.push('calendarEvents')
    if (db.version >= 150) stores.push('dreams')
    if (db.version >= 160) stores.push('importJournal')
    if (db.version >= 170) stores.push('places', 'journeys')
    if(db.version>=180) stores.push('hobbies','creativeProjects','experiments','hobbySessions')
    if (db.version >= 190)
      stores.push('moneyAccounts', 'moneyCategories', 'moneyTransactions', 'moneyHoldings', 'moneyValuations', 'moneyRates', 'moneyBudgets', 'moneyRecurring', 'moneyGoals', 'moneyCompensation', 'moneyPolicies', 'moneyTaxYears', 'moneyJournal')
    if (db.version >= 200) stores.push('careerExperiences', 'careerProjects', 'careerAchievements', 'careerCredentials', 'careerGoals', 'careerOpportunities', 'careerDecisions', 'careerReviews', 'careerResumes', 'careerStories', 'careerJournal')
    if (db.version >= 210) stores.push('circlePeople', 'circleGroups', 'circleBonds', 'circleMoments', 'circleShared', 'circleOccasions', 'circleGifts', 'circleIntentions', 'circleGratitude', 'circleHeritage')
    if (db.version >= 220) stores.push('adminInbox', 'adminDocuments', 'adminCases', 'adminAppointments', 'adminPossessions', 'adminWarranties', 'adminService', 'adminResidences', 'adminMemberships', 'adminTemplates', 'adminRuns', 'adminHandbook', 'adminEmergency', 'adminAudits', 'adminReminders')
    if (db.version >= 230) stores.push('keepsakes')
    if (db.version >= 240) stores.push('yearbooks', 'yearbookStyles')
    const tx = db.transaction(
      seed && db.version >= 90 ? [...stores, 'envelopes'] : stores,
      seed ? 'readwrite' : 'readonly',
    )
    const committed = new Promise<void>((done, fail) => {
      tx.oncomplete = () => done()
      tx.onabort = () => fail(tx.error)
    })
    if (seed) {
      const date = '2025-01-01'
      const stamp = {
        created: date + 'T12:00:00.000Z',
        updated: date + 'T12:00:00.000Z',
      }
      if (db.version >= 120) {
        tx.objectStore('brainCollections').add({...stamp,id:'brain-c',title:'Fictional history',description:'',favorite:false,order:['brain-e']})
        tx.objectStore('brainEntries').add({...stamp,id:'brain-e',kind:'Note',title:'A fictional notebook',body:'Held through the upgrade',tags:[],refs:[{table:'books',id:'book'}],collections:['brain-c'],inbox:false,archived:false,favorite:true,excluded:true})
      }
      if (db.version >= 210) {
        // A fictional Inner Circle person, carried through the Life Admin upgrade unchanged.
        tx.objectStore('circlePeople').add({
          ...stamp, id: 'circle-person', history: [], archived: false, displayName: 'Fictional Mira Rao', preferredName: '', groups: [], self: false,
          birthMonth: 4, birthDay: 2, birthMD: '04-02', location: '', metWhen: '2015', metHow: '', context: '', lessons: '', interests: [], preferences: '', notes: '',
          visibility: 'Normal', featured: false, deceased: false, died: '', remember: false, birthdayCalendar: 'Generic', reminders: true, aliases: [], distinct: [],
          terms: ['fictional', 'mira', 'rao'],
        })
      }
      if (db.version >= 130) {
        tx.objectStore('lifeEntries').add({
          ...stamp, id: 'historic-milestone', kind: 'Milestone', title: 'Fictional gathering',
          body: 'A retained recollection', start: '2018-05', beginDay: '2018-05-01',
          ongoing: false, favorite: true, first: false, featured: false, order: 0,
          tags: [], refs: [{ table: 'books', id: 'book' }], chapters: [],
        })
      }
      const owned = { ...stamp, arcId: 'archive' }
      const daily = { ...owned, date }
      tx.objectStore('dsa').put({
        ...daily,
        id: 'legacy-count',
        mode: 'Quick',
        count: 5,
      })
      tx.objectStore('journal').put({
        ...daily,
        id: 'historical-journal',
        mood: 'Calm',
        notes: 'Fictional private journal',
      })
      tx.objectStore('activities').put({
        ...daily,
        id: 'historical-activity',
        title: 'Fictional outing',
      })
      if (db.version >= 90) {
        tx.objectStore('capsuleBoxes').put({
          ...stamp,
          id: 'box',
          title: 'Fictional box',
          introduction: '',
          items: [],
        })
        tx.objectStore('predictions').put({
          ...stamp,
          id: 'prediction',
          title: 'Prediction',
          answer: 'Fictional answer',
          written: date,
          review: date,
        })
        tx.objectStore('interviews').put({
          ...stamp,
          id: 'interview',
          date,
          kind: 'Annual',
          answers: [],
        })
      }
      const rows = [
        [
          'arcs',
          {
            ...stamp,
            id: 'archive',
            name: 'Fictional archive',
            start: date,
            end: '2025-12-31',
            archived: true,
          },
        ],
        [
          'books',
          {
            ...owned,
            id: 'book',
            title: 'Fictional book',
            author: '',
            category: 'Technical',
            total: 200,
            starting: 0,
            current: 30,
            start: date,
            status: 'Reading',
          },
        ],
        [
          'reading',
          {
            ...daily,
            id: 'session',
            bookId: 'book',
            from: 0,
            to: 30,
            pages: 30,
            chapters: [],
          },
        ],
        [
          'memories',
          {
            ...daily,
            id: 'photo',
            caption: 'Fictional photo',
            location: '',
            tags: [],
            bytes: picture!.size * 2,
          },
        ],
        [
          'pictures',
          { id: 'memory/photo', image: picture, thumbnail: picture },
        ],
        [
          'pictures',
          { id: 'letter/letter', image: picture, thumbnail: picture },
        ],
        ['domains', { ...owned, id: 'domain', name: 'Fictional domain' }],
        [
          'skills',
          {
            ...owned,
            id: 'skill',
            domainId: 'domain',
            name: 'Fictional skill',
            status: 'Understood',
            description: '',
            notes: '',
            evidence: '',
            prerequisites: [],
            books: ['book'],
            chapters: [],
            sessions: ['session'],
            resource: '',
            started: date,
            understood: date,
          },
        ],
        [
          'letters',
          {
            ...owned,
            id: 'letter',
            title: 'Fictional letter',
            body: 'Fictional contents',
            opening: '2099-01-01',
            occasion: '',
            color: 'Mint',
            attachment: true,
            sealed: stamp.created,
          },
        ],
        [
          'village',
          {
            ...owned,
            id: 'unlock',
            milestone: 'gallery:1',
            unlocked: stamp.created,
          },
        ],
        [
          'media',
          {
            ...owned,
            id: 'film',
            title: 'Fictional film',
            type: 'Movie',
            status: 'Completed',
            rating: 8,
            completed: date,
            image: document.createElement('canvas').toDataURL('image/png'),
          },
        ],
        ['watch', { ...daily, id: 'viewing', mediaId: 'film', minutes: 45 }],
        [
          'weight',
          {
            ...daily,
            id: 'historical-weight',
            kg: 70.1,
            time: '21:30',
            notes: 'Fictional',
          },
        ],
      ] as const
      tx.objectStore('learning').put({
        ...daily,
        id: 'assessment',
        skillId: 'skill',
        status: 'Understood',
      })
      if (db.version >= 80) {
        tx.objectStore('expeditions').put({
          ...stamp,
          id: 'trip',
          title: 'Fictional expedition',
          objective: '',
          state: 'Active',
          checkpoints: [],
          prerequisites: ['skill'],
          resources: [],
          reflection: '',
        })
        tx.objectStore('skillEvidence').put({
          ...stamp,
          date,
          id: 'evidence',
          title: 'Fictional project',
          kind: 'Project',
          description: '',
          conceptIds: ['skill'],
          resources: [],
        })
        tx.objectStore('revisions').put({
          ...stamp,
          id: 'plan',
          conceptId: 'skill',
          question: '',
          answer: '',
          practice: false,
          dismissed: false,
        })
        tx.objectStore('skillReviews').put({
          ...stamp,
          id: 'review',
          date,
          conceptId: 'skill',
        })
      }
      if (db.version >= 70) {
        tx.objectStore('vitalityEntries').put({
          ...daily,
          id: 'sport',
          kind: 'sport',
          title: 'Hiking',
          minutes: 30,
        })
        tx.objectStore('vitalityLibrary').put({
          ...stamp,
          id: 'hiking',
          kind: 'sport',
          title: 'Hiking',
        })
      }
      for (const [store, row] of rows) tx.objectStore(store).put(row)
      if (db.version >= 90) {
        tx.objectStore('envelopes').put({
          ...stamp,
          id: 'letter',
          arcId: 'archive',
          title: 'Fictional letter',
          opening: '2099-01-01',
          eligibility: '2099-01-01',
          sealed: stamp.created,
          color: 'Mint',
          type: 'Future self',
          state: 'Sealed',
        })
      }
      if (db.version >= 50)
        tx.objectStore('cinemaAwards').put({
          ...stamp,
          id: 'award',
          year: 2025,
          category: 'Fictional screening',
          mediaId: 'film',
        })
      if (db.version >= 60)
        tx.objectStore('photoCollections').put({
          ...stamp,
          id: 'album',
          kind: 'album',
          title: 'Fictional album',
          photos: ['photo'],
          cover: 'photo',
        })
      if (db.version >= 40) {
        tx.objectStore('readingGoals').put({
          ...stamp,
          id: 'goal',
          title: 'Finish the fictional book',
          kind: 'book',
          bookId: 'book',
          target: 1,
          start: date,
          end: '2025-12-31',
        })
        tx.objectStore('commonplace').put({
          ...stamp,
          id: 'passage',
          bookId: 'book',
          date,
          page: 17,
          kind: 'Passage',
          text: 'A fictional passage',
        })
      }
    }
    const rows = await Promise.all(
      stores.map(
        (store) =>
          new Promise<Record<string, unknown>[]>((done, fail) => {
            const request = tx.objectStore(store).getAll()
            request.onsuccess = () => done(request.result)
            request.onerror = () => fail(request.error)
          }),
      ),
    )
    await committed
    db.close()
    const attachments = await Promise.all(
      rows[4].map(async ({ id, image, thumbnail }) => ({
        id,
        hashes: await Promise.all(
          [image, thumbnail].map(async (blob) =>
            Array.from(
              new Uint8Array(
                await crypto.subtle.digest(
                  'SHA-256',
                  await (blob as Blob).arrayBuffer(),
                ),
              ),
            ),
          ),
        ),
      })),
    )
    rows[4] = attachments
    return { version: db.version, rows }
  }, seed)
}

async function restoreInFreshPage(page: Page, url: string, backup: string) {
  await onboard(page, url)
  await page.goto(url + '#/settings')
  await page.getByLabel('Import backup').setInputFiles(backup)
  const review = page.getByRole('dialog')
  await review.getByText('Replace all records', { exact: false }).click()
  await review.getByRole('button', { name: 'Confirm replace' }).click()
  await expect(page.locator('.toast')).toContainText('Backup restored')
}

async function onboard(page: Page, url: string) {
  await page.goto(url + '#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page
    .getByRole('dialog')
    .getByLabel('Arc name')
    .fill('Fictional release arc')
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(
    page.getByRole('heading', { name: 'Welcome back, Reader.' }),
  ).toBeVisible()
}

test('deployed baseline upgrades and recovers in separate Chromium profiles', async ({
  browser,
}, info) => {
  test.skip(
    !baseline,
    'Build the production baseline and set ATLAS_BASELINE_DIST',
  )
  test.setTimeout(180_000)
  const candidate = resolve(process.env.ATLAS_CANDIDATE_DIST ?? 'dist')
  const index = await readFile(resolve(candidate, 'index.html'), 'utf8')
  const entry = index.match(/assets\/index-[^"]+\.js/)![0]
  let root = baseline!
  const contentTypes: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
  }
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url!, 'http://localhost').pathname
    if (pathname === '/hold.html') {
      response
        .writeHead(200, { 'Content-Type': 'text/html' })
        .end('<!doctype html><title>Fictional older connection</title>')
      return
    }
    const file = pathname.slice(base.length) || 'index.html'
    if (
      !pathname.startsWith(base) ||
      !/^[\w./-]+$/.test(file) ||
      file.includes('..')
    ) {
      response.writeHead(404).end()
      return
    }
    try {
      const content = await readFile(resolve(root, file))
      response
        .writeHead(200, {
          'Content-Type':
            contentTypes[extname(file)] ?? 'application/octet-stream',
          'Cache-Control': 'no-store',
        })
        .end(content)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const address = server.address()
  if (!address || typeof address === 'string')
    throw new Error('Missing test HTTP address')
  const url = 'http://127.0.0.1:' + address.port + base
  const profile = await mkdtemp(join(tmpdir(), 'atlas-release-profile-'))
  let context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
  })
  context.setDefaultTimeout(12_000)
  try {
    let page = context.pages()[0]
    await test.step('Open and populate the pinned build', () =>
      onboard(page, url))
    const before = await test.step('Write fictional records', () =>
      database(page, true))
    expect(before.version).toBe(baselineVersion)
    expect(before.rows.map((rows) => rows.length)).toEqual([
      2,
      1,
      1,
      1,
      2,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      ...(baselineVersion >= 40 ? [1, 1] : []),
      ...(baselineVersion >= 50 ? [1] : []),
      ...(baselineVersion >= 60 ? [1] : []),
      ...(baselineVersion >= 70 ? [1, 1] : []),
      ...(baselineVersion >= 80 ? [1, 1, 1, 1] : []),
      ...(baselineVersion >= 90 ? [1, 1, 1] : []),
      ...(baselineVersion >= 100 ? [0, 0, 0, 0, 0] : []),
      ...(baselineVersion >= 110 ? [0] : []),
      ...(baselineVersion >= 120 ? [1, 1] : []),
      ...(baselineVersion >= 130 ? [1] : []),
      ...(baselineVersion >= 140 ? [0] : []),
      ...(baselineVersion >= 150 ? [0] : []),
      ...(baselineVersion >= 160 ? [0] : []),
      ...(baselineVersion>=170?[0,0]:[]),
      ...(baselineVersion >= 180 ? [0, 0, 0, 0] : []),
      ...(baselineVersion >= 190 ? Array(13).fill(0) : []),
      ...(baselineVersion >= 200 ? Array(11).fill(0) : []),
      ...(baselineVersion >= 210 ? [1, ...Array(9).fill(0)] : []),
      ...(baselineVersion >= 220 ? Array(15).fill(0) : []),
      ...(baselineVersion >= 230 ? [0] : []),
      ...(baselineVersion >= 240 ? [0, 0] : []),
    ])
    const upgraded = {
      version: 240,
      rows: [
        ...before.rows,
        ...(baselineVersion < 40 ? [[], []] : []),
        ...(baselineVersion < 50 ? [[]] : []),
        ...(baselineVersion < 60 ? [[]] : []),
        ...(baselineVersion < 70 ? [[], []] : []),
        ...(baselineVersion < 80 ? [[], [], [], []] : []),
        ...(baselineVersion < 90 ? [[], [], []] : []),
        ...(baselineVersion < 100 ? [[], [], [], [], []] : []),
        ...(baselineVersion < 110 ? [[]] : []),
        ...(baselineVersion < 120 ? [[], []] : []),
        ...(baselineVersion < 130 ? [[]] : []),
        ...(baselineVersion < 140 ? [[]] : []),
        ...(baselineVersion < 150 ? [[]] : []),
        ...(baselineVersion < 160 ? [[]] : []),
        ...(baselineVersion<170?[[],[]]:[]),
        ...(baselineVersion < 180 ? [[], [], [], []] : []),
        ...(baselineVersion < 190 ? Array.from({ length: 13 }, () => []) : []),
        ...(baselineVersion < 200 ? Array.from({ length: 11 }, () => []) : []),
        ...(baselineVersion < 210 ? Array.from({ length: 10 }, () => []) : []),
        ...(baselineVersion < 220 ? Array.from({ length: 15 }, () => []) : []),
        ...(baselineVersion < 230 ? [[]] : []),
        ...(baselineVersion < 240 ? [[], []] : []),
      ],
    }
    await page.goto(url + '#/settings')
    const downloading = page.waitForEvent('download', { timeout: 12_000 })
    await page.getByRole('button', { name: 'Export backup' }).click()
    const backup = info.outputPath('fictional-pre-upgrade.zip')
    await (await downloading).saveAs(backup)
    expect(
      JSON.parse(strFromU8(unzipSync(await readFile(backup))['manifest.json']))
        .version,
    ).toBe(baselineZip)
    await page.evaluate(() =>
      navigator.serviceWorker
        .register('/WinterArc/sw.js', { scope: '/WinterArc/' })
        .then(() => undefined),
    )
    await expect
      .poll(
        () =>
          page.evaluate(
            async () =>
              (await navigator.serviceWorker.getRegistration())?.active?.state,
          ),
        { timeout: 45_000 },
      )
      .toBe('activated')
    const oldTab = await context.newPage()
    await oldTab.goto(url + '#/settings')
    await expect(
      oldTab.getByRole('heading', { name: 'Settings', exact: true }),
    ).toBeVisible()
    await expect
      .poll(
        () =>
          oldTab.evaluate(() => navigator.serviceWorker.controller?.scriptURL),
        { timeout: 45_000 },
      )
      .toBe(url + 'sw.js')
    const blocker = await context.newPage()
    await blocker.goto(new URL('/hold.html', url).href)
    await blocker.evaluate(
      (version) =>
        new Promise<void>((done, fail) => {
          const request = indexedDB.open('WinterArc', version)
          request.onerror = () => fail(request.error)
          request.onsuccess = () => {
            request.result.onversionchange = () => {
              document.title = 'Upgrade waiting'
            }
            done()
          }
        }),
      baselineVersion,
    )

    root = candidate
    await oldTab.evaluate(() => {
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          document.documentElement.dataset.workerUpdated = 'yes'
        },
        { once: true },
      )
    })
    await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistration('/WinterArc/'))!.update(),
    )
    await expect
      .poll(
        () =>
          page.evaluate(async (entry) => {
            for (const key of await caches.keys()) {
              if (
                (await (await caches.open(key)).keys()).some(({ url }) =>
                  url.includes(entry),
                )
              )
                return true
            }
            return false
          }, entry),
        { timeout: 45_000 },
      )
      .toBe(true)
    await expect(oldTab.locator('html')).toHaveAttribute(
      'data-worker-updated',
      'yes',
      { timeout: 45_000 },
    )
    await page.goto(url + '?release=1#/atlas/library')
    const opened = page.getByRole('heading', { name: 'Reading Room' })
    if (baselineVersion < 240) {
      await expect(blocker).toHaveTitle('Upgrade waiting')
      await expect(page.getByRole('alert')).toContainText(
        'close other Winter Arc or Atlas tabs',
      )
      await blocker.close()
      await expect(opened).toBeVisible()
    } else {
      // Nothing to upgrade, so an older tab that is still open does not hold the new build up.
      await expect(opened).toBeVisible()
      await expect(blocker).toHaveTitle('Fictional older connection')
      await blocker.close()
    }
    await expect(
      page.getByText('Atlas is waiting to update your workspace.'),
    ).toHaveCount(0)
    expect(await database(page)).toEqual(upgraded)
    await page.goto(url + '#/atlas/time-capsule/letter/letter')
    await expect(
      page.getByRole('heading', { name: 'Fictional letter', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByText('Fictional contents', { exact: true }),
    ).toHaveCount(0)
    await page.reload()
    expect(await database(page)).toEqual(upgraded)
    await page.goto(url + '#/settings')
    const exportingV4 = page.waitForEvent('download', { timeout: 12_000 })
    await page.getByRole('button', { name: 'Export backup' }).click()
    const latestBackup = info.outputPath('fictional-v14.zip')
    await (await exportingV4).saveAs(latestBackup)
    expect(
      JSON.parse(
        strFromU8(unzipSync(await readFile(latestBackup))['manifest.json']),
      ).version,
    ).toBe(24)
    for (const archive of [backup, latestBackup]) {
      const candidateRecovery = await browser.newContext()
      try {
        const fresh = await candidateRecovery.newPage()
        await restoreInFreshPage(fresh, url, archive)
        expect(await database(fresh)).toEqual(upgraded)
      } finally {
        await candidateRecovery.close()
      }
    }
    await context.close()

    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
    })
    page = context.pages()[0]
    await page.goto(url)
    await expect(
      page.getByRole('heading', { name: 'A life in progress.' }),
    ).toBeVisible()
    expect(await database(page)).toEqual(upgraded)
    await offlineReady(page)
    await context.setOffline(true)
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'A life in progress.' }),
    ).toBeVisible()

    root = baseline!
    const recovery = await browser.newContext()
    try {
      const fresh = await recovery.newPage()
      await restoreInFreshPage(fresh, url, backup)
      expect(await database(fresh)).toEqual(before)
      expect(await database(page)).toEqual(upgraded)
    } finally {
      await recovery.close()
    }
  } finally {
    await context.close()
    server.closeAllConnections()
    server.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 3 })
  }
})
