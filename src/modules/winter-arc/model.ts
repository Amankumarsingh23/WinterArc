import {
  schemas,
  type Data,
  type Row,
  type WinterDB,
} from '../../core/database'
import { distance, shift } from '../../core/dates'
import { stampRow } from '../../core/identity'
import { sum } from '../../core/analytics'
import { problemKey, scope } from '../../core/relationships'
import { villageProgress } from './village-data'

export {
  schemas,
  keys,
  WinterDB,
  type Data,
  type Row,
  type Key,
} from '../../core/database'
export { date, distance, formatDay, localDay, shift } from '../../core/dates'
export { stampRow, newId } from '../../core/identity'
export { preferences } from '../../core/settings'
export { sum } from '../../core/analytics'
export { problemKey, scope } from '../../core/relationships'

export const logs = [
  'reading',
  'dsa',
  'watch',
  'weight',
  'journal',
  'activities',
] as const
export type Log = (typeof logs)[number]
export const pageCount = (from: number, to: number) => Math.max(0, to - from)
export function completion(book: Row<'books'>, sessions: Row<'reading'>[]) {
  return Math.max(
    book.current,
    ...sessions.filter((r) => r.bookId === book.id).map((r) => r.to),
  )
}
export const completedChapters = (sessions: Row<'reading'>[]) =>
  new Set(sessions.flatMap((r) => r.chapters))
