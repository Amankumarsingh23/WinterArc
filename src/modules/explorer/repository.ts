import { schemas, type Row, type WinterDB } from '../../core/database'
import { actualDays, journey } from '../../core/travel-schema'
import type { z } from 'zod'
export type Place = Row<'places'>
export type Journey = Row<'journeys'>
export type Stop = Journey['stops'][number]
export const root = '/atlas/explorer'
export const links = {
  arcId: 'arcs',
  dreamId: 'dreams',
  lifeId: 'lifeEntries',
  brainId: 'brainEntries',
} as const
export async function savePlace(db: WinterDB, input: Place) {
  const row = schemas.places.parse(input)
  await persist(db, 'places', row)
}
export async function saveJourney(
  db: WinterDB,
  input: z.infer<typeof journey>,
) {
  const draft = journey.parse(input)
  const row = schemas.journeys.parse({ ...draft, days: actualDays(draft) })
  await persist(db, 'journeys', row)
}
async function persist(
  db: WinterDB,
  table: 'places' | 'journeys',
  row: Place | Journey,
) {
  await db.transaction(
    'rw',
    ['journeys', 'places', 'memories', ...Object.values(links)],
    async () => {
      const prior = await db.rows(table).get(row.id)
      for (const [field, key] of Object.entries(links)) {
        const col = field as keyof typeof links
        const id = row[col]
        if (id && id !== prior?.[col] && !(await db.rows(key).get(id)))
          throw Error('Missing reference in ' + key)
      }
      const ids = (r: Place | Journey) => [
        ...(r.photoIds ?? []),
        ...('stops' in r ? r.stops.flatMap((s) => s.photoIds ?? []) : []),
      ]
      const old = new Set(prior ? ids(prior) : [])
      if (
        (
          await db
            .rows('memories')
            .bulkGet(ids(row).filter((id) => !old.has(id)))
        ).some((r) => !r)
      )
        throw Error('Photograph unavailable.')
      if (
        'stops' in row &&
        (await db.rows('places').bulkGet(row.stops.map((s) => s.placeId))).some(
          (p) => !p,
        )
      )
        throw Error('Choose a saved destination for every stop.')
      await db.rows(table).put(row)
    },
  )
}
export function travelIndex(places: Place[], journeys: Journey[]) {
  const byId = new Map(places.map((p) => [p.id, p]))
  const trips = journeys
    .filter((j) => !j.archived && j.status === 'Completed')
    .sort((a, b) => b.start.localeCompare(a.start))
  const visits = trips
    .flatMap((trip) =>
      trip.stops.map((stop) => ({
        trip,
        stop,
        place: byId.get(stop.placeId)!,
      })),
    )
    .sort((a, b) => b.stop.date.localeCompare(a.stop.date))
  const visited = new Set(visits.map((v) => v.stop.placeId))
  return { byId, trips, visits, visited }
}
