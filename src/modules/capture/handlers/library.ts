import { schemas, type WinterDB } from '../../../core/database'
import { stampRow } from '../../../core/identity'
import { saveBook, saveCommonplace, saveSession, removeSession } from '../../library/repository'
import { activeJourney, position } from '../../library/reading-model'
import { fold, line, num, stamp, str, type HandlerSet } from '../kernel'

const arcLine = async (db: WinterDB, arcId: unknown) => {
  const arc = typeof arcId === 'string' ? await db.rows('arcs').get(arcId) : undefined
  return { arc, lines: line('Arc', arc?.name ?? (arcId ? 'Unavailable arc' : 'Outside any arc')) }
}

export const handlers: HandlerSet = {
  'library.book.add': {
    tables: ['books', 'arcs', 'reading', 'chapters', 'commonplace'],
    async plan(db, { id, values: v, today }) {
      const title = str(v.title)!, author = str(v.author) ?? ''
      const same = await db.rows('books').filter((b) => fold(b.title) === fold(title) && fold(b.author) === fold(author)).limit(3).toArray()
      const row = {
        ...stampRow(id), title, author, category: v.category as never, total: num(v.total) ?? 0, starting: 0, current: 0,
        start: str(v.start) ?? today, status: (v.status as 'Planned' | 'Reading') ?? 'Planned',
      }
      schemas.books.parse(row)
      return {
        lines: [...line('Title', title), ...line('Author', author || 'Not given'), ...line('Category', row.category), ...line('Status', row.status === 'Planned' ? 'Planned (wishlist)' : row.status), ...line('Total pages', row.total || 'Unknown')],
        date: row.start,
        duplicates: same.map((b) => ({ title: b.title + (b.author ? ' · ' + b.author : ''), href: '/atlas/library/book/' + encodeURIComponent(b.id) })),
        observed: [],
        write: (db) => saveBook(db, row),
      }
    },
    async dependants(db, r) {
      const used = (await db.rows('reading').where('bookId').equals(r.id).count()) + (await db.rows('chapters').where('bookId').equals(r.id).count()) + (await db.rows('commonplace').where('bookId').equals(r.id).count())
      return used ? 'Sessions or notes now belong to this book.' : undefined
    },
    undo: async (db, r) => { await db.rows('books').delete(r.id) },
  },
  'library.session.create': {
    tables: ['books', 'arcs', 'reading', 'chapters'],
    async plan(db, { id, values: v }) {
      const book = await db.rows('books').get(String(v.bookId))
      if (!book) return { lines: [], blocked: 'Choose a book from your Library.', observed: ['missing'], write: async () => {} }
      const sessions = await db.rows('reading').where('bookId').equals(book.id).toArray()
      const active = activeJourney(book)
      const journey = active && String(v.date) >= active.start ? active : undefined
      const from = position(book, sessions,journey)
      const to = num(v.to) ?? from
      if (to < from) throw Error('The last page is before your current page (' + from + '). Correct your place in Library instead.')
      const explicit = num(v.pages)
      const pages = explicit ?? Math.max(0, to - from)
      if (!pages && !num(v.minutes) && !str(v.notes)) throw Error('Enter pages, time or a note.')
      const { lines } = await arcLine(db, v.arcId)
      const row = { ...stampRow(id), arcId: str(v.arcId), bookId: book.id, journeyId:journey?.id, date: String(v.date), from, to, pages, pagesRecorded: explicit !== undefined || pages > 0, minutes: num(v.minutes), position: 'advance' as const, notes: str(v.notes), chapters: [] }
      const same = sessions.filter((s) => s.date === row.date)
      return {
        lines: [...line('Book', book.title), ...line('Journey',journey?.kind), ...line('Date', row.date), ...line('Pages', pages ? pages + (explicit === undefined ? ' (from page ' + from + ' to ' + to + ')' : '') : 'Not recorded'), ...line('Your place', to === from ? 'Stays at page ' + from : 'Moves to page ' + to, { provenance: 'resolved' }), ...line('Minutes', row.minutes), ...lines, ...line('Notes', row.notes)],
        date: row.date,
        notices: same.length ? ['You already recorded ' + same.length + ' session' + (same.length > 1 ? 's' : '') + ' of this book that day. This one is added as well.'] : [],
        observed: ['book:' + stamp(book), 'sessions:' + sessions.length],
        write: (db) => saveSession(db, row),
      }
    },
    undo: async (db, r) => { await removeSession(db, r.id) },
  },
  'library.commonplace.create': {
    tables: ['books', 'chapters', 'commonplace'],
    async plan(db, { id, values: v }) {
      const book = await db.rows('books').get(String(v.bookId))
      if (!book) return { lines: [], blocked: 'Choose a book from your Library.', observed: ['missing'], write: async () => {} }
      const active = activeJourney(book)
      const journey = active && String(v.date) >= active.start ? active : undefined
      const tags = [...new Set(str(v.tags)?.split(',').map(t => t.trim()).filter(Boolean))]
      if (tags.length > 30) throw Error('Use up to 30 tags.')
      const row = { ...stampRow(id), bookId: book.id, journeyId: journey?.id, commentary: str(v.commentary), tags, kind: v.kind as 'Passage', text: String(v.text), page: num(v.page), date: String(v.date) }
      return {
        lines: [...line('Book', book.title), ...line('Journey', journey?.kind), ...line('Kind', row.kind), ...line('Text', row.text), ...line('Commentary', row.commentary), ...line('Tags', tags.join(', ')), ...line('Page', row.page), ...line('Date', row.date)],
        date: row.date, observed: ['book:' + stamp(book)], write: (db) => saveCommonplace(db, row),
      }
    },
    undo: async (db, r) => { await db.rows('commonplace').delete(r.id) },
  },
}
