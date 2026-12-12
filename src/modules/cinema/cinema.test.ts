import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { expect, test } from 'vitest'
import { WinterDB, type Row } from '../../core/database'
import { makeBackup, readBackup, restore, zipFiles } from '../../core/backup'
import { scope } from '../../core/relationships'
import { villageProgress } from '../winter-arc/village-data'
import {
  diary,
  removeScreening,
  removeTitle,
  saveAward,
  saveScreening,
  saveTitle,
} from './repository'
import {
  aggregateScreenings,
  filterQueue,
  screeningEvent,
  seriesProgress,
  tickets,
} from './screenings'

const date = '2026-03-02'
const time = date + 'T00:00:00.000Z'
const stamp = (id: string) => ({ id, created: time, updated: time })
const title: Row<'media'> = {
  ...stamp('original'),
  arcId: 'first',
  title: 'Fictional Harbour',
  type: 'Movie',
  status: 'Completed',
  year: 1971,
  rating: 8.5,
  completed: date,
  image: 'data:image/png;base64,iVBORw0KGgo=',
}
const legacy: Row<'watch'> = {
  ...stamp('legacy'),
  arcId: 'first',
  mediaId: title.id,
  date,
  minutes: 50,
  episodes: 2,
  episode: 'Unspecified',
}

test('upgrades populated v4 in place and round-trips v3 and v4 ZIPs with original posters and IDs', async () => {
  const old = new Dexie('WinterArc')
  old.version(4).stores({
    arcs: 'id,start',
    media: 'id,arcId',
    watch: 'id,arcId,date,mediaId,[arcId+date]',
    reading: 'id,arcId,date,bookId,[arcId+date],[bookId+date]',
    books: 'id,arcId',
    readingGoals: 'id,bookId',
    commonplace: 'id,bookId,chapterId,date',
  })
  const db = new WinterDB()
  const demo = new WinterDB(true)
  try {
    await old.table('arcs').bulkAdd(
      ['first', 'second'].map((id) => ({
        ...stamp(id),
        name: id,
        start: date,
        archived: id === 'first',
      })),
    )
    await old.table('media').add(title)
    await old.table('watch').add(legacy)
    await old.table('books').add({
      ...stamp('book'),
      title: 'Fictional book',
      author: '',
      category: 'Technical',
      total: 90,
      starting: 0,
      current: 0,
      start: date,
      status: 'Reading',
    })
    old.close()
    expect(await db.rows('media').get(title.id)).toEqual(title)
    expect(await db.rows('watch').get(legacy.id)).toEqual(legacy)
    expect(db.verno).toBe(11)
    const previous = unzipSync(
      new Uint8Array(await (await makeBackup(db, time)).arrayBuffer()),
    )
    const manifest = JSON.parse(strFromU8(previous['manifest.json']))
    manifest.version = 3
    delete manifest.data.cinemaAwards
    previous['manifest.json'] = strToU8(JSON.stringify(manifest))
    await restore(demo, await readBackup(await zipFiles(previous)), 'replace')
    expect(await demo.rows('media').get(title.id)).toEqual(title)
    expect(await demo.rows('watch').get(legacy.id)).toEqual(legacy)
    const distinct = { ...title, ...stamp('remake'), year: 2026 }
    await saveTitle(db, distinct)
    const cycle = {
      ...stamp('new-cycle'),
      mediaId: title.id,
      date,
      arcId: 'second',
      outcome: 'completed' as const,
      rewatch: true,
    }
    await Promise.all([saveScreening(db, cycle), saveScreening(db, cycle)])
    await saveScreening(db, {
      ...stamp('outside'),
      mediaId: title.id,
      date,
      minutes: 20,
    })
    await saveAward(db, {
      ...stamp('award'),
      year: 2026,
      category: 'Memorable screening',
      mediaId: title.id,
      reflection: 'Private',
    })
    expect(await db.rows('watch').count()).toBe(3)
    expect(await diary(db, { arc: 'second' }, 10)).toEqual([cycle])
    expect(await diary(db, {}, 10)).toHaveLength(3)
    const data = await db.snapshot()
    expect(aggregateScreenings(data.watch)).toMatchObject({
      minutes: 70,
      unknown: 1,
    })
    expect(scope(data, 'second').media[0]).toMatchObject({
      id: title.id,
      status: 'Completed',
    })
    expect(
      villageProgress(scope(data, 'first')).plots.find(
        (plot) => plot.id === 'cinema',
      )?.current,
    ).toBe(2)
    expect(tickets(data.media, data.watch).map((stub) => stub.id)).toContain(
      'screening-new-cycle',
    )
    expect(
      screeningEvent({ ...cycle, notes: 'secret' }, title),
    ).not.toHaveProperty('notes')
    await expect(removeTitle(db, title.id, 'first')).rejects.toThrow(
      'lifetime links',
    )
    expect(await demo.rows('watch').count()).toBe(1)
    const backup = await readBackup(await makeBackup(db, time))
    expect(backup.version).toBe(10)
    await restore(demo, backup, 'replace')
    expect(await demo.snapshot()).toEqual(data)
    await saveScreening(db, { ...cycle, minutes: 30, outcome: 'partial' })
    expect(aggregateScreenings(await diary(db, {}, 10))).toMatchObject({
      minutes: 100,
      unknown: 0,
    })
    expect(
      tickets(data.media, await diary(db, {}, 10)).map((stub) => stub.id),
    ).not.toContain('screening-new-cycle')
    await removeScreening(db, cycle.id)
    expect(await diary(db, { arc: 'second' }, 10)).toEqual([])
    expect(aggregateScreenings(await diary(db, {}, 10))).toMatchObject({
      minutes: 70,
      unknown: 0,
    })
  } finally {
    old.close()
    await Promise.all([db.delete(), demo.delete()])
  }
})

