import { pictureKey, type Picture } from '../../core/attachment-record'
import { schemas, type Row, type WinterDB } from '../../core/database'
import { stampRow } from '../../core/identity'
import { matchesSearch } from '../../core/search'

export type Photo = Row<'memories'>
export type PhotoCollection = Row<'photoCollections'>
export type PhotoInput = Omit<Photo, 'bytes' | 'galleryArcId'>
export const attachmentKey = (id: string) => pictureKey('memory', id)
export const isDaily = (photo: Photo) => photo.kind !== 'gallery'
export const photoArc = (photo: Photo) =>
  photo.kind === 'gallery' ? photo.galleryArcId : photo.arcId

export function dailyAt(db: WinterDB, arcId: string | undefined, date: string) {
  const table = db.rows('memories')
  const matches = arcId
    ? table.where('[arcId+date]').equals([arcId, date])
    : table
        .where('date')
        .equals(date)
        .filter((row) => !row.arcId)
  return matches.filter(isDaily).first()
}

async function cleanupPhoto(db: WinterDB, id: string) {
  const collections = db.rows('photoCollections')
  await collections
    .where('photos')
    .equals(id)
    .modify((row) => {
      row.photos = row.photos.filter((key) => key !== id)
      if (row.cover === id) delete row.cover
      if (row.captions) delete row.captions[id]
      row.updated = stampRow().updated
    })
  await db.rows('memories').delete(id)
  await db.pictures.delete(attachmentKey(id))
}

export async function savePhoto(
  db: WinterDB,
  input: PhotoInput,
  picture?: Picture,
  options: { previous?: Photo; replace?: Photo; albumId?: string } = {},
) {
  const { previous, replace, albumId } = options
  if (picture && picture.id !== attachmentKey(input.id))
    throw Error('Photograph key does not match.')
  await db.transaction(
    'rw',
    [
      db.rows('arcs'),
      db.rows('memories'),
      db.pictures,
      db.rows('photoCollections'),
    ],
    async () => {
      if (input.arcId && !(await db.rows('arcs').get(input.arcId)))
        throw Error('The selected arc no longer exists.')
      const old = await db.rows('memories').get(input.id)
      if (old?.updated !== previous?.updated)
        throw Error('The photograph changed. Reopen the editor.')
      const conflict =
        input.kind === 'gallery'
          ? undefined
          : await dailyAt(db, input.arcId, input.date)
      if (conflict && conflict.id !== input.id) {
        if (conflict.id !== replace?.id || conflict.updated !== replace.updated)
          throw Error(
            'There is already a daily photograph for this date and arc. Edit it or add a gallery photograph.',
          )
        await cleanupPhoto(db, conflict.id)
      }
      if (
        !picture &&
        (!old || !(await db.pictures.get(attachmentKey(input.id))))
      )
        throw Error('Choose a photograph before saving.')
      const bytes = picture
        ? picture.image.size + picture.thumbnail.size
        : old!.bytes
      if (picture) await db.pictures.put(picture)
      await db.rows('memories').put(
        schemas.memories.parse({
          ...old,
          ...input,
          bytes,
          arcId: input.kind === 'gallery' ? undefined : input.arcId,
          galleryArcId: input.kind === 'gallery' ? input.arcId : undefined,
        }),
      )
      if (albumId) {
        const album = await db.rows('photoCollections').get(albumId)
        if (!album || album.kind !== 'album')
          throw Error('The selected album no longer exists.')
        if (!album.photos.includes(input.id))
          await db.rows('photoCollections').put({
            ...album,
            updated: input.updated,
            photos: [...album.photos, input.id],
          })
      }
    },
  )
}

export async function removePhoto(db: WinterDB, photo: Photo) {
  await db.transaction(
    'rw',
    [db.rows('memories'), db.pictures, db.rows('photoCollections')],
    async () => {
      const current = await db.rows('memories').get(photo.id)
      if (current?.updated !== photo.updated)
        throw Error('The photograph changed. Reopen the editor.')
      await cleanupPhoto(db, photo.id)
    },
  )
}

export async function saveCollection(
  db: WinterDB,
  value: PhotoCollection,
  previous?: PhotoCollection,
) {
  const row = schemas.photoCollections.parse(value)
  await db.transaction(
    'rw',
    [db.rows('photoCollections'), db.rows('memories'), db.rows('arcs')],
    async () => {
      const collections = db.rows('photoCollections')
      if ((await collections.get(row.id))?.updated !== previous?.updated)
        throw Error('The collection changed. Reopen the editor.')
      if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
        throw Error('The selected arc no longer exists.')
      if (
        row.albumId &&
        (row.albumId === row.id ||
          (await collections.get(row.albumId))?.kind !== 'album')
      )
        throw Error('Choose an existing album.')
      const refs = await db.rows('memories').bulkGet(row.photos)
      if (refs.some((photo) => !photo))
        throw Error('A selected photograph no longer exists.')
      await collections.put(row)
    },
  )
}
export async function removeCollection(db: WinterDB, row: PhotoCollection) {
  const collections = db.rows('photoCollections')
  await db.transaction('rw', collections, async () => {
    if ((await collections.get(row.id))?.updated !== row.updated)
      throw Error('The collection changed. Reopen the editor.')
    await collections
      .where('albumId')
      .equals(row.id)
      .modify((other) => {
        delete other.albumId
        other.updated = stampRow().updated
      })
    await collections.delete(row.id)
  })
}

