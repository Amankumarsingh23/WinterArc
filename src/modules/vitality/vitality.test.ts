import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { WinterDB, type Row } from '../../core/database'
import { pictureKey } from '../../core/attachment-record'
import { scope } from '../../core/relationships'
import { villageProgress } from '../winter-arc/village-data'
import {
  entries,
  saveEntry,
  saveLibraryItem,
  saveVitalitySettings,
  saveWeight,
  vitalityEvent,
  weights,
} from './repository'
import {
  exactLocalTime,
  gardenMilestones,
  localInput,
  rollingWeights,
  sleepMinutes,
  workoutTotals,
} from './metrics'

const date = '2026-10-22'
const stamp = (id: string) => ({
  id,
  created: date + 'T12:00:00.000Z',
  updated: date + 'T12:00:00.000Z',
})
const arc = (id: string) => ({
  ...stamp(id),
  name: id,
  start: date,
  archived: false,
})
const measurements = {
  ...stamp('original-weight'),
  date,
  kg: 70.2,
  arcId: 'old',
  notes: 'Fictional',
}
const workout: Row<'vitalityEntries'> = {
  ...stamp('session'),
  kind: 'workout',
  date,
  title: 'Practice',
  draft: false,
  exercises: [
    {
      name: 'Squat',
      exerciseId: 'squat',
      sets: [{ reps: 6, kg: 40 }, { reps: 3 }, { reps: 4, kg: 45 }],
    },
  ],
}
const sleep: Row<'vitalityEntries'> = {
  ...stamp('sleep'),
  kind: 'sleep',
  date,
  start: '2026-11-01T00:30:00-04:00',
  end: '2026-11-01T03:30:00-05:00',
  zone: 'America/New_York',
  nap: false,
}

test('keeps canonical v6 weight and photo records and round-trips optional local tracking data', async () => {
  const legacy = new Dexie('WinterArc')
  legacy.version(6).stores({
    arcs: 'id,start',
    weight: 'id,arcId,date',
    pictures: 'id',
    memories: 'id,arcId,date,&[arcId+date],[galleryArcId+date],*tags',
    photoCollections: 'id,kind,updated,*photos,albumId',
  })
  const db = new WinterDB()
  const demo = new WinterDB(true)
  const blob = new Blob([Uint8Array.of(255, 216, 255, 217)], {
    type: 'image/jpeg',
  })
  try {
    await legacy.table('arcs').bulkAdd([arc('old'), arc('other')])
    await legacy.table('weight').add(measurements)
    await legacy.table('memories').add({
      ...stamp('photo'),
      arcId: 'old',
      date,
      caption: 'Fictional image',
      location: '',
      tags: [],
      bytes: 8,
    })
    await legacy
      .table('pictures')
      .add({ id: pictureKey('memory', 'photo'), image: blob, thumbnail: blob })
    await legacy.table('photoCollections').add({
      ...stamp('album'),
      title: 'Fictional album',
      kind: 'album',
      photos: ['photo'],
    })
    legacy.close()
    expect(db.name).toBe('WinterArc')
    expect(await db.rows('weight').get(measurements.id)).toEqual(measurements)
    expect(db.verno).toBe(11)
    await saveWeight(db, {
      ...measurements,
      ...stamp('other'),
      arcId: 'other',
      kg: 71,
    })
    await saveWeight(db, {
      ...measurements,
      ...stamp('free'),
      arcId: undefined,
      kg: 72,
    })
    await expect(
      saveWeight(db, {
        ...measurements,
        ...stamp('conflict'),
        arcId: undefined,
      }),
    ).rejects.toThrow('already exists')
    await saveWeight(db, { ...measurements, date: '2026-10-21' })
    expect((await weights(db, { arc: 'old' }))[0]).toMatchObject({
      id: measurements.id,
      date: '2026-10-21',
    })
    expect(
      (await weights(db, { arc: 'outside' })).map((row) => row.id),
    ).toEqual(['free'])
    expect(
      villageProgress(scope(await db.snapshot(), 'old')).plots.find(
        (plot) => plot.id === 'lodge',
      )?.current,
    ).toBe(1)
    await saveVitalitySettings(db, {
      target: 72,
      vitalityNutrition: true,
      vitalityHidden: ['body'],
    })
    await saveLibraryItem(db, {
      ...stamp('squat'),
      kind: 'exercise',
      title: 'Squat',
    })
    await saveLibraryItem(db, {
      ...stamp('plan'),
      kind: 'routine',
      title: 'Lower body',
      exercises: [{ id: 'squat', name: 'Squat' }],
    })
    await saveEntry(db, workout)
    await saveEntry(db, sleep)
    await saveEntry(db, {
      ...stamp('sport'),
      kind: 'sport',
      date,
      title: 'Cricket',
      result: 'Friendly match',
    })
    await saveEntry(db, {
      ...stamp('meal'),
      kind: 'meal',
      date,
      title: 'Soup',
      category: 'Dinner',
      favorite: false,
    })
    await saveEntry(db, {
      ...stamp('private'),
      kind: 'checkin',
      date,
      notes: 'Private reflection',
    })
    const privateRow = (await entries(db, {}, 'checkin'))[0]
    expect(vitalityEvent(privateRow)).not.toHaveProperty('notes')
    expect(await demo.rows('weight').count()).toBe(0)
    const zip = await readBackup(await makeBackup(db, date + 'T14:00:00Z'))
    expect(zip.version).toBe(10)
    await restore(demo, zip, 'replace')
    expect(await demo.snapshot()).toEqual(await db.snapshot())
    expect(
      await (await demo.pictures.get('memory/photo'))?.image.arrayBuffer(),
    ).toEqual(await blob.arrayBuffer())
  } finally {
    legacy.close()
    await Promise.all([db.delete(), demo.delete()])
  }
})
test('measures actual work, elapsed time, and observed dates without filling gaps', () => {
  expect(workoutTotals(workout)).toEqual({ sets: 3, reps: 13, volume: 420 })
  expect(
    workoutTotals({
      ...workout,
      exercises: [{ name: 'Push-up', sets: [{ reps: 5 }] }],
    }).volume,
  ).toBeUndefined()
  expect(sleepMinutes(sleep)).toBe(240)
  expect(
    sleepMinutes({
      ...sleep,
      start: '2026-03-07T23:30:00-05:00',
      end: '2026-03-08T07:30:00-04:00',
    }),
  ).toBe(420)
  const local = '2026-11-01T00:30'
  expect(localInput(new Date(exactLocalTime(local)))).toBe(local)
  expect(
    rollingWeights([
      measurements,
      { ...measurements, date: '2026-11-21', kg: 80 },
      { ...measurements, date: '2026-11-21', kg: 82 },
    ]),
  ).toEqual([
    { date, kg: 70.2, count: 1, seven: 70.2, thirty: 70.2 },
    { date: '2026-11-21', kg: 81, count: 2, seven: 81, thirty: 81 },
  ])
  expect(gardenMilestones([workout, sleep])).toEqual({
    days: 1,
    planting: true,
    bench: false,
    blossoms: false,
  })
  const week = Array.from({ length: 7 }, (_, index) => ({
    ...workout,
    date: '2026-10-0' + (index + 1),
  }))
  expect(gardenMilestones(week)).toMatchObject({ bench: true, blossoms: false })
})
