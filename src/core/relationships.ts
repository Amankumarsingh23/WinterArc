import { keys, type Data, type Row } from './database'

export function scope(data: Data, arcId: string): Data {
  const reading = data.reading.filter((row) => row.arcId === arcId)
  const bookIds = new Set(reading.map((row) => row.bookId))
  const books = data.books.filter(
    (book) => book.arcId === arcId || bookIds.has(book.id) || book.journeys?.some(j => j.arcId === arcId),
  )
  for (const book of books) bookIds.add(book.id)
  const watch = data.watch.filter((row) => row.arcId === arcId)
  const mediaIds = new Set(watch.map((row) => row.mediaId))
  const completions = new Map<string, string>()
  for (const row of watch) {
    if (row.outcome === 'completed' && row.date > (completions.get(row.mediaId) ?? ''))
      completions.set(row.mediaId, row.date)
  }
  return {
    ...data,
    ...Object.fromEntries(
      keys
        .filter((k) => k !== 'arcs' && k !== 'settings')
        .map((k) => [
          k,
          data[k].filter((row) => 'arcId' in row && row.arcId === arcId),
        ]),
    ),
    books,
    chapters: data.chapters.filter((chapter) => bookIds.has(chapter.bookId)),
    reading,
    watch,
    memories: data.memories.filter((row) => row.arcId === arcId && row.kind !== 'gallery'),
    photoCollections: data.photoCollections.filter((row) => row.kind === 'album' && row.hidden),
    media: data.media.filter((row) => row.arcId === arcId || mediaIds.has(row.id)).map((row) => {
      const completed = completions.get(row.id)
      if (completed) return { ...row, completed, status: 'Completed' }
      if (row.arcId !== arcId && row.status === 'Completed')
        return { ...row, completed: undefined, status: 'Watching' }
      return row
    }),
  }
}
export const privatePhotoIds = (data: Pick<Data, 'photoCollections' | 'memories'>) =>
  new Set([
    ...data.memories.filter((row) => row.hidden).map((row) => row.id),
    ...data.photoCollections.filter((row) => row.kind === 'album' && row.hidden).flatMap((row) => row.photos),
  ])
export const problemKey = (r: Row<'dsa'>) =>
  [r.platform?.trim().toLowerCase(), r.title?.trim().toLowerCase()].join(':')
