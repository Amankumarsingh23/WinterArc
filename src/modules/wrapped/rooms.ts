import type { WinterDB } from '../../core/database'
import { distance, shift } from '../../core/dates'
import type { Event } from '../calendar/projection'
import type { World } from '../evidence/catalogue'
import { between, creative, travel } from '../evidence/values'
import type { Span } from './period'

/**
 * The records behind the pictures. Each list follows the rule of the figure it stands next to: the spines are the
 * books in "Books completed", the stubs the titles in "Unique screened titles", and so on. `wrapped.test.ts` checks
 * every pair. Nothing here is added up into a new figure.
 */
export type Item = { key: string; title: string; href?: string }
export type Book = Item & { author: string; pages?: number; date: string; rating?: number }
export type Star = Item & { domain: string; sessions: number; /** Keys of other stars that a recorded relation joins to this one. */ joined: string[] }
export type Film = Item & { kind: string; date: string; screenings: number; completed: boolean; favourite: boolean; rating?: number }
export type Work = Item & { category: string; date: string }
export type Visit = Item & { date: string; where: string; latitude?: number; longitude?: number }
export type Movement = Item & { date: string; kind: 'Workout' | 'Sport'; minutes?: number }
export type Cloth = { unit: 'week' | 'year'; threads: { name: string; counts: number[] }[]; starts: string[] }
export type Rooms = { books: Book[]; stars: Star[]; films: Film[]; works: Work[]; cloth: Cloth; visits: Visit[]; movements: Movement[] }

const gone = 'A record that is no longer here'
const byDate = (a: { date: string; key: string }, b: { date: string; key: string }) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key)
export const noRooms = (): Rooms => ({ books: [], stars: [], films: [], works: [], cloth: { unit: 'week', threads: [], starts: [] }, visits: [], movements: [] })

/** What is woven: the practice that has a session or a working day of its own. */
const crafts: [string, (e: Event) => boolean][] = [
  ['Hobby sessions', (e) => e.source.table === 'hobbySessions'],
  ['Days on projects and experiments', (e) => e.source.table === 'creativeProjects' || e.source.table === 'experiments'],
  ['Attempts at coding problems', (e) => e.source.table === 'attempts'],
]
/** How many records of each craft fall in each week from the first day, or in each year of a long period. */
export function weave(span: Pick<Span, 'from' | 'to' | 'days'>, events: readonly Event[]): Cloth {
  const unit = span.days > 750 ? 'year' : 'week', first = Number(span.from.slice(0, 4))
  const size = unit === 'week' ? Math.ceil(span.days / 7) : Number(span.to.slice(0, 4)) - first + 1
  const starts = Array.from({ length: size }, (_, i) => (unit === 'week' ? shift(span.from, i * 7) : i ? String(first + i) + '-01-01' : span.from))
  const column = (date: string) => (unit === 'week' ? Math.floor(distance(span.from, date) / 7) : Number(date.slice(0, 4)) - first)
  const threads = crafts.flatMap(([name, mine]) => {
    const own = events.filter((e) => e.precision === 'day' && mine(e))
    if (!own.length) return []
    const counts = starts.map(() => 0)
    for (const e of own) counts[column(e.date)]++
    return [{ name, counts }]
  })
  return { unit, threads, starts }
}

