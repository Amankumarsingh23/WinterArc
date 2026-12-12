import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import Dexie from 'dexie'
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { WinterDB, type Row } from '../../core/database'
import { pictureKey, type Picture } from '../../core/attachment-record'
import {
  makeBackup,
  readBackup,
  restore,
  validateData,
  zipFiles,
} from '../../core/backup'
import { scope } from '../../core/relationships'
import { villageProgress } from '../winter-arc/village-data'
import {
  attachmentKey,
  dailyAt,
  gallery,
  isAnniversary,
  onThisDay,
  photoEvent,
  removeCollection,
  removePhoto,
  saveCollection,
  savePhoto,
  type PhotoInput,
} from './repository'

const date = '2024-02-29'
const time = date + 'T12:00:00.000Z'
const stamp = (id: string) => ({ id, created: time, updated: time })
const blob = new Blob([Uint8Array.of(255, 216, 255, 217)], {
  type: 'image/jpeg',
})
const picture = (id: string): Picture => ({
  id: attachmentKey(id),
  image: blob,
  thumbnail: blob,
})
const photo = (id: string, arcId?: string): PhotoInput => ({
  ...stamp(id),
  arcId,
  date,
  caption: 'Fictional photograph',
  location: 'Fictional coast',
  tags: ['coast'],
})
const group = (
  id: string,
  kind: Row<'photoCollections'>['kind'],
  photos: string[],
) => ({ ...stamp(id), kind, title: id, photos })

