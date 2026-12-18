import type { WinterDB } from '../../core/database'
import { editorialSummary, practiceReport } from '../../core/phase-two-reporting'
import { occurrenceWithin } from '../life/repository'
import { resurfacing } from '../memories/repository'
import { peopleRecords, practicalRecords } from '../press/connected'
import { collect } from '../press/reporting'
import { resolveRefs, type Resolved } from '../discover/records'
import { metricById, type World } from './catalogue'
import type { Period } from './contract'
import { checkPeriod } from './figures'
import { ScopeError, authorize, metricAllowed, type Authorization } from './scopes'
import { arcs, between, calendar, career, creative, editions, health, interviews, onLocalDays, travel, type Contribution } from './values'

/**
 * The evidence behind one figure: which canonical records it counted, read again from the same
 * tables with the same rules. Counts return one row per thing counted; totals return the records
 * added up, with those that lack the measurement marked. `evidence.test.ts` checks that every list
 * agrees with its figure.
 */
export type Row = Contribution & { parent?: { table: string; id: string } }
const series = ['TV series', 'Web series', 'Anime']
const once = (rows: Row[]) => [...new Map(rows.map((r) => [r.table + ':' + r.id, r])).values()]

async function contributions(db: WinterDB, id: string, range: Period, zone: string): Promise<Row[]> {
  const [world, name] = id.split('.')
  switch (world) {
    case 'library': {
      if (name === 'books-completed')
        return (await db.rows('books').where('completed').between(range.from, range.to, true, true).toArray()).map((r) => ({ table: 'books', id: r.id, date: r.completed }))
      const sessions = await between(db, 'reading', range)
      if (name === 'chapters') return once(sessions.flatMap((r) => r.chapters.map((c) => ({ table: 'chapters', id: c, date: r.date }))))
      return sessions.map((r) => {
        const amount = name === 'pages' ? (r.pagesRecorded === false ? undefined : r.pages) : name === 'minutes' ? r.minutes : undefined
        return { table: 'reading', id: r.id, date: r.date, parent: { table: 'books', id: r.bookId }, amount, missing: name !== 'sessions' && amount === undefined }
      })
    }
    case 'cinema': {
      const sessions = await between(db, 'watch', range)
      const types = new Map((await db.rows('media').bulkGet([...new Set(sessions.map((r) => r.mediaId))])).flatMap((r) => (r ? [[r.id, r.type] as const] : [])))
      const row = (r: (typeof sessions)[number], amount?: number): Row => ({ table: 'watch', id: r.id, date: r.date, parent: { table: 'media', id: r.mediaId }, amount })
      const titles = (types_: readonly string[] | undefined, completed: boolean) =>
        once(sessions.filter((r) => types.has(r.mediaId) && (!types_ || types_.includes(types.get(r.mediaId)!)) && (!completed || r.outcome === 'completed')).map((r) => ({ table: 'media', id: r.mediaId, date: r.date })))
      const film = ['Movie', 'Short film'], other = ['Documentary', 'Other'], video = ['YouTube Video']
      switch (name) {
        case 'titles': return once(sessions.map((r) => ({ table: 'media', id: r.mediaId, date: r.date })))
        case 'screenings': return sessions.map((r) => row(r))
        case 'films': return titles(film, false)
        case 'films-completed': return titles(film, true)
        case 'series': return titles(series, false)
        case 'series-completed': return titles(series, true)
        case 'videos': return titles(video, false)
        case 'videos-completed': return titles(video, true)
        case 'other': return titles(other, false)
        case 'other-completed': return titles(other, true)
        case 'video-sessions': return sessions.filter((r) => types.get(r.mediaId) === 'YouTube Video').map((r) => row(r))
        case 'cycles': return sessions.filter((r) => r.outcome === 'completed').map((r) => row(r))
        case 'seasons': return sessions.filter((r) => r.outcome === 'season').map((r) => row(r))
        case 'partials': return sessions.filter((r) => r.outcome === 'partial').map((r) => row(r))
        case 'rewatches': return sessions.filter((r) => r.rewatch).map((r) => row(r))
        case 'minutes': return sessions.map((r) => ({ ...row(r, r.minutes), missing: r.minutes === undefined }))
        case 'episode-counts': return sessions.filter((r) => r.outcome !== 'partial' && !r.rewatch && !r.episodeIds?.length && r.episodes).map((r) => row(r, r.episodes))
        case 'episodes': {
          // Each episode is credited to the first session that names it.
          const known = new Set<string>()
          return sessions.sort((a, b) => a.date.localeCompare(b.date)).filter((r) => r.outcome !== 'partial' && !r.rewatch && r.episodeIds?.length).flatMap((r) => {
            const fresh = r.episodeIds!.map((e) => [r.mediaId, r.season ?? 1, e].join(':')).filter((k) => !known.has(k) && !!known.add(k))
            return fresh.length ? [row(r, fresh.length)] : []
          })
        }
      }
      break
    }
    case 'workshop': {
      if (name.startsWith('legacy'))
        return (await between(db, 'dsa', range)).filter((r) => r.mode === (name === 'legacy-count' ? 'Quick' : 'Detailed')).map((r) => ({ table: 'dsa', id: r.id, date: r.date, amount: name === 'legacy-count' ? r.count : undefined }))
      if (name === 'contests') return (await practiceReport(db, range, zone)).contests.map((r) => ({ table: 'practiceContests', id: r.id, date: r.day }))
      const attempts = await between(db, 'attempts', range)
      const row = (r: (typeof attempts)[number]): Row => ({ table: 'attempts', id: r.id, date: r.date, parent: { table: 'problems', id: r.problemId } })
      if (name === 'minutes') return attempts.map((r) => ({ ...row(r), amount: r.minutes, missing: r.minutes === undefined }))
      if (name === 'attempts') return attempts.map(row)
      if (name === 'revisions') return attempts.filter((r) => r.revision).map(row)
      const solved = attempts.filter((r) => r.outcome === 'Solved')
      if (name === 'solves') return once(solved.map((r) => ({ table: 'problems', id: r.problemId, date: r.date })))
      if (name === 'upsolves') return solved.filter((r) => r.upsolved).map(row)
      const first = new Set((await practiceReport(db, range, zone)).firstSolves)
      return solved.filter((r) => first.has(r.id) === (name === 'new-solves')).map(row)
    }
    case 'skills': {
      const created = async () => (await onLocalDays(db.rows('skills'), 'created', range, zone)).map(({ row, day }) => ({ table: 'skills', id: row.id, date: day }))
      if (name === 'concepts-created') return created()
      if (name === 'reviews') return (await between(db, 'skillReviews', range)).map((r) => ({ table: 'skillReviews', id: r.id, date: r.date, parent: { table: 'skills', id: r.conceptId } }))
      if (name === 'evidence') return (await between(db, 'skillEvidence', range)).map((r) => ({ table: 'skillEvidence', id: r.id, date: r.date }))
      const rows = await between(db, 'learning', range)
      const row = (r: (typeof rows)[number]): Row => ({ table: 'learning', id: r.id, date: r.date, parent: { table: 'skills', id: r.skillId } })
      if (name === 'mastery') return rows.filter((r) => r.kind !== 'session').map(row)
      const sessions = rows.filter((r) => r.kind === 'session')
      if (name === 'sessions') return sessions.map(row)
      if (name === 'minutes') return sessions.map((r) => ({ ...row(r), amount: r.minutes, missing: r.minutes === undefined }))
      const present = async (table: 'skills' | 'expeditions', list: Row[]) => { const found = await db.rows(table).bulkGet(list.map((r) => r.id)); return list.filter((_, i) => found[i]) }
      if (name === 'expeditions') return present('expeditions', once(sessions.flatMap((r) => (r.expeditionId ? [{ table: 'expeditions', id: r.expeditionId, date: r.date }] : []))))
      const studied = once(sessions.flatMap((r) => (r.conceptIds ?? [r.skillId]).map((c) => ({ table: 'skills', id: c, date: r.date }))))
      if (name === 'concepts') return studied
      const concepts = await db.rows('skills').bulkGet([...new Set([...studied, ...(await created())].map((r) => r.id))])
      return once(concepts.flatMap((c) => (c ? [{ table: 'domains', id: c.domainId }] : [])))
    }
    case 'vitality': {
      if (['workouts', 'sports', 'minutes'].includes(name))
        return (await between(db, 'vitalityEntries', range)).flatMap((r): Row[] => {
          if (!((r.kind === 'workout' && !r.draft && name !== 'sports') || (r.kind === 'sport' && name !== 'workouts'))) return []
          return [{ table: 'vitalityEntries', id: r.id, date: r.date, amount: name === 'minutes' ? r.minutes : undefined, missing: name === 'minutes' && r.minutes === undefined }]
        })
      const body = await health(db, range)
      return name === 'water' ? body.water : name.startsWith('sleep') ? body.nights : name === 'weight-latest' ? body.weights.slice(-1) : body.weights
    }
    case 'memories': {
      const photos = await resurfacing(db, await between(db, 'memories', range))
      const rows = photos.map((r) => ({ table: 'memories', id: r.id, date: r.date }))
      return name === 'days' ? [...new Map(rows.map((r) => [r.date, r])).values()] : rows
    }
    case 'arcs': {
      if (name === 'activities') return arcs(db, range)
      const value = await editorialSummary(db, range, {}, zone)
      return { started: value.starts, completed: value.completions, milestones: value.milestones.map((r) => ({ ...r, id: r.arcId })) }[name]!.map((r) => ({ table: 'arcs', id: r.id, date: r.date }))
    }
    case 'journal': return (await between(db, 'journal', range)).map((r) => ({ table: 'journal', id: r.id, date: r.date }))
    case 'brain':
      return (await onLocalDays(db.rows('brainEntries'), 'created', range, zone))
        .filter(({ row }) => (name === 'ideas' ? row.kind === 'Idea' : name === 'decisions' ? row.kind === 'Decision' : !['Idea', 'Decision'].includes(row.kind)))
        .map(({ row, day }) => ({ table: 'brainEntries', id: row.id, date: day }))
    case 'life': {
      const ended = name === 'chapters-completed'
      const rows = await db.rows('lifeEntries').where(ended ? 'endDay' : 'beginDay').between(range.from, range.to, true, true).toArray()
      return rows.filter((r) => r.kind === (name === 'milestones' ? 'Milestone' : 'Chapter') && (!ended || !r.ongoing) && occurrenceWithin(ended ? r.end : r.start, range.from, range.to))
        .map((r) => ({ table: 'lifeEntries', id: r.id, date: ended ? r.end : r.start }))
    }
    case 'capsule': {
      if (name === 'interviews') return interviews(db, range)
      return (await onLocalDays(db.envelopes, name === 'written' ? 'created' : 'opened', range, zone)).map(({ row, day }) => ({ table: 'envelopes', id: row.id, date: day }))
    }
    case 'playground': {
      if (name === 'sessions') return (await between(db, 'hobbySessions', range)).map((r) => ({ table: 'hobbySessions', id: r.id, date: r.date }))
      const made = await creative(db, range)
      return name === 'completed' ? made.completed : made.milestones
    }
    case 'explorer': return (await travel(db, range))[name as 'days' | 'journeys' | 'places']
    case 'dreams':
      return (await db.rows('dreams').where('completed').between(range.from, range.to, true, true).filter((d) => !d.loved && d.status === 'Fulfilled').toArray()).map((d) => ({ table: 'dreams', id: d.id, date: d.completed }))
    case 'circle': return (await peopleRecords(db, range))[name as 'moments' | 'celebrations' | 'shared' | 'gratitude' | 'heritage'].map(({ table, id, date }) => ({ table, id, date }))
    case 'admin': {
      const found = await practicalRecords(db, range)
      return { cases: found.cases, transitions: found.transitions, checklists: found.checklists, maintenance: found.service, appointments: found.appointments, tasks: found.tasks }[name]!.map(({ table, id, date }) => ({ table, id, date }))
    }
    case 'career': return (await career(db, range))[name as 'achievements' | 'credentials' | 'projects']
    case 'press': return editions(db, range, zone)
    case 'calendar': return calendar(db, range)
  }
  throw Error('No evidence list exists for ' + id + '.')
}

