import type { Row, WinterDB } from '../../core/database'
import { distance, shift } from '../../core/dates'
import { historicalBounds } from '../../core/life-schema'
import { addMonths, fullDate, monthRange, type Range } from '../calendar/dates'
import { earliest } from '../evidence/values'
import { standardWorlds } from '../evidence/scopes'

/**
 * The periods a retrospective can cover. Every boundary is an inclusive civil date in the workspace's time zone.
 * An address names a period: `year/2031`, `quarter/2031-2`, `month/2031-05`, `birthday/2031`, `arc/<id>`,
 * `chapter/<id>`, `custom/2031-01-01..2031-03-10` or `lifetime/all`.
 */
export const periodKinds = ['year', 'quarter', 'month', 'birthday', 'arc', 'chapter', 'custom', 'lifetime'] as const
export type PeriodKind = (typeof periodKinds)[number]
/** complete: over. unfinished: counted up to `through`. future: nothing can have happened yet. */
export type PeriodState = 'complete' | 'unfinished' | 'future'
export type Part = Range & { key: string; label: string; short: string; ahead: boolean }
export type Span = Range & {
  kind: PeriodKind
  key: string
  /** What the cover says: "2031", "May 2031" or the name of an arc. */
  title: string
  /** The exact dates in words. */
  dates: string
  days: number
  state: PeriodState
  /** The last day that can be counted. Absent for a future period. */
  through?: string
  /** An arc owns the records linked to it. Everything else only happened during it. */
  arcId?: string
  parts: Part[]
  partName: 'day' | 'week' | 'month' | 'year'
}
const words = (day: string, year = true) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(year && { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'))
const named = (day: string, month: 'long' | 'short') => new Intl.DateTimeFormat('en-GB', { month, timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'))
export const rangeWords = ({ from, to }: Range) => (from === to ? words(from) : words(from, from.slice(0, 4) !== to.slice(0, 4)) + ' to ' + words(to))

/**
 * The parts a period falls into: what the twelve windows become when it is not a year. `anchor` is the day a
 * birthday year counts its months from, so that a birthday on the 29th, 30th or 31st does not drift.
 */
export function partsOf(range: Range, today: string, anchor?: { day: string; months: number }): Pick<Span, 'parts' | 'partName'> {
  const days = distance(range.from, range.to) + 1
  const cut = (parts: (Range & { label: string; short: string })[]): Part[] => parts.map((p) => ({ ...p, key: p.from, from: p.from < range.from ? range.from : p.from, to: p.to > range.to ? range.to : p.to, ahead: p.from > today }))
  if (days <= 14)
    return { partName: 'day', parts: cut(Array.from({ length: days }, (_, i) => { const d = shift(range.from, i); return { from: d, to: d, label: words(d), short: String(Number(d.slice(8))) } })) }
  if (days <= 45) {
    const list = Array.from({ length: Math.ceil(days / 7) }, (_, i) => ({ from: shift(range.from, i * 7), to: shift(range.from, i * 7 + 6) }))
    return { partName: 'week', parts: cut(list.map((p) => ({ ...p, label: 'The week from ' + words(p.from, false), short: Number(p.from.slice(8)) + ' ' + named(p.from, 'short') }))) }
  }
  if (days <= 750) {
    const list: Range[] = []
    for (let i = 0, from = range.from; from <= range.to; i++) {
      const next = anchor ? addMonths(anchor.day, anchor.months + i + 1) : shift(monthRange(from).to, 1)
      list.push({ from, to: shift(next, -1) })
      from = next
    }
    // Names repeat in a period longer than a year, so those carry the year as well.
    const long = list.length > 12
    return { partName: 'month', parts: cut(list.map((p) => ({ ...p, label: anchor && !p.from.endsWith('-01') ? 'The month from ' + words(p.from) : named(p.from, 'long') + ' ' + p.from.slice(0, 4), short: named(p.from, 'short') + (long ? ' ’' + p.from.slice(2, 4) : '') }))) }
  }
  const years = Array.from({ length: Number(range.to.slice(0, 4)) - Number(range.from.slice(0, 4)) + 1 }, (_, i) => String(Number(range.from.slice(0, 4)) + i).padStart(4, '0'))
  return { partName: 'year', parts: cut(years.map((y) => ({ ...historicalBounds(y), label: y, short: y }))) }
}
export function spanOf(kind: PeriodKind, key: string, title: string, range: Range, today: string, extra: { arcId?: string; anchor?: { day: string; months: number } } = {}): Span {
  const state: PeriodState = range.from > today ? 'future' : range.to > today ? 'unfinished' : 'complete'
  return {
    ...range, kind, key, title, dates: rangeWords(range), days: distance(range.from, range.to) + 1, state,
    ...(state !== 'future' && { through: range.to > today ? today : range.to }), ...(extra.arcId && { arcId: extra.arcId }), ...partsOf(range, today, extra.anchor),
  }
}
/**
 * From one birthday to the day before the next. Someone born on 29 February has it on 28 February in the other
 * years. The birthday is always given by the owner: Atlas never works one out.
 */
export function birthdayYear(born: string, year: number): { range: Range; anchor: { day: string; months: number } } | undefined {
  if (!fullDate(born) || !Number.isInteger(year) || year < Number(born.slice(0, 4)) || year > 9998) return undefined
  const months = (year - Number(born.slice(0, 4))) * 12
  return { range: { from: addMonths(born, months), to: shift(addMonths(born, months + 12), -1) }, anchor: { day: born, months } }
}

const ranged = (row: { start?: string; end?: string }, today: string): Range | undefined => {
  if (!row.start) return undefined
  const from = historicalBounds(row.start).from, to = row.end ? historicalBounds(row.end).to : today < from ? from : today
  return { from, to }
}
export type Asked = { today: string; born?: string }
/** One period from its address, or nothing when the address is not a period Atlas can show. */
export async function readPeriod(db: WinterDB, kind: string, key: string, { today, born }: Asked): Promise<Span | undefined> {
  switch (kind as PeriodKind) {
    case 'year':
      return /^[1-9]\d{3}$/.test(key) ? spanOf('year', key, key, historicalBounds(key), today) : undefined
    case 'month':
      return fullDate(key + '-01') ? spanOf('month', key, named(key + '-01', 'long') + ' ' + key.slice(0, 4), historicalBounds(key), today) : undefined
    case 'quarter': {
      const [, year, q] = /^([1-9]\d{3})-([1-4])$/.exec(key) ?? []
      if (!q) return undefined
      const first = year + '-' + String(Number(q) * 3 - 2).padStart(2, '0') + '-01', last = monthRange(addMonths(first, 2)).to
      return spanOf('quarter', key, named(first, 'long') + ' to ' + named(last, 'long') + ' ' + year, { from: first, to: last }, today)
    }
    case 'birthday': {
      const found = born && /^\d{4}$/.test(key) ? birthdayYear(born, Number(key)) : undefined
      return found && spanOf('birthday', key, 'Birthday to birthday, ' + key, found.range, today, { anchor: found.anchor })
    }
    case 'custom': {
      const [from, to] = key.split('..')
      return to && fullDate(from) && fullDate(to) && from <= to ? spanOf('custom', key, rangeWords({ from, to }), { from, to }, today) : undefined
    }
    case 'arc': {
      const row = await db.rows('arcs').get(key), range = row && ranged(row, today)
      return row && range && spanOf('arc', key, row.name, range, today, { arcId: row.id })
    }
    case 'chapter': {
      const row: Row<'lifeEntries'> | undefined = await db.rows('lifeEntries').get(key), range = row?.kind === 'Chapter' ? ranged(row, today) : undefined
      return row && range && spanOf('chapter', key, row.title, range, today)
    }
    case 'lifetime': {
      const first = await earliest(db, standardWorlds)
      return spanOf('lifetime', 'all', 'Everything so far', { from: first && first < today ? first : today, to: today }, today)
    }
    default:
      return undefined
  }
}
