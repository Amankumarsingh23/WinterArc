import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, expect, test } from 'vitest'
import {
  makeBackup,
  parseBackup,
  readBackup,
  restore,
  zipFiles,
} from '../../core/backup'
import {
  WinterDB,
  scope,
  shift,
  stampRow,
  updateAwards,
  type Row,
} from './model'
import { letterStage } from './personal-data'
import { villageProgress } from './village-data'
import { savePhoto } from '../memories/repository'

const day = '2026-12-06'
const arc = (id: string) => ({
  ...stampRow(id),
  name: id,
  start: day,
  archived: false,
})
const base = (id: string, arcId = 'a') => ({
  ...stampRow(id),
  arcId,
  date: day,
})
let db: WinterDB
beforeEach(() => {
  db = new WinterDB()
})

afterEach(async () => {
  await db.delete()
})

test('adds v3 stores to a populated v2 database without modifying records', async () => {
  const old = new Dexie(db.name)
  old.version(2).stores({
    arcs: 'id,start',
    books: 'id,arcId',
    chapters: 'id,arcId,bookId',
    reading: 'id,arcId,date,bookId,[arcId+date]',
    dsa: 'id,arcId,date',
    media: 'id,arcId',
    watch: 'id,arcId,date,mediaId,[arcId+date]',
    weight: 'id,arcId,date',
    journal: 'id,arcId,date',
    activities: 'id,arcId,date',
    settings: 'id',
    achievements: 'id,arcId',
  })
  const existing = { ...base('weigh'), kg: 67.4 }
  await old.table('arcs').add(arc('a'))
  await old.table('weight').add(existing)
  old.close()
  expect(await db.rows('weight').get('weigh')).toEqual(existing)
  expect(await db.rows('arcs').get('a')).toMatchObject({ name: 'a' })
  expect(db.verno).toBe(11)
  expect(await db.pictures.count()).toBe(0)
  expect(await db.rows('skills').count()).toBe(0)
})

test('enforces one photograph per day per arc and retains permanent village unlocks', async () => {
  await db.rows('arcs').bulkAdd([arc('a'), arc('b')])
  const photo = (id: string, arcId: string, date: string) => ({
    ...base(id, arcId),
    date,
    caption: '',
    location: '',
    tags: [],
    bytes: 100,
  })
  await db.rows('memories').add(photo('a1', 'a', day))
  await expect(
    savePhoto(db, photo('dup', 'a', day)),
  ).rejects.toThrow('already a daily photograph')
  await db.rows('memories').add(photo('b1', 'b', day))
  await db
    .rows('memories')
    .bulkAdd(
      Array.from({ length: 9 }, (_, i) =>
        photo('additional' + i, 'a', shift(day, -i - 1)),
      ),
    )
  await db
    .rows('weight')
    .bulkAdd(
      Array.from({ length: 14 }, (_, i) => ({
        ...base('w' + i),
        date: shift(day, -i),
        kg: 66 + i / 3,
      })),
    )
  await updateAwards(db, 'a', day)
  await updateAwards(db, 'b', day)
  const unlocked = await db
    .rows('village')
    .where('[arcId+milestone]')
    .equals(['a', 'gallery:1'])
    .first()
  expect(unlocked?.unlocked).toBeTruthy()
  expect(
    await db
      .rows('village')
      .where('[arcId+milestone]')
      .equals(['b', 'gallery:1'])
      .count(),
  ).toBe(0)
  await db.rows('memories').delete('a1')
  await updateAwards(db, 'a', day)
  const progress = villageProgress(scope(await db.snapshot(), 'a'))
  expect(progress.plots.find((r) => r.id === 'gallery')).toMatchObject({
    level: 1,
    current: 9,
    next: 30,
  })
  expect(progress.plots.find((r) => r.id === 'lodge')).toMatchObject({
    level: 1,
    current: 14,
  })
  expect(await db.rows('village').get(unlocked!.id)).toEqual(unlocked)
})

test('classifies letters by local date and requires earlier post-office levels for a reflection unlock', async () => {
  await db.rows('arcs').add(arc('a'))
  const letter: Row<'letters'> = {
    ...base('letter'),
    title: 'Winter morning',
    body: 'Original',
    opening: day,
    occasion: '',
    attachment: false,
    color: 'Mint',
  }
  expect(letterStage(letter, day)).toBe('Drafts')
  const sealed = { ...letter, sealed: '2026-12-01T00:00:00Z' }
  expect(letterStage(sealed, '2026-12-05')).toBe('Sealed')
  expect(letterStage(sealed, day)).toBe('Ready to open')
  const opened = {
    ...sealed,
    opened: '2026-12-06T00:00:00Z',
    reflection: 'A separate reply',
  }
  expect(letterStage(opened, day)).toBe('Opened')
  await db.rows('letters').add(opened)
  expect(
    villageProgress(await db.snapshot()).plots.find((r) => r.id === 'post')
      ?.level,
  ).toBe(1)
  await db
    .rows('letters')
    .bulkAdd(
      Array.from({ length: 4 }, (_, i) => ({ ...sealed, id: 'letter-' + i })),
    )
  expect(
    villageProgress(await db.snapshot()).plots.find((r) => r.id === 'post')
      ?.level,
  ).toBe(3)
  expect((await db.rows('letters').get(letter.id))?.body).toBe('Original')
})

test('restores both attachment types and rejects invalid ZIP and transaction inputs', async () => {
  await db.rows('arcs').add(arc('a'))
  const jpeg = new Blob([new Uint8Array([255, 216, 255, 217])], {
    type: 'image/jpeg',
  })
  const memory = {
    ...base('daily'),
    caption: 'Evening',
    location: '',
    tags: ['snow'],
    bytes: 8,
  }
  await db.rows('memories').add(memory)
  await db
    .rows('letters')
    .add({
      ...base('mail'),
      title: 'Winter',
      body: 'Original',
      opening: day,
      occasion: '',
      attachment: true,
      color: 'Amber',
    })
  await db.pictures.bulkAdd(
    ['memory/daily', 'letter/mail'].map((id) => ({
      id,
      image: jpeg,
      thumbnail: jpeg,
    })),
  )
  const exported = new Date().toISOString()
  const zipped = await makeBackup(db, exported)
  const parsed = await readBackup(zipped)
  expect(parsed.version).toBe(10)
  await expect(
    restore(db, { ...parsed, pictures: [] }, 'replace'),
  ).rejects.toThrow('missing')
  expect(await db.pictures.count()).toBe(2)
  const missing = await zipFiles({
    'manifest.json': new TextEncoder().encode(
      JSON.stringify({
        version: 2,
        exported,
        data: parsed.data,
        checksums: {},
      }),
    ),
  })
  await expect(readBackup(missing)).rejects.toThrow('file list')
  await expect(readBackup(zipped.slice(0, 48))).rejects.toThrow('ZIP archive')
  await db.pictures.clear()
  await restore(db, parsed, 'replace')
  expect(await db.rows('memories').get('daily')).toEqual(memory)
  expect((await db.pictures.get('letter/mail'))?.thumbnail.size).toBe(4)
  expect(
    parseBackup(
      JSON.stringify({
        version: 1,
        exported,
        data: { ...parsed.data, memories: undefined, letters: undefined },
      }),
    ).data.memories,
  ).toEqual([])
})
