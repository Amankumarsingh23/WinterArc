import type { WinterDB } from '../../core/database'
import { distance } from '../../core/dates'
import { fullDate } from '../calendar/dates'
import { collect, type Report } from '../press/reporting'
import { metricRef, type MetricDefinition, type World } from './catalogue'
import type { MetricResult, Period } from './contract'
import { authorize, metricsFor, type Authorization } from './scopes'
import { arcs, between, calendar, career, creative, editions, health, interviews, travel } from './values'

const department: Partial<Record<World, Report['id']>> = {
  Library: 'literary', Cinema: 'cinema', Workshop: 'coding', Skills: 'intellectual', Vitality: 'vitality', 'Memory Lane': 'photographs', Arcs: 'arcs', Journal: 'editorial',
  'Second Brain': 'ideas', 'Life in Chapters': 'life', 'Time Capsule': 'letters', Playground: 'creativity', MoneyOS: 'money', Explorer: 'travel', 'Before 30': 'dreams',
  'Inner Circle': 'people', 'Life Admin': 'practical',
}
const worldOfDepartment = (id: string) => (Object.keys(department) as World[]).find((w) => department[w] === id)
export const daysIn = (p: Period) => distance(p.from, p.to) + 1
export function checkPeriod(period: Period) {
  if (!fullDate(period.from) || !fullDate(period.to) || period.from > period.to) throw new RangeError('Use an inclusive range of valid dates.')
}

/** How many of the activity's records hold the measurement. */
async function measured(db: WinterDB, id: string, range: Period) {
  const timed = (rows: { minutes?: number }[]) => rows.filter((r) => r.minutes !== undefined).length
  switch (id) {
    case 'library.pages': return (await between(db, 'reading', range)).filter((r) => r.pagesRecorded !== false).length
    case 'library.minutes': return timed(await between(db, 'reading', range))
    case 'cinema.minutes': return timed(await between(db, 'watch', range))
    case 'workshop.minutes': return timed(await between(db, 'attempts', range))
    case 'skills.minutes': return timed((await between(db, 'learning', range)).filter((r) => r.kind === 'session'))
    case 'vitality.minutes':
      return timed((await between(db, 'vitalityEntries', range)).flatMap((r) => ((r.kind === 'workout' && !r.draft) || r.kind === 'sport' ? [r] : [])))
    default: return undefined
  }
}

/** MoneyOS's own reports: whole months come from its rollups, anything else from that range's records. */
export async function moneySummary(db: WinterDB, range: Period) {
  const { summarize, summarizeDays } = await import('../money/analysis')
  const { lastDay } = await import('../../core/money')
  const whole = range.from.endsWith('-01') && range.to === lastDay(range.to.slice(0, 7))
  return whole ? summarize(db, range.from.slice(0, 7), range.to.slice(0, 7)) : summarizeDays(db, range.from, range.to)
}

/**
 * Every figure the authorization allows for these worlds. Press departments supply theirs unchanged;
 * the rest come from `values.ts`. A measurement with no activity behind it is null, never zero.
 */
