import { newId, stampRow } from '../../../core/identity'
import { saveJourney, savePlace, type Journey, type Place } from '../../explorer/repository'
import { historicalLabel } from '../../life/repository'
import { fold, line, stamp, str, type HandlerSet } from '../kernel'

const tables = ['journeys', 'places', 'memories', 'arcs', 'dreams', 'lifeEntries', 'brainEntries'] as const
const placeHref = (id: string) => '/atlas/explorer/place/' + encodeURIComponent(id)

export const handlers: HandlerSet = {
  'explorer.place.add': {
    tables,
    async plan(db, { id, values: v }) {
      // No coordinates: Explorer never guesses where a place is.
      const row: Place = { ...stampRow(id), title: str(v.title)!, category: str(v.category)!, city: str(v.city), region: str(v.region), country: str(v.country), status: v.status as Place['status'], motivation: str(v.motivation), tags: [], favorite: false, local: false, home: false, archived: false }
      const same = await db.rows('places').where('title').equalsIgnoreCase(row.title).filter((p) => !row.city || !p.city || fold(p.city) === fold(row.city)).limit(3).toArray()
      return {
        lines: [...line('Place', row.title), ...line('Category', row.category), ...line('Where', [row.city, row.region, row.country].filter(Boolean).join(', ') || 'Not given'), ...line('Status', row.status), ...line('Why', row.motivation)],
        duplicates: same.map((p) => ({ title: p.title + (p.city ? ' · ' + p.city : ''), href: placeHref(p.id) })),
        observed: [], write: (db) => savePlace(db, row),
      }
    },
    dependants: async (db, r) => ((await db.rows('journeys').filter((j) => j.stops.some((s) => s.placeId === r.id)).count()) ? 'A journey now stops at this place.' : undefined),
    undo: async (db, r) => { await db.rows('places').delete(r.id) },
  },
  'explorer.visit.create': {
    tables,
    async plan(db, { id, values: v }) {
      const place = await db.rows('places').get(String(v.placeId))
      if (!place) return { lines: [], blocked: 'Choose a saved place.', observed: ['missing'], write: async () => {} }
      const day = String(v.date)
      const row = { ...stampRow(id), title: str(v.title) ?? 'Visit to ' + place.title, archived: false, start: day, end: day, status: 'Completed' as const, stops: [{ id: newId(), placeId: place.id, date: day, journal: str(v.journal) }] } as Journey
      const same = await db.rows('journeys').where('days').equals(day).filter((j) => j.stops.some((s) => s.placeId === place.id)).count()
      return {
        lines: [...line('Journey', row.title), ...line('Place', place.title), ...line('Date', day), ...line('Notes', str(v.journal)), ...line('Place status', place.status === 'Wishlist' ? 'Stays on the wishlist until you mark it visited in Explorer' : place.status, { provenance: 'resolved' })],
        date: day,
        notices: same ? ['A visit to this place is already recorded that day. This one is added as well.'] : [],
        observed: ['place:' + stamp(place)], write: (db) => saveJourney(db, row),
      }
    },
    undo: async (db, r) => { await db.rows('journeys').delete(r.id) },
  },
  'explorer.journey.plan': {
    tables,
    async plan(db, { id, values: v }) {
      const place = await db.rows('places').get(String(v.placeId))
      if (!place) return { lines: [], blocked: 'Choose a saved place.', observed: ['missing'], write: async () => {} }
      const when = String(v.start)
      const row = { ...stampRow(id), title: str(v.title)!, archived: false, start: when, end: when, status: 'Planned' as const, itinerary: str(v.itinerary), stops: [{ id: newId(), placeId: place.id, date: when }] } as Journey
      return {
        lines: [...line('Journey', row.title), ...line('First destination', place.title), ...line('When', historicalLabel(when)), ...line('Status', 'Planned: not counted as travel', { provenance: 'default' }), ...line('Ideas', row.itinerary)],
        observed: ['place:' + stamp(place)], write: (db) => saveJourney(db, row),
      }
    },
    undo: async (db, r) => { await db.rows('journeys').delete(r.id) },
  },
}
