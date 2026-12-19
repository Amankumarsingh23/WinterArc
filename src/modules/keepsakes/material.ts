import type { Row, WinterDB } from '../../core/database'
import type { Composition, Leaf } from '../../core/keepsake-schema'
import { matchesSearch } from '../../core/search'
import { fullDate } from '../calendar/dates'
import { project } from '../calendar/projection'
import type { Privacy } from '../calendar/semantics'
import { summarize } from '../calendar/summary'
import { metricById } from '../evidence/catalogue'
import { isMilestone } from '../evidence/packet'
import { allowedWorlds, defaultWorlds } from '../evidence/scopes'
import { excerptChoices, readExcerpt, type Draft as Excerpt } from '../evidence/selection'
import { earliest } from '../evidence/values'
import { resurfacing, type Photo } from '../memories/repository'

/**
 * What a keepsake may be made from. Every fact comes from a contract that already exists: events from the Day
 * Machine's projection, figures from its daily summary, excerpts from the Evidence Layer and photographs from
 * Memory Lane's own visibility rules. This file decides what is offered and what is ticked first, nothing else.
 */
export type ItemChoice = Leaf['items'][number] & { privacy: Privacy; suggested: boolean }
export type FigureChoice = Leaf['figures'][number] & { privacy: Privacy; suggested: boolean }
export type PhotoChoice = Leaf['photos'][number] & { suggested: boolean; people: boolean; place: string }
export type Material = {
  date: string
  future: boolean
  items: ItemChoice[]
  figures: FigureChoice[]
  /** Activities that were recorded without this measurement. */
  unmeasured: string[]
  photos: PhotoChoice[]
}
/** Money is never read, and health measurements are refused by the projection itself. */
const worlds = allowedWorlds({ scope: 'local' })
/** Ticked at first: ordinary records only. Life stories, journeys, dreams and everything personal are offered, not assumed. */
const first: readonly string[] = [...defaultWorlds.shareable, 'Arcs']
const figureOrder = ['pages', 'solves', 'study', 'activity-time', 'screenings', 'reading-time', 'watch-time', 'photos']

export async function photoChoices(db: WinterDB, rows: Photo[]): Promise<PhotoChoice[]> {
  const open = await resurfacing(db, rows)
  const shared = new Set((await db.rows('circleShared').where('[table+target]').anyOf(open.map((r) => ['memories', r.id])).toArray()).map((s) => s.target))
  return open
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || Number(!!b.caption.trim()) - Number(!!a.caption.trim()) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((r) => ({ id: r.id, date: r.date, caption: r.caption.trim(), print: '', bytes: r.bytes, suggested: false, people: shared.has(r.id), place: r.location.trim() }))
}

const events = async (db: WinterDB, date: string, zone: string) =>
  // The evidence rules leave out health values, applications, sealed letters and anything naming a private person.
  (await project({ db, range: { from: date, to: date }, zone, scope: 'explore', worlds, evidence: { health: false } }))
    .filter((e) => e.occurrence === 'actual' && e.privacy !== 'sensitive' && e.precision === 'day' && e.source.table !== 'memories')

export async function readMaterial(db: WinterDB, zone: string, date: string, today: string): Promise<Material> {
  const none = { date, items: [], figures: [], unmeasured: [], photos: [] }
  if (!fullDate(date)) return { ...none, future: false }
  // A day that has not come holds plans only, and a plan is not something that happened.
  if (date > today) return { ...none, future: true }
  const [found, summary, rows] = await Promise.all([
    events(db, date, zone),
    summarize(db, { from: date, to: date }, zone),
    db.rows('memories').where('date').equals(date).toArray(),
  ])
  const seen = new Set<string>()
  const ticked = new Set(found.filter((e) => e.privacy === 'standard' && e.detail && first.includes(e.world))
    .sort((a, b) => Number(isMilestone(b.category)) - Number(isMilestone(a.category)))
    .filter((e) => { const text = e.category + e.detail; return seen.has(text) ? false : !!seen.add(text) })
    .slice(0, 4).map((e) => e.key))
  const items = found.map((e): ItemChoice => ({ key: e.key, table: e.source.table, id: e.source.id, world: e.world, kind: e.category, text: e.detail, privacy: e.privacy, suggested: ticked.has(e.key) }))
    .sort((a, b) => Number(isMilestone(b.kind)) - Number(isMilestone(a.kind)))
  const known = summary.figures.map((f) => ({ ...f, about: metricById(f.definition.split('@')[0]) }))
  const some = new Set(known.filter((f) => f.value !== null && f.about?.privacy === 'standard' && figureOrder.includes(f.key))
    .sort((a, b) => figureOrder.indexOf(a.key) - figureOrder.indexOf(b.key)).slice(0, 3).map((f) => f.definition))
  const photos = await photoChoices(db, rows)
  // One photograph is enough to begin with, and never one that is connected to somebody.
  const cover = photos.find((p) => !p.people)
  return {
    date, future: false, items,
    figures: known.flatMap((f): FigureChoice[] => (f.value === null || !f.about || f.about.privacy === 'sensitive' ? [] : [{ metric: f.definition, label: f.label, value: f.value, privacy: f.about.privacy, suggested: some.has(f.definition) }])),
    unmeasured: known.filter((f) => f.value === null).map((f) => f.label),
    photos: photos.map((p) => ({ ...p, suggested: p === cover })),
  }
}

