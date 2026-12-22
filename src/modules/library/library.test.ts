import 'fake-indexeddb/auto'
import { changeCollection, suggest } from './collections'
import { startTimer, changeTimer, activeMs, durationMinutes } from './timer'
import { afterEach, expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import {
  makeBackup,
  readBackup,
  restore,
  validateData,
} from '../../core/backup'
import { scope } from '../../core/relationships'
import {
  removeSession,
  saveBook,
  saveJourney,
  saveChapter,
  saveCommonplace,
  saveGoal,
  saveSession,
  type Book,
  type Session,
} from './repository'
import { goalValue, position, readingReport } from './reading-model'

const stamp = {
  created: '2025-01-01T00:00:00.000Z',
  updated: '2025-01-01T00:00:00.000Z',
}
const dbs: WinterDB[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

async function workspace() {
  const db = new WinterDB()
  dbs.push(db)
  await db.rows('arcs').bulkAdd([
    {
      ...stamp,
      id: 'first',
      name: 'First winter',
      start: '2025-01-01',
      end: '2025-02-01',
      archived: true,
    },
    {
      ...stamp,
      id: 'second',
      name: 'Second winter',
      start: '2026-01-01',
      archived: false,
    },
  ])
  return db
}
const book: Book = {
  ...stamp,
  id: 'canonical',
  arcId: 'first',
  title: 'A common title',
  edition: '1',
  author: 'An author',
  category: 'Technical',
  start: '2025-01-01',
  total: 350,
  current: 2,
  starting: 2,
  status: 'Reading',
}
const session = (id: string, date: string, arcId?: string): Session => ({
  ...stamp,
  id,
  date,
  arcId,
  bookId: book.id,
  from: 2,
  to: 22,
  pages: 20,
  chapters: [],
})

it('uses canonical IDs across two arcs and outside arcs while keeping same-title editions separate', async () => {
  const db = await workspace()
  await saveBook(db, book)
  await saveBook(db, {
    ...book,
    id: 'edition-2',
    edition: '2',
    total: 0,
    arcId: undefined,
  })
  await saveSession(db, session('s1', '2025-01-02', 'first'))
  await saveSession(db, {
    ...session('s2', '2026-01-02', 'second'),
    minutes: 40,
  })
  await saveSession(db, session('s3', '2026-01-03'))
  const data = await db.snapshot()
  expect(data.books.map((row) => row.id)).toEqual(['canonical', 'edition-2'])
  expect(scope(data, 'first').reading.map((row) => row.id)).toEqual(['s1'])
  expect(scope(data, 'second').reading.map((row) => row.id)).toEqual(['s2'])
  expect(scope(data, 'second').books.map((row) => row.id)).toEqual([
    'canonical',
  ])
  expect(data.reading.map((row) => row.arcId)).toEqual([
    'first',
    'second',
    undefined,
  ])
  expect(
    readingReport(
      data.books,
      data.reading,
      { start: '', end: '', arc: '' },
      '2026-12-10',
    ),
  ).toMatchObject({ pages: 60, minutes: 40, timed: 1 })
  expect(
    readingReport(
      data.books,
      data.reading,
      { start: '', end: '', arc: 'outside' },
      '2026-12-10',
    ),
  ).toMatchObject({ pages: 20, minutes: undefined })
  expect(() => validateData(data)).not.toThrow()
  await expect(saveBook(db, { ...book, arcId: 'second' })).rejects.toThrow(
    'original arc',
  )
})

it('recalculates bookmark position, effort and chapter completion after corrections, rereads and deletion', async () => {
  const db = await workspace()
  await saveBook(db, book)
  await saveChapter(db, {
    ...stamp,
    id: 'chapter',
    bookId: book.id,
    arcId: 'first',
    number: 1,
    title: 'Chapter only',
    first: 0,
    last: 0,
  })
  await saveSession(db, session('start', '2025-01-02', 'first'))
  await saveSession(db, {
    ...session('correct', '2025-01-03'),
    position: 'set',
    to: 10,
    pages: 0,
  })
  await saveSession(db, {
    ...session('reread', '2025-01-04'),
    position: 'reread',
    to: 25,
    pages: 16,
    chapters: ['chapter'],
  })
  const original = await db.rows('reading').toArray()
  expect(position(book, original)).toBe(10)
  expect(original.flatMap((row) => row.chapters)).toEqual(['chapter'])
  await saveSession(db, {
    ...original.find((row) => row.id === 'reread')!,
    pages: 18,
    chapters: [],
  })
  expect((await db.rows('reading').get('reread'))?.pages).toBe(18)
  expect((await db.rows('reading').get('reread'))?.chapters).toEqual([])
  await removeSession(db, 'correct')
  expect(position(book, await db.rows('reading').toArray())).toBe(22)
  expect(await db.rows('reading').count()).toBe(2)
  await expect(
    saveSession(db, { ...session('bad', '2025-01-05'), chapters: ['unknown'] }),
  ).rejects.toThrow('valid pages or chapters')
})

it('exports and restores new reading fields, goals and passages into the isolated demo database', async () => {
  const db = await workspace()
  const isolated = new WinterDB(true)
  dbs.push(isolated)
  await saveBook(db, {
    ...book,
    total: 0,
    status: 'Completed',
    completed: '2025-01-08',
    image: 'data:image/jpeg;base64,/9j/2Q==',
    isbn: '9780306406157',
    collections: ['Winter'],
    priority: true,
    recommendedBy: 'Ria',
    tags: ['systems'],
    reflection: 'Private sample',
  })
  await saveSession(db, session('outside', '2025-01-07'))
  const goal = {
    ...stamp,
    id: 'goal',
    bookId: book.id,
    title: 'Finish the sample',
    kind: 'book' as const,
    target: 1,
    start: '2025-01-01',
    end: '2025-12-31',
  }
  await saveGoal(db, goal)
  await saveChapter(db, {
    ...stamp,
    id: 'study',
    bookId: book.id,
    number: 1,
    title: 'Sample',
    first: 0,
    last: 0,
    summary: 'Summary',
    takeaway: 'Takeaway',
  })
  await saveCommonplace(db, {
    ...stamp,
    id: 'passage',
    bookId: book.id,
    kind: 'Passage',
    date: '2025-01-07',
    text: 'Fictional passage',
    chapterId: 'study',
    commentary: 'My note',
    tags: ['sample'],
    page: 122,
  })
  expect(await isolated.rows('books').count()).toBe(0)
  const backup = await makeBackup(db, stamp.created)
  const parsed = await readBackup(backup)
  expect(parsed.version).toBe(27)
  await restore(isolated, parsed, 'replace')
  const restored = await isolated.snapshot()
  expect(restored).toEqual(await db.snapshot())
  expect(restored.chapters.find((c) => c.id === 'study')?.summary).toBe(
    'Summary',
  )
  expect(restored.commonplace[0].commentary).toBe('My note')
  expect(restored.books[0].collections).toEqual(['Winter'])
  expect(restored.books[0].recommendedBy).toBe('Ria')
  expect(restored.books[0].isbn).toBe('9780306406157')
  expect(goalValue(goal, restored.books, restored.reading)).toBe(1)
  expect(restored.books[0].image).toEqual('data:image/jpeg;base64,/9j/2Q==')
})

it('imports the 2027 syllabus once and tracks distinct days and minutes', async () => {
  const { importPlan } = await import('./reading-plan')
  const db = await workspace()
  const cover = async () => 'data:image/jpeg;base64,AAAA'
  await importPlan(db, cover)
  await importPlan(db, cover)
  expect(await db.rows('books').count()).toBe(30)
  const goals = await db.rows('readingGoals').toArray()
  expect(goals).toHaveLength(32)
  const sessions = ['2027-01-01', '2027-01-01', '2027-12-31', '2028-01-01'].map(
    (day, i) => ({ ...session(String(i), day), minutes: 20 }),
  )
  expect(
    goalValue(
      goals.find((g) => g.kind === 'days')!,
      [],
      sessions,
    ),
  ).toBe(2)
  expect(
    goalValue(
      goals.find((g) => g.kind === 'minutes')!,
      [],
      sessions,
    ),
  ).toBe(60)
})

it('serializes timer changes and restores drafts and saved sessions independently', async () => {
  const db = await workspace()
  const isolated = new WinterDB(true)
  dbs.push(isolated)
  await saveBook(db, book)
  const results = await Promise.allSettled([
    startTimer(db, book.id, 2),
    startTimer(db, book.id, 2),
  ])
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
  const draft = (await db.rows('settings').get('preferences'))!.readingTimer!
  const paused = (await changeTimer(db, draft, 'pause'))!
  await expect(changeTimer(db, draft, 'discard')).rejects.toThrow('another tab')
  const backup = await readBackup(await makeBackup(db, stamp.created))
  expect(backup.version).toBe(25)
  await restore(isolated, backup, 'replace')
  expect(
    (await isolated.rows('settings').get('preferences'))?.readingTimer,
  ).toEqual(paused)
  const done = (await changeTimer(db, paused, 'finish'))!
  const row = {
    ...session(done.id, '2026-12-10'),
    minutes: 0,
    timing: {
      start: done.start,
      end: done.end!,
      zone: done.zone,
      intervals: done.intervals,
    },
  }
  await expect(
    saveSession(db, { ...row, to: 999 }, done.revision),
  ).rejects.toThrow()
  expect((await db.rows('settings').get('preferences'))?.readingTimer).toEqual(
    done,
  )
  await saveSession(db, row, done.revision)
  await expect(saveSession(db, row, done.revision)).rejects.toThrow()
  await restore(
    isolated,
    await readBackup(await makeBackup(db, stamp.created)),
    'replace',
  )
  expect(
    (await isolated.rows('reading').toArray()).map((r) => r.timing),
  ).toEqual([row.timing])
  expect(
    (await isolated.rows('settings').get('preferences'))?.readingTimer,
  ).toBeUndefined()
})
it('keeps seconds and respects corrections without inventing dates for manual logs', () => {
  const row = {
    ...session('x', '2026-12-10'),
    minutes: 1,
    timing: {
      start: 0,
      end: 120000,
      zone: 'UTC',
      intervals: [
        [0, 20000],
        [65000, 120000],
      ] as [number, number][],
    },
  }
  expect(activeMs(row.timing)).toBe(75000)
  expect(durationMinutes(row)).toBe(1.25)
  expect(durationMinutes({ ...row, minutes: 2 })).toBe(2)
  expect(durationMinutes(session('manual', '2026-12-10'))).toBeUndefined()
})

it('keeps legacy sessions independent and restores a reread with its own edition', async () => {
  const db = await workspace()
  const isolated = new WinterDB(true)
  dbs.push(isolated)
  const original: Book = {
    ...book,
    status: 'Completed',
    completed: '2025-01-31',
    rating: 9,
    reflection: 'Original',
  }
  await saveBook(db, original)
  await saveSession(db, session('legacy', '2025-01-15', 'first'))
  const journey = {
    id: 'again',
    start: '2026-01-01',
    initial: 0,
    kind: 'Reread',
    status: 'Reading',
    editionId: 'translation',
    arcId: 'second',
  } as const
  await saveJourney(db, original, journey, {
    id: 'translation',
    label: 'Translated',
    total: 610,
    translator: 'Fictional',
  })
  const active = (await db.rows('books').get(book.id))!
  expect(scope(await db.snapshot(), 'second').books.map((b) => b.id)).toContain(
    book.id,
  )
  await expect(saveBook(db, original)).rejects.toThrow('history changed')
  await expect(
    saveJourney(db, active, { ...journey, id: 'another' }),
  ).rejects.toThrow('active journey')
  const row = {
    ...session('later', '2026-01-12', 'second'),
    journeyId: 'again',
    from: 400,
    to: 420,
  }
  await expect(
    saveSession(db, { ...row, journeyId: 'missing' }),
  ).rejects.toThrow()
  await expect(saveSession(db, { ...row, to: 620 })).rejects.toThrow()
  await saveSession(db, row)
  const done = {
    ...journey,
    status: 'Finished',
    completed: '2026-01-15',
    rating: 7,
    reflection: 'Second',
  } as const
  await expect(
    saveJourney(db, active, { ...done, completed: '2026-01-05' }),
  ).rejects.toThrow('completion date')
  await saveJourney(db, active, done)
  const parsed = await readBackup(await makeBackup(db, stamp.created))
  expect(parsed.version).toBe(26)
  await restore(isolated, parsed, 'replace')
  const restored = await isolated.snapshot()
  const saved = restored.books[0]
  expect(saved).toMatchObject({
    rating: 9,
    reflection: 'Original',
    completed: '2025-01-31',
    journeys: [done],
  })
  expect(position(saved, restored.reading)).toBe(22)
  expect(position(saved, restored.reading, done)).toBe(420)
  expect(
    restored.reading.find((r) => r.id === 'legacy')?.journeyId,
  ).toBeUndefined()
  const report = readingReport(
    [saved],
    restored.reading,
    { start: '', end: '', arc: '' },
    '2026-02-01',
  )
  expect(report.pages).toBe(40)
  expect(report.completed).toHaveLength(1)
})
it('finishes the first journey without a questionnaire and protects pending timers', async () => {
  const db = await workspace()
  await saveBook(db, book)
  const first = {
    id: 'first-read',
    kind: 'First reading',
    initial: 0,
    start: '2025-01-01',
    status: 'Reading',
  } as const
  await saveJourney(db, book, first)
  const saved = (await db.rows('books').get(book.id))!
  await startTimer(db, book.id, 0, first.id)
  const done = {
    ...first,
    status: 'Finished',
    completed: '2026-01-01',
  } as const
  await expect(saveJourney(db, saved, done)).rejects.toThrow('timer')
  const timer = (await db.rows('settings').get('preferences'))!.readingTimer!
  await changeTimer(db, timer, 'discard')
  await saveJourney(db, saved, done)
  expect(await db.rows('books').get(book.id)).toMatchObject({
    status: 'Completed',
    completed: done.completed,
  })
})

it('renames shared collections atomically and removes membership without deleting books', async () => {
  const db = await workspace()
  await saveBook(db, book)
  await saveBook(db, { ...book, id: 'other', collections: ['Keep'] })
  const both = new Set([book.id, 'other'])
  await changeCollection(db, '', 'Winter', new Set(), both)
  await expect(
    changeCollection(db, 'Winter', 'keep', both, both),
  ).rejects.toThrow('already exists')
  await changeCollection(db, 'Winter', 'Spring', both, new Set(['other']))
  await expect(
    changeCollection(db, 'Spring', 'Stale', both, both),
  ).rejects.toThrow('changed')
  await changeCollection(db, 'Spring', 'Spring', new Set(['other']), new Set())
  expect((await db.rows('books').get('other'))?.collections).toEqual(['Keep'])
  expect(await db.rows('books').count()).toBe(2)
})
it('explains local picks, respects priorities and excludes journeys and unknown lengths from short reads', () => {
  const liked: Book = { ...book, status: 'Completed', rating: 9 }
  const planned: Book = {
    ...book,
    status: 'Planned',
    id: 'new',
    current: 0,
    total: 120,
  }
  const other: Book = {
    ...planned,
    id: 'another',
    category: 'Literature',
    author: 'Other',
    total: 0,
  }
  const pool = [
    other,
    planned,
    liked,
    {
      ...planned,
      id: 'read',
      journeys: [
        {
          id: 'j',
          kind: 'First reading' as const,
          status: 'Paused' as const,
          start: book.start,
          initial: 0,
        },
      ],
    },
  ]
  expect(suggest([liked], pool, 'Personalized')[0].reasons.join()).toContain(
    liked.title,
  )
  expect(suggest([liked], pool, 'Explore')[0].book).toBe(other)
  expect(suggest([liked], pool, 'Short reads').map((p) => p.book)).toEqual([
    planned,
  ])
  expect(
    suggest([liked], [planned, { ...other, priority: true }], 'Personalized')[0]
      .book.id,
  ).toBe(other.id)
})