export async function transferAlbumPhotos(
  db: WinterDB,
  origin: PhotoCollection,
  destination: string,
  ids: string[],
  move: boolean,
) {
  const collections = db.rows('photoCollections')
  await db.transaction('rw', collections, async () => {
    const from = await collections.get(origin.id)
    const to = await collections.get(destination)
    if (!from || from.kind !== 'album' || from.updated !== origin.updated)
      throw Error('The source album changed. Reopen the transfer.')
    if (!to || to.kind !== 'album' || to.id === from.id)
      throw Error('Choose another album.')
    const picked = new Set(ids)
    const ordered = from.photos.filter((id) => picked.has(id))
    if (!ordered.length || ordered.length !== picked.size)
      throw Error('Select photographs from this album.')
    const updated = stampRow().updated
    await collections.put({
      ...to,
      updated,
      photos: [...new Set([...to.photos, ...ordered])],
    })
    if (move)
      await collections.put({
        ...from,
        updated,
        photos: from.photos.filter((id) => !picked.has(id)),
        cover: from.cover && picked.has(from.cover) ? undefined : from.cover,
        captions: Object.fromEntries(
          Object.entries(from.captions ?? {}).filter(([id]) => !picked.has(id)),
        ),
      })
  })
}

export type GalleryFilter = {
  from?: string
  to?: string
  arc?: string
  tag?: string
  query?: string
  location?: string
  favorite?: boolean
  daily?: boolean
  members?: Set<string>
}
export async function gallery(
  db: WinterDB,
  filter: GalleryFilter = {},
  limit = 25,
  offset = 0,
) {
  const { from = '0000', to = '9999', arc, tag } = filter
  const source = db.rows('memories')
  const matches = (row: Photo) =>
    (arc !== 'outside' || !photoArc(row)) &&
    (!tag ||
      row.tags.some((item) => item.toLowerCase() === tag.toLowerCase())) &&
    (!filter.favorite || Boolean(row.favorite)) &&
    (!filter.daily || isDaily(row)) &&
    (!filter.members || filter.members.has(row.id)) &&
    (!filter.query ||
      matchesSearch(filter.query, [
        row.caption,
        row.description ?? '',
        row.location,
        ...row.tags,
      ])) &&
    (!filter.location ||
      row.location.toLowerCase().includes(filter.location.toLowerCase()))
  if (arc && arc !== 'outside') {
    const groups = await Promise.all(
      ['[arcId+date]', '[galleryArcId+date]'].map((index) =>
        source
          .where(index)
          .between([arc, from], [arc, to], true, true)
          .reverse()
          .filter(matches)
          .limit(offset + limit)
          .toArray(),
      ),
    )
    return groups
      .flat()
      .sort((a, b) => b.date.localeCompare(a.date) || (a.id < b.id ? 1 : -1))
      .slice(offset, offset + limit)
  }
  return source
    .where('date')
    .between(from, to, true, true)
    .reverse()
    .filter(matches)
    .offset(offset)
    .limit(limit)
    .toArray()
}

export async function resurfacing(db: WinterDB, candidates: Photo[]) {
  const eligible = candidates.filter((row) => !row.hidden)
  const collections = await db
    .rows('photoCollections')
    .where('photos')
    .anyOf(eligible.map((row) => row.id))
    .distinct()
    .toArray()
  const hidden = new Set(
    collections
      .filter((row) => row.hidden && row.kind === 'album')
      .flatMap((row) => row.photos),
  )
  return eligible.filter((row) => !hidden.has(row.id))
}

export function isAnniversary(photoDate: string, today: string) {
  return photoDate < today && photoDate.slice(5) === today.slice(5)
}

export async function onThisDay(db: WinterDB, today: string) {
  const table = db.rows('memories')
  const first = await table.orderBy('date').first()
  if (!first) return []
  const year = Number(today.slice(0, 4))
  const firstYear = Number(first.date.slice(0, 4))
  const dates = Array.from(
    { length: year - Math.min(year, firstYear) },
    (_, index) => String(year - index - 1).padStart(4, '0') + today.slice(4),
  )
  return resurfacing(
    db,
    await table
      .where('date')
      .anyOf(dates)
      .reverse()
      .filter((row) => isAnniversary(row.date, today))
      .toArray(),
  )
}

export function photoEvent(row: Photo) {
  if (row.hidden) return undefined
  return {
    source: 'memories' as const,
    sourceId: row.id,
    kind: 'photograph' as const,
    date: row.date,
    arcId: photoArc(row),
  }
}
