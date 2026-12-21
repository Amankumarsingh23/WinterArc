import { schemas, type Row, type WinterDB } from '../../core/database'

export type Book = Row<'books'>
export type Session = Row<'reading'>
export type Chapter = Row<'chapters'>
export type Goal = Row<'readingGoals'>
export type Commonplace = Row<'commonplace'>
export const bookCategories = schemas.books.shape.category.options
export const bookStatuses = schemas.books.shape.status.options

export function readingContext(db: WinterDB) {
  return db.transaction(
    'r',
    [
      db.rows('books'),
      db.rows('reading'),
      db.rows('arcs'),
      db.rows('settings'),
      db.rows('readingGoals'),
    ],
    async () => {
      const [books, sessions, arcs, preferences, goals] = await Promise.all([
        db.rows('books').toArray(),
        db.rows('reading').orderBy('date').toArray(),
        db.rows('arcs').orderBy('start').toArray(),
        db.rows('settings').get('preferences'),
        db.rows('readingGoals').toArray(),
      ])
      return { books, sessions, arcs, preferences, goals }
    },
  )
}

export function bookDetails(db: WinterDB, id: string) {
  return db.transaction(
    'r',
    [db.rows('chapters'), db.rows('commonplace')],
    async () => ({
      chapters: await db
        .rows('chapters')
        .where('bookId')
        .equals(id)
        .sortBy('number'),
      entries: (
        await db.rows('commonplace').where('bookId').equals(id).sortBy('date')
      ).reverse(),
    }),
  )
}

// New, unlinked catalogue rows have no prior sessions or chapter bounds.
export async function addNewBooks(db: WinterDB, rows: Book[]) {
  const books = rows.map((row) => schemas.books.parse(row))
  if (books.some((book) => book.arcId))
    throw Error('Use saveBook for arc-linked records.')
  await db.rows('books').bulkAdd(books)
}

export async function saveBook(db: WinterDB, input: Book) {
  const book = schemas.books.parse(input)
  await db.transaction(
    'rw',
    [
      db.rows('arcs'),
      db.rows('books'),
      db.rows('reading'),
      db.rows('chapters'),
    ],
    async () => {
      const old = await db.rows('books').get(book.id)
      if (old && old.arcId !== book.arcId)
        throw Error('Keep the original arc association for this book.')
      if (book.arcId && !(await db.rows('arcs').get(book.arcId)))
        throw Error('The original arc no longer exists.')
      if (book.total) {
        const [sessions, chapters] = await Promise.all([
          db.rows('reading').where('bookId').equals(book.id).toArray(),
          db.rows('chapters').where('bookId').equals(book.id).toArray(),
        ])
        if (
          sessions.some((row) => Math.max(row.from, row.to) > book.total) ||
          chapters.some((row) => row.last > book.total)
        )
          throw Error(
            'The total is smaller than an existing session or chapter.',
          )
      }
      await db.rows('books').put(book)
    },
  )
}

export async function saveSession(
  db: WinterDB,
  value: Session,
  revision?: number,
) {
  const row = schemas.reading.parse(value)
  await db.transaction(
    'rw',
    [
      db.rows('arcs'),
      db.rows('books'),
      db.rows('chapters'),
      db.rows('reading'),
      ...(revision === undefined ? [] : [db.rows('settings')]),
    ],
    async () => {
      if (revision !== undefined) {
        const settings = await db.rows('settings').get('preferences')
        const timer = settings?.readingTimer
        if (
          !timer ||
          timer.id !== row.id ||
          timer.bookId !== row.bookId ||
          timer.revision !== revision ||
          timer.end === undefined ||
          (await db.rows('reading').get(row.id))
        )
          throw Error(
            'This timer changed. Close this review and check the Reading Room.',
          )
        await db.rows('settings').update('preferences', {
          readingTimer: undefined,
          updated: new Date().toISOString(),
        })
      }
      if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
        throw Error('The arc no longer exists.')
      const book = await db.rows('books').get(row.bookId)
      const chapters = await db.rows('chapters').bulkGet(row.chapters)
      if (
        !book ||
        (book.total > 0 && Math.max(row.from, row.to) > book.total) ||
        chapters.some((chapter) => chapter?.bookId !== row.bookId)
      )
        throw Error('Choose a book and valid pages or chapters.')
      await db.rows('reading').put(row)
    },
  )
}

export function removeSession(db: WinterDB, id: string) {
  return db.rows('reading').delete(id)
}

export async function saveChapter(db: WinterDB, value: Chapter) {
  const chapter = schemas.chapters.parse(value)
  await db.transaction(
    'rw',
    [db.rows('books'), db.rows('chapters')],
    async () => {
      const book = await db.rows('books').get(chapter.bookId)
      if (!book || (book.total > 0 && chapter.last > book.total))
        throw Error('Enter a page range within this book.')
      if (
        await db
          .rows('chapters')
          .where('bookId')
          .equals(chapter.bookId)
          .filter(
            (row) => row.id !== chapter.id && row.number === chapter.number,
          )
          .count()
      )
        throw Error('That chapter number already exists.')
      await db.rows('chapters').put(chapter)
    },
  )
}

export async function saveGoal(db: WinterDB, input: Goal) {
  const goal = schemas.readingGoals.parse(input)
  await db.transaction(
    'rw',
    [db.rows('books'), db.rows('readingGoals')],
    async () => {
      if (goal.kind === 'book' && !(await db.rows('books').get(goal.bookId!)))
        throw Error('Choose a book for this goal.')
      await db.rows('readingGoals').put(goal)
    },
  )
}

export async function saveCommonplace(db: WinterDB, input: Commonplace) {
  const item = schemas.commonplace.parse(input)
  await db.transaction(
    'rw',
    [db.rows('books'), db.rows('chapters'), db.rows('commonplace')],
    async () => {
      const book = await db.rows('books').get(item.bookId)
      if (
        !book ||
        (item.page && book.total && item.page > book.total) ||
        (item.chapterId &&
          (await db.rows('chapters').get(item.chapterId))?.bookId !== book.id)
      )
        throw Error('Choose a source in this book.')
      await db.rows('commonplace').put(item)
    },
  )
}
