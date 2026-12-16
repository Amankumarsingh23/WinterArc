import { youtubeId, youtubeUrl } from '../../core/youtube'
import { schemas, type Row, type WinterDB } from '../../core/database'

export const mediaTypes = schemas.media.shape.type.options
export const statuses = schemas.media.shape.status.options
export type Title = Row<'media'>
export type Screening = Row<'watch'>
export const isSeries = (title: Title) =>
  ['TV series', 'Web series', 'Anime'].includes(title.type)

export async function findYoutubeTitles(db: WinterDB, ids: Set<string>) {
  const matches = new Map<string, Pick<Title, 'id' | 'title'>>()
  if (!ids.size) return matches
  await db.rows('media').each((row) => {
    const id = youtubeId(row.reference)
    if (id && ids.has(id) && !matches.has(id))
      matches.set(id, { id: row.id, title: row.title })
  })
  return matches
}

export function validateTitle(value: Title) {
  const row = schemas.media.parse(value)
  const video = youtubeId(row.reference)
  if (row.type === 'YouTube Video' && row.reference && !video)
    throw Error('Enter a valid YouTube video link.')
  if (row.type === 'YouTube Video' && video) row.reference = youtubeUrl(video)
  return row
}

export async function saveTitle(db: WinterDB, value: Title) {
  const row = validateTitle(value)
  const media = db.rows('media')
  await db.transaction('rw', [media, db.rows('arcs')], async () => {
    if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
      throw Error('The catalogue arc no longer exists.')
    const id = youtubeId(row.reference)
    const previous = await media.get(row.id)
    if (
      id &&
      youtubeId(previous?.reference) !== id &&
      (await findYoutubeTitles(db, new Set([id]))).has(id)
    )
      throw Error('This YouTube video is already in your catalogue.')
    await media.put(row)
  })
}

export async function saveYoutubeBatch(db: WinterDB, values: Title[]) {
  const rows = values.map(validateTitle)
  const ids = new Set(
    rows
      .map((row) => youtubeId(row.reference))
      .filter((id) => id !== undefined),
  )
  if (
    !rows.length ||
    rows.some((row) => row.type !== 'YouTube Video' || row.arcId) ||
    rows.length !== ids.size
  )
    throw Error('Each selected entry needs its own valid YouTube link.')
  const media = db.rows('media')
  await db.transaction('rw', [media], async () => {
    if ((await findYoutubeTitles(db, ids)).size)
      throw Error(
        'A selected video is already in your catalogue. Fetch again to check duplicates.',
      )
    await media.bulkAdd(rows)
  })
}

export async function saveScreening(db: WinterDB, value: Screening) {
  const row = schemas.watch.parse(value)
  await db.transaction(
    'rw',
    [db.rows('watch'), db.rows('media'), db.rows('arcs')],
    async () => {
      if (!(await db.rows('media').get(row.mediaId)))
        throw Error('Choose an existing title.')
      if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
        throw Error('The arc no longer exists.')
      await db.rows('watch').put(row)
    },
  )
}

export async function removeScreening(db: WinterDB, id: string) {
  await db.rows('watch').delete(id)
}

export async function removeTitle(db: WinterDB, id: string, arcId: string) {
  return db.transaction(
    'rw',
    [db.rows('watch'), db.rows('media'), db.rows('cinemaAwards')],
    async () => {
      const title = await db.rows('media').get(id)
      const screenings = await db
        .rows('watch')
        .where('mediaId')
        .equals(id)
        .toArray()
      if (
        title?.arcId !== arcId ||
        screenings.some((row) => row.arcId !== arcId) ||
        (await db.rows('cinemaAwards').where('mediaId').equals(id).count())
      )
        throw Error(
          'This title has lifetime links. Change its status to Archived instead.',
        )
      await db.rows('watch').bulkDelete(screenings.map((row) => row.id))
      await db.rows('media').delete(id)
      return screenings
    },
  )
}

export async function restoreTitle(
  db: WinterDB,
  title: Title,
  screenings: Screening[],
) {
  await db.transaction(
    'rw',
    [db.rows('watch'), db.rows('media'), db.rows('arcs')],
    async () => {
      if (await db.rows('media').get(title.id))
        throw Error('This title already exists.')
      await saveTitle(db, title)
      for (const row of screenings) await saveScreening(db, row)
    },
  )
}

export async function lobby(db: WinterDB) {
  const [watching, recent, completed, queue, reviewed, cycles] =
    await Promise.all([
      db.rows('media').where('status').equals('Watching').limit(6).toArray(),
      db.rows('watch').orderBy('date').reverse().limit(12).toArray(),
      db.rows('media').orderBy('completed').reverse().limit(6).toArray(),
      db.rows('media').where('status').equals('Watchlist').limit(6).toArray(),
      db
        .rows('media')
        .orderBy('updated')
        .reverse()
        .filter((row) => Boolean(row.review))
        .limit(6)
        .toArray(),
      db
        .rows('watch')
        .where('[outcome+date]')
        .between(['completed', '0000'], ['completed', '9999'], true, true)
        .reverse()
        .limit(6)
        .toArray(),
    ])
  const titles = await db
    .rows('media')
    .bulkGet(recent.map((row) => row.mediaId))
  const cycleTitles = await db
    .rows('media')
    .bulkGet(cycles.map((row) => row.mediaId))
  return {
    watching,
    recent,
    completed,
    queue,
    reviewed,
    titles,
    cycles,
    cycleTitles,
  }
}

export type DiaryFilters = { from?: string; to?: string; arc?: string }
export function diary(
  db: WinterDB,
  { from, to, arc }: DiaryFilters,
  limit: number,
  ids?: Set<string>,
) {
  const rows = arc
    ? db
        .rows('watch')
        .where('[arcId+date]')
        .between([arc, from || '0000'], [arc, to || '9999'], true, true)
    : db
        .rows('watch')
        .where('date')
        .between(from || '0000', to || '9999', true, true)
  const filtered = rows.reverse().filter((row) => !ids || ids.has(row.mediaId))
  return (Number.isFinite(limit) ? filtered.limit(limit) : filtered).toArray()
}

export async function saveAward(db: WinterDB, value: Row<'cinemaAwards'>) {
  const row = schemas.cinemaAwards.parse(value)
  await db.transaction(
    'rw',
    [db.rows('media'), db.rows('cinemaAwards')],
    async () => {
      if (row.mediaId && !(await db.rows('media').get(row.mediaId)))
        throw Error('Choose an existing title.')
      await db.rows('cinemaAwards').put(row)
    },
  )
}