const unique = (list: string[]) => [...new Set(list.map((x) => x.trim()).filter(Boolean))]
async function stopNames(db: WinterDB, trips: Row<'journeys'>[], date?: string) {
  const ids = trips.flatMap((j) => j.stops.filter((s) => !date || s.date === date).map((s) => s.placeId))
  // Home is never offered.
  return (await db.rows('places').bulkGet([...new Set(ids)])).flatMap((p) => (p && !p.home && !p.archived ? [p.title] : []))
}
/** Places the owner recorded for this day: on a photograph, or as a stop of a completed journey. Never worked out. */
export async function placesOn(db: WinterDB, date: string, photos: PhotoChoice[]) {
  const trips = fullDate(date) ? (await db.rows('journeys').where('days').equals(date).toArray()).filter((j) => j.status === 'Completed' && !j.archived) : []
  return unique([...photos.map((p) => p.place), ...(await stopNames(db, trips, date))])
}

/** The day's facts in a form a title can state. */
export function titlesFor(m: Material): string[] {
  const named = (kind: string, words: string) => m.items.filter((i) => i.kind === kind && i.text).map((i) => words + i.text)
  return [...named('Book completed', 'The day I finished '), ...named('Title completed', 'The day I finished '), ...named('Arc started', 'The first day of '), ...named('Arc milestone', '')].map((t) => t.slice(0, 240)).slice(0, 4)
}

export type Quote = Excerpt & { private: boolean }
const asQuote = (x: Excerpt): Quote => ({ ...x, private: ['Journal', 'Life in Chapters', 'Second Brain'].includes(x.world) })
export async function quotesOn(db: WinterDB, zone: string, date: string): Promise<Quote[]> {
  const range = { from: date, to: date }
  const found = await excerptChoices(db, range, zone, 'local', ['Library', 'Cinema', 'Second Brain', 'Journal', 'Life in Chapters'])
  return (await Promise.all(found.map((c) => readExcerpt(db, c.pick, range, zone, 'local')))).flatMap((x) => (x ? [asQuote(x)] : []))
}
const anyTime = { from: '1000-01-01', to: '9999-12-31' }
export const quoteAt = (db: WinterDB, ref: { table: string; id: string }, zone: string, scope: 'local' | 'shareable' = 'local') => readExcerpt(db, ref as never, anyTime, zone, scope)

