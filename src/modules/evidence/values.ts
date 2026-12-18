import type { Table } from 'dexie'
import type { Row, WinterDB } from '../../core/database'
import { localDay } from '../../core/date-label'
import { historicalBounds } from '../../core/life-schema'
import type { Range } from '../calendar/dates'
import { inside } from '../press/connected'

/**
 * Calculators for figures Atlas Press does not report. Each returns the records it counted, so a
 * count and the evidence behind it are always the same list.
 */
export type Contribution = {
  table: string
  id: string
  date?: string
  /** The measurement this record contributes, for totals. */
  amount?: number
  /** The record belongs to the activity but holds no measurement. */
  missing?: boolean
}
export const between = <T extends 'reading' | 'watch' | 'attempts' | 'learning' | 'vitalityEntries' | 'weight' | 'journal' | 'activities' | 'interviews' | 'hobbySessions' | 'skillReviews' | 'skillEvidence' | 'dsa' | 'memories'>(db: WinterDB, table: T, range: Range): Promise<Row<T>[]> =>
  db.rows(table).where('date').between(range.from, range.to, true, true).toArray()
/** Rows whose instant in `index` falls on a workspace day inside the period. */
export async function onLocalDays<T extends { id: string }>(table: Pick<Table<T, string>, 'where'>, index: keyof T & string, range: Range, zone: string) {
  const edge = (day: string, days: number) => (day < '0002-01-01' || day > '9999-12-30' ? day : new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10))
  const rows = await table.where(index).between(edge(range.from, -1), edge(range.to, 1) + '\uffff', true, true).toArray()
  return rows.flatMap((row) => {
    const day = localDay(zone, new Date(String(row[index])))
    return day >= range.from && day <= range.to ? [{ row, day }] : []
  })
}
const hiddenKinds = async (db: WinterDB) => new Set<string>((await db.rows('settings').get('preferences'))?.vitalityHidden ?? [])

/** Recorded health values. Kinds the owner hid in Vitality are not read into evidence at all. */
export async function health(db: WinterDB, range: Range) {
  const hidden = await hiddenKinds(db)
  const kind = (k: string) => (hidden.has(k) ? [] : db.rows('vitalityEntries').where('[kind+date]').between([k, range.from], [k, range.to], true, true).toArray())
  const [sleep, water, weight] = await Promise.all([kind('sleep'), kind('water'), hidden.has('weight') ? [] : between(db, 'weight', range)])
  const nights = sleep.flatMap((r) => (r.kind === 'sleep' && !r.nap ? [{ table: 'vitalityEntries', id: r.id, date: r.date, amount: (Date.parse(r.end) - Date.parse(r.start)) / 3600000 }] : []))
  return {
    nights,
    water: water.flatMap((r) => (r.kind === 'water' ? [{ table: 'vitalityEntries', id: r.id, date: r.date, amount: r.ml }] : [])),
    // The last entry wins when a day holds several weights.
    weights: weight.sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')) || a.updated.localeCompare(b.updated)).map((r): Contribution => ({ table: 'weight', id: r.id, date: r.date, amount: r.kg })),
  }
}
export const arcs = async (db: WinterDB, range: Range): Promise<Contribution[]> => (await between(db, 'activities', range)).map((r) => ({ table: 'activities', id: r.id, date: r.date }))
export const interviews = async (db: WinterDB, range: Range): Promise<Contribution[]> => (await between(db, 'interviews', range)).map((r) => ({ table: 'interviews', id: r.id, date: r.date }))
export async function creative(db: WinterDB, range: Range) {
  const [hobbies, projects, experiments] = await Promise.all([db.rows('hobbies').toArray(), db.rows('creativeProjects').toArray(), db.rows('experiments').toArray()])
  const milestones = ([['hobbies', hobbies], ['creativeProjects', projects], ['experiments', experiments]] as const).flatMap(([table, rows]) =>
    rows.flatMap((r) => r.entries.filter((e) => e.kind === 'Milestone' && inside(e.date, range)).map((e): Contribution => ({ table, id: r.id, date: e.date }))))
  return { milestones, completed: projects.filter((r) => r.status === 'Completed' && inside(r.end, range)).map((r): Contribution => ({ table: 'creativeProjects', id: r.id, date: r.end })) }
}
export async function travel(db: WinterDB, range: Range) {
  // `days` indexes only completed, unarchived journeys, so plans can never be counted.
  const trips = await db.rows('journeys').where('days').between(range.from, range.to, true, true).distinct().toArray()
  const places = new Map<string, Contribution>()
  for (const j of trips) for (const s of j.stops) if (s.date.length === 10 && inside(s.date, range) && !places.has(s.placeId)) places.set(s.placeId, { table: 'places', id: s.placeId, date: s.date })
  return {
    journeys: trips.map((j): Contribution => ({ table: 'journeys', id: j.id, date: j.days.find((d) => inside(d, range)) })),
    days: [...new Map(trips.flatMap((j) => j.days.filter((d) => inside(d, range)).map((d) => [d, { table: 'journeys', id: j.id, date: d } as Contribution]))).values()],
    places: [...places.values()],
  }
}
/** Career counts read dates and states only, never employers, outcomes or applications. */
export async function career(db: WinterDB, range: Range) {
  const [achievements, credentials, projects] = await Promise.all([
    db.rows('careerAchievements').where('date').between(range.from.slice(0, 4), range.to, true, true).toArray(),
    db.rows('careerCredentials').where('issued').between(range.from.slice(0, 4), range.to, true, true).toArray(),
    db.rows('careerProjects').where('status').equals('Completed').toArray(),
  ])
  return {
    achievements: achievements.filter((r) => !r.draft && !r.archived && inside(r.date, range)).map((r): Contribution => ({ table: 'careerAchievements', id: r.id, date: r.date })),
    credentials: credentials.filter((r) => !r.archived && !['Planned', 'In progress'].includes(r.status) && inside(r.issued, range)).map((r): Contribution => ({ table: 'careerCredentials', id: r.id, date: r.issued })),
    projects: projects.filter((r) => !r.archived && inside(r.end, range)).map((r): Contribution => ({ table: 'careerProjects', id: r.id, date: r.end })),
  }
}
export const editions = async (db: WinterDB, range: Range, zone: string): Promise<Contribution[]> =>
  (await onLocalDays(db.rows('pressEditions'), 'published', range, zone)).map(({ row, day }) => ({ table: 'pressEditions', id: row.id, date: day }))
