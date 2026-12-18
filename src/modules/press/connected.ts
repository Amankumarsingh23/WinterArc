import { secretProblem } from '../../core/admin-schema'
import type { Row, WinterDB } from '../../core/database'
import { historicalBounds } from '../../core/life-schema'
import type { ReportRange } from '../../core/phase-two-reporting'
import { inYear, refLabel, refTargets, sharedRecords } from '../circle/repository'

/**
 * Records behind the two departments added in Phase 6D: People & Relationships and Practical Life.
 *
 * Both read only completed, dated records and apply the owning world's privacy rules here, before
 * anything is counted or named. The newspaper, the Research Desk and drill-down all use these lists,
 * so their figures cannot disagree.
 */
export type ConnectedRecord = { table: string; id: string; date: string; title: string; detail?: string }

/** Inside the period only when the whole of an approximate date is. */
export const inside = (date: string | undefined, range: ReportRange) => {
  if (!date) return false
  const { from, to } = historicalBounds(date)
  return from >= range.from && to <= range.to
}

/**
 * People whose records may be reported: everyone named must be ordinary (not private or hidden) and
 * not archived. A record naming anyone else is left out entirely, as is one naming a missing person.
 */
async function openPeople(db: WinterDB, ids: string[]) {
  const rows = await db.rows('circlePeople').bulkGet([...new Set(ids)])
  const open = new Map(rows.flatMap((p) => (p && !p.archived && p.visibility === 'Normal' ? [[p.id, p] as const] : [])))
  return { open, all: (people: string[]) => people.every((id) => open.has(id)) }
}

export async function peopleRecords(db: WinterDB, range: ReportRange) {
  // Inner Circle records belong to a lifetime, not to an arc.
  if (range.arcId) return { moments: [], celebrations: [], shared: [], gratitude: [], heritage: [], stories: [] }
  const [moments, gratitude, heritage, occasions, shared, life] = await Promise.all([
    db.rows('circleMoments').where('start').between(range.from.slice(0, 4), range.to, true, true).filter((m) => !m.archived && !m.private && inside(m.start, range)).toArray(),
    db.rows('circleGratitude').where('date').between(range.from.slice(0, 4), range.to, true, true).filter((g) => !g.archived && inside(g.date, range)).toArray(),
    db.rows('circleHeritage').filter((h) => !h.archived && !h.private && inside(h.recorded, range)).toArray(),
    db.rows('circleOccasions').filter((o) => !o.archived && !o.hidden && o.celebrations.some((c) => c.status === 'Celebrated')).toArray(),
    sharedRecords(db, range.from, range.to),
    db.rows('lifeEntries').where('beginDay').between(range.from, range.to, true, true)
      .filter((r) => ['Milestone', 'Story'].includes(r.kind) && inside(r.start, range) && r.refs.some((ref) => ref.table === 'circlePeople')).toArray(),
  ])
  const personRefs = (r: Row<'lifeEntries'>) => r.refs.filter((ref) => ref.table === 'circlePeople').map((ref) => ref.id)
  const { open, all } = await openPeople(db, [
    ...moments.flatMap((m) => m.people), ...gratitude.flatMap((g) => g.people), ...occasions.flatMap((o) => o.people),
    ...heritage.flatMap((h) => [...h.people, ...(h.storyteller ? [h.storyteller] : [])]), ...shared.flatMap((s) => s.people), ...life.flatMap(personRefs),
  ])
  // A bereavement stays quiet unless the owner chose to remember it.
  const quiet = (ids: string[], date: string) => ids.some((id) => {
    const p = open.get(id)
    return Boolean(p?.deceased && !p.remember && (!p.died || historicalBounds(p.died).from <= date))
  })
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    moments: moments.filter((m) => all(m.people)).map((m): ConnectedRecord => ({ table: 'circleMoments', id: m.id, date: m.start, title: m.title, detail: m.kind })),
    celebrations: occasions.filter((o) => all(o.people)).flatMap((o) => o.celebrations.filter((c) => c.status === 'Celebrated').flatMap((c): ConnectedRecord[] => {
      const date = o.day ? inYear(c.year, o.month, o.day) : c.year + '-' + pad(o.month)
      return inside(date, range) && !quiet(o.people, historicalBounds(date).from) ? [{ table: 'circleOccasions', id: o.id, date, title: o.title, detail: o.kind }] : []
    })),
    // A record counts when at least one of the people it is shared with may be named; the others are not.
    shared: shared.filter((s) => s.people.some((id) => open.has(id))).map((s): ConnectedRecord => ({ table: s.table, id: s.id, date: s.date, title: s.table === 'memories' ? 'Photograph ' + s.date : refLabel(s.table, s.row), detail: refTargets[s.table].label })),
    gratitude: gratitude.filter((g) => all(g.people)).map((g): ConnectedRecord => ({ table: 'circleGratitude', id: g.id, date: g.date, title: g.title })),
    heritage: heritage.filter((h) => all([...h.people, ...(h.storyteller ? [h.storyteller] : [])])).map((h): ConnectedRecord => ({ table: 'circleHeritage', id: h.id, date: h.recorded, title: h.title, detail: h.kind })),
    /** Life in Chapters entries that name someone in Inner Circle. Offered as stories, not counted as a figure. */
    stories: life.filter((r) => all(personRefs(r))).map((r): ConnectedRecord => ({ table: 'lifeEntries', id: r.id, date: r.start!, title: r.title, detail: r.kind })),
  }
}

