import { schemas } from '../../../core/database'
import { stampRow } from '../../../core/identity'
import { saveArc, saveJournal, type Arc } from '../../arcs/repository'
import { fold, line, stamp, str, type HandlerSet } from '../kernel'

export const handlers: HandlerSet = {
  'journal.entry.create': {
    tables: ['journal', 'arcs'],
    async plan(db, { id, values: v }) {
      const arc = typeof v.arcId === 'string' ? await db.rows('arcs').get(v.arcId) : undefined
      const row = { ...stampRow(id), arcId: str(v.arcId), date: String(v.date), mood: (v.mood ?? '') as '', moment: str(v.moment), reflection: str(v.reflection) }
      const existing = await db.rows('journal').where('date').equals(row.date).filter((o) => o.arcId === row.arcId).first()
      return {
        lines: [...line('Date', row.date), ...line('Mood', row.mood), ...line('Moment', row.moment), ...line('Reflection', row.reflection), ...line('Arc', arc?.name ?? 'Outside any arc')],
        date: row.date,
        duplicates: existing ? [{ title: 'Journal entry on ' + row.date, href: '/atlas/arcs/journal/journal/' + encodeURIComponent(existing.id) }] : [],
        blocked: existing ? 'An entry already exists for that day. Edit it from the journal.' : undefined,
        observed: [], write: (db) => saveJournal(db, 'journal', row),
      }
    },
    undo: async (db, r) => { await db.rows('journal').delete(r.id) },
  },
  'arcs.activity.create': {
    tables: ['activities', 'arcs'],
    async plan(db, { id, values: v }) {
      const arc = typeof v.arcId === 'string' ? await db.rows('arcs').get(v.arcId) : undefined
      const row = { ...stampRow(id), arcId: str(v.arcId), date: String(v.date), title: str(v.title)!, tags: v.tags as string[] | undefined, reflection: str(v.reflection) }
      const same = await db.rows('activities').where('date').equals(row.date).filter((o) => fold(o.title) === fold(row.title)).count()
      return {
        lines: [...line('Activity', row.title), ...line('Date', row.date), ...line('Tags', row.tags), ...line('Reflection', row.reflection), ...line('Arc', arc?.name ?? 'Outside any arc')],
        date: row.date,
        notices: same ? ['An activity with this title is already recorded that day. This one is added as well.'] : [],
        observed: [], write: (db) => saveJournal(db, 'activities', row),
      }
    },
    undo: async (db, r) => { await db.rows('activities').delete(r.id) },
  },
  'arcs.milestone.create': {
    tables: ['arcs', 'settings'],
    find: async (db, id) => db.rows('arcs').filter((a) => Boolean(a.milestones?.some((m) => m.id === id))).first(),
    async plan(db, { id, values: v }) {
      const arc = await db.rows('arcs').get(String(v.arcId))
      if (!arc) return { lines: [], blocked: 'Choose an arc.', observed: ['missing'], write: async () => {} }
      const milestone = { id, date: String(v.date), title: str(v.title)! }
      const next: Arc = schemas.arcs.parse({ ...arc, ...stampRow(arc.id, arc.created), milestones: [...(arc.milestones ?? []), milestone] })
      const same = (arc.milestones ?? []).filter((m) => fold(m.title) === fold(milestone.title))
      return {
        lines: [...line('Arc', arc.name), ...line('Milestone', milestone.title), ...line('Date', milestone.date)],
        date: milestone.date,
        duplicates: same.map((m) => ({ title: m.title + ' · ' + m.date, href: '/atlas/arcs/arc/' + encodeURIComponent(arc.id) })),
        observed: ['arc:' + stamp(arc)], write: (db) => saveArc(db, next),
      }
    },
    undo: async (db, r, row) => {
      const arc = row as Arc
      await saveArc(db, { ...arc, ...stampRow(arc.id, arc.created), milestones: (arc.milestones ?? []).filter((m) => m.id !== r.id) })
    },
  },
}
