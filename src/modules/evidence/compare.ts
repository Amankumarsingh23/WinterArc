import type { WinterDB } from '../../core/database'
import { historicalBounds } from '../../core/life-schema'
import type { Unit, World } from './catalogue'
import type { EvidencePacket, MetricResult, MetricState, Period } from './contract'
import { shift } from '../../core/dates'

/** Below this, a percentage describes one or two records rather than a change. */
export const smallBase = 5
export type Change = {
  metric: string
  world: World
  name: string
  unit: Unit
  currency?: string
  a: { value: number | null; state: MetricState }
  b: { value: number | null; state: MetricState }
  /** Second period minus the first. Absent when either side was not measured. */
  difference?: number
  percent?: number
  /** Why there is no percentage, in plain words. */
  noPercent?: string
  /** Given only for periods of different length: the amount per stated number of days. */
  rate?: { a: number; b: number; per: string }
}
export type Comparison = { a: Period & { days: number }; b: Period & { days: number }; equalLength: boolean; changes: Change[]; notes: string[] }
const round = (v: number, n = 2) => Math.round(v * 10 ** n) / 10 ** n

/** Days actually counted: a period that is not over ends at the last counted day. */
const counted = (p: EvidencePacket['period']) => (p.through ? Math.round((Date.parse(p.through) - Date.parse(p.from)) / 86400000) + 1 : p.days)
/**
 * Two packets side by side. It reports what differs and never why. Percentages appear only when the
 * periods are equally long, both sides are complete and the first is large enough to divide by.
 */
export function comparePackets(first: EvidencePacket, second: EvidencePacket): Comparison {
  if (first.scope !== second.scope) throw Error('Both periods must use the same privacy scope.')
  const days = [counted(first.period), counted(second.period)]
  // Calendar months and years are compared as such although their lengths differ by a few days.
  const equal = days[0] === days[1] || (sameCalendarUnit(first.period) !== undefined && sameCalendarUnit(first.period) === sameCalendarUnit(second.period))
  const key = (m: MetricResult) => m.metric + '|' + (m.currency ?? '')
  const left = new Map(first.metrics.map((m) => [key(m), m])), right = new Map(second.metrics.map((m) => [key(m), m]))
  const per = Math.min(...days) < 60 ? { days: 7, label: 'per 7 days' } : { days: 30, label: 'per 30 days' }
  const changes = [...new Set([...left.keys(), ...right.keys()])].flatMap((k): Change[] => {
    const a = left.get(k), b = right.get(k), m = (a ?? b)!
    if ((a?.state ?? 'none') === 'none' && (b?.state ?? 'none') === 'none') return []
    const side = (x?: MetricResult) => ({ value: x?.value ?? null, state: x?.state ?? ('none' as const) })
    const out: Change = { metric: m.metric, world: m.world, name: m.name, unit: m.unit, currency: m.currency, a: side(a), b: side(b) }
    const av = out.a.value, bv = out.b.value
    if (av === null || bv === null) return [{ ...out, noPercent: out.a.state === 'unmeasured' || out.b.state === 'unmeasured' ? 'One period was not measured.' : 'One period has no record of this.' }]
    out.difference = round(bv - av)
    const partial = out.a.state === 'partial' || out.b.state === 'partial'
    if (m.aggregation === 'average' || m.aggregation === 'latest') return [{ ...out, noPercent: 'A percentage would not describe this measurement.' }]
    if (!equal) {
      // Distinct counts do not grow evenly with time, so a rate would mislead.
      if (m.aggregation !== 'distinct' && m.unit !== 'money') out.rate = { a: round((av / days[0]) * per.days), b: round((bv / days[1]) * per.days), per: per.label }
      return [{ ...out, noPercent: 'The periods are ' + days[0] + ' and ' + days[1] + ' days long.' }]
    }
    if (partial) return [{ ...out, noPercent: 'Some records lack this measurement.' }]
    if (av <= 0) return [{ ...out, noPercent: out.a.state === 'none' ? 'Nothing was recorded in the first period.' : 'The first period is zero.' }]
    if (av < smallBase && m.unit !== 'money') return [{ ...out, noPercent: 'The first period is too small for a percentage.' }]
    return [{ ...out, percent: round(((bv - av) / av) * 100, 1) }]
  })
  return {
    a: { from: first.period.from, to: first.period.through ?? first.period.to, days: days[0] }, b: { from: second.period.from, to: second.period.through ?? second.period.to, days: days[1] }, equalLength: equal, changes,
    notes: [
      'A difference shows what was recorded in each period. It does not show a cause, and more is not better.',
      ...(!equal ? ['The periods are ' + days[0] + ' and ' + days[1] + ' days long, so totals are also given ' + per.label + ' of each period.'] : []),
      ...(first.period.through || second.period.through ? ['One of these periods is not over and is counted up to today.'] : []),
    ],
  }
}
/** "month" or "year" for a complete calendar month or year, so February can be set beside March. */
function sameCalendarUnit({ from, to, through }: Period & { through?: string }) {
  if (through) return undefined
  if (historicalBounds(from.slice(0, 4)).from === from && historicalBounds(from.slice(0, 4)).to === to) return 'year'
  const month = historicalBounds(from.slice(0, 7))
  return month.from === from && month.to === to ? 'month' : undefined
}

export const previous = (p: Period): Period => {
  const unit = sameCalendarUnit(p)
  const before = shift(p.from, -1)
  if (unit) return historicalBounds(before.slice(0, unit === 'year' ? 4 : 7))
  return { from: shift(before, -Math.round((Date.parse(p.to) - Date.parse(p.from)) / 86400000)), to: before }
}
/** The same calendar dates one year before. */
export const yearEarlier = (p: Period): Period => {
  const back = (day: string) => {
    const year = String(Number(day.slice(0, 4)) - 1).padStart(4, '0')
    return day.slice(5) === '02-29' ? year + '-02-28' : year + day.slice(4)
  }
  // A month that ends on 28 February ends on the 29th a year earlier, if that was a leap year.
  const to = back(p.to), next = shift(to, 1)
  return { from: back(p.from), to: shift(p.to, 1).endsWith('-01') && !next.endsWith('-01') ? next : to }
}
export type NamedPeriod = { id: string; label: string; period: Period; approximate: boolean }
/** Arcs and life chapters as periods. Approximate chapter dates use their whole month or year and say so. */
export async function namedPeriods(db: WinterDB, today: string): Promise<NamedPeriod[]> {
  const [arcs, life] = await Promise.all([db.rows('arcs').orderBy('start').toArray(), db.rows('lifeEntries').where('kind').equals('Chapter').toArray()])
  return [
    ...arcs.filter((r) => r.start <= today).map((r) => ({ id: 'arc:' + r.id, label: 'Arc · ' + r.name, period: { from: r.start, to: [r.end ?? today, today].sort()[0] }, approximate: false })),
    ...life.filter((r) => r.start && (r.end || r.ongoing)).map((r) => ({
      id: 'chapter:' + r.id, label: 'Chapter · ' + r.title,
      period: { from: historicalBounds(r.start!).from, to: [r.end ? historicalBounds(r.end).to : today, today].sort()[0] },
      approximate: r.start!.length < 10 || (!!r.end && r.end.length < 10),
    })),
  ].filter((r) => r.period.from <= r.period.to)
}