export const calendar = async (db: WinterDB, range: Range): Promise<Contribution[]> =>
  (await db.rows('calendarEvents').where('completed').between(range.from, range.to, true, true).filter((r) => r.status === 'Completed').toArray()).map((r) => ({ table: 'calendarEvents', id: r.id, date: r.completed }))

/** The first day any selected world has a dated record: where a lifetime report begins. */
export async function earliest(db: WinterDB, worlds: readonly string[]) {
  const first: [string, string, string][] = [
    ['Library', 'reading', 'date'], ['Library', 'books', 'completed'], ['Cinema', 'watch', 'date'], ['Memory Lane', 'memories', 'date'], ['Workshop', 'attempts', 'date'], ['Workshop', 'dsa', 'date'],
    ['Skills', 'learning', 'date'], ['Arcs', 'arcs', 'start'], ['Arcs', 'activities', 'date'], ['Journal', 'journal', 'date'], ['Life in Chapters', 'lifeEntries', 'beginDay'], ['Explorer', 'journeys', 'days'],
    ['Playground', 'hobbySessions', 'date'], ['Before 30', 'dreams', 'completed'], ['MoneyOS', 'moneyTransactions', 'date'], ['Atlas Press', 'pressEditions', 'published'], ['Second Brain', 'brainEntries', 'created'],
    ['Inner Circle', 'circleMoments', 'start'], ['Career', 'careerAchievements', 'date'], ['Life Admin', 'adminService', 'date'], ['Personal calendar', 'calendarEvents', 'completed'], ['Time Capsule', 'interviews', 'date'],
  ]
  const found = await Promise.all(first.filter(([world]) => worlds.includes(world)).map(async ([, table, index]) => {
    const key = (await db.table(table).where(index).above('').limit(1).keys())[0]
    return typeof key === 'string' && key.length >= 4 ? historicalBounds(key.slice(0, 10)).from : undefined
  }))
  const workouts = worlds.includes('Vitality') ? await Promise.all(['workout', 'sport'].map((k) => db.rows('vitalityEntries').where('[kind+date]').between([k, ''], [k, '\uffff']).first())) : []
  return [...found, ...workouts.map((r) => r?.date)].filter((d): d is string => !!d).sort()[0]
}