export function dsaStats(records: Row<'dsa'>[]) {
  const detail = [
    ...new Map(
      records
        .filter((r) => r.mode === 'Detailed' && !r.revision)
        .map((r) => [problemKey(r), r]),
    ).values(),
  ]
  const quick = records.find((r) => r.mode === 'Quick')
  const total = Math.max(quick?.count ?? 0, detail.length)
  const topics: Record<string, number> = Object.create(null)
  const difficulty: Record<string, number> = Object.create(null)
  for (const row of detail) {
    const topic = row.topic || 'Unspecified'
    topics[topic] = (topics[topic] ?? 0) + 1
    const level = row.difficulty || 'Unspecified'
    difficulty[level] = (difficulty[level] ?? 0) + 1
  }
  if (total > detail.length) {
    const topic = quick?.topic || 'Unspecified'
    topics[topic] = (topics[topic] ?? 0) + total - detail.length
  }
  const levels = ['Easy', 'Medium', 'Hard'] as const
  let remaining = total - detail.length
  for (const level of levels) {
    const count = Math.min(
      remaining,
      Math.max(
        0,
        (quick?.[level.toLowerCase() as 'easy' | 'medium' | 'hard'] ?? 0) -
          (difficulty[level] ?? 0),
      ),
    )
    difficulty[level] = (difficulty[level] ?? 0) + count
    remaining -= count
  }
  difficulty.Unspecified = (difficulty.Unspecified ?? 0) + remaining
  return { total, topics, difficulty }
}
export function loggedDays(data: Data) {
  return [
    ...new Set(
      [...logs, 'memories' as const].flatMap((k) => data[k].map((r) => r.date)),
    ),
  ].sort()
}
export function streaks(days: string[], today: string) {
  const sorted = [...new Set(days)].filter((d) => d <= today).sort()
  let longest = 0,
    run = 0,
    previous = ''
  for (const day of sorted) {
    run = previous && distance(previous, day) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = day
  }
  return {
    longest,
    current: previous && distance(previous, today) <= 1 ? run : 0,
  }
}
export function series(data: Data, start: string, end: string) {
  const books = new Map(data.books.map((b) => [b.id, b.category]))
  const groups = <T extends { date: string }>(rows: T[]) => {
    const map = new Map<string, T[]>()
    for (const row of rows) {
      const list = map.get(row.date) ?? []
      list.push(row)
      map.set(row.date, list)
    }
    return map
  }
  const reading = groups(data.reading),
    dsa = groups(data.dsa),
    watch = groups(data.watch),
    weights = groups(data.weight)
  let pages = 0,
    questions = 0
  return Array.from(
    { length: Math.min(36600, Math.max(0, distance(start, end) + 1)) },
    (_, index) => {
      const day = shift(start, index),
        sessions = reading.get(day)
      const technical = sessions?.filter(
        (r) => books.get(r.bookId) === 'Technical',
      )
      const literature = sessions?.filter(
        (r) => books.get(r.bookId) === 'Literature',
      )
      const tech = technical?.length ? sum(technical.map((r) => r.pages)) : null
      const lit = literature?.length
        ? sum(literature.map((r) => r.pages))
        : null
      const solved = dsa.has(day) ? dsaStats(dsa.get(day)!).total : null
      const mins = watch.has(day)
        ? sum(watch.get(day)!.map((r) => r.minutes))
        : null
      const kg = weights.get(day)?.[0]?.kg ?? null
      const window = Array.from(
        { length: 7 },
        (_, i) => weights.get(shift(day, -i))?.[0]?.kg,
      ).filter((value): value is number => value !== undefined)
      pages += (tech ?? 0) + (lit ?? 0)
      questions += solved ?? 0
      return {
        day,
        tech,
        lit,
        solved,
        mins,
        kg,
        average: window.length ? sum(window) / window.length : null,
        pages,
        questions,
      }
    },
  )
}
export function readingPace(
  rows: Row<'reading'>[],
  today: string,
  start: string,
  remaining: number,
) {
  const relevant = rows.filter((r) => r.date <= today)
  const recent = (n: number) =>
    sum(
      relevant.filter((r) => r.date >= shift(today, 1 - n)).map((r) => r.pages),
    ) / n
  const total = sum(relevant.map((r) => r.pages))
  const thirty = recent(30)
  const days = thirty > 0 ? Math.ceil(remaining / thirty) : Infinity
  return {
    total,
    calendar: total / Math.max(1, distance(start, today) + 1),
    active: total / Math.max(1, new Set(relevant.map((r) => r.date)).size),
    seven: recent(7),
    thirty,
    estimate: remaining > 0 && days < 36500 ? shift(today, days) : null,
  }
}
export const awards = [
  ['First Chapter', 'Complete your first chapter'],
  ['First Book', 'Finish your first book'],
  ['Winter Flame', 'Log seven days in a row'],
  ['The Bookworm', 'Read 1,000 pages'],
  ['Century Club', 'Solve 100 DSA problems'],
  ['Cinephile', 'Complete ten movies'],
  ['Winter Veteran', 'Log fifty different days'],
] as const
export function earned(data: Data, today: string) {
  const days = loggedDays(data)
  const dsaByDay = new Map<string, Row<'dsa'>[]>()
  for (const row of data.dsa) {
    const list = dsaByDay.get(row.date) ?? []
    list.push(row)
    dsaByDay.set(row.date, list)
  }
  const rules = [
    completedChapters(data.reading).size > 0,
    data.books.some((b) => b.status === 'Completed'),
    streaks(days, today).longest >= 7,
    sum(data.reading.map((r) => r.pages)) >= 1000,
    sum([...dsaByDay.values()].map((r) => dsaStats(r).total)) >= 100,
    data.media.filter((m) => m.type === 'Movie' && m.status === 'Completed')
      .length >= 10,
    days.length >= 50,
  ]
  return {
    cabin: days.length,
    unlocked: awards.filter((_, i) => rules[i]).map((a) => a[0]),
  }
}
export async function updateAwards(db: WinterDB, id: string, today: string) {
  return db.transaction('rw', db.tables, async () => {
    const old = await db.rows('achievements').get(id)
    const data = scope(await db.snapshot(), id)
    const next = earned(data, today)
    const progress = villageProgress(data)
    const recorded = new Set(data.village.map((row) => row.milestone))
    const unlockedAt = new Date().toISOString()
    await db.rows('village').bulkAdd(
      [...progress.earned]
        .filter((key) => !recorded.has(key))
        .map((milestone) => ({
          ...stampRow(),
          arcId: id,
          milestone,
          unlocked: unlockedAt,
        })),
    )
    const unlocked = [...new Set([...(old?.unlocked ?? []), ...next.unlocked])]
    const cabin = Math.max(old?.cabin ?? 0, next.cabin)
    if (
      !old ||
      cabin !== old.cabin ||
      unlocked.length !== old.unlocked.length
    ) {
      await db
        .rows('achievements')
        .put({ ...stampRow(id, old?.created), arcId: id, unlocked, cabin })
    }
    return next.unlocked.filter((a) => !old?.unlocked.includes(a))
  })
}
export async function saveLog<K extends Log>(
  db: WinterDB,
  key: K,
  value: Row<K>,
) {
  const row = schemas[key].parse(value) as Row<K>
  return db.transaction('rw', db.tables, async () => {
    const previous = await db.rows(key).get(row.id)
    if (!(await db.rows('arcs').get(row.arcId)))
      throw Error('The arc no longer exists.')
    if (key === 'dsa') {
      const record = row as Row<'dsa'>
      if (
        record.mode === 'Detailed' &&
        !record.revision &&
        (await db
          .rows('dsa')
          .where('arcId')
          .equals(record.arcId)
          .filter(
            (other) =>
              other.id !== record.id &&
              other.mode === 'Detailed' &&
              !other.revision &&
              problemKey(other) === problemKey(record),
          )
          .count())
      )
        throw Error(
          'This problem was already logged. Mark it as a revision to record another practice session.',
        )
    }
    if (key === 'reading') {
      const r = row as Row<'reading'>
      const book = await db.rows('books').get(r.bookId)
      const chapters = await db
        .rows('chapters')
        .where('bookId')
        .equals(r.bookId)
        .toArray()
      if (
        !book ||
        book.arcId !== r.arcId ||
        r.from > book.total ||
        r.to > book.total ||
        r.chapters.some((id) => !chapters.some((c) => c.id === id))
      )
        throw Error('Choose a book and valid pages or chapters.')
    }
    if (key === 'watch') {
      const r = row as Row<'watch'>
      if ((await db.rows('media').get(r.mediaId))?.arcId !== r.arcId)
        throw Error('Choose a title from this arc.')
    }
    if (key === 'weight' || key === 'journal' || key === 'dsa') {
      const same = (
        await db.rows(key).where('date').equals(row.date).toArray()
      ).filter((r) => r.arcId === row.arcId && r.id !== row.id)
      const conflict = same.find((r) => {
        if (key !== 'dsa') return true
        const a = r as Row<'dsa'>,
          b = row as Row<'dsa'>
        return (
          a.mode === b.mode &&
          (a.mode === 'Quick' ||
            (a.revision === b.revision && problemKey(a) === problemKey(b)))
        )
      })
      if (conflict)
        throw Error(
          previous
            ? 'That date already has a matching entry. Edit it from the timeline.'
            : 'An entry already exists. Reopen Quick log or edit it from the timeline.',
        )
    }
    await db.rows(key).put(row)
  })
}
