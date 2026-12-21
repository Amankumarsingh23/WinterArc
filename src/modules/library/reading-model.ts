import { durationMinutes } from './timer'
import type { Book, Goal, Session } from './repository'
import { distance, shift } from '../../core/dates'

export function chronological(a: Session, b: Session) {
  return (
    a.date.localeCompare(b.date) ||
    a.created.localeCompare(b.created) ||
    a.id.localeCompare(b.id)
  )
}

export function positionAfter(page: number, session: Session) {
  if (session.position === 'reread') return page
  if (session.position === 'set') return session.to
  return Math.max(page, session.to)
}

export type Journey = NonNullable<Book['journeys']>[number]
export const activeJourney = (book: Book) =>
  book.journeys?.find((j) => j.status === 'Reading')
export function position(book: Book, sessions: Session[], journey?: Journey) {
  return sessions
    .filter((row) => row.bookId === book.id && row.journeyId === journey?.id)
    .sort(chronological)
    .reduce(positionAfter, journey?.initial ?? book.current)
}

export function groupReading(sessions: Session[]) {
  const groups = new Map<string, Session[]>()
  for (const row of sessions) {
    const items = groups.get(row.bookId) ?? []
    items.push(row)
    groups.set(row.bookId, items)
  }
  return groups
}

export type ReadingPeriod = { start: string; end: string; arc: string }
export const wholeLibrary: ReadingPeriod = { start: '', end: '', arc: '' }
export const inPeriod = (
  day: string,
  period: Pick<ReadingPeriod, 'start' | 'end'>,
) =>
  (!period.start || day >= period.start) && (!period.end || day <= period.end)

export function readingReport(
  books: Book[],
  sessions: Session[],
  period: ReadingPeriod,
  today: string,
) {
  const bookIndex = new Map(books.map((book) => [book.id, book]))
  const rows = sessions.filter(
    (row) =>
      inPeriod(row.date, period) &&
      (!period.arc ||
        (period.arc === 'outside' ? !row.arcId : row.arcId === period.arc)),
  )
  const active = new Set(rows.map((row) => row.bookId))
  const completed = books.filter(
    (book) =>
      book.status === 'Completed' &&
      (book.completed
        ? inPeriod(book.completed, period)
        : !period.start && !period.end) &&
      (!period.arc ||
        (period.arc === 'outside'
          ? !book.arcId
          : active.has(book.id) || book.arcId === period.arc)),
  )
  const days = new Map<string, number>()
  const weekly = new Map<string, number>()
  const monthly = new Map<string, number>()
  const categories = new Map<string, number>()
  let pages = 0,
    minutes = 0,
    timed = 0,
    measured = 0,
    timedPages = 0,
    pageMinutes = 0,
    first = '',
    last = ''
  for (const row of rows) {
    if (row.pagesRecorded !== false) {
      measured++
      pages += row.pages
      const duration = durationMinutes(row)
      if (duration && duration > 0) {
        timedPages += row.pages
        pageMinutes += duration
      }
    }
    if (row.minutes !== undefined) {
      timed++
      minutes += durationMinutes(row) ?? 0
    }
    if (!first || row.date < first) first = row.date
    if (!last || row.date > last) last = row.date
    days.set(row.date, (days.get(row.date) ?? 0) + row.pages)
    if (row.pagesRecorded === false) continue
    const week = shift(
      row.date,
      -((new Date(row.date + 'T12:00:00Z').getUTCDay() + 6) % 7),
    )
    const month = row.date.slice(0, 7)
    weekly.set(week, (weekly.get(week) ?? 0) + row.pages)
    monthly.set(month, (monthly.get(month) ?? 0) + row.pages)
    const category = bookIndex.get(row.bookId)?.category ?? 'Other'
    categories.set(category, (categories.get(category) ?? 0) + row.pages)
  }
  const beginning = period.start || first
  const calendarDays = beginning
    ? Math.max(
        0,
        distance(beginning, period.end || (last > today ? last : today)) + 1,
      )
    : 0
  return {
    rows,
    completed,
    days,
    weekly,
    monthly,
    categories,
    pages,
    minutes: timed ? minutes : undefined,
    timed,
    measured,
    pace: pageMinutes ? (timedPages * 60) / pageMinutes : undefined,
    perReadingDay: measured && days.size ? pages / days.size : undefined,
    perCalendarDay: measured && calendarDays ? pages / calendarDays : undefined,
  }
}

export function goalValue(goal: Goal, books: Book[], sessions: Session[]) {
  if (goal.kind === 'days')
    return new Set(
      sessions
        .filter(
          (row) =>
            inPeriod(row.date, goal) &&
            (row.position !== 'set' || row.pages > 0 || row.minutes),
        )
        .map((row) => row.date),
    ).size
  if (goal.kind === 'minutes')
    return sessions.reduce(
      (total, row) =>
        total + (inPeriod(row.date, goal) ? (row.minutes ?? 0) : 0),
      0,
    )
  if (goal.kind === 'pages')
    return sessions.reduce(
      (pages, row) =>
        pages +
        (row.pagesRecorded !== false && inPeriod(row.date, goal)
          ? row.pages
          : 0),
      0,
    )
  return books.filter(
    (book) =>
      book.status === 'Completed' &&
      book.completed &&
      inPeriod(book.completed, goal) &&
      (goal.kind !== 'book' || book.id === goal.bookId),
  ).length
}

export function forecast(book: Book, history: Session[], today: string) {
  const recent = history
    .filter(
      (row) =>
        !row.journeyId &&
        row.date >= shift(today, -29) &&
        row.date <= today &&
        row.position !== 'reread',
    )
    .sort(chronological)
  if (
    !book.total ||
    book.status !== 'Reading' ||
    new Set(recent.map((row) => row.date)).size < 3
  )
    return
  const initial = Math.max(book.current, recent[0].from)
  const now = position(book, history)
  const gain = recent.reduce(positionAfter, initial) - initial
  if (gain <= 0 || now >= book.total) return
  const days = Math.ceil(
    ((book.total - now) * (distance(recent[0].date, today) + 1)) / gain,
  )
  if (days <= 3650) return shift(today, days)
}
