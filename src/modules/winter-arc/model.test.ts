import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import {
  completedChapters,
  completion,
  distance,
  dsaStats,
  earned,
  localDay,
  loggedDays,
  pageCount,
  preferences,
  readingPace,
  saveLog,
  scope,
  series,
  shift,
  stampRow,
  streaks,
  updateAwards,
  WinterDB,
  type Row,
} from './model'
import { exportCsv, parseBackup, restore } from '../../core/backup'

const day = '2026-12-06'
const base = (id: string, date = day) => ({ ...stampRow(id), arcId: 'a', date })
const book: Row<'books'> = {
  ...base('book'),
  title: 'A book',
  author: '',
  category: 'Technical',
  start: day,
  total: 300,
  starting: 10,
  current: 10,
  status: 'Reading',
}
const quick = (count: number): Row<'dsa'> => ({
  ...base('quick'),
  mode: 'Quick',
  count,
})
const detailed = (id: string, title: string, revision = false): Row<'dsa'> => ({
  ...base(id),
  mode: 'Detailed',
  title,
  platform: 'LC',
  difficulty: 'Medium',
  revision,
})
const reading: Row<'reading'> = {
  ...base('reading'),
  bookId: book.id,
  from: 10,
  to: 40,
  pages: 30,
  chapters: ['c'],
}
const databases: WinterDB[] = []
async function setup(demo = false) {
  const db = new WinterDB(demo)
  databases.push(db)
  await db
    .rows('arcs')
    .add({ ...stampRow('a'), name: 'Test', start: day, archived: false })
  await db.rows('books').add(book)
  await db
    .rows('chapters')
    .add({
      ...base('c'),
      bookId: book.id,
      title: 'Opening',
      number: 1,
      first: 1,
      last: 40,
    })
  return db
}
afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete()
})
describe('calendar dates', () => {
  it('evaluates local midnight and daylight-saving dates', () => {
    const now = new Date('2026-12-05T19:00:00Z')
    expect(localDay('Asia/Kolkata', now)).toBe(day)
    expect(localDay('America/New_York', now)).toBe('2026-12-05')
    expect(shift('2026-03-08', 1)).toBe('2026-03-09')
    expect(distance('2024-02-28', '2024-03-01') + 1).toBe(3)
  })
  it('calculates longest and current streak across missing days', () => {
    expect(
      streaks(['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-05'], day),
    ).toEqual({ longest: 2, current: 1 })
    expect(streaks(['2026-12-01'], day).current).toBe(0)
  })
})
describe('derived activity', () => {
  it('separates pages read, progress and chapter completion', () => {
    expect(pageCount(20, 35)).toBe(15)
    expect(pageCount(20, 20)).toBe(0)
    expect(pageCount(35, 20)).toBe(0)
    expect(
      completion(book, [reading, { ...reading, from: 0, to: 12, pages: 50 }]),
    ).toBe(40)
    expect([...completedChapters([reading, reading])]).toEqual(['c'])
  })
  it('reports known reading paces and handles zero pace', () => {
    const pace = readingPace([reading], day, shift(day, -1), 30)
    expect(pace).toMatchObject({
      total: 30,
      calendar: 15,
      active: 30,
      seven: 30 / 7,
      thirty: 1,
      estimate: shift(day, 30),
    })
    expect(readingPace([], day, day, 30).estimate).toBeNull()
  })
  it('reconciles quick and detailed totals and ignores duplicate or revised problems', () => {
    expect(
      dsaStats([
        quick(5),
        detailed('x', 'Trees'),
        detailed('y', ' trees '),
        detailed('z', 'Arrays', true),
      ]).total,
    ).toBe(5)
    expect(
      dsaStats([quick(0), detailed('x', 'Trees'), detailed('y', 'Arrays')])
        .total,
    ).toBe(2)
  })
  it('measures missing days, explicit zeros, minutes and rolling weight', async () => {
    const db = await setup()
    const media: Row<'media'> = {
      ...base('movie'),
      title: 'Film',
      type: 'Movie',
      status: 'Completed',
      completed: day,
    }
    await db.rows('media').add(media)
    await saveLog(db, 'reading', reading)
    await saveLog(db, 'dsa', quick(0))
    await saveLog(db, 'watch', {
      ...base('watch'),
      mediaId: 'movie',
      minutes: 32,
      episodes: 0.5,
    })
    await saveLog(db, 'watch', {
      ...base('rewatch'),
      mediaId: 'movie',
      minutes: 14,
    })
    await saveLog(db, 'weight', { ...base('first', shift(day, -6)), kg: 70 })
    await saveLog(db, 'weight', { ...base('latest'), kg: 72 })
    const data = scope(await db.snapshot(), 'a')
    const pts = series(data, shift(day, -1), day)
    expect(pts[0]).toMatchObject({
      kg: null,
      tech: null,
      solved: null,
      average: 70,
    })
    expect(pts[1]).toMatchObject({
      kg: 72,
      average: 71,
      tech: 30,
      lit: null,
      solved: 0,
      mins: 46,
    })
    expect(loggedDays(data)).toEqual([shift(day, -6), day])
  })
})
describe('stored records', () => {
  it('rejects a duplicate daily record and supports historical editing and deletion', async () => {
    const db = await setup()
    await saveLog(db, 'weight', { ...base('one'), kg: 71 })
    await expect(
      saveLog(db, 'weight', { ...base('two'), kg: 72 }),
    ).rejects.toThrow('already exists')
    await saveLog(db, 'weight', { ...base('one', shift(day, -2)), kg: 72 })
    expect(await db.rows('weight').get('one')).toMatchObject({
      date: shift(day, -2),
      kg: 72,
    })
    await db.rows('weight').delete('one')
    expect(await db.rows('weight').count()).toBe(0)
  })
  it('awards chapter progress once and retains earned cosmetics after deletion', async () => {
    const db = await setup()
    await saveLog(db, 'reading', reading)
    expect(earned(await db.snapshot(), day).unlocked).toContain('First Chapter')
    expect(await updateAwards(db, 'a', day)).toEqual(['First Chapter'])
    expect(await updateAwards(db, 'a', day)).toEqual([])
    await db.rows('reading').delete(reading.id)
    await updateAwards(db, 'a', day)
    expect(await db.rows('achievements').get('a')).toMatchObject({
      unlocked: ['First Chapter'],
      cabin: 1,
    })
  })
  it('validates restore and merges without overwriting existing IDs', async () => {
    const source = await setup(),
      target = await setup(true)
    await saveLog(source, 'reading', reading)
    await source.rows('settings').add({ ...preferences(), active: 'a' })
    await target.rows('books').update(book.id, { title: 'Keep me' })
    const payload = {
      version: 1,
      exported: new Date().toISOString(),
      data: await source.snapshot(),
    }
    const backup = parseBackup(JSON.stringify(payload))
    await restore(target, backup, 'merge')
    await restore(target, backup, 'merge')
    expect(await target.rows('reading').count()).toBe(1)
    expect((await target.rows('books').get(book.id))?.title).toBe('Keep me')
    await restore(target, backup, 'replace')
    expect((await target.rows('books').get(book.id))?.title).toBe(book.title)
    expect(exportCsv(await target.snapshot(), 'reading')).toContain('"A book"')
    expect(() =>
      parseBackup(JSON.stringify({ ...payload, version: 99 })),
    ).toThrow()
    expect(() =>
      parseBackup(
        JSON.stringify({ ...payload, data: { ...payload.data, books: [] } }),
      ),
    ).toThrow()
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...payload,
          data: { ...payload.data, reading: [reading, reading] },
        }),
      ),
    ).toThrow()
  })
})