/* Postcards from something other than a day. */
export type SourceType = Composition['source']['type']
export const sourceKinds: { type: SourceType; label: string; table?: string }[] = [
  { type: 'day', label: 'A day' }, { type: 'photograph', label: 'A photograph', table: 'memories' }, { type: 'journey', label: 'A journey', table: 'journeys' },
  { type: 'experience', label: 'A completed experience', table: 'dreams' }, { type: 'milestone', label: 'A milestone or story', table: 'lifeEntries' },
  { type: 'book', label: 'A book', table: 'books' }, { type: 'film', label: 'A film or series', table: 'media' },
  { type: 'arc', label: 'An arc', table: 'arcs' }, { type: 'chapter', label: 'A life chapter', table: 'lifeEntries' }, { type: 'custom', label: 'My own words' },
]
type Found = { id: string; title: string; date: string; through?: string }
type Read = Found & { places: string[]; photoIds: string[]; quotes: { table: string; id: string }[] }
/** Only things that happened: no plans, wishes, hidden photographs or archived journeys. */
async function rowsFor(db: WinterDB, type: SourceType, id?: string): Promise<Read[]> {
  const read = async <T extends 'memories' | 'journeys' | 'dreams' | 'lifeEntries' | 'books' | 'media' | 'arcs'>(table: T): Promise<Row<T>[]> => {
    if (!id) return db.rows(table).toArray()
    const row = await db.rows(table).get(id)
    return row ? [row] : []
  }
  switch (type) {
    case 'photograph':
      return (await resurfacing(db, await read('memories'))).map((r) => ({ id: r.id, title: r.caption.trim(), date: r.date, places: [r.location], photoIds: [r.id], quotes: [] }))
    case 'journey':
      return Promise.all((await read('journeys')).filter((r) => r.status === 'Completed' && !r.archived).map(async (r) => ({
        id: r.id, title: r.title, date: r.start ?? '', through: r.end && r.end !== r.start ? r.end : undefined, places: id ? await stopNames(db, [r]) : [],
        photoIds: [...(r.photoIds ?? []), ...r.stops.flatMap((s) => s.photoIds ?? [])], quotes: [],
      })))
    case 'experience':
      return (await read('dreams')).filter((r) => r.status === 'Fulfilled')
        .map((r) => ({ id: r.id, title: r.title, date: r.completed ?? '', places: [], photoIds: r.refs.filter((x) => x.table === 'memories').map((x) => x.id), quotes: [] }))
    case 'milestone':
    case 'chapter':
      return (await read('lifeEntries')).filter((r) => (type === 'chapter') === (r.kind === 'Chapter'))
        .map((r) => ({
          id: r.id, title: r.title, date: r.start ?? '', through: type === 'chapter' && r.end && r.end !== r.start ? r.end : undefined, places: [r.location ?? ''],
          photoIds: [...(r.cover ? [r.cover] : []), ...r.refs.filter((x) => x.table === 'memories').map((x) => x.id)], quotes: r.body.trim() ? [{ table: 'lifeEntries', id: r.id }] : [],
        }))
    case 'book':
      return Promise.all((await read('books')).filter((r) => r.status !== 'Planned').map(async (r) => ({
        id: r.id, title: r.title, date: r.completed ?? '', places: [], photoIds: [],
        quotes: id ? (await db.rows('commonplace').where('bookId').equals(id).limit(40).primaryKeys()).map((key) => ({ table: 'commonplace', id: String(key) })) : [],
      })))
    case 'film':
      return (await read('media')).filter((r) => r.status !== 'Watchlist')
        .map((r) => ({ id: r.id, title: r.title, date: r.completed ?? '', places: [], photoIds: [], quotes: [{ table: 'media', id: r.id }] }))
    case 'arc':
      return (await read('arcs')).map((r) => ({ id: r.id, title: r.name, date: r.start, through: r.end, places: [], photoIds: r.closing?.photoId ? [r.closing.photoId] : [], quotes: [] }))
    default:
      return []
  }
}
export async function findSources(db: WinterDB, type: SourceType, query: string, limit = 30): Promise<Found[]> {
  return (await rowsFor(db, type)).filter((r) => matchesSearch(query, [r.title, r.date])).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)).slice(0, limit)
    .map(({ id, title, date, through }) => ({ id, title: title || 'Photograph', date, through }))
}
export type SourceMaterial = Found & { places: string[]; photos: PhotoChoice[]; quotes: Quote[] }
/** One chosen source, or nothing when it is missing, planned, hidden or archived. */
export async function readSource(db: WinterDB, zone: string, source: Composition['source']): Promise<SourceMaterial | undefined> {
  if (!source.id) return undefined
  const row = (await rowsFor(db, source.type, source.id))[0]
  if (!row) return undefined
  const order = new Map([...new Set(row.photoIds)].map((x, i) => [x, i]))
  const photos = (await photoChoices(db, (await db.rows('memories').bulkGet([...order.keys()])).flatMap((p) => (p ? [p] : [])))).sort((a, b) => order.get(a.id)! - order.get(b.id)!)
  const quotes = (await Promise.all(row.quotes.map((q) => quoteAt(db, q, zone)))).flatMap((x) => (x ? [asQuote(x)] : []))
  return { id: row.id, title: row.title, date: row.date, through: row.through, places: unique([...row.places, ...photos.map((p) => p.place)]), photos, quotes }
}
/** Any visible photograph, for a card whose source has none. */
export async function findPhotos(db: WinterDB, query: string, limit = 24) {
  const rows = await db.rows('memories').orderBy('date').reverse().filter((r) => matchesSearch(query, [r.caption, r.date, ...r.tags])).limit(limit * 2).toArray()
  return (await photoChoices(db, rows)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit)
}