export type Evidence = {
  metric: string
  /** Records behind the figure. */
  total: number
  /** Of those, how many lack the measurement. */
  missing: number
  items: { record: Resolved; parent?: Resolved; date?: string; amount?: number; missing: boolean }[]
  /** Figures whose records stay in their own world link there instead. */
  link?: { href: string; label: string }
}
export const drillPage = 20
/** One page of the records behind a figure, newest first. Only for this device: it is never part of a packet. */
export async function drill(db: WinterDB, id: string, range: Period, zone: string, auth: Authorization, page = 0): Promise<Evidence> {
  checkPeriod(range)
  const metric = metricById(id)
  if (!metric) throw new RangeError('Unknown metric.')
  authorize(auth, [metric.world as World])
  if (!metricAllowed(metric, auth)) throw new ScopeError('This figure is not available in the chosen privacy scope.')
  if (metric.world === 'MoneyOS') {
    const [report] = await collect(db, range, zone, undefined, undefined, ['money'])
    const ledger = id !== 'money.budgets'
    return { metric: id, total: report.metrics.find((m) => m.key === (ledger ? 'money-records' : 'money-budgets'))?.value ?? 0, missing: 0, items: [], link: ledger ? { href: '/atlas/money/ledger?from=' + range.from + '&to=' + range.to, label: 'Open these records in the MoneyOS ledger' } : { href: '/atlas/money/plans', label: 'Open monthly plans in MoneyOS' } }
  }
  const rows = (await contributions(db, id, range, zone)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.id.localeCompare(b.id))
  const shown = rows.slice(page * drillPage, (page + 1) * drillPage)
  const found = await resolveRefs(db, shown.flatMap((r) => [{ table: r.table, id: r.id }, r.parent ?? { table: r.table, id: r.id }]))
  return {
    metric: id, total: rows.length, missing: rows.filter((r) => r.missing).length,
    items: shown.map((r, i) => ({ record: found[i * 2], parent: r.parent && found[i * 2 + 1], date: r.date, amount: r.amount, missing: !!r.missing })),
  }
}
