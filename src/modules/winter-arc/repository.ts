import {
  localDay,
  newId,
  preferences,
  shift,
  stampRow,
  WinterDB,
  type Row,
} from './model'

const dbs = [new WinterDB(), new WinterDB(true)] as const

export const winterWorkspace = (demo: boolean) => dbs[Number(demo)]

export async function seedDemo(db: WinterDB) {
  await db.transaction('rw', db.tables, async () => {
    if (await db.rows('arcs').count()) return
    const prefs = preferences(),
      today = localDay(prefs.zone),
      start = shift(today, -17),
      arcId = newId()
    await db
      .rows('arcs')
      .add({ ...stampRow(arcId), name: 'Winter Arc', start, archived: false })
    await db
      .rows('settings')
      .add({ ...prefs, active: arcId, daily: 4, weekly: 20 })
    const books: Row<'books'>[] = [
      {
        ...stampRow(),
        arcId,
        title: 'The Pragmatic Programmer',
        author: 'David Thomas & Andrew Hunt',
        category: 'Technical',
        total: 352,
        starting: 0,
        current: 60,
        start,
        status: 'Reading',
      },
      {
        ...stampRow(),
        arcId,
        title: 'A Psalm for the Wild-Built',
        author: 'Becky Chambers',
        category: 'Literature',
        total: 160,
        starting: 0,
        current: 34,
        start,
        status: 'Reading',
      },
    ]
    await db.rows('books').bulkAdd(books)
    const movie: Row<'media'> = {
      ...stampRow(),
      arcId,
      title: 'Midnight Diner',
      type: 'TV series',
      status: 'Watching',
      season: 1,
      episode: 4,
    }
    await db.rows('media').add(movie)
    const days = [-16, -15, -14, -12, -8, -7, -6, -5, -4, -2, -1, 0]
    for (const [i, offset] of days.entries()) {
      const date = shift(today, offset),
        base = { ...stampRow(), arcId, date }
      const book = books[i % 2]
      const from = i * 6,
        to = from + 12 + i
      await db.rows('reading').add({
        ...base,
        bookId: book.id,
        from,
        to,
        pages: to - from,
        chapters: [],
      })
      if (i % 2 === 0 || offset === 0)
        await db.rows('dsa').add({
          ...base,
          mode: 'Quick',
          count: 2 + (i % 5),
          topic: i % 2 ? 'Graphs' : 'Arrays',
        })
      if (i % 3 === 0 || offset === 0)
        await db
          .rows('watch')
          .add({ ...base, mediaId: movie.id, minutes: 22 + i, episodes: 1 })
      if (i % 2 === 0 || offset === 0)
        await db
          .rows('weight')
          .add({ ...base, kg: Math.round((67.4 + i * 0.06) * 100) / 100 })
    }
    await db.rows('reading').add({
      ...stampRow(),
      arcId,
      date: today,
      bookId: books[0].id,
      from: 99,
      to: 123,
      pages: 24,
      chapters: [],
    })
    await db.rows('journal').add({
      ...stampRow(),
      arcId,
      date: today,
      mood: 'Calm',
      moment: 'Tea on the balcony after sunset.',
    })
  })
}
