import { schemas, type WinterDB } from '../../core/database'
import type { Book } from './repository'

export function collectionNames(books: Book[]) {
  return [...new Set(books.flatMap((b) => b.collections ?? []))].sort((a, b) =>
    a.localeCompare(b),
  )
}

export async function changeCollection(
  db: WinterDB,
  previous: string,
  name: string,
  initial: Set<string>,
  selected: Set<string>,
) {
  const table = db.rows('books')
  const label = name.trim()
  if (!label || label.length > 80)
    throw Error('Enter a collection name up to 80 characters.')
  if (!previous && !selected.size)
    throw Error('Select a book to begin this collection.')
  await db.transaction('rw', table, async () => {
    const books = await table.toArray()
    if (
      selected.size &&
      collectionNames(books).some(
        (n) => n !== previous && n.toLowerCase() === label.toLowerCase(),
      )
    )
      throw Error('That collection already exists.')
    const current = books.filter((b) => b.collections?.includes(previous))
    if (
      current.length !== initial.size ||
      current.some((b) => !initial.has(b.id)) ||
      books.filter((b) => selected.has(b.id)).length !== selected.size
    )
      throw Error('The shelf changed. Reopen this collection.')
    const updated = new Date().toISOString()
    const changes: Book[] = []
    for (const book of books) {
      const had = initial.has(book.id),
        has = selected.has(book.id)
      if (had === has && (!had || label === previous)) continue
      const collections = (book.collections ?? []).filter((n) => n !== previous)
      if (has) collections.push(label)
      if (collections.length > 100)
        throw Error('A book can belong to up to 100 collections.')
      changes.push(schemas.books.parse({ ...book, collections, updated }))
    }
    if (changes.length) await table.bulkPut(changes)
  })
}

export type Mode = 'Personalized' | 'Short reads' | 'Explore'
const key = (s?: string) => s?.trim().toLowerCase() ?? ''
export function suggest(books: Book[], pool: Book[], mode: Mode) {
  const liked = new Map<string, Book>()
  const read = new Set<string>()
  for (const b of books) {
    const finished =
      b.journeys
        ?.filter((j) => j.status === 'Finished')
        .sort((a, b) => b.completed!.localeCompare(a.completed!)) ?? []
    if (b.status !== 'Completed' && !finished.length) continue
    read.add(b.category)
    const rating =
      finished.find((j) => j.rating !== undefined)?.rating ?? b.rating
    if (!rating || rating < 7) continue
    for (const value of [
      key(b.author) && 'author/' + key(b.author),
      key(b.genre) && 'genre/' + key(b.genre),
      'category/' + b.category,
      ...(b.tags ?? []).filter((t) => key(t)).map((t) => 'tag/' + key(t)),
    ]) {
      if (value && !liked.has(value)) liked.set(value, b)
    }
  }
  return pool
    .filter(
      (b) =>
        b.status === 'Planned' &&
        !b.journeys?.length &&
        !b.completed &&
        (!b.current || b.current === b.starting) &&
        (mode !== 'Short reads' || (b.total > 0 && b.total <= 200)),
    )
    .map((book) => {
      const reasons: string[] = []
      let score = 0
      if (book.priority) {
        score += 100
        reasons.push('Marked as a priority')
      }
      if (book.recommendedBy) {
        score += 2
        reasons.push('Recommended by ' + book.recommendedBy)
      }
      if (mode === 'Short reads') reasons.push(book.total + ' pages')
      if (mode === 'Explore') {
        if (!read.has(book.category)) {
          score += 20
          reasons.push('A new category for you: ' + book.category)
        }
      } else {
        function match(id: string, weight: number, why: string) {
          const source = liked.get(id)
          if (!source) return false
          score += weight
          reasons.push(why + ' · you rated “' + source.title + '” highly')
          return true
        }
        match('author/' + key(book.author), 12, 'Same author')
        match('genre/' + key(book.genre), 6, book.genre ?? '')
        for (const tag of book.tags ?? [])
          if (match('tag/' + key(tag), 5, 'Shared tag: ' + tag)) break
        match('category/' + book.category, 3, book.category)
      }
      if (!reasons.length) reasons.push('From your wishlist')
      return { book, reasons: reasons.slice(0, 3), score }
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (mode === 'Short reads' ? a.book.total - b.book.total : 0) ||
        a.book.title.localeCompare(b.book.title),
    )
}