export async function figures(db: WinterDB, range: Period, zone: string, auth: Authorization, worlds: readonly World[]): Promise<{ metrics: MetricResult[]; unavailable: World[]; hidden: boolean }> {
  authorize(auth, worlds)
  const wanted = metricsFor(auth, worlds)
  const has = (prefix: string) => wanted.some((m) => m.id.startsWith(prefix) && !m.press)
  const only = worlds.flatMap((w) => (department[w] && wanted.some((m) => m.world === w && m.press) ? [department[w]!] : []))
  const hidden = worlds.includes('Vitality') ? new Set<string>((await db.rows('settings').get('preferences'))?.vitalityHidden ?? []) : new Set<string>()
  const none = Promise.resolve(undefined)
  const [reports, body, activity, talks, made, trips, work, papers, kept, money] = await Promise.all([
    only.length ? collect(db, range, zone, undefined, undefined, only) : [],
    has('vitality.') ? health(db, range) : none,
    has('arcs.') ? arcs(db, range) : none,
    has('capsule.') ? interviews(db, range) : none,
    has('playground.') ? creative(db, range) : none,
    has('explorer.') ? travel(db, range) : none,
    has('career.') ? career(db, range) : none,
    has('press.') ? editions(db, range, zone) : none,
    has('calendar.') ? calendar(db, range) : none,
    has('money.') ? moneySummary(db, range) : none,
  ])
  const raw = new Map(reports.flatMap((r) => r.metrics.map((m) => [m.key, m.value] as const)))
  const down = reports.filter((r) => r.status === 'unavailable').map((r) => worldOfDepartment(r.id)!)
  const counts: Record<string, number | undefined> = {
    'arcs.activities': activity?.length, 'capsule.interviews': talks?.length, 'playground.milestones': made?.milestones.length, 'playground.completed': made?.completed.length,
    'explorer.journeys': trips?.journeys.length, 'explorer.places': trips?.places.length, 'career.achievements': work?.achievements.length, 'career.credentials': work?.credentials.length,
    'career.projects': work?.projects.length, 'press.published': papers?.length, 'calendar.completed': kept?.length, 'vitality.sleep-nights': body?.nights.length, 'vitality.weight-count': body?.weights.length,
  }
  const base = (m: MetricDefinition) => ({ metric: metricRef(m), world: m.world, name: m.name, unit: m.unit, aggregation: m.aggregation })
  const pressCount = (id?: string) => { const key = id && wanted.find((m) => m.id === id)?.press; return key ? (raw.get(key) ?? 0) : 0 }
  const isHidden = (m: MetricDefinition) =>
    (m.id === 'vitality.workouts' && hidden.has('workout')) || (m.id === 'vitality.sports' && hidden.has('sport')) || (m.id === 'vitality.minutes' && (hidden.has('workout') || hidden.has('sport')))
  const out = await Promise.all(wanted.map(async (m): Promise<MetricResult[]> => {
    if ((down.includes(m.world) && m.press) || isHidden(m)) return []
    if (m.unit === 'money')
      return [...money!].sort(([a], [b]) => a.localeCompare(b)).map(([currency, s]) => {
        const [value, any] = m.id === 'money.income' ? [s.income, s.byIncome.size] : m.id === 'money.spending' ? [s.expenses, s.byCategory.size] : [s.contributions, s.contributions]
        return { ...base(m), currency, value: any ? value : null, state: any ? 'recorded' : 'none' }
      })
    if (m.aggregation === 'count' || m.aggregation === 'distinct') {
      const value = m.press ? (raw.get(m.press) ?? 0) : (counts[m.id] ?? 0)
      return [{ ...base(m), value, state: value ? 'recorded' : 'none' }]
    }
    if (m.id === 'vitality.sleep-average') {
      const nights = body!.nights
      const coverage = { measured: new Set(nights.map((n) => n.date)).size, of: daysIn(range) }
      return [{
        ...base(m), value: nights.length ? Math.round((nights.reduce((s, n) => s + n.amount, 0) / nights.length) * 100) / 100 : null,
        state: !nights.length ? 'none' : coverage.measured < coverage.of ? 'partial' : 'recorded', coverage,
      }]
    }
    if (m.id === 'vitality.weight-latest') return [{ ...base(m), value: body!.weights.at(-1)?.amount ?? null, state: body!.weights.length ? 'recorded' : 'none' }]
    if (m.id === 'vitality.water') return [{ ...base(m), value: body!.water.length ? body!.water.reduce((s, r) => s + r.amount, 0) : null, state: body!.water.length ? 'recorded' : 'none' }]
    const value = raw.get(m.press!) ?? null
    if (m.of || m.id === 'vitality.minutes') {
      const of = m.id === 'vitality.minutes' ? pressCount('vitality.workouts') + pressCount('vitality.sports') : pressCount(m.of)
      if (!of) return [{ ...base(m), value: null, state: 'none' }]
      const coverage = { measured: (await measured(db, m.id, range)) ?? of, of }
      return [{ ...base(m), value: coverage.measured ? value : null, state: !coverage.measured ? 'unmeasured' : coverage.measured < of ? 'partial' : 'recorded', coverage }]
    }
    return [{ ...base(m), value: value || null, state: value ? 'recorded' : 'none' }]
  }))
  return { metrics: out.flat(), unavailable: [...new Set(down)], hidden: hidden.size > 0 }
}
