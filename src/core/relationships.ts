import { keys, type Data, type Row } from './database'

export function scope(data: Data, arcId: string): Data {
  const reading = data.reading.filter((row) => row.arcId === arcId)
  const bookIds = new Set(reading.map((row) => row.bookId))
  const books = data.books.filter(
    (book) => book.arcId === arcId || bookIds.has(book.id),
  )
  for (const book of books) bookIds.add(book.id)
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
  }
}
export const problemKey = (r: Row<'dsa'>) =>
  [r.platform?.trim().toLowerCase(), r.title?.trim().toLowerCase()].join(':')
