import type { Row } from './database'

export function validReadingRange(book: Row<'books'>, row: Row<'reading'>) {
  const journey = book.journeys?.find((j) => j.id === row.journeyId)
  if (
    row.journeyId !== undefined &&
    (!journey ||
      row.date < journey.start ||
      (journey.completed && row.date > journey.completed))
  )
    return false
  const total = journey?.editionId
    ? book.editions?.find((e) => e.id === journey.editionId)?.total
    : book.total
  return total !== undefined && (!total || Math.max(row.from, row.to) <= total)
}