/* The same date in other years, and a day to come back to. */
export type SameDay = { date: string; items: ItemChoice[]; photos: PhotoChoice[] }
export type Years = { days: SameDay[]; quiet: string[]; absent: string[] }
/**
 * This calendar date in every year Atlas has records for. Years without eligible records are named, not left
 * out. 29 February exists only in leap years, and no other date stands in for it.
 */
export async function sameDate(db: WinterDB, zone: string, date: string, today: string): Promise<Years> {
  const from = Number(((await earliest(db, worlds)) || date).slice(0, 4)), to = Number(today.slice(0, 4))
  const out: Years = { days: [], quiet: [], absent: [] }
  const years = Array.from({ length: Math.max(0, Math.min(120, to - from + 1)) }, (_, i) => String(to - i).padStart(4, '0'))
  const dates = years.flatMap((y) => {
    const d = y + date.slice(4)
    if (!fullDate(d)) { out.absent.push(y); return [] }
    return d <= today ? [d] : []
  })
  const read = async (d: string): Promise<SameDay> => {
    const [found, rows] = await Promise.all([events(db, d, zone), db.rows('memories').where('date').equals(d).toArray()])
    return { date: d, photos: await photoChoices(db, rows), items: found.map((e) => ({ key: e.key, table: e.source.table, id: e.source.id, world: e.world, kind: e.category, text: e.detail, privacy: e.privacy, suggested: false })) }
  }
  for (let i = 0; i < dates.length; i += 6)
    for (const day of await Promise.all(dates.slice(i, i + 6).map(read)))
      if (day.items.length || day.photos.length) out.days.push(day)
      else out.quiet.push(day.date.slice(0, 4))
  return out
}

/**
 * A past day with something recorded, chosen at random. It uses the rules of On This Day and Take me back: no
 * journal, people, work, money, health, hidden or excluded records, and none of the worlds the owner switched
 * off. Only the date and the names of the worlds are returned, so nothing is shown before it is opened.
 */
export async function rediscover(db: WinterDB, zone: string, today: string, except = '', random = Math.random): Promise<{ date: string; worlds: string[] } | undefined> {
  const from = Number(((await earliest(db, worlds)) || today).slice(0, 4)), to = Number(today.slice(0, 4))
  // Every year gets the same chance, so a busy recent year does not hide the quiet early ones.
  const years = Array.from({ length: Math.max(1, to - from + 1) }, (_, i) => String(from + i).padStart(4, '0'))
  while (years.length) {
    const [year] = years.splice(Math.floor(random() * years.length), 1)
    const end = year + '-12-31'
    const found = (await project({ db, zone, resurfacing: true, range: { from: year + '-01-01', to: end < today ? end : today } }))
      .filter((e) => e.occurrence === 'actual' && e.precision === 'day' && e.date < today && e.date !== except)
    const days = [...new Set(found.map((e) => e.date))]
    if (!days.length) continue
    const date = days[Math.floor(random() * days.length)]
    return { date, worlds: [...new Set(found.filter((e) => e.date === date).map((e) => e.world))] }
  }
  return undefined
}

/** Everything the Studio can offer for one composition. */
export type Offer = { materials: Material[]; photos: PhotoChoice[]; quotes: Quote[]; places: string[]; titles: string[]; source?: Found; missing: boolean }
export async function readOffer(db: WinterDB, zone: string, today: string, kind: Composition['kind'], source: Composition['source'], dates: string[]): Promise<Offer> {
  if (kind === 'Postcard' && source.type !== 'day') {
    const found = await readSource(db, zone, source)
    return { materials: [], photos: found?.photos ?? [], quotes: found?.quotes ?? [], places: found?.places ?? [], titles: found?.title ? [found.title] : [], source: found, missing: !!source.id && !found }
  }
  const materials = await Promise.all(dates.map((d) => readMaterial(db, zone, d, today)))
  const photos = materials.flatMap((m) => m.photos)
  const past = dates.filter((d) => fullDate(d) && d <= today)
  const quotes = (await Promise.all(past.map((d) => quotesOn(db, zone, d)))).flat()
  return { materials, photos, quotes, places: kind === 'Postcard' && past.length ? await placesOn(db, past[0], photos) : [], titles: kind === 'Then & Now' ? [] : titlesFor(materials[0]), missing: false }
}
