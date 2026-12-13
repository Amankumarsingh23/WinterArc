import { distance, shift } from '../../core/dates'
import { historicalBounds } from '../../core/life-schema'
import type { Row } from '../../core/database'

export type Range = { from: string; to: string }
export const calendarViews = [
  'Day',
  'Week',
  'Month',
  'Year',
  'Lifetime',
] as const
export type View = (typeof calendarViews)[number]
export const fullDate = (value: string) =>
  /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value
export const within = (day: string, { from, to }: Range) =>
  from <= day && day <= to
export const yearRange = (year: string) => historicalBounds(year.slice(0, 4))
export const monthRange = (day: string) => historicalBounds(day.slice(0, 7))

export function addMonths(day: string, amount: number) {
  const date = new Date(day.slice(0, 7) + '-01T12:00:00Z')
  date.setUTCMonth(date.getUTCMonth() + amount)
  const month = date.toISOString().slice(0, 7)
  return [month + day.slice(7), monthRange(month).to].sort()[0]
}

export function weekRange(day: string) {
  const from = shift(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7))
  return { from, to: shift(from, 6) }
}

export function visibleRange(day: string, view: View): Range {
  switch (view) {
    case 'Day':
      return { from: day, to: day }
    case 'Week':
      return weekRange(day)
    case 'Month':
      return monthRange(day)
    case 'Year':
      return yearRange(day)
    case 'Lifetime':
      return {
        from: yearRange(addMonths(day, -48)).from,
        to: yearRange(addMonths(day, 48)).to,
      }
  }
}

export function stepDate(day: string, view: View, direction: number) {
  return view === 'Day' || view === 'Week'
    ? shift(day, direction * (view === 'Day' ? 1 : 7))
    : addMonths(
        day,
        direction * (view === 'Month' ? 1 : view === 'Year' ? 12 : 108),
      )
}

export function occurrences(row: Row<'calendarEvents'>, range: Range) {
  const end = row.until && row.until < range.to ? row.until : range.to
  if (end < row.date || end < range.from) return []
  const bounds = { from: range.from, to: end }
  if (row.recurrence === 'Once' || row.status !== 'Planned')
    return within(row.date, bounds) ? [row.date] : []
  const points: string[] = []
  if (row.recurrence === 'Weekly') {
    const start = Math.max(0, Math.ceil(distance(row.date, range.from) / 7)) * 7
    for (let day = shift(row.date, start); day <= end; day = shift(day, 7))
      points.push(day)
    return points
  }
  const months =
    (Number(range.from.slice(0, 4)) - Number(row.date.slice(0, 4))) * 12 +
    Number(range.from.slice(5, 7)) -
    Number(row.date.slice(5, 7))
  const interval = row.recurrence === 'Annual' ? 12 : 1
  for (
    let offset = Math.max(0, Math.floor(months / interval)) * interval;
    ;
    offset += interval
  ) {
    const day = addMonths(row.date, offset)
    if (day > end) break
    if (day >= range.from) points.push(day)
  }
  return points
}