/**
 * Finished administrative work. Titles can hold private case details or identifiers, so cases and
 * service records are described by their category; a checklist keeps its name unless it looks like it
 * contains an identifier. Locations, notes, amounts and documents are never read into the result.
 */
export async function practicalRecords(db: WinterDB, range: ReportRange) {
  if (range.arcId) return { cases: [], transitions: [], checklists: [], service: [], appointments: [], tasks: [] }
  const [cases, runs, service, appointments, tasks] = await Promise.all([
    db.rows('adminCases').where('closed').between(range.from, range.to, true, true).filter((c) => c.status === 'Resolved' && !c.archived).toArray(),
    db.rows('adminRuns').where('completed').between(range.from, range.to, true, true).filter((r) => r.status === 'Completed' && !r.archived).toArray(),
    db.rows('adminService').where('date').between(range.from.slice(0, 4), range.to, true, true).filter((s) => s.status === 'Done' && !s.archived && inside(s.date, range)).toArray(),
    db.rows('adminAppointments').where('date').between(range.from, range.to, true, true).filter((a) => a.status === 'Completed' && a.kind === 'Appointment' && !a.archived).toArray(),
    db.rows('adminInbox').where('status').equals('Done').filter((i) => !i.archived && inside(i.completed, range)).toArray(),
  ])
  const things = new Map((await db.rows('adminPossessions').bulkGet([...new Set(service.flatMap((s) => (s.possessionId ? [s.possessionId] : [])))])).flatMap((p) => (p ? [[p.id, p.category] as const] : [])))
  const named = (title: string, generic: string) => (secretProblem(title) ? generic : title)
  const run = (r: Row<'adminRuns'>): ConnectedRecord => ({ table: 'adminRuns', id: r.id, date: r.completed, title: named(r.title, r.kind + ' completed'), detail: r.kind + ' completed' })
  const job = { Maintenance: 'Maintenance done', Repair: 'Repair done', Inspection: 'Inspection done', Cleaning: 'Cleaning done', Upgrade: 'Upgrade done', Other: 'Household work done' }
  return {
    cases: cases.map((c): ConnectedRecord => ({ table: 'adminCases', id: c.id, date: c.closed, title: c.category === 'Other' ? 'Administrative case resolved' : c.category + ' resolved' })),
    transitions: runs.filter((r) => r.kind === 'Transition kit').map(run),
    checklists: runs.filter((r) => r.kind !== 'Transition kit').map(run),
    service: service.map((s): ConnectedRecord => ({ table: 'adminService', id: s.id, date: s.date, title: job[s.kind], detail: s.possessionId ? things.get(s.possessionId) : undefined })),
    appointments: appointments.map((a): ConnectedRecord => ({ table: 'adminAppointments', id: a.id, date: a.date, title: 'Appointment attended' })),
    tasks: tasks.map((t): ConnectedRecord => ({ table: 'adminInbox', id: t.id, date: t.completed, title: 'Practical task done' })),
  }
}