export async function readRooms(db: WinterDB, span: Span, worlds: readonly World[], events: readonly Event[]): Promise<Rooms> {
  const range = { from: span.from, to: span.through! }, has = (w: World) => worlds.includes(w)
  const [books, sessions, watched, made, trips, moved, prefs] = await Promise.all([
    has('Library') ? db.rows('books').where('completed').between(range.from, range.to, true, true).toArray() : [],
    has('Skills') ? between(db, 'learning', range) : [],
    has('Cinema') ? between(db, 'watch', range) : [],
    has('Playground') ? creative(db, range) : undefined,
    has('Explorer') ? travel(db, range) : undefined,
    has('Vitality') ? between(db, 'vitalityEntries', range) : [],
    db.rows('settings').get('preferences'),
  ])
  const hidden = new Set<string>(prefs?.vitalityHidden ?? [])

  const studied = new Map<string, number>()
  for (const s of sessions) if (s.kind === 'session') for (const id of new Set(s.conceptIds ?? [s.skillId])) studied.set(id, (studied.get(id) ?? 0) + 1)
  const screened = new Map<string, { date: string; screenings: number; completed: boolean }>()
  for (const w of watched) {
    const old = screened.get(w.mediaId)
    screened.set(w.mediaId, { date: old && old.date < w.date ? old.date : w.date, screenings: (old?.screenings ?? 0) + 1, completed: !!old?.completed || w.outcome === 'completed' })
  }
  const ids = [...studied.keys()], titles = [...screened.keys()], finished = made?.completed ?? [], places = trips?.places ?? []
  const [concepts, media, projects, seen] = await Promise.all([
    db.rows('skills').bulkGet(ids), db.rows('media').bulkGet(titles), db.rows('creativeProjects').bulkGet(finished.map((p) => p.id)), db.rows('places').bulkGet(places.map((p) => p.id)),
  ])
  const domains = new Map((await db.rows('domains').bulkGet([...new Set(concepts.flatMap((c) => (c ? [c.domainId] : [])))])).flatMap((d) => (d ? [[d.id, d.name] as const] : [])))
  // A relation counts in both directions, and only between two concepts that were both studied.
  const joins = new Map<string, Set<string>>()
  for (const c of concepts) if (c) for (const other of [c.parent, ...c.prerequisites, ...(c.related ?? [])])
    if (other && other !== c.id && studied.has(other)) { const [a, b] = [c.id, other].sort(); joins.set(a, (joins.get(a) ?? new Set()).add(b)) }

  return {
    books: books.map((b): Book => ({ key: 'books:' + b.id, title: b.title, href: '/atlas/library/book/' + encodeURIComponent(b.id), author: b.author, pages: b.total || undefined, date: b.completed!, rating: b.rating })).sort(byDate),
    stars: ids.map((id, i): Star => {
      const c = concepts[i]
      return { key: 'skills:' + id, title: c?.name ?? gone, href: c && '/atlas/skills/concepts/' + encodeURIComponent(id), domain: (c && domains.get(c.domainId)) ?? 'No domain', sessions: studied.get(id)!, joined: [...(joins.get(id) ?? [])].sort().map((k) => 'skills:' + k) }
    }).sort((a, b) => a.domain.localeCompare(b.domain) || b.sessions - a.sessions || a.title.localeCompare(b.title) || a.key.localeCompare(b.key)),
    films: titles.map((id, i): Film => {
      const m = media[i]
      return { key: 'media:' + id, title: m?.title ?? gone, href: m && '/atlas/cinema/title/' + encodeURIComponent(id), kind: m?.type ?? 'Title', favourite: !!m?.favorite, rating: m?.rating, ...screened.get(id)! }
    }).sort(byDate),
    works: finished.map((p, i): Work => ({ key: 'creativeProjects:' + p.id, title: projects[i]?.title ?? gone, href: '/atlas/playground/creativeProjects/' + encodeURIComponent(p.id), category: projects[i]?.category ?? '', date: p.date! })).sort(byDate),
    cloth: weave(span, events),
    visits: places.map((p, i): Visit => {
      const row = seen[i]
      // A home is a visit in the count, but its position is never drawn.
      return { key: 'places:' + p.id, title: row?.title ?? gone, href: '/atlas/explorer/place/' + encodeURIComponent(p.id), date: p.date!, where: [row?.region, row?.country].filter((x) => x && x !== row?.title).join(', '), ...(row && !row.home && row.latitude !== undefined && { latitude: row.latitude, longitude: row.longitude }) }
    }).sort(byDate),
    movements: moved.flatMap((m): Movement[] =>
      m.kind === 'workout' && !m.draft && !hidden.has('workout') ? [{ key: 'vitalityEntries:' + m.id, title: m.title, href: '/atlas/vitality', date: m.date, kind: 'Workout', minutes: m.minutes }]
        : m.kind === 'sport' && !hidden.has('sport') ? [{ key: 'vitalityEntries:' + m.id, title: m.title, href: '/atlas/vitality', date: m.date, kind: 'Sport', minutes: m.minutes }] : []).sort(byDate),
  }
}
