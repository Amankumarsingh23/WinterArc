import { shift, distance } from '../../core/dates'
import { historicalBounds } from '../../core/life-schema'
import type { departmentIds, layoutStyles, purposeIds, tones } from '../../core/press-schema'
import type { ReportRange } from '../../core/phase-two-reporting'
import { monthRange, weekRange, yearRange } from '../calendar/dates'
import type { Edition } from './reporting'

/**
 * What an edition is for. A purpose only chooses starting points: the period, the departments, the
 * layout and a working headline. Every figure still comes from the same reports, whatever the purpose.
 */
export type PurposeId = (typeof purposeIds)[number]
export type Department = (typeof departmentIds)[number]
export type LayoutStyle = (typeof layoutStyles)[number]
export type Purpose = {
  id: PurposeId
  label: string
  note: string
  kind: Edition['kind']
  /** The letter before the date in the edition number. */
  prefix: string
  headline: string
  format: Edition['format']
  style: LayoutStyle
  tone: (typeof tones)[number]
  sections: readonly Department[]
}
const everyday: Department[] = ['numbers', 'editorial', 'literary', 'cinema', 'intellectual', 'coding', 'vitality', 'photographs', 'arcs', 'letters', 'back']
export const purposes: readonly Purpose[] = [
  { id: 'daily', label: 'Daily Gazette', note: 'An ordinary day, kept.', kind: 'Custom', prefix: 'G', headline: 'An ordinary day', format: 'Brief', style: 'broadsheet', tone: 'Factual', sections: ['editorial', 'literary', 'cinema', 'intellectual', 'coding', 'vitality', 'photographs', 'back'] },
  { id: 'sunday', label: 'Sunday Edition', note: 'The stories of one week, Monday to Sunday.', kind: 'Custom', prefix: 'W', headline: 'The week', format: 'Classic', style: 'broadsheet', tone: 'Literary', sections: everyday },
  { id: 'monthly', label: 'Monthly Chronicle', note: 'A month in retrospect.', kind: 'Monthly', prefix: 'M', headline: 'A month in review', format: 'Classic', style: 'broadsheet', tone: 'Literary', sections: ['numbers', 'editorial', 'literary', 'cinema', 'coding', 'intellectual', 'vitality', 'photographs', 'arcs', 'letters', 'historical', 'back'] },
  { id: 'annual', label: 'Annual Collector’s Edition', note: 'A yearbook with a cover and a colophon.', kind: 'Annual', prefix: 'Y', headline: 'The year in review', format: 'Collector', style: 'collector', tone: 'Reflective', sections: ['numbers', 'editorial', 'literary', 'cinema', 'coding', 'intellectual', 'vitality', 'photographs', 'arcs', 'letters', 'historical', 'back'] },
  { id: 'birthday', label: 'Birthday Edition', note: 'Another year of life, from one birthday to the eve of the next.', kind: 'Custom', prefix: 'B', headline: 'Another year', format: 'Collector', style: 'journal', tone: 'Reflective', sections: ['editorial', 'photographs', 'numbers', 'life', 'literary', 'cinema', 'intellectual', 'travel', 'dreams', 'letters', 'back'] },
  { id: 'era', label: 'Era Edition', note: 'The story of one chapter of life.', kind: 'Custom', prefix: 'E', headline: 'A chapter of life', format: 'Collector', style: 'collector', tone: 'Reflective', sections: ['editorial', 'life', 'numbers', 'photographs', 'literary', 'cinema', 'intellectual', 'arcs', 'travel', 'back'] },
  { id: 'travel', label: 'Travel Special', note: 'A journey and what was seen on it.', kind: 'Custom', prefix: 'T', headline: 'Away from home', format: 'Classic', style: 'journal', tone: 'Literary', sections: ['editorial', 'travel', 'photographs', 'literary', 'cinema', 'back'] },
  { id: 'intellectual', label: 'Intellectual Review', note: 'Books, concepts and discoveries.', kind: 'Custom', prefix: 'I', headline: 'What I learned', format: 'Classic', style: 'literary', tone: 'Literary', sections: ['editorial', 'literary', 'intellectual', 'ideas', 'coding', 'numbers', 'back'] },
  { id: 'career', label: 'Career Special', note: 'Professional milestones. Read it for confidential work before printing.', kind: 'Custom', prefix: 'C', headline: 'At work', format: 'Classic', style: 'broadsheet', tone: 'Factual', sections: ['editorial', 'career', 'intellectual', 'coding', 'numbers', 'back'] },
  { id: 'custom', label: 'Custom Edition', note: 'Any period, any theme.', kind: 'Custom', prefix: 'D', headline: 'From the archive', format: 'Classic', style: 'broadsheet', tone: 'Literary', sections: everyday },
]
export const purposeById = (id: string | undefined) => purposes.find((p) => p.id === id)
/** Also names editions from before purposes existed. */
export const editionLabel = (row: { purpose?: string; kind: string }) => purposeById(row.purpose)?.label ?? row.kind + ' edition'

