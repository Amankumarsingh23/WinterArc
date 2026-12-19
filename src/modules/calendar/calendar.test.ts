import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import { calendarSchemas } from '../../core/calendar-schema'
import { pictureKey } from '../../core/attachment-record'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { newLife, saveLife } from '../life/repository'
import { addMonths, occurrences, weekRange } from './dates'
import { project } from './projection'
import { cutoff, duration, valueOf } from './Compare'

const stamp = {
  created: '2026-12-13T02:00:00.000Z',
  updated: '2026-12-13T02:00:00.000Z',
}
const anniversary = calendarSchemas.calendarEvents.parse({
  ...stamp,
  id: 'garden',
  title: 'Private family anniversary',
  description: 'Secret address',
  date: '2024-02-29',
  time: '09:30',
  kind: 'Anniversary',
  status: 'Planned',
  recurrence: 'Annual',
  commemorate: true,
})

it('uses closed date ranges, Monday weeks, and clamps recurrence without drifting', () => {
  expect(weekRange('2027-01-01')).toEqual({
    from: '2026-12-28',
    to: '2027-01-03',
  })
  expect(addMonths('2024-02-29', -12)).toBe('2023-02-28')
  expect(
    occurrences(anniversary, { from: '2025-02-28', to: '2028-03-01' }),
  ).toEqual(['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29'])
  expect(
    occurrences(
      { ...anniversary, recurrence: 'Monthly', date: '2026-01-31' },
      { from: '2026-02-01', to: '2026-03-31' },
    ),
  ).toEqual(['2026-02-28', '2026-03-31'])
  expect(
    calendarSchemas.calendarEvents.safeParse({
      ...anniversary,
      until: '2023-01-01',
    }).success,
  ).toBe(false)
  const range = cutoff({ from: '2026-12-01', to: '2026-12-31' }, '2026-12-13')
  expect(range.to).toBe('2026-12-13')
  expect(duration(range)).toBe(13)
  expect(
    duration(cutoff({ from: '2027-01-01', to: '2027-01-31' }, '2026-12-13')),
  ).toBe(0)
  expect(valueOf({ reports: [], events: [] }, 'literary', 'books')).toBeNull()
})

it('projects canonical and retrospective activity with time-zone and resurfacing protections', async () => {
  const db = new WinterDB()
  const demo = new WinterDB(true)
  try {
    await db.rows('calendarEvents').bulkAdd([
      anniversary,
      {
        ...anniversary,
        id: 'finished',
        recurrence: 'Once',
        status: 'Completed',
        date: '2026-12-12',
        completed: '2026-12-13',
      },
    ])
    const historic = await saveLife(db, {
      ...newLife('Milestone'),
      title: 'Historical celebration',
      start: '2018-04',
    })
    await saveLife(db, {
      ...newLife('Story'),
      title: 'Undated',
      body: 'Private story',
    })
    await db.rows('brainEntries').bulkAdd([
      {
        ...stamp,
        id: 'note',
        kind: 'Note',
        title: 'Private note',
        body: 'Private body',
        tags: [],
        collections: [],
        refs: [],
        inbox: false,
        archived: false,
        favorite: false,
        excluded: false,
      },
      {
        ...stamp,
        id: 'decision',
        kind: 'Decision',
        title: 'Private decision',
        body: '',
        tags: [],
        collections: [],
        refs: [],
        inbox: false,
        archived: false,
        favorite: true,
        excluded: false,
      },
      {
        ...stamp,
        id: 'dst',
        created: '2026-03-08T07:30:00.000Z',
        kind: 'Idea',
        title: 'Offset check',
        body: '',
        tags: [],
        collections: [],
        refs: [],
        inbox: false,
        archived: false,
        favorite: false,
        excluded: false,
      },
    ])
    await db.rows('memories').bulkAdd([
      {
        ...stamp,
        id: 'hidden',
        kind: 'gallery',
        date: '2026-12-12',
        caption: 'Do not surface',
        location: '',
        tags: [],
        bytes: 8,
        hidden: true,
      },
      {
        ...stamp,
        id: 'visible',
        kind: 'gallery',
        date: '2026-12-12',
        caption: 'Fictional photo',
        location: '',
        tags: [],
        bytes: 8,
      },
    ])
    await db.rows('letters').add({
      ...stamp,
      id: 'sealed',
      title: 'Private sealed title',
      body: 'Private sealed text',
      opening: '2030-01-01',
      occasion: '',
      color: 'Mint',
      attachment: false,
      sealed: stamp.created,
    })
    const range = { from: '2026-12-12', to: '2026-12-13' }
    const recent = await project({ db, range, zone: 'America/New_York' })
    expect(recent.find((row) => row.source.id === 'note')).toMatchObject({
      date: '2026-12-12',
      title: 'Note created',
    })
    const dst = await project({
      db,
      range: { from: '2026-03-08', to: '2026-03-08' },
      zone: 'America/New_York',
    })
    expect(dst.find((row) => row.source.id === 'dst')?.instant).toBe(
      '2026-03-08T07:30:00.000Z',
    )
    expect(
      recent
        .filter((row) => row.source.id === 'finished')
        .map((row) => row.status),
    ).toEqual(['Planned', 'Completed'])
    expect(new Set(recent.map((row) => row.key)).size).toBe(recent.length)
    expect(recent.some((row) => row.source.id === historic.id)).toBe(false)
    const older = await project({
      db,
      range: { from: '2018-04-01', to: '2018-04-30' },
      zone: 'UTC',
    })
    expect(older.find((row) => row.source.id === historic.id)?.date).toBe(
      '2018-04',
    )
    expect(recent.map((row) => row.source.id)).not.toEqual(
      expect.arrayContaining(['sealed']),
    )
    expect(
      recent.some((row) =>
        ['sealed', 'hidden', 'decision'].includes(row.source.id),
      ),
    ).toBe(false)
    expect(JSON.stringify(recent)).not.toMatch(/Private|Secret/)
    expect(
      (await project({ db, range, zone: 'UTC', resurfacing: true })).every(
        (row) => !row.status,
      ),
    ).toBe(true)
    expect(await project({ db: demo, range, zone: 'UTC' })).toEqual([])
    const jpeg = new Blob([Uint8Array.of(255, 216, 255, 217)], {
      type: 'image/jpeg',
    })
    await db.pictures.bulkAdd(
      ['hidden', 'visible'].map((id) => ({
        id: pictureKey('memory', id),
        image: jpeg,
        thumbnail: jpeg,
      })),
    )
    const backup = await readBackup(await makeBackup(db, stamp.created))
    expect(backup.version).toBe(23)
    await restore(demo, backup, 'replace')
    expect(await demo.rows('calendarEvents').get('garden')).toEqual(anniversary)
    expect((await demo.rows('lifeEntries').get(historic.id))?.start).toBe(
      '2018-04',
    )
  } finally {
    await db.delete()
    await demo.delete()
  }
})
