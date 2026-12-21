import { shift } from '../../core/dates'
import type { Session } from './repository'
import { activeMs, durationMinutes } from './timer'

export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const periods = ['Morning', 'Afternoon', 'Evening', 'Night']
const weekday = (date: string) =>
  (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7
export const monday = (date: string) => shift(date, -weekday(date))
const period = (h: number) =>
  h < 6 ? 3 : h < 12 ? 0 : h < 17 ? 1 : h < 21 ? 2 : 3

function bucket() {
  return { minutes: 0, timed: 0, pages: 0, eligible: 0, pageMinutes: 0 }
}
export type Summary = ReturnType<typeof bucket>
export const speed = (b: Summary) =>
  b.pageMinutes ? (b.pages * 60) / b.pageMinutes : undefined
function add(b: Summary, row: Session, minutes?: number) {
  if (minutes === undefined) return
  b.minutes += minutes
  b.timed++
  if (minutes > 0 && row.pagesRecorded !== false) {
    b.eligible++
    b.pageMinutes += minutes
    b.pages += row.pages
  }
}

export function rhythm(rows: Session[], boundary = 0) {
  const grid = weekdays.map(() => Array<number>(24).fill(0))
  const bands = periods.map(bucket)
  const books = new Map<string, Summary>()
  const weeks = new Map<string, Summary>()
  const durations: number[] = []
  const formats = new Map<string, Intl.DateTimeFormat>()
  let longest = 0,
    manual = 0,
    measured = 0,
    mapped = 0,
    corrected = 0,
    oversized = 0
  for (const row of rows) {
    const minutes = durationMinutes(row)
    if (minutes === undefined) continue
    durations.push(minutes)
    const week = monday(row.date)
    const book = books.get(row.bookId) ?? bucket()
    const trend = weeks.get(week) ?? bucket()
    add(book, row, minutes)
    add(trend, row, minutes)
    books.set(row.bookId, book)
    weeks.set(week, trend)
    const clock = row.timing
    if (!clock) {
      manual += minutes
      continue
    }
    measured += minutes
    let format = formats.get(clock.zone)
    if (!format) {
      format = new Intl.DateTimeFormat('en-GB', {
        timeZone: clock.zone,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
      formats.set(clock.zone, format)
    }
    function local(ms: number) {
      const parts = format!.formatToParts(ms)
      const get = (key: string) => parts.find((p) => p.type === key)!.value
      return {
        day: weekdays.indexOf(get('weekday')),
        hour: Number(get('hour')),
        minute: Number(get('minute')),
      }
    }
    add(bands[period(local(clock.start).hour)], row, minutes)
    // A duration correction does not tell us which particular minutes were spent away.
    if (row.minutes !== Math.round(activeMs(clock) / 60000)) {
      corrected++
      continue
    }
    if (minutes > 7 * 24 * 60) {
      oversized++
      continue
    }
    if (minutes > 0) mapped++
    for (const [start, end] of clock.intervals) {
      longest = Math.max(longest, (end - start) / 60000)
      let cursor = start
      while (cursor < end) {
        const { day, hour, minute } = local(cursor)
        const until = Math.min(
          end,
          cursor + (60 - minute) * 60000 - (cursor % 60000),
        )
        grid[(day + (hour < boundary ? 6 : 0)) % 7][hour] +=
          (until - cursor) / 60000
        cursor = until
      }
    }
  }
  durations.sort((a, b) => a - b)
  const mid = Math.floor(durations.length / 2)
  const median = durations.length
    ? (durations[mid] + durations[Math.floor((durations.length - 1) / 2)]) / 2
    : undefined
  const ranked = bands
    .map((b, i) => ({ i, count: b.eligible, pace: speed(b) ?? 0 }))
    .filter((b) => b.count >= 3)
    .sort((a, b) => b.pace - a.pace)
  const fastest =
    ranked.length >= 2 && ranked[0].pace > ranked[1].pace
      ? periods[ranked[0].i]
      : undefined
  return {
    grid,
    bands,
    books,
    weeks,
    median,
    longest,
    manual,
    measured,
    mapped,
    corrected,
    oversized,
    fastest,
  }
}
