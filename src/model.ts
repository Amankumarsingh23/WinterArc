import Dexie, { type Table } from 'dexie'
import { z } from 'zod'
import { villageProgress } from './village-data'
import { personalSchemas, type Picture } from './personal-data'

export const date = z.iso.date()
const text = z.string().max(20000)
const int = z.number().int().nonnegative()
const positive = int.min(1)
const rating = z.number().min(0).max(10).optional()
const stamp = {
  id: z.string().min(1),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
}
const owned = { ...stamp, arcId: z.string().min(1) }
const entry = { ...owned, date, notes: text.optional() }
export const schemas = {
  ...personalSchemas,
  arcs: z
    .object({
      ...stamp,
      name: text.min(1),
      start: date,
      end: date.optional(),
      archived: z.boolean(),
    })
    .refine((a) => !a.end || a.end >= a.start),
  books: z
    .object({
      ...owned,
      title: text.min(1),
      author: text,
      category: z.enum(['Technical', 'Literature']),
      edition: text.optional(),
      total: positive,
      starting: int,
      current: int,
      start: date,
      completed: date.optional(),
      status: z.enum(['Planned', 'Reading', 'Paused', 'Completed']),
      image: z
        .string()
        .max(2500000)
        .regex(/^data:image\/(png|jpeg|webp|gif);base64,/)
        .optional(),
      description: text.optional(),
      rating,
      notes: text.optional(),
    })
    .refine((b) => b.starting <= b.current && b.current <= b.total),
  chapters: z
    .object({
      ...owned,
      bookId: z.string(),
      title: text.min(1),
      number: positive,
      first: positive,
      last: positive,
    })
    .refine((c) => c.first <= c.last),
  reading: z.object({
    ...entry,
    bookId: z.string(),
    from: int,
    to: int,
    pages: int,
    chapters: z.array(z.string()),
    minutes: int.optional(),
    concepts: text.optional(),
  }),
  dsa: z
    .object({
      ...entry,
      mode: z.enum(['Quick', 'Detailed']),
      count: int.optional(),
      topic: text.optional(),
      easy: int.optional(),
      medium: int.optional(),
      hard: int.optional(),
      minutes: int.optional(),
      title: text.optional(),
      platform: text.optional(),
      url: z.url({ protocol: /^https?$/ }).optional(),
      difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional(),
      revision: z.boolean().optional(),
    })
    .superRefine((r, ctx) => {
      if (
        r.mode === 'Quick' &&
        (r.count === undefined ||
          (r.easy ?? 0) + (r.medium ?? 0) + (r.hard ?? 0) > r.count)
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Difficulty totals must fit within the daily total.',
        })
      if (r.mode === 'Detailed' && !r.title)
        ctx.addIssue({ code: 'custom', message: 'Enter a problem name.' })
    }),
  media: z.object({
    ...owned,
    title: text.min(1),
    type: z.enum([
      'Movie',
      'TV series',
      'Web series',
      'Anime',
      'Documentary',
      'Other',
    ]),
    year: positive.optional(),
    status: z.enum(['Watchlist', 'Watching', 'Completed', 'Dropped']),
    total: positive.optional(),
    season: positive.optional(),
    episode: int.optional(),
    image: z
      .string()
      .max(2500000)
      .regex(/^data:image\/(png|jpeg|webp|gif);base64,/)
      .optional(),
    rating,
    review: text.optional(),
    completed: date.optional(),
  }),
  watch: z.object({
    ...entry,
    mediaId: z.string(),
    episodes: z.number().nonnegative().optional(),
    season: positive.optional(),
    episode: text.optional(),
    minutes: int,
  }),
  weight: z.object({
    ...entry,
    kg: z.number().positive().max(1000),
    time: z.iso.time().optional(),
  }),
  journal: z.object({
    ...entry,
    mood: z.enum(['', 'Bright', 'Calm', 'Neutral', 'Low', 'Heavy']),
    moment: text.optional(),
  }),
  activities: z.object({ ...entry, title: text.min(1) }),
  settings: z.object({
    ...stamp,
    id: z.literal('preferences'),
    name: text,
    zone: z.string().refine((zone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: zone })
        return true
      } catch {
        return false
      }
    }),
    theme: z.enum(['Dark', 'Light']),
    animation: z.boolean(),
    active: z.string().optional(),
    daily: int.optional(),
    weekly: int.optional(),
    target: z.number().positive().optional(),
    lastBackup: z.iso.datetime().optional(),
  }),
  achievements: z.object({
    ...owned,
    unlocked: z.array(z.string()),
    cabin: int,
  }),
}
export type Key = keyof typeof schemas
export type Row<K extends Key> = z.infer<(typeof schemas)[K]>
export type Data = { [K in Key]: Row<K>[] }
export const keys = Object.keys(schemas) as Key[]
export const logs = [
  'reading',
  'dsa',
  'watch',
  'weight',
  'journal',
  'activities',
] as const
export type Log = (typeof logs)[number]
export const newId = () => crypto.randomUUID()
export function stampRow(
  id: string = newId(),
  created = new Date().toISOString(),
) {
  return { id, created, updated: new Date().toISOString() }
}
export function preferences(): Row<'settings'> {
  return {
    ...stampRow('preferences'),
    id: 'preferences',
    name: '',
    zone: 'Asia/Kolkata',
    theme: 'Dark',
    animation: true,
  }
}
export class WinterDB extends Dexie {
  constructor(demo = false) {
    super(demo ? 'WinterArcDemo' : 'WinterArc')
    const tables = {
      arcs: 'id,start',
      books: 'id,arcId',
      chapters: 'id,arcId,bookId',
      reading: 'id,arcId,date,bookId',
      dsa: 'id,arcId,date',
      media: 'id,arcId',
      watch: 'id,arcId,date,mediaId',
      weight: 'id,arcId,date',
      journal: 'id,arcId,date',
      activities: 'id,arcId,date',
      settings: 'id',
      achievements: 'id,arcId',
    }
    this.version(1).stores(tables)
    this.version(2).stores({
      ...tables,
      reading: 'id,arcId,date,bookId,[arcId+date]',
      watch: 'id,arcId,date,mediaId,[arcId+date]',
    })
    this.version(3).stores({
      memories: 'id,arcId,&[arcId+date]',
      pictures: 'id',
      domains: 'id,arcId',
      skills: 'id,arcId,domainId',
      learning: 'id,arcId,skillId',
      letters: 'id,arcId',
      village: 'id,arcId,&[arcId+milestone]',
    })
  }
  get pictures(): Table<Picture, string> {
    return this.table('pictures')
  }
  rows<K extends Key>(key: K): Table<Row<K>, string> {
    return this.table(key)
  }
  async snapshot(): Promise<Data> {
    return this.transaction(
      'r',
      this.tables,
      async () =>
        Object.fromEntries(
          await Promise.all(
            keys.map(async (k) => [k, await this.rows(k).toArray()]),
          ),
        ) as Data,
    )
  }
}
export function localDay(zone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('-')
}
export function shift(day: string, n: number) {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const distance = (first: string, last: string) =>
  Math.round((Date.parse(last) - Date.parse(first)) / 86400000)
export const pageCount = (from: number, to: number) => Math.max(0, to - from)
export const formatDay = (
  day: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) =>
  new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(
    new Date(day + 'T12:00:00Z'),
  )
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
export function scope(data: Data, arcId: string): Data {
  return {
    ...data,
    ...Object.fromEntries(
      keys
        .filter((k) => k !== 'arcs' && k !== 'settings')
        .map((k) => [
          k,
          data[k].filter((row) => 'arcId' in row && row.arcId === arcId),
        ]),
    ),
  }
}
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
export const problemKey = (r: Row<'dsa'>) =>
  [r.platform?.trim().toLowerCase(), r.title?.trim().toLowerCase()].join(':')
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