test('separates episode identity, legacy counts, partials, rewatches and missing duration', () => {
  const series = {
    ...title,
    type: 'TV series' as const,
    season: 2,
    episode: 1,
    total: undefined,
  }
  const rows: Row<'watch'>[] = [
    legacy,
    {
      ...legacy,
      ...stamp('season'),
      season: 2,
      episodeIds: [1, 2],
      outcome: 'season',
      minutes: 30,
    },
    {
      ...legacy,
      ...stamp('repeated'),
      season: 2,
      episodeIds: [2],
      rewatch: true,
      outcome: 'completed',
      minutes: 20,
    },
    {
      ...legacy,
      ...stamp('partial'),
      season: 2,
      episodeIds: [3],
      outcome: 'partial',
      minutes: undefined,
    },
    { ...legacy, ...stamp('shared'), season: 2, episodeIds: [1], minutes: 0 },
  ]
  const progress = seriesProgress(series, rows)
  expect([...progress.watched]).toEqual(['2:1', '2:2'])
  expect([...progress.seasons]).toEqual([2])
  expect(progress.aggregate).toBe(2)
  expect(progress.position).toBe('2 · episode 1')
  expect(aggregateScreenings(rows)).toMatchObject({
    days: 1,
    episodes: 2,
    unassignedEpisodes: 2,
    minutes: 100,
    unknown: 1,
    longest: 100,
  })
  expect(aggregateScreenings([rows[3]]).longest).toBeUndefined()
})

test('uses real matching watchlist titles and leaves unknown runtimes out of time-limited picks', () => {
  const rows = [
    {
      ...title,
      ...stamp('unknown'),
      status: 'Watchlist' as const,
      genre: 'Drama',
      language: 'Hindi',
      tags: ['comfort'],
    },
    {
      ...title,
      ...stamp('known'),
      status: 'Watchlist' as const,
      genre: 'Drama',
      language: 'Hindi',
      runtime: 85,
      tags: ['comfort'],
      priority: 2,
    },
    title,
  ]
  expect(
    filterQueue(rows, {
      type: 'Movie',
      genre: 'drama',
      language: 'hindi',
      mood: 'comfort',
      time: 90,
    }).map(({ id }) => id),
  ).toEqual(['known'])
  expect(filterQueue(rows, {}).map(({ id }) => id)).toEqual([
    'known',
    'unknown',
  ])
})