test('preserves v5 daily IDs, bytes, historical arcs and letter files while new references round-trip', async () => {
  const old = new Dexie('WinterArc')
  old.version(5).stores({
    arcs: 'id,start',
    memories: 'id,arcId,&[arcId+date]',
    pictures: 'id',
    letters: 'id,arcId',
  })
  const db = new WinterDB()
  const demo = new WinterDB(true)
  const original = { ...photo('legacy', 'winter'), bytes: 8 }
  const letter = {
    ...stamp('letter'),
    arcId: 'winter',
    title: 'Future',
    body: 'Fictional',
    opening: '2099-01-01',
    occasion: '',
    color: 'Mint',
    attachment: true,
    sealed: time,
  }
  const letterPicture = {
    ...picture('letter'),
    id: pictureKey('letter', 'letter'),
  }
  try {
    await old.table('arcs').bulkAdd(
      ['winter', 'spring'].map((id) => ({
        ...stamp(id),
        name: id,
        start: date,
        archived: id === 'winter',
      })),
    )
    await old.table('memories').add(original)
    await old.table('letters').add(letter)
    await old.table('pictures').bulkAdd([picture('legacy'), letterPicture])
    old.close()
    expect(await db.rows('memories').get('legacy')).toEqual(original)
    expect(await db.pictures.get(attachmentKey('legacy'))).toEqual(
      picture('legacy'),
    )
    const v4files = unzipSync(
      new Uint8Array(await (await makeBackup(db, time)).arrayBuffer()),
    )
    const v4 = JSON.parse(strFromU8(v4files['manifest.json']))
    v4.version = 4
    delete v4.data.photoCollections
    v4files['manifest.json'] = strToU8(JSON.stringify(v4))
    await restore(demo, await readBackup(await zipFiles(v4files)), 'replace')
    expect(await demo.rows('memories').get('legacy')).toEqual(original)
    expect(await demo.pictures.get(letterPicture.id)).toEqual(letterPicture)

    await expect(
      savePhoto(db, photo('conflict', 'winter'), picture('conflict')),
    ).rejects.toThrow('already a daily photograph')
    expect(await db.pictures.get(attachmentKey('conflict'))).toBeUndefined()
    await savePhoto(
      db,
      photo('spring-daily', 'spring'),
      picture('spring-daily'),
    )
    await savePhoto(db, photo('outside-daily'), picture('outside-daily'))
    await savePhoto(
      db,
      { ...photo('gallery-1', 'winter'), kind: 'gallery', favorite: true },
      picture('gallery-1'),
    )
    await savePhoto(
      db,
      { ...photo('gallery-2', 'winter'), kind: 'gallery', hidden: true },
      picture('gallery-2'),
    )
    expect(await dailyAt(db, 'winter', date)).toEqual(original)
    expect(await gallery(db, { arc: 'winter' })).toHaveLength(3)
    expect(await gallery(db, { arc: 'outside' })).toHaveLength(1)
    const album = {
      ...group('album', 'album', ['legacy', 'gallery-1']),
      cover: 'gallery-1',
      hidden: true,
    }
    await saveCollection(db, album)
    await saveCollection(db, group('another', 'album', ['gallery-1']))
    await saveCollection(db, {
      ...group('story', 'story', ['gallery-1', 'legacy']),
      albumId: 'album',
      captions: { 'gallery-1': 'Private text' },
    })
    expect(await onThisDay(db, '2028-02-29')).toHaveLength(2)
    expect(await onThisDay(db, '2027-02-28')).toEqual([])
    expect(isAnniversary(date, '2028-02-29')).toBe(true)
    expect(
      photoEvent({ ...photo('hidden'), bytes: 8, hidden: true }),
    ).toBeUndefined()

    const snapshot = await db.snapshot()
    expect(scope(snapshot, 'winter').memories.map(({ id }) => id)).toEqual([
      'legacy',
    ])
    expect(
      villageProgress(scope(snapshot, 'winter')).plots.find(
        (row) => row.id === 'gallery',
      )?.current,
    ).toBe(1)
    expect(() =>
      validateData({
        ...snapshot,
        photoCollections: [
          ...snapshot.photoCollections,
          group('bad', 'story', ['unavailable']),
        ],
      }),
    ).toThrow('missing')
    expect(() =>
      validateData({
        ...snapshot,
        memories: [...snapshot.memories, { ...original, id: 'duplicate' }],
      }),
    ).toThrow('Duplicate')
    const zip = await makeBackup(db, time)
    const read = await readBackup(zip)
    expect(read.version).toBe(10)
    await restore(demo, read, 'replace')
    expect(await demo.snapshot()).toEqual(snapshot)
    expect(await demo.pictures.count()).toBe(6)
    expect(
      await (
        await demo.pictures.get(attachmentKey('legacy'))
      )?.image.arrayBuffer(),
    ).toEqual(await blob.arrayBuffer())
    const corrupt = unzipSync(new Uint8Array(await zip.arrayBuffer()))
    const attachment = Object.keys(corrupt).find(
      (key) => key.includes('legacy') && key.endsWith('image.jpg'),
    )!
    corrupt[attachment][2] = 0
    await expect(readBackup(await zipFiles(corrupt))).rejects.toThrow()
    expect(await demo.snapshot()).toEqual(snapshot)
    await removeCollection(db, album)
    expect(await db.rows('memories').get('legacy')).toEqual(original)
    expect(
      (await db.rows('photoCollections').get('story'))?.albumId,
    ).toBeUndefined()
    const item = (await db.rows('memories').get('gallery-1'))!
    await removePhoto(db, item)
    expect((await db.rows('photoCollections').get('another'))?.photos).toEqual(
      [],
    )
    expect((await db.rows('photoCollections').get('story'))?.photos).toEqual([
      'legacy',
    ])
    expect(await db.pictures.get(letterPicture.id)).toEqual(letterPicture)
    expect(await db.pictures.get(attachmentKey('gallery-1'))).toBeUndefined()
  } finally {
    old.close()
    await Promise.all([db.delete(), demo.delete()])
  }
})

test('quota and interrupted reference writes leave existing photos and blobs intact', async () => {
  const db = new WinterDB()
  try {
    await savePhoto(db, photo('existing'), picture('existing'))
    const quotaFailure = () => {
      throw new DOMException('Fictional quota exhaustion', 'QuotaExceededError')
    }
    db.rows('memories').hook('creating', quotaFailure)
    await expect(
      savePhoto(db, { ...photo('quota'), kind: 'gallery' }, picture('quota')),
    ).rejects.toThrow('quota')
    expect(await db.pictures.get(attachmentKey('quota'))).toBeUndefined()
    expect(await db.rows('memories').get('quota')).toBeUndefined()
    db.rows('memories').hook('creating').unsubscribe(quotaFailure)
    await expect(
      savePhoto(
        db,
        { ...photo('album-failure'), kind: 'gallery' },
        picture('album-failure'),
        { albumId: 'missing' },
      ),
    ).rejects.toThrow()
    expect(await db.pictures.count()).toBe(1)
    expect(await db.rows('memories').count()).toBe(1)
  } finally {
    await db.delete()
  }
})