/** The period a purpose covers, from the one date the owner gives. */
export function periodFor(id: PurposeId, day: string): ReportRange {
  switch (id) {
    case 'daily': return { from: day, to: day }
    case 'sunday': return weekRange(day)
    case 'monthly': return monthRange(day)
    case 'annual': return yearRange(day)
    case 'birthday': return birthdayYear(day)
    default: return { from: day, to: day }
  }
}
/** The year of life that ended on the eve of this birthday. One born on 29 February starts an ordinary year on 1 March. */
export function birthdayYear(birthday: string): ReportRange {
  const before = String(Number(birthday.slice(0, 4)) - 1).padStart(4, '0') + birthday.slice(4)
  const real = Number.isFinite(Date.parse(before)) && new Date(before).toISOString().slice(0, 10) === before
  return { from: real ? before : before.slice(0, 4) + '-03-01', to: shift(birthday, -1) }
}
/** A chapter's own dates. An open chapter runs to today; a date known only to a month or year keeps its whole span. */
export function chapterPeriod(chapter: { start?: string; end?: string; ongoing?: boolean }, today: string): ReportRange | undefined {
  if (!chapter.start) return undefined
  const from = historicalBounds(chapter.start).from
  const to = chapter.end && !chapter.ongoing ? historicalBounds(chapter.end).to : today
  return from <= to ? { from, to } : undefined
}
/** The period of the same length just before this one. Months and years step by the calendar instead. */
export function precedingPeriod(range: ReportRange): ReportRange {
  const year = yearRange(range.from), month = monthRange(range.from)
  const same = (r: ReportRange) => r.from === range.from && r.to === range.to
  const eve = shift(range.from, -1)
  const before = same(year) ? yearRange(eve) : same(month) ? monthRange(eve) : { from: shift(range.from, -(distance(range.from, range.to) + 1)), to: eve }
  return { ...before, arcId: range.arcId }
}

const span = (range: ReportRange) => {
  const days = distance(range.from, range.to) + 1
  if (days === 1) return 'Day'
  if (days === 7) return 'Week'
  if (range.from === monthRange(range.from).from && range.to === monthRange(range.from).to) return 'Month'
  if (days === 365 || days === 366) return 'Year'
  return undefined
}
/** Department names that fit the length of the period. The original layouts keep the names printed in the report. */
export function departmentTitle(id: Department, range: ReportRange, fallback: string) {
  const unit = span(range)
  if (id === 'numbers') return unit ? 'The ' + unit + ' in Numbers' : 'In Numbers'
  if (id === 'photographs') return unit ? 'A ' + unit + ' in Photographs' : 'Photographs'
  if (id === 'editorial') return 'The Editorial Page'
  return fallback
}

const part = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(day + 'T12:00:00Z'))
export const longDate = (day: string) => part(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const plainDate = (day: string) => part(day, { day: 'numeric', month: 'long', year: 'numeric' })
export function periodText(range: ReportRange) {
  if (range.from === range.to) return longDate(range.from)
  const same = (r: ReportRange) => r.from === range.from && r.to === range.to
  if (same(yearRange(range.from))) return range.from.slice(0, 4)
  if (same(monthRange(range.from))) return part(range.from, { month: 'long', year: 'numeric' })
  const year = range.from.slice(0, 4) === range.to.slice(0, 4), month = year && range.from.slice(5, 7) === range.to.slice(5, 7)
  return part(range.from, { day: 'numeric', ...(month ? {} : { month: 'long' as const }), ...(year ? {} : { year: 'numeric' as const }) }) + ' to ' + plainDate(range.to)
}
export type Tone = (typeof tones)[number]
