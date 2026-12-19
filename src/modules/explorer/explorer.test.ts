import 'fake-indexeddb/auto'
import { it, expect, afterEach } from 'vitest'
import { WinterDB } from '../../core/database'
import { stampRow } from '../../core/identity'
import { readBackup, makeBackup, restore } from '../../core/backup'
import { blank, save } from '../dreams/repository'
import { project } from '../calendar/projection'
import { collect } from '../press/reporting'
import { preview } from '../studio/engine'
import { commit, undo } from '../studio/journal'
import { encode, parse } from '../studio/formats'
import { saveJourney, savePlace, travelIndex, type Place } from './repository'
import type { Edition } from '../press/reporting'
import { publishableSources } from '../press/repository'
const date = '2025-03-09'
const place: Place = {
  ...stampRow('bay'),
  title: 'Private bay',
  category: 'Park',
  country: 'India',
  status: 'Wishlist',
  archived: false,
  local: true,
  home: true,
  tags: [],
  favorite: true,
  latitude: 20,
  longitude: 78,
  address: 'Private street',
}
const trip = {
  ...stampRow('trip'),
  title: 'Private writing',
  status: 'Completed' as const,
  start: date,
  end: '2025-03-12',
  archived: false,
  stops: [
    { id: 'a', placeId: 'bay', date },
    { id: 'b', placeId: 'bay', date: '2025-03-12' },
  ],
}
let db = new WinterDB(),
  demo = new WinterDB(true)
afterEach(async () => {
  await db.delete()
  await demo.delete()
  db = new WinterDB()
  demo = new WinterDB(true)
})
it('keeps wishlists, plans, revisits and historically uncertain dates distinct', async () => {
  await savePlace(db, place)
  await saveJourney(db, { ...trip, status: 'Planned' })
  const index = async () =>
    travelIndex([place], await db.rows('journeys').toArray())
  expect((await index()).visited.size).toBe(0)
  await saveJourney(db, trip)
  await saveJourney(db, {
    ...trip,
    id: 'old',
    start: '1998',
    end: '1998-08',
    stops: [{ id: 'old', placeId: 'bay', date: '1998-03' }],
  })
  expect((await index()).visits.length).toBe(3)
  expect((await index()).visited.size).toBe(1)
  const range = { from: '1997-01-01', to: '2025-04-30' }
  const events = await project({ db, range, zone: 'UTC', worlds: ['Explorer'] })
  expect(events.map((e) => e.date)).toEqual([date, trip.end])
  expect(
    await project({
      db,
      range,
      zone: 'UTC',
      worlds: ['Explorer'],
      resurfacing: true,
    }),
  ).toEqual([])
  const report = (await collect(db, { from: date, to: trip.end }, 'UTC')).find(
    (r) => r.id === 'travel',
  )
  expect(report?.metrics[0].value).toBe(2)
  const { sources, ...counted } = report!
  expect(JSON.stringify([events, counted])).not.toContain('Private')
  // The Editorial Studio may offer titles. Each is marked private, and none can be printed or shared until it is ticked.
  expect(sources.length).toBeGreaterThan(0)
  expect(sources.every((s) => s.sensitive)).toBe(true)
  for (const share of [true, false]) expect(publishableSources({ selections: [], format: 'Collector' } as unknown as Edition, report!, share)).toEqual([])
  await saveJourney(db, { ...trip, archived: true })
  expect(
    await project({ db, range, zone: 'UTC', worlds: ['Explorer'] }),
  ).toEqual([])
  await expect(
    saveJourney(db, { ...trip, stops: trip.stops.slice().reverse() }),
  ).rejects.toThrow()
  await expect(
    saveJourney(db, {
      ...trip,
      stops: [{ id: 'bad', date, placeId: 'missing' }],
    }),
  ).rejects.toThrow()
})
it('uses the Studio contract, preserves location privacy and guards linked undo', async () => {
  const out = encode('places', [place], false)
  expect(out).not.toContain('Private street')
  expect(out).not.toContain('latitude')
  const plan = await preview(db, 'places', parse(out, 'places'))
  const batch = await commit(db, 'places', plan)
  expect((await preview(db, 'places', [place]))[0].action).toBe('Skip')
  expect(
    (await preview(db, 'places', [{ ...place, latitude: 93 }]))[0].update,
  ).toBeUndefined()
  await saveJourney(db, trip)
  await expect(undo(db, batch.id)).rejects.toThrow('journeys')
  expect(await demo.rows('places').count()).toBe(0)
})
it('restores canonical references, visit days and stored image bytes', async () => {
  const d = { ...blank(), title: 'Travel' }
  await save(db, d)
  await db
    .rows('arcs')
    .add({ ...stampRow('arc'), name: 'Winter', start: date, archived: false })
  await db
    .rows('memories')
    .add({
      ...stampRow('pic'),
      kind: 'gallery',
      date,
      caption: '',
      location: '',
      tags: [],
      bytes: 8,
    })
  const image = new Blob([Uint8Array.of(255, 216, 255, 217)], {
    type: 'image/jpeg',
  })
  await db.pictures.add({ id: 'memory/pic', image, thumbnail: image })
  await savePlace(db, {
    ...place,
    photoIds: ['pic'],
    dreamId: d.id,
    arcId: 'arc',
  })
  await saveJourney(db, { ...trip, photoIds: ['pic'], arcId: 'arc' })
  const archive = await readBackup(await makeBackup(db, trip.created))
  expect(archive.version).toBe(23)
  await restore(demo, archive, 'replace')
  expect(await demo.snapshot()).toEqual(await db.snapshot())
  expect(await demo.pictures.count()).toBe(1)
  expect(
    await (await demo.pictures.get('memory/pic'))!.image.arrayBuffer(),
  ).toEqual(await image.arrayBuffer())
})
